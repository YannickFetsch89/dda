"""
Befunde 19.12.2026 (Sichtung der Ausblick-Highlights):
1. d-live stellte die Bildadressen von .jpg/.png auf .webp um; gespeicherte Adressen lieferten 404, weil die
   Anreicherung ein vorhandenes Bild nie ersetzte. Jetzt gilt die neue Adresse, wenn sie von der Hauptquelle der Zeile
   für denselben Termin kommt (_gleiche_hauptquelle).
2. Schauspielhaus: ein nacktes „frei“ im Text des ganzen Tages machte Stücke „kostenlos“ (Hobbit 23.12. wegen
   „Freies Training“ der Freestyle Session). Jetzt zählt das Preisfeld der Vorstellung.
python -m unittest tests.test_bild_und_preis_2026_12_19
"""
import unittest
from datetime import date
from unittest import mock
from pathlib import Path

from bs4 import BeautifulSoup

from database.client import _anreicherungs_update_bauen
from scraper.tier2 import schauspielhaus as s

ALT = "https://www.d-live.de/fileadmin/_processed_/e/7/csm_20270303-F95-AA_ff1b704687.jpg"
NEU = "https://www.d-live.de/fileadmin/_processed_/e/7/csm_20270303-F95-AA_ff1b704687.webp"
URL = "https://www.merkur-spiel-arena.de/event/fortuna-aachen"


def zeile(**extra):
    return {"id": "x", "titel": "Fortuna Düsseldorf - Alemannia Aachen", "quelle_name": "d-live", "quelle_url": URL,
            "bild_url": ALT, "redaktion_felder": None, **extra}


def lieferung(**extra):
    return {"titel": "Fortuna Düsseldorf - Alemannia Aachen", "quelle_name": "d-live", "quelle_url": URL,
            "bild_url": NEU, **extra}


class BildErneuernTest(unittest.TestCase):
    def test_hauptquelle_erneuert_ihre_bildadresse(self):
        self.assertEqual(_anreicherungs_update_bauen(zeile(), lieferung(), rang_neu=1).get("bild_url"), NEU)

    def test_gleiche_adresse_kein_update(self):
        self.assertNotIn("bild_url", _anreicherungs_update_bauen(zeile(bild_url=NEU), lieferung(), rang_neu=1))

    def test_andere_quelle_ersetzt_kein_vorhandenes_bild(self):
        rausgegangen = lieferung(quelle_name="Rausgegangen", quelle_url="https://rausgegangen.de/events/x/",
                                 bild_url="https://img.example/anders.jpg")
        self.assertNotIn("bild_url", _anreicherungs_update_bauen(zeile(), rausgegangen, rang_neu=5))

    def test_anderer_termin_derselben_quelle_nicht(self):
        anderer = lieferung(quelle_url="https://www.merkur-spiel-arena.de/event/anderes")
        self.assertNotIn("bild_url", _anreicherungs_update_bauen(zeile(), anderer, rang_neu=1))

    def test_feldschutz_der_redaktion(self):
        self.assertNotIn("bild_url", _anreicherungs_update_bauen(zeile(redaktion_felder=["bild_url"]), lieferung(),
                                                                 rang_neu=1))

    def test_leere_lieferung_loescht_nichts(self):
        self.assertNotIn("bild_url", _anreicherungs_update_bauen(zeile(), lieferung(bild_url=None), rang_neu=1))


class SchauspielhausPreisTest(unittest.TestCase):
    def setUp(self):
        html = (Path(__file__).parent / "fixtures" / "dhaus_tag_2026-12-23.html").read_text(encoding="utf-8")
        soup = BeautifulSoup(html, "html.parser")
        events = [e for c in s._container_aus_soup_extrahieren(soup)
                  if (e := s._event_aus_container(c, date(2026, 12, 19), 2026, 12))]
        # Ein Termin steht in mehreren Containern (Tag und Vorstellung) – alle prüfen, dazu das Ergebnis nach
        # _deduplizieren, wie es gespeichert wird
        self.alle: dict[str, set] = {}
        for e in events:
            self.alle.setdefault(self.stueck(e), set()).add(e["preis"])
        self.gespeichert = {self.stueck(e): e["preis"] for e in s._deduplizieren(events)}

    @staticmethod
    def stueck(event):
        return event["quelle_url"].rstrip("/").rsplit("/", 2)[-2]

    def test_hobbit_nicht_kostenlos(self):
        self.assertEqual(self.alle["der-hobbit"], {None})
        self.assertIsNone(self.gespeichert["der-hobbit"])

    def test_freestyle_session_ist_frei(self):
        self.assertEqual(self.gespeichert["freestyle-session-space"], "kostenlos")

    def test_preis_aus_text(self):
        self.assertIsNone(s._preis_aus_text("Freies Training für urbane Tänzer:innen"))
        self.assertIsNone(s._preis_aus_text("Freitag, freigegeben ab 6 Jahren"))
        self.assertEqual(s._preis_aus_text("Eintritt frei"), "kostenlos")
        self.assertEqual(s._preis_aus_text("Eintritt: frei"), "kostenlos")
        self.assertEqual(s._preis_aus_text("Freier Eintritt"), "kostenlos")
        self.assertEqual(s._preis_aus_text("Kinder ab 6 Jahren 12 €"), "12 €")
        self.assertEqual(s._preis_aus_text("Tickets ab 21,20 €"), "ab 21,20 €")
        self.assertEqual(s._preis_aus_text("8 – 25 €"), "8 – 25 €")



class SchauspielhausMuellTest(unittest.TestCase):
    """Müllzeilen (19.12.): Telefonnummer als Termin, Startseite/fremder Link als quelle_url."""

    def setUp(self):
        html = (Path(__file__).parent / "fixtures" / "dhaus_auszug_2027-01.html").read_text(encoding="utf-8")
        soup = BeautifulSoup(html, "html.parser")
        roh = [e for c in s._container_aus_soup_extrahieren(soup)
               if (e := s._event_aus_container(c, date(2026, 12, 19), 2027, 1))]
        self.events = {e["titel"]: e for e in s._deduplizieren(roh)}

    def test_keine_telefonnummer_und_nur_spielplan_links(self):
        self.assertFalse([t for t in self.events if "0211" in t])
        for e in self.events.values():
            self.assertTrue(e["quelle_url"].startswith("https://www.dhaus.de/programm/spielplan/2027-01/"), e)

    def test_ohne_eigene_seite_monatsseite(self):
        monat = "https://www.dhaus.de/programm/spielplan/2027-01/"
        self.assertEqual(self.events["HALBZEIT!"]["quelle_url"], monat)
        self.assertEqual(self.events["VOM RAUM ZUM SPIEL"]["quelle_url"], monat)

    def test_die_tuer_wird_nicht_mehr_verschluckt(self):
        self.assertEqual(self.events["Die Tür"]["quelle_url"],
                         "https://www.dhaus.de/programm/spielplan/2027-01/die-tuer/3216/")

    def test_monatslauf_behaelt_beide_termine_ohne_eigene_seite(self):
        # Cursor-Befund 40: der Monatslauf verwarf den zweiten Termin mit derselben Monatsseite
        html = (Path(__file__).parent / "fixtures" / "dhaus_auszug_2027-01.html").read_text(encoding="utf-8")
        with mock.patch.object(s, "seite_abrufen", return_value=html):
            events = s._monatlichen_spielplan_scrapen(2027, 1, date(2026, 12, 19))
        titel = sorted(e["titel"] for e in events)
        self.assertIn("HALBZEIT!", titel)
        self.assertIn("VOM RAUM ZUM SPIEL", titel)
        self.assertIn("Die Tür", titel)
        self.assertFalse([t for t in titel if "0211" in t])

    def test_terminseite(self):
        self.assertTrue(s._ist_terminseite("https://www.dhaus.de/programm/spielplan/2026-12/der-hobbit/2859/"))
        self.assertTrue(s._ist_terminseite("https://www.dhaus.de/programm/spielplan/move-it/3103/"))
        for url in ("https://www.dhaus.de", "https://www.dhaus.de/programm/spielplan/2027-01/", "tel:+49211369911",
                    "mailto:theaterpaedagogik@dhaus.de"):
            self.assertFalse(s._ist_terminseite(url), url)


if __name__ == "__main__":
    unittest.main()
