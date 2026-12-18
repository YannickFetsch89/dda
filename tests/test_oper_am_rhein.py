"""Tests für den Ticket-Link der Deutschen Oper am Rhein (Plan Quellen-Ausbau 5.5.2, Schritt P1).
python -m unittest tests.test_oper_am_rhein – Fixture: Auszug aus /spielplan/ vom 24.11.2026 (eine Vorstellung mit,
eine ohne Karten-Button)."""
import unittest
from datetime import date
from pathlib import Path

from scraper.tier2 import oper_am_rhein as oper

HTML = (Path(__file__).parent / "fixtures" / "oper_am_rhein_spielplan.html").read_text(encoding="utf-8")


class TicketUrlTest(unittest.TestCase):
    def setUp(self):
        self.events = oper._events_aus_html(HTML, date(2026, 11, 24), set())

    def test_karten_button_wird_ticket_url(self):
        self.assertEqual(len(self.events), 2)
        mit = self.events[0]
        self.assertTrue(mit["ticket_url"].startswith("https://webshop.operamrhein.de/eventim.webshop/"))
        self.assertTrue(mit["quelle_url"].startswith("https://www.operamrhein.de/spielplan/"))

    def test_ohne_button_kein_ticket_url(self):
        self.assertIsNone(self.events[1]["ticket_url"])


class AdresseTest(unittest.TestCase):
    """Sonderregel 18.12.2026: nie die versteckte Adresse (immer Opernhaus), nur eigene Spielstätten."""

    def test_versteckte_adresse_wird_nicht_uebernommen(self):
        # Fixture-Vorstellungen tragen den versteckten Block mit Heinrich-Heine-Allee 16a – Ergebnis nur nach Ortsname
        for e in oper._events_aus_html(HTML, date(2026, 11, 24), set()):
            self.assertEqual(e["adresse"], oper._adresse(e["ort"]))

    def test_eigene_spielstaetten(self):
        self.assertEqual(oper._adresse("Opernhaus Düsseldorf"), oper.STANDARD_ADRESSE)
        self.assertEqual(oper._adresse("Opernhaus Düsseldorf – Foyer"), oper.STANDARD_ADRESSE)
        self.assertEqual(oper._adresse("Deutsche Oper am Rhein"), oper.STANDARD_ADRESSE)
        self.assertEqual(oper._adresse("Balletthaus Studio 1"), "Merowingerstraße 88, 40225 Düsseldorf")

    def test_fremde_orte_ohne_adresse(self):
        for ort in ("Maxhaus", "Filmkunstkino BAMBI", "Burgplatz Düsseldorf", "Theater Duisburg", "Theater Winterthur"):
            self.assertIsNone(oper._adresse(ort), ort)

    def test_stadtteil_balletthaus(self):
        from pipeline.stadtteil_mapper import stadtteil_ermitteln
        self.assertEqual(stadtteil_ermitteln("Balletthaus Studio 1", oper._adresse("Balletthaus Studio 1"), oper.QUELLE_NAME), "Bilk")
        self.assertEqual(stadtteil_ermitteln("Opernhaus Düsseldorf", oper.STANDARD_ADRESSE, oper.QUELLE_NAME), "Stadtmitte")


if __name__ == "__main__":
    unittest.main()
