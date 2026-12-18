"""
Tests: Geänderte Uhrzeit einer Quelle wird kein zweiter Termin (10.12.2026).

Anlass: d.live verlegte die Promi-Tischtennis-WM von 20:15 auf 20:00, Manifest Girls von 20:30 auf 21:00 und Broilers von
19:00 auf 20:00. events_speichern legte jeweils eine zweite Zeile an, die Website zeigte „div. Zeiten“.
"""
# Cursor-Prüfung 10.12.2026 eingearbeitet: kein Ausblenden im Lauf, gleicher Titel, Index erst nach dem Schreiben.
import unittest
from datetime import date, timedelta
from unittest import mock

import database.client as client

TAG = (date.today() + timedelta(days=5)).isoformat()
URL = "https://www.castello-duesseldorf.de/event/die-prosieben-promi-tischtennis-wm-12-12-2026"
FRUEHER = "2026-11-01T05:00:00+00:00"
SPAETER = "2026-11-20T05:00:00+00:00"


class FakeDb:
    """Kleine In-Memory-Nachbildung der Supabase-Abfragen, die events_speichern nutzt."""

    def __init__(self, zeilen: list[dict]):
        self.tabellen = {"events": [dict(z) for z in zeilen], "event_seo_entscheidungen": []}
        self._neu = 0

    def table(self, name):
        return _Abfrage(self, name)


class _Abfrage:
    def __init__(self, db: FakeDb, name: str):
        self.db, self.name = db, name
        self.filter, self.aktion, self.daten = [], "select", None

    def select(self, *_a, **_k):
        return self

    def eq(self, spalte, wert):
        self.filter.append(lambda z: z.get(spalte) == wert)
        return self

    def gte(self, spalte, wert):
        self.filter.append(lambda z: str(z.get(spalte) or "") >= wert)
        return self

    def like(self, spalte, muster):
        anfang = muster.rstrip("*")
        self.filter.append(lambda z: str(z.get(spalte) or "").startswith(anfang))
        return self

    def insert(self, daten):
        self.aktion, self.daten = "insert", daten
        return self

    def update(self, daten):
        self.aktion, self.daten = "update", daten
        return self

    def upsert(self, daten, **_):
        self.aktion, self.daten = "upsert", daten
        return self

    def __getattr__(self, _):  # order, range, limit …
        return lambda *a, **k: self

    def execute(self):
        tabelle = self.db.tabellen[self.name]
        if self.aktion == "insert":
            self.db._neu += 1
            zeile = {"id": f"neu-{self.db._neu}", "abgelehnt": False, "erstellt_am": "2026-12-10T05:00:00+00:00",
                     "redaktion_felder": None, **self.daten}
            tabelle.append(zeile)
            return type("A", (), {"data": [dict(zeile)]})()
        if self.aktion == "upsert":
            tabelle.append(dict(self.daten))
            return type("A", (), {"data": [self.daten]})()
        treffer = [z for z in tabelle if all(f(z) for f in self.filter)]
        if self.aktion == "update":
            for z in treffer:
                z.update(self.daten)
        return type("A", (), {"data": [dict(z) for z in treffer]})()


def zeile(id_, uhrzeit, slug, zuletzt=FRUEHER, erstellt=FRUEHER, **extra):
    return {
        "id": id_, "titel": "Die ProSieben Promi Tischtennis WM", "datum": TAG, "uhrzeit": uhrzeit,
        "ort": "CASTELLO Düsseldorf", "slug": slug, "kategorie": "sport", "quelle_name": "d-live", "quelle_url": URL,
        "abgelehnt": False, "erstellt_am": erstellt, "redaktion_felder": None,
        "quellen": [{"name": "d-live", "url": URL, "rang": 1, "zuletzt": zuletzt}], **extra,
    }


def event(uhrzeit, **extra):
    return {
        "titel": "Die ProSieben Promi Tischtennis WM", "datum": TAG, "uhrzeit": uhrzeit, "ort": "CASTELLO Düsseldorf",
        "kategorie": "sport", "quelle_name": "d-live", "quelle_url": URL, **extra,
    }


def speichern(db: FakeDb, events: list[dict]) -> dict:
    with mock.patch.object(client, "get_supabase_client", return_value=db), \
            mock.patch.object(client, "_tagesbestand", return_value=[]), \
            mock.patch.object(client.time, "sleep"):
        return client.events_speichern(events)


def sichtbar(db: FakeDb) -> list[dict]:
    return [z for z in db.tabellen["events"] if not z.get("abgelehnt")]


class UhrzeitVerlegtTest(unittest.TestCase):
    def test_neue_uhrzeit_stellt_bestehende_zeile_um(self):
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm")])
        ergebnis = speichern(db, [event("20:00")])
        self.assertEqual(ergebnis["gespeichert"], 0, ergebnis)
        self.assertEqual(ergebnis["uhrzeit_verlegt"], 1)
        self.assertEqual([(z["id"], z["uhrzeit"]) for z in sichtbar(db)], [("alt", "20:00")])

    def test_zwei_vorstellungen_im_lauf_bleiben_zwei(self):
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm")])
        ergebnis = speichern(db, [event("15:00"), event("20:15")])
        self.assertEqual(ergebnis["uhrzeit_verlegt"], 0)
        self.assertEqual(sorted(z["uhrzeit"] for z in sichtbar(db)), ["15:00", "20:15"])

    def test_redaktion_hat_uhrzeit_gesetzt(self):
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm", redaktion_felder=["uhrzeit"])])
        speichern(db, [event("20:00")])
        # Dieselbe Zeile (kein zweiter Termin), aber die Uhrzeit der Redaktion bleibt
        self.assertEqual([(z["id"], z["uhrzeit"]) for z in sichtbar(db)], [("alt", "20:15")])

    def test_uebersichtsseite_zaehlt_nicht(self):
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm", quelle_url="https://www.d-live.de/events/eventkalender")])
        speichern(db, [event("20:00", quelle_url="https://www.d-live.de/events/eventkalender")])
        self.assertEqual(len(sichtbar(db)), 2)

    def test_anderer_titel_unter_derselben_adresse_bleibt_eigene_vorstellung(self):
        # Cursor-Prüfung, Befund 2: „Promi Tischtennis Matinee“ 15:00 darf die WM-Zeile nicht umstellen
        db = FakeDb([zeile("alt", "20:00", "promi-tt-wm")])
        ergebnis = speichern(db, [event("15:00", titel="Promi Tischtennis Matinee")])
        self.assertEqual(ergebnis["uhrzeit_verlegt"], 0)
        self.assertEqual(sorted((z["titel"], z["uhrzeit"]) for z in sichtbar(db)),
                         [("Die ProSieben Promi Tischtennis WM", "20:00"), ("Promi Tischtennis Matinee", "15:00")])

    def test_titel_schreibweise_egal(self):
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm")])
        speichern(db, [event("20:00", titel="DIE PROSIEBEN PROMI-TISCHTENNIS-WM")])
        self.assertEqual([(z["id"], z["uhrzeit"]) for z in sichtbar(db)], [("alt", "20:00")])

    def test_adresse_mit_www_und_schraegstrich(self):
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm", quelle_url=URL.replace("www.", "") + "/")])
        speichern(db, [event("20:00", quelle_url=URL.replace("https://www.castello", "https://WWW.Castello") + "#tickets")])
        self.assertEqual([(z["id"], z["uhrzeit"]) for z in sichtbar(db)], [("alt", "20:00")])

    def test_altzeilen_werden_nicht_ausgeblendet(self):
        # Cursor-Prüfung, Befund 1: Liefert die Quelle nur eine von zwei gespeicherten Uhrzeiten, bleibt alles stehen
        db = FakeDb([
            zeile("frueh", "15:00", "promi-tt-wm-b"),
            zeile("abend", "20:00", "promi-tt-wm", erstellt=SPAETER),
        ])
        ergebnis = speichern(db, [event("20:00")])
        self.assertEqual(ergebnis["uhrzeit_verlegt"], 0)
        self.assertEqual(len(sichtbar(db)), 2)
        self.assertEqual(db.tabellen["event_seo_entscheidungen"], [])

    def test_zweiter_lauf_nach_umstellung(self):
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm")])
        speichern(db, [event("20:00")])
        ergebnis = speichern(db, [event("20:00")])
        self.assertEqual((ergebnis["gespeichert"], ergebnis["uhrzeit_verlegt"]), (0, 0))
        self.assertEqual([(z["id"], z["uhrzeit"]) for z in sichtbar(db)], [("alt", "20:00")])

    def test_ohne_uhrzeit_kein_neuer_pfad(self):
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm")])
        ergebnis = speichern(db, [event(None)])
        self.assertEqual((ergebnis["gespeichert"], ergebnis["uhrzeit_verlegt"]), (0, 0))
        self.assertEqual([(z["id"], z["uhrzeit"]) for z in sichtbar(db)], [("alt", "20:15")])

    def test_abgerissene_verbindung_beim_umstellen(self):
        # Cursor-Prüfung, Befund 3: Das erste Update kommt nicht an; der zweite Versuch muss wieder umstellen
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm")])
        echt = _Abfrage.execute
        fehler = {"offen": True}

        def execute(abfrage):
            if abfrage.aktion == "update" and fehler["offen"]:
                fehler["offen"] = False
                raise RuntimeError("ConnectionTerminated")
            return echt(abfrage)

        with mock.patch.object(_Abfrage, "execute", execute):
            ergebnis = speichern(db, [event("20:00")])
        self.assertEqual(ergebnis["gespeichert"], 0, ergebnis)
        self.assertEqual(ergebnis["uhrzeit_verlegt"], 1)
        self.assertEqual([(z["id"], z["uhrzeit"]) for z in sichtbar(db)], [("alt", "20:00")])

    def test_zweite_quelle_haelt_umstellung_nicht_auf(self):
        alt = zeile("alt", "20:15", "promi-tt-wm")
        alt["quellen"].append({"name": "Ticketmaster", "url": "https://ticketmaster.de/x", "rang": 3, "zuletzt": SPAETER})
        db = FakeDb([alt])
        speichern(db, [event("20:00")])
        self.assertEqual([(z["id"], z["uhrzeit"]) for z in sichtbar(db)], [("alt", "20:00")])

    def test_index_fehler_alte_logik(self):
        db = FakeDb([zeile("alt", "20:15", "promi-tt-wm")])
        with mock.patch.object(client, "_termin_index_laden", return_value={}):
            ergebnis = speichern(db, [event("20:00")])
        self.assertEqual(ergebnis["gespeichert"], 1)  # wie bisher: weitere Vorstellung


if __name__ == "__main__":
    unittest.main()


class AusstellungSpeichernTest(unittest.TestCase):
    """Plan Ausstellungen 4.8 und Cursor-Befund 35, durch events_speichern (Ersatz-Datenbank oben)."""

    BEGINN = (date.today() - timedelta(days=30)).isoformat()
    ENDE_VORLAEUFIG = (date.today() + timedelta(days=5)).isoformat()

    def ausstellung(self, **extra):
        return {"titel": "Thomas Schütte", "datum": self.BEGINN, "uhrzeit": None, "ort": "K21 Ständehaus",
                "kategorie": "kultur", "quelle_name": "Kunstsammlung NRW (K20/K21)",
                "quelle_url": "https://www.kunstsammlung.de/de/exhibitions/thomas-schuette-2026",
                "_scraper": "zakk", **extra}  # _scraper: irgendeine Rang-1-Quelle

    def test_zweiter_lauf_zieht_ende_nach_ohne_zweite_zeile(self):
        db = FakeDb([{**self.ausstellung(), "id": "a", "datum_bis": self.ENDE_VORLAEUFIG, "ende_offen": True,
                      "abgelehnt": False, "redaktion_felder": None}])
        db.tabellen["events"][0].pop("_scraper")
        speichern(db, [self.ausstellung(datum_bis="2027-04-11", ende_offen=False)])
        self.assertEqual([(z["id"], z["datum_bis"], z["ende_offen"]) for z in sichtbar(db)],
                         [("a", "2027-04-11", False)])

    def test_eroeffnung_mit_uhrzeit_am_beginn_tag_bleibt_eigenes_event(self):
        db = FakeDb([{**self.ausstellung(), "id": "a", "datum_bis": "2027-04-11", "ende_offen": False,
                      "abgelehnt": False, "redaktion_felder": None}])
        db.tabellen["events"][0].pop("_scraper")
        speichern(db, [self.ausstellung(uhrzeit="19:00", quelle_url="https://www.kunstsammlung.de/de/calendar/x")])
        zeilen = {z["id"]: z for z in sichtbar(db)}
        self.assertEqual(len(zeilen), 2)
        self.assertIsNone(zeilen["a"]["uhrzeit"])  # die Ausstellung bekommt die Uhrzeit der Eröffnung nicht

    def test_eroeffnung_ueber_den_slug_bleibt_eigenes_event(self):
        # Cursor-Befund 36: In der echten Datenbank hat die Ausstellung einen Slug aus Titel, Ort und Beginn. Die
        # Eröffnung am Beginn-Tag bekommt denselben – _slug_pruefen darf sie nicht in die Ausstellung legen.
        from pipeline.slug_generator import slug_fuer_event
        slug = slug_fuer_event(self.ausstellung())
        self.assertTrue(slug)
        db = FakeDb([{**self.ausstellung(), "id": "a", "slug": slug, "datum_bis": "2027-04-11", "ende_offen": False,
                      "abgelehnt": False, "redaktion_felder": None}])
        db.tabellen["events"][0].pop("_scraper")
        # anderer Titel-Schreibweise, damit Schritt 1 (Titel + Datum + Ort) nicht trifft und der Slug-Abgleich zählt
        eroeffnung = self.ausstellung(titel="THOMAS SCHÜTTE", uhrzeit="19:00",
                                      quelle_url="https://www.kunstsammlung.de/de/calendar/x")
        self.assertEqual(slug_fuer_event(eroeffnung), slug)
        speichern(db, [eroeffnung])
        zeilen = {z["id"]: z for z in sichtbar(db)}
        self.assertEqual(len(zeilen), 2)
        self.assertIsNone(zeilen["a"]["uhrzeit"])
        neu = next(z for i, z in zeilen.items() if i != "a")
        self.assertEqual(neu["slug"], f"{slug}-b")

    def test_eroeffnung_nach_redaktionsaenderung_bleibt_eigenes_event(self):
        # Cursor-Befund 38: Die Redaktion hat den Titel der Ausstellung geändert (abgleich_* = Werte der Quelle).
        # Schritt 0 darf die Eröffnung mit Uhrzeit am Beginn-Tag nicht in die Ausstellung legen.
        from pipeline.slug_generator import slug_fuer_event
        quelle = self.ausstellung()
        db = FakeDb([{**quelle, "id": "a", "titel": "Thomas Schütte – Retrospektive", "slug": slug_fuer_event(quelle),
                      "datum_bis": "2027-04-11", "ende_offen": False, "abgelehnt": False,
                      "redaktion_felder": ["titel"], "abgleich_titel": quelle["titel"], "abgleich_datum": quelle["datum"],
                      "abgleich_uhrzeit": None, "abgleich_ort": quelle["ort"]}])
        db.tabellen["events"][0].pop("_scraper")
        speichern(db, [self.ausstellung(uhrzeit="19:00", quelle_url="https://www.kunstsammlung.de/de/calendar/x")])
        zeilen = {z["id"]: z for z in sichtbar(db)}
        self.assertEqual(len(zeilen), 2)
        self.assertIsNone(zeilen["a"]["uhrzeit"])

    def test_ausstellung_nach_redaktionsaenderung_wird_wiedergefunden(self):
        # Gegenprobe: die Ausstellung selbst (ohne Uhrzeit, mit Laufzeit) trifft Schritt 0 weiter
        quelle = self.ausstellung()
        db = FakeDb([{**quelle, "id": "a", "titel": "Thomas Schütte – Retrospektive", "slug": "x",
                      "datum_bis": "2027-04-11", "ende_offen": False, "abgelehnt": False,
                      "redaktion_felder": ["titel"], "abgleich_titel": quelle["titel"], "abgleich_datum": quelle["datum"],
                      "abgleich_uhrzeit": None, "abgleich_ort": quelle["ort"]}])
        db.tabellen["events"][0].pop("_scraper")
        speichern(db, [self.ausstellung(datum_bis="2027-04-11", ende_offen=False)])
        self.assertEqual([z["id"] for z in sichtbar(db)], ["a"])

    def test_eintageszeile_des_hauses_wird_laufzeit(self):
        # D12 (Schritt 3): Die Stadtbüchereien haben „Rock im Apollo“ bisher nur am 02.02. gespeichert, die Zeile trägt die
        # Uhrzeit der VisitDüsseldorf-Tageszeile. Jetzt kommt die Spanne: dieselbe Zeile, Ende nachgetragen, Uhrzeit weg.
        db = FakeDb([{**self.ausstellung(), "id": "a", "uhrzeit": "18:00:00", "datum_bis": None, "ende_offen": False,
                      "abgelehnt": False, "redaktion_felder": None}])
        db.tabellen["events"][0].pop("_scraper")
        speichern(db, [self.ausstellung(datum_bis="2027-04-11", ende_offen=False)])
        self.assertEqual([(z["id"], z["datum_bis"], z["ende_offen"], z["uhrzeit"]) for z in sichtbar(db)],
                         [("a", "2027-04-11", False, None)])
