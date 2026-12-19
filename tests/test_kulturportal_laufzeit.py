"""Plan Ausstellungen, Schritt 4: Kulturportal behält laufende Ausstellungen (Beginn vor heute, Ende ab heute)."""
import unittest
from datetime import date

from bs4 import BeautifulSoup

from scraper.tier1.kulturportal import _event_aus_teaser

HEUTE = date(2026, 12, 18)


def teaser(start: str, ende: str = "", text_datum: str = "", zeit: str = "10:00") -> dict | None:
    start_el = f'<div itemprop="startDate" content="{start}"></div>' if start else ""
    ende_el = f'<div itemprop="endDate" content="{ende}"></div>' if ende else ""
    html = (f'<a class="tb-teaser" href="/veranstaltungskalender/x">{start_el}{ende_el}<span>{text_datum}</span>'
            f'<h3 class="tb-teaser__title">Eine Ausstellung</h3><span class="tb-teaser-date__time">{zeit}</span>'
            '<span class="tb-teaser__location">Düsseldorf</span><span class="tb-teaser__location">Kunsthalle</span></a>')
    return _event_aus_teaser(BeautifulSoup(html, "html.parser").a, HEUTE)


class KulturportalLaufzeitTest(unittest.TestCase):
    def test_laufende_ausstellung_bleibt(self):
        e = teaser("2026-11-01", "2027-02-01")
        self.assertEqual((e["datum"], e["datum_bis"], e["uhrzeit"], e["ende_offen"]),
                         ("2026-11-01", "2027-02-01", None, False))

    def test_vorbei_oder_ohne_ende_faellt_weg(self):
        self.assertIsNone(teaser("2026-11-01", "2026-12-17"))
        self.assertIsNone(teaser("2026-12-17"))

    def test_kuenftig_wie_bisher(self):
        e = teaser("2026-12-20", "2027-01-31")
        self.assertEqual((e["datum"], e["datum_bis"], e["uhrzeit"]), ("2026-12-20", "2027-01-31", "10:00"))
        self.assertNotIn("ende_offen", e)

    def test_text_ohne_jahr_nicht_als_laufend(self):
        # „1.12.“ ohne Jahr: das geschätzte Jahr ist kein fester Beginn
        self.assertIsNone(teaser("", "2027-02-01", text_datum="1.12."))
        e = teaser("", "2027-02-01", text_datum="Sonntag | 1.11. | 2026")
        self.assertEqual(e["datum"], "2026-11-01")


if __name__ == "__main__":
    unittest.main()
