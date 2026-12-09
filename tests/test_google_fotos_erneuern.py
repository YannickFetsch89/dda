"""Tests für scraper/orte/google_fotos_erneuern.py (Wiederfinden gespeicherter Google-Fotos, ohne Netz)."""
import io
import unittest

from PIL import Image, ImageDraw

from datetime import date, timedelta

from scraper.orte.google_fotos_erneuern import (GRENZE, Lauf, abstand, bester_treffer, deckel_je_lauf, fingerabdruck,
                                                gleiche_masse, laufwoche, startpunkt, vom_fotografen)


def _bild(muster: int, groesse=(400, 300)) -> bytes:
    """Testbild mit eindeutigem Muster (Rechtecke je nach Zahl)."""
    im = Image.new("RGB", (400, 300), (240, 240, 240))
    d = ImageDraw.Draw(im)
    for k in range(6):
        if muster >> k & 1:
            d.rectangle((k * 60, 20 + k * 30, k * 60 + 80, 120 + k * 25), fill=(20 * k, 40, 200 - 25 * k))
    d.ellipse((muster * 13 % 300, 150, muster * 13 % 300 + 90, 260), fill=(200, 60, 30))
    im = im.resize(groesse)   # dasselbe Bild in anderer Größe (wie Google-Vorschauen verschiedener Breite)
    b = io.BytesIO()
    im.save(b, "JPEG", quality=90)
    return b.getvalue()


def _foto(name, autor="A", url="https://maps.google.com/maps/contrib/1", b=4032, h=3024):
    return {"name": name, "autor": autor, "autor_url": url, "breite": b, "hoehe": h}


class FotografUndMasse(unittest.TestCase):
    def test_fotograf_ueber_url_sonst_name(self):
        heute = [_foto("n1", url="https://x/2"), _foto("n2"), _foto("n3", autor="B", url=None)]
        self.assertEqual(vom_fotografen(_foto("alt"), heute), [1])
        self.assertEqual(vom_fotografen({"autor": "B", "autor_url": None}, heute), [2])

    def test_gleiche_masse(self):
        heute = [_foto("n1"), _foto("n2", b=3024, h=4032), _foto("n3")]
        self.assertEqual(gleiche_masse(_foto("alt"), heute, [0, 1, 2]), [0, 2])
        self.assertEqual(gleiche_masse({"breite": None, "hoehe": None}, heute, [0, 1, 2]), [])


class Bildvergleich(unittest.TestCase):
    def test_gleiches_bild_anderer_groesse_ist_nah(self):
        a = fingerabdruck(_bild(5))
        b = fingerabdruck(_bild(5, (800, 600)))
        self.assertLessEqual(abstand(a, b), 10)

    def test_eindeutiger_treffer(self):
        alt = fingerabdruck(_bild(9))
        kand = {0: fingerabdruck(_bild(22)), 3: fingerabdruck(_bild(9, (600, 450))), 4: fingerabdruck(_bild(41))}
        i, grund = bester_treffer(alt, kand)
        self.assertEqual(i, 3)
        self.assertIn("Bildvergleich", grund)

    def test_doppeltes_foto_ist_kein_problem(self):
        alt = fingerabdruck(_bild(9))
        kand = {0: fingerabdruck(_bild(9)), 1: fingerabdruck(_bild(9, (500, 375))), 2: fingerabdruck(_bild(22))}
        i, grund = bester_treffer(alt, kand)
        self.assertIn(i, (0, 1))
        self.assertIn("doppelt", grund)

    def test_zwei_aehnliche_aber_verschiedene_sind_mehrdeutig(self):
        alt = [True] * 128 + [False] * 128
        a = [True] * 118 + [False] * 138          # Abstand 10 zum alten
        b = [True] * 138 + [False] * 118          # Abstand 10 zum alten, 20 zu a
        self.assertIsNone(bester_treffer(alt, {0: a, 1: b})[0])

    def test_kein_aehnliches_bild(self):
        self.assertIsNone(bester_treffer(fingerabdruck(_bild(9)), {0: fingerabdruck(_bild(54))})[0])
        self.assertIsNone(bester_treffer(fingerabdruck(_bild(9)), {})[0])


class Wiederfinden(unittest.TestCase):
    """wiederfinden ohne Netz: vorschau wird ersetzt."""

    def lauf(self, bilder: dict[str, bytes | None]):
        l = Lauf("https://x", "k", "g", schreiben=False, max_vergleiche=50)
        l.vorschau = lambda name: bilder.get(name)
        return l

    def test_eindeutig_ueber_fotograf_und_masse_ohne_bildabruf(self):
        l = self.lauf({})
        neu, grund = l.wiederfinden(_foto("alt"), [_foto("n1", b=10, h=10), _foto("n2"), _foto("n3", autor="B", url="u")])
        self.assertEqual((neu["name"], grund), ("n2", "Fotograf und Maße"))

    def test_mehrdeutig_wird_per_bildvergleich_geloest(self):
        l = self.lauf({"alt": _bild(9), "n1": _bild(22), "n2": _bild(9, (600, 450))})
        neu, grund = l.wiederfinden(_foto("alt"), [_foto("n1"), _foto("n2")])
        self.assertEqual(neu["name"], "n2")

    def test_altes_foto_laedt_nicht_dann_markieren(self):
        l = self.lauf({"alt": None, "n1": _bild(22), "n2": _bild(9)})
        neu, grund = l.wiederfinden(_foto("alt"), [_foto("n1"), _foto("n2")])
        self.assertIsNone(neu)
        self.assertIn("lädt nicht", grund)

    def test_name_unveraendert(self):
        neu, grund = self.lauf({}).wiederfinden(_foto("n1"), [_foto("n1")])
        self.assertEqual(grund, "Name unverändert")


def _gueltig(j, m, d) -> bool:
    try:
        date(j, m, d)
        return True
    except ValueError:
        return False


class Deckel(unittest.TestCase):
    def test_alle_zwei_wochen_auch_ueber_den_jahreswechsel(self):
        self.assertTrue(laufwoche(date(2026, 12, 14)))
        self.assertFalse(laufwoche(date(2026, 12, 21)))
        self.assertTrue(laufwoche(date(2026, 12, 28)))     # KW 53
        self.assertFalse(laufwoche(date(2027, 1, 4)))
        self.assertTrue(laufwoche(date(2027, 1, 11)))
        self.assertFalse(laufwoche(date(2026, 12, 7)))

    def test_monatsdeckel_auf_laufmontage_verteilt(self):
        self.assertEqual(deckel_je_lauf(date(2026, 12, 9)), 500)    # Dezember 2026: 14. und 28.
        self.assertEqual(deckel_je_lauf(date(2027, 5, 1)), 333)     # Mai 2027: 3., 17. und 31.
        laeufe = [date(2027, 5, d) for d in range(1, 32) if date(2027, 5, d).weekday() == 0 and laufwoche(date(2027, 5, d))]
        self.assertEqual(len(laeufe), 3)
        # über ein ganzes Jahr nie mehr als 1.000 je Monat
        for m in range(1, 13):
            tage = [date(2027, m, d) for d in range(1, 32) if _gueltig(2027, m, d)]
            summe = sum(deckel_je_lauf(t) for t in tage if t.weekday() == 0 and laufwoche(t))
            self.assertLessEqual(summe, 1000)

    def test_startpunkt_wechselt_je_lauf(self):
        punkte = {startpunkt(600, date(2026, 12, 14) + timedelta(days=14 * w)) for w in range(4)}
        self.assertEqual(punkte, {0, 150, 300, 450})
        self.assertEqual(startpunkt(0, date(2026, 12, 7)), 0)

    def test_ohne_kontingent_kein_bildabruf(self):
        l = Lauf("https://x", "k", "g", schreiben=False, max_vergleiche=0)
        l.vorschau = lambda name: self.fail("darf nicht abrufen")
        neu, grund = l.wiederfinden(_foto("alt"), [_foto("n1"), _foto("n2")])
        self.assertEqual((neu, grund), (None, GRENZE))


if __name__ == "__main__":
    unittest.main()
