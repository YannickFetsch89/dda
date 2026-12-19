"""Tests: KI-Bekanntheit für die Highlights im Ausblick (python -m unittest tests.test_bekanntheit)."""
import os
import unittest
from types import SimpleNamespace
from unittest import mock

from pipeline import bekanntheit as b

HEUTE = "2026-12-18"
BIS = "2027-12-18"


def ev(**teil):
    basis = {"id": "e1", "titel": "Konzert", "ort": "Castello", "datum": "2027-02-01", "datum_bis": None,
             "ort_id": "o1", "bild_url": "https://bild/x.jpg", "abgesagt": False, "abgelehnt": False, "bekanntheit": None}
    basis.update(teil)
    return basis


class KandidatTest(unittest.TestCase):
    def test_naeherung(self):
        orte = {"o1"}
        self.assertTrue(b.ist_kandidat(ev(), orte, HEUTE, BIS))
        self.assertFalse(b.ist_kandidat(ev(bekanntheit=3), orte, HEUTE, BIS), "je Event einmal")
        self.assertFalse(b.ist_kandidat(ev(ort_id="anderer"), orte, HEUTE, BIS))
        self.assertFalse(b.ist_kandidat(ev(bild_url=None), orte, HEUTE, BIS))
        self.assertFalse(b.ist_kandidat(ev(bild_url="/fallback/konzert-1.webp"), orte, HEUTE, BIS))
        self.assertFalse(b.ist_kandidat(ev(abgesagt=True), orte, HEUTE, BIS))
        self.assertFalse(b.ist_kandidat(ev(abgelehnt=True), orte, HEUTE, BIS))
        self.assertFalse(b.ist_kandidat(ev(datum="2028-01-01"), orte, HEUTE, BIS), "nach Tag 365")
        self.assertFalse(b.ist_kandidat(ev(datum="2026-12-01"), orte, HEUTE, BIS), "vorbei")
        self.assertTrue(b.ist_kandidat(ev(datum="2026-12-01", datum_bis="2027-01-10"), orte, HEUTE, BIS), "läuft noch")


class AntwortTest(unittest.TestCase):
    def test_lesen(self):
        text = "1: 5\n2: 3\n**3**: 2\n4: 9\n7: 4\nunsinn"
        self.assertEqual(b.antwort_lesen(text, 5), {1: 5, 2: 3, 3: 2})

    def test_prompt_nennt_alle_events(self):
        p = b.prompt_bauen([ev(titel="Bon Jovi"), ev(id="e2", titel="Ina Müller & Band")])
        self.assertIn("1. Bon Jovi", p)
        self.assertIn("2. Ina Müller & Band", p)

    def test_buendel_und_fehler(self):
        aufrufe = []

        class Client:
            class messages:  # noqa: N801 – Nachbildung der Anthropic-API
                @staticmethod
                def create(**kw):
                    aufrufe.append(kw)
                    if len(aufrufe) == 2:
                        raise RuntimeError("Netz weg")
                    return SimpleNamespace(content=[SimpleNamespace(type="text", text="\n".join(f"{i}: 2" for i in range(1, 26)))])

        events = [ev(id=f"e{i}") for i in range(30)]
        with mock.patch.object(b.time, "sleep"):
            werte = b.bestimmen(Client, events)
        self.assertEqual(len(aufrufe), 2)
        self.assertEqual(len(werte), 25, "zweites Bündel fehlgeschlagen → nächster Lauf")


class NotausTest(unittest.TestCase):
    def test_notaus_ohne_datenbank_und_ki(self):
        with mock.patch.dict(os.environ, {"HIGHLIGHT_KI_AUS": "1"}):
            with mock.patch("database.client.get_supabase_client", side_effect=AssertionError("keine DB")):
                self.assertEqual(b.nachtragen(), 0)
        with mock.patch.dict(os.environ, {"HIGHLIGHT_KI_AUS": ""}):
            self.assertTrue(b.ki_aktiv())


if __name__ == "__main__":
    unittest.main()


class EinheitlichTest(unittest.TestCase):
    """Gleicher Titel am gleichen Ort → ein Wert (Musical-Serie nicht mal 4, mal 5)."""

    def test_vertreter_und_uebernahme(self):
        from pipeline.bekanntheit import auf_alle_termine, vereinheitlichen
        events = [
            {"id": "a", "titel": "Disney Der Glöckner", "ort_id": "capitol"},
            {"id": "b", "titel": "disney  der glöckner ", "ort_id": "capitol"},
            {"id": "c", "titel": "Disney Der Glöckner", "ort_id": "anderer-ort"},
            {"id": "d", "titel": "Tosca", "ort_id": "oper"},
        ]
        vertreter, werte = vereinheitlichen(events, {("tosca", "oper"): 4})
        self.assertEqual([e["id"] for e in vertreter], ["a", "c"])
        self.assertEqual(werte, {"d": 4})
        werte.update(auf_alle_termine(events, {"a": 5, "c": 2}))
        self.assertEqual(werte, {"a": 5, "b": 5, "c": 2, "d": 4})

