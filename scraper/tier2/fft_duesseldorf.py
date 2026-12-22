"""
fft_duesseldorf.py – DiesDasDüsseldorf
Scraper für das FFT Düsseldorf (Forum Freies Theater): Theatervorstellungen und Events.

Strategie:
1. Primär: JSON-LD structured data (schema.org/Event)
2. Fallback: __NEXT_DATA__ JSON (Next.js App)
3. Fallback: HTML-Parsing der Programm-Liste

URL: https://www.fft-duesseldorf.de/spielplan
Adresse: Jahnstr. 3 / Kasernenstr. 6, 40215 Düsseldorf
Erstellt: 2026-03-05
"""
import json
import logging
import re
from datetime import date, timedelta
from typing import Optional
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from config import vorschau_ende
from scraper.utils.http_client import seite_abrufen
from scraper.utils.datum import datum_entfernen  # noqa: E402

logger = logging.getLogger(__name__)

BASE_URL = "https://www.fft-duesseldorf.de"
PROGRAMM_URL = "https://www.fft-duesseldorf.de/spielplan"
QUELLE_NAME = "FFT Düsseldorf"
ORT_STANDARD = "FFT Düsseldorf"
KATEGORIE_STANDARD = "kultur"

# FFT hat zwei Spielstätten
ORT_MAP = {
    "juta": "FFT JUTA, Düsseldorf",
    "jahnstr": "FFT JUTA, Düsseldorf",
    "kammerspiele": "FFT Kammerspiele, Düsseldorf",
    "kasernenstr": "FFT Kammerspiele, Düsseldorf",
}

# Seit 2021 spielt das FFT im KAP1 am Hauptbahnhof (Stadtmitte); JUTA und Kammerspiele sind Altnamen ohne Adresse
ADRESSE_KAP1 = "Konrad-Adenauer-Platz 1, 40210 Düsseldorf"


def adresse_fuer(ort: Optional[str]) -> Optional[str]:
    """Adresse der Spielstätte: KAP1 für das FFT und seine Bühnen, keine für die alten Häuser JUTA/Kammerspiele."""
    if re.search(r"juta|kammerspiele", ort or "", re.I):
        return None
    return ADRESSE_KAP1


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

        treffer = re.search(r"(\d{1,2})\.(\d{2})\.(\d{4})", bereinigt)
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
    Ordnet Ortsangaben der richtigen FFT-Spielstätte zu.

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
    # Unbekannte Säle (z. B. „Bühne I“, „Bühne II“ im KAP1) mit dem Haus davor – sonst stand nur „Bühne I“ in der
    # Datenbank, ohne Bezug zum FFT (Bestandsaufnahme Ortsseiten, 18.11.2026)
    text = text.strip()
    if not text or "fft" in text_klein:
        return text or ORT_STANDARD
    return f"{ORT_STANDARD} – {text}"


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
            if eintrag.get("@type") not in ("Event", "TheaterEvent", "DanceEvent", "PerformingArtsEvent"):
                continue

            titel = eintrag.get("name", "").strip()
            if not titel:
                continue

            datum_roh = eintrag.get("startDate") or eintrag.get("startDateTime")
            datum = _datum_parsen(str(datum_roh)) if datum_roh else None
            if not datum or date.fromisoformat(datum) < heute:
                continue

            uhrzeit = _uhrzeit_parsen(str(datum_roh))

            ort_roh = eintrag.get("location", {})
            if isinstance(ort_roh, dict):
                ort = _ort_erkennen(ort_roh.get("name", ""))
            else:
                ort = _ort_erkennen(str(ort_roh)) if ort_roh else ORT_STANDARD

            url_roh = eintrag.get("url")
            quelle_url = str(url_roh) if url_roh else PROGRAMM_URL
            if quelle_url.startswith("/"):
                quelle_url = urljoin(BASE_URL, quelle_url)

            beschreibung_roh = eintrag.get("description")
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

            # Preis aus Angebotsdaten
            preis = None
            angebote = eintrag.get("offers", [])
            if isinstance(angebote, dict):
                angebote = [angebote]
            if angebote:
                preise = [str(a.get("price", "")) for a in angebote if a.get("price")]
                if preise:
                    preis = f"ab {preise[0]}€" if len(preise) == 1 else f"{min(preise)}–{max(preise)}€"

            schluessel = f"{titel}_{datum}"
            if schluessel in gesehene_schluessel:
                continue
            gesehene_schluessel.add(schluessel)

            events.append({
                "titel": titel,
                "datum": datum,
                "uhrzeit": uhrzeit,
                "ort": ort,
                "adresse": adresse_fuer(ort),
                "kategorie": KATEGORIE_STANDARD,
                "beschreibung": beschreibung,
                "preis": preis,
                "quelle_name": QUELLE_NAME,
                "quelle_url": quelle_url,
                "bild_url": bild_url,
                "instagram_caption": None,
                "datum_bis": None,
                "ist_wiederkehrend": False,
                "status": "neu",
            })

    return events


def _kandidaten_rekursiv_suchen(data: dict | list) -> list[dict]:
    """
    Durchsucht Next.js __NEXT_DATA__ rekursiv nach Event-Einträgen.

    Args:
        data: JSON-Datenstruktur

    Returns:
        Liste von Event-Kandidaten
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
    Fallback: __NEXT_DATA__ aus Next.js-App extrahieren.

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
        quelle_url = f"{BASE_URL}/programm/{slug}" if slug else PROGRAMM_URL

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
            "adresse": adresse_fuer(ort),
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


def _tagesdatum(text: str, heute: date) -> Optional[str]:
    """„Mi 02.12.“ → ISO-Datum; liegt der Tag mehr als 30 Tage zurück, gehört er ins nächste Jahr."""
    treffer = re.search(r"(?:Mo|Di|Mi|Do|Fr|Sa|So)\s+(\d{1,2})\.(\d{1,2})\.", text or "")
    if not treffer:
        return None
    try:
        kandidat = date(heute.year, int(treffer.group(2)), int(treffer.group(1)))
    except ValueError:
        return None
    if kandidat < heute - timedelta(days=30):
        kandidat = kandidat.replace(year=heute.year + 1)
    return kandidat.isoformat()


def _events_aus_tagesbloecken(soup: BeautifulSoup, heute: date) -> list[dict]:
    """
    Spielplan seit Ende November 2026: Tagesüberschrift `div.daydef` („Mi 02.12.“), danach je Termin die Uhrzeit
    (`div.d-flex`) und der Eintrag (`div.row`) mit `a.spielplanlink` (Künstler*in in `div.text-uppercase`, Titel in
    `h2`). Der alte Leser ging vom Link drei Ebenen nach oben, landete im ganzen Programm und gab allen Terminen das
    erste Datum (Lauf 30.11.2026: 22 Termine am 30.11., Titel ohne Trenner „Elbers/ZhukovWe need you“).
    """
    events: list[dict] = []
    gesehen: set[str] = set()
    datum: Optional[str] = None
    uhrzeit: Optional[str] = None
    for el in soup.find_all("div"):
        klassen = el.get("class") or []
        if "daydef" in klassen:
            # Datum bevorzugt aus der Anker-ID („d_2027-01-06“, eindeutig mit Jahr), sonst aus dem Text
            anker = re.fullmatch(r"d_(\d{4}-\d{2}-\d{2})", el.get("id") or "")
            datum, uhrzeit = (anker.group(1) if anker else _tagesdatum(el.get_text(" ", strip=True), heute)), None
            continue
        if "d-flex" in klassen and datum:
            zeit = re.fullmatch(r"(\d{1,2}):(\d{2})", el.get_text(" ", strip=True))
            if zeit:
                uhrzeit = f"{int(zeit.group(1)):02d}:{zeit.group(2)}"
            continue
        if "row" not in klassen or not datum:
            continue
        link = el.find("a", class_="spielplanlink", href=True)
        if not link or link.find_parent("div", class_="row") is not el:
            continue
        h2 = link.find("h2")
        titel = (h2.get_text(" ", strip=True) if h2 else link.get_text(" ", strip=True)).strip()
        kuenstler_el = link.find("div", class_="text-uppercase")
        kuenstler = kuenstler_el.get_text(" ", strip=True) if kuenstler_el else ""
        if kuenstler and kuenstler.lower() not in titel.lower():
            titel = f"{titel} – {kuenstler}"
        if len(titel) < 3 or date.fromisoformat(datum) < heute:
            continue
        ort = ORT_STANDARD
        for venue_link in el.find_all("a", href=True):
            if any(k in venue_link["href"] for k in ("g.page", "maps", "goo.gl")):
                ort = _ort_erkennen(venue_link.get_text(strip=True)) if venue_link.get_text(strip=True) else ORT_STANDARD
                break
        bild_el = el.find("img")
        bild_url = (bild_el.get("data-src") or bild_el.get("src")) if bild_el else None
        if bild_url and bild_url.startswith("/"):
            bild_url = urljoin(BASE_URL, bild_url)
        if bild_url and (not bild_url.startswith("http") or bild_url.endswith("/img/lazy.png")):
            bild_url = None
        schluessel = f"{titel}_{datum}_{uhrzeit}"
        if schluessel in gesehen:
            continue
        gesehen.add(schluessel)
        events.append({
            "titel": titel,
            "datum": datum,
            "uhrzeit": uhrzeit,
            "ort": ort,
            "adresse": adresse_fuer(ort),
            "kategorie": KATEGORIE_STANDARD,
            "beschreibung": None,
            "preis": None,
            "quelle_name": QUELLE_NAME,
            "quelle_url": urljoin(BASE_URL, link["href"]),
            "bild_url": bild_url,
            "instagram_caption": None,
            "datum_bis": None,
            "ist_wiederkehrend": False,
            "status": "neu",
        })
    return events


def _events_aus_html(soup: BeautifulSoup, heute: date) -> list[dict]:
    """
    HTML-Fallback: Parst die /spielplan Seite.

    FFT-Struktur (Stand 2026-10):
    Events sind durch '* * *' getrennt, jeder Block enthält:
    - Datum wie "Do 01.10." und Uhrzeit wie "20:00"
    - Link zu /spielplan/<slug> (Titel)
    - Venue-Link (Google Maps)
    - Optionale Kategorie (Performance, Konzert, etc.)

    Args:
        soup: Geparste HTML-Seite
        heute: Heute-Datum für Filterung

    Returns:
        Liste von Event-Dicts
    """
    # Neuer Aufbau mit Tagesüberschriften (seit Ende November 2026)
    if soup.find("div", class_="daydef"):
        return _events_aus_tagesbloecken(soup, heute)

    events = []
    gesehene_schluessel: set[str] = set()

    for link in soup.find_all("a", href=True):
        href = link.get("href", "")
        if "/spielplan/" not in href or href.rstrip("/") == "/spielplan":
            continue
        if "/reihen-festivals/" in href:
            continue

        titel = link.get_text(strip=True)
        if not titel or len(titel) < 3:
            continue

        parent = link.parent
        if not parent:
            continue
        block = parent
        for _ in range(3):
            if block.parent and block.parent.name not in ("body", "html", "[document]"):
                block = block.parent
            else:
                break

        block_text = block.get_text("\n", strip=True)

        datum = None
        uhrzeit = None
        for zeile in block_text.split("\n"):
            zeile_s = zeile.strip()
            treffer = re.search(
                r"(?:Mo|Di|Mi|Do|Fr|Sa|So)\s+(\d{1,2})\.(\d{1,2})\.",
                zeile_s,
            )
            if treffer:
                tag = int(treffer.group(1))
                monat = int(treffer.group(2))
                kandidat = date(heute.year, monat, tag)
                if kandidat < heute - timedelta(days=30):
                    kandidat = date(heute.year + 1, monat, tag)
                datum = kandidat.isoformat()
                continue

            zeit_treffer = re.match(r"^(\d{1,2}):(\d{2})$", zeile_s)
            if zeit_treffer and not uhrzeit:
                stunde = int(zeit_treffer.group(1))
                minute = int(zeit_treffer.group(2))
                if 0 <= stunde <= 23 and 0 <= minute <= 59:
                    uhrzeit = f"{stunde:02d}:{minute:02d}"

        if not datum or date.fromisoformat(datum) < heute:
            continue

        ort = ORT_STANDARD
        for venue_link in block.find_all("a", href=True):
            vh = venue_link["href"]
            if "g.page" in vh or "maps" in vh or "goo.gl" in vh:
                venue_text = venue_link.get_text(strip=True)
                if venue_text:
                    ort = _ort_erkennen(venue_text)
                break

        quelle_url = urljoin(BASE_URL, href)

        bild_el = block.find("img")
        bild_url = None
        if bild_el:
            bild_url = bild_el.get("data-src") or bild_el.get("src")
            if bild_url and bild_url.startswith("/"):
                bild_url = urljoin(BASE_URL, bild_url)
            if bild_url and not bild_url.startswith("http"):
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
            "adresse": adresse_fuer(ort),
            "kategorie": KATEGORIE_STANDARD,
            "beschreibung": None,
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


def folgemonate(heute: date, enddatum: date) -> list[str]:
    """
    Erste Tage der Monate nach dem laufenden bis zum Fensterende (Plan Scraper-Nachlauf E6): „/spielplan“ zeigt nur den
    laufenden Monat – im Dezember endet er am 18.12. (Winterpause), der Januar steht unter „?date=2027-01-01“.
    """
    monate: list[str] = []
    jahr, monat = heute.year, heute.month
    while True:
        jahr, monat = (jahr + 1, 1) if monat == 12 else (jahr, monat + 1)
        erster = date(jahr, monat, 1)
        if erster > enddatum:
            return monate
        monate.append(erster.isoformat())


def monats_url(erster: str) -> str:
    """Spielplan eines Monats („2027-01-01“ → …/spielplan/?date=2027-01-01&kategorie=)."""
    return f"{BASE_URL}/spielplan/?date={erster}&kategorie="


def _ohne_doppelte(events: list[dict]) -> list[dict]:
    """Ein Termin steht nur einmal im Ergebnis, auch wenn zwei Monatsseiten ihn zeigen (Seite, Tag, Uhrzeit)."""
    gesehen: set[tuple] = set()
    ergebnis = []
    for e in events:
        schluessel = (e.get("quelle_url"), e.get("datum"), e.get("uhrzeit"))
        if schluessel not in gesehen:
            gesehen.add(schluessel)
            ergebnis.append(e)
    return ergebnis


def scrape() -> list[dict]:
    """
    Scrapt Veranstaltungen des FFT Düsseldorf.

    Strategie:
    1. JSON-LD structured data
    2. __NEXT_DATA__ (Next.js)
    3. HTML-Fallback

    Returns:
        Liste von Event-Dicts im DiesDasDüsseldorf Standard-Format.
    """
    heute = date.today()
    enddatum = vorschau_ende(QUELLE_NAME, heute)
    logger.info("Starte Scraper: %s", QUELLE_NAME)

    try:
        events: list[dict] = []
        html = seite_abrufen(PROGRAMM_URL, logger)
        if html is None:
            # Folgemonate trotzdem laden (Cursor-Prüfung Schritte 1–4, Befund 1)
            logger.warning("%s: Spielplan des laufenden Monats nicht abrufbar – lade nur Folgemonate", QUELLE_NAME)
        else:
            soup = BeautifulSoup(html, "html.parser")

            events = _events_aus_json_ld(soup, heute)
            logger.info("JSON-LD: %d Events gefunden", len(events))

            if not events:
                logger.warning("JSON-LD leer – versuche __NEXT_DATA__")
                events = _events_aus_next_data(soup, heute)
                logger.info("Next.js: %d Events gefunden", len(events))

            if not events:
                logger.warning("Next.js leer – versuche HTML-Fallback")
                events = _events_aus_html(soup, heute)
                logger.info("HTML-Fallback: %d Events gefunden", len(events))

        # Folgemonate bis zum Fensterende (seite_abrufen wartet je Abruf 2 s)
        for erster in folgemonate(heute, enddatum):
            monats_html = seite_abrufen(monats_url(erster), logger)
            if monats_html is None:
                logger.warning("%s: Monat %s nicht abrufbar", QUELLE_NAME, erster[:7])
                continue
            monat_events = _events_aus_html(BeautifulSoup(monats_html, "html.parser"), heute)
            logger.info("%s: Monat %s – %d Termine", QUELLE_NAME, erster[:7], len(monat_events))
            events += monat_events

        events = _ohne_doppelte([e for e in events if heute <= date.fromisoformat(e["datum"]) <= enddatum])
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
