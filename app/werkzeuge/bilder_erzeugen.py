"""Erzeugt Icon, Startbildschirm und Mitteilungssymbol der App aus den Logo-Dateien der Website.

Plan App (docs/plan-app-2026-11-25.md), Abschnitt 5 „Icon“: Quelle web/public/logo/app-icon.svg,
mit Playwright gerendert, PNG ohne Transparenz für iOS, adaptives Icon für Android, einfarbiges
Mitteilungssymbol. Die Bilder liegen im Repo (nicht geheim); das Skript braucht man nur, wenn sich
das Logo ändert.

Aufruf (aus dem Ordner app/):
    python werkzeuge/bilder_erzeugen.py [--icon PFAD] [--symbol PFAD]
Standard: ../web/public/logo/app-icon.svg und ../web/public/logo/symbol-d.svg
"""
import argparse
import io
import re
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

NAVY = "#1B2540"
APP = Path(__file__).resolve().parent.parent
IOS_ASSETS = APP / "ios/App/App/Assets.xcassets"
ANDROID_RES = APP / "android/app/src/main/res"

# Android-Dichten: Faktor gegenüber mdpi
DICHTEN = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def svg_lesen(pfad: Path) -> str:
    """SVG ohne den eingebetteten Metadaten-Block."""
    text = pfad.read_text(encoding="utf-8")
    return re.sub(r"<metadata>.*?</metadata>", "", text, flags=re.S)


def hintergrund_entfernen(svg: str) -> str:
    """Erstes <rect> bzw. <circle> (die Fläche hinter dem Logo) entfernen, nur der Inhalt bleibt."""
    return re.sub(r"<(rect|circle)\b[^>]*/>", "", svg, count=1)


def einfarbig(svg: str, farbe: str) -> str:
    """Alle Füllfarben des Inhalts auf eine Farbe setzen (Mitteilungssymbol)."""
    svg = re.sub(r'fill="(?!none)[^"]*"', f'fill="{farbe}"', svg)
    return svg.replace("<path ", f'<path fill="{farbe}" ', 1) if 'fill="' not in svg else svg


def rendern(seite, svg: str, breite: int, hoehe: int, hintergrund: str | None,
            inhalt_anteil: float = 1.0) -> Image.Image:
    """SVG mittig auf einer Fläche breite×hoehe rendern; inhalt_anteil = Kantenlänge des SVG relativ zur kürzeren Seite."""
    kante = round(min(breite, hoehe) * inhalt_anteil)
    svg = re.sub(r'\swidth="[^"]*"', "", svg, count=1)
    svg = re.sub(r'\sheight="[^"]*"', "", svg, count=1)
    svg = svg.replace("<svg ", f'<svg width="{kante}" height="{kante}" ', 1)
    hg = hintergrund or "transparent"
    seite.set_viewport_size({"width": breite, "height": hoehe})
    seite.set_content(
        f'<html><body style="margin:0;width:{breite}px;height:{hoehe}px;background:{hg};'
        f'display:flex;align-items:center;justify-content:center">{svg}</body></html>'
    )
    png = seite.screenshot(omit_background=hintergrund is None,
                           clip={"x": 0, "y": 0, "width": breite, "height": hoehe})
    return Image.open(io.BytesIO(png))


def speichern(bild: Image.Image, ziel: Path, ohne_alpha: bool = False) -> None:
    ziel.parent.mkdir(parents=True, exist_ok=True)
    (bild.convert("RGB") if ohne_alpha else bild.convert("RGBA")).save(ziel, optimize=True)
    print(f"  {ziel.relative_to(APP)} {bild.size[0]}×{bild.size[1]}")


def einpassen(bild: Image.Image, kante: int, anteil: float) -> Image.Image:
    """Sichtbaren Inhalt (Alpha) ausschneiden und mittig auf kante×kante einpassen, Inhalt höchstens anteil der Kante.
    Für das Mitteilungssymbol: Android zeichnet es klein in einen Kreis, Ränder im SVG machen es nur kleiner."""
    inhalt = bild.convert("RGBA").crop(bild.convert("RGBA").getchannel("A").getbbox())
    ziel = kante * anteil
    f = min(ziel / inhalt.width, ziel / inhalt.height)
    inhalt = inhalt.resize((max(1, round(inhalt.width * f)), max(1, round(inhalt.height * f))), Image.LANCZOS)
    flaeche = Image.new("RGBA", (kante, kante), (0, 0, 0, 0))
    flaeche.paste(inhalt, ((kante - inhalt.width) // 2, (kante - inhalt.height) // 2), inhalt)
    return flaeche


def mitteilungssymbole(seite, symbol_weiss: str) -> None:
    """Mitteilungssymbol: 24 dp, weiß auf transparent; das „d.“ füllt 20 dp (Android-Vorgabe 2 dp Rand).
    Auftraggeber 16.12.2026: vorher füllte es nur gut ein Drittel und war in der Vorschau sehr klein."""
    gross = rendern(seite, symbol_weiss, 1024, 1024, None, 1.0)
    for dichte, f in DICHTEN.items():
        klein = round(24 * f)
        speichern(einpassen(gross, klein, 20 / 24), ANDROID_RES / f"drawable-{dichte}/ic_stat_diesdas.png")


def main() -> None:
    standard = APP.parent / "web/public/logo"
    parser = argparse.ArgumentParser()
    parser.add_argument("--icon", type=Path, default=standard / "app-icon.svg")
    parser.add_argument("--symbol", type=Path, default=standard / "symbol-d.svg")
    args = parser.parse_args()

    icon = svg_lesen(args.icon)
    icon_voll = re.sub(r'(<rect\b[^>]*?)\s+rx="[^"]*"', r"\1", icon, count=1)  # iOS rundet selbst ab
    icon_inhalt = hintergrund_entfernen(icon)
    symbol_weiss = einfarbig(hintergrund_entfernen(svg_lesen(args.symbol)), "#FFFFFF")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        seite = browser.new_page(device_scale_factor=1)

        print("iOS")
        speichern(rendern(seite, icon_voll, 1024, 1024, NAVY), IOS_ASSETS / "AppIcon.appiconset/AppIcon-512@2x.png", ohne_alpha=True)
        # Startbildschirm: nur Navy ohne Logo (App-Erlebnis E5, 16.12.2026) – das Logo kommt erst mit der Startanimation
        for name in ("splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"):
            speichern(Image.new("RGB", (2732, 2732), NAVY), IOS_ASSETS / "Splash.imageset" / name, ohne_alpha=True)

        print("Android")
        for dichte, f in DICHTEN.items():
            gross = round(48 * f)
            speichern(rendern(seite, icon, gross, gross, None), ANDROID_RES / f"mipmap-{dichte}/ic_launcher.png")
            rund = rendern(seite, icon_voll, gross, gross, NAVY)
            maske = Image.new("L", rund.size, 0)
            from PIL import ImageDraw
            ImageDraw.Draw(maske).ellipse((0, 0, gross - 1, gross - 1), fill=255)
            rund = rund.convert("RGBA")
            rund.putalpha(maske)
            speichern(rund, ANDROID_RES / f"mipmap-{dichte}/ic_launcher_round.png")
            # Adaptives Icon: 108 dp, sichtbarer Kreis 66 dp → das 512er-Logo auf 66/108 der Fläche
            vorder = round(108 * f)
            speichern(rendern(seite, icon_inhalt, vorder, vorder, None, 66 / 108), ANDROID_RES / f"mipmap-{dichte}/ic_launcher_foreground.png")

        mitteilungssymbole(seite, symbol_weiss)

        # Startbildschirm (Android bis 11 und Capacitor-Splash): nur Navy ohne Logo (App-Erlebnis E5, 16.12.2026)
        for ordner in sorted(ANDROID_RES.glob("drawable*")):
            ziel = ordner / "splash.png"
            if ziel.exists():
                b, h = Image.open(ziel).size
                speichern(Image.new("RGB", (b, h), NAVY), ziel, ohne_alpha=True)

        browser.close()


if __name__ == "__main__":
    main()
