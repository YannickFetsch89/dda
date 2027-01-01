"""Unsichtbare Zeichen in Titeln und Beschreibungen (Plan Search-Console-Befunde 2026-12-29, Schritt 1)."""
import unittest

from database import client
from pipeline import beschreibung_quellen, deduplication, ort_zuordnung, ortsnamen
from pipeline.unsichtbare_zeichen import ohne_unsichtbare
from pipeline.quellen_nachziehen import _neu_aus_treffer
from tests.test_uhrzeit_verlegt_2026_12_10 import TAG, FakeDb, event, sichtbar, speichern, zeile

NEINHORN = "Das NEINhorn"
NORMALISIERER = {
    "deduplication._woerter": lambda t: deduplication._woerter(t),
    "deduplication.titel_kern": lambda t: deduplication.titel_kern(t),
    "deduplication.titel_norm": deduplication.titel_norm,
    "client._titel_norm": client._titel_norm,
    "beschreibung_quellen._woerter": beschreibung_quellen._woerter,
    "ortsnamen.schluessel": ortsnamen.schluessel,
    "ort_zuordnung.woerter": ort_zuordnung.woerter,
}


class Hilfe(unittest.TestCase):
    def test_entfernt_drei_zeichen(self):
        self.assertEqual(ohne_unsichtbare("\ufeffDas NEIN\u00adhorn\u200b"), NEINHORN)

    def test_verbinder_und_none_bleiben(self):
        # U+200D baut Emoji-Folgen zusammen und bleibt
        self.assertEqual(ohne_unsichtbare("Familie 👨\u200d👩"), "Familie 👨\u200d👩")
        self.assertIsNone(ohne_unsichtbare(None))


class Normalisierer(unittest.TestCase):
    def test_gleicher_schluessel(self):
        for name, norm in NORMALISIERER.items():
            for variante in ("Das NEIN\u00adhorn", "Das NEIN\u200bhorn", "\ufeffDas NEINhorn"):
                with self.subTest(name=name, variante=repr(variante)):
                    self.assertEqual(norm(variante), norm(NEINHORN))


class Adressen(unittest.TestCase):
    def test_url_woerter_und_eigene_seite(self):
        # Cursor-Befund 2: „NEIN\u00adhorn“ zerfiel in „nein“ + „horn“ und traf …/das-neinhorn/ nicht
        self.assertEqual(deduplication._url_woerter("Das NEIN\u00adhorn"), deduplication._url_woerter(NEINHORN))
        self.assertTrue(deduplication.url_ist_eigen("https://www.dhaus.de/programm/a-z/das-neinhorn/",
                                                    "Das NEIN\u00adhorn"))


class QuellenNachziehen(unittest.TestCase):
    def test_bereinigt(self):
        neu = _neu_aus_treffer({"titel": "Das NEIN\u00adhorn", "beschreibung": "Ein\u200b Stück", "_x": 1}, True)
        self.assertEqual((neu["titel"], neu["beschreibung"]), (NEINHORN, "Ein Stück"))


class Deduplizierung(unittest.TestCase):
    def test_schauspielhaus_und_rausgegangen(self):
        ort = "Düsseldorfer Schauspielhaus"
        haus = {"titel": "Das NEIN\u00adhorn", "datum": "2027-01-10", "uhrzeit": "11:00", "ort": ort,
                "kategorie": "family", "quelle_name": "Düsseldorfer Schauspielhaus", "_scraper": "Schauspielhaus",
                "quelle_url": "https://www.dhaus.de/programm/a-z/das-neinhorn/"}
        rg = {"titel": "Das NEINhorn", "datum": "2027-01-10", "uhrzeit": "11:00", "ort": ort, "kategorie": "family",
              "quelle_name": "Rausgegangen", "_scraper": "Rausgegangen",
              "quelle_url": "https://rausgegangen.de/events/das-neinhorn-0/"}
        self.assertEqual(len(deduplication.deduplizieren([haus, rg])), 1)


class BeimSpeichern(unittest.TestCase):
    def test_findet_bereinigte_zeile_und_schreibt_kein_zeichen_zurueck(self):
        db = FakeDb([zeile("a", "19:30", "das-neinhorn", titel=NEINHORN)])
        speichern(db, [event("19:30", titel="Das NEIN\u00adhorn", beschreibung="Ein\u200b Stück\u00ad.")])
        zeilen = sichtbar(db)
        self.assertEqual(len(zeilen), 1)
        self.assertEqual(zeilen[0]["titel"], NEINHORN)
        self.assertNotIn("\u00ad", zeilen[0].get("beschreibung") or "")
        self.assertNotIn("\u200b", zeilen[0].get("beschreibung") or "")

    def test_schritt_0_mit_altem_abgleich_titel(self):
        # Cursor-Befunde 1/4: Redaktion hat Titel und Uhrzeit geändert, abgleich_titel trägt noch U+00AD
        db = FakeDb([zeile("a", "11:00", "das-neinhorn", titel="Das Neinhorn – Familienvorstellung",
                           redaktion_felder=["titel", "uhrzeit"], abgleich_titel="Das NEIN\u00adhorn",
                           abgleich_datum=TAG, abgleich_uhrzeit="10:00", abgleich_ort="CASTELLO Düsseldorf")])
        speichern(db, [event("10:00", titel="Das NEIN\u00adhorn")])
        zeilen = sichtbar(db)
        self.assertEqual([(z["id"], z["titel"], z["uhrzeit"]) for z in zeilen],
                         [("a", "Das Neinhorn – Familienvorstellung", "11:00")])

    def test_schritt_0_mit_bereinigtem_abgleich_titel(self):
        db = FakeDb([zeile("a", "11:00", "das-neinhorn", titel="Das Neinhorn – Familienvorstellung",
                           redaktion_felder=["titel", "uhrzeit"], abgleich_titel=NEINHORN,
                           abgleich_datum=TAG, abgleich_uhrzeit="10:00", abgleich_ort="CASTELLO Düsseldorf")])
        speichern(db, [event("10:00", titel="Das NEIN\u00adhorn")])
        self.assertEqual([z["id"] for z in sichtbar(db)], ["a"])

    def test_neue_zeile_sauber(self):
        db = FakeDb([])
        speichern(db, [event("19:30", titel="\ufeffK21\u200b  Sammlung", beschreibung="Absatz eins.\n\nZwei\u00ad.")])
        z = sichtbar(db)[0]
        self.assertEqual(z["titel"], "K21 Sammlung")
        self.assertEqual(z["beschreibung"], "Absatz eins.\n\nZwei.")


class _Abfrage:
    """Kette db.table(…).select/eq/or_/order/range/upsert/update/in_/is_ … .execute() für reihen_zuordnen."""

    def __init__(self, db, name):
        self.db, self.name, self.daten = db, name, None

    def upsert(self, daten, **_):
        self.daten = daten if isinstance(daten, list) else [daten]
        return self

    def __getattr__(self, _):
        return lambda *a, **k: self

    def execute(self):
        if self.daten is not None:
            self.db.angelegt.extend(self.daten)
            return type("A", (), {"data": self.daten})()
        return type("A", (), {"data": self.db.zeilen.get(self.name, [])})()


class _ReihenDb:
    def __init__(self, events):
        self.zeilen, self.angelegt = {"events": events, "reihen": []}, []

    def table(self, name):
        return _Abfrage(self, name)


class Reihen(unittest.TestCase):
    def test_neue_reihe_ohne_zeichen(self):
        # Nachtrag 29.12. (Search-Console-Sitzung): reihen.titel trug „Das NEIN\u00adhorn“ in den Seitentitel
        from unittest import mock
        from pipeline import reihen_zuordnen as rz
        events = [{"id": f"e{i}", "titel": "Das NEIN\u00adhorn", "ort": "Central\u200b 1", "kategorie": "kultur",
                   "datum": d, "reihe_id": None} for i, d in enumerate(["2027-01-06", "2027-01-08"])]
        db = _ReihenDb(events)
        with mock.patch.object(rz, "_alle_laden", side_effect=lambda f: f().execute().data), \
                mock.patch.object(rz, "get_supabase_client", return_value=db):
            rz.reihen_zuordnen()
        self.assertEqual([(r["titel"], r["ort"]) for r in db.angelegt], [(NEINHORN, "Central 1")])


if __name__ == "__main__":
    unittest.main()
