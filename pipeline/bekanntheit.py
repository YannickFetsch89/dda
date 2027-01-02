"""
bekanntheit.py – DiesDasDüsseldorf
KI-Bekanntheit für die Highlights im Ausblick (Plan docs/plan-ausblick-highlights-2026-12-18.md, E11, Schritt 4):
Claude Haiku schätzt je Event 1–5, wie bekannt Künstler oder Event überregional sind. Ergebnis in events.bekanntheit.

Kandidaten über eine bewusst weitere Näherung an istAusblickEvent (das nur in TypeScript existiert, Cursor 19):
Tag 0–365, ort_id an einem Ort vom Typ spielstaette oder club, eigenes Bild (bild_url gesetzt, kein /fallback/),
nicht abgesagt, nicht abgelehnt, noch ohne Wert. Je Event einmal.

Einheitlich je Veranstaltung: Termine mit gleichem Titel am gleichen Ort (schluessel()) bekommen denselben Wert. Die KI
sieht jede Veranstaltung nur einmal, und ein Wert, den ein anderer Termin schon hat, wird übernommen statt neu
geschätzt (sonst schwankte z. B. eine Musical-Serie zwischen 4 und 5).

Gebündelt: bis zu 25 Events je Anfrage (wie pipeline/unterkategorien.py). Abweichung vom Plan: eine eigene kleine
Anfrage nach der Kategorisierung statt eines Feldes in der Kategorisierungs-Anfrage – zur Kategorisierung steht die
Ortszuordnung oft noch nicht fest, und so deckt dieselbe Funktion den Nachlauf für den Bestand ab.
Kosten: rund 2.200 Events im Nachlauf ≈ 90 Anfragen, unter 1 $; danach wenige Dutzend Events je Lauf.

Notaus HIGHLIGHT_KI_AUS=1: keine neuen Werte, die Highlights laufen ohne dieses Signal weiter.
Fehlt die DB-Spalte (SQL database/ausblick_highlights_2026-12-18.sql), endet der Schritt mit einer Meldung.

Pipeline: main.py, Schritt 3a2. Manuell (Nachlauf): python -m pipeline.bekanntheit [--limit N] [--dry-run]
"""
import argparse
import logging
import os
import re
import time
from datetime import date, timedelta

from dotenv import load_dotenv

from pipeline.fett import ohne_fett  # Plan Beschreibungen E9: KI-Eingabe ohne **

load_dotenv()
logger = logging.getLogger(__name__)

MODELL = "claude-haiku-4-5-20251001"  # wie die Kategorisierung (pipeline/categorizer.py)
BUENDEL = 25
WARTEZEIT_SEKUNDEN = 1
TAGE_VORAUS = 365
ORT_TYPEN = ("spielstaette", "club")
STANDARD_LIMIT = 400


def ki_aktiv() -> bool:
    """Notaus HIGHLIGHT_KI_AUS=1 (E11, Abnahme 9)."""
    return os.getenv("HIGHLIGHT_KI_AUS", "").strip() != "1"


def eigenes_bild(bild_url: str | None) -> bool:
    """Wie hatEigenesBild in web/lib/ausblick.ts (E18): gesetzt und kein Symbolbild aus /fallback/."""
    b = (bild_url or "").strip()
    return bool(b) and "/fallback/" not in b


def ist_kandidat(e: dict, ort_ids: set[str], heute: str, bis: str) -> bool:
    """Näherung an die Ausblick-Kandidaten (E11)."""
    return (
        e.get("bekanntheit") is None
        and not e.get("abgesagt")
        and not e.get("abgelehnt")
        and e.get("ort_id") in ort_ids
        and eigenes_bild(e.get("bild_url"))
        and heute <= (e.get("datum_bis") or e.get("datum") or "") and (e.get("datum") or "") <= bis
    )


def prompt_bauen(events: list[dict]) -> str:
    """Eine Anfrage für bis zu BUENDEL Events."""
    zeilen = []
    for nr, e in enumerate(events, 1):
        beschreibung = re.sub(r"\s+", " ", ohne_fett(e.get("beschreibung")))[:200]
        zeilen.append(f"{nr}. {e.get('titel') or ''} | Ort: {e.get('ort') or '-'} | {beschreibung}")
    return f"""Schätze für Events in Düsseldorf, wie bekannt der Künstler, die Band, das Ensemble oder das Event selbst
überregional in Deutschland ist. Es geht um Bekanntheit, nicht um Qualität.

Skala:
5 = weltbekannt oder in ganz Deutschland jedem ein Begriff (z. B. Weltstars, große Tourneen, bekannte Musicals)
4 = bundesweit bekannt (Fernsehen, große Hallen, Charts)
3 = in der Szene oder regional (NRW) bekannt
2 = wenig bekannt, lokale Größe
1 = unbekannt oder kein bestimmter Künstler (z. B. Party, Führung, Ausstellung ohne große Namen)

Events:
{chr(10).join(zeilen)}

Antworte ausschließlich mit einer Zeile je Event im Format „Nummer: Zahl“, z. B. „1: 3“."""


def antwort_lesen(text: str, anzahl: int) -> dict[int, int]:
    """„3: 4“ → {3: 4}; Werte außerhalb 1–5 und fehlende Nummern fehlen."""
    ergebnis: dict[int, int] = {}
    for zeile in text.splitlines():
        m = re.match(r"^\s*\**\s*(\d+)\s*\**\s*[:.)\-]\s*\**\s*([1-5])\b", zeile.strip())
        if not m:
            continue
        nr, wert = int(m.group(1)), int(m.group(2))
        if 1 <= nr <= anzahl:
            ergebnis[nr] = wert
    return ergebnis


def schluessel(e: dict) -> tuple[str, str]:
    """Gleiche Veranstaltung: Titel (klein, Leerraum vereinheitlicht) und ort_id."""
    return (re.sub(r"\s+", " ", (e.get("titel") or "").strip().lower()), str(e.get("ort_id") or ""))


def vereinheitlichen(events: list[dict], bekannt: dict[tuple[str, str], int]) -> tuple[list[dict], dict[str, int]]:
    """
    Teilt Kandidaten in (je Veranstaltung ein Vertreter für die KI) und (Event-ID → schon bekannter Wert).
    `bekannt`: Werte anderer Termine derselben Veranstaltung aus der Datenbank.
    """
    vertreter: dict[tuple[str, str], dict] = {}
    uebernommen: dict[str, int] = {}
    for e in events:
        k = schluessel(e)
        if k in bekannt:
            uebernommen[e["id"]] = bekannt[k]
        else:
            vertreter.setdefault(k, e)
    return list(vertreter.values()), uebernommen


def auf_alle_termine(events: list[dict], werte: dict[str, int]) -> dict[str, int]:
    """Werte der Vertreter auf alle Termine derselben Veranstaltung übertragen."""
    je_schluessel = {schluessel(e): werte[e["id"]] for e in events if e["id"] in werte}
    return {e["id"]: je_schluessel[schluessel(e)] for e in events if schluessel(e) in je_schluessel}


def bekannte_werte_laden(db, events: list[dict]) -> dict[tuple[str, str], int]:
    """Schon gespeicherte Werte zu den Veranstaltungen der Kandidaten (gleiche Orte, gleicher Titel)."""
    ort_ids = sorted({str(e["ort_id"]) for e in events if e.get("ort_id")})
    titel = {schluessel(e) for e in events}
    gesammelt: dict[tuple[str, str], list[int]] = {}
    for start in range(0, len(ort_ids), 50):
        daten = (
            db.table("events")
            .select("titel,ort_id,bekanntheit")
            .in_("ort_id", ort_ids[start:start + 50])
            .not_.is_("bekanntheit", "null")
            .gte("datum", (date.today() - timedelta(days=TAGE_VORAUS)).isoformat())  # auch nach langer Pause (Cursor 8)
            .limit(5000)
            .execute()
        ).data or []
        for z in daten:
            k = schluessel(z)
            if k in titel:
                gesammelt.setdefault(k, []).append(int(z["bekanntheit"]))
    return {k: mittelwert(v) for k, v in gesammelt.items()}


def mittelwert(werte: list[int]) -> int:
    """Oberer Median: robust gegen einzelne Ausreißer der KI (Serie 4, 4, 4, 5 → 4)."""
    return sorted(werte)[len(werte) // 2]


def bestimmen(client, events: list[dict]) -> dict[str, int]:
    """Event-ID → Bekanntheit 1–5. Fehlgeschlagene Bündel fehlen (nächster Lauf)."""
    ergebnis: dict[str, int] = {}
    for start in range(0, len(events), BUENDEL):
        teil = events[start:start + BUENDEL]
        if start:
            time.sleep(WARTEZEIT_SEKUNDEN)
        try:
            antwort = client.messages.create(
                model=MODELL,
                max_tokens=8 * len(teil) + 40,
                messages=[{"role": "user", "content": prompt_bauen(teil)}],
            )
            text = "".join(b.text for b in antwort.content if getattr(b, "type", "") == "text")
        except Exception as e:
            logger.warning("Bekanntheit für %d Events fehlgeschlagen: %s", len(teil), e)
            continue
        werte = antwort_lesen(text, len(teil))
        for nr, e in enumerate(teil, 1):
            if nr in werte:
                ergebnis[e["id"]] = werte[nr]
    return ergebnis


def _ort_ids_laden(db) -> set[str]:
    ids: set[str] = set()
    seite = 0
    while True:
        daten = (
            db.table("orte").select("id").in_("typ", list(ORT_TYPEN)).eq("aktiv", True)
            .range(seite * 1000, seite * 1000 + 999).execute()
        ).data or []
        ids.update(z["id"] for z in daten)
        seite += 1
        if len(daten) < 1000:
            return ids


def kandidaten_laden(db, heute: str | None = None) -> list[dict]:
    """Events der Näherung ohne Bekanntheit, nach Datum."""
    heute = heute or date.today().isoformat()
    bis = (date.fromisoformat(heute) + timedelta(days=TAGE_VORAUS)).isoformat()
    ort_ids = _ort_ids_laden(db)
    events: list[dict] = []
    seite = 0
    while True:
        daten = (
            db.table("events")
            .select("id,titel,ort,beschreibung,datum,datum_bis,ort_id,bild_url,abgesagt,abgelehnt,bekanntheit")
            .is_("bekanntheit", "null")
            .not_.is_("ort_id", "null")
            .eq("abgelehnt", False)
            .lte("datum", bis)
            .or_(f"datum.gte.{heute},datum_bis.gte.{heute}")
            .order("datum")
            .order("id")
            .range(seite * 1000, seite * 1000 + 999)
            .execute()
        ).data or []
        events += daten
        seite += 1
        if len(daten) < 1000:
            break
    return [e for e in events if ist_kandidat(e, ort_ids, heute, bis)]


def nachtragen(limit: int | None = STANDARD_LIMIT, dry_run: bool = False) -> int:
    """Bekanntheit für Kandidaten ohne Wert schätzen und speichern. Gibt die Zahl gespeicherter Werte zurück."""
    if not ki_aktiv():
        logger.info("Bekanntheit: Notaus HIGHLIGHT_KI_AUS – keine neuen Werte")
        return 0
    import anthropic
    from database.client import get_supabase_client

    try:
        db = get_supabase_client()
        events = kandidaten_laden(db)
    except Exception as e:
        logger.error("Bekanntheit: Events nicht ladbar (fehlt die Spalte „bekanntheit“?): %s", e)
        return 0
    if limit is not None:
        events = events[:limit]
    if not events:
        logger.info("Bekanntheit: nichts zu tun")
        return 0

    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        logger.error("Bekanntheit: ANTHROPIC_API_KEY fehlt")
        return 0
    try:
        bekannt = bekannte_werte_laden(db, events)
    except Exception as e:
        logger.warning("Bekanntheit: gespeicherte Werte nicht ladbar, schätze alle neu: %s", e)
        bekannt = {}
    vertreter, werte = vereinheitlichen(events, bekannt)
    logger.info("Bekanntheit: %d Termine, %d Veranstaltungen für die KI, %d Werte übernommen",
                len(events), len(vertreter), len(werte))
    werte.update(auf_alle_termine(events, bestimmen(anthropic.Anthropic(api_key=api_key), vertreter)))
    verteilung = {s: sum(1 for w in werte.values() if w == s) for s in range(1, 6)}
    logger.info("Bekanntheit: %d von %d Events geschätzt – %s", len(werte), len(events),
                ", ".join(f"Stufe {s}: {n}" for s, n in verteilung.items()))
    if dry_run:
        return 0

    gespeichert = 0
    for event_id, wert in werte.items():
        try:
            db.table("events").update({"bekanntheit": wert}).eq("id", event_id).execute()
            gespeichert += 1
        except Exception as e:
            logger.warning("Bekanntheit für %s nicht gespeichert: %s", event_id, e)
    logger.info("Bekanntheit: %d gespeichert", gespeichert)
    return gespeichert


def main():
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    parser = argparse.ArgumentParser(description="KI-Bekanntheit für die Highlights im Ausblick nachtragen")
    parser.add_argument("--limit", type=int, default=None, help="Höchstzahl Events (Standard: alle Kandidaten)")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    nachtragen(limit=args.limit, dry_run=args.dry_run)


if __name__ == "__main__":
    main()
