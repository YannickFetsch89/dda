"""Titelvergleich: Genitiv-s (meet+talk der Kunsthalle gegen Rausgegangen, 22.12.2026)."""
import unittest

from pipeline.deduplication import _titel_passt, deduplizieren


def ev(titel, quelle="Kunsthalle Düsseldorf", uhrzeit=None, **rest):
    return {"titel": titel, "datum": "2026-12-26", "uhrzeit": uhrzeit, "ort": "Kunsthalle Düsseldorf",
            "kategorie": "kultur", "quelle_name": quelle, "_scraper": quelle,
            "quelle_url": f"https://beispiel.de/{quelle}", **rest}


HAUS = ev("meet+talk – Dialoge zu Gregor Schneiders Haus u r 2026")
RAUS = ev("meet+talk – Dialoge zu Gregor Schneider. Haus u r 2026", quelle="Rausgegangen", uhrzeit="13:30")


class GenitivTest(unittest.TestCase):
    def test_meet_talk_passt(self):
        self.assertTrue(_titel_passt(HAUS, RAUS))

    def test_im_lauf_eine_zeile(self):
        ergebnis = deduplizieren([HAUS, dict(RAUS)])
        self.assertEqual(len(ergebnis), 1)
        self.assertEqual(ergebnis[0]["quelle_name"], "Kunsthalle Düsseldorf")

    def test_andere_woerter_bleiben_getrennt(self):
        # Nur das Genitiv-s wird angeglichen, ein anderes Wort nicht
        self.assertFalse(_titel_passt(ev("Dialoge zu Gregor Schneiders Haus"), ev("Dialoge zu Thomas Schütte Haus")))
        self.assertFalse(_titel_passt(ev("Konzert des Chors Bilk"), ev("Konzert des Orchesters Benrath")))

    def test_teilmenge_mit_genitiv(self):
        # Cursor-Befund 2: ein Titel enthält den anderen, nur mit Genitiv-s
        self.assertTrue(_titel_passt(ev("Gregor Schneider Haus"), ev("Führung durch Gregor Schneiders Haus u r")))

    def test_titelteile_mit_genitiv(self):
        self.assertTrue(_titel_passt(ev("Gregor Schneiders Haus | Kunsthalle"), ev("Gregor Schneider Haus (Führung)")))

    def test_plural_bewusst_gleich(self):
        # Cursor-Befund 1: Plural-s wird ebenfalls angeglichen – Dubletten verlangen zusätzlich Tag, Ort, Uhrzeit
        self.assertTrue(_titel_passt(ev("Open Air Talks Rheinufer"), ev("Open Air Talk Rheinufer")))

    def test_kurze_woerter_nicht(self):
        # „Bus“/„Bu“, „Mars“/„Mar“ – unter 5 Buchstaben kein Angleichen
        self.assertFalse(_titel_passt(ev("Mars Abend Kino"), ev("Mar Abend Theater")))


if __name__ == "__main__":
    unittest.main()
