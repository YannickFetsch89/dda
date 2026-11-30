"""
vegan_kandidaten.py – DiesDasDüsseldorf
Merkmal „rein vegan / rein vegetarisch“ (Auftraggeber, 30.11.2026): extras.fleischlos = "vegan" | "vegetarisch"
vergibt nur die Redaktion auf der Bild-Auswahlseite (Auswahlfeld „Fleischlos“). Googles Einordnung
(vegan_restaurant/vegetarian_restaurant) zählt auf der Website nicht mehr – sie ist oft falsch (Pizzeria La Ruota).

Dieses Skript sucht nur Vorschläge – ohne Google-Abruf und ohne KI – unter den sichtbaren Restaurants und Cafés
sowie allen Imbissen der Auswahlseite:
  • Google-Art vegan_restaurant / vegetarian_restaurant (Primär- oder Nebentyp)
  • Name mit vegan, veggie, vegetar, plant, green
  • eindeutige Wendungen im eigenen Text, Kurztext oder in Google-Bewertungen („rein vegan“, „ausschließlich
    vegetarisch“, „fleischlos“, „veganes Restaurant“ …), jeweils mit kurzem Textauszug
Ergebnis: data/restaurant_bilder/vegan_kandidaten.json ({ort_id: [Gründe]}) – Grundlage für den Reiter
„Vegan/Vegetarisch?“. Schreibt nichts in die Datenbank.

Nutzung (im Repo-Stamm, Python aus DD/.venv):
  python -m scraper.orte.vegan_kandidaten
"""
from __future__ import annotations

import json
import logging
import os
import re
import sys
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path("web/.env.local"))
load_dotenv()
if not os.environ.get("SUPABASE_KEY") and os.environ.get("SUPABASE_SERVICE_KEY"):
    os.environ["SUPABASE_KEY"] = os.environ["SUPABASE_SERVICE_KEY"]
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))

from scraper.orte.biergarten_kandidaten import auszug  # noqa: E402
from scraper.orte.google_places import alle_zeilen  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

ORDNER = Path("data/restaurant_bilder")
ALLE = ORDNER / "alle.json"
AUSGABE = ORDNER / "vegan_kandidaten.json"
GOOGLE_TYPEN = {"vegan_restaurant", "vegetarian_restaurant"}
NAME = re.compile(r"vegan|veggie|vegetar|plant|green", re.IGNORECASE)
WENDUNG = re.compile(
    r"(rein|komplett|ausschlie(?:ß|ss)lich|100\s?%|vollst(?:ä|a)ndig|nur)\s+(vegan|vegetarisch|pflanzlich)"
    r"|vegane[sn]? (?:restaurant|caf(?:é|e)|imbiss|küche|bistro|burger|döner)"
    r"|vegetarische[sn]? (?:restaurant|caf(?:é|e)|imbiss)|fleischlos|plant[- ]based",
    re.IGNORECASE)


def gruende(ort: dict) -> list[str]:
    ex = ort.get("extras") or {}
    aus = []
    if ex.get("google_primaertyp") in GOOGLE_TYPEN:
        aus.append(f"Google-Art {ex['google_primaertyp']}")
    elif GOOGLE_TYPEN & set(ex.get("google_typen") or []):
        aus.append("Google-Nebentyp vegan/vegetarisch")
    if NAME.search(ort.get("name") or ""):
        aus.append("Name")
    for feld, text in (("Text", ort.get("beschreibung")), ("Kurztext", ort.get("highlight"))):
        t = WENDUNG.search(text or "")
        if t:
            aus.append(f"{feld}: „{auszug(text, t)}“")
    belege = [b.get("text") or "" for b in (ex.get("google_bewertungen") or []) if isinstance(b, dict)]
    treffer = [(b, t) for b in belege if (t := WENDUNG.search(b))]
    if treffer:
        b, t = treffer[0]
        aus.append(f"Google-Bewertungen ({len(treffer)}×): „{auszug(b, t)}“")
    return aus


def main() -> int:
    from database.client import get_supabase_client

    ids = {e["id"] for e in json.loads(ALLE.read_text(encoding="utf-8"))}
    orte = []
    for o in alle_zeilen(get_supabase_client(), "orte", "id, name, typ, aktiv, qualitaets_score, beschreibung, highlight, extras"):
        sichtbar = o.get("aktiv") and (o.get("qualitaets_score") or 0) >= 7
        if o["id"] in ids and ((o["typ"] in ("restaurant", "cafe") and sichtbar) or o["typ"] == "imbiss"):
            orte.append(o)
    kandidaten = {o["id"]: g for o in orte if (g := gruende(o))}
    AUSGABE.write_text(json.dumps(kandidaten, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")
    namen = {o["id"]: o["name"] for o in orte}
    for i, g in kandidaten.items():
        logger.info("%s: %s", namen[i], " · ".join(x.split(":")[0] for x in g))
    logger.info("%d Vegan/Vegetarisch-Kandidaten aus %d Orten → %s", len(kandidaten), len(orte), AUSGABE)
    return 0


if __name__ == "__main__":
    sys.exit(main())
