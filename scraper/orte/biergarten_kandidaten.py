"""
biergarten_kandidaten.py – DiesDasDüsseldorf
Merkmal „Biergarten“ (Auftraggeber, 30.11.2026): Das Merkmal extras.biergarten vergibt nur die Redaktion auf der
Bild-Auswahlseite (Häkchen „Biergarten“). Dieses Skript sucht nur Vorschläge – ohne Google-Abruf und ohne KI –
unter den Restaurants, Cafés und Kneipen der Auswahlseite:
  • Google-Art „beer_garden“ (Primärtyp oder Nebentyp)
  • „Biergarten“ im Namen
  • „Biergarten“ im eigenen Text, Kurztext oder in gespeicherten Google-Bewertungen (mit kurzem Textauszug)
Ergebnis: data/restaurant_bilder/biergarten_kandidaten.json ({ort_id: [Gründe]}) – Grundlage für den Reiter
„Biergarten?“ und die Hinweise auf der Auswahlseite. Schreibt nichts in die Datenbank.

Nutzung (im Repo-Stamm, Python aus DD/.venv):
  python -m scraper.orte.biergarten_kandidaten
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

from scraper.orte.google_places import alle_zeilen  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

ARTEN = ("restaurant", "cafe", "kneipe")
ORDNER = Path("data/restaurant_bilder")
ALLE = ORDNER / "alle.json"
AUSGABE = ORDNER / "biergarten_kandidaten.json"
WORT = re.compile(r"bier ?garten|beer ?garden", re.IGNORECASE)


def auszug(text: str, treffer: re.Match, breite: int = 60) -> str:
    """Kurzer Textauszug rund um den Treffer (für den Hinweis auf der Auswahlseite)."""
    a, b = max(0, treffer.start() - breite), min(len(text), treffer.end() + breite)
    return ("…" if a else "") + " ".join(text[a:b].split()) + ("…" if b < len(text) else "")


def gruende(ort: dict) -> list[str]:
    ex = ort.get("extras") or {}
    aus = []
    if ex.get("google_primaertyp") == "beer_garden" or "beer_garden" in (ex.get("google_typen") or []):
        aus.append("Google-Art Biergarten")
    if WORT.search(ort.get("name") or ""):
        aus.append("Name")
    for feld, text in (("Text", ort.get("beschreibung")), ("Kurztext", ort.get("highlight"))):
        t = WORT.search(text or "")
        if t:
            aus.append(f"{feld}: „{auszug(text, t)}“")
    belege = [b.get("text") or "" for b in (ex.get("google_bewertungen") or []) if isinstance(b, dict)]
    treffer = [(b, WORT.search(b)) for b in belege]
    treffer = [(b, t) for b, t in treffer if t]
    if treffer:
        b, t = treffer[0]
        aus.append(f"Google-Bewertungen ({len(treffer)}×): „{auszug(b, t)}“")
    return aus


def main() -> int:
    from database.client import get_supabase_client

    ids = {e["id"] for e in json.loads(ALLE.read_text(encoding="utf-8"))} if ALLE.exists() else None
    orte = [o for o in alle_zeilen(get_supabase_client(), "orte", "id, name, typ, aktiv, beschreibung, highlight, extras")
            if o["typ"] in ARTEN and (ids is None or o["id"] in ids)]
    kandidaten = {o["id"]: g for o in orte if (g := gruende(o))}
    AUSGABE.write_text(json.dumps(kandidaten, ensure_ascii=False, indent=1), encoding="utf-8", newline="\n")
    namen = {o["id"]: o["name"] for o in orte}
    for i, g in kandidaten.items():
        logger.info("%s: %s", namen[i], " · ".join(x.split(":")[0] for x in g))
    logger.info("%d Biergarten-Kandidaten → %s", len(kandidaten), AUSGABE)
    return 0


if __name__ == "__main__":
    sys.exit(main())
