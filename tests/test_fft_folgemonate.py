"""FFT: Folgemonate laden (Plan Scraper-Nachlauf 2026-12-22, Schritt 1 / E6)."""
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

from bs4 import BeautifulSoup

from scraper.tier2 import fft_duesseldorf as fft

FIXTURES = Path(__file__).parent / "fixtures"


def lesen(name: str) -> str:
    return (FIXTURES / name).read_text(encoding="utf-8", errors="replace")


class FesterTag(date):
    @classmethod
    def today(cls):
        return cls(2026, 12, 22)


class Folgemonate(unittest.TestCase):
    def test_monate_bis_fensterende(self):
        self.assertEqual(fft.folgemonate(date(2026, 12, 22), date(2027, 4, 21)),
                         ["2027-01-01", "2027-02-01", "2027-03-01", "2027-04-01"])
        self.assertEqual(fft.folgemonate(date(2026, 12, 22), date(2026, 12, 31)), [])

    def test_monats_url(self):
        self.assertEqual(fft.monats_url("2027-01-01"),
                         "https://www.fft-duesseldorf.de/spielplan/?date=2027-01-01&kategorie=")

    def test_januar_datum_aus_anker(self):
        events = fft._events_aus_html(BeautifulSoup(lesen("fft_spielplan_2027-01.html"), "html.parser"),
                                      date(2026, 12, 22))
        self.assertGreater(len(events), 10)
        self.assertTrue(all(e["datum"].startswith("2027-01") for e in events))
        self.assertEqual(min(e["datum"] for e in events), "2027-01-06")


class ScrapeMitFolgemonaten(unittest.TestCase):
    def test_dezember_leer_januar_kommt(self):
        seiten = {fft.PROGRAMM_URL: lesen("fft_spielplan_2026-12-22.html"),
                  fft.monats_url("2027-01-01"): lesen("fft_spielplan_2027-01.html")}
        abgerufen = []

        def abrufen(url, logger=None, wartezeit=2.0):
            abgerufen.append(url)
            return seiten.get(url, "<html><body></body></html>")

        with mock.patch.object(fft, "date", FesterTag), mock.patch.object(fft, "seite_abrufen", abrufen), \
                mock.patch.object(fft, "vorschau_ende", lambda name, heute: date(2027, 2, 28)):
            events = fft.scrape()
        self.assertEqual(abgerufen, [fft.PROGRAMM_URL, fft.monats_url("2027-01-01"), fft.monats_url("2027-02-01")])
        self.assertGreater(len(events), 10)
        self.assertTrue(all("2026-12-22" <= e["datum"] <= "2027-02-28" for e in events))
        schluessel = [(e["quelle_url"], e["datum"], e["uhrzeit"]) for e in events]
        self.assertEqual(len(schluessel), len(set(schluessel)))

    def test_startseite_fehlt_folgemonate_trotzdem(self):
        # Cursor-Prüfung Schritte 1–4, Befund 1
        def abrufen(url, logger=None, wartezeit=2.0):
            return lesen("fft_spielplan_2027-01.html") if url == fft.monats_url("2027-01-01") else None

        with mock.patch.object(fft, "date", FesterTag), mock.patch.object(fft, "seite_abrufen", abrufen), \
                mock.patch.object(fft, "vorschau_ende", lambda name, heute: date(2027, 1, 31)):
            events = fft.scrape()
        self.assertGreater(len(events), 10)
        self.assertTrue(all(e["datum"].startswith("2027-01") for e in events))


if __name__ == "__main__":
    unittest.main()
