"""Tests für die Dauerangebote (Plan docs/plan-dauerangebote-2027-01-01.md, E1–E5, E9).

python -m unittest tests.test_dauerangebote
"""
import unittest
from datetime import date, timedelta

from bs4 import BeautifulSoup

from pipeline import dauerangebote
from scraper.tier1 import rausgegangen
from tests.test_uhrzeit_verlegt_2026_12_10 import FakeDb, sichtbar, speichern

HEUTE = date.today()
MORGEN = (HEUTE + timedelta(days=1)).isoformat()
UEBERMORGEN = (HEUTE + timedelta(days=2)).isoformat()
GESTERN = (HEUTE - timedelta(days=1)).isoformat()
URL = "https://rausgegangen.de/events/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone-{}/"


def kachel(titel="True Crime Fälle auf der Kö: Tour zu wahren Kriminalfällen", zeit="00:00 Uhr",
           badge="Stadtführungen", nr=924):
    html = f"""<a class="event-tile" href="/events/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone-{nr}/">
      <p data-testid="event-tile-datetime"><span>Morgen, 2. Jan |</span><span>{zeit}</span></p>
      <span data-testid="event-tile-name">{titel}</span>
      <p class="mb-0 text-sm text-bw-medium truncate">Königsallee</p>
      <p class="mb-0 text-sm text-primary truncate">ab 14,90 €</p>
      <span data-testid="badge-category"><span>{badge}</span></span></a>"""
    return BeautifulSoup(html, "html.parser").select_one("a.event-tile")


class ScraperTest(unittest.TestCase):
    """E1, E2, E9 in scraper/tier1/rausgegangen.py."""

    def test_mitternacht_ist_keine_uhrzeit_mit_merker(self):
        e = rausgegangen._event_aus_karte(kachel(), HEUTE)
        self.assertIsNone(e["uhrzeit"])
        self.assertTrue(e[rausgegangen.DAUER_KANDIDAT])
        self.assertEqual(e["datum"], MORGEN)

    def test_party_um_mitternacht_bleibt(self):
        e = rausgegangen._event_aus_karte(kachel(titel="Neujahrsparty", badge="Party"), HEUTE)
        self.assertEqual(e["uhrzeit"], "00:00")
        self.assertNotIn(rausgegangen.DAUER_KANDIDAT, e)

    def test_echte_uhrzeit_bleibt(self):
        e = rausgegangen._event_aus_karte(kachel(zeit="19:00 Uhr"), HEUTE)
        self.assertEqual(e["uhrzeit"], "19:00")
        self.assertNotIn(rausgegangen.DAUER_KANDIDAT, e)

    def test_geschlossen_ist_kein_event(self):
        self.assertIsNone(rausgegangen._event_aus_karte(kachel(titel="Geschlossen"), HEUTE))
        self.assertIsNotNone(rausgegangen._event_aus_karte(kachel(titel="Geschlossene Gesellschaft"), HEUTE))


class BausteinTest(unittest.TestCase):
    """pipeline/dauerangebote.py."""

    def test_url_stamm(self):
        self.assertEqual(dauerangebote.url_stamm(URL.format(883)), dauerangebote.url_stamm(URL.format(924)))
        self.assertEqual(dauerangebote.url_stamm(URL.format(924)),
                         "/events/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone")
        self.assertEqual(dauerangebote.url_stamm("https://rausgegangen.de/events/oberkassel-tour-0/"),
                         "/events/oberkassel-tour")
        for leer in (None, "", "https://rausgegangen.de/duesseldorf/", "https://rausgegangen.de/events/-5/"):
            with self.subTest(leer):
                self.assertIsNone(dauerangebote.url_stamm(leer))

    def zeile(self, **mehr):
        return {"id": "a", "titel": "True Crime Fälle auf der Kö - Tour mit deinem Smartphone", "datum": GESTERN,
                "datum_bis": None, "uhrzeit": "00:00:00", "uhrzeit_hinweis": None, "ort": "Königsallee",
                "quelle_url": URL.format(883), "abgelehnt": False, "redaktion_felder": [], **mehr}

    def neu(self, **mehr):
        return {"titel": "True Crime Fälle auf der Kö: Tour zu wahren Kriminalfällen", "datum": MORGEN,
                "ort": "Königsallee", "quelle_url": URL.format(924), "bild_url": "https://bild/neu.jpg", **mehr}

    def test_erste_sichtung(self):
        self.assertEqual(dauerangebote.passende([], self.neu()), (None, None))
        # gleicher Tag zählt nicht als frühere Sichtung
        self.assertEqual(dauerangebote.passende([self.zeile(datum=MORGEN)], self.neu()), (None, None))

    def test_fruehere_tageszeile_wird_umgewandelt(self):
        alt, juenger = self.zeile(id="alt", datum="2026-12-01"), self.zeile(id="jung")
        dauer, frueher = dauerangebote.passende([alt, juenger], self.neu())
        self.assertIsNone(dauer)
        self.assertEqual(frueher["id"], "jung")
        update = dauerangebote.update_bauen(frueher, self.neu(), umwandeln=True)
        self.assertEqual(update["uhrzeit_hinweis"], "jederzeit")
        self.assertIsNone(update["uhrzeit"])
        self.assertIs(update["ende_offen"], True)
        self.assertEqual(update["datum_bis"], dauerangebote.laufzeit_ende(MORGEN))
        self.assertEqual(update["titel"], self.neu()["titel"])
        self.assertEqual(update["quelle_url"], URL.format(924))

    def test_dauerzeile_geht_vor_und_wird_verlaengert(self):
        dauer_z = self.zeile(id="dauer", uhrzeit=None, uhrzeit_hinweis="jederzeit", datum="2026-12-01",
                             datum_bis=dauerangebote.laufzeit_ende(GESTERN), ende_offen=True)
        dauer, frueher = dauerangebote.passende([self.zeile(), dauer_z], self.neu())
        self.assertEqual((dauer["id"], frueher), ("dauer", None))
        update = dauerangebote.update_bauen(dauer, self.neu(), umwandeln=False)
        self.assertEqual(update["datum_bis"], dauerangebote.laufzeit_ende(MORGEN))
        self.assertNotIn("uhrzeit_hinweis", update)

    def test_ende_wandert_nie_zurueck(self):
        dauer_z = self.zeile(uhrzeit=None, uhrzeit_hinweis="jederzeit", datum_bis="2099-01-01")
        self.assertNotIn("datum_bis", dauerangebote.update_bauen(dauer_z, self.neu(), umwandeln=False))

    def test_anderer_ort_und_ausgeblendet_zaehlen_nicht(self):
        self.assertEqual(dauerangebote.passende([self.zeile(ort="Schadowstraße")], self.neu()), (None, None))
        self.assertEqual(dauerangebote.passende([self.zeile(abgelehnt=True)], self.neu()), (None, None))

    def test_redaktion_bleibt(self):
        z = self.zeile(redaktion_felder=["titel", "uhrzeit_hinweis"])
        update = dauerangebote.update_bauen(z, self.neu(), umwandeln=True)
        self.assertNotIn("titel", update)
        self.assertNotIn("uhrzeit_hinweis", update)
        self.assertIn("bild_url", update)


def rg_event(tag, nr, titel="True Crime Fälle auf der Kö: Tour zu wahren Kriminalfällen", merker=True):
    e = {"titel": titel, "datum": tag, "uhrzeit": None, "ort": "Königsallee", "kategorie": "stadtfuehrung",
         "quelle_name": "Rausgegangen", "quelle_url": URL.format(nr), "bild_url": f"https://bild/{nr}.jpg",
         "preis": "ab 14,90 €", "datum_bis": None, "status": "neu"}
    if merker:
        e["_dauer_kandidat"] = True
    return e


class SpeichernTest(unittest.TestCase):
    """database/client.events_speichern mit dem Dauerangebot-Schritt (E3, E4)."""

    def test_drei_laeufe_eine_zeile(self):
        db = FakeDb([])
        speichern(db, [rg_event(MORGEN, 900)])
        self.assertEqual([(z["datum"], z["uhrzeit"]) for z in sichtbar(db)], [(MORGEN, None)])

        with self.assertLogs("database.client", level="WARNING") as log:
            ergebnis = speichern(db, [rg_event(UEBERMORGEN, 901, titel="True Crime Kö – neu")])
        self.assertEqual(ergebnis["gespeichert"], 0)
        self.assertTrue(any("Dauerangebot erkannt" in z for z in log.output))
        zeilen = sichtbar(db)
        self.assertEqual(len(zeilen), 1)
        z = zeilen[0]
        self.assertEqual((z["datum"], z["uhrzeit"], z["uhrzeit_hinweis"], z["ende_offen"]),
                         (MORGEN, None, "jederzeit", True))
        self.assertEqual(z["datum_bis"], dauerangebote.laufzeit_ende(UEBERMORGEN))
        self.assertEqual((z["titel"], z["quelle_url"]), ("True Crime Kö – neu", URL.format(901)))

        spaeter = (HEUTE + timedelta(days=5)).isoformat()
        speichern(db, [rg_event(spaeter, 905)])
        zeilen = sichtbar(db)
        self.assertEqual(len(zeilen), 1)
        self.assertEqual(zeilen[0]["datum_bis"], dauerangebote.laufzeit_ende(spaeter))

    def test_ohne_merker_normaler_weg(self):
        db = FakeDb([])
        speichern(db, [rg_event(MORGEN, 900, merker=False)])
        speichern(db, [rg_event(UEBERMORGEN, 901, merker=False)])
        self.assertEqual(len(sichtbar(db)), 2)
        self.assertTrue(all(not z.get("uhrzeit_hinweis") for z in sichtbar(db)))


if __name__ == "__main__":
    unittest.main()
