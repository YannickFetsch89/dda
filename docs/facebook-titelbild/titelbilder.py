"""
Facebook-Titelbild (16:9, 1920×1080) – 5 Vorschläge im CI von dies.das.düsseldorf.

Logo: wie web/public/logo/logo-wortmarke-*.svg („dies•das•“ kursiv, Goldlinie, „düsseldorf“ als Kontur), Schrift
DM Serif Display Italic (OFL) – die Buchstaben werden als Pfade gesetzt, damit das Bild ohne installierte Schrift
gleich aussieht. Stadt-Elemente sind eigene, von Hand als SVG gezeichnete Illustrationen (keine Fotos, keine KI).

Aufruf: python titelbilder.py <DM-Serif-Italic.woff2 oder .ttf>  → schreibt titelbild-*.svg; gerendert wird mit
node render.mjs <web/node_modules>.
Sichtbarer Bereich: Facebook zeigt am Desktop nur ein Band von ca. 1920×730 in der Mitte, mobil das ganze 16:9 mit dem
Profilbild unten links – deshalb Logo in der Mitte, unten links ruhig.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HIER = Path(__file__).parent
B, H = 1920, 1080
NAVY, NAVY2, GOLD, GOLD_HELL, CREME, WEISS = "#1B2540", "#26325A", "#C9A84C", "#E3C97A", "#F5EEDB", "#F7F8FA"

FONT = TTFont(sys.argv[1])
CMAP = FONT.getBestCmap()
GS = FONT.getGlyphSet()
UPM = FONT["head"].unitsPerEm
HMTX = FONT["hmtx"]


def text_pfad(text: str, groesse: float, x: float, y: float, anker: str = "start") -> str:
    """Text als SVG-Pfad (ohne Kerning, wie es der Logo-Entwurf auch nicht nutzt)."""
    s = groesse / UPM
    glyphen = [CMAP.get(ord(z), ".notdef") for z in text]
    breite = sum(HMTX[g][0] for g in glyphen) * s
    cx = x - (breite if anker == "end" else breite / 2 if anker == "middle" else 0)
    teile = []
    for g in glyphen:
        pen = SVGPathPen(GS)
        GS[g].draw(TransformPen(pen, (s, 0, 0, -s, cx, y)))
        teile.append(pen.getCommands())
        cx += HMTX[g][0] * s
    return " ".join(teile)


def tinte(text: str, groesse: float, x: float, anker: str = "start") -> tuple[float, float]:
    """Linke und rechte Kante der sichtbaren Buchstaben (nicht der Vorschubbreite) – die Kursive hängt über."""
    s = groesse / UPM
    glyphen = [CMAP.get(ord(z), ".notdef") for z in text]
    breite = sum(HMTX[g][0] for g in glyphen) * s
    cx = x - (breite if anker == "end" else breite / 2 if anker == "middle" else 0)
    links = rechts = None
    for g in glyphen:
        bp = BoundsPen(GS)
        GS[g].draw(bp)
        if bp.bounds:
            a, b = cx + bp.bounds[0] * s, cx + bp.bounds[2] * s
            links = a if links is None else min(links, a)
            rechts = b if rechts is None else max(rechts, b)
        cx += HMTX[g][0] * s
    return links, rechts


def logo(cx: float, cy: float, breite: float, schrift: str, akzent: str) -> str:
    """Wortmarke im Maß der Logo-SVG (viewBox 400×200), zentriert auf (cx, cy).
    Die Punkte stehen genau mittig in der Lücke zwischen den Buchstabenkanten und mit demselben Abstand hinter „das“
    (in der Logo-SVG liegen sie fest bei 126/246 und berühren mit dieser Schrift das „s“)."""
    k = breite / 400
    tx, ty = cx - 200 * k, cy - 100 * k
    _, dies_rechts = tinte("dies", 72, 117, "end")
    das_links, das_rechts = tinte("das", 72, 135)
    p1 = (dies_rechts + das_links) / 2
    p2 = das_rechts + (das_links - p1)
    return (f'<g transform="translate({tx:.1f} {ty:.1f}) scale({k:.4f})">'
            f'<path d="{text_pfad("dies", 72, 117, 88, "end")}" fill="{schrift}"/>'
            f'<circle cx="{p1:.1f}" cy="76" r="5.5" fill="{akzent}"/>'
            f'<path d="{text_pfad("das", 72, 135, 88)}" fill="{schrift}"/>'
            f'<circle cx="{p2:.1f}" cy="76" r="5.5" fill="{akzent}"/>'
            f'<rect x="40" y="102" width="320" height="2.5" fill="{akzent}"/>'
            f'<path d="{text_pfad("düsseldorf", 72, 200, 168, "middle")}" fill="none" stroke="{schrift}" stroke-width="1.6"/>'
            f'</g>')


# ── Illustrationen (Strichzeichnung; f = Füllung oder „none“, s = Strich) ──────────────────────────────

def rheinturm(x, boden, h, s, f="none", w=3, licht=None):
    """Rheinturm: schlanker Schaft, Korb mit Restaurant, Antenne, Lichtzeitpegel."""
    korb = boden - 0.66 * h
    p = [f'<path d="M{x-16} {boden} L{x-7} {korb+24} L{x+7} {korb+24} L{x+16} {boden} Z" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>',
         f'<path d="M{x-12} {korb+24} L{x-34} {korb+8} L{x-38} {korb-10} L{x-26} {korb-26} L{x+26} {korb-26} L{x+38} {korb-10} L{x+34} {korb+8} L{x+12} {korb+24} Z" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>',
         f'<line x1="{x-36}" y1="{korb-6}" x2="{x+36}" y2="{korb-6}" stroke="{s}" stroke-width="{w*0.7}"/>',
         f'<path d="M{x-10} {korb-26} L{x-6} {korb-70} L{x+6} {korb-70} L{x+10} {korb-26}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>',
         f'<line x1="{x}" y1="{korb-70}" x2="{x}" y2="{boden-h}" stroke="{s}" stroke-width="{w}" stroke-linecap="round"/>']
    if licht:
        for i in range(14):
            yy = boden - 20 - i * ((boden - korb - 50) / 14)
            p.append(f'<circle cx="{x}" cy="{yy:.1f}" r="{2.6}" fill="{licht}"/>')
    return "".join(p)


def gehry(x, boden, k, s, f="none", w=3):
    """Drei Gehry-Bauten im Medienhafen: geschwungene Fassaden mit Fensterraster."""
    teile = []
    bauten = [(0, 150 * k, 170 * k, 0.10), (165 * k, 95 * k, 230 * k, -0.12), (275 * k, 110 * k, 140 * k, 0.08)]
    for dx, bw, bh, krumm in bauten:
        x0, x1, oben = x + dx, x + dx + bw, boden - bh
        d = (f"M{x0} {boden} C{x0 - bw*krumm*3} {boden - bh*0.35} {x0 + bw*krumm*3} {oben + bh*0.35} {x0 + bw*krumm} {oben} "
             f"Q{(x0+x1)/2} {oben - 14*k} {x1 + bw*krumm} {oben} "
             f"C{x1 + bw*krumm*3} {oben + bh*0.35} {x1 - bw*krumm*3} {boden - bh*0.35} {x1} {boden} Z")
        teile.append(f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>')
        reihen, spalten = int(bh / (26 * k)), max(2, int(bw / (26 * k)))
        for r in range(1, reihen):
            yy = oben + r * (bh / reihen)
            versatz = math.sin(r / reihen * math.pi) * bw * krumm
            for c in range(spalten):
                xx = x0 + bw * (c + 0.5) / spalten + versatz - 5 * k
                teile.append(f'<rect x="{xx:.1f}" y="{yy-8*k:.1f}" width="{10*k:.1f}" height="{12*k:.1f}" fill="none" stroke="{s}" stroke-width="{w*0.5}"/>')
    return "".join(teile)


def bruecke(x0, x1, deck, pylon_x, pylon_h, s, w=3):
    """Schrägseilbrücke (wie Rheinknie- oder Oberkasseler Brücke): ein Pylon, Seile im Fächer."""
    t = [f'<line x1="{x0}" y1="{deck}" x2="{x1}" y2="{deck}" stroke="{s}" stroke-width="{w*1.4}" stroke-linecap="round"/>',
         f'<line x1="{x0}" y1="{deck+14}" x2="{x1}" y2="{deck+14}" stroke="{s}" stroke-width="{w*0.6}"/>',
         f'<line x1="{pylon_x}" y1="{deck+40}" x2="{pylon_x}" y2="{deck-pylon_h}" stroke="{s}" stroke-width="{w*2}" stroke-linecap="round"/>']
    for i in range(1, 9):
        top = deck - pylon_h + i * 10
        t.append(f'<line x1="{pylon_x}" y1="{top}" x2="{pylon_x - i*(pylon_x-x0)/9:.1f}" y2="{deck}" stroke="{s}" stroke-width="{w*0.5}"/>')
        t.append(f'<line x1="{pylon_x}" y1="{top}" x2="{pylon_x + i*(x1-pylon_x)/9:.1f}" y2="{deck}" stroke="{s}" stroke-width="{w*0.5}"/>')
    for px in (x0 + (pylon_x - x0) * 0.35, pylon_x + (x1 - pylon_x) * 0.55):
        t.append(f'<line x1="{px:.1f}" y1="{deck+14}" x2="{px:.1f}" y2="{deck+60}" stroke="{s}" stroke-width="{w*1.2}"/>')
    return "".join(t)


def lambertus(x, boden, k, s, f="none", w=3):
    """St. Lambertus: Kirchenschiff und der gedrehte, leicht schiefe Turmhelm."""
    turm_b, turm_h = 46 * k, 120 * k
    spitze_y = boden - turm_h - 150 * k
    t = [f'<path d="M{x-110*k} {boden} L{x-110*k} {boden-70*k} L{x-60*k} {boden-110*k} L{x-turm_b/2} {boden-70*k} L{x-turm_b/2} {boden} Z" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>',
         f'<rect x="{x-turm_b/2}" y="{boden-turm_h}" width="{turm_b}" height="{turm_h}" fill="{f}" stroke="{s}" stroke-width="{w}"/>',
         f'<path d="M{x-turm_b/2} {boden-turm_h} Q{x-10*k} {boden-turm_h-70*k} {x+8*k} {spitze_y} Q{x+16*k} {boden-turm_h-60*k} {x+turm_b/2} {boden-turm_h} Z" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>']
    for i in range(1, 5):
        yy = boden - turm_h - i * 30 * k
        t.append(f'<path d="M{x-turm_b/2 + i*4*k} {yy+8*k} Q{x} {yy-6*k} {x+turm_b/2 - i*4*k} {yy+2*k}" fill="none" stroke="{s}" stroke-width="{w*0.5}"/>')
    t.append(f'<line x1="{x+8*k}" y1="{spitze_y}" x2="{x+8*k}" y2="{spitze_y-20*k}" stroke="{s}" stroke-width="{w*0.8}"/>')
    t.append(f'<path d="M{x-12*k} {boden-turm_h+40*k} a{12*k} {14*k} 0 0 1 {24*k} 0 v{30*k} h{-24*k} Z" fill="none" stroke="{s}" stroke-width="{w*0.6}"/>')
    return "".join(t)


def schlossturm(x, boden, k, s, f="none", w=3):
    """Schlossturm am Burgplatz: quadratischer Turm mit barocker Haube und Laterne."""
    tb, th = 70 * k, 130 * k
    oben = boden - th
    return (f'<rect x="{x-tb/2}" y="{oben}" width="{tb}" height="{th}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
            f'<path d="M{x-tb/2-6*k} {oben} Q{x-tb/2} {oben-40*k} {x} {oben-55*k} Q{x+tb/2} {oben-40*k} {x+tb/2+6*k} {oben} Z" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>'
            f'<rect x="{x-9*k}" y="{oben-80*k}" width="{18*k}" height="{25*k}" fill="{f}" stroke="{s}" stroke-width="{w*0.8}"/>'
            f'<path d="M{x-12*k} {oben-80*k} Q{x} {oben-100*k} {x+12*k} {oben-80*k}" fill="{f}" stroke="{s}" stroke-width="{w*0.8}"/>'
            f'<line x1="{x}" y1="{oben-100*k}" x2="{x}" y2="{oben-118*k}" stroke="{s}" stroke-width="{w*0.8}"/>'
            f'<circle cx="{x}" cy="{oben+32*k}" r="{14*k}" fill="none" stroke="{s}" stroke-width="{w*0.7}"/>'
            f'<line x1="{x}" y1="{oben+32*k}" x2="{x}" y2="{oben+22*k}" stroke="{s}" stroke-width="{w*0.6}"/>'
            f'<line x1="{x}" y1="{oben+32*k}" x2="{x+8*k}" y2="{oben+32*k}" stroke="{s}" stroke-width="{w*0.6}"/>'
            f'<path d="M{x-14*k} {boden} v{-40*k} a{14*k} {14*k} 0 0 1 {28*k} 0 v{40*k}" fill="none" stroke="{s}" stroke-width="{w*0.7}"/>')


def riesenrad(cx, cy, r, s, w=3, gondel=None):
    t = [f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{s}" stroke-width="{w}"/>',
         f'<circle cx="{cx}" cy="{cy}" r="{r*0.12}" fill="none" stroke="{s}" stroke-width="{w}"/>',
         f'<path d="M{cx} {cy} L{cx-r*0.55} {cy+r*1.35} M{cx} {cy} L{cx+r*0.55} {cy+r*1.35}" stroke="{s}" stroke-width="{w*1.2}" stroke-linecap="round"/>']
    for i in range(12):
        a = i * math.pi / 6
        ex, ey = cx + r * math.cos(a), cy + r * math.sin(a)
        t.append(f'<line x1="{cx}" y1="{cy}" x2="{ex:.1f}" y2="{ey:.1f}" stroke="{s}" stroke-width="{w*0.5}"/>')
        t.append(f'<rect x="{ex-7:.1f}" y="{ey+2:.1f}" width="14" height="12" rx="3" fill="{gondel or "none"}" stroke="{s}" stroke-width="{w*0.6}"/>')
    return "".join(t)


def radschlaeger(x, y, k, s, w=3, winkel=0):
    """Düsseldorfer Radschläger mitten im Rad: Hände am Boden, Beine gespreizt in der Luft, Bewegungsbögen."""
    lw = w * 2.2
    return (f'<g transform="rotate({winkel} {x} {y})" stroke-linecap="round" stroke-linejoin="round">'
            # Bewegungsbögen
            f'<path d="M{x-70*k} {y+10*k} A{72*k} {72*k} 0 0 1 {x-20*k} {y-66*k}" fill="none" stroke="{s}" stroke-width="{w}" stroke-dasharray="{6*k} {9*k}" opacity="0.8"/>'
            f'<path d="M{x+70*k} {y-10*k} A{72*k} {72*k} 0 0 1 {x+20*k} {y+66*k}" fill="none" stroke="{s}" stroke-width="{w}" stroke-dasharray="{6*k} {9*k}" opacity="0.8"/>'
            # Beine (oben, gespreizt)
            f'<path d="M{x-38*k} {y-52*k} L{x} {y-8*k} L{x+38*k} {y-52*k}" fill="none" stroke="{s}" stroke-width="{lw}"/>'
            # Rumpf
            f'<line x1="{x}" y1="{y-8*k}" x2="{x}" y2="{y+22*k}" stroke="{s}" stroke-width="{lw*1.3}"/>'
            # Arme (unten, zum Boden)
            f'<path d="M{x-34*k} {y+52*k} L{x} {y+22*k} L{x+34*k} {y+52*k}" fill="none" stroke="{s}" stroke-width="{lw}"/>'
            # Kopf zwischen den Armen
            f'<circle cx="{x}" cy="{y+38*k}" r="{9*k}" fill="{s}"/>'
            f'<line x1="{x-50*k}" y1="{y+56*k}" x2="{x+50*k}" y2="{y+56*k}" stroke="{s}" stroke-width="{w}" opacity="0.6"/>'
            f'</g>')


def altbier(x, y, k, s, w=3, bier=None, schaum=None):
    """Altbier im typischen geraden Becher mit Schaumkrone."""
    return (f'<rect x="{x-16*k}" y="{y-60*k}" width="{32*k}" height="{60*k}" rx="{3*k}" fill="{bier or "none"}" stroke="{s}" stroke-width="{w}"/>'
            f'<path d="M{x-18*k} {y-58*k} q{-4*k} {-14*k} {9*k} {-14*k} q{4*k} {-10*k} {14*k} {-4*k} q{9*k} {-8*k} {16*k} {2*k} q{10*k} {0} {6*k} {14*k} Z" fill="{schaum or "none"}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>'
            f'<line x1="{x-8*k}" y1="{y-48*k}" x2="{x-8*k}" y2="{y-10*k}" stroke="{s}" stroke-width="{w*0.5}" opacity="0.6"/>')


def wellen(x0, x1, y, s, w=2.5, n=3, abstand=16, amp=6, laenge=60):
    t = []
    for i in range(n):
        yy = y + i * abstand
        d = f"M{x0} {yy}"
        xx = x0
        while xx < x1:
            d += f" q{laenge/4} {-amp} {laenge/2} 0 t{laenge/2} 0"
            xx += laenge
        t.append(f'<path d="{d}" fill="none" stroke="{s}" stroke-width="{w}" stroke-linecap="round" opacity="{1 - i*0.25:.2f}"/>')
    return "".join(t)


def stern(x, y, r, f):
    return (f'<path d="M{x} {y-r} Q{x} {y} {x+r} {y} Q{x} {y} {x} {y+r} Q{x} {y} {x-r} {y} Q{x} {y} {x} {y-r} Z" fill="{f}"/>')


def schiff(x, y, k, s, w=3):
    """Ausflugsschiff auf dem Rhein: Rumpf, Deck mit Fensterreihe, Schornstein."""
    t = [f'<path d="M{x-90*k} {y-20*k} L{x+90*k} {y-20*k} L{x+70*k} {y} L{x-75*k} {y} Z" fill="none" stroke="{s}" stroke-width="{w}" stroke-linejoin="round"/>',
         f'<rect x="{x-60*k}" y="{y-48*k}" width="{110*k}" height="{28*k}" rx="{4*k}" fill="none" stroke="{s}" stroke-width="{w}"/>',
         f'<rect x="{x-35*k}" y="{y-68*k}" width="{50*k}" height="{20*k}" rx="{3*k}" fill="none" stroke="{s}" stroke-width="{w}"/>',
         f'<rect x="{x+25*k}" y="{y-78*k}" width="{12*k}" height="{30*k}" fill="none" stroke="{s}" stroke-width="{w}"/>']
    for i in range(6):
        t.append(f'<circle cx="{x-48*k + i*17*k:.1f}" cy="{y-34*k}" r="{4*k}" fill="none" stroke="{s}" stroke-width="{w*0.6}"/>')
    t.append(wellen(x - 110 * k, x + 110 * k, y + 12 * k, s, w * 0.7, 2, 12 * k, 4 * k, 40 * k))
    return "".join(t)


def senf(x, y, k, s, w=3):
    """Senftöpfchen (Düsseldorfer Löwensenf-Tradition, ohne Marke): bauchiger Topf mit Deckel."""
    return (f'<path d="M{x-22*k} {y-44*k} Q{x-30*k} {y-20*k} {x-20*k} {y} L{x+20*k} {y} Q{x+30*k} {y-20*k} {x+22*k} {y-44*k} Z" fill="none" stroke="{s}" stroke-width="{w}"/>'
            f'<rect x="{x-25*k}" y="{y-54*k}" width="{50*k}" height="{10*k}" rx="{3*k}" fill="none" stroke="{s}" stroke-width="{w}"/>'
            f'<line x1="{x-12*k}" y1="{y-26*k}" x2="{x+12*k}" y2="{y-26*k}" stroke="{s}" stroke-width="{w*0.6}"/>')


def svg(inhalt: str, hintergrund: str) -> str:
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{B}" height="{H}" viewBox="0 0 {B} {H}">'
            f'{hintergrund}{inhalt}</svg>')


def skyline(boden, s, f, w, licht=None):
    """Gemeinsame Stadtsilhouette am unteren Rand (Reihenfolge wie am Rheinufer, vereinfacht)."""
    return (gehry(40, boden, 1.0, s, f, w)
            + rheinturm(470, boden, 440, s, f, w, licht)
            + lambertus(1230, boden, 1.0, s, f, w)
            + schlossturm(1390, boden, 1.0, s, f, w)
            + riesenrad(1620, boden - 190, 120, s, w)
            + bruecke(1730, 1920, boden - 60, 1830, 230, s, w))


def vorschlag_1():
    """Nacht am Rhein: Navy, goldene Strichzeichnung, Lichtzeitpegel leuchtet, Logo hell."""
    bg = f'<rect width="{B}" height="{H}" fill="{NAVY}"/>'
    sterne = "".join(stern(x, y, r, GOLD_HELL) for x, y, r in [(300, 160, 9), (760, 120, 6), (1180, 150, 8), (1500, 110, 6), (1760, 200, 9), (180, 330, 5), (1640, 360, 5)])
    boden = 900
    return svg(sterne + skyline(boden, GOLD, "none", 3, licht=GOLD_HELL) + wellen(0, B, boden + 40, GOLD, 2.5, 3, 18)
               + logo(960, 400, 820, WEISS, GOLD), bg)


def vorschlag_2():
    """Creme-Linien: heller Hintergrund, Navy-Strichzeichnung, Gold als Akzent, Logo dunkel."""
    bg = f'<rect width="{B}" height="{H}" fill="{CREME}"/>'
    boden = 920
    akzent = (f'<circle cx="560" cy="{boden-343}" r="70" fill="{GOLD}" opacity="0.35"/>'
              f'<circle cx="1620" cy="{boden-190}" r="128" fill="{GOLD}" opacity="0.18"/>')
    return svg(akzent + skyline(boden, NAVY, "none", 3) + wellen(0, B, boden + 34, GOLD, 3, 3, 18)
               + logo(960, 380, 820, NAVY, GOLD), bg)


def vorschlag_3():
    """Gold-Fläche: Logo auf Gold (wie logo-wortmarke-auf-gold), Silhouette als Navy-Fläche."""
    bg = f'<rect width="{B}" height="{H}" fill="{GOLD}"/>'
    boden = 930
    fluss = f'<rect x="0" y="{boden}" width="{B}" height="{H-boden}" fill="{NAVY}"/>'
    return svg(skyline(boden, NAVY, NAVY, 3) + fluss + wellen(0, B, boden + 40, GOLD, 3, 3, 20)
               + logo(960, 360, 820, NAVY, WEISS), bg)


def vorschlag_4():
    """Kritzel-Icons: Navy, verstreute goldene und weiße Zeichnungen rund ums Logo."""
    bg = f'<rect width="{B}" height="{H}" fill="{NAVY}"/>'
    icons = (rheinturm(250, 760, 430, GOLD, "none", 3, GOLD_HELL)
             + altbier(470, 820, 1.6, WEISS, 3)
             + radschlaeger(1690, 790, 1.6, GOLD, 3, 18)
             + riesenrad(1720, 330, 95, WEISS, 2.5)
             + schiff(470, 300, 1.2, GOLD, 3)
             + gehry(1150, 960, 0.75, WEISS, "none", 2.5)
             + schlossturm(820, 960, 0.8, GOLD, "none", 2.5)
             + "".join(stern(x, y, r, GOLD_HELL) for x, y, r in [(150, 150, 8), (640, 140, 6), (1320, 120, 7), (1840, 560, 7), (980, 990, 6), (90, 520, 5)]))
    return svg(icons + logo(960, 470, 860, WEISS, GOLD), bg)


def vorschlag_5():
    """Rheinpanorama: Verlauf Abendhimmel, Flächen-Silhouette in Navy, Spiegelung im Rhein, Logo in hellem Kasten."""
    bg = (f'<defs><linearGradient id="himmel" x1="0" y1="0" x2="0" y2="1">'
          f'<stop offset="0" stop-color="{NAVY}"/><stop offset="0.65" stop-color="#3B4A7A"/><stop offset="1" stop-color="{GOLD_HELL}"/>'
          f'</linearGradient></defs><rect width="{B}" height="{H}" fill="url(#himmel)"/>')
    boden = 860
    silhouette = skyline(boden, "#141B30", "#141B30", 2)
    spiegel = f'<g transform="translate(0 {2*boden}) scale(1 -1)" opacity="0.10">{skyline(boden, GOLD_HELL, GOLD_HELL, 2)}</g>'
    wasser = f'<rect x="0" y="{boden}" width="{B}" height="{H-boden}" fill="#18213A"/>'
    lichter = "".join(f'<circle cx="{470}" cy="{boden-20-i*17.6:.1f}" r="2.6" fill="{GOLD_HELL}"/>' for i in range(14))
    kasten = f'<rect x="{960-440}" y="{330-170}" width="880" height="340" rx="28" fill="{NAVY}" opacity="0.82"/>'
    return svg(wasser + spiegel + silhouette + lichter + wellen(0, B, boden + 50, GOLD_HELL, 2, 3, 22) + kasten
               + logo(960, 330, 740, WEISS, GOLD), bg)


for nr, fn in enumerate([vorschlag_1, vorschlag_2, vorschlag_3, vorschlag_4, vorschlag_5], 1):
    (HIER / f"titelbild-{nr}.svg").write_text(fn(), encoding="utf-8")
    print(f"titelbild-{nr}.svg")

# Logo einzeln (transparent), zum Auflegen auf ein Hintergrundbild, z. B. aus Gemini (siehe gemini-prompt.md)
LB, LH = 2000, 1000
for name, schrift, akzent in (("logo-hell", WEISS, GOLD), ("logo-dunkel", NAVY, GOLD), ("logo-auf-gold", NAVY, WEISS)):
    inhalt = logo(LB / 2, LH / 2, 1900, schrift, akzent)
    (HIER / f"{name}.svg").write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{LB}" height="{LH}" viewBox="0 0 {LB} {LH}">{inhalt}</svg>', encoding="utf-8")
    print(f"{name}.svg")
