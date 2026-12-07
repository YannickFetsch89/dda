"""
Fixes zu den Warnungen des Laufs vom 30.11.2026 (Plan Quellen-Ausbau Anhang C):
FFT-Spielplan mit Tagesüberschriften, STARTPLATZ-Karten, zweiter Speicherversuch bei abgerissener Verbindung.
python -m unittest tests.test_warnungen_2026_12_01
"""
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

from bs4 import BeautifulSoup

from database import client
from scraper.tier2 import fft_duesseldorf, startplatz

FIXTURES = Path(__file__).resolve().parent / "fixtures"


def suppe(name: str) -> BeautifulSoup:
    return BeautifulSoup((FIXTURES / name).read_text(encoding="utf-8"), "html.parser")


class FftTagesbloecke(unittest.TestCase):
    def setUp(self):
        self.events = fft_duesseldorf._events_aus_html(suppe("fft_spielplan_2026-12-01.html"), date(2026, 12, 1))

    def test_jeder_termin_hat_sein_datum(self):
        self.assertEqual(len(self.events), 20)
        self.assertGreater(len({e["datum"] for e in self.events}), 10)  # vorher: alle am Lauftag
        erster = self.events[0]
        self.assertEqual((erster["datum"], erster["uhrzeit"]), ("2026-12-02", "19:00"))

    def test_titel_mit_trenner_und_buehne(self):
        titel = {e["titel"] for e in self.events}
        self.assertIn("Der König liest, das Volk soll lauschen – Ralf König", titel)
        self.assertIn("Frauen, die die Insel tragen – Cooperativa Maura Morales", titel)
        self.assertFalse(any("ZhukovWe" in t for t in titel))
        self.assertEqual(self.events[0]["ort"], "FFT Düsseldorf – Foyer")

    def test_mehrere_vorstellungen_bleiben_getrennt(self):
        frauen = [e["datum"] for e in self.events if e["titel"].startswith("Frauen, die die Insel")]
        self.assertEqual(frauen, ["2026-12-04", "2026-12-05", "2026-12-06"])

    def test_jahreswechsel(self):
        self.assertEqual(fft_duesseldorf._tagesdatum("Sa 09.01.", date(2026, 12, 20)), "2027-01-09")
        self.assertEqual(fft_duesseldorf._tagesdatum("Mi 02.12.", date(2026, 12, 1)), "2026-12-02")


class StartplatzKarten(unittest.TestCase):
    def test_nur_duesseldorfer_termine(self):
        events = startplatz._events_aus_karten(suppe("startplatz_events_2026-12-01.html"), date(2026, 12, 1))
        self.assertEqual([(e["datum"], e["uhrzeit"], e["titel"]) for e in events], [
            ("2026-12-03", "09:30", "START-UP Breakfast"),
            ("2026-12-10", "17:00", "Afterwork am STARTPLATZ"),
            ("2026-12-11", "15:00", "AI Friday Düsseldorf: KI-Community & Networking"),
        ])
        self.assertTrue(all(e["preis"] == "kostenlos" for e in events))
        self.assertTrue(all(e["quelle_url"].startswith("https://www.startplatz.de/") for e in events))

    def test_vergangene_fallen_weg(self):
        events = startplatz._events_aus_karten(suppe("startplatz_events_2026-12-01.html"), date(2026, 12, 11))
        self.assertEqual([e["titel"] for e in events], ["AI Friday Düsseldorf: KI-Community & Networking"])


class ZweiterSpeicherversuch(unittest.TestCase):
    def test_erkennt_abgerissene_verbindung(self):
        self.assertTrue(client._verbindung_abgerissen(Exception("<ConnectionTerminated error_code:0, last_stream_id:19999>")))
        self.assertFalse(client._verbindung_abgerissen(ValueError("duplicate key value violates unique constraint")))

    def test_speichert_beim_zweiten_versuch(self):
        db = mock.MagicMock()
        tabelle = db.table.return_value
        for name in ("select", "eq", "like", "or_", "limit", "order", "gte"):
            getattr(tabelle, name).return_value = tabelle
        leer = mock.Mock(data=[])
        aufrufe = {"n": 0}

        def ausfuehren():
            aufrufe["n"] += 1
            if aufrufe["n"] == 1:
                raise Exception("<ConnectionTerminated error_code:0, last_stream_id:19999>")
            return leer

        tabelle.execute.side_effect = ausfuehren
        tabelle.insert.return_value.execute.return_value = mock.Mock(data=[{"id": "neu"}])
        event = {"titel": "Konzert", "datum": "2026-12-05", "ort": "zakk", "uhrzeit": "20:00", "kategorie": "musik",
                 "quelle_name": "zakk", "quelle_url": "https://zakk.de/event-detail?event=1"}
        with mock.patch.object(client, "get_supabase_client", return_value=db), \
                mock.patch.object(client.time, "sleep"), \
                mock.patch.object(client, "_tagesbestand", return_value=[]):
            ergebnis = client.events_speichern([event])
        self.assertEqual(ergebnis.get("fehler", 0), 0, ergebnis)
        self.assertEqual(ergebnis.get("gespeichert", ergebnis.get("neu")), 1, ergebnis)


if __name__ == "__main__":
    unittest.main()
