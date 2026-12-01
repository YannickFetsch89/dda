"""
nrw_forum.py – DiesDasDüsseldorf
Scraper für das NRW-Forum Düsseldorf: Ausstellungen und Veranstaltungen.

Die Website nutzt Lit Web Components mit Shadow DOM, daher werden
Events direkt über Playwright's JavaScript-Evaluation extrahiert.

URL: https://www.nrw-forum.de/veranstaltungen
Adresse: Ehrenhof 2, 40479 Düsseldorf
Erstellt: 2026-03-05
"""
import logging
import re
from datetime import date
from typing import Optional
from urllib.parse import urljoin

from config import vorschau_ende
from scraper.utils.ticket_link import ticket_link, ticket_link_haus

logger = logging.getLogger(__name__)

BASE_URL = "https://www.nrw-forum.de"
LISTE_URL = "https://www.nrw-forum.de/veranstaltungen"
QUELLE_NAME = "NRW-Forum Düsseldorf"
ORT_STANDARD = "NRW-Forum Düsseldorf"
ADRESSE_STANDARD = "Ehrenhof 2, 40479 Düsseldorf"
KATEGORIE_STANDARD = "kultur"

USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/120.0.0.0 Safari/537.36"
)

MONAT_MAP: dict[str, int] = {
    "januar": 1, "februar": 2, "märz": 3, "april": 4,
    "mai": 5, "juni": 6, "juli": 7, "august": 8,
    "september": 9, "oktober": 10, "november": 11, "dezember": 12,
}

KATEGORIE_MAPPING = {
    "konzert": "musik", "musik": "musik", "live": "musik",
    "party": "nightlife", "club": "nightlife",
    "theater": "kultur", "ausstellung": "kultur", "kunst": "kultur",
    "kino": "kultur", "film": "kultur", "digital": "kultur",
    "workshop": "community", "vortrag": "community", "talk": "community",
    "festival": "musik",
    "kinder": "family", "familie": "family", "jugendliche": "family",
    "führung": "kultur",
}


def _datum_parsen(text: str) -> Optional[str]:
    """
    Wandelt NRW-Forum-Datumsformat '27. Oktober 2026' in ISO 8601 um.
    """
    if not text:
        return None
    bereinigt = text.strip().lower()
    treffer = re.search(r"(\d{1,2})\.\s*([a-zäöüß]+)\s*(\d{4})", bereinigt)
    if treffer:
        tag = int(treffer.group(1))
        monat = MONAT_MAP.get(treffer.group(2))
        jahr = int(treffer.group(3))
        if monat:
            try:
                return date(jahr, monat, tag).isoformat()
            except ValueError:
                return None
    return None


def _uhrzeit_parsen(text: str) -> Optional[str]:
    """
    Extrahiert Uhrzeit aus Text wie '10:00 Uhr'.
    """
    if not text:
        return None
    treffer = re.search(r"(\d{1,2}):(\d{2})", text)
    if treffer:
        stunde, minute = int(treffer.group(1)), int(treffer.group(2))
        if 0 <= stunde <= 23 and 0 <= minute <= 59:
            return f"{stunde:02d}:{minute:02d}"
    return None


def _kategorie_erkennen(text: str) -> str:
    """
    Mappt Texte auf DiesDasDüsseldorf-Kategorien.
    """
    if not text:
        return KATEGORIE_STANDARD
    text_klein = text.lower()
    for schluessel, kategorie in KATEGORIE_MAPPING.items():
        if schluessel in text_klein:
            return kategorie
    return KATEGORIE_STANDARD


def _ticket_url(href: Optional[str]) -> Optional[str]:
    """
    Ticket-Link aus dem Button „Tickets“ eines Termins. Das NRW-Forum verkauft über den Shop des Kunstpalasts
    (www.kunstpalast.de/de/shop/ticketauswahl-nrw-forum/?e=<Termin>) – ein Shop-Pfad, den
    scraper/utils/ticket_link.py nicht kennt; daher zählt hier auch eine http(s)-URL mit „/shop/“ im Pfad.
    """
    try:
        if not href:
            return None
        url = ticket_link(href, BASE_URL)
        if url:
            return url
        absolut = urljoin(BASE_URL + "/", href.strip())
        if "/shop/" in absolut and ticket_link_haus(absolut):
            return ticket_link_haus(absolut)
    except Exception as fehler:  # Ticket-Link ist Zusatz – darf den Termin nie verhindern
        logger.debug("NRW-Forum: Ticket-Link nicht lesbar: %s", fehler)
    return None


def scrape() -> list[dict]:
    """
    Scrapt Veranstaltungen des NRW-Forums Düsseldorf.

    Die Website nutzt Lit Web Components mit Shadow DOM.
    Events werden über JavaScript-Evaluation direkt aus dem Shadow DOM
    des <nrwf-dates>-Elements extrahiert.
    """
    import time
    from playwright.sync_api import sync_playwright

    heute = date.today()
    enddatum = vorschau_ende(QUELLE_NAME, heute)
    logger.info("Starte Scraper: %s", QUELLE_NAME)

    rohdaten = []
    try:
        time.sleep(2)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            seite = browser.new_page(user_agent=USER_AGENT)
            try:
                seite.goto(LISTE_URL, timeout=30000, wait_until="networkidle")
                seite.wait_for_timeout(3000)

                # Seit Ende November 2026 stehen zwei Bausteine auf der Seite: „Highlights“ (Attribut highlights) und
                # „Kalender“. Gelesen wird der Kalender; nur wenn es ihn nicht gibt, alle Bausteine (Doppelte fallen
                # unten über den Schlüssel Titel+Datum weg). Vorher las der Scraper nur den ersten → 0 Events.
                rohdaten = seite.evaluate("""() => {
                    let alle = Array.from(document.querySelectorAll('nrwf-dates')).filter(h => h.shadowRoot);
                    let kalender = alle.filter(h => !h.hasAttribute('highlights'));
                    let hosts = kalender.length ? kalender : alle;
                    let items = hosts.flatMap(h => Array.from(h.shadowRoot.querySelectorAll('.list-item')));
                    return items.map(el => {
                        let btn = el.querySelector('sl-button[href]');
                        let tbtn = Array.from(el.querySelectorAll('sl-button[href], a[href]'))
                            .find(b => /ticket|karten/i.test(b.textContent || ''));
                        return {
                            date: el.querySelector('.when div')?.textContent?.trim() || '',
                            time: el.querySelector('.when small:last-child')?.textContent?.trim() || '',
                            title: el.querySelector('.title-block h2')?.textContent?.trim() || '',
                            subtitle: el.querySelector('.title-block small')?.textContent?.trim() || '',
                            venue: el.querySelector('.venue-block small')?.textContent?.trim() || '',
                            img: el.querySelector('.thumb img')?.src || null,
                            href: btn ? btn.getAttribute('href') : null,
                            ticket: tbtn ? tbtn.getAttribute('href') : null,
                        };
                    });
                }""")

            except Exception as fehler:
                logger.error("Playwright Fehler: %s", fehler)
            finally:
                browser.close()
    except Exception as fehler:
        logger.error("Playwright konnte nicht gestartet werden: %s", fehler)
        return []

    if not rohdaten:
        logger.warning("Keine Events im Shadow DOM gefunden")
        return []

    logger.info("NRW-Forum: %d Roheinträge aus Shadow DOM", len(rohdaten))

    events = []
    gesehene_schluessel: set[str] = set()

    for eintrag in rohdaten:
        try:
            titel = eintrag.get("title", "").strip()
            if not titel or len(titel) < 3:
                continue

            datum = _datum_parsen(eintrag.get("date", ""))
            if not datum:
                continue

            datum_obj = date.fromisoformat(datum)
            if datum_obj < heute or datum_obj > enddatum:
                continue

            uhrzeit = _uhrzeit_parsen(eintrag.get("time", ""))

            href = eintrag.get("href")
            quelle_url = (BASE_URL + href) if href else LISTE_URL

            subtitle = eintrag.get("subtitle", "").strip()
            beschreibung = subtitle[:300] if subtitle else None

            venue = eintrag.get("venue", "").strip()
            ort = venue if venue else ORT_STANDARD

            bild_url = eintrag.get("img")
            if bild_url and not bild_url.startswith("http"):
                bild_url = None

            kategorie = _kategorie_erkennen(titel + " " + (subtitle or ""))

            schluessel = f"{titel}_{datum}"
            if schluessel in gesehene_schluessel:
                continue
            gesehene_schluessel.add(schluessel)

            events.append({
                "titel": titel,
                "datum": datum,
                "uhrzeit": uhrzeit,
                "ort": ort,
                "adresse": ADRESSE_STANDARD,
                "kategorie": kategorie,
                "beschreibung": beschreibung,
                "preis": None,
                "quelle_name": QUELLE_NAME,
                "quelle_url": quelle_url,
                "ticket_url": _ticket_url(eintrag.get("ticket")),
                "bild_url": bild_url,
                "instagram_caption": None,
                "datum_bis": None,
                "ist_wiederkehrend": False,
                "status": "neu",
            })

        except Exception as fehler:
            logger.error("Fehler beim Parsen: %s", str(fehler))
            continue

    logger.info("Scraper %s fertig: %d Events", QUELLE_NAME, len(events))
    return events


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
