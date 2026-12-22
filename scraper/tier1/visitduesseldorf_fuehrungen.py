"""
visitduesseldorf_fuehrungen.py – DiesDasDüsseldorf
Öffentliche Stadtführungen von Visit Düsseldorf (Altstadt-Führung, Kurzführungen, Nachtwächter,
Opernhaus-, Kirchen- und Bunkerführungen, Themen- und Krimitouren …).

Hintergrund (Stand 2026-11):
  Die Übersicht „Öffentliche Touren“ ist ein JavaScript-Widget (Toubiz). Jede Event-Seite
  (/event/<slug>) enthält aber serverseitig das komplette Event als JSON im Attribut
  data-tb-detail-event – inklusive aller Termine (datesCache), Kategorie, Preis, Treffpunkt
  und Bild. Der bestehende Scraper visitduesseldorf.py liest den allgemeinen Kalender und
  erwischt Führungen kaum.

Ablauf:
  1. sitemap.xml lesen (881 /event/-Seiten mit lastmod)
  2. Kandidaten über den Slug vorfiltern (fuehrung, rundgang, tour, nachtwaechter …)
  3. Nur Seiten neu laden, deren lastmod sich seit dem letzten Lauf geändert hat – jede Seite
     ist ca. 1,8 MB groß. Zwischenspeicher: data/visitduesseldorf/fuehrungen.json (nicht im Git)
  4. Übernommen wird, was Toubiz als „Führung“ einordnet; Museumsführungen nicht
     (die liefern die Museums-Scraper, sonst entstünden Duplikate), Konzert-„Tours“ ebenfalls nicht.

robots.txt: /event/ und /sitemap.xml sind erlaubt (gesperrt sind nur /duesseldorf/offer, Warenkorb, /neos/).
Erstellt: 2026-11-05
"""
import asyncio
import html
import json
import logging
import re
from datetime import date
from pathlib import Path
from typing import Optional

import httpx

from config import vorschau_ende
from scraper.utils.http_client import STANDARD_HEADERS

logger = logging.getLogger(__name__)

QUELLE_NAME = "VisitDüsseldorf"
BASE_URL = "https://www.visitduesseldorf.de"
SITEMAP_URL = f"{BASE_URL}/sitemap.xml"
KATEGORIE = "stadtfuehrung"
WARTEZEIT = 2.0
CACHE_DATEI = Path(__file__).resolve().parents[2] / "data" / "visitduesseldorf" / "fuehrungen.json"

# Vorfilter über den Slug (die eigentliche Entscheidung trifft die Toubiz-Kategorie)
KANDIDAT_MUSTER = re.compile(
    r"f(ue|ü)hrung|rundgang|rundfahrt|spaziergang|nachtw(ae|ä)chter|stadtrallye|tour|krimi|true-crime", re.I
)
# Toubiz-Kategorien, die als Stadtführung zählen bzw. ausgeschlossen werden
FUEHRUNG_KATEGORIEN = {"führung", "stadtführung", "stadtrundgang", "stadtrundfahrt", "rundfahrt", "themenführung"}
AUSSCHLUSS_KATEGORIEN = {"museumsführung", "konzert"}

# Selbstgeführte Smartphone-Rallyes stehen täglich im Kalender, sind aber keine Führung.
# Führungen DURCH ein Museum/eine Ausstellung gehören zu kultur (liefern die Museums-Scraper) –
# ein Museum als Wegpunkt („Rundgang vom Museum zum Rhein“) bleibt eine Stadtführung.
# „Führung/Rundgang im|ins|in der|durch das … Museum/Ausstellung“ mit höchstens drei Wörtern dazwischen –
# so bleibt „Führung im Park und später ins Museum“ eine Stadtführung.
_IN_MUSEUM = (
    r"(?:f(?:ü|ue)hrung|rundgang)\s+(?:im|ins|in\s+(?:der|dem|das)|durch\s+(?:das|die|den))\s"
    r"(?:[^\s,:]+\s){0,3}?[^\s,:]*(?:museum|ausstellung)"
)
AUSSCHLUSS_TITEL = re.compile(
    r"rallye|escape"
    r"|museumsf(?:ü|ue)hrung|ausstellungsf(?:ü|ue)hrung|kurator(?:\*?innen|en)?f(?:ü|ue)hrung"
    rf"|{_IN_MUSEUM}",
    re.I,
)

# Wörter nach „Am/Im/Zum …“, die keine Straße sind („Im Jahr 2024“, „Im Anschluss 3 …“, „Am Sonntag 5 …“)
_KEINE_STRASSE = (
    r"Jahr|Jahre|Anschluss|Anschluß|Rahmen|Laufe|Moment|Vorfeld|Sommer|Winter|Frühling|Herbst"
    r"|Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag|Wochenende"
    r"|Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember"
)
# Straße + Hausnummer (1–3 Ziffern), danach optional „, 40213 Düsseldorf“. Ortsteil nur mit Bindestrich
# oder als „Bad …“, damit kein folgendes Wort wie „Treffpunkt“ als Ort gilt. Straßenformen:
#   „Am Marktplatz 12“, „Zum Goldenen Ring 1“ (Präfix + ein/zwei Wörter) · „Rheinstraße 3-5“,
#   „Heinrich-Heine-Allee 16A“ (ein Wort mit Straßen-Endung) · „Apollo Platz 1“ · „Markt 5“
ADRESSE_MUSTER = re.compile(
    rf"((?:(?:Am|An der|An den|Auf der|Auf dem|Im|In der|Zum|Zur|Unter den)\s(?!(?:{_KEINE_STRASSE})\b)"
    r"[A-ZÄÖÜ][\wäöüß\-]*(?:\s[A-ZÄÖÜ][\wäöüß\-]*)?"
    r"|[A-ZÄÖÜ][\wäöüß\-]*(?i:straße|strasse|str\.|platz|allee|weg|ufer|gasse|markt|ring|damm|wall)"
    r"|[A-ZÄÖÜ][\wäöüß\-]*\s(?:Platz|Straße|Allee|Weg|Ufer|Markt)"
    r"|Markt|Wall|Ring)"
    r"\s*\d{1,3}(?:\s?-\s?\d{1,3}|\s?[a-zA-Z]\b)?)(?!\d)"
    r"(?:\s*,?\s*(\d{5})(?:\s+((?:Bad\s)?[A-ZÄÖÜ][\wäöüß]+(?:-[A-ZÄÖÜ][\wäöüß]+)*))?)?"
)


# ---------------------------------------------------------------------------
# Zwischenspeicher
# ---------------------------------------------------------------------------

# Bei Änderung des gespeicherten Rohformats erhöhen → alle Seiten werden einmal neu geladen
CACHE_VERSION = 3
MAX_FEHLVERSUCHE = 2  # unlesbare Seite: so oft je Seitenstand (lastmod) versuchen


def _cache_laden() -> dict:
    """{url: {"lastmod": str, "roh": dict | None}} – leer bei fehlender Datei oder alter Version."""
    try:
        daten = json.loads(CACHE_DATEI.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}
    if not isinstance(daten, dict) or daten.get("version") != CACHE_VERSION:
        return {}
    return daten.get("seiten") or {}


def _cache_speichern(cache: dict) -> None:
    try:
        CACHE_DATEI.parent.mkdir(parents=True, exist_ok=True)
        tmp = CACHE_DATEI.with_suffix(".tmp")
        tmp.write_text(json.dumps({"version": CACHE_VERSION, "seiten": cache}, ensure_ascii=False), encoding="utf-8")
        tmp.replace(CACHE_DATEI)
    except OSError as fehler:
        logger.warning("%s: Zwischenspeicher nicht schreibbar: %s", QUELLE_NAME, fehler)


# ---------------------------------------------------------------------------
# Auswertung einer Event-Seite
# ---------------------------------------------------------------------------

def _text(html_text: Optional[str]) -> str:
    """HTML → einfacher Text."""
    if not html_text:
        return ""
    ohne_tags = re.sub(r"<[^>]+>", " ", html_text)
    return re.sub(r"\s+", " ", html.unescape(ohne_tags)).strip()


def _kuerzen(text: str, laenge: int = 300) -> Optional[str]:
    if not text:
        return None
    if len(text) <= laenge:
        return text
    stueck = text[: laenge - 1]
    satzende = max(stueck.rfind(". "), stueck.rfind("! "), stueck.rfind("? "))
    if satzende >= laenge // 2:
        return stueck[: satzende + 1]
    return stueck[: stueck.rfind(" ")].rstrip(" ,;:–-") + "…"


def _treffpunkt(event: dict) -> tuple[str, Optional[str]]:
    """(Ort, Adresse) aus dem Treffpunkt-Text bzw. der Ortsangabe."""
    treff = _text(event.get("additionalMeetingPointInformation"))
    treff = re.split(r"\b(?:Endpunkt|Ende|Ziel)\s*:", treff, maxsplit=1, flags=re.I)[0]
    while True:  # „Treffpunkt: Startpunkt: …“ → „…“
        kuerzer = re.sub(r"^\s*(?:Treffpunkt|Startpunkt|Start|Beginn)\s*:?\s*", "", treff, flags=re.I)
        if kuerzer == treff:
            break
        treff = kuerzer
    treff = treff.strip(" :-–,;")
    adresse = None
    ort = treff
    if treff:
        treffer = ADRESSE_MUSTER.search(treff)
        if treffer:
            strasse, plz = treffer.group(1).strip(), treffer.group(2)
            stadt = (treffer.group(3) or "Düsseldorf").strip()
            adresse = f"{strasse}, {plz} {stadt}" if plz else f"{strasse}, {stadt}"
            ort = (treff[: treffer.start()] + " " + treff[treffer.end():]).strip(" -–,;:")
            ort = re.sub(r"\s{2,}", " ", ort)
    ort = re.sub(r"(\s*,\s*)+", ", ", ort).strip(" ,")  # „Apollo Varieté, , unterhalb“ → „…, unterhalb“
    if ort.startswith("(") and ort.endswith(")"):  # „(vor der Neanderkirche)“ → „vor der Neanderkirche“
        ort = ort[1:-1].strip()
    # Veranstaltungsort (z.B. „Deutsche Oper am Rhein“) bzw. Ortsangabe als Rückfall
    veranstaltungsort = event.get("location") or {}
    for adr in ((veranstaltungsort.get("address") or {}), ((event.get("locationData") or {}).get("address") or {})):
        if not adresse and adr.get("street"):
            adresse = f"{adr['street']} {adr.get('streetNumber') or ''}".strip()
            if adr.get("zip"):
                adresse += f", {adr['zip']} {adr.get('city') or 'Düsseldorf'}"
    if not ort:
        ort = veranstaltungsort.get("name") or (f"Treffpunkt {adresse.split(',')[0]}" if adresse else "")
    ort = ort[:120] if ort else ""
    return (ort or "Treffpunkt laut Visit Düsseldorf"), adresse


EINZELPREIS_HOECHSTENS = 200


def _preis(event: dict) -> Optional[str]:
    preis = event.get("price") or {}
    if preis.get("freeEntry"):
        return "kostenlos"
    werte = [p.get("price") for p in preis.get("marketingPrices") or [] if isinstance(p.get("price"), (int, float))]
    if not werte:
        return None
    # Ein einzelner, sehr hoher Preis ist meist ein VIP-Paket, kein Eintritt (Lauf 25.11.2026: „Bullet For My
    # Valentine“ nur mit 304,90 €) – dann lieber keinen Preis, das Haus oder eine andere Quelle ergänzt ihn
    if len(werte) == 1 and not preis.get("marketingPricePrefix") and werte[0] > EINZELPREIS_HOECHSTENS:
        return None
    betrag = f"{min(werte):.2f}".replace(".", ",").replace(",00", "") + " €"
    return f"ab {betrag}" if len(werte) > 1 or preis.get("marketingPricePrefix") else betrag


def _ist_fuehrung(event: dict) -> bool:
    kategorien = {n.lower() for n in (event.get("category") or {}).get("rootlineNames") or []}
    kategorien |= {(k.get("name") or "").lower() for k in event.get("secondaryCategories") or []}
    return bool(kategorien & FUEHRUNG_KATEGORIEN) and not (kategorien & AUSSCHLUSS_KATEGORIEN)


# Seit 18.12.2026 steht das vollständige Event-JSON (mit datesCache) im Vue-Element <tb-w-event-detail :event='…'>;
# das Attribut data-tb-detail-event enthält nur noch eine gekürzte Fassung ohne Termine (Seite 555 statt 1.760 KB).
# Ohne datesCache entstünden aus einer geänderten Seite keine Termine mehr.
_EVENT_JSON_MUSTER = (
    re.compile(r"<tb-w-event-detail[^>]*?\s:event='([^']*)'"),
    re.compile(r'<tb-w-event-detail[^>]*?\s:event="([^"]*)"'),
    re.compile(r"data-tb-detail-event='([^']*)'"),
    re.compile(r'data-tb-detail-event="([^"]*)"'),
)


def _event_json(seite: str) -> Optional[dict]:
    """Event-JSON einer Seite: das vollständige (mit datesCache) zuerst, sonst die gekürzte Fassung."""
    rueckfall = None
    for muster in _EVENT_JSON_MUSTER:
        treffer = muster.search(seite or "")
        if not treffer:
            continue
        try:
            event = json.loads(html.unescape(treffer.group(1)))
        except json.JSONDecodeError:
            continue
        if not isinstance(event, dict):
            continue
        if event.get("datesCache"):
            return event
        rueckfall = rueckfall or event
    return rueckfall


def _event_lesen(seite: str, url: str) -> Optional[dict]:
    """
    Liest das Event-JSON einer Seite und behält nur die Rohfelder, die die Auswertung braucht
    (gleiche Feldnamen wie bei Toubiz). Ausgewertet wird erst in _event_aufbereiten – so wirken
    Änderungen an Filter/Adresserkennung sofort, ohne alle Seiten neu zu laden.
    """
    event = _event_json(seite)
    if event is None:
        logger.warning("%s: Kein lesbares Event-JSON auf %s", QUELLE_NAME, url)
        return None
    felder = (
        "name", "canceled", "trashed", "additionalMeetingPointInformation", "description", "intro", "price",
    )
    roh = {k: event.get(k) for k in felder}
    roh["category"] = {"rootlineNames": (event.get("category") or {}).get("rootlineNames") or []}
    roh["secondaryCategories"] = [{"name": k.get("name")} for k in event.get("secondaryCategories") or []]
    roh["locationData"] = {"address": (event.get("locationData") or {}).get("address") or {}}
    ort = event.get("location") or {}
    roh["location"] = {"name": ort.get("name"), "address": ort.get("address") or {}}
    roh["mainImage"] = {"url": (event.get("mainImage") or {}).get("url")}
    roh["datesCache"] = [
        {k: d.get(k) for k in ("date", "startAt", "active", "isCancelled", "closed", "soldOut")}
        for d in event.get("datesCache") or []
    ]
    # Laufzeit und Öffnungsregeln für Ausstellungen (Plan Ausstellungen 4.1, Nr. 24): Beginn/Ende der ganzen Reihe und
    # die Regeln mit Öffnungszeiten. Der Schlüssel „firstDate“ steht immer da (auch leer) – er ist der Merker, dass die
    # Seite mit diesen Feldern gelesen wurde (seiten_laden lädt ältere Ausstellungs-Seiten einmal nach).
    roh["firstDate"] = _termin_kurz(event.get("firstDate"))
    roh["lastDate"] = _termin_kurz(event.get("lastDate"))
    roh["dateIntervals"] = [
        {
            "type": i.get("type"),
            "date": i.get("date"),
            "end": i.get("end"),
            "days": (i.get("configuration") or {}).get("days") or [],
            "startAt": i.get("startAt"),
            "endAt": i.get("endAt"),
            "canceled": bool(i.get("canceled")),
            "closed": bool(i.get("closed")),
        }
        for i in event.get("dateIntervals") or [] if isinstance(i, dict)
    ]
    return roh


def _termin_kurz(termin) -> Optional[dict]:
    """firstDate/lastDate des Toubiz-JSON → {"date", "startAt", "endAt"} (None ohne Datum)."""
    if not isinstance(termin, dict) or not termin.get("date"):
        return None
    return {k: termin.get(k) for k in ("date", "startAt", "endAt")}


def ohne_termine_gelesen(roh: Optional[dict]) -> bool:
    """
    Seite, die mit dem alten Code nach der Format-Änderung vom 18.12.2026 gelesen wurde: kein datesCache, aber
    Termin-Regeln vorhanden bzw. noch ohne Laufzeit-Felder. seiten_laden lädt sie einmal nach (wie Nr. 27).
    """
    return bool(roh) and "firstDate" not in roh and not roh.get("datesCache")


def ausstellung_ohne_spanne(roh: Optional[dict]) -> bool:
    """
    Ausstellungs-Seite (Toubiz-Kategorie enthält „ausstellung“, keine Führung), die noch ohne Laufzeit-Felder im
    Zwischenspeicher steht – seiten_laden lädt sie einmal nach (Nr. 27). Merker ist der Schlüssel, nicht der Wert.
    """
    if not roh or "firstDate" in roh or _ist_fuehrung(roh):
        return False
    namen = list((roh.get("category") or {}).get("rootlineNames") or [])
    namen += [k.get("name") or "" for k in roh.get("secondaryCategories") or []]
    return any("ausstellung" in (n or "").lower() for n in namen)


def _event_aufbereiten(event: dict) -> Optional[dict]:
    """Rohfelder → Führung mit Ort, Adresse, Preis, Terminen (None = keine öffentliche Führung)."""
    if not _ist_fuehrung(event) or event.get("canceled") or event.get("trashed"):
        return None
    if AUSSCHLUSS_TITEL.search(event.get("name") or ""):
        return None
    ort, adresse = _treffpunkt(event)
    termine = [
        {"datum": d.get("date"), "uhrzeit": (d.get("startAt") or "")[:5] or None}
        for d in event.get("datesCache") or []
        if d.get("date") and d.get("active", True) and not d.get("isCancelled") and not d.get("closed") and not d.get("soldOut")
    ]
    return {
        "titel": (event.get("name") or "").strip(),
        "ort": ort,
        "adresse": adresse,
        "beschreibung": _kuerzen(_text(event.get("description")) or _text(event.get("intro"))),
        "preis": _preis(event),
        "bild_url": (event.get("mainImage") or {}).get("url"),
        "termine": termine,
    }


# ---------------------------------------------------------------------------
# Scraper
# ---------------------------------------------------------------------------

async def _abrufen(client: httpx.AsyncClient, url: str) -> Optional[str]:
    for versuch in range(3):
        await asyncio.sleep(WARTEZEIT * (2 ** versuch))
        try:
            antwort = await client.get(url)
            if antwort.status_code == 429:
                logger.warning("%s: 429 bei %s – warte länger", QUELLE_NAME, url)
                continue
            antwort.raise_for_status()
            return antwort.text
        except httpx.HTTPStatusError as fehler:
            logger.error("%s: HTTP %s bei %s", QUELLE_NAME, fehler.response.status_code, url)
            return None
        except httpx.HTTPError as fehler:
            logger.warning("%s: Netzwerkfehler bei %s (%s)", QUELLE_NAME, url, fehler)
    return None


def _kandidaten(sitemap: str, alle: bool = True) -> dict[str, str]:
    """/event/-URLs → neuestes lastmod. Seit dem Quellen-Ausbau (V0) alle Eventseiten (der Kalender-Scraper
    visitduesseldorf.py nutzt denselben Zwischenspeicher); alle=False filtert wie früher nach Führungs-Slugs."""
    ergebnis: dict[str, str] = {}
    for eintrag in re.findall(r"<url>(.*?)</url>", sitemap, flags=re.S):
        loc = re.search(r"<loc>([^<]+)</loc>", eintrag)
        if not loc or "/event/" not in loc.group(1):
            continue
        url = html.unescape(loc.group(1).strip())
        if not alle and not KANDIDAT_MUSTER.search(url.rsplit("/event/", 1)[-1]):
            continue
        lastmod = (re.search(r"<lastmod>([^<]+)</lastmod>", eintrag) or [None, ""])[1]
        ergebnis[url] = max(ergebnis.get(url, ""), lastmod)
    return ergebnis


# Höchstens so viele Seiten je Lauf neu laden (je ≈ 1,5 MB, 2 s Pause): Beim ersten Lauf mit allen ≈ 780 Eventseiten
# verteilt sich das Nachladen auf zwei, drei Läufe statt den Lauf um 40 Minuten zu verlängern (Plan Quellen-Ausbau 5.3)
# 400 seit 22.12.2026 (Plan Scraper-Nachlauf F2): Mit 200 warteten nach dem Lauf 183 geänderte Seiten; ≈ 3,3 s je Seite
# kosten den Lauf damit höchstens ≈ 11 Minuten mehr
MAX_NEU_JE_LAUF = 400
# Davon fest vorweg für das einmalige Nachladen (Ausstellungen ohne Laufzeit, Seiten ohne Termine): Im Rest des
# Kontingents kamen sie nie dran, weil jeder Lauf über 200 geänderte Seiten hat (20.12.: „0 von 19 nachgeladen“)
NACHLADEN_VORRANG = 30

# Ein Lauf lädt die Seiten nur einmal, auch wenn Kalender- und Führungs-Scraper sie beide brauchen
_GELADEN: dict = {"cache": None}


async def seiten_laden() -> dict:
    """
    Aktualisiert den Zwischenspeicher aller /event/-Seiten (nur geänderte, neueste zuerst, höchstens MAX_NEU_JE_LAUF)
    und gibt ihn zurück: {url: {"lastmod", "roh"}}. Wird je Prozess nur einmal ausgeführt.
    """
    if _GELADEN["cache"] is not None:
        return _GELADEN["cache"]
    cache = _cache_laden()
    neu_geladen = 0
    sitemap_ok = False
    kandidaten: dict[str, str] = {}
    try:
        async with httpx.AsyncClient(headers=STANDARD_HEADERS, timeout=60, follow_redirects=True) as client:
            sitemap = await _abrufen(client, SITEMAP_URL)
            kandidaten = _kandidaten(sitemap) if sitemap else {}
            # Nur einer vollständigen Sitemap trauen (Fehlerseite mit Status 200 oder abgeschnittene
            # Antwort würde sonst den Zwischenspeicher leeren)
            sitemap_ok = bool(sitemap) and "</urlset>" in sitemap and bool(kandidaten)
            if not sitemap_ok:
                logger.error("%s: Sitemap fehlt oder ist unvollständig – nutze den Zwischenspeicher", QUELLE_NAME)
                kandidaten = {**{url: e.get("lastmod", "") for url, e in cache.items()}, **kandidaten}
            logger.info("%s: %d Eventseiten in der Sitemap", QUELLE_NAME, len(kandidaten))

            # Ausstellungs-Seiten aus der Zeit vor den Laufzeit-Feldern und Seiten, die nach der Format-Änderung vom
            # 18.12.2026 ohne Termine gelesen wurden, einmal nachladen (Plan Ausstellungen 4.1, Nr. 27). CACHE_VERSION
            # bleibt: eine neue Version leerte den ganzen Zwischenspeicher. Bis eine Seite nachgeladen ist, bleiben ihre
            # Tageszeilen. Bis zu NACHLADEN_VORRANG Seiten VOR den geänderten (sonst blieben sie liegen, Prüfung
            # 21.12.), der Rest danach im Rest des Kontingents.
            nachladen = [url for url, e in cache.items()
                         if url in kandidaten and ausstellung_ohne_spanne(e.get("roh"))]
            nachladen += [url for url, e in cache.items()
                          if url in kandidaten and url not in nachladen and ohne_termine_gelesen(e.get("roh"))]
            erledigt: set[str] = set()

            async def nachladen_bis(grenze: int) -> None:
                nonlocal neu_geladen
                for url in nachladen:
                    if neu_geladen >= grenze:
                        break
                    if url in erledigt:
                        continue
                    seite = await _abrufen(client, url)
                    roh = _event_lesen(seite, url) if seite else None
                    erledigt.add(url)
                    if roh is None:
                        continue  # nächster Lauf versucht erneut; der alte Stand bleibt
                    # frisch gelesen = aktueller Stand der Seite; die Schleife der geänderten Seiten lädt sie nicht noch mal
                    cache[url] = {**cache[url], "roh": roh, "lastmod": kandidaten.get(url) or cache[url].get("lastmod", "")}
                    neu_geladen += 1
                    if neu_geladen % 10 == 0:
                        _cache_speichern(cache)

            await nachladen_bis(min(NACHLADEN_VORRANG, MAX_NEU_JE_LAUF))

            offen = 0
            for url, lastmod in sorted(kandidaten.items(), key=lambda kv: kv[1], reverse=True):
                alt = cache.get(url)
                if alt and alt.get("lastmod") == lastmod:
                    continue  # unverändert
                if alt and alt.get("fehl_lastmod") == lastmod and alt.get("fehlversuche", 0) >= MAX_FEHLVERSUCHE:
                    continue  # dieser Seitenstand war mehrfach unlesbar → erst bei neuem lastmod wieder
                if neu_geladen >= MAX_NEU_JE_LAUF:
                    offen += 1
                    continue
                seite = await _abrufen(client, url)
                if seite is None:
                    continue  # Netzfehler: alten Stand behalten, nächster Lauf versucht erneut
                roh = _event_lesen(seite, url)
                if roh is None:
                    # Seite ohne lesbares Event-JSON: alten Stand (roh) behalten und den Fehlversuch
                    # zählen – ein kurzer Ausfall wird beim nächsten Lauf nachgeholt, eine dauerhaft
                    # kaputte 1,8-MB-Seite aber nicht bei jedem Lauf erneut geladen
                    gleich = bool(alt) and alt.get("fehl_lastmod") == lastmod
                    cache[url] = {
                        **(alt or {"lastmod": "", "roh": None}),
                        "fehl_lastmod": lastmod,
                        "fehlversuche": (alt.get("fehlversuche", 0) if gleich else 0) + 1,
                    }
                    continue
                cache[url] = {"lastmod": lastmod, "roh": roh}
                neu_geladen += 1
                if neu_geladen % 10 == 0:
                    _cache_speichern(cache)
            if offen:
                logger.info("%s: %d geänderte Seiten warten auf den nächsten Lauf (Grenze %d je Lauf)",
                            QUELLE_NAME, offen, MAX_NEU_JE_LAUF)

            await nachladen_bis(MAX_NEU_JE_LAUF)
            if nachladen:
                nachgeladen = sum(1 for u in erledigt if not (ausstellung_ohne_spanne(cache[u].get("roh"))
                                                             or ohne_termine_gelesen(cache[u].get("roh"))))
                logger.info("%s: %d von %d Seiten nachgeladen (Ausstellungen ohne Laufzeit, Seiten ohne Termine)",
                            QUELLE_NAME, nachgeladen, len(nachladen))
    except Exception as fehler:
        logger.error("%s: Abruf abgebrochen (%s) – nutze Zwischenspeicher", QUELLE_NAME, fehler)
        sitemap_ok = False

    # Seiten, die nicht mehr in der (vollständigen) Sitemap stehen, vergessen
    if sitemap_ok:
        cache = {url: eintrag for url, eintrag in cache.items() if url in kandidaten}
    _cache_speichern(cache)
    logger.info("%s: %d Seiten neu geladen, %d im Zwischenspeicher", QUELLE_NAME, neu_geladen, len(cache))
    _GELADEN["cache"] = cache
    return cache


async def scrape() -> list[dict]:
    """
    Scrapt öffentliche Führungstermine von Visit Düsseldorf.

    Returns:
        Liste von Event-Dicts im DiesDasDüsseldorf Standard-Format.
    """
    heute = date.today()
    enddatum = vorschau_ende(QUELLE_NAME, heute)
    logger.info("Starte Scraper: %s Führungen", QUELLE_NAME)
    cache = await seiten_laden()

    # Termine im Zeitfenster sammeln
    roh: list[tuple[str, dict, dict]] = []
    fuehrungen = 0
    for url, eintrag in cache.items():
        event = _event_aufbereiten(eintrag["roh"]) if eintrag.get("roh") else None
        if not event or not event.get("titel"):
            continue
        fuehrungen += 1
        for termin in event["termine"]:
            try:
                tag = date.fromisoformat(termin["datum"])
            except (TypeError, ValueError):
                continue
            if heute <= tag <= enddatum:
                roh.append((url, event, termin))

    # Gleiche Führung kann auf mehreren Seiten stehen → über Titel + Termin entdoppeln.
    # Mehrere Uhrzeiten am selben Tag bleiben einzelne Events (Website: „Diverse Uhrzeiten“).
    gesehen = set()
    events = []
    for url, event, termin in sorted(roh, key=lambda r: (r[2]["datum"], r[2]["uhrzeit"] or "")):
        schluessel = (event["titel"].lower(), termin["datum"], termin["uhrzeit"])
        if schluessel in gesehen:
            continue
        gesehen.add(schluessel)
        events.append({
            "titel": event["titel"],
            "datum": termin["datum"],
            "uhrzeit": termin["uhrzeit"],
            "ort": event["ort"],
            "adresse": event["adresse"],
            "kategorie": KATEGORIE,
            "_kategorie_fest": True,  # reine Führungsquelle (siehe pipeline/deduplication.py)
            "beschreibung": event["beschreibung"],
            "preis": event["preis"],
            "quelle_name": QUELLE_NAME,
            "quelle_url": url,
            "bild_url": event["bild_url"],
            "bild_generiert": False,
            "post_typ": "feed",
            "instagram_caption": None,
            "instagram_location_id": None,
            "status": "neu",
        })

    logger.info(
        "%s Führungen: %d Führungen bekannt, %d Termine bis %s",
        QUELLE_NAME, fuehrungen, len(events), enddatum.isoformat(),
    )
    return events


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    ergebnis = asyncio.run(scrape())
    print(json.dumps(ergebnis[:4], ensure_ascii=False, indent=2))
    print("Führungen:", sorted({e["titel"].split(" (")[0] for e in ergebnis}))
    print(f"… insgesamt {len(ergebnis)} Termine")
