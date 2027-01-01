"""
google_fotos_abdruck_nachtrag.py – DiesDasDüsseldorf

Erstbefüllung, einmalig (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, Schritt S3): Jedes heute genutzte
Google-Foto bekommt einen frischen Namen, seine feste Kennung und den Abdruck v2 – oder eine Markierung mit festem Grund.

Bilder je aktivem Ort (ohne Spielstätten): Titelbild (extras.google_foto, nur ohne eigenes bild_url), Essensbild
(extras.bild_zweit mit art = google) und Spielplatz-Zusatzbilder (extras.bilder_weitere[n] mit art = google).
Bilder, die schon einen gültigen Abdruck haben, werden übersprungen – ein abgebrochener Lauf wird einfach neu gestartet.

Je Ort:
1. Place-ID nach der gemeinsamen Regel (Spalte google_place_id, sonst extras.spielplatz.google.place_id). Ohne →
   Markierung „keine Place-ID“.
2. Heutige Fotoliste (Place Details, nur Feld photos – kostenlos, ein Abruf je Ort).
3. Je Bild das gespeicherte Foto wiederfinden (wie google_fotos_erneuern.py):
   a) gleicher Name in der Liste,
   b) gespeicherte Kennung in der Liste; fehlt sie dort, ist genau dieses Foto nicht mehr unter Googles 10,
   c) ohne Kennung: genau ein Foto mit gleichem Fotografen und gleichen Maßen,
   d) sonst Bildvergleich mit dem Abdruck v2, solange der alte Name lädt (Abstand ≤ 24, Vorsprung ≥ 16).
   Gefunden → frisches Foto laden (400 px), Eintrag über den Baustein neu bauen (google_foto_eintrag).
   Nicht gefunden → altes Foto laden: lädt es, Markierung „nicht mehr unter den 10“ und der Abdruck wird unter dem
   bisherigen Namen nachgetragen (google_foto_abdruck_nachtrag); lädt es nicht, Markierung „lädt nicht mehr“.
4. Schreiben nur, wenn die gespeicherten Namen noch die gelesenen sind (PATCH mit Bedingung je Rolle).
   Bekommt ein Titel- oder Essensbild ohne bisherige Kennung einen neuen Namen, wird in zwei Schritten geschrieben:
   erst Kennung und Abdruck unter dem alten Namen, dann der neue Name. So wertet der Sitemap-Trigger
   (database/sitemap_lastmod_fotos_2027-01-01.sql) beides nicht als Inhaltsänderung.

Abrufe: eigene Obergrenze (Plan M2) höchstens 6.000 /media-Abrufe (Standard), die Notbremse des täglichen Jobs gilt
hier nicht. Wird die Grenze erreicht, endet der Lauf nach dem letzten vollständigen Ort (nichts halb geschrieben).

Schalter: geschrieben wird nur mit --schreiben UND GOOGLE_FOTOS_ERNEUERN=1. Sonst Probe OHNE Bildabrufe: nur die
kostenlosen Fotolisten; gezählt werden Kennungs-Treffer (sicher), Bilder ohne Kennung (Treffer erst im Schreiblauf)
und Orte ohne Place-ID (M9), dazu eine Obergrenze der /media-Abrufe.

Die Bilder werden nirgends gespeichert; Bytes liegen nur im Arbeitsspeicher und werden gleich verworfen.

Nutzung:
  python -X utf8 -m scraper.orte.google_fotos_abdruck_nachtrag --env C:/Claude_DDD/.env                  → Probe
  python -X utf8 -m scraper.orte.google_fotos_abdruck_nachtrag --env C:/Claude_DDD/.env --nur <slug> --schreiben
  python -X utf8 -m scraper.orte.google_fotos_abdruck_nachtrag --env C:/Claude_DDD/.env --schreiben      → alle
"""
from __future__ import annotations

import argparse
import logging
import os
import sys
import time
from collections import Counter
from datetime import date

import httpx
from dotenv import dotenv_values

from scraper.orte.foto_abdruck import (
    AbdruckFehler,
    abdruck_gueltig,
    abdruck_v2,
    abstand,
    bild_laden_status,
    google_foto_abdruck_nachtrag,
    google_foto_eintrag,
    google_foto_namenswechsel,
    place_id_von,
)
from scraper.orte.foto_markierung import KEINE_PLACE_ID, LAEDT_NICHT_MEHR, NICHT_UNTER_DEN_10
from scraper.orte.google_fotos_gemeinsam import foto_info, gleiche_masse, nach_kennung, vom_fotografen

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

AUSGESCHLOSSEN = ("spielstaette",)
PAUSE = 0.2
GRENZE_STANDARD = 6000            # eigene Obergrenze von S3 (Plan M2: 5.000–6.000)
MAX_ABSTAND = 24                  # gleiches Bild: Abstand höchstens 24 von 256 Bit (Plan Abschnitt 4)
MIN_VORSPRUNG = 16                # zweitbester Kandidat mindestens 16 Bit weiter weg


class GrenzeErreicht(Exception):
    """Obergrenze der /media-Abrufe erreicht – der Lauf endet nach dem letzten vollständigen Ort."""


class Voruebergehend(Exception):
    """Google gerade nicht erreichbar (Netz, 5xx, 429) – das Bild bleibt in diesem Lauf unverändert (Cursor S3-1)."""


# ── reine Hilfsfunktionen (getestet in tests/test_google_fotos_abdruck_nachtrag.py) ─────────────

def bilder_offen(o: dict) -> dict[str, dict]:
    """Genutzte Google-Bilder eines Orts ohne gültigen Abdruck, je Rolle (titel, zweit, weitere:n)."""
    ex = o.get("extras") or {}
    bilder: dict[str, dict] = {}
    gf = ex.get("google_foto")
    eigen = bool(o.get("bild_url")) and "key=" not in (o.get("bild_url") or "")
    if isinstance(gf, dict) and gf.get("name") and not eigen:
        bilder["titel"] = gf
    z = ex.get("bild_zweit")
    if isinstance(z, dict) and z.get("art") == "google" and isinstance(z.get("google_foto"), dict) and z["google_foto"].get("name"):
        bilder["zweit"] = z["google_foto"]
    for i, b in enumerate(ex.get("bilder_weitere") or []):
        if isinstance(b, dict) and b.get("art") == "google" and isinstance(b.get("google_foto"), dict) and b["google_foto"].get("name"):
            bilder[f"weitere:{i}"] = b["google_foto"]
    markierung = ex.get("foto_neu_waehlen") if isinstance(ex.get("foto_neu_waehlen"), dict) else {}
    return {r: g for r, g in bilder.items()
            if (not abdruck_gueltig(g.get("abdruck")) and not laedt_nicht_mehr_markiert(r, g, markierung))
            or schritt2_offen(r, g, markierung)}


def laedt_nicht_mehr_markiert(rolle: str, g: dict, markierung: dict) -> bool:
    """Schon mit dem festen Grund „lädt nicht mehr“ markiert (von diesem Werkzeug): kann keinen Abdruck bekommen, ein
    Neustart soll dafür nicht erneut /media abrufen. Alte Gründe des Zwei-Wochen-Jobs („altes Foto lädt nicht mehr …“)
    zählen nicht – solche Bilder prüft S3 einmal neu, sie können sich über Kennung oder Fotograf + Maße auflösen."""
    m = markierung.get(rolle) if isinstance(markierung, dict) else None
    return isinstance(m, dict) and m.get("name") in (None, g.get("name")) and m.get("grund") == LAEDT_NICHT_MEHR


def schritt2_offen(rolle: str, g: dict, markierung: dict) -> bool:
    """Abgebrochener zweiter Schreibschritt (Cursor S3-2): Abdruck und Kennung stehen schon da, aber noch unter dem
    alten Namen – erkennbar an fehlendem name_datum ohne Markierung für genau dieses Foto. (Alle Bausteine setzen
    name_datum; ohne steht es nur nach Schritt 1 oder bei einem markierten Bild aus google_foto_abdruck_nachtrag.)"""
    m = markierung.get(rolle) if isinstance(markierung, dict) else None
    markiert = isinstance(m, dict) and m.get("name") in (None, g.get("name"))
    return abdruck_gueltig(g.get("abdruck")) and bool(g.get("kennung")) and not g.get("name_datum") and not markiert


def treffer_v2(alt: dict, kandidaten: dict[int, dict]) -> tuple[int | None, str]:
    """Bildvergleich mit Abdruck v2: eindeutig nur bei kleinem Abstand und klarem Vorsprung vor dem Zweitbesten."""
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
            return i, f"Bildvergleich, Foto doppelt (Abstand {best})"
        return None, f"mehrere ähnliche Bilder (Abstände {best}/{zweit})"
    return i, f"Bildvergleich (Abstand {best})"


def spalte_name(rolle: str) -> str:
    """PostgREST-Pfad zum Foto-Namen einer Rolle (für die Schreibbedingung)."""
    if rolle == "titel":
        return "extras->google_foto->>name"
    if rolle == "zweit":
        return "extras->bild_zweit->google_foto->>name"
    return f"extras->bilder_weitere->{int(rolle.split(':')[1])}->google_foto->>name"


def foto_bedingung(ort_id: str, stand: dict) -> dict[str, str]:
    """PATCH-Bedingung: alle Foto-Namen des Orts (Titel, Essensbild, jedes Zusatzbild und die Stelle nach dem letzten)
    müssen noch so stehen wie in `stand`. Sonst hat Admin oder Pflegeseite inzwischen gespeichert, und der PATCH würde
    dessen Wahl mit dem gelesenen Stand überschreiben (Cursor S4-1) – dann schreibt er nichts."""
    weitere = stand.get("bilder_weitere")
    n = len(weitere) if isinstance(weitere, list) else 0
    bedingung = {"id": f"eq.{ort_id}", "select": "id"}
    for rolle in ["titel", "zweit"] + [f"weitere:{i}" for i in range(n)]:
        name = name_von(stand, rolle)
        bedingung[spalte_name(rolle)] = f"eq.{name}" if name is not None else "is.null"
    # Stelle nach dem letzten Zusatzbild: ganz leer – so fällt auch ein angehängtes eigenes Bild auf (Cursor N4-1)
    bedingung[f"extras->bilder_weitere->{n}"] = "is.null"
    return bedingung


def name_von(ex: dict, rolle: str) -> str | None:
    """Gespeicherter Foto-Name einer Rolle in extras (None, wenn die Rolle kein Google-Foto mehr hat)."""
    if rolle == "titel":
        g = ex.get("google_foto")
    elif rolle == "zweit":
        z = ex.get("bild_zweit") if isinstance(ex.get("bild_zweit"), dict) else {}
        g = z.get("google_foto") if z.get("art") == "google" else None
    else:
        w = ex.get("bilder_weitere") or []
        i = int(rolle.split(":")[1])
        b = w[i] if i < len(w) and isinstance(w[i], dict) else {}
        g = b.get("google_foto") if b.get("art") == "google" else None
    return g.get("name") if isinstance(g, dict) else None


def eintrag_setzen(ex: dict, rolle: str, eintrag: dict) -> dict:
    """Kopie von extras mit dem neu gebauten Eintrag an der Stelle der Rolle (übrige Felder der Hülle bleiben)."""
    neu = dict(ex)
    if rolle == "titel":
        neu["google_foto"] = eintrag
    elif rolle == "zweit":
        neu["bild_zweit"] = {**neu["bild_zweit"], "google_foto": eintrag}
    else:
        i = int(rolle.split(":")[1])
        weitere = [dict(b) for b in neu["bilder_weitere"]]
        weitere[i] = {**weitere[i], "google_foto": eintrag}
        neu["bilder_weitere"] = weitere
    return neu


def markierung_setzen(markierung: dict, rolle: str, grund: str | None, alt_name: str, heute: date) -> dict:
    """Markierung einer Rolle setzen (grund) oder entfernen (None); erstes Datum bleibt, solange es dasselbe Foto ist."""
    m = dict(markierung or {})
    if grund is None:
        m.pop(rolle, None)
        return m
    bisher = m.get(rolle) if isinstance(m.get(rolle), dict) else {}
    datum = bisher.get("datum") if bisher.get("name") == alt_name else None
    m[rolle] = {"datum": datum or heute.isoformat(), "grund": grund, "name": alt_name}
    return m


def zweischritt(rolle: str, alt: dict, eintrag: dict) -> bool:
    """Titel/Essensbild ohne bisherige Kennung mit neuem Namen: erst unter altem Namen schreiben (Sitemap-lastmod)."""
    return rolle in ("titel", "zweit") and not alt.get("kennung") and bool(eintrag.get("kennung")) \
        and eintrag.get("name") != alt.get("name")


def zwischeneintrag(rolle: str, alt: dict, eintrag: dict, bild: bytes) -> dict | None:
    """Erster von zwei Schreibschritten (nur wenn zweischritt): dasselbe Foto mit Kennung und Abdruck, aber noch unter
    dem alten Namen. name_datum bleibt immer leer – daran erkennt ein Neustart einen abgebrochenen Schritt 2
    (schritt2_offen, Cursor N3-1). Sonst None."""
    if not zweischritt(rolle, alt, eintrag):
        return None
    return google_foto_abdruck_nachtrag(
        {**{k: eintrag[k] for k in ("kennung", "breite", "hoehe", "autor", "autor_url")},
         "name": alt["name"], "name_datum": None}, bild)


# ── Lauf ─────────────────────────────────────────────────────────────────────────────────────

class Nachtrag:
    def __init__(self, sb_url: str, sb_key: str, g_key: str, schreiben: bool, grenze: int, nur: set[str] | None = None):
        self.sb_url, self.sb_key, self.g_key = sb_url, sb_key, g_key
        self.schreiben, self.grenze, self.nur = schreiben, grenze, nur
        self.c = httpx.Client(timeout=30)
        self.abrufe = Counter()
        self.ergebnis = Counter()
        self.markiert: list[str] = []
        self.heute = date.today()
        self.geschrieben: dict[str, dict] = {}   # Ort-ID → extras nach dem Schreiben (Bericht, Alarme des Jobs)

    def sb(self) -> dict:
        return {"apikey": self.sb_key, "Authorization": f"Bearer {self.sb_key}"}

    def orte(self) -> list[dict]:
        out, start = [], 0
        while True:
            r = self.c.get(f"{self.sb_url}/rest/v1/orte",
                           params={"select": "id,slug,name,typ,bild_url,google_place_id,extras", "aktiv": "eq.true",
                                   "typ": f"not.in.({','.join(AUSGESCHLOSSEN)})", "order": "id"},
                           headers={**self.sb(), "Range": f"{start}-{start + 999}"})
            r.raise_for_status()
            out += r.json()
            if len(r.json()) < 1000:
                return [o for o in out if not self.nur or o["slug"] in self.nur]
            start += 1000

    def fotos_heute(self, place_id: str) -> list[dict] | None:
        """Heutige Fotoliste als [(Kurzform, Rohform)] – None bei Fehler."""
        for versuch in range(3):
            try:
                r = self.c.get(f"https://places.googleapis.com/v1/places/{place_id}",
                               headers={"X-Goog-Api-Key": self.g_key, "X-Goog-FieldMask": "photos"})
                self.abrufe["Place Details"] += 1
                if r.status_code == 429:
                    time.sleep(2 ** (versuch + 1))
                    continue
                r.raise_for_status()
                return [{**foto_info(f), "roh": f} for f in (r.json().get("photos") or [])]
            except httpx.HTTPError as e:
                logger.warning("Place Details für %s fehlgeschlagen: %s", place_id, type(e).__name__)
                return None
            finally:
                time.sleep(PAUSE)
        return None

    def laden(self, name: str, art: str) -> bytes | None:
        """Ein /media-Bild (400 px) laden; zählt gegen die Obergrenze. None nur, wenn Google den Namen ablehnt;
        bei Netzfehler, 5xx oder 429 → Voruebergehend (das Bild bleibt in diesem Lauf unverändert)."""
        if sum(self.abrufe[k] for k in self.abrufe if k.startswith("/media")) >= self.grenze:
            raise GrenzeErreicht
        self.abrufe[f"/media {art}"] += 1
        try:
            bild, endgueltig = bild_laden_status(self.c, self.g_key, name)
        finally:
            time.sleep(PAUSE)
        if bild is None and not endgueltig:
            raise Voruebergehend(art)
        return bild

    def probe_bild(self, alt: dict, heute: list[dict]) -> tuple[str, int]:
        """Probe ohne Bildabruf: (Fall, höchstens nötige /media-Abrufe)."""
        if alt.get("name") in [f["name"] for f in heute]:
            return "Name unverändert (sicher)", 1
        i = nach_kennung(alt, heute)
        if i is not False:
            return ("Kennung in der Liste (sicher)", 1) if i is not None else ("Kennung fehlt in der Liste: Markierung", 1)
        fotograf = vom_fotografen(alt, heute)
        exakt = gleiche_masse(alt, heute, fotograf)
        if len(exakt) == 1:
            return "ohne Kennung: Fotograf und Maße eindeutig (Treffer erst im Schreiblauf)", 1
        pool = exakt or fotograf or list(range(len(heute)))
        return "ohne Kennung: Bildvergleich nötig (Treffer erst im Schreiblauf)", 1 + len(pool)

    def bild_bearbeiten(self, rolle: str, alt: dict, heute: list[dict]) -> tuple[dict, str | None, str, dict | None]:
        """→ (Eintrag, Markierungsgrund oder None, Begründung, Zwischeneintrag für den ersten von zwei Schritten oder
        None). AbdruckFehler: nichts ändern (z. B. neues Foto lädt nicht)."""
        namen = [f["name"] for f in heute]
        if abdruck_gueltig(alt.get("abdruck")):
            # abgebrochener Schritt 2 (S3-2): Kennung in der Liste → nur der Name, Abdruck bleibt, kein Bildabruf
            i = nach_kennung(alt, heute)
            if i is not False and i is not None:   # Achtung: 0 == False, deshalb kein „in (False, None)“
                return google_foto_namenswechsel(alt, heute[i]["roh"], heute=self.heute), None, "Schritt 2 nachgeholt", None
        wahl: int | None = None
        vorab: dict[int, bytes] = {}
        if alt.get("name") in namen:
            wahl, wie = namen.index(alt["name"]), "Name unverändert"
        else:
            i = nach_kennung(alt, heute)
            if i is not False:
                wahl, wie = (i, "Kennung") if i is not None else (None, "Kennung fehlt in der Liste")
            else:
                fotograf = vom_fotografen(alt, heute)
                exakt = gleiche_masse(alt, heute, fotograf)
                if len(exakt) == 1:
                    wahl, wie = exakt[0], "Fotograf und Maße"
                else:
                    alt_bild = self.laden(alt["name"], "altes Foto")
                    if not alt_bild:
                        return {}, LAEDT_NICHT_MEHR, "altes Foto lädt nicht mehr", None
                    try:
                        alt_fp = abdruck_v2(alt_bild)
                    except AbdruckFehler:
                        return {}, LAEDT_NICHT_MEHR, "altes Foto nicht lesbar", None
                    kand: dict[int, dict] = {}
                    for j in exakt or fotograf or list(range(len(heute))):
                        b = self.laden(heute[j]["name"], "Bildvergleich")
                        if b:
                            try:
                                kand[j] = abdruck_v2(b)
                                vorab[j] = b
                            except AbdruckFehler:
                                continue
                    wahl, wie = treffer_v2(alt_fp, kand)
                    if wahl is None:
                        return google_foto_abdruck_nachtrag(alt, alt_bild), NICHT_UNTER_DEN_10, wie, None
        if wahl is not None:
            bild = vorab.get(wahl) or self.laden(heute[wahl]["name"], "neues Foto")
            if not bild:
                raise AbdruckFehler("neues Foto lädt nicht")
            eintrag = google_foto_eintrag(heute[wahl]["roh"], bild, heute=self.heute)
            return eintrag, None, wie, zwischeneintrag(rolle, alt, eintrag, bild)
        # Kennung fehlt in der Liste: lädt der alte Name noch, bleibt das Bild (Übergangsfrist) und bekommt den Abdruck
        alt_bild = self.laden(alt["name"], "altes Foto")
        if not alt_bild:
            return {}, LAEDT_NICHT_MEHR, wie, None
        try:
            return google_foto_abdruck_nachtrag(alt, alt_bild), NICHT_UNTER_DEN_10, wie, None
        except AbdruckFehler:
            return {}, LAEDT_NICHT_MEHR, f"{wie}, altes Foto nicht lesbar", None

    def schreiben_ort(self, o: dict, aenderungen: dict[str, tuple], alt: dict[str, dict], weg: tuple | list = ()) -> bool:
        """extras frisch lesen; nur ändern, wenn die gespeicherten Namen noch die gelesenen sind. Ggf. zwei Schritte.
        `weg`: Rollen, deren Markierung veraltet ist (Foto neu gewählt, Bild entfernt) – entfernt, wenn sie auch im
        frischen Stand nicht mehr zum gespeicherten Foto passt (Erneuerungs-Job S4)."""
        r = self.c.get(f"{self.sb_url}/rest/v1/orte", params={"select": "extras", "id": f"eq.{o['id']}"}, headers=self.sb())
        r.raise_for_status()
        ex = dict(r.json()[0]["extras"] or {})
        for rolle in aenderungen:
            if name_von(ex, rolle) != alt[rolle]["name"]:
                logger.info("%s (%s): inzwischen geändert – übersprungen", o["slug"], rolle)
                return False
        zwischen, ende = dict(ex), dict(ex)
        markierung = dict(ex.get("foto_neu_waehlen") or {})
        for rolle, (eintrag, grund, zwischeneintrag) in aenderungen.items():
            name_alt = alt[rolle]["name"]
            if eintrag:
                ende = eintrag_setzen(ende, rolle, eintrag)
                zwischen = eintrag_setzen(zwischen, rolle, zwischeneintrag or eintrag)
            markierung = markierung_setzen(markierung, rolle, grund, name_alt, self.heute)
        for rolle in weg:
            m = markierung.get(rolle)
            if rolle not in aenderungen and isinstance(m, dict) and (name_von(ex, rolle) is None or m.get("name") not in (None, name_von(ex, rolle))):
                markierung.pop(rolle)
        for stand in (zwischen, ende):
            if markierung:
                stand["foto_neu_waehlen"] = markierung
            else:
                stand.pop("foto_neu_waehlen", None)
        if ende == ex:
            self.geschrieben[o["id"]] = ex
            return True                  # nichts zu ändern
        schritte = [zwischen, ende] if zwischen != ende else [ende]
        vorher = ex                      # Stand, gegen den der jeweilige Schritt prüft
        for n, stand in enumerate(schritte, 1):
            # Bedingung über alle Foto-Rollen: die Namen, die gerade gespeichert sein müssen – für Schritt 2 also die aus
            # Schritt 1 (Fehler im ersten Schreiblauf 01.01.). Gilt auch, wenn nur eine Markierung wegfällt (S4-1).
            bedingung = foto_bedingung(o["id"], vorher)
            r = self.c.patch(f"{self.sb_url}/rest/v1/orte", params=bedingung, json={"extras": stand},
                             headers={**self.sb(), "Prefer": "return=representation"})
            r.raise_for_status()
            if len(r.json()) != 1:
                logger.info("%s: Foto inzwischen neu gewählt – Schritt %d nicht geschrieben", o["slug"], n)
                return False
            vorher = stand
        self.ergebnis["zwei Schritte (Sitemap-lastmod)"] += len(schritte) == 2
        self.geschrieben[o["id"]] = ende
        return True

    def ausfuehren(self) -> int:
        orte = self.orte()
        offen = {o["id"]: bilder_offen(o) for o in orte}
        orte = [o for o in orte if offen[o["id"]]]
        n_bilder = sum(len(b) for b in offen.values())
        logger.info("%d Orte mit %d Google-Bildern ohne Abdruck (%s, Obergrenze %d /media)", len(orte), n_bilder,
                    "SCHREIBEN" if self.schreiben else "Probe ohne Bildabrufe", self.grenze)
        media_hoechstens = 0
        abgebrochen = False
        for n, o in enumerate(orte, 1):
            bilder = offen[o["id"]]
            pid = place_id_von(o)
            if not pid:
                self.ergebnis["Orte ohne Place-ID"] += 1
                self.ergebnis["Bilder ohne Place-ID: Markierung „keine Place-ID“"] += len(bilder)
                for rolle in bilder:
                    self.markiert.append(f"{o['name']} ({rolle}): {KEINE_PLACE_ID}")
                if self.schreiben:
                    self.schreiben_versuchen(o, {r: ({}, KEINE_PLACE_ID, None) for r in bilder}, bilder)
                continue
            heute = self.fotos_heute(pid)
            if heute is None:
                self.ergebnis["Fotoliste fehlgeschlagen (Bilder)"] += len(bilder)
                continue
            if not self.schreiben:
                for rolle, alt in bilder.items():
                    fall, media = self.probe_bild(alt, heute)
                    self.ergebnis[fall] += 1
                    if fall.startswith("Kennung fehlt"):
                        # Grund erst im Schreiblauf: lädt der alte Name, „nicht mehr unter den 10“, sonst „lädt nicht mehr“
                        self.markiert.append(f"{o['name']} ({rolle}): Kennung fehlt in der Liste – Grund je nach Laden")
                    media_hoechstens += media
                continue
            aenderungen: dict[str, tuple] = {}
            try:
                for rolle, alt in bilder.items():
                    try:
                        eintrag, grund, wie, zwischen = self.bild_bearbeiten(rolle, alt, heute)
                    except AbdruckFehler as e:
                        self.ergebnis[f"unverändert ({e})"] += 1
                        continue
                    except Voruebergehend as e:
                        self.ergebnis["unverändert (Google gerade nicht erreichbar)"] += 1
                        logger.warning("%s (%s): %s lädt gerade nicht – bleibt für den nächsten Start", o["slug"], rolle, e)
                        continue
                    if grund:
                        self.ergebnis[f"markiert: {grund}"] += 1
                        self.markiert.append(f"{o['name']} ({rolle}): {grund} – {wie}")
                    else:
                        self.ergebnis[f"Abdruck: {wie.split(' (')[0]}"] += 1
                    aenderungen[rolle] = (eintrag, grund, zwischen)
            except GrenzeErreicht:
                logger.warning("Obergrenze von %d /media-Abrufen erreicht – %s und alle folgenden Orte bleiben für "
                               "den nächsten Start", self.grenze, o["slug"])
                abgebrochen = True
                break
            if aenderungen:
                self.schreiben_versuchen(o, aenderungen, bilder)
            if n % 50 == 0:
                logger.info("%d/%d Orte · %s · Abrufe %s", n, len(orte), dict(self.ergebnis), dict(self.abrufe))
        self.bericht(n_bilder, media_hoechstens, abgebrochen)
        return 1 if abgebrochen or self.ergebnis["Fotoliste fehlgeschlagen (Bilder)"] > n_bilder // 2 else 0

    def schreiben_versuchen(self, o: dict, aenderungen: dict, bilder: dict, weg: tuple | list = ()) -> None:
        try:
            ok = self.schreiben_ort(o, aenderungen, {r: bilder[r] for r in aenderungen}, weg)
            self.ergebnis["Orte geschrieben" if ok else "Orte nicht geschrieben (inzwischen geändert)"] += 1
        except (httpx.HTTPError, IndexError, KeyError) as e:
            logger.warning("Schreiben für %s fehlgeschlagen: %s", o["slug"], type(e).__name__)
            self.ergebnis["Schreibfehler"] += 1

    def bericht(self, n_bilder: int, media_hoechstens: int, abgebrochen: bool) -> None:
        print(f"\n{'GESCHRIEBEN' if self.schreiben else 'PROBE ohne Bildabrufe – nichts geschrieben'}"
              f"{' – ABGEBROCHEN (Obergrenze), bitte erneut starten' if abgebrochen else ''}")
        print(f"Bilder ohne Abdruck zu Beginn: {n_bilder}")
        print("Abrufe: " + ", ".join(f"{v} × {k}" for k, v in sorted(self.abrufe.items())))
        if not self.schreiben:
            print(f"/media im Schreiblauf höchstens: {media_hoechstens} (Obergrenze {self.grenze})")
        for k, v in sorted(self.ergebnis.items()):
            print(f"  {k}: {v}")
        if self.markiert:
            print(f"{'Markiert' if self.schreiben else 'Würde markiert'} ({len(self.markiert)}):")
            for m in self.markiert:
                print(f"  - {m}")


def main() -> None:
    p = argparse.ArgumentParser(description="Erstbefüllung: Kennung und Abdruck für alle Google-Fotos (Plan S3)")
    p.add_argument("--env", help="optional: .env-Datei (lokal); sonst Umgebungsvariablen")
    p.add_argument("--schreiben", action="store_true", help="schreibt – nur zusammen mit GOOGLE_FOTOS_ERNEUERN=1")
    p.add_argument("--grenze", type=int, default=GRENZE_STANDARD,
                   help=f"höchstens so viele /media-Abrufe (Standard und Maximum {GRENZE_STANDARD})")
    p.add_argument("--nur", help="nur diese Orte (Slugs, durch Komma getrennt) – für einen ersten kleinen Lauf")
    a = p.parse_args()
    env = {**os.environ, **(dotenv_values(a.env) if a.env else {})}
    sb_url = (env.get("SUPABASE_URL") or "").rstrip("/")
    dienst, lese, g_key = env.get("SUPABASE_SERVICE_KEY") or "", env.get("SUPABASE_KEY") or "", env.get("GOOGLE_PLACES_API_KEY") or ""
    schreiben = a.schreiben and env.get("GOOGLE_FOTOS_ERNEUERN") == "1"
    if a.schreiben and not schreiben:
        logger.warning("--schreiben ohne GOOGLE_FOTOS_ERNEUERN=1 – es läuft nur die Probe")
    sb_key = dienst if schreiben else (dienst or lese)
    if not (sb_url.startswith("https://") and sb_key and g_key):
        sys.exit("SUPABASE_URL, SUPABASE_SERVICE_KEY (zum Schreiben) oder GOOGLE_PLACES_API_KEY fehlt")
    grenze = max(0, min(a.grenze, GRENZE_STANDARD))
    nur = {s.strip() for s in a.nur.split(",") if s.strip()} if a.nur else None
    sys.exit(Nachtrag(sb_url, sb_key, g_key, schreiben, grenze, nur).ausfuehren())


if __name__ == "__main__":
    main()
