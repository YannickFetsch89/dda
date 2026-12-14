"""
logo_svg.py – DiesDasDüsseldorf
Erzeugt die Logo-Dateien (web/public/logo/*.svg und web/app/icon.svg) mit der Schrift als Pfade.

Warum: Die Dateien setzten „dies“, „das“ und „düsseldorf“ als <text> mit DM Serif Display. Außerhalb der Website (als
Datei geöffnet, in Grafikprogrammen, als Favicon) ist die Schrift nicht geladen – es erschien eine Ersatzschrift, und
die fest gesetzten Punkte (126/246) berührten das „s“. Jetzt sind alle Buchstaben Pfade aus DM Serif Display Italic
(OFL, web/lib/social/schriften/DMSerifDisplay-Italic.ttf), und die Punkte stehen mittig zwischen den Buchstabenkanten.
Maße, Farben und Aufbau bleiben wie bisher.

Aufruf: python tools/logo_svg.py   (fontTools nötig; nur zum Neuerzeugen, nicht im Betrieb)
"""
from __future__ import annotations

from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

WURZEL = Path(__file__).resolve().parents[1]
FONT = TTFont(WURZEL / "web" / "lib" / "social" / "schriften" / "DMSerifDisplay-Italic.ttf")
CMAP, GS, UPM, HMTX = FONT.getBestCmap(), FONT.getGlyphSet(), FONT["head"].unitsPerEm, FONT["hmtx"]
NAVY, GOLD, WEISS = "#1B2540", "#C9A84C", "#F7F8FA"


def _glyphen(text: str) -> list[str]:
    return [CMAP.get(ord(z), ".notdef") for z in text]


def _start(text: str, groesse: float, x: float, anker: str, abstand: float) -> float:
    s = groesse / UPM
    g = _glyphen(text)
    breite = sum(HMTX[n][0] for n in g) * s + abstand * (len(g) - 1)
    return x - (breite if anker == "end" else breite / 2 if anker == "middle" else 0)


def pfad(text: str, groesse: float, x: float, y: float, anker: str = "start", abstand: float = 0) -> str:
    s = groesse / UPM
    cx = _start(text, groesse, x, anker, abstand)
    teile = []
    for n in _glyphen(text):
        pen = SVGPathPen(GS)
        GS[n].draw(TransformPen(pen, (s, 0, 0, -s, cx, y)))
        teile.append(pen.getCommands())
        cx += HMTX[n][0] * s + abstand
    return " ".join(t for t in teile if t)


def kanten(text: str, groesse: float, x: float, anker: str = "start") -> tuple[float, float]:
    """Linke und rechte Kante der sichtbaren Buchstaben (Kursive hängt über die Vorschubbreite hinaus)."""
    s = groesse / UPM
    cx = _start(text, groesse, x, anker, 0)
    links = rechts = None
    for n in _glyphen(text):
        bp = BoundsPen(GS)
        GS[n].draw(bp)
        if bp.bounds:
            a, b = cx + bp.bounds[0] * s, cx + bp.bounds[2] * s
            links = a if links is None else min(links, a)
            rechts = b if rechts is None else max(rechts, b)
        cx += HMTX[n][0] * s
    return links, rechts


def r(v: float) -> str:
    return f"{v:.1f}".rstrip("0").rstrip(".")


def wortmarke(hintergrund: str | None, schrift: str, akzent: str) -> str:
    """400×200 wie bisher: „dies•das•“, Linie, „düsseldorf“ als Kontur."""
    _, dies_r = kanten("dies", 72, 117, "end")
    das_l, das_r = kanten("das", 72, 135)
    p1 = (dies_r + das_l) / 2
    p2 = das_r + (das_l - p1)
    # Mit der echten Kursive ragt „dies“ links aus der Fläche (Kante bei x ≈ -2): Inhalt mittig mit Rand einpassen,
    # Aufbau (oben links, unten eingerückt) bleibt
    dies_l, _ = kanten("dies", 72, 117, "end")
    dues_l, dues_r = kanten("düsseldorf", 72, 200, "middle")
    links, rechts = min(dies_l, 40, dues_l), max(p2 + 5.5, 360, dues_r)
    rand = 16
    k = min(1.0, (400 - 2 * rand) / (rechts - links))
    tx = 200 - k * (links + rechts) / 2
    ty = 100 - k * 100
    bg = f'<rect width="400" height="200" fill="{hintergrund}"/>' if hintergrund else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200" width="400" height="200">{bg}'
            f'<g transform="translate({r(tx)} {r(ty)}) scale({k:.4f})">'
            f'<path d="{pfad("dies", 72, 117, 88, "end")}" fill="{schrift}"/>'
            f'<circle cx="{r(p1)}" cy="76" r="5.5" fill="{akzent}"/>'
            f'<path d="{pfad("das", 72, 135, 88)}" fill="{schrift}"/>'
            f'<circle cx="{r(p2)}" cy="76" r="5.5" fill="{akzent}"/>'
            f'<rect x="40" y="102" width="320" height="2.5" fill="{akzent}"/>'
            f'<path d="{pfad("düsseldorf", 72, 200, 168, "middle")}" fill="none" stroke="{schrift}" stroke-width="1.6"/>'
            f'</g></svg>\n')


def app_icon() -> str:
    """App-Icon „dies•das•“ / Linie / „düsseldorf“ (Kontur).

    Seit 14.12.2026 nach der Vorlage des Auftraggebers (PNG 1024 px, Plan App-Erlebnis E1): zweiter goldener Punkt nach
    „das“, „düsseldorf“ größer (leicht gestreckt). Die Verschiebungen und Maße unten sind aus der Vorlage gemessen
    (Abweichung im Mittel 1,3 von 255 je Pixel). Die Ecke rx bleibt: iOS bekommt das Icon ohne Rundung
    (app/werkzeuge/bilder_erzeugen.py), Android nutzt die Rundung für das alte Icon-Format.
    """
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
            f'<rect width="512" height="512" rx="113" fill="{NAVY}"/>'
            f'<path transform="translate(-2.56 -0.09)" d="{pfad("dies", 108, 246, 232, "end")}" fill="{WEISS}"/>'
            f'<circle cx="256.1" cy="221.5" r="8.5" fill="{GOLD}"/>'
            f'<path transform="translate(0.55 0)" d="{pfad("das", 108, 266, 232)}" fill="{WEISS}"/>'
            f'<circle cx="440.6" cy="223" r="8.5" fill="{GOLD}"/>'
            f'<rect x="51" y="256" width="410" height="9" fill="{GOLD}"/>'
            f'<path transform="translate(-18.97 -19.9) scale(1.0469 1.0756)" d="{pfad("düsseldorf", 80, 256, 340, "middle")}" '
            f'fill="none" stroke="{WEISS}" stroke-width="3.2" stroke-linejoin="round"/>'
            f'</svg>\n')


def favicon() -> str:
    """Rundes „d“ mit goldenem Punkt; der Punkt sitzt mit kleinem Abstand rechts neben dem „d“."""
    _, d_r = kanten("d", 36, 30, "middle")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
            f'<circle cx="32" cy="32" r="32" fill="{NAVY}"/>'
            f'<path d="{pfad("d", 36, 30, 44, "middle")}" fill="{WEISS}"/>'
            f'<circle cx="{r(d_r + 5)}" cy="40" r="3.6" fill="{GOLD}"/>'
            f'</svg>\n')


def profilbild() -> str:
    """„d•d•“ über der Linie, „düs“ als Kontur – die Punkte jetzt golden und mittig wie in der Wortmarke."""
    groesse, y = 97, 236
    # „d d“ mit Platz für die Punkte, als Gruppe zentriert
    d_l, d_r = kanten("d", groesse, 0)
    breite_d = d_r - d_l
    luecke = 34
    gesamt = breite_d * 2 + luecke * 2
    x0 = 256 - gesamt / 2 - d_l
    x1 = x0 + breite_d + luecke
    p1 = x0 + d_r + luecke / 2
    p2 = x1 + d_r + luecke / 2
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
            f'<circle cx="256" cy="256" r="256" fill="{NAVY}"/>'
            f'<path d="{pfad("d", groesse, x0, y)}" fill="{WEISS}"/>'
            f'<circle cx="{r(p1)}" cy="{y - 13}" r="8" fill="{GOLD}"/>'
            f'<path d="{pfad("d", groesse, x1, y)}" fill="{WEISS}"/>'
            f'<circle cx="{r(p2)}" cy="{y - 13}" r="8" fill="{GOLD}"/>'
            f'<rect x="102" y="262" width="308" height="10" fill="{GOLD}"/>'
            f'<path d="{pfad("düs", 69, 256, 350, "middle")}" fill="none" stroke="{WEISS}" stroke-width="3.2" stroke-linejoin="round"/>'
            f'</svg>\n')


def symbol_d() -> str:
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">'
            f'<circle cx="256" cy="256" r="256" fill="{GOLD}"/>'
            f'<path d="{pfad("d.", 236, 256, 335, "middle", -9)}" fill="{NAVY}"/>'
            f'</svg>\n')


DATEIEN = {
    "web/public/logo/logo-wortmarke-hell.svg": wortmarke(None, NAVY, GOLD),
    "web/public/logo/logo-wortmarke-dunkel.svg": wortmarke(NAVY, WEISS, GOLD),
    "web/public/logo/logo-wortmarke-auf-gold.svg": wortmarke(GOLD, NAVY, NAVY),
    "web/public/logo/app-icon.svg": app_icon(),
    "web/public/logo/favicon.svg": favicon(),
    "web/app/icon.svg": favicon(),
    "web/public/logo/profilbild-rund.svg": profilbild(),
    "web/public/logo/symbol-d.svg": symbol_d(),
}

if __name__ == "__main__":
    for name, inhalt in DATEIEN.items():
        (WURZEL / name).write_text(inhalt, encoding="utf-8")
        print(name)
