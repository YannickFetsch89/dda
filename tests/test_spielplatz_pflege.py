"""Tests für die Pflegeseite der Spielplätze (python -m unittest tests.test_spielplatz_pflege)."""
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from scraper.orte.foto_abdruck import abdruck_gueltig, google_foto_eintrag
from scraper.spielplaetze import pflege as p
from scraper.spielplaetze import redaktion, score

ECHT_LADEN = p.google_eintrag
# Google-Fotos werden beim Wählen geladen (Abdruck, Plan Fingerabdruck S2) – in den Tests mit einem festen Bild
BILD = (Path(__file__).resolve().parent / "daten" / "abdruck_v2" / "13-julio-altstadt.jpg").read_bytes()
_LADEN = mock.patch.object(p, "google_eintrag", side_effect=lambda k: google_foto_eintrag(
    {f: k.get(f) for f in ("name", "kennung", "breite", "hoehe", "autor", "autor_url")}, BILD))


def setUpModule():
    _LADEN.start()


def tearDownModule():
    _LADEN.stop()

KANDIDATEN = [
    {"name": "places/A/photos/1", "breite": 1600, "hoehe": 1000, "autor": "Anna", "autor_url": "https://maps.google.com/a", "vorschau": None},
    {"name": "places/A/photos/2", "breite": 800, "hoehe": 1200, "autor": "Ben", "autor_url": "http://unsicher", "vorschau": None},
    {"name": "places/A/photos/3", "breite": 1200, "hoehe": 900, "autor": None, "autor_url": None, "vorschau": None},
]


class FokusTest(unittest.TestCase):
    def test_gueltig(self):
        for w in ("oben", "unten", "0%", "35%", "100%"):
            self.assertEqual(p.fokus_pruefen(w), w)
        self.assertIsNone(p.fokus_pruefen(""))
        self.assertIsNone(p.fokus_pruefen(None))

    def test_ungueltig(self):
        for w in ("101%", "-5%", "mitte", "35", "50%;drop"):
            with self.assertRaises(ValueError):
                p.fokus_pruefen(w)


class BildTest(unittest.TestCase):
    def test_google_bild_nur_https_autor(self):
        b = p.google_bild(KANDIDATEN[1])
        self.assertEqual(b["art"], "google")
        self.assertIsNone(b["google_foto"]["autor_url"])
        self.assertEqual(b["nachweis"], "Ben")
        self.assertTrue(abdruck_gueltig(b["google_foto"]["abdruck"]))
        self.assertIn("name_datum", b["google_foto"])

    def test_google_bild_bestand_unveraendert(self):
        alt = {"art": "google", "nachweis": "Alt", "google_foto": {"name": "places/A/photos/alt", "abdruck": {"v": 2, "hex": "1" * 64}}}
        k = {"name": "places/A/photos/alt", "bestand": True, "eintrag": alt}
        with mock.patch.object(p, "google_eintrag", side_effect=AssertionError("kein Abruf")):
            self.assertEqual(p.google_bild(k), alt)

    def test_google_bild_laedt_nicht(self):
        with mock.patch.object(p, "eintrag_laden", side_effect=p.AbdruckFehler("Foto lädt nicht")), \
                mock.patch.dict("os.environ", {"GOOGLE_PLACES_API_KEY": "k"}):
            with self.assertRaisesRegex(ValueError, "lädt gerade nicht"):
                ECHT_LADEN({"name": "places/A/photos/1"})

    def test_link_bild(self):
        b = p.link_bild("https://www.stadt.example/bild.jpg")
        self.assertEqual(b, {"art": "eigen", "bild_url": "https://www.stadt.example/bild.jpg", "nachweis": "stadt.example",
                             "link": "https://www.stadt.example/"})
        for falsch in ("http://x.example/a.jpg", "https://localhost/a.jpg", "https://lh3.googleusercontent.com/a", "ftp://x/a"):
            with self.assertRaises(ValueError):
                p.link_bild(falsch)

    def test_weitere_reihenfolge_ohne_doppel_und_hauptbild(self):
        w = p.weitere_bauen([2, 0, 2, 1], KANDIDATEN, haupt_name="places/A/photos/1")
        self.assertEqual([b["google_foto"]["name"] for b in w], ["places/A/photos/3", "places/A/photos/2"])

    def test_weitere_hoechstens_vier(self):
        kand = [{**KANDIDATEN[0], "name": f"places/A/photos/{i}"} for i in range(6)]
        self.assertEqual(len(p.weitere_bauen(list(range(6)), kand, None)), 4)

    def test_weitere_bestehender_link_bleibt(self):
        bisher = [{"art": "eigen", "bild_url": "/ort-bilder/spielplaetze/x-wabc.webp", "nachweis": "stadt.example"}]
        w = p.weitere_bauen([{"bestehend": "/ort-bilder/spielplaetze/x-wabc.webp"}, 0], KANDIDATEN, None, bisher)
        self.assertEqual(w[0], bisher[0])
        self.assertEqual(w[1]["art"], "google")
        # unbekannter „bestehender“ Link wird ignoriert, nicht ungeprüft übernommen
        self.assertEqual(p.weitere_bauen([{"bestehend": "https://boese.example/a.jpg"}], KANDIDATEN, None, bisher), [])

    def test_weitere_unbekannter_index(self):
        with self.assertRaises(ValueError):
            p.weitere_bauen([9], KANDIDATEN, None)

    def test_rolle_haengt_an_adresse(self):
        a = p.weitere_rolle("https://x.example/1.jpg")
        self.assertEqual(a, p.weitere_rolle("https://x.example/1.jpg"))
        self.assertNotEqual(a, p.weitere_rolle("https://x.example/2.jpg"))
        self.assertRegex(a, r"^w[0-9a-f]{8}$")


class SpielplatzAendernTest(unittest.TestCase):
    SP = {"ausstattung": {"schaukel": {"wert": "ja", "quelle": "osm", "beleg": "playground=swing"}},
          "extras": {"wc": {"wert": "nein", "quelle": "osm", "beleg": "x"}},
          "alter": {"wert": "3-6", "art": "vermutlich"}, "typ": "kinder",
          "bestaetigt": ["access_private"], "ausgeschlossen": None, "redaktion": ["bestaetigt"], "score": 0.5}

    def test_ausstattung_sichtung_und_entfernen(self):
        sp = p.spielplatz_aendern(self.SP, {"a": {"rutsche": "ja", "schaukel": ""}, "x": {"wc": "teilweise"}})
        self.assertEqual(sp["ausstattung"]["rutsche"]["quelle"], "sichtung")
        self.assertTrue(sp["ausstattung"]["rutsche"]["beleg"].startswith("Pflegeseite "))
        self.assertNotIn("schaukel", sp["ausstattung"])
        self.assertEqual(sp["extras"]["wc"]["wert"], "teilweise")
        # Admin-Felder und Score unverändert, Original nicht verändert
        self.assertEqual((sp["bestaetigt"], sp["redaktion"], sp["score"]), (["access_private"], ["bestaetigt"], 0.5))
        self.assertIn("schaukel", self.SP["ausstattung"])

    def test_alter_und_typ_kommen_in_redaktion(self):
        sp = p.spielplatz_aendern(self.SP, {"alter": "6-12", "typ": "wald"})
        self.assertEqual(sp["alter"]["wert"], "6-12")
        self.assertEqual(sp["alter"]["art"], "belegt")
        self.assertEqual(sp["typ"], "wald")
        self.assertEqual(sp["redaktion"], ["bestaetigt", "alter", "typ"])
        frei = p.spielplatz_aendern(sp, {"alter": ""})
        self.assertEqual(frei["redaktion"], ["bestaetigt", "typ"])

    def test_ungueltige_werte(self):
        for wahl in ({"a": {"rakete": "ja"}}, {"a": {"schaukel": "teilweise"}}, {"x": {"wc": "vielleicht"}},
                     {"alter": "99"}, {"typ": "mond"}):
            with self.assertRaises(ValueError):
                p.spielplatz_aendern(self.SP, wahl)


class StandTest(unittest.TestCase):
    def test_zuruecksetzen_behaelt_admin_felder(self):
        alt_ort = {"bild_url": None, "bild_attribution": "Anna",
                   "extras": {"google_foto": {"name": "places/A/photos/1"}, "foto_version": 2,
                              "spielplatz": {"typ": "kinder", "alter": {"wert": "3-6"}, "redaktion": ["bestaetigt"]}}}
        alt = p.stand(alt_ort)
        # danach: Pflegeseite ändert Bild, Alter (Hand); Admin schließt aus und trägt das in redaktion ein
        jetzt = {"bild_url": "https://x.example/a.jpg", "bild_attribution": "x.example",
                 "extras": {"bild_link": "https://x.example/", "foto_version": 3, "bilder_weitere": [{"art": "eigen"}],
                            "spielplatz": {"typ": "kinder", "alter": {"wert": "6-12"}, "ausgeschlossen": "Grund",
                                           "redaktion": ["bestaetigt", "alter", "ausgeschlossen"]}}}
        u = p.stand_anwenden(jetzt, alt)
        self.assertEqual((u["bild_url"], u["bild_attribution"]), (None, "Anna"))
        self.assertEqual(u["extras"]["google_foto"], {"name": "places/A/photos/1"})
        self.assertNotIn("bild_link", u["extras"])
        self.assertNotIn("bilder_weitere", u["extras"])
        self.assertEqual(u["extras"]["foto_version"], 4)
        sp = u["extras"]["spielplatz"]
        self.assertEqual(sp["alter"], {"wert": "3-6"})
        self.assertEqual(sp["ausgeschlossen"], "Grund")
        self.assertEqual(sp["redaktion"], ["bestaetigt", "ausgeschlossen"])


class WahlLesenTest(unittest.TestCase):
    def test_nur_geaenderte_felder(self):
        w = p.wahl_lesen({"h": "3", "f": "40%", "w": [1, "2", {"link": " https://x.example/a.jpg "}, {"bestehend": "y"}],
                          "a": {"schaukel": "ja"}, "alter": "", "typ": "wald"})
        self.assertEqual(w["h"], 3)
        self.assertEqual(w["f"], "40%")
        self.assertEqual(w["w"][:3], [1, 2, {"link": "https://x.example/a.jpg"}])
        self.assertEqual(w["alter"], "")
        self.assertEqual(p.wahl_lesen({"h": "heute"}), {"h": "heute"})
        with self.assertRaises(ValueError):
            p.wahl_lesen({"f": "abc"})


class ProtokollTest(unittest.TestCase):
    def test_erster_stand_nach_zuruecksetzen(self):
        with tempfile.TemporaryDirectory() as d:
            with mock.patch.object(p, "DATEN", Path(d)):
                p.protokollieren({"slug": "s", "aktion": "speichern", "vorher": {"v": 1}})
                p.protokollieren({"slug": "s", "aktion": "speichern", "vorher": {"v": 2}})
                self.assertEqual(p.erster_stand("s"), {"v": 1})
                p.protokollieren({"slug": "s", "aktion": "zurueck", "vorher": {}})
                self.assertIsNone(p.erster_stand("s"))
                p.protokollieren({"slug": "s", "aktion": "speichern", "vorher": {"v": 3}})
                self.assertEqual(p.erster_stand("s"), {"v": 3})


def png(breite, hoehe):
    import io
    from PIL import Image
    puffer = io.BytesIO()
    Image.new("RGB", (breite, hoehe), (120, 160, 90)).save(puffer, "PNG")
    return puffer.getvalue()


class FakeClient:
    """Minimaler Supabase-Ersatz: eine Zeile in „orte“, Updates werden gesammelt."""
    def __init__(self, zeile):
        self.zeile, self.updates = zeile, []

    def table(self, _name):
        return self

    def select(self, *_a, **_k):
        self._modus = "lesen"
        return self

    def update(self, daten):
        self._modus, self._daten = "schreiben", daten
        return self

    def eq(self, *_a):
        return self

    def execute(self):
        if self._modus == "schreiben":
            self.updates.append(self._daten)
            self.zeile = {**self.zeile, **self._daten}
        return type("Antwort", (), {"data": [self.zeile]})()


class ScreenshotTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        wurzel = Path(self.tmp.name)
        self.patches = [mock.patch.object(p, "DATEN", wurzel / "data"), mock.patch.object(p, "ZIEL", wurzel / "public")]
        for x in self.patches:
            x.start()
        self.ort = {"id": "z1", "slug": "spielplatz-test", "name": "Spielplatz Test", "typ": "spielplatz", "aktiv": True,
                    "bild_url": None, "bild_attribution": "Anna", "extras": {"google_foto": {"name": "places/A/photos/1"}}}

    def tearDown(self):
        for x in self.patches:
            x.stop()
        self.tmp.cleanup()

    def test_ablegen_und_kandidat(self):
        k = p.screenshot_ablegen(self.ort, png(1200, 700), "")
        self.assertEqual(k["bild_url"], f"/ort-bilder/spielplaetze/{k['datei']}")
        self.assertRegex(k["datei"], r"^spielplatz-test-sv[0-9a-f]{8}\.webp$")
        self.assertEqual(k["nachweis"], "Google Street View")
        self.assertTrue((p.ZIEL / k["datei"]).is_file())
        # dasselbe Bild noch einmal: kein zweiter Kandidat
        p.screenshot_ablegen(self.ort, png(1200, 700), "")
        self.assertEqual(len(p.kandidaten_laden()["z1"]), 1)
        self.assertEqual(p.kandidat_bild(k), {"art": "eigen", "bild_url": k["bild_url"], "nachweis": "Google Street View"})

    def test_zu_klein_oder_kein_bild(self):
        with self.assertRaises(ValueError):
            p.screenshot_ablegen(self.ort, png(300, 200), "")
        with self.assertRaises(ValueError):
            p.screenshot_ablegen(self.ort, b"kein bild", "")

    def test_hauptbild_wartet_bis_zum_deploy(self):
        k = p.screenshot_ablegen(self.ort, png(1200, 700), "Google Street View")
        client = FakeClient(self.ort)
        with mock.patch.object(p, "lokal_live", return_value=False):
            hinweis = p.ort_speichern(client, "z1", {"h": 0}, [k])
        self.assertIn("nach dem nächsten Deploy", hinweis)
        self.assertEqual(client.updates, [])   # heutiges Hauptbild bleibt
        self.assertIn("z1:titel-lokal", p.json_lesen(p.pfad_umstellen(), {}))
        # anderes Hauptbild gewählt: Vormerkung fällt weg, die Screenshot-Datei bleibt
        p.ort_speichern(client, "z1", {"h": "keins"}, [k])
        self.assertNotIn("z1:titel-lokal", p.json_lesen(p.pfad_umstellen(), {}))
        self.assertTrue((p.ZIEL / k["datei"]).is_file())

    def test_hauptbild_live_und_weitere_sofort(self):
        k = p.screenshot_ablegen(self.ort, png(1200, 700), "Google Street View")
        client = FakeClient(self.ort)
        with mock.patch.object(p, "lokal_live", return_value=True), mock.patch.object(p, "kopie_ablegen") as kopie:
            p.ort_speichern(client, "z1", {"h": 0}, [k])
            self.assertEqual(client.zeile["bild_url"], k["bild_url"])
            self.assertEqual(client.zeile["bild_attribution"], "Google Street View")
            self.assertNotIn("google_foto", client.zeile["extras"])
            p.ort_speichern(client, "z1", {"h": "keins", "w": [0]}, [k])
            self.assertEqual(client.zeile["extras"]["bilder_weitere"][0]["bild_url"], k["bild_url"])
            kopie.assert_not_called()   # Screenshots werden nicht noch einmal kopiert


class NeuaufbauTest(unittest.TestCase):
    """Nach Verlust der lokalen Daten (08.12.2026): Bestand aus der DB, Haken aus der DB, offene Plätze für Google."""
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.patch = mock.patch.object(p, "DATEN", Path(self.tmp.name) / "data")
        self.patch.start()
        g = {"name": "places/A/photos/alt", "breite": 1600, "hoehe": 900, "autor": "Anna", "autor_url": "https://maps.google.com/a"}
        self.ort = {"id": "z1", "slug": "s", "name": "Test", "aktiv": True,
                    "extras": {"bilder_weitere": [{"art": "google", "google_foto": g, "nachweis": "Anna"},
                                                  {"art": "eigen", "bild_url": "/ort-bilder/spielplaetze/s-w1.webp", "nachweis": "x.de"}],
                               "spielplatz": {"google": {"place_id": "P1"}}}}

    def tearDown(self):
        self.patch.stop()
        self.tmp.cleanup()

    def test_bestand_zuerst_ohne_doppel(self):
        lokal = {"z1": [{"name": "places/A/photos/alt", "vorschau": None}, KANDIDATEN[0]]}
        liste = p.kandidaten_fuer(self.ort, lokal)
        self.assertEqual([k["name"] for k in liste], ["places/A/photos/alt", "places/A/photos/1"])
        self.assertTrue(liste[0]["bestand"])
        self.assertIsNone(liste[0]["vorschau"])
        # Vorschau vorhanden → relativer Pfad unter DATEN
        datei = p.bestand_datei("z1", "places/A/photos/alt")
        datei.parent.mkdir(parents=True)
        datei.write_bytes(b"x")
        self.assertTrue(p.kandidaten_fuer(self.ort, {})[0]["vorschau"].startswith("spielplatz_pflege/bestand/z1/"))

    def test_bestand_bleibt_beim_speichern_erhalten(self):
        kand = p.kandidaten_fuer(self.ort, {"z1": [KANDIDATEN[0]]})
        weitere = p.weitere_bauen([0, 1], kand, None, self.ort["extras"]["bilder_weitere"])
        self.assertEqual(weitere[0], self.ort["extras"]["bilder_weitere"][0])
        self.assertEqual(weitere[1]["google_foto"]["name"], "places/A/photos/1")

    def test_haken_aus_db(self):
        orte = [
            {"id": "a", "extras": {"foto_manuell": "2026-12-04"}},
            {"id": "b", "extras": {"foto_manuell": "2026-11-16"}},
            {"id": "c", "extras": {"spielplatz": {"ausstattung": {"rutsche": {"wert": "ja", "quelle": "sichtung",
                                                                             "beleg": "Pflegeseite 03.12.2026", "stand": "2026-12-03"}}}}},
            {"id": "d", "extras": {"spielplatz": {"redaktion": ["alter"]}}},
            {"id": "e", "extras": {"bilder_weitere": [{"art": "google"}]}},
            {"id": "f", "extras": {"spielplatz": {"ausstattung": {"rutsche": {"wert": "ja", "quelle": "osm", "beleg": "x"}}}}},
        ]
        haken = p.haken_aus_db(orte)
        self.assertEqual(sorted(haken), ["a", "c", "d", "e"])
        self.assertEqual(haken["a"]["zeit"], "04.12. (aus DB)")
        self.assertEqual(haken["c"]["zeit"], "03.12. (aus DB)")
        self.assertEqual(haken["d"]["zeit"], "früher (aus DB)")

    def test_google_offen(self):
        ohne = {"id": "z2", "aktiv": True, "extras": {}}
        aus = {**self.ort, "id": "z3", "aktiv": False}
        self.assertEqual([o["id"] for o in p.google_offen([self.ort, ohne, aus], {})], ["z1"])
        self.assertEqual(p.google_offen([self.ort], {"z1": []}), [])

    def test_namen_erneuern(self):
        frisch = [{"name": "places/A/photos/neu", "breite": 1600, "hoehe": 900, "autor": "Anna"},
                  {"name": "places/A/photos/b", "breite": 800, "hoehe": 600, "autor": "Ben"}]
        ort = {**self.ort, "bild_url": None, "extras": {**self.ort["extras"], "foto_version": 2,
                                                         "google_foto": {"name": "places/A/photos/b-alt", "breite": 800, "hoehe": 600, "autor": "Ben"}}}
        extras, zahl = p.namen_erneuern_ort(ort, frisch)
        self.assertEqual(zahl, {"erneuert": 2, "gueltig": 0, "fehlt": 0})
        self.assertEqual(extras["google_foto"]["name"], "places/A/photos/b")
        self.assertEqual(extras["bilder_weitere"][0]["google_foto"]["name"], "places/A/photos/neu")
        self.assertEqual(extras["bilder_weitere"][1], self.ort["extras"]["bilder_weitere"][1])   # eigenes Bild bleibt
        self.assertEqual(extras["foto_version"], 3)
        self.assertEqual(ort["extras"]["google_foto"]["name"], "places/A/photos/b-alt")         # Eingabe unverändert

    def test_namen_gueltig_oder_ohne_zuordnung(self):
        # gültig über die Bestand-Vorschau, Hauptbild ohne Treffer (zwei gleiche Kandidaten) → nichts schreiben
        frisch = [{"name": "x1", "breite": 10, "hoehe": 10, "autor": "C"}, {"name": "x2", "breite": 10, "hoehe": 10, "autor": "C"}]
        ort = {**self.ort, "bild_url": None, "extras": {**self.ort["extras"],
                                                         "google_foto": {"name": "alt", "breite": 10, "hoehe": 10, "autor": "C"}}}
        extras, zahl = p.namen_erneuern_ort(ort, frisch, {"places/A/photos/alt"})
        self.assertIsNone(extras)
        self.assertEqual(zahl, {"erneuert": 0, "gueltig": 1, "fehlt": 1})
        # eigenes Hauptbild (bild_url) → google_foto wird nicht angefasst
        self.assertEqual(p.namen_erneuern_ort({**ort, "bild_url": "/x.webp"}, frisch, {"places/A/photos/alt"})[1]["fehlt"], 0)

    def test_bildvergleich_bei_gleich_grossen_fotos(self):
        import io
        from PIL import Image

        def bild(farbe, links=None):
            b = Image.new("RGB", (400, 300), farbe)
            if links:
                b.paste(links, (0, 0, 200, 300))
            puffer = io.BytesIO()
            b.save(puffer, "JPEG")
            return puffer.getvalue()
        hell, dunkel, mitte = bild((230, 230, 230)), bild((20, 20, 20)), bild((230, 230, 230), (20, 20, 20))
        for name, daten in (("a", hell), ("b", dunkel)):
            datei = p.DATEN / "v" / f"{name}.jpg"
            datei.parent.mkdir(parents=True, exist_ok=True)
            datei.write_bytes(daten)
        frisch = [{"name": n, "breite": 400, "hoehe": 300, "autor": "C", "vorschau": f"v/{n}.jpg"} for n in ("a", "b")]
        alt = {"name": "alt", "breite": 400, "hoehe": 300, "autor": "C"}
        self.assertIsNone(p.neuer_name(alt, frisch))                       # ohne Referenz mehrdeutig
        self.assertEqual(p.neuer_name(alt, frisch, dunkel), "b")
        self.assertIsNone(p.bild_waehlen(mitte, [("a", hell), ("b", dunkel)]))   # keins klar ähnlich genug

    def test_reiter_bild_abgelaufen(self):
        ort = {"id": "z1", "aktiv": True, "bild_url": None, "extras": {"google_foto": {"name": "alt"}}}
        geladen = {"z1": [{"name": "neu", "nachgeladen": True}]}
        self.assertTrue(p.bild_abgelaufen(ort, geladen))
        self.assertFalse(p.bild_abgelaufen(ort, {"z1": [{"name": "alt", "nachgeladen": True}]}))   # Name gültig
        self.assertFalse(p.bild_abgelaufen(ort, {}))                                                # noch nicht geladen
        self.assertFalse(p.bild_abgelaufen({**ort, "bild_url": "/x.webp"}, geladen))               # eigenes Hauptbild
        self.assertEqual(p.liste_fuer("abgelaufen", [ort], {}, "", geladen), [ort])

    def test_daten_wurzel(self):
        haupt = Path(self.tmp.name)
        (haupt / "data").mkdir()
        self.assertEqual(p.daten_wurzel(None, haupt), haupt / "data")
        self.assertEqual(p.daten_wurzel("x/data", haupt), Path("x/data"))
        self.assertEqual(p.daten_wurzel(None, None), Path("data"))


class SchutzTest(unittest.TestCase):
    def test_score_laesst_alter_von_hand_stehen(self):
        hand = {"wert": "0-3", "art": "belegt", "quelle": "sichtung"}
        self.assertEqual(score.alter_bestimmen({"alter": hand, "redaktion": ["alter"],
                                                "ausstattung": {"basketball": {"wert": "ja", "quelle": "osm", "beleg": "x"}}}), hand)

    def test_importe_lassen_alter_und_typ_stehen(self):
        neu = redaktion.redaktion_behalten({"typ": "kinder", "alter": {"wert": "alle"}},
                                           {"typ": "wald", "alter": {"wert": "0-3"}, "redaktion": ["typ", "alter"]})
        self.assertEqual((neu["typ"], neu["alter"]), ("wald", {"wert": "0-3"}))


if __name__ == "__main__":
    unittest.main()
