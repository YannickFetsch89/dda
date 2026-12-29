"""Laufzeit derselben Seite wiedererkennen (Plan Scraper-Nachlauf 2026-12-22, E2) – Apollo, Titanic."""
import unittest
from unittest import mock

from database import client
from tests.test_uhrzeit_verlegt_2026_12_10 import FakeDb, sichtbar, speichern as _speichern

URL = "https://www.apollo-variete.com/apollo-shows/leise-rieselt-der-schmaeh/"
TITEL = "Leise rieselt der Schmäh"


def zeile(id_, datum, bis="2027-01-10", uhrzeit=None, erstellt="2026-11-30T05:00:00+00:00", **extra):
    return {"id": id_, "titel": TITEL, "datum": datum, "datum_bis": bis, "uhrzeit": uhrzeit, "ende_offen": False,
            "ort": "Roncalli's Apollo Varieté", "kategorie": "kultur", "quelle_name": "Roncalli's Apollo Varieté",
            "quelle_url": URL, "slug": f"leise-rieselt-der-schmaeh-{datum}", "abgelehnt": False,
            "redaktion_felder": None, "erstellt_am": erstellt, **extra}


def event(datum, bis="2027-01-10", **extra):
    return {"titel": TITEL, "datum": datum, "datum_bis": bis, "uhrzeit": None, "ort": "Roncalli's Apollo Varieté",
            "kategorie": "kultur", "quelle_name": "Roncalli's Apollo Varieté", "quelle_url": URL, **extra}


class LaufzeitDerselbenSeite(unittest.TestCase):
    def test_spaeterer_beginn_findet_zeile(self):
        self.assertEqual(client.laufzeit_derselben_seite([zeile("a", "2026-11-30")], event("2026-12-22"))["id"], "a")

    def test_mehrere_frueheste_dann_aeltere(self):
        bestand = [zeile("c", "2026-12-22"), zeile("b", "2026-12-20", uhrzeit="14:00:00"),
                   zeile("a2", "2026-11-30", erstellt="2026-12-01T05:00:00+00:00"), zeile("a1", "2026-11-30")]
        self.assertEqual(client.laufzeit_derselben_seite(bestand, event("2026-12-25"))["id"], "a1")

    def test_andere_seite_oder_quelle_nicht(self):
        self.assertIsNone(client.laufzeit_derselben_seite([zeile("a", "2026-11-30")],
                                                          event("2026-12-22", quelle_url=URL + "x")))
        self.assertIsNone(client.laufzeit_derselben_seite([zeile("a", "2026-11-30")],
                                                          event("2026-12-22", quelle_name="PRINZ.de Düsseldorf")))

    def test_anderer_titel_gleiche_url_nicht(self):
        self.assertIsNone(client.laufzeit_derselben_seite([zeile("a", "2026-11-30")],
                                                          event("2026-12-22", titel="Camden Chaos")))

    def test_ohne_ueberschneidung_nicht(self):
        self.assertIsNone(client.laufzeit_derselben_seite([zeile("a", "2026-11-30")], event("2027-02-01", "2027-03-01")))

    def test_termin_mit_uhrzeit_nicht(self):
        self.assertIsNone(client.laufzeit_derselben_seite([zeile("a", "2026-11-30")], event("2026-12-22", uhrzeit="19:30")))
        self.assertIsNone(client.laufzeit_derselben_seite([zeile("a", "2026-11-30")], event("2026-12-22", "2026-12-22")))


class Update(unittest.TestCase):
    def test_beginn_nie_nach_hinten(self):
        self.assertEqual(client._laufzeit_seite_update(zeile("a", "2026-11-30"), event("2026-12-22")), {})
        self.assertEqual(client._laufzeit_seite_update(zeile("a", "2026-11-30"), event("2026-10-23")),
                         {"datum": "2026-10-23"})

    def test_echtes_ende_der_quelle(self):
        self.assertEqual(client._laufzeit_seite_update(zeile("a", "2026-11-30"), event("2026-12-22", "2027-01-17")),
                         {"datum_bis": "2027-01-17"})

    def test_redaktion_und_vorlaeufiges_ende_bleiben(self):
        geschuetzt = zeile("a", "2026-11-30", redaktion_felder=["datum", "datum_bis"])
        self.assertEqual(client._laufzeit_seite_update(geschuetzt, event("2026-10-23", "2027-01-17")), {})
        offen = zeile("a", "2026-11-30", ende_offen=True)
        self.assertNotIn("datum_bis", client._laufzeit_seite_update(offen, event("2026-12-22", "2027-01-17")))


class BeimSpeichern(unittest.TestCase):
    def setUp(self):
        self._ende = client._ENDE_SPALTE["da"]

    def tearDown(self):
        client._ENDE_SPALTE["da"] = self._ende

    def speichern(self, db, events):
        with mock.patch.object(client, "_ende_spalte_pruefen", lambda _db: client._ENDE_SPALTE.update(da=True)), \
                mock.patch.object(client, "_spalte_pruefen", lambda *a, **k: True):
            return _speichern(db, events)

    def test_kein_neuer_eintrag_je_lauf(self):
        db = FakeDb([zeile("a", "2026-11-30")])
        self.speichern(db, [event("2026-12-22")])
        zeilen = sichtbar(db)
        self.assertEqual(len(zeilen), 1)
        self.assertEqual((zeilen[0]["id"], zeilen[0]["datum"]), ("a", "2026-11-30"))

    def test_frueherer_echter_beginn_wird_uebernommen(self):
        db = FakeDb([zeile("a", "2026-11-30")])
        self.speichern(db, [event("2026-10-23")])
        self.assertEqual([(z["id"], z["datum"]) for z in sichtbar(db)], [("a", "2026-10-23")])

    def test_andere_seite_neue_zeile(self):
        db = FakeDb([zeile("a", "2026-11-30")])
        self.speichern(db, [event("2027-01-15", "2027-04-11", titel="Camden Chaos", quelle_url=URL + "camden/")])
        self.assertEqual(len(sichtbar(db)), 2)


class LaufzeitNebenVernissage(BeimSpeichern):
    """Lauf 25./28.12.2026: Ausstellung und Vernissage (19:00) derselben Visit-Seite am Beginn-Tag – die Ausstellung
    findet ihre eigene Zeile, nicht die der Vernissage (sonst 23505 beim Umschreiben zur zweiten Laufzeit)."""
    VISIT = "https://www.visitduesseldorf.de/event/schepp-und-scheiern"

    def zeilen(self):
        basis = {"titel": "Schepp und Scheiern", "datum": "2027-01-29", "ort": "Maxhaus", "kategorie": "kultur",
                 "quelle_name": "VisitDüsseldorf", "quelle_url": self.VISIT, "abgelehnt": False,
                 "redaktion_felder": None, "ende_offen": False, "erstellt_am": "2026-12-22T11:10:54+00:00"}
        # Vernissage zuerst – so lieferte die Datenbank die Treffer
        return [{**basis, "id": "v", "uhrzeit": "19:00:00", "datum_bis": None, "slug": "schepp-b"},
                {**basis, "id": "l", "uhrzeit": None, "datum_bis": "2027-02-24", "slug": "schepp"}]

    def neu(self, **extra):
        return {"titel": "Schepp und Scheiern", "datum": "2027-01-29", "ort": "Maxhaus", "kategorie": "kultur",
                "quelle_name": "VisitDüsseldorf", "quelle_url": self.VISIT, **extra}

    def test_beide_bleiben_getrennt(self):
        db = FakeDb(self.zeilen())
        self.speichern(db, [self.neu(datum_bis="2027-02-24", uhrzeit=None, uhrzeit_hinweis="Di–Fr 11–18 Uhr"),
                            self.neu(uhrzeit="19:00")])
        zeilen = {z["id"]: z for z in sichtbar(db)}
        self.assertEqual(set(zeilen), {"v", "l"})
        self.assertEqual((zeilen["v"]["uhrzeit"], zeilen["v"]["datum_bis"]), ("19:00:00", None))
        self.assertEqual((zeilen["l"]["uhrzeit"], zeilen["l"]["datum_bis"]), (None, "2027-02-24"))
        self.assertEqual(zeilen["l"].get("uhrzeit_hinweis"), "Di–Fr 11–18 Uhr")


if __name__ == "__main__":
    unittest.main()
