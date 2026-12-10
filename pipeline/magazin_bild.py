"""
magazin_bild.py – DiesDasDüsseldorf
Eigene Aufmacherbilder für Magazin-Beiträge (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Schritt 2).

Ablauf je Beitrag (Plan Abschnitt 2 und 4):
  1. Eigenes Foto geht vor (E4): eingebettete Orte mit eigenem Bild (mind. 1200 px breit) → Foto-Variante, keine KI.
     Nur mit ki_erzwingen (Admin-Knopf „Neues Bild erzeugen“) entsteht trotzdem ein KI-Bild.
  2. Bildbriefing (Bildzeile, Unterzeile, Szene): aus dem Entwurf des Ressort-Agenten, sonst ein kleiner Claude-Aufruf.
  3. Je Variante (E3: zwei) ein Plakat MIT Schrift von xAI Grok Imagine (E1) im Stil der Rubrik (E5).
  4. Claude liest das Bild (E2): Schrift buchstabengenau? Vollständig im 1:1-Zuschnitt? Fremde Schrift/Logos?
     Fotorealistisch? → bestanden / einmal neu / Sicherheitsnetz: Motiv OHNE Schrift, die Website setzt den Text.
     Fotorealistische Bilder werden immer verworfen (E6).
  5. WebP in den privaten Bucket „magazin-bilder“ (<beitrag-id>/<variante>.webp), Metadaten in magazin_beitraege.aufmacher.
     Ist noch kein eigenes Bild gewählt (Rubrik-Ersatzbild), wird die erste bestandene Variante Aufmacher.
  6. Monatsdeckel 10 $ nur für Bilder (E7, Posten „bild“), Reservierung vor jedem Aufruf wie bei den Texten.

Schreibt nie den Status eines Beitrags und fasst veröffentlichte Beiträge nicht an (Bestand: Plan Schritt 5).
Schlüssel: XAI_API_KEY, ANTHROPIC_API_KEY, SUPABASE_* (nie im Log).
"""
from __future__ import annotations

import base64
import io
import json
import logging
import os
import re
import secrets
from dataclasses import dataclass
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Callable, Protocol

import httpx
from PIL import Image

from pipeline.schluessel import bereinigen

logger = logging.getLogger(__name__)

# ── Einstellungen (Plan Abschnitt 7 und 11) ────────────────────────────────────────────────────────
XAI_URL = "https://api.x.ai/v1/images/generations"
BILD_MODELL = "grok-imagine-image-2.0"
SEITENVERHAELTNIS = "3:2"   # Grundbild; Seite 16:9, Google/Messenger 1:1, 4:3, 1200×630 über die Zuschnitt-Route
AUFLOESUNG = "2k"           # 2496 × 1664
QUALITAET = "medium"        # höchste Stufe bei grok-imagine-image-2.0
PREIS_BILD_USD = 0.08       # in der Probe je Bild abgerechnet (2k); gemessen wird aus usage.cost_in_usd_ticks
TICKS_JE_USD = 10_000_000_000
PRUEF_MODELL = "claude-opus-5-5"
PREIS_EIN = 4.0 / 1_000_000
PREIS_AUS = 20.0 / 1_000_000
PRUEF_SCHAETZUNG_USD = 0.03
BRIEFING_SCHAETZUNG_USD = 0.03
DECKEL_BILD_USD = 10.0      # E7, eigener Posten „bild“
VARIANTEN_STANDARD = 2      # E3
VERSUCHE_MIT_TEXT = 2       # ein Neuversuch bei Schriftfehler (Plan 2.3)
BUCKET = "magazin-bilder"
ZIEL_BREITE = 1920          # abgelegtes WebP 1920 × 1280
MIN_FOTO_BREITE = 1200      # E4: eigenes Foto erst ab dieser Breite …
MIN_FOTO_QUER = 1.3         # … und nur quer (mind. ~4:3) – Hochformat taugt nicht für 16:9 (Probelauf 07.12.)
NACHWEIS_EIGEN = "dies.das.düsseldorf"   # web/lib/magazin-bilder.ts eigenesFoto(): kein sichtbarer Nachweis
FREMDFOTO = "/ort-bilder/weihnachtsmaerkte/koe-on-ice.webp"
WEB_PUBLIC = Path(__file__).resolve().parents[1] / "web" / "public"
UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)
BEARBEITBAR = ("entwurf", "in_pruefung")
# Veröffentlichte Beiträge: nur neue Varianten in aufmacher (Trigger erlaubt das seit Schritt 4), den Aufmacher
# selbst (hero_*) wählt der Admin
MIT_VARIANTEN = BEARBEITBAR + ("veroeffentlicht",)

# ── Stile (E5): Bausteine wörtlich aus Social (DD-social docs/social-stufe2-entwuerfe/gemini-stilvergleich-familie.md),
#    Siebdruck und Lithografie aus der Probe (Plan Abschnitt 3 und 11) ─────────────────────────────────────────
STIL = {
    "aquarell": "classic picture-book watercolor illustration, soft wet-on-wet washes, fine ink outlines, visible paper "
                "texture, gentle and nostalgic",
    "gouache": "mid-century children's book illustration in opaque gouache, simplified shapes, flat color areas with "
               "subtle brush texture, charming and graphic, slightly retro",
    "papierschnitt": "layered paper-cut diorama, several paper layers with soft shadows, tiny warm fairy lights, crafted "
                     "and magical, matching a navy, cream and gold paper-cut city skyline",
    "knete": "soft 3D claymation style, rounded friendly shapes, matte clay textures, miniature tilt-shift feeling, "
             "playful and cozy",
    "buntstift": "colored pencil and wax crayon illustration on textured paper, visible strokes, hand-drawn warmth, "
                 "joyful and childlike but refined",
    "siebdruck": "screen-printed concert poster, two to three bold ink colors on dark paper, visible print texture, "
                 "halftone accents, graphic and energetic",
    "litho": "vintage 1950s lithographic travel poster, flat stylized shapes, limited palette of navy, red, gold and "
             "cream, subtle grain and slightly offset print registration, clearly illustrated and graphic, "
             "no realistic lighting",
    "linol": "hand-printed linocut poster, three to four ink colors (deep navy, warm red, gold, cream) on cream paper, "
             "bold carved lines and visible wood-grain print texture, flat shapes, clearly handmade and illustrated, "
             "not painterly, no glow effects",
}
RUBRIK_STIL = {
    "wochenvorschau": "papierschnitt",
    "monats-tipps": "gouache",
    "saison": "litho",          # 07.12.2026 nach der Probe gewählt (Linolschnitt bleibt Reserve)
    "nachtleben": "siebdruck",
    "genuss": "aquarell",
    "stadtleben": "buntstift",
}
# Familie: Stil des Monats wie der Familien-Monat auf Instagram (Social-Konzept 6.5, Tabelle je Kalendermonat)
FAMILIE_MONAT = {1: "aquarell", 6: "aquarell", 11: "aquarell", 2: "gouache", 7: "gouache", 12: "gouache",
                 3: "papierschnitt", 8: "papierschnitt", 4: "knete", 9: "knete", 5: "buntstift", 10: "buntstift"}


def stil_fuer(rubrik: str, stichtag: date) -> str:
    if rubrik == "familie":
        return FAMILIE_MONAT[stichtag.month]
    return RUBRIK_STIL.get(rubrik, "buntstift")


# ── Briefing ───────────────────────────────────────────────────────────────────────────────────────

@dataclass
class Briefing:
    bildzeile: str      # deutsch, kurz (Probe: bis 30 Zeichen sicher)
    unterzeile: str     # deutsch, Stichworte mit „·“
    szene: str          # englisch, nur für den Bild-Prompt

    def pruefen(self) -> list[str]:
        """Grenzen, damit die Schrift ins Bild und in den 1:1-Zuschnitt passt."""
        fehler = []
        for name, wert, grenze in (("Bildzeile", self.bildzeile, 32), ("Unterzeile", self.unterzeile, 40),
                                   ("Szene", self.szene, 600)):
            if not wert.strip():
                fehler.append(f"{name} fehlt")
            elif len(wert) > grenze:
                fehler.append(f"{name} hat {len(wert)} Zeichen (höchstens {grenze})")
            elif re.search(r"[\"\n\r{}<>]", wert):
                fehler.append(f"{name} enthält unerlaubte Zeichen")
        return fehler


BRIEFING_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["bildzeile", "unterzeile", "szene"],
    "properties": {"bildzeile": {"type": "string"}, "unterzeile": {"type": "string"}, "szene": {"type": "string"}},
}

BRIEFING_REGELN = """Du entwirfst das Aufmacherbild (Illustration mit Schrift) für einen Beitrag im Magazin von
dies.das.düsseldorf. Liefere:
- bildzeile: deutsch, 2–4 Wörter, höchstens 30 Zeichen, griffig, ohne Anführungszeichen (z. B. „Düsseldorf mit Kindern“).
- unterzeile: deutsch, 2–3 Stichworte, getrennt mit „ · “, höchstens 38 Zeichen (z. B. „Musical · Kinderkino · Rodelbahn“).
- szene: ENGLISCH, 1–2 Sätze, was das Bild zeigt. Düsseldorfer Wahrzeichen (Rheinturm, Altstadt, Rheinufer,
  Medienhafen, Kö) gern, wenn sie passen. Menschen nur klein, von hinten oder als Silhouette. Keine echten Personen,
  keine Marken, Logos, Schilder oder Schrift in der Szene, keine Nachbildung eines bestimmten Lokals oder Hauses.
Keine Fakten erfinden: Bildzeile und Unterzeile fassen nur zusammen, was im Beitrag steht.
Feste Reihen: Rubrik wochenvorschau → bildzeile „Deine Woche in Düsseldorf“, unterzeile der Zeitraum wie
„30. November – 6. Dezember“; Rubrik monats-tipps → bildzeile „Top-Events im <Monat>“ (z. B. „Top-Events im
Dezember“), unterzeile 2–3 Stichworte."""


def briefing_aus(daten: dict | None) -> Briefing | None:
    if not isinstance(daten, dict):
        return None
    try:
        return Briefing(str(daten["bildzeile"]).strip(), str(daten["unterzeile"]).strip(), str(daten["szene"]).strip())
    except KeyError:
        return None


def claude_json(inhalt: list[dict] | str, schema: dict, system: str | None = None, max_tokens: int = 2000) -> tuple[dict, float]:
    """Ein Claude-Aufruf mit strukturiertem JSON. Rückgabe: Daten und Kosten in $."""
    import anthropic
    client = anthropic.Anthropic()
    argumente = dict(model=PRUEF_MODELL, max_tokens=max_tokens,
                     output_config={"effort": "low", "format": {"type": "json_schema", "schema": schema}},
                     messages=[{"role": "user", "content": inhalt}])
    if system:
        argumente["system"] = system
    antwort = client.messages.create(**argumente)
    if antwort.stop_reason in ("refusal", "max_tokens"):
        raise RuntimeError(f"Claude-Antwort unbrauchbar (stop_reason {antwort.stop_reason})")
    roh = next(b.text for b in antwort.content if b.type == "text")
    kosten = antwort.usage.input_tokens * PREIS_EIN + antwort.usage.output_tokens * PREIS_AUS
    return json.loads(roh), round(kosten, 4)


def briefing_erstellen(beitrag: dict) -> tuple[Briefing, float]:
    """Briefing für Redaktionsbeiträge (Admin-Knopf): kleiner Claude-Aufruf aus Titel, Teaser und Textanfang."""
    eingabe = json.dumps({"rubrik": beitrag.get("rubrik"), "zeitraum": {"von": beitrag.get("gueltig_von"),
                                                                        "bis": beitrag.get("gueltig_bis")},
                          "titel": beitrag.get("titel"), "teaser": beitrag.get("teaser"),
                          "text_anfang": (beitrag.get("inhalt_md") or "")[:3000]}, ensure_ascii=False)
    daten, kosten = claude_json(eingabe, BRIEFING_SCHEMA, system=BRIEFING_REGELN)
    b = briefing_aus(daten)
    if b is None:
        raise RuntimeError("Briefing unvollständig")
    return b, kosten


# ── Prompt ─────────────────────────────────────────────────────────────────────────────────────────

def prompt_bauen(b: Briefing, stil: str, mit_text: bool, hinweis: str | None = None) -> str:
    teile = [
        "Create a wide editorial magazine cover illustration (landscape).",
        f"Style: {STIL[stil]}.",
        f"Scene: {b.szene}",
        "Color palette harmonizes with deep navy, warm cream and gold accents.",
    ]
    if hinweis:
        teile.append(f"Additional direction from the editor (may be German): {hinweis.strip()}")
    if mit_text:
        teile.append(
            f'Typography: integrate exactly this German headline, spelled exactly as written, including umlauts: '
            f'"{b.bildzeile}". Below it, a smaller subline, spelled exactly: "{b.unterzeile}". The lettering must be '
            "elegant, highly legible, styled to match the illustration (like a premium event poster), set as a compact "
            "centered block: break the headline onto two centered lines if it has more than two words. The lettering "
            "block must sit exactly on the vertical center axis of the image, with equal empty space to its left and "
            "right, in the upper half of the image. All lettering "
            "must stay inside the middle 55 percent of the image width with generous empty margin left and right, so "
            "it survives a square center crop. No other text, letters, numbers, signs, logos or brand names anywhere "
            "in the image.")
    else:
        teile.append(
            "Keep the upper middle of the image calm and uncluttered (a title will be added later). No text, no "
            "letters, no numbers, no signs, no logos, no brand names anywhere in the image.")
    teile.append("No recognizable real people; people only small, from behind or in silhouette. Not photorealistic.")
    return " ".join(teile)


# ── Bildmodell (xAI) ───────────────────────────────────────────────────────────────────────────────

class XaiAbgelehnt(RuntimeError):
    """xAI hat mit einem Fehlerstatus geantwortet – kein Bild, also auch nichts abgerechnet."""


@dataclass
class Rohbild:
    daten: bytes
    kosten_usd: float


def xai_erzeugen(prompt: str) -> Rohbild:
    """Ein Bild per xAI Images API (httpx, keine neue Bibliothek). Ein Neuversuch bei 429/5xx."""
    schluessel = bereinigen(os.getenv("XAI_API_KEY"))
    if not schluessel:
        raise RuntimeError("XAI_API_KEY fehlt")
    koerper = {"model": BILD_MODELL, "prompt": prompt, "aspect_ratio": SEITENVERHAELTNIS, "resolution": AUFLOESUNG,
               "quality": QUALITAET, "n": 1, "response_format": "b64_json"}
    for versuch in (1, 2):
        try:
            r = httpx.post(XAI_URL, headers={"Authorization": f"Bearer {schluessel}"}, json=koerper, timeout=300)
        except httpx.HTTPError as e:
            if versuch == 2:
                raise RuntimeError(f"xAI nicht erreichbar: {type(e).__name__}") from None
            continue
        if r.status_code == 200:
            d = r.json()
            ticks = (d.get("usage") or {}).get("cost_in_usd_ticks")
            kosten = ticks / TICKS_JE_USD if isinstance(ticks, (int, float)) else PREIS_BILD_USD
            return Rohbild(base64.b64decode(d["data"][0]["b64_json"]), round(kosten, 4))
        if r.status_code not in (429, 500, 502, 503, 504) or versuch == 2:
            # Antworttext gekürzt; enthält keinen Schlüssel
            raise XaiAbgelehnt(f"xAI antwortet {r.status_code}: {r.text[:200]}")
    raise RuntimeError("xAI: kein Bild")


# ── Schriftprüfung (Claude liest das Bild) ─────────────────────────────────────────────────────────

PRUEF_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["gelesene_bildzeile", "gelesene_unterzeile", "bildzeile_exakt", "unterzeile_exakt",
                 "text_im_quadrat_vollstaendig", "text_im_breitbild_vollstaendig", "weitere_schrift_oder_logos",
                 "fotorealistisch", "alt_text", "anmerkung"],
    "properties": {
        "gelesene_bildzeile": {"type": "string"}, "gelesene_unterzeile": {"type": "string"},
        "bildzeile_exakt": {"type": "boolean"}, "unterzeile_exakt": {"type": "boolean"},
        "text_im_quadrat_vollstaendig": {"type": "boolean"}, "text_im_breitbild_vollstaendig": {"type": "boolean"},
        "weitere_schrift_oder_logos": {"type": "boolean"},
        "fotorealistisch": {"type": "boolean"}, "alt_text": {"type": "string"}, "anmerkung": {"type": "string"},
    },
}


def _jpeg(im: Image.Image, breite: int = 1200) -> bytes:
    k = im.convert("RGB")
    k.thumbnail((breite, breite))
    out = io.BytesIO()
    k.save(out, "JPEG", quality=85)
    return out.getvalue()


def quadrat(im: Image.Image) -> Image.Image:
    s = min(im.size)
    links, oben = (im.width - s) // 2, (im.height - s) // 2
    return im.crop((links, oben, links + s, oben + s))


def breitbild(im: Image.Image) -> Image.Image:
    """16:9-Mittelzuschnitt (so zeigt die Website den Aufmacher)."""
    h = min(im.height, round(im.width * 9 / 16))
    oben = (im.height - h) // 2
    return im.crop((0, oben, im.width, oben + h))


def schrift_pruefen(daten: bytes, b: Briefing, mit_text: bool) -> tuple[dict, float]:
    im = Image.open(io.BytesIO(daten))
    bilder = [base64.b64encode(_jpeg(x)).decode() for x in (im, quadrat(im), breitbild(im))]
    if mit_text:
        auftrag = (
            "Bild 1 ist ein Magazin-Aufmacher, Bild 2 sein quadratischer Mittelzuschnitt, Bild 3 sein 16:9-Zuschnitt. "
            "Lies die Schrift in Bild 1 "
            "Buchstabe für Buchstabe ab (Umlaute, ß, Satzzeichen, Groß/Klein). Soll-Bildzeile: "
            f"„{b.bildzeile}“. Soll-Unterzeile: „{b.unterzeile}“. Exakt heißt: jedes Zeichen stimmt, nichts fehlt, "
            "nichts ist doppelt; ein Zeilenumbruch innerhalb der Bildzeile ist erlaubt. Prüfe in Bild 2 und in Bild 3 "
            "getrennt, ob Bild- und Unterzeile vollständig sichtbar sind (kein Buchstabe angeschnitten). Gibt es weitere "
            "Schrift, Zahlen, Schilder oder Logos?")
    else:
        auftrag = (
            "Bild 1 ist ein Magazin-Aufmacher ohne Schrift, Bild 2 und 3 seine Zuschnitte (1:1 und 16:9). Es soll "
            "KEINE Schrift enthalten. Trage bei gelesene_bildzeile und gelesene_unterzeile einen leeren Text ein, setze "
            "bildzeile_exakt, unterzeile_exakt, text_im_quadrat_vollstaendig und text_im_breitbild_vollstaendig auf "
            "true. Gibt es irgendeine Schrift, Zahlen, Schilder oder Logos?")
    auftrag += (" Wirkt das Bild fotorealistisch (wie ein echtes Foto) oder klar als Illustration? alt_text: ein deutscher "
                "Satz (höchstens 150 Zeichen), der das Bild für Screenreader beschreibt, ohne „Bild von“.")
    inhalt = [{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": d}} for d in bilder]
    inhalt.append({"type": "text", "text": auftrag})
    return claude_json(inhalt, PRUEF_SCHEMA, max_tokens=1500)


def bewerten(pr: dict) -> str | None:
    """None = bestanden, sonst Grund für den Neuversuch."""
    if pr.get("fotorealistisch"):
        return "fotorealistisch"
    if pr.get("weitere_schrift_oder_logos"):
        return "fremde Schrift oder Logos"
    if not (pr.get("bildzeile_exakt") and pr.get("unterzeile_exakt")):
        return f"Schrift weicht ab („{pr.get('gelesene_bildzeile')}“ / „{pr.get('gelesene_unterzeile')}“)"
    if not pr.get("text_im_quadrat_vollstaendig"):
        return "Schrift im 1:1-Zuschnitt angeschnitten"
    if pr.get("text_im_breitbild_vollstaendig") is False:
        return "Schrift im 16:9-Zuschnitt angeschnitten"
    return None


# ── Schrift genau mittig (Plan Abschnitt 12, Nachtrag 10.12.2026) ─────────────────────────────────
# Das Bildmodell setzt den Schriftblock im Mittel ≈ 2 % zu weit rechts. Gemessen wird ohne Modell (nur Pillow), danach
# schneidet der Job auf der Gegenseite einen Streifen ab, so dass die Schrift genau auf der Mittelachse sitzt.

MESS_BREITE = 480           # Arbeitsbreite der Messung (Buchstabenstriche ≈ 3–6 px, Papierwolken ≫ 10 px)
MITTE_TOLERANZ = 0.005      # bis 0,5 % Versatz bleibt das Bild ungeschnitten
MITTE_MAX = 0.05            # über 5 % → verwerfen (Schnitt wäre zu groß)
MITTE_STREUUNG_MAX = 0.015  # Überschriftzeilen dürfen höchstens so weit auseinanderliegen, sonst „nicht sicher“
LUECKEN = (0.45, 0.6, 0.75, 0.9)   # erlaubte Lücke in einer Zeile, × Zeilenhöhe (Wortabstand je nach Schrift)


@dataclass
class Mitte:
    mitte: float            # Mitte des Schriftblocks, Anteil der Bildbreite (0,5 = genau mittig)
    links: float
    rechts: float
    zeilen: int
    streuung: float         # größter Abstand der Zeilenmitten, Anteil der Bildbreite
    sicher: bool

    @property
    def versatz(self) -> float:
        return self.mitte - 0.5


def _otsu(hist: list[int]) -> int:
    gesamt = sum(hist)
    summe = sum(i * h for i, h in enumerate(hist))
    wb = sb = 0
    best_v, best_t = -1.0, 127
    for t in range(256):
        wb += hist[t]
        if wb == 0:
            continue
        wf = gesamt - wb
        if wf == 0:
            break
        sb += t * hist[t]
        v = wb * wf * (sb / wb - (summe - sb) / wf) ** 2
        if v > best_v:
            best_v, best_t = v, t
    return best_t


def _schrift_maske(im: Image.Image) -> Image.Image:
    """Maske der dünnen Striche in Schriftfarbe: Minderheitsfarbe im Mittelfeld minus große Flächen (Öffnen)."""
    from PIL import ImageChops, ImageFilter
    g = im.convert("L")
    g = g.resize((MESS_BREITE, max(1, round(g.height * MESS_BREITE / g.width))), Image.BILINEAR)
    w, h = g.size
    feld = g.crop((int(w * .3), int(h * .05), int(w * .7), int(h * .6))).histogram()
    t = _otsu(feld)
    hell = sum(feld[t + 1:]) < sum(feld[:t + 1])   # Schrift = Minderheit im Mittelfeld
    tinte = g.point(lambda v: 255 if (v > t) == hell else 0)
    offen = tinte.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.MaxFilter(11))
    return ImageChops.subtract(tinte, offen)


def _zeilen(px, w: int, h: int) -> list[tuple[int, int]]:
    """Textzeilen: Zeilenbänder mit Tinte im Mittelstreifen (40–60 %), obere 65 % des Bildes, mind. 2 % hoch."""
    x0, x1 = int(w * .40), int(w * .60)
    belegt = [y for y in range(int(h * .02), int(h * .65))
              if sum(1 for x in range(x0, x1) if px[x, y]) / (x1 - x0) > 0.05]
    gruppen: list[list[int]] = []
    for y in belegt:
        if gruppen and y - gruppen[-1][-1] <= max(2, h * .012):
            gruppen[-1].append(y)
        else:
            gruppen.append([y])
    return [(g[0], g[-1] + 1) for g in gruppen if g[-1] + 1 - g[0] >= h * .02]


def _abschnitte(px, w: int, h: int, a: int, b: int) -> list[tuple[int, int]]:
    """Waagerechte Tinten-Abschnitte einer Zeile, ohne Türme/Masten und ohne einzelne Sterne."""
    hz = b - a
    band = max(2, round(hz * 0.3))

    def anteil(x: int, y0: int, y1: int) -> float:
        y0, y1 = max(0, y0), min(h, y1)
        return sum(1 for y in range(y0, y1) if px[x, y]) / max(1, y1 - y0)

    tinte = []
    for x in range(w):
        t = sum(1 for y in range(a, b) if px[x, y]) / hz > 0.04
        if t and anteil(x, a - band, a) > 0.5 and anteil(x, b, b + band) > 0.5:
            t = False       # läuft über und unter der Zeile weiter → Turm, Mast, Baum
        tinte.append(t)
    roh: list[tuple[int, int]] = []
    x = 0
    while x < w:
        if tinte[x]:
            s = x
            while x < w and tinte[x]:
                x += 1
            roh.append((s, x))
        else:
            x += 1
    nah, klein = max(2, round(w * 0.01)), max(2, round(w * 0.008))
    return [(s, e) for i, (s, e) in enumerate(roh)
            if e - s >= klein or (i > 0 and s - roh[i - 1][1] <= nah) or (i + 1 < len(roh) and roh[i + 1][0] - e <= nah)]


def _ausdehnungen(seg: list[tuple[int, int]], w: int, hz: int) -> list[tuple[int, int, float]]:
    """Mögliche Ausdehnungen (links, rechts, Lückenweite) vom Abschnitt an der Bildmitte nach außen."""
    if not seg:
        return []
    m = w / 2
    i = min(range(len(seg)), key=lambda k: 0 if seg[k][0] <= m <= seg[k][1] else min(abs(seg[k][0] - m), abs(seg[k][1] - m)))
    erg: dict[tuple[int, int], float] = {}
    for f in LUECKEN:
        luecke = max(3, round(hz * f))
        l = r = i
        while l > 0 and seg[l][0] - seg[l - 1][1] <= luecke:
            l -= 1
        while r + 1 < len(seg) and seg[r + 1][0] - seg[r][1] <= luecke:
            r += 1
        erg.setdefault((seg[l][0], seg[r][1]), f)
    return [(l, r, f) for (l, r), f in erg.items()]


def schrift_mitte(daten: bytes | Image.Image) -> Mitte | None:
    """Mitte des Schriftblocks (Überschriftzeilen) messen. None = keine Schrift gefunden."""
    import itertools
    im = daten if isinstance(daten, Image.Image) else Image.open(io.BytesIO(daten))
    maske = _schrift_maske(im)
    w, h = maske.size
    px = maske.load()
    zeilen = _zeilen(px, w, h)
    if not zeilen:
        return None
    # Überschrift: oberste Zeile mit mind. 3,5 % Bildhöhe (Unterzeile und Sterne sind kleiner), dazu bis zu zwei
    # direkt folgende Zeilen ähnlicher Höhe
    start = next((k for k, (a, b) in enumerate(zeilen) if b - a >= h * .035), None)
    if start is None:
        return None
    kopf = [zeilen[start]]
    for a, b in zeilen[start + 1:start + 3]:
        if a - kopf[-1][1] <= h * .08 and b - a >= 0.6 * (kopf[0][1] - kopf[0][0]):
            kopf.append((a, b))
        else:
            break
    moeglich = [_ausdehnungen(_abschnitte(px, w, h, a, b), w, b - a) for a, b in kopf]
    if any(not m for m in moeglich):
        return None
    # Kombination, bei der die Zeilen dieselbe Mitte haben; bei Gleichstand die engeren Lücken
    bester = None
    for kombi in itertools.product(*moeglich):
        mitten = [(l + r) / 2 for l, r, _ in kombi]
        wert = (round((max(mitten) - min(mitten)) / w, 3), sum(f for *_, f in kombi))
        if bester is None or wert < bester[0]:
            bester = (wert, kombi)
    (streuung, _), kombi = bester
    l, r = min(k[0] for k in kombi), max(k[1] for k in kombi)
    # Eine Zeile allein ist nur sicher, wenn alle Lückenweiten dasselbe ergeben
    sicher = streuung <= MITTE_STREUUNG_MAX if len(kopf) > 1 else len(moeglich[0]) == 1
    return Mitte(round((l + r) / 2 / w, 4), round(l / w, 4), round(r / w, 4), len(kopf), streuung, sicher)


def mittig_schneiden(daten: bytes, mitte: float) -> bytes:
    """Streifen auf der Gegenseite abschneiden, bis die Schrift auf der Mittelachse sitzt; unten denselben Anteil der
    Höhe, damit das Bild 3:2 bleibt (oben nichts – die Schrift steht oben und muss im 16:9-Zuschnitt bleiben)."""
    im = Image.open(io.BytesIO(daten)).convert("RGB")
    w, h = im.size
    anteil = abs(2 * mitte - 1)                 # 2 × Versatz
    weg_b, weg_h = round(w * anteil), round(h * anteil)
    links = weg_b if mitte > 0.5 else 0
    im = im.crop((links, 0, links + w - weg_b, h - weg_h))
    out = io.BytesIO()
    im.save(out, "PNG")
    return out.getvalue()


def mitte_ausrichten(daten: bytes) -> tuple[bytes, dict, str | None]:
    """Messen und ggf. gerade schneiden. Rückgabe: Bilddaten, Eintrag für die Variante, Grund zum Verwerfen."""
    m = schrift_mitte(daten)
    if m is None or not m.sicher:
        return daten, {"sicher": False}, None
    eintrag = {"sicher": True, "gemessen": round(m.versatz * 100, 1), "korrigiert": False}
    if abs(m.versatz) > MITTE_MAX:
        return daten, eintrag, f"Schrift {m.versatz * 100:+.1f} % neben der Mitte"
    if abs(m.versatz) > MITTE_TOLERANZ:
        daten = mittig_schneiden(daten, m.mitte)
        danach = schrift_mitte(daten)
        eintrag.update({"korrigiert": True, "danach": round(danach.versatz * 100, 1) if danach else None})
    return daten, eintrag, None


def _mitte_text(mitte: dict | None) -> str:
    """Kurztext fürs Log."""
    if not mitte:
        return ""
    if not mitte.get("sicher"):
        return ", Mitte nicht gemessen"
    if mitte.get("korrigiert"):
        return f", Mitte {mitte['gemessen']:+.1f} % → {mitte.get('danach') if mitte.get('danach') is not None else '?'} %"
    return f", Mitte {mitte['gemessen']:+.1f} % (ok)"


def webp(daten: bytes | Image.Image) -> bytes:
    im = daten if isinstance(daten, Image.Image) else Image.open(io.BytesIO(daten))
    im = im.convert("RGB")
    if im.width > ZIEL_BREITE:
        im = im.resize((ZIEL_BREITE, round(im.height * ZIEL_BREITE / im.width)), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, "WEBP", quality=84, method=6)
    return out.getvalue()


# ── Datenbank und Speicher (austauschbar für Tests) ────────────────────────────────────────────────

class BildDatenbank(Protocol):
    def beitrag_laden(self, beitrag_id: str) -> dict | None: ...
    def bildkosten(self, seit_iso: str) -> float: ...
    def kosten_eintragen(self, eintrag: dict) -> str: ...
    def kosten_aktualisieren(self, kosten_id: str, werte: dict) -> None: ...
    def aufmacher_setzen(self, beitrag_id: str, werte: dict) -> None: ...
    def orte_bilder(self, slugs: list[str]) -> list[dict]: ...


class Speicher(Protocol):
    def hochladen(self, pfad: str, daten: bytes, mime: str) -> None: ...


class SupabaseBildDatenbank:
    SPALTEN = ("id, slug, rubrik, titel, teaser, inhalt_md, status, hero_bild, hero_alt, hero_nachweis, hero_ki, "
               "aufmacher, ort_slugs, ki_entwurf, gueltig_von, gueltig_bis")

    def __init__(self, client=None):
        if client is None:
            from database.client import get_supabase_client
            client = get_supabase_client()
        self.c = client

    def beitrag_laden(self, beitrag_id: str) -> dict | None:
        r = self.c.table("magazin_beitraege").select(self.SPALTEN).eq("id", beitrag_id).limit(1).execute()
        return r.data[0] if r.data else None

    def bildkosten(self, seit_iso: str) -> float:
        r = (self.c.table("magazin_ki_kosten").select("kosten_usd").eq("posten", "bild")
             .gte("zeitpunkt", seit_iso).execute())
        return float(sum(float(z["kosten_usd"]) for z in (r.data or [])))

    def kosten_eintragen(self, eintrag: dict) -> str:
        return self.c.table("magazin_ki_kosten").insert({**eintrag, "posten": "bild"}).execute().data[0]["id"]

    def kosten_aktualisieren(self, kosten_id: str, werte: dict) -> None:
        self.c.table("magazin_ki_kosten").update(werte).eq("id", kosten_id).execute()

    def aufmacher_setzen(self, beitrag_id: str, werte: dict) -> None:
        # hero_* nur bei Entwürfen; bei veröffentlichten Beiträgen nur aufmacher (Trigger sperrt den Rest ohnehin)
        (self.c.table("magazin_beitraege").update(werte).eq("id", beitrag_id)
         .in_("status", list(BEARBEITBAR if any(k.startswith("hero_") for k in werte) else MIT_VARIANTEN)).execute())

    def orte_bilder(self, slugs: list[str]) -> list[dict]:
        if not slugs:
            return []
        r = (self.c.table("orte").select("slug, name, bild_url, bild_link:extras->bild_link")
             .in_("slug", slugs).execute())
        return r.data or []


class SupabaseSpeicher:
    def __init__(self, client=None):
        if client is None:
            from database.client import get_supabase_client
            client = get_supabase_client()
        self.c = client

    def hochladen(self, pfad: str, daten: bytes, mime: str) -> None:
        # Jede Variante hat eine neue Adresse – nie überschreiben (dauerhafter Cache der Zuschnitt-Route)
        self.c.storage.from_(BUCKET).upload(pfad, daten, {"content-type": mime, "x-upsert": "false"})


# ── Eigene Fotos (E4) ──────────────────────────────────────────────────────────────────────────────

def eigene_fotos(db: BildDatenbank, beitrag: dict) -> list[dict]:
    """Eigene Ortsbilder der eingebetteten Orte (lokale Datei, kein Fremdnachweis, mind. 1200 px breit, quer)."""
    treffer = []
    for o in db.orte_bilder(list(beitrag.get("ort_slugs") or [])):
        url = (o.get("bild_url") or "").split("?")[0]
        link = o.get("bild_link")
        if not url.startswith("/ort-bilder/") or url == FREMDFOTO or (isinstance(link, str) and link.strip()):
            continue
        datei = WEB_PUBLIC / url.lstrip("/")
        try:
            with Image.open(datei) as im:
                if im.width >= MIN_FOTO_BREITE and im.width / im.height >= MIN_FOTO_QUER:
                    treffer.append({"slug": o["slug"], "name": o.get("name") or o["slug"], "datei": datei})
        except OSError:
            continue
    return treffer


# ── Hauptablauf ────────────────────────────────────────────────────────────────────────────────────

class DeckelErreicht(Exception):
    """Monatsdeckel für Bilder erreicht – keine weiteren Aufrufe."""


@dataclass
class Ergebnis:
    varianten: list[dict]
    gewaehlt: str | None
    kosten_usd: float
    hinweise: list[str]
    fehler: bool = False


def monatsbeginn_utc(jetzt: datetime | None = None) -> str:
    from pipeline.magazin import monatsbeginn_utc as mb
    return mb(jetzt)


def _variante_id(art: str) -> str:
    return f"{art}-{datetime.now(timezone.utc):%Y%m%d%H%M%S}-{secrets.token_hex(2)}"


def aufmacher_erzeugen(db: BildDatenbank, speicher: Speicher, beitrag_id: str, *, varianten: int = VARIANTEN_STANDARD,
                       hinweis: str | None = None, briefing: Briefing | None = None, ki_erzwingen: bool = False,
                       waehlen: bool = False, ohne_schrift: bool = False, dry_run: bool = False,
                       erzeugen: Callable[[str], Rohbild] | None = None,
                       pruefen: Callable[[bytes, Briefing, bool], tuple[dict, float]] | None = None,
                       briefing_ki: Callable[[dict], tuple[Briefing, float]] | None = None,
                       heute: date | None = None) -> Ergebnis:
    """Aufmacher für einen Beitrag erzeugen. waehlen=True setzt die erste neue Variante auch dann als Aufmacher,
    wenn schon ein eigenes Bild gewählt ist (sonst nur, wenn noch das Rubrik-Ersatzbild steht)."""
    if not UUID.match(beitrag_id or ""):
        raise ValueError("Beitrag-ID ist keine UUID")
    b = db.beitrag_laden(beitrag_id)
    if not b:
        raise ValueError(f"Beitrag {beitrag_id} nicht gefunden")
    if b.get("status") not in MIT_VARIANTEN:
        raise ValueError(f"Beitrag {b.get('slug')} hat Status {b.get('status')} – keine Aufmacher")
    erzeugen = erzeugen or xai_erzeugen
    pruefen = pruefen or schrift_pruefen
    aufmacher = dict(b.get("aufmacher") or {})
    alte = list(aufmacher.get("varianten") or [])
    neu: list[dict] = []
    hinweise: list[str] = []
    summe = 0.0
    hero_ersetzbar = b.get("status") in BEARBEITBAR and (
        waehlen or not b.get("hero_bild") or str(b["hero_bild"]).startswith("/fallback/"))

    # 1. Eigenes Foto geht vor (E4)
    if not ki_erzwingen:
        fotos = eigene_fotos(db, b)
        if fotos:
            for f in fotos[:varianten]:
                vid = _variante_id("foto")
                pfad = f"{beitrag_id}/{vid}.webp"
                if not dry_run:
                    speicher.hochladen(pfad, webp(Image.open(f["datei"])), "image/webp")
                neu.append({"id": vid, "art": "foto", "pfad": f"/magazin-bilder/{pfad}", "quelle": f"ort:{f['slug']}",
                            "alt": f["name"], "text_im_bild": False, "fotorealistisch": False, "kosten_usd": 0,
                            "erstellt_am": datetime.now(timezone.utc).isoformat()})
            hinweise.append(f"Eigenes Foto vorhanden ({len(neu)}) – keine KI-Erzeugung (E4)")
            return _speichern(db, b, aufmacher, alte, neu, None, hero_ersetzbar, summe, hinweise, dry_run)
        if any(v.get("art") == "foto" for v in alte) and not waehlen:
            hinweise.append("Hochgeladenes Foto vorhanden – keine KI-Erzeugung ohne ausdrücklichen Auftrag (E4)")
            return Ergebnis([], aufmacher.get("gewaehlt"), 0.0, hinweise)

    # 2. Briefing
    if briefing is None:
        briefing = briefing_aus((b.get("ki_entwurf") or {}).get("bild")) or briefing_aus(aufmacher.get("briefing"))
    stichtag = date.fromisoformat(b["gueltig_von"]) if b.get("gueltig_von") else (heute or date.today())
    stil = stil_fuer(b["rubrik"], stichtag)
    if dry_run:
        text = prompt_bauen(briefing, stil, True, hinweis) if briefing else "(Briefing entsteht per Claude)"
        hinweise.append(f"[Dry-Run] Stil {stil}, bis zu {varianten * (VERSUCHE_MIT_TEXT + 1)} Bildaufrufe "
                        f"(je ~{PREIS_BILD_USD:.2f} $), Prompt: {text}")
        return Ergebnis([], aufmacher.get("gewaehlt"), 0.0, hinweise)

    def reservieren(betrag: float, modell: str) -> str:
        bisher = db.bildkosten(monatsbeginn_utc())
        if bisher + betrag > DECKEL_BILD_USD:
            raise DeckelErreicht(f"Bild-Deckel erreicht ({bisher:.2f} $ + {betrag:.2f} $ > {DECKEL_BILD_USD:.2f} $)")
        return db.kosten_eintragen({"art": "reserviert", "kosten_usd": betrag, "beitrag_id": beitrag_id, "modell": modell})

    try:
        if briefing is None:
            kid = reservieren(BRIEFING_SCHAETZUNG_USD, PRUEF_MODELL)
            briefing, k = (briefing_ki or briefing_erstellen)(b)
            db.kosten_aktualisieren(kid, {"art": "gemessen", "kosten_usd": k})
            summe += k
        fehler = briefing.pruefen()
        if fehler:
            raise ValueError("Briefing ungültig: " + "; ".join(fehler))
        aufmacher["briefing"] = {"bildzeile": briefing.bildzeile, "unterzeile": briefing.unterzeile, "szene": briefing.szene}

        # 3./4. Varianten erzeugen und prüfen
        for _ in range(max(1, varianten)):
            # ohne_schrift: Motiv für „Schrift selbst setzen“ (Admin) – gleich ohne Schrift, zwei Versuche
            for mit_text, versuche in (((False, 2),) if ohne_schrift else ((True, VERSUCHE_MIT_TEXT), (False, 1))):
                fertig = False
                for _v in range(versuche):
                    prompt = prompt_bauen(briefing, stil, mit_text, hinweis)
                    kid = reservieren(PREIS_BILD_USD + PRUEF_SCHAETZUNG_USD, BILD_MODELL)
                    # Reservierung auflösen, soweit sicher ist, was abgerechnet wurde (Cursor-Prüfung 07.12.2026):
                    # xAI lehnt ab → 0 $; Bild da, Prüfung scheitert → Bildpreis. Zeitüberschreitung/Netz → bleibt stehen.
                    try:
                        roh = erzeugen(prompt)
                    except XaiAbgelehnt:
                        db.kosten_aktualisieren(kid, {"art": "gemessen", "kosten_usd": 0})
                        raise
                    daten, mitte = roh.daten, None
                    if mit_text:
                        # Schrift genau mittig (Plan Abschnitt 12): messen, ggf. schneiden – vor der Claude-Prüfung,
                        # damit Claude die Zuschnitte des fertigen Bildes prüft
                        try:
                            daten, mitte, mitte_grund = mitte_ausrichten(roh.daten)
                        except Exception as e:  # noqa: BLE001 – Messfehler darf die Variante nicht kosten
                            logger.warning("Aufmacher %s: Mitte nicht messbar (%s)", b.get("slug"), type(e).__name__)
                            daten, mitte, mitte_grund = roh.daten, {"sicher": False}, None
                        if mitte_grund:
                            db.kosten_aktualisieren(kid, {"art": "gemessen", "kosten_usd": roh.kosten_usd})
                            summe += roh.kosten_usd
                            hinweise.append(f"Mit Schrift verworfen: {mitte_grund}")
                            logger.info("Aufmacher %s: verworfen (%s)", b.get("slug"), mitte_grund)
                            continue
                    try:
                        pr, k_pruef = pruefen(daten, briefing, mit_text)
                    except Exception:
                        db.kosten_aktualisieren(kid, {"art": "gemessen", "kosten_usd": roh.kosten_usd})
                        raise
                    kosten = round(roh.kosten_usd + k_pruef, 4)
                    db.kosten_aktualisieren(kid, {"art": "gemessen", "kosten_usd": kosten})
                    summe += kosten
                    grund = bewerten(pr)
                    if grund:
                        hinweise.append(f"{'Mit' if mit_text else 'Ohne'} Schrift verworfen: {grund}")
                        logger.info("Aufmacher %s: verworfen (%s)", b.get("slug"), grund)
                        continue
                    vid = _variante_id("ki")
                    pfad = f"{beitrag_id}/{vid}.webp"
                    speicher.hochladen(pfad, webp(daten), "image/webp")
                    neu.append({"id": vid, "art": "ki", "stil": stil, "modell": BILD_MODELL, "pfad": f"/magazin-bilder/{pfad}",
                                "prompt": prompt, "hinweis": hinweis or None, "pruefung": pr, "mitte": mitte,
                                "alt": (pr.get("alt_text") or "").strip()[:200], "text_im_bild": mit_text,
                                "fotorealistisch": False, "kosten_usd": kosten,
                                "erstellt_am": datetime.now(timezone.utc).isoformat()})
                    logger.info("Aufmacher %s: Variante %s (%s, Schrift %s, %.2f $)%s", b.get("slug"), vid, stil,
                                "im Bild" if mit_text else "vom Renderer", kosten, _mitte_text(mitte))
                    fertig = True
                    break
                if fertig:
                    break
            else:
                hinweise.append("Eine Variante ist auch ohne Schrift nicht gelungen")
    except DeckelErreicht as e:
        hinweise.append(str(e))
        logger.error("Aufmacher %s: %s", b.get("slug"), e)
    except Exception as e:  # noqa: BLE001 – schon erzeugte Varianten trotzdem speichern
        logger.exception("Aufmacher %s: Abbruch", b.get("slug"))
        ergebnis = _speichern(db, b, aufmacher, alte, neu, briefing, hero_ersetzbar, summe,
                              hinweise + [f"Abbruch: {type(e).__name__}: {str(e)[:200]}"], False)
        ergebnis.fehler = True
        return ergebnis
    return _speichern(db, b, aufmacher, alte, neu, briefing, hero_ersetzbar, summe, hinweise, False)


def _speichern(db: BildDatenbank, b: dict, aufmacher: dict, alte: list[dict], neu: list[dict], briefing: Briefing | None,
               hero_ersetzbar: bool, summe: float, hinweise: list[str], dry_run: bool) -> Ergebnis:
    gewaehlt = aufmacher.get("gewaehlt")
    werte: dict = {}
    if neu:
        aufmacher["varianten"] = alte + neu
        if briefing:
            aufmacher["bildzeile"], aufmacher["unterzeile"] = briefing.bildzeile, briefing.unterzeile
        if hero_ersetzbar:
            # Variante mit geprüfter Schrift im Bild bevorzugen, sonst Foto/Motiv ohne Schrift
            wahl = next((v for v in neu if v.get("text_im_bild") or v["art"] == "foto"), neu[0])
            gewaehlt = wahl["id"]
            aufmacher["gewaehlt"] = gewaehlt
            werte.update({"hero_bild": wahl["pfad"], "hero_alt": wahl.get("alt") or b.get("titel"),
                          "hero_nachweis": NACHWEIS_EIGEN,
                          # E6: nur fotorealistische Bilder kennzeichnen – die werden oben schon verworfen
                          "hero_ki": False})
        aufmacher["aktualisiert_am"] = datetime.now(timezone.utc).isoformat()
        werte["aufmacher"] = aufmacher
        if not dry_run:
            db.aufmacher_setzen(b["id"], werte)
    for h in hinweise:
        logger.info("Aufmacher %s: %s", b.get("slug"), h)
    return Ergebnis(neu, gewaehlt, round(summe, 4), hinweise)
