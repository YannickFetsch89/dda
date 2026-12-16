"""Tests für Stufe 2 des Reisefilters in der KI-Kategorisierung (Plan docs/plan-reise-filter-2026-12-15.md, E3/E4/E6).

python -m unittest tests.test_reise_filter_ki
"""
import unittest
from unittest import mock

from pipeline import categorizer


def ki_antwort(text):
    """Claude-Client-Attrappe, die immer denselben Text liefert und den Prompt merkt."""
    client = mock.Mock()
    client.messages.create.return_value = mock.Mock(content=[mock.Mock(text=text)])
    return client


EVENT = {"titel": "Light Festival Getaway: Amsterdam", "ort": "Rochusstraße 44, 40479 Düsseldorf",
         "datum": "2027-01-09", "kategorie": "outdoor"}


class KiAntwortLesen(unittest.TestCase):
    def test_reise_ja(self):
        client = ki_antwort("KATEGORIE: outdoor\nWIEDERKEHREND: nein\nREISE: ja")
        with mock.patch.dict("os.environ", {"REISE_KI_AUS": ""}):
            k, b, w, reise = categorizer._event_kategorisieren_und_beschreiben(client, EVENT)
        self.assertEqual((k, b, w, reise), ("outdoor", "", False, True))
        prompt = client.messages.create.call_args.kwargs["messages"][0]["content"]
        self.assertIn("REISE: ja/nein", prompt)
        self.assertIn("drei Zeilen", prompt)

    def test_reise_ja_robust(self):
        """Cursor-Prüfung Reisefilter, Befund 1: Satzzeichen, Großschreibung, Leerzeichen, kleines Schlüsselwort."""
        for text in (
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\nREISE: Ja.",
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\nREISE: JA!",
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\n REISE: ja",
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\nreise: yes",
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\nREISE:ja",
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\n**REISE: ja**",
        ):
            with self.subTest(text=text):
                self.assertTrue(categorizer._event_kategorisieren_und_beschreiben(ki_antwort(text), EVENT)[3])

    def test_nein_robust_und_wiederkehrend(self):
        for text in ("REISE: Nein.", "REISE: nein, findet hier statt", "REISE:", "REISE: jain"):
            with self.subTest(text=text):
                antwort = "KATEGORIE: Kultur.\nWIEDERKEHREND: Ja.\n" + text
                k, _, w, reise = categorizer._event_kategorisieren_und_beschreiben(ki_antwort(antwort), EVENT)
                self.assertEqual((k, w, reise), ("kultur", True, False))

    def test_reise_nein_und_fehlende_zeile(self):
        for text in ("KATEGORIE: kultur\nWIEDERKEHREND: nein\nREISE: nein", "KATEGORIE: kultur\nWIEDERKEHREND: nein"):
            with self.subTest(text=text):
                self.assertFalse(categorizer._event_kategorisieren_und_beschreiben(ki_antwort(text), EVENT)[3])

    def test_notaus_fragt_nicht(self):
        client = ki_antwort("KATEGORIE: outdoor\nWIEDERKEHREND: nein\nREISE: ja")
        with mock.patch.dict("os.environ", {"REISE_KI_AUS": "1"}):
            _, _, _, reise = categorizer._event_kategorisieren_und_beschreiben(client, EVENT)
        self.assertFalse(reise)
        prompt = client.messages.create.call_args.kwargs["messages"][0]["content"]
        self.assertNotIn("REISE", prompt)
        self.assertIn("zwei Zeilen", prompt)

    def test_fehler_vier_werte(self):
        client = mock.Mock()
        client.messages.create.side_effect = RuntimeError("weg")
        self.assertEqual(categorizer._event_kategorisieren_und_beschreiben(client, EVENT), (None, None, None, None))


class Ausblenden(unittest.TestCase):
    """kategorisieren(): Reise nur bei Sammelquellen und ohne Redaktionsschutz ausblenden."""

    def lauf(self, event):
        db = mock.Mock()
        abfrage = mock.MagicMock()
        for name in ("select", "eq", "is_", "gte", "order", "range", "update"):
            getattr(abfrage, name).return_value = abfrage
        abfrage.execute.return_value = mock.Mock(data=[event])
        db.table.return_value = abfrage
        with mock.patch.object(categorizer, "get_supabase_client", return_value=db), \
                mock.patch.object(categorizer, "_claude_client_erstellen", return_value=object()), \
                mock.patch.object(categorizer, "_event_kategorisieren_und_beschreiben",
                                  return_value=("outdoor", "", False, True)), \
                mock.patch.object(categorizer.time, "sleep"):
            categorizer.kategorisieren(limit=1)
        return abfrage.update.call_args.args[0]

    def basis(self, **mehr):
        return {"id": "1", "titel": "Paris Escape", "ort": "Rochusstraße 44", "kategorie": "outdoor",
                "redaktion_felder": [], "quelle_name": "AllEvents.in Düsseldorf", **mehr}

    def test_sammelquelle_wird_ausgeblendet(self):
        with self.assertLogs("pipeline.categorizer", level="WARNING") as log:
            update = self.lauf(self.basis())
        self.assertIs(update.get("abgelehnt"), True)
        self.assertNotIn("redaktion_felder", update)
        self.assertTrue(any("Reiseangebot erkannt (KI) – ausgeblendet" in z for z in log.output))

    def test_haus_quelle_bleibt(self):
        self.assertNotIn("abgelehnt", self.lauf(self.basis(quelle_name="Savoy Theater")))

    def test_redaktion_hat_entschieden(self):
        self.assertNotIn("abgelehnt", self.lauf(self.basis(redaktion_felder=["abgelehnt"])))


if __name__ == "__main__":
    unittest.main()
