"""
kunstsammlung.py – DiesDasDüsseldorf
Scraper für die Kunstsammlung NRW (K20 & K21) Düsseldorf.

Beide Häuser werden über dieselbe Programm-Seite abgedeckt.
K20 – Grabbeplatz 5, 40213 Düsseldorf
K21 – Ständehausstr. 1, 40217 Düsseldorf

Strategie (Plan Ausstellungen 4.1, Cursor-Befund 32):
1. Ausstellungsliste mit Detailseiten – immer (Haus, Laufzeit, ende_offen)
2. JSON-LD (schema.org/Event) nur ergänzend, für Titel, die die Liste nicht hat
3. Fallback: __NEXT_DATA__ JSON (Next.js App), nur wenn 1 und 2 leer sind
4. Veranstaltungskalender (/de/calendar/): Führungen, Workshops, Aktionen

URL: https://www.kunstsammlung.de/de/exhibitions/
Erstellt: 2026-03-05
"""
import json
import logging
import re
from datetime import date, datetime, timedelta
from typing import Optional
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from config import vorschau_ende
from scraper.utils.http_client import seite_abrufen
from scraper.utils.laufzeit import json_ld_zeitfelder, laufzeit_felder, spanne_parsen
from scraper.utils.ticket_link import ticket_link_aus
from scraper.utils.datum import datum_entfernen  # noqa: E402

logger = logging.getLogger(__name__)

BASE_URL = "https://www.kunstsammlung.de"
PROGRAMM_URL = "https://www.kunstsammlung.de/de/exhibitions/"
# Veranstaltungskalender (Führungen, Workshops, Aktionen, Talks …) – Quellen-Ausbau V0: bis 24.11.2026 las der Scraper
# nur die Ausstellungen, Rausgegangen lieferte für K20/K21 in 120 Tagen 94 Termine, die uns fehlten.
# Die Seite ist serverseitig gerendert: je Termin ein <div class="card" data-date="25.11.2026" data-location="K21"
# data-cat="Führung" data-visitors="Familie" data-free-entry="1">. robots.txt ist leer (alles erlaubt).
KALENDER_URL = "https://www.kunstsammlung.de/de/calendar/"
# Ortsnamen wie in der Ortstabelle (Ortszuordnung über event_orte) und Adressen der beiden Häuser
HAUS = {
    "K20": ("K20 Grabbeplatz", "Grabbeplatz 5, 40213 Düsseldorf"),
    "K21": ("K21 Ständehaus", "Ständehausstraße 1, 40217 Düsseldorf"),
}
KALENDER_KATEGORIE = {"workshop": "community", "aktionen": "community"}
QUELLE_NAME = "Kunstsammlung NRW (K20/K21)"
ORT_STANDARD = "Kunstsammlung NRW"
KATEGORIE_STANDARD = "kultur"

# Bekannte Ortsnamen für K20 und K21 zuordnen
ORT_MAP = {
    "k20": "K20 Grabbeplatz, Düsseldorf",
    "grabbeplatz": "K20 Grabbeplatz, Düsseldorf",
    "k21": "K21 Ständehaus, Düsseldorf",
    "ständehaus": "K21 Ständehaus, Düsseldorf",
    "standehaus": "K21 Ständehaus, Düsseldorf",
}

MONAT_MAP: dict[str, int] = {
    "januar": 1, "februar": 2, "märz": 3, "april": 4,
    "mai": 5, "juni": 6, "juli": 7, "august": 8,
    "september": 9, "oktober": 10, "november": 11, "dezember": 12,
}
MONAT_KURZ_MAP: dict[str, int] = {
    "jan": 1, "feb": 2, "mär": 3, "mar": 3, "apr": 4,
    "mai": 5, "may": 5, "jun": 6, "jul": 7, "aug": 8,
    "sep": 9, "okt": 10, "oct": 10, "nov": 11, "dez": 12, "dec": 12,
}


def _datum_parsen(text: str) -> Optional[str]:
    """
    Wandelt verschiedene Datumsformate in ISO 8601 (YYYY-MM-DD) um.

    Args:
        text: Roher Datumstext

    Returns:
        ISO-Datum oder None
    """
    if not text:
        return None

    heute = date.today()
    bereinigt = text.strip()
    bereinigt_klein = bereinigt.lower()

    try:
        treffer = re.search(r"(\d{4})-(\d{2})-(\d{2})", bereinigt)
        if treffer:
            return date(int(treffer.group(1)), int(treffer.group(2)), int(treffer.group(3))).isoformat()

        treffer = re.search(r"(\d{1,2})\.(\d{1,2})\.(\d{4})", bereinigt)
        if treffer:
            return date(int(treffer.group(3)), int(treffer.group(2)), int(treffer.group(1))).isoformat()

        treffer = re.search(r"(\d{1,2})\.?\s+([a-zäöüß]+)\s+(\d{4})", bereinigt_klein)
        if treffer:
            tag = int(treffer.group(1))
            monat = MONAT_MAP.get(treffer.group(2).lower())
            jahr = int(treffer.group(3))
            if monat:
                return date(jahr, monat, tag).isoformat()

        treffer = re.search(r"(\d{1,2})\.\s*([a-zäöü]{3})", bereinigt_klein)
        if treffer:
            tag = int(treffer.group(1))
            monat = MONAT_KURZ_MAP.get(treffer.group(2)[:3])
            if monat:
                kandidat = date(heute.year, monat, tag)
                if kandidat < heute - timedelta(days=1):
                    kandidat = date(heute.year + 1, monat, tag)
                return kandidat.isoformat()

    except (ValueError, AttributeError) as fehler:
        logger.warning("Datum konnte nicht geparst werden: '%s' – %s", text, fehler)
        return None

    return None


def _uhrzeit_parsen(text: str) -> Optional[str]:
    """
    Extrahiert Uhrzeit im Format HH:MM aus Text.

    Args:
        text: Roher Text

    Returns:
        Uhrzeit als HH:MM oder None
    """
    if not text:
        return None
    treffer = re.search(r"\b(\d{1,2})[:\.](\d{2})\s*(?:Uhr)?", datum_entfernen(text), re.IGNORECASE)
    if treffer:
        stunde, minute = int(treffer.group(1)), int(treffer.group(2))
        if 0 <= stunde <= 23 and 0 <= minute <= 59:
            return f"{stunde:02d}:{minute:02d}"
    return None


def _ort_erkennen(text: str) -> str:
    """
    Ordnet Ortsangaben K20 oder K21 zu.

    Args:
        text: Roher Ortstext

    Returns:
        Bereinigter Ortsname
    """
    if not text:
        return ORT_STANDARD
    text_klein = text.lower()
    for schluessel, ort in ORT_MAP.items():
        if schluessel in text_klein:
            return ort
    return text.strip() or ORT_STANDARD


def _events_aus_json_ld(soup: BeautifulSoup, heute: date) -> list[dict]:
    """
    Primärstrategie: JSON-LD structured data extrahieren.

    Args:
        soup: Geparste HTML-Seite
        heute: Heute-Datum für Filterung

    Returns:
        Liste von Event-Dicts
    """
    events = []
    gesehene_schluessel: set[str] = set()

    for script in soup.find_all("script", type="application/ld+json"):
        try:
            daten = json.loads(script.string or "{}")
        except (json.JSONDecodeError, AttributeError):
            continue

        eintraege = daten if isinstance(daten, list) else [daten]
        for eintrag in eintraege:
            if not isinstance(eintrag, dict):
                continue
            if eintrag.get("@type") not in ("Event", "ExhibitionEvent", "VisualArtsEvent"):
                continue

            titel = eintrag.get("name", "").strip()
            if not titel:
                continue

            datum_roh = eintrag.get("startDate") or eintrag.get("startDateTime")
            datum = _datum_parsen(str(datum_roh)) if datum_roh else None
            ende_roh = eintrag.get("endDate") or eintrag.get("endDateTime")
            datum_bis = _datum_parsen(str(ende_roh)) if ende_roh else None
            # Beginn vor heute nur verwerfen, wenn kein Ende ab heute da ist (laufende Ausstellung, Plan Ausstellungen 4.1)
            zeit = json_ld_zeitfelder(datum, datum_bis, _uhrzeit_parsen(str(datum_roh)), heute)
            if zeit is None:
                continue
            uhrzeit = zeit["uhrzeit"]

            ort_roh = eintrag.get("location", {})
            if isinstance(ort_roh, dict):
                ort = _ort_erkennen(ort_roh.get("name", ""))
                adresse_obj = ort_roh.get("address", {})
                if isinstance(adresse_obj, dict):
                    teile = [adresse_obj.get("streetAddress"), adresse_obj.get("postalCode"), adresse_obj.get("addressLocality")]
                    adresse = " ".join(t for t in teile if t) or None
                else:
                    adresse = None
            else:
                ort = _ort_erkennen(str(ort_roh)) if ort_roh else ORT_STANDARD
                adresse = None

            url_roh = eintrag.get("url")
            quelle_url = str(url_roh) if url_roh else PROGRAMM_URL
            if quelle_url.startswith("/"):
                quelle_url = urljoin(BASE_URL, quelle_url)

            beschreibung_roh = eintrag.get("description") or eintrag.get("abstract")
            beschreibung = str(beschreibung_roh).strip()[:300] if beschreibung_roh else None

            bild_roh = eintrag.get("image")
            if isinstance(bild_roh, list) and bild_roh:
                bild_roh = bild_roh[0]
            if isinstance(bild_roh, dict):
                bild_url = bild_roh.get("url") or bild_roh.get("contentUrl")
            elif isinstance(bild_roh, str) and bild_roh.startswith("http"):
                bild_url = bild_roh
            else:
                bild_url = None

            schluessel = f"{titel}_{datum}"
            if schluessel in gesehene_schluessel:
                continue
            gesehene_schluessel.add(schluessel)

            events.append({
                "titel": titel,
                "datum": datum,
                "uhrzeit": uhrzeit,
                "ort": ort,
                "adresse": adresse,
                "kategorie": KATEGORIE_STANDARD,
                "beschreibung": beschreibung,
                "preis": None,
                "quelle_name": QUELLE_NAME,
                "quelle_url": quelle_url,
                "bild_url": bild_url,
                "instagram_caption": None,
                "datum_bis": datum_bis,
                **({"ende_offen": zeit["ende_offen"]} if "ende_offen" in zeit else {}),
                "ist_wiederkehrend": False,
                "status": "neu",
            })

    return events


# Dauerausstellungen und Sammlungen gehören auf die Ortsseite, nicht in den Kalender (Plan Ausstellungen Q3, Nr. 29):
# „Dauerausstellung“, „Ständige Sammlung“ und Titel, die nur „<Haus> Sammlung“ heißen („K21 Sammlung“). „Sammlung“ in
# einem Titel mit echtem Ende ist dagegen eine Sonderausstellung.
_DAUER = re.compile(r"dauerausstellung|ständige\s+sammlung|^\s*(?:K20|K21)\s+sammlung\b", re.IGNORECASE)
_UNSICHTBAR = re.compile(r"[\u200b\u200c\u200d\ufeff]")


def _titel_aus(element) -> str:
    """Titel aus <p class="h1">Franz Marc<br/>Die Suche …</p> → „Franz Marc. Die Suche …“ (Schreibweise wie Rausgegangen)."""
    teile = [_UNSICHTBAR.sub("", t).strip() for t in element.stripped_strings]
    teile = [t for t in teile if t]
    titel = ""
    for teil in teile:
        if titel:
            titel += " " if titel[-1] in ".:!?–—-" else ". "
        titel += teil
    return titel


def ist_dauerausstellung(titel: str) -> bool:
    """Dauerausstellung oder Sammlung (Q3, Nr. 29) – kein Event."""
    return bool(_DAUER.search(_UNSICHTBAR.sub("", titel or "")))


def _detail_lesen(html: str) -> tuple[Optional[str], Optional[tuple]]:
    """
    Haus („K20“/„K21“) und Laufzeit (Beginn, Ende) aus einer Ausstellungsseite.

    Das Haus steht als Klasse am Kopfbereich (<div class="k21"><a class="house" …><i class="icon icon-k21-…">); das
    aria-label des Links sagt bei beiden Häusern „Ausstellungen K20“ und taugt nicht. Die Laufzeit steht in
    <p class="date">12.9.2026 — 24.1.2027</p>.
    """
    soup = BeautifulSoup(html, "html.parser")
    haus = None
    link = soup.find("a", class_="house")
    if link:
        klassen = " ".join((link.parent.get("class") or []) if link.parent else [])
        icon = link.find("i")
        klassen += " " + " ".join(icon.get("class") or []) if icon else ""
        treffer = re.search(r"\bk(2[01])\b|icon-k(2[01])", klassen.lower())
        if treffer:
            haus = "K" + (treffer.group(1) or treffer.group(2))
    spanne = None
    for datum_el in soup.find_all("p", class_="date"):
        spanne = spanne_parsen(datum_el.get_text(" ", strip=True))
        if spanne:
            break
    return haus, spanne


def _events_aus_ausstellungsliste(soup: BeautifulSoup, heute: date, detail_laden=None) -> list[dict]:
    """
    Laufende und kommende Ausstellungen von kunstsammlung.de/de/exhibitions/ (Plan Ausstellungen 4.1, Schritt 2).

    Die Liste nennt nur den Beginn („ab 12.9.2026“); Haus (K20/K21) und Ende stehen auf der Detailseite. Je Ausstellung
    eine Zeile mit datum = Beginn (auch in der Vergangenheit), datum_bis = Ende, uhrzeit = None. So findet der nächste
    Lauf dieselbe Zeile wieder (Titel + Beginn + Ort) statt wie bis Dezember 2026 je Lauf eine neue mit dem Lauftag.
    - Ende vor heute → weglassen; ohne Ende → rollierendes Ende mit ende_offen (Q2, 4.8)
    - ohne Beginn (Liste und Detailseite ohne Datum) oder Dauerausstellung/Sammlung → weglassen und zählen
    - Detailseite nicht erreichbar → in diesem Lauf weglassen. Ohne sie fehlt das Haus; mit dem Ersatzort entstünde
      eine zweite Zeile (Abgleich über Titel + Beginn + Ort). Die gespeicherte Zeile hat ihr echtes Ende und bleibt.

    Args:
        detail_laden: Funktion URL → HTML oder None (Standard: seite_abrufen mit 2 s Abstand; Tests geben eine eigene)
    """
    if detail_laden is None:
        detail_laden = lambda url: seite_abrufen(url, logger)  # noqa: E731
    events = []
    gesehene_schluessel: set[str] = set()
    ohne_laufzeit, dauer, ohne_detail = 0, 0, 0

    for li in soup.find_all("li", attrs={"data-date-from": True}):
        titel_el = li.find("p", class_="h1")
        if not titel_el:
            continue
        titel = _titel_aus(titel_el)
        if not titel:
            continue
        if ist_dauerausstellung(titel):
            dauer += 1
            continue

        link_el = li.find("a", href=lambda h: h and "/de/exhibitions/" in h)
        quelle_url = urljoin(BASE_URL, link_el["href"]) if link_el else None

        datum_el = li.find("p", class_="date")
        liste = spanne_parsen(datum_el.get_text(" ", strip=True)) if datum_el else None
        beginn, ende = liste if liste else (None, None)

        haus = None
        if quelle_url:
            try:
                html = detail_laden(quelle_url)
            except Exception as fehler:  # eine Detailseite darf die übrigen Ausstellungen nicht kosten
                logger.warning("Kunstsammlung: Detailseite %s nicht lesbar: %s", quelle_url, fehler)
                html = None
            if not html:
                ohne_detail += 1
                logger.warning("Kunstsammlung: Detailseite %s nicht geladen – '%s' fehlt in diesem Lauf", quelle_url,
                               titel[:60])
                continue
            haus, spanne = _detail_lesen(html)
            if spanne:
                beginn = spanne[0] or beginn
                ende = spanne[1] or ende

        if haus is None:
            for schluessel, kuerzel in (("k20", "K20"), ("grabbeplatz", "K20"), ("k21", "K21"), ("ständehaus", "K21")):
                if schluessel in titel.lower():
                    haus = kuerzel
                    break

        felder = laufzeit_felder(beginn, ende, heute)
        if felder is None:
            if not beginn:
                ohne_laufzeit += 1
                logger.info("Kunstsammlung: '%s' ohne Beginn – nicht gespeichert", titel[:60])
            continue  # sonst vorbei

        ort, adresse = HAUS.get(haus or "", (ORT_STANDARD, None))

        bild_url = None
        img_el = li.find("img")
        if img_el:
            bild_url = img_el.get("src")
            if bild_url and not bild_url.startswith("http"):
                bild_url = urljoin(BASE_URL, bild_url)

        schluessel = f"{titel}_{felder['datum']}"
        if schluessel in gesehene_schluessel:
            continue
        gesehene_schluessel.add(schluessel)

        events.append({
            "titel": titel,
            "datum": felder["datum"],
            "datum_bis": felder["datum_bis"],
            "ende_offen": felder["ende_offen"],
            "uhrzeit": None,
            "ort": ort,
            "adresse": adresse,
            "kategorie": KATEGORIE_STANDARD,
            "beschreibung": None,
            "preis": None,
            "quelle_name": QUELLE_NAME,
            "quelle_url": quelle_url or PROGRAMM_URL,
            "bild_url": bild_url,
            "instagram_caption": None,
            "ist_wiederkehrend": False,
            "status": "neu",
        })

    if ohne_laufzeit or dauer or ohne_detail:
        logger.info("Kunstsammlung: %d ohne Laufzeit, %d Dauerausstellung/Sammlung, %d ohne Detailseite übersprungen",
                    ohne_laufzeit, dauer, ohne_detail)
    return events


def _kandidaten_rekursiv_suchen(data: dict | list) -> list[dict]:
    """
    Durchsucht Next.js __NEXT_DATA__ rekursiv nach Event-Einträgen.

    Args:
        data: JSON-Datenstruktur

    Returns:
        Liste von Event-Dict-Kandidaten
    """
    kandidaten: list[dict] = []
    if isinstance(data, list):
        for eintrag in data:
            if isinstance(eintrag, dict):
                hat_titel = any(k in eintrag for k in ["title", "titel", "name", "headline"])
                hat_datum = any(k in eintrag for k in ["startDate", "date", "datum", "start"])
                if hat_titel and hat_datum:
                    kandidaten.append(eintrag)
                else:
                    kandidaten.extend(_kandidaten_rekursiv_suchen(eintrag))
    elif isinstance(data, dict):
        for wert in data.values():
            if isinstance(wert, (dict, list)):
                kandidaten.extend(_kandidaten_rekursiv_suchen(wert))
    return kandidaten


def _events_aus_next_data(soup: BeautifulSoup, heute: date) -> list[dict]:
    """
    Fallback: __NEXT_DATA__ JSON aus Next.js-App extrahieren.

    Args:
        soup: Geparste HTML-Seite
        heute: Heute-Datum für Filterung

    Returns:
        Liste von Event-Dicts
    """
    next_script = soup.find("script", id="__NEXT_DATA__")
    if not next_script:
        return []

    try:
        next_data = json.loads(next_script.string or "{}")
    except json.JSONDecodeError:
        return []

    kandidaten = _kandidaten_rekursiv_suchen(next_data.get("props", {}))
    if not kandidaten:
        return []

    events = []
    gesehene_schluessel: set[str] = set()

    for eintrag in kandidaten:
        titel = (
            eintrag.get("title") or eintrag.get("titel")
            or eintrag.get("name") or eintrag.get("headline", "")
        )
        if not isinstance(titel, str) or not titel.strip():
            continue
        titel = titel.strip()

        datum_roh = eintrag.get("startDate") or eintrag.get("date") or eintrag.get("datum")
        datum = _datum_parsen(str(datum_roh)) if datum_roh else None
        if not datum or date.fromisoformat(datum) < heute:
            continue

        uhrzeit = _uhrzeit_parsen(str(datum_roh))

        ort_roh = eintrag.get("location") or eintrag.get("venue") or ""
        if isinstance(ort_roh, dict):
            ort_roh = ort_roh.get("name", "")
        ort = _ort_erkennen(str(ort_roh)) if ort_roh else ORT_STANDARD

        slug = eintrag.get("slug") or eintrag.get("id")
        quelle_url = f"{BASE_URL}/de/programm/{slug}" if slug else PROGRAMM_URL

        beschreibung_roh = eintrag.get("description") or eintrag.get("teaser")
        beschreibung = str(beschreibung_roh).strip()[:300] if beschreibung_roh else None

        bild_url = None
        bild_roh = eintrag.get("image") or eintrag.get("thumbnail")
        if isinstance(bild_roh, dict):
            bild_url = bild_roh.get("url") or bild_roh.get("src")
        elif isinstance(bild_roh, str) and bild_roh.startswith("http"):
            bild_url = bild_roh

        schluessel = f"{titel}_{datum}"
        if schluessel in gesehene_schluessel:
            continue
        gesehene_schluessel.add(schluessel)

        events.append({
            "titel": titel,
            "datum": datum,
            "uhrzeit": uhrzeit,
            "ort": ort,
            "adresse": None,
            "kategorie": KATEGORIE_STANDARD,
            "beschreibung": beschreibung,
            "preis": None,
            "quelle_name": QUELLE_NAME,
            "quelle_url": quelle_url,
            "bild_url": bild_url,
            "instagram_caption": None,
            "datum_bis": None,
            "ist_wiederkehrend": False,
            "status": "neu",
        })

    return events


def _uhrzeit_aus(text: str) -> Optional[str]:
    """„13.30 – 14.30 Uhr“ → "13:30", „15 – 18 Uhr“ → "15:00"; sonst None."""
    treffer = re.match(r"\s*(\d{1,2})(?:[.:](\d{2}))?", text or "")
    if not treffer or int(treffer.group(1)) > 23:
        return None
    return f"{int(treffer.group(1)):02d}:{treffer.group(2) or '00'}"


def _ticket_url(karte) -> Optional[str]:
    """Ticket-Link des Termins im Kalender (Button „Tickets“ → shop.kunstsammlung.de/de/offers/…), sonst None."""
    try:
        return ticket_link_aus(karte, BASE_URL)
    except Exception as fehler:  # Ticket-Link ist Zusatz – darf den Termin nie verhindern
        logger.debug("Kunstsammlung: Ticket-Link nicht lesbar: %s", fehler)
        return None


def _kalender_events(html: str, heute: date, enddatum: date) -> list[dict]:
    """Termine aus dem Veranstaltungskalender (/de/calendar/) zwischen heute und enddatum."""
    soup = BeautifulSoup(html, "html.parser")
    events, gesehen = [], set()
    for karte in soup.select("div.card[data-date]"):
        try:
            tag = datetime.strptime(karte.get("data-date", ""), "%d.%m.%Y").date()
        except ValueError:
            continue
        if not heute <= tag <= enddatum:
            continue
        link = karte.select_one(".event a[href]")
        if not link:
            continue
        titel = re.sub(r"^K2[01]\s+", "", link.get_text(" ", strip=True)).strip()
        zeit_el = karte.select_one(".time")
        uhrzeit = _uhrzeit_aus(zeit_el.get_text(" ", strip=True) if zeit_el else "")
        schluessel = (titel.lower(), tag, uhrzeit)
        if not titel or schluessel in gesehen:
            continue
        gesehen.add(schluessel)
        ort, adresse = HAUS.get((karte.get("data-location") or "").strip(), (ORT_STANDARD, None))
        art = (karte.get("data-cat") or "").strip().lower()
        besucher = (karte.get("data-visitors") or "").lower()
        kategorie = "family" if ("familie" in besucher or "kinder" in besucher) else KALENDER_KATEGORIE.get(art, KATEGORIE_STANDARD)
        events.append({
            "titel": titel,
            "datum": tag.isoformat(),
            "uhrzeit": uhrzeit,
            "ort": ort,
            "adresse": adresse,
            "kategorie": kategorie,
            "beschreibung": None,  # Text schreibt Schritt 3b aus der Eventseite in eigenen Worten
            "preis": "kostenlos" if karte.get("data-free-entry") == "1" else None,
            "quelle_name": QUELLE_NAME,
            "quelle_url": urljoin(BASE_URL, link["href"]),
            "ticket_url": _ticket_url(karte),
            "bild_url": None,
            "bild_generiert": False,
            "status": "neu",
        })
    return events


def _titel_schluessel(titel: str) -> str:
    """Vergleichsschlüssel für Titel: nur Buchstaben und Ziffern, klein („Franz Marc. Die …“ = „Franz Marc Die …“)."""
    return re.sub(r"[\W_]+", "", _UNSICHTBAR.sub("", titel or "").lower())


def _ausstellungen_lesen(soup: BeautifulSoup, heute: date, detail_laden=None) -> list[dict]:
    """
    Ausstellungsliste mit Detailseiten **immer** (Haus, Laufzeit, ende_offen – Plan 4.1); JSON-LD nur ergänzend für
    Einträge, deren Titel die Liste nicht schon hat. Bis Cursor-Befund 32 lief die Liste nur, wenn JSON-LD leer war –
    ein einziges JSON-LD-Event hätte Spanne und Haus aller laufenden Ausstellungen verdrängt.
    """
    events = _events_aus_ausstellungsliste(soup, heute, detail_laden)
    logger.info("Ausstellungsliste: %d Ausstellungen", len(events))
    bekannt = {_titel_schluessel(e["titel"]) for e in events}

    def schon_in_der_liste(e: dict) -> bool:
        schluessel = _titel_schluessel(e["titel"])
        if schluessel in bekannt:
            return True
        # Mehrtägiger JSON-LD-Eintrag ohne den Untertitel der Liste („Playground“ ↔ „Playground. Ein Spielplatz …“,
        # Cursor-Befund 37): gleicher Titelanfang. Nur bei Laufzeiten – ein Termin „Thomas Schütte – Dialogführung“
        # beginnt auch mit dem Ausstellungstitel und ist trotzdem ein eigenes Event.
        if not (e.get("datum_bis") and e["datum_bis"] > e["datum"]) or len(schluessel) < 5:
            return False
        return any(b.startswith(schluessel) or schluessel.startswith(b) for b in bekannt)

    zusatz = [e for e in _events_aus_json_ld(soup, heute) if not schon_in_der_liste(e)]
    if zusatz:
        logger.info("JSON-LD: %d weitere Events", len(zusatz))
    return events + zusatz


def scrape() -> list[dict]:
    """
    Scrapt Veranstaltungen der Kunstsammlung NRW (K20 & K21).

    Strategie (wie im Dateikopf, Cursor-Befund 32):
    1. Ausstellungsliste mit Detailseiten – immer
    2. JSON-LD nur ergänzend, für Titel, die die Liste nicht hat
    3. __NEXT_DATA__ (Next.js), nur wenn 1 und 2 leer sind
    4. Veranstaltungskalender

    Returns:
        Liste von Event-Dicts im DiesDasDüsseldorf Standard-Format.
    """
    heute = date.today()
    enddatum = vorschau_ende(QUELLE_NAME, heute)
    logger.info("Starte Scraper: %s", QUELLE_NAME)

    try:
        html = seite_abrufen(PROGRAMM_URL, logger)
        if html is None:
            return []

        soup = BeautifulSoup(html, "html.parser")
        events = _ausstellungen_lesen(soup, heute)

        if not events:
            logger.warning("Ausstellungsliste leer – versuche __NEXT_DATA__")
            events = _events_aus_next_data(soup, heute)
            logger.info("Next.js: %d Events gefunden", len(events))

        # Fenster gilt für den Beginn künftiger Ausstellungen; laufende (Beginn in der Vergangenheit) bleiben
        events = [e for e in events if date.fromisoformat(e["datum"]) <= enddatum]

        # Veranstaltungskalender – ein Fehler hier kostet nur die Termine, nicht die Ausstellungen
        try:
            kalender_html = seite_abrufen(KALENDER_URL, logger)
            termine = _kalender_events(kalender_html, heute, enddatum) if kalender_html else []
            logger.info("Veranstaltungskalender: %d Termine", len(termine))
            if kalender_html and not termine:
                logger.warning("Veranstaltungskalender ohne Termine – Seitenstruktur geändert?")
            events.extend(termine)
        except Exception as fehler:
            logger.error("Veranstaltungskalender fehlgeschlagen: %s", fehler)

        logger.info("Scraper %s fertig: %d Events", QUELLE_NAME, len(events))
        return events

    except Exception as fehler:
        logger.error("Scraper %s fehlgeschlagen: %s", QUELLE_NAME, str(fehler))
        return []


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    import json as _json
    ergebnisse = scrape()
    print(f"\n=== {len(ergebnisse)} Events gefunden ===\n")
    for e in ergebnisse[:3]:
        print(_json.dumps(e, ensure_ascii=False, indent=2))
        print()
