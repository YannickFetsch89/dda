"""
Fixes zu den Warnungen des Laufs vom 09.12.2026 (Plan Quellen-Ausbau Anhang C).
python -m unittest tests.test_warnungen_2026_12_10
"""
import asyncio
import json
import logging
import unittest
from datetime import date
from unittest import mock

from pipeline import lauf_report
from scraper.tier3 import sport_im_park as sip
from scraper.tier3 import startupdorf as sud

PAUSE_HTML = (
    "<html><body><h1>Sport im Park</h1><p>„Sport im Park“ macht eine Pause. Wir bedanken uns bei allen Teilnehmenden "
    "und freuen uns darauf, mit euch in der nächsten Saison wieder gemeinsam draußen aktiv zu werden!</p></body></html>"
)
UMBAU_HTML = "<html><body><h1>Sport im Park</h1><p>Alles neu.</p></body></html>"


class _FesterTag(date):
    """date.today() im Modul festnageln."""

    heute = date(2026, 12, 9)

    @classmethod
    def today(cls):
        return cls.heute


def _status(funktion) -> dict:
    """Quelle wie im Lauf ausführen (main.py loggt ab INFO) und ihr Ergebnis im Lauf-Report zurückgeben."""
    report = lauf_report.LaufReport()
    wurzel = logging.getLogger()
    stufe = wurzel.level
    wurzel.setLevel(logging.INFO)
    try:
        with mock.patch.object(lauf_report, "LEER_WIEDERHOLEN_S", 0):
            asyncio.run(report.scraper_ausfuehren("Testquelle", 3, funktion))
    finally:
        wurzel.setLevel(stufe)
    return report.ergebnisse[0]


class SportImParkWinterpause(unittest.TestCase):
    def ausfuehren(self, html, heute=date(2026, 12, 9)):
        _FesterTag.heute = heute
        with mock.patch.object(sip, "seite_abrufen", return_value=html), \
                mock.patch.object(sip, "date", _FesterTag), \
                mock.patch.object(sip, "NEUER_VERSUCH_S", 0):
            return _status(sip.scrape)

    def test_pausentext_ist_saisonal(self):
        self.assertEqual(self.ausfuehren(PAUSE_HTML)["status"], "saisonal")

    def test_timeout_im_winter_ist_saisonal(self):
        self.assertEqual(self.ausfuehren(None)["status"], "saisonal")

    def test_timeout_im_sommer_bleibt_auffaellig(self):
        ergebnis = self.ausfuehren(None, heute=date(2027, 6, 1))
        self.assertNotIn(ergebnis["status"], ("saisonal", "ok"))

    def test_umbau_ohne_pausentext_wird_nicht_versteckt(self):
        self.assertNotEqual(self.ausfuehren(UMBAU_HTML)["status"], "saisonal")

    def test_zweiter_abruf_nach_timeout(self):
        aufrufe = []

        def abrufen(url, logger):
            aufrufe.append(url)
            return None if len(aufrufe) == 1 else PAUSE_HTML

        _FesterTag.heute = date(2026, 12, 9)
        with mock.patch.object(sip, "seite_abrufen", side_effect=abrufen), \
                mock.patch.object(sip, "date", _FesterTag), \
                mock.patch.object(sip, "NEUER_VERSUCH_S", 0):
            self.assertEqual(_status(sip.scrape)["status"], "saisonal")
        self.assertEqual(len(aufrufe), 2)


def _meetup_html(termine: list[tuple[str, str]]) -> str:
    """Meetup-Seite mit Apollo-Cache; termine = [(dateTime, status)]."""
    apollo = {
        f"Event:{i}": {"id": str(i), "title": f"Gründerstammtisch {i}", "dateTime": dt, "status": status}
        for i, (dt, status) in enumerate(termine, start=1)
    }
    daten = {"props": {"pageProps": {"__APOLLO_STATE__": apollo}}}
    return f'<html><body><script id="__NEXT_DATA__" type="application/json">{json.dumps(daten)}</script></body></html>'


class StartupDorfPause(unittest.TestCase):
    def ausfuehren(self, html):
        _FesterTag.heute = date(2026, 12, 9)
        with mock.patch.object(sud, "seite_abrufen", return_value=html), mock.patch.object(sud, "date", _FesterTag):
            return _status(sud.scrape)

    def test_letzter_vergangener_termin(self):
        html = _meetup_html([("2026-12-02T18:00:00+01:00", "PAST"), ("2026-11-04T18:00:00+01:00", "PAST")])
        self.assertEqual(sud._letzter_vergangener_termin(html), date(2026, 12, 2))

    def test_nur_vergangene_junge_termine_sind_pause(self):
        ergebnis = self.ausfuehren(_meetup_html([("2026-12-02T18:00:00+01:00", "PAST")]))
        self.assertEqual(ergebnis["status"], "saisonal")
        self.assertIn("02.12.2026", ergebnis["meldung"])

    def test_lange_ohne_termin_bleibt_auffaellig(self):
        ergebnis = self.ausfuehren(_meetup_html([("2026-08-05T18:00:00+02:00", "PAST")]))
        self.assertNotEqual(ergebnis["status"], "saisonal")

    def test_kommender_termin_wird_gelesen(self):
        ergebnis = self.ausfuehren(_meetup_html([("2027-01-13T18:00:00+01:00", "ACTIVE")]))
        self.assertEqual(ergebnis["status"], "ok")


if __name__ == "__main__":
    unittest.main()
