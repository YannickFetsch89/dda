"""
Statistik lesen: Google Search Console und Google Analytics 4 für diesdas.events, nur lesend.

Zugang: Dienstkonto statistik-lesen@diesdasduesseldorf.iam.gserviceaccount.com (Google-Cloud-Projekt
diesdasduesseldorf), in der Search Console mit Berechtigung „Eingeschränkt“, in Analytics als „Betrachter“.
Der JSON-Schlüssel liegt AUSSERHALB des Projekts (Repo ist öffentlich), Pfad in STATISTIK_SCHLUESSEL (.env) oder
Standard C:\\diesdas-schluessel\\diesdasduesseldorf-bd030dd6caa7.json. Inhalt des Schlüssels wird nie ausgegeben.

Aufrufe (im Projektordner, .venv aktiv):
  python tools/statistik.py pruefen                         Zugänge prüfen (Property, Sitemaps, je eine kleine Abfrage)
  python tools/statistik.py seiten 2026-12-07 2026-12-13    Search Console: Klicks/Impressionen je Seite
  python tools/statistik.py anfragen 2026-12-07 2026-12-13  Search Console: je Suchanfrage
  python tools/statistik.py tage 2026-12-01 2026-12-20      Search Console: je Tag
  python tools/statistik.py ga-seiten 2026-12-07 2026-12-13 Analytics: Aufrufe je Seite (nur Besucher mit Einwilligung)
Ausgabe als CSV (Semikolon) auf stdout; mit --datei <pfad> in eine Datei.
"""
from __future__ import annotations

import argparse
import csv
import io
import json
import os
import sys
from pathlib import Path
from typing import Any, Optional
from urllib.parse import quote

import httpx

STANDARD_SCHLUESSEL = r"C:\diesdas-schluessel\diesdasduesseldorf-bd030dd6caa7.json"
GSC_PROPERTY = "sc-domain:diesdas.events"  # Domain-Property
GA_PROPERTY = "561607529"  # GA4-Property mit Mess-ID G-EQWEWLYL35
SCOPES = [
    "https://www.googleapis.com/auth/webmasters.readonly",
    "https://www.googleapis.com/auth/analytics.readonly",
]
GSC_API = "https://searchconsole.googleapis.com/webmasters/v3"
GA_API = "https://analyticsdata.googleapis.com/v1beta"
TIMEOUT = 60.0


class _Antwort:
    """Antwort im Format, das google-auth erwartet (status, headers, data)."""

    def __init__(self, r: httpx.Response):
        self.status = r.status_code
        self.headers = dict(r.headers)
        self.data = r.content


class _Anfrage:
    """Transport für google-auth über httpx (requests ist nicht im Projekt, wie pipeline/push_versand.py)."""

    def __init__(self, client: httpx.Client):
        self.client = client

    def __call__(self, url, method="GET", body=None, headers=None, timeout=None, **_):
        from google.auth import exceptions

        try:
            r = self.client.request(method, url, content=body, headers=headers, timeout=timeout or TIMEOUT)
        except httpx.HTTPError as e:
            raise exceptions.TransportError(type(e).__name__) from e
        return _Antwort(r)


class Statistik:
    """Lesender Zugang zu Search Console und Analytics über das Dienstkonto."""

    def __init__(self, schluessel: Optional[str] = None):
        pfad = Path(schluessel or os.environ.get("STATISTIK_SCHLUESSEL") or STANDARD_SCHLUESSEL)
        if not pfad.is_file():
            raise SystemExit(f"Schlüssel nicht gefunden: {pfad} (STATISTIK_SCHLUESSEL in .env setzen)")
        try:
            info = json.loads(pfad.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            raise SystemExit(f"Schlüssel nicht lesbar: {pfad}") from None
        if not isinstance(info, dict) or info.get("type") != "service_account":
            raise SystemExit("Die Schlüsseldatei ist kein Dienstkonto-JSON")
        from google.oauth2 import service_account

        self.konto = str(info.get("client_email") or "")
        self.client = httpx.Client(timeout=TIMEOUT)
        self.zugang = service_account.Credentials.from_service_account_info(info, scopes=SCOPES)

    def _kopf(self) -> dict:
        if not self.zugang.valid:
            self.zugang.refresh(_Anfrage(self.client))
        return {"Authorization": f"Bearer {self.zugang.token}"}

    def _anfrage(self, methode: str, url: str, daten: Optional[dict] = None) -> dict:
        try:
            r = self.client.request(methode, url, headers=self._kopf(), json=daten)
        except httpx.HTTPError as e:
            raise RuntimeError(f"Anfrage fehlgeschlagen ({type(e).__name__}): {url}") from e
        if r.status_code >= 400:
            try:
                meldung = r.json().get("error", {}).get("message", r.text[:300])
            except ValueError:
                meldung = r.text[:300]
            raise RuntimeError(f"HTTP {r.status_code}: {meldung}")
        return r.json() if r.content else {}

    # --- Search Console ---
    def gsc_properties(self) -> list[dict]:
        return self._anfrage("GET", f"{GSC_API}/sites").get("siteEntry", [])

    def gsc_sitemaps(self) -> list[dict]:
        return self._anfrage("GET", f"{GSC_API}/sites/{quote(GSC_PROPERTY, safe='')}/sitemaps").get("sitemap", [])

    def gsc_abfrage(self, von: str, bis: str, dimensionen: list[str], zeilen: int = 25000, typ: str = "web") -> list[dict]:
        """Leistungsdaten (Klicks, Impressionen, CTR, Position); blättert bis alle Zeilen da sind."""
        alle: list[dict] = []
        start = 0
        while True:
            antwort = self._anfrage(
                "POST",
                f"{GSC_API}/sites/{quote(GSC_PROPERTY, safe='')}/searchAnalytics/query",
                {"startDate": von, "endDate": bis, "dimensions": dimensionen, "type": typ,
                 "rowLimit": min(zeilen, 25000), "startRow": start, "dataState": "all"},
            )
            teil = antwort.get("rows", [])
            alle += teil
            if len(teil) < 25000 or len(alle) >= zeilen:
                return alle
            start += len(teil)

    # --- Analytics ---
    def ga_bericht(self, von: str, bis: str, dimensionen: list[str], metriken: list[str], zeilen: int = 10000,
                   filter_: Optional[dict] = None) -> list[dict]:
        daten: dict[str, Any] = {
            "dateRanges": [{"startDate": von, "endDate": bis}],
            "dimensions": [{"name": d} for d in dimensionen],
            "metrics": [{"name": m} for m in metriken],
            "limit": zeilen,
        }
        if filter_:
            daten["dimensionFilter"] = filter_
        antwort = self._anfrage("POST", f"{GA_API}/properties/{GA_PROPERTY}:runReport", daten)
        return [
            {**{d: z["dimensionValues"][i]["value"] for i, d in enumerate(dimensionen)},
             **{m: z["metricValues"][i]["value"] for i, m in enumerate(metriken)}}
            for z in antwort.get("rows", [])
        ]


def _csv(zeilen: list[dict], datei: Optional[str]) -> None:
    if not zeilen:
        print("Keine Daten.", file=sys.stderr)
        return
    puffer = io.StringIO()
    w = csv.DictWriter(puffer, fieldnames=list(zeilen[0].keys()), delimiter=";")
    w.writeheader()
    w.writerows(zeilen)
    if datei:
        Path(datei).write_text(puffer.getvalue(), encoding="utf-8")
        print(f"{len(zeilen)} Zeilen → {datei}", file=sys.stderr)
    else:
        sys.stdout.write(puffer.getvalue())


def _gsc_flach(zeilen: list[dict], namen: list[str]) -> list[dict]:
    return [
        {**dict(zip(namen, z.get("keys", []))), "klicks": z["clicks"], "impressionen": z["impressions"],
         "ctr": round(z["ctr"], 4), "position": round(z["position"], 1)}
        for z in zeilen
    ]


def pruefen(s: Statistik) -> int:
    """Prüft beide Zugänge mit kleinen Abfragen; Rückgabe 0 = alles ok."""
    fehler = 0
    print(f"Dienstkonto: {s.konto}")
    try:
        props = s.gsc_properties()
        eintrag = next((p for p in props if p.get("siteUrl") == GSC_PROPERTY), None)
        if eintrag:
            print(f"Search Console: {GSC_PROPERTY} sichtbar, Berechtigung {eintrag.get('permissionLevel')}")
        else:
            fehler += 1
            print(f"Search Console: {GSC_PROPERTY} NICHT sichtbar (gefunden: {[p.get('siteUrl') for p in props]})")
    except Exception as e:  # noqa: BLE001 – Prüfung soll alle Teile melden
        fehler += 1
        print(f"Search Console: Fehler – {e}")
    else:
        if eintrag:
            try:
                for m in s.gsc_sitemaps():
                    inhalte = sum(int(c.get("submitted", 0)) for c in m.get("contents", []))
                    print(f"  Sitemap {m.get('path')}: zuletzt gelesen {m.get('lastDownloaded', '–')}, "
                          f"Fehler {m.get('errors', 0)}, Warnungen {m.get('warnings', 0)}, eingereicht {inhalte}")
                tage = s.gsc_abfrage("2026-12-14", "2026-12-20", ["date"])
                print(f"  Leistung 14.–20.12.: {sum(z['clicks'] for z in tage):.0f} Klicks, "
                      f"{sum(z['impressions'] for z in tage):.0f} Impressionen ({len(tage)} Tage)")
            except Exception as e:  # noqa: BLE001
                fehler += 1
                print(f"Search Console (Abfrage): Fehler – {e}")
    try:
        z = s.ga_bericht("2026-12-14", "2026-12-20", ["sessionDefaultChannelGroup"], ["sessions", "screenPageViews"])
        print(f"Analytics: Property {GA_PROPERTY} lesbar, 14.–20.12. nach Kanal:")
        for r in sorted(z, key=lambda r: -int(r["sessions"])):
            print(f"  {r['sessionDefaultChannelGroup']}: {r['sessions']} Sitzungen, {r['screenPageViews']} Aufrufe")
    except Exception as e:  # noqa: BLE001
        fehler += 1
        print(f"Analytics: Fehler – {e}")
    print("Ergebnis: alle Zugänge ok" if not fehler else f"Ergebnis: {fehler} Fehler")
    return 1 if fehler else 0


def main(argv: Optional[list[str]] = None) -> int:
    p = argparse.ArgumentParser(description="Search Console und Analytics lesen (nur lesend)")
    p.add_argument("befehl", choices=["pruefen", "seiten", "anfragen", "tage", "ga-seiten"])
    p.add_argument("von", nargs="?")
    p.add_argument("bis", nargs="?")
    p.add_argument("--datei")
    a = p.parse_args(argv)
    s = Statistik()
    if a.befehl == "pruefen":
        return pruefen(s)
    if not (a.von and a.bis):
        p.error("von und bis (JJJJ-MM-TT) angeben")
    if a.befehl == "ga-seiten":
        _csv(s.ga_bericht(a.von, a.bis, ["pagePath", "sessionDefaultChannelGroup"], ["screenPageViews", "sessions"]),
             a.datei)
        return 0
    dim = {"seiten": ["page"], "anfragen": ["query"], "tage": ["date"]}[a.befehl]
    _csv(_gsc_flach(s.gsc_abfrage(a.von, a.bis, dim), dim), a.datei)
    return 0


if __name__ == "__main__":
    sys.exit(main())
