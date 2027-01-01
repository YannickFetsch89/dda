"""
instagram_handles.py – DiesDasDüsseldorf
Instagram-Handles der Häuser sammeln und bewerten (Plan docs/plan-orte-instagram-2026-12-16.md, 4.1–4.3, Schritte 1 und 4).

Ablauf je Lauf:
  1. Orte mit kommenden Events laden (Welle 1, F1), absteigend nach Zahl der Events; Orte mit gesetztem
     `orte.instagram` werden übersprungen, im Admin verworfene Handles fallen weg.
  2. Website je Ort: `orte.webseite`, sonst Ableitung aus `events.quelle_url` – nur über die feste ALLOWLIST der
     Haus-Scraper (Tier 2/3), Tier-1-Hosts und Ticketshops gesperrt (Cursor-Befund 2, Nachprüfung B).
  3. Startseite abrufen (robots.txt, ≥ 2 s Pause, Browser-User-Agent, Backoff bei 429), ohne Treffer bis zu zwei
     Unterseiten (Kontakt/Impressum/Social). Kein Playwright, **kein Abruf von instagram.com**.
  4. Instagram-Links mit eigenem Extraktor (Cursor-Befund 4, Nachprüfung C).
  5. Abgleich je Handle über Meta Business Discovery (scraper/orte/instagram_abgleich.py), Bewertung
     sicher / wahrscheinlich / prüfen (4.2), Gruppen gleicher Handles mit Empfehlung (F6).
  6. Bericht als JSON + Markdown. `--probe` schreibt nichts in die Datenbank.
  7. Nur `--schreiben` (Schritt 4): Kandidaten je Ort über `ort_instagram_kandidaten_setzen`
     (database/orte_instagram_2026-12-17.sql) nach `extras.instagram_kandidaten`. `orte.instagram` bleibt unberührt –
     bestätigt wird im Admin (F3). Bei abgebrochenem Meta-Abgleich wird nichts geschrieben.

Aufruf (GitHub-Workflow „Instagram-Handles“, Aufgabe „probe“ bzw. „schreiben“):
  python -X utf8 -m scraper.orte.instagram_handles --probe|--schreiben --bericht ausgabe [--grenze 20]
"""
from __future__ import annotations

import argparse
import json
import logging
import os
import re
import sys
import time
import unicodedata
from collections import Counter, defaultdict
from datetime import date
from pathlib import Path
from urllib.parse import urljoin, urlparse
from urllib.robotparser import RobotFileParser

import httpx

from scraper.orte import instagram_abgleich as abgleich
from scraper.utils.http_client import STANDARD_HEADERS, _backoff
from scraper.utils.ticket_link import ANBIETER

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
logger = logging.getLogger("instagram_handles")
logging.getLogger("httpx").setLevel(logging.WARNING)  # httpx protokolliert sonst jede URL

EIGENES_PROFIL = "dies.das.duesseldorf"
PAUSE = 2.0                 # Sekunden zwischen zwei Abrufen (CLAUDE.md, Scraping-Regeln)
# Business Discovery: Meta erlaubt grob 200 Abfragen je Stunde (Plan 4.2) – mit 20 s bleiben es höchstens 180, auch bei
# langen Läufen über alle Clubs, Spielstätten und Kneipen (18.12.2026)
META_PAUSE = 20.0
# Ortsarten für --typen (Auswahl ohne Handle, unabhängig von kommenden Events)
TYPEN_ERLAUBT = {"club", "spielstaette", "kneipe", "restaurant", "cafe", "imbiss"}
UNTERSEITEN_MAX = 2         # ohne Treffer auf der Startseite höchstens so viele Unterseiten
KANDIDATEN_MAX = 5          # je Ort (4.3)

# ── Hosts ─────────────────────────────────────────────────────────────────────────────────────────────────────────

# Feste Allowlist für die Domain-Ableitung aus events.quelle_url: Host → Haus-Scraper (Tier 2/3 in main.py QUELLEN).
# Erhoben am 17.12.2026 aus den kommenden Events; bewusst NICHT enthalten: Städtische/Dach-Hosts mit vielen Häusern
# (duesseldorf.de, stadt-ratingen.de, lvr.de, ihk.de), Betreiber/Veranstalter statt Haus (concertteam.de für den
# Ratinger Hof, aufinsviertel.de für Führungen) und Quellen, deren Links auf Aggregatoren zeigen (ra.co, stagedates).
ALLOWLIST: dict[str, str] = {
    "ampere-club.de": "Ampere",
    "aquazoo-duesseldorf.de": "Aquazoo Löbbecke Museum",
    "bilkerbunker.de": "Bilker Bunker",
    "boston-club.de": "Boston Club",
    "capitol-theater.de": "Capitol Theater Düsseldorf",
    "castello-duesseldorf.de": "d-live",
    "comedy-fuer-freunde.com": "Comedy für Freunde",
    "comedyclubduesseldorf.de": "Comedy Club Düsseldorf",
    "deg-eishockey.de": "DEG Eishockey Düsseldorf",
    "dhaus.de": "Düsseldorfer Schauspielhaus",
    "eko-haus.de": "EKŌ-Haus der Japanischen Kultur",
    "f95.de": "Fortuna Düsseldorf",
    "fft-duesseldorf.de": "FFT Düsseldorf",
    "filmmuseum-duesseldorf.de": "Filmmuseum Düsseldorf",
    "filmwerkstatt-duesseldorf.de": "Filmwerkstatt Düsseldorf",
    "g-h-h.de": "Gerhart Hauptmann Haus",
    "goethe-museum.de": "Goethe-Museum",
    "hdu.hhu.de": "Haus der Universität",
    "heinehaus.de": "Heine Haus Literaturhaus",
    "hetjensmuseum.de": "Hetjens-Museum",
    "inselhombroich.de": "Insel Hombroich",
    "jazz-schmiede.de": "Jazz-Schmiede Düsseldorf",
    "kabarett-flin.de": "KaBARett FLiN",
    "kasematten-duesseldorf.de": "Kasematten Düsseldorf",
    "kommoedchen.de": "Kom(m)ödchen Düsseldorf",
    "kunst-im-tunnel.de": "KIT – Kunst im Tunnel",
    "kunsthalle-duesseldorf.de": "Kunsthalle Düsseldorf",
    "kunstpalast.de": "Kunstpalast Düsseldorf",
    "kunstsammlung.de": "Kunstsammlung NRW (K20/K21)",
    "merkur-spiel-arena.de": "d-live",
    "messe-duesseldorf.de": "Messe Düsseldorf",
    "mitsubishi-electric-halle.de": "Mitsubishi Electric HALLE",
    "nachtresidenz.de": "Nachtresidenz",
    "nrw-forum.de": "NRW-Forum Düsseldorf",
    "oberschlesisches-landesmuseum.de": "Oberschlesisches Landesmuseum",
    "operamrhein.de": "Deutsche Oper am Rhein",
    "pitcher29.com": "Pitcher Rock HQ",
    "psd-bank-dome.de": "d-live",
    "rheinisches-landestheater.de": "Rheinisches Landestheater Neuss",
    "rheinterrasse.de": "d-live",
    "rsh-duesseldorf.de": "Robert Schumann Hochschule",
    "apollo-variete.com": "Roncalli's Apollo Varieté",
    "savoy-theater.de": "Savoy Theater",
    "schloss-benrath.de": "Schloss Benrath",
    "stadtstrand-duesseldorf.de": "Stadtstrand Düsseldorf",
    "stahlwerk.de": "Stahlwerk Düsseldorf",
    "startplatz.de": "STARTPLATZ Düsseldorf",
    "tanzhaus-nrw.de": "Tanzhaus NRW",
    "tas-neuss.de": "Theater am Schlachthof Neuss",
    "the-craftstudio.de": "The Craft Studio",
    "theater-museum.de": "Theatermuseum Düsseldorf",
    "theateranderkoe.de": "Theater an der Kö",
    "theaterluegallee.de": "Theater an der Luegallee",
    "tonhalle.de": "Tonhalle Düsseldorf",       # Quelle zeigt auf webshop.tonhalle.de (Shop-Vorsilbe fällt weg)
    "weltkunstzimmer.de": "Weltkunstzimmer",
    "zakk.de": "zakk",
}

# Hart gesperrt (Nachprüfung B) – SPERRE = Tier-1-Aggregatoren/APIs aus main.py QUELLEN ∪ alle Ticketanbieter aus
# scraper/utils/ticket_link.py ANBIETER ∪ SOZIAL_HOSTS; gilt für die Ableitung, für orte.webseite und als
# Weiterleitungsziel. DACH_HOSTS sperren zusätzlich NUR die Ableitung (gesperrt(…, dach=True)).
TIER1_HOSTS = {
    "allevents.in", "meetup.com", "prinz.de", "ra.co", "rausgegangen.de", "stagedates.com", "ticketmaster.de",
    "ticketmaster.com", "universe.com", "visitduesseldorf.de", "kulturportal-duesseldorf.de", "eventbrite.de",
    "eventbrite.com", "eventfinder.de", "meinestadt.de", "songkick.com", "bandsintown.com", "spontacts.de",
}
# Fehlt ein echter Haus-Host (z. B. kulturschlachthof.de, salonamateurs.de, philara.de), gibt es nur keine Ableitung
# → Handarbeit; nachtragen, sobald er in quelle_url vorkommt (Cursor-Prüfung Schritt 1, Befund 3).
# Dach-Hosts: viele Häuser auf einer Domain (Stadt, Kammer, Betreiber). Gesperrt nur für die ABLEITUNG aus quelle_url;
# eine eigene Unterseite in orte.webseite (z. B. duesseldorf.de/stadtbuechereien/…) ist erlaubt (Probe 17.12.2026).
DACH_HOSTS = {"bookingkit.com", "bookingkit.de", "duesseldorf.de", "stadt-ratingen.de", "neuss.de", "lvr.de", "ihk.de",
              "concertteam.de", "aufinsviertel.de"}
# Soziale Netzwerke und Allgemeines – nie Website eines Hauses, nie Ziel einer Weiterleitung (kein Instagram-Abruf)
SOZIAL_HOSTS = {"facebook.com", "fb.com", "fb.me", "instagram.com", "threads.net", "linktr.ee", "google.com", "goo.gl",
                "wikipedia.org"}
SPERRE = TIER1_HOSTS | set(ANBIETER) | SOZIAL_HOSTS

# Link-Dienste, die Häuser bei Instagram statt der eigenen Website eintragen (Schritt 0: Schauspielhaus → linktr.ee)
LINK_DIENSTE = {"linktr.ee", "linkin.bio", "beacons.ai", "lnk.bio", "bio.link", "campsite.bio", "later.com",
                "linkpop.com", "tap.bio", "solo.to", "msha.ke", "carrd.co", "allmylinks.com", "taplink.cc", "hoo.be"}

_SHOP_VORSILBE = re.compile(r"^(?:www|m|e?tickets?|karten|shop|webshop)\.")


def host_normal(url_oder_host: str | None) -> str:
    """Host ohne www./m./Shop-Vorsilbe, kleingeschrieben, ohne Port; leer bei Unsinn."""
    roh = (url_oder_host or "").strip().lower()
    if not roh:
        return ""
    host = urlparse(roh if "//" in roh else f"//{roh}").hostname or ""
    while _SHOP_VORSILBE.match(host) and host.count(".") > 1:
        host = _SHOP_VORSILBE.sub("", host, count=1)
    return host


def _in(host: str, menge: set[str]) -> bool:
    """Host oder eine seiner Oberdomains steht in der Menge (auch Subdomains wie tickets.eventim.de)."""
    teile = (host or "").split(".")
    return any(".".join(teile[i:]) in menge for i in range(len(teile) - 1))


def gesperrt(host: str, dach: bool = False) -> bool:
    """Sperrliste; mit dach=True zusätzlich die Dach-Hosts (nur für die Ableitung aus quelle_url)."""
    return _in(host, SPERRE) or (dach and _in(host, DACH_HOSTS))


def dach_host(url: str | None) -> bool:
    return _in(host_normal(url), DACH_HOSTS)


def gleiche_domain(a: str, b: str) -> bool:
    """Gleiche Domain, wenn die normalisierten Hosts gleich sind oder einer Subdomain des anderen ist."""
    a, b = host_normal(a), host_normal(b)
    return bool(a and b) and (a == b or a.endswith("." + b) or b.endswith("." + a))


def website_ableiten(quell_urls: list[str]) -> str | None:
    """Häufigster erlaubter Host aus den quelle_url der Events → https://<host>/ (nur über die ALLOWLIST)."""
    zaehler = Counter(h for h in (host_normal(u) for u in quell_urls) if h in ALLOWLIST and not gesperrt(h, dach=True))
    return f"https://{zaehler.most_common(1)[0][0]}/" if zaehler else None


# ── Extraktor (Befund 4, Nachprüfung C) ─────────────────────────────────────────────────────────────────────────────

INSTAGRAM_HOSTS = {"instagram.com", "www.instagram.com", "m.instagram.com"}
RESERVIERT = {
    "p", "reel", "reels", "explore", "stories", "tv", "accounts", "direct", "about", "legal", "developer", "web",
    "share", "s", "_n", "_u", "oauth", "challenge", "emails", "privacy", "terms", "press", "api", "static", "embed",
    "instagram", EIGENES_PROFIL,
}
# Konten von Baukästen, Plattformen und Diensten, die im Fußbereich von Websites stehen – nie ein Haus (Probe: @wix)
PLATTFORM_KONTEN = {
    "wix", "wixde", "squarespace", "wordpress", "wordpressdotcom", "jimdo", "shopify", "webflow", "godaddy", "ionos",
    "ionos.de", "strato", "strato_ag", "hostinger", "weebly", "canva", "mailchimp", "elementor", "divi", "elegantthemes",
    "cookiebot", "usercentrics", "eventbrite", "eventim.de", "eventim", "reservix", "ticketmaster", "ticketmasterde",
    "rausgegangen", "rausgegangen.de", "visitduesseldorf", "duesseldorftourismus", "linktree", "facebook", "meta",
    "google", "youtube", "tiktok", "spotify", "apple", "whatsapp", "threads", "x", "twitter",
    "framer", "webnode", "typo3", "bandcamp", "pinterest", "linkedin", "soundcloud", "vimeo",
    # Spielstätten-Lauf 18.12.: Vorlagen-Hersteller im Fußbereich (Avada)
    "themefusion", "themeforest", "envato",
}
RESERVIERT |= PLATTFORM_KONTEN
_INSTAGRAM_IM_TEXT = re.compile(r"(?:https?:)?//(?:www\.|m\.)?instagram\.com/[^\s\"'<>\\)]+", re.IGNORECASE)


def handle_aus_link(url: str | None) -> str | None:
    """Handle aus einem Instagram-Profil-Link; None für Beiträge, Weiterleitungen (l.instagram.com) und Fremdes."""
    roh = (url or "").strip()
    if roh.startswith("//"):
        roh = "https:" + roh
    try:
        teil = urlparse(roh)
    except ValueError:
        return None
    if (teil.hostname or "").lower() not in INSTAGRAM_HOSTS:
        return None
    segmente = [s for s in teil.path.split("/") if s]
    if segmente and segmente[0].lower() == "_u":
        segmente = segmente[1:]
    if not segmente:
        return None
    h = segmente[0].lower()
    if h in RESERVIERT:
        return None
    return abgleich.handle_normal(h)


def handles_aus_html(html: str, basis: str) -> list[str]:
    """Alle Instagram-Handles einer Seite, häufigste zuerst (bei Gleichstand in Reihenfolge des Auftretens)."""
    from bs4 import BeautifulSoup

    funde: list[str] = []
    try:
        suppe = BeautifulSoup(html, "html.parser")
    except Exception as fehler:
        logger.warning("HTML nicht lesbar (%s)", type(fehler).__name__)
        return []
    for a in suppe.find_all("a", href=True):
        h = handle_aus_link(urljoin(basis, a["href"]))
        if h:
            funde.append(h)
    # sameAs in JSON-LD (steht oft nur dort)
    for skript in suppe.find_all("script", type="application/ld+json"):
        for treffer in _INSTAGRAM_IM_TEXT.findall(skript.get_text() or ""):
            h = handle_aus_link(treffer)
            if h:
                funde.append(h)
    zaehler = Counter(funde)
    reihenfolge = list(dict.fromkeys(funde))
    return sorted(reihenfolge, key=lambda h: (-zaehler[h], reihenfolge.index(h)))


_UNTERSEITE = re.compile(r"kontakt|contact|impressum|imprint|social|ueber-uns|über uns|uber-uns|about|anfahrt|team",
                         re.IGNORECASE)


def unterseiten(html: str, basis: str) -> list[str]:
    """Bis zu UNTERSEITEN_MAX Links derselben Domain, deren Text oder Adresse nach Kontakt/Impressum/Social aussieht."""
    from bs4 import BeautifulSoup

    ziele: list[str] = []
    try:
        suppe = BeautifulSoup(html, "html.parser")
    except Exception:
        return []
    for a in suppe.find_all("a", href=True):
        url = urljoin(basis, a["href"]).split("#")[0]
        if not url.startswith("http") or not gleiche_domain(url, basis) or url.rstrip("/") == basis.rstrip("/"):
            continue
        if _UNTERSEITE.search(a.get_text(" ", strip=True) or "") or _UNTERSEITE.search(urlparse(url).path):
            if url not in ziele:
                ziele.append(url)
        if len(ziele) >= UNTERSEITEN_MAX:
            break
    return ziele


# ── Abruf der Websites ──────────────────────────────────────────────────────────────────────────────────────────────

WEITERLEITUNGEN_MAX = 5
WIEDERHOLBAR = ("ConnectError", "RemoteProtocolError", "ReadTimeout", "ConnectTimeout", "ReadError", "PoolTimeout")


def weiterleitung_verboten(host: str) -> bool:
    """Ziele, denen der Abrufer nie folgt: Instagram/Facebook (kein Abruf von Instagram, Plan 3) und Gesperrtes."""
    h = (host or "").lower()
    return _in(h, SOZIAL_HOSTS) or gesperrt(host_normal(h))


class Abrufer:
    """HTTP mit robots.txt, Pause und Backoff; merkt sich Seiten (mehrere Orte teilen oft eine Website).

    Weiterleitungen folgt er selbst, Schritt für Schritt (Cursor-Prüfung Schritt 1, Befund 1): Zeigt eine auf
    Instagram/Facebook oder einen gesperrten Host, wird das Ziel **nicht** abgerufen. Jeder Schritt hält Pause und
    robots.txt des Ziel-Hosts ein.
    """

    def __init__(self, pause: float = PAUSE):
        self.pause = pause
        self.client = httpx.Client(headers=STANDARD_HEADERS, timeout=20, follow_redirects=False)
        self.robots: dict[str, RobotFileParser | None] = {}
        self.seiten: dict[str, tuple[str | None, str]] = {}
        self.endadressen: dict[str, str] = {}
        self.letzter = 0.0
        self.abrufe = 0

    def _warten(self) -> None:
        rest = self.pause - (time.monotonic() - self.letzter)
        if rest > 0:
            time.sleep(rest)
        self.letzter = time.monotonic()

    def _get(self, url: str) -> httpx.Response:
        """Ein GET mit Pause davor; der Zeitstempel gilt ab dem Ende des Abrufs (Befund 2)."""
        self._warten()
        try:
            return self.client.get(url)
        finally:
            self.abrufe += 1
            self.letzter = time.monotonic()

    def erlaubt(self, url: str) -> bool:
        teil = urlparse(url)
        basis = f"{teil.scheme}://{teil.netloc}"
        if basis not in self.robots:
            rp = RobotFileParser()
            try:
                antwort = self._get(basis + "/robots.txt")  # ohne Weiterleitung; nicht 200 = keine Regeln
                rp.parse(antwort.text.splitlines() if antwort.status_code == 200 else [])
            except httpx.HTTPError:
                rp.parse([])  # nicht lesbar → erlaubt (wie scraper/orte/ortsbilder.py)
            self.robots[basis] = rp
        rp = self.robots[basis]
        return rp is None or rp.can_fetch(STANDARD_HEADERS["User-Agent"], url)

    def holen(self, url: str) -> tuple[str | None, str]:
        """(HTML oder None, Hinweis). Hinweis: ok, robots, http <code>, fehler <typ>."""
        if url in self.seiten:
            return self.seiten[url]
        if not self.erlaubt(url):
            ergebnis: tuple[str | None, str] = (None, "robots")
        else:
            ergebnis = self._abrufen(url)
        self.seiten[url] = ergebnis
        return ergebnis

    def _abrufen(self, url: str) -> tuple[str | None, str]:
        """Ein Abruf mit einer Wiederholung bei Verbindungsfehlern (Probe: Savoy brach einmal ab, lokal erreichbar)."""
        ergebnis = self._abrufen_einmal(url)
        if ergebnis[1].startswith("fehler ") and any(t in ergebnis[1] for t in WIEDERHOLBAR):
            logger.info("Wiederholung nach %s: %s", ergebnis[1], host_normal(url))
            ergebnis = self._abrufen_einmal(url)
        return ergebnis

    def _abrufen_einmal(self, url: str) -> tuple[str | None, str]:
        try:
            ziel = url
            for _ in range(WEITERLEITUNGEN_MAX + 1):
                antwort = self._get(ziel)
                for versuch in range(3):
                    if antwort.status_code != 429:
                        break
                    time.sleep(_backoff(antwort.headers.get("Retry-After"), versuch))
                    antwort = self._get(ziel)
                if antwort.status_code not in (301, 302, 303, 307, 308):
                    break
                weiter = urljoin(ziel, antwort.headers.get("location", ""))
                host = urlparse(weiter).hostname or ""
                if not weiter.startswith("http") or weiter == ziel:
                    return None, "weiterleitung ungültig"
                if weiterleitung_verboten(host):
                    # Leitet die Website auf ein Instagram-Profil weiter, steht das Handle schon in der Adresse – sie wird
                    # nicht abgerufen (Clubs-Lauf 18.12.: Knight Club)
                    profil = handle_aus_link(weiter)
                    if profil:
                        return None, f"weiterleitung instagram:{profil}"
                    return None, f"weiterleitung {host_normal(host)}"
                if not self.erlaubt(weiter):
                    return None, "robots"
                ziel = weiter
            else:
                return None, "zu viele weiterleitungen"
            self.endadressen[url] = ziel
            if antwort.status_code != 200:
                return None, f"http {antwort.status_code}"
            if "html" not in antwort.headers.get("content-type", "html"):
                return None, "kein html"
            return antwort.text, "ok"
        except httpx.HTTPError as fehler:
            return None, f"fehler {type(fehler).__name__}"


def elternseiten(url: str, tiefe: int = 2) -> list[str]:
    """Übergeordnete Pfade (ohne die Startseite der Domain): /a/b/c → /a/b, /a. Für Seiten auf Dach-Hosts."""
    teil = urlparse(url)
    segmente = [x for x in teil.path.split("/") if x]
    aus = []
    for n in range(len(segmente) - 1, 0, -1):
        aus.append(f"{teil.scheme}://{teil.netloc}/{'/'.join(segmente[:n])}")
        if len(aus) >= tiefe:
            break
    return aus


def website_durchsuchen(abrufer, website: str) -> tuple[list[str], list[str], str]:
    """(Handles, besuchte Seiten, Hinweis der Startseite). Unterseiten nur ohne Treffer auf der Startseite.

    Auf Dach-Hosts (z. B. duesseldorf.de) keine Kontakt-/Impressumsseiten – die gehören der Stadt –, sondern die
    übergeordneten Pfade des Hauses (Stadtbücherei Bilk → /stadtbuechereien), passend zu F6 (übergeordnetes Konto).
    """
    html, hinweis = abrufer.holen(website)
    if html is None:
        return [], [website], hinweis
    basis = getattr(abrufer, "endadressen", {}).get(website, website)  # relative Links gegen die Adresse nach Weiterleitung
    handles = handles_aus_html(html, basis)
    besucht = [website]
    if not handles:
        for unter in (elternseiten(basis) if dach_host(basis) else unterseiten(html, basis)):
            u_html, _ = abrufer.holen(unter)
            besucht.append(unter)
            if u_html:
                handles = handles_aus_html(u_html, getattr(abrufer, "endadressen", {}).get(unter, unter))
                if handles:
                    break
    return handles, besucht, hinweis


# ── Bewertung (4.2) ─────────────────────────────────────────────────────────────────────────────────────────────────

_FUELL = {"duesseldorf", "dusseldorf", "neuss", "ratingen", "der", "die", "das", "und", "the", "and", "im", "am", "an",
          "in", "von", "zum", "zur", "haus", "club", "bar", "theater", "museum", "halle", "saal", "buehne", "foyer",
          "studio", "raum", "nrw", "e.v", "ev", "gmbh"}


def _woerter(text: str | None) -> list[str]:
    t = (text or "").lower()
    for alt, neu in (("ä", "ae"), ("ö", "oe"), ("ü", "ue"), ("ß", "ss")):
        t = t.replace(alt, neu)
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode()
    return [re.sub(r"[^a-z0-9]", "", w) for w in re.split(r"[\s\-–/|,]+", t)]


def name_passt(ort_name: str, konto: dict) -> bool:
    """Ein unterscheidendes Wort des Ortsnamens (≥ 3 Zeichen) steckt im Handle oder im Kontonamen."""
    woerter = [w for w in _woerter(ort_name) if len(w) >= 3 and w not in _FUELL]
    if not woerter:
        return True  # Name besteht nur aus Füllwörtern – nicht dagegen werten
    ziel = re.sub(r"[^a-z0-9]", "", konto.get("handle", "")) + " " + " ".join(_woerter(konto.get("name")))
    ziel_ohne = ziel.replace(" ", "")
    return any(w in ziel_ohne for w in woerter)


def bewerten(ort_name: str, website: str | None, konto: dict, mehrere: bool) -> tuple[str, str]:
    """(bewertung, grund) für einen Kandidaten mit Abgleich-Ergebnis `konto` (instagram_abgleich.abfragen)."""
    if not konto.get("ok"):
        art = konto.get("art") or "unbekannt"
        return "prüfen", {"nicht_gefunden": "Konto nicht gefunden (privat, gelöscht oder kein Business-Konto)"}.get(
            art, f"Abgleich nicht möglich ({art})")
    ig_host = host_normal(konto.get("website"))
    if ig_host and website and gleiche_domain(ig_host, website):
        if not dach_host(website):
            return "sicher", "Website bei Instagram = Website des Hauses"
        # Dach-Host: Domain allein sagt nichts (jedes Konto der Stadt hätte sie) – der Pfad der Instagram-Website muss
        # ein nicht leerer Anfang des Pfads der Haus-Seite sein (/stadtbuechereien passt zu /stadtbuechereien/standorte/bilk,
        # /stadtbuechereien/foo oder / nicht; Cursor-Prüfung Verbesserungen, Befund 2)
        def pfad(u: str) -> list[str]:
            return [x for x in urlparse(u if "//" in u else "//" + u).path.lower().split("/") if x]
        ig_pfad, haus_pfad = pfad(konto.get("website") or ""), pfad(website)
        if ig_pfad and haus_pfad[:len(ig_pfad)] == ig_pfad:
            return "sicher", "Website bei Instagram = Seite des Hauses auf dem Dach-Host"
    if mehrere:
        return "prüfen", "mehrere Konten auf der Website"
    if not name_passt(ort_name, konto):
        return "prüfen", "Name passt nicht zum Haus"
    if not ig_host or ig_host in LINK_DIENSTE or any(ig_host.endswith("." + d) for d in LINK_DIENSTE):
        return "wahrscheinlich", "Link auf der eigenen Website, bei Instagram keine eigene Website eingetragen"
    return "wahrscheinlich", f"Link auf der eigenen Website, bei Instagram andere Website ({ig_host})"


def kandidaten_bewerten(ort_name: str, website: str | None, handles: list[str], konten: dict[str, dict],
                        quelle: str, heute: str) -> list[dict]:
    """Kandidatenliste für einen Ort (höchstens KANDIDATEN_MAX), „sicher“ zuerst."""
    liste = []
    # Ist genau ein Kandidat „sicher“, sind die übrigen nur Beiwerk: dann zählen sie nicht als „mehrere“
    sicher = [h for h in handles if bewerten(ort_name, website, konten.get(h, {}), False)[0] == "sicher"]
    mehrere = len(handles) > 1 and len(sicher) != 1
    for h in handles[:KANDIDATEN_MAX]:
        konto = konten.get(h, {"ok": False, "art": "nicht_abgefragt"})
        if len(sicher) == 1 and h not in sicher:
            bewertung, grund = "prüfen", "weiteres Konto auf der Website (ein anderes ist sicher)"
        else:
            bewertung, grund = bewerten(ort_name, website, konto, mehrere)
        liste.append({
            "handle": h, "quelle": quelle, "bewertung": bewertung, "grund": grund,
            "name": konto.get("name"), "website": konto.get("website"), "follower": konto.get("follower"),
            "name_passt": name_passt(ort_name, {"handle": h, "name": konto.get("name")}),
            "datum": heute,
        })
    # Innerhalb einer Stufe: passender Name zuerst, dann mehr Follower (z. B. Oper vor Junger Oper und Ballett)
    rang = {"sicher": 0, "wahrscheinlich": 1, "prüfen": 2}
    return sorted(liste, key=lambda k: (rang[k["bewertung"]], not k["name_passt"], -(k.get("follower") or 0)))


def gruppen(ergebnisse: list[dict]) -> list[dict]:
    """F6: Orte mit gleichem Handle als Gruppe; Empfehlung eigenes Konto (Mehrheit hat eines) oder übergeordnetes."""
    je_handle: dict[str, list[dict]] = defaultdict(list)
    for e in ergebnisse:
        for k in e["kandidaten"]:
            je_handle[k["handle"]].append(e)
    zaehl = {h: len(o) for h, o in je_handle.items()}
    aus = []
    for h, orte in sorted(je_handle.items(), key=lambda x: -len(x[1])):
        if len(orte) < 2:
            continue
        # eigenes Konto = ein Kandidat, den nur dieser Ort hat
        eigene = {o["name"]: [k["handle"] for k in o["kandidaten"] if zaehl[k["handle"]] == 1] for o in orte}
        mit = sum(1 for v in eigene.values() if v)
        aus.append({
            "handle": h, "orte": [o["name"] for o in orte], "mit_eigenem_konto": mit,
            "empfehlung": "eigene Konten" if mit * 2 > len(orte) else "übergeordnetes Konto",
            "eigene": {n: v for n, v in eigene.items() if v},
        })
    return aus


# ── Daten ───────────────────────────────────────────────────────────────────────────────────────────────────────────

class Datenbank:
    """PostgREST mit Service-Key: lesen; schreiben nur über ort_instagram_kandidaten_setzen (Schritt 4)."""

    def __init__(self, url: str, key: str):
        self.url = url.rstrip("/")
        self.client = httpx.Client(timeout=60, headers={"apikey": key, "Authorization": f"Bearer {key}"})

    def alle(self, tabelle: str, params: dict) -> list[dict]:
        aus, start = [], 0
        while True:
            antwort = self.client.get(f"{self.url}/rest/v1/{tabelle}", params=params,
                                      headers={"Range": f"{start}-{start + 999}"})
            antwort.raise_for_status()
            teil = antwort.json()
            aus += teil
            if len(teil) < 1000:
                return aus
            start += 1000

    def kandidaten_setzen(self, ort_id: str, kandidaten: list[dict]) -> str:
        """Kandidaten eines Orts nach extras.instagram_kandidaten (database/orte_instagram_2026-12-17.sql): Die Funktion
        prüft jedes Feld, lässt verworfene Handles weg und schreibt nichts, wenn orte.instagram schon gesetzt ist."""
        antwort = self.client.post(f"{self.url}/rest/v1/rpc/ort_instagram_kandidaten_setzen",
                                   json={"p_id": ort_id, "p_kandidaten": kandidaten})
        antwort.raise_for_status()
        return str(antwort.json())


def orte_welle1(db: Datenbank, heute: str) -> list[dict]:
    """Orte mit kommenden Events (F1 Welle 1), absteigend nach Zahl; mit quell_urls für die Ableitung."""
    events = db.alle("events", {"select": "ort_id,quelle_url", "datum": f"gte.{heute}", "ort_id": "not.is.null"})
    zahl = Counter(e["ort_id"] for e in events)
    urls: dict[str, list[str]] = defaultdict(list)
    for e in events:
        if e.get("quelle_url"):
            urls[e["ort_id"]].append(e["quelle_url"])
    orte = []
    ids = list(zahl)
    for i in range(0, len(ids), 100):
        orte += db.alle("orte", {"select": "id,name,typ,webseite,instagram,verworfen:extras->instagram_verworfen", "id": f"in.({','.join(ids[i:i + 100])})"})
    for o in orte:
        o["events"] = zahl[o["id"]]
        o["quell_urls"] = urls[o["id"]]
    return sorted(orte, key=lambda o: (-o["events"], o["name"]))


def orte_ohne_handle(db: Datenbank, heute: str, typen: set[str]) -> list[dict]:
    """Aktive Orte der gewählten Arten ohne Handle (Wunsch des Auftraggebers 18.12.2026: alle Clubs, Spielstätten und
    Kneipen/Bars). Kommende Events nur für Reihenfolge und Ableitung der Website."""
    orte = db.alle("orte", {
        "select": "id,name,typ,webseite,instagram,verworfen:extras->instagram_verworfen",
        "typ": f"in.({','.join(sorted(typen))})", "aktiv": "eq.true", "or": "(instagram.is.null,instagram.eq.)",
    })
    zahl: Counter = Counter()
    urls: dict[str, list[str]] = defaultdict(list)
    ids = [o["id"] for o in orte]
    for i in range(0, len(ids), 100):
        for e in db.alle("events", {"select": "ort_id,quelle_url", "datum": f"gte.{heute}",
                                    "ort_id": f"in.({','.join(ids[i:i + 100])})"}):
            zahl[e["ort_id"]] += 1
            if e.get("quelle_url"):
                urls[e["ort_id"]].append(e["quelle_url"])
    for o in orte:
        o["events"] = zahl[o["id"]]
        o["quell_urls"] = urls[o["id"]]
    return sorted(orte, key=lambda o: (-o["events"], o["typ"], o["name"]))


# ── Lauf ────────────────────────────────────────────────────────────────────────────────────────────────────────────

def website_waehlen(ort: dict) -> tuple[str | None, str]:
    """(Website, Herkunft): orte.webseite (wenn nicht gesperrt), sonst Ableitung über die ALLOWLIST."""
    eigene = (ort.get("webseite") or "").strip()
    if eigene:
        if not eigene.startswith("http"):
            eigene = "https://" + eigene
        if gesperrt(host_normal(eigene)):
            abgeleitet = website_ableiten(ort.get("quell_urls", []))
            return (abgeleitet, "abgeleitet (webseite gesperrt)") if abgeleitet else (None, "webseite gesperrt")
        return eigene, "webseite"
    abgeleitet = website_ableiten(ort.get("quell_urls", []))
    return (abgeleitet, "abgeleitet") if abgeleitet else (None, "keine Website")


def lauf(orte: list[dict], abrufer, meta_abfrage, heute: str) -> dict:
    """Sammeln + Abgleich für alle Orte. meta_abfrage(handle) → Ergebnis wie instagram_abgleich.abfragen."""
    ergebnisse, konten = [], {}
    abbruch_meta = None
    for nr, ort in enumerate(orte, 1):
        # Schon bestätigt (F3): nicht erneut suchen – Nachprüfen vorhandener Handles erst mit 4.5
        if (ort.get("instagram") or "").strip():
            ergebnisse.append({
                "id": ort["id"], "name": ort["name"], "typ": ort.get("typ"), "events": ort.get("events", 0),
                "website": None, "herkunft": "–", "hinweis": "Handle schon gesetzt", "besucht": [],
                "instagram_bisher": ort["instagram"], "kandidaten": [],
            })
            continue
        # Ist die eingetragene Website selbst ein Instagram-Profil (oft bei Bars), ist das der Kandidat – ohne Abruf
        profil_grund = None
        direkt = handle_aus_link(ort.get("webseite"))
        if direkt:
            website, herkunft = None, "webseite ist Instagram"
            handles, besucht, hinweis = [direkt], [], "Website ist Instagram-Profil"
            profil_grund = "Website des Orts ist dieses Instagram-Profil"
        else:
            website, herkunft = website_waehlen(ort)
            handles, besucht, hinweis = ([], [], herkunft) if not website else website_durchsuchen(abrufer, website)
            if not handles and hinweis.startswith("weiterleitung instagram:"):
                handles, hinweis = [hinweis.split(":", 1)[1]], "Website leitet auf Instagram-Profil"
                profil_grund = "Website des Orts leitet auf dieses Instagram-Profil"
        # Liegt die eigene Seite auf einem Dach-Host und steht dort nichts, die eigene Domain aus den Haus-Scrapern
        # versuchen (Probe 17.12.: Theatermuseum/Filmmuseum – duesseldorf.de/… ohne Link, theater-museum.de mit Link)
        if not handles and website and herkunft == "webseite" and dach_host(website):
            abgeleitet = website_ableiten(ort.get("quell_urls", []))
            if abgeleitet:
                h2, b2, hinweis2 = website_durchsuchen(abrufer, abgeleitet)
                besucht += b2
                if h2:
                    handles, website, herkunft, hinweis = h2, abgeleitet, "abgeleitet (Dach-Seite ohne Treffer)", hinweis2
        # Im Admin verworfene Handles kommen nicht wieder (und kosten keine Meta-Abfrage)
        verworfen = set(ort.get("verworfen") or []) if isinstance(ort.get("verworfen"), list) else set()
        handles = [h for h in handles if h not in verworfen]
        for h in handles[:KANDIDATEN_MAX]:
            if h in konten or abbruch_meta:
                continue
            konten[h] = meta_abfrage(h)
            if konten[h].get("art") in ("token", "limit"):
                abbruch_meta = konten[h]["art"]
                logger.warning("Meta-Abgleich abgebrochen (%s) – weitere Kandidaten bleiben ungeprüft", abbruch_meta)
        quelle = besucht[-1] if besucht else None
        kandidaten = kandidaten_bewerten(ort["name"], website, handles, konten, quelle, heute)
        if profil_grund:
            # Das Haus nennt das Profil selbst als Website: sicher, sofern Meta das Konto findet
            for k in kandidaten:
                if konten.get(k["handle"], {}).get("ok"):
                    k["bewertung"], k["grund"] = "sicher", profil_grund
        ergebnisse.append({
            "id": ort["id"], "name": ort["name"], "typ": ort.get("typ"), "events": ort.get("events", 0),
            "website": website, "herkunft": herkunft, "hinweis": hinweis, "besucht": besucht,
            "instagram_bisher": ort.get("instagram"), "kandidaten": kandidaten,
        })
        logger.info("%3d/%d %-40s %s → %s", nr, len(orte), ort["name"][:40], hinweis,
                    ", ".join(f"@{k['handle']} ({k['bewertung']})" for k in kandidaten) or "–")
    return {"datum": heute, "orte": ergebnisse, "gruppen": gruppen(ergebnisse), "meta_abbruch": abbruch_meta,
            "abrufe": getattr(abrufer, "abrufe", None), "meta_abfragen": len(konten)}


def markdown(bericht: dict) -> str:
    """Bericht für die Job-Zusammenfassung (nur öffentliche Daten: Häuser, Handles, Kontonamen, Follower)."""
    orte = bericht["orte"]
    stufe = Counter((o["kandidaten"][0]["bewertung"] if o["kandidaten"] else "keiner") for o in orte)
    zeilen = [
        (f"## Instagram-Handles – Schreiblauf {bericht['datum']}" if "geschrieben" in bericht
         else f"## Instagram-Handles – Probe {bericht['datum']} (nichts geschrieben)"), "",
        f"{len(orte)} Orte · bester Kandidat: sicher {stufe['sicher']} · wahrscheinlich {stufe['wahrscheinlich']} · "
        f"prüfen {stufe['prüfen']} · keiner {stufe['keiner']} · Website-Abrufe {bericht.get('abrufe')} · "
        f"Meta-Abfragen {bericht.get('meta_abfragen')}",
    ]
    if "geschrieben" in bericht:
        g = bericht["geschrieben"]
        if g.get("abgebrochen"):
            zeilen.append(f"\n**Nichts geschrieben:** Meta-Abgleich abgebrochen ({g['abgebrochen']}).")
        else:
            zeilen.append(f"\nIn die Datenbank (extras.instagram_kandidaten): gesetzt {g.get('gesetzt', 0)} · alle verworfen "
                          f"{g.get('leer', 0)} · Handle schon gesetzt {g.get('hat_instagram', 0)} · Fehler {g.get('fehler', 0)}. "
                          "Bestätigen im Admin: Orte → Filter „Instagram prüfen“.")
            if g.get("fehler_orte"):
                # Cursor Schritt 4, Befund 2: welche Orte den alten Stand behalten haben
                zeilen.append("Nicht gespeichert (alter Stand bleibt): " + ", ".join(g["fehler_orte"]).replace("|", "/"))
    if bericht.get("meta_abbruch"):
        zeilen.append(f"\n**Meta-Abgleich abgebrochen ({bericht['meta_abbruch']})** – spätere Kandidaten ungeprüft.")
    zeilen += ["", "⚠ = Kontoname passt nicht zum Haus – vor dem Übernehmen genau ansehen.", "",
               "| Ort | Events | Website | Kandidaten |", "|---|---|---|---|"]
    for o in orte:
        # ⚠ = Name des Kontos passt nicht zum Haus (z. B. Künstler-Widget auf der Seite; Befund 4) – genau hinsehen
        k = "<br>".join(f"{'' if x.get('name_passt', True) else '⚠ '}@{x['handle']} – {x['bewertung']} "
                        f"({x['grund']}; {x.get('follower') or '?'} Follower)"
                        for x in o["kandidaten"]) or f"– ({o['hinweis']})"
        site = host_normal(o["website"]) if o["website"] else "–"
        zeilen.append(f"| {o['name'].replace('|', '/')} | {o['events']} | {site} ({o['herkunft']}) | {k} |")
    if bericht["gruppen"]:
        zeilen += ["", "### Gruppen (ein Konto bei mehreren Orten, F6)", "",
                   "| Handle | Orte | mit eigenem Konto | Empfehlung |", "|---|---|---|---|"]
        for g in bericht["gruppen"]:
            zeilen.append(f"| @{g['handle']} | {', '.join(g['orte']).replace('|', '/')} | "
                          f"{g['mit_eigenem_konto']} von {len(g['orte'])} | {g['empfehlung']} |")
    return "\n".join(zeilen) + "\n"


def schreiben(db, bericht: dict) -> dict:
    """Schritt 4: Kandidaten je Ort über ort_instagram_kandidaten_setzen speichern (orte.instagram bleibt unberührt, F3).
    Orte ohne Kandidaten werden nicht angefasst (frühere Kandidaten bleiben). Je Kandidat kommt der Gruppen-Hinweis
    (F6) dazu: bei wie vielen Orten das Konto steht und die Empfehlung. Rückgabe: Zählung je Ergebnis der Funktion
    (gesetzt/leer/hat_instagram/ort_fehlt), „fehler“ und die Namen der Orte mit Fehler (alter Stand bleibt dort)."""
    je_gruppe = {g["handle"]: g for g in bericht.get("gruppen", [])}
    stand: Counter = Counter()
    fehler_orte: list[str] = []
    for o in bericht["orte"]:
        if not o["kandidaten"]:
            continue
        liste = []
        for k in o["kandidaten"]:
            g = je_gruppe.get(k["handle"])
            liste.append({**k, **({"gruppe_orte": len(g["orte"]), "gruppe_empfehlung": g["empfehlung"]} if g else {})})
        try:
            stand[db.kandidaten_setzen(o["id"], liste)] += 1
        except httpx.HTTPError as fehler:
            stand["fehler"] += 1
            fehler_orte.append(o["name"][:60])
            logger.warning("Kandidaten für %s nicht gespeichert (%s)", o["name"][:40], type(fehler).__name__)
    return {**stand, **({"fehler_orte": fehler_orte} if fehler_orte else {})}


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Instagram-Handles der Häuser sammeln, bewerten und als Kandidaten speichern")
    art = p.add_mutually_exclusive_group(required=True)
    art.add_argument("--probe", action="store_true", help="sammeln + abgleichen, nichts schreiben")
    art.add_argument("--schreiben", action="store_true",
                     help="wie --probe, dann Kandidaten nach extras.instagram_kandidaten (Bestätigung im Admin)")
    p.add_argument("--bericht", default="ausgabe", help="Ordner für bericht.json und bericht.md")
    p.add_argument("--grenze", type=int, default=0, help="nur die ersten N Orte (0 = alle der Auswahl)")
    p.add_argument("--typen", default="",
                   help="statt Welle 1 (Orte mit kommenden Events): aktive Orte dieser Arten ohne Handle, z. B. "
                        "club,spielstaette,kneipe")
    a = p.parse_args(argv)
    typen = {t.strip() for t in a.typen.split(",") if t.strip()}
    if typen - TYPEN_ERLAUBT:
        p.error(f"Unbekannte Ortsart: {', '.join(sorted(typen - TYPEN_ERLAUBT))} (erlaubt: {', '.join(sorted(TYPEN_ERLAUBT))})")

    sb_url, sb_key = (os.environ.get("SUPABASE_URL") or "").rstrip("/"), os.environ.get("SUPABASE_SERVICE_KEY") or ""
    werte = abgleich.token_laden()
    if not (sb_url.startswith("https://") and sb_key):
        print("✗ SUPABASE_URL oder SUPABASE_SERVICE_KEY fehlt.")
        return 1
    if not (werte["META_TOKEN"] and werte["META_IG_ID"]):
        print("✗ META_TOKEN oder META_IG_ID fehlt.")
        return 1

    heute = date.today().isoformat()
    db = Datenbank(sb_url, sb_key)
    try:
        orte = orte_ohne_handle(db, heute, typen) if typen else orte_welle1(db, heute)
    except httpx.HTTPError as fehler:
        print(f"✗ Datenbank nicht lesbar ({type(fehler).__name__})")
        return 1
    if a.grenze > 0:
        orte = orte[:a.grenze]
    logger.info("%d Orte (%s)", len(orte), f"ohne Handle: {', '.join(sorted(typen))}" if typen
                else "Welle 1, nach Zahl kommender Events")

    meta = abgleich.Meta(werte["META_TOKEN"])
    letzte = [0.0]

    def meta_abfrage(handle: str) -> dict:
        rest = META_PAUSE - (time.monotonic() - letzte[0])
        if rest > 0:
            time.sleep(rest)
        letzte[0] = time.monotonic()
        return abgleich.abfragen(meta, werte["META_IG_ID"], handle)

    bericht = lauf(orte, Abrufer(), meta_abfrage, heute)
    ergebnis = 0
    if a.schreiben:
        if bericht["meta_abbruch"]:
            # Ohne vollständigen Abgleich wären spätere Kandidaten ungeprüft – lieber gar nichts schreiben
            logger.error("Meta-Abgleich abgebrochen (%s) – nichts geschrieben", bericht["meta_abbruch"])
            bericht["geschrieben"] = {"abgebrochen": bericht["meta_abbruch"]}  # Titel „Schreiblauf“ (Cursor 4, Befund 1)
            ergebnis = 1
        else:
            bericht["geschrieben"] = schreiben(db, bericht)
            logger.info("Geschrieben: %s", bericht["geschrieben"])
            ergebnis = 1 if bericht["geschrieben"].get("fehler") else 0
    ordner = Path(a.bericht)
    ordner.mkdir(parents=True, exist_ok=True)
    (ordner / "bericht.json").write_text(json.dumps(bericht, ensure_ascii=False, indent=1), encoding="utf-8")
    text = markdown(bericht)
    (ordner / "bericht.md").write_text(text, encoding="utf-8")
    abgleich.zusammenfassung([text])
    print(text.splitlines()[2])
    return ergebnis


if __name__ == "__main__":
    sys.exit(main())
