"""
pflege.py – DiesDasDüsseldorf
Lokale Pflegeseite für den Guide „Spielplätze“ (Auftraggeber 02.12.2026), aufgebaut wie die Bild-Auswahlseite des
Restaurant-Guides (scraper/orte/restaurant_bilder_auswahl.py).

Aufbau:
- Reiter Sichtbar · Noch offen · Ohne Bild · Nicht sichtbar, je Seite 25 Spielplätze, Suche nach Name/Stadtteil.
- Je Platz: Hauptbild (Titelbild der Website) und bis zu 4 weitere Bilder aus den Google-Fotos (lokal unter
  data/spielplaetze/fotos*/, auf Knopfdruck nachladbar) oder eigenen Bildlinks; Bildausschnitt per Klick ins Hauptbild;
  Ausstattung und Extras (ja/nein/–), Altersstufe und Typ.
- Gespeichert werden nur Plätze mit ✓ (etwas geändert oder „Auswahl passt“).

Was beim Speichern passiert (ein Update je Platz, sofort live; Website-Cache bis etwa 10 Minuten):
- Hauptbild Google → extras.google_foto, bild_url leer, Nachweis = Autor. Eigener Link → bild_url (die Website holt ihn
  über den eigenen Bild-Proxy), Nachweis = Domain, extras.bild_link; zusätzlich WebP-Kopie unter
  web/public/ort-bilder/spielplaetze/, nach dem nächsten Deploy stellt `--nach-deploy` auf die eigene Datei um.
  Dazu foto_manuell (schützt vor Skript-Läufen) und foto_version + 1.
- Bildausschnitt → extras.bild_fokus („oben“, „unten“ oder „35%“), wie im Admin-Dashboard.
- Weitere Bilder → extras.bilder_weitere = [{art: google|eigen, …}] (höchstens 4, angezeigt erst nach einem Umbau).
- Screenshots (z. B. Google Street View) per Strg+V ins Einfügefeld → WebP unter web/public/ort-bilder/spielplaetze/
  <slug>-sv<…>.webp, Kandidat in data/spielplatz_pflege/eigene.json, Nachweis „Google Street View“ (änderbar).
  Als weiteres Bild sofort gespeichert; als Hauptbild erst, wenn die Datei nach dem Deploy live ist (sonst vorgemerkt,
  `--nach-deploy` setzt es) – die Website zeigt so nie eine kaputte Bildadresse.
- Ausstattung/Extras → extras.spielplatz.ausstattung bzw. .extras mit quelle „sichtung“ (OSM-Abgleich und Profil
  überschreiben „sichtung“ nie); „–“ entfernt den Eintrag.
- Alter und Typ → extras.spielplatz.alter (belegt, Sichtung) bzw. .typ; beide kommen in extras.spielplatz.redaktion,
  damit score.py und die Importe sie stehen lassen. „Automatisch“ beim Alter gibt es wieder frei.
- Nie geändert: aktiv, freigeschaltet_am, bestätigt, ausgeschlossen (Admin-Dashboard führend, Plan Q6).
- Vorher/Nachher in data/spielplatz_pflege/protokoll.jsonl; `--zurueck <slug>` stellt den Stand vor der Runde her.

Bilder mit Personen: erlaubt, wenn niemand erkennbar ist (weit weg, von hinten oder stark seitlich, kein klares Gesicht;
Auftraggeber 02.12.2026). Fotos mit erkennbaren Gesichtern nicht wählen.

Nutzung (im Repo-Stamm oder in einem Worktree, Python aus C:/Claude_DDD/.venv):
  python -m scraper.spielplaetze.pflege [--trocken]       → http://127.0.0.1:3660
  python -m scraper.spielplaetze.pflege --nach-deploy
  python -m scraper.spielplaetze.pflege --zurueck <slug>
  python -m scraper.spielplaetze.pflege --google-alle [--trocken]   → Google-Fotos aller aktiven Plätze vorab laden
                                                                     (kostet; --trocken nennt nur Zahl und Kosten)
  python -m scraper.spielplaetze.pflege --haken-aus-db              → „✓ gespeichert“ aus der Datenbank wiederherstellen
  python -m scraper.spielplaetze.pflege --namen-erneuern [--trocken] → abgelaufene Google-Fotonamen (Haupt- und weitere
                                       Bilder) über Urheber + Bildgröße auf die mit --google-alle geladenen umstellen
Die Daten (Fotos, Kandidaten, Protokoll) liegen im data-Ordner des Haupt-Checkouts (bei Worktrees über git ermittelt,
z. B. C:/Claude_DDD/data), sonst in ./data (oder --daten <Pfad zum data-Ordner>). Schlüssel (SUPABASE_URL,
SUPABASE_SERVICE_KEY, GOOGLE_PLACES_API_KEY) kommen aus .env bzw. web/.env.local hier oder im Haupt-Checkout.
Nach Verlust der lokalen Daten (Neuaufsetzen 08.12.2026): --google-alle lädt die Fotos neu, --haken-aus-db stellt die
Haken her; schon gespeicherte weitere Google-Bilder kommen aus der Datenbank (bestand_kandidaten), gehen also nicht verloren.
"""
from __future__ import annotations

import argparse
import html
import json
import logging
import math
import os
import hashlib
import re
import subprocess
import sys
import threading
import time
from datetime import date, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlencode, urlparse

import httpx
from dotenv import load_dotenv

from scraper.orte.foto_abdruck import AbdruckFehler, eintrag_laden
from scraper.orte.foto_kennung import foto_kennung

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

PORT = 3660
JE_SEITE = 25
MAX_WEITERE = 4
ZIEL = Path("web/public/ort-bilder/spielplaetze")
WEB_PFAD = "/ort-bilder/spielplaetze"
TROCKEN = False   # --trocken: nichts schreiben, nur protokollieren, was gesetzt würde
SPERRE = threading.Lock()

# Wird in main() bzw. daten_wurzel() gesetzt
DATEN = Path("data")

# Google Places API (New), USD: Fotoliste über Place Details (Feld photos, SKU Pro) und je Foto ein Medienabruf
PREIS_LISTE = 0.017
PREIS_FOTO = 0.007
MAX_FOTOS = 10            # mehr liefert Google je Platz nicht
FOTO_BREITE = 1200

# Geräte, Extras, Alter, Typen – Schlüssel wie in web/lib/spielplaetze.ts
GERAETE = [("sandkasten", "Sandkasten"), ("schaukel", "Schaukel"), ("rutsche", "Rutsche"), ("klettern", "Klettern"),
           ("wasserspiel", "Wasserspiel"), ("seilbahn", "Seilbahn"), ("tischtennis", "Tischtennis"), ("fussball", "Fußball"),
           ("basketball", "Basketball")]
NEBENGERAETE = [("federwippe", "Federwippe"), ("wippe", "Wippe"), ("karussell", "Karussell"),
                ("balancierbalken", "Balancierbalken"), ("volleyball", "Volleyball"), ("skaten", "Skaten")]
EXTRAS = [("schatten", "Schatten"), ("wc", "WC"), ("eingezaeunt", "Eingezäunt"), ("picknick", "Picknick"),
          ("rollstuhl", "Rollstuhlgerecht")]
ALTER = [("0-3", "0–3 Jahre"), ("3-6", "3–6 Jahre"), ("6-12", "6–12 Jahre"), ("alle", "alle Altersgruppen")]
TYPEN = [("kinder", "Spielplatz"), ("wasser", "Wasserspielplatz"), ("wald", "Waldspielplatz"), ("abenteuer", "Abenteuerspielplatz")]
GERAET_WERTE = ("ja", "nein")
EXTRA_WERTE = ("ja", "teilweise", "nein")
QUELLE_TEXT = {"osm": "OSM", "zitat": "Text", "sichtung": "Sichtung", "foto_ki": "KI Foto", "luftbild_ki": "KI Luftbild"}
REITER = [("sichtbar", "Sichtbar"), ("offen", "Noch offen"), ("ohne_bild", "Ohne Bild"), ("abgelaufen", "Bild abgelaufen"),
          ("unsichtbar", "Nicht sichtbar")]
FOKUS_MUSTER = re.compile(r"^(oben|unten|(100|[1-9]?\d)%)$")
GOOGLE_HOSTS = ("googleusercontent.com", "ggpht.com", "gstatic.com", "google.com", "googleapis.com")
# Felder in extras, die diese Seite verantwortet (für Protokoll und Zurücksetzen)
BILD_FELDER = ("google_foto", "bild_link", "bild_fokus", "foto_manuell", "bilder_weitere")
SP_FELDER = ("ausstattung", "extras", "alter", "typ")
# Diese Felder setzt die Pflegeseite in extras.spielplatz.redaktion (score.py und Importe lassen sie dann stehen)
REDAKTION_EIGENE = ("alter", "typ")


# ── Pfade und Dateien ─────────────────────────────────────────────────────────

def haupt_checkout() -> Path | None:
    """Ordner des Haupt-Checkouts (bei Worktrees unter .claude/worktrees/… der gemeinsame Repo-Ordner), über git."""
    try:
        r = subprocess.run(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"],
                           capture_output=True, text=True, timeout=10)
    except Exception:  # noqa: BLE001 – ohne git bleibt es beim aktuellen Ordner
        return None
    pfad = r.stdout.strip()
    return Path(pfad).parent if r.returncode == 0 and pfad else None


def daten_wurzel(angabe: str | None = None, haupt: Path | None = None) -> Path:
    """data-Ordner: Angabe, sonst der des Haupt-Checkouts (überlebt das Aufräumen von Worktrees), sonst ./data."""
    if angabe:
        return Path(angabe)
    if haupt and (haupt / "data").is_dir():
        return haupt / "data"
    return Path("data")


def umgebung_laden(haupt: Path | None) -> None:
    """Schlüssel aus .env und web/.env.local – hier zuerst, dann im Haupt-Checkout; ein früher gelesener Wert gewinnt.
    .env vor web/.env.local, weil dort nach dem Neuaufsetzen noch Platzhalter stehen können."""
    orte = [Path(".env"), Path("web/.env.local")]
    if haupt:
        orte[1:1] = [haupt / ".env"]
        orte.append(haupt / "web" / ".env.local")
    for pfad in orte:
        if pfad.is_file():
            load_dotenv(pfad)


def ordner() -> Path:
    return DATEN / "spielplatz_pflege"


def pfad_auswahl() -> Path:
    return ordner() / "auswahl.json"


def pfad_protokoll() -> Path:
    return ordner() / "protokoll.jsonl"


def pfad_umstellen() -> Path:
    return ordner() / "umstellen.json"


def pfad_nachgeladen() -> Path:
    return ordner() / "google_nachgeladen.json"


def pfad_eigene() -> Path:
    """Eingefügte Screenshots (z. B. Street View) je Platz – die Dateien liegen unter ZIEL (web/public)."""
    return ordner() / "eigene.json"


def kurz(name: str) -> str:
    """Kurzer, fester Dateiname zu einem Google-Fotonamen."""
    return hashlib.sha1(name.encode("utf-8")).hexdigest()[:12]


def bestand_datei(ort_id: str, name: str) -> Path:
    """Vorschau eines schon gespeicherten weiteren Google-Bildes."""
    return ordner() / "bestand" / ort_id / f"{kurz(name)}.jpg"


def json_lesen(pfad: Path, standard):
    return json.loads(pfad.read_text(encoding="utf-8")) if pfad.exists() else standard


def json_schreiben(pfad: Path, daten) -> None:
    pfad.parent.mkdir(parents=True, exist_ok=True)
    tmp = pfad.with_suffix(".tmp")
    tmp.write_text(json.dumps(daten, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(pfad)


def protokollieren(eintrag: dict) -> None:
    p = pfad_protokoll()
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open("a", encoding="utf-8") as f:
        f.write(json.dumps({"zeit": datetime.now().isoformat(timespec="seconds"), **eintrag}, ensure_ascii=False) + "\n")


def db():
    from supabase import create_client
    return create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])


# ── Kandidaten (Google-Fotos) ─────────────────────────────────────────────────

def kandidaten_laden() -> dict[str, list[dict]]:
    """Je Platz-ID die Google-Foto-Kandidaten mit lokaler Vorschau: aus den drei Abgleich-Runden und Nachgeladenem.
    Ein Kandidat: {name, breite, hoehe, autor, autor_url, vorschau (relativer Pfad unter DATEN oder None)}."""
    sp = DATEN / "spielplaetze"
    ergebnis: dict[str, list[dict]] = {}
    quellen = [("google_kandidaten.json", "fotos"), ("google_kandidaten_runde2.json", "fotos"),
               ("google_kandidaten_runde3.json", "fotos_runde3")]
    for datei, fotoordner in quellen:
        for pid, liste in (json_lesen(sp / datei, {}) or {}).items():
            ziel = ergebnis.setdefault(pid, [])
            for i, k in enumerate(liste or []):
                if not isinstance(k, dict) or not k.get("name") or any(x["name"] == k["name"] for x in ziel):
                    continue
                datei_vorschau = sp / fotoordner / pid / f"{i}.jpg"
                ziel.append({**{f: k.get(f) for f in ("name", "breite", "hoehe", "autor", "autor_url")},
                             "vorschau": datei_vorschau.relative_to(DATEN).as_posix() if datei_vorschau.is_file() else None})
    for pfad in (pfad_nachgeladen(), pfad_eigene()):
        for pid, liste in (json_lesen(pfad, {}) or {}).items():
            ziel = ergebnis.setdefault(pid, [])
            for k in liste:
                if not any(x["name"] == k["name"] for x in ziel):
                    ziel.append(k)
    return ergebnis


def bestand_kandidaten(ort: dict) -> list[dict]:
    """Schon gespeicherte weitere Google-Bilder des Platzes als Kandidaten (Vorschau, falls geladen). So gehen sie beim
    Speichern nicht verloren, auch wenn die lokalen Kandidaten fehlen oder Google den Fotonamen inzwischen geändert hat."""
    ergebnis = []
    for b in (ort.get("extras") or {}).get("bilder_weitere") or []:
        g = b.get("google_foto") or {}
        if b.get("art") != "google" or not g.get("name") or any(x["name"] == g["name"] for x in ergebnis):
            continue
        datei = bestand_datei(ort["id"], g["name"])
        # "eintrag": der gespeicherte Bild-Eintrag – bleibt beim Speichern unverändert (kein neuer Bildabruf)
        ergebnis.append({**{f: g.get(f) for f in ("name", "breite", "hoehe", "autor", "autor_url")}, "bestand": True,
                         "eintrag": json.loads(json.dumps(b)),
                         "vorschau": datei.relative_to(DATEN).as_posix() if datei.is_file() else None})
    return ergebnis


def kandidaten_fuer(ort: dict, alle: dict[str, list[dict]]) -> list[dict]:
    """Kandidaten eines Platzes in fester Reihenfolge: zuerst der Bestand aus der Datenbank, dann die lokalen
    (Abgleich-Runden, Nachgeladenes, Screenshots). Seite, Speichern und Einfügen nutzen dieselbe Liste (gleiche Indizes)."""
    bestand = bestand_kandidaten(ort)
    namen = {k["name"] for k in bestand}
    return bestand + [k for k in alle.get(ort["id"], []) if k["name"] not in namen]


EINFUEGEN_MAX = 20 * 1024 * 1024
NACHWEIS_STREETVIEW = "Google Street View"


def screenshot_ablegen(ort: dict, daten: bytes, nachweis: str) -> dict:
    """Eingefügtes Bild (Screenshot aus der Zwischenablage) als WebP unter web/public/ort-bilder/spielplaetze/ ablegen
    und als eigenen Kandidaten des Platzes merken. Gleiche Bilddaten ergeben dieselbe Datei (kein Doppel)."""
    import hashlib
    import io
    from PIL import Image
    if not daten or len(daten) > EINFUEGEN_MAX:
        raise ValueError("kein Bild oder größer als 20 MB")
    try:
        with Image.open(io.BytesIO(daten)) as b:
            breite, hoehe = b.size
    except Exception:
        raise ValueError("Die Zwischenablage enthält kein lesbares Bild") from None
    if breite < 400 or hoehe < 250:
        raise ValueError(f"Bild zu klein ({breite}×{hoehe} px) – bitte größer ausschneiden")
    nachweis = (nachweis or "").strip()[:120] or NACHWEIS_STREETVIEW
    name = f"{ort['slug']}-sv{hashlib.sha1(daten).hexdigest()[:8]}.webp"
    if TROCKEN:
        raise ValueError("im Trockenlauf werden keine Bilder abgelegt")
    from scraper.orte.ortsbilder import umwandeln
    breite, hoehe = umwandeln(daten, ZIEL / name)
    k = {"name": f"{WEB_PFAD}/{name}", "eigen": True, "bild_url": f"{WEB_PFAD}/{name}", "nachweis": nachweis,
         "breite": breite, "hoehe": hoehe, "autor": nachweis, "datei": name, "vorschau": None}
    with SPERRE:
        alle = json_lesen(pfad_eigene(), {})
        liste = alle.setdefault(ort["id"], [])
        if not any(x["name"] == k["name"] for x in liste):
            liste.append(k)
        json_schreiben(pfad_eigene(), alle)
    logger.info("%s: Screenshot abgelegt (%s, %d×%d)", ort["name"], name, breite, hoehe)
    return k


def lokal_live(pfad: str) -> bool:
    """Liegt die eigene Datei schon auf der Website (nach dem Deploy)?"""
    try:
        return httpx.head(f"https://diesdas.events{pfad}", timeout=20, follow_redirects=True).status_code == 200
    except Exception:  # noqa: BLE001
        return False


def place_id(ort: dict) -> str | None:
    return (((ort.get("extras") or {}).get("spielplatz") or {}).get("google") or {}).get("place_id")


def foto_holen(name: str, key: str, ort_name: str) -> bytes | None:
    """Ein Google-Foto (Medienabruf, kostet PREIS_FOTO). Fehlermeldungen enthielten den Schlüssel – nur den Typ loggen."""
    try:
        m = httpx.get(f"https://places.googleapis.com/v1/{name}/media", params={"maxWidthPx": FOTO_BREITE, "key": key},
                      timeout=30, follow_redirects=True)
    except Exception as fehler:  # noqa: BLE001
        logger.warning("%s: Google-Foto nicht ladbar (%s)", ort_name, type(fehler).__name__)
        return None
    if m.status_code != 200 or not m.headers.get("content-type", "").startswith("image/"):
        logger.warning("%s: Google-Foto nicht ladbar (HTTP %s)", ort_name, m.status_code)
        return None
    return m.content


def bestand_vorschau_laden(ort: dict) -> int:
    """Vorschau der schon gespeicherten weiteren Google-Bilder holen, soweit sie lokal fehlt. Gibt die Zahl der Abrufe zurück."""
    key, abrufe = os.environ["GOOGLE_PLACES_API_KEY"], 0
    for k in bestand_kandidaten(ort):
        datei = bestand_datei(ort["id"], k["name"])
        if datei.is_file():
            continue
        abrufe += 1
        daten = foto_holen(k["name"], key, ort["name"])
        if daten:
            datei.parent.mkdir(parents=True, exist_ok=True)
            datei.write_bytes(daten)
        time.sleep(0.3)
    return abrufe


def google_fotos_laden(ort: dict) -> int:
    """Alle Google-Fotos eines Platzes (bis zu 10, mit Urheber) laden. Braucht extras.spielplatz.google.place_id.
    Kostet: 1 Place-Details-Abruf + je neuem Foto 1 Medienabruf (zusammen höchstens etwa 0,09 $).
    Der Platz wird auch ohne neue Fotos als geladen vermerkt (--google-alle überspringt ihn dann). Gibt die Zahl neuer Fotos zurück."""
    key = os.environ["GOOGLE_PLACES_API_KEY"]
    pid = place_id(ort)
    if not pid:
        raise RuntimeError("kein Google-Eintrag für diesen Spielplatz")
    bestand_vorschau_laden(ort)
    try:
        r = httpx.get(f"https://places.googleapis.com/v1/places/{pid}",
                      headers={"X-Goog-Api-Key": key, "X-Goog-FieldMask": "photos"}, timeout=20)
    except Exception as f:
        raise RuntimeError(f"Google nicht erreichbar ({type(f).__name__})") from None
    if r.status_code != 200:
        raise RuntimeError(f"Google-Fotoliste: HTTP {r.status_code}")
    fotos = r.json().get("photos") or []
    bekannt = {k["name"] for k in kandidaten_fuer(ort, kandidaten_laden())}
    neu = []
    for f in fotos[:MAX_FOTOS]:
        if not f.get("name") or f["name"] in bekannt:
            continue
        daten = foto_holen(f["name"], key, ort["name"])
        time.sleep(0.3)
        if not daten:
            continue
        ziel = ordner() / "google" / ort["id"] / f"{kurz(f['name'])}.jpg"
        ziel.parent.mkdir(parents=True, exist_ok=True)
        ziel.write_bytes(daten)
        autor = (f.get("authorAttributions") or [{}])[0]
        neu.append({"name": f["name"], "kennung": foto_kennung(f), "breite": f.get("widthPx"), "hoehe": f.get("heightPx"),
                    "autor": autor.get("displayName"), "autor_url": autor.get("uri"),
                    "vorschau": ziel.relative_to(DATEN).as_posix(), "nachgeladen": True})
    with SPERRE:
        alle = json_lesen(pfad_nachgeladen(), {})
        alle.setdefault(ort["id"], []).extend(neu)
        json_schreiben(pfad_nachgeladen(), alle)
    logger.info("%s: %d Google-Fotos geladen (%d in der Liste)", ort["name"], len(neu), len(fotos))
    return len(neu)


def google_offen(orte: list[dict], nachgeladen: dict) -> list[dict]:
    """Aktive Plätze mit Google-Eintrag, deren Fotos in diesem data-Ordner noch nicht geladen wurden."""
    return [o for o in orte if o.get("aktiv") and place_id(o) and o["id"] not in nachgeladen]


def google_alle() -> int:
    """Google-Fotos aller noch offenen aktiven Plätze laden (Variante B, Auftraggeber 13.12.2026). Nennt vorher Zahl
    und Höchstkosten; mit --trocken nur das. Wiederaufnehmbar: geladene Plätze werden übersprungen."""
    orte = orte_laden(frisch=True)
    offen = google_offen(orte, json_lesen(pfad_nachgeladen(), {}))
    bestand = sum(1 for o in offen for k in bestand_kandidaten(o) if not bestand_datei(o["id"], k["name"]).is_file())
    hoechstens = len(offen) * (PREIS_LISTE + MAX_FOTOS * PREIS_FOTO) + bestand * PREIS_FOTO
    logger.info("Google-Fotos: %d Plätze offen (+ %d gespeicherte weitere Bilder ohne Vorschau), höchstens %.2f $",
                len(offen), bestand, hoechstens)
    if TROCKEN or not offen:
        return 0
    fotos = fehler_folge = 0
    for n, o in enumerate(offen, 1):
        try:
            fotos += google_fotos_laden(o)
            fehler_folge = 0
        except Exception as f:  # noqa: BLE001 – je Platz weiter, nach 5 Fehlern in Folge abbrechen (Schlüssel/Kontingent)
            fehler_folge += 1
            logger.warning("%s: %s", o["name"], f)
            if fehler_folge >= 5:
                logger.error("5 Fehler in Folge – Abbruch. Erneuter Aufruf macht beim nächsten offenen Platz weiter.")
                return 1
        if n % 10 == 0:
            logger.info("Stand: %d von %d Plätzen, %d Fotos", n, len(offen), fotos)
    logger.info("Fertig: %d Plätze, %d Fotos, etwa %.2f $", len(offen), fotos, len(offen) * PREIS_LISTE + (fotos + bestand) * PREIS_FOTO)
    return 0


# ── Reine Bausteine (getestet in tests/test_spielplatz_pflege.py) ─────────────

def heute_text() -> str:
    return date.today().strftime("%d.%m.%Y")


def fokus_pruefen(wert) -> str | None:
    """'' / None → None (Mitte); 'oben', 'unten', '0%'…'100%' gültig; sonst ValueError."""
    if wert in (None, ""):
        return None
    if not isinstance(wert, str) or not FOKUS_MUSTER.match(wert):
        raise ValueError("ungültiger Bildausschnitt")
    return wert


def kandidat_bild(k: dict) -> dict:
    """Bild-Eintrag eines Kandidaten: eingefügter Screenshot (eigene Datei) oder Google-Foto."""
    if k.get("eigen"):
        return {"art": "eigen", "bild_url": k["bild_url"], "nachweis": (k.get("nachweis") or "")[:200]}
    return google_bild(k)


def bild_schluessel(b: dict) -> str:
    return (b.get("google_foto") or {}).get("name") or b.get("bild_url") or ""


def google_eintrag(k: dict) -> dict:
    """Google-Foto laden und den Eintrag mit Kennung, name_datum und Abdruck bauen (Plan Fingerabdruck S2).
    ValueError mit Hinweis, wenn das Foto nicht lädt (z. B. Name aus einer älteren Kandidaten-Datei abgelaufen)."""
    foto = {f: k.get(f) for f in ("name", "kennung", "breite", "hoehe", "autor", "autor_url")}
    try:
        with httpx.Client(timeout=30) as c:
            return eintrag_laden(c, os.environ["GOOGLE_PLACES_API_KEY"], foto)
    except AbdruckFehler:
        raise ValueError("Google-Foto lädt gerade nicht – bitte „Google-Fotos laden“ und neu wählen") from None


def google_bild(k: dict) -> dict:
    if k.get("bestand") and isinstance(k.get("eintrag"), dict) and k["eintrag"].get("art") == "google":
        return json.loads(json.dumps(k["eintrag"]))      # schon gespeichertes Bild: unverändert übernehmen
    eintrag = google_eintrag(k)
    return {"art": "google", "google_foto": eintrag, "nachweis": (eintrag.get("autor") or "")[:200]}


def link_bild(url: str) -> dict:
    """Eigener Bildlink: nur https, keine Google-Bildserver, kein localhost. Nachweis = Domain."""
    url = (url or "").strip()
    teile = urlparse(url)
    host = (teile.hostname or "").lower()
    if teile.scheme != "https" or not host or host in ("localhost", "127.0.0.1") or host.endswith((".local", ".localhost")):
        raise ValueError("Link muss mit https:// beginnen")
    if host.endswith(GOOGLE_HOSTS):
        raise ValueError("Google-Fotos bitte über „Google-Fotos laden“ wählen (nur so steht der Urheber im Nachweis)")
    return {"art": "eigen", "bild_url": url, "nachweis": host.removeprefix("www.")[:200], "link": f"https://{host}/"}


def eintrag_setzen(ziel: dict, schluessel: str, wert: str, erlaubt: tuple) -> None:
    """Ausstattung/Extras: '' entfernt den Eintrag, sonst Sichtung mit Datum (zählt auf der Website als Beleg)."""
    if wert == "":
        ziel.pop(schluessel, None)
        return
    if wert not in erlaubt:
        raise ValueError(f"ungültiger Wert für {schluessel}")
    ziel[schluessel] = {"wert": wert, "quelle": "sichtung", "beleg": f"Pflegeseite {heute_text()}",
                        "stand": date.today().isoformat()}


def redaktion_setzen(sp: dict, feld: str, an: bool) -> None:
    liste = [f for f in (sp.get("redaktion") or []) if f != feld]
    if an:
        liste.append(feld)
    if liste:
        sp["redaktion"] = liste
    else:
        sp.pop("redaktion", None)


def spielplatz_aendern(sp: dict, wahl: dict) -> dict:
    """Ausstattung, Extras, Alter und Typ in einer Kopie von extras.spielplatz setzen. Felder aus dem Admin-Dashboard
    (bestaetigt, ausgeschlossen) und alles andere bleiben unverändert."""
    sp = json.loads(json.dumps(sp or {}))
    geraete = dict(GERAETE + NEBENGERAETE)
    extras = dict(EXTRAS)
    if wahl.get("a"):
        ausstattung = dict(sp.get("ausstattung") or {})
        for k, v in wahl["a"].items():
            if k not in geraete:
                raise ValueError(f"unbekanntes Gerät {k}")
            eintrag_setzen(ausstattung, k, v, GERAET_WERTE)
        sp["ausstattung"] = ausstattung
    if wahl.get("x"):
        ex = dict(sp.get("extras") or {})
        for k, v in wahl["x"].items():
            if k not in extras:
                raise ValueError(f"unbekanntes Extra {k}")
            eintrag_setzen(ex, k, v, EXTRA_WERTE)
        sp["extras"] = ex
    if "alter" in wahl:
        if wahl["alter"] == "":
            redaktion_setzen(sp, "alter", False)   # score.py rechnet beim nächsten Lauf wieder selbst
        elif wahl["alter"] in dict(ALTER):
            sp["alter"] = {"wert": wahl["alter"], "art": "belegt", "quelle": "sichtung", "beleg": f"Pflegeseite {heute_text()}"}
            redaktion_setzen(sp, "alter", True)
        else:
            raise ValueError("ungültiges Alter")
    if "typ" in wahl:
        if wahl["typ"] not in dict(TYPEN):
            raise ValueError("ungültiger Typ")
        sp["typ"] = wahl["typ"]
        redaktion_setzen(sp, "typ", True)
    return sp


def weitere_bauen(wahl_weitere: list, kandidaten: list[dict], haupt_name: str | None, bisher: list[dict] | None = None) -> list[dict]:
    """Liste der weiteren Bilder in Klick-Reihenfolge: Kandidaten-Index, {'link': url} (neuer eigener Link) oder
    {'bestehend': url} (schon gespeichertes eigenes Bild, bleibt unverändert). Ohne Doppel, ohne das Hauptbild,
    höchstens MAX_WEITERE."""
    ergebnis, gesehen = [], set()
    for w in wahl_weitere or []:
        if isinstance(w, int):
            if not 0 <= w < len(kandidaten):
                raise ValueError("unbekanntes Bild")
            b = kandidat_bild(kandidaten[w])
            schluessel = bild_schluessel(b)
        elif isinstance(w, dict) and w.get("bestehend"):
            b = next((dict(x) for x in (bisher or []) if x.get("art") == "eigen" and x.get("bild_url") == w["bestehend"]), None)
            if b is None:
                continue
            schluessel = b["bild_url"]
        elif isinstance(w, dict) and w.get("link"):
            b = link_bild(w["link"])
            schluessel = b["bild_url"]
        else:
            continue
        if schluessel in gesehen or schluessel == haupt_name:
            continue
        gesehen.add(schluessel)
        ergebnis.append({k: v for k, v in b.items() if v is not None})
        if len(ergebnis) >= MAX_WEITERE:
            break
    return ergebnis


def stand(ort: dict) -> dict:
    """Alles, was diese Seite ändert – für Protokoll und Zurücksetzen."""
    x = ort.get("extras") or {}
    sp = x.get("spielplatz") or {}
    return {"bild_url": ort.get("bild_url"), "bild_attribution": ort.get("bild_attribution"),
            **{f: x.get(f) for f in BILD_FELDER},
            "spielplatz": {**{f: sp.get(f) for f in SP_FELDER},
                           "redaktion_eigen": [f for f in (sp.get("redaktion") or []) if f in REDAKTION_EIGENE]}}


def stand_anwenden(ort: dict, alt: dict) -> dict:
    """Update-Daten, die `alt` (aus stand()) wiederherstellen; Admin-Felder und spätere Admin-Einträge bleiben."""
    extras = json.loads(json.dumps(ort.get("extras") or {}))
    for f in BILD_FELDER:
        if alt.get(f) is None:
            extras.pop(f, None)
        else:
            extras[f] = alt[f]
    extras["foto_version"] = int(extras.get("foto_version") or 0) + 1
    sp = dict(extras.get("spielplatz") or {})
    alt_sp = alt.get("spielplatz") or {}
    for f in SP_FELDER:
        if alt_sp.get(f) is None:
            sp.pop(f, None)
        else:
            sp[f] = alt_sp[f]
    for f in REDAKTION_EIGENE:
        redaktion_setzen(sp, f, f in (alt_sp.get("redaktion_eigen") or []))
    extras["spielplatz"] = sp
    return {"bild_url": alt.get("bild_url"), "bild_attribution": alt.get("bild_attribution"), "extras": extras}


def erster_stand(slug: str) -> dict | None:
    """Stand vor der ersten Änderung dieser Runde (nach dem letzten Zurücksetzen)."""
    p = pfad_protokoll()
    if not p.exists():
        return None
    eigene = [json.loads(z) for z in p.read_text(encoding="utf-8").splitlines() if z.strip()]
    eigene = [e for e in eigene if e.get("slug") == slug]
    ab = max((i for i, e in enumerate(eigene) if e["aktion"] == "zurueck"), default=-1)
    return next((e["vorher"] for e in eigene[ab + 1:] if e["aktion"] == "speichern"), None)


# ── Lesen ─────────────────────────────────────────────────────────────────────

_CACHE: dict = {"zeit": 0.0, "orte": []}


def orte_laden(frisch: bool = False) -> list[dict]:
    """Alle Spielplätze (aktiv und nicht aktiv), nach Name sortiert; 60 Sekunden zwischengespeichert."""
    with SPERRE:
        if not frisch and _CACHE["orte"] and time.time() - _CACHE["zeit"] < 60:
            return _CACHE["orte"]
    client, orte = db(), []
    for seite in range(10):
        teil = (client.table("orte").select("id, slug, name, stadtteil, aktiv, bild_url, bild_attribution, extras")
                .eq("typ", "spielplatz").order("name").order("id").range(seite * 1000, seite * 1000 + 999).execute().data or [])
        orte += teil
        if len(teil) < 1000:
            break
    orte.sort(key=lambda o: (o["name"] or "").lower())
    with SPERRE:
        _CACHE.update(zeit=time.time(), orte=orte)
    return orte


def ort_lesen(client, ort_id: str) -> dict:
    zeilen = client.table("orte").select("id, slug, name, typ, aktiv, bild_url, bild_attribution, extras").eq("id", ort_id).execute().data
    if not zeilen or zeilen[0].get("typ") != "spielplatz":
        raise RuntimeError("Spielplatz nicht gefunden")
    return zeilen[0]


def hat_bild(o: dict) -> bool:
    return bool(o.get("bild_url") or (o.get("extras") or {}).get("google_foto"))


# ── Schreiben ─────────────────────────────────────────────────────────────────

def kopie_ablegen(ort_id: str, slug: str, rolle: str, url: str) -> str:
    """Eigenes Bild als WebP für den nächsten Deploy ablegen und vormerken (rolle: titel, w1 … w4)."""
    if TROCKEN:
        return "Trockenlauf"
    from scraper.orte.ortsbilder import abrufen, umwandeln
    daten = abrufen(url)
    if not daten:
        return "eigene Datei nicht ladbar – bleibt über den Bild-Proxy"
    name = f"{slug}.webp" if rolle == "titel" else f"{slug}-{rolle}.webp"
    umwandeln(daten, ZIEL / name)
    liste = json_lesen(pfad_umstellen(), {})
    liste[f"{ort_id}:{rolle}"] = {"ort_id": ort_id, "slug": slug, "rolle": rolle, "pfad": f"{WEB_PFAD}/{name}", "quelle_url": url}
    json_schreiben(pfad_umstellen(), liste)
    return "eigene Datei abgelegt"


def weitere_rolle(url: str) -> str:
    """Rolle (und Dateiname) eines eigenen weiteren Bildes: hängt an der Adresse, nicht an der Position."""
    import hashlib
    return "w" + hashlib.sha1(url.encode("utf-8")).hexdigest()[:8]


def vormerkungen_loeschen(ort_id: str, rollen: tuple | None = None) -> None:
    """Vorgemerkte eigene Dateien entfernen; rollen=None → alle dieses Platzes."""
    if TROCKEN:
        return
    liste = json_lesen(pfad_umstellen(), {})
    geaendert = False
    if rollen is None:
        rollen = tuple(k.split(":", 1)[1] for k in liste if k.startswith(f"{ort_id}:"))
    for rolle in rollen:
        alt = liste.pop(f"{ort_id}:{rolle}", None)
        if alt:
            geaendert = True
            datei = ZIEL / Path(alt["pfad"]).name
            # Screenshots (titel-lokal) bleiben als Kandidat liegen – nur die Vormerkung fällt weg
            if rolle != "titel-lokal" and datei.exists():
                datei.unlink()
    if geaendert:
        json_schreiben(pfad_umstellen(), liste)


def titel_lokal_vormerken(ort_id: str, slug: str, k: dict) -> None:
    """Screenshot als Hauptbild vormerken; --nach-deploy setzt ihn, sobald die Datei live erreichbar ist."""
    if TROCKEN:
        return
    liste = json_lesen(pfad_umstellen(), {})
    liste[f"{ort_id}:titel-lokal"] = {"ort_id": ort_id, "slug": slug, "rolle": "titel-lokal", "pfad": k["bild_url"],
                                      "nachweis": k.get("nachweis") or NACHWEIS_STREETVIEW}
    json_schreiben(pfad_umstellen(), liste)


def ort_speichern(client, ort_id: str, wahl: dict, kandidaten: list[dict]) -> str:
    """Ein Spielplatz: Bilder, Ausschnitt, Ausstattung, Alter, Typ in EINEM Update. Gibt einen Hinweis zurück."""
    ort = ort_lesen(client, ort_id)
    vorher = stand(ort)
    extras = json.loads(json.dumps(ort.get("extras") or {}))
    aenderung: dict = {}
    hinweise: list[str] = []

    # Hauptbild – ein eigener Link geht vor
    h = "link" if wahl.get("hl") else wahl.get("h", "heute")
    haupt_name = (extras.get("google_foto") or {}).get("name") or ort.get("bild_url")

    def hauptbild_setzen(bild_url, nachweis, google_foto=None, link=None) -> None:
        extras["foto_manuell"] = date.today().isoformat()
        extras["foto_version"] = int(extras.get("foto_version") or 0) + 1
        for feld, wert in (("google_foto", google_foto), ("bild_link", link)):
            if wert:
                extras[feld] = wert
            else:
                extras.pop(feld, None)
        aenderung["bild_url"], aenderung["bild_attribution"] = bild_url, nachweis or None

    if h != "heute":
        vormerkungen_loeschen(ort_id, ("titel-lokal",))   # ein noch wartender Screenshot gilt nicht mehr
        if h == "keins":
            hauptbild_setzen(None, None)
            vormerkungen_loeschen(ort_id, ("titel",))
            haupt_name = None
        elif h == "link":
            b = link_bild(wahl["hl"])
            hauptbild_setzen(b["bild_url"], b["nachweis"], link=b["link"])
            hinweise.append(kopie_ablegen(ort_id, ort["slug"], "titel", b["bild_url"]))
            haupt_name = b["bild_url"]
        else:
            if not isinstance(h, int) or not 0 <= h < len(kandidaten):
                raise ValueError("unbekanntes Bild")
            k = kandidaten[h]
            if k.get("eigen") and not lokal_live(k["bild_url"]):
                # Eingefügter Screenshot: die Datei kommt erst mit dem nächsten Deploy auf die Website. Bis dahin
                # bleibt das heutige Hauptbild; --nach-deploy setzt den Screenshot dann (keine kaputte Bildadresse).
                titel_lokal_vormerken(ort_id, ort["slug"], k)
                hinweise.append("Hauptbild (Screenshot) wird nach dem nächsten Deploy gesetzt")
            elif k.get("eigen"):
                hauptbild_setzen(k["bild_url"], k.get("nachweis"))
                vormerkungen_loeschen(ort_id, ("titel",))
            else:
                b = google_bild(k)
                hauptbild_setzen(None, b["nachweis"], google_foto=b["google_foto"])
                vormerkungen_loeschen(ort_id, ("titel",))
            haupt_name = k["name"]

    # Bildausschnitt (nur gesendet, wenn geändert)
    if "f" in wahl:
        fokus = fokus_pruefen(wahl["f"])
        if fokus is None:
            extras.pop("bild_fokus", None)
        else:
            extras["bild_fokus"] = fokus

    # Weitere Bilder (nur gesendet, wenn geändert); eigene Bilder je Adresse vorgemerkt (Rolle w-<Kurzzeichen>)
    if "w" in wahl:
        bisher = extras.get("bilder_weitere") or []
        weitere = weitere_bauen(wahl["w"], kandidaten, haupt_name, bisher)
        alte_urls = {b.get("bild_url") for b in bisher if b.get("art") == "eigen"}
        neue_urls = {b.get("bild_url") for b in weitere if b.get("art") == "eigen"}
        vormerkungen_loeschen(ort_id, tuple(weitere_rolle(u) for u in alte_urls - neue_urls if u))
        for b in weitere:   # fremde Links als eigene Datei sichern; Screenshots liegen schon als eigene Datei vor
            if b["art"] == "eigen" and b["bild_url"].startswith("https://") and b["bild_url"] not in alte_urls:
                hinweise.append(kopie_ablegen(ort_id, ort["slug"], weitere_rolle(b["bild_url"]), b["bild_url"]))
        if weitere:
            extras["bilder_weitere"] = weitere
        else:
            extras.pop("bilder_weitere", None)

    # Ausstattung, Extras, Alter, Typ
    if any(k in wahl for k in ("a", "x", "alter", "typ")):
        extras["spielplatz"] = spielplatz_aendern(extras.get("spielplatz") or {}, wahl)

    aenderung["extras"] = extras
    nachher = stand({**ort, **aenderung})
    if nachher == vorher:
        return "; ".join(h for h in hinweise if h and h != "Trockenlauf")
    if TROCKEN:
        unterschied = {f: nachher[f] for f in nachher if nachher[f] != vorher.get(f)}
        logger.info("TROCKEN %s: %s", ort["slug"], json.dumps(unterschied, ensure_ascii=False)[:900])
        return "Trockenlauf"
    client.table("orte").update(aenderung).eq("id", ort_id).execute()
    protokollieren({"ort_id": ort_id, "slug": ort["slug"], "aktion": "speichern", "wahl": wahl, "vorher": vorher, "nachher": nachher})
    return "; ".join(h for h in hinweise if h and h != "Trockenlauf")


def wahl_lesen(roh: dict) -> dict:
    """Eingaben der Seite prüfen und in die Form für ort_speichern bringen. Felder fehlen, wenn nicht geändert."""
    wahl: dict = {}
    h = roh.get("h")
    wahl["h"] = h if h in ("heute", "keins") else int(h) if isinstance(h, (int, str)) and str(h).isdigit() else "heute"
    if str(roh.get("hl") or "").strip():
        wahl["hl"] = str(roh["hl"]).strip()
    if "f" in roh:
        wahl["f"] = fokus_pruefen(roh["f"])
    if isinstance(roh.get("w"), list):
        wahl["w"] = [int(w) if isinstance(w, (int, str)) and str(w).isdigit() else {"link": str(w.get("link") or "").strip()}
                     for w in roh["w"] if isinstance(w, (int, str, dict))][:8]
    for feld in ("a", "x"):
        if isinstance(roh.get(feld), dict) and roh[feld]:
            wahl[feld] = {str(k): str(v) for k, v in roh[feld].items()}
    if "alter" in roh:
        wahl["alter"] = str(roh["alter"] or "")
    if roh.get("typ"):
        wahl["typ"] = str(roh["typ"])
    return wahl


def foto_merkmal(g: dict) -> tuple:
    """Woran ein Google-Foto trotz neuem Namen erkennbar ist: Urheber und Bildgröße."""
    return ((g.get("autor") or "").strip(), g.get("breite"), g.get("hoehe"))


BILD_GLEICH = 12.0      # mittlere Grauwert-Abweichung (0–255) auf 16×16, bis zu der zwei Bilder als gleich gelten
BILD_ABSTAND = 8.0      # so viel klarer muss der beste Treffer sein als der zweitbeste


def bild_abstand(a: bytes, b: bytes) -> float:
    """Grober Bildvergleich: beide Bilder auf 16×16 Graustufen, mittlere Abweichung je Pixel (0 = gleich)."""
    import io
    from PIL import Image
    werte = []
    for daten in (a, b):
        with Image.open(io.BytesIO(daten)) as bild:
            werte.append(list(bild.convert("L").resize((16, 16)).getdata()))
    return sum(abs(x - y) for x, y in zip(*werte)) / 256


def bild_waehlen(referenz: bytes, kandidaten: list[tuple[str, bytes]]) -> str | None:
    """Name des Kandidaten, der dem Referenzbild klar am ähnlichsten ist, sonst None."""
    abstaende = []
    for name, daten in kandidaten:
        try:
            abstaende.append((bild_abstand(referenz, daten), name))
        except Exception:  # noqa: BLE001 – unlesbare Vorschau zählt nicht
            continue
    abstaende.sort()
    if not abstaende or abstaende[0][0] > BILD_GLEICH:
        return None
    if len(abstaende) > 1 and abstaende[1][0] - abstaende[0][0] < BILD_ABSTAND:
        return None
    return abstaende[0][1]


def vorschau_bytes(k: dict) -> bytes | None:
    datei = DATEN / k["vorschau"] if k.get("vorschau") else None
    return datei.read_bytes() if datei and datei.is_file() else None


def neuer_name(alt: dict, frisch: list[dict], referenz: bytes | None = None) -> str | None:
    """Neuer Google-Fotoname zu einem gespeicherten Foto: frisch geladene Fotos mit gleichem Urheber und gleicher Größe;
    bei mehreren entscheidet der Bildvergleich mit `referenz` (heutiges Bild der Website). Sonst None (neu wählen)."""
    if not alt.get("name"):
        return None
    merkmal = foto_merkmal(alt)
    if not merkmal[0] or not merkmal[1]:
        return None
    treffer = [k for k in frisch if foto_merkmal(k) == merkmal]
    if len(treffer) == 1:
        return treffer[0]["name"]
    if len(treffer) > 1 and referenz:
        return bild_waehlen(referenz, [(k["name"], b) for k in treffer if (b := vorschau_bytes(k))])
    return None


def namen_erneuern_ort(ort: dict, frisch: list[dict], gueltig: set | None = None,
                       haupt_bild: bytes | None = None) -> tuple[dict | None, dict]:
    """Abgelaufene Google-Fotonamen (Hauptbild, weitere Bilder) eines Platzes erneuern. `gueltig`: Namen, die Google
    nachweislich noch ausliefert (z. B. geladene Bestand-Vorschau); `haupt_bild`: heutiges Hauptbild der Website für den
    Bildvergleich. Gibt (neue extras oder None, Zähler) zurück."""
    x = json.loads(json.dumps(ort.get("extras") or {}))
    namen = {k["name"] for k in frisch} | set(gueltig or ())
    zahl = {"erneuert": 0, "gueltig": 0, "fehlt": 0}
    fotos = []
    if x.get("google_foto") and not ort.get("bild_url"):
        fotos.append((x["google_foto"], haupt_bild))
    fotos += [(b["google_foto"], None) for b in x.get("bilder_weitere") or [] if b.get("art") == "google" and b.get("google_foto")]
    for g, referenz in fotos:
        if g.get("name") in namen:
            zahl["gueltig"] += 1
            continue
        neu = neuer_name(g, frisch, referenz)
        if neu:
            g["name"] = neu
            zahl["erneuert"] += 1
        else:
            zahl["fehlt"] += 1
    if not zahl["erneuert"]:
        return None, zahl
    x["foto_version"] = int(x.get("foto_version") or 0) + 1
    return x, zahl


def website_hauptbild(ort: dict, frisch: list[dict]) -> bytes | None:
    """Heutiges Hauptbild von der eigenen Website (kostenlos; zeigt oft noch die zwischengespeicherte Google-Adresse) –
    nur geholt, wenn der Bildvergleich gebraucht wird (abgelaufener Name, mehrere gleich große Fotos desselben Urhebers)."""
    g = (ort.get("extras") or {}).get("google_foto") or {}
    if ort.get("bild_url") or not g.get("name") or any(k["name"] == g["name"] for k in frisch):
        return None
    if sum(1 for k in frisch if foto_merkmal(k) == foto_merkmal(g)) < 2:
        return None
    try:
        r = httpx.get(f"https://diesdas.events/ort-foto/{ort['slug']}", timeout=30, follow_redirects=True)
        time.sleep(1)
    except Exception as f:  # noqa: BLE001
        logger.warning("%s: heutiges Hauptbild nicht ladbar (%s)", ort["slug"], type(f).__name__)
        return None
    return r.content if r.status_code == 200 and r.headers.get("content-type", "").startswith("image/") else None


def namen_erneuern() -> int:
    """Gespeicherte Google-Fotonamen aller Plätze auf die frisch geladenen umstellen (Google lässt Namen ablaufen; die
    Website zeigt dann kein Bild). Braucht vorher --google-alle. Mit --trocken nur zählen."""
    nachgeladen = json_lesen(pfad_nachgeladen(), {})
    client, summe, fehlen = db(), {"erneuert": 0, "gueltig": 0, "fehlt": 0}, []
    for o in orte_laden(frisch=True):
        if o["id"] not in nachgeladen:
            continue
        gueltig = {k["name"] for k in bestand_kandidaten(o) if bestand_datei(o["id"], k["name"]).is_file()}
        extras, zahl = namen_erneuern_ort(o, nachgeladen[o["id"]], gueltig, website_hauptbild(o, nachgeladen[o["id"]]))
        for k in summe:
            summe[k] += zahl[k]
        if zahl["fehlt"]:
            fehlen.append(f"{o['slug']} ({zahl['fehlt']})")
        if extras is None or TROCKEN:
            continue
        vorher = stand(o)
        client.table("orte").update({"extras": extras}).eq("id", o["id"]).execute()
        protokollieren({"ort_id": o["id"], "slug": o["slug"], "aktion": "namen", "vorher": vorher, "nachher": stand({**o, "extras": extras})})
    logger.info("Google-Fotonamen%s: %d erneuert, %d noch gültig, %d ohne Zuordnung", " (TROCKEN)" if TROCKEN else "",
                summe["erneuert"], summe["gueltig"], summe["fehlt"])
    if fehlen:
        logger.info("Ohne Zuordnung (Bild auf der Pflegeseite neu wählen): %s", ", ".join(fehlen))
    return 0


PFLEGE_START = "2026-12-02"   # erster Tag der Pflegeseite


def haken_aus_db(orte: list[dict]) -> dict[str, dict]:
    """„✓ gespeichert“ aus der Datenbank ableiten (auswahl.json ging am 08.12.2026 verloren): Plätze mit Spuren der
    Pflegeseite – Beleg „Pflegeseite …“, Alter/Typ von Hand, weitere Bilder oder Hauptbild von Hand ab PFLEGE_START."""
    ergebnis = {}
    for o in orte:
        x = o.get("extras") or {}
        sp = x.get("spielplatz") or {}
        daten = []
        if (x.get("foto_manuell") or "") >= PFLEGE_START:
            daten.append(x["foto_manuell"])
        eintraege = [*(sp.get("ausstattung") or {}).values(), *(sp.get("extras") or {}).values(), sp.get("alter") or {}]
        for ein in eintraege:
            if isinstance(ein, dict) and str(ein.get("beleg") or "").startswith("Pflegeseite"):
                daten.append(ein.get("stand") or "")
                m = re.search(r"(\d{2})\.(\d{2})\.(\d{4})", ein["beleg"])
                if m:
                    daten.append(f"{m[3]}-{m[2]}-{m[1]}")
        spur = bool(daten) or bool(x.get("bilder_weitere")) or any(f in (sp.get("redaktion") or []) for f in REDAKTION_EIGENE)
        if spur:
            tag = max((d for d in daten if d), default="")
            ergebnis[o["id"]] = {"zeit": (f"{tag[8:10]}.{tag[5:7]}." if tag else "früher") + " (aus DB)"}
    return ergebnis


def haken_wiederherstellen() -> int:
    """Haken aus der Datenbank in auswahl.json ergänzen (vorhandene bleiben)."""
    auswahl = json_lesen(pfad_auswahl(), {})
    neu = {k: v for k, v in haken_aus_db(orte_laden(frisch=True)).items() if k not in auswahl}
    logger.info("Haken aus der Datenbank: %d neu, %d schon vorhanden", len(neu), len(auswahl))
    if neu and not TROCKEN:
        json_schreiben(pfad_auswahl(), {**auswahl, **neu})
    return 0


def speichern(daten: dict) -> dict:
    orte = {o["id"]: o for o in orte_laden()}
    kand = kandidaten_laden()
    auswahl = json_lesen(pfad_auswahl(), {})
    client = db()
    gespeichert, fehler, hinweise = 0, [], []
    for ort_id, roh in daten.items():
        o = orte.get(ort_id)
        if not o or not isinstance(roh, dict):
            continue
        try:
            wahl = wahl_lesen(roh)
            hinweis = ort_speichern(client, ort_id, wahl, kandidaten_fuer(o, kand))
            if hinweis:
                hinweise.append(f"{o['name']}: {hinweis}")
            gespeichert += 1
        except Exception as f:  # noqa: BLE001 – Fehler je Platz melden, Rest weiter speichern
            logger.warning("%s: %s", o["name"], f)
            fehler.append(f"{o['name']} ({f})")
            continue
        if not TROCKEN:
            auswahl[ort_id] = {"zeit": datetime.now().strftime("%d.%m. %H:%M")}
            json_schreiben(pfad_auswahl(), auswahl)
    if gespeichert and not TROCKEN:
        orte_laden(frisch=True)
    meldung = f"{gespeichert} Spielplätze gespeichert" + (" (Trockenlauf, nichts geschrieben)" if TROCKEN else "") + \
              (f" · {'; '.join(hinweise)}" if hinweise else "") + (f" · Fehler: {'; '.join(fehler)}" if fehler else "")
    logger.info(meldung)
    return {"meldung": meldung}


def nach_deploy() -> int:
    """Eigene Bilder (Haupt- und weitere Bilder) auf die eigene Datei umstellen – nur wenn sie live erreichbar ist."""
    client, liste = db(), json_lesen(pfad_umstellen(), {})
    fertig = 0
    for schluessel, v in list(liste.items()):
        try:
            r = httpx.head(f"https://diesdas.events{v['pfad']}", timeout=20, follow_redirects=True)
        except Exception as f:
            logger.warning("%s: Prüfung fehlgeschlagen (%s)", v["slug"], type(f).__name__)
            continue
        if r.status_code != 200:
            logger.warning("%s: %s ist live noch nicht da (HTTP %s) – erst deployen", v["slug"], v["pfad"], r.status_code)
            continue
        ort = ort_lesen(client, v["ort_id"])
        extras = dict(ort.get("extras") or {})
        if v["rolle"] == "titel-lokal":   # vorgemerkter Screenshot wird jetzt Hauptbild
            for f in ("google_foto", "bild_link"):
                extras.pop(f, None)
            extras["foto_manuell"] = date.today().isoformat()
            extras["foto_version"] = int(extras.get("foto_version") or 0) + 1
            aenderung = {"bild_url": v["pfad"], "bild_attribution": v.get("nachweis") or NACHWEIS_STREETVIEW, "extras": extras}
            vorher = stand(ort)
            client.table("orte").update(aenderung).eq("id", v["ort_id"]).execute()
            protokollieren({"ort_id": v["ort_id"], "slug": v["slug"], "aktion": "speichern", "wahl": {"titel_lokal": v["pfad"]},
                            "vorher": vorher, "nachher": stand({**ort, **aenderung})})
            liste.pop(schluessel)
            fertig += 1
            continue
        if v["rolle"] == "titel":
            if ort.get("bild_url") != v["quelle_url"]:
                liste.pop(schluessel)
                continue
            extras["foto_version"] = int(extras.get("foto_version") or 0) + 1
            aenderung = {"bild_url": v["pfad"], "extras": extras}
        else:
            weitere = [dict(b) for b in (extras.get("bilder_weitere") or [])]
            treffer = next((b for b in weitere if b.get("bild_url") == v["quelle_url"]), None)
            if not treffer:
                liste.pop(schluessel)
                continue
            treffer["bild_url"] = v["pfad"]
            extras["bilder_weitere"] = weitere
            aenderung = {"extras": extras}
        client.table("orte").update(aenderung).eq("id", v["ort_id"]).execute()
        protokollieren({"ort_id": v["ort_id"], "slug": v["slug"], "aktion": "umstellen",
                        "vorher": {"rolle": v["rolle"], "url": v["quelle_url"]}, "nachher": {"url": v["pfad"]}})
        liste.pop(schluessel)
        fertig += 1
    json_schreiben(pfad_umstellen(), liste)
    logger.info("Umgestellt: %d, offen: %d", fertig, len(liste))
    return 0


def zurueck(slug: str) -> int:
    """Platz auf den Stand vor der ersten Änderung dieser Runde zurücksetzen (Bilder, Ausschnitt, Ausstattung, Alter, Typ)."""
    alt = erster_stand(slug)
    if not alt:
        logger.error("Keine Änderung für %s im Protokoll", slug)
        return 1
    client = db()
    zeile = client.table("orte").select("id, slug, typ, bild_url, bild_attribution, extras").eq("slug", slug).execute().data
    if not zeile or zeile[0].get("typ") != "spielplatz":
        logger.error("Spielplatz %s nicht gefunden", slug)
        return 1
    ort = zeile[0]
    if TROCKEN:
        logger.info("TROCKEN %s: würde zurücksetzen auf %s", slug, json.dumps(alt, ensure_ascii=False)[:600])
        return 0
    client.table("orte").update(stand_anwenden(ort, alt)).eq("id", ort["id"]).execute()
    vormerkungen_loeschen(ort["id"])
    auswahl = json_lesen(pfad_auswahl(), {})
    if auswahl.pop(ort["id"], None):
        json_schreiben(pfad_auswahl(), auswahl)
    protokollieren({"ort_id": ort["id"], "slug": slug, "aktion": "zurueck", "vorher": stand(ort), "nachher": alt})
    logger.info("%s: zurückgesetzt", slug)
    return 0


# ── Seite ─────────────────────────────────────────────────────────────────────

def e(text) -> str:
    return html.escape(str(text or ""), quote=True)


def kachel(ort_id: str, i: int, k: dict, weitere_nr: int | None) -> str:
    bild = f"/eigen/{k['datei']}" if k.get("eigen") else f"/daten/{k['vorschau']}" if k.get("vorschau") else ""
    fmt = "quer" if (k.get("breite") or 0) >= (k.get("hoehe") or 1) * 1.1 else "hoch/quadrat"
    if k.get("eigen"):
        fmt += " · Screenshot"
    if k.get("bestand"):
        fmt += " · schon gespeichert"
    nr = str(weitere_nr) if weitere_nr else ""
    bild_html = f'<img loading="lazy" src="{e(bild)}" alt="">' if bild else '<div class="leer">keine Vorschau</div>'
    knopf_text = f"Weiteres {nr}" if nr else "+ Weiteres"
    return (f'<div class="kachel{" an-w" if weitere_nr else ""}" data-i="{i}" data-bild="{e(bild)}">{bild_html}'
            f'<span class="unter">{e(k.get("autor") or "Google")} · {fmt}</span>'
            f'<span class="knoepfe"><label class="w h"><input type="radio" name="h-{ort_id}" value="{i}">Hauptbild</label>'
            f'<button type="button" class="w wk" data-nr="{nr}">{knopf_text}</button></span></div>')


def wahlknopf(name: str, wert: str, aktuell: str, text: str) -> str:
    return f'<label class="seg"><input type="radio" name="{e(name)}" value="{e(wert)}"{" checked" if wert == aktuell else ""}>{e(text)}</label>'


def merkmal_zeile(ort_id: str, gruppe: str, schluessel: str, label: str, eintrag: dict | None, werte: tuple) -> str:
    aktuell = (eintrag or {}).get("wert") or ""
    aktuell = aktuell if aktuell in werte else ""
    quelle = QUELLE_TEXT.get((eintrag or {}).get("quelle") or "", (eintrag or {}).get("quelle") or "")
    knoepfe = "".join(wahlknopf(f"{gruppe}-{schluessel}-{ort_id}", w, aktuell, w) for w in werte) + wahlknopf(f"{gruppe}-{schluessel}-{ort_id}", "", aktuell, "–")
    return (f'<div class="mz" data-gruppe="{gruppe}" data-k="{schluessel}" data-alt="{e(aktuell)}"><span class="ml">{e(label)}'
            f'{f" <small>{e(quelle)}</small>" if quelle and aktuell else ""}</span><span class="segs">{knoepfe}</span></div>')


def fokus_lage(fokus: str | None) -> str:
    if fokus == "oben":
        return "center top"
    if fokus == "unten":
        return "center bottom"
    if fokus and fokus.endswith("%"):
        return f"center {fokus}"
    return "center center"


def abschnitt(o: dict, kand: list[dict], gespeichert: dict | None, vorgemerkt: dict | None = None) -> str:
    wartet = (f'<p class="lauf">Wartet auf den Deploy: Screenshot <code>{e(vorgemerkt["pfad"])}</code> wird Hauptbild, '
              f'sobald er live ist (python -m scraper.spielplaetze.pflege --nach-deploy).</p>' if vorgemerkt else "")
    x = o.get("extras") or {}
    sp = x.get("spielplatz") or {}
    oid = o["id"]
    haupt_name = (x.get("google_foto") or {}).get("name")
    weitere = x.get("bilder_weitere") or []
    weitere_namen = [((b.get("google_foto") or {}).get("name") or b.get("bild_url")) for b in weitere]
    weitere_idx = sorted([i for i, k in enumerate(kand) if k["name"] in weitere_namen], key=lambda i: weitere_namen.index(kand[i]["name"]))
    kacheln = [kachel(oid, i, k, weitere_idx.index(i) + 1 if i in weitere_idx else None) for i, k in enumerate(kand)]
    weitere_links = [b.get("bild_url") for b in weitere if b.get("art") == "eigen" and b.get("bild_url")]
    links_hinweis = (f'<span class="muted wlinks-info">dazu {len(weitere_links)} eigene{"r" if len(weitere_links) == 1 else ""} Bildlink(s) '
                     f'<button type="button" class="wlinks-weg">entfernen</button></span>' if weitere_links else "")
    aktuell_txt = (f"eigenes Bild ({e(o.get('bild_attribution'))})" if o.get("bild_url") else
                   f"Google-Foto von {e(o.get('bild_attribution') or (x.get('google_foto') or {}).get('autor'))}" if haupt_name else "kein Bild (Symbol)")
    heute_kachel = (f'<div class="kachel an-h heute" data-i="heute" data-bild="/heute/{e(o["slug"])}"><img loading=lazy src="/heute/{e(o["slug"])}" alt="">'
                    f'<span class="unter">Heutiges Hauptbild</span><span class="knoepfe"><label class="w h"><input type="radio" name="h-{oid}" value="heute" checked>behalten</label></span></div>'
                    if hat_bild(o) else
                    f'<div class="kachel an-h heute" data-i="heute" data-bild=""><div class="leer">kein Bild</div><span class="knoepfe"><label class="w h"><input type="radio" name="h-{oid}" value="heute" checked>so lassen</label></span></div>')
    keins = (f'<label class="kein"><input type="radio" name="h-{oid}" value="keins">Kein Hauptbild</label>' if hat_bild(o) else "")
    place_id = ((sp.get("google") or {}).get("place_id"))
    google_knopf = (f'<button type="button" class="google">Google-Fotos laden</button> <span class="muted google-info">'
                    f'kostet höchstens etwa 0,09 $ je Platz</span>' if place_id else '<span class="muted">Kein Google-Eintrag – nur eigene Bildlinks.</span>')
    fokus = x.get("bild_fokus") or ""
    alter = (sp.get("alter") or {})
    alter_hand = "alter" in (sp.get("redaktion") or [])
    alter_text = dict(ALTER).get(alter.get("wert"), "–") + (" (vermutlich)" if alter.get("art") == "vermutlich" else "")
    alter_opt = f'<option value="">automatisch (jetzt: {e(alter_text)})</option>' + "".join(
        f'<option value="{w}"{" selected" if alter_hand and alter.get("wert") == w else ""}>{t}</option>' for w, t in ALTER)
    typ = sp.get("typ") or "kinder"
    typ_opt = "".join(f'<option value="{w}"{" selected" if typ == w else ""}>{t}</option>' for w, t in TYPEN)
    geraete = "".join(merkmal_zeile(oid, "a", k, t, (sp.get("ausstattung") or {}).get(k), GERAET_WERTE) for k, t in GERAETE)
    neben = "".join(merkmal_zeile(oid, "a", k, t, (sp.get("ausstattung") or {}).get(k), GERAET_WERTE) for k, t in NEBENGERAETE)
    extras_html = "".join(merkmal_zeile(oid, "x", k, t, (sp.get("extras") or {}).get(k), EXTRA_WERTE) for k, t in EXTRAS)
    status = ("" if o.get("aktiv") else ' <span class="rot aus">nicht sichtbar</span>') + \
             (f' <span class="ok">✓ gespeichert {e(gespeichert.get("zeit"))}</span>' if gespeichert else "")
    return f"""<section data-id="{oid}" data-fokus="{e(fokus)}" data-weitere="{e(json.dumps(weitere_idx))}" data-wlinks="{e(json.dumps(weitere_links))}">
<h2>{e(o['name'])} <small>{e(o.get('stadtteil'))}</small>{status}
 <a class="live" href="https://diesdas.events/guides/spielplaetze/{e(o['slug'])}" target="_blank" rel="noopener">Seite ↗</a>
 <button type="button" class="passt">Auswahl passt</button></h2>
<p class="muted">Heute: {aktuell_txt}{f" · {len(weitere)} weitere Bilder" if weitere else ""} · Ausschnitt: {e(fokus or "Mitte")}</p>
<div class="oben">
 <div class="fokus-box"><div class="fokus-rahmen"><img class="fokus-bild" src="" alt="" style="object-position:{fokus_lage(fokus or None)}"><span class="fokus-leer">kein Bild</span></div>
  <div class="muted">Ins Bild klicken = sichtbare Höhe setzen · <button type="button" class="mitte">Mitte</button> <span class="fokus-wert">{e(fokus or "Mitte")}</span></div></div>
 <div class="daten">
  <div class="zeile">Typ <select class="typ-wahl" data-alt="{e(typ)}">{typ_opt}</select>
   Alter <select class="alter-wahl" data-alt="{e(alter.get('wert') if alter_hand else '')}">{alter_opt}</select></div>
  <div class="gruppe"><b>Geräte</b>{geraete}</div>
  <details><summary>Weitere Geräte</summary><div class="gruppe">{neben}</div></details>
  <div class="gruppe"><b>Extras</b>{extras_html}</div>
 </div>
</div>
<div class="kacheln">{heute_kachel}{"".join(kacheln)}</div>
<div class="zeile2">{keins} {google_knopf} {links_hinweis}</div>
<div class="einfuegen" tabindex="0" title="Hier klicken, dann Strg+V">
 <b>Screenshot einfügen:</b> hier klicken, dann <kbd>Strg</kbd>+<kbd>V</kbd> (z. B. aus Google Street View)
 · Nachweis <input class="ef-nachweis" value="{e(NACHWEIS_STREETVIEW)}" size="20"> <span class="ef-info muted"></span></div>
{wartet}
<div class="links"><label class="link">Eigener Bildlink als <b>Hauptbild</b> (https://…)<input class="link-h" type="url" placeholder="https://…"><img class="vor" src="" alt=""></label>
<label class="link">Eigener Bildlink als <b>weiteres Bild</b> (https://…)<input class="link-w" type="url" placeholder="https://…"><img class="vor" src="" alt=""></label></div>
</section>"""


def bild_abgelaufen(o: dict, kand: dict) -> bool:
    """Hauptbild ist ein Google-Foto, dessen Name unter den frisch geladenen Fotos fehlt (Google hat ihn ablaufen lassen,
    --namen-erneuern fand keine eindeutige Zuordnung). Nur bei Plätzen, deren Fotos schon geladen sind."""
    g = (o.get("extras") or {}).get("google_foto") or {}
    liste = kand.get(o["id"]) or []
    return (bool(o.get("aktiv") and g.get("name") and not o.get("bild_url") and any(k.get("nachgeladen") for k in liste))
            and not any(k["name"] == g["name"] for k in liste))


def liste_fuer(reiter: str, orte: list[dict], auswahl: dict, suche: str, kand: dict | None = None) -> list[dict]:
    if reiter == "abgelaufen":
        liste = [o for o in orte if bild_abgelaufen(o, kand or {})]
    elif reiter == "sichtbar":
        liste = [o for o in orte if o.get("aktiv")]
    elif reiter == "offen":
        liste = [o for o in orte if o.get("aktiv") and o["id"] not in auswahl]
    elif reiter == "ohne_bild":
        liste = [o for o in orte if o.get("aktiv") and not hat_bild(o)]
    else:
        liste = [o for o in orte if not o.get("aktiv")]
    if suche:
        s = suche.lower()
        liste = [o for o in liste if s in (o.get("name") or "").lower() or s in (o.get("stadtteil") or "").lower()]
    return liste


def seite(reiter: str, nr: int, suche: str) -> str:
    orte = orte_laden()
    auswahl = json_lesen(pfad_auswahl(), {})
    kand = kandidaten_laden()
    reiter_html = []
    for wert, name in REITER:
        n = len(liste_fuer(wert, orte, auswahl, "", kand))
        reiter_html.append(f'<a class="{"aktiv" if wert == reiter else ""}" href="/?{urlencode({"reiter": wert})}">{name} <span>{n}</span></a>')
    liste = liste_fuer(reiter, orte, auswahl, suche, kand)
    seiten = max(1, math.ceil(len(liste) / JE_SEITE))
    nr = max(1, min(nr, seiten))
    teil = liste[(nr - 1) * JE_SEITE: nr * JE_SEITE]

    def seitenlinks() -> str:
        links = []
        for s in range(1, seiten + 1):
            stueck = liste[(s - 1) * JE_SEITE: s * JE_SEITE]
            fertig = sum(1 for o in stueck if o["id"] in auswahl)
            klasse = "aktiv" if s == nr else ("voll" if fertig == len(stueck) and stueck else "")
            q = {"reiter": reiter, "seite": s, **({"suche": suche} if suche else {})}
            links.append(f'<a class="{klasse}" href="/?{urlencode(q)}">{s}<small>{fertig}/{len(stueck)}</small></a>')
        return f'<nav class="seiten">Seite {nr} von {seiten}: {"".join(links)}</nav>'

    vorgemerkt = json_lesen(pfad_umstellen(), {})
    inhalt = "".join(abschnitt(o, kandidaten_fuer(o, kand), auswahl.get(o["id"]), vorgemerkt.get(f"{o['id']}:titel-lokal"))
                     for o in teil) or "<p>Hier ist nichts (mehr) offen.</p>"
    trocken = '<p class="lauf">TROCKENLAUF – es wird nichts gespeichert, nur im Terminal protokolliert.</p>' if TROCKEN else ""
    name_reiter = dict(REITER)[reiter]
    return f"""<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Spielplätze · {name_reiter} · Seite {nr}</title><style>
body{{font-family:system-ui,sans-serif;margin:0 auto;max-width:1320px;padding:0 16px 90px;background:#fafaf7;color:#1d1d1b}}
.kopf{{position:sticky;top:0;z-index:5;background:#fafaf7;padding:10px 0 8px;border-bottom:1px solid #e2e2dc}}
.reiter{{display:flex;gap:6px;flex-wrap:wrap;align-items:center}} .reiter a{{padding:7px 12px;border-radius:999px;border:1px solid #ccc;text-decoration:none;color:#1d1d1b;font-weight:600}}
.reiter a.aktiv{{background:#1d1d1b;color:#fff;border-color:#1d1d1b}} .reiter span{{font-weight:400;font-size:12px;opacity:.75}}
.reiter form{{margin-left:auto}} .reiter input{{padding:6px 10px;border:1px solid #bbb;border-radius:999px}}
.seiten{{margin-top:8px;font-size:13px;display:flex;gap:4px;flex-wrap:wrap;align-items:center}}
.seiten a{{padding:3px 8px;border:1px solid #ddd;border-radius:6px;text-decoration:none;color:#1d1d1b}} .seiten a.aktiv{{background:#c9a227;border-color:#c9a227;font-weight:700}}
.seiten a.voll{{background:#e3f1e7}} .seiten small{{display:block;font-size:10px;color:#666}}
h1{{font-size:20px;margin:8px 0}} h2{{font-size:17px;margin:26px 0 4px;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}} small{{font-weight:400;color:#666}}
.muted{{color:#555;font-size:13px}} .rot{{color:#b3261e}} .aus{{font-size:12px;font-weight:600}} .ok{{font-size:12px;color:#1b7f3b;font-weight:600}}
.lauf{{background:#fff4d6;border:1px solid #e6c65c;border-radius:8px;padding:8px 12px;font-size:14px}} .hinweis{{background:#eef6e8;border-left:3px solid #5a8f3c;padding:6px 10px;border-radius:4px;font-size:14px}}
.live{{font-size:12px;font-weight:400}} section{{border-bottom:1px solid #e2e2dc;padding-bottom:16px}}
.oben{{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin:8px 0 12px}} @media (max-width:900px){{.oben{{grid-template-columns:1fr}}}}
.fokus-rahmen{{position:relative;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#e7e7e1;cursor:crosshair}}
.fokus-bild{{width:100%;height:100%;object-fit:cover;display:block}} .fokus-bild[src=""]{{display:none}}
.fokus-leer{{position:absolute;inset:0;display:none;align-items:center;justify-content:center;color:#777}} .fokus-rahmen.leer .fokus-leer{{display:flex}}
.mitte{{font-size:12px;border:1px solid #bbb;background:#fff;border-radius:6px;padding:2px 8px;cursor:pointer}} .fokus-wert{{font-weight:600}}
.daten{{font-size:13px}} .zeile{{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:8px}} .zeile select{{font-size:13px;padding:3px 6px}}
select.geaendert{{background:#fff4d6;border-color:#e6c65c;font-weight:700}}
.gruppe{{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:3px 12px;margin:4px 0 8px}} .gruppe b{{grid-column:1/-1}}
.mz{{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:2px 0}} .mz.geaendert .ml{{font-weight:700}}
.ml small{{font-size:10px}} .segs{{display:flex}} .seg{{font-size:12px;border:1px solid #bbb;padding:2px 7px;cursor:pointer;user-select:none;margin-left:-1px;background:#fff}}
.seg:first-child{{border-radius:6px 0 0 6px}} .seg:last-child{{border-radius:0 6px 6px 0}} .seg input{{position:absolute;opacity:0;pointer-events:none}}
.seg:has(input[value=ja]:checked){{background:#2e7d32;color:#fff;border-color:#2e7d32}} .seg:has(input[value=teilweise]:checked){{background:#c9a227;border-color:#c9a227}}
.seg:has(input[value=nein]:checked){{background:#b3261e;color:#fff;border-color:#b3261e}} .seg:has(input[value=""]:checked){{background:#ddd}}
details summary{{cursor:pointer;font-weight:600;margin:4px 0}}
.kacheln{{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:10px}}
.kachel{{border-radius:10px;padding:4px;border:3px solid transparent;background:#fff;position:relative}}
.kachel.an-h{{border-color:#c9a227}} .kachel.an-w{{border-color:#2f6fd6}} .kachel.an-h.an-w{{border-color:#c9a227 #2f6fd6 #2f6fd6 #c9a227}}
.kachel img,.kachel .leer{{width:100%;aspect-ratio:16/10;object-fit:cover;border-radius:7px;display:flex;align-items:center;justify-content:center;background:#ddd;color:#777;font-size:12px}}
.unter{{display:block;font-size:12px;color:#555;padding:4px 2px}} .knoepfe{{display:flex;gap:6px}}
.w,.kein{{font-size:12px;border:1px solid #bbb;border-radius:6px;padding:3px 8px;cursor:pointer;user-select:none;background:#fff}}
.w input,.kein input{{position:absolute;opacity:0;pointer-events:none}}
.w.h:has(input:checked){{background:#c9a227;border-color:#c9a227;font-weight:700}} .wk[data-nr]:not([data-nr=""]){{background:#2f6fd6;border-color:#2f6fd6;color:#fff;font-weight:700}}
.kein:has(input:checked){{background:#b3261e;color:#fff;border-color:#b3261e}} .zeile2{{margin-top:8px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}}
.google{{font-size:12px;border:1px solid #888;background:#fff;border-radius:6px;padding:3px 8px;cursor:pointer}}
.links{{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}} .link{{font-size:13px;display:flex;flex-direction:column;gap:4px}}
.link input{{font-size:13px;padding:5px 8px;border:1px solid #bbb;border-radius:6px}} .link .vor{{max-width:220px;max-height:140px;object-fit:cover;border-radius:6px}}
.link .vor[src=""]{{display:none}} @media (max-width:700px){{.links{{grid-template-columns:1fr}}}}
.passt{{font-size:12px;border:1px solid #c9a227;background:#fff;border-radius:6px;padding:3px 8px;cursor:pointer}}
section.geprueft .passt{{background:#c9a227;font-weight:700}} section.geprueft h2::after{{content:" ✓";color:#1b7f3b}}
.einfuegen{{margin-top:10px;border:2px dashed #bbb;border-radius:10px;padding:10px 12px;font-size:13px;background:#fff;cursor:text}}
.einfuegen:focus{{outline:none;border-color:#2f6fd6;background:#f2f6fd}} .einfuegen kbd{{border:1px solid #bbb;border-radius:4px;padding:0 4px;font-size:12px;background:#f5f5f2}}
.einfuegen input{{font-size:12px;padding:2px 6px;border:1px solid #bbb;border-radius:6px}}
.leiste{{position:fixed;left:0;right:0;bottom:0;background:#1d1d1b;color:#fff;padding:12px 16px;display:flex;gap:16px;align-items:center;justify-content:center;z-index:6}}
.leiste button{{background:#c9a227;color:#1d1d1b;border:0;border-radius:8px;padding:10px 18px;font-weight:700;font-size:15px;cursor:pointer}}
.leiste button:disabled{{opacity:.5}}
</style></head><body>
<div class="kopf"><nav class="reiter">{''.join(reiter_html)}<form method="get"><input type="hidden" name="reiter" value="{e(reiter)}"><input name="suche" value="{e(suche)}" placeholder="Name oder Stadtteil suchen"></form></nav>{seitenlinks()}</div>
{trocken}<h1>Spielplätze · {name_reiter} · Seite {nr} von {seiten}{f" · Suche „{e(suche)}“" if suche else ""}</h1>
<p class="muted">Gold = <b>Hauptbild</b> (Titelbild der Website), Blau = <b>weitere Bilder</b> (bis zu 4, in Klick-Reihenfolge; angezeigt erst nach einem Umbau der Website).
Gespeichert werden nur Plätze mit ✓ (etwas geändert oder „Auswahl passt“). Ausstattung: ja / nein / – (unbekannt); gespeichert wird nur, was du änderst.</p>
<p class="hinweis">Fotos mit Personen nur, wenn niemand erkennbar ist (weit weg, von hinten oder stark seitlich, kein klares Gesicht).</p>
{inhalt}
{seitenlinks()}
<div class="leiste"><span id="info"></span><button id="speichern">Speichern und hochladen</button></div>
<script>
var LAGEN={{oben:'center top',unten:'center bottom'}};
function lage(f){{return !f?'center center':(LAGEN[f]||('center '+f))}}
function zaehlen(){{var n=document.querySelectorAll('section.geprueft').length;
  document.getElementById('info').textContent=n+' Spielplätze auf dieser Seite zum Speichern markiert';document.getElementById('speichern').disabled=!n}}
function markieren(el){{el.closest('section').classList.add('geprueft');zaehlen()}}
function weitere(s){{return JSON.parse(s.dataset.weitere||'[]')}}
function zeichnen(s){{
  var w=weitere(s);
  s.querySelectorAll('.kachel').forEach(function(k){{var r=k.querySelector('.w.h input');k.classList.toggle('an-h',!!(r&&r.checked));
    var i=k.dataset.i,b=k.querySelector('.wk');if(!b)return;var nr=w.indexOf(parseInt(i,10));
    b.dataset.nr=nr<0?'':String(nr+1);b.textContent=nr<0?'+ Weiteres':'Weiteres '+(nr+1);k.classList.toggle('an-w',nr>=0)}});
  var h=s.querySelector('input[name="h-'+s.dataset.id+'"]:checked'),hl=s.querySelector('.link-h').value.trim(),src='';
  if(hl.indexOf('https://')===0)src=hl;else if(h&&h.value!=='keins'){{var k=s.querySelector('.kachel[data-i="'+h.value+'"]');src=k?k.dataset.bild:''}}
  var rahmen=s.querySelector('.fokus-rahmen'),img=s.querySelector('.fokus-bild');img.src=src;rahmen.classList.toggle('leer',!src);
  img.style.objectPosition=lage(s.dataset.fokus);s.querySelector('.fokus-wert').textContent=s.dataset.fokus||'Mitte'}}
document.querySelectorAll('section').forEach(function(s){{
  s.dataset.fokusAlt=s.dataset.fokus;s.dataset.weitereAlt=s.dataset.weitere;zeichnen(s);
  s.addEventListener('change',function(ev){{var t=ev.target;
    if(t.matches('.typ-wahl,.alter-wahl'))t.classList.toggle('geaendert',t.value!==t.dataset.alt);
    var mz=t.closest('.mz');if(mz)mz.classList.toggle('geaendert',t.value!==mz.dataset.alt);
    zeichnen(s);markieren(t)}});
  s.addEventListener('click',function(ev){{var t=ev.target;
    if(t.classList.contains('wk')){{var i=parseInt(t.closest('.kachel').dataset.i,10),w=weitere(s),p=w.indexOf(i);
      var belegt=w.length+JSON.parse(s.dataset.wlinks||'[]').length+(s.querySelector('.link-w').value.trim()?1:0);
      if(p>=0)w.splice(p,1);else if(belegt<{MAX_WEITERE})w.push(i);else{{alert('Höchstens {MAX_WEITERE} weitere Bilder');return}}
      s.dataset.weitere=JSON.stringify(w);zeichnen(s);markieren(t)}}
    if(t.classList.contains('wlinks-weg')){{s.dataset.wlinks='[]';s.dataset.wlinksGeaendert='1';t.closest('.wlinks-info').textContent='eigene Bildlinks werden entfernt';markieren(t)}}
    if(t.classList.contains('fokus-bild')){{var r=t.getBoundingClientRect(),p=Math.round((ev.clientY-r.top)/r.height*100);
      p=Math.max(0,Math.min(100,Math.round(p/5)*5));s.dataset.fokus=p+'%';zeichnen(s);markieren(t)}}
    if(t.classList.contains('mitte')){{s.dataset.fokus='';zeichnen(s);markieren(t)}}
    if(t.classList.contains('passt')){{s.classList.toggle('geprueft');zaehlen()}}
  }});
  var zone=s.querySelector('.einfuegen');
  zone.addEventListener('paste',async function(ev){{
    var items=(ev.clipboardData||{{}}).items||[],blob=null;
    for(var j=0;j<items.length;j++){{if(items[j].type.indexOf('image/')===0){{blob=items[j].getAsFile();break}}}}
    if(!blob)return;ev.preventDefault();var info=zone.querySelector('.ef-info');info.textContent='lädt hoch …';
    try{{var nw=zone.querySelector('.ef-nachweis').value;
      var a=await fetch('/einfuegen?id='+encodeURIComponent(s.dataset.id)+'&nachweis='+encodeURIComponent(nw),{{method:'POST',headers:{{'Content-Type':blob.type}},body:blob}});
      var d=await a.json();info.textContent=d.meldung;
      if(a.ok&&d.html&&!s.querySelector('.kachel[data-i="'+d.i+'"]')){{s.querySelector('.kacheln').insertAdjacentHTML('beforeend',d.html);zeichnen(s)}}}}
    catch(e){{info.textContent='Fehler: '+e}}
  }});
  s.querySelectorAll('.link input').forEach(function(i){{i.addEventListener('input',function(){{
    var v=i.value.trim();i.parentNode.querySelector('.vor').src=v.indexOf('https://')===0?v:'';zeichnen(s);markieren(i)}})}});
}});
document.querySelectorAll('.google').forEach(function(b){{b.addEventListener('click',async function(){{
  var s=b.closest('section'),info=s.querySelector('.google-info');
  if(!confirm('Google-Fotos für diesen Platz laden? Kostet höchstens etwa 0,09 $.'))return;
  b.disabled=true;info.textContent='lädt … (bis zu 10 Fotos)';
  try{{var a=await fetch('/google?id='+encodeURIComponent(s.dataset.id),{{method:'POST'}});var d=await a.json();info.textContent=d.meldung+' – Seite lädt neu';
    if(a.ok)setTimeout(function(){{if(!document.querySelector('section.geprueft')||confirm('Neu laden? Nicht gespeicherte Änderungen gehen verloren.'))location.reload()}},800)}}
  catch(e){{info.textContent='Fehler: '+e;b.disabled=false}}
}})}});
zaehlen();
window.addEventListener('beforeunload',function(ev){{if(document.querySelector('section.geprueft')){{ev.preventDefault();ev.returnValue=''}}}});
document.getElementById('speichern').addEventListener('click',async function(){{
  var b=this,info=document.getElementById('info'),daten={{}};
  document.querySelectorAll('section.geprueft').forEach(function(s){{var id=s.dataset.id,d={{}};
    var h=s.querySelector('input[name="h-'+id+'"]:checked');d.h=h?h.value:'heute';
    var hl=s.querySelector('.link-h').value.trim();if(hl)d.hl=hl;
    if(s.dataset.fokus!==s.dataset.fokusAlt)d.f=s.dataset.fokus||'';
    var wl=s.querySelector('.link-w').value.trim();
    if(s.dataset.weitere!==s.dataset.weitereAlt||wl||s.dataset.wlinksGeaendert){{d.w=weitere(s);
      JSON.parse(s.dataset.wlinks||'[]').forEach(function(u){{d.w.push({{bestehend:u}})}});if(wl)d.w.push({{link:wl}})}}
    s.querySelectorAll('.mz').forEach(function(mz){{var r=mz.querySelector('input:checked'),v=r?r.value:'';
      if(v!==mz.dataset.alt){{var g=mz.dataset.gruppe;d[g]=d[g]||{{}};d[g][mz.dataset.k]=v}}}});
    var a=s.querySelector('.alter-wahl');if(a.value!==a.dataset.alt)d.alter=a.value;
    var t=s.querySelector('.typ-wahl');if(t.value!==t.dataset.alt)d.typ=t.value;
    daten[id]=d}});
  b.disabled=true;info.textContent='Speichere … (eigene Bilder werden dabei geladen, das dauert etwas)';
  try{{var a=await fetch('/speichern',{{method:'POST',headers:{{'Content-Type':'application/json'}},body:JSON.stringify(daten)}});var d=await a.json();
    info.textContent=d.meldung;document.querySelectorAll('section.geprueft').forEach(function(s){{s.classList.remove('geprueft')}});
    setTimeout(function(){{location.reload()}},2500);}}
  catch(e){{info.textContent='Fehler: '+e;b.disabled=false}}
}});
</script></body></html>"""


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # Zugriffe nicht einzeln loggen
        pass

    def senden(self, status: int, inhalt: bytes, art: str) -> None:
        self.send_response(status)
        self.send_header("Content-Type", art)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(inhalt)

    def do_GET(self):  # noqa: N802
        teile = urlparse(self.path)
        pfad = unquote(teile.path)
        if pfad == "/":
            q = parse_qs(teile.query)
            reiter = (q.get("reiter") or ["sichtbar"])[0]
            reiter = reiter if reiter in dict(REITER) else "sichtbar"
            try:
                nr = int((q.get("seite") or ["1"])[0])
            except ValueError:
                nr = 1
            suche = (q.get("suche") or [""])[0].strip()[:80]
            try:
                return self.senden(200, seite(reiter, nr, suche).encode("utf-8"), "text/html; charset=utf-8")
            except Exception as f:  # noqa: BLE001
                logger.exception("Seite fehlgeschlagen")
                return self.senden(500, f"Fehler: {html.escape(str(f))}".encode("utf-8"), "text/plain; charset=utf-8")
        if pfad.startswith("/daten/"):   # lokale Vorschaubilder, nur unter DATEN
            datei = (DATEN / pfad.removeprefix("/daten/")).resolve()
            if DATEN.resolve() in datei.parents and datei.is_file() and datei.suffix.lower() in (".jpg", ".jpeg", ".webp", ".png"):
                art = "image/webp" if datei.suffix.lower() == ".webp" else "image/png" if datei.suffix.lower() == ".png" else "image/jpeg"
                return self.senden(200, datei.read_bytes(), art)
        if pfad.startswith("/eigen/"):   # eingefügte Screenshots (eigene Dateien unter web/public)
            name = pfad.removeprefix("/eigen/")
            datei = ZIEL / name
            if re.fullmatch(r"[a-z0-9-]+\.webp", name) and datei.is_file():
                return self.senden(200, datei.read_bytes(), "image/webp")
        if pfad.startswith("/heute/"):   # heutiges Hauptbild über die Website
            slug = pfad.split("/", 2)[2]
            if re.fullmatch(r"[a-z0-9-]+", slug):
                try:
                    r = httpx.get(f"https://diesdas.events/ort-foto/{slug}", timeout=30, follow_redirects=True)
                    if r.status_code == 200:
                        return self.senden(200, r.content, r.headers.get("content-type", "image/jpeg"))
                except Exception:  # noqa: BLE001
                    pass
        self.senden(404, b"nicht gefunden", "text/plain")

    def do_POST(self):  # noqa: N802
        if self.path.startswith("/google?"):
            ort_id = (parse_qs(urlparse(self.path).query).get("id") or [""])[0]
            try:
                ort = next((o for o in orte_laden() if o["id"] == ort_id), None)
                if not ort:
                    raise RuntimeError("Spielplatz nicht gefunden")
                if TROCKEN:
                    raise RuntimeError("im Trockenlauf werden keine Google-Fotos geladen")
                n = google_fotos_laden(ort)
                return self.senden(200, json.dumps({"meldung": f"{n} neue Google-Fotos" if n else "keine neuen Google-Fotos"},
                                                   ensure_ascii=False).encode(), "application/json")
            except Exception as f:  # noqa: BLE001
                return self.senden(500, json.dumps({"meldung": f"Fehler: {f}"}, ensure_ascii=False).encode(), "application/json")
        if self.path.startswith("/einfuegen?"):
            q = parse_qs(urlparse(self.path).query)
            ort_id, nachweis = (q.get("id") or [""])[0], (q.get("nachweis") or [""])[0]
            try:
                laenge = int(self.headers.get("Content-Length") or 0)
                if laenge > EINFUEGEN_MAX:
                    raise ValueError("Bild größer als 20 MB")
                ort = next((o for o in orte_laden() if o["id"] == ort_id), None)
                if not ort:
                    raise RuntimeError("Spielplatz nicht gefunden")
                k = screenshot_ablegen(ort, self.rfile.read(laenge), nachweis)
                kand = kandidaten_fuer(ort, kandidaten_laden())
                i = next(n for n, x in enumerate(kand) if x["name"] == k["name"])
                antwort = {"meldung": f"Screenshot eingefügt ({k['breite']}×{k['hoehe']} px) – jetzt als Haupt- oder weiteres Bild wählen",
                           "html": kachel(ort_id, i, k, None), "i": i}
                return self.senden(200, json.dumps(antwort, ensure_ascii=False).encode(), "application/json")
            except Exception as f:  # noqa: BLE001
                return self.senden(400, json.dumps({"meldung": f"Fehler: {f}"}, ensure_ascii=False).encode(), "application/json")
        if self.path != "/speichern":
            return self.senden(404, b"", "text/plain")
        laenge = int(self.headers.get("Content-Length") or 0)
        try:
            daten = json.loads(self.rfile.read(laenge) or b"{}")
            antwort = speichern(daten if isinstance(daten, dict) else {})
            self.senden(200, json.dumps(antwort, ensure_ascii=False).encode(), "application/json")
        except Exception as f:  # noqa: BLE001
            logger.exception("Speichern fehlgeschlagen")
            self.senden(500, json.dumps({"meldung": f"Fehler: {f}"}, ensure_ascii=False).encode(), "application/json")


def main():
    global TROCKEN, DATEN
    p = argparse.ArgumentParser(description="Spielplätze pflegen: Bilder, Ausschnitt, Ausstattung, Alter, Typ")
    p.add_argument("--nach-deploy", action="store_true")
    p.add_argument("--zurueck", metavar="SLUG")
    p.add_argument("--port", type=int, default=PORT)
    p.add_argument("--daten", help="Pfad zum data-Ordner (Standard: data des Haupt-Checkouts, sonst ./data)")
    p.add_argument("--google-alle", action="store_true", help="Google-Fotos aller aktiven Plätze vorab laden (kostet)")
    p.add_argument("--haken-aus-db", action="store_true", help="„✓ gespeichert“ aus der Datenbank wiederherstellen")
    p.add_argument("--namen-erneuern", action="store_true", help="abgelaufene Google-Fotonamen auf die frisch geladenen umstellen")
    p.add_argument("--trocken", action="store_true", help="nichts schreiben (Test)")
    args = p.parse_args()
    TROCKEN = args.trocken
    haupt = haupt_checkout()
    umgebung_laden(haupt)
    DATEN = daten_wurzel(args.daten, haupt)
    logger.info("Daten: %s", DATEN.resolve())
    if args.google_alle:
        return google_alle()
    if args.haken_aus_db:
        return haken_wiederherstellen()
    if args.namen_erneuern:
        return namen_erneuern()
    if args.nach_deploy:
        return nach_deploy()
    if args.zurueck:
        return zurueck(args.zurueck)
    server = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    logger.info("Pflegeseite: http://127.0.0.1:%d%s (Strg+C beendet)", args.port, " – TROCKENLAUF" if TROCKEN else "")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
