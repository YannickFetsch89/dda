"""Club-Score: halbe Schritte und Handwerte (Auftraggeber 23.12.2026)."""
import unittest
from datetime import date

from scraper.orte.clubs_profil import _halb, club_score, manuell_korrigieren, score_hand

HEUTE = date(2026, 12, 23)
PROFIL = {"genres": [{"wert": "Techno", "anteil": "haupt"}], "formate": [{"name": "A"}], "fakten": {"oeffnung": {}},
          "zusatz_events": [], "publikum": []}
ORT = {"google_rating": 4.3, "google_bewertungen_anzahl": 250}


class HalbeSchritte(unittest.TestCase):
    def test_runden(self):
        self.assertEqual([_halb(x) for x in (6.1, 6.24, 6.25, 6.74, 6.75, 9.4, 0)], [6.0, 6.0, 6.5, 6.5, 7.0, 9.5, 0.0])

    def test_teilwerte_nur_ganze_oder_halbe(self):
        s = club_score(ORT, PROFIL, [], HEUTE)
        for k in ("programm", "szene", "profil", "beliebtheit"):
            self.assertEqual(s[k] * 2, int(s[k] * 2), k)
        self.assertNotIn("hand", s)


class Handwerte(unittest.TestCase):
    def test_handwert_ersetzt_teil_und_gesamt_folgt(self):
        ohne = club_score(ORT, PROFIL, [], HEUTE)
        mit = club_score({**ORT, "extras": {"club_score_hand": {"szene": 10, "programm": 10}}}, PROFIL, [], HEUTE)
        self.assertEqual((mit["szene"], mit["programm"]), (10.0, 10.0))
        self.assertEqual(mit["hand"], ["programm", "szene"])
        self.assertGreater(mit["gesamt"], ohne["gesamt"])
        erwartet = 0.35 * mit["programm"] + 0.15 * mit["szene"] + 0.25 * mit["profil"] + 0.25 * mit["beliebtheit"]
        self.assertEqual(mit["gesamt"], int(erwartet + 0.5))

    def test_handwert_wird_gerundet(self):
        s = club_score({**ORT, "extras": {"club_score_hand": {"szene": 7.3}}}, PROFIL, [], HEUTE)
        self.assertEqual(s["szene"], 7.5)

    def test_ungueltige_handwerte_zaehlen_nicht(self):
        self.assertEqual(score_hand({"extras": {"club_score_hand": {"szene": "7", "profil": 11, "programm": True,
                                                                    "gesamt": 9, "beliebtheit": -1}}}), {})
        self.assertEqual(score_hand({"extras": {"club_score_hand": [1, 2]}}), {})
        self.assertEqual(score_hand({}), {})


class ManuelleGenres(unittest.TestCase):
    def test_per_slug_auch_nach_umbenennung(self):
        profil = {"genres": [{"wert": "Techno", "anteil": "haupt"}]}
        manuell_korrigieren({"name": "Rudas Studios", "slug": "rudas-studios-club-lierenfeld"}, profil)
        self.assertEqual(profil["genres"][0]["wert"], "Gemischt")


if __name__ == "__main__":
    unittest.main()
