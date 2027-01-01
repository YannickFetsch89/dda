"""
visitduesseldorf.py – DiesDasDüsseldorf
Veranstaltungskalender von Visit Düsseldorf – komplett aus den Eventseiten der Sitemap (Toubiz-JSON).

Seit dem Quellen-Ausbau, Schritt V0 (Plan docs/plan-quellen-ausbau-2026-11-23.md, 3.2): Bis dahin las ein
Playwright-Scraper nur die erste Seite des Kalenders (≈ 10 Events je Lauf). Jede /event/-Seite enthält aber das
komplette Event als JSON (Kategorie, Ort mit Adresse, alle Termine). Den Abruf und Zwischenspeicher teilt sich dieses
Modul mit dem Führungs-Scraper (visitduesseldorf_fuehrungen.seiten_laden): geänderte Seiten werden je Lauf höchstens
einmal geladen. Führungen liefert weiter der Führungs-Scraper, hier bleiben sie außen vor.

Rang 3 (offizielles Portal, pipeline/quellen_rang.py): Liefert ein Haus dasselbe Event, wird das Haus Hauptquelle.
Zeitraum 120 Tage (config.VORSCHAU_TAGE). Beschreibung bleibt leer – den Text schreibt Schritt 3b aus der Eventseite
in eigenen Worten (pipeline/beschreibung_quellen.py).

robots.txt: /event/ und /sitemap.xml sind erlaubt (gesperrt sind nur /duesseldorf/offer, Warenkorb, /neos/).
Erstellt: 2026-02-24, neu gebaut 2026-11-24
"""
import json
import logging
import re
from datetime import date
from pathlib import Path
from typing import Optional

from config import vorschau_ende
from scraper.utils.laufzeit import ist_dauerausstellung
from scraper.tier1.visitduesseldorf_fuehrungen import (
    _preis,
    _treffpunkt,
    seiten_laden,
)

logger = logging.getLogger(__name__)

QUELLE_NAME = "VisitDüsseldorf"

# Toubiz-Kategorien (rootlineNames und secondaryCategories) → DDA-Kategorie; erste passende gewinnt
KATEGORIE_MAP = [
    ("kinder", "family"), ("familie", "family"),
    ("party", "nightlife"), ("club", "nightlife"), ("disco", "nightlife"),
    ("konzert", "musik"), ("musik", "musik"), ("jazz", "musik"), ("festival", "musik"),
    ("musical", "kultur"), ("oper", "kultur"), ("ballett", "kultur"), ("tanz", "kultur"), ("theater", "kultur"),
    ("aufführung", "kultur"), ("kabarett", "kultur"), ("comedy", "kultur"), ("lesung", "kultur"),
    ("vortrag", "kultur"), ("ausstellung", "kultur"), ("film", "kultur"), ("kino", "kultur"),
    ("sport", "sport"), ("lauf", "sport"),
    ("markt", "food"), ("kulinar", "food"), ("food", "food"), ("genuss", "food"),
    ("natur", "outdoor"), ("garten", "outdoor"),
    ("workshop", "community"), ("seminar", "community"), ("kurs", "community"), ("messe", "community"),
]
# Diese Kategorien gehören zum Führungs-Scraper bzw. zu den Museen (siehe visitduesseldorf_fuehrungen.py)
# Ganze Kategorienamen (Wörter), keine Teilstrings: „Aufführung“, „Vorführung“, „Filmvorführung“, „Einführung“ sind
# keine Führungen (Cursor-Prüfung V1; Kategorien im Bestand 24.11.: Führung, Stadt-, Museums-, Themenführung)
FUEHRUNG = frozenset({
    "führung", "führungen", "stadtführung", "stadtführungen", "museumsführung", "museumsführungen",
    "ausstellungsführung", "ausstellungsführungen", "themenführung", "themenführungen", "kinderführung",
    "kinderführungen", "familienführung", "familienführungen", "rundgang", "rundgänge", "stadtrundgang",
    "stadtrundgänge", "rundfahrt", "rundfahrten", "stadtrundfahrt", "stadtrundfahrten",
})
# Buchbare Angebote mit täglichen Terminen (Rhein-Schifffahrt, Hop-on-Hop-off …) sind keine Events – sie würden den
# Kalender mit Dutzenden Terminen je Angebot füllen (Probelauf 24.11.: 82 Termine „Panoramafahrt auf dem Rhein“)
AUSSCHLUSS = ("aktivität", "schifffahrt", "bustour")


def _kategorien(event: dict) -> list[str]:
    namen = [n for n in (event.get("category") or {}).get("rootlineNames") or [] if n and n.lower() != "event"]
    namen += [k.get("name") or "" for k in event.get("secondaryCategories") or []]
    return [n.lower() for n in namen if n]


def kategorie_zuordnen(event: dict) -> str:
    """DDA-Kategorie aus den Toubiz-Kategorien; ohne Treffer „sonstiges“ (die KI-Kategorisierung prüft nach)."""
    text = " ".join(_kategorien(event))
    for wort, kategorie in KATEGORIE_MAP:
        if wort in text:
            return kategorie
    return "sonstiges"


def ist_fuehrung(event: dict) -> bool:
    """Führung, Stadt-/Museumsführung, Rundgang – aber nicht „Aufführung“, „Vorführung“ oder „Einführung“."""
    return any(wort in FUEHRUNG for k in _kategorien(event) for wort in re.findall(r"\w+", k))


# ── Ausstellungen: eine Zeile statt Tageszeilen (Plan Ausstellungen 4.1, Nr. 24) ─────────────────────────────────────
WIEDERKEHREND = ("weekly", "daily")
WOCHENTAGE = {1: "Mo", 2: "Di", 3: "Mi", 4: "Do", 5: "Fr", 6: "Sa", 7: "So"}
HINWEIS_LAENGE = 60  # database/uhrzeit_hinweis_2026-11-26.sql: höchstens 60 Zeichen
HINWEIS_VIELE = "Öffnungszeiten auf der Seite des Hauses"


def _regeln(event: dict) -> list[dict]:
    """Wiederkehrende Öffnungsregeln (wöchentlich/täglich), ohne abgesagte."""
    return [i for i in event.get("dateIntervals") or []
            if i.get("type") in WIEDERKEHREND and not i.get("canceled") and not i.get("closed")]


def ist_ausstellung_mit_laufzeit(event: dict) -> bool:
    """
    Regel nach Nr. 24: Toubiz-Kategorie enthält „ausstellung“ (nicht die DDA-Kategorie kultur), Beginn vor Ende, und
    die Termine kommen aus wiederkehrenden Öffnungsregeln. Theater, Konzerte, Märkte mit lauter Einzelterminen bleiben
    Tageszeilen. Dauerausstellungen und „<Haus> Sammlung“ gehören nicht in den Kalender (Q3, Nr. 29).
    """
    erster, letzter = (event.get("firstDate") or {}).get("date"), (event.get("lastDate") or {}).get("date")
    if not erster or not letzter or erster >= letzter:
        return False
    if not any("ausstellung" in k for k in _kategorien(event)) or ist_dauerausstellung(event.get("name") or ""):
        return False
    return bool(_regeln(event))


# Zeitfenster-Ausstellungen (Plan Scraper-Nachlauf 2026-12-22, E1/F1): Toubiz-Kategorie „ausstellung“, aber keine
# Öffnungsregeln, nur buchbare Zeitfenster als Einzeltermine („Titanic: Eine Immersive Reise“, 91 Termine bis 04.04.).
# Bisher eine Tageszeile je Termin; die Zeiten wechseln (gespeichert 10:00, die Seite nannte am 22.12. „ab 16:00“).
ZEITFENSTER_TERMINE_MIN = 20
ZEITFENSTER_SPANNE_MIN_TAGE = 30
HINWEIS_ZEITFENSTER = "Zeitfenster-Tickets"


def _termin_tage(event: dict) -> list[str]:
    """Tage aktiver, nicht abgesagter Termine aus datesCache, sortiert."""
    return sorted({str(d.get("date"))[:10] for d in event.get("datesCache") or []
                   if d.get("date") and d.get("active", True) and not d.get("isCancelled") and not d.get("closed")})


# Gedächtnis erkannter Zeitfenster-Ausstellungen (Cursor-Prüfung Schritte 5–7, Befund 1): Toubiz zeigt nur künftige
# Termine – gegen Ende fiele die Titanic unter 20 Termine bzw. 30 Tage (ab März 2027) und zerfiele wieder in
# Tageszeilen. Liegt neben dem Zwischenspeicher der Eventseiten (data/visitduesseldorf, im Scraper-Job per
# actions/cache behalten): {url: {"beginn": frühester gesehener Termin}}. Fehlt die Datei, gilt die strenge Regel.
GEDAECHTNIS_DATEI = Path(__file__).resolve().parents[2] / "data" / "visitduesseldorf" / "zeitfenster.json"


def gedaechtnis_laden() -> dict:
    """Erkannte Zeitfenster-Ausstellungen {url: {"beginn": "JJJJ-MM-TT"}}; leer, wenn die Datei fehlt."""
    try:
        daten = json.loads(GEDAECHTNIS_DATEI.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    if not isinstance(daten, dict):
        return {}
    # Nur gültige Einträge {url: {"beginn": "JJJJ-MM-TT"}} – ein kaputter Eintrag bricht sonst den Scraper ab
    # (Cursor-Nachprüfung Schritte 5–7)
    return {url: {"beginn": wert["beginn"]} for url, wert in daten.items()
            if isinstance(url, str) and isinstance(wert, dict) and isinstance(wert.get("beginn"), str)
            and re.fullmatch(r"\d{4}-\d{2}-\d{2}", wert["beginn"])}


def gedaechtnis_speichern(gedaechtnis: dict) -> None:
    try:
        GEDAECHTNIS_DATEI.parent.mkdir(parents=True, exist_ok=True)
        GEDAECHTNIS_DATEI.write_text(json.dumps(gedaechtnis, ensure_ascii=False, indent=1), encoding="utf-8")
    except OSError as fehler:
        logger.warning("%s: Gedächtnis der Zeitfenster-Ausstellungen nicht schreibbar: %s", QUELLE_NAME, fehler)


def _zeitfenster_art(event: dict) -> bool:
    """Toubiz-Kategorie „ausstellung“, keine Dauerausstellung, keine Öffnungsregeln, kein Termin mit Ende-Uhrzeit."""
    if not any("ausstellung" in k for k in _kategorien(event)) or ist_dauerausstellung(event.get("name") or ""):
        return False
    return not _regeln(event) and not any(d.get("endAt") for d in event.get("datesCache") or [])


def ist_zeitfenster_ausstellung(event: dict, bekannt: bool = False) -> bool:
    """
    Ausstellung ohne Öffnungsregeln, deren Termine Zeitfenster sind: Toubiz-Kategorie „ausstellung“, keine
    wiederkehrenden Regeln, mindestens 20 Termine über mindestens 30 Tage, kein Termin mit Ende-Uhrzeit. Nur diese
    Kategorie – Führungen und Shows mit vielen Terminen (Stadtführungen, „Camden Chaos“) bleiben Termine.
    bekannt: die Seite wurde in einem früheren Lauf schon so erkannt (Gedächtnis) – dann reicht ein Termin.
    """
    if not _zeitfenster_art(event):
        return False
    tage = _termin_tage(event)
    if bekannt:
        return bool(tage)
    if len(tage) < ZEITFENSTER_TERMINE_MIN:
        return False
    return (date.fromisoformat(tage[-1]) - date.fromisoformat(tage[0])).days >= ZEITFENSTER_SPANNE_MIN_TAGE


def _zeitfenster_events(url: str, event: dict, heute: date, enddatum: date,
                        beginn: Optional[str] = None) -> list[dict]:
    """
    Eine Zeile vom ersten bis zum letzten Termin, ohne Uhrzeit, Hinweis „Zeitfenster-Tickets“. Toubiz nennt nur den
    nächsten Termin; beginn (aus dem Gedächtnis) ist der früheste je gesehene – sonst ist der Beginn vorläufig, und
    database/client.laufzeit_derselben_seite schiebt ihn nie nach hinten, die Aufräum-SQL setzt den frühesten
    bekannten Tag (Plan E1).
    """
    tage = _termin_tage(event)
    if not tage or date.fromisoformat(tage[-1]) < heute:
        return []
    erster = min(tage[0], beginn) if beginn else tage[0]
    if date.fromisoformat(erster) > enddatum:
        return []
    return [{**_basis(url, event), "datum": erster, "datum_bis": tage[-1], "ende_offen": False, "uhrzeit": None,
             "uhrzeit_hinweis": HINWEIS_ZEITFENSTER}]


def _uhr(wert: Optional[str]) -> str:
    """„11:00:00“ → „11“, „18:30:00“ → „18.30“."""
    stunde, minute = (wert or "")[:5].split(":") if wert and ":" in wert else ("", "")
    if not stunde:
        return ""
    return str(int(stunde)) if minute == "00" else f"{int(stunde)}.{minute}"


def _tage(tage: list) -> str:
    """[2, 3, 4, 5] → „Di–Fr“, [3, 5, 6, 7] → „Mi, Fr–So“."""
    tage = sorted({int(t) for t in tage if str(t).isdigit() and 1 <= int(t) <= 7})
    gruppen: list[list[int]] = []
    for t in tage:
        if gruppen and t == gruppen[-1][-1] + 1:
            gruppen[-1].append(t)
        else:
            gruppen.append([t])
    teile = []
    for g in gruppen:
        if len(g) >= 3:
            teile.append(f"{WOCHENTAGE[g[0]]}–{WOCHENTAGE[g[-1]]}")
        else:
            teile.extend(WOCHENTAGE[t] for t in g)
    return ", ".join(teile)


def oeffnungszeiten(event: dict) -> str:
    """
    Öffnungszeiten als uhrzeit_hinweis („Di–Fr 11–18 Uhr, Sa 11–17 Uhr“). Höchstens drei Regeln und 60 Zeichen, sonst
    ein kurzer Hinweis – nie leer, sonst zeigte die Karte „ganztägig“ (4.7), obwohl es Öffnungszeiten gibt.
    """
    regeln = sorted(_regeln(event), key=lambda i: min(i.get("days") or [8]) if i.get("type") == "weekly" else 0)
    if not regeln or len(regeln) > 3:
        return HINWEIS_VIELE
    teile = []
    for r in regeln:
        tage = "täglich" if r.get("type") == "daily" or len(set(r.get("days") or [])) == 7 else _tage(r.get("days") or [])
        von, bis = _uhr(r.get("startAt")), _uhr(r.get("endAt"))
        zeit = f"{von}–{bis} Uhr" if von and bis else (f"ab {von} Uhr" if von else "")
        if not tage:
            return HINWEIS_VIELE
        teile.append(f"{tage} {zeit}".strip())
    text = ", ".join(teile)
    return text if len(text) <= HINWEIS_LAENGE else HINWEIS_VIELE


def _ausstellung_events(url: str, event: dict, heute: date, enddatum: date) -> list[dict]:
    """
    Eine Zeile von firstDate bis lastDate (echtes Ende, ohne Uhrzeit, Öffnungszeiten als Hinweis) – datum bleibt der
    echte Beginn, auch wenn er vor heute liegt (sonst wanderte er jeden Lauf). Das Fenster gilt nur für den Beginn.
    Dazu Einzeltermine mit eigener Uhrzeit neben den Regeln (Vernissage): eigene Zeilen, ab heute im Fenster.
    Kein Termin ist ein Sonderöffnungstag (z. B. Neujahr 13–18 Uhr bei „Jörg Immendorff“, Lauf 25.12.2026): Er endet
    zur Schlusszeit einer Öffnungsregel und dauert mindestens SONDEROEFFNUNG_MIN_STUNDEN – er gehört zur Laufzeit.
    Einen Titel hat ein solcher Termin bei Toubiz nicht (er steht auf der Seite der Ausstellung); eine Finissage oder
    Führung bis Schluss bleibt Termin, solange sie kürzer als 4 Stunden ist (Cursor-Prüfung D12–D14, Befund 2).
    """
    erster, letzter = event["firstDate"]["date"], event["lastDate"]["date"]
    if date.fromisoformat(letzter) < heute:
        return []
    ergebnis = []
    if date.fromisoformat(erster) <= enddatum:
        ergebnis.append({**_basis(url, event), "datum": erster, "datum_bis": letzter, "ende_offen": False,
                         "uhrzeit": None, "uhrzeit_hinweis": oeffnungszeiten(event)})
    regel_zeiten = {(r.get("startAt") or "")[:5] for r in _regeln(event)}
    regel_enden = {(r.get("endAt") or "")[:5] for r in _regeln(event)} - {""}
    for i in event.get("dateIntervals") or []:
        zeit = (i.get("startAt") or "")[:5]
        if i.get("type") != "none" or i.get("canceled") or i.get("closed") or not zeit or zeit in regel_zeiten:
            continue
        if _sonderoeffnung(zeit, (i.get("endAt") or "")[:5], regel_enden):
            continue
        try:
            tag = date.fromisoformat(i.get("date") or "")
        except ValueError:
            continue
        if heute <= tag <= enddatum:
            ergebnis.append({**_basis(url, event), "datum": tag.isoformat(), "uhrzeit": zeit})
    return ergebnis


SONDEROEFFNUNG_MIN_STUNDEN = 4


def _sonderoeffnung(beginn: str, ende: str, regel_enden: set[str]) -> bool:
    """Einmaliger Termin, der wie ein Öffnungstag aussieht: endet zur Schlusszeit einer Regel, dauert ≥ 4 Stunden."""
    if not ende or ende not in regel_enden:
        return False
    try:
        b_h, b_m = (int(x) for x in beginn.split(":"))
        e_h, e_m = (int(x) for x in ende.split(":"))
    except ValueError:
        return False
    return (e_h * 60 + e_m) - (b_h * 60 + b_m) >= SONDEROEFFNUNG_MIN_STUNDEN * 60


def _basis(url: str, event: dict) -> dict:
    """Gemeinsame Felder eines Events aus einer Eventseite."""
    ort, adresse = _treffpunkt(event)
    return {
        "titel": event["name"].strip(),
        "ort": ort,
        "adresse": adresse,
        "kategorie": kategorie_zuordnen(event),
        "beschreibung": None,
        "preis": _preis(event),
        "quelle_name": QUELLE_NAME,
        "quelle_url": url,
        "bild_url": (event.get("mainImage") or {}).get("url"),
        "bild_generiert": False,
        "post_typ": "feed",
        "instagram_caption": None,
        "instagram_location_id": None,
        "status": "neu",
    }


def events_aus_cache(cache: dict, heute: date, enddatum: date, gedaechtnis: Optional[dict] = None) -> list[dict]:
    """
    Alle Termine der Kalender-Events (ohne Führungen) zwischen heute und enddatum, je Titel/Tag/Uhrzeit einmal.
    Ausstellungen mit Öffnungsregeln kommen als eine Zeile mit Laufzeit (ist_ausstellung_mit_laufzeit).
    """
    roh: list[tuple[str, dict, dict]] = []
    ausstellungen: list[dict] = []
    for url, eintrag in cache.items():
        event = eintrag.get("roh")
        if not event or event.get("canceled") or event.get("trashed") or not (event.get("name") or "").strip():
            continue
        if ist_fuehrung(event) or any(w in k for k in _kategorien(event) for w in AUSSCHLUSS):
            continue
        if ist_ausstellung_mit_laufzeit(event):
            ausstellungen.extend(_ausstellung_events(url, event, heute, enddatum))
            continue
        bekannt = gedaechtnis is not None and url in gedaechtnis
        if ist_zeitfenster_ausstellung(event, bekannt=bekannt):
            beginn = (gedaechtnis or {}).get(url, {}).get("beginn")
            ausstellungen.extend(_zeitfenster_events(url, event, heute, enddatum, beginn))
            if gedaechtnis is not None:
                tage = _termin_tage(event)
                gedaechtnis[url] = {"beginn": min(tage[0], beginn) if beginn else tage[0]}
            continue
        for d in event.get("datesCache") or []:
            if not d.get("date") or not d.get("active", True) or d.get("isCancelled") or d.get("closed"):
                continue
            try:
                tag = date.fromisoformat(d["date"])
            except (TypeError, ValueError):
                continue
            if heute <= tag <= enddatum:
                roh.append((url, event, d))

    gesehen: set = set()
    events = []
    for url, event, d in sorted(roh, key=lambda r: (r[2]["date"], r[2].get("startAt") or "")):
        titel = event["name"].strip()
        uhrzeit = (d.get("startAt") or "")[:5] or None
        schluessel = (titel.lower(), d["date"], uhrzeit)
        if schluessel in gesehen:
            continue
        gesehen.add(schluessel)
        events.append({**_basis(url, event), "datum": d["date"], "uhrzeit": uhrzeit})
    if ausstellungen:
        logger.info("%s: %d Ausstellungs-Zeilen mit Laufzeit (inkl. Einzeltermine)", QUELLE_NAME, len(ausstellungen))
    return events + ausstellungen


async def scrape() -> list[dict]:
    """Termine aus dem Visit-Düsseldorf-Kalender bis zum Zeitraum der Quelle (120 Tage)."""
    heute = date.today()
    enddatum = vorschau_ende(QUELLE_NAME, heute)
    logger.info("Starte Scraper: %s (Eventseiten der Sitemap, bis %s)", QUELLE_NAME, enddatum.isoformat())
    cache = await seiten_laden()
    gedaechtnis = gedaechtnis_laden()
    events = events_aus_cache(cache, heute, enddatum, gedaechtnis)
    # Vorbei: Einträge, deren Seite nicht mehr im Zwischenspeicher steht, fallen weg
    gedaechtnis_speichern({url: wert for url, wert in gedaechtnis.items() if url in cache})
    logger.info("Scraper %s fertig: %d Termine aus %d Eventseiten", QUELLE_NAME, len(events), len(cache))
    return events


if __name__ == "__main__":
    import asyncio
    import json

    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    ergebnis = asyncio.run(scrape())
    print(json.dumps(ergebnis[:4], ensure_ascii=False, indent=2))
    print(f"… insgesamt {len(ergebnis)} Termine")
