"""Apollo-Vorstellungen in die Spielzeit (Plan Scraper-Nachlauf 2026-12-22, Schritt 6, F4 = A)."""
import unittest
from unittest import mock

from database import client
from pipeline.deduplication import (
    QUELLEN_FELD, deduplizieren, spielzeit_treffer, vorstellungen_hinweis, vorstellungen_zeiten,
)
from tests.test_uhrzeit_verlegt_2026_12_10 import FakeDb, sichtbar, speichern as _speichern

APOLLO = "Roncalli's Apollo Varieté"
URL = "https://www.apollo-variete.com/apollo-shows/leise-rieselt-der-schmaeh/"


def spielzeit(**extra):
    return {"titel": "Leise rieselt der Schmäh", "datum": "2026-11-30", "datum_bis": "2027-01-10", "uhrzeit": None,
            "ort": APOLLO, "kategorie": "kultur", "quelle_name": APOLLO, "_scraper": APOLLO, "quelle_url": URL, **extra}


def vorstellung(quelle, titel, datum="2026-12-23", uhrzeit="19:30", **extra):
    return {"titel": titel, "datum": datum, "datum_bis": None, "uhrzeit": uhrzeit, "ort": APOLLO, "kategorie": "kultur",
            "quelle_name": quelle, "_scraper": quelle, "quelle_url": f"https://{quelle[:5].lower()}.de/{datum}", **extra}


VISIT = "Leise rieselt der Schmäh - Wiener Kaffeehausgeschichten im Apollo"
PRINZ = "Leise rieselt der Schmäh 2026 – Roncalli’s Apollo Varieté"


class Hinweis(unittest.TestCase):
    def test_form_und_hoechstens_vier(self):
        self.assertEqual(vorstellungen_hinweis(None, ["19:30:00", "14:00"]), "Vorstellungen u. a. 14 und 19.30 Uhr")
        self.assertEqual(vorstellungen_hinweis(None, ["18:00"]), "Vorstellungen u. a. 18 Uhr")
        self.assertEqual(vorstellungen_hinweis("Vorstellungen u. a. 14 und 19.30 Uhr", ["11:00", "20:00", "18:00"]),
                         "Vorstellungen u. a. 11, 14, 18 und 19.30 Uhr")

    def test_anderer_hinweis_bleibt(self):
        self.assertEqual(vorstellungen_hinweis("Einlass ab 18 Uhr", ["19:30"]), "Einlass ab 18 Uhr")

    def test_zeiten_zuruecklesen(self):
        self.assertEqual(vorstellungen_zeiten("Vorstellungen u. a. 14, 18 und 19.30 Uhr"), ["14:00", "18:00", "19:30"])
        self.assertEqual(vorstellungen_zeiten("Einlass 18 Uhr"), [])


class Treffer(unittest.TestCase):
    def test_visit_und_prinz_treffen(self):
        for titel, quelle in ((VISIT, "VisitDüsseldorf"), (PRINZ, "PRINZ.de Düsseldorf")):
            self.assertIsNotNone(spielzeit_treffer([spielzeit()], vorstellung(quelle, titel)))

    def test_gegenfaelle(self):
        s = spielzeit()
        self.assertIsNone(spielzeit_treffer([s], vorstellung("VisitDüsseldorf", VISIT, datum="2027-01-11")))  # außerhalb
        self.assertIsNone(spielzeit_treffer([s], vorstellung("VisitDüsseldorf", VISIT, ort="Savoy Theater")))
        self.assertIsNone(spielzeit_treffer([s], vorstellung("VisitDüsseldorf", VISIT, uhrzeit=None)))
        self.assertIsNone(spielzeit_treffer([s], vorstellung(APOLLO, VISIT)))  # Haus selbst (Rang 1)
        self.assertIsNone(spielzeit_treffer([s, spielzeit(quelle_url=URL + "b")], vorstellung("VisitDüsseldorf", VISIT)))
        self.assertIsNone(spielzeit_treffer([s], vorstellung("VisitDüsseldorf", "Camden Chaos")))

    def test_theater_nicht_in_der_liste(self):
        kö = spielzeit(quelle_name="Theater an der Kö", _scraper="Theater an der Kö", ort="Theater an der Kö")
        self.assertIsNone(spielzeit_treffer([kö], vorstellung("VisitDüsseldorf", "Leise rieselt der Schmäh",
                                                                ort="Theater an der Kö")))


class ImLauf(unittest.TestCase):
    def test_vorstellungen_fallen_weg_hinweis_und_quellen(self):
        # Reihenfolge wie in QUELLEN: Portale und Sammelquellen vor dem Apollo (Cursor-Befund 6)
        events = [vorstellung("VisitDüsseldorf", VISIT), vorstellung("PRINZ.de Düsseldorf", PRINZ),
                  vorstellung("VisitDüsseldorf", VISIT, datum="2026-12-25", uhrzeit="14:00"), spielzeit(),
                  vorstellung("Theater an der Kö", "Anderes Stück", ort="Theater an der Kö")]
        ergebnis = deduplizieren(events)
        self.assertEqual(len(ergebnis), 2)
        s = next(e for e in ergebnis if e["quelle_name"] == APOLLO)
        self.assertIsNone(s["uhrzeit"])
        self.assertEqual(s["uhrzeit_hinweis"], "Vorstellungen u. a. 14 und 19.30 Uhr")
        self.assertEqual({q["name"] for q in s[QUELLEN_FELD]}, {APOLLO, "VisitDüsseldorf", "PRINZ.de Düsseldorf"})

    def test_ohne_spielzeit_bleibt_alles(self):
        self.assertEqual(len(deduplizieren([vorstellung("VisitDüsseldorf", VISIT)])), 1)


def zeile(**extra):
    z = {**{k: v for k, v in spielzeit().items() if k != "_scraper"}, "id": "s", "slug": "schmaeh-2026-11-30",
         "ende_offen": False, "abgelehnt": False, "redaktion_felder": None, "erstellt_am": "2026-11-30T05:00:00+00:00",
         "uhrzeit_hinweis": None, "quellen": [{"name": APOLLO, "url": URL, "rang": 1, "zuletzt": "2026-12-22T05:00:00+00:00"}]}
    z.update(extra)
    return z


class BeimSpeichern(unittest.TestCase):
    def setUp(self):
        self._ende = client._ENDE_SPALTE["da"]

    def tearDown(self):
        client._ENDE_SPALTE["da"] = self._ende

    def speichern(self, db, events):
        with mock.patch.object(client, "_ende_spalte_pruefen", lambda _db: client._ENDE_SPALTE.update(da=True)), \
                mock.patch.object(client, "_spalte_pruefen", lambda *a, **k: True):
            return _speichern(db, events)

    def test_vorstellung_aus_frueherem_lauf(self):
        db = FakeDb([zeile()])
        self.speichern(db, [vorstellung("VisitDüsseldorf", VISIT, abgesagt=True, bild_url="https://v.de/b.jpg")])
        zeilen = sichtbar(db)
        self.assertEqual(len(zeilen), 1)
        self.assertIsNone(zeilen[0]["uhrzeit"])
        self.assertEqual(zeilen[0]["uhrzeit_hinweis"], "Vorstellungen u. a. 19.30 Uhr")
        self.assertNotIn("abgesagt", zeilen[0])
        self.assertNotIn("bild_url", zeilen[0])
        self.assertIn("VisitDüsseldorf", {q["name"] for q in zeilen[0]["quellen"]})

    def test_zweiter_lauf_ergaenzt_hinweis(self):
        db = FakeDb([zeile(uhrzeit_hinweis="Vorstellungen u. a. 19.30 Uhr")])
        self.speichern(db, [spielzeit(uhrzeit_hinweis="Vorstellungen u. a. 14 Uhr")])
        self.assertEqual(sichtbar(db)[0]["uhrzeit_hinweis"], "Vorstellungen u. a. 14 und 19.30 Uhr")

    def test_redaktions_hinweis_bleibt(self):
        db = FakeDb([zeile(uhrzeit_hinweis="Nur mit Reservierung")])
        self.speichern(db, [spielzeit(uhrzeit_hinweis="Vorstellungen u. a. 14 Uhr"),
                            vorstellung("VisitDüsseldorf", VISIT)])
        self.assertEqual(sichtbar(db)[0]["uhrzeit_hinweis"], "Nur mit Reservierung")

    def test_feldschutz_vorrangig(self):
        db = FakeDb([zeile(uhrzeit_hinweis="Vorstellungen u. a. 19.30 Uhr", redaktion_felder=["uhrzeit_hinweis"])])
        self.speichern(db, [spielzeit(uhrzeit_hinweis="Vorstellungen u. a. 14 Uhr")])
        self.assertEqual(sichtbar(db)[0]["uhrzeit_hinweis"], "Vorstellungen u. a. 19.30 Uhr")


# Zeitfenster-Ausstellung (Cursor-Prüfung D12–D14, Befund 1): Tageskopien anderer Quellen gehören in die Laufzeit
TITANIC_URL = "https://www.visitduesseldorf.de/event/titanic-eine-immersive-reise-b0fca5d857"


def titanic(**extra):
    return {"titel": "Titanic: Eine Immersive Reise", "datum": "2026-12-02", "datum_bis": "2027-04-04", "uhrzeit": None,
            "uhrzeit_hinweis": "Zeitfenster-Tickets", "ort": "Story Hall", "kategorie": "kultur",
            "quelle_name": "VisitDüsseldorf", "_scraper": "VisitDüsseldorf", "quelle_url": TITANIC_URL, **extra}


def kopie(quelle="Kulturportal Düsseldorf", datum="2027-04-10", **extra):
    return vorstellung(quelle, "Titanic: Eine Immersive Reise | Düsseldorf | Story Hall", datum=datum, uhrzeit="10:00",
                       ort="Story Hall", **extra)


class Zeitfenster(BeimSpeichern):
    def test_im_lauf_eine_zeile_hinweis_bleibt(self):
        ergebnis = deduplizieren([kopie(datum="2027-01-05"), kopie("PRINZ.de Düsseldorf", "2027-01-06"), titanic()])
        self.assertEqual(len(ergebnis), 1)
        self.assertEqual(ergebnis[0]["uhrzeit_hinweis"], "Zeitfenster-Tickets")
        self.assertIsNone(ergebnis[0]["uhrzeit"])

    def test_gespeichert_keine_neue_tageszeile(self):
        # Tag ohne ausgeblendete Visit-Tageszeile: vorher entstand eine neue sichtbare Kopie
        zeile_t = {**{k: v for k, v in titanic().items() if k != "_scraper"}, "id": "t", "slug": "titanic",
                   "ende_offen": False, "abgelehnt": False, "redaktion_felder": None,
                   "erstellt_am": "2026-12-25T05:00:00+00:00", "quellen": []}
        db = FakeDb([zeile_t])
        self.speichern(db, [kopie(datum="2027-02-10")])
        zeilen = sichtbar(db)
        self.assertEqual([(z["id"], z["uhrzeit"], z["uhrzeit_hinweis"]) for z in zeilen],
                         [("t", None, "Zeitfenster-Tickets")])

    def test_rausgegangen_kopie(self):
        # Cursor-Nachprüfung D12–D14: Rausgegangen mit Ort „Story Hall Düsseldorf“ – im Lauf und beim Speichern
        rg = dict(kopie("Rausgegangen", "2027-01-07"), titel="Titanic: Eine Immersive Reise", ort="Story Hall Düsseldorf",
                  quelle_url="https://rausgegangen.de/events/titanic-eine-immersive-reise-0/")
        ergebnis = deduplizieren([dict(rg), titanic()])
        self.assertEqual(len(ergebnis), 1)
        self.assertEqual(ergebnis[0]["uhrzeit_hinweis"], "Zeitfenster-Tickets")
        zeile_t = {**{k: v for k, v in titanic().items() if k != "_scraper"}, "id": "t", "slug": "titanic",
                   "ende_offen": False, "abgelehnt": False, "redaktion_felder": None,
                   "erstellt_am": "2026-12-25T05:00:00+00:00", "quellen": []}
        db = FakeDb([zeile_t])
        self.speichern(db, [dict(rg, datum="2027-02-11")])
        self.assertEqual([(z["id"], z["uhrzeit"]) for z in sichtbar(db)], [("t", None)])

    def test_hinweis_wie_im_scraper(self):
        from pipeline.deduplication import HINWEIS_ZEITFENSTER
        from scraper.tier1.visitduesseldorf import HINWEIS_ZEITFENSTER as VISIT
        self.assertEqual(HINWEIS_ZEITFENSTER, VISIT)

    def test_gewoehnliche_ausstellung_nicht(self):
        # Ohne Zeitfenster-Hinweis (Öffnungszeiten) bleibt ein Termin mit Uhrzeit getrennt (D14 Plan Ausstellungen)
        ergebnis = deduplizieren([kopie(datum="2027-01-05"), titanic(uhrzeit_hinweis="Di–So 10–18 Uhr")])
        self.assertEqual(len(ergebnis), 2)


if __name__ == "__main__":
    unittest.main()
