"""Tests für den Scraper Goethe-Museum (Quellen-Ausbau V1, ohne Netz).
python -m unittest tests.test_goethe_museum"""
import unittest
from datetime import date
from pathlib import Path

from scraper.tier2 import goethe_museum as g

HTML = (Path(__file__).parent / "fixtures" / "goethe_museum_kalender.html").read_text(encoding="utf-8")
PFLICHT = ("titel", "datum", "ort", "adresse", "kategorie", "quelle_name", "quelle_url", "status")
FELDER = {"titel", "datum", "uhrzeit", "ort", "adresse", "kategorie", "beschreibung", "preis", "quelle_name",
          "quelle_url", "bild_url", "bild_generiert", "status"}


class GoetheMuseumTest(unittest.TestCase):
    def setUp(self):
        alle = g._termine_aus_html(HTML, date(2026, 11, 24), date(2027, 3, 24))
        self.events = [e for e in alle if not e.get("datum_bis")]   # Ausstellungen: Klasse AusstellungenTest
        self.laufzeiten = [e for e in alle if e.get("datum_bis")]

    def test_termine_aus_dem_auszug(self):
        self.assertEqual(len(self.events), 4)
        self.assertEqual(len(self.laufzeiten), 2)   # die zwei Sonderausstellungen des Auszugs (Plan Häuser 2)
        konzert = self.events[0]
        self.assertTrue(konzert["titel"].startswith("Wahlverwandtschaften"))
        self.assertEqual(konzert["datum"], "2026-11-27")
        self.assertEqual(konzert["uhrzeit"], "19:30")
        self.assertEqual(konzert["kategorie"], "musik")   # Untertitel „Ein Konzert der Lehrenden …“
        self.assertEqual(konzert["ort"], "Goethe-Museum")
        self.assertEqual(konzert["adresse"], "Jacobistraße 2, 40211 Düsseldorf")
        slam = self.events[1]
        self.assertEqual(slam["titel"], 'Schnickschnack Poetry Slam "Dead or Alive"')
        self.assertEqual((slam["datum"], slam["uhrzeit"], slam["kategorie"]), ("2026-12-04", "20:00", "kultur"))

    def test_pflichtfelder(self):
        for e in self.events:
            self.assertEqual(set(e), FELDER)
            for feld in PFLICHT:
                self.assertTrue(e[feld], f"{feld} leer in {e}")
            self.assertTrue(e["quelle_url"].startswith("https://www.goethe-museum.de/de/veranstaltung/"))
            self.assertIsNone(e["beschreibung"])
            self.assertFalse(any("Sonderausstellung" in e["titel"] for e in self.events))   # keine als Termin

    def test_fenster_und_pager(self):
        self.assertEqual([e for e in g._termine_aus_html(HTML, date(2026, 12, 14), date(2027, 3, 24))
                          if not e.get("datum_bis")], [])
        self.assertEqual(g._weitere_seiten(HTML), [])
        self.assertEqual(g._weitere_seiten('<a href="/de/veranstaltung/veranstaltungskalender?page=1">2</a>'),
                         [g.LISTE_URL + "?page=1"])


FIX = Path(__file__).parent / "fixtures"
LISTE = (FIX / "goethe_museum_kalender_2026-12-29.html").read_text(encoding="utf-8")
HEUTE = date(2026, 12, 29)
ENDE = date(2027, 4, 28)


class AusstellungenTest(unittest.TestCase):
    """Plan Ausstellungen Häuser 2, Schritt 2 (Liste vom 29.12.2026)."""

    def setUp(self):
        alle = g._termine_aus_html(LISTE, HEUTE, ENDE)
        self.laufzeiten = [e for e in alle if e.get("datum_bis")]
        self.termine = [e for e in alle if not e.get("datum_bis")]

    def test_zwei_laufzeiten_ohne_uhrzeit(self):
        # „03.06.2026 Mittwoch 19:00 Uhr“ ist die Eröffnung – die Laufzeit hat keine Uhrzeit (E1, Befund 2)
        self.assertEqual([(e["titel"], e["datum"], e["datum_bis"], e["ende_offen"], e["uhrzeit"]) for e in self.laufzeiten], [
            ('Sonderausstellung "Aus dem Schatten"', "2026-06-03", "2027-04-30", False, None),
            ('Ruth Weber "SOUVENIR - Erinnern - Finden - Erfinden - Objekte zu Goethe"', "2026-12-13", "2027-02-07",
             False, None),
        ])
        self.assertEqual(self.laufzeiten[0]["quelle_url"],
                         "https://www.goethe-museum.de/de/veranstaltung/sonderausstellung-aus-dem-schatten")

    def test_beginn_vor_heute_bleibt(self):
        self.assertEqual(self.laufzeiten[0]["datum"], "2026-06-03")

    def test_fuehrung_bleibt_termin(self):
        fuehrungen = [(e["datum"], e["uhrzeit"]) for e in self.termine if e["titel"].startswith("Ruth Weber führt")]
        self.assertEqual(fuehrungen, [("2027-01-23", "15:00"), ("2027-01-31", "12:00")])

    def test_fenster(self):
        # Ende vor heute → weg (Ruth Weber endet 07.02.); Beginn nach dem Fensterende → weg
        spaeter = [e["titel"][:10] for e in g._termine_aus_html(LISTE, date(2027, 2, 10), date(2027, 6, 1))
                   if e.get("datum_bis")]
        self.assertEqual(spaeter, ["Sonderauss"])
        self.assertEqual([e for e in g._termine_aus_html(LISTE, date(2026, 5, 1), date(2026, 5, 31))
                          if e.get("datum_bis")], [])

    def test_bild_nur_vom_haus(self):
        html = (FIX / "goethe_museum_detail_weber_2026-12-29.html").read_text(encoding="utf-8")
        self.assertTrue(g._og_bild(html).startswith("https://www.goethe-museum.de/sites/default/files/"))
        self.assertIsNone(g._og_bild('<meta property="og:image" content="https://cdn.example.com/a.jpg">'))
        self.assertIsNone(g._og_bild(None))

    def test_visit_laufzeit_wird_eine_zeile(self):
        # E3: VisitDüsseldorf führt „Ruth Weber: Souvenir - Objekte zu Goethe“ 13.12.–07.02. (gleicher Beginn)
        from pipeline.deduplication import deduplizieren
        haus = dict(self.laufzeiten[1], _scraper=g.QUELLE_NAME)
        visit = {"titel": "Ruth Weber: Souvenir - Objekte zu Goethe", "datum": "2026-12-13", "datum_bis": "2027-02-07",
                 "uhrzeit": None, "ort": "Goethe-Museum/Schloss Jägerhof", "kategorie": "kultur",
                 "quelle_name": "VisitDüsseldorf", "_scraper": "VisitDüsseldorf",
                 "quelle_url": "https://www.visitduesseldorf.de/event/ruth-weber-souvenir"}
        ergebnis = deduplizieren([visit, haus])
        self.assertEqual(len(ergebnis), 1)
        self.assertEqual(ergebnis[0]["quelle_name"], g.QUELLE_NAME)

    def test_visit_zeile_beim_speichern_uebernommen(self):
        # Cursor-Prüfung Schritt 2 (Befund niedrig): die gespeicherte Visit-Zeile wird übernommen, keine zweite Zeile
        from unittest import mock
        from database import client
        from tests.test_uhrzeit_verlegt_2026_12_10 import FakeDb, sichtbar
        visit = {"id": "v", "titel": "Ruth Weber: Souvenir - Objekte zu Goethe", "datum": "2026-12-13",
                 "datum_bis": "2027-02-07", "ende_offen": False, "uhrzeit": None, "ort": "Goethe-Museum/Schloss Jägerhof",
                 "kategorie": "kultur", "quelle_name": "VisitDüsseldorf", "slug": "ruth-weber-souvenir-2026-12-13",
                 "quelle_url": "https://www.visitduesseldorf.de/event/ruth-weber-souvenir", "abgelehnt": False,
                 "redaktion_felder": None, "erstellt_am": "2026-12-14T05:00:00+00:00",
                 "quellen": [{"name": "VisitDüsseldorf", "url": "https://www.visitduesseldorf.de/event/ruth-weber-souvenir",
                              "rang": 3, "zuletzt": "2026-12-28T05:00:00+00:00"}]}
        db = FakeDb([visit])
        haus = {k: v for k, v in self.laufzeiten[1].items()}
        tagesbestand = lambda _db, datum, _cache: [dict(z) for z in db.tabellen["events"] if z["datum"] == datum]  # noqa: E731
        with mock.patch.object(client, "get_supabase_client", return_value=db), \
                mock.patch.object(client, "_tagesbestand", side_effect=tagesbestand), \
                mock.patch.object(client, "_ende_spalte_pruefen", lambda _db: client._ENDE_SPALTE.update(da=True)), \
                mock.patch.object(client, "_spalte_pruefen", lambda *a, **k: True), \
                mock.patch.object(client.time, "sleep"):
            for _ in range(2):   # zweiter Lauf legt keine weitere Zeile an
                client.events_speichern([dict(haus)])
        zeilen = sichtbar(db)
        self.assertEqual([(z["id"], z["quelle_name"], z["slug"], z["datum_bis"]) for z in zeilen],
                         [("v", g.QUELLE_NAME, "ruth-weber-souvenir-2026-12-13", "2027-02-07")])
        self.assertEqual(zeilen[0]["quelle_url"], haus["quelle_url"])


class ScrapeTest(unittest.TestCase):
    def test_bilder_der_ausstellungen(self):
        from unittest import mock
        # Detailseite „Aus dem Schatten“ erreichbar, Ruth Weber nicht (None)
        details = {"https://www.goethe-museum.de/de/veranstaltung/sonderausstellung-aus-dem-schatten":
                   (FIX / "goethe_museum_detail_schatten_2026-12-29.html").read_text(encoding="utf-8")}
        aufrufe = []

        def abrufen(url, *_a, **_k):
            aufrufe.append(url)
            return LISTE if url == g.LISTE_URL else details.get(url)

        class Tag(date):
            @classmethod
            def today(cls):
                return HEUTE

        with mock.patch.object(g, "seite_abrufen", side_effect=abrufen), mock.patch.object(g, "date", Tag), \
                mock.patch.object(g, "vorschau_ende", return_value=ENDE):
            events = g.scrape()
        laufzeiten = {e["titel"][:20]: e["bild_url"] for e in events if e.get("datum_bis")}
        self.assertTrue(laufzeiten['Sonderausstellung "A'].endswith("schau_slider_26_ff.jpg?itok=r41vhxtY"))
        self.assertIsNone(laufzeiten['Ruth Weber "SOUVENIR'])   # Detailseite nicht erreichbar → ohne Bild
        self.assertEqual(len(aufrufe), 3)   # Liste + 2 Detailseiten, keine für Termine
        self.assertTrue(all(e["bild_url"] is None for e in events if not e.get("datum_bis")))


if __name__ == "__main__":
    unittest.main()
