"""
Fixes zu den Warnungen des Laufs vom 17.12.2026: Fortuna lädt ohne Warten auf Netzruhe (W1),
W4 nicht bei erkannter Pause (Fall in tests/fixtures/lauf_warnungen.json, geprüft von test_lauf_warnungen).
python -m unittest tests.test_warnungen_2026_12_18
"""
import asyncio
import unittest
from unittest import mock

from scraper.tier3 import fortuna

SPIELPLAN_HTML = "<html><body>" + "x" * fortuna.MIN_HTML_LAENGE + "</body></html>"


class _Seite:
    """Ersatz für eine Playwright-Seite: goto/wait_for_load_state/content mit wählbarem Verhalten."""

    def __init__(self, html=SPIELPLAN_HTML, goto_fehler=None, ruhe_fehler=None, content_fehler=None):
        self.html = html
        self.goto_fehler = goto_fehler
        self.ruhe_fehler = ruhe_fehler
        self.content_fehler = content_fehler
        self.goto_args = None

    async def goto(self, url, **kwargs):
        self.goto_args = (url, kwargs)
        if self.goto_fehler:
            raise self.goto_fehler

    async def wait_for_load_state(self, zustand, **kwargs):
        if self.ruhe_fehler:
            raise self.ruhe_fehler

    async def content(self):
        if self.content_fehler:
            raise self.content_fehler
        return self.html


def _laden(seite):
    with mock.patch.object(fortuna.asyncio, "sleep", mock.AsyncMock()):
        return asyncio.run(fortuna._seite_laden(seite))


class FortunaLaden(unittest.TestCase):
    def test_wartet_nur_auf_das_dokument(self):
        seite = _Seite()
        self.assertEqual(_laden(seite), SPIELPLAN_HTML)
        self.assertEqual(seite.goto_args[1]["wait_until"], "domcontentloaded")

    def test_keine_netzruhe_wird_trotzdem_ausgewertet(self):
        """Lauf 17.12.2026: Werbung/Tracking laden ständig nach – früher brach der Scraper hier ab."""
        self.assertEqual(_laden(_Seite(ruhe_fehler=TimeoutError("Timeout 10000ms exceeded."))), SPIELPLAN_HTML)

    def test_zeitueberschreitung_beim_laden_wertet_vorhandenes_aus(self):
        seite = _Seite(goto_fehler=TimeoutError("Timeout 45000ms exceeded."), ruhe_fehler=TimeoutError("x"))
        self.assertEqual(_laden(seite), SPIELPLAN_HTML)

    def test_leerseite_gilt_als_nicht_geladen(self):
        self.assertIsNone(_laden(_Seite(html="<html></html>", goto_fehler=TimeoutError("x"))))

    def test_content_fehler_gibt_none(self):
        self.assertIsNone(_laden(_Seite(content_fehler=RuntimeError("Seite geschlossen"))))


if __name__ == "__main__":
    unittest.main()
