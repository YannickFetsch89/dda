"""Tests für den Ticket-Link der Tonhalle (Plan Quellen-Ausbau 5.5.2, Schritt P1).
python -m unittest tests.test_tonhalle – Fixture: ein Produkt aus webshop.tonhalle.de/list/events vom 24.11.2026."""
import unittest
from datetime import date
from pathlib import Path

from bs4 import BeautifulSoup

from scraper.tier2 import tonhalle

HTML = (Path(__file__).parent / "fixtures" / "tonhalle_webshop.html").read_text(encoding="utf-8")


class TicketUrlTest(unittest.TestCase):
    def test_auswaehlen_button_wird_ticket_url(self):
        section = BeautifulSoup(HTML, "html.parser").select_one("section.product")
        events = tonhalle._event_aus_produkt_section(section, date(2026, 11, 24))
        self.assertTrue(events)
        for event in events:
            self.assertTrue(event["ticket_url"].startswith("https://webshop.tonhalle.de/selection/event/date?productId="))

    def test_ohne_shop_link_kein_ticket_url(self):
        section = BeautifulSoup('<section class="product"><a class="title" href="#">X</a></section>', "html.parser")
        self.assertIsNone(tonhalle._ticket_url(section.section, tonhalle.WEBSHOP_URL.replace("webshop.", "www.")))


REIHE = """<section class="product_EVENT"><a class="title" href="/selection/event/date?productId=1">Brahms</a>
<p class="date"><span class="range"><span class="from"><span class="day">Fr 15. Januar 2027</span></span>
<span class="to"><span class="day">Mo 18. Januar 2027</span></span></span></p>
<p class="location"><span class="space">Mendelssohn-Saal</span></p></section>"""


class ReiheTest(unittest.TestCase):
    """Plan Scraper-Nachlauf 2026-12-22, E4: Termine einer Reihe sind Einzeltermine, keine Laufzeit."""

    def test_reihe_ohne_datum_bis(self):
        section = BeautifulSoup(REIHE, "html.parser").section
        events = tonhalle._event_aus_produkt_section(section, date(2026, 12, 22))
        self.assertEqual([e["datum"] for e in events], ["2027-01-15", "2027-01-18"])
        self.assertTrue(all(e["datum_bis"] is None for e in events))
        self.assertTrue(all(e["ist_wiederkehrend"] for e in events))


if __name__ == "__main__":
    unittest.main()
