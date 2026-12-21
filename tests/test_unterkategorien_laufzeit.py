"""Tests: Laufzeit im Unterkategorie-Prompt (Plan Ausstellungen D26; python -m unittest tests.test_unterkategorien_laufzeit)."""
import unittest

from pipeline.unterkategorien import laufzeit_tage, laufzeit_text, prompt_bauen

OPTIONEN = [{"slug": "ausstellungen", "name": "Ausstellungen", "hinweis": "Ausstellungen"},
            {"slug": "lesungen", "name": "Lesungen & Gespräche", "hinweis": "Lesungen"}]


def ev(titel="Thomas Schütte", datum="2026-11-14", datum_bis=None):
    return {"id": "e1", "titel": titel, "ort": "K21 Ständehaus", "beschreibung": "", "kategorie": "kultur",
            "datum": datum, "datum_bis": datum_bis}


class LaufzeitPromptTest(unittest.TestCase):
    def test_laufzeit_steht_in_der_zeile(self):
        self.assertEqual(laufzeit_tage(ev(datum_bis="2027-04-11")), 148)
        self.assertEqual(laufzeit_text(ev(datum_bis="2027-04-11")), " | Laufzeit: 14.11.2026–11.04.2027 (149 Tage)")
        p = prompt_bauen("kultur", OPTIONEN, [ev(datum_bis="2027-04-11")])
        self.assertIn("1. Thomas Schütte | Ort: K21 Ständehaus | Laufzeit: 14.11.2026–11.04.2027 (149 Tage) |", p)
        self.assertIn("fast immer eine Ausstellung", p)

    def test_eintaegig_ohne_laufzeit_und_ohne_hinweis(self):
        for e in (ev(), ev(datum_bis="2026-11-14"), ev(datum_bis="kaputt")):
            self.assertEqual(laufzeit_text(e), "")
        p = prompt_bauen("kultur", OPTIONEN, [ev()])
        self.assertIn("1. Thomas Schütte | Ort: K21 Ständehaus | ", p)
        self.assertNotIn("Laufzeit", p)

    def test_hinweis_nur_bei_kultur(self):
        # Tonhalle-Konzertreihe: Laufzeit steht da, der Ausstellungs-Hinweis nicht (Prüfung 21.12.)
        p = prompt_bauen("musik", OPTIONEN, [ev(titel="Von Sternen zu Stars", datum="2026-11-06", datum_bis="2027-07-12")])
        self.assertIn("Laufzeit: 06.11.2026–12.07.2027", p)
        self.assertNotIn("fast immer eine Ausstellung", p)

    def test_kurze_spanne_ohne_hinweis(self):
        # Zweitägiger Markt: Laufzeit steht da, der Ausstellungs-Hinweis nicht
        p = prompt_bauen("kultur", OPTIONEN, [ev(titel="Adventsmarkt", datum="2026-11-28", datum_bis="2026-11-29")])
        self.assertIn("Laufzeit: 28.11.2026–29.11.2026 (2 Tage)", p)
        self.assertNotIn("fast immer eine Ausstellung", p)


if __name__ == "__main__":
    unittest.main()
