"""
Plan Ausstellungen, Schritt 3: Stadtbüchereien (Spanne vor dem Titel, Nr. 31), JSON-LD-Regel der Häuser (4.1) und die
Umsetzungsnotiz D12 (Eintageszeile des Hauses wird Laufzeit, Uhrzeit einer Tageszeile nicht auf die Ausstellung).
Liste: Auszug der echten Seite vom 18.12.2026 (tests/fixtures/stadtbuechereien_liste_2026-12-18.html).
"""
import unittest
from datetime import date
from pathlib import Path

from bs4 import BeautifulSoup

from database import client
from pipeline.deduplication import deduplizieren
from scraper.tier2 import filmmuseum, kunsthalle, kunstsammlung, stadtbuechereien as sb
from scraper.utils.laufzeit import json_ld_zeitfelder

LISTE = (Path(__file__).parent / "fixtures" / "stadtbuechereien_liste_2026-12-18.html").read_text(encoding="utf-8")
HEUTE = date(2026, 12, 18)


def lesen(heute: date = HEUTE) -> dict[str, dict]:
    return {e["titel"]: e for e in sb._events_aus_html(BeautifulSoup(LISTE, "html.parser"), heute)}


class StadtbuechereienListeTest(unittest.TestCase):
    def test_ausstellungen_mit_spanne(self):
        events = lesen()
        erwartet = {
            "Wege ins Ausland. Ausstellung & Programm-Speeddating": ("2026-09-01", "2027-01-06"),  # „Ausstellung“ im Titel
            "Ausstellung des Fotoclubs72 in Garath": ("2026-09-28", "2026-12-18"),  # Rubrik „Ausstellung“, endet heute
            "Der Deutsche Fotobuchpreis 26/27. Ausstellung": ("2026-12-08", "2027-01-29"),
            "Ausstellung Wilfrid Dehne in Kaiserswerth": ("2027-01-11", "2027-02-20"),  # künftig
        }
        for titel, (beginn, ende) in erwartet.items():
            e = events[titel]
            self.assertEqual((e["datum"], e["datum_bis"], e["ende_offen"], e["uhrzeit"], e["kategorie"]),
                             (beginn, ende, False, None, "kultur"), titel)
        self.assertEqual(sum(1 for e in events.values() if e.get("datum_bis")), 4)

    def test_andere_eintraege_wie_bisher(self):
        events = lesen()
        # Adventtreff: Spanne, aber keine Ausstellung – Beginn vor heute, also wie bisher nicht dabei
        self.assertFalse(any("Adventtreff" in t for t in events))
        # Vortrag zum Fotobuchpreis (15.12.) ist vorbei; der Termin am 19.12. bleibt ein Einzeltermin
        self.assertFalse(any(t.startswith("FOTOBUCH-TALK") for t in events))
        zeichnen = events["Zeichnen mit William Ahland in Oberkassel"]
        self.assertEqual((zeichnen["datum"], zeichnen["datum_bis"]), ("2026-12-19", None))
        self.assertNotIn("ende_offen", zeichnen)

    def test_adventtreff_vor_beginn_bleibt_eintageszeile(self):
        advent = lesen(date(2026, 12, 1))["Adventtreff mit einem Buch in Bilk"]
        self.assertEqual((advent["datum"], advent["datum_bis"]), ("2026-12-02", None))
        self.assertNotIn("ende_offen", advent)

    def test_vorbei_faellt_weg(self):
        self.assertNotIn("Ausstellung des Fotoclubs72 in Garath", lesen(date(2026, 12, 19)))

    def test_ausstellung_laufzeit(self):
        self.assertEqual(sb.ausstellung_laufzeit("01.03.2027 - 31.03.2027 | Neue Bilder", "Neue Bilder", "Ausstellung",
                                                 HEUTE)["datum_bis"], "2027-03-31")
        self.assertEqual(sb.ausstellung_laufzeit("01.03.2027 - 31.03.2027 | Lesewoche", "Lesewoche", "Aktion", HEUTE), {})
        self.assertEqual(sb.ausstellung_laufzeit("01.03.2027 | Ausstellungseröffnung", "Ausstellungseröffnung",
                                                 "Ausstellung", HEUTE), {})
        self.assertIsNone(sb.ausstellung_laufzeit("01.10.2026 - 01.12.2026 | Ausstellung X", "Ausstellung X", "", HEUTE))


JSON_LD = """<html><body><script type="application/ld+json">[
 {"@type": "ExhibitionEvent", "name": "Laufend", "startDate": "2026-11-01 10:00", "endDate": "2027-02-01"},
 {"@type": "ExhibitionEvent", "name": "Vorbei", "startDate": "2026-10-01", "endDate": "2026-12-01"},
 {"@type": "Event", "name": "Gestern ohne Ende", "startDate": "2026-12-17T19:00"},
 {"@type": "Event", "name": "Morgen", "startDate": "2026-12-19 19:30"}
]</script></body></html>"""


class JsonLdRegelTest(unittest.TestCase):
    """Plan Ausstellungen 4.1: Beginn vor heute nur verwerfen, wenn kein Ende ab heute da ist."""

    def test_alle_haeuser(self):
        for modul in (kunsthalle, filmmuseum, sb, kunstsammlung):
            with self.subTest(modul.__name__):
                events = {e["titel"]: e for e in modul._events_aus_json_ld(BeautifulSoup(JSON_LD, "html.parser"), HEUTE)}
                self.assertEqual(set(events), {"Laufend", "Morgen"})
                laufend = events["Laufend"]
                self.assertEqual((laufend["datum"], laufend["datum_bis"], laufend["uhrzeit"], laufend["ende_offen"]),
                                 ("2026-11-01", "2027-02-01", None, False))
                self.assertEqual(events["Morgen"]["uhrzeit"], "19:30")
                self.assertNotIn("ende_offen", events["Morgen"])

    def test_baustein(self):
        self.assertIsNone(json_ld_zeitfelder(None, None, None, HEUTE))
        self.assertIsNone(json_ld_zeitfelder("2026-12-17", None, "19:00", HEUTE))
        self.assertEqual(json_ld_zeitfelder("2026-12-18", None, "19:00", HEUTE),
                         {"datum": "2026-12-18", "datum_bis": None, "uhrzeit": "19:00"})
        self.assertEqual(json_ld_zeitfelder("2026-12-01", "2026-12-18", "10:00", HEUTE),
                         {"datum": "2026-12-01", "datum_bis": "2026-12-18", "uhrzeit": None, "ende_offen": False})


class LaufzeitUpdateEintageszeileTest(unittest.TestCase):
    """D12: Die Zeile, die das Haus bisher nur am ersten Tag gespeichert hat, wird zur Laufzeit."""

    ALT = {"quelle_name": "Stadtbüchereien Düsseldorf", "quelle_url": "u", "datum_bis": None, "ende_offen": False,
           "uhrzeit": "09:00:00"}
    NEU = {"quelle_name": "Stadtbüchereien Düsseldorf", "quelle_url": "u", "datum": "2027-02-02",
           "datum_bis": "2027-02-26", "ende_offen": False, "uhrzeit": None}

    def test_wird_laufzeit_ohne_fremde_uhrzeit(self):
        self.assertEqual(client._laufzeit_update(self.ALT, self.NEU, 1, 1),
                         {"datum_bis": "2027-02-26", "ende_offen": False, "uhrzeit": None})

    def test_nennt_das_haus_eine_uhrzeit_bleibt_sie(self):
        self.assertNotIn("uhrzeit", client._laufzeit_update(self.ALT, {**self.NEU, "uhrzeit": "10:00"}, 1, 1))

    def test_ohne_angabe_oder_spalte_nichts(self):
        neu_alt = {k: v for k, v in self.NEU.items() if k != "ende_offen"}  # Scraper ohne Laufzeit-Angabe
        self.assertEqual(client._laufzeit_update(self.ALT, neu_alt, 1, 1), {})
        alt_ohne_spalte = {k: v for k, v in self.ALT.items() if k != "ende_offen"}
        self.assertEqual(client._laufzeit_update(alt_ohne_spalte, self.NEU, 1, 1), {})

    def test_schlechtere_fremde_quelle_nichts(self):
        self.assertEqual(client._laufzeit_update(self.ALT, {**self.NEU, "quelle_name": "Rausgegangen"}, 5, 1), {})

    def test_echte_laufzeit_bleibt(self):
        alt = {**self.ALT, "datum_bis": "2027-03-31"}
        self.assertEqual(client._laufzeit_update(alt, self.NEU, 1, 1), {})

    def test_gleiche_quellseite_ist_kein_widerspruch(self):
        alt = {**self.ALT, "datum": "2027-02-02"}
        self.assertFalse(client._laufzeit_und_termin(alt, self.NEU))
        self.assertTrue(client._laufzeit_und_termin({**alt, "quelle_url": "v"}, self.NEU))
        self.assertFalse(client._laufzeit_und_termin({**alt, "quelle_url": "v", "quellen": [{"url": "u"}]}, self.NEU))


class DeduplizierenUhrzeitTest(unittest.TestCase):
    HAUS = {"titel": "11 Jahre Rock im Apollo. Ausstellung", "ort": "Zentralbibliothek KAP1", "datum": "2027-02-02",
            "datum_bis": "2027-02-26", "uhrzeit": None, "quelle_name": "Stadtbüchereien Düsseldorf",
            "quelle_url": "https://www.duesseldorf.de/x", "_scraper": "Stadtbüchereien Düsseldorf"}

    def test_termin_mit_uhrzeit_bleibt_neben_der_ausstellung(self):
        # D14 (Schritt 5): die Vernissage um 18:00 am Beginn-Tag ist ein eigenes Event
        visit = {**self.HAUS, "datum_bis": None, "uhrzeit": "18:00", "quelle_name": "VisitDüsseldorf",
                 "quelle_url": "https://www.visitduesseldorf.de/event/x", "_scraper": "VisitDüsseldorf"}
        ergebnis = deduplizieren([dict(self.HAUS), visit])
        self.assertEqual(sorted(str(e["uhrzeit"]) for e in ergebnis), ["18:00", "None"])

    def test_kopie_gibt_ihre_uhrzeit_nicht_weiter(self):
        # D12e: die Rausgegangen-Kopie (Öffnungszeit 11:00) geht in die Ausstellung, ihre Uhrzeit nicht
        kopie = {"titel": "11 Jahre Rock im Apollo. Ausstellung", "ort": "Zentralbibliothek KAP1", "datum": "2027-02-10",
                 "uhrzeit": "11:00", "quelle_name": "Rausgegangen", "quelle_url": "https://rausgegangen.de/events/x/",
                 "_scraper": "Rausgegangen", "preis": "kostenlos"}
        ergebnis = deduplizieren([dict(self.HAUS), kopie])
        self.assertEqual(len(ergebnis), 1)
        self.assertIsNone(ergebnis[0]["uhrzeit"])
        self.assertEqual(ergebnis[0]["preis"], "kostenlos")  # andere Felder weiter ergänzt


if __name__ == "__main__":
    unittest.main()
