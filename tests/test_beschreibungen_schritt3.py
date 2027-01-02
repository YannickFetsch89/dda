"""
Tests zu Schritt 3 des Plans docs/plan-beschreibungen-2027-01-01.md: Nachversuch nach 30 Tagen (E3, Fassung 3 mit
Vorjahrestexten), Reihenfolge neu → nah → Rückstand ohne 60-Tage-Grenze (E4) und der Restpunkt der Cursor-Prüfung
Schritt 2 (zeitlose Zahlenbereiche in Vorjahrestexten).
"""
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from unittest import mock

from pipeline import beschreibung_quellen as bq

HEUTE = date.today()


def tag(n: int) -> str:
    return (HEUTE + timedelta(days=n)).isoformat()


GRENZE = bq._nachversuch_grenze()
ALT = (HEUTE - timedelta(days=bq.NACHVERSUCH_TAGE + 1)).isoformat() + "T05:00:00+00:00"
FRISCH = (HEUTE - timedelta(days=2)).isoformat() + "T05:00:00+00:00"
LANG = "x" * bq.KURZ


class NachversuchOffenTest(unittest.TestCase):
    def test_nie_gesucht(self):
        self.assertTrue(bq.nachversuch_offen({"beschreibung": LANG}, GRENZE))

    def test_frisch_gesucht_bleibt_zu(self):
        self.assertFalse(bq.nachversuch_offen({"beschreibung_gesucht_am": FRISCH}, GRENZE))
        self.assertFalse(bq.nachversuch_offen({"beschreibung_gesucht_am": FRISCH, "beschreibung_vorjahr": True}, GRENZE))

    def test_alt_ohne_oder_mit_kurzem_text(self):
        self.assertTrue(bq.nachversuch_offen({"beschreibung_gesucht_am": ALT}, GRENZE))
        self.assertTrue(bq.nachversuch_offen({"beschreibung_gesucht_am": ALT, "beschreibung": "  Tanz im Zwischenraum "},
                                             GRENZE))

    def test_alt_mit_langem_text_oder_quelle_bleibt_zu(self):
        self.assertFalse(bq.nachversuch_offen({"beschreibung_gesucht_am": ALT, "beschreibung": LANG}, GRENZE))
        self.assertFalse(bq.nachversuch_offen({"beschreibung_gesucht_am": ALT, "beschreibung": "kurz",
                                               "beschreibung_quelle": "https://haus.de/stueck"}, GRENZE))

    def test_vorjahrestext_wird_wieder_geoeffnet(self):
        # Fassung 3, Befund 5: auch mit Quelle und langem Text
        self.assertTrue(bq.nachversuch_offen({"beschreibung_gesucht_am": ALT, "beschreibung": LANG,
                                              "beschreibung_quelle": "https://haus.de/x", "beschreibung_vorjahr": True},
                                             GRENZE))

    def test_grenztag(self):
        # Plan E3 „30 Tage oder länger“: genau 30 Tage her → wieder offen; 29 Tage → noch zu
        dreissig = (HEUTE - timedelta(days=30)).isoformat() + "T23:59:00+00:00"
        neunundzwanzig = (HEUTE - timedelta(days=29)).isoformat() + "T00:00:00+00:00"
        self.assertTrue(bq.nachversuch_offen({"beschreibung_gesucht_am": dreissig}, GRENZE))
        self.assertFalse(bq.nachversuch_offen({"beschreibung_gesucht_am": neunundzwanzig}, GRENZE))
        # Die DB-Abfrage nutzt dieselbe Grenze (beschreibung_gesucht_am.lt.<Grenze>)
        self.assertEqual(GRENZE, (HEUTE - timedelta(days=29)).isoformat())


class ReihenfolgeTest(unittest.TestCase):
    LAUF = datetime.now(timezone.utc) - timedelta(hours=2)

    def test_neu_vor_nah_vor_rueckstand(self):
        fern_neu = [{"id": "fn", "datum": tag(200), "erstellt_am": datetime.now(timezone.utc).isoformat()}]
        nah = [{"id": "n", "datum": tag(5), "erstellt_am": "2026-11-01T00:00:00+00:00"}]
        fern_alt = [{"id": "fa", "datum": tag(300)}]
        fern_frueh = [{"id": "ff", "datum": tag(90)}]
        geordnet, zahlen = bq.reihenfolge([fern_alt, nah, fern_neu, fern_frueh], self.LAUF)
        self.assertEqual([g[0]["id"] for g in geordnet], ["fn", "n", "ff", "fa"])
        self.assertEqual(zahlen, {"neu": 1, "nah": 1, "rueckstand": 2})

    def test_stueck_ist_neu_wenn_ein_termin_neu_ist(self):
        stueck = [{"id": "a", "datum": tag(100), "erstellt_am": "2026-12-01T00:00:00+00:00"},
                  {"id": "b", "datum": tag(130), "erstellt_am": datetime.now(timezone.utc).isoformat()}]
        self.assertEqual(bq.gruppe(stueck, self.LAUF), "neu")

    def test_ohne_laufbeginn_oder_unlesbar(self):
        self.assertEqual(bq.gruppe([{"datum": tag(1), "erstellt_am": "kaputt"}], self.LAUF), "nah")
        self.assertEqual(bq.gruppe([{"datum": tag(1), "erstellt_am": datetime.now(timezone.utc).isoformat()}]), "nah")

    def test_laufende_ausstellung_ist_nah(self):
        self.assertEqual(bq.gruppe([{"datum": tag(-40), "datum_bis": tag(60)}]), "nah")

    def test_grenze_nah(self):
        self.assertEqual(bq.gruppe([{"datum": tag(bq.BESCHREIBUNG_TAGE)}]), "nah")
        self.assertEqual(bq.gruppe([{"datum": tag(bq.BESCHREIBUNG_TAGE + 1)}]), "rueckstand")


class TextErsetzenTest(unittest.TestCase):
    def test_vorjahr_nur_durch_neues_jahr(self):
        termin = {"beschreibung": LANG + " alt", "beschreibung_vorjahr": True}
        self.assertFalse(bq.text_ersetzen(termin, {"freigegeben": True, "beschreibung": LANG * 2, "vorjahr": True}))
        # Text des neuen Jahres ersetzt auch, wenn er kürzer ist
        self.assertTrue(bq.text_ersetzen(termin, {"freigegeben": True, "beschreibung": "Neu und kurz.", "vorjahr": False}))

    def test_sonst_wie_bisher(self):
        self.assertFalse(bq.text_ersetzen({"beschreibung": LANG}, {"freigegeben": True, "beschreibung": "kurz"}))
        self.assertTrue(bq.text_ersetzen({"beschreibung": "kurz"}, {"freigegeben": True, "beschreibung": "länger"}))
        self.assertFalse(bq.text_ersetzen({"beschreibung": ""}, {"freigegeben": False, "beschreibung": "x"}))


class NachversuchSinnvollTest(unittest.TestCase):
    SAMMEL = {bq._seiten_pfad("https://savoy.de/spielplan")}

    def test_erstsuche_immer(self):
        stueck = [{"quelle_url": "https://savoy.de/spielplan", "beschreibung_gesucht_am": None}]
        self.assertTrue(bq.nachversuch_sinnvoll(stueck, self.SAMMEL))

    def test_nachversuch_nicht_auf_sammelseite_oder_gesperrt(self):
        self.assertFalse(bq.nachversuch_sinnvoll(
            [{"quelle_url": "https://savoy.de/spielplan", "beschreibung_gesucht_am": ALT}], self.SAMMEL))
        self.assertFalse(bq.nachversuch_sinnvoll(
            [{"quelle_url": "https://www.facebook.com/events/1", "beschreibung_gesucht_am": ALT}], self.SAMMEL))
        self.assertTrue(bq.nachversuch_sinnvoll(
            [{"quelle_url": "https://savoy.de/stueck/a", "beschreibung_gesucht_am": ALT}], self.SAMMEL))


class FakeAbfrage:
    """Supabase-Abfrage, die die Filter mitschreibt und feste Zeilen liefert (wie tests/test_vorschau.py)."""

    def __init__(self, zeilen):
        self.zeilen, self.filter, self.start, self.ende = zeilen, [], 0, 0

    def table(self, _):
        self.filter = []
        return self

    def __getattr__(self, name):
        def methode(*args):
            self.filter.append((name, args))
            if name == "range":
                self.start, self.ende = args
            return self
        return methode

    @property
    def not_(self):
        return self

    def execute(self):
        return type("A", (), {"data": self.zeilen[self.start:self.ende + 1]})()


class OffeneZeilenTest(unittest.TestCase):
    ZEILEN = [
        {"id": "nie", "datum": tag(400), "quelle_url": "https://haus.de/a"},
        {"id": "frisch", "datum": tag(3), "quelle_url": "https://haus.de/b", "beschreibung_gesucht_am": FRISCH},
        {"id": "alt_kurz", "datum": tag(3), "quelle_url": "https://haus.de/c", "beschreibung_gesucht_am": ALT,
         "beschreibung": "kurz"},
        {"id": "alt_lang", "datum": tag(3), "quelle_url": "https://haus.de/d", "beschreibung_gesucht_am": ALT,
         "beschreibung": LANG},
    ]

    def test_filter_und_regel(self):
        db = FakeAbfrage(self.ZEILEN)
        self.assertEqual([e["id"] for e in bq._offene_zeilen(db, rausgegangen=False)], ["nie", "alt_kurz"])
        namen = [f[0] for f in db.filter]
        self.assertNotIn("lte", namen)   # E4: kein 60-Tage-Fenster
        self.assertNotIn("gte", namen)
        self.assertIn(("eq", ("abgelehnt", False)), db.filter)
        self.assertIn(("contains", ("redaktion_felder", ["beschreibung"])), db.filter)

    def test_rausgegangen(self):
        db = FakeAbfrage(self.ZEILEN)
        bq._offene_zeilen(db, rausgegangen=True)
        self.assertIn(("or_", ("quelle_name.ilike.*rausgegangen*,quelle_url.ilike.*rausgegangen.de*",)), db.filter)

    def test_probe_ohne_regel(self):
        db = FakeAbfrage(self.ZEILEN)
        self.assertEqual(len(bq._offene_zeilen(db, rausgegangen=False, auch_gesuchte=True)), 4)
        self.assertFalse(any(f[0] == "or_" and "beschreibung_gesucht_am" in f[1][0] for f in db.filter))

    def test_rausgegangen_in_reihenfolge_und_limit(self):
        zeilen = [{"id": "spaet", "datum": tag(200)}, {"id": "bald", "datum": tag(2)},
                  {"id": "neu", "datum": tag(300), "erstellt_am": datetime.now(timezone.utc).isoformat()}]
        lauf = datetime.now(timezone.utc) - timedelta(hours=1)
        with mock.patch.object(bq, "_offene_zeilen", return_value=zeilen):
            self.assertEqual([e["id"] for e in bq.offene_rausgegangen_events(None, 2, lauf)], ["neu", "bald"])


class VeranstalterNachziehenTest(unittest.TestCase):
    def _lauf(self, termine, eintrag, neu_ab=None):
        db = mock.MagicMock()
        bearbeitet = []
        with mock.patch("database.client.get_supabase_client", return_value=db), \
                mock.patch.object(bq, "offene_veranstalter_events", return_value=termine), \
                mock.patch.object(bq, "alle_event_seiten", return_value=[]), \
                mock.patch.object(bq, "stueck_bearbeiten",
                                  side_effect=lambda c, st: bearbeitet.append(st[0]["id"]) or dict(eintrag)), \
                mock.patch("anthropic.Anthropic"):
            bq.veranstalter_nachziehen(max_stuecke=10, neu_ab=neu_ab)
        updates = [c.args[0] for c in db.table.return_value.update.call_args_list]
        return bearbeitet, updates

    def test_vorjahr_bleibt_nur_gesucht_neu(self):
        termin = {"id": "1", "titel": "Stück", "ort": "Haus", "datum": tag(100), "quelle_url": "https://haus.de/s",
                  "beschreibung": "Alt.", "beschreibung_vorjahr": True, "beschreibung_gesucht_am": ALT}
        _, updates = self._lauf([termin], {"freigegeben": True, "beschreibung": "Neu.", "vorjahr": True,
                                           "quelle_url": "https://haus.de/s"})
        self.assertEqual(len(updates), 1)
        self.assertEqual(set(updates[0]), {"beschreibung_gesucht_am"})

    def test_neues_jahr_ersetzt_vorjahr(self):
        termin = {"id": "1", "titel": "Stück", "ort": "Haus", "datum": tag(100), "quelle_url": "https://haus.de/s",
                  "beschreibung": LANG, "beschreibung_vorjahr": True, "beschreibung_gesucht_am": ALT}
        _, updates = self._lauf([termin], {"freigegeben": True, "beschreibung": "Kurz, aber aktuell.", "vorjahr": False,
                                           "quelle_url": "https://haus.de/s"})
        self.assertEqual(updates[0]["beschreibung"], "Kurz, aber aktuell.")
        self.assertIs(updates[0]["beschreibung_vorjahr"], False)

    def test_reihenfolge_neu_zuerst(self):
        lauf = datetime.now(timezone.utc) - timedelta(hours=1)
        termine = [
            {"id": "nah", "titel": "Nah", "ort": "Haus", "datum": tag(3), "quelle_url": "https://haus.de/nah"},
            {"id": "fern", "titel": "Fern", "ort": "Haus", "datum": tag(250), "quelle_url": "https://haus.de/fern"},
            {"id": "neu", "titel": "Neu", "ort": "Haus", "datum": tag(300), "quelle_url": "https://haus.de/neu",
             "erstellt_am": datetime.now(timezone.utc).isoformat()},
        ]
        bearbeitet, _ = self._lauf(termine, {"freigegeben": False}, lauf)
        self.assertEqual(bearbeitet, ["neu", "nah", "fern"])


class AufrufTest(unittest.TestCase):
    def test_main_gibt_laufbeginn_weiter(self):
        text = Path(__file__).resolve().parent.parent.joinpath("main.py").read_text(encoding="utf-8")
        self.assertIn("beschreibungen_nachziehen(limit=1000, max_sekunden=2400, neu_ab=lauf_start)", text)
        self.assertIn("veranstalter_nachziehen(max_stuecke=2000, max_sekunden=3600, neu_ab=lauf_start)", text)

    def test_fern_grenze_entfernt(self):
        self.assertFalse(hasattr(bq, "FERN_BESCHREIBUNGEN"))

    def test_reset_sql_wie_regel(self):
        sql = Path(__file__).resolve().parent.parent.joinpath(
            "database", "beschreibung_nachversuch_2027-01-02.sql").read_text(encoding="utf-8")
        self.assertIn(f"< {bq.KURZ}", sql)
        self.assertIn("SET beschreibung_gesucht_am = NULL", sql)
        self.assertIn("NOT ('beschreibung' = ANY (e.redaktion_felder))", sql)


class EventimGesperrtTest(unittest.TestCase):
    """Plan Serien E5: eventim.de wird nicht abgerufen, auch nicht als Nachversuch."""

    def test_gesperrt(self):
        self.assertTrue(bq._gesperrt("https://www.eventim.de/event/atlantis-123/"))
        self.assertTrue(bq._gesperrt("https://eventim.de/x"))
        self.assertFalse(bq._gesperrt("https://www.eventim-light.com/de/a/1"))
        self.assertIsNone(bq.seite_laden("https://www.eventim.de/event/atlantis-123/"))
        self.assertFalse(bq.nachversuch_sinnvoll(
            [{"quelle_url": "https://www.eventim.de/event/atlantis-123/", "beschreibung_gesucht_am": ALT}], set()))


class ZahlenbereicheTest(unittest.TestCase):
    """Restpunkt der Cursor-Prüfung Schritt 2: zeitlose Zahlenbereiche sind kein Vorjahr-Fund."""

    def test_frei(self):
        for text in ("Saal 1-2.", "Für 6-12.", "Platz 3-4.", "Kapitel 3-4.", "Die Nummer 10-18 der Reihe.",
                     "Ab 18 erlaubt.", "Klasse 5 bis 8.", "Saal 2 bis 4.", "um 3 säle erweitert.", "30-40 werke."):
            self.assertEqual(bq.vorjahr_verstoesse(text), [], text)

    def test_zeiten_bleiben_fund(self):
        for text in ("10–18", "Geöffnet 10-18.", "von 10 bis 18", "Saal 1 ab 19.", "Tisch für 19:30.",
                     "Saal 2 um 20", "Einlass ab 18."):
            self.assertTrue(bq.vorjahr_verstoesse(text), text)


if __name__ == "__main__":
    unittest.main()
