"""
test_insel_hombroich.py – Tests für scraper/tier2/insel_hombroich.py ohne Netz.
Fixture: tests/fixtures/insel_hombroich_events.json (Auszug aus der Tribe-API vom 24.11.2026, gekürzt).
"""
import json
import unittest
from datetime import date
from pathlib import Path

from scraper.tier2 import insel_hombroich as modul

FIXTURE = Path(__file__).parent / "fixtures" / "insel_hombroich_events.json"
KATEGORIEN = {"musik", "kultur", "food", "sport", "outdoor", "stadtfuehrung", "community", "nightlife", "family",
              "dating", "sonstiges"}


def _roh() -> list[dict]:
    return json.loads(FIXTURE.read_text(encoding="utf-8"))["events"]


class TestInselHombroich(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.events = modul._termine_aus_api(_roh(), date(2025, 1, 1), date(2027, 12, 31))
        cls.nach_titel = {e["titel"]: e for e in cls.events}

    def test_anzahl_und_pflichtfelder(self):
        self.assertEqual(len(self.events), 9)
        for e in self.events:
            for feld in ("titel", "datum", "ort", "adresse", "kategorie", "quelle_name", "quelle_url", "status"):
                self.assertTrue(e[feld], f"{feld} leer in {e}")
            self.assertIn(e["kategorie"], KATEGORIEN)
            self.assertTrue(e["quelle_url"].startswith("https://www.inselhombroich.de/"))
            self.assertIsNone(e["beschreibung"])
            self.assertFalse(e["bild_generiert"])
            self.assertEqual(e["quelle_name"], "Insel Hombroich")

    def test_konzert_raketenstation(self):
        e = self.nach_titel["Konzert: Leonkoro Quartett"]
        self.assertEqual(e["datum"], "2025-09-28")
        self.assertEqual(e["uhrzeit"], "11:00")
        self.assertEqual(e["ort"], "Raketenstation Hombroich")
        self.assertEqual(e["adresse"], "Raketenstation Hombroich 4, 41472 Neuss")
        self.assertEqual(e["kategorie"], "musik")

    def test_doppelter_eintrag_nur_einmal(self):
        self.assertEqual(sum(1 for e in self.events if e["titel"] == "Konzert: Leonkoro Quartett"), 1)

    def test_museum_und_familie(self):
        e = next(e for e in self.events if e["titel"].startswith("Das Dschungelfest"))
        self.assertEqual(e["ort"], "Museum Insel Hombroich")
        self.assertEqual(e["adresse"], "Minkel 2, 41472 Neuss")
        self.assertEqual(e["kategorie"], "family")

    def test_fuehrung_kultur(self):
        e = self.nach_titel["Führungen im Thomas Kling Archiv"]
        self.assertEqual((e["datum"], e["uhrzeit"], e["kategorie"]), ("2026-12-04", "15:00", "kultur"))
        self.assertEqual(e["ort"], "Raketenstation Hombroich")

    def test_mehrtaegig_ganztags(self):
        e = self.nach_titel["20. Inselfestival"]
        self.assertIsNone(e["uhrzeit"])
        self.assertEqual(e["datum_bis"], "2025-06-09")

    def test_englisch_und_ausstellungen_ausgelassen(self):
        titel = " ".join(self.nach_titel)
        self.assertNotIn("Guided tours", titel)
        self.assertNotIn("Wachhaus", titel)
        self.assertNotIn("Was Jetzt Ist", titel)
        self.assertNotIn("Skulpturenhalle", titel)

    def test_zeitfenster(self):
        events = modul._termine_aus_api(_roh(), date(2026, 11, 24), date(2027, 3, 24))
        self.assertEqual([e["titel"] for e in events], ["Führungen im Thomas Kling Archiv"])

    def test_ort_regel(self):
        self.assertEqual(modul._ort_und_adresse({"venue": [{"venue": "Siza-Pavillon, Raketenstation"}]})[0],
                         "Raketenstation Hombroich")
        self.assertEqual(modul._ort_und_adresse({"venue": []})[0], "Museum Insel Hombroich")
        self.assertIsNone(modul._ort_und_adresse({"venue": {"venue": "Langen Foundation"}}))


# --- Ausstellungen (Plan Ausstellungen Häuser 2, Schritt 3) -------------------------------------------------------
FIX = Path(__file__).parent / "fixtures"
S1 = (FIX / "insel_hombroich_ausstellungen_s1.json").read_text(encoding="utf-8")
S2 = (FIX / "insel_hombroich_ausstellungen_s2.json").read_text(encoding="utf-8")
HEUTE = date(2026, 12, 29)
ENDE = date(2027, 4, 28)


def _tage() -> list[dict]:
    return json.loads(S1)["events"] + json.loads(S2)["events"]


class AusstellungenTest(unittest.TestCase):
    def test_laufzeiten_aus_zwei_seiten(self):
        # Ende (04.04./28.02.) steht nur auf Seite 2, Beginn nur auf Seite 1; uhrzeit None trotz 10:00/12:00 (E1)
        self.assertEqual([(e["titel"], e["datum"], e["datum_bis"], e["ende_offen"], e["uhrzeit"], e["ort"])
                          for e in modul._ausstellungen_aus_api(_tage(), HEUTE, ENDE)], [
            ("Was Jetzt Ist – 30 Jahre Raketenstation Hombroich", "2026-09-06", "2027-04-04", False, None,
             modul.ORT_RAKETENSTATION),
            ("if the balloon went up …", "2026-09-06", "2027-04-04", False, None, modul.ORT_RAKETENSTATION),
            ("Wachhaus #24: Lillith Sachsenhauser", "2027-01-10", "2027-02-28", False, None, modul.ORT_RAKETENSTATION),
        ])

    def test_felder(self):
        e = modul._ausstellungen_aus_api(_tage(), HEUTE, ENDE)[1]
        self.assertEqual(e["quelle_url"], "https://www.inselhombroich.de/event/if-the-balloon-wnet-up/")
        self.assertTrue(e["bild_url"].startswith("https://www.inselhombroich.de/wp-content/uploads/"))
        self.assertEqual((e["kategorie"], e["quelle_name"], e["adresse"]),
                         ("kultur", modul.QUELLE_NAME, modul.ADRESSE_RAKETENSTATION))

    def test_beginn_vor_heute_bleibt(self):
        # Befund 8: vergangene Öffnungstage zählen, der Beginn ist nicht der Lauftag
        self.assertEqual(modul._ausstellungen_aus_api(_tage(), HEUTE, ENDE)[0]["datum"], "2026-09-06")

    def test_eroeffnung_ohne_jahr_vor_dem_rueckblick(self):
        # „Eröffnung am 19. April“, frühester gesehener Öffnungstag 04.07.2026 → 19.04.2026 (Befund 5)
        sommer = {e["titel"][:20]: e for e in modul._ausstellungen_aus_api(_tage(), date(2026, 7, 5), ENDE)}
        self.assertEqual((sommer["Vom Sperrgebiet zum "]["datum"], sommer["Vom Sperrgebiet zum "]["datum_bis"]),
                         ("2026-04-19", "2026-08-09"))

    def test_eroeffnung_formen(self):
        f = date(2027, 1, 10)
        self.assertEqual(modul._eroeffnung("<p>Eröffnung am 10. Januar, 16 Uhr</p>", f), date(2027, 1, 10))
        self.assertEqual(modul._eroeffnung("<p>Eröffnung: 6. September 2026 Fr–So</p>", f), date(2026, 9, 6))
        self.assertEqual(modul._eroeffnung("Eröffnung am 20. Dezember", f), date(2026, 12, 20))   # Jahr davor
        self.assertEqual(modul._eroeffnung("Er\u00adöffnung am 1. No\u00advember", date(2026, 11, 1)), date(2026, 11, 1))
        # Befund 9: „Eröffnung des Projektes …“ ist kein Eröffnungsdatum
        self.assertIsNone(modul._eroeffnung("<p>Eröffnung des Projektes daylight der Gastkünstlerinnen am "
                                            "12. September</p>", f))
        self.assertIsNone(modul._eroeffnung(None, f))

    def test_gegenfall_ohne_eroeffnungsdatum(self):
        tage = [dict(e, description="<p>Eröffnung des Projektes daylight am 1. September</p>") for e in _tage()
                if "if-the-balloon" in e["url"]]
        self.assertEqual(modul._ausstellungen_aus_api(tage, HEUTE, ENDE)[0]["datum"], "2026-09-06")   # frühester Tag

    def test_eroeffnung_nie_nach_dem_ersten_oeffnungstag(self):
        tage = [dict(e, description="<p>Eröffnung: 20. September 2026</p>") for e in _tage()
                if "if-the-balloon" in e["url"]]
        self.assertEqual(modul._ausstellungen_aus_api(tage, HEUTE, ENDE)[0]["datum"], "2026-09-06")

    def test_fremder_ort_englisch_und_vorbei_bleiben_weg(self):
        englisch = [dict(e, categories=[{"id": 72, "slug": "ausstellung-en", "parent": 71}],
                         title="EN " + e["title"]) for e in _tage()]
        titel = [e["titel"] for e in modul._ausstellungen_aus_api(_tage() + englisch, HEUTE, ENDE)]
        self.assertEqual(len(titel), 3)
        self.assertFalse([x for x in titel if x.startswith("EN ") or "Skulpturenhalle" in x or "Frauen" in x])
        self.assertNotIn("Wachhaus #23: Sumin Shin", titel)   # Ende 27.12. vor heute

    def test_zwei_slugs_eine_zeile(self):
        # Wachhaus #22 steht unter zwei Slugs (09-06..09-14 und 09-06..10-25) → eine Zeile (D6)
        zeilen = [e for e in modul._ausstellungen_aus_api(_tage(), date(2026, 9, 7), ENDE) if "#22" in e["titel"]]
        self.assertEqual([(e["datum"], e["datum_bis"]) for e in zeilen], [("2026-09-06", "2026-10-25")])

    def test_wiederauflage_bleibt_eigene_zeile(self):
        # Cursor-Prüfung Schritt 3 (Befund niedrig): gleicher Titel + Ort, neuer Slug Monate später → zwei Zeilen
        alt = [e for e in _tage() if "/wachhaus-22-niels-faessle-2/" in e["url"]]
        neu = [dict(e, url=e["url"].replace("faessle-2/2026-09", "faessle-3/2026-12").replace("faessle-2/2026-10",
                                                                                              "faessle-3/2027-01"),
                    start_date=e["start_date"].replace("2026-09", "2026-12").replace("2026-10", "2027-01"))
               for e in alt]
        zeilen = modul._ausstellungen_aus_api(alt + neu, date(2026, 9, 7), ENDE)
        self.assertEqual(len(zeilen), 2)
        self.assertEqual(zeilen[1]["quelle_url"], "https://www.inselhombroich.de/event/wachhaus-22-niels-faessle-3/")

    def test_fenster(self):
        self.assertEqual([e["titel"][:11] for e in modul._ausstellungen_aus_api(_tage(), HEUTE, date(2027, 1, 9))],
                         ["Was Jetzt I", "if the ball"])   # Wachhaus #24 beginnt nach dem Fensterende


class AusstellungenAbrufTest(unittest.TestCase):
    """Nur vollständige Abfragen zählen (Befund 4)."""

    def abrufen(self, seiten: dict):
        from unittest import mock
        aufrufe = []

        def antwort(url, *_a, **_k):
            aufrufe.append(url)
            nr = int(url.split("&page=")[1].split("&")[0])
            return seiten(nr) if callable(seiten) else seiten.get(nr)

        with mock.patch.object(modul, "seite_abrufen", side_effect=antwort):
            ergebnis = modul._ausstellungen_abrufen(date(2026, 7, 2))
        return ergebnis, aufrufe

    def test_vollstaendig(self):
        tage, aufrufe = self.abrufen({1: S1, 2: S2})
        self.assertEqual(len(tage), len(_tage()))
        self.assertEqual(len(aufrufe), 2)
        self.assertIn("categories=20", aufrufe[0])
        self.assertIn("start_date=2026-07-02", aufrufe[0])
        self.assertNotIn("end_date", aufrufe[0])

    def test_fehlende_mittlere_seite(self):
        drei = json.dumps(dict(json.loads(S1), total_pages=3))
        with self.assertLogs(modul.logger, "WARNING") as log:
            tage, _ = self.abrufen({1: drei, 2: None, 3: S2})
        self.assertIsNone(tage)
        self.assertTrue(any("unvollständig" in z for z in log.output))

    def test_kein_json(self):
        with self.assertLogs(modul.logger, "WARNING"):
            self.assertIsNone(self.abrufen({1: S1, 2: "<html>Wartung</html>"})[0])

    def test_grenze_25(self):
        endlos = json.dumps(dict(json.loads(S1), total_pages=30))
        with self.assertLogs(modul.logger, "WARNING") as log:
            tage, aufrufe = self.abrufen(lambda _nr: endlos)
        self.assertIsNone(tage)
        self.assertEqual(len(aufrufe), modul.MAX_SEITEN_AUSSTELLUNG)
        self.assertTrue(any("mehr als 25 Seiten" in z for z in log.output))

    def test_scrape_termine_laufen_ohne_ausstellungen(self):
        from unittest import mock
        termine = FIXTURE.read_text(encoding="utf-8")

        def antwort(url, *_a, **_k):
            if "categories=20" in url:
                return None   # Ausstellungen nicht erreichbar
            return termine

        class Tag(date):
            @classmethod
            def today(cls):
                return date(2025, 1, 1)

        with mock.patch.object(modul, "seite_abrufen", side_effect=antwort), mock.patch.object(modul, "date", Tag), \
                mock.patch.object(modul, "vorschau_ende", return_value=date(2027, 12, 31)), \
                self.assertLogs(modul.logger, "WARNING"):
            events = modul.scrape()
        self.assertEqual(len(events), 9)   # dieselben Termine wie ohne Ausstellungs-Abfrage
        self.assertEqual([e["titel"] for e in events],
                         [e["titel"] for e in modul._termine_aus_api(_roh(), date(2025, 1, 1), date(2027, 12, 31))])

    def test_scrape_mit_ausstellungen(self):
        from unittest import mock
        termine = FIXTURE.read_text(encoding="utf-8")

        def antwort(url, *_a, **_k):
            if "categories=20" in url:
                return S1 if "&page=1&" in url else S2
            return termine

        class Tag(date):
            @classmethod
            def today(cls):
                return HEUTE

        with mock.patch.object(modul, "seite_abrufen", side_effect=antwort), mock.patch.object(modul, "date", Tag), \
                mock.patch.object(modul, "vorschau_ende", return_value=ENDE):
            events = modul.scrape()
        self.assertEqual(len([e for e in events if e["quelle_url"].endswith("/event/if-the-balloon-wnet-up/")]), 1)


if __name__ == "__main__":
    unittest.main()
