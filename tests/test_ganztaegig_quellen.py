"""Tests: „ganztägig“ aus den Quellen (Plan Ausstellungen D27) und Uhrzeit aus ISO-Angaben (D28).

python -m unittest tests.test_ganztaegig_quellen
"""
import unittest
from datetime import date
from unittest import mock

from database import client
from pipeline.deduplication import _events_mergen
import json
from pathlib import Path

from scraper.tier2 import craft_studio, filmmuseum, kunsthalle, kunstpalast, rsh_hochschule, stadtbuechereien
from scraper.utils.ical import termine_aus_ics
from bs4 import BeautifulSoup

from scraper.utils.jsonld_events import iso_tag, iso_uhrzeit
from scraper.utils.wp_tribe import termin_aus_tribe
from tests.test_uhrzeit_verlegt_2026_12_10 import FakeDb, sichtbar, speichern

FIXTURES = Path(__file__).parent / "fixtures"

ICS = """BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART;VALUE=DATE:20270110
DTEND;VALUE=DATE:20270111
SUMMARY:Museumsfest
END:VEVENT
BEGIN:VEVENT
DTSTART:20270112T190000
SUMMARY:Vortrag
END:VEVENT
END:VCALENDAR
"""


def neu(**extra) -> dict:
    return {"titel": "Museumsfest", "ort": "Haus", "datum": "2027-01-10", "uhrzeit": None, "kategorie": "kultur",
            "quelle_name": "Testhaus", "quelle_url": "https://haus.example/fest", "_scraper": "Testhaus", **extra}


def bestand(**extra) -> dict:
    return {**{k: v for k, v in neu().items() if k != "_scraper"}, "id": "a", "slug": "museumsfest",
            "abgelehnt": False, "redaktion_felder": None, **extra}


class QuellenTest(unittest.TestCase):
    def test_tribe_all_day(self):
        roh = {"title": "Tag der offenen Tür", "start_date": "2027-01-10 00:00:00", "all_day": True}
        self.assertTrue(termin_aus_tribe(roh)["ganztaegig"])
        roh = {"title": "Konzert", "start_date": "2027-01-10 19:30:00", "all_day": False}
        self.assertFalse(termin_aus_tribe(roh)["ganztaegig"])

    def test_ical_reines_datum_ist_ganztaegig(self):
        termine = {t["titel"]: t for t in termine_aus_ics(ICS, date(2027, 1, 1), date(2027, 1, 31))}
        self.assertTrue(termine["Museumsfest"]["ganztaegig"])
        self.assertFalse(termine["Vortrag"]["ganztaegig"])

    def test_craft_studio_all_day(self):
        # Cursor-Prüfung 21.12.: Craft Studio direkt prüfen (Auszug tests/fixtures/craft_studio_kalender.json)
        daten = json.loads((FIXTURES / "craft_studio_kalender.json").read_text(encoding="utf-8"))
        heute, ende = date(2026, 11, 25), date(2027, 3, 25)
        normal = craft_studio._termine_aus_daten(daten["slots"], daten["dienste"], heute, ende)
        self.assertFalse(any("ganztaegig" in e for e in normal))
        for antwort in daten["slots"]:
            for slot in antwort.get("timeSlots") or []:
                slot["allDay"] = True
        ganz = craft_studio._termine_aus_daten(daten["slots"], daten["dienste"], heute, ende)
        self.assertTrue(ganz)
        self.assertTrue(all(e["ganztaegig"] is True and e["uhrzeit"] is None for e in ganz))

    def test_rsh_ganztaegig_im_zeittext(self):
        html = (FIXTURES / "rsh_hochschule_liste.html").read_text(encoding="utf-8")
        normal = rsh_hochschule._termine_aus_html(html, date(2026, 11, 25), date(2027, 3, 25))
        self.assertFalse(any("ganztaegig" in e for e in normal))
        events = rsh_hochschule._termine_aus_html(html.replace("<span>19:30 Uhr</span>", "<span>ganztägig</span>"),
                                                  date(2026, 11, 25), date(2027, 3, 25))
        ganz = [e for e in events if "ganztaegig" in e]
        self.assertTrue(ganz)
        self.assertTrue(all(e["ganztaegig"] is True and e["uhrzeit"] is None for e in ganz))
        self.assertTrue(all(e["uhrzeit"] for e in events if "ganztaegig" not in e))

    def test_zusammenfuehren_behaelt_ganztaegig(self):
        merged = _events_mergen(neu(quelle_name="Rausgegangen"), neu(ganztaegig=True))
        self.assertTrue(merged["ganztaegig"])
        self.assertNotIn("ganztaegig", _events_mergen(neu(), neu(quelle_name="Rausgegangen")))


class SpeichernTest(unittest.TestCase):
    def setUp(self):
        self._da = client._GANZTAEGIG_SPALTE["da"]

    def tearDown(self):
        client._GANZTAEGIG_SPALTE["da"] = self._da

    def speichern(self, db, events, spalte=True):
        with mock.patch.object(client, "_ganztaegig_spalte_pruefen",
                               lambda _db: client._GANZTAEGIG_SPALTE.update(da=spalte)):
            return speichern(db, events)

    def test_neue_zeile_true_nur_wenn_die_quelle_es_sagt(self):
        db = FakeDb([])
        self.speichern(db, [neu(ganztaegig=True), neu(titel="Vortrag", ganztaegig=False)])
        zeilen = {z["titel"]: z for z in sichtbar(db)}
        self.assertIs(zeilen["Museumsfest"]["ganztaegig"], True)
        self.assertNotIn("ganztaegig", zeilen["Vortrag"])  # bleibt „automatisch“ (null)

    def test_ohne_spalte_nicht_mitschicken(self):
        db = FakeDb([])
        self.speichern(db, [neu(ganztaegig=True)], spalte=False)
        self.assertNotIn("ganztaegig", sichtbar(db)[0])

    def test_bestehende_zeile_automatisch_wird_true(self):
        db = FakeDb([bestand(ganztaegig=None)])
        self.speichern(db, [neu(ganztaegig=True)])
        self.assertEqual(len(sichtbar(db)), 1)
        self.assertIs(sichtbar(db)[0]["ganztaegig"], True)

    def test_wahl_der_redaktion_bleibt(self):
        for zeile in (bestand(ganztaegig=False), bestand(ganztaegig=None, redaktion_felder=["ganztaegig"])):
            db = FakeDb([zeile])
            self.speichern(db, [neu(ganztaegig=True)])
            self.assertIs(sichtbar(db)[0]["ganztaegig"], zeile["ganztaegig"])

    def test_update_regel(self):
        self.assertEqual(client._ganztaegig_update({"ganztaegig": None}, {"ganztaegig": True}), {"ganztaegig": True})
        self.assertEqual(client._ganztaegig_update({}, {"ganztaegig": True}), {})  # Spalte nicht geladen
        self.assertEqual(client._ganztaegig_update({"ganztaegig": None}, {}), {})


class IsoUhrzeitTest(unittest.TestCase):
    def test_iso_angaben(self):
        self.assertEqual(iso_uhrzeit("2026-12-19T19:30"), "19:30")
        self.assertEqual(iso_uhrzeit("2026-12-19T18:30:00Z"), "19:30")  # UTC → Ortszeit (Winter)
        self.assertIsNone(iso_uhrzeit("2026-12-19"))
        self.assertIsNone(iso_uhrzeit("Sa., 19.12.2026, 19.30 Uhr"))

    def test_kunstpalast_behaelt_laufende_ausstellung(self):
        # Prüfung 21.12.: Kunstpalast wie die anderen JSON-LD-Häuser (Plan 4.1), damit Wiedereinschalten genügt
        html = ('<script type="application/ld+json">{"@type": "ExhibitionEvent", "name": "Schau", '
                '"startDate": "2026-10-01", "endDate": "2027-02-01"}</script>')
        events = kunstpalast._events_aus_json_ld(BeautifulSoup(html, "html.parser"), date(2026, 12, 21))
        self.assertEqual([(e["datum"], e["datum_bis"], e["uhrzeit"]) for e in events], [("2026-10-01", "2027-02-01", None)])

    def test_haeuser(self):
        for haus in (kunsthalle, filmmuseum, stadtbuechereien, kunstpalast):
            self.assertEqual(haus._uhrzeit_parsen("2026-12-19T19:30:00+01:00"), "19:30", haus.__name__)
            self.assertEqual(haus._uhrzeit_parsen("Mo., 09.11.2026, 19.30 Uhr"), "19:30", haus.__name__)
            self.assertIsNone(haus._uhrzeit_parsen("2026-12-19"), haus.__name__)

    def test_tag_mit_zeitzone_ueber_mitternacht(self):
        # Cursor-Befund 47: Tag und Uhrzeit werden zusammen umgerechnet
        self.assertEqual((iso_tag("2026-12-19T23:30:00Z"), iso_uhrzeit("2026-12-19T23:30:00Z")), ("2026-12-20", "00:30"))
        self.assertEqual(iso_tag("2026-12-19"), "2026-12-19")
        self.assertIsNone(iso_tag("Sa., 19.12.2026"))
        html = ('<script type="application/ld+json">{"@type": "Event", "name": "Nachtführung", '
                '"startDate": "2026-12-19T23:30:00Z"}</script>')
        for haus in (kunsthalle, filmmuseum, stadtbuechereien, kunstpalast):
            events = haus._events_aus_json_ld(BeautifulSoup(html, "html.parser"), date(2026, 12, 18))
            self.assertEqual([(e["datum"], e["uhrzeit"]) for e in events], [("2026-12-20", "00:30")], haus.__name__)


if __name__ == "__main__":
    unittest.main()
