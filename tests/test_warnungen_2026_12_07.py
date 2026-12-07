"""
Fixes zu den Warnungen des Laufs vom 06.12.2026 (Plan Quellen-Ausbau Anhang C).
python -m unittest tests.test_warnungen_2026_12_07
"""
import asyncio
import logging
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

from pipeline import lauf_report

from bs4 import BeautifulSoup

from scraper.tier2 import filmmuseum
from scraper.tier2 import schloss_benrath as b

FIXTURES = Path(__file__).resolve().parent / "fixtures"


class SchlossBenrathAngebote(unittest.TestCase):
    """Die Liste zeigt nur noch einen Tag; die Seite „Angebote“ hat alle Termine als div-Teaser."""

    def setUp(self):
        self.html = (FIXTURES / "schloss_benrath_angebote_2026-12-07.html").read_text(encoding="utf-8")

    def test_div_teaser_werden_gelesen(self):
        roh = b._rohtermine(self.html)
        self.assertEqual(len(roh), 155)
        self.assertTrue(all(e["datum"] for e in roh))

    def test_im_fenster_ohne_doppelte(self):
        events = b._termine_aus_html(self.html, date(2026, 12, 7), date(2027, 12, 6))
        self.assertEqual(len(events), 98)
        schluessel = [(e["titel"], e["datum"], e["uhrzeit"]) for e in events]
        self.assertEqual(len(schluessel), len(set(schluessel)))
        self.assertIn(("Führung Schloss Klassik", "2026-12-12", "15:30"), schluessel)


class FilmmuseumBlaettern(unittest.TestCase):
    def test_weiter_link(self):
        seite = BeautifulSoup('<a href="?page=2">Weiter <span>›</span></a><a href="/x">Weiterlesen</a>', "html.parser")
        self.assertEqual(filmmuseum._naechste_seite(seite), "https://filmmuseum-duesseldorf.de/black-box-kino/kinoprogramm?page=2")

    def test_letzte_seite(self):
        self.assertIsNone(filmmuseum._naechste_seite(BeautifulSoup('<a href="?page=1">Zurück</a>', "html.parser")))


class ZweiterVersuchBeiLeererQuelle(unittest.TestCase):
    """Lauf 06.12.2026: Stahlwerk und Ratingen lieferten Status 200 ohne Inhalt; eine Stunde später wieder normal."""

    def ausfuehren(self, funktion):
        report = lauf_report.LaufReport()
        with mock.patch.object(lauf_report, "LEER_WIEDERHOLEN_S", 0):
            events = asyncio.run(report.scraper_ausfuehren("Testquelle", 2, funktion))
        return events, report.ergebnisse[0]

    def test_leer_dann_events(self):
        aufrufe = []

        def scraper():
            aufrufe.append(1)
            if len(aufrufe) == 1:
                logging.getLogger("scraper.test").warning("0 Termine bei erreichbarer Seite – Seitenstruktur geändert?")
                return []
            return [{"titel": "A", "datum": "2026-12-12"}]

        events, ergebnis = self.ausfuehren(scraper)
        self.assertEqual((len(aufrufe), len(events), ergebnis["status"]), (2, 1, "ok"))
        self.assertIsNone(ergebnis["meldung"])  # Warnung des ersten Versuchs zählt nicht mehr

    def test_zweimal_leer_bleibt_leer(self):
        aufrufe = []
        events, ergebnis = self.ausfuehren(lambda: aufrufe.append(1) or [])
        self.assertEqual((len(aufrufe), ergebnis["status"]), (2, "leer"))

    def test_saisonal_und_fehler_ohne_zweiten_versuch(self):
        for meldung, stufe, status in (("keine Vorstellungen – außerhalb der Festivalsaison", logging.INFO, "saisonal"),
                                       ("HTTP Fehler 403 beim Abrufen", logging.ERROR, "fehler")):
            aufrufe = []

            def scraper():
                aufrufe.append(1)
                logging.getLogger("scraper.test").log(stufe, meldung)
                return []

            _, ergebnis = self.ausfuehren(scraper)
            self.assertEqual((len(aufrufe), ergebnis["status"]), (1, status))

    def test_absturz_ohne_zweiten_versuch(self):
        aufrufe = []

        def scraper():
            aufrufe.append(1)
            raise RuntimeError("kaputt")

        _, ergebnis = self.ausfuehren(scraper)
        self.assertEqual((len(aufrufe), ergebnis["status"]), (1, "fehler"))


if __name__ == "__main__":
    unittest.main()
