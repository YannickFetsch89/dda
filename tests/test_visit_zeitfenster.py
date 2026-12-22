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


if __name__ == "__main__":
    unittest.main()
