"""Tests für pipeline/push_versand.py (Plan docs/plan-app-2026-11-25.md Abschnitt 6, Testliste „Job: …“).
Ohne Netz: Supabase und FCM sind Attrappen. Aufruf: python -m unittest tests.test_push_versand"""
import base64
import json
import logging
import os
import unittest
from datetime import date, datetime, timedelta, timezone
from unittest import mock

from pipeline import push_versand as p

HEUTE = date(2026, 12, 15)                  # Dienstag
MORGEN = HEUTE + timedelta(days=1)
DONNERSTAG = date(2026, 12, 17)
# 18:20 Uhr in Berlin (Winterzeit) – im Sende-Fenster
IM_FENSTER = datetime(2026, 12, 15, 17, 20, tzinfo=timezone.utc)
IM_FENSTER_DO = datetime(2026, 12, 17, 17, 20, tzinfo=timezone.utc)

KONTO_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
KONTO_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
EVENT_1 = "11111111-1111-4111-8111-111111111111"
EVENT_2 = "22222222-2222-4222-8222-222222222222"
TOKEN_A1 = "tokenA1-" + "x" * 40
TOKEN_A2 = "tokenA2-" + "y" * 40
TOKEN_A3 = "tokenA3-" + "z" * 40
TOKEN_W = "tokenW-" + "w" * 40
TOKEN_FREMD = "tokenFremd-" + "q" * 40


def _iso(t):
    return t.isoformat()


# ── Attrappen ──────────────────────────────────────────────────────────────────────────────────────

def _vgl(wert):
    """ISO-Texte als datetime vergleichen (gleiche Form auf beiden Seiten vorausgesetzt)."""
    if isinstance(wert, str):
        try:
            return datetime.fromisoformat(wert)
        except ValueError:
            return wert
    return wert


class _Antwort:
    def __init__(self, data):
        self.data = data

    def execute(self):
        return self


class _Abfrage:
    """Kleine In-Memory-Nachbildung der postgrest-Abfragen, die der Job nutzt."""

    def __init__(self, db, name):
        self.db, self.name = db, name
        self.filter, self.loeschen, self.negieren = [], False, False
        self.von = self.bis = self.max = None
        self.ordnung = None

    def select(self, *_):
        return self

    def delete(self):
        self.loeschen = True
        return self

    @property
    def not_(self):
        self.negieren = True
        return self

    def _f(self, pruef):
        neg, self.negieren = self.negieren, False
        self.filter.append((lambda z: not pruef(z)) if neg else pruef)
        return self

    def eq(self, s, w):
        return self._f(lambda z: z.get(s) == w)

    def in_(self, s, werte):
        werte = set(werte)
        return self._f(lambda z: z.get(s) in werte)

    def lt(self, s, w):
        return self._f(lambda z: z.get(s) is not None and _vgl(z.get(s)) < _vgl(w))

    def gte(self, s, w):
        return self._f(lambda z: z.get(s) is not None and _vgl(z.get(s)) >= _vgl(w))

    def lte(self, s, w):
        return self._f(lambda z: z.get(s) is not None and _vgl(z.get(s)) <= _vgl(w))

    def is_(self, s, w):
        assert w == "null"
        return self._f(lambda z: z.get(s) is None)

    def order(self, s):
        self.ordnung = s
        return self

    def range(self, a, b):
        self.von, self.bis = a, b
        return self

    def limit(self, n):
        self.max = n
        return self

    def execute(self):
        tabelle = self.db.tabellen[self.name]
        treffer = [z for z in tabelle if all(f(z) for f in self.filter)]
        if self.loeschen:
            self.db.loeschungen.append((self.name, len(treffer)))
            self.db.tabellen[self.name] = [z for z in tabelle if z not in treffer]
            return _Antwort([dict(z) for z in treffer])
        if self.ordnung:
            treffer.sort(key=lambda z: z.get(self.ordnung))
        if self.von is not None:
            treffer = treffer[self.von:self.bis + 1]
        if self.max is not None:
            treffer = treffer[: self.max]
        return _Antwort([dict(z) for z in treffer])


class _RpcAbfrage:
    def __init__(self, zeilen):
        self.zeilen, self.von, self.bis = zeilen, None, None

    def range(self, a, b):
        self.von, self.bis = a, b
        return self

    def execute(self):
        z = self.zeilen if self.von is None else self.zeilen[self.von:self.bis + 1]
        return _Antwort([dict(x) for x in z])


class FakeDb:
    def __init__(self, geraete=(), kandidaten=(), events=()):
        self.tabellen = {"push_geraete": [dict(g) for g in geraete], "events": [dict(e) for e in events]}
        self.kandidaten = [dict(k) for k in kandidaten]
        self.rpcs, self.loeschungen = [], []

    def table(self, name):
        return _Abfrage(self, name)

    def _geraet(self, gid):
        return next((g for g in self.tabellen["push_geraete"] if g["id"] == gid), None)

    def rpc(self, name, args):
        self.rpcs.append(name)
        if name == "push_erinnerung_kandidaten":
            return _RpcAbfrage(self.kandidaten)
        if name == "push_beanspruchen":
            g, tag = self._geraet(args["geraet"]), date.fromisoformat(args["tag"])
            spalte = "letzte_erinnerung_am" if args["art"] == "erinnerung" else "letzte_wochenende_am"
            schalter = g and (g.get("erinnerungen") and g.get("nutzer_id") if args["art"] == "erinnerung"
                              else g.get("wochenende"))
            alt = p._als_datum(g.get(spalte)) if g else None
            if not schalter or (alt is not None and alt >= tag):
                return _Antwort([{"beansprucht": False, "vorher": None}])
            g[spalte] = tag.isoformat()
            return _Antwort([{"beansprucht": True, "vorher": alt.isoformat() if alt else None}])
        if name == "push_freigeben":
            g = self._geraet(args["geraet"])
            spalte = "letzte_erinnerung_am" if args["art"] == "erinnerung" else "letzte_wochenende_am"
            if g and g.get(spalte) == args["tag"]:
                g[spalte] = args["vorher"]
            return _Antwort(None)
        raise AssertionError(f"unerwartete RPC {name}")


class FakeSender:
    def __init__(self, ergebnis=p.OK, je_token=None):
        self.ergebnis, self.je_token = ergebnis, je_token or {}
        self.gesendet = []
        self.geschlossen = False

    def senden(self, token, m, kanal):
        self.gesendet.append((token, m, kanal))
        return self.je_token.get(token, self.ergebnis)

    def schliessen(self):
        self.geschlossen = True


def geraet(gid, token, nutzer=None, erinnerungen=False, wochenende=False, gesehen_vor_tagen=1,
           letzte_erinnerung=None, letzte_wochenende=None):
    return {
        "id": gid, "token": token, "nutzer_id": nutzer, "plattform": "android",
        "erinnerungen": erinnerungen, "wochenende": wochenende,
        "zuletzt_gesehen_am": _iso(IM_FENSTER - timedelta(days=gesehen_vor_tagen)),
        "letzte_erinnerung_am": letzte_erinnerung, "letzte_wochenende_am": letzte_wochenende,
    }


def kandidat(nutzer=KONTO_A, event=EVENT_1, titel="Jazz im Hof", ort="zakk", uhrzeit="20:00", datum=MORGEN,
             datum_bis=None, geplant_am=None, sensibel=False):
    return {"nutzer_id": nutzer, "event_id": event, "titel": titel, "ort": ort, "uhrzeit": uhrzeit,
            "datum": datum.isoformat(), "datum_bis": datum_bis.isoformat() if datum_bis else None,
            "geplant_am": geplant_am.isoformat() if geplant_am else None, "sensibel": sensibel}


def wochenend_event(datum=date(2026, 12, 19), uhrzeit="20:00:00", abgesagt=False, abgelehnt=False):
    return {"id": EVENT_2, "datum": datum.isoformat(), "uhrzeit": uhrzeit, "abgesagt": abgesagt, "abgelehnt": abgelehnt}


def erinnerungstage(datum, datum_bis, geplant_am, von, bis):
    """Alle Tage `morgen` zwischen von und bis, an deren Vorabend erinnert würde."""
    tage, tag = [], von
    while tag <= bis:
        if p.erinnerungstag_ist_morgen(datum, datum_bis, geplant_am, tag):
            tage.append(tag)
        tag += timedelta(days=1)
    return tage


# ── Regel A19 ──────────────────────────────────────────────────────────────────────────────────────

class RegelA19Test(unittest.TestCase):
    def test_mehrtaegig_ohne_tag_nur_vorabend_letzter_tag(self):
        gestern = HEUTE - timedelta(days=1)
        self.assertTrue(p.erinnerungstag_ist_morgen(gestern, MORGEN, None, MORGEN))
        # an den Tagen davor nicht (auch nicht am Vorabend des Beginns)
        for morgen in [gestern - timedelta(days=1), gestern, HEUTE]:
            self.assertFalse(p.erinnerungstag_ist_morgen(gestern, MORGEN, None, morgen))
        self.assertEqual(erinnerungstage(gestern, MORGEN, None, gestern - timedelta(days=5), MORGEN + timedelta(days=5)),
                         [MORGEN])

    def test_mehrtaegig_mit_tag_morgen_und_uebermorgen(self):
        beginn, ende = HEUTE - timedelta(days=5), HEUTE + timedelta(days=10)
        self.assertTrue(p.erinnerungstag_ist_morgen(beginn, ende, MORGEN, MORGEN))
        uebermorgen = MORGEN + timedelta(days=1)
        self.assertFalse(p.erinnerungstag_ist_morgen(beginn, ende, uebermorgen, MORGEN))
        # Mit Tag kommt keine Erinnerung am Vorabend des letzten oder vorletzten Tages
        self.assertEqual(erinnerungstage(beginn, ende, uebermorgen, beginn - timedelta(days=3), ende + timedelta(days=3)),
                         [uebermorgen])

    def test_tag_ausserhalb_der_laufzeit_gilt_ohne_tag(self):
        beginn, ende = date(2026, 12, 10), date(2026, 12, 20)
        for ausserhalb in (date(2026, 12, 25), date(2026, 12, 5)):
            self.assertEqual(erinnerungstage(beginn, ende, ausserhalb, date(2026, 12, 1), date(2026, 12, 31)), [ende])

    def test_tag_heute_zaehlt_an_keinem_abend_mehr(self):
        beginn, ende = HEUTE - timedelta(days=3), HEUTE + timedelta(days=7)
        # Ab heute Abend bis zum Ende: keine Erinnerung, auch nicht am Vorabend des letzten Tages
        self.assertEqual(erinnerungstage(beginn, ende, HEUTE, MORGEN, ende + timedelta(days=3)), [])

    def test_eintaegig_datum_bis_leer_und_gleich_datum(self):
        for bis in (None, MORGEN, ""):
            self.assertEqual(erinnerungstage(MORGEN, bis, None, HEUTE - timedelta(days=5), MORGEN + timedelta(days=5)),
                             [MORGEN])
        # ein (unsinniger) gewählter Tag ändert bei eintägigen Events nichts
        self.assertEqual(erinnerungstage(MORGEN, MORGEN, MORGEN + timedelta(days=1), HEUTE, MORGEN + timedelta(days=5)),
                         [MORGEN])

    def test_dreissig_tage_hoechstens_eine_erinnerung(self):
        beginn, ende = date(2026, 12, 1), date(2026, 12, 30)
        von, bis = beginn - timedelta(days=10), ende + timedelta(days=10)
        for tag in [None, beginn, date(2026, 12, 14), ende, date(2027, 1, 5)]:
            self.assertEqual(len(erinnerungstage(beginn, ende, tag, von, bis)), 1, tag)

    def test_reihe_jeder_termin_nur_am_eigenen_vorabend(self):
        termine = [kandidat(event=EVENT_1, datum=MORGEN), kandidat(event=EVENT_2, datum=MORGEN + timedelta(days=7))]
        self.assertEqual([k["event_id"] for k in p.faellige_kandidaten(termine, MORGEN)], [EVENT_1])
        self.assertEqual([k["event_id"] for k in p.faellige_kandidaten(termine, MORGEN + timedelta(days=7))], [EVENT_2])

    def test_texte_als_iso_und_als_date(self):
        self.assertTrue(p.erinnerungstag_ist_morgen("2026-12-16", None, None, "2026-12-16"))
        self.assertFalse(p.erinnerungstag_ist_morgen(None, None, None, MORGEN))


# ── Texte ──────────────────────────────────────────────────────────────────────────────────────────

class TexteTest(unittest.TestCase):
    def test_ein_event_mit_titel_ort_uhrzeit_und_eventseite(self):
        m = p.erinnerung_mitteilung([kandidat()], MORGEN)
        self.assertEqual(m.titel, "Morgen: Jazz im Hof")
        self.assertEqual(m.text, "zakk · 20:00 Uhr")
        self.assertEqual(m.pfad, f"/event/{EVENT_1}")

    def test_ohne_uhrzeit_nur_ort(self):
        m = p.erinnerung_mitteilung([kandidat(uhrzeit=None)], MORGEN)
        self.assertEqual(m.text, "zakk")

    def test_letzter_tag(self):
        k = kandidat(titel="Ausstellung", datum=HEUTE - timedelta(days=20), datum_bis=MORGEN, uhrzeit=None)
        m = p.erinnerung_mitteilung([k], MORGEN)
        self.assertEqual(m.titel, "Morgen letzter Tag: Ausstellung")
        # gewählter Tag = letzter Tag ist kein „letzter Tag“-Fall
        k2 = kandidat(titel="Ausstellung", datum=HEUTE - timedelta(days=20), datum_bis=MORGEN, geplant_am=MORGEN)
        self.assertEqual(p.erinnerung_mitteilung([k2], MORGEN).titel, "Morgen: Ausstellung")

    def test_sensibel_ohne_titel_ort_uhrzeit(self):
        m = p.erinnerung_mitteilung([kandidat(titel="Geheimes Treffen", ort="Hinterhof", sensibel=True)], MORGEN)
        self.assertEqual(m.titel, "Morgen: ein gemerktes Event")
        alles = m.titel + m.text + m.pfad
        for wort in ("Geheimes", "Hinterhof", "20:00", EVENT_1):
            self.assertNotIn(wort, alles)
        self.assertEqual(m.pfad, "/merkliste")

    def test_mehrere_zaehlen_ohne_namen(self):
        m = p.erinnerung_mitteilung([kandidat(), kandidat(event=EVENT_2, titel="Geheim", sensibel=True)], MORGEN)
        self.assertEqual(m.titel, "Morgen: 2 Events auf deiner Merkliste")
        self.assertEqual(m.pfad, "/merkliste")
        self.assertNotIn("Geheim", m.titel + m.text)
        self.assertNotIn("Jazz", m.titel + m.text)

    def test_keine_events_keine_mitteilung(self):
        self.assertIsNone(p.erinnerung_mitteilung([], MORGEN))

    def test_event_pfad_wie_website(self):
        self.assertEqual(p.event_pfad({"event_id": EVENT_1, "slug": "kinderfest-2026", "kategorie": "family"}),
                         "/event/familie/kinderfest-2026")
        self.assertEqual(p.event_pfad({"event_id": EVENT_1}), f"/event/{EVENT_1}")
        self.assertEqual(p.event_pfad({"event_id": "kaputt"}), "/merkliste")

    def test_wochenende(self):
        m = p.wochenend_mitteilung()
        self.assertEqual(m.titel, "Dein Wochenende in Düsseldorf: die Tipps")
        self.assertEqual(m.pfad, "/wochenende")


# ── Zeit und Fenster ───────────────────────────────────────────────────────────────────────────────

class FensterTest(unittest.TestCase):
    def test_laeufe_im_winter_und_sommer(self):
        def utc(mon, tag, std, minute):
            return datetime(2026, mon, tag, std, minute, tzinfo=timezone.utc)
        self.assertEqual(p.fenster_lage(utc(12, 15, 16, 20)), "vorher")   # 17:20 Berlin
        self.assertEqual(p.fenster_lage(utc(12, 15, 17, 20)), "drin")     # 18:20 Berlin
        self.assertEqual(p.fenster_lage(utc(12, 15, 18, 20)), "drin")     # 19:20 Berlin
        self.assertEqual(p.fenster_lage(utc(7, 15, 16, 20)), "drin")      # 18:20 Berlin (Sommerzeit)
        self.assertEqual(p.fenster_lage(utc(12, 15, 20, 0)), "vorbei")    # 21:00 Berlin
        self.assertEqual(p.fenster_lage(utc(12, 15, 16, 30)), "drin")     # 17:30 Berlin

    def test_heute_berlin_nach_mitternacht(self):
        self.assertEqual(p.heute_berlin(datetime(2026, 12, 15, 23, 30, tzinfo=timezone.utc)), date(2026, 12, 16))

    def test_donnerstag(self):
        self.assertTrue(p.ist_donnerstag(DONNERSTAG))
        self.assertFalse(p.ist_donnerstag(HEUTE))
        self.assertEqual(p.wochenend_tage(DONNERSTAG), (date(2026, 12, 18), date(2026, 12, 20)))


# ── FCM ────────────────────────────────────────────────────────────────────────────────────────────

class _HttpAntwort:
    def __init__(self, status, daten):
        self.status_code, self._daten = status, daten

    def json(self):
        if self._daten is None:
            raise ValueError("kein JSON")
        return self._daten


class _HttpClient:
    def __init__(self, antwort):
        self.antwort, self.posts = antwort, []

    def post(self, url, json=None, headers=None, timeout=None):
        self.posts.append((url, json, headers))
        return self.antwort

    def close(self):
        pass


class _Zugang:
    def __init__(self):
        self.valid, self.token, self.erneuert = False, None, 0

    def refresh(self, _anfrage):
        self.valid, self.token, self.erneuert = True, "zugriff-123", self.erneuert + 1


class FcmTest(unittest.TestCase):
    def test_nachricht(self):
        n = p.fcm_nachricht(TOKEN_A1, p.Mitteilung("T", "X", "/merkliste"), p.KANAL_ERINNERUNG)["message"]
        self.assertEqual(n["token"], TOKEN_A1)
        self.assertEqual(n["notification"], {"title": "T", "body": "X"})
        self.assertEqual(n["data"], {"pfad": "/merkliste"})
        self.assertEqual(n["android"]["notification"]["channel_id"], "erinnerungen")
        self.assertEqual(n["android"]["notification"]["color"], "#1B2540")
        self.assertNotIn("badge", json.dumps(n["apns"]))
        self.assertEqual(p.KANAL_WOCHENENDE, "wochenende")

    def test_gueltigkeit_begrenzt(self):
        jetzt = datetime(2026, 12, 17, 18, 0, tzinfo=timezone.utc)
        n = p.fcm_nachricht(TOKEN_A1, p.WOCHENENDE, p.KANAL_WOCHENENDE, jetzt)["message"]
        self.assertEqual(n["android"]["ttl"], "86400s")
        self.assertEqual(n["apns"]["headers"]["apns-expiration"], str(int(jetzt.timestamp()) + 86400))
        self.assertEqual(n["apns"]["payload"], {"aps": {"sound": "default"}})

    def test_ergebnis(self):
        self.assertEqual(p.fcm_ergebnis(200, {"name": "x"}), p.OK)
        self.assertEqual(p.fcm_ergebnis(404, None), p.UNGUELTIG)
        unreg = {"error": {"status": "NOT_FOUND", "details": [{"errorCode": "UNREGISTERED"}]}}
        self.assertEqual(p.fcm_ergebnis(404, unreg), p.UNGUELTIG)
        token_falsch = {"error": {"status": "INVALID_ARGUMENT", "message": "x", "details": [
            {"@type": "type.googleapis.com/google.rpc.BadRequest", "fieldViolations": [{"field": "message.token"}]}]}}
        self.assertEqual(p.fcm_ergebnis(400, token_falsch), p.UNGUELTIG)
        anderes_feld = {"error": {"status": "INVALID_ARGUMENT", "details": [
            {"fieldViolations": [{"field": "message.android.notification.channel_id"}]}]}}
        self.assertEqual(p.fcm_ergebnis(400, anderes_feld), p.FEHLER)
        self.assertEqual(p.fcm_ergebnis(429, None), p.FEHLER)
        self.assertEqual(p.fcm_ergebnis(500, None), p.FEHLER)
        self.assertEqual(p.fcm_ergebnis(401, {"error": {"status": "UNAUTHENTICATED"}}), p.FEHLER)

    def test_sender_schickt_bearer_an_projekt(self):
        client = _HttpClient(_HttpAntwort(200, {"name": "projects/p/messages/1"}))
        zugang = _Zugang()
        s = p.FcmSender({}, "ddd-projekt", client=client, zugang=zugang)
        m = p.Mitteilung("T", "X", "/wochenende")
        self.assertEqual(s.senden(TOKEN_W, m, p.KANAL_WOCHENENDE), p.OK)
        self.assertEqual(s.senden(TOKEN_W, m, p.KANAL_WOCHENENDE), p.OK)
        self.assertEqual(zugang.erneuert, 1)
        url, body, kopf = client.posts[0]
        self.assertEqual(url, "https://fcm.googleapis.com/v1/projects/ddd-projekt/messages:send")
        self.assertEqual(kopf["Authorization"], "Bearer zugriff-123")
        self.assertEqual(body["message"]["android"]["notification"]["channel_id"], "wochenende")

    def test_zugang_pruefen_validate_only(self):
        token_falsch = {"error": {"status": "INVALID_ARGUMENT", "message": "The registration token is not a valid FCM registration token"}}
        client = _HttpClient(_HttpAntwort(400, token_falsch))
        s = p.FcmSender({}, "ddd-projekt", client=client, zugang=_Zugang())
        self.assertEqual(s.zugang_pruefen(), p.OK)
        _, body, _ = client.posts[0]
        self.assertIs(body["validate_only"], True)
        self.assertEqual(body["message"]["token"], p.PRUEF_TOKEN)
        verweigert = _HttpClient(_HttpAntwort(403, {"error": {"status": "PERMISSION_DENIED"}}))
        self.assertEqual(p.FcmSender({}, "x", client=verweigert, zugang=_Zugang()).zugang_pruefen(), p.FEHLER)

    def test_sender_netzfehler_ist_fehler(self):
        class Kaputt(_HttpClient):
            def post(self, *a, **k):
                raise OSError("weg")
        s = p.FcmSender({}, "x", client=Kaputt(None), zugang=_Zugang())
        self.assertEqual(s.senden(TOKEN_W, p.WOCHENENDE, p.KANAL_WOCHENENDE), p.FEHLER)

    def test_google_auth_ueber_httpx_ohne_netz(self):
        """Echtes google-auth-Dienstkonto, Token-Abruf über den httpx-Transport (MockTransport, kein Netz)."""
        try:
            import httpx
            from cryptography.hazmat.primitives import serialization
            from cryptography.hazmat.primitives.asymmetric import rsa
        except ImportError:  # pragma: no cover
            self.skipTest("google-auth/cryptography fehlt")
        schluessel = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        pem = schluessel.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8,
                                       serialization.NoEncryption()).decode()
        info = {"type": "service_account", "project_id": "ddd-projekt", "private_key_id": "k1", "private_key": pem,
                "client_email": "push@ddd-projekt.iam.gserviceaccount.com", "client_id": "1",
                "token_uri": "https://oauth2.googleapis.com/token"}
        anfragen = []

        def antwort(request):
            anfragen.append(request)
            if request.url.host == "oauth2.googleapis.com":
                return httpx.Response(200, json={"access_token": "ya29.test", "expires_in": 3600, "token_type": "Bearer"})
            return httpx.Response(200, json={"name": "projects/ddd-projekt/messages/1"})

        s = p.FcmSender(info, "ddd-projekt", client=httpx.Client(transport=httpx.MockTransport(antwort)))
        self.assertEqual(s.senden(TOKEN_W, p.WOCHENENDE, p.KANAL_WOCHENENDE), p.OK)
        self.assertEqual(anfragen[0].url.host, "oauth2.googleapis.com")
        self.assertIn(b"firebase.messaging", base64.urlsafe_b64decode(
            anfragen[0].content.decode().split("assertion=")[1].split(".")[1] + "=="))
        self.assertEqual(anfragen[1].headers["authorization"], "Bearer ya29.test")
        s.schliessen()

    def test_dienstkonto(self):
        info = {"type": "service_account", "project_id": "ddd-projekt", "private_key": "geheim-schluessel"}
        roh = base64.b64encode(json.dumps(info).encode()).decode()
        self.assertEqual(p.dienstkonto_lesen(roh + "\n", "ddd-projekt"), info)
        with self.assertRaises(SystemExit) as fehler:
            p.dienstkonto_lesen(roh, "anderes-projekt")
        self.assertIn("passt nicht", str(fehler.exception))
        self.assertNotIn("geheim", str(fehler.exception))
        for leer in (None, "", "  "):
            with self.assertRaises(SystemExit):
                p.dienstkonto_lesen(leer, "ddd-projekt")
        with self.assertRaises(SystemExit):
            p.dienstkonto_lesen(roh, "")
        with self.assertRaises(SystemExit):
            p.dienstkonto_lesen("%%%kein-base64%%%", "ddd-projekt")


# ── Versand mit Attrappen ──────────────────────────────────────────────────────────────────────────

class VersandTest(unittest.TestCase):
    def _db(self, **extra):
        geraete = [
            geraet(1, TOKEN_A1, KONTO_A, erinnerungen=True),
            geraet(2, TOKEN_A2, KONTO_A, erinnerungen=True),
            geraet(3, TOKEN_A3, KONTO_A, erinnerungen=False, wochenende=True),
            geraet(4, TOKEN_W, None, wochenende=True),
        ]
        return FakeDb(geraete=geraete, kandidaten=extra.get("kandidaten", [kandidat()]),
                      events=extra.get("events", [wochenend_event()]))

    def test_zwei_geraete_eines_kontos_je_eine_geraet_ohne_erinnerungen_keine(self):
        db, s = self._db(), FakeSender()
        z = p.versenden(db, s, HEUTE)
        self.assertEqual(sorted(t for t, _, _ in s.gesendet), sorted([TOKEN_A1, TOKEN_A2]))
        self.assertEqual(z["erinnerung"]["gesendet"], 2)
        self.assertTrue(all(k == "erinnerungen" for _, _, k in s.gesendet))
        self.assertEqual(s.gesendet[0][1].titel, "Morgen: Jazz im Hof")
        self.assertIsNone(z["wochenende"])  # Dienstag

    def test_zweiter_lauf_sendet_nicht(self):
        db = self._db()
        p.versenden(db, FakeSender(), HEUTE)
        s2 = FakeSender()
        z = p.versenden(db, s2, HEUTE)
        self.assertEqual(s2.gesendet, [])
        self.assertEqual(z["erinnerung"]["uebersprungen"], 2)

    def test_fehler_gibt_frei_naechster_lauf_sendet(self):
        db = self._db()
        z = p.versenden(db, FakeSender(ergebnis=p.FEHLER), HEUTE)
        self.assertEqual(z["erinnerung"]["fehlgeschlagen"], 2)
        self.assertIn("push_freigeben", db.rpcs)
        self.assertIsNone(db._geraet(1)["letzte_erinnerung_am"])
        s2 = FakeSender()
        p.versenden(db, s2, HEUTE)
        self.assertEqual(len(s2.gesendet), 2)

    def test_ungueltiges_token_loescht_zeile(self):
        db = self._db()
        z = p.versenden(db, FakeSender(je_token={TOKEN_A1: p.UNGUELTIG}), HEUTE)
        self.assertEqual(z["erinnerung"]["ungueltig"], 1)
        self.assertIsNone(db._geraet(1))
        self.assertIsNotNone(db._geraet(2))

    def test_nicht_faellige_kandidaten_senden_nichts(self):
        # mehrtägig ohne Tag, letzter Tag erst übermorgen → heute keine Erinnerung
        db = self._db(kandidaten=[kandidat(datum=HEUTE - timedelta(days=3), datum_bis=MORGEN + timedelta(days=1))])
        s = FakeSender()
        z = p.versenden(db, s, HEUTE)
        self.assertEqual(s.gesendet, [])
        self.assertEqual(z["erinnerung"]["konten"], 0)

    def test_sensibel_ohne_titel_im_versand(self):
        db = self._db(kandidaten=[kandidat(titel="Geheimes Treffen", sensibel=True)])
        s = FakeSender()
        p.versenden(db, s, HEUTE)
        self.assertTrue(s.gesendet)
        for _, m, _ in s.gesendet:
            self.assertNotIn("Geheimes", m.titel + m.text)

    def test_wochenende_nur_donnerstags_und_nur_wochenend_geraete(self):
        db = self._db(kandidaten=[])
        s = FakeSender()
        self.assertIsNone(p.versenden(db, s, HEUTE)["wochenende"])
        self.assertEqual(s.gesendet, [])
        z = p.versenden(db, s, DONNERSTAG)["wochenende"]
        self.assertEqual(sorted(t for t, _, _ in s.gesendet), sorted([TOKEN_A3, TOKEN_W]))
        self.assertTrue(all(k == "wochenende" and m.pfad == "/wochenende" for _, m, k in s.gesendet))
        self.assertEqual(z["gesendet"], 2)

    def test_wochenende_entfaellt_ohne_event_mit_uhrzeit(self):
        for events in ([], [wochenend_event(uhrzeit=None)], [wochenend_event(abgesagt=True)],
                       [wochenend_event(abgelehnt=True)], [wochenend_event(datum=date(2026, 12, 22))]):
            db, s = self._db(kandidaten=[], events=events), FakeSender()
            z = p.versenden(db, s, DONNERSTAG)["wochenende"]
            self.assertEqual(s.gesendet, [], events)
            self.assertEqual(z.get("ohne_events"), 1)

    def test_donnerstag_hoechstens_zwei_je_geraet(self):
        db = FakeDb(geraete=[geraet(1, TOKEN_A1, KONTO_A, erinnerungen=True, wochenende=True)],
                    kandidaten=[kandidat(datum=DONNERSTAG + timedelta(days=1)),
                                kandidat(event=EVENT_2, datum=DONNERSTAG + timedelta(days=1))],
                    events=[wochenend_event()])
        s = FakeSender()
        p.versenden(db, s, DONNERSTAG)
        p.versenden(db, s, DONNERSTAG)
        self.assertEqual([k for _, _, k in s.gesendet], ["erinnerungen", "wochenende"])

    def test_log_ohne_tokens_und_nutzer_ids(self):
        db = self._db()
        with self.assertLogs(p.logger, level="INFO") as log:
            p.senden(db, lambda: FakeSender(je_token={TOKEN_A2: p.FEHLER}), jetzt=IM_FENSTER, aktiv="1")
        text = "\n".join(log.output)
        for geheim in (TOKEN_A1, TOKEN_A2, KONTO_A, EVENT_1):
            self.assertNotIn(geheim, text)
        self.assertIn("1 gesendet", text)


class SendenSchalterTest(unittest.TestCase):
    def test_ohne_push_aktiv_kein_versand(self):
        db = FakeDb(geraete=[geraet(1, TOKEN_A1, KONTO_A, erinnerungen=True)], kandidaten=[kandidat()])
        fabrik = mock.Mock(side_effect=AssertionError("kein Versand erwartet"))
        for wert in ("", "0", "true"):
            self.assertEqual(p.senden(db, fabrik, jetzt=IM_FENSTER, aktiv=wert), 0)
        fabrik.assert_not_called()
        self.assertEqual(db.rpcs, [])

    def test_ausserhalb_des_fensters_kein_versand_warnung_nach_dem_fenster(self):
        db = FakeDb(geraete=[geraet(1, TOKEN_A1, KONTO_A, erinnerungen=True)], kandidaten=[kandidat()])
        fabrik = mock.Mock(side_effect=AssertionError("kein Versand erwartet"))
        frueh = datetime(2026, 12, 15, 16, 20, tzinfo=timezone.utc)      # 17:20 Berlin
        spaet = datetime(2026, 12, 15, 20, 15, tzinfo=timezone.utc)      # 21:15 Berlin (verspäteter letzter Lauf)
        with self.assertLogs(p.logger, level="INFO") as log:
            self.assertEqual(p.senden(db, fabrik, jetzt=frueh, aktiv="1"), 0)
        self.assertFalse(any("WARNING" in z for z in log.output))
        with self.assertLogs(p.logger, level="WARNING") as log:
            self.assertEqual(p.senden(db, fabrik, jetzt=spaet, aktiv="1"), 0)
        self.assertTrue(any("vorbei" in z for z in log.output))
        fabrik.assert_not_called()

    def test_fehlschlag_ergibt_exit_1(self):
        db = FakeDb(geraete=[geraet(1, TOKEN_A1, KONTO_A, erinnerungen=True)], kandidaten=[kandidat()])
        sender = FakeSender(ergebnis=p.FEHLER)
        self.assertEqual(p.senden(db, lambda: sender, jetzt=IM_FENSTER, aktiv="1"), 1)
        self.assertTrue(sender.geschlossen)


# ── Aufräumen und Probelauf ────────────────────────────────────────────────────────────────────────

class AufraeumenProbeTest(unittest.TestCase):
    def _db(self):
        return FakeDb(geraete=[geraet(1, TOKEN_A1, KONTO_A, erinnerungen=True, gesehen_vor_tagen=91),
                               geraet(2, TOKEN_A2, KONTO_A, erinnerungen=True, gesehen_vor_tagen=89),
                               geraet(3, TOKEN_W, None, wochenende=True, gesehen_vor_tagen=200)],
                      kandidaten=[kandidat()], events=[wochenend_event()])

    def test_aufraeumen_91_tage(self):
        db = self._db()
        self.assertEqual(p.aufraeumen(db, IM_FENSTER), 2)
        self.assertEqual([g["id"] for g in db.tabellen["push_geraete"]], [2])

    def test_aufraeumen_ohne_push_aktiv_ueber_main(self):
        db = self._db()
        with mock.patch.dict(os.environ, {"PUSH_AKTIV": ""}), \
                mock.patch("database.client.get_supabase_client", return_value=db), \
                mock.patch.object(p, "datetime") as dt:
            dt.now.return_value = IM_FENSTER
            self.assertEqual(p.main(["aufraeumen"]), 0)
        self.assertEqual([g["id"] for g in db.tabellen["push_geraete"]], [2])

    def test_probe_loescht_und_schreibt_nichts(self):
        db = self._db()
        vorher = [dict(g) for g in db.tabellen["push_geraete"]]
        z = p.probe(db, IM_FENSTER_DO)
        self.assertEqual(db.tabellen["push_geraete"], vorher)
        self.assertEqual(db.loeschungen, [])
        self.assertNotIn("push_beanspruchen", db.rpcs)
        self.assertEqual(z["fenster"], "drin")
        self.assertTrue(z["donnerstag"])
        self.assertEqual(z["wochenende_geraete"], 1)

    def test_probe_ueber_main_ohne_push_aktiv(self):
        db = self._db()
        vorher = [dict(g) for g in db.tabellen["push_geraete"]]
        with mock.patch.dict(os.environ, {"PUSH_AKTIV": ""}), \
                mock.patch("database.client.get_supabase_client", return_value=db):
            self.assertEqual(p.main(["probe"]), 0)
        self.assertEqual(db.tabellen["push_geraete"], vorher)


# ── Testlauf ───────────────────────────────────────────────────────────────────────────────────────

class TestlaufTest(unittest.TestCase):
    def _db(self):
        return FakeDb(geraete=[geraet(1, TOKEN_A1, KONTO_A, erinnerungen=True),
                               geraet(2, TOKEN_A2, KONTO_A, erinnerungen=True),
                               geraet(4, TOKEN_W, None, wochenende=True)],
                      kandidaten=[kandidat()], events=[wochenend_event()])

    def test_nur_testgeraete_ohne_datum_an_jedem_tag(self):
        db = self._db()
        vorher = [dict(g) for g in db.tabellen["push_geraete"]]
        s = FakeSender()
        z = p.testlauf(db, lambda: s, p.ART_WOCHENENDE, f"{TOKEN_W}", jetzt=IM_FENSTER)  # Dienstag
        self.assertEqual([(t, k) for t, _, k in s.gesendet], [(TOKEN_W, "wochenende")])
        self.assertEqual(z["gesendet"], 1)
        self.assertEqual(db.tabellen["push_geraete"], vorher)
        self.assertNotIn("push_beanspruchen", db.rpcs)

    def test_erinnerung_mit_konto_und_ohne_konto(self):
        db = self._db()
        s = FakeSender()
        p.testlauf(db, lambda: s, p.ART_ERINNERUNG, f" {TOKEN_A1} ,\n{TOKEN_W}", jetzt=IM_FENSTER)
        self.assertEqual(len(s.gesendet), 2)
        self.assertEqual(s.gesendet[0][1].titel, "Morgen: Jazz im Hof")     # Merkliste des Kontos
        self.assertEqual(s.gesendet[1][1], p.BEISPIEL_ERINNERUNG)          # ohne Konto: Beispieltext
        self.assertTrue(all(k == "erinnerungen" for _, _, k in s.gesendet))
        self.assertIsNone(db._geraet(1)["letzte_erinnerung_am"])

    def test_unbekanntes_testgeraet_nur_nummer_im_log(self):
        db = self._db()
        s = FakeSender()
        with self.assertLogs(p.logger, level="INFO") as log:
            z = p.testlauf(db, lambda: s, p.ART_WOCHENENDE, f"{TOKEN_W},{TOKEN_FREMD}", jetzt=IM_FENSTER)
        self.assertEqual([t for t, _, _ in s.gesendet], [TOKEN_W])
        self.assertEqual(z["nicht_gefunden"], 1)
        text = "\n".join(log.output)
        self.assertIn("Testgerät 2 nicht gefunden", text)
        self.assertNotIn(TOKEN_FREMD, text)
        self.assertNotIn(TOKEN_W, text)

    def test_secret_fehlt_oder_leer_an_niemanden(self):
        for roh in (None, "", "  ", " , ,\n"):
            db = self._db()
            fabrik = mock.Mock(side_effect=AssertionError("kein Versand erwartet"))
            z = p.testlauf(db, fabrik, p.ART_WOCHENENDE, roh, jetzt=IM_FENSTER)
            fabrik.assert_not_called()
            self.assertEqual(z["gesendet"], 0)

    def test_ungueltiges_token_im_test_wird_nicht_geloescht(self):
        db = self._db()
        z = p.testlauf(db, lambda: FakeSender(ergebnis=p.UNGUELTIG), p.ART_WOCHENENDE, TOKEN_W, jetzt=IM_FENSTER)
        self.assertEqual(z["ungueltig"], 1)
        self.assertIsNotNone(db._geraet(4))
        self.assertEqual(db.loeschungen, [])

    def test_main_test_ohne_secret(self):
        db = self._db()
        with mock.patch.dict(os.environ, {"PUSH_TESTGERAETE": "", "PUSH_AKTIV": ""}), \
                mock.patch("database.client.get_supabase_client", return_value=db), \
                mock.patch.object(p, "_sender_aus_umgebung", side_effect=AssertionError("kein Versand erwartet")):
            self.assertEqual(p.main(["test", "--wochenende"]), 0)
            self.assertEqual(p.main(["test", "--erinnerung"]), 0)

    def test_tokens_parsen(self):
        self.assertEqual(p.testgeraete_tokens(" a1 ,b2\r\n, ,"), ["a1", "b2"])
        self.assertEqual(p.testgeraete_tokens(None), [])


class SeitenTest(unittest.TestCase):
    def test_kandidaten_seitenweise(self):
        db = FakeDb(kandidaten=[kandidat(event=f"{i:08d}-1111-4111-8111-111111111111") for i in range(2500)])
        self.assertEqual(len(p.kandidaten_laden(db, MORGEN)), 2500)


if __name__ == "__main__":
    logging.basicConfig(level=logging.CRITICAL)
    unittest.main()
