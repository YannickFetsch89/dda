"""Tests für die Aufmacherbilder (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Schritt 2) – ohne Netz, ohne Modell.
python -m unittest tests.test_magazin_bild
"""
import io
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

from PIL import Image

from pipeline import magazin_bild as mb

BID = "79b06de0-41f3-4647-bed2-d07956059ebf"
BRIEF = mb.Briefing("Düsseldorf mit Kindern", "Musical · Kinderkino · Rodelbahn", "a family at a winter market")


def png(breite=300, hoehe=200) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (breite, hoehe), (20, 30, 60)).save(out, "PNG")
    return out.getvalue()


def pruefung(**abw):
    p = {"gelesene_bildzeile": BRIEF.bildzeile, "gelesene_unterzeile": BRIEF.unterzeile, "bildzeile_exakt": True,
         "unterzeile_exakt": True, "text_im_quadrat_vollstaendig": True, "text_im_breitbild_vollstaendig": True,
         "weitere_schrift_oder_logos": False,
         "fotorealistisch": False, "alt_text": "Familie von hinten vor einem Karussell", "anmerkung": ""}
    p.update(abw)
    return p


class FakeDb:
    def __init__(self, beitrag=None, kosten=0.0, orte=None):
        self.beitrag = {"id": BID, "slug": "familie-dezember", "rubrik": "familie", "titel": "10 Empfehlungen",
                        "status": "in_pruefung", "hero_bild": "/fallback/ostern-3.webp", "aufmacher": None,
                        "ort_slugs": [], "ki_entwurf": {"bild": {"bildzeile": BRIEF.bildzeile,
                                                                "unterzeile": BRIEF.unterzeile, "szene": BRIEF.szene}},
                        "gueltig_von": "2026-12-01", **(beitrag or {})}
        self.kosten = [{"id": "k0", "art": "gemessen", "kosten_usd": kosten}] if kosten else []
        self.gesetzt: list[dict] = []
        self.orte = orte or []

    def beitrag_laden(self, beitrag_id):
        return self.beitrag if beitrag_id == BID else None

    def bildkosten(self, seit_iso):
        return sum(k["kosten_usd"] for k in self.kosten)

    def kosten_eintragen(self, eintrag):
        self.kosten.append({"id": f"k{len(self.kosten) + 1}", **eintrag})
        return self.kosten[-1]["id"]

    def kosten_aktualisieren(self, kosten_id, werte):
        next(k for k in self.kosten if k["id"] == kosten_id).update(werte)

    def aufmacher_setzen(self, beitrag_id, werte):
        self.gesetzt.append(werte)

    def orte_bilder(self, slugs):
        return [o for o in self.orte if o["slug"] in slugs]


class FakeSpeicher:
    def __init__(self):
        self.dateien: dict[str, bytes] = {}

    def hochladen(self, pfad, daten, mime):
        assert mime == "image/webp"
        assert pfad not in self.dateien, "nie überschreiben"
        self.dateien[pfad] = daten


def erzeuger(aufrufe):
    def erzeugen(prompt):
        aufrufe.append(prompt)
        return mb.Rohbild(png(), 0.08)
    return erzeugen


def pruefer(folge):
    """Gibt die Prüfergebnisse der Reihe nach zurück."""
    it = iter(folge)

    def pruefen(daten, briefing, mit_text):
        return next(it), 0.01
    return pruefen


class StilTest(unittest.TestCase):
    def test_stile_je_rubrik(self):
        self.assertEqual(mb.stil_fuer("wochenvorschau", date(2026, 12, 7)), "papierschnitt")
        self.assertEqual(mb.stil_fuer("saison", date(2026, 12, 7)), "litho")
        self.assertEqual(mb.stil_fuer("familie", date(2026, 12, 1)), "gouache")
        self.assertEqual(mb.stil_fuer("familie", date(2027, 1, 1)), "aquarell")
        self.assertEqual(mb.stil_fuer("familie", date(2027, 4, 1)), "knete")

    def test_prompt_mit_und_ohne_text(self):
        mit = mb.prompt_bauen(BRIEF, "gouache", True, "mehr Schnee")
        self.assertIn('"Düsseldorf mit Kindern"', mit)
        self.assertIn("middle 55 percent", mit)
        self.assertIn("mehr Schnee", mit)
        self.assertIn(mb.STIL["gouache"], mit)
        ohne = mb.prompt_bauen(BRIEF, "gouache", False)
        self.assertNotIn("Düsseldorf mit Kindern", ohne)
        self.assertIn("No text", ohne)

    def test_briefing_grenzen(self):
        self.assertEqual(BRIEF.pruefen(), [])
        self.assertTrue(mb.Briefing("x" * 33, "a", "b").pruefen())
        self.assertTrue(mb.Briefing('Zitat "x"', "a", "b").pruefen())
        self.assertTrue(mb.Briefing("a", "", "b").pruefen())

    def test_bewerten(self):
        self.assertIsNone(mb.bewerten(pruefung()))
        self.assertIn("fotorealistisch", mb.bewerten(pruefung(fotorealistisch=True)))
        self.assertIn("weicht ab", mb.bewerten(pruefung(bildzeile_exakt=False)))
        self.assertIn("1:1", mb.bewerten(pruefung(text_im_quadrat_vollstaendig=False)))
        self.assertIn("16:9", mb.bewerten(pruefung(text_im_breitbild_vollstaendig=False)))
        self.assertIn("Logos", mb.bewerten(pruefung(weitere_schrift_oder_logos=True)))

    def test_zuschnitte(self):
        im = Image.new("RGB", (2496, 1664))
        self.assertEqual(mb.quadrat(im).size, (1664, 1664))
        self.assertEqual(mb.breitbild(im).size, (2496, 1404))

    def test_webp_verkleinert(self):
        daten = mb.webp(png(2496, 1664))
        im = Image.open(io.BytesIO(daten))
        self.assertEqual((im.format, im.width, im.height), ("WEBP", 1920, 1280))


class AblaufTest(unittest.TestCase):
    def test_zwei_varianten_beim_ersten_versuch(self):
        db, sp, aufrufe = FakeDb(), FakeSpeicher(), []
        e = mb.aufmacher_erzeugen(db, sp, BID, erzeugen=erzeuger(aufrufe), pruefen=pruefer([pruefung(), pruefung()]))
        self.assertEqual(len(aufrufe), 2)
        self.assertEqual(len(e.varianten), 2)
        self.assertEqual(len(sp.dateien), 2)
        werte = db.gesetzt[-1]
        self.assertEqual(werte["hero_bild"], e.varianten[0]["pfad"])
        self.assertRegex(werte["hero_bild"], mb.UUID.pattern[1:-1].join(["^/magazin-bilder/", r"/ki-[0-9]+-[0-9a-f]{4}\.webp$"]))
        self.assertFalse(werte["hero_ki"])
        self.assertEqual(werte["hero_nachweis"], "dies.das.düsseldorf")
        self.assertEqual(werte["hero_alt"], "Familie von hinten vor einem Karussell")
        self.assertEqual(werte["aufmacher"]["gewaehlt"], e.varianten[0]["id"])
        self.assertEqual(werte["aufmacher"]["varianten"][0]["stil"], "gouache")
        # Kosten: alle Reservierungen gemessen, Summe stimmt
        self.assertTrue(all(k["art"] == "gemessen" for k in db.kosten))
        self.assertAlmostEqual(e.kosten_usd, 0.18)

    def test_schriftfehler_dann_sicherheitsnetz_ohne_schrift(self):
        db, sp, aufrufe = FakeDb(), FakeSpeicher(), []
        falsch = pruefung(bildzeile_exakt=False, gelesene_bildzeile="Düseldorf mit Kindern")
        e = mb.aufmacher_erzeugen(db, sp, BID, varianten=1, erzeugen=erzeuger(aufrufe),
                                  pruefen=pruefer([falsch, falsch, pruefung()]))
        self.assertEqual(len(aufrufe), 3)
        self.assertNotIn("Düsseldorf mit Kindern", aufrufe[2])   # dritter Aufruf ohne Schrift
        self.assertFalse(e.varianten[0]["text_im_bild"])
        self.assertEqual(sum("weicht ab" in h for h in e.hinweise), 2)

    def test_fotorealistisch_wird_verworfen(self):
        db, sp, aufrufe = FakeDb(), FakeSpeicher(), []
        e = mb.aufmacher_erzeugen(db, sp, BID, varianten=1, erzeugen=erzeuger(aufrufe),
                                  pruefen=pruefer([pruefung(fotorealistisch=True), pruefung()]))
        self.assertEqual(len(aufrufe), 2)
        self.assertTrue(e.varianten[0]["text_im_bild"])
        self.assertFalse(any(v.get("fotorealistisch") for v in e.varianten))

    def test_deckel_stoppt_vor_dem_aufruf(self):
        db, sp, aufrufe = FakeDb(kosten=9.95), FakeSpeicher(), []
        e = mb.aufmacher_erzeugen(db, sp, BID, erzeugen=erzeuger(aufrufe), pruefen=pruefer([]))
        self.assertEqual(aufrufe, [])
        self.assertEqual(e.varianten, [])
        self.assertTrue(any("Deckel" in h for h in e.hinweise))
        self.assertEqual(db.gesetzt, [])

    def test_eigenes_bild_bleibt_ohne_waehlen(self):
        db = FakeDb({"hero_bild": "/magazin-bilder/" + BID + "/foto-1.webp", "aufmacher": {"gewaehlt": "foto-1"}})
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, varianten=1, ki_erzwingen=True,
                                  erzeugen=erzeuger([]), pruefen=pruefer([pruefung()]))
        self.assertEqual(len(e.varianten), 1)
        self.assertNotIn("hero_bild", db.gesetzt[-1])
        self.assertEqual(db.gesetzt[-1]["aufmacher"]["gewaehlt"], "foto-1")

    def test_waehlen_ersetzt_den_aufmacher(self):
        db = FakeDb({"hero_bild": "/magazin-bilder/" + BID + "/foto-1.webp", "aufmacher": {"gewaehlt": "foto-1"}})
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, varianten=1, ki_erzwingen=True, waehlen=True,
                                  erzeugen=erzeuger([]), pruefen=pruefer([pruefung()]))
        self.assertEqual(db.gesetzt[-1]["hero_bild"], e.varianten[0]["pfad"])

    def test_veroeffentlichte_bekommen_nur_varianten(self):
        db = FakeDb({"status": "veroeffentlicht"})
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, varianten=1, waehlen=True, erzeugen=erzeuger([]),
                                  pruefen=pruefer([pruefung()]))
        self.assertEqual(len(e.varianten), 1)
        self.assertEqual(set(db.gesetzt[-1]), {"aufmacher"})   # kein hero_* – den Aufmacher wählt der Admin
        self.assertIsNone(db.gesetzt[-1]["aufmacher"].get("gewaehlt"))

    def test_zurueckgezogene_bleiben_unberuehrt(self):
        db = FakeDb({"status": "zurueckgezogen"})
        with self.assertRaises(ValueError):
            mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, erzeugen=erzeuger([]), pruefen=pruefer([]))
        self.assertEqual(db.gesetzt, [])

    def test_ohne_schrift_fuer_schrift_selbst_setzen(self):
        db, aufrufe = FakeDb(), []
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, varianten=1, ohne_schrift=True, erzeugen=erzeuger(aufrufe),
                                  pruefen=pruefer([pruefung()]))
        self.assertEqual(len(aufrufe), 1)
        self.assertNotIn("Düsseldorf mit Kindern", aufrufe[0])
        self.assertFalse(e.varianten[0]["text_im_bild"])

    def test_briefing_per_claude_wenn_keins_da(self):
        db, aufrufe = FakeDb({"ki_entwurf": None}), []
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, varianten=1, erzeugen=erzeuger(aufrufe),
                                  pruefen=pruefer([pruefung()]), briefing_ki=lambda b: (BRIEF, 0.02))
        self.assertEqual(len(e.varianten), 1)
        self.assertEqual(db.gesetzt[-1]["aufmacher"]["briefing"]["bildzeile"], BRIEF.bildzeile)
        self.assertAlmostEqual(e.kosten_usd, 0.11)

    def test_fehler_speichert_schon_erzeugte_variante(self):
        db, aufrufe = FakeDb(), []

        def erzeugen(prompt):
            aufrufe.append(prompt)
            if len(aufrufe) == 2:
                raise RuntimeError("xAI antwortet 500")
            return mb.Rohbild(png(), 0.08)
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, erzeugen=erzeugen, pruefen=pruefer([pruefung()]))
        self.assertTrue(e.fehler)
        self.assertEqual(len(e.varianten), 1)
        self.assertEqual(len(db.gesetzt[-1]["aufmacher"]["varianten"]), 1)

    def test_reservierung_aufgeloest_bei_ablehnung_und_pruefungsfehler(self):
        db = FakeDb()

        def abgelehnt(prompt):
            raise mb.XaiAbgelehnt("xAI antwortet 400")
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, varianten=1, erzeugen=abgelehnt, pruefen=pruefer([]))
        self.assertTrue(e.fehler)
        self.assertEqual([(k["art"], k["kosten_usd"]) for k in db.kosten], [("gemessen", 0)])

        db = FakeDb()

        def pruef_fehler(daten, briefing, mit_text):
            raise RuntimeError("Claude nicht erreichbar")
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, varianten=1, erzeugen=erzeuger([]), pruefen=pruef_fehler)
        self.assertTrue(e.fehler)
        self.assertEqual([(k["art"], k["kosten_usd"]) for k in db.kosten], [("gemessen", 0.08)])

    def test_eigenes_ortsfoto_geht_vor(self):
        with tempfile.TemporaryDirectory() as tmp:
            ordner = Path(tmp) / "ort-bilder" / "orte"
            ordner.mkdir(parents=True)
            (ordner / "fjaka.webp").write_bytes(png(1600, 1000))
            (ordner / "klein.webp").write_bytes(png(800, 500))
            (ordner / "hoch.webp").write_bytes(png(1600, 2133))
            orte = [{"slug": "fjaka", "name": "Fjaka", "bild_url": "/ort-bilder/orte/fjaka.webp?v=2"},
                    {"slug": "klein", "name": "Klein", "bild_url": "/ort-bilder/orte/klein.webp"},
                    {"slug": "hoch", "name": "Hoch", "bild_url": "/ort-bilder/orte/hoch.webp"},
                    {"slug": "fremd", "name": "Fremd", "bild_url": "/ort-bilder/orte/fjaka.webp", "bild_link": "https://x"}]
            db, aufrufe = FakeDb({"ort_slugs": ["fjaka", "klein", "hoch", "fremd"]}, orte=orte), []
            with mock.patch.object(mb, "WEB_PUBLIC", Path(tmp)):
                e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, erzeugen=erzeuger(aufrufe), pruefen=pruefer([]))
        self.assertEqual(aufrufe, [])
        self.assertEqual([v["art"] for v in e.varianten], ["foto"])
        self.assertEqual(db.gesetzt[-1]["hero_alt"], "Fjaka")

    def test_dry_run_ohne_aufruf(self):
        db, aufrufe = FakeDb(), []
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, dry_run=True, erzeugen=erzeuger(aufrufe), pruefen=pruefer([]))
        self.assertEqual(aufrufe, [])
        self.assertEqual(db.kosten, [])
        self.assertIn("gouache", e.hinweise[0])


# ── Schrift genau mittig (Plan Abschnitt 12, Nachtrag 10.12.2026) ─────────────────────────────────

FIXTURES = Path(__file__).resolve().parent / "fixtures"
SCHRIFT = Path(__file__).resolve().parents[1] / "web" / "lib" / "social" / "schriften" / "DMSerifDisplay-Regular.ttf"


def plakat(versatz: float, breite=1500, hoehe=1000, wolke=True, turm=True, hell=True, stoerung_links=False) -> bytes:
    """Papierschnitt-ähnliches Testbild: helle zweizeilige Überschrift auf Nachtblau, Schriftblock um `versatz`
    (Anteil der Breite) verschoben, dazu eine große Fläche (Wolke) und ein Turm neben der Schrift.
    hell=False: dunkle Schrift auf Creme (Litho/Linol/Aquarell, Cursor-Prüfung 10.12. Befund 1).
    stoerung_links=True: Wolke rechts, Turm dicht links (Spiegelfall für Versatz nach links)."""
    from PIL import ImageDraw, ImageFont
    grund, schrift, flaeche, turm_farbe, unten = (
        ((22, 32, 64), (232, 214, 170), (240, 228, 200), (200, 190, 160), (200, 170, 90)) if hell else
        ((238, 228, 205), (28, 38, 74), (60, 70, 100), (40, 50, 80), (150, 60, 50)))
    im = Image.new("RGB", (breite, hoehe), grund)
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(str(SCHRIFT), round(hoehe * 0.09))
    mitte = breite * (0.5 + versatz)
    zeilen = [("Deine Woche", round(hoehe * 0.14)), ("in Düsseldorf", round(hoehe * 0.25))]
    links_min, rechts_max = breite, 0
    for text, y in zeilen:
        x0, y0, x1, y1 = d.textbbox((0, 0), text, font=f)
        x = mitte - (x1 + x0) / 2
        d.text((x, y), text, font=f, fill=schrift)
        links_min, rechts_max = min(links_min, x + x0), max(rechts_max, x + x1)
    d.text((mitte, round(hoehe * 0.38)), "23. – 29. November", font=ImageFont.truetype(str(SCHRIFT), round(hoehe * 0.035)),
           fill=schrift, anchor="mt")
    if wolke:   # große Fläche dicht neben der Schrift
        if stoerung_links:
            d.ellipse((breite * 0.78, hoehe * 0.1, breite * 1.15, hoehe * 0.45), fill=flaeche)
        else:
            d.ellipse((-breite * 0.15, hoehe * 0.1, breite * 0.22, hoehe * 0.45), fill=flaeche)
    if turm:    # schmaler Turm dicht neben der Schrift, läuft über und unter den Zeilen weiter
        x = links_min - breite * 0.032 if stoerung_links else rechts_max + breite * 0.02
        d.rectangle((x, hoehe * 0.05, x + breite * 0.012, hoehe * 0.75), fill=turm_farbe)
    d.rectangle((0, hoehe * 0.6, breite, hoehe), fill=unten)   # Skyline-Block unten
    out = io.BytesIO()
    im.save(out, "PNG")
    return out.getvalue()


class MitteTest(unittest.TestCase):
    def test_echte_bilder_turm_und_wolke(self):
        # Verkleinerte Aufmacher vom 07.12.2026 (Wochenvorschau 23.11. mit Rheinturm dicht an der Schrift, 30.11. mit
        # Wolkenspitze neben der Schrift); von Hand nachgemessen ≈ +2 %
        for datei in ("magazin_aufmacher_turm.webp", "magazin_aufmacher_wolke.webp"):
            with self.subTest(datei=datei):
                m = mb.schrift_mitte((FIXTURES / datei).read_bytes())
                self.assertTrue(m.sicher)
                self.assertEqual(m.zeilen, 2)
                self.assertAlmostEqual(m.versatz, 0.02, delta=0.006)

    def test_synthetisch_versatz_wird_gemessen(self):
        for v in (-0.03, 0.0, 0.015, 0.035):
            with self.subTest(versatz=v):
                m = mb.schrift_mitte(plakat(v))
                self.assertTrue(m.sicher)
                self.assertAlmostEqual(m.versatz, v, delta=0.004)

    def test_dunkle_schrift_auf_hellem_grund(self):
        # Litho, Linol, Aquarell, Buntstift: dunkle Schrift auf Creme (Cursor-Prüfung 10.12.2026, Befund 1)
        for v in (-0.02, 0.03):
            with self.subTest(versatz=v):
                m = mb.schrift_mitte(plakat(v, hell=False))
                self.assertTrue(m.sicher)
                self.assertAlmostEqual(m.versatz, v, delta=0.004)
                daten, eintrag, grund = mb.mitte_ausrichten(plakat(v, hell=False))
                self.assertTrue(eintrag["korrigiert"])
                self.assertLessEqual(abs(eintrag["danach"]), 0.4)

    def test_versatz_links_mit_turm_links(self):
        # Spiegelfall: Schrift links, Turm dicht links, Wolke rechts (Cursor-Prüfung 10.12.2026, Befund 1)
        for hell in (True, False):
            with self.subTest(hell=hell):
                daten, eintrag, grund = mb.mitte_ausrichten(plakat(-0.03, hell=hell, stoerung_links=True))
                self.assertIsNone(grund)
                self.assertAlmostEqual(eintrag["gemessen"], -3.0, delta=0.4)
                self.assertTrue(eintrag["korrigiert"])
                self.assertLessEqual(abs(eintrag["danach"]), 0.4)

    def test_schneiden_bringt_die_schrift_in_die_mitte(self):
        for v in (0.03, -0.025):
            with self.subTest(versatz=v):
                daten, eintrag, grund = mb.mitte_ausrichten(plakat(v))
                self.assertIsNone(grund)
                self.assertTrue(eintrag["korrigiert"])
                self.assertAlmostEqual(eintrag["gemessen"], v * 100, delta=0.4)
                self.assertLessEqual(abs(eintrag["danach"]), 0.4)
                im = Image.open(io.BytesIO(daten))
                self.assertAlmostEqual(im.width / im.height, 1.5, delta=0.01)   # bleibt 3:2
                self.assertAlmostEqual(im.width, 1500 * (1 - 2 * abs(v)), delta=15)

    def test_kleiner_versatz_bleibt_ungeschnitten(self):
        roh = plakat(0.002)
        daten, eintrag, grund = mb.mitte_ausrichten(roh)
        self.assertIs(daten, roh)
        self.assertEqual((eintrag["sicher"], eintrag["korrigiert"], grund), (True, False, None))

    def test_zu_weit_daneben_wird_verworfen(self):
        daten, eintrag, grund = mb.mitte_ausrichten(plakat(0.07, turm=False))
        self.assertIn("neben der Mitte", grund)

    def test_ohne_schrift_nicht_gemessen(self):
        daten, eintrag, grund = mb.mitte_ausrichten(png(600, 400))
        self.assertEqual((eintrag, grund), ({"sicher": False}, None))

    def test_ablauf_schneidet_vor_der_pruefung(self):
        db, sp, gepruefte = FakeDb(), FakeSpeicher(), []

        def pruefen(daten, briefing, mit_text):
            gepruefte.append(Image.open(io.BytesIO(daten)).size)
            return pruefung(), 0.01
        e = mb.aufmacher_erzeugen(db, sp, BID, varianten=1, erzeugen=lambda p: mb.Rohbild(plakat(0.03), 0.08),
                                  pruefen=pruefen)
        self.assertLess(gepruefte[0][0], 1500)                 # Claude prüft schon das geschnittene Bild
        self.assertTrue(e.varianten[0]["mitte"]["korrigiert"])
        self.assertIn("prompt", e.varianten[0])
        self.assertIn("vertical center axis", e.varianten[0]["prompt"])

    def test_ablauf_verwirft_und_versucht_neu(self):
        db, aufrufe = FakeDb(), []

        def erzeugen(prompt):
            aufrufe.append(prompt)
            return mb.Rohbild(plakat(0.07 if len(aufrufe) == 1 else 0.0, turm=False), 0.08)
        e = mb.aufmacher_erzeugen(db, FakeSpeicher(), BID, varianten=1, erzeugen=erzeugen, pruefen=pruefer([pruefung()]))
        self.assertEqual(len(aufrufe), 2)
        self.assertTrue(e.varianten[0]["text_im_bild"])
        self.assertTrue(any("neben der Mitte" in h for h in e.hinweise))
        self.assertAlmostEqual(e.kosten_usd, 0.17)            # verworfenes Bild 0,08 + Bild 0,08 + Prüfung 0,01
        self.assertTrue(all(k["art"] == "gemessen" for k in db.kosten))


if __name__ == "__main__":
    unittest.main()
