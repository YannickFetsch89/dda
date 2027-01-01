"""
insel_hombroich.py – DiesDasDüsseldorf
Scraper für die Stiftung Insel Hombroich in Neuss (Museum Insel Hombroich und Raketenstation Hombroich).
Quelle: WordPress-Plugin „The Events Calendar“, REST-API https://www.inselhombroich.de/wp-json/tribe/events/v1/events
(Plan docs/plan-quellen-ausbau-2026-11-23.md, Schritt V1, Welle A).

robots.txt (geprüft am 24.11.2026): „User-agent: * / Disallow: /wp-admin/ / Allow: /wp-admin/admin-ajax.php“ –
die REST-API (/wp-json/…) ist erlaubt, kein Crawl-delay. Wir halten mindestens 2 s zwischen den Anfragen ein.

Besonderheiten der API:
- Die Website ist zweisprachig (WPML): jeder Termin steht einmal deutsch und einmal englisch in der API. Wir fragen
  nur die deutschen Veranstaltungs-Kategorien ab (KATEGORIEN_DE: „Veranstaltung“ mit allen Unterkategorien wie
  Konzert, Lesung, Führung, Screening, Offenes Gastatelier sowie „Führung“) und verwerfen beim Lesen zusätzlich alles,
  was eine englische Kategorie trägt („event“, „ausstellung-en“, „permanent-exhibition“ oder Elternkategorie 71).
- Ausstellungen stehen als täglicher Eintrag mit Öffnungszeiten im Kalender (z. B. „Wachhaus #23“ jeden Tag
  10–18 Uhr). Das sind keine Einzeltermine – in der Termin-Abfrage werden Einträge nur mit Ausstellungs-Kategorie
  ausgelassen.
- Ausstellungen (Plan Ausstellungen Häuser 2, Schritt 3, 29.12.2026): eigene Abfrage der Kategorie 20 („Ausstellung“
  DE) ab heute − AUSSTELLUNG_RUECKBLICK_TAGE, ohne Ende, höchstens MAX_SEITEN_AUSSTELLUNG Seiten. Je Slug
  (/event/<slug>/<datum>/) eine Laufzeit-Zeile ohne Uhrzeit; Slugs mit gleichem Titel am gleichen Ort und
  überschneidenden Öffnungstagen (Lücke ≤ SLUG_LUECKE_TAGE) werden eine Zeile (Wachhaus #22, Bau-Notiz D6), eine
  spätere Wiederauflage bleibt eigene Zeile. Beginn = „Eröffnung am|: <Tag>. <Monat> [<Jahr>]“ aus der
  Beschreibung (ohne Jahr: das jüngste solche Datum, das nicht nach dem frühesten Öffnungstag liegt), sonst frühester
  Öffnungstag, nie später als dieser; Ende = spätester Öffnungstag. Vergangene Öffnungstage zählen mit, das Fenster
  (Beginn ≤ Fensterende, Ende ≥ heute) gilt für die fertige Zeile. Nur vollständige Abfragen zählen: fehlt eine Seite
  oder greift die Seitengrenze, gibt es in diesem Lauf keine Ausstellungen (Warnung), gespeicherte Zeilen bleiben.
- Die Veranstaltungsorte haben in der API keine Adresse, nur Namen wie „Turmgebäude, Raketenstation“. Steht
  „Raketenstation“ im Ortsnamen, ist der Ort „Raketenstation Hombroich“, sonst „Museum Insel Hombroich“. Adressen von
  der Anreise-Seite der Website (/de/besuch/anreise/, 24.11.2026).
- Orte fremder Häuser (Skulpturenhalle Neuss der Thomas Schütte Stiftung, Langen Foundation) werden ausgelassen –
  sie gehören weder zum Museum noch zur Raketenstation (bisher nur Ausstellungen dort).

Erstellt: 2026-11-24
"""
import json
import logging
import re
from datetime import date, timedelta
from typing import Optional
from urllib.parse import urlparse

from config import vorschau_ende
from scraper.utils.http_client import seite_abrufen
from scraper.utils.laufzeit import laufzeit_felder
from scraper.utils.wp_tribe import PFAD, PRO_SEITE, _text, termin_aus_tribe

logger = logging.getLogger(__name__)

QUELLE_NAME = "Insel Hombroich"
BASIS_URL = "https://www.inselhombroich.de"
PROGRAMM_URL = "https://www.inselhombroich.de/de/besuch/kalender/"

ORT_RAKETENSTATION = "Raketenstation Hombroich"
ADRESSE_RAKETENSTATION = "Raketenstation Hombroich 4, 41472 Neuss"
ORT_MUSEUM = "Museum Insel Hombroich"
ADRESSE_MUSEUM = "Minkel 2, 41472 Neuss"

# Deutsche Kategorien in der Tribe-API: 22 = „Veranstaltung“ (die API liefert Unterkategorien mit), 43 = „Führung“
KATEGORIEN_DE = "22,43"
# Englische Kategorien (zweite Sprachfassung desselben Termins)
SLUGS_ENGLISCH = {"event", "ausstellung-en", "permanent-exhibition"}
ELTERN_ENGLISCH = 71
# Reine Ausstellungs-Kategorien (tägliche Öffnungszeiten, keine Einzeltermine)
SLUGS_AUSSTELLUNG = {"ausstellung-de", "ausstellung-en", "dauerausstellung", "permanent-exhibition"}
# Orte anderer Häuser, die im Kalender der Stiftung mit auftauchen
FREMDE_ORTE = re.compile(r"skulpturenhalle|langen foundation", re.I)

MAX_SEITEN = 15
WARTEZEIT = 2.0

# Ausstellungen (Plan Häuser 2, Schritt 3): Kategorie 20 = „Ausstellung“ DE, täglicher Eintrag je Öffnungstag
KATEGORIE_AUSSTELLUNG = "20"
AUSSTELLUNG_RUECKBLICK_TAGE = 180
MAX_SEITEN_AUSSTELLUNG = 25
SLUG_LUECKE_TAGE = 7    # gleicher Titel + Ort unter zwei Slugs: so weit dürfen die Öffnungstage auseinanderliegen

_MONATE = {"januar": 1, "februar": 2, "märz": 3, "maerz": 3, "april": 4, "mai": 5, "juni": 6, "juli": 7,
           "august": 8, "september": 9, "oktober": 10, "november": 11, "dezember": 12}
# Nur „Eröffnung am 1. November“ / „Eröffnung: 6. September 2026“ – nicht „Eröffnung des Projektes …“ (Befund 9)
_EROEFFNUNG = re.compile(r"Er(?:ö|oe)ffnung(?:\s+am|\s*:)\s*(\d{1,2})\.\s*(" + "|".join(_MONATE) + r")\b(?:\s+(\d{4}))?",
                         re.I)
_SLUG = re.compile(r"^(.*?/event/([^/?#]+)/)")

_ABGESAGT = re.compile(r"\b(abgesagt|entfällt|fällt aus|cancelled|canceled)\b", re.I)


def _kategorien(e: dict) -> list[dict]:
    return [c for c in (e.get("categories") or []) if isinstance(c, dict)]


def _ist_englisch(e: dict) -> bool:
    """True, wenn der Eintrag die englische Sprachfassung ist."""
    return any(c.get("slug") in SLUGS_ENGLISCH or c.get("parent") == ELTERN_ENGLISCH for c in _kategorien(e))


def _nur_ausstellung(e: dict) -> bool:
    """True, wenn der Eintrag ausschließlich Ausstellungs-Kategorien trägt (Öffnungstag einer Ausstellung)."""
    slugs = {c.get("slug") for c in _kategorien(e)}
    return bool(slugs) and slugs <= SLUGS_AUSSTELLUNG


def _ortsnamen(e: dict) -> list[str]:
    """Alle Ortsnamen des Eintrags (venue ist ein Objekt, eine Liste von Objekten oder leer)."""
    venue = e.get("venue")
    liste = venue if isinstance(venue, list) else [venue] if isinstance(venue, dict) else []
    return [str(v.get("venue") or "").strip() for v in liste if isinstance(v, dict) and v.get("venue")]


def _ort_und_adresse(e: dict) -> Optional[tuple[str, str]]:
    """(ort, adresse) nach der Regel Raketenstation/Museum – None bei Orten fremder Häuser."""
    namen = _ortsnamen(e)
    if any("raketenstation" in n.lower() for n in namen):
        return ORT_RAKETENSTATION, ADRESSE_RAKETENSTATION
    if any(FREMDE_ORTE.search(n) for n in namen):
        return None
    return ORT_MUSEUM, ADRESSE_MUSEUM


def _kategorie(titel: str, e: dict) -> str:
    """Kinder/Familie → family, Konzerte → musik, Workshops → community, sonst (Führungen, Lesungen …) kultur."""
    slugs = {c.get("slug") for c in _kategorien(e)}
    t = titel.lower()
    if re.search(r"kinder|famili", t):
        return "family"
    if "konzert" in slugs or re.search(r"konzert|festival", t):
        return "musik"
    if re.search(r"workshop|werkstatt|mitmach", t):
        return "community"
    return "kultur"


def _eigenes_bild(url: Optional[str]) -> Optional[str]:
    """Nur Bilder von der Website der Stiftung übernehmen."""
    if not url:
        return None
    host = urlparse(url).netloc.lower()
    return url if host == "inselhombroich.de" or host.endswith(".inselhombroich.de") else None


def _termine_aus_api(events: list[dict], heute: date, enddatum: date) -> list[dict]:
    """Rohe Einträge der Tribe-API → Event-Dicts im Projektformat (nur deutsche Einzeltermine im Zeitfenster)."""
    ergebnis: list[dict] = []
    gesehen: set[tuple] = set()
    for e in events:
        if not isinstance(e, dict):
            continue
        if e.get("status") not in (None, "publish") or e.get("hide_from_listings"):
            continue
        if _ist_englisch(e) or _nur_ausstellung(e):
            continue
        roh = termin_aus_tribe(e)
        if not roh:
            continue
        titel = roh["titel"]
        if _ABGESAGT.search(titel):
            logger.debug("Insel Hombroich: abgesagt, ausgelassen: %s", titel)
            continue
        try:
            start = date.fromisoformat(roh["start"])
        except ValueError:
            continue
        if start < heute or start > enddatum:
            continue
        ort_adresse = _ort_und_adresse(e)
        if not ort_adresse:
            logger.debug("Insel Hombroich: Ort eines anderen Hauses, ausgelassen: %s (%s)", titel, _ortsnamen(e))
            continue
        ort, adresse = ort_adresse
        uhrzeit = roh["uhrzeit"]
        if uhrzeit == "00:00":
            uhrzeit = None
        schluessel = (titel.lower(), roh["start"], uhrzeit)
        if schluessel in gesehen:
            continue
        gesehen.add(schluessel)
        datum_bis = roh["ende"] if roh.get("ende") and roh["ende"] > roh["start"] else None
        event = {
            "titel": titel,
            "datum": roh["start"],
            "uhrzeit": uhrzeit,
            "ort": ort,
            "adresse": adresse,
            "kategorie": _kategorie(titel, e),
            "beschreibung": None,
            "preis": roh.get("preis"),
            "quelle_name": QUELLE_NAME,
            "quelle_url": roh.get("url") or PROGRAMM_URL,
            "bild_url": _eigenes_bild(roh.get("bild_url")),
            "bild_generiert": False,
            "status": "neu",
        }
        if datum_bis:
            event["datum_bis"] = datum_bis
        if roh.get("ganztaegig") and uhrzeit is None:
            event["ganztaegig"] = True  # „all_day“ im Kalender (Plan Ausstellungen D27)
        ergebnis.append(event)
    return ergebnis


def _eroeffnung(beschreibung: Optional[str], fruehester: date) -> Optional[date]:
    """Eröffnungsdatum aus der Beschreibung; ohne Jahr das jüngste solche Datum, das nicht nach `fruehester` liegt."""
    text = (_text(beschreibung) or "").replace("\u00ad", "")
    m = _EROEFFNUNG.search(text)
    if not m:
        return None
    tag, monat = int(m.group(1)), _MONATE[m.group(2).lower()]
    try:
        if m.group(3):
            return date(int(m.group(3)), monat, tag)
        kandidat = date(fruehester.year, monat, tag)
        return kandidat if kandidat <= fruehester else date(fruehester.year - 1, monat, tag)
    except ValueError:
        return None


def _gleiche_schau_zusammen(gruppen: list[dict]) -> list[dict]:
    """Slug-Gruppen mit gleichem Titel am gleichen Ort zusammenführen, wenn sich ihre Öffnungstage überschneiden
    oder höchstens SLUG_LUECKE_TAGE auseinanderliegen (Wachhaus #22 unter zwei Slugs, Bau-Notiz D6). Eine spätere
    Wiederauflage mit gleichem Titel bleibt eine eigene Zeile (Cursor-Prüfung Schritt 3, Befund niedrig)."""
    ergebnis: list[dict] = []
    letzte: dict[tuple, dict] = {}
    for g in sorted(gruppen, key=lambda x: min(x["tage"])):
        schluessel = (g["titel"].lower(), g["ort"][0])
        vorher = letzte.get(schluessel)
        if vorher and min(g["tage"]) <= max(vorher["tage"]) + timedelta(days=SLUG_LUECKE_TAGE):
            vorher["tage"].extend(g["tage"])   # Link, Beschreibung und Erster bleiben beim früheren Slug
            vorher["bild"] = vorher["bild"] or g["bild"]
            continue
        letzte[schluessel] = g
        ergebnis.append(g)
    return ergebnis


def _ausstellungen_aus_api(eintraege: list[dict], heute: date, enddatum: date) -> list[dict]:
    """Öffnungstage (Kategorie 20, vollständige Abfrage) → je Ausstellung eine Laufzeit-Zeile ohne Uhrzeit (rein)."""
    gruppen: dict[tuple, dict] = {}
    for e in eintraege:
        if not isinstance(e, dict) or e.get("status") not in (None, "publish") or e.get("hide_from_listings"):
            continue
        if _ist_englisch(e):
            continue
        roh = termin_aus_tribe(e)
        m = _SLUG.match(str(e.get("url") or ""))
        if not roh or not m or _ABGESAGT.search(roh["titel"]):
            continue
        ort_adresse = _ort_und_adresse(e)
        if not ort_adresse:
            continue   # Skulpturenhalle, Langen Foundation
        try:
            tag = date.fromisoformat(roh["start"])
        except ValueError:
            continue
        g = gruppen.setdefault(m.group(1), {"tage": [], "erster": None, "url": m.group(1), "ort": ort_adresse,
                                            "titel": roh["titel"], "bild": None, "beschreibung": None})
        g["tage"].append(tag)
        if g["erster"] is None or tag < g["erster"]:
            g["erster"], g["url"] = tag, m.group(1)
            g["beschreibung"] = e.get("description") or g["beschreibung"]
        g["bild"] = g["bild"] or _eigenes_bild(roh.get("bild_url"))

    ergebnis: list[dict] = []
    for g in _gleiche_schau_zusammen(list(gruppen.values())):
        fruehester, spaetester = min(g["tage"]), max(g["tage"])
        eroeffnung = _eroeffnung(g["beschreibung"], fruehester)
        beginn = min(eroeffnung, fruehester) if eroeffnung else fruehester
        felder = laufzeit_felder(beginn, spaetester, heute)
        if felder is None or beginn > enddatum:
            continue
        ort, adresse = g["ort"]
        ergebnis.append({
            "titel": g["titel"],
            **felder,
            "uhrzeit": None,
            "ort": ort,
            "adresse": adresse,
            "kategorie": "kultur",
            "beschreibung": None,
            "preis": None,
            "quelle_name": QUELLE_NAME,
            "quelle_url": g["url"],
            "bild_url": g["bild"],
            "bild_generiert": False,
            "status": "neu",
        })
    return sorted(ergebnis, key=lambda x: (x["datum"], x["titel"]))


def _ausstellungen_abrufen(von: date) -> Optional[list[dict]]:
    """Alle Öffnungstage der Kategorie Ausstellung ab `von`. None, wenn die Abfrage nicht vollständig ist
    (eine Seite fehlt oder ist kein JSON, oder mehr als MAX_SEITEN_AUSSTELLUNG Seiten) – Befund 4."""
    alle: list[dict] = []
    for seite in range(1, MAX_SEITEN_AUSSTELLUNG + 1):
        url = (f"{BASIS_URL}{PFAD}?start_date={von.isoformat()}&per_page={PRO_SEITE}&page={seite}"
               f"&categories={KATEGORIE_AUSSTELLUNG}")
        text = seite_abrufen(url, logger, wartezeit=WARTEZEIT)
        if text is None:
            logger.warning("Insel Hombroich unvollständig: Ausstellungen Seite %d nicht erreichbar – "
                           "keine Ausstellungen in diesem Lauf", seite)
            return None
        try:
            daten = json.loads(text)
        except json.JSONDecodeError:
            logger.warning("Insel Hombroich unvollständig: Ausstellungen Seite %d ohne JSON – "
                           "keine Ausstellungen in diesem Lauf", seite)
            return None
        alle.extend(daten.get("events") or [])
        if seite >= int(daten.get("total_pages") or 1) or not daten.get("next_rest_url"):
            return alle
    logger.warning("Insel Hombroich unvollständig: mehr als %d Seiten Ausstellungen – keine Ausstellungen in "
                   "diesem Lauf", MAX_SEITEN_AUSSTELLUNG)
    return None


def _api_abrufen(von: date, bis: date) -> Optional[list[dict]]:
    """Alle deutschen Veranstaltungs-Einträge zwischen von und bis (seitenweise, höchstens MAX_SEITEN Anfragen).
    None, wenn schon die erste Seite nicht erreichbar war."""
    alle: list[dict] = []
    for seite in range(1, MAX_SEITEN + 1):
        url = (f"{BASIS_URL}{PFAD}?start_date={von.isoformat()}&end_date={bis.isoformat()}"
               f"&per_page={PRO_SEITE}&page={seite}&categories={KATEGORIEN_DE}")
        text = seite_abrufen(url, logger, wartezeit=WARTEZEIT)
        if text is None:
            return None if seite == 1 else alle
        try:
            daten = json.loads(text)
        except json.JSONDecodeError:
            logger.warning("Insel Hombroich: keine JSON-Antwort von %s", url)
            return None if seite == 1 else alle
        alle.extend(daten.get("events") or [])
        if seite >= int(daten.get("total_pages") or 1):
            break
    return alle


def scrape() -> list[dict]:
    """Scrapt die Veranstaltungen der Stiftung Insel Hombroich (Museum Insel und Raketenstation)."""
    heute = date.today()
    logger.info("Starte Scraper: %s", QUELLE_NAME)
    try:
        enddatum = vorschau_ende(QUELLE_NAME, heute)
        roh = _api_abrufen(heute, enddatum)
        if roh is None:
            logger.error("Scraper %s: Tribe-API nicht erreichbar", QUELLE_NAME)
            return []
        events = _termine_aus_api(roh, heute, enddatum)
        if not events:
            logger.warning("Scraper %s: 0 Termine bei erreichbarer API (%d Rohdaten) – Seitenstruktur geändert?",
                           QUELLE_NAME, len(roh))
        try:
            tage = _ausstellungen_abrufen(heute - timedelta(days=AUSSTELLUNG_RUECKBLICK_TAGE))
            if tage is not None:
                ausstellungen = _ausstellungen_aus_api(tage, heute, enddatum)
                logger.info("%s: %d Ausstellung(en) aus %d Öffnungstagen", QUELLE_NAME, len(ausstellungen), len(tage))
                events.extend(ausstellungen)
        except Exception as fehler:  # Ausstellungen dürfen die Termine nicht kosten
            logger.warning("Scraper %s: Ausstellungen fehlgeschlagen: %s", QUELLE_NAME, fehler)
        logger.info("Scraper %s fertig: %d Events gefunden", QUELLE_NAME, len(events))
        return events
    except Exception as fehler:
        logger.error("Scraper %s fehlgeschlagen: %s", QUELLE_NAME, fehler)
        return []


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
    ergebnisse = scrape()
    print(f"\n=== {len(ergebnisse)} Events gefunden ===\n")
    for ev in ergebnisse[:3]:
        print(json.dumps(ev, ensure_ascii=False, indent=2))
