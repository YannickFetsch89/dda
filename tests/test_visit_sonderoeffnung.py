"""VisitDüsseldorf: Sonderöffnungstag einer Ausstellung ist kein Termin, die Vernissage schon (Lauf 25.12.2026)."""
import json
import unittest
from datetime import date
from pathlib import Path

from scraper.tier1 import visitduesseldorf as vd

SEITEN = json.loads((Path(__file__).parent / "fixtures" / "visitduesseldorf_sonderoeffnung_2026-12-29.json")
                    .read_text(encoding="utf-8"))
HEUTE, ENDE = date(2026, 12, 29), date(2027, 4, 28)


def zeilen(teil):
    url = next(u for u in SEITEN if teil in u)
    return [(e["datum"], e.get("datum_bis"), e["uhrzeit"]) for e in vd.events_aus_cache({url: {"roh": SEITEN[url]}},
                                                                                           HEUTE, ENDE)]


class Sonderoeffnung(unittest.TestCase):
    def test_neujahr_gehoert_zur_laufzeit(self):
        # Immendorff: Regeln 11–18/11–21 Uhr, dazu einmalig 01.01. 13–18 Uhr → nur die Laufzeit
        self.assertEqual(zeilen("immendorff"), [("2026-09-25", "2027-01-10", None)])

    def test_gaul_und_gym(self):
        # Kunstpalast, gleiche Neujahrsöffnung (Befund 3); GYM hat dazu einen vergangenen Termin 05.11. 18:00 ohne Ende
        self.assertEqual(zeilen("winfred-gaul"), [("2026-10-15", "2027-02-07", None)])
        self.assertEqual(zeilen("gym."), [("2026-11-05", "2027-02-21", None)])

    def test_vernissage_bleibt_termin(self):
        # Schepp und Scheiern: Vernissage 29.01. 19–21 Uhr (endet nicht zur Schlusszeit) → eigener Termin
        self.assertEqual(zeilen("schepp"), [("2027-01-29", "2027-02-24", None), ("2027-01-29", None, "19:00")])

    def test_regel(self):
        self.assertTrue(vd._sonderoeffnung("13:00", "18:00", {"18:00", "21:00"}))
        self.assertTrue(vd._sonderoeffnung("14:00", "18:00", {"18:00"}))    # genau 4 Stunden
        self.assertFalse(vd._sonderoeffnung("16:00", "18:00", {"18:00"}))   # zu kurz (Führung bis Schluss)
        self.assertFalse(vd._sonderoeffnung("15:00", "18:00", {"18:00"}))   # Finissage 3 Stunden bis Schluss (Befund 2)
        self.assertFalse(vd._sonderoeffnung("10:00", "16:00", {"18:00"}))   # endet nicht zur Schlusszeit
        self.assertFalse(vd._sonderoeffnung("13:00", "", {"18:00"}))


if __name__ == "__main__":
    unittest.main()
