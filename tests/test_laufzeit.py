"""
Tests für Plan Ausstellungen, Schritt 1 (docs/plan-ausstellungen-2026-12-10.md, 4.2, 4.3, 4.8):
Baustein scraper/utils/laufzeit.py, Speichern mit vorläufigem Ende (database/client.py) und W7 mit Laufzeiten.
"""
import unittest
from datetime import date

from database import client
from database.client import _anreicherungs_update_bauen
from pipeline.quellen_kennzahlen import luecken_berechnen
from pipeline.quellen_rang import QUELLEN_FELD
from scraper.utils.laufzeit import (
    ROLL_TAGE,
    laeuft_noch,
    laeuft_noch_filter,
    laufzeit_felder,
    rollierendes_ende,
    spanne_parsen,
)

HEUTE = date(2026, 12, 18)


class SpanneParsenTest(unittest.TestCase):
    def test_schreibweisen(self):
        faelle = {
            "12.9.2026 — 24.1.2027": (date(2026, 9, 12), date(2027, 1, 24)),  # Kunstsammlung, Geviertstrich
            "28.09.2026 - 18.12.2026": (date(2026, 9, 28), date(2026, 12, 18)),  # Stadtbüchereien
            "12.09.–24.01.2027": (date(2026, 9, 12), date(2027, 1, 24)),  # Beginn ohne Jahr
            "12. September 2026 – 24. Januar 2027": (date(2026, 9, 12), date(2027, 1, 24)),
            "12. Sept. 2026 bis 24. Jan. 2027": (date(2026, 9, 12), date(2027, 1, 24)),
            "Laufzeit: 3.12.2026 bis 30.5.2027": (date(2026, 12, 3), date(2027, 5, 30)),
        }
        for text, erwartet in faelle.items():
            with self.subTest(text=text):
                self.assertEqual(spanne_parsen(text), erwartet)

    def test_jahreswechsel_ohne_jahr_beim_beginn(self):
        self.assertEqual(spanne_parsen("1.11.–15.1.2027"), (date(2026, 11, 1), date(2027, 1, 15)))

    def test_nur_ende_oder_nur_beginn(self):
        self.assertEqual(spanne_parsen("bis 24. Januar 2027"), (None, date(2027, 1, 24)))
        self.assertEqual(spanne_parsen("ab 12.9.2026"), (date(2026, 9, 12), None))
        self.assertEqual(spanne_parsen("Eröffnung am 12.09.2026"), (date(2026, 9, 12), None))

    def test_nichts_erkennbar(self):
        for text in (None, "", "täglich 11–18 Uhr", "15.30 Uhr"):
            with self.subTest(text=text):
                self.assertIsNone(spanne_parsen(text))

    def test_ungueltiges_datum(self):
        self.assertIsNone(spanne_parsen("31.02.2027"))

    def test_ende_vor_beginn_ist_keine_spanne(self):
        self.assertEqual(spanne_parsen("24.1.2027 - 12.9.2026"), (date(2027, 1, 24), None))


class LaufzeitTest(unittest.TestCase):
    def test_laeuft_noch(self):
        self.assertTrue(laeuft_noch(date(2026, 9, 12), date(2027, 1, 24), HEUTE))
        self.assertTrue(laeuft_noch(date(2026, 9, 12), HEUTE, HEUTE))  # letzter Tag zählt
        self.assertFalse(laeuft_noch(date(2026, 9, 12), date(2026, 12, 17), HEUTE))
        self.assertTrue(laeuft_noch(date(2026, 12, 20), None, HEUTE))
        self.assertFalse(laeuft_noch(date(2026, 12, 1), None, HEUTE))
        self.assertFalse(laeuft_noch(None, None, HEUTE))

    def test_rollierendes_ende(self):
        self.assertEqual(rollierendes_ende(date(2026, 12, 17), HEUTE), date(2026, 12, 28))  # Beginn gestern
        self.assertEqual(rollierendes_ende(date(2026, 12, 25), HEUTE), date(2027, 1, 4))  # Beginn in einer Woche
        self.assertEqual(rollierendes_ende(None, HEUTE), date(2026, 12, 28))
        self.assertGreater(ROLL_TAGE, 7)  # sonst gilt eine Ausstellung mit Beginn heute nicht als Langläufer

    def test_felder_mit_echtem_ende(self):
        self.assertEqual(laufzeit_felder(date(2026, 9, 12), date(2027, 1, 24), HEUTE),
                         {"datum": "2026-09-12", "datum_bis": "2027-01-24", "ende_offen": False})

    def test_felder_ohne_ende_rollieren(self):
        self.assertEqual(laufzeit_felder(date(2026, 12, 17), None, HEUTE),
                         {"datum": "2026-12-17", "datum_bis": "2026-12-28", "ende_offen": True})

    def test_felder_vorbei_oder_ohne_beginn(self):
        self.assertIsNone(laufzeit_felder(date(2026, 9, 12), date(2026, 12, 17), HEUTE))
        self.assertIsNone(laufzeit_felder(None, date(2027, 1, 24), HEUTE))  # sonst jeder Lauf eine neue Zeile
        self.assertIsNone(laufzeit_felder(None, None, HEUTE))
        self.assertIsNone(laufzeit_felder(date(2027, 2, 1), date(2027, 1, 24), HEUTE))

    def test_filter(self):
        self.assertEqual(laeuft_noch_filter("2026-12-18"), "datum.gte.2026-12-18,datum_bis.gte.2026-12-18")


def _haus(**felder):
    """Gespeicherte Ausstellung des Hauses (zakk steht hier nur für eine Rang-1-Quelle)."""
    zeile = {"quelle_name": "zakk", "quelle_url": "https://www.zakk.de/a", "datum": "2026-12-10",
             "datum_bis": "2026-12-25", "ende_offen": True}
    zeile.update(felder)
    return zeile


class SpeichernLaufzeitTest(unittest.TestCase):
    """Vorläufiges Ende nachziehen (Plan 4.8, Cursor Nr. 18 und 23)."""

    def bauen(self, bestehend, neu, rang_neu):
        return _anreicherungs_update_bauen(bestehend, neu, rang_neu=rang_neu)

    def test_zweiter_lauf_derselben_quelle_zieht_nach(self):
        neu = {**_haus(), "datum_bis": "2026-12-28"}
        update = self.bauen(_haus(), neu, rang_neu=1)
        self.assertEqual(update.get("datum_bis"), "2026-12-28")
        self.assertNotIn("ende_offen", update)

    def test_frueheres_vorlaeufiges_ende_nie(self):
        neu = {**_haus(), "datum_bis": "2026-12-20"}
        self.assertNotIn("datum_bis", self.bauen(_haus(), neu, rang_neu=1))

    def test_echtes_ende_auch_frueher(self):
        neu = {**_haus(), "datum_bis": "2026-12-22", "ende_offen": False}
        update = self.bauen(_haus(), neu, rang_neu=1)
        self.assertEqual((update.get("datum_bis"), update.get("ende_offen")), ("2026-12-22", False))

    def test_echtes_ende_gleich_dem_vorlaeufigen(self):
        neu = {**_haus(), "datum_bis": "2026-12-25", "ende_offen": False}
        update = self.bauen(_haus(), neu, rang_neu=1)
        self.assertEqual(update.get("ende_offen"), False)
        self.assertNotIn("datum_bis", update)

    def test_danach_kein_rollieren(self):
        neu = {**_haus(), "datum_bis": "2027-01-04"}
        self.assertNotIn("datum_bis", self.bauen(_haus(ende_offen=False), neu, rang_neu=1))

    def test_andere_quelle_gleichen_rangs_nicht(self):
        neu = {**_haus(), "quelle_name": "Tonhalle", "quelle_url": "https://www.tonhalle.de/a",
               "datum_bis": "2026-12-28"}
        update = self.bauen(_haus(), neu, rang_neu=1)
        self.assertNotIn("datum_bis", update)
        self.assertNotIn("ende_offen", update)

    def test_strikt_bessere_quelle_darf(self):
        bestehend = _haus(quelle_name="Unbekannte Seite", quelle_url="https://example.org/a")  # Rang 3
        neu = {**_haus(), "datum_bis": "2027-01-24", "ende_offen": False}
        update = self.bauen(bestehend, neu, rang_neu=1)
        self.assertEqual((update.get("datum_bis"), update.get("ende_offen")), ("2027-01-24", False))

    def test_rausgegangen_zieht_nie_nach(self):
        neu = {"quelle_name": "Rausgegangen", "quelle_url": "https://rausgegangen.de/a",
               "datum_bis": "2027-01-24", "ende_offen": False}
        self.assertEqual({k: v for k, v in self.bauen(_haus(), neu, rang_neu=5).items()
                          if k in ("datum_bis", "ende_offen")}, {})
        neu_offen = {**neu, "datum_bis": "2026-12-28", "ende_offen": True}
        self.assertNotIn("datum_bis", self.bauen(_haus(), neu_offen, rang_neu=5))

    def test_redaktion_hat_ende_gesetzt(self):
        bestehend = _haus(redaktion_felder=["datum_bis", "ende_offen"])
        neu = {**_haus(), "datum_bis": "2027-01-24", "ende_offen": False}
        update = self.bauen(bestehend, neu, rang_neu=1)
        self.assertNotIn("datum_bis", update)
        self.assertNotIn("ende_offen", update)

    def test_ohne_spalte_kein_nachziehen(self):
        # Ohne Spalte lädt der Abgleich ende_offen nicht – die Zeile hat das Feld dann nicht
        bestehend = {k: v for k, v in _haus().items() if k != "ende_offen"}
        neu = {**_haus(), "datum_bis": "2026-12-28"}
        self.assertNotIn("datum_bis", self.bauen(bestehend, neu, rang_neu=1))

    def test_alter_scraper_ohne_laufzeit_angabe(self):
        neu = {k: v for k, v in _haus().items() if k != "ende_offen"}
        neu["datum_bis"] = "2026-12-21"
        self.assertNotIn("ende_offen", self.bauen(_haus(), neu, rang_neu=1))

    def test_ende_offen_ist_kein_anreicherbares_feld(self):
        # dort gälte false als „leer“ (Cursor Nr. 18)
        self.assertNotIn("ende_offen", client._ANREICHERBARE_FELDER)
        self.assertNotIn("datum_bis", client._ANREICHERBARE_FELDER)

    def test_abgleich_spalten_mit_und_ohne_spalte(self):
        alt = client._ENDE_SPALTE["da"]
        try:
            client._ENDE_SPALTE["da"] = True
            self.assertIn(",datum_bis,ende_offen", client._abgleich_spalten())
            client._ENDE_SPALTE["da"] = False
            self.assertNotIn("ende_offen", client._abgleich_spalten())
            self.assertNotIn("datum_bis", client._abgleich_spalten())
        finally:
            client._ENDE_SPALTE["da"] = alt


def _ev(quelle, datum, ort="K21", haus="k21", datum_bis=None):
    rang = 1 if quelle != "Rausgegangen" else 5
    e = {"titel": "Franz Marc", "quelle_name": quelle, "quelle_url": f"https://{quelle}.de/x", "datum": datum,
         "ort": ort, "_haus_id": haus, QUELLEN_FELD: [{"name": quelle, "rang": rang}]}
    if quelle != "Rausgegangen":
        e["_scraper"] = "zakk"  # irgendeine Rang-1-Quelle
    if datum_bis:
        e["datum_bis"] = datum_bis
    return e


class W7LaufzeitTest(unittest.TestCase):
    def test_ausstellung_deckt_tageskopien_ab(self):
        self.assertEqual(luecken_berechnen([_ev("Kunstsammlung", "2026-09-12"), _ev("Rausgegangen", "2026-12-10")]),
                         {"K21": 1})  # Gegenprobe: ohne Laufzeit ist die Kopie eine Lücke
        events = [
            _ev("Kunstsammlung", "2026-09-12", datum_bis="2027-01-24"),
            _ev("Rausgegangen", "2026-12-10"),
            _ev("Rausgegangen", "2026-12-11"),
            _ev("Rausgegangen", "2027-01-24"),
        ]
        self.assertEqual(luecken_berechnen(events), {})

    def test_konzert_nur_bei_rausgegangen_bleibt_luecke(self):
        events = [
            _ev("Kunstsammlung", "2026-09-12", datum_bis="2027-01-24"),
            _ev("Rausgegangen", "2027-02-01"),  # nach dem Ende
        ]
        self.assertEqual(luecken_berechnen(events), {"K21": 1})

    def test_ohne_laufzeit_wie_bisher(self):
        events = [_ev("Kunstsammlung", "2026-12-10"), _ev("Rausgegangen", "2026-12-11")]
        self.assertEqual(luecken_berechnen(events), {"K21": 1})


if __name__ == "__main__":
    unittest.main()


class LaufzeitUndTerminTest(unittest.TestCase):
    """Cursor-Befund 35: Eröffnung/Führung mit gleichem Titel am Beginn-Tag läuft nicht in die Ausstellung."""

    def test_termin_mit_uhrzeit_ist_nicht_die_ausstellung(self):
        from database.client import _laufzeit_und_termin
        ausstellung = {"datum": "2026-11-14", "datum_bis": "2027-04-11", "uhrzeit": None}
        eroeffnung = {"datum": "2026-11-14", "uhrzeit": "19:00"}
        self.assertTrue(_laufzeit_und_termin(ausstellung, eroeffnung))
        self.assertTrue(_laufzeit_und_termin({**eroeffnung, "uhrzeit": "19:00:00"}, ausstellung))

    def test_sonst_wie_bisher(self):
        from database.client import _laufzeit_und_termin
        ausstellung = {"datum": "2026-11-14", "datum_bis": "2027-04-11", "uhrzeit": None}
        self.assertFalse(_laufzeit_und_termin(ausstellung, {**ausstellung, "datum_bis": "2027-04-12"}))
        self.assertFalse(_laufzeit_und_termin(ausstellung, {"datum": "2026-11-14", "uhrzeit": None}))  # Tageskopie
        self.assertFalse(_laufzeit_und_termin({"datum": "2026-11-14", "uhrzeit": "19:00"},
                                              {"datum": "2026-11-14", "uhrzeit": "19:00"}))
        # Spalte nicht geladen: kein datum_bis in der Zeile → bisherige Regel
        self.assertFalse(_laufzeit_und_termin({"datum": "2026-11-14", "uhrzeit": None},
                                              {"datum": "2026-11-14", "uhrzeit": "19:00"}))
