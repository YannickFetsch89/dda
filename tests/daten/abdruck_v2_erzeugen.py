"""
abdruck_v2_erzeugen.py – DiesDasDüsseldorf

Erzeugt die festen Testbilder für den Tor-Test des Abdrucks v2 (Plan Fingerabdruck, Abschnitt 4) und die erwarteten
Abdrücke in tests/daten/abdruck_v2.json. Nur bei Änderung des Verfahrens oder der Bildauswahl neu laufen lassen:

    python -m tests.daten.abdruck_v2_erzeugen

Quelle sind eigene Bilder aus web/public/ort-bilder/ (keine Google-Fotos). Jedes wird einmal auf 400 px Breite
verkleinert und als JPEG ohne EXIF und ohne Farbprofil gespeichert (so liefert Google /media mit maxWidthPx=400).
Dazu zwei Sonderfälle aus denselben Bildern: Graustufen-JPEG und PNG mit Alphakanal.
"""
from __future__ import annotations

import io
import json
import pathlib

from PIL import Image

from scraper.orte.foto_abdruck import abdruck_v2

WURZEL = pathlib.Path(__file__).resolve().parents[2]
QUELLE = WURZEL / "web" / "public" / "ort-bilder"
ZIEL = WURZEL / "tests" / "daten" / "abdruck_v2"
ERWARTET = WURZEL / "tests" / "daten" / "abdruck_v2.json"

BILDER = [
    # Hochformate
    "orte/rheinturm-duesseldorf.webp",
    "orte/em-poeoetzke.webp",
    "orte/berger-kirche.webp",
    "orte/metropol-kino.webp",
    # Panoramen
    "restaurants/restaurant-symposion-derendorf.webp",
    "restaurants/schmalbauch-flingern.webp",
    # Querformate
    "orte/alter-bahnhof-oberkassel.webp",
    "orte/maxhaus.webp",
    "orte/tonhalle-duesseldorf.webp",
    "restaurants/benraths-daily-food-feinkost-wein-benrath-essen.webp",
    "restaurants/crab-crab-seafood-restaurant-pempelfort-essen.webp",
    "restaurants/g-saitta-italienische-feinkost-und-delikatessen-kaiserswerth-essen.webp",
    "restaurants/julio-altstadt.webp",
    "restaurants/maharaja-indisches-restaurant-duesseldorf-bilk-essen.webp",
    "restaurants/nrds-flingern-essen.webp",
    "restaurants/restaurant-herzog-von-burgund-neuss-essen.webp",
    "restaurants/seoul-kitchen-unterbilk.webp",
    "restaurants/we-eat-fine-cafe-pempelfort-essen.webp",
    "weihnachtsmaerkte/kiez-advent.webp",
    "clubs/the-eight.webp",
]
BREITE = 400


def _verkleinert(pfad: pathlib.Path) -> Image.Image:
    im = Image.open(pfad).convert("RGB")
    w, h = im.size
    return im.resize((BREITE, max(1, round(h * BREITE / w))), Image.LANCZOS)


def main() -> None:
    ZIEL.mkdir(parents=True, exist_ok=True)
    for alt in ZIEL.iterdir():
        alt.unlink()
    erwartet = {}
    for i, rel in enumerate(BILDER, 1):
        im = _verkleinert(QUELLE / rel)
        name = f"{i:02d}-{pathlib.Path(rel).stem[:40]}.jpg"
        im.save(ZIEL / name, "JPEG", quality=85)          # ohne exif=/icc_profile= → nichts davon im Bild
        erwartet[name] = abdruck_v2((ZIEL / name).read_bytes())["hex"]
    # Sonderfälle: Graustufe (1 Kanal) und PNG mit Alpha (wird verworfen, nicht verrechnet)
    grau = _verkleinert(QUELLE / BILDER[6]).convert("L")
    grau.save(ZIEL / "21-grau.jpg", "JPEG", quality=85)
    erwartet["21-grau.jpg"] = abdruck_v2((ZIEL / "21-grau.jpg").read_bytes())["hex"]
    rgba = _verkleinert(QUELLE / BILDER[7]).convert("RGBA")
    rgba.putalpha(128)
    puffer = io.BytesIO()
    rgba.save(puffer, "PNG")
    (ZIEL / "22-alpha.png").write_bytes(puffer.getvalue())
    erwartet["22-alpha.png"] = abdruck_v2(puffer.getvalue())["hex"]
    ERWARTET.write_text(json.dumps({"v": 2, "abdruecke": erwartet}, indent=2, ensure_ascii=False) + "\n",
                        encoding="utf-8")
    print(f"{len(erwartet)} Testbilder und erwartete Abdrücke geschrieben.")


if __name__ == "__main__":
    main()
