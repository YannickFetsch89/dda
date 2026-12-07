"""
bar_kandidaten.py – DiesDasDüsseldorf
Neuauswahl Kneipen & Bars (Auftraggeber, 30.11.2026): alle Bars aus dem Zwischenspeicher der Flächensuche
(data/orte/flaechensuche_bars.json, Lauf vom 7.11.2026) mit Google-Bewertung ab 4,3 und mindestens 20 Bewertungen –
ohne neue Google-Suche. Bars, die noch nicht im Bestand sind, werden wie beim Import der Flächensuche angelegt
(unsichtbar, typ „kneipe“, Unterart). Die Liste der Kandidaten (nur typ „kneipe“) geht nach
data/restaurant_bilder/bar_kandidaten.json – für den Bilderlauf (restaurant_bilder --bars) und die Auswahlseite.

Nutzung (im Repo-Stamm, Python aus DD/.venv):
  python -m scraper.orte.bar_kandidaten --trocken     → nur zählen
  python -m scraper.orte.bar_kandidaten               → fehlende Bars anlegen, Kandidatenliste schreiben
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path("web/.env.local"))
load_dotenv()
if not os.environ.get("SUPABASE_KEY") and os.environ.get("SUPABASE_SERVICE_KEY"):
    os.environ["SUPABASE_KEY"] = os.environ["SUPABASE_SERVICE_KEY"]
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from pipeline.slug_generator import slug_mit_suffix  # noqa: E402
from scraper.orte import bars, flaechensuche as fs  # noqa: E402
from scraper.orte.google_places import _slug_erzeugen, alle_zeilen, ort_aus_place, place_details  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

MIN_STERNE = 4.3
MIN_BEWERTUNGEN = 20
# Zwischenspeicher liegt im Hauptordner (DD/data/orte), nicht in jedem Worktree
SPEICHER = [Path("data/orte/flaechensuche_bars.json"), Path(__file__).resolve().parents[3] / "DD" / "data" / "orte" / "flaechensuche_bars.json"]
AUSGABE = Path("data/restaurant_bilder/bar_kandidaten.json")


def speicher_lesen() -> list[dict]:
    for pfad in SPEICHER:
        if pfad.exists():
            daten = json.loads(pfad.read_text(encoding="utf-8"))
            orte = daten.get("orte") or {}
            return list(orte.values()) if isinstance(orte, dict) else orte
    raise FileNotFoundError("flaechensuche_bars.json nicht gefunden")


def kandidaten(liste: list[dict]) -> list[dict]:
    """Bars ab 4,3★ und 20 Bewertungen, sonst dieselben Regeln wie die Flächensuche (Gebiet, keine Shisha, geöffnet …)."""
    aus = []
    for p in liste:
        if float(p.get("rating") or 0) < MIN_STERNE or int(p.get("userRatingCount") or 0) < MIN_BEWERTUNGEN:
            continue
        ja, _ = fs.ist_kandidat({**p, "rating": 5, "userRatingCount": 10_000})  # Bewertungsgrenze der Flächensuche aushebeln
        if ja:
            aus.append(p)
    return aus


def anlegen(db, p: dict, vergeben: set[str]) -> dict | None:
    """Wie flaechensuche.importieren (Hub bars): Details, Ort, Stadtteil, Slug, Score, Unterart – unsichtbar."""
    name = p["displayName"]["text"]
    place = {**p, **place_details(p["id"], fs.BAR_DETAIL_FELDER)}
    # Bewertungsgrenze (4,3★/20) prüft kandidaten() – die eingebaute (4,0★/30) hier aus
    ort = ort_aus_place(place, "kneipe", hotel_erlaubt=bars.hotel_erlaubt(p), bewertung_filtern=False)
    if not ort:
        logger.info("%s: passt nicht (Ausschlusstyp)", name)
        return None
    score, gewichtet, kette = fs.vorab_score(p)
    ort["typ"] = "kneipe"
    ort["stadtteil"] = fs.ort_stadtteil(name, ort.get("adresse"), fs.stadt_von(p))
    ort["slug"] = slug_mit_suffix(_slug_erzeugen(name, ort["stadtteil"]), vergeben)
    ort["qualitaets_score"] = score
    ort["aktiv"] = False
    ort["extras"] = {**ort.get("extras", {}), "vorab_score": gewichtet, "kette": kette, "google_primaertyp": p.get("primaryType"),
                     "quelle": "bar_kandidaten", "unterart": bars.unterart(p), "hub": "bars"}
    neu = db.table("orte").insert(ort).execute().data
    vergeben.add(ort["slug"])
    return neu[0] if neu else None


def main() -> int:
    a = argparse.ArgumentParser(description="Bar-Kandidaten ab 4,3★/20 Bewertungen aus dem Zwischenspeicher")
    a.add_argument("--trocken", action="store_true", help="nichts anlegen, nur zählen")
    args = a.parse_args()
    fs.hub_setzen("bars")
    from database.client import get_supabase_client

    db = get_supabase_client()
    liste = kandidaten(speicher_lesen())
    bestand = {o["google_place_id"]: o for o in alle_zeilen(db, "orte", "id, google_place_id, slug, typ, aktiv") if o.get("google_place_id")}
    vergeben = {o["slug"] for o in bestand.values()}
    neu = [p for p in liste if p["id"] not in bestand]
    logger.info("%d Kandidaten ab %.1f★/%d Bewertungen, %d schon im Bestand, %d neu", len(liste), MIN_STERNE, MIN_BEWERTUNGEN,
                len(liste) - len(neu), len(neu))
    if args.trocken:
        for p in neu:
            print(f"  neu: {p['displayName']['text']} ({p.get('rating')}★, {p.get('userRatingCount')})")
        return 0
    for p in neu:
        try:
            ort = anlegen(db, p, vergeben)
            if ort:
                bestand[p["id"]] = ort
                logger.info("angelegt: %s", ort["name"])
        except Exception as fehler:  # noqa: BLE001 – ein Ort darf den Lauf nicht abbrechen, Key nie ins Log
            logger.warning("%s: nicht angelegt (%s)", p["displayName"]["text"], type(fehler).__name__)
    ids = [bestand[p["id"]]["id"] for p in liste if p["id"] in bestand and bestand[p["id"]].get("typ", "kneipe") == "kneipe"]
    AUSGABE.parent.mkdir(parents=True, exist_ok=True)
    AUSGABE.write_text(json.dumps(ids, indent=1), encoding="utf-8")
    logger.info("%d Kneipen-Kandidaten → %s (Restaurants, Spielstätten und Clubs bleiben außen vor)", len(ids), AUSGABE)
    return 0


if __name__ == "__main__":
    sys.exit(main())
