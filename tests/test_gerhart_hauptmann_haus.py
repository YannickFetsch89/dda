"""Tests für den Scraper Gerhart-Hauptmann-Haus (Quellen-Ausbau V1, ohne Netz).
python -m unittest tests.test_gerhart_hauptmann_haus"""
import unittest
from datetime import date
from pathlib import Path

from scraper.tier2 import gerhart_hauptmann_haus as g

HTML = (Path(__file__).parent / "fixtures" / "gerhart_hauptmann_haus_monat.html").read_text(encoding="utf-8")
PFLICHT = ("titel", "datum", "ort", "adresse", "kategorie", "quelle_name", "quelle_url", "status")
FELDER = {"titel", "datum", "uhrzeit", "ort", "adresse", "kategorie", "beschreibung", "preis", "quelle_name",
          "quelle_url", "bild_url", "bild_generiert", "status"}


class GerhartHauptmannHausTest(unittest.TestCase):
    def setUp(self):
        self.events = g._termine_aus_html(HTML, date(2026, 11, 24), date(2027, 3, 24))

    def test_termine_aus_dem_auszug(self):
        self.assertGreaterEqual(len(self.events), 5)
        erstes = self.events[0]
        self.assertEqual(erstes["titel"], "Der Hitler-Stalin-Pakt vom August 1939 in der deutschen Erinnerungskultur")
        self.assertEqual(erstes["datum"], "2026-11-27")
        self.assertEqual(erstes["uhrzeit"], "19:00")
        self.assertEqual(erstes["ort"], "Gerhart Hauptmann Haus")
        self.assertEqual(erstes["adresse"], "Bismarckstraße 90, 40210 Düsseldorf")
        self.assertEqual(erstes["kategorie"], "kultur")
        # Monatsanhang („/2026/dezember/1m“) wird von der Detailadresse entfernt
        self.assertEqual(erstes["quelle_url"], "https://www.g-h-h.de/veranstaltung/"
                         "der-hitler-stalin-pakt-vom-august-1939-in-der-deutschen-erinnerungskultur")

    def test_pflichtfelder(self):
        for e in self.events:
            self.assertEqual(set(e), FELDER)
            for feld in PFLICHT:
                self.assertTrue(e[feld], f"{feld} leer in {e}")
            self.assertIsNone(e["beschreibung"])
            self.assertTrue(e["quelle_url"].startswith("https://www.g-h-h.de/veranstaltung/"))

    def test_zeitraeume_und_auswaerts_weggelassen(self):
        titel = [e["titel"] for e in self.events]
        self.assertFalse(any("Ausstellung" in t or "Bücherbasar" in t for t in titel))
        self.assertNotIn("Civil society resilience against disinformation", titel)   # Konferenz in Köln
        filtsch = next(e for e in self.events if "Carl Filtsch" in e["titel"])
        self.assertEqual((filtsch["datum"], filtsch["uhrzeit"]), ("2026-12-02", "18:30"))
        tieck = next(e for e in self.events if e["titel"].startswith("Ludwig Tieck"))
        self.assertEqual(tieck["titel"], "Ludwig Tieck: Der Weihnachtsabend")   # Strich am Ende entfernt

    def test_monatslinks_und_fenster(self):
        links = g._monatslinks(HTML)
        self.assertIn("https://www.g-h-h.de/veranstaltung/2027/januar/2m", links)
        self.assertEqual(g._monats_url(date(2026, 11, 24)), "https://www.g-h-h.de/veranstaltung/2026/november")
        self.assertEqual(g._termine_aus_html(HTML, date(2026, 11, 28), date(2026, 11, 30)), [])


FIX = Path(__file__).parent / "fixtures"
LISTE = (FIX / "ghh_ausstellung_2026-12-29.html").read_text(encoding="utf-8")
FEBRUAR = (FIX / "ghh_monat_februar_2026-12-29.html").read_text(encoding="utf-8")
HEUTE = date(2026, 12, 29)
ENDE = date(2027, 4, 28)   # 120 Tage


class AusstellungenTest(unittest.TestCase):
    """Plan Ausstellungen Häuser 2, Schritt 1 (Liste g-h-h.de/ausstellung vom 29.12.2026)."""

    def setUp(self):
        self.liste = g._ausstellungen_aus_html(LISTE, HEUTE, ENDE)

    def test_drei_laufzeiten_ohne_uhrzeit(self):
        self.assertEqual([(e["titel"], e["datum"], e["datum_bis"], e["ende_offen"], e["uhrzeit"]) for e in self.liste], [
            ("Taras Polataiko – Ein Künstler als Archäologe auf der Suche nach dem alten Czernowitz",
             "2026-11-20", "2027-01-29", False, None),
            ("Diary. Sammlung neu entdeckt VI.", "2027-02-16", "2027-03-29", False, None),
            ("»Nicht gegeneinander, sondern miteinander – 35 Jahre deutsch-polnischer Nachbarschaftsvertrag«",
             "2027-03-03", "2027-03-31", False, None),
        ])
        taras = self.liste[0]
        self.assertEqual(taras["quelle_url"], "https://www.g-h-h.de/veranstaltung/"
                         "taras-polataiko-ein-kuenstler-als-archaeologe-auf-der-suche-nach-dem-alten-czernowitz")
        self.assertTrue(taras["bild_url"].startswith("https://www.g-h-h.de/fileadmin/"))
        self.assertEqual((taras["ort"], taras["kategorie"], taras["quelle_name"]),
                         ("Gerhart Hauptmann Haus", "kultur", "Gerhart Hauptmann Haus"))
        for e in self.liste:
            for feld in PFLICHT:
                self.assertTrue(e[feld], f"{feld} leer in {e}")

    def test_beginn_vor_heute_bleibt(self):
        # Befund 1 des Plans: laufende Schau (Beginn 20.11.) nicht nach „heute ≤ datum“ verwerfen
        self.assertEqual(self.liste[0]["datum"], "2026-11-20")

    def test_fenster(self):
        # Ende vor heute → weg; Beginn nach dem Fensterende → weg
        self.assertEqual([e["datum"] for e in g._ausstellungen_aus_html(LISTE, date(2027, 2, 1), date(2027, 2, 20))],
                         ["2027-02-16"])
        self.assertEqual(g._ausstellungen_aus_html(LISTE, HEUTE, date(2027, 1, 31))[1:], [])

    def test_monatsseite_ohne_zweite_zeile(self):
        # Die Monatsseiten führen Taras Polataiko als Zeitraum – der bleibt übersprungen (keine zweite Zeile)
        self.assertFalse([e for e in g._termine_aus_html(HTML, date(2026, 11, 24), date(2027, 3, 24))
                          if "Polataiko" in e["titel"]])

    def test_eroeffnung_bleibt_termin(self):
        # E2: „Ausstellungseröffnung: …“ am 15.02. 19 Uhr ist ein Termin (vorher von _NICHT_TERMIN verworfen)
        termine = g._termine_aus_html(FEBRUAR, HEUTE, ENDE)
        eroeffnung = [e for e in termine if e["titel"].startswith("Ausstellungseröffnung")]
        self.assertEqual([(e["titel"], e["datum"], e["uhrzeit"]) for e in eroeffnung],
                         [("Ausstellungseröffnung: Diary.", "2027-02-15", "19:00")])   # Titel = h2 wie bei allen Terminen
        self.assertNotIn("datum_bis", eroeffnung[0])

    def test_ohne_ende_ausgelassen(self):
        html = LISTE.replace('itemprop="dateEnd"', 'itemprop="x"')
        self.assertEqual(g._ausstellungen_aus_html(html, HEUTE, ENDE), [])


class ScrapeTest(unittest.TestCase):
    """Einbau in scrape() (Cursor-Prüfung Schritt 1, Befund niedrig): mit Liste Laufzeiten dazu, ohne nur Termine."""

    def laufen(self, liste):
        from unittest import mock

        def abrufen(url, *_a, **_k):
            return liste if url == g.AUSSTELLUNG_URL else FEBRUAR

        class Tag(date):
            @classmethod
            def today(cls):
                return HEUTE

        with mock.patch.object(g, "seite_abrufen", side_effect=abrufen), mock.patch.object(g, "date", Tag), \
                mock.patch.object(g, "vorschau_ende", return_value=ENDE):
            return g.scrape()

    def test_mit_liste(self):
        events = self.laufen(LISTE)
        self.assertEqual(len([e for e in events if e.get("datum_bis")]), 3)
        self.assertTrue(any(e["titel"].startswith("Ausstellungseröffnung") for e in events))

    def test_liste_nicht_erreichbar(self):
        with self.assertLogs(g.logger, "WARNING") as log:
            events = self.laufen(None)
        self.assertTrue(events)
        self.assertFalse([e for e in events if e.get("datum_bis")])
        self.assertTrue(any("Ausstellungsliste" in z for z in log.output))


if __name__ == "__main__":
    unittest.main()
