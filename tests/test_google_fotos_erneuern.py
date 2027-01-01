"""Tests für scraper/orte/google_fotos_erneuern.py (Wiederfinden gespeicherter Google-Fotos, ohne Netz)."""
import io
import unittest

from PIL import Image, ImageDraw

from datetime import date, timedelta

from scraper.orte.google_fotos_erneuern import (GRENZE, Lauf, abstand, bester_treffer, bilder_des_orts, deckel_je_lauf,
                                                fingerabdruck, gleiche_masse, laufwoche, startpunkt,
                                                veraltete_markierungen, vergleiche_erlaubt, vom_fotografen)
from scraper.orte.foto_kennung import foto_kennung
from scraper.orte.google_fotos_erneuern import NICHT_MEHR_BEI_GOOGLE, foto_info
from scraper.orte.google_fotos_pruefen import foto_schreiben
from scraper.orte.google_places import _foto_info, foto_behalten

LINK = "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1s{}!2e10!4m2!3m1!1s0x47b8ca19f3281d19:0x1fdef3b10cb619ad"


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

    def test_kennung_findet_foto_ohne_bildabruf_auch_bei_gleichen_massen(self):
        l = self.lauf({})
        l.vorschau = lambda name: self.fail("darf nicht abrufen")
        heute = [{**_foto("n1"), "kennung": "KENNUNG_A1"}, {**_foto("n2"), "kennung": "KENNUNG_B2"}]
        neu, grund = l.wiederfinden({**_foto("alt"), "kennung": "KENNUNG_B2"}, heute)
        self.assertEqual((neu["name"], grund), ("n2", "Kennung"))

    def test_kennung_fehlt_in_der_liste_dann_markieren_statt_raten(self):
        l = self.lauf({})
        l.vorschau = lambda name: self.fail("darf nicht abrufen")
        # genau ein Foto gleicher Fotograf + Maße – trotzdem nicht nehmen: das gespeicherte Foto ist weg
        neu, grund = l.wiederfinden({**_foto("alt"), "kennung": "KENNUNG_WEG"}, [{**_foto("n1"), "kennung": "KENNUNG_A1"}])
        self.assertEqual((neu, grund), (None, NICHT_MEHR_BEI_GOOGLE))

    def test_ungueltige_kennung_zaehlt_als_keine(self):
        neu, grund = self.lauf({}).wiederfinden({**_foto("alt"), "kennung": "<b>"}, [_foto("n1")])
        self.assertEqual(grund, "Fotograf und Maße")


class Kennung(unittest.TestCase):
    """Feste Foto-Kennung aus googleMapsUri (15.12.2026)."""

    def test_aus_dem_link(self):
        self.assertEqual(foto_kennung({"googleMapsUri": LINK.format("CIHM0ogKEICAgIC6lJGFPQ")}), "CIHM0ogKEICAgIC6lJGFPQ")
        self.assertIsNone(foto_kennung({"googleMapsUri": LINK.format("<b>")}))
        self.assertIsNone(foto_kennung({}))
        self.assertIsNone(foto_kennung(None))

    def test_alle_leser_uebernehmen_sie(self):
        roh = {"name": "places/p/photos/x", "widthPx": 4, "heightPx": 3, "googleMapsUri": LINK.format("CIHM0ogKEICAgIC6lJGFPQ"),
               "authorAttributions": [{"displayName": "A", "uri": "https://maps.google.com/maps/contrib/1"}]}
        self.assertEqual(foto_info(roh)["kennung"], "CIHM0ogKEICAgIC6lJGFPQ")
        self.assertEqual(_foto_info([roh])[0]["kennung"], "CIHM0ogKEICAgIC6lJGFPQ")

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
        extras = {"google_foto": {"name": "alt", "kennung": "KENNUNG_ALT", "foto_fokus": "x"}}
        neu = {**_foto("neu"), "kennung": None, "abdruck": {"v": 2, "hex": "0" * 64}}
        self.assertTrue(foto_schreiben(Client(), "https://x", "k", "1", "titel", "alt", neu, extras))
        self.assertIsNone(gesendet["extras"]["google_foto"]["kennung"])
        self.assertEqual(gesendet["extras"]["google_foto"]["name"], "neu")
        self.assertNotIn("foto_fokus", gesendet["extras"]["google_foto"])   # Eintrag ersetzt, nicht gemischt

    def test_foto_schreiben_nur_mit_abdruck(self):
        with self.assertRaises(ValueError):
            foto_schreiben(None, "https://x", "k", "1", "titel", "alt", _foto("neu"), {})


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

    def test_bildvergleich_nur_im_zeitplan_lauf(self):
        # Cursor-Prüfung 09.12.2026, Befund 2: ein zweiter Start am Laufmontag darf den Monatsdeckel nicht sprengen
        montag = date(2026, 12, 14)
        self.assertEqual(vergleiche_erlaubt(montag, True, True), 500)
        self.assertEqual(vergleiche_erlaubt(montag, True, False), 0)            # von Hand gestartet
        self.assertEqual(vergleiche_erlaubt(montag, True, True, versuch=2), 0)  # Re-run auf GitHub
        self.assertEqual(vergleiche_erlaubt(montag, False, True), 0)            # Probe
        self.assertEqual(vergleiche_erlaubt(date(2026, 12, 21), True, True), 0)  # Zwischenwoche
        self.assertEqual(vergleiche_erlaubt(date(2026, 12, 15), True, True), 0)  # Dienstag
        self.assertEqual(vergleiche_erlaubt(montag, False, False, vorgabe=5000), 1000)
        self.assertEqual(vergleiche_erlaubt(montag, False, False, vorgabe=20), 20)

    def test_ohne_kontingent_kein_bildabruf(self):
        l = Lauf("https://x", "k", "g", schreiben=False, max_vergleiche=0)
        l.vorschau = lambda name: self.fail("darf nicht abrufen")
        neu, grund = l.wiederfinden(_foto("alt"), [_foto("n1"), _foto("n2")])
        self.assertEqual((neu, grund), (None, GRENZE))


class Markierungen(unittest.TestCase):
    def ort(self, bild_url=None, titel="t1", zweit="z1", markierung=None):
        ex = {"google_foto": {"name": titel}} if titel else {}
        if zweit:
            ex["bild_zweit"] = {"art": "google", "google_foto": {"name": zweit}}
        if markierung is not None:
            ex["foto_neu_waehlen"] = markierung
        return {"id": "1", "slug": "s", "bild_url": bild_url, "extras": ex}

    def test_bilder_des_orts(self):
        self.assertEqual(set(bilder_des_orts(self.ort())), {"titel", "zweit"})
        self.assertEqual(set(bilder_des_orts(self.ort(bild_url="https://x.de/a.jpg"))), {"zweit"})
        self.assertEqual(set(bilder_des_orts(self.ort(bild_url="https://g/x?key=1"))), {"titel", "zweit"})

    def test_veraltet_nach_neuwahl_oder_eigenem_bild(self):
        m = {"titel": {"name": "t1"}, "zweit": {"name": "alt"}}
        self.assertEqual(veraltete_markierungen(m, bilder_des_orts(self.ort())), ["zweit"])
        self.assertEqual(veraltete_markierungen(m, bilder_des_orts(self.ort(bild_url="https://x.de/a.jpg", zweit=None))),
                         ["titel", "zweit"])
        self.assertEqual(veraltete_markierungen(None, {}), [])

    def schreiben(self, ort, aenderungen, alt_namen, treffer=1, erwartet=True):
        """schreiben_ort mit einem Ersatz-Client; gibt das geschriebene extras zurück (oder None)."""
        class Antwort:
            def __init__(self, daten): self.daten = daten
            def raise_for_status(self): pass
            def json(self): return self.daten
        geschrieben = {}
        class Client:
            def get(self, *a, **k): return Antwort([{"bild_url": ort["bild_url"], "extras": ort["extras"]}])
            def patch(self, *a, json=None, params=None, **k):
                geschrieben["extras"] = json["extras"]
                geschrieben["bedingung"] = params
                return Antwort([{"id": "1"}] * treffer)
        l = Lauf("https://x", "k", "g", schreiben=True, max_vergleiche=0)
        l.c = Client()
        self.assertEqual(l.schreiben_ort(ort, aenderungen, alt_namen), erwartet)
        self.bedingung = geschrieben.get("bedingung")
        return geschrieben.get("extras")

    def test_markierung_mit_name_und_erstem_datum(self):
        ex = self.schreiben(self.ort(), {"titel": (None, "kein ähnliches Bild")}, {"titel": "t1"})
        m = ex["foto_neu_waehlen"]["titel"]
        self.assertEqual((m["name"], m["grund"]), ("t1", "kein ähnliches Bild"))
        alt = {"titel": {"name": "t1", "datum": "2026-12-14", "grund": "kein ähnliches Bild"}}
        self.assertIsNone(self.schreiben(self.ort(markierung=alt), {"titel": (None, "kein ähnliches Bild")}, {"titel": "t1"}))
        ex = self.schreiben(self.ort(markierung=alt), {"titel": (None, "anderer Grund")}, {"titel": "t1"})
        self.assertEqual(ex["foto_neu_waehlen"]["titel"]["datum"], "2026-12-14")

    def test_erneuern_entfernt_markierung_und_behaelt_auswahl(self):
        ort = self.ort(markierung={"titel": {"name": "t1"}})
        ort["extras"]["google_foto"].update(foto_fokus="x")
        ort["extras"]["foto_manuell"] = "2026-12-09"
        neu = _foto("t2")
        ex = self.schreiben(ort, {"titel": (neu, "Fotograf und Maße")}, {"titel": "t1"})
        self.assertNotIn("foto_neu_waehlen", ex)
        self.assertEqual(ex["google_foto"]["name"], "t2")
        self.assertEqual(self.bedingung["extras->google_foto->>name"], "eq.t1")
        self.assertEqual(ex["foto_manuell"], "2026-12-09")

    def test_gleichzeitige_neuwahl_wird_nicht_ueberschrieben(self):
        # Cursor-Prüfung 09.12.2026, Befund 6: trifft das PATCH (Bedingung alter Name) keine Zeile, gilt „nicht geschrieben“
        self.schreiben(self.ort(), {"titel": (_foto("t2"), "Fotograf und Maße")}, {"titel": "t1"}, treffer=0, erwartet=False)
        self.assertEqual(self.bedingung["extras->google_foto->>name"], "eq.t1")

    def test_erneuern_schreibt_kennung(self):
        ex = self.schreiben(self.ort(), {"titel": ({**_foto("t2"), "kennung": "KENNUNG_T2"}, "Bildvergleich")}, {"titel": "t1"})
        self.assertEqual((ex["google_foto"]["name"], ex["google_foto"]["kennung"]), ("t2", "KENNUNG_T2"))

    def test_nur_veraltete_markierung_wird_entfernt(self):
        ex = self.schreiben(self.ort(markierung={"zweit": {"name": "alt"}}), {}, {})
        self.assertNotIn("foto_neu_waehlen", ex)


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
