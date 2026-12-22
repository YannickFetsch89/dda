"""
kunsthalle.py – DiesDasDüsseldorf
Scraper für die Kunsthalle Düsseldorf: Ausstellungen und Veranstaltungen.

Strategie:
1. Primär: JSON-LD structured data (schema.org/Event, ExhibitionEvent, VisualArtsEvent)
2. Fallback: HTML-Parsing der Veranstaltungs-Liste

URL: https://www.kunsthalle-duesseldorf.de/kalender/
Adresse: Grabbeplatz 4, 40213 Düsseldorf
Erstellt: 2026-03-06
"""
import json
import logging
import re
from datetime import date, timedelta
from typing import Optional
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from config import vorschau_ende
from scraper.utils.laufzeit import json_ld_zeitfelder
from scraper.utils.http_client import seite_abrufen
from scraper.utils.datum import datum_entfernen  # noqa: E402
from scraper.utils.jsonld_events import iso_tag, iso_uhrzeit  # noqa: E402

logger = logging.getLogger(__name__)

BASE_URL = "https://www.kunsthalle-duesseldorf.de"
LISTE_URL = "https://www.kunsthalle-duesseldorf.de/kalender/"
QUELLE_NAME = "Kunsthalle Düsseldorf"
ORT_STANDARD = "Kunsthalle Düsseldorf"
ADRESSE_STANDARD = "Grabbeplatz 4, 40213 Düsseldorf"
KATEGORIE_STANDARD = "kultur"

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

KATEGORIE_MAPPING = {
    "konzert": "musik", "musik": "musik", "live": "musik",
    "party": "nightlife", "club": "nightlife",
    "theater": "kultur", "ausstellung": "kultur", "kunst": "kultur",
    "kino": "kultur", "film": "kultur", "performance": "kultur",
    "workshop": "community", "vortrag": "community", "talk": "community",
    "festival": "musik",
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
    iso = iso_uhrzeit(text)  # JSON-LD „2026-12-19T19:30“: vor der Stunde steht „T“, keine Wortgrenze
    if iso:
        return iso
    treffer = re.search(r"\b(\d{1,2})[:\.](\d{2})\s*(?:Uhr)?", datum_entfernen(text), re.IGNORECASE)
    if treffer:
        stunde, minute = int(treffer.group(1)), int(treffer.group(2))
        if 0 <= stunde <= 23 and 0 <= minute <= 59:
            return f"{stunde:02d}:{minute:02d}"
    return None


def _kategorie_erkennen(text: str) -> str:
    """
    Mappt Texte auf DiesDasDüsseldorf-Kategorien.

    Args:
        text: Kategorie- oder Titeltext

    Returns:
        Gültige Kategorie
    """
    if not text:
        return KATEGORIE_STANDARD
    text_klein = text.lower()
    for schluessel, kategorie in KATEGORIE_MAPPING.items():
        if schluessel in text_klein:
            return kategorie
    return KATEGORIE_STANDARD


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
            if eintrag.get("@type") not in ("Event", "ExhibitionEvent", "VisualArtsEvent", "MusicEvent"):
                continue

            titel = eintrag.get("name", "").strip()
            if not titel:
                continue

            datum_roh = eintrag.get("startDate") or eintrag.get("startDateTime")
            # ISO-Angaben mit Zeitzone: Tag in Ortszeit, passend zur umgerechneten Uhrzeit (Cursor-Befund 47)
            datum = iso_tag(datum_roh) or (_datum_parsen(str(datum_roh)) if datum_roh else None)
            ende_roh = eintrag.get("endDate")
            datum_bis = iso_tag(ende_roh) or (_datum_parsen(str(ende_roh)) if ende_roh else None)
            # Beginn vor heute nur verwerfen, wenn kein Ende ab heute da ist (laufende Ausstellung, Plan Ausstellungen 4.1)
            zeit = json_ld_zeitfelder(datum, datum_bis, _uhrzeit_parsen(str(datum_roh)), heute)
            if zeit is None:
                continue
            uhrzeit = zeit["uhrzeit"]

            url_roh = eintrag.get("url")
            quelle_url = str(url_roh) if url_roh else LISTE_URL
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

            kategorie = _kategorie_erkennen(titel)

            schluessel = f"{titel}_{datum}"
            if schluessel in gesehene_schluessel:
                continue
            gesehene_schluessel.add(schluessel)

            events.append({
                "titel": titel,
                "datum": datum,
                "uhrzeit": uhrzeit,
                "ort": ORT_STANDARD,
                "adresse": ADRESSE_STANDARD,
                "kategorie": kategorie,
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


def _events_aus_html(soup: BeautifulSoup, heute: date) -> list[dict]:
    """
    Fallback: HTML-Parsing der Veranstaltungs-Karten.

    Sucht nach typischen Ausstellungs-/Event-Cards mit Klassen wie
    .event, .exhibition, .program-item, .veranstaltung oder article-Tags.

    Args:
        soup: Geparste HTML-Seite
        heute: Heute-Datum für Filterung

    Returns:
        Liste von Event-Dicts
    """
    events = []
    gesehene_schluessel: set[str] = set()

    # Kandidaten-Selektoren für Event-Karten
    kandidaten = (
        soup.select(".event")
        or soup.select(".exhibition")
        or soup.select(".program-item")
        or soup.select(".veranstaltung")
        or soup.select("article")
    )

    if not kandidaten:
        logger.warning("HTML-Fallback: Keine Event-Karten gefunden")
        return []

    for karte in kandidaten:
        # Titel extrahieren
        titel_tag = (
            karte.find(["h1", "h2", "h3", "h4"])
            or karte.find(class_=re.compile(r"title|titel|name|headline", re.I))
        )
        if not titel_tag:
            continue
        titel = titel_tag.get_text(strip=True)
        if not titel:
            continue

        # Datum extrahieren
        datum_tag = (
            karte.find(class_=re.compile(r"date|datum|zeit|time", re.I))
            or karte.find("time")
        )
        datum_text = ""
        if datum_tag:
            datum_text = datum_tag.get("datetime", "") or datum_tag.get_text(strip=True)

        # Falls kein explizites Datum-Tag: gesamten Karten-Text durchsuchen
        if not datum_text:
            datum_text = karte.get_text(" ", strip=True)

        datum = _datum_parsen(datum_text)
        if not datum or date.fromisoformat(datum) < heute:
            continue

        uhrzeit = _uhrzeit_parsen(datum_text)

        # URL extrahieren
        link_tag = karte.find("a", href=True)
        if link_tag:
            href = link_tag["href"]
            quelle_url = urljoin(BASE_URL, href) if not href.startswith("http") else href
        else:
            quelle_url = LISTE_URL

        # Beschreibung extrahieren
        beschreibung_tag = karte.find(class_=re.compile(r"desc|text|teaser|excerpt|inhalt", re.I))
        if beschreibung_tag:
            beschreibung = beschreibung_tag.get_text(strip=True)[:300]
        else:
            beschreibung = None

        # Bild extrahieren
        bild_tag = karte.find("img")
        bild_url = None
        if bild_tag:
            bild_src = bild_tag.get("src") or bild_tag.get("data-src")
            if bild_src:
                bild_url = urljoin(BASE_URL, bild_src) if not bild_src.startswith("http") else bild_src

        schluessel = f"{titel}_{datum}"
        if schluessel in gesehene_schluessel:
            continue
        gesehene_schluessel.add(schluessel)

        events.append({
            "titel": titel,
            "datum": datum,
            "uhrzeit": uhrzeit,
            "ort": ORT_STANDARD,
            "adresse": ADRESSE_STANDARD,
            "kategorie": _kategorie_erkennen(titel),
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


def scrape() -> list[dict]:
    """
    Scrapt Ausstellungen und Veranstaltungen der Kunsthalle Düsseldorf.

    Strategie:
    1. JSON-LD structured data
    2. HTML-Parsing als Fallback

    Returns:
        Liste von Event-Dicts im DiesDasDüsseldorf Standard-Format.
    """
    heute = date.today()
    enddatum = vorschau_ende(QUELLE_NAME, heute)
    logger.info("Starte Scraper: %s", QUELLE_NAME)

    try:
        html = seite_abrufen(LISTE_URL, logger)
        if html is None:
            return []

        soup = BeautifulSoup(html, "html.parser")

        events = _events_aus_json_ld(soup, heute)
        logger.info("JSON-LD: %d Events gefunden", len(events))

        if not events:
            logger.warning("JSON-LD leer – versuche HTML-Parsing")
            events = _events_aus_html(soup, heute)
            logger.info("HTML-Fallback: %d Events gefunden", len(events))

        events = [e for e in events if date.fromisoformat(e["datum"]) <= enddatum]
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
