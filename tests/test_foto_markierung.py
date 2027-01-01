"""Feste Gründe der Markierung „Foto neu wählen“ (Plan Fingerabdruck, Abschnitt 3, K5): je ein Beispiel je Zeile,
gleiche Tabelle wie web/lib/foto-markierung.ts (Test dort: web/tests/foto-markierung.test.ts)."""
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from scraper.orte import foto_markierung as fm  # noqa: E402

UNTER = fm.NICHT_UNTER_DEN_10
LAEDT = fm.LAEDT_NICHT_MEHR


class GrundTabelleTest(unittest.TestCase):
    def test_je_zeile_ein_beispiel(self):
        zeilen = [
            ("Foto nicht mehr bei Google (Kennung fehlt in der Liste)", UNTER),   # Text des Zwei-Wochen-Jobs
            ("kein ähnliches Bild (bester Abstand 110)", UNTER),
            ("keine Kandidaten", UNTER),
            ("mehrere ähnliche Bilder (Abstände 12/15)", UNTER),
            ("Bild nicht lesbar: cannot identify image file", UNTER),
            (None, UNTER),
            ("", UNTER),
            ("altes Foto lädt nicht mehr – Bildvergleich unmöglich", LAEDT),
            ("Grenze für Bildvergleiche erreicht", UNTER),
            ("ganz neuer Text", UNTER),
            ("nicht mehr unter den 10", UNTER),
            ("lädt nicht mehr (HTTP 404)", LAEDT),
            ("keine Place-ID", fm.KEINE_PLACE_ID),
            ("  Lädt nicht mehr", LAEDT),
        ]
        for grund, art in zeilen:
            with self.subTest(grund=grund):
                self.assertEqual(fm.markierung_art(grund), art)

    def test_gleiche_texte_wie_typescript(self):
        pfad = os.path.join(os.path.dirname(__file__), "..", "web", "lib", "foto-markierung.ts")
        with open(pfad, encoding="utf-8") as f:
            ts = f.read()
        for text in (*fm.GRUENDE, "altes Foto lädt nicht mehr"):
            self.assertIn(f'"{text}"', ts)


if __name__ == "__main__":
    unittest.main()
