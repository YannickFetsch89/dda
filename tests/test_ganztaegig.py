"""„Ganztägig“ (Plan docs/plan-ausstellungen-2026-12-10.md, 4.7, Schritt 6): Python-Regel wie web/lib/datum.ts,
Meldungs-Mail und Social-Folien (Feld nur, wenn wahr)."""
import unittest

from pipeline.ganztaegig import ganztaegig_anzeigen, ist_ganztaegig, ist_langlaeufer
from pipeline.meldung_mail import termin_text
from pipeline.social import _stand, event_folie

MARC = {"titel": "Franz Marc", "datum": "2026-09-12", "datum_bis": "2027-01-24", "uhrzeit": None, "kategorie": "kultur"}


class RegelTest(unittest.TestCase):
    def test_langlaeufer_ohne_uhrzeit(self):
        self.assertTrue(ist_ganztaegig(MARC))
        # genau 10 Tage (rollierendes Ende, 4.8) reichen
        self.assertTrue(ist_ganztaegig({**MARC, "datum": "2026-12-21", "datum_bis": "2026-12-31"}))

    def test_kurzer_markt_food_nightlife_sieben_tage(self):
        markt = {"titel": "Handmade-Adventsmarkt", "datum": "2026-11-28", "datum_bis": "2026-11-29", "kategorie": "community"}
        self.assertFalse(ist_ganztaegig(markt))
        self.assertFalse(ist_ganztaegig({**MARC, "kategorie": "food"}))
        self.assertFalse(ist_ganztaegig({**MARC, "kategorie": "nightlife"}))
        self.assertFalse(ist_langlaeufer({**MARC, "datum": "2026-12-01", "datum_bis": "2026-12-08"}))

    def test_uhrzeit_redaktion_hinweis(self):
        self.assertFalse(ist_ganztaegig({**MARC, "uhrzeit": "11:00:00", "ganztaegig": True}))
        self.assertFalse(ist_ganztaegig({**MARC, "ganztaegig": False}))
        self.assertTrue(ist_ganztaegig({"datum": "2026-12-22", "kategorie": "outdoor", "ganztaegig": True}))
        self.assertTrue(ist_ganztaegig({**MARC, "uhrzeit_hinweis": "Di–So 11–18 Uhr"}))
        self.assertFalse(ganztaegig_anzeigen({**MARC, "uhrzeit_hinweis": "Di–So 11–18 Uhr"}))
        self.assertTrue(ganztaegig_anzeigen(MARC))

    def test_datum_mit_zeitteil_und_ohne_ende(self):
        self.assertTrue(ist_langlaeufer({**MARC, "datum": "2026-09-12T00:00:00"}))
        self.assertFalse(ist_ganztaegig({"datum": "2026-12-22", "datum_bis": None, "kategorie": "community"}))


class AutomatikTest(unittest.TestCase):
    """Prüfung 21.12. (D29): Konzertreihen und Spielzeiten sind nicht automatisch ganztägig – wie web/lib/datum.ts."""

    def test_musik_und_buehne_nicht(self):
        reihe = {"datum": "2026-11-06", "datum_bis": "2027-07-12", "uhrzeit": None, "kategorie": "musik"}
        self.assertFalse(ist_ganztaegig(reihe))
        self.assertFalse(ist_ganztaegig({**reihe, "kategorie": "kultur", "unterkategorie": "comedy"}))
        self.assertTrue(ist_ganztaegig({**reihe, "kategorie": "kultur", "unterkategorie": "ausstellungen"}))
        self.assertTrue(ist_ganztaegig({**reihe, "kategorie": "kultur"}))
        self.assertTrue(ist_ganztaegig({**reihe, "ganztaegig": True}))


class AnzeigeTest(unittest.TestCase):
    def test_meldungs_mail(self):
        self.assertEqual(termin_text("2027-01-02", None, None, True), "Sa., 2. Januar 2027, ganztägig")
        self.assertIn("bis", termin_text("2026-09-12", "2027-01-24", None, True))
        self.assertTrue(termin_text("2026-09-12", "2027-01-24", None, True).endswith(", ganztägig"))
        # Uhrzeit geht vor, ohne Schalter wie bisher
        self.assertTrue(termin_text("2027-01-02", None, "11:30", True).endswith("11:30 Uhr"))
        self.assertEqual(termin_text("2027-01-02"), "Sa., 2. Januar 2027")

    def test_social_folie_nur_wenn_wahr(self):
        e = {"id": "e1", "titel": "Franz Marc", "datum": "2026-12-23", "uhrzeit": None, "ort": "K20", "bild": None,
             "kategorie": "kultur"}
        self.assertNotIn("ganztaegig", event_folie(e))
        self.assertNotIn("ganztaegig", _stand(e))
        self.assertIs(event_folie({**e, "ganztaegig": True})["ganztaegig"], True)
        self.assertIs(_stand({**e, "ganztaegig": True})["ganztaegig"], True)
        self.assertNotIn("ganztaegig", event_folie({**e, "ganztaegig": False}))


if __name__ == "__main__":
    unittest.main()
