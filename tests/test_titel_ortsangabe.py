"""Titelteil nur aus Orts-/Stadtteilnamen ist kein Titel (Adress-Vorschläge „Rather Kreuzweg 106“, 22.12.2026).
python -m unittest tests.test_titel_ortsangabe"""
import unittest
from collections import defaultdict

from pipeline.adressen_ergaenzen import adresse_finden
from pipeline.deduplication import _titel_passt

TITANIC = "Titanic: Eine Immersive Reise | Düsseldorf | Zeitfenstertickets: Titanic: Eine Immersive Reise | Zeitfenstertickets"
ANDERE = [
    "Krimi-Trail Düsseldorf: Die Radschlägerinnen",
    "Dating-Schatzsuche Düsseldorf – Match Mission für 2",
    "Are there Queer Writers in Düsseldorf? - Cozy Holiday Edition",
    "Adventsbrunch Düsseldorf",
    "Adventsschatzsuche Düsseldorf – Weihnachtsrätsel in der Altstadt",
]


def ev(titel, **k):
    return {"titel": titel, "datum": "2026-12-20", **k}


class TitelTest(unittest.TestCase):
    def test_ortsteil_passt_nicht_zu_fremden_titeln(self):
        for titel in ANDERE:
            self.assertFalse(_titel_passt(ev(TITANIC), ev(titel)), titel)

    def test_stadtteil_als_teil(self):
        self.assertFalse(_titel_passt(ev("Lichterzauber · Altstadt"), ev("Adventsschatzsuche Düsseldorf – Altstadt")))

    def test_einziger_teil_ohne_ort_wird_nicht_lockerer(self):
        # „Weihnachtsmarkt | 2026“ hat nur einen nicht leeren Teil – wie bisher kein Teilvergleich
        self.assertFalse(_titel_passt(ev("Weihnachtsmarkt | 2026"), ev("Weihnachtsmarkt Kaiserswerth Kunsthandwerk")))

    def test_echte_titelteile_passen_weiter(self):
        self.assertTrue(_titel_passt(ev(TITANIC), ev("Titanic: Eine Immersive Reise")))
        self.assertTrue(_titel_passt(ev("BACKROOMS | Düsseldorf"), ev("BACKROOMS (Extended Cut)")))
        self.assertTrue(_titel_passt(ev("RONJA RÖVARDOTTER · RONJA RÄUBERTOCHTER"), ev("Ronja Räubertochter")))


class AdresseTest(unittest.TestCase):
    def test_keine_story_hall_adresse_fuer_schatzsuchen(self):
        index = defaultdict(list)
        index["2026-12-20"].append(ev(TITANIC, ort="Story Hall", adresse="Rather Kreuzweg 106, 40472 Düsseldorf"))
        for titel in ANDERE:
            self.assertEqual(adresse_finden(ev(titel, ort="Altstadt Düsseldorf"), {}, index), (None, None), titel)


if __name__ == "__main__":
    unittest.main()
