"""Tests für scraper/orte/google_fotos_erneuern.py – täglicher Job ab S4 (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md,
Abschnitt 3 und 9). Ganze Läufe gegen eine nachgebildete Datenbank und Places API (ohne Netz), dazu die reinen Regeln.
Ersetzt die Tests des Zwei-Wochen-Jobs (N5); die Tests für Kennung, Fotograf/Maße und foto_behalten sind geblieben."""
import contextlib
import io
import json
import os
import sys
import unittest
import unittest.mock
from datetime import date
from urllib.parse import parse_qsl, urlsplit

import httpx

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from scraper.orte import foto_abdruck as fa  # noqa: E402
from scraper.orte import google_fotos_abdruck_nachtrag as na  # noqa: E402
from scraper.orte import google_fotos_erneuern as ge  # noqa: E402
from scraper.orte.foto_kennung import foto_kennung  # noqa: E402
from scraper.orte.google_fotos_gemeinsam import foto_info, gleiche_masse, vom_fotografen  # noqa: E402
from scraper.orte.google_fotos_pruefen import foto_schreiben  # noqa: E402
from scraper.orte.google_places import _foto_info, foto_behalten  # noqa: E402
from tests.test_google_fotos_abdruck_nachtrag import BERT, BILD_A, BILD_B, BILD_C, PID, Welt, gespeichert, ort, roh  # noqa: E402

LINK = "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1s{}!2e10!4m2!3m1!1s0x47b8ca19f3281d19:0x1fdef3b10cb619ad"
MONTAG = date(2027, 1, 4)
DIENSTAG = date(2027, 1, 5)
A2 = fa.abdruck_v2(BILD_A)


def _aehnlich(daten: bytes) -> bytes:
    """Dasselbe Motiv, leicht aufgehellt: kleiner, aber nicht 0er Abstand (Hinweis statt Übernahme)."""
    from PIL import Image, ImageEnhance
    with Image.open(io.BytesIO(daten)) as b:
        aus = io.BytesIO()
        ImageEnhance.Brightness(b.convert("RGB")).enhance(1.15).save(aus, "JPEG")
        return aus.getvalue()


BILD_A_AEHNLICH = _aehnlich(BILD_A)
B2 = fa.abdruck_v2(BILD_B)


def _foto(name, autor="A", url="https://maps.google.com/maps/contrib/1", b=4032, h=3024):
    return {"name": name, "autor": autor, "autor_url": url, "breite": b, "hoehe": h}


def mit(name, kennung="KENNUNGaaa1", abdruck=A2, datum="2026-12-20", **mehr):
    """Gespeichertes Foto nach S3: mit Kennung, Abdruck und name_datum."""
    return gespeichert(name, kennung=kennung, abdruck=abdruck, name_datum=datum, **mehr)


class JobWelt(Welt):
    """Welt aus den S3-Tests plus Tabelle job_herzschlag."""

    def __init__(self, *a, herzschlag=None, herzschlag_fehlt=False, **k):
        super().__init__(*a, **k)
        self.herzschlag = herzschlag
        self.herzschlag_fehlt = herzschlag_fehlt
        self.herzschlag_post: list[dict] = []
        self.details_fehler: set[str] = set()

    def __call__(self, req: httpx.Request) -> httpx.Response:
        url = urlsplit(str(req.url))
        if url.path.endswith("/job_herzschlag"):
            if self.herzschlag_fehlt:
                return httpx.Response(404, json={"code": "PGRST205"})
            if req.method == "GET":
                return httpx.Response(200, json=[self.herzschlag] if self.herzschlag else [])
            self.herzschlag_post.append(json.loads(req.content))
            return httpx.Response(201)
        if url.netloc == "places.googleapis.com" and not url.path.endswith("/media") \
                and url.path.removeprefix("/v1/places/") in self.details_fehler:
            return httpx.Response(500)
        return super().__call__(req)


def lauf(welt: Welt, schreiben=True, heute=MONTAG, grenze=ge.NOTBREMSE) -> tuple[ge.Job, int, list]:
    j = ge.Job("https://db.test", "k", "g", schreiben, grenze, smtp={"SMTP_HOST": "h", "SMTP_BENUTZER": "b", "SMTP_PASSWORT": "p"})
    j.c = httpx.Client(transport=httpx.MockTransport(welt))
    j.heute = heute
    mails = []
    j.mail_senden = lambda betreff, zeilen: mails.append((betreff, zeilen)) or True
    with contextlib.redirect_stdout(io.StringIO()):
        code = j.ausfuehren()
    return j, code, mails


def extras(w: Welt, id_="1") -> dict:
    return w.orte[id_]["extras"]


class Grundlage(unittest.TestCase):
    def setUp(self):
        na.PAUSE = 0
        warten = unittest.mock.patch.object(fa.time, "sleep", lambda _s: None)
        warten.start()
        self.addCleanup(warten.stop)


# ── reine Regeln ─────────────────────────────────────────────────────────────────────────────

class RegelnTest(unittest.TestCase):
    def test_faellig_nach_7_tagen(self):
        h = date(2027, 1, 10)
        self.assertFalse(ge.faellig({"name_datum": "2027-01-04"}, h))
        self.assertTrue(ge.faellig({"name_datum": "2027-01-03"}, h))
        self.assertTrue(ge.faellig({"name_datum": None}, h))
        self.assertTrue(ge.faellig({"name_datum": "Unsinn"}, h))

    def test_zu_alt_nach_12_tagen(self):
        h = date(2027, 1, 20)
        self.assertFalse(ge.zu_alt({"name_datum": "2027-01-08"}, h))
        self.assertTrue(ge.zu_alt({"name_datum": "2027-01-07"}, h))
        self.assertTrue(ge.zu_alt({}, h))

    def test_massen_schutz_grenzen(self):
        self.assertFalse(ge.massen_schutz(19, 100))      # unter 20 Bildern
        self.assertFalse(ge.massen_schutz(20, 400))      # genau 5 %: nicht mehr als 5 %
        self.assertTrue(ge.massen_schutz(21, 400))
        self.assertTrue(ge.massen_schutz(20, 399))
        self.assertFalse(ge.massen_schutz(0, 0))

    def test_sichtbar_bis_wie_typescript(self):
        self.assertEqual(ge.sichtbar_bis_ca(ge.NICHT_UNTER_DEN_10, "2027-01-01"), "2027-01-15")
        self.assertIsNone(ge.sichtbar_bis_ca(ge.LAEDT_NICHT_MEHR, "2027-01-01"))
        self.assertIsNone(ge.sichtbar_bis_ca(ge.NICHT_UNTER_DEN_10, None))
        ts = open(os.path.join(os.path.dirname(__file__), "..", "web", "lib", "foto-markierung.ts"), encoding="utf-8").read()
        self.assertIn(f"SICHTBAR_TAGE = {ge.SICHTBAR_TAGE};", ts)

    def test_wochenmail_faellig(self):
        self.assertTrue(ge.wochenmail_faellig(MONTAG, None, False))
        self.assertFalse(ge.wochenmail_faellig(MONTAG, MONTAG, True))                    # heute schon
        self.assertFalse(ge.wochenmail_faellig(DIENSTAG, date(2027, 1, 4), True))
        self.assertTrue(ge.wochenmail_faellig(DIENSTAG, date(2026, 12, 28), True))       # Montag ausgefallen
        self.assertFalse(ge.wochenmail_faellig(DIENSTAG, None, False))                   # ohne Herzschlag nur montags

    def test_bilder_des_orts_mit_zusatzbildern(self):
        o = ort("1", {"google_foto": gespeichert("t"), "bild_zweit": {"art": "google", "google_foto": gespeichert("z")},
                      "bilder_weitere": [{"art": "eigen", "bild_url": "/x.webp"}, {"art": "google", "google_foto": gespeichert("w")}]})
        self.assertEqual(set(ge.bilder_des_orts(o)), {"titel", "zweit", "weitere:1"})
        self.assertEqual(set(ge.bilder_des_orts({**o, "bild_url": "https://x.de/a.jpg"})), {"zweit", "weitere:1"})
        self.assertEqual(set(ge.bilder_des_orts({**o, "bild_url": "https://g/x?key=1"})), {"titel", "zweit", "weitere:1"})

    def test_veraltete_markierungen(self):
        bilder = {"titel": {"name": "t1"}, "weitere:0": {"name": "w"}}
        m = {"titel": {"name": "t1"}, "zweit": {"name": "alt"}, "weitere:0": {"name": "w-alt"}, "weitere:1": {}}
        self.assertEqual(ge.veraltete_markierungen(m, bilder), ["zweit", "weitere:0", "weitere:1"])
        self.assertEqual(ge.veraltete_markierungen(None, {}), [])

    def test_rolle_text(self):
        self.assertEqual([ge.rolle_text(r) for r in ("titel", "zweit", "weitere:0", "weitere:2")],
                         ["Titelbild", "Essens-/Getränkebild", "Zusatzbild 1", "Zusatzbild 3"])

    def test_wochenmail_inhalt(self):
        offen = [
            {"id": "a1", "name": "Café Neu", "rolle": "titel", "grund": ge.NICHT_UNTER_DEN_10, "art": ge.NICHT_UNTER_DEN_10, "datum": "2026-12-30"},
            {"id": "a2", "name": "Bar Weg", "rolle": "zweit", "grund": ge.LAEDT_NICHT_MEHR, "art": ge.LAEDT_NICHT_MEHR, "datum": "2027-01-03"},
            {"id": "a3", "name": "Alt", "rolle": "weitere:0", "grund": "keine Kandidaten", "art": ge.NICHT_UNTER_DEN_10, "datum": "2026-12-01"},
        ]
        text = "\n".join(ge.wochenmail_zeilen(offen, MONTAG))
        self.assertIn("Offene Markierungen „Foto neu wählen“: 3 (lädt nicht mehr: 1, nicht mehr unter den 10: 2)", text)
        self.assertIn("Neu seit 28.12.2026: 2", text)
        self.assertIn("- Bar Weg (Essens-/Getränkebild), seit 03.01.2027: https://admin.diesdas.events/admin/orte/a2#bild", text)
        self.assertNotIn("Alt (Zusatzbild 1), seit", text)                     # älter als eine Woche
        # Übergangsfrist: 30.12. + 14 = 13.01. (≤ 11.01.? nein), 01.12. + 14 = 15.12. (ja)
        self.assertIn("Übergangsfrist endet bald (sichtbar bis ca. 11.01.2027 oder früher): 1", text)
        self.assertIn("- Alt (Zusatzbild 1), bis ca. 15.12.2026", text)
        self.assertIn("https://admin.diesdas.events/admin/orte?filter=foto_neu", text)


# ── Regel 1: Kennung in der Liste ────────────────────────────────────────────────────────────

class Regel1Test(Grundlage):
    def test_name_aelter_als_7_tage_wird_erneuert_ohne_bildabruf(self):
        w = JobWelt([ort("1", {"google_foto": mit("alt", datum="2026-12-27", foto_fokus="x")})],
                    {PID: [roh("neu", "KENNUNGaaa1")]}, {})
        j, code, _ = lauf(w)
        g = extras(w)["google_foto"]
        self.assertEqual((code, w.media), (0, []))
        self.assertEqual((g["name"], g["name_datum"], g["kennung"], g["abdruck"]), (f"places/{PID}/photos/neu", "2027-01-04", "KENNUNGaaa1", A2))
        self.assertNotIn("foto_fokus", g)                      # Eintrag neu gebaut
        self.assertEqual(w.patches[0][0], {"extras->google_foto->>name": f"eq.places/{PID}/photos/alt", "extras->bild_zweit->google_foto->>name": "is.null",
                                     "extras->bilder_weitere->0": "is.null"})
        self.assertEqual(len(w.patches), 1)                     # ein Schritt (beide mit Kennung)

    def test_name_frisch_bleibt(self):
        w = JobWelt([ort("1", {"google_foto": mit("alt", datum="2026-12-29")})], {PID: [roh("neu", "KENNUNGaaa1")]}, {})
        j, _, _ = lauf(w)
        self.assertEqual((w.patches, w.media), ([], []))
        self.assertEqual(j.ergebnis["Name noch frisch"], 1)

    def test_kennung_wieder_da_nimmt_markierung_zurueck(self):
        alt = f"places/{PID}/photos/alt"
        w = JobWelt([ort("1", {"google_foto": mit("alt", datum="2027-01-03"),
                               "foto_neu_waehlen": {"titel": {"name": alt, "grund": ge.NICHT_UNTER_DEN_10, "datum": "2027-01-01"}}})],
                    {PID: [roh("neu", "KENNUNGaaa1")]}, {})
        j, _, _ = lauf(w)
        self.assertNotIn("foto_neu_waehlen", extras(w))
        self.assertEqual(extras(w)["google_foto"]["name"], f"places/{PID}/photos/neu")
        self.assertEqual(j.ergebnis["Markierung zurückgenommen"], 1)


# ── Regel 2 und 4: Kennung fehlt, Übergangsfrist ─────────────────────────────────────────────

class Regel2Test(Grundlage):
    def welt(self, markierung=None, bilder=None, fotos=None):
        ex = {"google_foto": mit("alt")}
        if markierung:
            ex["foto_neu_waehlen"] = {"titel": {"name": f"places/{PID}/photos/alt", **markierung}}
        return JobWelt([ort("1", ex)], {PID: fotos or [roh("x", "KENNUNGbbb1", autor=BERT)]},
                       {f"places/{PID}/photos/alt": BILD_A} if bilder is None else bilder)

    def test_kennung_fehlt_markiert_ohne_vergleich(self):
        w = self.welt()
        j, _, _ = lauf(w)
        ex = extras(w)
        self.assertEqual(ex["foto_neu_waehlen"]["titel"], {"datum": "2027-01-04", "grund": ge.NICHT_UNTER_DEN_10, "name": f"places/{PID}/photos/alt"})
        self.assertEqual(ex["google_foto"]["name"], f"places/{PID}/photos/alt")          # Bild bleibt (Übergangsfrist)
        self.assertEqual(w.media, [f"places/{PID}/photos/alt"])                          # nur Regel 4, kein Vergleich

    def test_name_abgelehnt_laedt_nicht_mehr(self):
        w = self.welt(markierung={"grund": ge.NICHT_UNTER_DEN_10, "datum": "2026-12-30"}, bilder={})
        lauf(w)
        self.assertEqual(extras(w)["foto_neu_waehlen"]["titel"]["grund"], ge.LAEDT_NICHT_MEHR)
        self.assertEqual(extras(w)["foto_neu_waehlen"]["titel"]["datum"], "2026-12-30")   # erstes Datum bleibt

    def test_laedt_nicht_mehr_kostet_nichts(self):
        w = self.welt(markierung={"grund": ge.LAEDT_NICHT_MEHR, "datum": "2026-12-30"}, bilder={})
        lauf(w)
        self.assertEqual((w.patches, w.media), ([], []))

    def test_uebergangsfrist_laedt_noch_nichts_zu_schreiben(self):
        w = self.welt(markierung={"grund": ge.NICHT_UNTER_DEN_10, "datum": "2026-12-30"})
        lauf(w)
        self.assertEqual(w.patches, [])
        self.assertEqual(len(w.media), 1)

    def test_alter_grund_wird_fester_text(self):
        w = self.welt(markierung={"grund": "Foto nicht mehr bei Google (Kennung fehlt in der Liste)", "datum": "2026-12-14"})
        lauf(w)
        self.assertEqual(extras(w)["foto_neu_waehlen"]["titel"], {"datum": "2026-12-14", "grund": ge.NICHT_UNTER_DEN_10, "name": f"places/{PID}/photos/alt"})

    def test_pruefung_voruebergehend_nicht_moeglich(self):
        w = self.welt(markierung={"grund": ge.NICHT_UNTER_DEN_10, "datum": "2026-12-30"})
        w.fehler503 = {f"places/{PID}/photos/alt"}
        lauf(w)
        self.assertEqual(w.patches, [])                                                  # nicht „lädt nicht mehr“

    def test_hinweis_nur_beim_ersten_fehlen(self):
        fotos = [roh("aehnlich", "KENNUNGccc1")]                                        # derselbe Fotograf (Anna)
        w = self.welt(fotos=fotos, bilder={f"places/{PID}/photos/alt": BILD_A, f"places/{PID}/photos/aehnlich": BILD_A_AEHNLICH})
        self.assertGreater(fa.abstand(A2, fa.abdruck_v2(BILD_A_AEHNLICH)), 0)
        j, _, _ = lauf(w)
        self.assertEqual(len(j.hinweise), 1)
        self.assertEqual(extras(w)["google_foto"]["name"], f"places/{PID}/photos/alt")   # nur Hinweis, nichts eingetragen
        w.media = []
        j, _, _ = lauf(w, heute=DIENSTAG)
        # am nächsten Tag kein Hinweis mehr; nur Vergleich mit gleich großen Fotos desselben Fotografen, dann Regel 4
        self.assertEqual((j.hinweise, w.media), ([], [f"places/{PID}/photos/aehnlich", f"places/{PID}/photos/alt"]))

    def test_gleiches_bild_unter_neuer_kennung_wird_uebernommen(self):
        """Auftraggeber 02.01.2027: dasselbe Bild (Abstand 0), derselbe Fotograf, neue Kennung → automatisch ersetzen."""
        w = self.welt(fotos=[roh("neu-hochgeladen", "KENNUNGccc1")],
                      bilder={f"places/{PID}/photos/alt": BILD_A, f"places/{PID}/photos/neu-hochgeladen": BILD_A})
        j, code, _ = lauf(w)
        ex = extras(w)
        self.assertEqual(code, 0)
        self.assertEqual((ex["google_foto"]["name"], ex["google_foto"]["kennung"]), (f"places/{PID}/photos/neu-hochgeladen", "KENNUNGccc1"))
        self.assertEqual(ex["google_foto"]["name_datum"], "2027-01-04")
        self.assertNotIn("foto_neu_waehlen", ex)                                      # keine Markierung
        self.assertEqual(j.ergebnis["gleiches Bild unter neuer Kennung übernommen"], 1)
        self.assertEqual(w.media, [f"places/{PID}/photos/neu-hochgeladen"])           # kein Abruf des alten Namens
        self.assertEqual(len(j.hinweise), 1)

    def test_schon_markiert_gleiches_bild_nur_bei_gleichen_massen(self):
        """Bestehende Markierung (z. B. MERCY 02.01.): Vergleich nur mit Fotos desselben Fotografen und derselben Maße."""
        m = {"grund": ge.NICHT_UNTER_DEN_10, "datum": "2027-01-02"}
        bilder = {f"places/{PID}/photos/alt": BILD_A, f"places/{PID}/photos/neu": BILD_A, f"places/{PID}/photos/gross": BILD_A}
        w = self.welt(markierung=m, fotos=[roh("gross", "KENNUNGddd1", breite=800, hoehe=600), roh("neu", "KENNUNGccc1")], bilder=bilder)
        j, _, _ = lauf(w)
        self.assertEqual(extras(w)["google_foto"]["kennung"], "KENNUNGccc1")
        self.assertNotIn("foto_neu_waehlen", extras(w))
        self.assertEqual(w.media, [f"places/{PID}/photos/neu"])                       # andere Maße nicht geladen
        # ähnlich, aber nicht gleich: markiert bleibt, kein Hinweis
        w = self.welt(markierung=m, fotos=[roh("neu", "KENNUNGccc1")],
                      bilder={f"places/{PID}/photos/alt": BILD_A, f"places/{PID}/photos/neu": BILD_A_AEHNLICH})
        j, _, _ = lauf(w)
        self.assertEqual(extras(w)["foto_neu_waehlen"]["titel"]["grund"], ge.NICHT_UNTER_DEN_10)
        self.assertEqual(j.hinweise, [])

    def test_anderer_fotograf_gleiches_bild_wird_nicht_uebernommen(self):
        w = self.welt(fotos=[roh("fremd", "KENNUNGccc1", autor=BERT)],
                      bilder={f"places/{PID}/photos/alt": BILD_A, f"places/{PID}/photos/fremd": BILD_A})
        lauf(w)
        self.assertEqual(extras(w)["google_foto"]["name"], f"places/{PID}/photos/alt")
        self.assertEqual(extras(w)["foto_neu_waehlen"]["titel"]["grund"], ge.NICHT_UNTER_DEN_10)

    def test_probe_zaehlt_nach_hinweis_auch_markierung_und_uebergang(self):
        """Cursor S4-2: Die Probe bricht beim Hinweis-Abruf nicht ab, sondern zählt Markierung und Übergangsfrist mit."""
        w = self.welt(fotos=[roh("aehnlich", "KENNUNGccc1")], bilder={})
        j, _, _ = lauf(w, schreiben=False)
        self.assertEqual((w.media, w.patches), ([], []))
        self.assertEqual(j.abrufe["Schreiblauf bräuchte /media Hinweis"], 1)
        self.assertEqual(j.ergebnis["Probe: würde markieren oder übernehmen (Kennung fehlt)"], 1)
        self.assertEqual(j.ergebnis["Probe: bräuchte Bildabruf (Übergangsfrist)"], 1)


# ── Regel 3: ohne Kennung ────────────────────────────────────────────────────────────────────

class Regel3Test(Grundlage):
    def test_vergleich_mit_gespeichertem_abdruck_altes_muss_nicht_laden(self):
        w = JobWelt([ort("1", {"google_foto": mit("alt", kennung=None)})],
                    {PID: [roh("b", "KENNUNGbbb1", autor=BERT), roh("a", "KENNUNGaaa1", autor=BERT)]},
                    {f"places/{PID}/photos/a": BILD_A, f"places/{PID}/photos/b": BILD_B})
        lauf(w)
        g = extras(w)["google_foto"]
        self.assertEqual((g["name"], g["kennung"]), (f"places/{PID}/photos/a", "KENNUNGaaa1"))
        self.assertNotIn(f"places/{PID}/photos/alt", w.media)
        self.assertEqual(len(w.patches), 2)                                              # zwei Schritte (Sitemap)
        self.assertEqual(w.patches[0][1]["extras"]["google_foto"]["name"], f"places/{PID}/photos/alt")

    def test_ohne_treffer_markiert(self):
        w = JobWelt([ort("1", {"google_foto": mit("alt", kennung=None)})],
                    {PID: [roh("b", "KENNUNGbbb1", autor=BERT), roh("c", "KENNUNGccc1", autor=BERT)]},
                    {f"places/{PID}/photos/alt": BILD_A, f"places/{PID}/photos/b": BILD_B, f"places/{PID}/photos/c": BILD_C})
        lauf(w)
        self.assertEqual(extras(w)["foto_neu_waehlen"]["titel"]["grund"], ge.NICHT_UNTER_DEN_10)

    def test_schon_markiert_kein_neuer_vergleich(self):
        alt = f"places/{PID}/photos/alt"
        w = JobWelt([ort("1", {"google_foto": mit("alt", kennung=None),
                               "foto_neu_waehlen": {"titel": {"name": alt, "grund": ge.NICHT_UNTER_DEN_10, "datum": "2027-01-01"}}})],
                    {PID: [roh("b", "KENNUNGbbb1", autor=BERT), roh("c", "KENNUNGccc1", autor=BERT)]}, {alt: BILD_A})
        lauf(w)
        self.assertEqual(w.media, [alt])


# ── Massen-Schutz, Notbremse, Sicherheitsnetz, Spielplätze ───────────────────────────────────

class SchutzTest(Grundlage):
    def orte(self, n):
        orte, fotos, bilder = [], {}, {}
        for i in range(n):
            pid = f"ChIJmassen{i:04d}xx"
            orte.append(ort(str(i), {"google_foto": {**mit(f"alt{i}", kennung=f"KENNUNGm{i:04d}"), "name": f"places/{pid}/photos/alt{i}"}}, pid=pid))
            fotos[pid] = [roh(f"neu{i}", f"KENNUNGx{i:04d}", autor=BERT)]
            bilder[f"places/{pid}/photos/alt{i}"] = BILD_A
        return orte, fotos, bilder

    def test_massen_schutz_markiert_nichts_und_alarmiert(self):
        w = JobWelt(*self.orte(20))
        j, code, mails = lauf(w)
        self.assertTrue(j.massen)
        self.assertEqual(w.patches, [])                          # keine Markierung, kein eindeutiger Treffer
        self.assertEqual(code, 0)
        self.assertIn("Google-Fotos: Alarm „Massen-Schutz“", [b for b, _ in mails])

    def test_19_fehlende_markieren_normal(self):
        w = JobWelt(*self.orte(19))
        j, _, mails = lauf(w)
        self.assertFalse(j.massen)
        self.assertEqual(len(w.patches), 19)
        self.assertNotIn("Google-Fotos: Alarm „Massen-Schutz“", [b for b, _ in mails])

    def test_notbremse_bricht_nach_ganzem_ort_ab(self):
        o, f, b = self.orte(19)
        w = JobWelt(o, f, b)
        j, code, mails = lauf(w, grenze=5)
        self.assertEqual(code, 1)
        self.assertEqual(len(w.patches), 5)                      # 5 Orte mit je einem Abruf, der 6. nicht
        self.assertIn("Google-Fotos: Alarm „Notbremse“", [b for b, _ in mails])

    def test_sicherheitsnetz_ohne_abdruck(self):
        w = JobWelt([ort("1", {"google_foto": gespeichert("alt", kennung="KENNUNGaaa1")})],
                    {PID: [roh("neu", "KENNUNGaaa1")]}, {f"places/{PID}/photos/neu": BILD_A})
        j, _, _ = lauf(w)
        g = extras(w)["google_foto"]
        self.assertEqual((g["name"], g["abdruck"]), (f"places/{PID}/photos/neu", A2))
        self.assertEqual(j.ergebnis["Sicherheitsnetz: Kennung"], 1)

    def test_laedt_nicht_mehr_ohne_abdruck_kennung_wieder_da(self):
        alt = f"places/{PID}/photos/alt"
        w = JobWelt([ort("1", {"google_foto": gespeichert("alt", kennung="KENNUNGaaa1"),
                               "foto_neu_waehlen": {"titel": {"name": alt, "grund": ge.LAEDT_NICHT_MEHR, "datum": "2027-01-01"}}})],
                    {PID: [roh("neu", "KENNUNGaaa1")]}, {f"places/{PID}/photos/neu": BILD_A})
        lauf(w)
        self.assertNotIn("foto_neu_waehlen", extras(w))
        self.assertEqual(extras(w)["google_foto"]["abdruck"], A2)

    def test_spielplatz_mit_place_id_in_extras_und_zusatzbild(self):
        o = ort("1", {"spielplatz": {"google": {"place_id": PID}}, "google_foto": mit("t", datum="2026-12-01"),
                      "bilder_weitere": [{"art": "google", "google_foto": mit("w", kennung="KENNUNGwww1", abdruck=B2, datum="2026-12-01")}]},
                pid=None, typ="spielplatz")
        w = JobWelt([o], {PID: [roh("t2", "KENNUNGaaa1"), roh("w2", "KENNUNGwww1")]}, {})
        lauf(w)
        ex = extras(w)
        self.assertEqual(ex["google_foto"]["name"], f"places/{PID}/photos/t2")
        self.assertEqual(ex["bilder_weitere"][0]["google_foto"]["name"], f"places/{PID}/photos/w2")
        self.assertIn("extras->bilder_weitere->0->google_foto->>name", w.patches[0][0])

    def test_keine_place_id_einmal_markiert(self):
        w = JobWelt([ort("1", {"google_foto": mit("t")}, pid=None, typ="spielplatz")], {}, {})
        lauf(w)
        self.assertEqual(extras(w)["foto_neu_waehlen"]["titel"]["grund"], ge.KEINE_PLACE_ID)
        w.patches = []
        lauf(w, heute=DIENSTAG)
        self.assertEqual(w.patches, [])

    def test_veraltete_markierung_wird_entfernt(self):
        w = JobWelt([ort("1", {"google_foto": mit("neu-gewaehlt", datum="2027-01-03"),
                               "foto_neu_waehlen": {"titel": {"name": "places/x/photos/alt", "grund": "x"}, "zweit": {"name": "weg"}}})],
                    {PID: [roh("neu-gewaehlt", "KENNUNGaaa1")]}, {})
        j, _, _ = lauf(w)
        self.assertNotIn("foto_neu_waehlen", extras(w))
        self.assertEqual(j.ergebnis["Markierung erledigt (entfernt)"], 2)

    def test_nur_markierung_entfernen_ueberschreibt_keine_parallele_neuwahl(self):
        """Cursor S4-1: Der Job entfernt nur eine veraltete Markierung; zwischen frischem Lesen und PATCH wählt der
        Admin ein neues Titelfoto. Der PATCH darf den gelesenen (alten) Stand nicht zurückschreiben."""
        w = JobWelt([ort("1", {"google_foto": mit("neu-gewaehlt", datum="2027-01-03"),
                               "foto_neu_waehlen": {"titel": {"name": "places/x/photos/alt", "grund": "x"}}})],
                    {PID: [roh("neu-gewaehlt", "KENNUNGaaa1")]}, {})
        w.nach_lesen = lambda o: o["extras"].update(google_foto=mit("admin", kennung="KENNUNGzzz1"))
        j, code, _ = lauf(w)
        self.assertEqual(code, 0)
        self.assertEqual(extras(w)["google_foto"]["name"], f"places/{PID}/photos/admin")
        self.assertEqual(w.patches, [])
        self.assertEqual(j.ergebnis["Orte nicht geschrieben (inzwischen geändert)"], 1)

    def test_namenswechsel_ueberschreibt_kein_parallel_gewaehltes_essensbild(self):
        """S4-1, andere Rolle: Der Job erneuert den Titel, der Admin wählt gleichzeitig ein neues Essensbild."""
        w = JobWelt([ort("1", {"google_foto": mit("alt")})], {PID: [roh("neu", "KENNUNGaaa1")]}, {})
        zweit = {"art": "google", "google_foto": mit("essen", kennung="KENNUNGeee1"), "nachweis": "E"}
        w.nach_lesen = lambda o: o["extras"].update(bild_zweit=zweit)
        lauf(w)
        self.assertEqual(w.patches, [])
        self.assertEqual(extras(w)["bild_zweit"]["google_foto"]["name"], f"places/{PID}/photos/essen")
        self.assertEqual(extras(w)["google_foto"]["name"], f"places/{PID}/photos/alt")   # morgen neuer Versuch

    def test_angehaengtes_eigenes_zusatzbild_wird_nicht_ueberschrieben(self):
        """Cursor N4-1: Zwischen Lesen und PATCH hängt die Pflegeseite ein eigenes Zusatzbild an."""
        w = JobWelt([ort("1", {"google_foto": mit("alt")})], {PID: [roh("neu", "KENNUNGaaa1")]}, {})
        w.nach_lesen = lambda o: o["extras"].update(bilder_weitere=[{"art": "eigen", "bild_url": "/e.webp"}])
        lauf(w)
        self.assertEqual(w.patches, [])
        self.assertEqual(extras(w)["bilder_weitere"], [{"art": "eigen", "bild_url": "/e.webp"}])

    def test_parallele_neuwahl_wird_nicht_ueberschrieben(self):
        w = JobWelt([ort("1", {"google_foto": mit("alt")})], {PID: [roh("neu", "KENNUNGaaa1")]}, {})
        w.vor_patch = lambda o: o["extras"].update(google_foto=mit("admin", kennung="KENNUNGzzz1"))
        j, _, _ = lauf(w)
        self.assertEqual(extras(w)["google_foto"]["name"], f"places/{PID}/photos/admin")
        self.assertEqual(j.ergebnis["Orte nicht geschrieben (inzwischen geändert)"], 1)


# ── Alarme, Wochenmail, Herzschlag, Probe, Schalter ──────────────────────────────────────────

class MeldungenTest(Grundlage):
    def test_name_zu_alt_bei_ausgefallener_fotoliste(self):
        w = JobWelt([ort("1", {"google_foto": mit("alt", datum="2026-12-20")})], {PID: []}, {})
        w.details_fehler = {PID}
        j, _, mails = lauf(w)
        betreffe = [b for b, _ in mails]
        self.assertIn("Google-Fotos: Alarm „Name zu alt“", betreffe)
        text = "\n".join(dict(mails)["Google-Fotos: Alarm „Name zu alt“"])
        self.assertIn("Ort 1 (Titelbild): Name vom 20.12.2026", text)

    def test_markierte_zaehlen_nicht_als_zu_alt(self):
        alt = f"places/{PID}/photos/alt"
        w = JobWelt([ort("1", {"google_foto": mit("alt", datum="2026-11-01"),
                               "foto_neu_waehlen": {"titel": {"name": alt, "grund": ge.LAEDT_NICHT_MEHR}}})], {PID: []}, {})
        j, _, mails = lauf(w)
        self.assertEqual(j.ergebnis["Name zu alt (Alarm)"], 0)

    def test_wochenmail_montags_und_herzschlag(self):
        w = JobWelt([ort("1", {"google_foto": mit("alt")})], {PID: [roh("x", "KENNUNGbbb1", autor=BERT)]},
                    {f"places/{PID}/photos/alt": BILD_A})
        j, _, mails = lauf(w)
        woche = dict(mails)["Google-Fotos: Wochenübersicht"]
        self.assertIn("- Ort 1 (Titelbild), seit 04.01.2027: https://admin.diesdas.events/admin/orte/1#bild", woche)
        self.assertEqual(w.herzschlag_post[-1]["job"], "google_fotos")
        self.assertEqual(w.herzschlag_post[-1]["wochenmail_am"], "2027-01-04")
        self.assertIn("ergebnis", w.herzschlag_post[-1]["kennzahlen"])

    def test_keine_wochenmail_dienstags_ausser_nachholen(self):
        w = JobWelt([], {}, {}, herzschlag={"wochenmail_am": "2027-01-04"})
        _, _, mails = lauf(w, heute=DIENSTAG)
        self.assertEqual(mails, [])
        w = JobWelt([], {}, {}, herzschlag={"wochenmail_am": "2026-12-28"})
        _, _, mails = lauf(w, heute=DIENSTAG)
        self.assertEqual([b for b, _ in mails], ["Google-Fotos: Wochenübersicht"])

    def test_herzschlag_tabelle_fehlt(self):
        w = JobWelt([ort("1", {"google_foto": mit("alt", datum="2027-01-03")})], {PID: [roh("neu", "KENNUNGaaa1")]}, {},
                    herzschlag_fehlt=True)
        _, code, mails = lauf(w)
        self.assertEqual(code, 0)
        self.assertEqual([b for b, _ in mails], ["Google-Fotos: Wochenübersicht"])   # montags trotzdem

    def test_probe_ohne_bildabrufe_ohne_schreiben_ohne_mail(self):
        w = JobWelt([ort("1", {"google_foto": mit("alt")}), ort("2", {"google_foto": mit("alt2", datum="2026-12-01")})],
                    {PID: [roh("x", "KENNUNGbbb1", autor=BERT)]}, {})
        w.orte["2"]["extras"]["google_foto"]["kennung"] = "KENNUNGbbb1"
        j, code, mails = lauf(w, schreiben=False)
        self.assertEqual((w.media, w.patches, mails, w.herzschlag_post), ([], [], [], []))
        self.assertEqual(j.ergebnis["Probe: bräuchte Bildabruf (Übergangsfrist)"], 1)
        self.assertEqual(j.ergebnis["Namenswechsel"], 1)

    def test_mail_ohne_smtp(self):
        j = ge.Job("https://db.test", "k", "g", True, smtp={})
        with self.assertLogs(ge.logger, "WARNING"):
            self.assertFalse(j.mail_senden("Test", ["x"]))

    def test_main_schalter(self):
        aufrufe = []

        class Attrappe:
            def __init__(self, *args):
                aufrufe.append(args)

            def ausfuehren(self):
                return 0

        basis = {"SUPABASE_URL": "https://db.test", "SUPABASE_KEY": "lese", "SUPABASE_SERVICE_KEY": "dienst",
                 "GOOGLE_PLACES_API_KEY": "g", "SMTP_HOST": "smtp"}
        echt = ge.Job
        ge.Job = Attrappe
        try:
            for argv, env, erwartet in (
                (["--schreiben"], basis, False),
                (["--schreiben"], {**basis, "GOOGLE_FOTOS_ERNEUERN": "1"}, True),
                ([], basis, False),
            ):
                with self.subTest(argv=argv), unittest.mock.patch.dict(os.environ, env, clear=True), \
                        unittest.mock.patch.object(sys, "argv", ["x", *argv]), self.assertRaises(SystemExit):
                    ge.main()
                self.assertEqual(aufrufe[-1][3], erwartet)
                self.assertEqual(aufrufe[-1][4], ge.NOTBREMSE)
                self.assertEqual(aufrufe[-1][6]["SMTP_HOST"], "smtp")
        finally:
            ge.Job = echt


# ── geblieben aus dem Zwei-Wochen-Job ────────────────────────────────────────────────────────

class FotografUndMasse(unittest.TestCase):
    def test_fotograf_ueber_url_sonst_name(self):
        heute = [_foto("n1", url="https://x/2"), _foto("n2"), _foto("n3", autor="B", url=None)]
        self.assertEqual(vom_fotografen(_foto("alt"), heute), [1])
        self.assertEqual(vom_fotografen({"autor": "B", "autor_url": None}, heute), [2])

    def test_gleiche_masse(self):
        heute = [_foto("n1"), _foto("n2", b=3024, h=4032), _foto("n3")]
        self.assertEqual(gleiche_masse(_foto("alt"), heute, [0, 1, 2]), [0, 2])
        self.assertEqual(gleiche_masse({"breite": None, "hoehe": None}, heute, [0, 1, 2]), [])


class Kennung(unittest.TestCase):
    """Feste Foto-Kennung aus googleMapsUri (15.12.2026)."""

    def test_aus_dem_link(self):
        self.assertEqual(foto_kennung({"googleMapsUri": LINK.format("CIHM0ogKEICAgIC6lJGFPQ")}), "CIHM0ogKEICAgIC6lJGFPQ")
        self.assertIsNone(foto_kennung({"googleMapsUri": LINK.format("<b>")}))
        self.assertIsNone(foto_kennung({}))
        self.assertIsNone(foto_kennung(None))

    def test_alle_leser_uebernehmen_sie(self):
        roh_ = {"name": "places/p/photos/x", "widthPx": 4, "heightPx": 3, "googleMapsUri": LINK.format("CIHM0ogKEICAgIC6lJGFPQ"),
                "authorAttributions": [{"displayName": "A", "uri": "https://maps.google.com/maps/contrib/1"}]}
        self.assertEqual(foto_info(roh_)["kennung"], "CIHM0ogKEICAgIC6lJGFPQ")
        self.assertEqual(_foto_info([roh_])[0]["kennung"], "CIHM0ogKEICAgIC6lJGFPQ")

    def test_auswahl_ohne_kennung_loescht_die_alte(self):
        # eine alte Kennung darf nie neben einem anderen Foto stehen bleiben (sonst fände der Job das alte wieder)
        gesendet = {}

        class Client:
            def patch(self, *a, json=None, **k):
                gesendet.update(json)

                class A:
                    def raise_for_status(self): pass
                    def json(self): return [{"id": "1"}]
                return A()
        extras_ = {"google_foto": {"name": "alt", "kennung": "KENNUNG_ALT", "foto_fokus": "x"}}
        neu = {**_foto("neu"), "kennung": None, "abdruck": {"v": 2, "hex": "0" * 64}}
        self.assertTrue(foto_schreiben(Client(), "https://x", "k", "1", "titel", "alt", neu, extras_))
        self.assertIsNone(gesendet["extras"]["google_foto"]["kennung"])
        self.assertEqual(gesendet["extras"]["google_foto"]["name"], "neu")
        self.assertNotIn("foto_fokus", gesendet["extras"]["google_foto"])   # Eintrag ersetzt, nicht gemischt

    def test_foto_schreiben_nur_mit_abdruck(self):
        with self.assertRaises(ValueError):
            foto_schreiben(None, "https://x", "k", "1", "titel", "alt", _foto("neu"), {})


class AktualisierenSchuetztFotos(unittest.TestCase):
    """google_places --aktualisieren ersetzt kein vorhandenes Foto (Cursor-Prüfung 09.12.2026, Befund 3)."""

    def test_vorhandene_fotos_bleiben(self):
        self.assertTrue(foto_behalten({"extras": {"google_foto": {"name": "places/x/photos/1"}}}))
        self.assertTrue(foto_behalten({"extras": {"foto_manuell": "2026-11-12"}}))
        self.assertTrue(foto_behalten({"bild_url": "https://zum-goldenen-fass.de/a.webp", "extras": {}}))

    def test_ohne_bild_oder_mit_schluessel_url_neu(self):
        self.assertFalse(foto_behalten({"extras": None}))
        self.assertFalse(foto_behalten({"bild_url": "https://places.googleapis.com/x?key=1", "extras": {}}))


if __name__ == "__main__":
    unittest.main()
