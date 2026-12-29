"""Unsichtbare Zeichen in Titeln und Beschreibungen (Plan Search-Console-Befunde 2026-12-29, Schritt 1)."""
import unittest

from database import client
from pipeline import beschreibung_quellen, deduplication, ort_zuordnung, ortsnamen
from pipeline.unsichtbare_zeichen import ohne_unsichtbare
from tests.test_uhrzeit_verlegt_2026_12_10 import FakeDb, event, sichtbar, speichern, zeile

NEINHORN = "Das NEINhorn"
NORMALISIERER = {
    "deduplication._woerter": lambda t: deduplication._woerter(t),
    "deduplication.titel_kern": lambda t: deduplication.titel_kern(t),
    "deduplication.titel_norm": deduplication.titel_norm,
    "client._titel_norm": client._titel_norm,
    "beschreibung_quellen._woerter": beschreibung_quellen._woerter,
    "ortsnamen.schluessel": ortsnamen.schluessel,
    "ort_zuordnung.woerter": ort_zuordnung.woerter,
}


class Hilfe(unittest.TestCase):
    def test_entfernt_drei_zeichen(self):
        self.assertEqual(ohne_unsichtbare("\ufeffDas NEIN\u00adhorn\u200b"), NEINHORN)

    def test_verbinder_und_none_bleiben(self):
        # U+200D baut Emoji-Folgen zusammen und bleibt
        self.assertEqual(ohne_unsichtbare("Familie 👨\u200d👩"), "Familie 👨\u200d👩")
        self.assertIsNone(ohne_unsichtbare(None))


class Normalisierer(unittest.TestCase):
    def test_gleicher_schluessel(self):
        for name, norm in NORMALISIERER.items():
            for variante in ("Das NEIN\u00adhorn", "Das NEIN\u200bhorn", "\ufeffDas NEINhorn"):
                with self.subTest(name=name, variante=repr(variante)):
                    self.assertEqual(norm(variante), norm(NEINHORN))


class Deduplizierung(unittest.TestCase):
    def test_schauspielhaus_und_rausgegangen(self):
        ort = "Düsseldorfer Schauspielhaus"
        haus = {"titel": "Das NEIN\u00adhorn", "datum": "2027-01-10", "uhrzeit": "11:00", "ort": ort,
                "kategorie": "family", "quelle_name": "Düsseldorfer Schauspielhaus", "_scraper": "Schauspielhaus",
                "quelle_url": "https://www.dhaus.de/programm/a-z/das-neinhorn/"}
        rg = {"titel": "Das NEINhorn", "datum": "2027-01-10", "uhrzeit": "11:00", "ort": ort, "kategorie": "family",
              "quelle_name": "Rausgegangen", "_scraper": "Rausgegangen",
              "quelle_url": "https://rausgegangen.de/events/das-neinhorn-0/"}
        self.assertEqual(len(deduplication.deduplizieren([haus, rg])), 1)


class BeimSpeichern(unittest.TestCase):
    def test_findet_bereinigte_zeile_und_schreibt_kein_zeichen_zurueck(self):
        db = FakeDb([zeile("a", "19:30", "das-neinhorn", titel=NEINHORN)])
        speichern(db, [event("19:30", titel="Das NEIN\u00adhorn", beschreibung="Ein\u200b Stück\u00ad.")])
        zeilen = sichtbar(db)
        self.assertEqual(len(zeilen), 1)
        self.assertEqual(zeilen[0]["titel"], NEINHORN)
        self.assertNotIn("\u00ad", zeilen[0].get("beschreibung") or "")
        self.assertNotIn("\u200b", zeilen[0].get("beschreibung") or "")

    def test_neue_zeile_sauber(self):
        db = FakeDb([])
        speichern(db, [event("19:30", titel="\ufeffK21\u200b  Sammlung", beschreibung="Absatz eins.\n\nZwei\u00ad.")])
        z = sichtbar(db)[0]
        self.assertEqual(z["titel"], "K21 Sammlung")
        self.assertEqual(z["beschreibung"], "Absatz eins.\n\nZwei.")


if __name__ == "__main__":
    unittest.main()
