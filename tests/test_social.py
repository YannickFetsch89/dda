"""Tests für den Social-Job (Plan docs/plan-social-2026-11-25.md, Abschnitt 12 „Pipeline“) – ohne Netz und ohne Modell.
python -m unittest tests.test_social
"""
import json
import logging
import shutil
import subprocess
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from pipeline import social as s
from pipeline.social_hashtags import ALLE, FEST, GESAMT_MAX, hashtags

WOCHENPLAN = [  # wie der Standard in database/social_2026-11-30.sql
    {"slot": "story-heute", "typ": "story", "wochentage": [1, 2, 3, 4, 5, 6, 7], "zeit": "08:30"},
    {"slot": "tipp-woche", "typ": "feed", "wochentage": [2], "zeit": "18:00"},
    {"slot": "wochenende", "typ": "karussell", "wochentage": [4], "zeit": "17:00"},
    {"slot": "reel-wochenende", "typ": "reel", "wochentage": [5], "zeit": "12:00"},
    {"slot": "wochenvorschau", "typ": "karussell", "wochentage": [1], "zeit": "18:00"},
    {"slot": "monats-tipps", "typ": "karussell", "monatstage": [1, 2, 3], "zeit": "18:00"},
]
# Montag, 30.11.2026, 05:00 Berlin (täglicher Lauf 04:00 UTC)
JETZT = datetime(2026, 11, 30, 4, 0, tzinfo=timezone.utc)
BERLIN = s.BERLIN


def uid(n: int) -> str:
    return f"{n:08d}-0000-4000-8000-000000000000"


def ev(n: int, datum="2026-12-05", kategorie="musik", gratis=False, preis="ab 12 €", instagram=None) -> dict:
    return {"id": uid(n), "titel": f"Event {n}", "datum": datum, "datum_bis": None, "uhrzeit": "20:00:00",
            "ort": f"Ort {n}", "ort_id": None, "ort_instagram": instagram, "kategorie": kategorie, "gratis": gratis,
            "preis": preis, "url": f"https://diesdas.events/event/{kategorie}/event-{n}",
            "bild": {"quelle": "veranstalter", "original": f"https://haus.de/{n}.jpg", "host": "haus.de",
                     "nennung": "Haus", "breite": 1200, "hoehe": 1200},
            "beschreibung_kurz": None}


class Antwort:
    def __init__(self, status: int, daten):
        self.status_code = status
        self._daten = daten

    def json(self):
        return self._daten


class FakeRoute:
    """Attrappe für POST /api/intern/social-auswahl."""

    def __init__(self, events=None, status=200, entfaellt=False):
        self.events = events if events is not None else [ev(1), ev(2, kategorie="kultur"), ev(3, gratis=True, preis="kostenlos")]
        self.status = status
        self.entfaellt = entfaellt
        self.aufrufe: list[dict] = []

    def __call__(self, url, json=None, headers=None, timeout=None):
        self.aufrufe.append({"url": url, "json": json, "headers": headers})
        if self.status != 200:
            return Antwort(self.status, {"fehler": "x"})
        return Antwort(200, {"slot": json["slot"], "datum": json["datum"], "entfaellt": self.entfaellt, "geprueft": 5,
                             "events": [] if self.entfaellt else self.events, "ersatz": []})


class FakeKi:
    """Attrappe für Claude: liefert der Reihe nach die vorgegebenen Antworten (sonst eine gültige)."""

    def __init__(self, *antworten):
        self.antworten = list(antworten)
        self.aufrufe: list[tuple[str, str]] = []

    def __call__(self, system, eingabe):
        self.aufrufe.append((system, eingabe))
        d = self.antworten.pop(0) if self.antworten else None
        if d is None:
            events = json.loads(eingabe)["events"]
            d = {"caption_ig": "Dein Wochenende in Düsseldorf: Konzerte, Bühne und mehr.",
                 "caption_fb": "Dein Wochenende in Düsseldorf: Konzerte, Bühne und mehr.",
                 "warum": [{"event_id": e["id"], "text": "Weil es gut wird."} for e in events]}
        return s.KiAntwort(d, 1000, 300, s.MODELL)


class FakeDb:
    def __init__(self, modus="vorschau", story_auto=True):
        self.einst = {"modus": modus, "story_auto": story_auto, "facebook": True, "wochenplan": WOCHENPLAN}
        self.posts: dict[tuple[str, str], dict] = {}
        self.beitraege: list[dict] = []
        self.reels: list[dict] = []
        self.dateien: dict[str, bytes] = {}
        self.geloescht: list[str] = []
        self.status_antwort = True
        self.status_aufrufe: list[tuple] = []
        self.offen: list[dict] = []
        self.beendet: list[dict] = []

    def einstellungen(self):
        return self.einst

    def post_laden(self, post_id):
        return next((p for p in self.posts.values() if p["id"] == post_id), None)

    def post_am(self, slot, tag):
        return self.posts.get((slot, tag))

    def vorschlag_setzen(self, daten):
        """Wie social_vorschlag_setzen: nur unbearbeitete Vorschläge werden aufgefrischt."""
        schluessel = (daten["slot"], daten["tag"])
        alt = self.posts.get(schluessel)
        if alt is None:
            self.posts[schluessel] = {"id": uid(900 + len(self.posts)), "bearbeitet_am": None, **daten,
                                      "status": daten.get("status", "vorschlag")}
            return "angelegt"
        if alt["status"] == "vorschlag" and not alt.get("bearbeitet_am"):
            alt.update({k: v for k, v in daten.items() if k != "status"})
            return "aufgefrischt"
        return "unveraendert"

    def status_setzen(self, post_id, alt, neu, felder, grund):
        self.status_aufrufe.append((post_id, alt, neu, felder))
        return self.status_antwort

    def magazin_beitraege(self, rubrik, gueltig_ab):
        return [b for b in self.beitraege if b["rubrik"] == rubrik and b["gueltig_von"] >= gueltig_ab]

    def reels_ohne_video(self):
        return self.reels

    def offene_vorschlaege(self, von_iso, bis_iso):
        return self.offen

    def beendete_posts(self, von_iso, bis_iso):
        return self.beendet

    def datei_hochladen(self, pfad, daten, typ):
        self.dateien[pfad] = daten
        return f"https://x.supabase.co/storage/v1/object/public/social/{pfad}"

    def dateien_loeschen(self, pfade):
        self.geloescht += pfade
        for p in pfade:
            self.dateien.pop(p, None)

    def feed_posts(self, von_iso, bis_iso):
        return [p for p in self.posts.values() if p.get("typ") in ("feed", "karussell")
                and p.get("status") not in ("verworfen", "verfallen", "fehler")
                and von_iso <= p["geplant_fuer"] <= bis_iso]

    def ordner(self, pfad):
        teile = pfad.count("/")
        namen = {}
        for p in self.dateien:
            if p.startswith(pfad + "/"):
                rest = p[len(pfad) + 1:].split("/")
                namen[rest[0]] = len(rest) > 1
        return [{"name": n, "id": None if ist_ordner else f"id-{teile}-{n}"} for n, ist_ordner in namen.items()]


def kontext(db=None, route=None, ki=None, dry_run=False, jetzt=JETZT, reel=None):
    return s.Kontext(db=db or FakeDb(), dry_run=dry_run, schluessel="GEHEIM-SCHLUESSEL-123", post=route or FakeRoute(),
                     ki=ki or FakeKi(), jetzt=jetzt, reel_bauen=reel)


# ── Hashtags ───────────────────────────────────────────────────────────────────────────────────────

class HashtagTests(unittest.TestCase):
    def test_fest_plus_hoechstens_fuenf_aus_der_liste(self):
        h = hashtags(["musik", "musik", "kultur", "familie", "food", "nightlife"], "wochenende")
        self.assertEqual(h[:3], list(FEST))
        self.assertLessEqual(len(h), GESAMT_MAX)
        self.assertEqual(len(h), len(set(h)))
        self.assertTrue(set(h) <= ALLE)
        self.assertIn("#wochenende", h)
        self.assertEqual(h[3], "#visitduesseldorf")  # Partner-Hashtag immer als erster Zusatz (M9)

    def test_unbekannte_kategorie_nur_allgemein(self):
        h = hashtags(["gibtsnicht"])
        self.assertTrue(set(h) <= ALLE)
        self.assertEqual(len(h), len(FEST) + 5)  # Partner-Hashtag und die vier allgemeinen
        self.assertIn("#visitduesseldorf", h)


# ── Wochenplan und Magazin-Termine (E2, E7) ────────────────────────────────────────────────────────

class TerminTests(unittest.TestCase):
    def test_vier_tage_ab_montag(self):
        t = s.termine(WOCHENPLAN, date(2026, 11, 30), 4, JETZT)
        slots = [(x.slot, x.tag.isoformat()) for x in t]
        self.assertIn(("tipp-woche", "2026-12-01"), slots)
        self.assertIn(("wochenende", "2026-12-03"), slots)
        self.assertIn(("reel-wochenende", "2026-12-04"), slots)
        self.assertEqual(sum(1 for x in t if x.slot == "story-heute"), 5)  # Mo–Fr
        self.assertFalse(any(x.slot in s.MAGAZIN_SLOTS for x in t))
        # Karussell (Do) vor Reel (Fr) – im selben Lauf (E2)
        self.assertLess(slots.index(("wochenende", "2026-12-03")), slots.index(("reel-wochenende", "2026-12-04")))

    def test_sieben_tage_vorlauf(self):
        """Entscheidung 02.12.2026: Vorschläge stehen 7 Tage vor der Postzeit im Admin."""
        self.assertEqual(s.VORSCHLAG_TAGE, 7)
        t = s.termine(WOCHENPLAN, date(2026, 11, 30), s.VORSCHLAG_TAGE, JETZT)
        self.assertEqual(max(x.tag for x in t), date(2026, 12, 7))
        self.assertEqual(sum(1 for x in t if x.slot == "story-heute"), 8)  # Mo 30.11. bis Mo 7.12.

    def test_vergangene_termine_fallen_weg(self):
        spaet = datetime(2026, 11, 30, 9, 0, tzinfo=timezone.utc)  # 10:00 Berlin, Story 08:30 vorbei
        t = s.termine(WOCHENPLAN, date(2026, 11, 30), 0, spaet)
        self.assertEqual(t, [])

    def test_sommerzeit(self):
        self.assertEqual(s.zeitpunkt(date(2026, 7, 1), "18:00").astimezone(timezone.utc).hour, 16)
        self.assertEqual(s.zeitpunkt(date(2026, 12, 1), "18:00").astimezone(timezone.utc).hour, 17)

    def test_wochenvorschau(self):
        so_8 = datetime(2026, 12, 6, 8, 0, tzinfo=BERLIN)
        self.assertEqual(s.magazin_termin("wochenvorschau", so_8, date(2026, 12, 7), "18:00"),
                         datetime(2026, 12, 7, 18, 0, tzinfo=BERLIN))
        mo_7 = datetime(2026, 12, 7, 7, 0, tzinfo=BERLIN)  # nur 11 h Vorlauf → entfällt
        self.assertIsNone(s.magazin_termin("wochenvorschau", mo_7, date(2026, 12, 7), "18:00"))

    def test_monats_tipps(self):
        m = lambda t: s.magazin_termin("monats-tipps", t, date(2027, 3, 1), "18:00")  # noqa: E731
        self.assertEqual(m(datetime(2027, 2, 28, 20, 0, tzinfo=BERLIN)), datetime(2027, 3, 1, 18, 0, tzinfo=BERLIN))
        self.assertEqual(m(datetime(2027, 3, 2, 10, 0, tzinfo=BERLIN)), datetime(2027, 3, 3, 18, 0, tzinfo=BERLIN))
        self.assertEqual(m(datetime(2027, 3, 3, 5, 0, tzinfo=BERLIN)), datetime(2027, 3, 3, 18, 0, tzinfo=BERLIN))
        self.assertIsNone(m(datetime(2027, 3, 3, 10, 0, tzinfo=BERLIN)))


# ── Auswahl-Route ──────────────────────────────────────────────────────────────────────────────────

class AuswahlTests(unittest.TestCase):
    def test_ohne_schluessel_kein_aufruf(self):
        r = FakeRoute()
        with self.assertRaises(s.AuswahlFehler):
            s.auswahl_holen("wochenende", date(2026, 12, 3), None, post=r)
        self.assertEqual(r.aufrufe, [])

    def test_schluessel_nur_im_kopf(self):
        r = FakeRoute()
        s.auswahl_holen("wochenende", date(2026, 12, 3), "abc", post=r)
        self.assertEqual(r.aufrufe[0]["headers"], {"x-social-schluessel": "abc"})
        self.assertNotIn("abc", r.aufrufe[0]["url"])
        self.assertNotIn("abc", json.dumps(r.aufrufe[0]["json"]))

    def test_fehlerstatus(self):
        with self.assertRaises(s.BeitragNichtVeroeffentlicht):
            s.auswahl_holen("wochenvorschau", date(2026, 12, 7), "abc", uid(5), post=FakeRoute(status=409))
        with self.assertRaises(s.AuswahlFehler):
            s.auswahl_holen("wochenende", date(2026, 12, 3), "abc", post=FakeRoute(status=503))


# ── Prüfungen (5.3) ────────────────────────────────────────────────────────────────────────────────

T_WE = s.Termin("wochenende", "karussell", date(2026, 12, 3), datetime(2026, 12, 3, 17, 0, tzinfo=BERLIN))
EVENTS = [ev(1), ev(2, kategorie="kultur", instagram="tonhalle"), ev(3, gratis=True, preis="kostenlos")]
WARUM = [{"event_id": e["id"], "text": "Kurz und gut."} for e in EVENTS]


class PruefTests(unittest.TestCase):
    def p(self, ig, fb=None, warum=WARUM, events=EVENTS, t=T_WE):
        # Facebook-Text ohne @-Erwähnungen, wenn nicht eigens angegeben (dort sind keine erlaubt)
        return s.pruefen(t, events, ig, fb if fb is not None else ig.replace("@", ""), warum)

    def test_gruen(self):
        r = self.p("Am Sa 5.12. lohnt sich @tonhalle – und kostenlos geht auch. Tickets ab 12 €.")
        self.assertEqual(r["ergebnis"], "gruen", r["meldungen"])

    def test_fremdes_datum(self):
        self.assertIn("gehört zu keinem Event", " ".join(self.p("Am 24.12. geht es weiter.")["meldungen"]))

    def test_jahreswechsel(self):
        t = s.Termin("tipp-woche", "feed", date(2026, 12, 29), datetime(2026, 12, 29, 18, 0, tzinfo=BERLIN))
        e = [ev(1, datum="2027-01-02")]
        r = s.pruefen(t, e, "Am 2. Januar geht's los.", "Am 2. Januar geht's los.", [{"event_id": uid(1), "text": "x"}])
        self.assertEqual(r["ergebnis"], "gruen", r["meldungen"])

    def test_links(self):
        self.assertIn("Link im Instagram-Text", self.p("Alles auf diesdas.events")["meldungen"])
        self.assertIn("Fremder Link im Facebook-Text", self.p("Hallo", fb="Siehe https://example.com/x")["meldungen"])
        self.assertEqual(self.p("Hallo", fb="Siehe https://diesdas.events/wochenende")["ergebnis"], "gruen")

    def test_handles(self):
        self.assertIn("nicht aus den Orten", " ".join(self.p("Mit @fremdeshaus")["meldungen"]))
        self.assertEqual(self.p("Mit @tonhalle.")["ergebnis"], "gruen")
        self.assertEqual(self.p("Schreib an hallo@diesdas.de")["ergebnis"], "rot")  # Adresse = Link-Muster

    def test_facebook_ohne_erwaehnungen(self):
        """Cursor-Prüfung Erwähnungen, Befund 1: auch ein Haus aus den Orten ist auf Facebook keine Erwähnung."""
        r = self.p("Mit @tonhalle.", fb="Mit @tonhalle.")
        self.assertIn("Facebook: keine @-Erwähnungen", " ".join(r["meldungen"]))
        self.assertEqual(self.p("Mit @tonhalle.", fb="Mit der Tonhalle, mehr bei @dies.das.duesseldorf.")["ergebnis"], "gruen")

    def test_handles_hoechstzahl_je_format(self):
        """Plan Erwähnungen M3: Einzeltipp höchstens 3, Karussell und Reel höchstens 5 fremde Erwähnungen."""
        events = [ev(n, instagram=f"haus{n}") for n in range(1, 7)]
        warum = [{"event_id": e["id"], "text": "Gut."} for e in events]
        vier = "Mit @haus1, @haus2, @haus3 und @haus4."
        sechs = "Mit @haus1, @haus2, @haus3, @haus4, @haus5 und @haus6."
        self.assertEqual(self.p(vier, events=events, warum=warum)["ergebnis"], "gruen")
        self.assertIn("mehr als 5", " ".join(self.p(sechs, events=events, warum=warum)["meldungen"]))
        feed = s.Termin("tipp-woche", "feed", date(2026, 12, 3), datetime(2026, 12, 3, 17, 0, tzinfo=BERLIN))
        self.assertIn("mehr als 3", " ".join(self.p(vier, events=events, warum=warum, t=feed)["meldungen"]))
        self.assertEqual(json.loads(s.eingabe_bauen(feed, events, None))["max_erwaehnungen"], 3)
        self.assertEqual(json.loads(s.eingabe_bauen(T_WE, events, None))["max_erwaehnungen"], 5)

    def test_clickbait_verfuegbarkeit_preise(self):
        self.assertIn("Clickbait", " ".join(self.p("Unglaublich, dieses Wochenende")["meldungen"]))
        self.assertIn("Verfügbarkeit", " ".join(self.p("Fast ausverkauft!")["meldungen"]))
        self.assertIn("Preis", " ".join(self.p("Nur 25 € Eintritt")["meldungen"]))
        ohne_gratis = [ev(1)]
        r = s.pruefen(T_WE, ohne_gratis, "Eintritt frei!", "Eintritt frei!", [{"event_id": uid(1), "text": "x"}])
        self.assertIn("„kostenlos“ ohne kostenloses Event", r["meldungen"])

    def test_uhrzeiten_wochentage_euro_vorn(self):
        """Cursor-Prüfung 8, gering: Uhrzeiten und Wochentage nur aus den Daten, „Euro 25“ erkannt."""
        self.assertEqual(self.p("Samstag um 20 Uhr, am 5.12.")["ergebnis"], "gruen")
        self.assertEqual(self.p("Ab 20:00 geht's los")["ergebnis"], "gruen")
        self.assertIn("Uhrzeit", " ".join(self.p("Los geht's um 21 Uhr")["meldungen"]))
        self.assertIn("Uhrzeit", " ".join(self.p("Einlass 19.30 Uhr")["meldungen"]))
        self.assertIn("Wochentag", " ".join(self.p("Am Montag in der Tonhalle")["meldungen"]))
        self.assertIn("Preis", " ".join(self.p("Tickets: Euro 25")["meldungen"]))

    def test_zaehlungen(self):
        """Erster echter Lauf: „das zweite Dezemberwochenende“ für 4.–6.12. war falsch gezählt."""
        for t in ("Das zweite Dezemberwochenende in Düsseldorf", "Am 2. Advent", "Am dritten Advent", "KW 49 ist voll"):
            self.assertIn("Zählung", " ".join(self.p(t)["meldungen"]), t)
        for t in ("Erst am Wochenende geht's los", "Sa 5.12. Adventsmarkt", "Dein Wochenende in Düsseldorf"):
            self.assertEqual(self.p(t)["ergebnis"], "gruen", t)

    def test_titel_loest_keinen_fehlalarm_aus(self):
        e = [{**ev(1), "titel": "stadt.de-Lauf am 24.12. und Montagsbar"}]
        w = [{"event_id": uid(1), "text": "x"}]
        r = s.pruefen(T_WE, e, "Der stadt.de-Lauf am 24.12. und die Montagsbar", "Der Lauf", w)
        self.assertEqual(r["ergebnis"], "gruen", r["meldungen"])

    def test_hashtags_emojis_warum(self):
        self.assertIn("Hashtag im Text", " ".join(self.p("Toll #duesseldorf")["meldungen"]))
        self.assertIn("Emojis", " ".join(self.p("Toll 🎉🎶🎭")["meldungen"]))
        lang = [{"event_id": uid(1), "text": "x" * 81}]
        self.assertIn("länger als 80", " ".join(self.p("Hallo", warum=lang)["meldungen"]))
        fremd = [{"event_id": uid(99), "text": "x"}]
        self.assertIn("fremden Event", " ".join(self.p("Hallo", warum=fremd)["meldungen"]))

    def test_captions_bauen(self):
        ig, fb, n = s.captions_bauen(T_WE, EVENTS, "Text IG", "Text FB", None)
        self.assertNotRegex(ig, r"https?://")
        self.assertIn("Link in Bio", ig)
        self.assertEqual(ig.count("#"), n)
        self.assertLessEqual(n, 8)
        for e in EVENTS:
            self.assertIn(e["url"], fb)
        _, fb2, _ = s.captions_bauen(s.Termin("wochenvorschau", "karussell", date(2026, 12, 7),
                                              datetime(2026, 12, 7, 18, 0, tzinfo=BERLIN)), EVENTS, "a", "b", "slug-x")
        self.assertIn("https://diesdas.events/magazin/slug-x", fb2)


# ── Lauf: Vorschläge ───────────────────────────────────────────────────────────────────────────────

class VorschlagTests(unittest.TestCase):
    def test_story_ohne_ki_und_auto_freigegeben(self):
        db, ki = FakeDb(story_auto=True), FakeKi()
        s.vorschlaege_lauf(kontext(db, ki=ki), tage=0, slot="story-heute")
        p = db.posts[("story-heute", "2026-11-30")]
        self.assertEqual(p["status"], "freigegeben")
        self.assertEqual(ki.aufrufe, [])
        self.assertIsNone(p.get("caption_ig"))
        self.assertEqual(p["kanaele"], ["instagram"])
        self.assertEqual([f["art"] for f in p["folien"]], ["titel", "event", "event", "event", "schluss"])

    def test_story_ohne_story_auto_ist_vorschlag(self):
        db = FakeDb(story_auto=False)
        s.vorschlaege_lauf(kontext(db), tage=0, slot="story-heute")
        self.assertEqual(db.posts[("story-heute", "2026-11-30")]["status"], "vorschlag")

    def test_karussell_und_reel_im_selben_lauf(self):
        db, ki = FakeDb(), FakeKi()
        z = s.vorschlaege_lauf(kontext(db, ki=ki), tage=4)
        k = db.posts[("wochenende", "2026-12-03")]
        r = db.posts[("reel-wochenende", "2026-12-04")]
        self.assertEqual(r["event_ids"], k["event_ids"])
        self.assertEqual(r["folien"], k["folien"])
        self.assertEqual(k["typ"], "karussell")
        self.assertEqual(r["typ"], "reel")
        self.assertEqual(k["kanaele"], ["instagram", "facebook"])
        self.assertEqual(len(k["folien"]), len(k["event_ids"]) + 2)
        self.assertTrue(all(f["warum"] for f in k["folien"] if f["art"] == "event"))
        self.assertEqual(k["pruefung"]["ergebnis"], "gruen")
        self.assertGreater(k["ki_kosten_usd"], 0)
        self.assertIn("#diesdasduesseldorf", k["caption_ig"])
        self.assertEqual(len(ki.aufrufe), 3)  # Tipp der Woche, Karussell, Reel – keine Story
        self.assertGreaterEqual(z.get("angelegt", 0), 8)

    def test_doppelter_lauf_ohne_zweite_vorschlaege_und_ohne_kosten(self):
        db, ki = FakeDb(), FakeKi()
        s.vorschlaege_lauf(kontext(db, ki=ki), tage=4)
        anzahl, aufrufe = len(db.posts), len(ki.aufrufe)
        db.posts[("tipp-woche", "2026-12-01")]["status"] = "bereit"
        db.posts[("wochenende", "2026-12-03")]["bearbeitet_am"] = "2026-11-30T06:00:00Z"
        z = s.vorschlaege_lauf(kontext(db, ki=ki), tage=4)
        self.assertEqual(len(db.posts), anzahl)
        self.assertEqual(len(ki.aufrufe), aufrufe)
        self.assertEqual(db.posts[("tipp-woche", "2026-12-01")]["status"], "bereit")
        self.assertGreaterEqual(z.get("gesperrt", 0), 2)

    def test_andere_auswahl_frischt_unbearbeiteten_vorschlag_auf(self):
        db = FakeDb()
        s.vorschlaege_lauf(kontext(db), tage=1, slot="tipp-woche")
        z = s.vorschlaege_lauf(kontext(db, route=FakeRoute([ev(7)])), tage=1, slot="tipp-woche")
        self.assertEqual(z, {"aufgefrischt": 1})
        self.assertEqual(db.posts[("tipp-woche", "2026-12-01")]["event_ids"], [uid(7)])

    def test_leere_slots_entfallen(self):
        db = FakeDb()
        z = s.vorschlaege_lauf(kontext(db, route=FakeRoute(entfaellt=True)), tage=4)
        self.assertEqual(db.posts, {})
        self.assertIn("entfaellt", z)

    def test_zweiter_versuch_nach_roter_pruefung(self):
        rot = {"caption_ig": "Unglaublich! Mehr auf diesdas.events", "caption_fb": "x", "warum": []}
        db, ki = FakeDb(), FakeKi(rot)
        s.vorschlaege_lauf(kontext(db, ki=ki), tage=1, slot="tipp-woche")
        p = db.posts[("tipp-woche", "2026-12-01")]
        self.assertEqual(len(ki.aufrufe), 2)
        self.assertIn("korrekturen_aus_der_pruefung", ki.aufrufe[1][1])
        self.assertEqual(p["pruefung"]["ergebnis"], "gruen")
        self.assertEqual(p["pruefung"]["versuche"], 2)

    def test_zweimal_rot_wird_trotzdem_vorschlag_mit_vermerk(self):
        rot = {"caption_ig": "Unglaublich!", "caption_fb": "Unglaublich!", "warum": []}
        db, ki = FakeDb(), FakeKi(rot, dict(rot))
        s.vorschlaege_lauf(kontext(db, ki=ki), tage=1, slot="tipp-woche")
        p = db.posts[("tipp-woche", "2026-12-01")]
        self.assertEqual(p["status"], "vorschlag")
        self.assertEqual(p["pruefung"]["ergebnis"], "rot")
        self.assertTrue(p["pruefung"]["meldungen"])

    def test_gleiche_events_neues_bild_nur_folien_neu(self):
        """Cursor-Prüfung 8/3: neues Bild → Folien neu, Text und „Warum hin?“ bleiben, kein Modellaufruf."""
        db, ki = FakeDb(), FakeKi()
        s.vorschlaege_lauf(kontext(db, ki=ki), tage=1, slot="tipp-woche")
        vorher = dict(db.posts[("tipp-woche", "2026-12-01")])
        neu = ev(1)
        neu["bild"] = {**neu["bild"], "original": "https://haus.de/neu.jpg"}
        z = s.vorschlaege_lauf(kontext(db, ki=ki, route=FakeRoute([neu])), tage=1, slot="tipp-woche")
        p = db.posts[("tipp-woche", "2026-12-01")]
        self.assertEqual(z, {"aufgefrischt": 1})
        self.assertEqual(len(ki.aufrufe), 1)
        self.assertEqual(p["folien"][0]["bild"]["original"], "https://haus.de/neu.jpg")
        self.assertEqual(p["caption_ig"], vorher["caption_ig"])
        self.assertEqual(p["folien"][0]["warum"], vorher["folien"][0]["warum"])

    def test_gleiche_events_neue_uhrzeit_neuer_text(self):
        db, ki = FakeDb(), FakeKi()
        s.vorschlaege_lauf(kontext(db, ki=ki), tage=1, slot="tipp-woche")
        neu = {**ev(1), "uhrzeit": "21:30:00"}
        s.vorschlaege_lauf(kontext(db, ki=ki, route=FakeRoute([neu])), tage=1, slot="tipp-woche")
        self.assertEqual(len(ki.aufrufe), 2)
        self.assertEqual(db.posts[("tipp-woche", "2026-12-01")]["folien"][0]["uhrzeit"], "21:30")

    def test_folien_aenderung(self):
        a = s.folien_bauen(T_WE, EVENTS)
        self.assertEqual(s.folien_aenderung(a, s.folien_bauen(T_WE, EVENTS)), "keine")
        b = [dict(e) for e in EVENTS]
        b[0]["bild"] = {**b[0]["bild"], "original": "https://haus.de/x.jpg"}
        self.assertEqual(s.folien_aenderung(a, s.folien_bauen(T_WE, b)), "bild")
        b[1]["ort"] = "Anderer Ort"
        self.assertEqual(s.folien_aenderung(a, s.folien_bauen(T_WE, b)), "text")

    def test_tipp_der_woche_eine_folie(self):
        db = FakeDb()
        s.vorschlaege_lauf(kontext(db, route=FakeRoute([ev(4)])), tage=1, slot="tipp-woche")
        p = db.posts[("tipp-woche", "2026-12-01")]
        self.assertEqual(len(p["folien"]), 1)
        self.assertEqual(p["folien"][0]["kicker"], "Tipp der Woche")
        self.assertIn(ev(4)["url"], p["caption_fb"])

    def test_modus_aus(self):
        db = FakeDb(modus="aus")
        self.assertEqual(s.vorschlaege_lauf(kontext(db), tage=4), {})
        self.assertEqual(db.posts, {})

    def test_dry_run_schreibt_nichts_und_ruft_kein_modell(self):
        db, ki = FakeDb(), FakeKi()
        s.vorschlaege_lauf(kontext(db, ki=ki, dry_run=True), tage=4)
        self.assertEqual(db.posts, {})
        self.assertEqual(ki.aufrufe, [])

    def test_magazin_anstoss_und_nachholen(self):
        db, route = FakeDb(), FakeRoute()
        db.beitraege.append({"id": uid(500), "slug": "events-duesseldorf-7-bis-13-dezember-2026", "rubrik": "wochenvorschau",
                             "titel": "Was ist los?", "gueltig_von": "2026-12-07",
                             "veroeffentlicht_am": "2026-12-06T07:00:00+00:00"})
        sonntag = datetime(2026, 12, 6, 7, 5, tzinfo=timezone.utc)
        s.vorschlaege_lauf(kontext(db, route=route, jetzt=sonntag), slot="wochenvorschau")
        p = db.posts[("wochenvorschau", "2026-12-07")]
        self.assertEqual(p["beitrag_id"], uid(500))
        self.assertEqual(s.iso(p["geplant_fuer"]), datetime(2026, 12, 7, 18, 0, tzinfo=BERLIN))
        self.assertEqual(route.aufrufe[0]["json"]["beitrag_id"], uid(500))
        self.assertIn("/magazin/events-duesseldorf-7-bis-13-dezember-2026", p["caption_fb"])
        # Fehlt der Anstoß, holt ihn der tägliche Lauf nach (anderer Slot schon da → nichts doppelt)
        db2 = FakeDb()
        db2.beitraege = db.beitraege
        s.vorschlaege_lauf(kontext(db2, jetzt=sonntag), tage=1)
        self.assertIn(("wochenvorschau", "2026-12-07"), db2.posts)

    def test_neu_erzeugen_erzwingt_neuen_text(self):
        db, ki = FakeDb(), FakeKi()
        s.vorschlaege_lauf(kontext(db, ki=ki), tage=1, slot="tipp-woche")
        pid = db.posts[("tipp-woche", "2026-12-01")]["id"]
        s.vorschlaege_lauf(kontext(db, ki=ki), post_id=pid)
        self.assertEqual(len(ki.aufrufe), 2)

    def test_reel_video_im_taeglichen_lauf_nachgeholt(self):
        db = FakeDb()
        db.reels = [{"id": uid(77), "typ": "reel", "status": "freigegeben", "bilder": ["https://x/1.jpg"]}]
        gebaut = []
        s.vorschlaege_lauf(kontext(db, reel=gebaut.append), tage=0)
        self.assertEqual([p["id"] for p in gebaut], [uid(77)])

    def test_fehler_eines_slots_stoppt_die_anderen_nicht(self):
        class Kaputt(FakeKi):
            def __call__(self, system, eingabe):
                if json.loads(eingabe)["slot"] == "tipp-woche":
                    raise RuntimeError("refusal")
                return super().__call__(system, eingabe)
        db = FakeDb()
        z = s.vorschlaege_lauf(kontext(db, ki=Kaputt()), tage=4)
        self.assertEqual(z.get("fehler"), 1)
        self.assertIn(("wochenende", "2026-12-03"), db.posts)

    def test_log_ohne_schluessel_und_ohne_texte(self):
        db = FakeDb()
        with self.assertLogs("pipeline.social", level="INFO") as log:
            s.vorschlaege_lauf(kontext(db, route=FakeRoute(status=503)), tage=4)
            s.vorschlaege_lauf(kontext(db), tage=4)
        alles = "\n".join(log.output)
        self.assertNotIn("GEHEIM-SCHLUESSEL-123", alles)
        self.assertNotIn("Dein Wochenende", alles)


# ── Reel (E11) ─────────────────────────────────────────────────────────────────────────────────────

def atom(art: bytes, inhalt: bytes = b"") -> bytes:
    return (8 + len(inhalt)).to_bytes(4, "big") + art + inhalt


class ReelTests(unittest.TestCase):
    def test_ffmpeg_befehl_nach_meta_vorgabe(self):
        bilder = [f"/tmp/{i}.jpg" for i in range(10)]
        b = s.ffmpeg_befehl(bilder, "/tmp/reel.mp4")
        text = " ".join(b)
        for teil in ("-pix_fmt yuv420p", "-color_range tv", "out_range=tv", "-profile:v high", "-movflags +faststart", "-use_editlist 0", "-c:a aac",
                     "-ar 48000", "-ac 2", "-r 30", "-flags +cgop", "-sc_threshold 0", "anullsrc", "-shortest"):
            self.assertIn(teil, text)
        self.assertEqual(b.count("-i"), 11)  # 10 Folien + stille Tonquelle
        d = s.dauern(10)
        self.assertTrue(s.VIDEO_MIN_S <= s.gesamtdauer(d) <= s.VIDEO_MAX_S)
        self.assertAlmostEqual(s.gesamtdauer(d), 3 + 8 * 2.5 + 3 - 9 * 0.5)
        # letzte Überblendung beginnt bei Gesamtdauer − letzte Folie
        letzte = [x for x in b[b.index("-filter_complex") + 1].split(";") if "xfade" in x][-1]
        self.assertIn(f"offset={round(s.gesamtdauer(d) - d[-1], 3)}", letzte)

    def test_atome(self):
        gut = atom(b"ftyp", b"isom") + atom(b"moov", atom(b"trak", atom(b"mdia"))) + atom(b"mdat", b"x" * 20)
        self.assertEqual(s.atome_pruefen(gut), [])
        hinten = atom(b"ftyp") + atom(b"mdat", b"x") + atom(b"moov")
        self.assertIn("moov steht hinter mdat (kein faststart)", s.atome_pruefen(hinten))
        elst = atom(b"ftyp") + atom(b"moov", atom(b"trak", atom(b"edts", atom(b"elst", b"\0" * 8)))) + atom(b"mdat")
        self.assertIn("Edit-List (elst) vorhanden", s.atome_pruefen(elst))
        self.assertIn("moov/trak/edts/elst", s.mp4_atome(elst))

    def test_bereit_nur_aus_freigegeben_sonst_video_loeschen(self):
        db = FakeDb()
        p = {"id": uid(8), "typ": "reel", "status": "freigegeben", "version": 3, "bilder": ["https://x/1.jpg"]}
        self.assertEqual(s.reel_lauf(kontext(db), p, bauen=lambda b, o: b"MP4"), "bereit")
        self.assertEqual(db.status_aufrufe[-1][1:3], (["freigegeben"], "bereit"))
        self.assertIn("video_url", db.status_aufrufe[-1][3])
        self.assertIn(f"{uid(8)}/3/reel.mp4", db.dateien)
        db.status_antwort = False  # inzwischen bearbeitet oder verworfen
        self.assertEqual(s.reel_lauf(kontext(db), p, bauen=lambda b, o: b"MP4"), "verworfen")
        self.assertIn(f"{uid(8)}/3/reel.mp4", db.geloescht)
        self.assertEqual(s.reel_lauf(kontext(db), {**p, "status": "verworfen"}, bauen=lambda b, o: b""), "uebersprungen")

    def test_probelauf_baut_video_ohne_upload(self):
        db = FakeDb()
        gebaut = []
        p = {"id": uid(9), "typ": "reel", "status": "freigegeben", "version": 1, "bilder": ["https://x/1.jpg"]}
        r = s.reel_lauf(kontext(db, dry_run=True), p, bauen=lambda b, o: gebaut.append(b) or b"MP4")
        self.assertEqual(r, "dry-run")
        self.assertEqual(gebaut, [["https://x/1.jpg"]])
        self.assertEqual(db.dateien, {})
        self.assertEqual(db.status_aufrufe, [])

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "ffmpeg nicht installiert")
    def test_echtes_video(self):
        with tempfile.TemporaryDirectory() as tmp:
            urls = []
            for i, farbe in enumerate(("red", "green", "blue")):
                ziel = Path(tmp) / f"q{i}.jpg"
                subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", f"color=c={farbe}:s=1080x1920",
                                "-frames:v", "1", str(ziel)], check=True)
                urls.append(f"https://test/{i}")
            quellen = {f"https://test/{i}": (Path(tmp) / f"q{i}.jpg").read_bytes() for i in range(3)}
            arbeit = Path(tmp) / "arbeit"
            arbeit.mkdir()
            daten = s.video_bauen(urls, arbeit, holen=quellen.__getitem__)
            self.assertEqual(s.atome_pruefen(daten), [])
            self.assertEqual(s.ffprobe_pruefen(str(arbeit / "reel.mp4")), [])


# ── Aufräumen und Erinnerung ───────────────────────────────────────────────────────────────────────

class AufraeumenTests(unittest.TestCase):
    def test_loescht_alle_versionen_eines_beendeten_posts(self):
        db = FakeDb()
        for pfad in (f"{uid(1)}/1/00.jpg", f"{uid(1)}/2/00.jpg", f"{uid(1)}/2/reel.mp4", f"{uid(2)}/1/00.jpg"):
            db.dateien[pfad] = b"x"
        db.beendet = [{"id": uid(1), "status": "verfallen", "gepostet_am": None}]
        self.assertEqual(s.aufraeumen_lauf(kontext(db, dry_run=True)), 3)
        self.assertEqual(db.geloescht, [])
        self.assertEqual(s.aufraeumen_lauf(kontext(db)), 3)
        self.assertEqual(sorted(db.dateien), [f"{uid(2)}/1/00.jpg"])

    def test_gepostet_erst_nach_30_tagen(self):
        db = FakeDb()
        db.dateien[f"{uid(1)}/1/00.jpg"] = b"x"
        db.beendet = [{"id": uid(1), "status": "gepostet", "gepostet_am": (JETZT - timedelta(days=10)).isoformat()}]
        self.assertEqual(s.aufraeumen_lauf(kontext(db)), 0)


class ErinnerungTests(unittest.TestCase):
    def test_sammelmail(self):
        db = FakeDb()
        db.offen = [{"id": uid(1), "slot": "wochenende", "typ": "karussell", "geplant_fuer": "2026-12-03T16:00:00+00:00",
                     "status": "vorschlag", "pruefung": {"ergebnis": "rot"}},
                    {"id": uid(2), "slot": "tipp-woche", "typ": "feed", "geplant_fuer": "2026-12-01T17:00:00+00:00",
                     "status": "vorschlag", "pruefung": None}]
        gesendet = []
        self.assertEqual(s.erinnern_lauf(kontext(db), senden=gesendet.append), 2)
        self.assertEqual(len(gesendet), 1)
        m = gesendet[0]
        self.assertEqual(m["To"], "hallo@diesdas.events")
        text = m.get_content()
        self.assertIn("Do 03.12. 17:00", text.replace("Donnerstag", "Do"))
        self.assertIn("Prüfung rot", text)
        self.assertIn(s.ADMIN_URL, text)

    def test_keine_mail_ohne_offene_posts_oder_im_dry_run(self):
        gesendet = []
        self.assertEqual(s.erinnern_lauf(kontext(FakeDb()), senden=gesendet.append), 0)
        db = FakeDb()
        db.offen = [{"id": uid(1), "slot": "wochenende", "geplant_fuer": "2026-12-03T16:00:00+00:00", "pruefung": None}]
        s.erinnern_lauf(kontext(db, dry_run=True), senden=gesendet.append)
        self.assertEqual(gesendet, [])


# ── Workflow ───────────────────────────────────────────────────────────────────────────────────────

class WorkflowTests(unittest.TestCase):
    WF = Path(__file__).resolve().parents[1] / ".github" / "workflows" / "social.yml"

    def test_kein_meta_token_und_schalter(self):
        text = self.WF.read_text(encoding="utf-8")
        code = "\n".join(z for z in text.splitlines() if not z.lstrip().startswith("#"))
        self.assertNotIn("META_TOKEN", code)
        self.assertNotIn("META_", code)
        self.assertIn("vars.SOCIAL_AKTIV == '1'", code)
        self.assertIn("ffmpeg", code)
        self.assertNotRegex(code, r"echo[^\n]*secrets\.")

    def test_aufgaben_wie_im_job(self):
        text = self.WF.read_text(encoding="utf-8")
        for a in ("vorschlaege", "reel", "aufraeumen", "erinnern", "taeglich"):
            self.assertIn(a, text)
        for slot in s.SLOTS:
            self.assertIn(slot, text)


if __name__ == "__main__":
    logging.basicConfig(level=logging.WARNING)
    unittest.main()
