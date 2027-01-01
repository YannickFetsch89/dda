"""Dubletten mit zusammengesetzten Wörtern („Food“ ~ „XFood“), pipeline/deduplication._wort_enthalten (01.01.2027).

python -m unittest tests.test_dubletten_kompositum
"""
import unittest

from pipeline import deduplication as d

VISIT = {"titel": "Flingern kulinarisch – Die Food Tour", "datum": "2027-01-02", "uhrzeit": "15:00",
         "ort": "S-und U-Bahnhof Flingern, Ausgang Dorotheenstraße am Ende der Treppe und der Brücke",
         "quelle_name": "VisitDüsseldorf"}
PRINZ = {"titel": "XFood Tour – Flingern kulinarisch | Adventure World Tours", "datum": "2027-01-02",
         "uhrzeit": "15:00", "ort": "S- und U-Bahnhof Flingern", "quelle_name": "PRINZ.de Düsseldorf"}


class KompositumTest(unittest.TestCase):
    def test_flingern_kulinarisch_ist_dasselbe_event(self):
        self.assertTrue(d.aehnliches_event(VISIT, PRINZ))
        self.assertTrue(d.aehnliches_event(PRINZ, VISIT))

    def test_wort_enthalten(self):
        self.assertTrue(d._wort_enthalten("food", {"xfood"}))
        self.assertTrue(d._wort_enthalten("markt", {"weihnachtsmarkt"}))
        self.assertFalse(d._wort_enthalten("bar", {"weinbar"}))  # zu kurz
        self.assertFalse(d._wort_enthalten("food", {"foodtruck"}))  # nur als Ende, nicht als Anfang

    def test_anderer_tag_oder_andere_zeit_bleibt_getrennt(self):
        self.assertFalse(d.aehnliches_event(VISIT, {**PRINZ, "datum": "2027-01-03"}))
        self.assertFalse(d.aehnliches_event(VISIT, {**PRINZ, "uhrzeit": "18:00"}))

    def test_gleich_viele_kernwoerter_unabhaengig_von_der_reihenfolge(self):
        # Cursor-Befund 01.01.2027: bei gleich großen Kernmengen traf es nur in einer Richtung
        a = {**VISIT, "titel": "Kulinarisch Food Abend"}
        b = {**PRINZ, "titel": "Kulinarisch XFood Abend"}
        self.assertTrue(d._titel_ohne_ort_passt(a, b))
        self.assertTrue(d._titel_ohne_ort_passt(b, a))
        self.assertTrue(d.aehnliches_event(a, b))
        self.assertTrue(d.aehnliches_event(b, a))

    def test_andere_tour_am_selben_treffpunkt_bleibt_getrennt(self):
        andere = {**PRINZ, "titel": "Street Art Tour – Flingern bunt | Adventure World Tours"}
        self.assertFalse(d.aehnliches_event(VISIT, andere))


if __name__ == "__main__":
    unittest.main()
