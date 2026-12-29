"""Ortsname im Titelvergleich (Plan Scraper-Nachlauf 2026-12-22, Schritt 5 / E3) – Fälle aus der Bestandsprobe."""
import unittest

from pipeline.deduplication import _titel_ohne_ort_passt, _titel_passt, aehnliches_event, deduplizieren

APOLLO = "Roncalli's Apollo Varieté"


def ev(titel, quelle, uhrzeit="19:30", ort=APOLLO, datum="2026-12-23", **rest):
    return {"titel": titel, "datum": datum, "uhrzeit": uhrzeit, "ort": ort, "kategorie": "kultur",
            "quelle_name": quelle, "_scraper": quelle, "quelle_url": f"https://beispiel.de/{quelle}/{titel[:8]}", **rest}


VISIT = ev("Leise rieselt der Schmäh - Wiener Kaffeehausgeschichten im Apollo", "VisitDüsseldorf")
PRINZ = ev("Leise rieselt der Schmäh 2026 – Roncalli’s Apollo Varieté", "PRINZ.de Düsseldorf")


class OrtsnameImTitel(unittest.TestCase):
    def test_apollo_visit_prinz(self):
        self.assertFalse(_titel_passt(VISIT, PRINZ))  # bisher getrennt
        self.assertTrue(_titel_ohne_ort_passt(VISIT, PRINZ))
        self.assertTrue(aehnliches_event(VISIT, PRINZ))

    def test_im_lauf_eine_zeile(self):
        self.assertEqual(len(deduplizieren([dict(VISIT), dict(PRINZ)])), 1)

    def test_lso_tonhalle(self):
        a = ev("London Symphony Orchestra & Víkingur Ólafsson", "VisitDüsseldorf", "20:00", "Tonhalle Düsseldorf")
        b = ev("London Symphony Orchestra in Düsseldorf", "AllEvents.in Düsseldorf", "20:00", "Tonhalle Düsseldorf")
        self.assertTrue(aehnliches_event(a, b))

    def test_schleuse_zwei(self):
        a = ev("Silvester Spezial w/ Secondfloor, Karmaboy", "Bilker Bunker", "21:00", "Schleuse Zwei")
        b = ev("Schleuse Zwei: Silvester Spezial", "VisitDüsseldorf", "21:00", "Schleuse Zwei im Bilker Bunker")
        self.assertTrue(aehnliches_event(a, b))

    def test_comedy_open_mic(self):
        # Plan-Fall (Cursor-Prüfung Schritte 5–7, Befund 3): Titel aus der Bestandsprobe, 13.12.2026
        a = ev("Comedy Open Mic Düsseldorf", "Rausgegangen", "17:00", "Comedy Club Düsseldorf", datum="2026-12-13")
        b = ev("Comedyflash - Open Mic", "Comedy Club Düsseldorf", "17:00", "Comedy Club Düsseldorf", datum="2026-12-13")
        self.assertFalse(_titel_passt(a, b))
        self.assertTrue(_titel_ohne_ort_passt(a, b))
        self.assertTrue(aehnliches_event(a, b))

    def test_nur_ortswoerter_gemeinsam_getrennt(self):
        # Gegenfall aus dem Plan: nach dem Streichen bleibt zu wenig
        a = ev("Kunsthalle Nacht", "Kunsthalle Düsseldorf", "19:00", "Kunsthalle Düsseldorf")
        b = ev("Kunsthalle Tag", "VisitDüsseldorf", "19:00", "Kunsthalle Düsseldorf")
        self.assertFalse(_titel_ohne_ort_passt(a, b))
        self.assertFalse(aehnliches_event(a, b))

    def test_verschiedene_titel_am_selben_ort_getrennt(self):
        a = ev("Camden Chaos – Apollo Varieté", "PRINZ.de Düsseldorf")
        self.assertFalse(aehnliches_event(VISIT, a))

    def test_nur_gleichheit_oder_teilmenge(self):
        # Kein Jaccard: drei von vier gleichen Kernwörtern reichen nicht
        a = ev("Wiener Kaffeehaus Abend Walzer", "VisitDüsseldorf")
        b = ev("Wiener Kaffeehaus Abend Polka", "PRINZ.de Düsseldorf")
        self.assertFalse(_titel_ohne_ort_passt(a, b))

    def test_anderer_tag_oder_ort_nicht(self):
        self.assertFalse(aehnliches_event(VISIT, {**PRINZ, "datum": "2026-12-24"}))
        self.assertFalse(aehnliches_event(VISIT, {**PRINZ, "ort": "Savoy Theater"}))


if __name__ == "__main__":
    unittest.main()
