"""Tests für scraper/orte/foto_abdruck.py (Plan Fingerabdruck, S1)."""
import io
import json
import pathlib
import unittest
from datetime import date

from PIL import Image

from scraper.orte.foto_abdruck import (AbdruckFehler, abdruck_gueltig, abdruck_v2, abstand,
                                       google_foto_eintrag, google_foto_namenswechsel)

DATEN = pathlib.Path(__file__).resolve().parent / "daten"


def _png(w, h, farbe=(128, 128, 128), modus="RGB") -> bytes:
    puffer = io.BytesIO()
    Image.new(modus, (w, h), farbe).save(puffer, "PNG")
    return puffer.getvalue()


def _float_referenz(bild: bytes) -> str:
    """Wörtliche Fassung des Plans (Fließkomma je Pixel) – muss dasselbe ergeben wie die ganzzahlige Rechnung."""
    im = Image.open(io.BytesIO(bild)).convert("RGB")
    w, h = im.size
    px = im.load()
    xs = [i * w // 17 for i in range(18)]
    ys = [j * h // 16 for j in range(17)]
    bits = []
    for r in range(16):
        m = []
        for c in range(17):
            s = n = 0
            for y in range(ys[r], ys[r + 1]):
                for x in range(xs[c], xs[c + 1]):
                    rr, gg, bb = px[x, y]
                    s += 0.299 * rr + 0.587 * gg + 0.114 * bb
                    n += 1
            m.append(s / n)
        bits += [m[c] > m[c + 1] for c in range(16)]
    return "".join(format(bits[i] * 8 + bits[i + 1] * 4 + bits[i + 2] * 2 + bits[i + 3], "x") for i in range(0, 256, 4))


class AbdruckV2Test(unittest.TestCase):
    def test_feste_testbilder(self):
        erwartet = json.loads((DATEN / "abdruck_v2.json").read_text(encoding="utf-8"))["abdruecke"]
        self.assertGreaterEqual(len(erwartet), 20)
        for name, hex_ in erwartet.items():
            with self.subTest(name=name):
                self.assertEqual(abdruck_v2((DATEN / "abdruck_v2" / name).read_bytes()), {"v": 2, "hex": hex_})

    def test_gleich_wie_fliesskomma(self):
        # Alle Tor-Bilder: die ganzzahlige Rechnung ist maßgeblich, die wörtliche Fließkomma-Fassung ergibt dasselbe
        for name in sorted(p.name for p in (DATEN / "abdruck_v2").iterdir()):
            with self.subTest(name=name):
                bild = (DATEN / "abdruck_v2" / name).read_bytes()
                self.assertEqual(abdruck_v2(bild)["hex"], _float_referenz(bild))

    def test_bitpackung(self):
        # nur Spalte 0 hell → in jeder Zeile nur Bit c = 0 → je Zeile „8000“
        im = Image.new("RGB", (17, 16), (0, 0, 0))
        for y in range(16):
            im.putpixel((0, y), (255, 255, 255))
        puffer = io.BytesIO()
        im.save(puffer, "PNG")
        self.assertEqual(abdruck_v2(puffer.getvalue())["hex"], "8000" * 16)

    def test_gleichstand_null(self):
        self.assertEqual(abdruck_v2(_png(40, 30))["hex"], "0" * 64)

    def test_zu_klein_und_kaputt(self):
        with self.assertRaisesRegex(AbdruckFehler, "zu klein"):
            abdruck_v2(_png(16, 16))
        with self.assertRaisesRegex(AbdruckFehler, "zu klein"):
            abdruck_v2(_png(17, 15))
        with self.assertRaisesRegex(AbdruckFehler, "nicht lesbar"):
            abdruck_v2(b"kein bild")
        with self.assertRaises(AbdruckFehler):
            abdruck_v2(b"")

    def test_cmyk_und_16_bit_abgelehnt(self):
        puffer = io.BytesIO()
        Image.new("CMYK", (40, 30), (10, 20, 30, 40)).save(puffer, "JPEG")
        with self.assertRaisesRegex(AbdruckFehler, "nicht unterstützt"):
            abdruck_v2(puffer.getvalue())
        puffer = io.BytesIO()
        Image.new("I;16", (40, 30), 1000).save(puffer, "PNG")
        with self.assertRaisesRegex(AbdruckFehler, "nicht unterstützt"):
            abdruck_v2(puffer.getvalue())

    def test_profil_und_exif_werden_nicht_angewendet(self):
        # Abdruck = Pixel, wie sie in der Datei stehen (ohne Profil, ohne Drehung)
        for name in ("23-icc.jpg", "24-exif6.jpg"):
            with self.subTest(name=name):
                bild = (DATEN / "abdruck_v2" / name).read_bytes()
                im = Image.open(io.BytesIO(bild))
                ohne = io.BytesIO()
                Image.frombytes("RGB", im.size, im.convert("RGB").tobytes()).save(ohne, "PNG")
                self.assertEqual(abdruck_v2(bild), abdruck_v2(ohne.getvalue()))

    def test_hochformat_wird_gestreckt(self):
        self.assertTrue(abdruck_gueltig(abdruck_v2(_png(17, 400))))

    def test_gueltig_und_abstand(self):
        self.assertTrue(abdruck_gueltig({"v": 2, "hex": "0" * 64}))
        self.assertFalse(abdruck_gueltig({"v": 1, "hex": "0" * 64}))
        self.assertFalse(abdruck_gueltig({"v": 2, "hex": "A" * 64}))
        self.assertFalse(abdruck_gueltig({"v": 2, "hex": "0" * 63}))
        self.assertFalse(abdruck_gueltig(None))
        self.assertEqual(abstand({"v": 2, "hex": "f" + "0" * 63}, {"v": 2, "hex": "1" + "0" * 63}), 3)
        with self.assertRaises(ValueError):
            abstand({"v": 2, "hex": "0" * 64}, {"v": 1, "hex": "0" * 64})


class GoogleFotoEintragTest(unittest.TestCase):
    BILD = (DATEN / "abdruck_v2" / "13-julio-altstadt.jpg").read_bytes()
    API = {
        "name": "places/P1/photos/F1",
        "widthPx": 4032, "heightPx": 3024,
        "authorAttributions": [{"displayName": "Anna", "uri": "https://maps.google.com/maps/contrib/1"}],
        "googleMapsUri": "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sAbCdEfGh123!2e10!4m2!3m1!1s0x0",
    }

    def test_aus_places_api(self):
        e = google_foto_eintrag(self.API, self.BILD, heute=date(2026, 12, 29))
        self.assertEqual(set(e), {"name", "name_datum", "kennung", "abdruck", "breite", "hoehe", "autor", "autor_url"})
        self.assertEqual(e["name"], "places/P1/photos/F1")
        self.assertEqual(e["name_datum"], "2026-12-29")
        self.assertEqual(e["kennung"], "AbCdEfGh123")
        self.assertEqual((e["breite"], e["hoehe"]), (4032, 3024))
        self.assertEqual((e["autor"], e["autor_url"]), ("Anna", "https://maps.google.com/maps/contrib/1"))
        self.assertTrue(abdruck_gueltig(e["abdruck"]))

    def test_aus_kurzform_und_neu_gebaut(self):
        kurz = {"name": "places/P1/photos/F2", "kennung": "XyZ12345", "breite": 800, "hoehe": 600,
                "autor": "Ben", "autor_url": "http://unsicher", "nachweis": "alt", "abdruck": {"v": 1}}
        e = google_foto_eintrag(kurz, self.BILD)
        self.assertNotIn("nachweis", e)                  # nie ins alte Objekt gemischt
        self.assertEqual(e["abdruck"]["v"], 2)
        self.assertIsNone(e["autor_url"])                 # nur https-Links
        self.assertEqual(e["name_datum"], date.today().isoformat())

    def test_ohne_kennung(self):
        api = {**self.API, "googleMapsUri": "https://www.google.com/maps/place/xyz"}
        self.assertIsNone(google_foto_eintrag(api, self.BILD)["kennung"])

    def test_ohne_bild_kein_eintrag(self):
        with self.assertRaises(AbdruckFehler):
            google_foto_eintrag(self.API, None)
        with self.assertRaises(AbdruckFehler):
            google_foto_eintrag(self.API, b"kaputt")

    def test_ohne_namen(self):
        with self.assertRaises(ValueError):
            google_foto_eintrag({"widthPx": 1}, self.BILD)


class NamenswechselTest(unittest.TestCase):
    ALT = {"name": "places/P1/photos/ALT", "name_datum": "2026-12-01", "kennung": "AbCdEfGh123",
           "abdruck": {"v": 2, "hex": "ab" * 32}, "breite": 800, "hoehe": 600, "autor": "Anna", "autor_url": None,
           "fremd": "weg"}

    def test_uebernimmt_abdruck_sonst_frisch(self):
        e = google_foto_namenswechsel(self.ALT, GoogleFotoEintragTest.API, heute=date(2026, 12, 29))
        self.assertEqual(e["name"], "places/P1/photos/F1")
        self.assertEqual(e["name_datum"], "2026-12-29")
        self.assertEqual(e["abdruck"], {"v": 2, "hex": "ab" * 32})
        self.assertEqual((e["breite"], e["autor_url"]), (4032, "https://maps.google.com/maps/contrib/1"))
        self.assertNotIn("fremd", e)
        e["abdruck"]["hex"] = "00" * 32
        self.assertEqual(self.ALT["abdruck"]["hex"], "ab" * 32)       # Kopie, nicht dasselbe Objekt

    def test_nur_mit_abdruck_und_gleicher_kennung(self):
        with self.assertRaises(ValueError):
            google_foto_namenswechsel({**self.ALT, "abdruck": None}, GoogleFotoEintragTest.API)
        with self.assertRaises(ValueError):
            google_foto_namenswechsel({**self.ALT, "kennung": "AnderesFoto1"}, GoogleFotoEintragTest.API)
        ohne = {**GoogleFotoEintragTest.API, "googleMapsUri": ""}
        with self.assertRaises(ValueError):
            google_foto_namenswechsel(self.ALT, ohne)


class PlaceIdTest(unittest.TestCase):
    """Gleiche Regel wie placeIdVon in web/lib/admin/guides.ts (Cursor S2-2)."""

    def test_spalte_vor_extras(self):
        from scraper.orte.foto_abdruck import place_id_von
        sp = {"spielplatz": {"google": {"place_id": "ChIJextras123"}}}
        self.assertEqual(place_id_von({"google_place_id": "ChIJspalte123", "extras": sp}), "ChIJspalte123")
        self.assertEqual(place_id_von({"google_place_id": None, "extras": sp}), "ChIJextras123")
        self.assertEqual(place_id_von({"google_place_id": "  ", "extras": sp}), "ChIJextras123")

    def test_ungueltig_oder_leer(self):
        from scraper.orte.foto_abdruck import place_id_von
        self.assertIsNone(place_id_von({}))
        self.assertIsNone(place_id_von(None))
        self.assertIsNone(place_id_von({"google_place_id": "kurz"}))
        self.assertIsNone(place_id_von({"extras": {"spielplatz": {"google": {"place_id": "a/b"}}}}))
        self.assertIsNone(place_id_von({"extras": {"spielplatz": "x"}}))
        # ungültige Spalte fällt auf die Spielplatz-ID zurück (wie TypeScript)
        self.assertEqual(place_id_von({"google_place_id": "a/b", "extras": {"spielplatz": {"google": {"place_id": "ChIJextras123"}}}}),
                         "ChIJextras123")


if __name__ == "__main__":
    unittest.main()
