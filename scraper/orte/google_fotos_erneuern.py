"""
google_fotos_erneuern.py – DiesDasDüsseldorf

Täglicher Erneuerungs-Job für die gespeicherten Google-Fotos (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md,
Schritt S4; Regeln in Abschnitt 3). Google vergibt bei jeder Place-Details-Abfrage neue Foto-Namen, alte laufen nach
einigen Wochen ab. Seit S3 hat jedes genutzte Bild eine feste Kennung (aus googleMapsUri) und einen Fingerabdruck
(Abdruck v2); damit findet der Job das gewählte Foto fast immer ohne Bildabruf wieder.

Bilder je aktivem Ort (ohne Spielstätten, mit Spielplätzen): Titelbild (extras.google_foto, nur ohne eigenes bild_url),
Essensbild (extras.bild_zweit, art = google), Spielplatz-Zusatzbilder (extras.bilder_weitere[n], art = google). Place-ID
nach der gemeinsamen Regel (Spalte, sonst extras.spielplatz.google.place_id); ohne → Markierung „keine Place-ID“.

Je Bild (Abschnitt 3):
1. Gespeicherte Kennung steht in der heutigen Liste → dasselbe Foto. Ist der Name älter als 7 Tage (name_datum), wird
   der neue eingetragen (google_foto_namenswechsel: Kennung und Abdruck bleiben, kein Bildabruf). Eine Markierung wird
   zurückgenommen („Kennung wieder da“).
2. Kennung fehlt in der Liste → unter den Fotos desselben Fotografen nach demselben Bild suchen (beim ersten Fehlen alle
   seine Fotos, danach täglich nur die mit denselben Maßen). Abdruck-Abstand 0 = dasselbe Bild unter neuer Kennung →
   automatisch übernommen (F7, Auftraggeber 02.01.2027). Sonst Markierung „nicht mehr unter den 10“; ein nur ähnliches
   Bild nennt der Bericht beim ersten Fehlen als Hinweis.
   Massen-Schutz: fehlt die Kennung neu bei mindestens 20 Bildern und mehr als 5 % der Bilder mit Kennung, markiert der
   Job nichts, sucht diese Bilder über den gespeicherten Abdruck, trägt nur eindeutige Treffer ein und schickt einen Alarm.
3. Keine Kennung gespeichert (Ausnahmen) → heutige Fotos laden und mit dem gespeicherten Abdruck vergleichen (das alte
   Foto muss nicht laden). Eindeutig → neuer Name, Kennung, Abdruck; sonst Markierung. Schon markierte Bilder ohne
   Kennung werden nicht jeden Tag neu verglichen (Kosten), nur nach Regel 4 geprüft.
4. Übergangsfrist: Jedes Bild mit „nicht mehr unter den 10“ wird täglich mit einem /media-Abruf seines gespeicherten
   Namens geprüft. Lehnt Google ihn ab (400/403/404/410) → „lädt nicht mehr“ (die Website blendet es aus, S5). Ein
   vorübergehender Fehler ändert nichts.
Sicherheitsnetz: Ein Bild ohne Abdruck (sollte seit S2 nicht entstehen) bekommt ihn nach dem Weg der Erstbefüllung
(google_fotos_abdruck_nachtrag.py). Bilder mit „lädt nicht mehr“ kosten nichts, bis ihre Kennung wieder auftaucht.

Geschrieben wird je Ort nur, wenn die gespeicherten Namen noch die gelesenen sind (Bedingung je Rolle); bei Titel- oder
Essensbild ohne bisherige Kennung in zwei Schritten (Sitemap-lastmod, wie S3). Veraltete Markierungen (Foto neu gewählt,
Bild entfernt) werden entfernt.

Kosten (F1): Fotolisten sind kostenlos (Feld photos); /media-Abrufe nur für Regel 2 (gleiches Bild, Hinweis), 3, 4 und das
Sicherheitsnetz. Notbremse: höchstens 3.000 /media-Abrufe je Lauf – wird sie erreicht, endet der Lauf nach dem letzten
vollständigen Ort, meldet das sofort und endet mit Code 1.

Mails an hallo@diesdas.events (F3) über den SMTP-Weg der Lauf-Warnungen (SMTP_HOST, SMTP_PORT, SMTP_BENUTZER,
SMTP_PASSWORT; fehlen sie, wird nur geloggt):
- sofort: „Name zu alt“ (ein nicht markiertes Bild hat nach dem Lauf einen Namen älter als 12 Tage), Massen-Schutz,
  Notbremse;
- Wochenmail montags (holt eine ausgefallene nach): neue Markierungen der Woche je Grund, offene gesamt, bald endende
  Übergangsfristen.
Herzschlag: Nach jedem Schreiblauf Datum und Kennzahlen in public.job_herzschlag (database/job_herzschlag_2027-01-01.sql);
fehlt die Tabelle, läuft der Job trotzdem (Warnung im Log).

Schalter: geschrieben wird nur mit --schreiben UND GOOGLE_FOTOS_ERNEUERN=1 (GitHub-Variable). Sonst Probe: nur die
kostenlosen Fotolisten, KEIN Bildabruf, nichts geschrieben, keine Mail; gezählt wird, was der Schreiblauf täte.

Die Bilder werden nirgends gespeichert; Bytes liegen nur im Arbeitsspeicher und werden gleich verworfen.

Nutzung:
  python -X utf8 -m scraper.orte.google_fotos_erneuern --env C:/Claude_DDD/.env            → Probe (lokal)
  python -X utf8 -m scraper.orte.google_fotos_erneuern --schreiben                          → GitHub-Job (täglich)
"""
from __future__ import annotations

import argparse
import logging
import os
import sys
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from email.message import EmailMessage
from email.utils import formatdate, make_msgid

import httpx
from dotenv import dotenv_values

from scraper.orte.foto_abdruck import (
    AbdruckFehler,
    abdruck_gueltig,
    abdruck_v2,
    abstand,
    google_foto_eintrag,
    google_foto_namenswechsel,
    place_id_von,
)
from scraper.orte.foto_markierung import KEINE_PLACE_ID, LAEDT_NICHT_MEHR, NICHT_UNTER_DEN_10, markierung_art
from scraper.orte.google_fotos_abdruck_nachtrag import (
    GrenzeErreicht,
    Nachtrag,
    Voruebergehend,
    treffer_v2,
    zwischeneintrag,
)
from scraper.orte.google_fotos_gemeinsam import gleiche_masse, nach_kennung, vom_fotografen

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
logger = logging.getLogger(__name__)
logging.getLogger("httpx").setLevel(logging.WARNING)

NOTBREMSE = 3000                  # höchstens so viele /media-Abrufe je Lauf (F1)
ERNEUERN_TAGE = 7                 # Namen ab diesem Alter erneuern (F2)
ALARM_TAGE = 12                   # älter → Sofortalarm „Name zu alt“
MASSEN_MIN = 20                   # Massen-Schutz: mindestens so viele neu fehlende Kennungen …
MASSEN_ANTEIL = 0.05              # … und mehr als dieser Anteil der Bilder mit Kennung (N7)
SICHTBAR_TAGE = 14                # Schätzung „noch sichtbar bis ca.“ wie web/lib/foto-markierung.ts
BALD_TAGE = 7                     # Wochenmail: Übergangsfristen, die in so vielen Tagen enden
JOB = "google_fotos"
EMPFAENGER = "hallo@diesdas.events"
ADMIN = "https://admin.diesdas.events/admin/orte"
BLEIBT = object()                 # Markierung unverändert lassen


class ProbeAbruf(Exception):
    """Probe: an dieser Stelle bräuchte der Schreiblauf einen /media-Abruf – die Probe macht keinen."""


# ── reine Hilfsfunktionen (getestet in tests/test_google_fotos_erneuern.py) ──────────────────────

def bilder_des_orts(o: dict) -> dict[str, dict]:
    """Genutzte Google-Bilder eines Orts je Rolle (Titel nur ohne eigenes bild_url, wie die Website)."""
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


def markierung_von(markierung, rolle: str, name: str | None) -> dict | None:
    """Die Markierung einer Rolle, wenn sie für das gespeicherte Foto gilt (ohne `name` gilt sie)."""
    m = markierung.get(rolle) if isinstance(markierung, dict) else None
    if not isinstance(m, dict) or m.get("name") not in (None, name):
        return None
    return m


def datum_von(wert) -> date | None:
    try:
        return date.fromisoformat(wert) if isinstance(wert, str) else None
    except ValueError:
        return None


def faellig(g: dict, heute: date) -> bool:
    """Name erneuern? Ohne gültiges name_datum sofort, sonst ab 7 Tagen (F2)."""
    d = datum_von(g.get("name_datum"))
    return d is None or (heute - d).days >= ERNEUERN_TAGE


def zu_alt(g: dict, heute: date) -> bool:
    """Alarm „Name zu alt“: ohne name_datum oder älter als 12 Tage."""
    d = datum_von(g.get("name_datum"))
    return d is None or (heute - d).days > ALARM_TAGE


def massen_schutz(neu_fehlend: int, mit_kennung: int) -> bool:
    """Massen-Schutz (N7): mindestens 20 neu fehlende Kennungen UND mehr als 5 % der Bilder mit Kennung."""
    return neu_fehlend >= MASSEN_MIN and neu_fehlend > MASSEN_ANTEIL * mit_kennung


def sichtbar_bis_ca(art: str, datum: str | None) -> str | None:
    """Schätzung „noch sichtbar bis ca.“ (wie sichtbarBisCa in web/lib/foto-markierung.ts)."""
    d = datum_von(datum)
    if art == LAEDT_NICHT_MEHR or d is None:
        return None
    return (d + timedelta(days=SICHTBAR_TAGE)).isoformat()


def rolle_text(rolle: str) -> str:
    if rolle == "titel":
        return "Titelbild"
    if rolle == "zweit":
        return "Essens-/Getränkebild"
    return f"Zusatzbild {int(rolle.split(':')[1]) + 1}"


def de(datum: str) -> str:
    return ".".join(reversed(datum.split("-")))


def wochenmail_faellig(heute: date, letzte: date | None, bekannt: bool) -> bool:
    """Montags; eine ausgefallene Wochenmail holt der nächste Lauf nach (nur mit bekanntem Herzschlag)."""
    if letzte == heute:
        return False
    if heute.weekday() == 0:
        return True
    return bekannt and letzte is not None and (heute - letzte).days >= 7


def offene_markierungen(orte: list[dict]) -> list[dict]:
    """Alle geltenden Markierungen: [{id, name, rolle, grund, art, datum}] (Orte mit ihrem Stand nach dem Lauf)."""
    aus = []
    for o in orte:
        ex = o.get("extras") or {}
        for rolle, g in bilder_des_orts(o).items():
            m = markierung_von(ex.get("foto_neu_waehlen"), rolle, g.get("name"))
            if m:
                aus.append({"id": o["id"], "name": o.get("name") or o.get("slug"), "rolle": rolle,
                            "grund": m.get("grund") or "ohne Angabe", "art": markierung_art(m.get("grund")),
                            "datum": m.get("datum") if datum_von(m.get("datum")) else None})
    return aus


def wochenmail_zeilen(offen: list[dict], heute: date) -> list[str]:
    """Text der Wochenmail (F3): neue Markierungen der Woche je Grund, offene gesamt, bald endende Übergangsfristen."""
    seit = (heute - timedelta(days=7)).isoformat()
    arten = Counter(m["art"] for m in offen)
    zeilen = [f"Offene Markierungen „Foto neu wählen“: {len(offen)}"
              + (" (" + ", ".join(f"{a}: {arten[a]}" for a in (LAEDT_NICHT_MEHR, NICHT_UNTER_DEN_10, KEINE_PLACE_ID) if arten[a]) + ")" if offen else "")]
    neu = sorted((m for m in offen if m["datum"] and m["datum"] >= seit), key=lambda m: (m["art"], m["name"]))
    zeilen.append("")
    zeilen.append(f"Neu seit {de(seit)}: {len(neu)}")
    for art in (LAEDT_NICHT_MEHR, NICHT_UNTER_DEN_10, KEINE_PLACE_ID):
        teil = [m for m in neu if m["art"] == art]
        if teil:
            zeilen.append(f"{art} ({len(teil)}):")
            zeilen += [f"- {m['name']} ({rolle_text(m['rolle'])}), seit {de(m['datum'])}: {ADMIN}/{m['id']}#bild" for m in teil]
    bis = (heute + timedelta(days=BALD_TAGE)).isoformat()
    bald = []
    for m in offen:
        s = sichtbar_bis_ca(m["art"], m["datum"])
        if s and s <= bis:
            bald.append((s, m))
    bald.sort(key=lambda t: (t[0], t[1]["name"]))
    zeilen.append("")
    zeilen.append(f"Übergangsfrist endet bald (sichtbar bis ca. {de(bis)} oder früher): {len(bald)}")
    zeilen += [f"- {m['name']} ({rolle_text(m['rolle'])}), bis ca. {de(s)}: {ADMIN}/{m['id']}#bild" for s, m in bald]
    zeilen.append("")
    zeilen.append(f"Alle offenen im Admin: {ADMIN}?filter=foto_neu")
    return zeilen


# ── Lauf ─────────────────────────────────────────────────────────────────────────────────────

class Job(Nachtrag):
    """Täglicher Lauf. Lese-, Lade- und Schreibwege (frisches Lesen, Bedingung je Rolle, zwei Schritte, Obergrenze)
    kommen aus der Erstbefüllung (Nachtrag)."""

    def __init__(self, sb_url: str, sb_key: str, g_key: str, schreiben: bool, grenze: int = NOTBREMSE,
                 nur: set[str] | None = None, smtp: dict | None = None):
        super().__init__(sb_url, sb_key, g_key, schreiben, grenze, nur)
        self.smtp = smtp or {}
        self.massen = False
        self.hinweise: list[str] = []
        self.alarme: list[tuple[str, list[str]]] = []
        self.mails: list[str] = []

    def laden(self, name: str, art: str) -> bytes | None:
        if not self.schreiben:
            self.abrufe[f"Schreiblauf bräuchte /media {art}"] += 1
            raise ProbeAbruf(art)
        return super().laden(name, art)

    # ── Regeln je Bild ─────────────────────────────────────────────────────────────────────

    def uebergang(self, alt: dict, wie: str) -> tuple:
        """Regel 4: gespeicherten Namen laden. Abgelehnt → „lädt nicht mehr“, sonst „nicht mehr unter den 10“."""
        try:
            bild = self.laden(alt["name"], "Übergangsfrist")
        except Voruebergehend:
            return None, NICHT_UNTER_DEN_10, f"{wie}, Prüfung des Namens gerade nicht möglich", None
        if not bild:
            return None, LAEDT_NICHT_MEHR, wie, None
        return None, NICHT_UNTER_DEN_10, wie, None

    def abdruck_suche(self, rolle: str, alt: dict, heute: list[dict], pool: list[int]) -> tuple:
        """Heutige Fotos laden und mit dem gespeicherten Abdruck vergleichen → (Eintrag, Begründung, Zwischeneintrag)."""
        kand, vorab = {}, {}
        for j in pool:
            b = self.laden(heute[j]["name"], "Bildvergleich")
            if b:
                try:
                    kand[j], vorab[j] = abdruck_v2(b), b
                except AbdruckFehler:
                    continue
        wahl, wie = treffer_v2(alt["abdruck"], kand)
        if wahl is None:
            return None, wie, None
        eintrag = google_foto_eintrag(heute[wahl]["roh"], vorab[wahl], heute=self.heute)
        return eintrag, wie, zwischeneintrag(rolle, alt, eintrag, vorab[wahl])

    def bild_pruefen(self, rolle: str, alt: dict, heute: list[dict], markierung: dict) -> tuple:
        """→ (neuer Eintrag oder None = unverändert, Grund | None = Markierung weg | BLEIBT, Begründung, Zwischeneintrag)."""
        m = markierung_von(markierung, rolle, alt.get("name"))
        art = markierung_art(m.get("grund")) if m else None
        namen = [f["name"] for f in heute]
        i = nach_kennung(alt, heute)

        if not abdruck_gueltig(alt.get("abdruck")):
            if art == LAEDT_NICHT_MEHR:
                if i is False or i is None:
                    return None, BLEIBT, "lädt nicht mehr (ohne Abdruck)", None
                bild = self.laden(heute[i]["name"], "neues Foto")
                if not bild:
                    return None, BLEIBT, "lädt nicht mehr (ohne Abdruck)", None
                return google_foto_eintrag(heute[i]["roh"], bild, heute=self.heute), None, "Kennung wieder da", None
            eintrag, grund, wie, zwischen = self.bild_bearbeiten(rolle, alt, heute)   # Weg der Erstbefüllung
            return eintrag or None, grund, f"Sicherheitsnetz: {wie}", zwischen

        if i is not False:                                        # Regel 1 und 2: Kennung gespeichert
            if i is not None:
                neu = heute[i]
                if m:
                    eintrag = google_foto_namenswechsel(alt, neu["roh"], heute=self.heute) \
                        if neu["name"] != alt["name"] or faellig(alt, self.heute) else None
                    return eintrag, None, "Kennung wieder da", None
                if not faellig(alt, self.heute):
                    return None, BLEIBT, "Name noch frisch", None
                return google_foto_namenswechsel(alt, neu["roh"], heute=self.heute), BLEIBT, "Namenswechsel", None
            if self.massen:                                       # Massen-Schutz: nicht markieren, nur suchen
                eintrag, wie, zwischen = self.abdruck_suche(rolle, alt, heute, list(range(len(heute))))
                return eintrag, BLEIBT, f"Massen-Schutz: {wie}", zwischen
            if art == LAEDT_NICHT_MEHR:
                return None, BLEIBT, "lädt nicht mehr", None
            gleich = self.gleiches_bild_suchen(rolle, alt, heute, erstes=m is None)
            if gleich:                                            # dasselbe Bild unter neuer Kennung → übernehmen
                return gleich[0], None, "gleiches Bild unter neuer Kennung übernommen (Abstand 0)", gleich[1]
            if m is None and not self.schreiben:                  # Probe: Markierung mitzählen (S4-2)
                # Obergrenze: die Probe lädt keine Bilder, eine Übernahme (F7) sieht erst der Schreiblauf (Cursor F7-2)
                self.ergebnis["Probe: würde markieren oder übernehmen (Kennung fehlt)"] += 1
            return self.uebergang(alt, "Kennung fehlt in der Liste")

        # Regel 3: keine Kennung gespeichert, aber ein Abdruck
        if alt.get("name") in namen:
            j = namen.index(alt["name"])
            if heute[j].get("kennung"):
                bild = self.laden(heute[j]["name"], "neues Foto")
                if bild:
                    return google_foto_eintrag(heute[j]["roh"], bild, heute=self.heute), None, "Kennung nachgetragen", None
            return None, None if m else BLEIBT, "Name unverändert", None
        if art == LAEDT_NICHT_MEHR:
            return None, BLEIBT, "lädt nicht mehr", None
        if m:
            return self.uebergang(alt, "ohne Kennung, schon markiert")
        fotograf = vom_fotografen(alt, heute)
        exakt = gleiche_masse(alt, heute, fotograf)
        eintrag, wie, zwischen = self.abdruck_suche(rolle, alt, heute, exakt or fotograf or list(range(len(heute))))
        if eintrag:
            return eintrag, None, f"ohne Kennung: {wie}", zwischen
        return self.uebergang(alt, f"ohne Kennung: {wie}")

    def gleiches_bild_suchen(self, rolle: str, alt: dict, heute: list[dict], erstes: bool) -> tuple | None:
        """Regel 2: Kennung fehlt. Unter den heutigen Fotos desselben Fotografen nach demselben Bild suchen.

        Abstand 0 zum gespeicherten Abdruck = dasselbe Bild unter neuer Kennung (vom Betrieb neu hochgeladen) →
        (Eintrag, Zwischeneintrag) zum automatischen Übernehmen (Auftraggeber 02.01.2027). Sonst None; beim ersten
        Fehlen (`erstes`) ein ähnliches Bild nur als Hinweis im Bericht. Schon markierte Bilder vergleichen nur mit
        Fotos derselben Maße desselben Fotografen (wenige /media am Tag)."""
        pool = vom_fotografen(alt, heute)
        if not erstes:
            pool = gleiche_masse(alt, heute, pool)
        if not pool:
            return None
        kand, vorab = {}, {}
        for j in pool:
            try:
                b = self.laden(heute[j]["name"], "Hinweis" if erstes else "gleiches Bild")
            except (Voruebergehend, ProbeAbruf):   # Probe: Abruf ist gezählt, Regel 4 danach trotzdem zählen (S4-2)
                return None
            if b:
                try:
                    kand[j], vorab[j] = abdruck_v2(b), b
                except AbdruckFehler:
                    continue
        gleich = [j for j, fp in kand.items() if abstand(alt["abdruck"], fp) == 0]
        if gleich:
            j = gleich[0]                          # mehrere mit Abstand 0 sind dasselbe Bild doppelt
            eintrag = google_foto_eintrag(heute[j]["roh"], vorab[j], heute=self.heute)
            return eintrag, zwischeneintrag(rolle, alt, eintrag, vorab[j])
        if erstes:
            wahl, wie = treffer_v2(alt["abdruck"], kand)
            if wahl is not None:
                self.hinweise.append(f"{alt['name'][-12:]}: ähnliches Foto desselben Fotografen in der Liste ({wie}) – "
                                     "nicht eingetragen, bitte im Admin prüfen")
        return None

    # ── Ablauf ─────────────────────────────────────────────────────────────────────────────

    def ausfuehren(self) -> int:
        orte = self.orte()
        logger.info("%d aktive Orte geladen (%s, Notbremse %d /media)", len(orte),
                    "SCHREIBEN" if self.schreiben else "Probe ohne Bildabrufe", self.grenze)
        bilder = {o["id"]: bilder_des_orts(o) for o in orte}
        listen: dict[str, list[dict] | None] = {}
        for n, o in enumerate(orte, 1):
            pid = place_id_von(o)
            if bilder[o["id"]] and pid:
                listen[o["id"]] = self.fotos_heute(pid)
            if n % 200 == 0:
                logger.info("%d/%d Fotolisten geladen", n, len(orte))

        # Massen-Schutz vor jeder Änderung entscheiden
        mit_kennung = neu_fehlend = 0
        for o in orte:
            heute = listen.get(o["id"])
            if not heute:
                continue
            markierung = (o.get("extras") or {}).get("foto_neu_waehlen")
            for rolle, alt in bilder[o["id"]].items():
                i = nach_kennung(alt, heute) if abdruck_gueltig(alt.get("abdruck")) else False
                if i is False:
                    continue
                mit_kennung += 1
                if i is None and not markierung_von(markierung, rolle, alt.get("name")):
                    neu_fehlend += 1
        self.massen = massen_schutz(neu_fehlend, mit_kennung)
        self.ergebnis["Kennung neu fehlend"] = neu_fehlend
        if self.massen:
            logger.warning("Massen-Schutz: Kennung fehlt neu bei %d von %d Bildern – keine Markierungen", neu_fehlend, mit_kennung)
            self.alarme.append(("Massen-Schutz", [
                f"Die Kennung fehlt heute neu bei {neu_fehlend} von {mit_kennung} Bildern mit Kennung.",
                "Der Job hat deshalb nichts markiert und diese Bilder nur über den Abdruck gesucht (eindeutige Treffer",
                "eingetragen, sonst unverändert). Mögliche Ursache: Google hat das Format von googleMapsUri geändert.",
                "Bitte scraper/orte/foto_kennung.py prüfen."]))

        abgebrochen = False
        for n, o in enumerate(orte, 1):
            if not self.ort_bearbeiten(o, bilder[o["id"]], listen.get(o["id"])):
                abgebrochen = True
                break
            if n % 100 == 0:
                logger.info("%d/%d Orte · %s · Abrufe %s", n, len(orte), dict(self.ergebnis), dict(self.abrufe))
        if abgebrochen:
            self.alarme.append(("Notbremse", [
                f"Der Lauf hat die Notbremse von {self.grenze} Bildabrufen erreicht und wurde abgebrochen.",
                "Die übrigen Orte kommen im nächsten Lauf dran. Ursache im Log des Workflows „Google-Fotos erneuern“ prüfen."]))

        stand = [{**o, "extras": self.geschrieben.get(o["id"], o.get("extras") or {})} for o in orte]
        if self.schreiben:
            self.name_zu_alt(stand)
        self.bericht_drucken(abgebrochen)
        if self.schreiben:
            self.mails_und_herzschlag(stand, abgebrochen)
        fehl = self.ergebnis["Fotoliste fehlgeschlagen (Bilder)"]
        return 1 if abgebrochen or fehl > sum(len(b) for b in bilder.values()) // 2 else 0

    def ort_bearbeiten(self, o: dict, bilder: dict, heute: list[dict] | None) -> bool:
        """Ein Ort; False nur, wenn die Notbremse greift (dann wird dieser Ort nicht geschrieben)."""
        ex = o.get("extras") or {}
        markierung = ex.get("foto_neu_waehlen") if isinstance(ex.get("foto_neu_waehlen"), dict) else {}
        veraltet = veraltete_markierungen(markierung, bilder)
        self.ergebnis["Markierung erledigt (entfernt)"] += len(veraltet)
        aenderungen: dict[str, tuple] = {}
        if bilder and not place_id_von(o):
            for rolle, alt in bilder.items():
                m = markierung_von(markierung, rolle, alt.get("name"))
                if not (m and m.get("grund") == KEINE_PLACE_ID):
                    aenderungen[rolle] = ({}, KEINE_PLACE_ID, None)
                    self.markiert.append(f"{o['name']} ({rolle_text(rolle)}): {KEINE_PLACE_ID}")
                self.ergebnis["Bilder ohne Place-ID"] += 1
        elif bilder and heute is None:
            self.ergebnis["Fotoliste fehlgeschlagen (Bilder)"] += len(bilder)
        elif bilder:
            try:
                for rolle, alt in bilder.items():
                    aenderung = self.rolle_bearbeiten(o, rolle, alt, heute, markierung)
                    if aenderung:
                        aenderungen[rolle] = aenderung
            except GrenzeErreicht:
                logger.warning("Notbremse (%d /media) erreicht – %s und alle folgenden Orte bleiben für den nächsten Lauf",
                               self.grenze, o["slug"])
                return False
        if (aenderungen or veraltet) and self.schreiben:
            self.schreiben_versuchen(o, aenderungen, bilder, veraltet)
        return True

    def rolle_bearbeiten(self, o: dict, rolle: str, alt: dict, heute: list[dict], markierung: dict) -> tuple | None:
        """Ein Bild → Änderung (Eintrag, Grund, Zwischeneintrag) für schreiben_ort, oder None (nichts zu tun)."""
        try:
            eintrag, grund, wie, zwischen = self.bild_pruefen(rolle, alt, heute, markierung)
        except ProbeAbruf as e:
            self.ergebnis[f"Probe: bräuchte Bildabruf ({e})"] += 1
            return None
        except AbdruckFehler as e:
            self.ergebnis[f"unverändert ({e})"] += 1
            return None
        except Voruebergehend as e:
            self.ergebnis["unverändert (Google gerade nicht erreichbar)"] += 1
            logger.warning("%s (%s): %s lädt gerade nicht – bleibt für den nächsten Lauf", o["slug"], rolle, e)
            return None
        m = markierung_von(markierung, rolle, alt.get("name"))
        bisher = m.get("grund") if m else None
        grund_neu = bisher if grund is BLEIBT else grund
        self.ergebnis[wie.split(" (")[0]] += 1
        if wie.startswith("gleiches Bild"):
            self.hinweise.append(f"{o['name']} ({rolle_text(rolle)}): {wie}")
        if grund_neu and grund_neu != bisher:
            self.ergebnis[f"markiert: {grund_neu}"] += 1
            self.markiert.append(f"{o['name']} ({rolle_text(rolle)}): {grund_neu} – {wie}")
        elif bisher and not grund_neu:
            self.ergebnis["Markierung zurückgenommen"] += 1
        if not eintrag and grund_neu == bisher:
            return None
        return (eintrag or {}, grund_neu, zwischen)

    # ── Alarme, Mails, Herzschlag ──────────────────────────────────────────────────────────

    def name_zu_alt(self, stand: list[dict]) -> None:
        zu_alte = []
        for o in stand:
            markierung = (o.get("extras") or {}).get("foto_neu_waehlen")
            for rolle, g in bilder_des_orts(o).items():
                if not markierung_von(markierung, rolle, g.get("name")) and zu_alt(g, self.heute):
                    zu_alte.append(f"- {o.get('name') or o['slug']} ({rolle_text(rolle)}): Name vom "
                                   f"{de(g['name_datum']) if datum_von(g.get('name_datum')) else 'unbekannt'} – {ADMIN}/{o['id']}#bild")
        self.ergebnis["Name zu alt (Alarm)"] = len(zu_alte)
        if zu_alte:
            self.alarme.append(("Name zu alt", [
                f"{len(zu_alte)} nicht markierte Bilder haben nach dem Lauf einen Namen, der älter als {ALARM_TAGE} Tage ist.",
                "Google lässt solche Namen bald ablaufen. Ursache: Läufe ausgefallen, Google nicht erreichbar oder ein Fehler",
                "im Job (Log des Workflows „Google-Fotos erneuern“).", "", *zu_alte[:100]]))

    def mail_senden(self, betreff: str, zeilen: list[str]) -> bool:
        host, benutzer, passwort = self.smtp.get("SMTP_HOST"), self.smtp.get("SMTP_BENUTZER"), self.smtp.get("SMTP_PASSWORT")
        if not (host and benutzer and passwort):
            logger.warning("Mail „%s“ nicht verschickt: SMTP-Zugang fehlt in der Umgebung", betreff)
            return False
        try:
            from pipeline.geburtstag_mails import ABSENDER, Versender
            m = EmailMessage()
            m["From"], m["To"], m["Subject"] = ABSENDER, EMPFAENGER, f"[dies.das] {betreff}"
            m["Date"], m["Message-ID"] = formatdate(localtime=False), make_msgid(domain="diesdas.events")
            m.set_content("\n".join(zeilen))
            with Versender(host, int(self.smtp.get("SMTP_PORT") or 587), benutzer, passwort) as v:
                v.senden(m)
            logger.info("Mail „%s“ an %s verschickt", betreff, EMPFAENGER)
            return True
        except Exception as e:  # noqa: BLE001 – eine Mail darf den Lauf nicht kippen
            logger.warning("Mail „%s“ fehlgeschlagen: %s", betreff, type(e).__name__)
            return False

    def herzschlag_lesen(self) -> tuple[date | None, bool]:
        """(letzte Wochenmail, Tabelle lesbar)."""
        try:
            r = self.c.get(f"{self.sb_url}/rest/v1/job_herzschlag", params={"select": "wochenmail_am", "job": f"eq.{JOB}"},
                           headers=self.sb())
            r.raise_for_status()
            zeilen = r.json()
            return (datum_von(zeilen[0].get("wochenmail_am")) if zeilen else None), True
        except (httpx.HTTPError, ValueError, KeyError, IndexError) as e:
            logger.warning("Herzschlag nicht lesbar (database/job_herzschlag_2027-01-01.sql ausgeführt?): %s", type(e).__name__)
            return None, False

    def herzschlag_schreiben(self, kennzahlen: dict, wochenmail_am: date | None) -> None:
        zeile = {"job": JOB, "letzter_lauf": datetime.now(timezone.utc).isoformat(), "kennzahlen": kennzahlen}
        if wochenmail_am:
            zeile["wochenmail_am"] = wochenmail_am.isoformat()
        try:
            self.c.post(f"{self.sb_url}/rest/v1/job_herzschlag", json=zeile,
                        headers={**self.sb(), "Prefer": "resolution=merge-duplicates"}).raise_for_status()
        except httpx.HTTPError as e:
            logger.warning("Herzschlag nicht geschrieben: %s", type(e).__name__)

    def mails_und_herzschlag(self, stand: list[dict], abgebrochen: bool) -> None:
        for titel, zeilen in self.alarme:
            self.mails.append(titel)
            self.mail_senden(f"Google-Fotos: Alarm „{titel}“", [*zeilen, "", f"Lauf vom {de(self.heute.isoformat())}."])
        letzte, bekannt = self.herzschlag_lesen()
        wochenmail = None
        if wochenmail_faellig(self.heute, letzte, bekannt):
            zeilen = wochenmail_zeilen(offene_markierungen(stand), self.heute)
            if self.hinweise:
                zeilen += ["", "Hinweise aus dem Lauf:", *[f"- {h}" for h in self.hinweise]]
            self.mails.append("Wochenmail")
            if self.mail_senden("Google-Fotos: Wochenübersicht", zeilen):
                wochenmail = self.heute
        self.herzschlag_schreiben({"abrufe": dict(self.abrufe), "ergebnis": dict(self.ergebnis), "abgebrochen": abgebrochen,
                                   "massen_schutz": self.massen, "alarme": [t for t, _ in self.alarme]}, wochenmail)

    def bericht_drucken(self, abgebrochen: bool) -> None:
        print(f"\n{'GESCHRIEBEN' if self.schreiben else 'PROBE ohne Bildabrufe – nichts geschrieben'}"
              f"{' – ABGEBROCHEN (Notbremse)' if abgebrochen else ''}{' – MASSEN-SCHUTZ' if self.massen else ''}")
        print("Abrufe: " + ", ".join(f"{v} × {k}" for k, v in sorted(self.abrufe.items())))
        for k, v in sorted(self.ergebnis.items()):
            print(f"  {k}: {v}")
        if self.markiert:
            print(f"{'Neu markiert' if self.schreiben else 'Würde markiert'} ({len(self.markiert)}):")
            for m in self.markiert:
                print(f"  - {m}")
        for h in self.hinweise:
            print(f"Hinweis: {h}")
        for titel, _ in self.alarme:
            print(f"ALARM: {titel}")


def main() -> None:
    p = argparse.ArgumentParser(description="Google-Foto-Namen täglich erneuern (Plan Fingerabdruck S4)")
    p.add_argument("--env", help="optional: .env-Datei (lokal); sonst Umgebungsvariablen (GitHub)")
    p.add_argument("--schreiben", action="store_true", help="schreibt – nur zusammen mit GOOGLE_FOTOS_ERNEUERN=1")
    p.add_argument("--nur", help="nur diese Orte (Slugs, durch Komma getrennt)")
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
    nur = {s.strip() for s in a.nur.split(",") if s.strip()} if a.nur else None
    smtp = {k: env.get(k) for k in ("SMTP_HOST", "SMTP_PORT", "SMTP_BENUTZER", "SMTP_PASSWORT")}
    sys.exit(Job(sb_url, sb_key, g_key, schreiben, NOTBREMSE, nur, smtp).ausfuehren())


if __name__ == "__main__":
    main()
