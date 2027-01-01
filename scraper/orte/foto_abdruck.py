"""
foto_abdruck.py – DiesDasDüsseldorf

Fingerabdruck („Abdruck“) eines Google-Fotos, Verfahren v2, und der einzige Bauer eines Google-Foto-Eintrags
(Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, Abschnitt 4 und Schritt S1).

Der Abdruck ist ein 256-Bit-Helligkeitsverlauf (dHash) und wird bei jedem gespeicherten Google-Foto mitgeschrieben:
google_foto.abdruck = {"v": 2, "hex": "<64 Zeichen>"}. Aus ihm lässt sich das Bild nicht zurückrechnen; das Bild selbst
wird nie gespeichert. Die Website rechnet mit web/lib/foto-abdruck.ts genau dasselbe (Tor-Test
tests/test_foto_abdruck.py ↔ web/tests/foto-abdruck.test.ts gegen tests/daten/abdruck_v2.json).

Verfahren v2 (beide Sprachen gleich, ohne Standard-Skalierung von Pillow bzw. sharp):
  1. Bild: das /media-Bild mit maxWidthPx=400 (Breite begrenzt, Höhe folgt dem Seitenverhältnis).
  2. RGB-Rohpixel ohne EXIF-Drehung und ohne Farbprofil (Pillow convert("RGB"), sharp ignoreIcc ohne rotate).
  3. Graustufe je Pixel 0,299 R + 0,587 G + 0,114 B. Gerechnet wird ganzzahlig mit 299/587/114 (Tausendstel), damit
     die Summen in Python und JavaScript bitgleich sind; das Ergebnis ist dasselbe wie mit Fließkomma ohne Runden.
  4. Flächenmittel auf 17 × 16 Zellen, Spalte i = Pixel floor(i·W/17) bis ausschließlich floor((i+1)·W/17), Zeile j
     ebenso mit 16; Mittel = Summe / Anzahl (Fließkomma). Bild schmaler als 17 oder niedriger als 16 → kein Abdruck.
  5. Bit i = Zelle(r, c) > Zelle(r, c+1), i = r·16 + c; je 4 Bit ein Hex-Zeichen, Bit i ist das höchste (Wert 8).

Eingang ist das /media-JPEG von Google (8 Bit, RGB). CMYK- und 16-Bit-Bilder werden in beiden Sprachen abgelehnt, weil
Pillow und sharp sie verschieden nach RGB wandeln (Cursor-Prüfung S1-3, S1-4).
"""
from __future__ import annotations

import io
import logging
import re
import time
from datetime import date

import httpx
from PIL import Image

from scraper.orte.foto_kennung import foto_kennung

logger = logging.getLogger(__name__)

VERSION = 2
ABRUF_BREITE = 400                # /media maxWidthPx für den Abdruck (überall gleich, auch im Admin)
SPALTEN = 17                      # 17 Spalten → 16 Vergleiche je Zeile
ZEILEN = 16                       # 16 × 16 = 256 Bit
HEX_LAENGE = 64
GEWICHTE = (299, 587, 114)        # Graustufe in Tausendstel
# Modi, die Pillow und sharp gleich nach 8-Bit-RGB bringen (Grau verdreifacht, Alpha verworfen, Palette aufgelöst)
ERLAUBTE_MODI = {"RGB", "RGBA", "RGBX", "L", "LA", "P", "PA", "1"}


class AbdruckFehler(ValueError):
    """Kein Abdruck möglich (Bild fehlt, ist nicht lesbar oder zu klein) – dann wird auch kein Eintrag gebaut."""


def _zellgrenzen(laenge: int, teile: int) -> list[int]:
    return [i * laenge // teile for i in range(teile + 1)]


def abdruck_v2(bild: bytes) -> dict:
    """Abdruck {v: 2, hex} eines Bildes; AbdruckFehler, wenn das nicht geht."""
    if not bild:
        raise AbdruckFehler("kein Bild")
    try:
        im = Image.open(io.BytesIO(bild))
        modus = im.mode
        if modus in ERLAUBTE_MODI:
            im = im.convert("RGB")    # keine EXIF-Drehung, kein Farbprofil (ImageCms wird nicht benutzt)
    except Exception as e:  # noqa: BLE001 – jedes Lesefehler-Bild ist für uns „nicht lesbar“
        raise AbdruckFehler(f"Bild nicht lesbar: {type(e).__name__}") from e
    if modus not in ERLAUBTE_MODI:
        raise AbdruckFehler(f"Bild nicht lesbar: Farbmodell {modus} nicht unterstützt")
    w, h = im.size
    if w < SPALTEN or h < ZEILEN:
        raise AbdruckFehler("Bild zu klein")
    roh = im.tobytes()
    gr, gg, gb = GEWICHTE
    xs, ys = _zellgrenzen(w, SPALTEN), _zellgrenzen(h, ZEILEN)
    # Spalte jedes Pixels vorab, dann zeilenweise in die Zellsummen addieren
    spalte_von = [0] * w
    for c in range(SPALTEN):
        for x in range(xs[c], xs[c + 1]):
            spalte_von[x] = c
    mittel: list[list[float]] = []
    for r in range(ZEILEN):
        summen = [0] * SPALTEN
        for y in range(ys[r], ys[r + 1]):
            basis = y * w * 3
            for x in range(w):
                p = basis + x * 3
                summen[spalte_von[x]] += gr * roh[p] + gg * roh[p + 1] + gb * roh[p + 2]
        hoehe = ys[r + 1] - ys[r]
        mittel.append([summen[c] / ((xs[c + 1] - xs[c]) * hoehe) for c in range(SPALTEN)])
    bits = [mittel[r][c] > mittel[r][c + 1] for r in range(ZEILEN) for c in range(SPALTEN - 1)]
    hex_ = "".join(
        format(bits[i] * 8 + bits[i + 1] * 4 + bits[i + 2] * 2 + bits[i + 3], "x") for i in range(0, len(bits), 4))
    return {"v": VERSION, "hex": hex_}


def abdruck_gueltig(abdruck) -> bool:
    """True für {v: 2, hex: 64 Zeichen 0–9a-f}."""
    if not isinstance(abdruck, dict) or abdruck.get("v") != VERSION:
        return False
    h = abdruck.get("hex")
    return isinstance(h, str) and len(h) == HEX_LAENGE and all(z in "0123456789abcdef" for z in h)


def abstand(a: dict, b: dict) -> int:
    """Anzahl verschiedener Bits zweier gültiger v2-Abdrücke; ValueError bei ungültigen."""
    if not (abdruck_gueltig(a) and abdruck_gueltig(b)):
        raise ValueError("ungültiger Abdruck")
    return bin(int(a["hex"], 16) ^ int(b["hex"], 16)).count("1")


def _autor_url(url) -> str | None:
    return url if isinstance(url, str) and url.startswith("https://") else None


def _foto_felder(foto: dict) -> tuple:
    """(kennung, breite, hoehe, autor, autor_url) aus einem Foto der Places API oder seiner Kurzform."""
    if "widthPx" in foto or "authorAttributions" in foto or "googleMapsUri" in foto:
        a = (foto.get("authorAttributions") or [{}])[0] or {}
        return foto_kennung(foto), foto.get("widthPx"), foto.get("heightPx"), a.get("displayName"), a.get("uri")
    return foto.get("kennung"), foto.get("breite"), foto.get("hoehe"), foto.get("autor"), foto.get("autor_url")


def google_foto_eintrag(foto: dict, bild_bytes: bytes | None, heute: date | None = None) -> dict:
    """Einziger Bauer eines Google-Foto-Eintrags (extras.google_foto, bild_zweit.google_foto, bilder_weitere[n]).

    `foto` ist ein Foto der Places API (photos[i]: name, widthPx, heightPx, authorAttributions, googleMapsUri) oder
    dessen Kurzform (name, kennung, breite, hoehe, autor, autor_url). `bild_bytes` ist das /media-Bild mit 400 px
    Breite. Der Eintrag wird immer neu gebaut (nie in ein altes Objekt gemischt); ohne Abdruck gibt es keinen Eintrag,
    sondern AbdruckFehler.
    """
    if not isinstance(foto, dict) or not isinstance(foto.get("name"), str) or not foto["name"]:
        raise ValueError("Foto ohne Namen")
    kennung, breite, hoehe, autor, autor_url = _foto_felder(foto)
    abdruck = abdruck_v2(bild_bytes or b"")
    return {
        "name": foto["name"],
        "name_datum": (heute or date.today()).isoformat(),
        "kennung": kennung or None,
        "abdruck": abdruck,
        "breite": breite,
        "hoehe": hoehe,
        "autor": autor or None,
        "autor_url": _autor_url(autor_url),
    }


def google_foto_namenswechsel(alt: dict, foto: dict, heute: date | None = None) -> dict:
    """Neuer Eintrag für dasselbe Foto unter neuem Namen (Erneuerungs-Job S4, Kennung in der Liste gefunden).

    Ohne Bildabruf: Der Abdruck des alten Eintrags wird übernommen, alles andere kommt frisch aus `foto` (Places API
    oder Kurzform, wie bei google_foto_eintrag). Erlaubt nur, wenn der alte Eintrag einen gültigen Abdruck hat und die
    Kennung beider übereinstimmt – sonst ValueError (dann muss das Bild über google_foto_eintrag neu gebaut werden).
    """
    if not isinstance(alt, dict) or not abdruck_gueltig(alt.get("abdruck")):
        raise ValueError("alter Eintrag ohne gültigen Abdruck")
    if not isinstance(foto, dict) or not isinstance(foto.get("name"), str) or not foto["name"]:
        raise ValueError("Foto ohne Namen")
    kennung, breite, hoehe, autor, autor_url = _foto_felder(foto)
    if not kennung or kennung != alt.get("kennung"):
        raise ValueError("Kennung stimmt nicht überein")
    return {
        "name": foto["name"],
        "name_datum": (heute or date.today()).isoformat(),
        "kennung": kennung,
        "abdruck": dict(alt["abdruck"]),
        "breite": breite,
        "hoehe": hoehe,
        "autor": autor or None,
        "autor_url": _autor_url(autor_url),
    }


DATUM = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def google_foto_abdruck_nachtrag(alt: dict, bild_bytes: bytes | None) -> dict:
    """Eintrag desselben Fotos unter seinem bisherigen Namen, nur mit Abdruck dazu (Erstbefüllung S3).

    Für Bilder, die markiert werden, deren gespeicherter Name aber noch lädt: So hat auch ein markiertes Bild einen
    Abdruck, und der tägliche Job kann es später darüber wiederfinden (Plan Abschnitt 3, Regel 3). Name, Kennung, Maße
    und Urheber bleiben; `name_datum` bleibt das bisherige (fehlt es, bleibt es leer – der Name ist nicht von heute).
    AbdruckFehler, wenn das Bild keinen Abdruck ergibt.
    """
    if not isinstance(alt, dict) or not isinstance(alt.get("name"), str) or not alt["name"]:
        raise ValueError("Foto ohne Namen")
    kennung, breite, hoehe, autor, autor_url = _foto_felder(alt)
    datum = alt.get("name_datum")
    return {
        "name": alt["name"],
        "name_datum": datum if isinstance(datum, str) and DATUM.fullmatch(datum) else None,
        "kennung": kennung or None,
        "abdruck": abdruck_v2(bild_bytes or b""),
        "breite": breite,
        "hoehe": hoehe,
        "autor": autor or None,
        "autor_url": _autor_url(autor_url),
    }


PLACE_ID = re.compile(r"^[A-Za-z0-9_-]{10,300}$")


def _place_id(wert) -> str | None:
    wert = wert.strip() if isinstance(wert, str) else ""
    return wert if PLACE_ID.fullmatch(wert) else None


def place_id_von(ort: dict) -> str | None:
    """Place-ID eines Ortes: Spalte google_place_id, sonst extras.spielplatz.google.place_id (Spielplätze).
    Gleiche Regel wie placeIdVon in web/lib/admin/guides.ts: nur Werte nach PLACE_ID, eine ungültige Spalte fällt auf
    die Spielplatz-ID zurück."""
    spalte = _place_id((ort or {}).get("google_place_id"))
    if spalte:
        return spalte
    sp = ((ort or {}).get("extras") or {}).get("spielplatz")
    google = sp.get("google") if isinstance(sp, dict) else None
    return _place_id(google.get("place_id")) if isinstance(google, dict) else None


ENDGUELTIG = (400, 403, 404, 410)   # Google lehnt den Namen ab (abgelaufen, gelöscht) – kein Zufall


def bild_laden_status(c: httpx.Client, key: str, name: str, versuche: int = 3) -> tuple[bytes | None, bool]:
    """Das /media-Bild (400 px, nur im Speicher) → (Bytes oder None, endgültig).

    endgültig = True nur, wenn Google den Namen ablehnt (400/403/404/410). Netzfehler, 5xx, 429 nach allen Versuchen
    oder eine leere Antwort sind vorübergehend (False): Daraus darf niemand „lädt nicht mehr“ schließen (Cursor S3-1).
    """
    for versuch in range(versuche):
        try:
            r = c.get(f"https://places.googleapis.com/v1/{name}/media", params={"maxWidthPx": ABRUF_BREITE},
                      headers={"X-Goog-Api-Key": key}, follow_redirects=True, timeout=30)
        except httpx.HTTPError as e:
            logger.warning("Foto nicht geladen: %s", type(e).__name__)
            return None, False
        if r.status_code == 429 and versuch + 1 < versuche:
            time.sleep(2 ** (versuch + 1))
            continue
        if r.status_code == 200 and r.content:
            return r.content, True
        if r.status_code not in ENDGUELTIG:
            logger.warning("Foto nicht geladen: HTTP %s", r.status_code)
        return None, r.status_code in ENDGUELTIG
    return None, False


def bild_laden(c: httpx.Client, key: str, name: str, versuche: int = 3) -> bytes | None:
    """Das /media-Bild eines Google-Fotos mit 400 px Breite (nur im Speicher). None, wenn es nicht lädt."""
    return bild_laden_status(c, key, name, versuche)[0]


def eintrag_laden(c: httpx.Client, key: str, foto: dict, heute: date | None = None) -> dict:
    """Foto laden und den Eintrag bauen; AbdruckFehler, wenn das Foto nicht lädt oder keinen Abdruck hat."""
    if not isinstance(foto, dict) or not isinstance(foto.get("name"), str) or not foto["name"]:
        raise ValueError("Foto ohne Namen")
    bild = bild_laden(c, key, foto["name"])
    if not bild:
        raise AbdruckFehler("Foto lädt nicht")
    return google_foto_eintrag(foto, bild, heute=heute)
