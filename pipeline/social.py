"""
social.py – DiesDasDüsseldorf
Social-Job (Plan docs/plan-social-2026-11-25.md, Schritt 5; Abschnitte 5.2, 5.3, 7, 8, E2, E7, E11, E16).
Stufe 2a (docs/plan-social-stufe2a-2026-12-02.md, Schritt 4): Serie, Typ und Folienplan kommen aus der Auswahl-Route
(F2, F19); Folien je Serie (F1, F18, F39), Rotation des Titel-Layouts (F4, F4a, F32, F35), Aufhänger (F8, F8a, F34),
Captions je Serie, Vergleich über alle Folienarten (F22, F30, F38), event_ids über post_events (F14), einmaliger
Neuaufbau (F17, --neu-aufbauen).

Der Job bereitet nur vor, veröffentlicht wird ausschließlich vom Takt der Website (E9). Er braucht keinen Meta-Token.

Aufgaben:
  vorschlaege  Vorschläge für die nächsten Tage (Wochenplan aus social_einstellungen) bzw. für einen Slot oder Post:
               Auswahl über die Website-Route /api/intern/social-auswahl, Texte mit Claude (nicht bei Stories),
               Prüfungen 5.3, Speichern nur über social_vorschlag_setzen. Baut außerdem das Video jedes freigegebenen
               Reels ohne video_url (falls ein Anstoß verworfen wurde).
  reel         Video zu einem freigegebenen Reel (--post): 9:16-Schnappschüsse → ffmpeg → Bucket → bereit.
  aufraeumen   Schnappschüsse und Videos 30 Tage nach dem Ende eines Posts löschen.
  erinnern     Sammelmail an hallo@, wenn ein Post der nächsten 36 Stunden noch auf Freigabe wartet.
  taeglich     vorschlaege + aufraeumen + erinnern (täglicher Lauf).

Nutzung:
  python -m pipeline.social vorschlaege [--tage 7] [--slot SLOT] [--post ID] [--neu-aufbauen] [--dry-run]
  python -m pipeline.social reel --post ID [--dry-run]
  python -m pipeline.social aufraeumen [--dry-run]
  python -m pipeline.social erinnern [--dry-run]
  python -m pipeline.social taeglich [--dry-run]
Schreibt nur mit SOCIAL_AKTIV=1 (GitHub-Variable); --dry-run ruft weder das Modell noch schreibt es.
Log nur mit Zahlen, Slot-Namen und Post-IDs (keine Schlüssel, keine Texte).
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
from dataclasses import dataclass, replace
from datetime import date, datetime, time, timedelta, timezone
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid
from pathlib import Path
from typing import Any, Callable, Protocol
from zoneinfo import ZoneInfo

import httpx

from pipeline.magazin import CLICKBAIT, MONATE, daten_im_text
from pipeline.schluessel import bereinigen
from pipeline.social_hashtags import GESAMT_MAX, hashtags

logger = logging.getLogger(__name__)

BERLIN = ZoneInfo("Europe/Berlin")
SITE_URL = os.getenv("SITE_URL", "https://diesdas.events").rstrip("/")
ADMIN_URL = "https://admin.diesdas.events/admin/social"
BUCKET = "social"
EIGENES_PROFIL = "dies.das.duesseldorf"

# Modell (Plan E4): Claude Sonnet 5.5, $2 / $10 je 1 Mio. Tokens
MODELL = "claude-sonnet-5-5"
PREIS_EIN = 2.0 / 1_000_000
PREIS_AUS = 10.0 / 1_000_000
PROMPT_VERSION = "2026-12-07.1"  # Stufe 2a: Serien, Aufhänger
AUSWAHL_TIMEOUT = 90  # die Route prüft bis zu 40 Bilder

SLOTS = ("story-heute", "tipp-woche", "mitte-woche", "wochenende", "reel-wochenende", "wochenvorschau", "monats-tipps",
         "story-abend", "story-stadtteil")
# Grundtyp je Slot; mitte-woche ist im Wochenplan „auto“: den Typ bestimmt die Route (R4 Karussell, R6 Feed, F2, F19)
SLOT_TYP = {"story-heute": "story", "tipp-woche": "feed", "mitte-woche": "karussell", "wochenende": "karussell",
            "reel-wochenende": "reel", "wochenvorschau": "karussell", "monats-tipps": "karussell",
            "story-abend": "story", "story-stadtteil": "story"}
SLOT_TEXT = {"story-heute": "Story „Heute in Düsseldorf“", "tipp-woche": "Tipp der Woche", "mitte-woche": "Mitte der Woche",
             "wochenende": "Karussell „Wochenende“", "reel-wochenende": "Reel zum Wochenende",
             "wochenvorschau": "Karussell „Deine Woche“", "monats-tipps": "Karussell „Top-Events im Monat“",
             "story-abend": "Story „Last Minute“", "story-stadtteil": "Story „Ein Abend in …“"}
MAGAZIN_SLOTS = ("wochenvorschau", "monats-tipps")
# Reihenfolge innerhalb eines Tages: das Karussell vor dem Reel (Reel übernimmt die Folien des Karussells); gilt auch
# für Rotation und Takt bei gleicher Postzeit (Stufe 2a F35)
SLOT_REIHE = {s: i for i, s in enumerate(("story-heute", "story-stadtteil", "tipp-woche", "mitte-woche", "wochenvorschau",
                                          "monats-tipps", "wochenende", "reel-wochenende", "story-abend"))}
SERIEN = ("klassisch", "geheimtipp", "gratis", "lastminute", "unter10", "stadtteil", "zahlen", "magazin")
WECHSEL_START = date(2026, 11, 30)  # Bezugsmontag des Wochenwechsels R4/R6 (F7)
AUFHAENGER_MAX = 60
FEED_TYPEN = ("feed", "karussell")
NICHT_IM_RENNEN = ("verworfen", "verfallen", "fehler")
WOCHENTAGE = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"]
VORSCHLAG_TAGE = 7  # Vorschläge stehen 7 Tage vor der Postzeit im Admin (Entscheidung 02.12.2026, vorher 4)
MAGAZIN_VORLAUF = timedelta(hours=12)  # E7: Mindestvorlauf zwischen Veröffentlichung des Beitrags und Post
ERINNERN_STUNDEN = 36                   # E16
AUFRAEUMEN_TAGE = 30                    # Abschnitt 7 (Storage)
ENDSTATUS = ("gepostet", "verfallen", "verworfen", "fehler")

UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)


# ── Zeiten und Wochenplan (E2, E7) ──────────────────────────────────────────────────────────────────

def jetzt_utc() -> datetime:
    return datetime.now(timezone.utc)


def heute_berlin(jetzt: datetime | None = None) -> date:
    return (jetzt or jetzt_utc()).astimezone(BERLIN).date()


def zeitpunkt(tag: date, zeit: str) -> datetime:
    """Berliner Wandzeit → zeitzonenbewusster Zeitpunkt (Sommer-/Winterzeit über zoneinfo)."""
    h, m = (int(x) for x in zeit.split(":"))
    return datetime.combine(tag, time(h, m), tzinfo=BERLIN)


@dataclass(frozen=True)
class Termin:
    slot: str
    typ: str
    tag: date
    geplant_fuer: datetime
    beitrag_id: str | None = None
    beitrag_slug: str | None = None
    beitrag_titel: str | None = None
    serie: str | None = None


def wochen_index(tag: date) -> int:
    """Wochenwechsel R4/R6 (F7): ganze Wochen vom 30.11.2026 bis zum Montag der Post-Woche; 0 = R4, 1 = R6.
    Gleiche Formel wie wochenIndex in web/lib/social/auswahl.ts (gemeinsame Testfälle, F20)."""
    montag = tag - timedelta(days=tag.weekday())
    n = (montag - WECHSEL_START).days // 7
    return ((n % 2) + 2) % 2


def plan_eintrag(wochenplan: list[dict], slot: str) -> dict | None:
    return next((e for e in wochenplan or [] if e.get("slot") == slot), None)


def termine(wochenplan: list[dict], heute: date, tage: int, jetzt: datetime) -> list[Termin]:
    """Wöchentliche Slots (nicht die Magazin-Slots) von heute bis heute + tage, nur in der Zukunft."""
    aus: list[Termin] = []
    for e in wochenplan or []:
        slot = e.get("slot")
        if slot not in SLOTS or slot in MAGAZIN_SLOTS:
            continue
        for i in range(tage + 1):
            tag = heute + timedelta(days=i)
            if tag.isoweekday() not in (e.get("wochentage") or []):
                continue
            g = zeitpunkt(tag, e.get("zeit", "12:00"))
            if g > jetzt:
                aus.append(Termin(slot, SLOT_TYP[slot], tag, g))
    return sorted(aus, key=lambda t: (t.tag, SLOT_REIHE[t.slot]))


def magazin_termin(rubrik: str, veroeffentlicht_am: datetime, gueltig_von: date, zeit: str) -> datetime | None:
    """Postzeit eines Magazin-Slots (E2, E7) oder None (Slot entfällt).
    Wochenvorschau: Montag der Ausgabe um <zeit>, wenn der Beitrag mindestens 12 h vorher erschienen ist.
    Monats-Tipps: erster Termin am 1., 2. oder 3. um <zeit>, der mindestens 12 h nach der Veröffentlichung liegt."""
    if rubrik == "wochenvorschau":
        kandidaten = [gueltig_von]
    elif rubrik == "monats-tipps":
        kandidaten = [gueltig_von.replace(day=d) for d in (1, 2, 3)]
    else:
        return None
    for tag in kandidaten:
        g = zeitpunkt(tag, zeit)
        if g - veroeffentlicht_am >= MAGAZIN_VORLAUF:
            return g
    return None


def zeitraum_text(von: date, bis: date) -> str:
    if von.month == bis.month:
        return f"{von.day}.–{bis.day}. {MONATE[bis.month - 1]}"
    return f"{von.day}. {MONATE[von.month - 1]}–{bis.day}. {MONATE[bis.month - 1]}"


def tag_text(tag: date) -> str:
    return f"{WOCHENTAGE[tag.weekday()]}, {tag.day}. {MONATE[tag.month - 1]}"


def iso(z: str | datetime | None) -> datetime | None:
    if z is None:
        return None
    if isinstance(z, datetime):
        return z
    return datetime.fromisoformat(z.replace("Z", "+00:00"))


# ── Datenbank (austauschbar für Tests) ─────────────────────────────────────────────────────────────

class Datenbank(Protocol):
    def einstellungen(self) -> dict: ...
    def post_laden(self, post_id: str) -> dict | None: ...
    def post_am(self, slot: str, tag: str) -> dict | None: ...
    def vorschlag_setzen(self, daten: dict) -> str: ...
    def status_setzen(self, post_id: str, alt: list[str], neu: str, felder: dict, grund: str) -> bool: ...
    def magazin_beitraege(self, rubrik: str, gueltig_ab: str) -> list[dict]: ...
    def reels_ohne_video(self) -> list[dict]: ...
    def offene_vorschlaege(self, von_iso: str, bis_iso: str) -> list[dict]: ...
    def beendete_posts(self, von_iso: str, bis_iso: str) -> list[dict]: ...
    def datei_hochladen(self, pfad: str, daten: bytes, typ: str) -> str: ...
    def dateien_loeschen(self, pfade: list[str]) -> None: ...
    def ordner(self, pfad: str) -> list[dict]: ...
    def feed_posts(self, von_iso: str, bis_iso: str) -> list[dict]: ...


POST_FELDER = ("id, slot, typ, serie, kanaele, geplant_fuer, tag, event_ids, beitrag_id, folien, caption_ig, caption_fb, "
               "pruefung, status, version, bilder, video_url, bearbeitet_am, gepostet_am, geaendert_am")


class SupabaseDatenbank:
    """Echte Datenbank über den Service-Schlüssel (database/client.py)."""

    def __init__(self, client=None):
        if client is None:
            from database.client import get_supabase_client
            client = get_supabase_client()
        self.c = client

    def einstellungen(self) -> dict:
        r = self.c.table("social_einstellungen").select("modus, story_auto, facebook, wochenplan").eq("id", 1).execute()
        return r.data[0] if r.data else {"modus": "aus", "story_auto": False, "facebook": False, "wochenplan": []}

    def post_laden(self, post_id: str) -> dict | None:
        r = self.c.table("social_posts").select(POST_FELDER).eq("id", post_id).limit(1).execute()
        return r.data[0] if r.data else None

    def post_am(self, slot: str, tag: str) -> dict | None:
        r = self.c.table("social_posts").select(POST_FELDER).eq("slot", slot).eq("tag", tag).limit(1).execute()
        return r.data[0] if r.data else None

    def vorschlag_setzen(self, daten: dict) -> str:
        return str(self.c.rpc("social_vorschlag_setzen", {"p": daten}).execute().data)

    def status_setzen(self, post_id: str, alt: list[str], neu: str, felder: dict, grund: str) -> bool:
        r = self.c.rpc("social_status_setzen", {"p_id": post_id, "p_alt": alt, "p_neu": neu, "p_felder": felder,
                                                "p_grund": grund}).execute()
        return r.data is True

    def magazin_beitraege(self, rubrik: str, gueltig_ab: str) -> list[dict]:
        r = (self.c.table("magazin_beitraege").select("id, slug, rubrik, titel, gueltig_von, gueltig_bis, veroeffentlicht_am")
             .eq("rubrik", rubrik).eq("status", "veroeffentlicht").gte("gueltig_von", gueltig_ab).execute())
        return r.data or []

    def reels_ohne_video(self) -> list[dict]:
        r = (self.c.table("social_posts").select(POST_FELDER).eq("typ", "reel").eq("status", "freigegeben")
             .is_("video_url", "null").execute())
        return r.data or []

    def offene_vorschlaege(self, von_iso: str, bis_iso: str) -> list[dict]:
        r = (self.c.table("social_posts").select("id, slot, typ, geplant_fuer, status, pruefung")
             .eq("status", "vorschlag").gte("geplant_fuer", von_iso).lte("geplant_fuer", bis_iso)
             .order("geplant_fuer").execute())
        return r.data or []

    def beendete_posts(self, von_iso: str, bis_iso: str) -> list[dict]:
        r = (self.c.table("social_posts").select("id, status, gepostet_am, geaendert_am")
             .in_("status", list(ENDSTATUS)).gte("geaendert_am", von_iso).lt("geaendert_am", bis_iso).execute())
        return r.data or []

    def datei_hochladen(self, pfad: str, daten: bytes, typ: str) -> str:
        b = self.c.storage.from_(BUCKET)
        b.upload(pfad, daten, {"content-type": typ, "upsert": "true"})
        return b.get_public_url(pfad)

    def dateien_loeschen(self, pfade: list[str]) -> None:
        if pfade:
            self.c.storage.from_(BUCKET).remove(pfade)

    def ordner(self, pfad: str) -> list[dict]:
        return self.c.storage.from_(BUCKET).list(pfad) or []

    def feed_posts(self, von_iso: str, bis_iso: str) -> list[dict]:
        """Feed- und Karussell-Posts im Rennen (Rotation, F4); erste Folie genügt."""
        r = (self.c.table("social_posts").select("id, slot, typ, serie, tag, status, geplant_fuer, folien")
             .in_("typ", list(FEED_TYPEN)).not_.in_("status", list(NICHT_IM_RENNEN))
             .gte("geplant_fuer", von_iso).lte("geplant_fuer", bis_iso).execute())
        return r.data or []


# ── Auswahl über die Website-Route (5.1) ───────────────────────────────────────────────────────────

class AuswahlFehler(Exception):
    """Route nicht erreichbar oder Antwort unbrauchbar → für diesen Slot wird nichts angelegt."""


class BeitragNichtVeroeffentlicht(Exception):
    """Route antwortet 409: Der Magazin-Beitrag ist (noch) nicht veröffentlicht."""


def auswahl_holen(slot: str, tag: date, schluessel: str | None, beitrag_id: str | None = None,
                  post: Callable | None = None) -> dict:
    if not schluessel:
        raise AuswahlFehler("SOCIAL_JOB_SCHLUESSEL fehlt")
    eingabe: dict[str, Any] = {"slot": slot, "datum": tag.isoformat()}
    if beitrag_id:
        eingabe["beitrag_id"] = beitrag_id
    try:
        antwort = (post or httpx.post)(f"{SITE_URL}/api/intern/social-auswahl", json=eingabe,
                                       headers={"x-social-schluessel": schluessel}, timeout=AUSWAHL_TIMEOUT)
    except Exception as e:
        raise AuswahlFehler(f"Auswahl-Route nicht erreichbar ({type(e).__name__})") from e
    if antwort.status_code == 409:
        raise BeitragNichtVeroeffentlicht(slot)
    if antwort.status_code != 200:
        raise AuswahlFehler(f"Auswahl-Route antwortet {antwort.status_code}")
    try:
        daten = antwort.json()
    except Exception as e:
        raise AuswahlFehler("Auswahl-Route liefert kein gültiges JSON") from e
    if not isinstance(daten, dict) or daten.get("slot") != slot or daten.get("datum") != tag.isoformat() \
            or not isinstance(daten.get("events"), list):
        raise AuswahlFehler("Auswahl-Antwort ohne slot/datum/events")
    ohne_bild = daten.get("serie") == "zahlen"  # R6: Beispiele ohne Foto (F27)
    for e in daten["events"]:
        if not isinstance(e, dict) or not UUID.match(str(e.get("id", ""))) \
                or not (isinstance(e.get("bild"), dict) or (ohne_bild and e.get("bild") is None)):
            raise AuswahlFehler("Auswahl-Antwort mit ungültigem Event")
    if daten.get("serie") is not None and daten.get("serie") not in SERIEN:
        raise AuswahlFehler("Auswahl-Antwort mit unbekannter Serie")
    if daten.get("typ") is not None and daten.get("typ") not in ("feed", "karussell", "story"):
        raise AuswahlFehler("Auswahl-Antwort mit unbekanntem Typ")
    return daten


# ── Folien (Typen wie web/lib/social/folien.tsx) ───────────────────────────────────────────────────

def event_folie(e: dict, kicker: str | None = None, layout: str | None = None) -> dict:
    """Event-Folie; datum und ort sind zugleich der Stand für die Vorab-Prüfung (E7). url/ort_instagram nur für den Job.
    ganztaegig (nur wenn wahr): die Folie schreibt „ganztägig“ statt einer Uhrzeit (Plan Ausstellungen 4.7)."""
    f = {
        "art": "event", "event_id": e["id"], "kicker": kicker, "kategorie": e.get("kategorie") or "sonstiges",
        "titel": e["titel"], "datum": e["datum"], "uhrzeit": (e.get("uhrzeit") or None) and str(e["uhrzeit"])[:5],
        "ort": e["ort"], "warum": None, "gratis": bool(e.get("gratis")), "preis": e.get("preis"), "bild": e["bild"],
        "url": e.get("url"), "ort_instagram": e.get("ort_instagram"),
    }
    if e.get("ganztaegig") is True:
        f["ganztaegig"] = True
    if layout:
        f["layout"] = layout
        f["aufhaenger"] = None
    return f


def _stand(e: dict) -> dict:
    """Stand-Daten eines eingebetteten Events (F1a); ganztaegig nur, wenn wahr (Plan Ausstellungen 4.7)"""
    stand = {"event_id": e["id"], "datum": e["datum"], "uhrzeit": (e.get("uhrzeit") or None) and str(e["uhrzeit"])[:5],
             "ort": e["ort"]}
    if e.get("ganztaegig") is True:
        stand["ganztaegig"] = True
    return stand


def _freitag(tag: date) -> date:
    """Freitag des Wochenendes, auf das sich ein Post bezieht (Do → morgen, Mi → übermorgen, Fr–So → laufendes)."""
    if tag.weekday() >= 4:
        return tag - timedelta(days=tag.weekday() - 4)
    return tag + timedelta(days=4 - tag.weekday())


def _kurz(text: str, n: int) -> str:
    t = (text or "").strip()
    return t if len(t) <= n else t[: n - 1].rstrip() + "…"


def titel_folie(t: Termin, events: list[dict]) -> dict:
    """Klassische Titelfolie je Slot (Stufe 1, F18)."""
    n = len(events)
    tipps = f"{n} Tipp" if n == 1 else f"{n} Tipps"
    if t.slot in ("story-heute", "story-abend", "story-stadtteil"):
        return {"art": "titel", "kicker": "Heute", "titel": "Heute in Düsseldorf", "unter": tag_text(t.tag),
                "hinweis": "Tippen für den nächsten Tipp →"}
    if t.slot == "wochenvorschau":
        return {"art": "titel", "kicker": "Deine Woche", "titel": "Deine Woche in Düsseldorf",
                "unter": f"{zeitraum_text(t.tag, t.tag + timedelta(days=6))} · {tipps}", "hinweis": "Wischen →"}
    if t.slot == "monats-tipps":
        return {"art": "titel", "kicker": "Monats-Tipps", "titel": f"Top-Events im {MONATE[t.tag.month - 1]}",
                "unter": f"Düsseldorf · {tipps}", "hinweis": "Wischen →"}
    fr = _freitag(t.tag)
    kicker = {"gratis": "Gratis-Wochenende", "unter10": "Unter 10 €"}.get(t.serie or "", "Wochenende")
    titel = {"gratis": "Gratis-Wochenende", "unter10": "Unter 10 € am Wochenende"}.get(t.serie or "", "Wochenende in Düsseldorf")
    return {"art": "titel", "kicker": kicker, "titel": titel,
            "unter": f"{zeitraum_text(fr, fr + timedelta(days=2))} · {tipps}", "hinweis": "Wischen →"}


def schluss_folie(t: Termin) -> dict:
    if t.slot == "story-heute":
        return {"art": "schluss", "zeile1": "Alle Tipps für heute", "zeile2": f"Link in Bio · @{EIGENES_PROFIL}"}
    if t.slot == "story-abend":
        return {"art": "schluss", "zeile1": "Alle Tipps für heute Abend", "zeile2": f"Link in Bio · @{EIGENES_PROFIL}"}
    if t.slot == "story-stadtteil":
        return {"art": "schluss", "zeile1": "Mehr Tipps für heute", "zeile2": f"Link in Bio · @{EIGENES_PROFIL}"}
    if t.slot in MAGAZIN_SLOTS:
        return {"art": "schluss", "zeile1": "Der ganze Artikel im Magazin", "zeile2": "Link in Bio"}
    return {"art": "schluss", "zeile1": "Alle Tipps fürs Wochenende", "zeile2": "Link in Bio"}


def standard_plan(t: Termin) -> list[str]:
    """Folienplan ohne Angabe der Route (alte Antwort): wie Stufe 1."""
    if t.slot == "tipp-woche":
        return ["event:tipp"]
    return ["titel", "event*", "schluss"]


def folien_bauen(t: Termin, events: list[dict], auswahl: dict | None = None) -> list[dict]:
    """Folien nach dem Folienplan der Route (F1-Tabelle, F18, F39). Titeltexte sind feste Vorlagen; den Aufhänger
    setzt erst der Text-Schritt (F8, F8a, F34)."""
    auswahl = auswahl or {}
    plan = auswahl.get("folienplan") or standard_plan(t)
    n = len(events)
    tipps = f"{n} Tipp" if n == 1 else f"{n} Tipps"
    fr = _freitag(t.tag)
    wochenende = zeitraum_text(fr, fr + timedelta(days=2))
    folien: list[dict] = []
    for teil in plan:
        if teil == "event:tipp":
            folien.append(event_folie(events[0], kicker="Tipp der Woche"))
        elif teil == "event:vollbild":
            folien.append(event_folie(events[0], kicker="Geheimtipp", layout="vollbild"))
        elif teil == "event*":
            folien += [event_folie(e) for e in events]
        elif teil == "schluss":
            folien.append(schluss_folie(t))
        elif teil == "titel":
            folien.append(titel_folie(t, events))
        elif teil == "collage":
            folien.append({"art": "collage", "pille": "0 € Eintritt", "titel": "Gratis-Wochenende",
                           "unter": f"{tipps} ohne Eintritt · {wochenende}",
                           "bilder": [{**_stand(e), "bild": e["bild"]} for e in events[:3]]})
        elif teil == "liste":
            alle_gratis = all(e.get("gratis") for e in events[:5])
            folien.append({"art": "liste", "titel": "Gratis am Wochenende" if alle_gratis else "Unter 10 €", "unter": None,
                           "punkte": [{**_stand(e), "titel": e["titel"], "preis": e.get("preis"), "gratis": bool(e.get("gratis")),
                                       "bild": e["bild"]} for e in events[:5]]})
        elif teil == "zeitleiste":
            kopf = events[0]
            folien.append({"art": "zeitleiste", "titel": f"Dein {WOCHENTAGE[t.tag.weekday()]}abend",
                           "ort_name": auswahl.get("stadtteil") or "Düsseldorf", "kopf_event_id": kopf["id"], "bild": kopf["bild"],
                           "schritte": [{**_stand(e), "text": _kurz(f"{e['titel']} · {e['ort']}", 60)} for e in events]})
        elif teil == "plakat":
            if t.slot == "story-abend":
                # Wortlaut vom Auftraggeber 10.12.2026; fünf Zeilen halten die Schrift so groß wie vorher,
                # „noch nichts vor?“ hell (hell_ab = 2)
                folien.append({"art": "plakat", "pille": "Last Minute", "zeilen": ["Heute", "Abend", "noch", "nichts", "vor?"],
                               "hell_ab": 2, "unter": f"{tipps}, falls du heute noch raus willst."})
            else:
                folien.append({"art": "plakat", "pille": "Heute", "zeilen": ["Heute in", "Düsseldorf"], "unter": tag_text(t.tag)})
        elif teil == "zahl":
            z = auswahl.get("zahlen") or {}
            folien.append({"art": "zahl", "zahl": int(z.get("gesamt") or 0), "unter": f"Events in Düsseldorf · {wochenende}",
                           "balken": [{"kategorie": str(b.get("kategorie")), "anzahl": int(b.get("anzahl") or 0)}
                                      for b in (z.get("balken") or [])][:5],
                           "beispiele": [{**_stand(e), "titel": e["titel"]} for e in events]})
        elif teil == "papier":
            if t.slot == "monats-tipps":
                folien.append({"art": "papier", "kicker": "Monats-Tipps", "titel": f"Top-Events im {MONATE[t.tag.month - 1]}",
                               "unter": f"Düsseldorf · {tipps}", "hinweis": None})
            else:
                folien.append({"art": "papier", "kicker": "Heute", "titel": "Heute in Düsseldorf", "unter": tag_text(t.tag),
                               "hinweis": "Tippen für die Tipps →"})
        else:
            raise ValueError(f"Unbekannter Folienplan-Teil {teil!r} für {t.slot}")
    return folien


# ── Event-Bezüge der Folien (wie web/lib/social/folien-events.ts, F1, F1a, F14) ──────────────────────

MEHRBILD_ARTEN = ("collage", "liste", "zeitleiste", "zahl")


def folien_events(f: dict) -> list[dict]:
    art = f.get("art")
    if art == "event":
        return [{"event_id": f["event_id"], "datum": f.get("datum"), "uhrzeit": f.get("uhrzeit"), "ort": f.get("ort"),
                 "titel": f.get("titel"), "bild": f.get("bild")}]
    if art == "collage":
        return list(f.get("bilder") or [])
    if art == "liste":
        return list(f.get("punkte") or [])
    if art == "zeitleiste":
        aus = [{"event_id": x["event_id"], "datum": x.get("datum"), "uhrzeit": x.get("uhrzeit"), "ort": x.get("ort")}
               for x in f.get("schritte") or []]
        kopf = next((x for x in aus if x["event_id"] == f.get("kopf_event_id")), None)
        aus.append({**kopf, "bild": f.get("bild")} if kopf else
                   {"event_id": f.get("kopf_event_id"), "datum": "", "uhrzeit": None, "ort": "", "bild": f.get("bild")})
        return aus
    if art == "zahl":
        return list(f.get("beispiele") or [])
    return []


def post_events(folien: list[dict]) -> list[str]:
    """event_ids eines Posts (F14): erst die event-Folien in ihrer Reihenfolge, dann Events, die nur auf anderen
    Folien stehen, ohne Doppelte. Gleiche Regel wie postEvents in web/lib/social/folien-events.ts."""
    aus: list[str] = []
    for f in folien:
        if f.get("art") == "event" and f.get("event_id") and f["event_id"] not in aus:
            aus.append(f["event_id"])
    for f in folien:
        if f.get("art") != "event":
            for x in folien_events(f):
                if x.get("event_id") and x["event_id"] not in aus:
                    aus.append(x["event_id"])
    return aus


# ── Rotation des Titel-Layouts (F4, F4a, F32, F35) ────────────────────────────────────────────────

def titel_layout(folien: list[dict], serie: str | None) -> str:
    """Folienart der ersten Folie + Farbwelt (Serie), bei event zusätzlich layout – wie titelLayout im Admin."""
    if not folien:
        return ""
    f = folien[0]
    art = f.get("art") or ""
    zusatz = f":{f.get('layout') or 'standard'}" if art == "event" else ""
    return f"{art}{zusatz}|{serie or 'klassisch'}"


def ersatz_layout(t: Termin, folien: list[dict], events: list[dict]) -> list[dict] | None:
    """Ersatz-Layout je Serie (F4): nie ein Bild ohne event_id. None = kein Ersatz (Layout bleibt, F32)."""
    if not folien:
        return None
    erste = folien[0]
    if t.serie == "geheimtipp" and erste.get("art") == "event" and erste.get("layout") == "vollbild":
        return [{**erste, "layout": "standard"}, *folien[1:]]
    if t.serie == "gratis" and erste.get("art") == "collage":
        return [titel_folie(t, events), *folien[1:]]
    if t.serie == "unter10" and erste.get("art") == "liste":
        return [titel_folie(t, events), *folien]
    if t.serie == "zahlen" and erste.get("art") == "zahl":
        return [{"art": "plakat", "pille": "Wochenende in Zahlen", "zeilen": [f"{erste.get('zahl')} Events", "am Wochenende"],
                 "unter": erste.get("unter")}]
    return None


def vorgaenger(k: "Kontext", t: Termin) -> dict | None:
    """Jüngster ANDERER Feed-Post vor diesem (geplant_fuer, bei Gleichstand SLOT_REIHE; F4a, F35), auch aus diesem Lauf."""
    von = (t.geplant_fuer - timedelta(days=14)).isoformat()
    posts = {(p["slot"], str(p["tag"])[:10]): p for p in k.db.feed_posts(von, t.geplant_fuer.isoformat())}
    posts.update(k.angelegt)  # Vorschläge aus diesem Lauf (auch im Probelauf)
    eigen = (iso(t.geplant_fuer), SLOT_REIHE.get(t.slot, 99))
    kandidaten = [p for (slot, tag), p in posts.items()
                  if not (slot == t.slot and tag == t.tag.isoformat()) and p.get("typ") in FEED_TYPEN
                  and p.get("status") not in NICHT_IM_RENNEN
                  and (iso(p["geplant_fuer"]), SLOT_REIHE.get(slot, 99)) < eigen]
    return max(kandidaten, key=lambda p: (iso(p["geplant_fuer"]), SLOT_REIHE.get(p["slot"], 99)), default=None)


def rotation_anwenden(k: "Kontext", t: Termin, folien: list[dict], events: list[dict]) -> tuple[list[dict], bool]:
    """Nie dasselbe Titel-Layout wie der unmittelbar vorige Feed-Post (F4). Rückgabe: Folien, Ersatz benutzt."""
    if t.typ not in FEED_TYPEN:
        return folien, False
    v = vorgaenger(k, t)
    if not v or titel_layout(v.get("folien") or [], v.get("serie")) != titel_layout(folien, t.serie):
        return folien, False
    ersatz = ersatz_layout(t, folien, events)
    return (ersatz, True) if ersatz else (folien, False)


# ── Vergleich mit dem vorhandenen Vorschlag (F22, F30, F38) ──────────────────────────────────────────

TEXT_STAND = ("titel", "datum", "uhrzeit", "ort")
GRAFIK_FELDER = {"zahl": ("zahl", "unter", "balken"), "plakat": ("zeilen", "hell_ab"), "liste": ("titel",), "papier": ("titel", "unter"),
                 "titel": ("titel", "unter")}


def folien_aenderung(alt: list[dict], neu: list[dict]) -> str:
    """Vergleich bei gleichen event_ids: „keine“, „bild“ (Folien neu, Texte bleiben) oder „text“ (neuer Text).
    text: Titel, Datum, Uhrzeit oder Ort eines Events auf irgendeiner Folie, bei R4 auch ein Preis (F38).
    bild: Bildadresse, Grafikfelder ohne Modelltext (Zahl, Balken, Plakat-Zeilen, fester Listentitel), Folge der
    Folienarten oder Layout der Event-Folien (Rotation, F30)."""
    bild = False
    if [f.get("art") for f in alt] != [f.get("art") for f in neu] \
            or [f.get("layout") for f in alt if f.get("art") == "event"] != [f.get("layout") for f in neu if f.get("art") == "event"]:
        bild = True
    je_art: dict[tuple, dict] = {}
    je_id: dict[str, dict] = {}
    for f in alt:
        for x in folien_events(f):
            je_art[(f.get("art"), x["event_id"])] = x
            if f.get("art") == "event" or x["event_id"] not in je_id:
                je_id[x["event_id"]] = x
    for f in neu:
        for x in folien_events(f):
            gleiche_art = je_art.get((f.get("art"), x["event_id"]))
            y = gleiche_art or je_id.get(x["event_id"])
            if y is None:
                return "text"
            for kfeld in TEXT_STAND:
                if kfeld in x and kfeld in y and (x.get(kfeld) or None) != (y.get(kfeld) or None):
                    return "text"
            if f.get("art") == "liste" and gleiche_art is not None and (x.get("preis") or None) != (y.get("preis") or None):
                return "text"
            if (x.get("bild") or {}).get("original") != (y.get("bild") or {}).get("original"):
                bild = True
    for fa, fn in zip(alt, neu):
        if fa.get("art") == fn.get("art"):
            for kfeld in GRAFIK_FELDER.get(fn.get("art") or "", ()):
                if fa.get(kfeld) != fn.get(kfeld):
                    bild = True
    if not bild and [f for f in alt if f.get("art") == "zeitleiste"] != [f for f in neu if f.get("art") == "zeitleiste"]:
        bild = True
    return "bild" if bild else "keine"


def modelltexte_uebernehmen(alt: list[dict], neu: list[dict]) -> None:
    """Bei „bild“: Texte des Modells aus dem vorhandenen Vorschlag übernehmen (warum, aufhaenger, Collage-Titel,
    Unterzeile der Liste; F22)."""
    warum = {f.get("event_id"): f.get("warum") for f in alt if f.get("art") == "event"}
    aufh = {f.get("event_id"): f.get("aufhaenger") for f in alt if f.get("art") == "event"}
    collage = next((f.get("titel") for f in alt if f.get("art") == "collage"), None)
    unter = next((f.get("unter") for f in alt if f.get("art") == "liste"), None)
    for f in neu:
        if f.get("art") == "event":
            f["warum"] = warum.get(f["event_id"])
            if "aufhaenger" in f:
                f["aufhaenger"] = aufh.get(f["event_id"])
        elif f.get("art") == "collage" and collage:
            f["titel"] = collage
        elif f.get("art") == "liste":
            f["unter"] = unter


def aufhaenger_setzen(t: Termin, folien: list[dict], aufhaenger: str) -> None:
    """Aufhänger an die richtige Stelle (F8, F8a, F34): R1 event.aufhaenger, R2 collage.titel, R4 liste.unter."""
    a = (aufhaenger or "").strip()[:AUFHAENGER_MAX]
    if not a:
        return
    for f in folien:
        if t.serie == "geheimtipp" and f.get("art") == "event" and "aufhaenger" in f:
            f["aufhaenger"] = a
            return
        if t.serie == "gratis" and f.get("art") == "collage":
            f["titel"] = a
            return
        if t.serie == "unter10" and f.get("art") == "liste":
            f["unter"] = a
            return


def events_aus_folien(folien: list[dict]) -> list[dict]:
    """Event-Daten aus gespeicherten Folien (Reel übernimmt die Folien des Karussells)."""
    return [{"id": f["event_id"], "titel": f["titel"], "datum": f["datum"], "uhrzeit": f.get("uhrzeit"), "ort": f["ort"],
             "kategorie": f.get("kategorie"), "gratis": f.get("gratis"), "preis": f.get("preis"), "url": f.get("url"),
             "ort_instagram": f.get("ort_instagram"), "beschreibung_kurz": None}
            for f in folien if f.get("art") == "event"]


# ── Texte mit Claude (5.2) ─────────────────────────────────────────────────────────────────────────

SCHEMA = {
    "type": "object", "additionalProperties": False, "required": ["caption_ig", "caption_fb", "warum", "aufhaenger"],
    "properties": {
        "aufhaenger": {"type": "string"},
        "caption_ig": {"type": "string"},
        "caption_fb": {"type": "string"},
        "warum": {"type": "array", "items": {
            "type": "object", "additionalProperties": False, "required": ["event_id", "text"],
            "properties": {"event_id": {"type": "string"}, "text": {"type": "string"}}}},
    },
}

REGELN = """Du schreibst Texte für Instagram- und Facebook-Posts von dies.das.düsseldorf, einem Event-Guide für
Düsseldorf. Der Auftraggeber prüft und gibt jeden Post frei.

Regeln (verbindlich):
- Ansprache du, locker und empfehlend, konkret, kein Clickbait, keine Werbesprache, höchstens 2 Emojis je Text.
- Die Marke heißt „dies.das.düsseldorf“.
- Nutze NUR die mitgelieferten Daten. Erfinde nichts: kein Line-up, keine Preise, keine Verfügbarkeit.
  Nie „ausverkauft“, „letzte Tickets“ oder Ähnliches. Preise nur, wenn sie im Feld preis stehen; „kostenlos“ nur
  bei gratis = true.
- Keine Zählungen von Wochen, Wochenenden oder Adventen (nicht „das zweite Dezemberwochenende“, „am dritten
  Advent“, „KW 49“) – solche Angaben sind schnell falsch. Nenne stattdessen die Daten.
- Datumsangaben, Wochentage und Uhrzeiten nur so, wie sie in den mitgelieferten Events stehen
  (z. B. „Sa 6.12.“, „6. Dezember“, „20 Uhr“). Keine Uhrzeit nennen, wenn das Event keine hat.
- KEINE Links und KEINE Webadressen, auch nicht diesdas.events – die Links setzt das System selbst.
- KEINE Hashtags – die setzt das System selbst.
- @-Erwähnungen nur mit den Handles aus ort_instagram, höchstens so viele wie max_erwaehnungen. Erwähne ein Haus
  dort, wo es im Text ohnehin vorkommt (z. B. „im @haus“ statt „im Haus“), jedes höchstens einmal. Kein Block mit
  Erwähnungen am Ende des Textes.
- caption_ig: Text für Instagram. caption_fb: derselbe Inhalt für Facebook, ohne @-Erwähnungen.
- warum: je Event eine Zeile „Warum hin?“, höchstens 80 Zeichen, ohne Datum, ohne Preis, ohne Emojis.
- aufhaenger: nur wenn das Format einen verlangt, sonst leerer String. Höchstens 60 Zeichen, eine Frage oder ein
  Versprechen, ohne Datum, ohne Uhrzeit, ohne Zählungen, keine Superlative ohne Grundlage, keine Emojis.
"""

# Vorlagen je Serie (Stufe 2a); klassische und Magazin-Posts nehmen die Vorlage des Slots
VORLAGEN_SERIE = {
    "geheimtipp": "Format: Feed-Einzeltipp „Geheimtipp“ (Vollbild-Foto). aufhaenger: der große Satz auf dem Foto, "
                  "der neugierig macht (Frage oder Versprechen zum Event). caption_ig und caption_fb: 2–4 Sätze, mit "
                  "Tag, Uhrzeit und Ort. Höchstens 600 Zeichen.",
    "gratis": "Format: Karussell „Gratis-Wochenende“ – alle Events kosten keinen Eintritt. aufhaenger: kurzer Titel "
              "für die Collage. Kurze Einleitung (1–2 Sätze), dann je Event eine Zeile mit Tag, Titel und Ort. "
              "Höchstens 900 Zeichen.",
    "unter10": "Format: Karussell „Unter 10 €“ mit einer nummerierten Liste. aufhaenger: Unterzeile unter dem festen "
               "Titel „Unter 10 €“; „gratis“ oder „kostenlos“ darin nur, wenn ALLE Events gratis = true haben. Kurze "
               "Einleitung, dann je Event eine Zeile mit Tag, Titel, Ort und Preis (nur aus preis). Höchstens 900 Zeichen.",
    "zahlen": "Format: Feed-Grafik „Wochenende in Zahlen“. Die Grafik zeigt zahlen.gesamt (Events Fr–So) und die "
              "Kategorien aus zahlen.balken. Nenne die Gesamtzahl genau so, dazu die mitgelieferten Beispiele mit Tag, "
              "Titel und Ort (es können 0 bis 3 sein). aufhaenger: leerer String. warum: leere Liste. Höchstens 700 Zeichen.",
}

VORLAGEN = {
    "mitte-woche": "Format: Karussell zum Wochenende. Kurze Einleitung, dann je Event eine Zeile mit Tag, Titel und "
                   "Ort. Höchstens 900 Zeichen.",
    "tipp-woche": "Format: Feed-Einzeltipp „Tipp der Woche“. caption_ig und caption_fb: 2–4 Sätze, mit Tag, Uhrzeit "
                  "und Ort. Höchstens 600 Zeichen.",
    "wochenende": "Format: Karussell „Wochenende in Düsseldorf“. Kurze Einleitung (1–2 Sätze), dann je Event eine "
                  "Zeile mit Tag, Titel und Ort. Höchstens 900 Zeichen.",
    "reel-wochenende": "Format: Reel zum Wochenende (Diashow mit denselben Events wie das Karussell). Kurz: 1–3 Sätze "
                       "Einleitung, keine Liste aller Events. Höchstens 500 Zeichen.",
    "wochenvorschau": "Format: Karussell „Deine Woche“ zum Magazin-Beitrag (Titel steht in beitrag_titel). Kurze "
                      "Einleitung, dann je Event eine Zeile mit Tag, Titel und Ort, zum Schluss der Hinweis auf den "
                      "ganzen Artikel im Magazin. Höchstens 900 Zeichen.",
    "monats-tipps": "Format: Karussell „Top-Events im Monat“ zum Magazin-Beitrag (Titel in beitrag_titel). Kurze "
                    "Einleitung, dann je Event eine Zeile mit Tag, Titel und Ort, zum Schluss der Hinweis auf den "
                    "ganzen Artikel im Magazin. Höchstens 900 Zeichen.",
}


@dataclass
class KiAntwort:
    daten: dict
    tokens_ein: int
    tokens_aus: int
    modell: str


def vorlage(t: Termin) -> str:
    if t.slot == "reel-wochenende":
        return VORLAGEN[t.slot]  # Reel: eigene kurze Vorlage, Farbwelt wie das Karussell
    return VORLAGEN_SERIE.get(t.serie or "") or VORLAGEN[t.slot]


def _event_eingabe(e: dict, felder: tuple) -> dict:
    """Event-Felder für den Text; bei offenem Ende (Plan Ausstellungen 4.8) ohne das vorläufige datum_bis."""
    d = {k: e.get(k) for k in felder}
    if e.get("ende_offen"):
        d["datum_bis"] = None
        d["ende_offen"] = True
    return d


def eingabe_bauen(t: Termin, events: list[dict], beitrag_titel: str | None, hinweise: list[str] | None = None,
                  zahlen: dict | None = None) -> str:
    felder = ("id", "titel", "datum", "datum_bis", "uhrzeit", "ort", "kategorie", "gratis", "preis",
              "beschreibung_kurz", "ort_instagram")
    d: dict[str, Any] = {"slot": t.slot, "serie": t.serie or "klassisch", "posttag": t.tag.isoformat(),
                         "beitrag_titel": beitrag_titel, "max_erwaehnungen": handles_max(t),
                         "events": [_event_eingabe(e, felder) for e in events]}
    if zahlen:
        d["zahlen"] = {"gesamt": zahlen.get("gesamt"), "balken": zahlen.get("balken")}
    if hinweise:
        d["korrekturen_aus_der_pruefung"] = hinweise
    return json.dumps(d, ensure_ascii=False)


def claude_aufrufen(system: str, eingabe: str) -> KiAntwort:
    """Ein Aufruf mit strukturierter Ausgabe (output_config). Ablehnung → server-seitiger Ausweich (wie magazin.py)."""
    import anthropic
    client = anthropic.Anthropic()
    antwort = client.messages.create(
        model=MODELL, max_tokens=4000, system=system,
        output_config={"effort": "medium", "format": {"type": "json_schema", "schema": SCHEMA}},
        messages=[{"role": "user", "content": eingabe}],
        extra_headers={"anthropic-beta": "server-side-fallback-2026-07-01"},
        extra_body={"fallbacks": "default"},
    )
    if antwort.stop_reason == "refusal":
        raise RuntimeError("Das Modell hat die Texte abgelehnt (stop_reason refusal)")
    if antwort.stop_reason == "max_tokens":
        raise RuntimeError("Antwort abgeschnitten (max_tokens)")
    roh = next(b.text for b in antwort.content if b.type == "text")
    return KiAntwort(json.loads(roh), antwort.usage.input_tokens, antwort.usage.output_tokens, antwort.model)


# ── Prüfungen (5.3) ────────────────────────────────────────────────────────────────────────────────

URL = re.compile(r"https?://\S+|www\.\S+|\b[a-z0-9-]+\.(?:de|com|events|org|net|info|nrw|io)\b(?:/\S*)?", re.I)
URL_FB = re.compile(r"https?://\S+|www\.\S+", re.I)
HANDLE = re.compile(r"(?<![\w.])@([A-Za-z0-9._]{1,30})")
HASHTAG = re.compile(r"(?<!\w)#\w+")
BETRAG = re.compile(r"(\d+(?:[.,]\d{1,2})?)\s*(?:€|euro\b|eur\b)|(?:€|\beuro\b|\beur\b)\s*(\d+(?:[.,]\d{1,2})?)", re.I)
# „20:00“, „20 Uhr“, „20.30 Uhr“ – ein Punkt nur vor „Uhr“, sonst wäre „5.12.“ eine Uhrzeit
UHRZEIT = re.compile(r"\b([01]?\d|2[0-3]):([0-5]\d)\b|\b([01]?\d|2[0-3])(?:\.([0-5]\d))?\s*Uhr\b", re.I)
# Zählungen wie „das zweite Dezemberwochenende“, „am 3. Advent“, „KW 49“ (erster echter Lauf 30.11.2026: falsch gezählt)
ZAEHLUNG = re.compile(r"(?:\b(?:erste[nrsm]?|zweite[nrsm]?|dritte[nrsm]?|vierte[nrsm]?|fünfte[nrsm]?|letzte[nrsm]?)|(?<![\d.])\d\.(?!\d))"
                      r"\s+(?:[\wäöüß-]+\s+)?(?:[\wäöüß-]*wochenende|advent|adventssonntag|woche)\b|\bKW\s*\d+|\bKalenderwoche\b", re.I)
WOCHENTAG = re.compile(r"\b(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)", re.I)
GRATIS = re.compile(r"kostenlos|gratis|eintritt frei|umsonst|freier eintritt|ohne eintritt|nichts kosten|(?<![\d.,])0\s?€", re.I)
AUSVERKAUFT = re.compile(r"ausverkauft|restlos|letzte tickets|letzte karten|restkarten|nur noch wenige|"
                         r"schnell sein|tickets? sind knapp", re.I)
EMOJI = re.compile("[\U0001F300-\U0001FAFF\U00002600-\U000027BF\U0001F1E6-\U0001F1FF]")
IG_MAX, IG_HASHTAGS_MAX, FB_MAX = 2200, 30, 5000
ZIEL_ZEICHEN = {"tipp-woche": 600, "reel-wochenende": 600, "zahlen": 700}  # sonst 1000 (Karussell mit Event-Zeilen)
HANDLES_MAX = 3  # Einzeltipp (Feed); Karussell und Reel: HANDLES_MAX_MEHR (Plan Erwähnungen M3)
HANDLES_MAX_MEHR = 5


def handles_max(t: Termin) -> int:
    """Höchstzahl fremder @-Erwähnungen je Caption (M3): Einzelbild 3, Karussell und Reel 5."""
    return HANDLES_MAX if t.typ == "feed" else HANDLES_MAX_MEHR
WARUM_MAX = 80


def erlaubte_tage(t: Termin, events: list[dict]) -> set[date]:
    tage = {t.tag}
    for e in events:
        try:
            von = date.fromisoformat(str(e["datum"])[:10])
            bis = date.fromisoformat(str(e.get("datum_bis") or e["datum"])[:10])
        except (KeyError, ValueError):
            continue
        for i in range(min((bis - von).days, 62) + 1):
            tage.add(von + timedelta(days=i))
    if t.slot in ("wochenende", "reel-wochenende", "mitte-woche"):
        fr = _freitag(t.tag)
        tage |= {fr + timedelta(days=i) for i in range(3)}
    return tage


def _zahl(s: str) -> str:
    return s.replace(",", ".").rstrip("0").rstrip(".") if ("," in s or "." in s) else s


def pruefen(t: Termin, events: list[dict], text_ig: str, text_fb: str, warum: list[dict], aufhaenger: str = "") -> dict:
    """Prüfungen 5.3 an den Texten des Modells (vor dem Anhängen von Links und Hashtags); Aufhänger mit denselben
    Prüfungen (Stufe 2a F8) plus Länge, bei R4 „gratis“ nur, wenn alle Events kostenlos sind (F9, F34)."""
    meldungen: list[str] = []
    hinweise: list[str] = []
    ids = {e["id"] for e in events}
    alles = f"{text_ig}\n{text_fb}\n{aufhaenger}\n" + "\n".join(str(w.get("text", "")) for w in warum)
    if len(aufhaenger.strip()) > AUFHAENGER_MAX:
        meldungen.append(f"Aufhänger länger als {AUFHAENGER_MAX} Zeichen")
    if aufhaenger.strip() and (URL.search(aufhaenger) or HASHTAG.search(aufhaenger) or EMOJI.search(aufhaenger)):
        meldungen.append("Aufhänger mit Link, Hashtag oder Emoji")
    if t.serie == "unter10" and GRATIS.search(aufhaenger) and not all(e.get("gratis") for e in events):
        meldungen.append("„gratis“ im Aufhänger, obwohl nicht alle Events kostenlos sind")
    # Daten nur aus den Events des Posts (Jahreswechsel: ein Datum ohne Jahr kann ins Folgejahr gehören)
    erlaubt = erlaubte_tage(t, events)
    titel = " ".join(str(e.get("titel") or "") for e in events)
    erlaubt |= set(daten_im_text(titel, t.tag.year))  # Daten, die im Event-Titel stehen (Cursor-Prüfung 8)
    for d in daten_im_text(alles, t.tag.year):
        folge = d.replace(year=d.year + 1) if not (d.month == 2 and d.day == 29) else d
        if d not in erlaubt and folge not in erlaubt:
            meldungen.append(f"Datum {d.strftime('%d.%m.')} gehört zu keinem Event des Posts")
    # Wochentage ohne Datum (Cursor-Prüfung 8): nur Tage, an denen ein Event des Posts liegt
    tage_namen = {WOCHENTAGE[d.weekday()].lower() for d in erlaubt}
    for m in WOCHENTAG.finditer(alles):
        if m.group(1).lower() not in tage_namen and m.group(1).lower() not in titel.lower():
            meldungen.append(f"Wochentag „{m.group(1)}“ passt zu keinem Event des Posts")
            break
    # Uhrzeiten nur aus den Daten (Cursor-Prüfung 8)
    zeiten = {str(e.get("uhrzeit"))[:5] for e in events if e.get("uhrzeit")}
    for m in UHRZEIT.finditer(alles):
        h, mi = (m.group(1), m.group(2)) if m.group(1) is not None else (m.group(3), m.group(4) or "00")
        if f"{int(h):02d}:{mi}" not in zeiten:
            meldungen.append(f"Uhrzeit „{m.group(0).strip()}“ steht nicht in den Daten")
    # Links: im Instagram-Text keine, im Facebook-Text setzt sie das System (nur diesdas.events).
    # Eine Adresse, die schon im Event-Titel steht (z. B. „stadt.de-Lauf“), ist kein Link-Fehlalarm.
    titel_adressen = {u.group(0).lower() for u in URL.finditer(titel)}
    if any(u.group(0).lower() not in titel_adressen for u in URL.finditer(text_ig)):
        meldungen.append("Link im Instagram-Text")
    for m in URL_FB.finditer(text_fb):
        if not m.group(0).startswith(f"{SITE_URL}/"):
            meldungen.append("Fremder Link im Facebook-Text")
    # Hashtags setzt nur das System
    if HASHTAG.search(text_ig) or HASHTAG.search(text_fb):
        meldungen.append("Hashtag im Text (die Hashtags setzt das System)")
    # @-Erwähnungen nur auf Instagram, nur aus orte.instagram, höchstens 3 (Einzeltipp) bzw. 5 (Karussell, Reel)
    handles = {str(e.get("ort_instagram") or "").lower() for e in events if e.get("ort_instagram")} | {EIGENES_PROFIL}
    genannt = [h.lower().rstrip(".") for h in HANDLE.findall(text_ig)]
    fremd = sorted({h for h in genannt if h not in handles})
    if fremd:
        meldungen.append(f"Instagram: @-Erwähnung nicht aus den Orten: {', '.join('@' + h for h in fremd)}")
    if len([h for h in genannt if h != EIGENES_PROFIL]) > handles_max(t):
        meldungen.append(f"Instagram: mehr als {handles_max(t)} @-Erwähnungen")
    # Facebook verlinkt keine Instagram-Profile: dort gar keine fremden @-Erwähnungen (Cursor-Prüfung Erwähnungen, Befund 1)
    fb_handles = sorted({h.lower().rstrip(".") for h in HANDLE.findall(text_fb)} - {EIGENES_PROFIL})
    if fb_handles:
        meldungen.append(f"Facebook: keine @-Erwähnungen ({', '.join('@' + h for h in fb_handles)})")
    # Clickbait, Verfügbarkeit, Preise
    if CLICKBAIT.search(alles):
        meldungen.append(f"Clickbait: „{CLICKBAIT.search(alles).group(0)}“")
    if ZAEHLUNG.search(alles):
        meldungen.append(f"Zählung „{ZAEHLUNG.search(alles).group(0)}“ – bitte weglassen und die Daten nennen")
    if AUSVERKAUFT.search(alles):
        meldungen.append(f"Verfügbarkeit erfunden: „{AUSVERKAUFT.search(alles).group(0)}“")
    preise = " ".join(str(e.get("preis") or "") for e in events)
    bekannte = {_zahl(z) for z in re.findall(r"\d+(?:[.,]\d{1,2})?", preise)}
    for m in BETRAG.finditer(alles):
        if _zahl(m.group(1) or m.group(2)) not in bekannte:
            meldungen.append(f"Preis „{m.group(0).strip()}“ steht nicht in den Daten")
    if GRATIS.search(alles) and not any(e.get("gratis") for e in events):
        meldungen.append("„kostenlos“ ohne kostenloses Event")
    # Emojis höchstens 2 je Text
    for name, text in (("Instagram", text_ig), ("Facebook", text_fb)):
        if len(EMOJI.findall(text)) > 2:
            meldungen.append(f"{name}: mehr als 2 Emojis")
    # „Warum hin?“
    for w in warum:
        if w.get("event_id") not in ids:
            meldungen.append("Zeile „Warum hin?“ zu einem fremden Event")
        elif len(str(w.get("text", ""))) > WARUM_MAX:
            meldungen.append(f"„Warum hin?“ länger als {WARUM_MAX} Zeichen")
    if t.typ != "reel" and t.serie != "zahlen":
        fehlend = ids - {w.get("event_id") for w in warum}
        if fehlend:
            hinweise.append(f"{len(fehlend)} Event(s) ohne „Warum hin?“")
    if not text_ig.strip() or not text_fb.strip():
        meldungen.append("Leerer Text")
    ziel = ZIEL_ZEICHEN.get(t.slot) if t.slot == "reel-wochenende" else ZIEL_ZEICHEN.get(t.serie or "", ZIEL_ZEICHEN.get(t.slot, 1000))
    if len(text_ig) > ziel:
        hinweise.append(f"Instagram-Text hat {len(text_ig)} Zeichen (Ziel höchstens {ziel})")
    return {"ergebnis": "rot" if meldungen else "gruen", "meldungen": meldungen, "hinweise": hinweise}


# ── Captions zusammensetzen ────────────────────────────────────────────────────────────────────────

def link_hinweis(slot: str) -> str:
    if slot in MAGAZIN_SLOTS:
        return "Ganzer Artikel: Link in Bio"
    if slot == "tipp-woche":
        return "Mehr: Link in Bio"
    return "Alle Infos: Link in Bio"


def captions_bauen(t: Termin, events: list[dict], text_ig: str, text_fb: str, beitrag_slug: str | None) -> tuple[str, str, int]:
    """IG: Text + „Link in Bio“ + Hashtags aus der festen Liste. FB: Text + Links auf unsere Seiten."""
    tags = hashtags([str(e.get("kategorie") or "") for e in events], t.slot)
    ig = f"{text_ig.strip()}\n\n{link_hinweis(t.slot)}\n\n{' '.join(tags)}"
    links: list[str] = []
    if beitrag_slug:
        links.append(f"Ganzer Artikel: {SITE_URL}/magazin/{beitrag_slug}")
    if t.slot == "tipp-woche" and events and events[0].get("url"):
        links.append(f"Mehr: {events[0]['url']}")
    elif t.slot != "tipp-woche":
        links += [f"• {e['titel']}: {e['url']}" for e in events if e.get("url")]
    if t.serie == "zahlen":
        links.append(f"Alle Events am Wochenende: {SITE_URL}/wochenende")
    fb = text_fb.strip() + ("\n\n" + "\n".join(links) if links else "")
    return ig, fb, len(tags)


def gesamt_pruefen(ig: str, fb: str, anzahl_tags: int, pruefung: dict) -> dict:
    """Grenzen von Instagram/Facebook am fertigen Text (5.3)."""
    if len(ig) > IG_MAX:
        pruefung["meldungen"].append(f"Instagram-Text hat {len(ig)} Zeichen (Grenze {IG_MAX})")
    if anzahl_tags > min(IG_HASHTAGS_MAX, GESAMT_MAX) or len(HASHTAG.findall(ig)) > IG_HASHTAGS_MAX:
        pruefung["meldungen"].append("Zu viele Hashtags")
    if len(fb) > FB_MAX:
        pruefung["meldungen"].append(f"Facebook-Text hat {len(fb)} Zeichen (Grenze {FB_MAX})")
    pruefung["ergebnis"] = "rot" if pruefung["meldungen"] else "gruen"
    return pruefung


# ── Lauf: Vorschläge ───────────────────────────────────────────────────────────────────────────────

@dataclass
class Kontext:
    db: Datenbank
    dry_run: bool = False
    schluessel: str | None = None
    post: Callable | None = None                       # httpx.post (Tests: Attrappe)
    ki: Callable[[str, str], KiAntwort] | None = None   # claude_aufrufen (Tests: Attrappe)
    jetzt: datetime | None = None
    reel_bauen: Callable[[dict], str] | None = None    # reel_lauf (Tests: Attrappe)
    # Vorschläge dieses Laufs (Rotation sieht sie auch im Probelauf, F4): (slot, tag) → {slot, typ, serie, ...}
    angelegt: dict = None  # type: ignore[assignment]

    def __post_init__(self):
        if self.angelegt is None:
            self.angelegt = {}


def _jetzt(k: Kontext) -> datetime:
    return k.jetzt or jetzt_utc()


def _kanaele(typ: str) -> list[str]:
    return ["instagram"] if typ == "story" else ["instagram", "facebook"]


def _merken(k: Kontext, t: Termin, folien: list[dict], status: str) -> None:
    """Vorschlag dieses Laufs für die Rotation der folgenden Tage merken (auch im Probelauf, F4)."""
    k.angelegt[(t.slot, t.tag.isoformat())] = {"slot": t.slot, "typ": t.typ, "serie": t.serie, "tag": t.tag.isoformat(),
                                               "status": status, "geplant_fuer": t.geplant_fuer.isoformat(), "folien": folien}


def vorschlag_erstellen(k: Kontext, t: Termin, einst: dict, erzwingen: bool = False) -> str:
    """Einen Slot anlegen oder auffrischen. Rückgabe: angelegt | aufgefrischt | unveraendert | entfaellt |
    gesperrt | dry-run | nicht_veroeffentlicht."""
    vorhanden = k.db.post_am(t.slot, t.tag.isoformat())
    if vorhanden and (vorhanden["status"] != "vorschlag" or vorhanden.get("bearbeitet_am")):
        logger.info("Social %s %s: schon %s bzw. bearbeitet – bleibt", t.slot, t.tag, vorhanden["status"])
        return "gesperrt"

    beitrag_titel = t.beitrag_titel
    auswahl: dict = {}
    if t.slot == "reel-wochenende":
        karussell = k.db.post_am("wochenende", (t.tag - timedelta(days=1)).isoformat())
        if not karussell or karussell["status"] in ("verworfen", "verfallen") or not karussell.get("folien"):
            logger.info("Social %s %s: kein Wochenend-Karussell – entfällt%s", t.slot, t.tag,
                        " (im Probelauf wird das Karussell nicht angelegt)" if k.dry_run else "")
            return "entfaellt"
        folien = karussell["folien"]
        events = events_aus_folien(folien)
        t = replace(t, serie=karussell.get("serie") or "klassisch")  # Farbwelt wie das Karussell
    else:
        try:
            auswahl = auswahl_holen(t.slot, t.tag, k.schluessel, t.beitrag_id, k.post)
        except BeitragNichtVeroeffentlicht:
            logger.info("Social %s %s: Magazin-Beitrag nicht veröffentlicht – nichts angelegt", t.slot, t.tag)
            return "nicht_veroeffentlicht"
        # Erst die Route, dann alles, was vom Typ abhängt (Stufe 2a F2, F19)
        t = replace(t, typ=auswahl.get("typ") or t.typ,
                    serie=auswahl.get("serie") or ("magazin" if t.slot in MAGAZIN_SLOTS else "klassisch"))
        alle = auswahl["events"]
        if auswahl.get("entfaellt") or (not alle and t.serie != "zahlen"):
            logger.info("Social %s %s: entfällt (%s Bilder geprüft)", t.slot, t.tag, auswahl.get("geprueft"))
            return "entfaellt"
        folien = folien_bauen(t, alle, auswahl)
        folien, ersatz = rotation_anwenden(k, t, folien, alle)
        if ersatz:
            logger.info("Social %s %s: Ersatz-Layout (gleiches Layout wie der vorige Post)", t.slot, t.tag)
        auf_folien = set(post_events(folien))
        # Nur Events, die auch auf den Folien stehen; R6 behält die Beispiele für den Text (F25)
        events = alle if t.serie == "zahlen" else [e for e in alle if e["id"] in auf_folien]
    event_ids = post_events(folien)

    # Gleiche Events wie der vorhandene, unbearbeitete Vorschlag (Cursor-Prüfung 8/3, Stufe 2a F22, F30, F38):
    # - nichts geändert → nichts schreiben, kein Modellaufruf (Kosten, ruhiger Admin)
    # - nur Bild, Grafik (Zahl, Balken) oder Layout geändert → Folien neu, Texte bleiben (kein Modellaufruf)
    # - Titel, Datum, Uhrzeit, Ort (bei R4 auch Preis) geändert → neuer Text
    gleich = (vorhanden and not erzwingen and list(vorhanden.get("event_ids") or []) == event_ids
              and vorhanden.get("typ") == t.typ and (vorhanden.get("serie") or "klassisch") == t.serie)
    if gleich:
        art = folien_aenderung(vorhanden.get("folien") or [], folien)
        if art == "keine":
            logger.info("Social %s %s: Auswahl unverändert – kein neuer Text", t.slot, t.tag)
            _merken(k, t, vorhanden.get("folien") or folien, "vorschlag")
            return "unveraendert"
        if art == "bild" and t.typ != "story" and vorhanden.get("caption_ig"):
            modelltexte_uebernehmen(vorhanden.get("folien") or [], folien)
            _merken(k, t, folien, "vorschlag")
            if k.dry_run:
                logger.info("[Dry-Run] Social %s %s: nur Bilder/Grafik geändert – Folien würden neu gebaut", t.slot, t.tag)
                return "dry-run"
            ergebnis = k.db.vorschlag_setzen({
                "slot": t.slot, "typ": t.typ, "serie": t.serie, "kanaele": _kanaele(t.typ),
                "geplant_fuer": t.geplant_fuer.isoformat(), "tag": t.tag.isoformat(), "event_ids": event_ids,
                "beitrag_id": t.beitrag_id, "folien": folien, "caption_ig": vorhanden["caption_ig"],
                "caption_fb": vorhanden.get("caption_fb"), "pruefung": vorhanden.get("pruefung"), "status": "vorschlag"})
            logger.info("Social %s %s: %s (nur Bilder/Grafik neu, Text bleibt)", t.slot, t.tag, ergebnis)
            return ergebnis

    daten: dict[str, Any] = {
        "slot": t.slot, "typ": t.typ, "serie": t.serie, "kanaele": _kanaele(t.typ), "geplant_fuer": t.geplant_fuer.isoformat(),
        "tag": t.tag.isoformat(), "event_ids": event_ids, "beitrag_id": t.beitrag_id, "folien": folien,
    }
    if t.typ == "story":
        # Stories ohne KI-Text (E4); automatisch freigegeben nur die tägliche Story „Heute“ (E7, Stufe 2a F5)
        daten["status"] = "freigegeben" if einst.get("story_auto") and t.slot == "story-heute" else "vorschlag"
        daten["pruefung"] = {"ergebnis": "gruen", "meldungen": [], "hinweise": [], "ki": False,
                             "zeitpunkt": _jetzt(k).isoformat()}
        _merken(k, t, folien, daten["status"])
        if k.dry_run:
            logger.info("[Dry-Run] Social %s %s: %d Events, Status %s", t.slot, t.tag, len(events), daten["status"])
            return "dry-run"
        ergebnis = k.db.vorschlag_setzen(daten)
        logger.info("Social %s %s: %s (%d Events, ohne KI)", t.slot, t.tag, ergebnis, len(events))
        return ergebnis

    _merken(k, t, folien, "vorschlag")
    if k.dry_run:
        logger.info("[Dry-Run] Social %s %s: Serie %s, %d Events, Modellaufruf ausgelassen", t.slot, t.tag, t.serie, len(events))
        return "dry-run"

    system = "\n\n".join((REGELN, vorlage(t)))
    kosten = 0.0
    korrekturen: list[str] = []
    pruefung: dict = {}
    ig = fb = aufh = ""
    warum: list[dict] = []
    modell = MODELL
    for versuch in (1, 2):
        antwort = (k.ki or claude_aufrufen)(system, eingabe_bauen(t, events, beitrag_titel, korrekturen, auswahl.get("zahlen")))
        kosten += antwort.tokens_ein * PREIS_EIN + antwort.tokens_aus * PREIS_AUS
        modell = antwort.modell
        d = antwort.daten
        text_ig, text_fb = str(d.get("caption_ig") or ""), str(d.get("caption_fb") or "")
        aufh = str(d.get("aufhaenger") or "") if t.serie in ("geheimtipp", "gratis", "unter10") and t.typ != "reel" else ""
        warum = [w for w in d.get("warum") or [] if isinstance(w, dict)]
        pruefung = pruefen(t, events, text_ig, text_fb, warum, aufh)
        ig, fb, n_tags = captions_bauen(t, events, text_ig, text_fb, t.beitrag_slug)
        pruefung = gesamt_pruefen(ig, fb, n_tags, pruefung)
        pruefung["versuche"] = versuch
        if pruefung["ergebnis"] == "gruen":
            break
        korrekturen = pruefung["meldungen"]
        logger.info("Social %s %s: Prüfung rot (%d Punkte), Versuch %d", t.slot, t.tag, len(korrekturen), versuch)

    je_event = {w["event_id"]: str(w.get("text", "")).strip()[:WARUM_MAX] for w in warum if w.get("event_id")}
    for f in folien:
        if f.get("art") == "event" and t.typ != "reel":
            f["warum"] = je_event.get(f["event_id"]) or f.get("warum")
    if t.typ != "reel":
        aufhaenger_setzen(t, folien, aufh)
    pruefung.update({"ki": True, "modell": modell, "prompt_version": PROMPT_VERSION, "zeitpunkt": _jetzt(k).isoformat(),
                     "aufhaenger": aufh.strip()[:AUFHAENGER_MAX] or None, "rueckfall": auswahl.get("rueckfall")})
    daten.update({"folien": folien, "caption_ig": ig, "caption_fb": fb, "pruefung": pruefung,
                  "ki_kosten_usd": round(kosten, 4), "status": "vorschlag"})
    ergebnis = k.db.vorschlag_setzen(daten)
    logger.info("Social %s %s: %s (Serie %s, %d Events, Prüfung %s, %.4f $)", t.slot, t.tag, ergebnis, t.serie, len(events),
                pruefung["ergebnis"], kosten)
    return ergebnis


def magazin_termine(k: Kontext, einst: dict, slots: tuple[str, ...]) -> list[Termin]:
    """Magazin-Slots aus veröffentlichten Beiträgen (E7). Fehlt der Beitrag bis zum letzten Termin, entfällt der Slot."""
    jetzt = _jetzt(k)
    aus: list[Termin] = []
    for rubrik in slots:
        e = plan_eintrag(einst.get("wochenplan") or [], rubrik)
        if not e:
            continue
        ab = (heute_berlin(jetzt) - timedelta(days=7)).isoformat()
        for b in k.db.magazin_beitraege(rubrik, ab):
            veroeffentlicht = iso(b.get("veroeffentlicht_am"))
            try:
                von = date.fromisoformat(str(b["gueltig_von"])[:10])
            except (KeyError, ValueError):
                continue
            if not veroeffentlicht or veroeffentlicht > jetzt:
                continue  # geplant, noch nicht sichtbar
            letzter_tag = von if rubrik == "wochenvorschau" else von.replace(day=3)
            if letzter_tag < heute_berlin(jetzt):
                continue  # Ausgabe vorbei, nichts zu melden
            g = magazin_termin(rubrik, veroeffentlicht, von, e.get("zeit", "18:00"))
            if g is None:
                logger.info("Social %s: Beitrag %s zu spät veröffentlicht – Slot entfällt", rubrik, b.get("slug"))
                continue
            if g > jetzt:
                aus.append(Termin(rubrik, SLOT_TYP[rubrik], g.astimezone(BERLIN).date(), g, b["id"], b.get("slug"),
                                  b.get("titel")))
    return aus


def vorschlaege_lauf(k: Kontext, tage: int = VORSCHLAG_TAGE, slot: str | None = None, post_id: str | None = None,
                     neu_aufbauen: bool = False) -> dict[str, int]:
    """Vorschläge anlegen. Mit post_id: genau diesen Post neu erzeugen („Neu erzeugen“ im Admin).
    neu_aufbauen (F17): alle unbearbeiteten Vorschläge im Vorlauf neu erzeugen (einmal nach dem Deploy von Stufe 2a);
    bearbeitete und freigegebene Posts bleiben."""
    einst = k.db.einstellungen()
    if einst.get("modus") == "aus" and not k.dry_run:
        logger.info("Social: modus = aus – keine Vorschläge")
        return {}
    jetzt = _jetzt(k)
    zahlen: dict[str, int] = {}

    def zaehlen(e: str) -> None:
        zahlen[e] = zahlen.get(e, 0) + 1

    if post_id:
        p = k.db.post_laden(post_id)
        if not p or p["status"] != "vorschlag" or p.get("bearbeitet_am"):
            logger.info("Social: Post %s nicht neu erzeugbar (fehlt, nicht vorschlag oder bearbeitet)", post_id)
            return {"gesperrt": 1}
        tag = date.fromisoformat(str(p["tag"])[:10])
        b = None
        if p.get("beitrag_id"):
            b = next((x for x in k.db.magazin_beitraege(p["slot"], "1900-01-01") if x["id"] == p["beitrag_id"]), None)
        t = Termin(p["slot"], p["typ"], tag, iso(p["geplant_fuer"]), p.get("beitrag_id"),
                   b.get("slug") if b else None, b.get("titel") if b else None)
        zaehlen(_sicher(k, t, einst, erzwingen=True))
        return zahlen

    liste: list[Termin] = []
    if slot in (None, *MAGAZIN_SLOTS):
        liste += magazin_termine(k, einst, (slot,) if slot else MAGAZIN_SLOTS)
    if slot not in MAGAZIN_SLOTS:
        liste += [t for t in termine(einst.get("wochenplan") or [], heute_berlin(jetzt), tage, jetzt)
                  if slot is None or t.slot == slot or (slot == "wochenende" and t.slot == "reel-wochenende")]
    # Zeitliche Reihenfolge (F4, F15): jeder Tag sieht die Vorschläge der Tage davor
    for t in sorted(liste, key=lambda t: (t.geplant_fuer, SLOT_REIHE[t.slot])):
        zaehlen(_sicher(k, t, einst, erzwingen=neu_aufbauen))

    # Video für freigegebene Reels ohne video_url (Anstoß verworfen, E7/E11)
    if slot is None:
        for p in k.db.reels_ohne_video():
            try:
                (k.reel_bauen or (lambda q: reel_lauf(k, q)))(p)
                zaehlen("reel")
            except Exception as e:
                logger.error("Social Reel %s: Video nicht gebaut (%s)", p["id"], type(e).__name__)
                zaehlen("reel_fehler")
    logger.info("Social Vorschläge: %s", ", ".join(f"{n} {e}" for e, n in sorted(zahlen.items())) or "nichts zu tun")
    return zahlen


def _sicher(k: Kontext, t: Termin, einst: dict, erzwingen: bool = False) -> str:
    """Ein Slot; Fehler bleiben auf diesen Slot beschränkt (andere Slots laufen weiter)."""
    try:
        return vorschlag_erstellen(k, t, einst, erzwingen)
    except AuswahlFehler as e:
        logger.error("Social %s %s: %s – nichts angelegt", t.slot, t.tag, e)
        return "fehler"
    except Exception as e:
        logger.error("Social %s %s: Fehler %s – nichts angelegt", t.slot, t.tag, type(e).__name__)
        return "fehler"


# ── Reel (E11) ─────────────────────────────────────────────────────────────────────────────────────

FPS = 30
FOLIE_S = 2.5
RAND_S = 3.0          # Titel- und Schlussfolie etwas länger
UEBERBLENDUNG_S = 0.5
VIDEO_MIN_S, VIDEO_MAX_S = 3.0, 90.0
# Der Bucket erlaubt 100 MB; die projektweite Upload-Grenze von Supabase kann niedriger sein (50 MB im Free-Plan).
# Ein Reel von etwa 25 s hat 10–20 MB; 45 MB lässt Luft und bleibt unter beiden Grenzen (Meta erlaubt bis 300 MB).
VIDEO_MAX_BYTES = 45 * 1024 * 1024


def dauern(n: int) -> list[float]:
    return [RAND_S if i in (0, n - 1) and n > 2 else FOLIE_S for i in range(n)]


def gesamtdauer(d: list[float]) -> float:
    return round(sum(d) - UEBERBLENDUNG_S * (len(d) - 1), 3)


def ffmpeg_befehl(bilder: list[str], ziel: str, ffmpeg: str = "ffmpeg") -> list[str]:
    """Diashow 9:16 nach Metas Reel-Vorgabe (E11): H.264 high, yuv420p, 30 fps, geschlossene GOP, AAC 48 kHz stereo
    (stille Quelle), moov vorn, keine Edit-List. Jede Folie mit leichtem Zoom, weiche Überblendung."""
    d = dauern(len(bilder))
    total = gesamtdauer(d)
    befehl = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y"]
    for b in bilder:
        befehl += ["-i", b]
    befehl += ["-f", "lavfi", "-t", f"{total}", "-i", "anullsrc=channel_layout=stereo:sample_rate=48000"]
    teile: list[str] = []
    for i, dauer in enumerate(d):
        frames = int(round(dauer * FPS))
        # JPEGs sind „full range“ (yuvj420p). Ohne Umrechnung auf „tv“ schreibt x264 das Full-Range-Flag, und ffprobe
        # meldet yuvj420p statt yuv420p (erster echter Lauf 30.11.2026). Deshalb ausdrücklich auf tv-Bereich umrechnen.
        teile.append(f"[{i}:v]scale=2160:3840:out_range=tv,setsar=1,"
                     f"zoompan=z='min(zoom+0.0008,1.06)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
                     f"d={frames}:s=1080x1920:fps={FPS},format=yuv420p,setparams=range=tv,settb=AVTB[v{i}]")
    if len(d) == 1:
        teile.append("[v0]null[vout]")
    else:
        laenge = d[0]
        vorher = "v0"
        for i in range(1, len(d)):
            offset = round(laenge - UEBERBLENDUNG_S, 3)
            name = "vout" if i == len(d) - 1 else f"x{i}"
            teile.append(f"[{vorher}][v{i}]xfade=transition=fade:duration={UEBERBLENDUNG_S}:offset={offset}[{name}]")
            laenge = laenge + d[i] - UEBERBLENDUNG_S
            vorher = name
    befehl += ["-filter_complex", ";".join(teile), "-map", "[vout]", "-map", f"{len(bilder)}:a",
               "-c:v", "libx264", "-profile:v", "high", "-pix_fmt", "yuv420p", "-color_range", "tv", "-r", str(FPS),
               "-g", "60", "-keyint_min", "60", "-sc_threshold", "0", "-flags", "+cgop",
               "-c:a", "aac", "-ar", "48000", "-ac", "2", "-b:a", "128k",
               "-t", f"{total}", "-shortest", "-movflags", "+faststart", "-use_editlist", "0", ziel]
    return befehl


def mp4_atome(daten: bytes) -> list[str]:
    """Pfade aller MP4-Atome (moov/trak/…/elst) in Dateireihenfolge – für die Prüfung „moov vor mdat, kein elst“."""
    container = {b"moov", b"trak", b"mdia", b"minf", b"stbl", b"edts", b"udta", b"dinf", b"mvex", b"moof", b"traf"}
    aus: list[str] = []

    def lesen(start: int, ende: int, pfad: str) -> None:
        pos = start
        while pos + 8 <= ende:
            groesse, art = struct.unpack(">I4s", daten[pos:pos + 8])
            kopf = 8
            if groesse == 1:
                if pos + 16 > ende:
                    return
                groesse = struct.unpack(">Q", daten[pos + 8:pos + 16])[0]
                kopf = 16
            elif groesse == 0:
                groesse = ende - pos
            if groesse < kopf or pos + groesse > ende:
                return
            name = art.decode("latin-1")
            voll = f"{pfad}/{name}" if pfad else name
            aus.append(voll)
            if art in container:
                lesen(pos + kopf, pos + groesse, voll)
            pos += groesse

    lesen(0, len(daten), "")
    return aus


def atome_pruefen(daten: bytes) -> list[str]:
    atome = mp4_atome(daten)
    oben = [a for a in atome if "/" not in a]
    fehler: list[str] = []
    if "moov" not in oben or "mdat" not in oben:
        fehler.append("moov oder mdat fehlt")
    elif oben.index("moov") > oben.index("mdat"):
        fehler.append("moov steht hinter mdat (kein faststart)")
    if any(a.endswith("/elst") for a in atome):
        fehler.append("Edit-List (elst) vorhanden")
    return fehler


def ffprobe_pruefen(pfad: str, ffprobe: str = "ffprobe") -> list[str]:
    """Pixelformat, Codecs, Ton und Dauer nach Metas Vorgabe (Plan 12, Pipeline)."""
    roh = subprocess.run([ffprobe, "-v", "error", "-show_streams", "-show_format", "-of", "json", pfad],
                         capture_output=True, text=True, check=True, timeout=60).stdout
    info = json.loads(roh)
    fehler: list[str] = []
    video = [s for s in info.get("streams", []) if s.get("codec_type") == "video"]
    audio = [s for s in info.get("streams", []) if s.get("codec_type") == "audio"]
    if not video or video[0].get("codec_name") != "h264" or video[0].get("pix_fmt") != "yuv420p":
        v0 = video[0] if video else {}
        fehler.append(f"Video nicht H.264 yuv420p (ist {v0.get('codec_name')} {v0.get('pix_fmt')}, "
                      f"Bereich {v0.get('color_range')})")
    else:
        v = video[0]
        if (v.get("width"), v.get("height")) != (1080, 1920):
            fehler.append("Video nicht 1080×1920")
        if str(v.get("profile", "")).lower() != "high":
            fehler.append(f"H.264-Profil {v.get('profile')} statt High")
        if v.get("avg_frame_rate") not in ("30/1", "30000/1000"):
            fehler.append(f"Bildrate {v.get('avg_frame_rate')} statt 30")
        # Geschlossene GOP lässt sich mit ffprobe nicht direkt lesen; sie folgt aus -flags +cgop im Befehl (Test)
    if not audio or audio[0].get("codec_name") != "aac" or str(audio[0].get("sample_rate")) != "48000" \
            or int(audio[0].get("channels") or 0) != 2:
        fehler.append("Ton nicht AAC 48 kHz stereo")
    dauer = float(info.get("format", {}).get("duration") or 0)
    if not (VIDEO_MIN_S <= dauer <= VIDEO_MAX_S):
        fehler.append(f"Dauer {dauer:.1f} s außerhalb {VIDEO_MIN_S:.0f}–{VIDEO_MAX_S:.0f} s")
    return fehler


def _bild_holen(url: str) -> bytes:
    antwort = httpx.get(url, timeout=30, follow_redirects=False)
    antwort.raise_for_status()
    return antwort.content


def video_bauen(bild_urls: list[str], ordner: Path, holen: Callable[[str], bytes] | None = None) -> bytes:
    """Schnappschüsse laden, ffmpeg, Datei prüfen. Wirft bei jedem Fehler (dann kein Upload)."""
    if not shutil.which("ffmpeg") or not shutil.which("ffprobe"):
        raise RuntimeError("ffmpeg/ffprobe nicht installiert")
    if not bild_urls:
        raise RuntimeError("Reel ohne Schnappschüsse")
    holen = holen or _bild_holen
    pfade: list[str] = []
    for i, u in enumerate(bild_urls):
        if not u.startswith("https://"):
            raise RuntimeError("Schnappschuss-Adresse ohne https")
        p = ordner / f"{i:02d}.jpg"
        p.write_bytes(holen(u))
        pfade.append(str(p))
    ziel = ordner / "reel.mp4"
    subprocess.run(ffmpeg_befehl(pfade, str(ziel)), check=True, timeout=600, capture_output=True)
    daten = ziel.read_bytes()
    fehler = ffprobe_pruefen(str(ziel)) + atome_pruefen(daten)
    if len(daten) > VIDEO_MAX_BYTES:
        fehler.append(f"Datei zu groß ({len(daten) // (1024 * 1024)} MB)")
    if fehler:
        raise RuntimeError("Video entspricht nicht der Vorgabe: " + "; ".join(fehler))
    return daten


def reel_lauf(k: Kontext, p: dict, bauen: Callable[[list[str], Path], bytes] | None = None) -> str:
    """Video bauen, hochladen, dann nur aus „freigegeben“ auf „bereit“. Lehnt die Funktion ab (inzwischen bearbeitet
    oder verworfen), wird das Video wieder gelöscht (Cursor-Prüfung 2, Befund 7)."""
    if p.get("typ") != "reel" or p.get("status") != "freigegeben":
        logger.info("Social Reel %s: Status %s – kein Video", p.get("id"), p.get("status"))
        return "uebersprungen"
    if k.dry_run and not bauen and not (shutil.which("ffmpeg") and shutil.which("ffprobe")):
        logger.info("[Dry-Run] Social Reel %s: %d Folien, ffmpeg fehlt – Video nicht gebaut", p["id"], len(p.get("bilder") or []))
        return "dry-run"
    with tempfile.TemporaryDirectory(prefix="social-reel-") as tmp:
        daten = (bauen or video_bauen)(list(p.get("bilder") or []), Path(tmp))
    if k.dry_run:
        # Probelauf: Video bauen und prüfen, aber nicht hochladen und den Status nicht ändern
        logger.info("[Dry-Run] Social Reel %s: Video gebaut und geprüft (%.1f MB), nicht hochgeladen", p["id"],
                    len(daten) / (1024 * 1024))
        return "dry-run"
    pfad = f"{p['id']}/{p.get('version') or 0}/reel.mp4"
    url = k.db.datei_hochladen(pfad, daten, "video/mp4")
    if k.db.status_setzen(p["id"], ["freigegeben"], "bereit", {"video_url": url}, "Video gebaut"):
        logger.info("Social Reel %s: Video hochgeladen (%d MB), bereit", p["id"], len(daten) // (1024 * 1024))
        return "bereit"
    k.db.dateien_loeschen([pfad])
    logger.info("Social Reel %s: inzwischen geändert – Video wieder gelöscht", p["id"])
    return "verworfen"


# ── Aufräumen (Abschnitt 7, Storage) ───────────────────────────────────────────────────────────────

def ordner_dateien(db: Datenbank, pfad: str, tiefe: int = 0) -> list[str]:
    """Alle Dateien unter pfad (Ordner haben in der Storage-Liste keine id)."""
    aus: list[str] = []
    for eintrag in db.ordner(pfad):
        name = eintrag.get("name")
        if not name or name == ".emptyFolderPlaceholder":
            continue
        voll = f"{pfad}/{name}"
        if eintrag.get("id") is None and tiefe < 3:
            aus += ordner_dateien(db, voll, tiefe + 1)
        else:
            aus.append(voll)
    return aus


def aufraeumen_lauf(k: Kontext) -> int:
    """Dateien von Posts löschen, die seit 30 bis 60 Tagen beendet sind (täglicher Lauf, Fenster statt Merker)."""
    jetzt = _jetzt(k)
    von = (jetzt - timedelta(days=2 * AUFRAEUMEN_TAGE)).isoformat()
    bis = (jetzt - timedelta(days=AUFRAEUMEN_TAGE)).isoformat()
    geloescht = 0
    for p in k.db.beendete_posts(von, bis):
        if p["status"] == "gepostet" and p.get("gepostet_am") and iso(p["gepostet_am"]) > jetzt - timedelta(days=AUFRAEUMEN_TAGE):
            continue
        dateien = ordner_dateien(k.db, p["id"])
        if dateien and not k.dry_run:
            k.db.dateien_loeschen(dateien)
        geloescht += len(dateien)
    logger.info("Social Aufräumen: %d Dateien %s", geloescht, "gefunden (Dry-Run)" if k.dry_run else "gelöscht")
    return geloescht


# ── Erinnerung (E16) ───────────────────────────────────────────────────────────────────────────────

def erinnerung_bauen(posts: list[dict]) -> EmailMessage:
    zeilen = []
    for p in posts:
        g = iso(p["geplant_fuer"]).astimezone(BERLIN)
        rot = " – Prüfung rot, bitte bearbeiten" if (p.get("pruefung") or {}).get("ergebnis") == "rot" else ""
        zeilen.append(f"- {SLOT_TEXT.get(p['slot'], p['slot'])}: {WOCHENTAGE[g.weekday()]} {g:%d.%m. %H:%M} Uhr{rot}")
    m = EmailMessage()
    m["From"] = formataddr(("dies.das.düsseldorf", "hallo@diesdas.events"))
    m["To"] = "hallo@diesdas.events"
    m["Subject"] = f"Social: {len(posts)} Post{'s' if len(posts) != 1 else ''} warten auf Freigabe"
    m["Date"] = formatdate(localtime=True)
    m["Message-ID"] = make_msgid(domain="diesdas.events")
    m.set_content("Hallo,\n\nin den nächsten 36 Stunden sind diese Social-Posts geplant, aber noch nicht freigegeben:\n\n"
                  + "\n".join(zeilen)
                  + f"\n\nOhne Freigabe bis zur Postzeit verfällt ein Post (es wird nichts gepostet).\n\n"
                    f"Zur Freigabe: {ADMIN_URL}\n")
    return m


def erinnern_lauf(k: Kontext, senden: Callable[[EmailMessage], None] | None = None) -> int:
    """Höchstens eine Sammelmail je Lauf; der Workflow startet „erinnern“ nur im täglichen Lauf."""
    jetzt = _jetzt(k)
    posts = k.db.offene_vorschlaege(jetzt.isoformat(), (jetzt + timedelta(hours=ERINNERN_STUNDEN)).isoformat())
    if not posts:
        logger.info("Social Erinnerung: nichts wartet auf Freigabe")
        return 0
    if k.dry_run:
        logger.info("[Dry-Run] Social Erinnerung: %d Posts, keine Mail", len(posts))
        return len(posts)
    (senden or _smtp_senden)(erinnerung_bauen(posts))
    logger.info("Social Erinnerung: Mail zu %d Posts gesendet", len(posts))
    return len(posts)


def _smtp_senden(m: EmailMessage) -> None:
    from pipeline.geburtstag_mails import _versender
    with _versender() as v:
        v.senden(m)


# ── Kommandozeile ──────────────────────────────────────────────────────────────────────────────────

def main(argv: list[str] | None = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)  # Log nur mit Zahlen und Slot-Namen (Abschnitt 8)
    p = argparse.ArgumentParser(description="Social-Job (Vorschläge, Reel, Aufräumen, Erinnerung)")
    p.add_argument("aufgabe", choices=["vorschlaege", "reel", "aufraeumen", "erinnern", "taeglich"])
    p.add_argument("--tage", type=int, default=VORSCHLAG_TAGE)
    p.add_argument("--slot", choices=SLOTS)
    p.add_argument("--post")
    p.add_argument("--neu-aufbauen", action="store_true", help="alle unbearbeiteten Vorschläge neu erzeugen (Stufe 2a F17)")
    p.add_argument("--dry-run", action="store_true")
    a = p.parse_args(argv)
    if a.post and not UUID.match(a.post):
        raise SystemExit("--post braucht eine Post-ID (UUID)")
    if not a.dry_run and os.getenv("SOCIAL_AKTIV") != "1":
        logger.info("SOCIAL_AKTIV ist nicht 1 – nichts geschrieben (nur --dry-run)")
        return 0
    k = Kontext(db=SupabaseDatenbank(), dry_run=a.dry_run,
                schluessel=bereinigen(os.getenv("SOCIAL_JOB_SCHLUESSEL")) or None)
    if a.aufgabe == "reel":
        if not a.post:
            raise SystemExit("reel braucht --post")
        post = k.db.post_laden(a.post)
        if not post:
            logger.info("Social Reel %s: nicht gefunden", a.post)
            return 0
        reel_lauf(k, post)
        return 0
    if a.aufgabe in ("vorschlaege", "taeglich"):
        zahlen = vorschlaege_lauf(k, a.tage, a.slot, a.post, neu_aufbauen=a.neu_aufbauen)
        fehler = zahlen.get("fehler", 0) + zahlen.get("reel_fehler", 0)
    else:
        fehler = 0
    if a.aufgabe in ("aufraeumen", "taeglich"):
        aufraeumen_lauf(k)
    if a.aufgabe in ("erinnern", "taeglich"):
        erinnern_lauf(k)
    return 1 if fehler else 0


if __name__ == "__main__":
    sys.exit(main())
