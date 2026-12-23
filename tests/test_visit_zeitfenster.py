"""Titanic: Zeitfenster-Ausstellung als eine Zeile (Plan Scraper-Nachlauf 2026-12-22, Schritt 7 / E1, F1)."""
import copy
import json
import unittest
from datetime import date
from pathlib import Path

from scraper.tier1 import visitduesseldorf as vd

URL = "https://www.visitduesseldorf.de/event/titanic-eine-immersive-reise-b0fca5d857"
TITANIC = json.loads((Path(__file__).parent / "fixtures" / "visitduesseldorf_titanic_2026-12-22.json").read_text(
    encoding="utf-8"))
HEUTE, ENDE = date(2026, 12, 22), date(2027, 4, 21)


class Zeitfenster(unittest.TestCase):
    def test_titanic_ist_zeitfenster_ausstellung(self):
        self.assertFalse(vd.ist_ausstellung_mit_laufzeit(TITANIC))  # keine Öffnungsregeln
        self.assertTrue(vd.ist_zeitfenster_ausstellung(TITANIC))

    def test_eine_zeile_ohne_uhrzeit(self):
        events = vd.events_aus_cache({URL: {"roh": TITANIC}}, HEUTE, ENDE)
        self.assertEqual(len(events), 1)
        e = events[0]
        self.assertEqual((e["datum"], e["datum_bis"], e["uhrzeit"]), ("2026-12-22", "2027-04-04", None))
        self.assertEqual(e["uhrzeit_hinweis"], "Zeitfenster-Tickets")
        self.assertFalse(e["ende_offen"])

    def test_vorbei_keine_zeile(self):
        self.assertEqual(vd.events_aus_cache({URL: {"roh": TITANIC}}, date(2027, 4, 5), date(2027, 8, 1)), [])

    def test_andere_kategorie_bleibt_termine(self):
        show = copy.deepcopy(TITANIC)
        show["category"] = {"rootlineNames": ["Event", "Show"]}
        show["secondaryCategories"] = []
        self.assertFalse(vd.ist_zeitfenster_ausstellung(show))

    def test_zu_wenige_termine_oder_zu_kurz(self):
        wenige = copy.deepcopy(TITANIC)
        wenige["datesCache"] = wenige["datesCache"][:19]
        self.assertFalse(vd.ist_zeitfenster_ausstellung(wenige))
        kurz = copy.deepcopy(TITANIC)
        kurz["datesCache"] = [{**d, "date": f"2027-01-{(i % 28) + 1:02d}"} for i, d in enumerate(kurz["datesCache"][:25])]
        self.assertFalse(vd.ist_zeitfenster_ausstellung(kurz))

    def test_mit_ende_uhrzeit_nicht(self):
        mit_ende = copy.deepcopy(TITANIC)
        mit_ende["datesCache"][0]["endAt"] = "12:00:00"
        self.assertFalse(vd.ist_zeitfenster_ausstellung(mit_ende))

    def test_wanderndes_firstdate_mit_e2(self):
        # Am nächsten Lauf ist der erste Termin später – laufzeit_derselben_seite findet die gespeicherte Zeile
        from database import client
        spaeter = copy.deepcopy(TITANIC)
        spaeter["datesCache"] = [d for d in spaeter["datesCache"] if d["date"] >= "2026-12-25"]
        neu = vd.events_aus_cache({URL: {"roh": spaeter}}, date(2026, 12, 25), ENDE)[0]
        alt = {**vd.events_aus_cache({URL: {"roh": TITANIC}}, HEUTE, ENDE)[0], "id": "t", "abgelehnt": False,
               "erstellt_am": "2026-12-22T05:00:00+00:00"}
        self.assertEqual(client.laufzeit_derselben_seite([alt], neu)["id"], "t")
        self.assertEqual(client._laufzeit_seite_update(alt, neu), {})  # Beginn bleibt


class Gedaechtnis(unittest.TestCase):
    """Cursor-Prüfung Schritte 5–7, Befund 1: gegen Ende bleibt die Titanic eine Laufzeit."""

    def ende(self):
        spaet = copy.deepcopy(TITANIC)
        spaet["datesCache"] = [d for d in spaet["datesCache"] if d["date"] >= "2027-03-20"]  # 16 Termine, 15 Tage
        return spaet

    def test_erster_lauf_merkt_beginn(self):
        gedaechtnis = {}
        vd.events_aus_cache({URL: {"roh": TITANIC}}, HEUTE, ENDE, gedaechtnis)
        self.assertEqual(gedaechtnis, {URL: {"beginn": "2026-12-22"}})

    def test_ohne_gedaechtnis_am_ende_tageszeilen(self):
        self.assertFalse(vd.ist_zeitfenster_ausstellung(self.ende()))
        self.assertEqual(len(vd.events_aus_cache({URL: {"roh": self.ende()}}, date(2027, 3, 20), ENDE)), 16)

    def test_mit_gedaechtnis_bis_zum_ende_eine_zeile(self):
        gedaechtnis = {URL: {"beginn": "2026-12-22"}}
        events = vd.events_aus_cache({URL: {"roh": self.ende()}}, date(2027, 3, 20), ENDE, gedaechtnis)
        self.assertEqual([(e["datum"], e["datum_bis"], e["uhrzeit"]) for e in events],
                         [("2026-12-22", "2027-04-04", None)])
        self.assertEqual(gedaechtnis[URL]["beginn"], "2026-12-22")

    def test_gedaechtnis_nur_fuer_dieselbe_art(self):
        # Eine gemerkte Seite, die inzwischen Öffnungsregeln oder eine andere Kategorie hat, folgt den normalen Regeln
        show = self.ende()
        show["category"] = {"rootlineNames": ["Event", "Show"]}
        show["secondaryCategories"] = []
        self.assertFalse(vd.ist_zeitfenster_ausstellung(show, bekannt=True))

    def test_datei_speichern_und_laden(self):
        import tempfile
        from pathlib import Path
        from unittest import mock
        with tempfile.TemporaryDirectory() as ordner:
            datei = Path(ordner) / "zeitfenster.json"
            with mock.patch.object(vd, "GEDAECHTNIS_DATEI", datei):
                self.assertEqual(vd.gedaechtnis_laden(), {})
                vd.gedaechtnis_speichern({URL: {"beginn": "2026-12-22"}})
                self.assertEqual(vd.gedaechtnis_laden(), {URL: {"beginn": "2026-12-22"}})
                # Gültiges JSON, aber kaputte Einträge (Cursor-Nachprüfung): werden verworfen
                datei.write_text('{"a": 1, "b": {"beginn": 5}, "c": {"beginn": "gestern"}, "%s": {"beginn": "2026-12-22"}}'
                                 % URL, encoding="utf-8")
                self.assertEqual(vd.gedaechtnis_laden(), {URL: {"beginn": "2026-12-22"}})
                datei.write_text("[1, 2]", encoding="utf-8")
                self.assertEqual(vd.gedaechtnis_laden(), {})


if __name__ == "__main__":
    unittest.main()
