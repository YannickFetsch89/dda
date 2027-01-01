"""Erstbefüllung S3 (scraper/orte/google_fotos_abdruck_nachtrag.py, Plan Fingerabdruck S3): reine Hilfsfunktionen und
ganze Läufe gegen eine nachgebildete Datenbank und Places API (httpx.MockTransport, kein Netz, echte Testbilder aus
tests/daten/abdruck_v2)."""
import contextlib
import io
import json
import os
import sys
import unittest
import unittest.mock
from datetime import date
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

import httpx

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from scraper.orte import foto_abdruck as fa  # noqa: E402
from scraper.orte import google_fotos_abdruck_nachtrag as na  # noqa: E402

BILDER = Path(__file__).parent / "daten" / "abdruck_v2"
BILD_A = (BILDER / "01-rheinturm-duesseldorf.jpg").read_bytes()
BILD_B = (BILDER / "03-berger-kirche.jpg").read_bytes()
BILD_C = (BILDER / "20-the-eight.jpg").read_bytes()
PID = "ChIJv4tvUTa0uEcR9GZmA2GGQ9M"
ANNA = {"displayName": "Anna", "uri": "https://maps.google.com/maps/contrib/1"}
BERT = {"displayName": "Bert", "uri": "https://maps.google.com/maps/contrib/2"}


def roh(name: str, kennung: str | None, autor=ANNA, breite=400, hoehe=300) -> dict:
    f = {"name": f"places/{PID}/photos/{name}", "widthPx": breite, "heightPx": hoehe, "authorAttributions": [autor]}
    if kennung:
        f["googleMapsUri"] = f"https://www.google.com/maps/place//data=!3m4!1e2!3m2!1s{kennung}!2e10!4m2!3m1!1s0x0"
    return f


def gespeichert(name: str, kennung: str | None = None, autor="Anna", url="https://maps.google.com/maps/contrib/1", **mehr) -> dict:
    return {"name": f"places/{PID}/photos/{name}", "kennung": kennung, "breite": 400, "hoehe": 300, "autor": autor,
            "autor_url": url, **mehr}


def pfad_wert(zeile: dict, pfad: str):
    """'extras->bilder_weitere->0->google_foto->>name' auf einer Zeile auswerten."""
    teile = pfad.replace("->>", "->").split("->")
    wert = zeile
    for t in teile:
        if isinstance(wert, list):
            i = int(t)
            wert = wert[i] if i < len(wert) else None
        elif isinstance(wert, dict):
            wert = wert.get(t)
        else:
            return None
    return wert


class Welt:
    """Nachgebildete Supabase-Tabelle orte, Place Details und /media."""

    def __init__(self, orte: list[dict], fotos: dict[str, list[dict]], bilder: dict[str, bytes]):
        self.orte = {o["id"]: o for o in orte}
        self.fotos, self.bilder = fotos, bilder
        self.patches: list[tuple[dict, dict]] = []
        self.media: list[str] = []
        self.details = 0
        self.vor_patch = None    # Haken: ändert die Zeile vor dem frischen Lesen (parallele Admin-Wahl)
        self.nach_lesen = None   # Haken: ändert die Zeile NACH dem frischen Lesen, vor dem PATCH (Cursor S4-1)
        self.patch_scheitert: set[int] = set()   # Nummern der PATCH-Aufrufe (ab 1), die mit 500 scheitern
        self.patch_nr = 0
        self.fehler503: set[str] = set()          # Foto-Namen, deren /media gerade 503 liefert

    def __call__(self, req: httpx.Request) -> httpx.Response:
        url = urlsplit(str(req.url))
        q = dict(parse_qsl(url.query))
        if url.netloc == "db.test":
            if req.method == "GET":
                if "id" in q:
                    o = self.orte[q["id"].removeprefix("eq.")]
                    if self.vor_patch:
                        self.vor_patch(o)
                        self.vor_patch = None
                    antwort = httpx.Response(200, json=[{"extras": json.loads(json.dumps(o["extras"]))}])
                    if self.nach_lesen:
                        self.nach_lesen(o)
                        self.nach_lesen = None
                    return antwort
                return httpx.Response(200, json=[json.loads(json.dumps(o)) for o in self.orte.values()])
            if req.method == "PATCH":
                self.patch_nr += 1
                if self.patch_nr in self.patch_scheitert:
                    return httpx.Response(500)
                o = self.orte[q.pop("id").removeprefix("eq.")]
                q.pop("select", None)
                if all(pfad_wert(o, k) is None if v == "is.null" else pfad_wert(o, k) == v.removeprefix("eq.") for k, v in q.items()):
                    neu = json.loads(req.content)
                    o.update(neu)
                    self.patches.append((q, neu))
                    return httpx.Response(200, json=[{"id": o["id"]}])
                return httpx.Response(200, json=[])
        if url.netloc == "places.googleapis.com":
            if url.path.endswith("/media"):
                name = url.path.removeprefix("/v1/").removesuffix("/media")
                self.media.append(name)
                if name in self.fehler503:
                    return httpx.Response(503)
                return httpx.Response(200, content=self.bilder[name], headers={"content-type": "image/jpeg"}) \
                    if name in self.bilder else httpx.Response(404)
            self.details += 1
            return httpx.Response(200, json={"photos": self.fotos.get(url.path.removeprefix("/v1/places/"), [])})
        return httpx.Response(500)


def lauf(welt: Welt, schreiben=True, grenze=6000) -> tuple[na.Nachtrag, int]:
    n = na.Nachtrag("https://db.test", "k", "g", schreiben, grenze)
    n.c = httpx.Client(transport=httpx.MockTransport(welt))
    n.heute = date(2027, 1, 2)
    with contextlib.redirect_stdout(io.StringIO()):
        code = n.ausfuehren()
    return n, code


def ort(id_: str, extras: dict, bild_url=None, pid=PID, typ="restaurant") -> dict:
    return {"id": id_, "slug": f"ort-{id_}", "name": f"Ort {id_}", "typ": typ, "bild_url": bild_url,
            "google_place_id": pid, "extras": extras}


class HilfsfunktionenTest(unittest.TestCase):
    def setUp(self):
        na.PAUSE = 0

    def test_bilder_offen(self):
        abdruck = fa.abdruck_v2(BILD_A)
        o = ort("1", {"google_foto": gespeichert("t"), "bild_zweit": {"art": "google", "google_foto": gespeichert("z", abdruck=abdruck)},
                      "bilder_weitere": [{"art": "eigen", "bild_url": "/x.webp"}, {"art": "google", "google_foto": gespeichert("w")}]})
        self.assertEqual(sorted(na.bilder_offen(o)), ["titel", "weitere:1"])   # zweit hat schon einen Abdruck
        # eigenes Titelbild geht vor; eine Adresse mit key= zählt nicht als eigenes
        self.assertNotIn("titel", na.bilder_offen({**o, "bild_url": "https://x.de/a.jpg"}))
        self.assertIn("titel", na.bilder_offen({**o, "bild_url": "https://maps.googleapis.com/x?key=1"}))
        self.assertEqual(na.bilder_offen(ort("2", {"bild_zweit": {"art": "eigen", "google_foto": gespeichert("z")}})), {})

    def test_treffer_v2(self):
        a, b, c = fa.abdruck_v2(BILD_A), fa.abdruck_v2(BILD_B), fa.abdruck_v2(BILD_C)
        self.assertEqual(na.treffer_v2(a, {0: b, 1: a, 2: c})[0], 1)
        self.assertEqual(na.treffer_v2(a, {0: b, 2: c})[0], None)
        self.assertEqual(na.treffer_v2(a, {}), (None, "keine Kandidaten"))
        # dasselbe Foto doppelt in der Liste: egal welches
        self.assertIn(na.treffer_v2(a, {0: a, 1: dict(a)})[0], (0, 1))

    def test_pfade_und_setzen(self):
        self.assertEqual(na.spalte_name("titel"), "extras->google_foto->>name")
        self.assertEqual(na.spalte_name("zweit"), "extras->bild_zweit->google_foto->>name")
        self.assertEqual(na.spalte_name("weitere:2"), "extras->bilder_weitere->2->google_foto->>name")
        ex = {"google_foto": gespeichert("t"), "bild_zweit": {"art": "google", "nachweis": "N", "google_foto": gespeichert("z")},
              "bilder_weitere": [{"art": "google", "nachweis": "W", "google_foto": gespeichert("w")}]}
        for rolle, name in (("titel", "t"), ("zweit", "z"), ("weitere:0", "w")):
            self.assertEqual(na.name_von(ex, rolle), f"places/{PID}/photos/{name}")
            neu = na.eintrag_setzen(ex, rolle, {"name": "neu"})
            self.assertEqual(na.name_von(neu, rolle), "neu")
            self.assertEqual(na.name_von(ex, rolle), f"places/{PID}/photos/{name}")   # Original unverändert
        self.assertEqual(na.eintrag_setzen(ex, "zweit", {"name": "n"})["bild_zweit"]["nachweis"], "N")
        self.assertIsNone(na.name_von(ex, "weitere:5"))
        self.assertIsNone(na.name_von({"bild_zweit": {"art": "eigen", "google_foto": gespeichert("z")}}, "zweit"))

    def test_markierung_setzen(self):
        heute = date(2027, 1, 2)
        m = na.markierung_setzen({}, "titel", "lädt nicht mehr", "n1", heute)
        self.assertEqual(m, {"titel": {"datum": "2027-01-02", "grund": "lädt nicht mehr", "name": "n1"}})
        alt = {"titel": {"datum": "2026-12-20", "grund": "keine Kandidaten", "name": "n1"}}
        self.assertEqual(na.markierung_setzen(alt, "titel", "nicht mehr unter den 10", "n1", heute)["titel"]["datum"], "2026-12-20")
        self.assertEqual(na.markierung_setzen(alt, "titel", "nicht mehr unter den 10", "n2", heute)["titel"]["datum"], "2027-01-02")
        self.assertEqual(na.markierung_setzen(alt, "titel", None, "n1", heute), {})

    def test_zweischritt(self):
        neu = {"name": "neu", "kennung": "KENNUNG123"}
        self.assertTrue(na.zweischritt("titel", {"name": "alt"}, neu))
        self.assertTrue(na.zweischritt("zweit", {"name": "alt", "kennung": None}, neu))
        self.assertFalse(na.zweischritt("titel", {"name": "alt", "kennung": "KENNUNG123"}, neu))   # Kennung schon da
        self.assertFalse(na.zweischritt("titel", {"name": "neu"}, neu))                            # Name gleich
        self.assertFalse(na.zweischritt("weitere:0", {"name": "alt"}, neu))                        # nicht im Trigger

    def test_abdruck_nachtrag_behaelt_namen(self):
        alt = gespeichert("t", kennung="KENNUNG123", name_datum="2026-12-01")
        e = fa.google_foto_abdruck_nachtrag(alt, BILD_A)
        self.assertEqual((e["name"], e["kennung"], e["name_datum"]), (alt["name"], "KENNUNG123", "2026-12-01"))
        self.assertTrue(fa.abdruck_gueltig(e["abdruck"]))
        self.assertIsNone(fa.google_foto_abdruck_nachtrag(gespeichert("t"), BILD_A)["name_datum"])
        with self.assertRaises(fa.AbdruckFehler):
            fa.google_foto_abdruck_nachtrag(alt, b"")


class LaufTest(unittest.TestCase):
    def setUp(self):
        na.PAUSE = 0

    def test_kennung_in_der_liste(self):
        w = Welt([ort("1", {"google_foto": gespeichert("alt", kennung="KENNUNGaaa1")})],
                 {PID: [roh("x", "KENNUNGbbb1"), roh("neu", "KENNUNGaaa1")]},
                 {f"places/{PID}/photos/neu": BILD_A})
        n, code = lauf(w)
        self.assertEqual(code, 0)
        self.assertEqual(len(w.patches), 1)                      # Kennung schon da → ein Schritt
        bedingung, neu = w.patches[0]
        self.assertEqual(bedingung, {"extras->google_foto->>name": f"eq.places/{PID}/photos/alt", "extras->bild_zweit->google_foto->>name": "is.null",
                                     "extras->bilder_weitere->0->google_foto->>name": "is.null"})   # alle Rollen (S4-1)
        g = neu["extras"]["google_foto"]
        self.assertEqual((g["name"], g["kennung"], g["name_datum"]), (f"places/{PID}/photos/neu", "KENNUNGaaa1", "2027-01-02"))
        self.assertEqual(g["abdruck"], fa.abdruck_v2(BILD_A))
        self.assertEqual(w.media, [f"places/{PID}/photos/neu"])

    def test_ohne_kennung_fotograf_und_masse_zwei_schritte(self):
        w = Welt([ort("1", {"google_foto": gespeichert("alt"), "foto_neu_waehlen": {"titel": {"name": f"places/{PID}/photos/alt", "grund": "keine Kandidaten"}}})],
                 {PID: [roh("andere", "KENNUNGbbb1", autor=BERT), roh("neu", "KENNUNGaaa1")]},
                 {f"places/{PID}/photos/neu": BILD_A})
        lauf(w)
        self.assertEqual(len(w.patches), 2)
        (b1, s1), (b2, s2) = w.patches
        self.assertEqual(b1, b2)                                  # Schritt 1 ließ den Namen, also gleiche Bedingung
        g1, g2 = s1["extras"]["google_foto"], s2["extras"]["google_foto"]
        # Schritt 1: alter Name, aber schon Kennung und Abdruck; Schritt 2: neuer Name
        self.assertEqual((g1["name"], g1["kennung"]), (f"places/{PID}/photos/alt", "KENNUNGaaa1"))
        self.assertEqual(g1["abdruck"], g2["abdruck"])
        self.assertEqual((g2["name"], g2["kennung"]), (f"places/{PID}/photos/neu", "KENNUNGaaa1"))
        # erledigte Markierung ist in beiden Schritten weg
        self.assertNotIn("foto_neu_waehlen", s1["extras"])
        self.assertNotIn("foto_neu_waehlen", s2["extras"])

    def test_kennung_fehlt_altes_laedt(self):
        alt = f"places/{PID}/photos/alt"
        w = Welt([ort("1", {"google_foto": gespeichert("alt", kennung="KENNUNGaaa1")})],
                 {PID: [roh("x", "KENNUNGbbb1")]}, {alt: BILD_A})
        n, _ = lauf(w)
        g = w.patches[0][1]["extras"]["google_foto"]
        self.assertEqual((g["name"], g["kennung"]), (alt, "KENNUNGaaa1"))      # Name bleibt (Übergangsfrist)
        self.assertEqual(g["abdruck"], fa.abdruck_v2(BILD_A))
        self.assertEqual(w.patches[0][1]["extras"]["foto_neu_waehlen"]["titel"],
                         {"datum": "2027-01-02", "grund": "nicht mehr unter den 10", "name": alt})

    def test_kennung_fehlt_altes_laedt_nicht(self):
        alt = gespeichert("alt", kennung="KENNUNGaaa1")
        w = Welt([ort("1", {"google_foto": alt})], {PID: [roh("x", "KENNUNGbbb1")]}, {})
        lauf(w)
        ex = w.patches[0][1]["extras"]
        self.assertEqual(ex["google_foto"], alt)                                 # Eintrag unverändert
        self.assertEqual(ex["foto_neu_waehlen"]["titel"]["grund"], "lädt nicht mehr")

    def test_bildvergleich_nutzt_geladene_bilder(self):
        w = Welt([ort("1", {"bild_zweit": {"art": "google", "nachweis": "C", "google_foto": gespeichert("alt", autor="Cem", url=None)}})],
                 {PID: [roh("k1", "KENNUNGbbb1", autor=BERT), roh("k2", "KENNUNGccc1", autor=BERT, breite=500)]},
                 {f"places/{PID}/photos/alt": BILD_C, f"places/{PID}/photos/k1": BILD_B, f"places/{PID}/photos/k2": BILD_C})
        n, _ = lauf(w)
        g = w.patches[-1][1]["extras"]["bild_zweit"]["google_foto"]
        self.assertEqual(g["kennung"], "KENNUNGccc1")
        self.assertEqual(w.patches[-1][1]["extras"]["bild_zweit"]["nachweis"], "C")
        # altes Foto + 2 Kandidaten, kein weiterer Abruf für das gewählte
        self.assertEqual(len(w.media), 3)
        self.assertEqual(n.ergebnis["Abdruck: Bildvergleich"], 1)

    def test_bildvergleich_ohne_treffer_markiert_mit_abdruck(self):
        alt = f"places/{PID}/photos/alt"
        w = Welt([ort("1", {"google_foto": gespeichert("alt", autor="Cem", url=None)})],
                 {PID: [roh("k1", "KENNUNGbbb1", autor=BERT)]}, {alt: BILD_C, f"places/{PID}/photos/k1": BILD_B})
        lauf(w)
        ex = w.patches[0][1]["extras"]
        self.assertEqual(ex["google_foto"]["name"], alt)
        self.assertTrue(fa.abdruck_gueltig(ex["google_foto"]["abdruck"]))
        self.assertEqual(ex["foto_neu_waehlen"]["titel"]["grund"], "nicht mehr unter den 10")

    def test_keine_place_id(self):
        w = Welt([ort("1", {"google_foto": gespeichert("alt")}, pid=None, typ="spielplatz")], {}, {})
        n, _ = lauf(w)
        self.assertEqual(w.details, 0)
        self.assertEqual(w.patches[0][1]["extras"]["foto_neu_waehlen"]["titel"]["grund"], "keine Place-ID")

    def test_spielplatz_place_id_aus_extras_und_zusatzbild(self):
        ex = {"spielplatz": {"google": {"place_id": PID}},
              "bilder_weitere": [{"art": "eigen", "bild_url": "/a.webp"}, {"art": "google", "google_foto": gespeichert("w", kennung="KENNUNGwww1")}]}
        w = Welt([ort("1", ex, pid=None, typ="spielplatz")], {PID: [roh("w2", "KENNUNGwww1")]}, {f"places/{PID}/photos/w2": BILD_B})
        lauf(w)
        bedingung, neu = w.patches[0]
        # alle Foto-Rollen in der Bedingung (S4-1): Titel/Essensbild leer, Zusatzbild 0 eigenes, 1 Google, Stelle 2 frei
        self.assertEqual(bedingung, {"extras->google_foto->>name": "is.null", "extras->bild_zweit->google_foto->>name": "is.null",
                                     "extras->bilder_weitere->0->google_foto->>name": "is.null",
                                     "extras->bilder_weitere->1->google_foto->>name": f"eq.places/{PID}/photos/w",
                                     "extras->bilder_weitere->2->google_foto->>name": "is.null"})
        self.assertEqual(neu["extras"]["bilder_weitere"][1]["google_foto"]["name"], f"places/{PID}/photos/w2")
        self.assertEqual(neu["extras"]["bilder_weitere"][0], {"art": "eigen", "bild_url": "/a.webp"})

    def test_parallele_neuwahl_wird_nicht_ueberschrieben(self):
        w = Welt([ort("1", {"google_foto": gespeichert("alt", kennung="KENNUNGaaa1")})],
                 {PID: [roh("neu", "KENNUNGaaa1")]}, {f"places/{PID}/photos/neu": BILD_A})
        w.vor_patch = lambda o: o["extras"].update({"google_foto": gespeichert("admin", kennung="KENNUNGzzz1")})
        n, _ = lauf(w)
        self.assertEqual(w.patches, [])
        self.assertEqual(n.ergebnis["Orte nicht geschrieben (inzwischen geändert)"], 1)

    def test_schon_mit_abdruck_wird_uebersprungen(self):
        # wie ihn die Bausteine aus S2 schreiben: mit name_datum
        g = gespeichert("alt", kennung="KENNUNGaaa1", abdruck=fa.abdruck_v2(BILD_A), name_datum="2026-12-30")
        w = Welt([ort("1", {"google_foto": g})], {PID: [roh("neu", "KENNUNGaaa1")]}, {})
        lauf(w)
        self.assertEqual((w.details, w.media, w.patches), (0, [], []))

    def test_grenze_bricht_nach_ganzem_ort_ab(self):
        orte = [ort(str(i), {"google_foto": gespeichert(f"alt{i}", kennung=f"KENNUNG{i}xxx"),
                             "bild_zweit": {"art": "google", "google_foto": gespeichert(f"z{i}", kennung=f"KENNUNGz{i}xx")}}) for i in (1, 2)]
        fotos = {PID: [roh(f"neu{i}", f"KENNUNG{i}xxx") for i in (1, 2)] + [roh(f"zn{i}", f"KENNUNGz{i}xx") for i in (1, 2)]}
        bilder = {f"places/{PID}/photos/{n}": BILD_A for n in ("neu1", "neu2", "zn1", "zn2")}
        w = Welt(orte, fotos, bilder)
        n, code = lauf(w, grenze=3)          # Ort 1 braucht 2, Ort 2 bricht beim zweiten Bild ab
        self.assertEqual(code, 1)
        self.assertEqual(len(w.patches), 1)
        self.assertNotIn("abdruck", w.orte["2"]["extras"]["google_foto"])     # Ort 2 gar nicht geschrieben

    def test_probe_ohne_bildabrufe_und_ohne_schreiben(self):
        orte = [ort("1", {"google_foto": gespeichert("alt", kennung="KENNUNGaaa1")}),
                ort("2", {"google_foto": gespeichert("alt2", kennung="KENNUNGfehlt")}),
                ort("3", {"google_foto": gespeichert("alt3")}),
                ort("4", {"google_foto": gespeichert("alt4", autor="Cem", url=None)}),
                ort("5", {"google_foto": gespeichert("alt5")}, pid=None)]
        w = Welt(orte, {PID: [roh("neu", "KENNUNGaaa1"), roh("x", "KENNUNGbbb1", autor=BERT)]}, {})
        n, code = lauf(w, schreiben=False)
        self.assertEqual((w.media, w.patches), ([], []))
        e = n.ergebnis
        self.assertEqual(e["Kennung in der Liste (sicher)"], 1)
        self.assertEqual(e["Kennung fehlt in der Liste: Markierung"], 1)
        self.assertEqual(e["ohne Kennung: Fotograf und Maße eindeutig (Treffer erst im Schreiblauf)"], 1)
        self.assertEqual(e["ohne Kennung: Bildvergleich nötig (Treffer erst im Schreiblauf)"], 1)
        self.assertEqual(e["Orte ohne Place-ID"], 1)
        # namentlich: ohne Place-ID und fehlende Kennung (Cursor S3-3, N3-2)
        self.assertEqual(sorted(n.markiert), ["Ort 2 (titel): Kennung fehlt in der Liste – Grund je nach Laden",
                                              "Ort 5 (titel): keine Place-ID"])


class NachbesserungTest(unittest.TestCase):
    """Cursor-Prüfung S3 (S3-1, S3-2, S3-4)."""

    def setUp(self):
        na.PAUSE = 0
        # kein Warten bei 429-Wiederholungen; nach jedem Test wieder das echte sleep
        warten = unittest.mock.patch.object(fa.time, "sleep", lambda _s: None)
        warten.start()
        self.addCleanup(warten.stop)

    def test_schritt2_offen(self):
        g = {"name": "n", "kennung": "KENNUNGaaa1", "abdruck": fa.abdruck_v2(BILD_A)}
        self.assertTrue(na.schritt2_offen("titel", g, {}))
        self.assertFalse(na.schritt2_offen("titel", {**g, "name_datum": "2027-01-02"}, {}))       # fertig
        self.assertFalse(na.schritt2_offen("titel", g, {"titel": {"name": "n", "grund": "x"}}))   # markiert
        self.assertTrue(na.schritt2_offen("titel", g, {"titel": {"name": "anders", "grund": "x"}}))
        self.assertFalse(na.schritt2_offen("titel", {**g, "kennung": None}, {}))
        self.assertFalse(na.schritt2_offen("titel", {**g, "abdruck": None}, {}))

    def test_schritt2_scheitert_neustart_holt_ihn_nach(self):
        # Ausgangsfoto mit altem name_datum: Schritt 1 lässt es trotzdem leer (Cursor N3-1)
        w = Welt([ort("1", {"google_foto": gespeichert("alt", name_datum="2026-11-01")})],
                 {PID: [roh("neu", "KENNUNGaaa1")]}, {f"places/{PID}/photos/neu": BILD_A})
        w.patch_scheitert = {2}
        n, _ = lauf(w)
        self.assertEqual(n.ergebnis["Schreibfehler"], 1)
        g = w.orte["1"]["extras"]["google_foto"]
        self.assertEqual((g["name"], g["kennung"], g.get("name_datum")), (f"places/{PID}/photos/alt", "KENNUNGaaa1", None))
        # Neustart: das Bild gilt als offen, bekommt den neuen Namen ohne Bildabruf, in einem Schritt
        w.patch_scheitert, w.media, w.patches = set(), [], []
        n, _ = lauf(w)
        self.assertEqual(w.media, [])
        self.assertEqual(len(w.patches), 1)
        g2 = w.orte["1"]["extras"]["google_foto"]
        self.assertEqual((g2["name"], g2["name_datum"]), (f"places/{PID}/photos/neu", "2027-01-02"))
        self.assertEqual(g2["abdruck"], g["abdruck"])
        self.assertEqual(n.ergebnis["Abdruck: Schritt 2 nachgeholt"], 1)
        # dritter Start: nichts mehr offen
        w.patches = []
        lauf(w)
        self.assertEqual(w.patches, [])

    def test_altes_foto_voruebergehend_nicht_erreichbar(self):
        alt = gespeichert("alt", kennung="KENNUNGaaa1")
        w = Welt([ort("1", {"google_foto": alt})], {PID: [roh("x", "KENNUNGbbb1")]}, {})
        w.fehler503 = {alt["name"]}
        n, _ = lauf(w)
        self.assertEqual(w.patches, [])                 # keine Markierung „lädt nicht mehr“
        self.assertEqual(n.ergebnis["unverändert (Google gerade nicht erreichbar)"], 1)

    def test_altes_foto_endgueltig_weg(self):
        w = Welt([ort("1", {"google_foto": gespeichert("alt", kennung="KENNUNGaaa1")})], {PID: [roh("x", "KENNUNGbbb1")]}, {})
        lauf(w)
        self.assertEqual(w.patches[0][1]["extras"]["foto_neu_waehlen"]["titel"]["grund"], "lädt nicht mehr")

    def test_neues_foto_voruebergehend_nicht_erreichbar(self):
        w = Welt([ort("1", {"google_foto": gespeichert("alt", kennung="KENNUNGaaa1")})], {PID: [roh("neu", "KENNUNGaaa1")]}, {})
        w.fehler503 = {f"places/{PID}/photos/neu"}
        n, _ = lauf(w)
        self.assertEqual(w.patches, [])
        self.assertEqual(n.ergebnis["unverändert (Google gerade nicht erreichbar)"], 1)

    def test_kandidat_voruebergehend_nicht_erreichbar(self):
        alt = f"places/{PID}/photos/alt"
        w = Welt([ort("1", {"google_foto": gespeichert("alt", autor="Cem", url=None)})],
                 {PID: [roh("k1", "KENNUNGbbb1", autor=BERT), roh("k2", "KENNUNGccc1", autor=BERT)]},
                 {alt: BILD_C, f"places/{PID}/photos/k1": BILD_B})
        w.fehler503 = {f"places/{PID}/photos/k2"}
        lauf(w)
        self.assertEqual(w.patches, [])                 # kein falsches „nicht mehr unter den 10“

    def test_main_schalter(self):
        aufrufe = []

        class Attrappe:
            def __init__(self, *args):
                aufrufe.append(args)

            def ausfuehren(self):
                return 0

        basis = {"SUPABASE_URL": "https://db.test", "SUPABASE_KEY": "lese", "SUPABASE_SERVICE_KEY": "dienst",
                 "GOOGLE_PLACES_API_KEY": "g"}
        echt = na.Nachtrag
        na.Nachtrag = Attrappe
        try:
            for argv, env, erwartet in (
                (["--schreiben"], basis, (False, "dienst")),                                        # Variable fehlt → Probe
                (["--schreiben"], {**basis, "GOOGLE_FOTOS_ERNEUERN": "1"}, (True, "dienst")),
                ([], {**basis, "SUPABASE_SERVICE_KEY": ""}, (False, "lese")),                        # Probe mit Lese-Schlüssel
            ):
                with self.subTest(argv=argv), unittest.mock.patch.dict(os.environ, env, clear=True), \
                        unittest.mock.patch.object(sys, "argv", ["x", *argv]), self.assertRaises(SystemExit):
                    na.main()
                self.assertEqual((aufrufe[-1][3], aufrufe[-1][1]), erwartet)
            # Schreiben ohne Dienst-Schlüssel: Abbruch, kein Lauf
            n = len(aufrufe)
            with unittest.mock.patch.dict(os.environ, {**basis, "SUPABASE_SERVICE_KEY": "", "GOOGLE_FOTOS_ERNEUERN": "1"}, clear=True), \
                    unittest.mock.patch.object(sys, "argv", ["x", "--schreiben"]), self.assertRaises(SystemExit):
                na.main()
            self.assertEqual(len(aufrufe), n)
            # Grenze höchstens 6.000
            with unittest.mock.patch.dict(os.environ, basis, clear=True), \
                    unittest.mock.patch.object(sys, "argv", ["x", "--grenze", "99999"]), self.assertRaises(SystemExit):
                na.main()
            self.assertEqual(aufrufe[-1][4], 6000)
        finally:
            na.Nachtrag = echt


class GemischtTest(unittest.TestCase):
    """Erster Schreiblauf 01.01.: zwei Schritte für das Titelbild, ein Schritt für ein anderes Bild im selben Ort."""

    def setUp(self):
        na.PAUSE = 0

    def test_zwei_schritte_mit_umbenanntem_zweitbild(self):
        w = Welt([ort("1", {"google_foto": gespeichert("alt"),
                            "bild_zweit": {"art": "google", "google_foto": gespeichert("z-alt", kennung="KENNUNGzzz1")},
                            "bilder_weitere": [{"art": "google", "google_foto": gespeichert("w-alt", kennung="KENNUNGwww1")}]})],
                 {PID: [roh("neu", "KENNUNGaaa1"), roh("z-neu", "KENNUNGzzz1"), roh("w-neu", "KENNUNGwww1")]},
                 {f"places/{PID}/photos/alt": BILD_A, f"places/{PID}/photos/neu": BILD_A, f"places/{PID}/photos/z-neu": BILD_B,
                  f"places/{PID}/photos/w-neu": BILD_C})
        n, _ = lauf(w)
        self.assertEqual(len(w.patches), 2)
        (b1, _), (b2, _) = w.patches
        self.assertEqual(b2["extras->bild_zweit->google_foto->>name"], f"eq.places/{PID}/photos/z-neu")
        self.assertEqual(b2["extras->bilder_weitere->0->google_foto->>name"], f"eq.places/{PID}/photos/w-neu")
        self.assertEqual(b1["extras->google_foto->>name"], b2["extras->google_foto->>name"])
        ex = w.orte["1"]["extras"]
        self.assertEqual(ex["google_foto"]["name"], f"places/{PID}/photos/neu")
        self.assertEqual(ex["google_foto"]["name_datum"], "2027-01-02")
        self.assertEqual(ex["bild_zweit"]["google_foto"]["name"], f"places/{PID}/photos/z-neu")
        self.assertEqual(n.ergebnis["zwei Schritte (Sitemap-lastmod)"], 1)
        # Neustart: nichts mehr offen
        w.patches, w.media = [], []
        lauf(w)
        self.assertEqual((w.patches, w.media), ([], []))

    def test_laedt_nicht_mehr_kostet_beim_neustart_nichts(self):
        w = Welt([ort("1", {"google_foto": gespeichert("alt", kennung="KENNUNGaaa1")})], {PID: [roh("x", "KENNUNGbbb1")]}, {})
        lauf(w)
        self.assertEqual(w.orte["1"]["extras"]["foto_neu_waehlen"]["titel"]["grund"], "lädt nicht mehr")
        w.patches, w.media, w.details = [], [], 0
        lauf(w)
        self.assertEqual((w.patches, w.media, w.details), ([], [], 0))

    def test_alter_grund_des_zwei_wochen_jobs_wird_neu_geprueft(self):
        alt = f"places/{PID}/photos/alt"
        o = ort("1", {"google_foto": gespeichert("alt"),
                      "foto_neu_waehlen": {"titel": {"name": alt, "grund": "altes Foto lädt nicht mehr – bitte neu wählen"}}})
        self.assertIn("titel", na.bilder_offen(o))


class LaderTest(unittest.TestCase):
    """bild_laden_status: nur 400/403/404/410 sind endgültig (Cursor S3-1, N3-2)."""

    def setUp(self):
        warten = unittest.mock.patch.object(fa.time, "sleep", lambda _s: None)
        warten.start()
        self.addCleanup(warten.stop)

    def laden(self, antwort):
        aufrufe = []

        def handler(req):
            aufrufe.append(req)
            if isinstance(antwort, Exception):
                raise antwort
            return antwort(len(aufrufe)) if callable(antwort) else antwort

        c = httpx.Client(transport=httpx.MockTransport(handler))
        return fa.bild_laden_status(c, "g", "places/x/photos/y"), len(aufrufe)

    def test_tabelle(self):
        faelle = [
            (httpx.Response(200, content=b"bild"), (b"bild", True), 1),
            (httpx.Response(200, content=b""), (None, False), 1),        # leere Antwort: vorübergehend
            (httpx.Response(400), (None, True), 1),
            (httpx.Response(403), (None, True), 1),
            (httpx.Response(404), (None, True), 1),
            (httpx.Response(410), (None, True), 1),
            (httpx.Response(401), (None, False), 1),
            (httpx.Response(500), (None, False), 1),
            (httpx.Response(503), (None, False), 1),
            (httpx.Response(429), (None, False), 3),                     # drei Versuche, dann vorübergehend
            (httpx.ConnectError("weg"), (None, False), 1),
            (httpx.ReadTimeout("langsam"), (None, False), 1),
        ]
        for antwort, erwartet, versuche in faelle:
            with self.subTest(antwort=getattr(antwort, "status_code", type(antwort).__name__)):
                self.assertEqual(self.laden(antwort), (erwartet, versuche))

    def test_429_dann_bild(self):
        self.assertEqual(self.laden(lambda n: httpx.Response(429) if n < 3 else httpx.Response(200, content=b"b")), ((b"b", True), 3))

    def test_bild_laden_bleibt_gleich(self):
        c = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(404)))
        self.assertIsNone(fa.bild_laden(c, "g", "places/x/photos/y"))
        c = httpx.Client(transport=httpx.MockTransport(lambda r: httpx.Response(200, content=b"b")))
        self.assertEqual(fa.bild_laden(c, "g", "places/x/photos/y"), b"b")


if __name__ == "__main__":
    unittest.main()
