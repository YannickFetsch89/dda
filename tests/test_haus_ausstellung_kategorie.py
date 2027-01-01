"""Kategorisierung: Ausstellungen der Häuser behalten „kultur“ (Plan Ausstellungen Häuser 2, D10).

python -m unittest tests.test_haus_ausstellung_kategorie
"""
import unittest
from unittest import mock

from pipeline import categorizer

WACHHAUS = {"id": "1", "titel": "Wachhaus #24: Lillith Sachsenhauser", "ort": "Raketenstation Hombroich",
            "kategorie": "kultur", "datum": "2027-01-10", "datum_bis": "2027-02-28", "uhrzeit": None,
            "redaktion_felder": [], "quelle_name": "Insel Hombroich",
            "quelle_url": "https://www.inselhombroich.de/de/veranstaltungen/wachhaus-24"}


class Erkennen(unittest.TestCase):
    def test_haus_ausstellung(self):
        self.assertTrue(categorizer.ist_haus_ausstellung(WACHHAUS))

    def test_nicht_geschuetzt(self):
        faelle = {
            "Sammelquelle": {"quelle_name": "VisitDüsseldorf"},
            "Rausgegangen": {"quelle_name": "Rausgegangen"},
            "mit Uhrzeit": {"uhrzeit": "19:00:00"},
            "eintägig": {"datum_bis": "2027-01-10"},
            "ohne Ende": {"datum_bis": None},
            "andere Kategorie": {"kategorie": "musik"},
            "Spielzeit Apollo": {"quelle_name": "Roncalli's Apollo Varieté", "titel": "Camden Chaos"},
        }
        for name, mehr in faelle.items():
            with self.subTest(name):
                self.assertFalse(categorizer.ist_haus_ausstellung({**WACHHAUS, **mehr}))


class Kategorisieren(unittest.TestCase):
    """kategorisieren(): die KI-Kategorie kommt nur an, wenn es keine Haus-Ausstellung ist."""

    def lauf(self, event, ki_kategorie="musik"):
        db = mock.Mock()
        abfrage = mock.MagicMock()
        for name in ("select", "eq", "is_", "gte", "lt", "order", "range", "update"):
            getattr(abfrage, name).return_value = abfrage
        abfrage.execute.return_value = mock.Mock(data=[event])
        db.table.return_value = abfrage
        with mock.patch.object(categorizer, "get_supabase_client", return_value=db), \
                mock.patch.object(categorizer, "_claude_client_erstellen", return_value=object()), \
                mock.patch.object(categorizer, "_event_kategorisieren_und_beschreiben",
                                  return_value=(ki_kategorie, "Text", False, False)), \
                mock.patch.object(categorizer.time, "sleep"):
            categorizer.kategorisieren(limit=1)
        return abfrage.update.call_args.args[0], abfrage

    def test_haus_ausstellung_bleibt_kultur(self):
        with self.assertLogs("pipeline.categorizer", level="INFO") as log:
            update, _ = self.lauf(dict(WACHHAUS))
        self.assertNotIn("kategorie", update)
        self.assertEqual(update["beschreibung"], "Text")
        self.assertTrue(any("Kategorie bleibt kultur (Ausstellung eines Hauses)" in z for z in log.output))

    def test_sammelquelle_wird_korrigiert(self):
        update, _ = self.lauf({**WACHHAUS, "quelle_name": "VisitDüsseldorf", "quelle_url": None})
        self.assertEqual(update["kategorie"], "musik")

    def test_spielzeit_wird_korrigiert(self):
        update, _ = self.lauf({**WACHHAUS, "titel": "Camden Chaos", "quelle_name": "Roncalli's Apollo Varieté",
                               "quelle_url": "https://www.apollo-variete.com/programm/camden-chaos"})
        self.assertEqual(update["kategorie"], "musik")

    def test_termin_des_hauses_wird_korrigiert(self):
        update, _ = self.lauf({**WACHHAUS, "datum_bis": None, "uhrzeit": "19:00:00"})
        self.assertEqual(update["kategorie"], "musik")

    def test_abfrage_liest_uhrzeit_und_url(self):
        _, abfrage = self.lauf(dict(WACHHAUS))
        felder = abfrage.select.call_args_list[0].args[0]
        self.assertIn("uhrzeit", felder)
        self.assertIn("quelle_url", felder)


if __name__ == "__main__":
    unittest.main()
