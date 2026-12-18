"""Tests für scraper/orte/instagram_handles.py (Plan Instagram-Handles, Schritt 1) – ohne Netz."""
import json
import os
import tempfile
import unittest
from unittest import mock

from scraper.orte import instagram_handles as ih


class Hosts(unittest.TestCase):
    def test_host_normal(self):
        self.assertEqual(ih.host_normal("https://www.Tanzhaus-NRW.de/programm?x=1"), "tanzhaus-nrw.de")
        self.assertEqual(ih.host_normal("https://webshop.tonhalle.de/"), "tonhalle.de")
        self.assertEqual(ih.host_normal("karten.tas-neuss.de"), "tas-neuss.de")
        self.assertEqual(ih.host_normal("hdu.hhu.de"), "hdu.hhu.de")
        self.assertEqual(ih.host_normal("shop.de"), "shop.de")
        self.assertEqual(ih.host_normal(""), "")

    def test_sperre_umfasst_tier1_anbieter_und_subdomains(self):
        for host in ("rausgegangen.de", "allevents.in", "ra.co", "stagedates.com", "reservix.de", "livenation.de",
                     "tickets.eventim.de", "foo.visitduesseldorf.de", "linktr.ee", "m.facebook.com", "threads.net"):
            self.assertTrue(ih.gesperrt(ih.host_normal(host)), host)
        self.assertFalse(ih.gesperrt("dhaus.de"))

    def test_dach_hosts_nur_fuer_die_ableitung(self):
        """Probe 17.12.: Stadtbüchereien/Bürgerhäuser haben ihre Seite auf duesseldorf.de – als webseite erlaubt."""
        for host in ("duesseldorf.de", "ihk.de", "stadt-ratingen.de", "concertteam.de", "bookingkit.de"):
            self.assertFalse(ih.gesperrt(host), host)
            self.assertTrue(ih.gesperrt(host, dach=True), host)
        self.assertTrue(ih.dach_host("https://www.duesseldorf.de/stadtbuechereien"))
        self.assertFalse(ih.dach_host("https://dhaus.de/"))
        self.assertFalse(ih.weiterleitung_verboten("www.duesseldorf.de"))
        self.assertTrue(ih.weiterleitung_verboten("www.instagram.com"))
        self.assertTrue(ih.weiterleitung_verboten("l.instagram.com"))

    def test_allowlist_ohne_gesperrte_hosts(self):
        for host in ih.ALLOWLIST:
            self.assertFalse(ih.gesperrt(host), host)
            self.assertEqual(ih.host_normal(host), host)

    def test_ableitung_nur_ueber_allowlist(self):
        self.assertEqual(ih.website_ableiten(["https://www.dhaus.de/a", "https://www.dhaus.de/b", "https://ra.co/x"]),
                         "https://dhaus.de/")
        self.assertEqual(ih.website_ableiten(["https://webshop.tonhalle.de/e/1"]), "https://tonhalle.de/")
        self.assertIsNone(ih.website_ableiten(["https://allevents.in/x", "https://www.duesseldorf.de/buergerhaus"]))
        self.assertIsNone(ih.website_ableiten(["https://concertteam.de/x"]))
        self.assertIsNone(ih.website_ableiten(["https://unbekannt-haus.de/x"]))
        self.assertIsNone(ih.website_ableiten([]))

    def test_gleiche_domain(self):
        self.assertTrue(ih.gleiche_domain("http://www.tanzhaus-nrw.de/", "https://tanzhaus-nrw.de/programm"))
        self.assertTrue(ih.gleiche_domain("https://shop.kunstpalast.de", "kunstpalast.de"))
        self.assertFalse(ih.gleiche_domain("https://linktr.ee/d_haus", "https://dhaus.de"))
        self.assertFalse(ih.gleiche_domain("", "dhaus.de"))


class Extraktor(unittest.TestCase):
    def test_handle_aus_link(self):
        f = ih.handle_aus_link
        self.assertEqual(f("https://www.instagram.com/TanzhausNRW/"), "tanzhausnrw")
        self.assertEqual(f("https://instagram.com/kommoedchen_duesseldorf?hl=de#x"), "kommoedchen_duesseldorf")
        self.assertEqual(f("//m.instagram.com/apollovariete"), "apollovariete")
        self.assertEqual(f("https://www.instagram.com/_u/schleuse_zwei/"), "schleuse_zwei")
        for nein in ("https://www.instagram.com/p/ABC123/", "https://www.instagram.com/reel/x", "https://instagram.com/explore/tags/x",
                     "https://instagram.com/stories/haus/1", "https://l.instagram.com/?u=https%3A%2F%2Fx.de",
                     "https://www.instagram.com/", "https://www.instagram.com/_u/", "https://www.instagram.com/dies.das.duesseldorf/",
                     "https://www.instagram.com/accounts/login", "https://notinstagram.com/haus", "https://instagram.com.evil.de/haus",
                     "https://facebook.com/haus", "", None, "https://www.instagram.com/" + "x" * 31,
                     "https://www.instagram.com/wix/", "https://instagram.com/Squarespace", "https://instagram.com/eventim.de",
                     "https://instagram.com/framer"):
            self.assertIsNone(f(nein), nein)

    def test_handles_aus_html_reihenfolge_und_jsonld(self):
        html = """<html><body>
          <a href="https://instagram.com/zweites">i</a>
          <a href="https://www.instagram.com/haupt/">Instagram</a>
          <a href="/instagram">intern</a>
          <a href="https://www.instagram.com/p/XYZ/">Beitrag</a>
          <footer><a href="https://instagram.com/Haupt">Folge uns</a></footer>
          <script type="application/ld+json">{"sameAs": ["https://www.instagram.com/haupt", "https://www.instagram.com/jsonld_konto"]}</script>
        </body></html>"""
        self.assertEqual(ih.handles_aus_html(html, "https://haus.de/"), ["haupt", "zweites", "jsonld_konto"])

    def test_unterseiten(self):
        html = """<a href="/kontakt">Kontakt</a><a href="https://haus.de/impressum">Impressum</a>
                  <a href="https://fremd.de/kontakt">Kontakt fremd</a><a href="/programm">Programm</a>
                  <a href="/ueber-uns">Über uns</a><a href="/">Start</a>"""
        self.assertEqual(ih.unterseiten(html, "https://haus.de/"), ["https://haus.de/kontakt", "https://haus.de/impressum"])


class Elternseiten(unittest.TestCase):
    def test_elternseiten(self):
        self.assertEqual(ih.elternseiten("https://www.duesseldorf.de/stadtbuechereien/standorte/bilk"),
                         ["https://www.duesseldorf.de/stadtbuechereien/standorte", "https://www.duesseldorf.de/stadtbuechereien"])
        self.assertEqual(ih.elternseiten("https://www.duesseldorf.de/stadtbuechereien"), [])
        self.assertEqual(ih.elternseiten("https://haus.de/"), [])


class FalscherAbrufer:
    def __init__(self, seiten):
        self.seiten = seiten
        self.abrufe = 0
        self.geholt = []

    def holen(self, url):
        self.geholt.append(url)
        self.abrufe += 1
        if url in self.seiten:
            return self.seiten[url], "ok"
        return None, "http 404"


class Durchsuchen(unittest.TestCase):
    def test_unterseite_nur_ohne_treffer(self):
        abr = FalscherAbrufer({"https://a.de/": '<a href="https://instagram.com/haus_a">x</a><a href="/kontakt">Kontakt</a>'})
        handles, besucht, hinweis = ih.website_durchsuchen(abr, "https://a.de/")
        self.assertEqual((handles, besucht, hinweis), (["haus_a"], ["https://a.de/"], "ok"))

    def test_treffer_auf_unterseite(self):
        abr = FalscherAbrufer({
            "https://b.de/": '<a href="/impressum">Impressum</a><a href="/kontakt">Kontakt</a>',
            "https://b.de/impressum": '<a href="https://instagram.com/haus_b">x</a>',
        })
        handles, besucht, _ = ih.website_durchsuchen(abr, "https://b.de/")
        self.assertEqual(handles, ["haus_b"])
        self.assertEqual(besucht, ["https://b.de/", "https://b.de/impressum"])

    def test_dach_host_elternseiten_statt_impressum(self):
        start = "https://www.duesseldorf.de/stadtbuechereien/standorte/bilk"
        abr = FalscherAbrufer({
            start: '<a href="/impressum">Impressum</a><a href="/kontakt">Kontakt</a>',
            "https://www.duesseldorf.de/impressum": '<a href="https://instagram.com/landeshauptstadt">i</a>',
            "https://www.duesseldorf.de/stadtbuechereien": '<a href="https://instagram.com/stadtbuechereien_duesseldorf">i</a>',
        })
        handles, besucht, _ = ih.website_durchsuchen(abr, start)
        self.assertEqual(handles, ["stadtbuechereien_duesseldorf"])
        self.assertNotIn("https://www.duesseldorf.de/impressum", abr.geholt)
        self.assertEqual(besucht[-1], "https://www.duesseldorf.de/stadtbuechereien")

    def test_startseite_nicht_lesbar(self):
        handles, besucht, hinweis = ih.website_durchsuchen(FalscherAbrufer({}), "https://c.de/")
        self.assertEqual((handles, hinweis), ([], "http 404"))


def konto(handle, website=None, name=None, follower=100, ok=True, art=None):
    if not ok:
        return {"ok": False, "art": art or "nicht_gefunden", "handle": handle, "fehler": "x"}
    return {"ok": True, "art": None, "handle": handle, "name": name, "website": website, "follower": follower}


class Bewertung(unittest.TestCase):
    def test_sicher_bei_gleicher_domain(self):
        b, _ = ih.bewerten("Tanzhaus NRW", "https://tanzhaus-nrw.de/", konto("tanzhausnrw", "http://www.tanzhaus-nrw.de/"), False)
        self.assertEqual(b, "sicher")

    def test_linkdienst_wahrscheinlich(self):
        b, grund = ih.bewerten("Düsseldorfer Schauspielhaus – Großes Haus", "https://dhaus.de/",
                               konto("duesseldorfer.schauspielhaus", "https://linktr.ee/d_haus", "D‘HAUS"), False)
        self.assertEqual(b, "wahrscheinlich")
        self.assertIn("keine eigene Website", grund)

    def test_andere_domain_wahrscheinlich(self):
        b, grund = ih.bewerten("Comedy Club Düsseldorf", "https://comedyclubduesseldorf.de/",
                               konto("comedyclub.duesseldorf", "https://andere.de"), False)
        self.assertEqual(b, "wahrscheinlich")
        self.assertIn("andere.de", grund)

    def test_name_passt_nicht_pruefen(self):
        b, _ = ih.bewerten("Kunsthalle Düsseldorf", "https://kunsthalle-duesseldorf.de/",
                           konto("fotograf_xy", None, "Max Muster"), False)
        self.assertEqual(b, "prüfen")

    def test_dach_host_braucht_passenden_pfad(self):
        w = "https://www.duesseldorf.de/stadtbuechereien/standorte/bilk"
        b, grund = ih.bewerten("Stadtbücherei Bilk", w, konto("stadtbuechereien_duesseldorf",
                               "https://www.duesseldorf.de/stadtbuechereien", "Stadtbüchereien Düsseldorf"), False)
        self.assertEqual(b, "sicher")
        self.assertIn("Dach-Host", grund)
        # Konto der Stadt: gleiche Domain, anderer Pfad → nicht sicher
        b, _ = ih.bewerten("Stadtbücherei Bilk", w, konto("duesseldorf", "https://www.duesseldorf.de/", "Stadt"), False)
        self.assertNotEqual(b, "sicher")
        # Gleicher erster Pfadteil, aber kein Anfang des Haus-Pfads → nicht sicher (Befund 2)
        b, _ = ih.bewerten("Stadtbücherei Bilk", w, konto("anderes_amt", "https://www.duesseldorf.de/stadtbuechereien/foo",
                                                          "Stadtbücherei"), False)
        self.assertNotEqual(b, "sicher")

    def test_nicht_gefunden_und_mehrere_pruefen(self):
        self.assertEqual(ih.bewerten("A", "https://a.de", konto("a", ok=False), False)[0], "prüfen")
        self.assertEqual(ih.bewerten("Haus A", "https://a.de", konto("hausa", "https://b.de"), True)[0], "prüfen")

    def test_name_passt(self):
        self.assertTrue(ih.name_passt("Kom(m)ödchen Düsseldorf", {"handle": "kommoedchen_duesseldorf"}))
        self.assertTrue(ih.name_passt("Roncalli's Apollo Varieté", {"handle": "apollovariete"}))
        self.assertTrue(ih.name_passt("Haus der Universität", {"handle": "x", "name": "Haus der Universität"}))
        self.assertFalse(ih.name_passt("Zentralbibliothek KAP1", {"handle": "stadtbuechereien_duesseldorf"}))
        self.assertTrue(ih.name_passt("Der Club", {"handle": "irgendwas"}))  # nur Füllwörter

    def test_kandidaten_ein_sicherer_rest_pruefen(self):
        konten = {"kunsthalleduesseldorf": konto("kunsthalleduesseldorf", "https://kunsthalle-duesseldorf.de"),
                  "kunsthalle_kit": konto("kunsthalle_kit", "https://kunst-im-tunnel.de")}
        k = ih.kandidaten_bewerten("Kunsthalle Düsseldorf", "https://kunsthalle-duesseldorf.de/",
                                   ["kunsthalleduesseldorf", "kunsthalle_kit"], konten, "https://kunsthalle-duesseldorf.de/", "2026-12-17")
        self.assertEqual([(x["handle"], x["bewertung"]) for x in k],
                         [("kunsthalleduesseldorf", "sicher"), ("kunsthalle_kit", "prüfen")])
        self.assertEqual(k[0]["quelle"], "https://kunsthalle-duesseldorf.de/")
        self.assertEqual(k[0]["datum"], "2026-12-17")

    def test_mehrere_sichere_nach_name_und_followern(self):
        w = "https://operamrhein.de"
        konten = {"jungeoperamrhein": konto("jungeoperamrhein", w, "Junge Oper", 900),
                  "ballettamrhein": konto("ballettamrhein", w, "Ballett am Rhein", 30000),
                  "operamrhein": konto("operamrhein", w, "Deutsche Oper am Rhein", 40000)}
        k = ih.kandidaten_bewerten("Deutsche Oper am Rhein – Opernhaus", w, list(konten), konten, w, "d")
        self.assertTrue(all(x["bewertung"] == "sicher" for x in k))
        self.assertEqual(k[0]["handle"], "operamrhein")

    def test_hoechstens_fuenf(self):
        handles = [f"h{i}" for i in range(8)]
        k = ih.kandidaten_bewerten("X", None, handles, {}, None, "d")
        self.assertEqual(len(k), ih.KANDIDATEN_MAX)
        self.assertTrue(all(x["bewertung"] == "prüfen" for x in k))


class Gruppen(unittest.TestCase):
    def ort(self, name, *handles):
        return {"name": name, "kandidaten": [{"handle": h} for h in handles]}

    def test_mehrheit_ohne_eigenes_konto(self):
        g = ih.gruppen([self.ort("Bücherei A", "stadtbuechereien"), self.ort("Bücherei B", "stadtbuechereien"),
                        self.ort("Bücherei C", "stadtbuechereien", "buecherei_c"), self.ort("Anderes", "anderes")])
        self.assertEqual(len(g), 1)
        self.assertEqual(g[0]["handle"], "stadtbuechereien")
        self.assertEqual(g[0]["mit_eigenem_konto"], 1)
        self.assertEqual(g[0]["empfehlung"], "übergeordnetes Konto")
        self.assertEqual(g[0]["eigene"], {"Bücherei C": ["buecherei_c"]})

    def test_mehrheit_mit_eigenem_konto(self):
        g = ih.gruppen([self.ort("A", "dach", "a_eigen"), self.ort("B", "dach", "b_eigen"), self.ort("C", "dach")])
        self.assertEqual(g[0]["empfehlung"], "eigene Konten")


class WebsiteWaehlen(unittest.TestCase):
    def test_reihenfolge(self):
        self.assertEqual(ih.website_waehlen({"webseite": "www.haus.de"}), ("https://www.haus.de", "webseite"))
        self.assertEqual(ih.website_waehlen({"webseite": "", "quell_urls": ["https://www.dhaus.de/x"]}),
                         ("https://dhaus.de/", "abgeleitet"))
        self.assertEqual(ih.website_waehlen({"webseite": None, "quell_urls": ["https://allevents.in/x"]}),
                         (None, "keine Website"))
        self.assertEqual(ih.website_waehlen({"webseite": "https://rausgegangen.de/haus", "quell_urls": ["https://zakk.de/e"]}),
                         ("https://zakk.de/", "abgeleitet (webseite gesperrt)"))
        self.assertEqual(ih.website_waehlen({"webseite": "https://rausgegangen.de/haus"}), (None, "webseite gesperrt"))
        # Eigene Unterseite auf einem Dach-Host bleibt (Probe 17.12., Cursor-Prüfung Verbesserungen, Befund 4)
        w = "https://www.duesseldorf.de/stadtbuechereien/standorte/bilk"
        self.assertEqual(ih.website_waehlen({"webseite": w}), (w, "webseite"))


class Lauf(unittest.TestCase):
    def test_lauf_und_bericht(self):
        orte = [
            {"id": "1", "name": "Tanzhaus NRW", "typ": "spielstaette", "webseite": "https://tanzhaus-nrw.de/", "events": 40, "quell_urls": []},
            {"id": "2", "name": "zakk – Halle", "webseite": None, "events": 30, "quell_urls": ["https://zakk.de/e/1"]},
            {"id": "3", "name": "zakk – Club", "webseite": None, "events": 10, "quell_urls": ["https://zakk.de/e/2"]},
            {"id": "4", "name": "Ohne Website", "webseite": None, "events": 5, "quell_urls": ["https://allevents.in/x"]},
        ]
        abr = FalscherAbrufer({"https://tanzhaus-nrw.de/": '<a href="https://instagram.com/tanzhausnrw">i</a>',
                               "https://zakk.de/": '<a href="https://instagram.com/zakk_duesseldorf">i</a>'})
        abfragen = []

        def meta(h):
            abfragen.append(h)
            return {"tanzhausnrw": konto("tanzhausnrw", "http://www.tanzhaus-nrw.de/", "tanzhaus nrw"),
                    "zakk_duesseldorf": konto("zakk_duesseldorf", "https://zakk.de", "zakk")}[h]

        b = ih.lauf(orte, abr, meta, "2026-12-17")
        self.assertEqual(abfragen, ["tanzhausnrw", "zakk_duesseldorf"])  # jedes Handle nur einmal
        self.assertEqual(abr.geholt.count("https://zakk.de/"), 2)        # Cache liegt im echten Abrufer
        self.assertEqual([o["kandidaten"][0]["bewertung"] if o["kandidaten"] else None for o in b["orte"]],
                         ["sicher", "sicher", "sicher", None])
        self.assertEqual(b["orte"][3]["hinweis"], "keine Website")
        self.assertEqual(b["gruppen"][0]["handle"], "zakk_duesseldorf")
        md = ih.markdown(b)
        self.assertIn("nichts geschrieben", md)
        self.assertIn("@zakk_duesseldorf", md)
        self.assertIn("Gruppen", md)

    def test_dach_seite_ohne_treffer_nimmt_abgeleitete_domain(self):
        """Probe 17.12.: Theatermuseum hat webseite duesseldorf.de/theatermuseum (ohne Link), Haus-Domain mit Link."""
        orte = [{"id": "1", "name": "Theatermuseum Düsseldorf", "webseite": "https://www.duesseldorf.de/theatermuseum",
                 "events": 16, "quell_urls": ["https://theater-museum.de/e/1"]},
                {"id": "2", "name": "Bürgerhaus X", "webseite": "https://www.duesseldorf.de/buergerhaus-x",
                 "events": 3, "quell_urls": ["https://www.duesseldorf.de/e/2"]}]
        abr = FalscherAbrufer({"https://www.duesseldorf.de/theatermuseum": "<p>ohne</p>",
                               "https://www.duesseldorf.de/buergerhaus-x": "<p>ohne</p>",
                               "https://theater-museum.de/": '<a href="https://instagram.com/theatermuseumduesseldorf">i</a>'})
        b = ih.lauf(orte, abr, lambda h: konto(h, "https://theater-museum.de", "Theatermuseum"), "d")
        o = b["orte"][0]
        self.assertEqual(o["website"], "https://theater-museum.de/")
        self.assertEqual(o["herkunft"], "abgeleitet (Dach-Seite ohne Treffer)")
        self.assertEqual(o["kandidaten"][0]["bewertung"], "sicher")
        self.assertEqual(o["besucht"], ["https://www.duesseldorf.de/theatermuseum", "https://theater-museum.de/"])
        self.assertEqual(b["orte"][1]["kandidaten"], [])  # Dach-Quelle: keine Ableitung
        self.assertEqual(b["orte"][1]["website"], "https://www.duesseldorf.de/buergerhaus-x")

    def test_reserviert_gleich_wie_sql(self):
        """Gleiche Liste wie instagram_handle_normal in database/orte_instagram_2026-12-17.sql (und web/lib/admin/orte.ts)."""
        import re
        from pathlib import Path
        sql = (Path(__file__).resolve().parents[1] / "database" / "orte_instagram_2026-12-17.sql").read_text(encoding="utf-8")
        liste = re.search(r"h = ANY \(ARRAY\[([^\]]+)\]\)", sql).group(1)
        # Plattform-Konten (wix, eventim …) sperrt nur der Lauf; im Admin bleiben sie eintragbar
        self.assertEqual(set(re.findall(r"'([^']+)'", liste)), ih.RESERVIERT - ih.PLATTFORM_KONTEN)

    def test_gesetztes_handle_und_verworfene_werden_uebersprungen(self):
        """Schritt 4: Orte mit orte.instagram nicht erneut suchen; im Admin verworfene Handles nicht wieder abfragen."""
        orte = [{"id": "1", "name": "Zakk", "webseite": "https://zakk.de/", "instagram": "zakk_duesseldorf", "events": 9, "quell_urls": []},
                {"id": "2", "name": "Tanzhaus NRW", "webseite": "https://tanzhaus-nrw.de/", "instagram": None, "events": 8,
                 "verworfen": ["tanzhaus_alt"], "quell_urls": []}]
        abr = FalscherAbrufer({"https://tanzhaus-nrw.de/": '<a href="https://instagram.com/tanzhaus_alt">a</a>'
                                                           '<a href="https://instagram.com/tanzhausnrw">b</a>'})
        abfragen = []

        def meta(h):
            abfragen.append(h)
            return konto(h, "https://tanzhaus-nrw.de", "Tanzhaus NRW")

        b = ih.lauf(orte, abr, meta, "d")
        self.assertNotIn("https://zakk.de/", abr.geholt)
        self.assertEqual(b["orte"][0]["hinweis"], "Handle schon gesetzt")
        self.assertEqual(abfragen, ["tanzhausnrw"])
        self.assertEqual([k["handle"] for k in b["orte"][1]["kandidaten"]], ["tanzhausnrw"])

    def test_schreiben_mit_gruppenhinweis(self):
        class FalscheDb:
            def __init__(self):
                self.aufrufe = []

            def kandidaten_setzen(self, ort_id, kandidaten):
                self.aufrufe.append((ort_id, kandidaten))
                if ort_id == "3":
                    raise ih.httpx.ConnectError("weg")
                return "gesetzt"

        k = lambda h: {"handle": h, "bewertung": "wahrscheinlich", "grund": "g"}
        bericht = {"orte": [{"id": "1", "name": "Bücherei A", "kandidaten": [k("stadtbuechereien_duesseldorf")]},
                            {"id": "2", "name": "Ohne", "kandidaten": []},
                            {"id": "3", "name": "Bücherei B", "kandidaten": [k("stadtbuechereien_duesseldorf"), k("eigene_b")]}],
                   "gruppen": [{"handle": "stadtbuechereien_duesseldorf", "orte": ["Bücherei A", "Bücherei B"],
                                "empfehlung": "übergeordnetes Konto"}]}
        db = FalscheDb()
        stand = ih.schreiben(db, bericht)
        self.assertEqual(stand, {"gesetzt": 1, "fehler": 1, "fehler_orte": ["Bücherei B"]})
        self.assertEqual([a[0] for a in db.aufrufe], ["1", "3"])  # Ort ohne Kandidaten bleibt unberührt
        self.assertEqual(db.aufrufe[0][1][0]["gruppe_orte"], 2)
        self.assertEqual(db.aufrufe[0][1][0]["gruppe_empfehlung"], "übergeordnetes Konto")
        self.assertNotIn("gruppe_orte", db.aufrufe[1][1][1])
        md = ih.markdown({"datum": "d", "orte": [], "gruppen": [], "geschrieben": stand})
        self.assertIn("Schreiblauf", md)
        self.assertIn("gesetzt 1", md)
        self.assertIn("Nicht gespeichert (alter Stand bleibt): Bücherei B", md)

    def test_verworfen_in_jeder_form(self):
        """extras.instagram_verworfen kann fehlen, NULL, kein Array oder gemischt sein (Cursor 4, Befund 3)."""
        for verworfen, erwartet in [(None, ["a1", "b2"]), ("a1", ["a1", "b2"]), ({"a1": 1}, ["a1", "b2"]),
                                    (["a1", 3, None], ["b2"])]:
            orte = [{"id": "1", "name": "Haus", "webseite": "https://h.de/", "events": 1, "quell_urls": [], "verworfen": verworfen}]
            abr = FalscherAbrufer({"https://h.de/": '<a href="https://instagram.com/a1">a</a><a href="https://instagram.com/b2">b</a>'})
            b = ih.lauf(orte, abr, lambda h: konto(h, "https://h.de"), "d")
            self.assertEqual(sorted(k["handle"] for k in b["orte"][0]["kandidaten"]), erwartet, verworfen)

    def test_schreiblauf_bei_meta_abbruch_schreibt_nichts(self):
        """main(--schreiben) ohne vollständigen Abgleich: kein RPC, Exit 1, Titel „Schreiblauf“ (Cursor 4, Befunde 1/3)."""
        import tempfile
        from unittest import mock
        bericht = {"datum": "d", "orte": [{"id": "1", "name": "H", "typ": None, "events": 1, "website": None, "herkunft": "–",
                                           "hinweis": "ok", "besucht": [], "instagram_bisher": None,
                                           "kandidaten": [{"handle": "h1", "bewertung": "prüfen", "grund": "g"}]}],
                   "gruppen": [], "meta_abbruch": "limit", "abrufe": 1, "meta_abfragen": 1}
        umgebung = {"SUPABASE_URL": "https://x.supabase.co", "SUPABASE_SERVICE_KEY": "k"}
        with tempfile.TemporaryDirectory() as ordner, mock.patch.dict(ih.os.environ, umgebung), \
                mock.patch.object(ih.abgleich, "token_laden", return_value={"META_TOKEN": "t", "META_IG_ID": "1"}), \
                mock.patch.object(ih.abgleich, "zusammenfassung"), \
                mock.patch.object(ih, "orte_welle1", return_value=[]), mock.patch.object(ih, "lauf", return_value=bericht), \
                mock.patch.object(ih.Datenbank, "kandidaten_setzen") as rpc:
            self.assertEqual(ih.main(["--schreiben", "--bericht", ordner]), 1)
            rpc.assert_not_called()
            md = (ih.Path(ordner) / "bericht.md").read_text(encoding="utf-8")
        self.assertIn("Schreiblauf", md)
        self.assertIn("Nichts geschrieben", md)

    def test_aufruf_braucht_art(self):
        with self.assertRaises(SystemExit):
            ih.main([])
        with self.assertRaises(SystemExit):
            ih.main(["--probe", "--schreiben"])

    def test_website_ist_instagram_profil(self):
        """Bars nennen oft ihr Profil als Website: Kandidat ohne Abruf, „sicher“ wenn Meta das Konto findet."""
        orte = [{"id": "1", "name": "Wyno Bar", "webseite": "https://www.instagram.com/wyno.weinbar/", "events": 0, "quell_urls": []},
                {"id": "2", "name": "Knight Club", "webseite": "https://knight.de/", "events": 0, "quell_urls": []}]

        class Abr(FalscherAbrufer):
            def holen(self, url):
                self.geholt.append(url)
                return (None, "weiterleitung instagram:knightclub_dus") if "knight" in url else (None, "http 404")

        abr = Abr({})
        b = ih.lauf(orte, abr, lambda h: konto(h, None, "x"), "d")
        self.assertEqual(abr.geholt, ["https://knight.de/"])  # Instagram selbst wird nie abgerufen
        k1, k2 = b["orte"][0]["kandidaten"][0], b["orte"][1]["kandidaten"][0]
        self.assertEqual((k1["handle"], k1["bewertung"], k1["grund"]), ("wyno.weinbar", "sicher", "Website des Orts ist dieses Instagram-Profil"))
        self.assertEqual((k2["handle"], k2["bewertung"]), ("knightclub_dus", "sicher"))
        self.assertEqual(b["orte"][1]["hinweis"], "Website leitet auf Instagram-Profil")
        # Konto bei Meta nicht gefunden → bleibt „prüfen“
        b2 = ih.lauf(orte[:1], FalscherAbrufer({}), lambda h: konto(h, ok=False), "d")
        self.assertEqual(b2["orte"][0]["kandidaten"][0]["bewertung"], "prüfen")

    def test_typen_nur_aus_fester_liste(self):
        with self.assertRaises(SystemExit):
            ih.main(["--probe", "--typen", "club,bahnhof"])

    def test_orte_ohne_handle(self):
        """Auswahl 18.12.: aktive Orte der Arten ohne Handle; Events nur für Reihenfolge und Ableitung."""
        class FalscheDb:
            def __init__(self):
                self.abfragen = []

            def alle(self, tabelle, params):
                self.abfragen.append((tabelle, params))
                if tabelle == "orte":
                    return [{"id": "a", "name": "Bar B", "typ": "kneipe"}, {"id": "b", "name": "Haus A", "typ": "spielstaette"}]
                return [{"ort_id": "b", "quelle_url": "https://haus.de/e/1"}, {"ort_id": "b", "quelle_url": None}]

        db = FalscheDb()
        orte = ih.orte_ohne_handle(db, "2026-12-18", {"kneipe", "spielstaette"})
        self.assertEqual([o["id"] for o in orte], ["b", "a"])
        self.assertEqual(orte[0]["events"], 2)
        self.assertEqual(orte[0]["quell_urls"], ["https://haus.de/e/1"])
        p = db.abfragen[0][1]
        self.assertEqual((p["typ"], p["aktiv"], p["or"]), ("in.(kneipe,spielstaette)", "eq.true", "(instagram.is.null,instagram.eq.)"))

    def test_meta_abbruch_bei_limit(self):
        orte = [{"id": str(i), "name": f"Haus {i}", "webseite": f"https://h{i}.de/", "events": 1, "quell_urls": []} for i in range(3)]
        abr = FalscherAbrufer({f"https://h{i}.de/": f'<a href="https://instagram.com/haus{i}">i</a>' for i in range(3)})
        abfragen = []

        def meta(h):
            abfragen.append(h)
            return konto(h, ok=False, art="limit")

        b = ih.lauf(orte, abr, meta, "d")
        self.assertEqual(abfragen, ["haus0"])
        self.assertEqual(b["meta_abbruch"], "limit")
        self.assertIn("abgebrochen", ih.markdown(b))
        self.assertEqual(b["orte"][2]["kandidaten"][0]["grund"], "Abgleich nicht möglich (nicht_abgefragt)")


class EchterAbrufer(unittest.TestCase):
    def test_cache_robots_und_pause(self):
        a = ih.Abrufer(pause=0)
        antworten = {
            "https://haus.de/robots.txt": mock.Mock(status_code=200, text="User-agent: *\nDisallow: /intern"),
            "https://haus.de/": mock.Mock(status_code=200, text="<html>ok</html>", headers={"content-type": "text/html"}),
        }
        with mock.patch.object(a.client, "get", side_effect=lambda url: antworten[url]) as get:
            self.assertEqual(a.holen("https://haus.de/"), ("<html>ok</html>", "ok"))
            self.assertEqual(a.holen("https://haus.de/"), ("<html>ok</html>", "ok"))
            self.assertEqual(a.holen("https://haus.de/intern/x"), (None, "robots"))
        self.assertEqual(get.call_count, 2)  # robots.txt einmal, Seite einmal

    def test_backoff_bei_429(self):
        a = ih.Abrufer(pause=0)
        a.robots["https://haus.de"] = None
        folge = [mock.Mock(status_code=429, headers={"Retry-After": "1"}),
                 mock.Mock(status_code=200, text="ok", headers={"content-type": "text/html"})]
        with mock.patch.object(a.client, "get", side_effect=folge), mock.patch.object(ih.time, "sleep") as schlaf:
            self.assertEqual(a.holen("https://haus.de/"), ("ok", "ok"))
        schlaf.assert_called_with(1.0)

    @staticmethod
    def antwort(status, text="", location=None, typ="text/html"):
        kopf = {"content-type": typ}
        if location:
            kopf["location"] = location
        return mock.Mock(status_code=status, text=text, headers=kopf)

    def test_weiterleitung_auf_instagram_wird_nicht_abgerufen(self):
        """Befund 1: Leitet die Haus-Seite auf Instagram/Facebook/Gesperrtes um, wird das Ziel nie abgerufen."""
        for ziel in ("https://www.instagram.com/haus/", "https://instagram.com/haus", "https://m.facebook.com/haus",
                     "https://l.instagram.com/?u=x", "https://rausgegangen.de/haus"):
            a = ih.Abrufer(pause=0)
            a.robots["https://haus.de"] = None
            geholt = []

            def get(url, ziel=ziel):
                geholt.append(url)
                return self.antwort(302, location=ziel)

            with mock.patch.object(a.client, "get", side_effect=get):
                html, hinweis = a.holen("https://haus.de/")
            self.assertIsNone(html, ziel)
            self.assertTrue(hinweis.startswith("weiterleitung "), hinweis)
            self.assertEqual(geholt, ["https://haus.de/"], ziel)
        self.assertFalse(a.client.follow_redirects)
        # Profil-Ziel: Handle aus der Adresse (Clubs-Lauf 18.12., Knight Club) – weiterhin ohne Abruf
        self.assertEqual(hinweis, "weiterleitung rausgegangen.de")

    def test_weiterleitung_auf_profil_nennt_handle(self):
        a = ih.Abrufer(pause=0)
        a.robots["https://haus.de"] = None
        with mock.patch.object(a.client, "get", return_value=self.antwort(302, location="https://www.instagram.com/knightclub_dus/")) as get:
            self.assertEqual(a.holen("https://haus.de/"), (None, "weiterleitung instagram:knightclub_dus"))
        self.assertEqual(get.call_count, 1)

    def test_weiterleitung_im_haus_wird_gefolgt_und_basis_genutzt(self):
        a = ih.Abrufer(pause=0)
        antworten = {
            "http://haus.de/": self.antwort(301, location="https://www.haus.de/start/"),
            "https://www.haus.de/robots.txt": self.antwort(404),
            "https://www.haus.de/start/": self.antwort(200, '<a href="insta">x</a><a href="kontakt">Kontakt</a>'),
            "https://www.haus.de/start/kontakt": self.antwort(200, '<a href="https://instagram.com/haus_k">i</a>'),
        }
        a.robots["http://haus.de"] = None
        with mock.patch.object(a.client, "get", side_effect=lambda url: antworten[url]):
            handles, besucht, hinweis = ih.website_durchsuchen(a, "http://haus.de/")
        self.assertEqual(a.endadressen["http://haus.de/"], "https://www.haus.de/start/")
        self.assertEqual(handles, ["haus_k"])
        self.assertEqual(besucht[-1], "https://www.haus.de/start/kontakt")  # relativ zur Adresse nach Weiterleitung

    def test_weiterleitung_robots_und_schleife(self):
        a = ih.Abrufer(pause=0)
        a.robots["https://haus.de"] = None
        antworten = {"https://haus.de/": self.antwort(302, location="https://neu.de/x"),
                     "https://neu.de/robots.txt": self.antwort(200, "User-agent: *\nDisallow: /")}
        with mock.patch.object(a.client, "get", side_effect=lambda url: antworten[url]):
            self.assertEqual(a.holen("https://haus.de/"), (None, "robots"))
        b = ih.Abrufer(pause=0)
        b.robots["https://haus.de"] = None
        zaehler = iter(range(100))
        with mock.patch.object(b.client, "get", side_effect=lambda url: self.antwort(302, location=f"https://haus.de/{next(zaehler)}")):
            self.assertEqual(b.holen("https://haus.de/"), (None, "zu viele weiterleitungen"))
        c = ih.Abrufer(pause=0)
        c.robots["https://haus.de"] = None
        with mock.patch.object(c.client, "get", return_value=self.antwort(302, location="https://haus.de/")):
            self.assertEqual(c.holen("https://haus.de/"), (None, "weiterleitung ungültig"))

    def test_pause_gilt_ab_dem_letzten_abruf_auch_nach_429(self):
        """Befund 2: Nach jeder Wiederholung (429) beginnt die Pause neu."""
        a = ih.Abrufer(pause=2.0)
        a.robots["https://haus.de"] = None
        uhr = [100.0]
        schlaf = []

        def sleep(sek):
            schlaf.append(round(sek, 2))
            uhr[0] += sek

        def get(url):
            uhr[0] += 0.5  # jeder Abruf dauert 0,5 s
            return self.antwort(429, typ="text/html") if len(schlaf) < 2 else self.antwort(200, "ok")

        with mock.patch.object(ih.time, "monotonic", side_effect=lambda: uhr[0]), \
                mock.patch.object(ih.time, "sleep", side_effect=sleep), \
                mock.patch.object(a.client, "get", side_effect=get):
            a.holen("https://haus.de/")
            ende_erster = uhr[0]
            a.robots["https://haus.de"] = None
            a.holen("https://haus.de/zwei")
        # zwischen dem Ende des letzten Abrufs der ersten Seite und dem Start der zweiten liegen volle 2 s
        self.assertEqual(schlaf[-1], 2.0)
        self.assertGreaterEqual(uhr[0] - 0.5 - ende_erster, 2.0)

    def test_wiederholung_bei_verbindungsfehler(self):
        a = ih.Abrufer(pause=0)
        a.robots["https://haus.de"] = None
        folge = [ih.httpx.RemoteProtocolError("weg"), self.antwort(200, "ok")]
        with mock.patch.object(a.client, "get", side_effect=folge) as get:
            self.assertEqual(a.holen("https://haus.de/"), ("ok", "ok"))
        self.assertEqual(get.call_count, 2)
        b = ih.Abrufer(pause=0)
        b.robots["https://haus.de"] = None
        with mock.patch.object(b.client, "get", side_effect=ih.httpx.ConnectError("x")) as get:
            self.assertEqual(b.holen("https://haus.de/"), (None, "fehler ConnectError"))
        self.assertEqual(get.call_count, 2)  # genau eine Wiederholung
        c = ih.Abrufer(pause=0)
        c.robots["https://haus.de"] = None
        with mock.patch.object(c.client, "get", return_value=self.antwort(404)) as get:
            self.assertEqual(c.holen("https://haus.de/"), (None, "http 404"))
        self.assertEqual(get.call_count, 1)  # HTTP-Fehler nicht wiederholen

    def test_weiterleitung_innerhalb_dach_host(self):
        a = ih.Abrufer(pause=0)
        a.robots["https://www.duesseldorf.de"] = None
        antworten = {"https://www.duesseldorf.de/jugendamt/fg": self.antwort(301, location="https://www.duesseldorf.de/fg"),
                     "https://www.duesseldorf.de/fg": self.antwort(200, "ok")}
        with mock.patch.object(a.client, "get", side_effect=lambda url: antworten[url]):
            self.assertEqual(a.holen("https://www.duesseldorf.de/jugendamt/fg"), ("ok", "ok"))

    def test_fehler_ohne_url(self):
        a = ih.Abrufer(pause=0)
        a.robots["https://haus.de"] = None
        with mock.patch.object(a.client, "get", side_effect=ih.httpx.ConnectError("x")):
            self.assertEqual(a.holen("https://haus.de/"), (None, "fehler ConnectError"))


class Main(unittest.TestCase):
    def test_nur_probe(self):
        with self.assertRaises(SystemExit), mock.patch("sys.stderr"):
            ih.main([])

    def test_ohne_secrets(self):
        with mock.patch.dict(os.environ, {"SUPABASE_URL": "", "SUPABASE_SERVICE_KEY": ""}), mock.patch("builtins.print"):
            self.assertEqual(ih.main(["--probe"]), 1)

    def test_probe_schreibt_nur_bericht(self):
        orte = [{"id": "1", "name": "Haus", "webseite": "https://h.de/", "events": 1, "quell_urls": []}]
        with tempfile.TemporaryDirectory() as ordner, \
                mock.patch.dict(os.environ, {"SUPABASE_URL": "https://x.supabase.co", "SUPABASE_SERVICE_KEY": "k",
                                             "GITHUB_STEP_SUMMARY": os.path.join(ordner, "s.md")}), \
                mock.patch.object(ih.abgleich, "token_laden", return_value={"META_TOKEN": "geheim", "META_IG_ID": "IG", "META_PAGE_ID": None}), \
                mock.patch.object(ih, "orte_welle1", return_value=orte), \
                mock.patch.object(ih, "Abrufer", return_value=FalscherAbrufer({"https://h.de/": '<a href="https://instagram.com/haus">i</a>'})), \
                mock.patch.object(ih.abgleich, "abfragen", return_value=konto("haus", "https://h.de")), \
                mock.patch.object(ih.time, "sleep"), mock.patch("builtins.print"):
            self.assertEqual(ih.main(["--probe", "--bericht", os.path.join(ordner, "aus")]), 0)
            with open(os.path.join(ordner, "aus", "bericht.json"), encoding="utf-8") as f:
                daten = json.load(f)
            with open(os.path.join(ordner, "s.md"), encoding="utf-8") as f:
                summary = f.read()
        self.assertEqual(daten["orte"][0]["kandidaten"][0]["bewertung"], "sicher")
        self.assertIn("@haus", summary)
        self.assertNotIn("geheim", json.dumps(daten) + summary)


if __name__ == "__main__":
    unittest.main()
