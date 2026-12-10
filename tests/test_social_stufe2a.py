"""Tests für den Social-Job, Stufe 2a (docs/plan-social-stufe2a-2026-12-02.md, Schritt 4) – ohne Netz und ohne Modell.
python -m unittest tests.test_social_stufe2a
"""
import json
import re
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from pipeline import social as s
from tests.test_social import FakeDb, FakeKi, JETZT, ev, kontext, uid

WURZEL = Path(__file__).resolve().parent.parent
GEMEINSAM = json.loads((WURZEL / "web" / "tests" / "fixtures" / "social-gemeinsam.json").read_text(encoding="utf-8"))

WOCHENPLAN_2A = [
    {"slot": "story-heute", "typ": "story", "wochentage": [1, 2, 3, 4, 5, 6, 7], "zeit": "08:30"},
    {"slot": "tipp-woche", "typ": "feed", "wochentage": [2], "zeit": "18:00"},
    {"slot": "mitte-woche", "typ": "auto", "wochentage": [3], "zeit": "18:00"},
    {"slot": "wochenende", "typ": "karussell", "wochentage": [4], "zeit": "17:00"},
    {"slot": "reel-wochenende", "typ": "reel", "wochentage": [5], "zeit": "12:00"},
    {"slot": "story-abend", "typ": "story", "wochentage": [5, 6], "zeit": "17:00"},
    {"slot": "story-stadtteil", "typ": "story", "wochentage": [6], "zeit": "10:00"},
]


class Antwort:
    def __init__(self, daten):
        self.status_code = 200
        self._daten = daten

    def json(self):
        return self._daten


class SerienRoute:
    """Attrappe der Auswahl-Route mit Serien (F2): je Slot eine Antwort."""

    def __init__(self, je_slot: dict[str, dict]):
        self.je_slot = je_slot
        self.aufrufe: list[dict] = []

    def __call__(self, url, json=None, headers=None, timeout=None):
        self.aufrufe.append(json)
        a = self.je_slot.get(json["slot"], {"entfaellt": True, "events": []})
        return Antwort({"slot": json["slot"], "datum": json["datum"], "geprueft": 3, "ersatz": [], "entfaellt": False, **a})


def termin(slot: str, tag: date, zeit="18:00", typ=None) -> s.Termin:
    return s.Termin(slot, typ or s.SLOT_TYP[slot], tag, s.zeitpunkt(tag, zeit))


ZAHLEN = {"gesamt": 247, "von": "2026-12-04", "bis": "2026-12-06",
          "balken": [{"kategorie": "musik", "anzahl": 58}, {"kategorie": "kultur", "anzahl": 44}]}


class GemeinsameFaelle(unittest.TestCase):
    """Gleiche Fälle wie web/tests/social-serien.test.ts (F20)."""

    def test_wochenwechsel(self):
        for f in GEMEINSAM["wochenIndex"]:
            self.assertEqual(s.wochen_index(date.fromisoformat(f["datum"])), f["index"], f["datum"])

    def test_post_events(self):
        for f in GEMEINSAM["postEvents"]:
            self.assertEqual(s.post_events(f["folien"]), f["erwartet"], f["name"])


class SlotListen(unittest.TestCase):
    """F6: dieselben Slots in SQL, auswahl.ts, Admin-Texten, Job und Workflow."""

    def test_alle_listen_gleich(self):
        sql = (WURZEL / "database" / "social_stufe2a_2026-12-07.sql").read_text(encoding="utf-8")
        im_sql = sorted(re.findall(r"'([a-z-]+)'", re.search(r"ADD CONSTRAINT social_posts_slot_check CHECK \(slot IN \(([^)]*)\)\)", sql).group(1)))
        ts = (WURZEL / "web" / "lib" / "social" / "auswahl.ts").read_text(encoding="utf-8")
        im_ts = sorted(re.findall(r'"([a-z-]+)"', re.search(r"export const SLOTS = \[([^\]]*)\]", ts).group(1)))
        admin = (WURZEL / "web" / "lib" / "admin" / "social.ts").read_text(encoding="utf-8")
        block = re.search(r"export const SLOT_TEXT[^{]*\{(.*?)\n\};", admin, re.S).group(1)
        im_admin = sorted(re.findall(r'^\s*"?([a-z-]+)"?:', block, re.M))
        wf = (WURZEL / ".github" / "workflows" / "social.yml").read_text(encoding="utf-8")
        im_wf = sorted(re.search(r'case "\$SLOT" in ([a-z|-]+)\)', wf).group(1).split("|"))
        for name, liste in (("SQL", im_sql), ("auswahl.ts", im_ts), ("Admin", im_admin), ("Workflow", im_wf),
                            ("SLOT_TEXT", sorted(s.SLOT_TEXT)), ("SLOT_REIHE", sorted(s.SLOT_REIHE)), ("SLOT_TYP", sorted(s.SLOT_TYP))):
            self.assertEqual(sorted(s.SLOTS), liste, name)

    def test_neu_aufbauen_nur_bei_true(self):
        wf = (WURZEL / ".github" / "workflows" / "social.yml").read_text(encoding="utf-8")
        self.assertIn('[ "$NEU_AUFBAUEN" = "true" ]', wf)
        self.assertIn("default: false", wf.split("neu_aufbauen:")[1][:300])


class FolienJeSerie(unittest.TestCase):
    def test_geheimtipp_vollbild(self):
        f = s.folien_bauen(termin("tipp-woche", date(2026, 12, 8)), [ev(1)], {"folienplan": ["event:vollbild"]})
        self.assertEqual(len(f), 1)
        self.assertEqual((f[0]["art"], f[0]["layout"], f[0]["aufhaenger"], f[0]["titel"]), ("event", "vollbild", None, "Event 1"))

    def test_gratis_collage_hoechstens_drei_bilder(self):
        evs = [ev(i, gratis=True, preis="kostenlos") for i in range(1, 6)]
        f = s.folien_bauen(termin("wochenende", date(2026, 12, 3), "17:00"), evs, {"folienplan": ["collage", "event*", "schluss"]})
        self.assertEqual([x["art"] for x in f], ["collage", *["event"] * 5, "schluss"])
        self.assertEqual([b["event_id"] for b in f[0]["bilder"]], [uid(1), uid(2), uid(3)])
        self.assertEqual(s.post_events(f), [uid(i) for i in range(1, 6)])

    def test_liste_titel_fest(self):
        evs = [ev(1, preis="5 €"), ev(2, gratis=True, preis="kostenlos"), ev(3, preis="8 €")]
        t = s.replace(termin("mitte-woche", date(2026, 12, 2)), serie="unter10")
        f = s.folien_bauen(t, evs, {"folienplan": ["liste", "event*", "schluss"]})
        self.assertEqual((f[0]["titel"], f[0]["unter"], len(f[0]["punkte"])), ("Unter 10 €", None, 3))
        alle_gratis = s.folien_bauen(t, [ev(i, gratis=True, preis="kostenlos") for i in (1, 2, 3)], {"folienplan": ["liste", "event*", "schluss"]})
        self.assertEqual(alle_gratis[0]["titel"], "Gratis am Wochenende")

    def test_zeitleiste_kopf_ist_schritt(self):
        evs = [ev(1), ev(2), ev(3)]
        f = s.folien_bauen(termin("story-stadtteil", date(2026, 12, 5), "10:00"), evs,
                           {"folienplan": ["zeitleiste", "event*", "schluss"], "stadtteil": "Flingern"})
        self.assertEqual((f[0]["ort_name"], f[0]["kopf_event_id"]), ("Flingern", uid(1)))
        self.assertIn(f[0]["kopf_event_id"], [x["event_id"] for x in f[0]["schritte"]])

    def test_zahl_mit_beispielen_ohne_bild(self):
        beispiele = [{**ev(1), "bild": None}, {**ev(2), "bild": None}]
        f = s.folien_bauen(termin("mitte-woche", date(2026, 12, 2)), beispiele, {"folienplan": ["zahl"], "zahlen": ZAHLEN})
        self.assertEqual((f[0]["art"], f[0]["zahl"], len(f[0]["balken"])), ("zahl", 247, 2))
        self.assertEqual(s.post_events(f), [uid(1), uid(2)])

    def test_story_heute_titel_nach_wochentag(self):
        for plan, art in ((["plakat", "event*", "schluss"], "plakat"), (["papier", "event*", "schluss"], "papier")):
            f = s.folien_bauen(termin("story-heute", date(2026, 12, 8), "08:30"), [ev(1)], {"folienplan": plan})
            self.assertEqual(f[0]["art"], art)

    def test_alte_antwort_ohne_folienplan_wie_stufe_1(self):
        f = s.folien_bauen(termin("tipp-woche", date(2026, 12, 8)), [ev(1)], {})
        self.assertEqual((f[0]["art"], f[0]["kicker"], "layout" in f[0]), ("event", "Tipp der Woche", False))


class Rotation(unittest.TestCase):
    def k_mit(self, vorgaenger: dict) -> s.Kontext:
        db = FakeDb()
        db.posts[(vorgaenger["slot"], vorgaenger["tag"])] = {"id": uid(800), "status": "vorschlag", **vorgaenger}
        return kontext(db=db)

    def test_gleiches_layout_bekommt_ersatz(self):
        alt = {"slot": "tipp-woche", "typ": "feed", "serie": "geheimtipp", "tag": "2026-12-01",
               "geplant_fuer": "2026-12-01T17:00:00+00:00", "folien": [{"art": "event", "layout": "vollbild"}]}
        k = self.k_mit(alt)
        t = s.replace(termin("tipp-woche", date(2026, 12, 8)), serie="geheimtipp")
        f = s.folien_bauen(t, [ev(1)], {"folienplan": ["event:vollbild"]})
        neu, ersatz = s.rotation_anwenden(k, t, f, [ev(1)])
        self.assertTrue(ersatz)
        self.assertEqual(neu[0]["layout"], "standard")

    def test_andere_farbwelt_ist_keine_wiederholung(self):
        alt = {"slot": "wochenende", "typ": "karussell", "serie": "klassisch", "tag": "2026-12-03",
               "geplant_fuer": "2026-12-03T16:00:00+00:00", "folien": [{"art": "titel"}]}
        k = self.k_mit(alt)
        t = s.replace(termin("wochenvorschau", date(2026, 12, 7)), serie="magazin")
        f = s.folien_bauen(t, [ev(1), ev(2)], {"folienplan": ["titel", "event*", "schluss"]})
        self.assertEqual(s.rotation_anwenden(k, t, f, [ev(1), ev(2)]), (f, False))

    def test_r4_liste_und_r6_zahl_ersatz(self):
        t4 = s.replace(termin("mitte-woche", date(2026, 12, 16)), serie="unter10")
        evs = [ev(1, preis="5 €"), ev(2, preis="5 €"), ev(3, preis="5 €")]
        f4 = s.folien_bauen(t4, evs, {"folienplan": ["liste", "event*", "schluss"]})
        e4 = s.ersatz_layout(t4, f4, evs)
        self.assertEqual([x["art"] for x in e4[:2]], ["titel", "liste"])
        t6 = s.replace(termin("mitte-woche", date(2026, 12, 9)), serie="zahlen", typ="feed")
        f6 = s.folien_bauen(t6, [], {"folienplan": ["zahl"], "zahlen": ZAHLEN})
        e6 = s.ersatz_layout(t6, f6, [])
        self.assertEqual((e6[0]["art"], e6[0]["zeilen"][0]), ("plakat", "247 Events"))

    def test_vorgaenger_aus_diesem_lauf_und_gleichstand_nach_slot_reihe(self):
        k = kontext(db=FakeDb())
        mo = s.Termin("wochenvorschau", "karussell", date(2026, 12, 7), s.zeitpunkt(date(2026, 12, 7), "18:00"), serie="magazin")
        s._merken(k, mo, [{"art": "titel"}], "vorschlag")
        gleichzeitig = s.Termin("monats-tipps", "karussell", date(2026, 12, 7), s.zeitpunkt(date(2026, 12, 7), "18:00"), serie="magazin")
        self.assertEqual(s.vorgaenger(k, gleichzeitig)["slot"], "wochenvorschau")
        self.assertIsNone(s.vorgaenger(k, mo))


class Aufhaenger(unittest.TestCase):
    def test_platz_je_serie(self):
        t1 = s.replace(termin("tipp-woche", date(2026, 12, 8)), serie="geheimtipp")
        f1 = s.folien_bauen(t1, [ev(1)], {"folienplan": ["event:vollbild"]})
        s.aufhaenger_setzen(t1, f1, "Weihnachtsmarkt zwischen alten Industriehallen?")
        self.assertEqual((f1[0]["aufhaenger"], f1[0]["titel"]), ("Weihnachtsmarkt zwischen alten Industriehallen?", "Event 1"))
        t4 = s.replace(termin("mitte-woche", date(2026, 12, 2)), serie="unter10")
        f4 = s.folien_bauen(t4, [ev(1), ev(2), ev(3)], {"folienplan": ["liste", "event*", "schluss"]})
        s.aufhaenger_setzen(t4, f4, "Drei Tipps für kleines Geld")
        self.assertEqual((f4[0]["titel"], f4[0]["unter"]), ("Unter 10 €", "Drei Tipps für kleines Geld"))

    def test_pruefung(self):
        t4 = s.replace(termin("mitte-woche", date(2026, 12, 2)), serie="unter10")
        evs = [ev(1, gratis=True, preis="kostenlos"), ev(2, preis="5 €")]
        p = s.pruefen(t4, evs, "Text", "Text", [], "Alles gratis am Wochenende")
        self.assertTrue(any("gratis" in m for m in p["meldungen"]))
        p = s.pruefen(t4, evs, "Text", "Text", [], "x" * 61)
        self.assertTrue(any("Aufhänger länger" in m for m in p["meldungen"]))
        p = s.pruefen(t4, evs, "Text", "Text", [], "Am 24.12. kostet das nichts")
        self.assertEqual(p["ergebnis"], "rot")


class Vergleich(unittest.TestCase):
    def test_zahl_neu_ist_bild_beispiel_neu_ist_text(self):
        t = s.replace(termin("mitte-woche", date(2026, 12, 9)), serie="zahlen", typ="feed")
        bsp = [{**ev(1), "bild": None}]
        alt = s.folien_bauen(t, bsp, {"folienplan": ["zahl"], "zahlen": ZAHLEN})
        mehr = s.folien_bauen(t, bsp, {"folienplan": ["zahl"], "zahlen": {**ZAHLEN, "gesamt": 260}})
        self.assertEqual(s.folien_aenderung(alt, mehr), "bild")
        andere_zeit = s.folien_bauen(t, [{**ev(1), "bild": None, "uhrzeit": "21:00:00"}], {"folienplan": ["zahl"], "zahlen": ZAHLEN})
        self.assertEqual(s.folien_aenderung(alt, andere_zeit), "text")
        self.assertEqual(s.folien_aenderung(alt, alt), "keine")
        # Unterzeile der Zahl gehört zu den Grafikfeldern (F22, Cursor-Prüfung 2a)
        andere_unter = [{**alt[0], "unter": "Events in Düsseldorf · anders"}]
        self.assertEqual(s.folien_aenderung(alt, andere_unter), "bild")

    def test_preis_in_liste_ist_text_layout_ist_bild(self):
        t = s.replace(termin("mitte-woche", date(2026, 12, 16)), serie="unter10")
        evs = [ev(1, preis="0 €", gratis=True), ev(2, preis="5 €"), ev(3, preis="5 €")]
        alt = s.folien_bauen(t, evs, {"folienplan": ["liste", "event*", "schluss"]})
        teurer = s.folien_bauen(t, [ev(1, preis="9 €"), *evs[1:]], {"folienplan": ["liste", "event*", "schluss"]})
        self.assertEqual(s.folien_aenderung(alt, teurer), "text")
        self.assertEqual(s.folien_aenderung(alt, s.ersatz_layout(t, alt, evs)), "bild")

    def test_collage_und_event_folie_kein_fehlalarm(self):
        t = s.replace(termin("wochenende", date(2026, 12, 3), "17:00"), serie="gratis")
        evs = [ev(i, gratis=True, preis="kostenlos") for i in (1, 2, 3, 4)]
        f = s.folien_bauen(t, evs, {"folienplan": ["collage", "event*", "schluss"]})
        self.assertEqual(s.folien_aenderung(f, s.folien_bauen(t, evs, {"folienplan": ["collage", "event*", "schluss"]})), "keine")

    def test_bild_uebernimmt_modelltexte(self):
        t = s.replace(termin("tipp-woche", date(2026, 12, 8)), serie="geheimtipp")
        alt = s.folien_bauen(t, [ev(1)], {"folienplan": ["event:vollbild"]})
        alt[0].update(aufhaenger="Frage?", warum="Weil.")
        neu = s.folien_bauen(t, [{**ev(1), "bild": {**ev(1)["bild"], "original": "https://haus.de/neu.jpg"}}], {"folienplan": ["event:vollbild"]})
        self.assertEqual(s.folien_aenderung(alt, neu), "bild")
        s.modelltexte_uebernehmen(alt, neu)
        self.assertEqual((neu[0]["aufhaenger"], neu[0]["warum"]), ("Frage?", "Weil."))


class Laeufe(unittest.TestCase):
    def db(self, story_auto=True) -> FakeDb:
        db = FakeDb(story_auto=story_auto)
        db.einst["wochenplan"] = WOCHENPLAN_2A
        return db

    def test_r6_vorschlag_und_tägliche_neuzaehlung_ohne_modell(self):
        db = self.db()
        bsp = [{**ev(1), "bild": None}, {**ev(2), "bild": None}]
        antwort = {"serie": "zahlen", "typ": "feed", "folienplan": ["zahl"], "events": bsp, "zahlen": ZAHLEN, "rueckfall": None}
        ki = FakeKi({"caption_ig": "247 Events am Wochenende, zum Beispiel Event 1 und Event 2.",
                     "caption_fb": "247 Events am Wochenende, zum Beispiel Event 1 und Event 2.", "warum": [], "aufhaenger": ""})
        k = kontext(db=db, route=SerienRoute({"mitte-woche": antwort}), ki=ki)
        t = termin("mitte-woche", date(2026, 12, 9))
        self.assertEqual(s.vorschlag_erstellen(k, t, db.einst), "angelegt")
        p = db.posts[("mitte-woche", "2026-12-09")]
        self.assertEqual((p["typ"], p["serie"], p["event_ids"], p["folien"][0]["art"]), ("feed", "zahlen", [uid(1), uid(2)], "zahl"))
        self.assertEqual(p["pruefung"]["ergebnis"], "gruen", p["pruefung"])
        # Am nächsten Tag mehr Events: Folie neu, Text bleibt, kein Modellaufruf (F16, F22)
        k2 = kontext(db=db, route=SerienRoute({"mitte-woche": {**antwort, "zahlen": {**ZAHLEN, "gesamt": 262}}}), ki=FakeKi())
        self.assertEqual(s.vorschlag_erstellen(k2, t, db.einst), "aufgefrischt")
        self.assertEqual((p["folien"][0]["zahl"], len(k2.ki.aufrufe)), (262, 0))
        self.assertIn("247 Events", p["caption_ig"])

    def test_route_entscheidet_typ_r4_faellt_auf_r6(self):
        db = self.db()
        route = SerienRoute({"mitte-woche": {"serie": "zahlen", "typ": "feed", "folienplan": ["zahl"], "events": [],
                                              "zahlen": ZAHLEN, "rueckfall": "unter10→zahlen"}})
        k = kontext(db=db, route=route, ki=FakeKi({"caption_ig": "247 Events.", "caption_fb": "247 Events.", "warum": [], "aufhaenger": ""}))
        self.assertEqual(s.vorschlag_erstellen(k, termin("mitte-woche", date(2026, 12, 16)), db.einst), "angelegt")
        p = db.posts[("mitte-woche", "2026-12-16")]
        self.assertEqual((p["typ"], p["serie"], p["event_ids"], p["pruefung"]["rueckfall"]), ("feed", "zahlen", [], "unter10→zahlen"))

    def test_last_minute_nie_automatisch_freigegeben(self):
        db = self.db(story_auto=True)
        route = SerienRoute({"story-abend": {"serie": "lastminute", "typ": "story", "folienplan": ["plakat", "event*", "schluss"],
                                              "events": [ev(1), ev(2)]}})
        k = kontext(db=db, route=route)
        self.assertEqual(s.vorschlag_erstellen(k, termin("story-abend", date(2026, 12, 4), "17:00"), db.einst), "angelegt")
        p = db.posts[("story-abend", "2026-12-04")]
        self.assertEqual((p["status"], p["folien"][0]["art"], len(k.ki.aufrufe)), ("vorschlag", "plakat", 0))
        # Wortlaut der Titelfolie (Auftraggeber 10.12.2026)
        self.assertEqual((p["folien"][0]["zeilen"], p["folien"][0]["hell_ab"], p["folien"][0]["unter"]),
                         (["Heute", "Abend", "noch", "nichts", "vor?"], 2, "2 Tipps, falls du heute noch raus willst."))

    def test_geheimtipp_mit_aufhaenger(self):
        db = self.db()
        route = SerienRoute({"tipp-woche": {"serie": "geheimtipp", "typ": "feed", "folienplan": ["event:vollbild"], "events": [ev(1)]}})
        ki = FakeKi({"caption_ig": "Event 1 im Ort 1.", "caption_fb": "Event 1 im Ort 1.",
                     "warum": [{"event_id": uid(1), "text": "Weil."}], "aufhaenger": "Konzert im alten Hallenbad?"})
        k = kontext(db=db, route=route, ki=ki)
        s.vorschlag_erstellen(k, termin("tipp-woche", date(2026, 12, 8)), db.einst)
        f = db.posts[("tipp-woche", "2026-12-08")]["folien"][0]
        self.assertEqual((f["layout"], f["aufhaenger"], f["titel"]), ("vollbild", "Konzert im alten Hallenbad?", "Event 1"))
        self.assertIn("Geheimtipp", ki.aufrufe[0][0])

    def test_neu_aufbauen_erzeugt_unbearbeitete_neu_bearbeitete_bleiben(self):
        db = self.db()
        route = SerienRoute({"tipp-woche": {"serie": "geheimtipp", "typ": "feed", "folienplan": ["event:vollbild"], "events": [ev(1)]}})
        k = kontext(db=db, route=route, jetzt=JETZT)
        s.vorschlaege_lauf(k, slot="tipp-woche")
        k2 = kontext(db=db, route=route, ki=FakeKi(), jetzt=JETZT)
        s.vorschlaege_lauf(k2, slot="tipp-woche")
        self.assertEqual(len(k2.ki.aufrufe), 0)  # gleiche Events → kein neuer Text
        k3 = kontext(db=db, route=route, ki=FakeKi(), jetzt=JETZT)
        s.vorschlaege_lauf(k3, slot="tipp-woche", neu_aufbauen=True)
        self.assertEqual(len(k3.ki.aufrufe), 1)
        db.posts[("tipp-woche", "2026-12-01")]["bearbeitet_am"] = "2026-11-30T10:00:00Z"
        k4 = kontext(db=db, route=route, ki=FakeKi(), jetzt=JETZT)
        self.assertEqual(s.vorschlaege_lauf(k4, slot="tipp-woche", neu_aufbauen=True), {"gesperrt": 1})
        self.assertEqual(len(k4.ki.aufrufe), 0)

    def test_zeitliche_reihenfolge_im_lauf(self):
        db = self.db()
        route = SerienRoute({
            "tipp-woche": {"serie": "geheimtipp", "typ": "feed", "folienplan": ["event:vollbild"], "events": [ev(1)]},
            "mitte-woche": {"serie": "unter10", "typ": "karussell", "folienplan": ["liste", "event*", "schluss"],
                            "events": [ev(2, preis="5 €"), ev(3, preis="5 €"), ev(4, preis="5 €")]},
        })
        k = kontext(db=db, route=route, dry_run=True, jetzt=JETZT)
        s.vorschlaege_lauf(k)
        reihen = [a["slot"] for a in route.aufrufe]
        self.assertLess(reihen.index("tipp-woche"), reihen.index("mitte-woche"))
        self.assertIn(("mitte-woche", "2026-12-02"), k.angelegt)


if __name__ == "__main__":
    unittest.main()
