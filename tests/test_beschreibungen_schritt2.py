"""
Tests zu Schritt 2 des Plans docs/plan-beschreibungen-2027-01-01.md: Fettschrift (E8) und Klartext ohne „**“ (E9).
"""
import json
import unittest
from types import SimpleNamespace
from unittest import mock

from pipeline import beschreibung_quellen as bq
from pipeline.fett import MAX_FETT, fett_anzahl, fett_pruefen, ohne_fett


class OhneFettTest(unittest.TestCase):
    def test_paare_und_reste(self):
        self.assertEqual(ohne_fett("Mit **Nina Petri** und **Jazz**."), "Mit Nina Petri und Jazz.")
        self.assertEqual(ohne_fett("Kaputt **halb"), "Kaputt halb")
        self.assertEqual(ohne_fett(None), "")

    def test_gender_sternchen_bleiben(self):
        self.assertEqual(ohne_fett("Für Künstler*innen und **Fans**."), "Für Künstler*innen und Fans.")

    def test_gleiche_regel_wie_website(self):
        # web/lib/beschreibung.ts ohneFett: erst die Paare, dann übrig gebliebene ** (Fixture in beiden Tests)
        for roh, sauber in (("**a** **b", "a b"), ("x ** y", "x  y"), ("**Zeile\nzwei**", "Zeile\nzwei")):
            self.assertEqual(ohne_fett(roh), sauber, roh)


class FettPruefenTest(unittest.TestCase):
    def test_gueltig(self):
        text = "Ein Abend mit **Jazz**, **Wein** und **Blick auf den Rhein**."
        self.assertEqual(fett_pruefen(text), (text, 3))

    def test_rest_sternchen_entfernt_alles(self):
        text = "Ein Abend mit **Jazz**, **Wein und Blick."
        self.assertEqual(fett_pruefen(text), ("Ein Abend mit Jazz, Wein und Blick.", 0))

    def test_zu_viele(self):
        text = " ".join(f"**w{i}**" for i in range(MAX_FETT + 1))
        neu, anzahl = fett_pruefen(text)
        self.assertEqual(anzahl, 0)
        self.assertNotIn("**", neu)
        self.assertEqual(fett_pruefen(" ".join(f"**w{i}**" for i in range(MAX_FETT)))[1], MAX_FETT)

    def test_gender_sternchen_im_fett_zaehlt_als_rest(self):
        # „**Künstler*innen**“ ist kein gültiges Paar → alle ** weg, das Gender-Sternchen bleibt
        self.assertEqual(fett_pruefen("Für **Künstler*innen** offen."), ("Für Künstler*innen offen.", 0))

    def test_anzahl(self):
        self.assertEqual(fett_anzahl("**a** b **c**"), 2)


def _antwort(daten: dict):
    return SimpleNamespace(content=[SimpleNamespace(type="text", text=json.dumps(daten, ensure_ascii=False))])


class UmschreibenFettTest(unittest.TestCase):
    QUELLE = "Ein Abend mit Jazz und Wein im Hof, dazu Blick auf den Rhein und Musik der Band Rheinklang live."
    EVENT = {"titel": "Jazz im Hof", "datum": "2027-05-01", "ort": "Hof"}

    def lauf(self, beschreibung):
        daten = {"passt": True, "grund": "", "beschreibung": beschreibung, "belege": ["Jazz und Wein", "Blick auf den Rhein"],
                 "namen": [], "vorjahr": False}
        client = SimpleNamespace(messages=SimpleNamespace(create=mock.Mock(return_value=_antwort(daten))))
        with mock.patch.object(bq, "belegt", return_value=True):
            return bq.umschreiben(client, self.EVENT, "https://x.de/j", self.QUELLE)

    def test_fett_bleibt_und_wird_gezaehlt(self):
        daten = self.lauf("Im Hof gibt es **Jazz**, **Wein** und die Band **Rheinklang**.")
        self.assertTrue(daten["freigegeben"])
        self.assertEqual(daten["fett"], 3)
        self.assertIn("**Jazz**", daten["beschreibung"])

    def test_kaputtes_fett_wird_entfernt_text_bleibt(self):
        daten = self.lauf("Im Hof gibt es **Jazz, Wein und die Band Rheinklang.")
        self.assertTrue(daten["freigegeben"])
        self.assertEqual(daten["fett"], 0)
        self.assertEqual(daten["beschreibung"], "Im Hof gibt es Jazz, Wein und die Band Rheinklang.")

    def test_prompt_verlangt_fett(self):
        self.assertIn("3–6 Schlagwörter", bq.SYSTEM)


class SpeichernOhneFettTest(unittest.TestCase):
    """E9: Scraper-Texte verlieren „**“ beim Speichern und beim Handweg quellen_nachziehen."""

    def test_speichern_entfernt(self):
        from database.client import _unsichtbare_entfernen
        event = {"titel": "X", "beschreibung": "Mit **fett** und\u200b Text."}
        _unsichtbare_entfernen(event)
        self.assertEqual(event["beschreibung"], "Mit fett und Text.")

    def test_anreicherung_entfernt(self):
        from database.client import _anreicherungs_update_bauen
        bestehendes = {"quelle_name": "Rausgegangen", "quelle_url": "https://rausgegangen.de/events/x/", "beschreibung": ""}
        neu = {"quelle_name": "zakk", "quelle_url": "https://zakk.de/x", "beschreibung": "Ein **Konzert** im zakk."}
        update = _anreicherungs_update_bauen(bestehendes, neu, rang_neu=1)
        self.assertEqual(update.get("beschreibung"), "Ein Konzert im zakk.")
        self.assertEqual(neu["beschreibung"], "Ein **Konzert** im zakk.")  # Eingabe bleibt unverändert


class KlartextEingabenTest(unittest.TestCase):
    """E9: KI-Eingaben (Bekanntheit, Unterkategorien) bekommen den Text ohne „**“."""

    def test_bekanntheit_und_unterkategorien(self):
        from pipeline import bekanntheit, unterkategorien
        from pathlib import Path
        for modul in (bekanntheit, unterkategorien):
            text = Path(modul.__file__).read_text(encoding="utf-8")
            self.assertIn('ohne_fett(e.get("beschreibung"))', text)


if __name__ == "__main__":
    unittest.main()
