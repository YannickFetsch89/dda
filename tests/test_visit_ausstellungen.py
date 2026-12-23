"""
Plan Ausstellungen, Schritt 5: VisitDüsseldorf fasst Ausstellungen zu einer Zeile zusammen (4.1, Nr. 24, 27, 29),
Rausgegangen-Tageskopien gehen in die Ausstellung des Hauses (4.4), Ausstellung und Einzeltermin bleiben getrennt (D14).
Vorlage: Auszug der echten Seiten vom 18.12.2026 (tests/fixtures/visitduesseldorf_ausstellungen_2026-12-18.json).
"""
import asyncio
import html
import json
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

from database import client
from pipeline.deduplication import deduplizieren, laufzeit_und_termin, spannen_treffer
from scraper.tier1 import visitduesseldorf as vd
from scraper.tier1 import visitduesseldorf_fuehrungen as vf
from tests.test_uhrzeit_verlegt_2026_12_10 import FakeDb, sichtbar, speichern

VORLAGE = json.loads((Path(__file__).parent / "fixtures" / "visitduesseldorf_ausstellungen_2026-12-18.json")
                     .read_text(encoding="utf-8"))
HEUTE = date(2026, 12, 18)
FENSTER = date(2027, 4, 17)


def seite(event: dict, neu: bool = True) -> str:
    """Eventseite im Format ab 18.12.2026 (vollständiges JSON im Vue-Element, gekürztes im Attribut) oder davor."""
    voll = html.escape(json.dumps(event), quote=True)
    if not neu:
        return f"<div data-tb-detail-event='{voll}'></div>"
    kurz = html.escape(json.dumps({k: v for k, v in event.items() if k != "datesCache"}), quote=True)
    return f"<tb-w-event-detail :event='{voll}'></tb-w-event-detail><div data-tb-detail-event='{kurz}'></div>"


def cache(*namen: str) -> dict:
    return {VORLAGE[n]["url"]: {"lastmod": "x", "roh": vf._event_lesen(seite(VORLAGE[n]["event"]), VORLAGE[n]["url"])}
            for n in namen}


def events(*namen: str, heute: date = HEUTE) -> list[dict]:
    return vd.events_aus_cache(cache(*namen), heute, FENSTER)


class SeitenformatTest(unittest.TestCase):
    def test_vollstaendiges_json_vor_dem_gekuerzten(self):
        ev = VORLAGE["bierbrauer"]["event"]
        for neu in (True, False):
            roh = vf._event_lesen(seite(ev, neu), "u")
            self.assertEqual(len(roh["datesCache"]), 3, neu)
            self.assertEqual(roh["firstDate"]["date"], "2026-10-01")
            self.assertEqual(roh["dateIntervals"][0]["days"], [2, 3, 4, 5])

    def test_nur_gekuerzt_ohne_termine(self):
        kurz = {k: v for k, v in VORLAGE["bierbrauer"]["event"].items() if k != "datesCache"}
        roh = vf._event_lesen(f"<div data-tb-detail-event='{html.escape(json.dumps(kurz), quote=True)}'></div>", "u")
        self.assertEqual(roh["datesCache"], [])


class AusstellungZeileTest(unittest.TestCase):
    def test_bierbrauer_eine_zeile_mit_oeffnungszeiten(self):
        ergebnis = events("bierbrauer")
        self.assertEqual(len(ergebnis), 1)  # keine Tageszeilen mehr
        e = ergebnis[0]
        self.assertEqual((e["datum"], e["datum_bis"], e["uhrzeit"], e["ende_offen"]), ("2026-10-01", "2027-01-23", None, False))
        self.assertEqual(e["uhrzeit_hinweis"], "Di–Fr 11–18 Uhr, Sa 11–17 Uhr")
        self.assertEqual(e["quelle_url"], VORLAGE["bierbrauer"]["url"])

    def test_rock_im_apollo_mit_vernissage(self):
        ergebnis = sorted(events("rock"), key=lambda e: str(e["uhrzeit"]))
        self.assertEqual([(e["datum"], e.get("datum_bis"), e["uhrzeit"]) for e in ergebnis],
                         [("2027-02-02", None, "18:00"), ("2027-02-02", "2027-02-25", None)])
        self.assertEqual(ergebnis[1]["uhrzeit_hinweis"], "Mo–Fr 9–21 Uhr, Sa 9–18 Uhr, So 11–18 Uhr")

    def test_porzellan_sammlung_ist_sonderausstellung(self):
        e = events("porzellan")[0]  # Nr. 29: „Sammlung“ im Titel mit echtem Ende
        self.assertEqual((e["datum"], e["datum_bis"], e["uhrzeit_hinweis"]),
                         ("2026-12-03", "2027-05-30", "Mi 12–21 Uhr, Do–So 12–18 Uhr"))

    def test_theater_bleibt_tageszeilen(self):
        ergebnis = events("hamlet")
        self.assertTrue(ergebnis)
        self.assertTrue(all(not e.get("datum_bis") and e["uhrzeit"] for e in ergebnis))

    def test_vorbei_und_ausserhalb_des_fensters(self):
        self.assertEqual(events("bierbrauer", heute=date(2027, 1, 24)), [])
        # Beginn hinter dem Fenster: keine Zeile (Fenster gilt für den Beginn)
        self.assertEqual(vd.events_aus_cache(cache("rock"), HEUTE, date(2027, 1, 31)), [])

    def test_dauerausstellung_bleibt_wie_bisher(self):
        ev = {**VORLAGE["bierbrauer"]["event"], "name": "Dauerausstellung Stadtgeschichte"}
        roh = vf._event_lesen(seite(ev), "u")
        self.assertFalse(vd.ist_ausstellung_mit_laufzeit(roh))

    def test_oeffnungszeiten_grenzen(self):
        regel = {"type": "weekly", "days": [1], "startAt": "10:00:00", "endAt": "12:30:00"}
        self.assertEqual(vd.oeffnungszeiten({"dateIntervals": [regel]}), "Mo 10–12.30 Uhr")
        self.assertEqual(vd.oeffnungszeiten({"dateIntervals": [{**regel, "type": "daily", "endAt": None}]}), "täglich ab 10 Uhr")
        vier = [{**regel, "days": [t]} for t in (1, 3, 5, 7)]
        self.assertEqual(vd.oeffnungszeiten({"dateIntervals": vier}), vd.HINWEIS_VIELE)
        self.assertEqual(vd._tage([3, 5, 6, 7]), "Mi, Fr–So")


class NachladenTest(unittest.TestCase):
    def setUp(self):
        vf._GELADEN["cache"] = None

    def tearDown(self):
        vf._GELADEN["cache"] = None

    def test_nachladen_vor_den_geaenderten(self):
        # Prüfung 21.12.: Nachladen hat einen festen Vorrang vor den geänderten Seiten (sonst kam es nie dran)
        alt_ausstellung = {"name": "A", "category": {"rootlineNames": ["Event", "Ausstellung"]}, "datesCache": [{"date": "x"}]}
        alt_kaputt = {"name": "K", "category": {"rootlineNames": ["Event", "Konzert"]}, "datesCache": []}
        alt_gut = {"name": "G", "category": {"rootlineNames": ["Event", "Konzert"]}, "datesCache": [{"date": "x"}]}
        vorhanden = {"https://v/event/a": {"lastmod": "1", "roh": alt_ausstellung},
                     "https://v/event/k": {"lastmod": "1", "roh": alt_kaputt},
                     "https://v/event/g": {"lastmod": "1", "roh": alt_gut}}
        urls = {"https://v/event/neu": "2", **{u: "1" for u in vorhanden}}
        sitemap = "<urlset>" + "".join(f"<url><loc>{u}</loc><lastmod>{m}</lastmod></url>" for u, m in urls.items()) + "</urlset>"
        abrufe = []

        async def abrufen(_client, url):
            abrufe.append(url)
            return sitemap if url == vf.SITEMAP_URL else seite(VORLAGE["bierbrauer"]["event"])

        with mock.patch.object(vf, "_abrufen", abrufen), mock.patch.object(vf, "_cache_laden", lambda: dict(vorhanden)), \
                mock.patch.object(vf, "_cache_speichern", lambda c: None), mock.patch.object(vf, "MAX_NEU_JE_LAUF", 3):
            ergebnis = asyncio.run(vf.seiten_laden())
        self.assertEqual(abrufe[1:], ["https://v/event/a", "https://v/event/k", "https://v/event/neu"])
        self.assertIn("firstDate", ergebnis["https://v/event/a"]["roh"])
        self.assertEqual(ergebnis["https://v/event/a"]["lastmod"], "1")
        self.assertNotIn("firstDate", ergebnis["https://v/event/g"]["roh"])  # funktioniert, bleibt

    def test_grenze_400_je_lauf(self):
        # Plan Scraper-Nachlauf F2/Schritt 4 (Cursor-Prüfung Schritte 1–4, Befund 2): echte Konstante, 405 geänderte Seiten
        self.assertEqual(vf.MAX_NEU_JE_LAUF, 400)
        urls = {f"https://v/event/n{i}": f"{i:04d}" for i in range(405)}
        sitemap = "<urlset>" + "".join(f"<url><loc>{u}</loc><lastmod>{m}</lastmod></url>" for u, m in urls.items()) + "</urlset>"
        abrufe = []

        async def abrufen(_client, url):
            abrufe.append(url)
            return sitemap if url == vf.SITEMAP_URL else seite(VORLAGE["bierbrauer"]["event"])

        with mock.patch.object(vf, "_abrufen", abrufen), mock.patch.object(vf, "_cache_laden", dict), \
                mock.patch.object(vf, "_cache_speichern", lambda c: None):
            asyncio.run(vf.seiten_laden())
        self.assertEqual(len(abrufe) - 1, 400)

    def test_volles_kontingent_laesst_nachladen_trotzdem_zu(self):
        alt_ausstellung = {"name": "A", "category": {"rootlineNames": ["Event", "Ausstellung"]}, "datesCache": [{"date": "x"}]}
        vorhanden = {"https://v/event/a": {"lastmod": "1", "roh": alt_ausstellung}}
        geaendert = {f"https://v/event/n{i}": f"2{i}" for i in range(10)}
        urls = {**geaendert, "https://v/event/a": "3"}  # die Ausstellung selbst hat auch einen neuen Stand
        sitemap = "<urlset>" + "".join(f"<url><loc>{u}</loc><lastmod>{m}</lastmod></url>" for u, m in urls.items()) + "</urlset>"
        abrufe = []

        async def abrufen(_client, url):
            abrufe.append(url)
            return sitemap if url == vf.SITEMAP_URL else seite(VORLAGE["bierbrauer"]["event"])

        with mock.patch.object(vf, "_abrufen", abrufen), mock.patch.object(vf, "_cache_laden", lambda: dict(vorhanden)), \
                mock.patch.object(vf, "_cache_speichern", lambda c: None), mock.patch.object(vf, "MAX_NEU_JE_LAUF", 3), \
                mock.patch.object(vf, "NACHLADEN_VORRANG", 1):
            ergebnis = asyncio.run(vf.seiten_laden())
        self.assertEqual(abrufe[1], "https://v/event/a")
        self.assertEqual(abrufe.count("https://v/event/a"), 1)  # neuer lastmod übernommen, kein zweiter Abruf
        self.assertEqual(ergebnis["https://v/event/a"]["lastmod"], "3")
        self.assertIn("firstDate", ergebnis["https://v/event/a"]["roh"])
        self.assertEqual(len(abrufe), 1 + 3)


KUNSTSAMMLUNG = {"titel": "Franz Marc. Die Suche nach einer besseren Welt", "ort": "K20 Grabbeplatz",
                 "datum": "2026-09-12", "datum_bis": "2027-01-24", "uhrzeit": None,
                 "quelle_name": "Kunstsammlung NRW (K20/K21)", "_scraper": "Kunstsammlung NRW (K20/K21)",
                 "quelle_url": "https://www.kunstsammlung.de/de/exhibitions/franz-marc-2026"}


def kopie(**extra) -> dict:
    return {"titel": KUNSTSAMMLUNG["titel"], "ort": "K20 Grabbeplatz", "datum": "2026-12-20", "uhrzeit": "11:00",
            "quelle_name": "Rausgegangen", "_scraper": "Rausgegangen",
            "quelle_url": "https://rausgegangen.de/events/franz-marc-0/", **extra}


class KopienImLaufTest(unittest.TestCase):
    def test_kopie_geht_in_die_ausstellung(self):
        ergebnis = deduplizieren([dict(KUNSTSAMMLUNG), kopie()])
        self.assertEqual(len(ergebnis), 1)
        self.assertEqual((ergebnis[0]["datum"], ergebnis[0]["uhrzeit"], ergebnis[0]["quelle_name"]),
                         ("2026-09-12", None, "Kunstsammlung NRW (K20/K21)"))

    def test_eigener_titel_bleibt(self):
        ergebnis = deduplizieren([dict(KUNSTSAMMLUNG), kopie(titel="K20 Ausstellungseröffnung: Franz Marc")])
        self.assertEqual(len(ergebnis), 2)

    def test_ausserhalb_der_spanne_anderes_haus_oder_zwei_spannen(self):
        self.assertEqual(len(deduplizieren([dict(KUNSTSAMMLUNG), kopie(datum="2027-02-01")])), 2)
        self.assertEqual(len(deduplizieren([dict(KUNSTSAMMLUNG), kopie(ort="Kunsthalle Düsseldorf")])), 2)
        zweite = {**KUNSTSAMMLUNG, "datum": "2026-12-01", "quelle_url": "https://www.kunstsammlung.de/x"}
        self.assertIsNone(spannen_treffer([dict(KUNSTSAMMLUNG), zweite], kopie()))

    def test_auch_visitduesseldorf_aber_keine_sammelquelle(self):
        # D33 (Prüfung 22.12.): Ausstellungen ohne Hausquelle kommen nur von VisitDüsseldorf (Rang Portal)
        visit = {**KUNSTSAMMLUNG, "quelle_name": "VisitDüsseldorf", "_scraper": "VisitDüsseldorf",
                 "uhrzeit_hinweis": "Di–So 11–18 Uhr"}
        ergebnis = deduplizieren([visit, kopie()])
        self.assertEqual(len(ergebnis), 1)
        self.assertEqual((ergebnis[0]["quelle_name"], ergebnis[0]["datum"], ergebnis[0]["uhrzeit"]),
                         ("VisitDüsseldorf", "2026-09-12", None))
        prinz = {**KUNSTSAMMLUNG, "quelle_name": "PRINZ.de Düsseldorf", "_scraper": "PRINZ.de Düsseldorf"}
        self.assertEqual(len(deduplizieren([prinz, kopie()])), 2)

    def test_vernissage_bleibt_neben_der_ausstellung(self):
        vernissage = {**KUNSTSAMMLUNG, "datum_bis": None, "uhrzeit": "19:00", "quelle_name": "VisitDüsseldorf",
                      "_scraper": "VisitDüsseldorf"}
        self.assertTrue(laufzeit_und_termin(KUNSTSAMMLUNG, vernissage))
        self.assertEqual(len(deduplizieren([dict(KUNSTSAMMLUNG), vernissage])), 2)

    def test_zwei_spannen_derselben_ausstellung_werden_eine(self):
        # Stadtbüchereien und VisitDüsseldorf liefern den Fotobuchpreis beide mit Spanne
        haus = {"titel": "Der Deutsche Fotobuchpreis 26/27. Ausstellung", "ort": "Zentralbibliothek KAP1",
                "datum": "2026-12-08", "datum_bis": "2027-01-29", "uhrzeit": None,
                "quelle_name": "Stadtbüchereien Düsseldorf", "_scraper": "Stadtbüchereien Düsseldorf",
                "quelle_url": "https://www.duesseldorf.de/x"}
        visit = {**haus, "titel": "Der Deutsche Fotobuchpreis 26/27", "quelle_name": "VisitDüsseldorf",
                 "_scraper": "VisitDüsseldorf", "quelle_url": "https://www.visitduesseldorf.de/event/x",
                 "uhrzeit_hinweis": "Mo–Fr 9–21 Uhr, Sa 9–18 Uhr, So 11–18 Uhr"}
        ergebnis = deduplizieren([haus, visit])
        self.assertEqual(len(ergebnis), 1)
        self.assertEqual(ergebnis[0]["quelle_name"], "Stadtbüchereien Düsseldorf")
        self.assertEqual(ergebnis[0]["uhrzeit_hinweis"], "Mo–Fr 9–21 Uhr, Sa 9–18 Uhr, So 11–18 Uhr")


class KopienBeimSpeichernTest(unittest.TestCase):
    """4.4 Teil 2: die Ausstellung steht nur in der Datenbank (Hausquelle lieferte im Lauf nichts)."""

    def zeile(self, **extra):
        return {**{k: v for k, v in KUNSTSAMMLUNG.items() if k != "_scraper"}, "id": "a", "slug": "franz-marc",
                "ende_offen": False, "abgelehnt": False, "redaktion_felder": None, "kategorie": "kultur", **extra}

    def setUp(self):
        self._ende = client._ENDE_SPALTE["da"]

    def tearDown(self):
        client._ENDE_SPALTE["da"] = self._ende

    def speichern(self, db, events):
        with mock.patch.object(client, "_ende_spalte_pruefen", lambda _db: client._ENDE_SPALTE.update(da=True)):
            return speichern(db, events)

    def test_kopie_reichert_an_statt_neu(self):
        db = FakeDb([self.zeile()])
        self.speichern(db, [kopie(kategorie="kultur", preis="18 €")])
        zeilen = sichtbar(db)
        self.assertEqual(len(zeilen), 1)
        self.assertIsNone(zeilen[0]["uhrzeit"])
        self.assertEqual(zeilen[0]["preis"], "18 €")

    def test_kopie_in_visit_ausstellung_beim_speichern(self):
        # D33: die Laufzeit steht nur von VisitDüsseldorf in der Datenbank
        db = FakeDb([self.zeile(quelle_name="VisitDüsseldorf",
                                quelle_url="https://www.visitduesseldorf.de/event/franz-marc")])
        self.speichern(db, [kopie(kategorie="kultur")])
        zeilen = sichtbar(db)
        self.assertEqual(len(zeilen), 1)
        self.assertEqual((zeilen[0]["quelle_name"], zeilen[0]["uhrzeit"]), ("VisitDüsseldorf", None))

    def test_ausgeblendete_ausstellung_zaehlt_nicht(self):
        db = FakeDb([self.zeile(abgelehnt=True)])
        self.speichern(db, [kopie(kategorie="kultur")])
        self.assertEqual(len(sichtbar(db)), 1)
        self.assertEqual(sichtbar(db)[0]["quelle_name"], "Rausgegangen")

    def test_vernissage_derselben_seite_bleibt_eigene_zeile(self):
        # D12d nur in einer Richtung: gespeicherte Laufzeit + neuer Termin derselben Seite → getrennt
        url = "https://www.visitduesseldorf.de/event/rock"
        db = FakeDb([self.zeile(quelle_url=url, quelle_name="VisitDüsseldorf", datum="2027-02-02",
                                datum_bis="2027-02-25", titel="11 Jahre Rock im Apollo", ort="Zentralbibliothek KAP1")])
        self.speichern(db, [{"titel": "11 Jahre Rock im Apollo", "ort": "Zentralbibliothek KAP1", "datum": "2027-02-02",
                             "uhrzeit": "18:00", "kategorie": "kultur", "quelle_name": "VisitDüsseldorf",
                             "quelle_url": url, "_scraper": "VisitDüsseldorf"}])
        zeilen = {z["id"]: z for z in sichtbar(db)}
        self.assertEqual(len(zeilen), 2)
        self.assertIsNone(zeilen["a"]["uhrzeit"])


if __name__ == "__main__":
    unittest.main()
