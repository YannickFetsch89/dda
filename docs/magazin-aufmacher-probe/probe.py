"""Probe Magazin-Aufmacher (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Schritt 0).

Je Rubrik-Stil ein KI-Plakat MIT Schrift (xAI Grok Imagine), danach Schriftprüfung durch Claude (liest das Bild,
vergleicht exakt, prüft den 1:1-Zuschnitt, stuft Fotorealismus ein). Ergebnis: Einzelbilder, Prüfbericht (JSON) und
eine Bildtafel im Ausgabeordner. Schreibt nichts in die Datenbank, ändert nichts an der Website.

Aufruf aus dem Repo-Stamm:
  python docs/magazin-aufmacher-probe/probe.py modelle                 – verfügbare Bildmodelle auflisten (kostenlos)
  python docs/magazin-aufmacher-probe/probe.py prompts                 – Prompts zeigen, ohne Aufruf (kostenlos)
  python docs/magazin-aufmacher-probe/probe.py erzeugen <modell> <ausgabeordner> [--nur KEY]
Schlüssel: XAI_API_KEY aus .env im Repo-Stamm, ANTHROPIC_API_KEY aus .env oder ../DD/.env (nie im Log).
Kostenbremse: höchstens MAX_AUFRUFE Bildaufrufe je Lauf (grok-imagine-image-2.0: 0,04 $/Bild, also höchstens 0,40 $).
"""
from __future__ import annotations

import base64
import io
import json
import os
import sys
import time
from pathlib import Path

import httpx
from PIL import Image

STAMM = Path(__file__).resolve().parents[2]
MAX_AUFRUFE = 10
API = "https://api.x.ai/v1"
SEITENVERHAELTNIS = "3:2"  # Grundbild, daraus 16:9 und 1:1 zuschneiden
AUFLOESUNG = "2k"
QUALITAET = "medium"  # höchste Stufe bei grok-imagine-image-2.0 (low | medium | auto)
PRUEF_MODELL = "claude-opus-5-5"

# Stil-Bausteine wörtlich aus Social (DD-social docs/social-stufe2-entwuerfe/gemini-stilvergleich-familie.md),
# ergänzt um Saison-Plakat und Siebdruck (Plan Abschnitt 3)
STIL = {
    "papierschnitt": "layered paper-cut diorama, several paper layers with soft shadows, tiny warm fairy lights, crafted "
                     "and magical, matching a navy, cream and gold paper-cut city skyline",
    "gouache": "mid-century children's book illustration in opaque gouache, simplified shapes, flat color areas with subtle "
               "brush texture, charming and graphic, slightly retro",
    "plakat": "richly illustrated festive poster, painterly digital illustration with warm glowing lights, depth and "
              "atmosphere, like a premium seasonal event poster",
    "linol": "hand-printed linocut poster, three to four ink colors (deep navy, warm red, gold, cream) on cream paper, bold "
             "carved lines and visible wood-grain print texture, flat shapes, clearly handmade and illustrated, "
             "not painterly, no glow effects",
    "litho": "vintage 1950s lithographic travel poster, flat stylized shapes, limited palette of navy, red, gold and "
             "cream, subtle grain and slightly offset print registration, clearly illustrated and graphic, "
             "no realistic lighting",
    "siebdruck": "screen-printed concert poster, two to three bold ink colors on dark paper, visible print texture, "
                 "halftone accents, graphic and energetic",
    "aquarell": "classic picture-book watercolor illustration, soft wet-on-wet washes, fine ink outlines, visible paper "
                "texture, gentle and nostalgic",
    "buntstift": "colored pencil and wax crayon illustration on textured paper, visible strokes, hand-drawn warmth, joyful "
                 "and childlike but refined",
}

# Je Rubrik ein echter (oder für Nachtleben ein typischer) Beitrag – Plan Abschnitt 3, Familie im Dezember = Gouache
PROBEN = [
    {"key": "wochenvorschau", "stil": "papierschnitt", "bildzeile": "Deine Woche in Düsseldorf",
     "unterzeile": "30. November – 6. Dezember",
     "szene": "a paper-cut diorama of Düsseldorf at dusk with the slender Rheinturm TV tower and the old town by the Rhine, "
              "with four small vignettes woven into the scene: a theatre stage, a concert with a singer, a dancer, and a "
              "winter market stall"},
    {"key": "monats-tipps", "stil": "gouache", "bildzeile": "Top-Events im Dezember",
     "unterzeile": "Konzerte · Bühne · Weihnachtsmärkte",
     "szene": "a retro travel poster view of Düsseldorf in December: the Rhine promenade with the Rheinturm, snow on the "
              "roofs, a lit Ferris wheel and people with scarves seen from behind"},
    {"key": "saison", "stil": "plakat", "bildzeile": "Die schönsten Weihnachtsmärkte",
     "unterzeile": "Düsseldorf · Advent 2026",
     "szene": "a cosy Christmas market in Düsseldorf's old town at blue hour, wooden huts with warm lights, a carousel, "
              "fir branches with red berries and string lights framing the top, mulled wine mugs in the foreground"},
    {"key": "saison-linol", "stil": "linol", "bildzeile": "Die schönsten Weihnachtsmärkte",
     "unterzeile": "Düsseldorf · Advent 2026",
     "szene": "a small Christmas market in Düsseldorf's old town at dusk: a few wooden huts with string lights, a carousel, the St. Lambertus church spire and the slender Rheinturm in the background, light snow, small figures with scarves seen from behind"},
    {"key": "saison-litho", "stil": "litho", "bildzeile": "Die schönsten Weihnachtsmärkte",
     "unterzeile": "Düsseldorf · Advent 2026",
     "szene": "a small Christmas market in Düsseldorf's old town at dusk: a few wooden huts with string lights, a carousel, the St. Lambertus church spire and the slender Rheinturm in the background, light snow, small figures with scarves seen from behind"},
    {"key": "nachtleben", "stil": "siebdruck", "bildzeile": "Clubnächte im Dezember",
     "unterzeile": "Techno · Hip-Hop · Live",
     "szene": "a club night: silhouettes of a dancing crowd seen from behind, a DJ booth with stage lights and light beams, "
              "the Rheinturm silhouette faintly in the background"},
    {"key": "genuss", "stil": "aquarell", "bildzeile": "Top 5 Cafés in Flingern",
     "unterzeile": "Kaffee · Kuchen · Frühstück",
     "szene": "a sunny café street in a Düsseldorf neighbourhood with old town houses, small café tables outside, cups of "
              "cappuccino with latte art, croissants and a slice of cheesecake on a table in the foreground"},
    {"key": "familie", "stil": "gouache", "bildzeile": "Düsseldorf mit Kindern",
     "unterzeile": "Musical · Kinderkino · Rodelbahn",
     "szene": "a family with two small children seen from behind at a winter market with a small toboggan run and a "
              "children's carousel, warm string lights, the Rheinturm in the distance, light snow"},
    {"key": "stadtleben", "stil": "buntstift", "bildzeile": "Unser Magazin für Düsseldorf",
     "unterzeile": "Neu bei dies.das.düsseldorf",
     "szene": "a view over Düsseldorf: the Rhine with the Rheinknie bridge, the Rheinturm, the old town with St. Lambertus "
              "church spire and the Gehry buildings in the Medienhafen, a few people walking along the promenade"},
]


def schluessel(name: str) -> str:
    """Schlüssel aus Umgebung oder .env-Dateien lesen – nie ausgeben."""
    if os.getenv(name):
        return os.environ[name]
    for datei in (STAMM / ".env", STAMM.parent / "DD" / ".env"):
        if datei.exists():
            for zeile in datei.read_text(encoding="utf-8").splitlines():
                if zeile.strip().startswith(f"{name}="):
                    return zeile.split("=", 1)[1].strip().strip('"')
    sys.exit(f"{name} fehlt (in {STAMM / '.env'} eintragen)")


def prompt_fuer(p: dict) -> str:
    return (
        f"Create a wide editorial magazine cover illustration (landscape). Style: {STIL[p['stil']]}. "
        f"Scene: {p['szene']}. Color palette harmonizes with deep navy, warm cream and gold accents. "
        f"Typography: integrate exactly this German headline, spelled exactly as written, including umlauts: "
        f"\"{p['bildzeile']}\". Below it, a smaller subline, spelled exactly: \"{p['unterzeile']}\". "
        "The lettering must be elegant, highly legible, styled to match the illustration (like a premium event poster), "
        "set as a compact centered block: break the headline onto two centered lines if it has more than two words. "
        "All lettering must stay inside the middle 55 percent of the image width with generous empty margin left and "
        "right, so it survives a square center crop.No other text, letters, numbers, signs, logos or brand names anywhere in the image. "
        "No recognizable real people; people only small, from behind or in silhouette. Not photorealistic."
    )


def modelle() -> list[str]:
    r = httpx.get(f"{API}/models", headers={"Authorization": f"Bearer {schluessel('XAI_API_KEY')}"}, timeout=60)
    r.raise_for_status()
    return sorted(m["id"] for m in r.json().get("data", []) if "imag" in m["id"])


def bild_erzeugen(modell: str, prompt: str) -> tuple[bytes, dict]:
    """Ein Bild per xAI Images API. Gibt Bild-Bytes und usage zurück. Wirft bei Fehlern."""
    r = httpx.post(
        f"{API}/images/generations",
        headers={"Authorization": f"Bearer {schluessel('XAI_API_KEY')}"},
        json={"model": modell, "prompt": prompt, "aspect_ratio": SEITENVERHAELTNIS, "resolution": AUFLOESUNG,
              "quality": QUALITAET, "n": 1, "response_format": "b64_json"},
        timeout=300,
    )
    if r.status_code != 200:
        raise RuntimeError(f"xAI antwortet {r.status_code}: {r.text[:300]}")
    daten = r.json()
    return base64.b64decode(daten["data"][0]["b64_json"]), daten.get("usage", {})


def quadrat(png: bytes) -> bytes:
    im = Image.open(io.BytesIO(png)).convert("RGB")
    s = min(im.size)
    l = (im.width - s) // 2
    out = io.BytesIO()
    im.crop((l, (im.height - s) // 2, l + s, (im.height - s) // 2 + s)).save(out, "JPEG", quality=85)
    return out.getvalue()


def klein(png: bytes, breite: int = 1200) -> bytes:
    im = Image.open(io.BytesIO(png)).convert("RGB")
    im.thumbnail((breite, breite))
    out = io.BytesIO()
    im.save(out, "JPEG", quality=85)
    return out.getvalue()


PRUEF_SCHEMA = {
    "type": "object",
    "properties": {
        "gelesene_bildzeile": {"type": "string"},
        "gelesene_unterzeile": {"type": "string"},
        "bildzeile_exakt": {"type": "boolean"},
        "unterzeile_exakt": {"type": "boolean"},
        "text_im_quadrat_vollstaendig": {"type": "boolean"},
        "weitere_schrift_oder_logos": {"type": "boolean"},
        "fotorealistisch": {"type": "boolean"},
        "anmerkung": {"type": "string"},
    },
    "required": ["gelesene_bildzeile", "gelesene_unterzeile", "bildzeile_exakt", "unterzeile_exakt",
                 "text_im_quadrat_vollstaendig", "weitere_schrift_oder_logos", "fotorealistisch", "anmerkung"],
    "additionalProperties": False,
}


def pruefen(png: bytes, p: dict) -> dict:
    """Claude liest Bild und 1:1-Zuschnitt und vergleicht die Schrift buchstabengenau."""
    import anthropic

    client = anthropic.Anthropic(api_key=schluessel("ANTHROPIC_API_KEY"))
    bild = base64.b64encode(klein(png)).decode()
    q = base64.b64encode(quadrat(png)).decode()
    text = (
        "Bild 1 ist ein Magazin-Aufmacher, Bild 2 sein quadratischer Mittelzuschnitt. Lies die Schrift in Bild 1 genau "
        "Buchstabe für Buchstabe ab (Umlaute, ß, Satzzeichen, Groß/Klein). Soll-Bildzeile: "
        f"„{p['bildzeile']}“. Soll-Unterzeile: „{p['unterzeile']}“. Exakt heißt: jedes Zeichen stimmt, nichts fehlt, "
        "nichts ist doppelt; ein anderes Trennzeichen als „·“ oder „–“ in der Unterzeile gilt als Abweichung. Prüfe in "
        "Bild 2, ob Bild- und Unterzeile vollständig sichtbar sind. Gibt es weitere Schrift, Zahlen, Schilder oder Logos? "
        "Wirkt das Bild fotorealistisch (wie ein echtes Foto) oder klar als Illustration?"
    )
    antwort = client.messages.create(
        model=PRUEF_MODELL,
        max_tokens=1024,
        output_config={"format": {"type": "json_schema", "schema": PRUEF_SCHEMA}},
        messages=[{"role": "user", "content": [
            {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": bild}},
            {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": q}},
            {"type": "text", "text": text},
        ]}],
    )
    teil = next(b for b in antwort.content if b.type == "text")
    return json.loads(teil.text)


def tafel(eintraege: list[dict], ziel: Path) -> None:
    """Bildtafel: je Zeile Bild (16:9) und 1:1-Zuschnitt, darunter Rubrik, Stil und Prüfergebnis."""
    from PIL import ImageDraw, ImageFont

    breite, hoehe, rand = 800, 450, 20
    zeilen = len(eintraege)
    tafel_bild = Image.new("RGB", (rand * 3 + breite + hoehe, zeilen * (hoehe + 70) + rand), (247, 248, 250))
    zeichnen = ImageDraw.Draw(tafel_bild)
    try:
        schrift = ImageFont.truetype("arial.ttf", 18)
    except OSError:
        schrift = ImageFont.load_default()
    y = rand
    for e in eintraege:
        im = Image.open(e["datei"]).convert("RGB")
        voll = im.copy()
        voll.thumbnail((breite, hoehe))
        tafel_bild.paste(voll, (rand, y))
        q = Image.open(io.BytesIO(quadrat(e["datei"].read_bytes()))).resize((hoehe, hoehe))
        tafel_bild.paste(q, (rand * 2 + breite, y))
        pr = e["pruefung"]
        ok = pr["bildzeile_exakt"] and pr["unterzeile_exakt"] and pr["text_im_quadrat_vollstaendig"]
        zeile = (f"{e['key']} · {e['stil']} · Schrift {'OK' if ok else 'ABWEICHUNG'}"
                 f"{' · fotorealistisch!' if pr['fotorealistisch'] else ''} · gelesen: „{pr['gelesene_bildzeile']}“ / "
                 f"„{pr['gelesene_unterzeile']}“")
        zeichnen.text((rand, y + hoehe + 12), zeile[:150], fill=(27, 37, 64), font=schrift)
        y += hoehe + 70
    tafel_bild.save(ziel, "JPEG", quality=85)


def erzeugen(modell: str, ordner: Path, nur: str | None) -> None:
    ordner.mkdir(parents=True, exist_ok=True)
    aufrufe, eintraege, usage_summe = 0, [], {}
    for p in PROBEN:
        if nur and p["key"] not in nur.split(","):
            continue
        for versuch in (1, 2):  # ein Neuversuch bei Schriftfehler (Plan 2.3)
            if aufrufe >= MAX_AUFRUFE:
                print("Kostenbremse erreicht – Abbruch")
                break
            aufrufe += 1
            start = time.time()
            png, usage = bild_erzeugen(modell, prompt_fuer(p))
            for k, v in usage.items():
                if isinstance(v, (int, float)):
                    usage_summe[k] = usage_summe.get(k, 0) + v
            datei = ordner / f"{p['key']}-{versuch}.jpg"
            datei.write_bytes(png)
            pr = pruefen(png, p)
            ok = pr["bildzeile_exakt"] and pr["unterzeile_exakt"] and pr["text_im_quadrat_vollstaendig"] \
                and not pr["weitere_schrift_oder_logos"]
            print(f"{p['key']} Versuch {versuch}: {'OK' if ok else 'Abweichung'} ({time.time() - start:.0f} s) – "
                  f"gelesen „{pr['gelesene_bildzeile']}“ / „{pr['gelesene_unterzeile']}“"
                  f"{' – fotorealistisch' if pr['fotorealistisch'] else ''}")
            eintraege.append({"key": f"{p['key']} (V{versuch})", "stil": p["stil"], "datei": datei, "pruefung": pr})
            if ok:
                break
    (ordner / "bericht.json").write_text(json.dumps(
        [{**{k: v for k, v in e.items() if k != "datei"}, "datei": e["datei"].name} for e in eintraege]
        + [{"bildaufrufe": aufrufe, "usage_summe": usage_summe, "modell": modell, "seitenverhaeltnis": SEITENVERHAELTNIS, "aufloesung": AUFLOESUNG, "qualitaet": QUALITAET}],
        ensure_ascii=False, indent=1), encoding="utf-8")
    if eintraege:
        tafel(eintraege, ordner / "bildtafel.jpg")
    print(f"Fertig: {aufrufe} Bildaufrufe, usage {usage_summe}")


if __name__ == "__main__":
    befehl = sys.argv[1] if len(sys.argv) > 1 else "prompts"
    if befehl == "modelle":
        print("\n".join(modelle()))
    elif befehl == "prompts":
        for p in PROBEN:
            print(f"--- {p['key']} ({p['stil']})\n{prompt_fuer(p)}\n")
    elif befehl == "erzeugen":
        nur = sys.argv[sys.argv.index("--nur") + 1] if "--nur" in sys.argv else None
        erzeugen(sys.argv[2], Path(sys.argv[3]), nur)
    else:
        sys.exit(__doc__)
