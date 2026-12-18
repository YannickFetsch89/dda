"""
Kunstsammlung NRW: Ausstellungen mit Laufzeit (Plan docs/plan-ausstellungen-2026-12-10.md, 4.1, Schritt 2).

Fixture tests/fixtures/kunstsammlung_ausstellungen.json: Ausstellungsliste und gekürzte Detailseiten vom 18.12.2026
(Kopfbereich mit Haus-Klasse und Laufzeit).
"""
import json
import unittest
from datetime import date
from pathlib import Path

from bs4 import BeautifulSoup

from scraper.tier2 import kunstsammlung as k

FIXTURE = json.loads((Path(__file__).parent / "fixtures" / "kunstsammlung_ausstellungen.json").read_text(encoding="utf-8"))
HEUTE = date(2026, 12, 18)


def lesen(heute=HEUTE, details=None):
    soup = BeautifulSoup(FIXTURE["liste"], "html.parser")
    return k._events_aus_ausstellungsliste(soup, heute, (details if details is not None else FIXTURE["details"]).get)


class AusstellungenTest(unittest.TestCase):
    def test_vier_ausstellungen_mit_spanne_und_haus(self):
        events = {e["titel"]: e for e in lesen()}
        self.assertEqual(set(events), {
            "Franz Marc. Die Suche nach einer besseren Welt",
            "Playground. Ein Spielplatz im Museum von Sonia Kazovsky",
            "Thomas Schütte",
            "Julia Phillips",
        })  # „K21 Sammlung“ entfällt (Q3)
        marc = events["Franz Marc. Die Suche nach einer besseren Welt"]
        self.assertEqual((marc["datum"], marc["datum_bis"], marc["ende_offen"], marc["uhrzeit"]),
                         ("2026-09-12", "2027-01-24", False, None))
        self.assertEqual((marc["ort"], marc["adresse"]), ("K20 Grabbeplatz", "Grabbeplatz 5, 40213 Düsseldorf"))
        self.assertEqual(marc["quelle_url"], "https://www.kunstsammlung.de/de/exhibitions/franz-marc-2026")
        self.assertEqual(events["Thomas Schütte"]["ort"], "K21 Ständehaus")  # Haus-Klasse, nicht das aria-label „K20“
        self.assertEqual(events["Julia Phillips"]["datum_bis"], "2027-08-29")
        self.assertEqual(events["Playground. Ein Spielplatz im Museum von Sonia Kazovsky"]["datum"], "2026-04-25")

    def test_gleiche_zeile_in_jedem_lauf(self):
        # Beginn ist der echte Beginn, nicht der Lauftag – der nächste Lauf findet dieselbe Zeile (Titel + Datum + Ort)
        a = {(e["titel"], e["datum"], e["ort"]) for e in lesen(HEUTE)}
        b = {(e["titel"], e["datum"], e["ort"]) for e in lesen(date(2026, 12, 21))}
        self.assertEqual(a, b)

    def test_ende_vor_heute_entfaellt(self):
        titel = {e["titel"] for e in lesen(date(2027, 1, 25))}
        self.assertNotIn("Franz Marc. Die Suche nach einer besseren Welt", titel)
        self.assertIn("Thomas Schütte", titel)

    def test_detailseite_fehlt_ausstellung_faellt_in_diesem_lauf_weg(self):
        # Ohne Detailseite kein Haus – mit dem Ersatzort entstünde eine zweite Zeile
        details = dict(FIXTURE["details"])
        details.pop("https://www.kunstsammlung.de/de/exhibitions/thomas-schuette-2026")
        titel = {e["titel"] for e in lesen(details=details)}
        self.assertNotIn("Thomas Schütte", titel)
        self.assertEqual(len(titel), 3)

    def test_detailseite_wirft_fehler(self):
        def laden(url):
            raise RuntimeError("Zeitüberschreitung")
        soup = BeautifulSoup(FIXTURE["liste"], "html.parser")
        self.assertEqual(k._events_aus_ausstellungsliste(soup, HEUTE, laden), [])

    def test_ohne_ende_auf_der_detailseite_rollierend(self):
        details = dict(FIXTURE["details"])
        url = "https://www.kunstsammlung.de/de/exhibitions/thomas-schuette-2026"
        details[url] = details[url].replace("14.11.2026 — 11.4.2027", "ab 14.11.2026")
        schuette = next(e for e in lesen(details=details) if e["titel"] == "Thomas Schütte")
        self.assertEqual((schuette["datum"], schuette["datum_bis"], schuette["ende_offen"], schuette["ort"]),
                         ("2026-11-14", "2026-12-28", True, "K21 Ständehaus"))

    def test_dauerausstellungen(self):
        for titel in ("K21 Sammlung. Internationale Gegenwartskunst", "​K20 Sammlung", "Dauerausstellung Beuys",
                      "Ständige Sammlung"):
            with self.subTest(titel=titel):
                self.assertTrue(k.ist_dauerausstellung(titel))
        for titel in ("In glänzender Gesellschaft – Die Porzellan-Sammlung van Meeteren", "Thomas Schütte",
                      "Sammlung Philara: Neue Arbeiten"):
            with self.subTest(titel=titel):
                self.assertFalse(k.ist_dauerausstellung(titel))


class JsonLdTest(unittest.TestCase):
    def test_laufende_ausstellung_mit_end_date_bleibt(self):
        html = """<script type="application/ld+json">[
          {"@type": "ExhibitionEvent", "name": "Laufend", "startDate": "2026-09-12", "endDate": "2027-01-24"},
          {"@type": "ExhibitionEvent", "name": "Vorbei", "startDate": "2026-09-12", "endDate": "2026-12-01"},
          {"@type": "Event", "name": "Gestern ohne Ende", "startDate": "2026-12-17"},
          {"@type": "Event", "name": "Morgen", "startDate": "2026-12-19"}]</script>"""
        titel = [e["titel"] for e in k._events_aus_json_ld(BeautifulSoup(html, "html.parser"), HEUTE)]
        self.assertEqual(titel, ["Laufend", "Morgen"])


if __name__ == "__main__":
    unittest.main()


class JsonLdVerdraengtListeNichtTest(unittest.TestCase):
    """Cursor-Befund 32: JSON-LD ergänzt nur, die Liste mit Detailseiten läuft immer."""

    def test_liste_trotz_json_ld(self):
        json_ld = """<script type="application/ld+json">[
          {"@type": "Event", "name": "Neue Sonderführung", "startDate": "2026-12-20"},
          {"@type": "ExhibitionEvent", "name": "Franz Marc. Die Suche nach einer besseren Welt",
           "startDate": "2026-12-18"}]</script>"""
        html = FIXTURE["liste"].replace("<body>", "<body>" + json_ld)
        events = k._ausstellungen_lesen(BeautifulSoup(html, "html.parser"), HEUTE, FIXTURE["details"].get)
        titel = [e["titel"] for e in events]
        self.assertEqual(len(titel), 5)  # vier Ausstellungen aus der Liste + die Führung aus JSON-LD
        self.assertIn("Neue Sonderführung", titel)
        marc = [e for e in events if e["titel"].startswith("Franz Marc")]
        self.assertEqual(len(marc), 1)  # JSON-LD-Doppel mit gleichem Titel entfällt
        self.assertEqual((marc[0]["datum"], marc[0]["datum_bis"], marc[0]["ort"]),
                         ("2026-09-12", "2027-01-24", "K20 Grabbeplatz"))


class JsonLdKurzerTitelTest(unittest.TestCase):
    """Cursor-Befund 37: JSON-LD-Ausstellung ohne den Untertitel der Liste ist kein zusätzliches Event."""

    def lesen(self, json_ld: str) -> list[str]:
        html = FIXTURE["liste"].replace("<body>", "<body>" + json_ld)
        return [e["titel"] for e in k._ausstellungen_lesen(BeautifulSoup(html, "html.parser"), HEUTE,
                                                           FIXTURE["details"].get)]

    def test_kurzer_titel_mit_laufzeit_entfaellt(self):
        titel = self.lesen("""<script type="application/ld+json">{"@type": "ExhibitionEvent", "name": "Playground",
            "startDate": "2026-04-25", "endDate": "2027-05-09"}</script>""")
        self.assertEqual(len(titel), 4)
        self.assertNotIn("Playground", titel)

    def test_termin_mit_ausstellungstitel_am_anfang_bleibt(self):
        titel = self.lesen("""<script type="application/ld+json">{"@type": "Event",
            "name": "Thomas Schütte – Dialogführung", "startDate": "2026-12-20"}</script>""")
        self.assertIn("Thomas Schütte – Dialogführung", titel)
        self.assertEqual(len(titel), 5)
