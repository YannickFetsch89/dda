"""
push_versand.py – DiesDasDüsseldorf
Versand-Job der Push-Mitteilungen der App (Plan docs/plan-app-2026-11-25.md Schritt 5: A4–A6, A19, Abschnitt 4,
P1–P4; Tabelle und Funktionen in database/push_2026-12-15.sql). Muster: pipeline/geburtstag_mails.py.

Zwei Arten:
  1. Erinnerung an gemerkte Events, am Vorabend des Erinnerungstags (A19): eintägig → Vorabend von datum;
     mehrtägig mit gültigem Tag (datum ≤ geplant_am ≤ datum_bis) → Vorabend von geplant_am; sonst Vorabend des
     letzten Tages. Empfänger: alle Geräte des Kontos mit erinnerungen = true, je Gerät höchstens eine am Tag.
  2. Wochenend-Tipps, nur donnerstags, an Geräte mit wochenende = true; entfällt, wenn es Freitag bis Sonntag kein
     Event mit Uhrzeit gibt, das weder abgesagt noch abgelehnt ist.

Zeitplan (.github/workflows/push.yml): 16:20, 17:20 und 18:20 UTC. Gesendet wird nur im Fenster 17:30–21:00
Europe/Berlin (A5). Der erste Lauf im Fenster sendet, spätere finden die Geräte beansprucht (push_beanspruchen).

Aufrufe:
    python -m pipeline.push_versand aufraeumen        # löscht jedes Gerät, 90 Tage nicht gesehen (unabhängig von PUSH_AKTIV)
    python -m pipeline.push_versand senden            # echter Versand, nur mit PUSH_AKTIV=1 und im Fenster
    python -m pipeline.push_versand probe             # zählt nur, schreibt und löscht nichts
    python -m pipeline.push_versand test --erinnerung # nur an PUSH_TESTGERAETE, schreibt kein Datum
    python -m pipeline.push_versand test --wochenende # nur an PUSH_TESTGERAETE, schreibt kein Datum

Umgebung: SUPABASE_URL, SUPABASE_SERVICE_KEY, FIREBASE_DIENSTKONTO_JSON (Base64 des Dienstkonto-JSON),
FIREBASE_PROJEKT_ID (muss das project_id im JSON sein), PUSH_AKTIV, PUSH_TESTGERAETE (volle FCM-Tokens,
kommagetrennt). Ins Log kommen nur Zahlen – nie Tokens, nie Nutzer-IDs, nie das Dienstkonto.
"""
from __future__ import annotations

import argparse
import base64
import binascii
import json
import logging
import os
import re
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Callable, Iterable, Optional
from urllib.parse import quote
from zoneinfo import ZoneInfo

import httpx

logger = logging.getLogger(__name__)

BERLIN = ZoneInfo("Europe/Berlin")
FENSTER_START = time(17, 30)
FENSTER_ENDE = time(21, 0)          # exklusiv
AUFRAEUMEN_TAGE = 90
DONNERSTAG = 3                       # date.weekday()

FCM_SCOPE = "https://www.googleapis.com/auth/firebase.messaging"
FCM_URL = "https://fcm.googleapis.com/v1/projects/{projekt}/messages:send"
# Kennung, die es nicht gibt: nur für die Zugangsprüfung im Probelauf (validate_only, es wird nichts zugestellt)
PRUEF_TOKEN = "dda-zugangspruefung-keine-echte-kennung"
FCM_TIMEOUT = 30.0

# Android-Kanäle wie in app/android/app/src/main/res/values/strings.xml (kanal_erinnerungen, kanal_wochenende)
KANAL_ERINNERUNG = "erinnerungen"
KANAL_WOCHENENDE = "wochenende"

ART_ERINNERUNG = "erinnerung"
ART_WOCHENENDE = "wochenende"

SEITE = 1000                         # Zeilen je Abfrage (PostgREST liefert höchstens max_rows auf einmal)
IN_BLOCK = 200                       # Nutzer-IDs je in_()-Filter
TITEL_MAX = 100
# Wie lange FCM/APNs eine nicht zustellbare Mitteilung vorhalten (Standard wären bis zu 4 Wochen). Erinnerungen gehen am
# Vorabend raus, Wochenend-Tipps donnerstags; nach 24 Stunden sind beide überholt (Rechtliche Prüfung 17.12.2026, F3 d)
GUELTIG_SEKUNDEN = 24 * 60 * 60

OK, UNGUELTIG, FEHLER = "ok", "ungueltig", "fehler"

_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.IGNORECASE)


@dataclass(frozen=True)
class Mitteilung:
    """Inhalt einer Push-Mitteilung: Titel und Text (Notification-Payload), Ziel als relativer Pfad (data.pfad)."""
    titel: str
    text: str
    pfad: str


# ── Zeit ───────────────────────────────────────────────────────────────────────────────────────────

def jetzt_berlin(jetzt: Optional[datetime] = None) -> datetime:
    return (jetzt or datetime.now(timezone.utc)).astimezone(BERLIN)


def heute_berlin(jetzt: Optional[datetime] = None) -> date:
    return jetzt_berlin(jetzt).date()


def fenster_lage(jetzt: Optional[datetime] = None) -> str:
    """„vorher“, „drin“ oder „vorbei“ – bezogen auf das Sende-Fenster 17:30–21:00 Europe/Berlin (A5)."""
    uhr = jetzt_berlin(jetzt).time()
    if uhr < FENSTER_START:
        return "vorher"
    if uhr >= FENSTER_ENDE:
        return "vorbei"
    return "drin"


def im_fenster(jetzt: Optional[datetime] = None) -> bool:
    return fenster_lage(jetzt) == "drin"


def ist_donnerstag(tag: date) -> bool:
    return tag.weekday() == DONNERSTAG


def wochenend_tage(donnerstag: date) -> tuple[date, date]:
    """Freitag und Sonntag nach dem Tag `donnerstag`."""
    return donnerstag + timedelta(days=1), donnerstag + timedelta(days=3)


def _als_datum(wert: Any) -> Optional[date]:
    """date, ISO-Text (YYYY-MM-DD…) oder None → date oder None."""
    if wert is None or wert == "":
        return None
    if isinstance(wert, datetime):
        return wert.date()
    if isinstance(wert, date):
        return wert
    try:
        return date.fromisoformat(str(wert)[:10])
    except ValueError:
        return None


# ── Regel A19 ──────────────────────────────────────────────────────────────────────────────────────

def _gueltiger_tag(datum: Optional[date], datum_bis: Optional[date], geplant_am: Optional[date]) -> bool:
    return datum is not None and datum_bis is not None and geplant_am is not None and datum <= geplant_am <= datum_bis


def _mehrtaegig(datum: Optional[date], datum_bis: Optional[date]) -> bool:
    """Wie istMehrtaegig (web/lib/ableitungen.ts): nur datum_bis > datum."""
    return datum is not None and datum_bis is not None and datum_bis > datum


def erinnerungstag_ist_morgen(datum: Any, datum_bis: Any, geplant_am: Any, morgen: Any) -> bool:
    """
    Genau eine Regel, in dieser Reihenfolge (Plan Abschnitt 4, A19):
      eintägig (datum_bis leer oder nicht nach datum)  → datum == morgen
      mehrtägig mit gültigem Tag (datum ≤ geplant_am ≤ datum_bis) → geplant_am == morgen
      sonst (kein gültiger Tag)                        → datum_bis == morgen und datum < morgen („letzter Tag“)
    Ein gewählter Tag heute ist gültig und löst keine Regel aus (auch nicht „letzter Tag“).
    """
    d, bis, tag, m = _als_datum(datum), _als_datum(datum_bis), _als_datum(geplant_am), _als_datum(morgen)
    if d is None or m is None:
        return False
    if not _mehrtaegig(d, bis):
        return d == m
    if _gueltiger_tag(d, bis, tag):
        return tag == m
    return bis == m and d < m


def ist_letzter_tag_erinnerung(k: dict, morgen: date) -> bool:
    """True, wenn die Erinnerung aus der Regel „ohne gültigen Tag → letzter Tag“ kommt."""
    d, bis, tag = _als_datum(k.get("datum")), _als_datum(k.get("datum_bis")), _als_datum(k.get("geplant_am"))
    return _mehrtaegig(d, bis) and not _gueltiger_tag(d, bis, tag) and bis == morgen and d is not None and d < morgen


def faellige_kandidaten(kandidaten: Iterable[dict], morgen: date) -> list[dict]:
    """Kandidaten aus push_erinnerung_kandidaten, deren Erinnerungstag morgen ist; je (Konto, Event) einmal."""
    gesehen: set[tuple[str, str]] = set()
    ergebnis: list[dict] = []
    for k in kandidaten or []:
        if not isinstance(k, dict):
            continue
        schluessel = (str(k.get("nutzer_id") or ""), str(k.get("event_id") or ""))
        if not schluessel[0] or schluessel in gesehen:
            continue
        if erinnerungstag_ist_morgen(k.get("datum"), k.get("datum_bis"), k.get("geplant_am"), morgen):
            gesehen.add(schluessel)
            ergebnis.append(k)
    return ergebnis


def nach_konto(kandidaten: Iterable[dict]) -> dict[str, list[dict]]:
    gruppen: dict[str, list[dict]] = {}
    for k in kandidaten:
        gruppen.setdefault(str(k["nutzer_id"]), []).append(k)
    return gruppen


# ── Texte ──────────────────────────────────────────────────────────────────────────────────────────

def _kurz(text: str, laenge: int = TITEL_MAX) -> str:
    text = " ".join(str(text or "").split())
    return text if len(text) <= laenge else text[: laenge - 1].rstrip() + "…"


def _web_kategorie(kategorie: str) -> str:
    """Wie webKategorie (web/lib/kategorien.ts): family → familie."""
    k = (kategorie or "sonstiges").strip().lower()
    return "familie" if k == "family" else k


def event_pfad(k: dict) -> str:
    """
    Pfad der Eventseite wie eventPfad (web/lib/pfade.ts): mit slug und kategorie /event/<kategorie>/<slug>,
    sonst /event/<uuid> (die Website leitet dort auf die kanonische Adresse um,
    web/app/event/[kategorie]/page.tsx). Ohne gültige ID: /merkliste.
    """
    slug, kategorie = k.get("slug"), k.get("kategorie")
    if slug and kategorie:
        return f"/event/{quote(_web_kategorie(str(kategorie)), safe='')}/{quote(str(slug), safe='')}"
    event_id = str(k.get("event_id") or "")
    if _UUID.match(event_id):
        return f"/event/{event_id.lower()}"
    return "/merkliste"


def _ort_uhrzeit(k: dict) -> str:
    ort = " ".join(str(k.get("ort") or "").split())
    uhrzeit = str(k.get("uhrzeit") or "").strip()[:5]
    teile = [ort, f"{uhrzeit} Uhr" if uhrzeit else ""]
    return " · ".join(t for t in teile if t)


def erinnerung_mitteilung(events: list[dict], morgen: date) -> Optional[Mitteilung]:
    """
    Text der Erinnerung für ein Konto (Plan Abschnitt 4 „Mitteilung“, „Sensible Events“):
      genau ein nicht sensibles Event → „Morgen: <Titel>“ bzw. „Morgen letzter Tag: <Titel>“, Text Ort · Uhrzeit,
                                         Ziel Eventseite
      genau ein sensibles Event       → „Morgen: ein gemerktes Event“, ohne Titel, Ort und Uhrzeit, Ziel /merkliste
      mehrere                         → „Morgen: N Events auf deiner Merkliste“, Ziel /merkliste
    """
    if not events:
        return None
    if len(events) > 1:
        return Mitteilung(f"Morgen: {len(events)} Events auf deiner Merkliste",
                          "Tippe, um deine Merkliste zu öffnen.", "/merkliste")
    k = events[0]
    if k.get("sensibel"):
        return Mitteilung("Morgen: ein gemerktes Event", "Tippe, um deine Merkliste zu öffnen.", "/merkliste")
    vorsatz = "Morgen letzter Tag" if ist_letzter_tag_erinnerung(k, morgen) else "Morgen"
    titel = _kurz(str(k.get("titel") or ""))
    if not titel:
        return Mitteilung("Morgen: ein gemerktes Event", "Tippe, um deine Merkliste zu öffnen.", "/merkliste")
    return Mitteilung(f"{vorsatz}: {titel}", _ort_uhrzeit(k) or "Auf deiner Merkliste", event_pfad(k))


WOCHENENDE = Mitteilung("Dein Wochenende in Düsseldorf: die Tipps", "Unsere Auswahl für Freitag bis Sonntag.",
                        "/wochenende")

BEISPIEL_ERINNERUNG = Mitteilung("Morgen: Beispiel-Event (Test)",
                                 "Testmitteilung von dies.das.düsseldorf · 20:00 Uhr", "/merkliste")


def wochenend_mitteilung() -> Mitteilung:
    return WOCHENENDE


# ── FCM HTTP v1 ────────────────────────────────────────────────────────────────────────────────────

MITTEILUNG_FARBE = "#1B2540"  # Navy der Marke


def fcm_nachricht(token: str, m: Mitteilung, kanal: str, jetzt: Optional[datetime] = None) -> dict:
    """
    Notification-Payload mit data.pfad, Android-Kanal und APNs ohne badge (Plan Abschnitt 4 „Mitteilung“).
    Gültigkeit begrenzt (GUELTIG_SEKUNDEN): Android über ttl, iOS über apns-expiration (Unix-Zeit, absolut).
    """
    ablauf = int((jetzt or datetime.now(timezone.utc)).timestamp()) + GUELTIG_SEKUNDEN
    return {
        "message": {
            "token": token,
            "notification": {"title": m.titel, "body": m.text},
            "data": {"pfad": m.pfad},
            # Farbe des Symbolkreises (Navy, Auftraggeber 16.12.2026); wirkt sofort, auch in App-Versionen mit Gold im Manifest
            "android": {"ttl": f"{GUELTIG_SEKUNDEN}s", "notification": {"channel_id": kanal, "color": MITTEILUNG_FARBE}},
            "apns": {"headers": {"apns-expiration": str(ablauf)}, "payload": {"aps": {"sound": "default"}}},
        }
    }


def fcm_ergebnis(status: int, antwort: Any) -> str:
    """
    OK, UNGUELTIG (Token gehört gelöscht) oder FEHLER (Beanspruchung zurücknehmen).
    Ungültig: HTTP 404, Fehlercode UNREGISTERED, oder INVALID_ARGUMENT, das sich auf das Token bezieht.
    Ein INVALID_ARGUMENT zu einem anderen Feld ist ein Fehler im Job und löscht nichts.
    """
    if 200 <= status < 300:
        return OK
    if status == 404:
        return UNGUELTIG
    fehler = antwort.get("error") if isinstance(antwort, dict) else None
    fehler = fehler if isinstance(fehler, dict) else {}
    details = [d for d in (fehler.get("details") or []) if isinstance(d, dict)]
    codes = {d.get("errorCode") for d in details}
    if "UNREGISTERED" in codes:
        return UNGUELTIG
    if status == 400 and (fehler.get("status") == "INVALID_ARGUMENT" or "INVALID_ARGUMENT" in codes):
        felder = {v.get("field") for d in details for v in (d.get("fieldViolations") or []) if isinstance(v, dict)}
        if "message.token" in felder or "registration token" in str(fehler.get("message") or "").lower():
            return UNGUELTIG
    return FEHLER


class _HttpxAntwort:
    """Antwort im Format, das google-auth erwartet (status, headers, data)."""

    def __init__(self, r: httpx.Response):
        self.status = r.status_code
        self.headers = dict(r.headers)
        self.data = r.content


class _HttpxAnfrage:
    """Transport für google-auth über httpx (requests ist nicht im Projekt)."""

    def __init__(self, client: httpx.Client):
        self.client = client

    def __call__(self, url, method="GET", body=None, headers=None, timeout=None, **_):
        from google.auth import exceptions  # erst hier: Tests ohne google-auth

        try:
            r = self.client.request(method, url, content=body, headers=headers, timeout=timeout or FCM_TIMEOUT)
        except httpx.HTTPError as e:
            raise exceptions.TransportError(type(e).__name__) from e
        return _HttpxAntwort(r)


def dienstkonto_lesen(roh: Optional[str], projekt_id: Optional[str]) -> dict:
    """
    FIREBASE_DIENSTKONTO_JSON (Base64, zur Not rohes JSON) → dict. Prüft, dass FIREBASE_PROJEKT_ID das project_id im
    JSON ist. Fehler → SystemExit mit Meldung ohne Inhalt des Secrets.
    """
    wert = "".join(z for z in (roh or "") if z not in " \r\n\t")
    if not wert:
        raise SystemExit("FIREBASE_DIENSTKONTO_JSON fehlt")
    projekt = (projekt_id or "").strip()
    if not projekt:
        raise SystemExit("FIREBASE_PROJEKT_ID fehlt")
    try:
        text = wert if wert.startswith("{") else base64.b64decode(wert, validate=True).decode("utf-8")
        info = json.loads(text)
    except (binascii.Error, UnicodeDecodeError, ValueError):
        raise SystemExit("FIREBASE_DIENSTKONTO_JSON ist kein gültiges Base64-JSON") from None
    if not isinstance(info, dict) or info.get("type") != "service_account":
        raise SystemExit("FIREBASE_DIENSTKONTO_JSON ist kein Dienstkonto-JSON")
    if info.get("project_id") != projekt:
        raise SystemExit("FIREBASE_PROJEKT_ID passt nicht zum project_id im Dienstkonto-JSON – Abbruch")
    return info


class FcmSender:
    """Sendet einzelne Mitteilungen über FCM HTTP v1. senden() liefert OK, UNGUELTIG oder FEHLER."""

    def __init__(self, info: dict, projekt_id: str, client: Optional[httpx.Client] = None, zugang: Any = None):
        self.projekt_id = projekt_id
        self.client = client or httpx.Client(timeout=FCM_TIMEOUT)
        if zugang is None:
            from google.oauth2 import service_account  # erst hier: Tests ohne google-auth

            zugang = service_account.Credentials.from_service_account_info(info, scopes=[FCM_SCOPE])
        self.zugang = zugang

    def zugriffstoken(self) -> str:
        """OAuth-Zugriffstoken (google-auth), bei Bedarf erneuert."""
        if not self.zugang.valid:
            self.zugang.refresh(_HttpxAnfrage(self.client))
        return str(self.zugang.token)

    def senden(self, token: str, m: Mitteilung, kanal: str) -> str:
        try:
            zugriff = self.zugriffstoken()
            r = self.client.post(FCM_URL.format(projekt=self.projekt_id), json=fcm_nachricht(token, m, kanal),
                                 headers={"Authorization": f"Bearer {zugriff}"}, timeout=FCM_TIMEOUT)
        except Exception as e:  # Netz, Zeitüberschreitung, OAuth
            logger.warning(f"Push: Anfrage an FCM gescheitert ({type(e).__name__})")
            return FEHLER
        try:
            antwort = r.json()
        except ValueError:
            antwort = None
        ergebnis = fcm_ergebnis(r.status_code, antwort)
        if ergebnis == FEHLER:
            logger.warning(f"Push: FCM antwortet {r.status_code}")
        return ergebnis

    def zugang_pruefen(self) -> str:
        """
        Prüft Anmeldung und Berechtigung, ohne etwas zuzustellen: FCM `validate_only` an eine Kennung, die es nicht gibt.
        OK = Google nimmt den Zugang an (die Kennung wird erwartungsgemäß als ungültig abgelehnt); sonst FEHLER.
        """
        nachricht = fcm_nachricht(PRUEF_TOKEN, WOCHENENDE, KANAL_WOCHENENDE)
        nachricht["validate_only"] = True
        try:
            zugriff = self.zugriffstoken()
            r = self.client.post(FCM_URL.format(projekt=self.projekt_id), json=nachricht,
                                 headers={"Authorization": f"Bearer {zugriff}"}, timeout=FCM_TIMEOUT)
        except Exception as e:
            logger.warning(f"Push: Prüfung bei FCM gescheitert ({type(e).__name__})")
            return FEHLER
        try:
            antwort = r.json()
        except ValueError:
            antwort = None
        if fcm_ergebnis(r.status_code, antwort) in (OK, UNGUELTIG):
            return OK
        logger.warning(f"Push: FCM-Prüfung antwortet {r.status_code} – Dienstkonto, Rolle oder Projekt-ID prüfen")
        return FEHLER

    def schliessen(self) -> None:
        try:
            self.client.close()
        except Exception:
            pass


# ── Datenbank ──────────────────────────────────────────────────────────────────────────────────────

def _eins(daten: Any) -> dict:
    """Erste Zeile einer RPC-Antwort (Liste oder Objekt)."""
    if isinstance(daten, list):
        return daten[0] if daten and isinstance(daten[0], dict) else {}
    return daten if isinstance(daten, dict) else {}


def _seitenweise(abfrage: Callable[[int, int], Any]) -> list[dict]:
    """Holt alle Zeilen in Seiten zu SEITE (abfrage(von, bis) baut die Abfrage mit .range(von, bis))."""
    zeilen: list[dict] = []
    von = 0
    while True:
        teil = abfrage(von, von + SEITE - 1).execute().data or []
        zeilen.extend(z for z in teil if isinstance(z, dict))
        if len(teil) < SEITE:
            return zeilen
        von += SEITE


def kandidaten_laden(db, morgen: date) -> list[dict]:
    return _seitenweise(lambda a, b: db.rpc("push_erinnerung_kandidaten", {"morgen": morgen.isoformat()}).range(a, b))


GERAET_SPALTEN = "id, nutzer_id, token, plattform, letzte_erinnerung_am, letzte_wochenende_am"


def erinnerungs_geraete(db, nutzer_ids: Iterable[str]) -> list[dict]:
    """Alle Geräte der Konten mit erinnerungen = true."""
    ids = sorted({str(n) for n in nutzer_ids if n})
    geraete: list[dict] = []
    for i in range(0, len(ids), IN_BLOCK):
        block = ids[i:i + IN_BLOCK]
        geraete.extend(_seitenweise(
            lambda a, b, block=block: db.table("push_geraete").select(GERAET_SPALTEN)
            .eq("erinnerungen", True).in_("nutzer_id", block).order("id").range(a, b)))
    return geraete


def wochenend_geraete(db) -> list[dict]:
    return _seitenweise(lambda a, b: db.table("push_geraete").select(GERAET_SPALTEN)
                        .eq("wochenende", True).order("id").range(a, b))


def wochenend_event_vorhanden(db, donnerstag: date) -> bool:
    """Gibt es Freitag bis Sonntag ein Event mit Uhrzeit, das weder abgesagt noch abgelehnt ist?"""
    fr, so = wochenend_tage(donnerstag)
    daten = (db.table("events").select("id").gte("datum", fr.isoformat()).lte("datum", so.isoformat())
             .not_.is_("uhrzeit", "null").eq("abgesagt", False).eq("abgelehnt", False).limit(1).execute().data)
    return bool(daten)


def geraet_loeschen(db, geraet_id: Any) -> None:
    db.table("push_geraete").delete().eq("id", geraet_id).execute()


def aufraeumen(db, jetzt: Optional[datetime] = None) -> int:
    """Löscht Geräte, deren zuletzt_gesehen_am älter als 90 Tage ist. Gibt nur die Zahl zurück."""
    grenze = (jetzt or datetime.now(timezone.utc)).astimezone(timezone.utc) - timedelta(days=AUFRAEUMEN_TAGE)
    daten = db.table("push_geraete").delete().lt("zuletzt_gesehen_am", grenze.isoformat()).execute().data
    return len(daten or [])


def _datum_vor(wert: Any, heute: date) -> bool:
    """Spalte letzte_*_am leer oder vor heute (dann darf heute noch gesendet werden)."""
    tag = _als_datum(wert)
    return tag is None or tag < heute


# ── Versand ────────────────────────────────────────────────────────────────────────────────────────

def _zahlen() -> dict[str, int]:
    return {"geraete": 0, "gesendet": 0, "uebersprungen": 0, "ungueltig": 0, "fehlgeschlagen": 0}


def _an_geraet(db, sender, geraet: dict, art: str, kanal: str, m: Mitteilung, heute: date,
               zahlen: dict[str, int]) -> None:
    """Beanspruchen, senden; ungültiges Token → Zeile löschen; anderer Fehler → freigeben."""
    zahlen["geraete"] += 1
    geraet_id = geraet.get("id")
    try:
        anspruch = _eins(db.rpc("push_beanspruchen", {"geraet": geraet_id, "art": art,
                                                      "tag": heute.isoformat()}).execute().data)
    except Exception as e:
        zahlen["fehlgeschlagen"] += 1
        logger.warning(f"Push: Beanspruchen gescheitert ({type(e).__name__})")
        return
    if not anspruch.get("beansprucht"):
        zahlen["uebersprungen"] += 1  # heute schon gesendet (früherer Lauf) oder Schalter inzwischen aus
        return
    ergebnis = sender.senden(str(geraet.get("token") or ""), m, kanal)
    if ergebnis == OK:
        zahlen["gesendet"] += 1
        return
    if ergebnis == UNGUELTIG:
        zahlen["ungueltig"] += 1
        try:
            geraet_loeschen(db, geraet_id)
        except Exception as e:
            logger.error(f"Push: Löschen eines ungültigen Geräts gescheitert ({type(e).__name__})")
        return
    zahlen["fehlgeschlagen"] += 1
    try:
        db.rpc("push_freigeben", {"geraet": geraet_id, "art": art, "tag": heute.isoformat(),
                                  "vorher": anspruch.get("vorher")}).execute()
    except Exception as e:
        logger.error(f"Push: Freigeben gescheitert ({type(e).__name__})")


def erinnerungen_versenden(db, sender, heute: date) -> dict[str, int]:
    morgen = heute + timedelta(days=1)
    faellig = faellige_kandidaten(kandidaten_laden(db, morgen), morgen)
    konten = nach_konto(faellig)
    zahlen = _zahlen()
    zahlen["events"] = len(faellig)
    zahlen["konten"] = len(konten)
    if not konten:
        return zahlen
    for geraet in erinnerungs_geraete(db, konten.keys()):
        m = erinnerung_mitteilung(konten.get(str(geraet.get("nutzer_id")), []), morgen)
        if m is None:
            continue
        _an_geraet(db, sender, geraet, ART_ERINNERUNG, KANAL_ERINNERUNG, m, heute, zahlen)
    return zahlen


def wochenende_versenden(db, sender, heute: date) -> Optional[dict[str, int]]:
    """Nur donnerstags; None, wenn heute kein Donnerstag ist."""
    if not ist_donnerstag(heute):
        return None
    zahlen = _zahlen()
    if not wochenend_event_vorhanden(db, heute):
        zahlen["ohne_events"] = 1
        return zahlen
    for geraet in wochenend_geraete(db):
        _an_geraet(db, sender, geraet, ART_WOCHENENDE, KANAL_WOCHENENDE, wochenend_mitteilung(), heute, zahlen)
    return zahlen


def versenden(db, sender, heute: date) -> dict[str, Any]:
    """Ein Lauf für den Tag `heute` (Europe/Berlin). Ergebnis nur als Zahlen."""
    return {"erinnerung": erinnerungen_versenden(db, sender, heute),
            "wochenende": wochenende_versenden(db, sender, heute)}


def _log_zahlen(art: str, z: dict[str, int]) -> None:
    logger.info(f"Push {art}: {z.get('geraete', 0)} Geräte, {z.get('gesendet', 0)} gesendet, "
                f"{z.get('uebersprungen', 0)} übersprungen, {z.get('ungueltig', 0)} ungültig, "
                f"{z.get('fehlgeschlagen', 0)} fehlgeschlagen")


# ── Probelauf ──────────────────────────────────────────────────────────────────────────────────────

def probe(db, jetzt: Optional[datetime] = None) -> dict[str, Any]:
    """Zählt, was `senden` jetzt täte. Schreibt und löscht nichts."""
    heute = heute_berlin(jetzt)
    morgen = heute + timedelta(days=1)
    faellig = faellige_kandidaten(kandidaten_laden(db, morgen), morgen)
    konten = nach_konto(faellig)
    geraete = erinnerungs_geraete(db, konten.keys()) if konten else []
    ergebnis: dict[str, Any] = {
        "fenster": fenster_lage(jetzt),
        "donnerstag": ist_donnerstag(heute),
        "events": len(faellig),
        "konten": len(konten),
        "erinnerung_geraete": sum(1 for g in geraete if _datum_vor(g.get("letzte_erinnerung_am"), heute)),
    }
    woche = wochenend_geraete(db)
    ergebnis["wochenende_geraete"] = sum(1 for g in woche if _datum_vor(g.get("letzte_wochenende_am"), heute))
    ergebnis["wochenende_events"] = wochenend_event_vorhanden(db, heute) if ist_donnerstag(heute) else None
    return ergebnis


# ── Testlauf ───────────────────────────────────────────────────────────────────────────────────────

def testgeraete_tokens(roh: Optional[str]) -> list[str]:
    """PUSH_TESTGERAETE → Liste voller Tokens. Fehlt oder leer → [] (dann sendet der Testlauf an niemanden)."""
    return [t for t in ("".join(z for z in teil if z not in " \r\n\t") for teil in (roh or "").split(",")) if t]


def _geraet_zum_token(db, token: str) -> Optional[dict]:
    daten = db.table("push_geraete").select(GERAET_SPALTEN).eq("token", token).limit(1).execute().data or []
    return daten[0] if daten and isinstance(daten[0], dict) else None


def erinnerung_fuer_testgeraet(db, geraet: dict, heute: date) -> Mitteilung:
    """Merkliste des Kontos an der Testgeräte-Zeile (Erinnerungen für morgen), sonst ein fester Beispieltext."""
    nutzer = geraet.get("nutzer_id")
    if not nutzer:
        return BEISPIEL_ERINNERUNG
    morgen = heute + timedelta(days=1)
    eigene = [k for k in faellige_kandidaten(kandidaten_laden(db, morgen), morgen) if str(k.get("nutzer_id")) == str(nutzer)]
    return erinnerung_mitteilung(eigene, morgen) or BEISPIEL_ERINNERUNG


def testlauf(db, sender_fabrik: Callable[[], Any], art: str, roh_tokens: Optional[str],
             jetzt: Optional[datetime] = None) -> dict[str, int]:
    """
    Nur an Geräte aus PUSH_TESTGERAETE, die in push_geraete stehen; an jedem Wochentag, ohne PUSH_AKTIV.
    Schreibt keine letzte_*_am, löscht nichts (auch kein ungültiges Token).
    """
    heute = heute_berlin(jetzt)
    tokens = testgeraete_tokens(roh_tokens)
    zahlen = {"testgeraete": len(tokens), "gesendet": 0, "nicht_gefunden": 0, "ungueltig": 0, "fehlgeschlagen": 0}
    if not tokens:
        logger.warning("Push-Test: PUSH_TESTGERAETE fehlt oder ist leer – kein Versand")
        return zahlen
    geraete: list[tuple[int, dict]] = []
    for nr, token in enumerate(tokens, start=1):
        geraet = _geraet_zum_token(db, token)
        if geraet is None:
            zahlen["nicht_gefunden"] += 1
            logger.warning(f"Testgerät {nr} nicht gefunden")
            continue
        geraete.append((nr, geraet))
    if not geraete:
        return zahlen
    sender = sender_fabrik()
    try:
        for nr, geraet in geraete:
            if art == ART_ERINNERUNG:
                m, kanal = erinnerung_fuer_testgeraet(db, geraet, heute), KANAL_ERINNERUNG
            else:
                m, kanal = wochenend_mitteilung(), KANAL_WOCHENENDE
            ergebnis = sender.senden(str(geraet.get("token") or ""), m, kanal)
            if ergebnis == OK:
                zahlen["gesendet"] += 1
            elif ergebnis == UNGUELTIG:
                zahlen["ungueltig"] += 1
                logger.warning(f"Testgerät {nr}: Token von FCM als ungültig gemeldet (Testlauf löscht nichts)")
            else:
                zahlen["fehlgeschlagen"] += 1
                logger.warning(f"Testgerät {nr}: Versand gescheitert")
    finally:
        schliessen = getattr(sender, "schliessen", None)
        if callable(schliessen):
            schliessen()
    return zahlen


# ── Einstieg ───────────────────────────────────────────────────────────────────────────────────────

def _sender_aus_umgebung() -> FcmSender:
    projekt = os.getenv("FIREBASE_PROJEKT_ID", "").strip()
    info = dienstkonto_lesen(os.getenv("FIREBASE_DIENSTKONTO_JSON"), projekt)
    sender = FcmSender(info, projekt)
    try:
        sender.zugriffstoken()  # früh scheitern, bevor ein Gerät beansprucht wird
    except Exception as e:
        sender.schliessen()
        raise SystemExit(f"Push: Anmeldung bei Google gescheitert ({type(e).__name__})") from None
    return sender


def senden(db, sender_fabrik: Callable[[], Any], jetzt: Optional[datetime] = None,
           aktiv: Optional[str] = None) -> int:
    """Echter Versand: nur mit PUSH_AKTIV = 1 und im Sende-Fenster. Rückgabe: Exit-Code."""
    aktiv = os.getenv("PUSH_AKTIV", "") if aktiv is None else aktiv
    if aktiv.strip() != "1":
        logger.info("Push: PUSH_AKTIV ist nicht 1 – kein Versand")
        return 0
    lage = fenster_lage(jetzt)
    if lage == "vorher":
        logger.info("Push: noch vor dem Sende-Fenster (17:30–21:00 Europe/Berlin) – ein späterer Lauf sendet")
        return 0
    if lage == "vorbei":
        logger.warning("Push: Sende-Fenster (17:30–21:00 Europe/Berlin) ist vorbei – hat heute kein Lauf im Fenster "
                       "gesendet, entfallen die Mitteilungen heute")
        return 0
    heute = heute_berlin(jetzt)
    sender = sender_fabrik()
    try:
        ergebnis = versenden(db, sender, heute)
    finally:
        schliessen = getattr(sender, "schliessen", None)
        if callable(schliessen):
            schliessen()
    e = ergebnis["erinnerung"]
    logger.info(f"Push {heute.isoformat()}: {e['events']} fällige Merkungen in {e['konten']} Konten")
    _log_zahlen("Erinnerungen", e)
    w = ergebnis["wochenende"]
    if w is None:
        logger.info("Push Wochenend-Tipps: heute nicht (nur donnerstags)")
    elif w.get("ohne_events"):
        logger.info("Push Wochenend-Tipps: entfallen – Freitag bis Sonntag kein Event mit Uhrzeit")
    else:
        _log_zahlen("Wochenend-Tipps", w)
    fehlgeschlagen = e["fehlgeschlagen"] + (w["fehlgeschlagen"] if w else 0)
    return 1 if fehlgeschlagen else 0


def main(argv: Optional[list[str]] = None) -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    p = argparse.ArgumentParser(description="Push-Mitteilungen der App (Aufräumen, Versand, Probelauf, Test)")
    p.add_argument("aufgabe", choices=["aufraeumen", "senden", "probe", "test"])
    art = p.add_mutually_exclusive_group()
    art.add_argument("--erinnerung", action="store_true", help="test: Erinnerung an die Testgeräte")
    art.add_argument("--wochenende", action="store_true", help="test: Wochenend-Tipps an die Testgeräte")
    a = p.parse_args(argv)
    if a.aufgabe == "test" and not (a.erinnerung or a.wochenende):
        p.error("test braucht --erinnerung oder --wochenende")

    from database.client import get_supabase_client  # erst hier: Tests brauchen keine Datenbank

    db = get_supabase_client()

    if a.aufgabe == "aufraeumen":
        anzahl = aufraeumen(db)
        logger.info(f"Push Aufräumen: {anzahl} Geräte gelöscht (länger als {AUFRAEUMEN_TAGE} Tage nicht gesehen)")
        return 0

    if a.aufgabe == "probe":
        z = probe(db)
        woche = ("heute kein Donnerstag" if not z["donnerstag"]
                 else ("Events am Wochenende vorhanden" if z["wochenende_events"] else "kein Event am Wochenende"))
        logger.info(f"Push Probelauf: Fenster {z['fenster']}, {z['events']} fällige Merkungen in {z['konten']} Konten, "
                    f"{z['erinnerung_geraete']} Geräte für Erinnerungen, {z['wochenende_geraete']} Geräte für "
                    f"Wochenend-Tipps ({woche}); nichts gesendet, nichts geschrieben")
        # Zugang zu Firebase prüfen, wenn die Secrets da sind (validate_only: nichts wird zugestellt)
        if not os.getenv("FIREBASE_DIENSTKONTO_JSON"):
            logger.info("Push Probelauf: Firebase nicht geprüft (FIREBASE_DIENSTKONTO_JSON fehlt)")
            return 0
        sender = _sender_aus_umgebung()
        try:
            ok = sender.zugang_pruefen() == OK
        finally:
            sender.schliessen()
        logger.info("Push Probelauf: Firebase-Zugang ok (Anmeldung und Berechtigung, nichts zugestellt)" if ok
                    else "Push Probelauf: Firebase-Zugang FEHLT")
        return 0 if ok else 1

    if a.aufgabe == "test":
        art_wahl = ART_ERINNERUNG if a.erinnerung else ART_WOCHENENDE
        z = testlauf(db, _sender_aus_umgebung, art_wahl, os.getenv("PUSH_TESTGERAETE"))
        logger.info(f"Push-Test ({art_wahl}): {z['testgeraete']} Testgeräte, {z['gesendet']} gesendet, "
                    f"{z['nicht_gefunden']} nicht gefunden, {z['ungueltig']} ungültig, "
                    f"{z['fehlgeschlagen']} fehlgeschlagen; nichts in der Datenbank geändert")
        return 1 if z["fehlgeschlagen"] else 0

    return senden(db, _sender_aus_umgebung)


if __name__ == "__main__":
    raise SystemExit(main())
