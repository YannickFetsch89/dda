"""
startplatz.py – DiesDasDüsseldorf
Scraper für den STARTPLATZ Düsseldorf.
URL: https://www.startplatz.de/coworking-duesseldorf

STARTPLATZ ist der größte Startup-Inkubator NRW mit 300+ Events pro Jahr:
Workshops, Pitches, Meetups, Konferenzen. Viele Events sind öffentlich zugänglich.

Erstellt: 2026-04-02
"""
import logging
import re
from datetime import date
from typing import Optional
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from config import vorschau_ende
from scraper.utils.datum import datum_parsen, uhrzeit_parsen
from scraper.utils.http_client import seite_abrufen

logger = logging.getLogger(__name__)

BASE_URL = "https://www.startplatz.de"
EVENTS_URL = "https://www.startplatz.de/events"
QUELLE_NAME = "STARTPLATZ Düsseldorf"
ORT_STANDARD = "STARTPLATZ Düsseldorf"
ADRESSE_STANDARD = "Speditionstr. 1, 40221 Düsseldorf"
KATEGORIE_STANDARD = "community"

# Fallback-URLs
FALLBACK_URLS = [
    "https://www.startplatz.de/coworking-duesseldorf",
    BASE_URL,
]


def _event_aus_element(el, heute: date) -> Optional[dict]:
    """
    Extrahiert ein Event-Dict aus einem STARTPLATZ Event-Element.

    Args:
        el: BeautifulSoup-Element
        heute: Heutiges Datum für Filterung

    Returns:
        Event-Dict oder None
    """
    try:
        # Titel
        titel_el = (
            el.find("h2")
            or el.find("h3")
            or el.find("h4")
            or el.find(class_=lambda c: c and "title" in str(c).lower())
        )
        if not titel_el:
            return None
        titel = titel_el.get_text(strip=True)
        if not titel:
            return None

        # URL
        link_el = el.find("a", href=True)
        if link_el:
            href = link_el["href"]
            quelle_url = urljoin(BASE_URL, href) if not href.startswith("http") else href
        else:
            quelle_url = EVENTS_URL

        # Datum und Uhrzeit
        datum = None
        uhrzeit = None

        zeit_el = el.find("time")
        if zeit_el:
            datetime_attr = zeit_el.get("datetime", "")
            datum = datum_parsen(datetime_attr) or datum_parsen(zeit_el.get_text(strip=True))
            uhrzeit = uhrzeit_parsen(datetime_attr) or uhrzeit_parsen(zeit_el.get_text(strip=True))

        if not datum:
            for text_el in el.find_all(True):
                text = text_el.get_text(strip=True)
                datum_kandidat = datum_parsen(text)
                if datum_kandidat:
                    datum = datum_kandidat
                    if not uhrzeit:
                        uhrzeit = uhrzeit_parsen(text)
                    break

        if not datum:
            return None

        if date.fromisoformat(datum) < heute:
            return None

        # Preis
        preis = None
        alle_texte_el = el.find_all(True)
        for text_el in alle_texte_el:
            text = text_el.get_text(strip=True)
            if any(p in text.lower() for p in ["kostenlos", "frei", "gratis", "€", "kostenfrei"]):
                if len(text) < 60:
                    preis = text
                    break

        # Kategorie verfeinern
        kategorie = KATEGORIE_STANDARD
        alle_texte = el.get_text(" ", strip=True).lower()
        if "pitch" in alle_texte or "startup" in alle_texte or "gründer" in alle_texte:
            kategorie = "community"
        elif "workshop" in alle_texte:
            kategorie = "community"

        # Beschreibung
        beschreibung = None
        beschr_el = el.find("p")
        if beschr_el:
            beschreibung = beschr_el.get_text(strip=True)[:300] or None

        # STARTPLATZ hat auch einen Kölner Standort; dessen Events stehen mit im Kalender, bekamen aber die Düsseldorfer
        # Adresse (Befund 20.11.2026: „AI Coding Hackathon … Köln“). Köln im Titel als eigenes Wort → nicht übernehmen.
        if re.search(r"(?<![\w-])(Köln|Koeln|Cologne)(?![\w-])", titel, re.IGNORECASE):
            return None

        # Bild
        bild_url = None
        bild_el = el.find("img")
        if bild_el:
            bild_url = (
                bild_el.get("data-src")
                or bild_el.get("data-original")
                or bild_el.get("src")
            )
            if bild_url and not bild_url.startswith("http"):
                bild_url = urljoin(BASE_URL, bild_url)

        return {
            "titel": titel,
            "datum": datum,
            "uhrzeit": uhrzeit,
            "ort": ORT_STANDARD,
            "adresse": ADRESSE_STANDARD,
            "kategorie": kategorie,
            "beschreibung": beschreibung,
            "preis": preis,
            "quelle_name": QUELLE_NAME,
            "quelle_url": quelle_url,
            "bild_url": bild_url,
            "instagram_caption": None,
            "datum_bis": None,
            "ist_wiederkehrend": False,
            "status": "neu",
        }

    except Exception as fehler:
        logger.error("Fehler beim Parsen eines STARTPLATZ-Events: %s", str(fehler))
        return None


def _events_aus_karten(soup: BeautifulSoup, heute: date) -> list[dict]:
    """
    Eventseite seit Ende November 2026: je Termin `div.event-searchable` mit `data-loc` (duesseldorf, koeln, online)
    und `data-search` (endet auf das Datum „03.12.2026“), darin `div.event-card` mit Titel (`h4.event-card-title`),
    „03. Dez · Do · 09:30“ (`.event-card-date`), „Düsseldorf · Kostenlos“ (`.event-card-meta`), Link
    (`a.event-card-stretch`) und Bild. Übernommen werden nur Düsseldorfer Termine.
    """
    events: list[dict] = []
    gesehen: set[str] = set()
    for box in soup.find_all("div", attrs={"data-loc": "duesseldorf"}):
        karte = box.find("div", class_="event-card")
        titel_el = karte.find(class_="event-card-title") if karte else None
        if not titel_el:
            continue
        titel = titel_el.get_text(" ", strip=True)
        datum_treffer = re.search(r"(\d{2})\.(\d{2})\.(\d{4})\s*$", box.get("data-search") or "")
        if not titel or not datum_treffer:
            continue
        try:
            datum = date(int(datum_treffer.group(3)), int(datum_treffer.group(2)), int(datum_treffer.group(1)))
        except ValueError:
            continue
        if datum < heute:
            continue
        zeile = karte.find(class_="event-card-date")
        zeit = re.search(r"(\d{1,2}):(\d{2})", zeile.get_text(" ", strip=True) if zeile else "")
        meta = karte.find(class_="event-card-meta")
        meta_text = meta.get_text(" ", strip=True).lower() if meta else ""
        link = karte.find("a", class_="event-card-stretch", href=True) or karte.find("a", href=True)
        bild = karte.find("img", class_="event-card-img")
        schluessel = f"{titel}_{datum.isoformat()}"
        if schluessel in gesehen:
            continue
        gesehen.add(schluessel)
        events.append({
            "titel": titel,
            "datum": datum.isoformat(),
            "uhrzeit": f"{int(zeit.group(1)):02d}:{zeit.group(2)}" if zeit else None,
            "ort": ORT_STANDARD,
            "adresse": ADRESSE_STANDARD,
            "kategorie": KATEGORIE_STANDARD,
            "beschreibung": None,
            "preis": "kostenlos" if "kostenlos" in meta_text else None,
            "quelle_name": QUELLE_NAME,
            "quelle_url": urljoin(BASE_URL, link["href"]) if link else EVENTS_URL,
            "bild_url": bild.get("src") if bild and (bild.get("src") or "").startswith("http") else None,
            "instagram_caption": None,
            "datum_bis": None,
            "ist_wiederkehrend": False,
            "status": "neu",
        })
    return events


def scrape() -> list[dict]:
    """
    Scrapt Events vom STARTPLATZ Düsseldorf.

    Größter Startup-Inkubator NRW, 300+ Events/Jahr.
    Öffentlich zugängliche Workshops, Pitches, Meetups, Konferenzen.

    Returns:
        Liste von Event-Dicts im DiesDasDüsseldorf Standard-Format.
    """
    events = []
    heute = date.today()
    logger.info("Starte Scraper: %s", QUELLE_NAME)

    alle_urls = [EVENTS_URL] + FALLBACK_URLS

    for url in alle_urls:
        try:
            html = seite_abrufen(url, logger)
            if html is None:
                logger.warning("STARTPLATZ URL nicht erreichbar: %s", url)
                continue

            soup = BeautifulSoup(html, "html.parser")

            # Karten-Aufbau seit Ende November 2026 (Lauf 30.11.: 0 Einträge mit der alten Suche)
            if soup.find("div", attrs={"data-loc": True}):
                events = _events_aus_karten(soup, heute)
                logger.info("STARTPLATZ (%s): %d Düsseldorfer Termine aus den Karten", url, len(events))
                break

            # Event-Elemente suchen
            event_elemente = (
                soup.find_all("article")
                or soup.find_all(class_=lambda c: c and "event" in " ".join(c).lower() if c else False)
                or soup.find_all("div", class_=lambda c: c and ("card" in " ".join(c).lower() or "item" in " ".join(c).lower()) if c else False)
            )

            logger.info("STARTPLATZ (%s): %d Einträge gefunden", url, len(event_elemente))

            if event_elemente:
                gesehene_schluessel: set[str] = set()
                for el in event_elemente:
                    event = _event_aus_element(el, heute)
                    if event:
                        schluessel = f"{event['titel']}_{event['datum']}"
                        if schluessel not in gesehene_schluessel:
                            gesehene_schluessel.add(schluessel)
                            events.append(event)
                if events:
                    break

        except Exception as fehler:
            logger.error("Fehler beim Scrapen von %s: %s", url, str(fehler))

    # Vorschau-Fenster (vorschau_ende, Zeitraum je Quelle)
    enddatum = vorschau_ende(QUELLE_NAME, heute)
    events = [e for e in events if date.fromisoformat(e["datum"]) <= enddatum]

    logger.info("Scraper %s fertig: %d Events gefunden", QUELLE_NAME, len(events))
    return events


if __name__ == "__main__":
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )
    import json
    ergebnisse = scrape()
    print(f"\n=== {len(ergebnisse)} Events gefunden ===\n")
    for e in ergebnisse[:3]:
        print(json.dumps(e, ensure_ascii=False, indent=2))
        print()
