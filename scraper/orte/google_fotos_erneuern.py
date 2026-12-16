"""
google_fotos_erneuern.py – DiesDasDüsseldorf
Erneuert regelmäßig die gespeicherten Google-Foto-Namen, BEVOR sie ablaufen, und erhält dabei die Bildauswahl
(Probelauf und Vorschlag: docs/google-fotos-probelauf-2026-12-08.md, Schritt 3).

Hintergrund: Google vergibt bei jeder Place-Details-Abfrage neue Foto-Namen; alte laufen nach einigen Wochen ab
(HTTP 400) oder liefern eine tote Bildadresse (403, Fall „Am Blankenwasser“ 09.12.2026).

Je aktivem Ort (ohne Spielplätze und Spielstätten) und je genutztem Google-Bild (Titelbild ohne eigenes bild_url,
zweites Bild mit art = google):
1. heutige Fotoliste holen (Place Details, nur Feld photos – ein Abruf je Ort),
2. das gespeicherte Foto wiederfinden:
   0) über die feste Kennung (extras.google_foto.kennung aus googleMapsUri, scraper/orte/foto_kennung.py, 15.12.2026):
      steht sie in der heutigen Liste → dieses Foto, ohne Bildabruf. Fehlt sie dort, ist genau dieses Foto nicht mehr
      unter Googles 10 → Markierung (kein Raten über Fotograf + Maße, das träfe ein anderes Foto),
   a) ohne gespeicherte Kennung: genau ein Foto mit gleichem Fotografen (autor_url, sonst Name) und gleichen Maßen,
   b) sonst Bildvergleich im Arbeitsspeicher: altes Foto über den noch gültigen Namen laden, Kandidaten laden,
      Fingerabdruck (dHash 16×16) vergleichen; eindeutig nur bei kleinem Abstand und klarem Vorsprung.
      Die Bilder werden nirgends gespeichert und gleich wieder verworfen.
   c) klappt beides nicht → Markierung extras.foto_neu_waehlen[<rolle>] = {datum, grund, name}, Bild bleibt unverändert.
      Der Admin zeigt sie (Orte-Liste, Filter „Foto neu wählen“, Cockpit, Ortsseite; web/lib/admin/orte.ts
      fotoMarkierungen), solange `name` noch das gespeicherte Foto ist. Nach einer Neuwahl entfernt der nächste Lauf sie.
3. neuen Namen eintragen (nur Name, Kennung, Maße, Fotograf; Auswahl, foto_manuell, Fokus usw. bleiben). Ab dann hat
   das Bild eine Kennung – ein Bildvergleich ist je Bild höchstens einmal nötig.
   Geschrieben wird nur, wenn der gespeicherte Name noch der gelesene ist.

Schalter: geschrieben wird nur mit --schreiben UND GOOGLE_FOTOS_ERNEUERN=1 (GitHub-Variable). Sonst Probe: alles wird
gerechnet und berichtet, nichts geschrieben, und ohne --max-vergleiche auch kein Bildvergleich (kostet nichts).

Kosten (Entscheidung Auftraggeber 09.12.2026: höchstens 1.000 Bildvergleich-Abrufe je Monat): ein Place-Details-Abruf
je Ort (Feld photos, IDs Only) plus /media-Abrufe nur für den Bildvergleich. Der Deckel wird ohne gespeicherten Zähler
eingehalten: 1.000 geteilt durch die Zahl der Laufmontage im Monat = 333 oder 500 je Lauf. Das gilt nur für den Lauf
des Zeitplans (--zeitplan, erster Versuch); manuelle Starts und „Re-run“ vergleichen keine Bilder (vergleiche_erlaubt).

Takt (Auftraggeber 09.12.2026): alle 2 Wochen, montags. Der GitHub-Zeitplan startet jeden Montag, der Lauf mit
--zeitplan endet aber sofort, wenn keine Laufwoche ist (gezählt ab Montag 14.12.2026, nicht nach Kalenderwoche – sonst
gäbe es um Jahre mit 53 Wochen drei Wochen Abstand). Seltener zu erneuern spart auch Website-Abrufe: /ort-foto merkt
sich die Bildadresse je Foto-Name, jeder neue Name kostet dort beim nächsten Aufruf einen /media-Abruf.
Bilder, die über dem Deckel lägen, bleiben unverändert (keine Markierung) und kommen im nächsten Lauf dran; damit nicht
immer dieselben Orte hinten liegen, beginnt jeder Lauf an einer anderen Stelle (nach Kalenderwoche).

Nutzung:
  python -X utf8 -m scraper.orte.google_fotos_erneuern --env C:/Claude_DDD/.env            → Probe (lokal)
  python -X utf8 -m scraper.orte.google_fotos_erneuern --schreiben                          → GitHub-Job
"""
from __future__ import annotations

import argparse
import io
import logging
import os
import sys
import time
from collections import Counter
import calendar
from datetime import date

import httpx
from dotenv import dotenv_values
from PIL import Image

from scraper.orte.foto_kennung import KENNUNG, foto_kennung

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

AUSGESCHLOSSEN = ("spielplatz", "spielstaette")
PAUSE = 0.2
VORSCHAU_BREITE = 400
HASH_GROESSE = 16                 # 16×16 = 256 Bit
MAX_ABSTAND = 24                  # gleiches Bild: Abstand höchstens 24 von 256 Bit
MIN_VORSPRUNG = 16                # zweitbester Kandidat muss mindestens 16 Bit weiter weg sein
DECKEL_MONAT = 1000               # höchstens so viele /media-Abrufe für den Bildvergleich je Monat
GRENZE = "Grenze für Bildvergleiche erreicht"
NICHT_MEHR_BEI_GOOGLE = "Foto nicht mehr bei Google (Kennung fehlt in der Liste)"
FELDER = ("name", "kennung", "breite", "hoehe", "autor")   # schreibt der Job; alles andere bleibt


# ── reine Hilfsfunktionen (getestet in tests/test_google_fotos_erneuern.py) ──────────────────────

def foto_info(f: dict) -> dict:
    a = (f.get("authorAttributions") or [{}])[0]
    return {"name": f.get("name"), "kennung": foto_kennung(f), "breite": f.get("widthPx"), "hoehe": f.get("heightPx"),
            "autor": a.get("displayName"), "autor_url": a.get("uri")}


def nach_kennung(alt: dict, heute: list[dict]) -> int | None | bool:
    """Index des heutigen Fotos mit der gespeicherten Kennung; False, wenn das Bild keine (gültige) Kennung hat."""
    k = alt.get("kennung")
    if not (isinstance(k, str) and KENNUNG.match(k)):
        return False
    return next((i for i, f in enumerate(heute) if f.get("kennung") == k), None)


def vom_fotografen(alt: dict, heute: list[dict]) -> list[int]:
    """Indizes der heutigen Fotos desselben Fotografen (autor_url, sonst Anzeigename)."""
    url, name = alt.get("autor_url"), alt.get("autor")
    treffer = [i for i, f in enumerate(heute) if url and f.get("autor_url") == url]
    if not treffer and name:
        treffer = [i for i, f in enumerate(heute) if f.get("autor") == name]
    return treffer


def gleiche_masse(alt: dict, heute: list[dict], indizes: list[int]) -> list[int]:
    b, h = alt.get("breite"), alt.get("hoehe")
    return [i for i in indizes if b and h and heute[i].get("breite") == b and heute[i].get("hoehe") == h]


def fingerabdruck(bild: bytes) -> list[bool]:
    """dHash: Helligkeitsverlauf eines 17×16-Graustufenbilds, 256 Bit. Nur im Speicher."""
    im = Image.open(io.BytesIO(bild)).convert("L").resize((HASH_GROESSE + 1, HASH_GROESSE))
    p = list(im.getdata())
    s = HASH_GROESSE + 1
    return [p[r * s + c] > p[r * s + c + 1] for r in range(HASH_GROESSE) for c in range(HASH_GROESSE)]


def abstand(a: list[bool], b: list[bool]) -> int:
    return sum(x != y for x, y in zip(a, b))


def bester_treffer(alt: list[bool], kandidaten: dict[int, list[bool]]) -> tuple[int | None, str]:
    """Eindeutig nur bei kleinem Abstand und klarem Vorsprung vor dem Zweitbesten."""
    if not kandidaten:
        return None, "keine Kandidaten"
    reihe = sorted((abstand(alt, fp), i) for i, fp in kandidaten.items())
    best, i = reihe[0]
    zweit = reihe[1][0] if len(reihe) > 1 else 256
    if best > MAX_ABSTAND:
        return None, f"kein ähnliches Bild (bester Abstand {best})"
    if zweit - best < MIN_VORSPRUNG:
        # Google liefert dasselbe Foto manchmal doppelt: sind die beiden Besten untereinander gleich, ist es egal
        if abstand(kandidaten[i], kandidaten[reihe[1][1]]) <= MAX_ABSTAND // 3:
            return i, f"Bildvergleich, Foto doppelt in der Liste (Abstand {best})"
        return None, f"mehrere ähnliche Bilder (Abstände {best}/{zweit})"
    return i, f"Bildvergleich (Abstand {best})"


ERSTER_LAUF = date(2026, 12, 14)  # ein Montag; Laufwochen im Abstand von 2 Wochen ab hier


def laufwoche(tag: date) -> bool:
    """Ist die Woche dieses Tages eine Laufwoche (alle 2 Wochen ab ERSTER_LAUF)?"""
    return ((tag - ERSTER_LAUF).days // 7) % 2 == 0


def deckel_je_lauf(tag: date) -> int:
    """Monatsdeckel auf die Laufmontage des Monats verteilt (2 oder 3)."""
    montage = sum(1 for d, w in calendar.Calendar().itermonthdays2(tag.year, tag.month)
                  if d and w == 0 and laufwoche(date(tag.year, tag.month, d)))
    return DECKEL_MONAT // max(montage, 1)


def vergleiche_erlaubt(tag: date, schreiben: bool, zeitplan: bool, versuch: int = 1, vorgabe: int | None = None) -> int:
    """Bildvergleich-Kontingent dieses Laufs.

    Ohne gespeicherten Zähler hält nur ein Lauf je Laufmontag den Monatsdeckel ein (Cursor-Prüfung 09.12.2026, Befund 2):
    Bildvergleiche gibt es deshalb nur im Lauf des Zeitplans (--zeitplan), am Laufmontag, beim ersten Versuch
    (ein „Re-run“ auf GitHub zählt GITHUB_RUN_ATTEMPT hoch). Manuelle Starts erneuern nur über Fotograf + Maße.
    --max-vergleiche (vorgabe) gilt nur lokal von Hand und ist nach oben durch den Monatsdeckel begrenzt.
    """
    if vorgabe is not None:
        return max(0, min(vorgabe, DECKEL_MONAT))
    if schreiben and zeitplan and versuch == 1 and tag.weekday() == 0 and laufwoche(tag):
        return deckel_je_lauf(tag)
    return 0


def startpunkt(anzahl: int, tag: date) -> int:
    """Jeder Lauf beginnt an einer anderen Stelle (vier Viertel im Wechsel)."""
    return (((tag - ERSTER_LAUF).days // 14) % 4) * anzahl // 4 if anzahl else 0


def bilder_des_orts(o: dict) -> dict:
    """Genutzte Google-Bilder eines Orts je Rolle (Titel nur ohne eigenes bild_url, wie die Website)."""
    ex = o.get("extras") or {}
    bilder = {}
    gf = ex.get("google_foto") or {}
    if gf.get("name") and not (o.get("bild_url") and "key=" not in o["bild_url"]):
        bilder["titel"] = gf
    z = ex.get("bild_zweit") or {}
    if z.get("art") == "google" and (z.get("google_foto") or {}).get("name"):
        bilder["zweit"] = z["google_foto"]
    return bilder


def veraltete_markierungen(markierung, bilder: dict) -> list[str]:
    """Rollen, deren Markierung nicht mehr zum gespeicherten Foto passt (neu gewählt, eigenes Bild, entfernt)."""
    if not isinstance(markierung, dict):
        return []
    veraltet = []
    for rolle, m in markierung.items():
        name = m.get("name") if isinstance(m, dict) else None
        if rolle not in bilder or (name is not None and name != bilder[rolle].get("name")):
            veraltet.append(rolle)
    return veraltet


# ── Zugriffe ─────────────────────────────────────────────────────────────────────────────────

class Lauf:
    def __init__(self, sb_url: str, sb_key: str, g_key: str, schreiben: bool, max_vergleiche: int):
        self.sb_url, self.sb_key, self.g_key = sb_url, sb_key, g_key
        self.schreiben, self.max_vergleiche = schreiben, max_vergleiche
        self.c = httpx.Client(timeout=30)
        self.abrufe = Counter()
        self.ergebnis = Counter()
        self.markiert: list[str] = []

    def sb(self) -> dict:
        return {"apikey": self.sb_key, "Authorization": f"Bearer {self.sb_key}"}

    def orte(self) -> list[dict]:
        out, start = [], 0
        while True:
            r = self.c.get(f"{self.sb_url}/rest/v1/orte",
                           params={"select": "id,slug,name,typ,bild_url,google_place_id,extras", "aktiv": "eq.true",
                                   "typ": f"not.in.({','.join(AUSGESCHLOSSEN)})", "google_place_id": "not.is.null",
                                   "order": "id"},
                           headers={**self.sb(), "Range": f"{start}-{start + 999}"})
            r.raise_for_status()
            out += r.json()
            if len(r.json()) < 1000:
                return out
            start += 1000

    def fotos_heute(self, place_id: str) -> list[dict] | None:
        for versuch in range(3):
            try:
                r = self.c.get(f"https://places.googleapis.com/v1/places/{place_id}",
                               headers={"X-Goog-Api-Key": self.g_key, "X-Goog-FieldMask": "photos"})
                self.abrufe["details"] += 1
                if r.status_code == 429:
                    time.sleep(2 ** (versuch + 1))
                    continue
                r.raise_for_status()
                return [foto_info(f) for f in (r.json().get("photos") or [])]
            except httpx.HTTPError as e:
                logger.warning("Place Details für %s fehlgeschlagen: %s", place_id, e)
                return None
            finally:
                time.sleep(PAUSE)
        return None

    def vorschau(self, name: str) -> bytes | None:
        """Kleines Bild über /media laden (Bildadresse und Bytes nur im Speicher). None, wenn es nicht lädt."""
        if self.abrufe["media"] >= self.max_vergleiche:
            return None
        try:
            m = self.c.get(f"https://places.googleapis.com/v1/{name}/media",
                           params={"maxWidthPx": VORSCHAU_BREITE, "skipHttpRedirect": "true"},
                           headers={"X-Goog-Api-Key": self.g_key})
            self.abrufe["media"] += 1
            if m.status_code != 200:
                return None
            b = self.c.get(m.json()["photoUri"], follow_redirects=True)
            if b.status_code != 200 or not b.headers.get("content-type", "").startswith("image/"):
                return None
            return b.content
        except (httpx.HTTPError, KeyError, ValueError):
            return None
        finally:
            time.sleep(PAUSE)

    def wiederfinden(self, alt: dict, heute: list[dict]) -> tuple[dict | None, str]:
        """Gespeichertes Foto in der heutigen Liste finden → (neues Foto, Begründung)."""
        namen = [f["name"] for f in heute]
        if alt.get("name") in namen:
            return heute[namen.index(alt["name"])], "Name unverändert"
        i = nach_kennung(alt, heute)
        if i is not False:
            return (heute[i], "Kennung") if i is not None else (None, NICHT_MEHR_BEI_GOOGLE)
        fotograf = vom_fotografen(alt, heute)
        exakt = gleiche_masse(alt, heute, fotograf)
        if len(exakt) == 1:
            return heute[exakt[0]], "Fotograf und Maße"
        pool = exakt or fotograf or list(range(len(heute)))
        if self.abrufe["media"] + len(pool) + 1 > self.max_vergleiche:
            return None, GRENZE
        alt_bild = self.vorschau(alt["name"])
        if not alt_bild:
            return None, "altes Foto lädt nicht mehr – Bildvergleich unmöglich"
        try:
            alt_fp = fingerabdruck(alt_bild)
            kand = {}
            for i in pool:
                b = self.vorschau(heute[i]["name"])
                if b:
                    kand[i] = fingerabdruck(b)
        except OSError as e:
            return None, f"Bild nicht lesbar: {e}"
        i, grund = bester_treffer(alt_fp, kand)
        return (heute[i], grund) if i is not None else (None, grund)

    def schreiben_ort(self, o: dict, aenderungen: dict, alt_namen: dict) -> bool:
        """extras frisch lesen, nur ändern, wenn die gespeicherten Namen noch die gelesenen sind."""
        r = self.c.get(f"{self.sb_url}/rest/v1/orte", params={"select": "bild_url,extras", "id": f"eq.{o['id']}"},
                       headers=self.sb())
        r.raise_for_status()
        frisch = r.json()[0]
        ex = dict(frisch["extras"] or {})
        markierung = dict(ex.get("foto_neu_waehlen") or {})
        for rolle, (neu, grund) in aenderungen.items():
            ziel = ex.get("google_foto") if rolle == "titel" else (ex.get("bild_zweit") or {}).get("google_foto")
            if not ziel or ziel.get("name") != alt_namen[rolle]:
                logger.info("%s (%s): inzwischen geändert – übersprungen", o["slug"], rolle)
                return False
            if neu:
                foto = {**ziel, **{k: neu.get(k) for k in FELDER},
                        "autor_url": neu["autor_url"] if (neu.get("autor_url") or "").startswith("https://") else None}
                if rolle == "titel":
                    ex["google_foto"] = foto
                else:
                    ex["bild_zweit"] = {**ex["bild_zweit"], "google_foto": foto}
                markierung.pop(rolle, None)
            else:
                bisher = markierung.get(rolle) if isinstance(markierung.get(rolle), dict) else {}
                # erstes Datum behalten, solange es um dasselbe Foto geht
                datum = bisher.get("datum") if bisher.get("name") == alt_namen[rolle] else None
                markierung[rolle] = {"datum": datum or date.today().isoformat(), "grund": grund, "name": alt_namen[rolle]}
        for rolle in veraltete_markierungen(markierung, bilder_des_orts({"bild_url": frisch.get("bild_url"), "extras": ex})):
            markierung.pop(rolle, None)
        if markierung == (ex.get("foto_neu_waehlen") or {}) and not any(neu for neu, _ in aenderungen.values()):
            return True   # nichts zu ändern (z. B. Markierung schon gesetzt)
        if markierung:
            ex["foto_neu_waehlen"] = markierung
        else:
            ex.pop("foto_neu_waehlen", None)
        # Schutz gegen gleichzeitige Neuwahl (Admin, Auswahlseiten): nur schreiben, wenn die Namen in der Datenbank
        # noch die gelesenen sind – sonst trifft das PATCH keine Zeile
        bedingung = {"id": f"eq.{o['id']}", "select": "id"}
        for rolle in aenderungen:
            spalte = "extras->google_foto->>name" if rolle == "titel" else "extras->bild_zweit->google_foto->>name"
            bedingung[spalte] = f"eq.{alt_namen[rolle]}"
        r = self.c.patch(f"{self.sb_url}/rest/v1/orte", params=bedingung,
                         json={"extras": ex}, headers={**self.sb(), "Prefer": "return=representation"})
        r.raise_for_status()
        if len(r.json()) != 1:
            logger.info("%s: Foto inzwischen neu gewählt – nicht geschrieben", o["slug"])
            return False
        return True

    def markierung_entfernen(self, o: dict) -> None:
        """Ort ohne Google-Bild: Markierungen sind alle erledigt."""
        try:
            r = self.c.get(f"{self.sb_url}/rest/v1/orte", params={"select": "bild_url,extras", "id": f"eq.{o['id']}"},
                           headers=self.sb())
            r.raise_for_status()
            frisch = r.json()[0]
            ex = dict(frisch["extras"] or {})
            if bilder_des_orts(frisch) or "foto_neu_waehlen" not in ex:
                return
            ex.pop("foto_neu_waehlen")
            self.c.patch(f"{self.sb_url}/rest/v1/orte", params={"id": f"eq.{o['id']}"}, json={"extras": ex},
                         headers=self.sb()).raise_for_status()
        except (httpx.HTTPError, IndexError) as e:
            logger.warning("Markierung für %s nicht entfernt: %s", o["slug"], e)

    def ausfuehren(self) -> int:
        orte = self.orte()
        s = startpunkt(len(orte), date.today())
        orte = orte[s:] + orte[:s]
        logger.info("%d aktive Orte mit Place-ID geladen (Beginn bei Nr. %d, höchstens %d Bildvergleich-Abrufe)",
                    len(orte), s + 1, self.max_vergleiche)
        for n, o in enumerate(orte, 1):
            ex = o.get("extras") or {}
            bilder = bilder_des_orts(o)
            veraltet = veraltete_markierungen(ex.get("foto_neu_waehlen"), bilder)
            if veraltet:
                self.ergebnis["Markierung erledigt (entfernt)"] += len(veraltet)
            if not bilder:
                if veraltet and self.schreiben:
                    self.markierung_entfernen(o)
                continue
            heute = self.fotos_heute(o["google_place_id"])
            if heute is None:
                self.ergebnis["Fotoliste fehlgeschlagen"] += len(bilder)
                continue
            aenderungen = {}
            for rolle, alt in bilder.items():
                neu, grund = self.wiederfinden(alt, heute)
                # gleicher Name: nur schreiben, wenn die Kennung noch fehlt
                if neu and neu["name"] == alt["name"] and (alt.get("kennung") or not neu.get("kennung")):
                    self.ergebnis["unverändert"] += 1
                    continue
                if not neu and grund == GRENZE:
                    self.ergebnis["verschoben (Deckel erreicht)"] += 1
                    continue
                self.ergebnis[f"erneuert: {grund.split(' (')[0]}" if neu else "markiert"] += 1
                if not neu:
                    self.markiert.append(f"{o['name']} ({rolle}): {grund}")
                aenderungen[rolle] = (neu, grund)
            if (aenderungen or veraltet) and self.schreiben:
                try:
                    ok = self.schreiben_ort(o, aenderungen, {r: bilder[r]["name"] for r in aenderungen})
                    self.ergebnis["geschrieben" if ok else "nicht geschrieben"] += 1
                except httpx.HTTPError as e:
                    logger.warning("Schreiben für %s fehlgeschlagen: %s", o["slug"], e)
                    self.ergebnis["Schreibfehler"] += 1
            if n % 100 == 0:
                logger.info("%d/%d Orte · %s · Abrufe %s", n, len(orte), dict(self.ergebnis), dict(self.abrufe))
        print(f"\n{'Geschrieben' if self.schreiben else 'PROBE – nichts geschrieben'}")
        print(f"Abrufe: {self.abrufe['details']} × Place Details, {self.abrufe['media']} × /media (Bildvergleich)")
        for k, v in sorted(self.ergebnis.items()):
            print(f"  {k}: {v}")
        if self.markiert:
            print("Neu wählen (Markierung extras.foto_neu_waehlen):")
            for m in self.markiert:
                print(f"  - {m}")
        return 1 if self.ergebnis["Fotoliste fehlgeschlagen"] > len(orte) // 2 else 0


def main() -> None:
    p = argparse.ArgumentParser(description="Google-Foto-Namen erneuern (Auswahl bleibt erhalten)")
    p.add_argument("--env", help="optional: .env-Datei (lokal); sonst Umgebungsvariablen (GitHub)")
    p.add_argument("--schreiben", action="store_true", help="schreibt – nur zusammen mit GOOGLE_FOTOS_ERNEUERN=1")
    p.add_argument("--max-vergleiche", type=int, default=None,
                   help="nur lokal von Hand: höchstens so viele /media-Abrufe (Standard: Zeitplan-Lauf am Laufmontag "
                        "1.000/Laufmontage im Monat, sonst 0)")
    p.add_argument("--zeitplan", action="store_true", help="vom Zeitplan gestartet: außerhalb der Laufwochen sofort enden")
    a = p.parse_args()
    if a.zeitplan and not laufwoche(date.today()):
        print("Keine Laufwoche (Takt alle 2 Wochen) – nichts zu tun.")
        sys.exit(0)
    env = {**os.environ, **(dotenv_values(a.env) if a.env else {})}
    sb_url, sb_key, g_key = (env.get("SUPABASE_URL") or "").rstrip("/"), env.get("SUPABASE_SERVICE_KEY") or "", env.get("GOOGLE_PLACES_API_KEY") or ""
    if not (sb_url.startswith("https://") and sb_key and g_key):
        sys.exit("SUPABASE_URL, SUPABASE_SERVICE_KEY oder GOOGLE_PLACES_API_KEY fehlt")
    schreiben = a.schreiben and env.get("GOOGLE_FOTOS_ERNEUERN") == "1"
    if a.schreiben and not schreiben:
        logger.warning("--schreiben ohne GOOGLE_FOTOS_ERNEUERN=1 – es läuft nur die Probe")
    # Bildvergleich nur im Zeitplan-Lauf am Laufmontag: jeder weitere Start (von Hand, Re-run) würde den Monatsdeckel
    # sprengen und erneuert deshalb nur über Fotograf + Maße (kostenlos)
    try:
        versuch = int(env.get("GITHUB_RUN_ATTEMPT") or 1)
    except ValueError:
        versuch = 1
    grenze = vergleiche_erlaubt(date.today(), schreiben, a.zeitplan, versuch, a.max_vergleiche)
    sys.exit(Lauf(sb_url, sb_key, g_key, schreiben, grenze).ausfuehren())


if __name__ == "__main__":
    main()
