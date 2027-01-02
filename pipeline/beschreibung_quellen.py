"""
Beschreibungen für Events aus eigenen Quellen statt geratener Titel-Texte.

Rausgegangen-Detailseiten dürfen wir nicht abrufen (robots.txt sperrt alles). Für Events ohne echte
Beschreibung suchen wir deshalb die Seite des Veranstalters:

  1. Website des Veranstaltungsorts: aus unserer Orte-Tabelle oder per Google-Places-Textsuche
  2. Auf dieser Website die Seite zum Event (Links mit passenden Titelwörtern, Programmseiten)
  3. Sonst: Websuche über die Claude-API (gesperrte Seiten ausgeschlossen), Seiten rufen wir selbst ab
  4. Haiku schreibt aus dem gefundenen Text eine neue Beschreibung – gleicher Inhalt, eigener Wortlaut.
     Fakten müssen mit wörtlichen Belegen aus der Quelle gestützt sein; längere wörtliche Übernahmen
     werden verworfen.

Überall gilt: robots.txt wird geprüft, mindestens 2 s zwischen Abrufen.

Veranstalter-Events (Schauspielhaus, Oper, Stadtbüchereien, Kunstpalast …, seit 12.11.2026): Die Event-Seite ist
schon bekannt (quelle_url) – keine Suche nötig. Ein Text pro Stück (gleicher Titel am gleichen Ort), übertragen
auf alle Termine. Ersetzt wird nur ein fehlender, kurzer (< 200 Zeichen) oder kürzerer Text.

Aufruf:
    python -m pipeline.beschreibung_quellen --probe 20                 # Probelauf Rausgegangen, schreibt nichts
    python -m pipeline.beschreibung_quellen --probe-veranstalter 20    # Probelauf Veranstalter-Events, schreibt nichts
    python -m pipeline.beschreibung_quellen --nachziehen 400           # offene Rausgegangen-Events (mit Sicherung)
    python -m pipeline.beschreibung_quellen --veranstalter 800         # offene Veranstalter-Stücke (mit Sicherung)
Im Lauf: beschreibungen_nachziehen(...) und veranstalter_nachziehen(...) nach der Kategorisierung (main.py).
"""
import argparse
import json
import logging
import random
import re
import time
from pathlib import Path
from urllib.parse import urljoin, urlparse

import httpx
from dotenv import load_dotenv

load_dotenv()

from scraper.orte.bars_einordnen import belegt  # noqa: E402
from scraper.utils.laufzeit import laeuft_noch_filter
from pipeline.unsichtbare_zeichen import ohne_unsichtbare
from pipeline.fett import fett_pruefen  # Fettschrift, Plan Beschreibungen E8

logger = logging.getLogger("beschreibung_quellen")

MODELL = "claude-haiku-5-5"
ORDNER = Path("data/beschreibung_quellen")
WEBSITE_CACHE = ORDNER / "ort_websites.json"

# Seiten, die wir nicht abrufen dürfen oder die nichts Brauchbares liefern (Login, Bot-Sperre).
# duesseldorf.de ist seit Plan Beschreibungen E1 (01.01.2027) frei: robots.txt sperrt dort nur Adressen mit ?tx_…/?cHash…
# und /typo3/ – das prüft robots_erlaubt (auch die *-Regeln).
GESPERRT = (
    "rausgegangen.de", "facebook.com", "instagram.com", "tiktok.com", "x.com", "twitter.com",
    "youtube.com", "google.com", "linkedin.com",
    # Plan Serien docs/plan-serien-rausgegangen-2027-01-02.md, E5: Seiten antworten nicht (Bot-Schutz) – ein Stück mit
    # Eventim-Adresse gilt sofort als gesucht, statt in jedem Lauf 32 s zu warten
    "eventim.de",
)
PROGRAMM_LINK = re.compile(
    r"programm|veranstaltung|event|termin|kalender|spielplan|tickets?|kurse?|workshops?|fuehrung|führung|agenda|whats-?on",
    re.IGNORECASE,
)
_UMLAUTE = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})
_FUELL = {"der", "die", "das", "und", "mit", "von", "fuer", "the", "and", "ein", "eine", "im", "in", "am", "an",
          "zu", "zum", "zur", "auf", "of", "a", "duesseldorf", "live", "black", "box", "filmmuseum"}


# ── Hilfen ────────────────────────────────────────────────────────────────────────────────────────

def _woerter(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", ohne_unsichtbare(text or "").lower().translate(_UMLAUTE))


def titel_woerter(titel: str) -> set[str]:
    """Unterscheidende Titelwörter (nur vor einem „|“ – danach hängt Rausgegangen Reihe/Spielort an)."""
    kopf = re.split(r"\s+\|\s+", titel or "")[0]
    return {w for w in _woerter(kopf) if w not in _FUELL and len(w) > 2}


def _gesperrt(url: str) -> bool:
    host = urlparse(url).netloc.lower().removeprefix("www.")
    return any(host == d or host.endswith("." + d) for d in GESPERRT)


_robots_cache: dict[str, list[tuple[bool, str]]] = {}


def robots_regeln(zeilen: list[str]) -> list[tuple[bool, str]]:
    """
    Allow-/Disallow-Regeln der Gruppe(n) für „User-agent: *“ als (erlaubt, muster). Mehrere aufeinanderfolgende
    User-agent-Zeilen bilden eine Gruppe; leere Disallow-Zeilen sperren nichts. (rein, testbar)
    """
    regeln: list[tuple[bool, str]] = []
    agenten: list[str] = []
    in_regeln = False
    for zeile in zeilen:
        zeile = zeile.split("#", 1)[0].strip()
        if ":" not in zeile:
            continue
        feld, wert = (t.strip() for t in zeile.split(":", 1))
        feld = feld.lower()
        if feld == "user-agent":
            if in_regeln:
                agenten, in_regeln = [], False
            agenten.append(wert.lower())
        elif feld in ("allow", "disallow"):
            in_regeln = True
            if "*" in agenten and wert:
                regeln.append((feld == "allow", wert))
    return regeln


def _muster_passt(muster: str, pfad: str) -> bool:
    """Google-Regel: * steht für beliebig viele Zeichen, ein $ am Ende für das Ende der Adresse."""
    ende = muster.endswith("$")
    kern = muster[:-1] if ende else muster
    ausdruck = "".join(".*" if z == "*" else re.escape(z) for z in kern)
    return re.match(ausdruck + ("$" if ende else ""), pfad) is not None


def robots_regeln_erlaubt(regeln: list[tuple[bool, str]], url: str) -> bool:
    """
    Eigene Prüfung mit *- und $-Regeln (urllib.robotparser kennt sie nicht, Plan Beschreibungen E1, Cursor 4): Der
    längste passende Eintrag gewinnt, bei gleicher Länge Allow. Geprüft werden Pfad und Abfrage. (rein, testbar)
    """
    teile = urlparse(url)
    pfad = (teile.path or "/") + (f"?{teile.query}" if teile.query else "")
    beste: tuple[int, bool] | None = None
    for erlaubt, muster in regeln:
        if _muster_passt(muster, pfad):
            kandidat = (len(muster), erlaubt)
            if beste is None or kandidat > beste:
                beste = kandidat
    return True if beste is None else beste[1]


def robots_erlaubt(url: str) -> bool:
    """
    robots.txt der Domain prüfen (je Domain einmal geladen). Nicht erreichbar = erlaubt. Es entscheidet allein die
    eigene Prüfung nach der Google-Regel (robots_regeln_erlaubt): urllib.robotparser kennt weder * noch $ und wertet
    Allow-Ausnahmen anders (erster Treffer statt längster), Cursor-Prüfung Schritt 1, Befund 2.
    """
    basis = f"{urlparse(url).scheme}://{urlparse(url).netloc}"
    if basis not in _robots_cache:
        zeilen: list[str] = []
        try:
            antwort = httpx.get(basis + "/robots.txt", timeout=15, follow_redirects=True,
                                headers={"User-Agent": "Mozilla/5.0"})
            zeilen = antwort.text.splitlines() if antwort.status_code < 400 else []
        except Exception:
            zeilen = []
        _robots_cache[basis] = robots_regeln(zeilen)
    return robots_regeln_erlaubt(_robots_cache[basis], url)


def seite_laden(url: str) -> str | None:
    """HTML einer erlaubten Seite (Rate Limiting über seite_abrufen, 2 s)."""
    from scraper.utils.http_client import seite_abrufen

    if _gesperrt(url) or not robots_erlaubt(url):
        logger.info("Nicht abrufbar (gesperrt/robots): %s", url)
        return None
    return seite_abrufen(url, logger, wartezeit=2.0)


def seiten_text(html: str) -> str:
    """Lesbarer Text einer Seite ohne Navigation, Kopf- und Fußbereich."""
    from bs4 import BeautifulSoup

    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript", "nav", "header", "footer", "form", "svg"]):
        tag.decompose()
    haupt = soup.find("main") or soup.find("article") or soup.body or soup
    zeilen = [z.strip() for z in haupt.get_text("\n", strip=True).splitlines()]
    return "\n".join(z for z in zeilen if z)


def titel_treffer(text: str, woerter: set[str]) -> float:
    """Anteil der Titelwörter, die im Text vorkommen."""
    if not woerter:
        return 0.0
    vorhanden = set(_woerter(text))
    return len(woerter & vorhanden) / len(woerter)


# ── 1. Website des Veranstaltungsorts ──────────────────────────────────────────────────────────────

def _cache_laden() -> dict:
    try:
        return json.loads(WEBSITE_CACHE.read_text(encoding="utf-8"))
    except Exception:
        return {}


def ort_website(ort: str, adresse: str | None, orte_webseiten: dict[str, str], cache: dict) -> str | None:
    """Website zum Ort: Orte-Tabelle, sonst Google-Places-Textsuche (Ergebnis wird zwischengespeichert)."""
    schluessel = re.sub(r"[^a-z0-9]", "", (ort or "").lower().translate(_UMLAUTE))
    if schluessel in orte_webseiten:
        return orte_webseiten[schluessel]
    if schluessel in cache:
        return cache[schluessel]
    from scraper.orte.google_places import API_BASE, GOOGLE_PLACES_API_KEY, _headers

    if not GOOGLE_PLACES_API_KEY:
        return None  # z.B. im GitHub-Lauf ohne Places-Schlüssel – dann bleibt die Websuche
    website = None
    try:
        anfrage = f"{ort}, {adresse}" if adresse else f"{ort} Düsseldorf"
        time.sleep(0.5)
        antwort = httpx.post(
            f"{API_BASE}/places:searchText",
            json={"textQuery": anfrage, "languageCode": "de", "maxResultCount": 1,
                  "locationBias": {"circle": {"center": {"latitude": 51.2277, "longitude": 6.7735}, "radius": 20000}}},
            headers=_headers("places.displayName,places.websiteUri"),
            timeout=30,
        )
        antwort.raise_for_status()
        orte = antwort.json().get("places") or []
        if orte:
            website = orte[0].get("websiteUri")
    except Exception as e:
        logger.warning("Places-Suche für '%s' fehlgeschlagen: %s", ort, e)
    cache[schluessel] = website
    try:
        WEBSITE_CACHE.parent.mkdir(parents=True, exist_ok=True)
        WEBSITE_CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
    except OSError as e:
        logger.warning("Website-Zwischenspeicher nicht schreibbar: %s", e)
    return website


# ── 2. Event-Seite auf der Website ─────────────────────────────────────────────────────────────────

def _links(html: str, basis: str) -> list[tuple[str, str]]:
    from bs4 import BeautifulSoup

    domain = urlparse(basis).netloc.removeprefix("www.")
    ergebnis, gesehen = [], set()
    for a in BeautifulSoup(html, "html.parser").find_all("a", href=True):
        ziel = urljoin(basis, a["href"]).split("#")[0]
        if urlparse(ziel).netloc.removeprefix("www.") != domain or ziel in gesehen:
            continue
        if re.search(r"\.(pdf|jpe?g|png|zip)$", ziel, re.IGNORECASE) or ziel.startswith("mailto:"):
            continue
        gesehen.add(ziel)
        ergebnis.append((ziel, a.get_text(" ", strip=True)))
    return ergebnis


def event_seite_auf_website(website: str, event: dict, max_abrufe: int = 5) -> tuple[str, str] | None:
    """Sucht auf der Website die Seite zum Event. Rückgabe (url, text) oder None."""
    woerter = titel_woerter(event["titel"])
    if not woerter:
        return None
    abrufe = 0
    warteschlange = [website]
    besucht: set[str] = set()
    programmseiten: list[str] = []
    while warteschlange and abrufe < max_abrufe:
        url = warteschlange.pop(0)
        if url in besucht:
            continue
        besucht.add(url)
        html = seite_laden(url)
        abrufe += 1
        if not html:
            continue
        text = seiten_text(html)
        # Detailseite: Titel steht drin und die Seite ist nicht nur eine lange Übersicht
        if url != website and titel_treffer(text, woerter) >= 0.75 and len(text) < 15000:
            return url, text
        kandidaten = []
        for ziel, linktext in _links(html, url):
            if ziel in besucht:
                continue
            treffer = titel_treffer(linktext + " " + ziel.replace("-", " ").replace("_", " "), woerter)
            if treffer >= 0.6:
                kandidaten.append((treffer, ziel))
            elif PROGRAMM_LINK.search(linktext + " " + urlparse(ziel).path) and ziel not in programmseiten:
                programmseiten.append(ziel)
        kandidaten.sort(reverse=True)
        # Passende Links zuerst, danach Programmseiten (dort stehen die Event-Links)
        warteschlange = [z for _, z in kandidaten[:2]] + warteschlange + programmseiten[:2]
        programmseiten = programmseiten[2:]
    return None


# ── 3. Websuche ────────────────────────────────────────────────────────────────────────────────────

def websuche(client, event: dict) -> list[str]:
    """URLs aus einer Websuche (Claude-API) zum Event – ohne gesperrte Seiten."""
    anfrage = (f"Suche die Seite des Veranstalters oder Veranstaltungsorts zu diesem Event in Düsseldorf: "
               f"„{event['titel']}“, {event['datum']}, Ort: {event.get('ort')}. Eine einzige Suche genügt.")
    try:
        antwort = client.messages.create(
            model=MODELL, max_tokens=1024,
            messages=[{"role": "user", "content": anfrage}],
            tools=[{"type": "web_search_20250305", "name": "web_search", "max_uses": 1,
                    "blocked_domains": ["rausgegangen.de"],
                    "user_location": {"type": "approximate", "city": "Düsseldorf", "country": "DE",
                                      "timezone": "Europe/Berlin"}}],
        )
    except Exception as e:
        logger.warning("Websuche für '%s' fehlgeschlagen: %s", event["titel"][:40], e)
        return []
    urls = []
    for block in antwort.content:
        if getattr(block, "type", "") == "web_search_tool_result" and isinstance(block.content, list):
            for r in block.content:
                url = getattr(r, "url", None)
                if url and not _gesperrt(url) and url not in urls:
                    urls.append(url)
    return urls


def event_seite_aus_suche(client, event: dict) -> tuple[str, str] | None:
    woerter = titel_woerter(event["titel"])
    for url in websuche(client, event)[:4]:
        html = seite_laden(url)
        if not html:
            continue
        text = seiten_text(html)
        if titel_treffer(text, woerter) >= 0.75:
            return url, text
    return None


# ── 4. Umschreiben ─────────────────────────────────────────────────────────────────────────────────

SCHEMA = {
    "type": "object",
    "properties": {
        "passt": {"type": "boolean", "description": "Beschreibt die Quelle genau dieses Event?"},
        "grund": {"type": "string"},
        "beschreibung": {"type": "string"},
        "belege": {"type": "array", "items": {"type": "string"},
                   "description": "Kurze wörtliche Zitate aus der Quelle, die die Fakten der Beschreibung stützen"},
        "namen": {"type": "array", "items": {"type": "string"},
                  "description": "Namen von Personen, Ensembles und Bands, die in der Beschreibung stehen, genau wie in der Quelle"},
        "vorjahr": {"type": "boolean",
                    "description": "Beschreibt die Seite dieselbe wiederkehrende Veranstaltung, aber noch mit dem Stand einer früheren Ausgabe?"},
    },
    "required": ["passt", "grund", "beschreibung", "belege", "namen", "vorjahr"],
    "additionalProperties": False,
}

SYSTEM = """Du schreibst Event-Beschreibungen für dies.das.düsseldorf, einen Düsseldorfer Event-Guide.
Du bekommst die Eckdaten eines Events und den Text einer Webseite (Veranstalter oder Veranstaltungsort).

1. Prüfe zuerst, ob die Seite genau dieses Event beschreibt (gleicher Titel/Inhalt; bei Reihen der gleiche
   Termin oder ein Text, der für alle Termine gilt). Wenn nicht: passt=false, beschreibung leer.
2. Wenn ja, schreib eine neue Beschreibung auf Deutsch:
   - Nur Inhalte aus der Quelle. Nichts erfinden, nichts ergänzen, keine Bewertungen, die dort nicht stehen.
   - Eigener Wortlaut: keine Sätze oder längeren Wortfolgen aus der Quelle übernehmen, nur den Inhalt.
     Eigennamen, Werktitel und Namen von Mitwirkenden dürfen wörtlich bleiben.
   - Locker und einladend, keine Werbesprache, kein Clickbait, Du-Form.
   - Kein Verweis auf „diese Seite“, Links, Buttons oder den Ticketkauf dort – der Text steht bei uns,
     nicht auf der Quellseite. Anmelde- oder Ticket-Hinweise nur, wenn die Quelle sie ausdrücklich nennt.
   - Gut gegliedert: ein kurzer Einstieg, dann bei Bedarf Absätze (Leerzeile dazwischen) oder eine kurze
     Liste mit „• “ für Programmpunkte, Mitwirkende oder Hinweise. Emojis sparsam als Gliederung
     (z.B. 🎬 🎶 🎨 📍 🎟️ 👉), kein Muss.
   - Länge nach Inhalt der Quelle: wenig Inhalt = kurz (2–3 Sätze), viel Inhalt = ausführlicher
     (bis etwa 1200 Zeichen). Datum, Uhrzeit, Ort und Preis nicht wiederholen, die zeigt die Seite schon –
     außer es gibt Besonderheiten (z.B. Einlass, Altersfreigabe, Sprache, Anmeldung nötig).
   - Fettschrift: 3–6 Schlagwörter oder kurze Wortgruppen mit **…** hervorheben, z. B. Namen, Programmpunkte
     oder Besonderheiten – nie ganze Sätze, höchstens 8. Innerhalb von **…** keine Sternchen (also keine
     Gender-Sternchen in hervorgehobenen Wörtern).
3. belege: 2–6 kurze wörtliche Zitate (je 3–15 Wörter) aus der Quelle, die die wichtigsten Fakten stützen.
4. namen: alle Namen von Personen, Ensembles und Bands, die in deiner Beschreibung stehen, genau so geschrieben wie
   in der Quelle (z. B. „Nina Petri“). Keine Werktitel, keine Reihen- oder Formatnamen wie „Öffentliche Führung“.
   Namen darfst du als Liste übernehmen („mit Nina Petri, Andreas Petri und …“), aber nicht den Satz drumherum.
5. vorjahr: true nur, wenn die Seite genau diese wiederkehrende Veranstaltung beschreibt (jährliche Messe, Markt,
   Fest, Reihe), aber erkennbar noch mit dem Stand einer früheren Ausgabe (andere Jahreszahl oder Termine als unser
   Datum). Dann gilt passt=true, und du beschreibst NUR, was die Veranstaltung ist: Art, Thema, Zielgruppe, Ort,
   Charakter. Keine Programmpunkte, Mitwirkenden, Preise, Öffnungszeiten oder Anzahlen, keine Jahreszahlen, Daten,
   Monats- oder Wochentagsnamen und keine Wörter wie „Vorjahr“, „letztes Jahr“, „diesmal“ oder „erstmals“ – das kann
   sich geändert haben. Sonst vorjahr=false."""


MAX_UEBERNAHME = 7  # höchstens so viele Wörter am Stück wörtlich aus der Quelle

# ── Namenslisten (Plan Beschreibungen E2, Fassungen 3/4) ──────────────────────────────────────────
# Wörter einer Namensliste zählen nicht als Übernahme, wenn die wörtlich übernommene Folge außer der Liste höchstens
# NAMEN_ANDERE_MAX weitere Wörter hat. Eine Namensliste hat mindestens zwei Einträge (getrennt durch Komma, „und“
# oder „&“); jeder Eintrag hat 2–4 großgeschriebene Wörter, steht wörtlich in der Quelle und in der KI-Liste „namen“
# und enthält kein allgemeines Wort. Sind mehr als NAMEN_ANTEIL_MAX der Wörter Namenswörter, gilt die Ausnahme nicht.
NAMEN_ANDERE_MAX = 3
NAMEN_ANTEIL_MAX = 0.4
_NAMENS_ZUSATZ = {"von", "van", "de", "der", "den", "del", "della", "di", "da", "du", "la", "le", "ten", "ter", "zu", "y"}
_ALLGEMEINE_WOERTER = {
    "fuehrung", "fuehrungen", "ausstellung", "ausstellungen", "konzert", "konzerte", "lesung", "lesungen", "workshop",
    "workshops", "vortrag", "vortraege", "kurs", "kurse", "markt", "maerkte", "party", "abend", "abende", "programm",
    "buehne", "oeffentliche", "oeffentlicher", "grosse", "grosser", "kleine", "kleiner", "neue", "neuer", "festival",
    "show", "tour", "reihe", "sonntag", "familie", "familien", "kinder", "museum", "theater", "kino", "film", "stadt",
}


def _woerter_mit_stelle(text: str) -> list[tuple[str, int, int]]:
    """Wie _woerter, zusätzlich mit Anfang und Ende im (von unsichtbaren Zeichen bereinigten) Text."""
    umgeformt, herkunft = [], []
    for i, zeichen in enumerate(text):
        for z in zeichen.lower().translate(_UMLAUTE):
            umgeformt.append(z)
            herkunft.append(i)
    u = "".join(umgeformt)
    return [(m.group(), herkunft[m.start()], herkunft[m.end() - 1] + 1) for m in re.finditer(r"[a-z0-9]+", u)]


def gueltige_namen(namen: list[str] | None, quelle: str) -> list[str]:
    """
    Einträge der KI-Liste „namen“, die als Namen gelten: 2–4 Wörter, jedes großgeschrieben (Namenszusätze wie „von“
    dürfen klein sein, nicht am Anfang), kein allgemeines Wort, und wörtlich in der Quelle – dort ohne Rücksicht auf
    Groß-/Kleinschreibung gesucht (Theater an der Kö schreibt „HUGO EGON BALDER“), aber an dieser Stelle der Quelle
    ebenfalls großgeschrieben. (rein, testbar)
    """
    quelle = " ".join(ohne_unsichtbare(quelle or "").split())
    klein = quelle.lower()
    gueltig = []

    def gross(woerter: list[str]) -> bool:
        return bool(woerter) and woerter[0][:1].isupper() and all(
            w[:1].isupper() or w.lower() in _NAMENS_ZUSATZ for w in woerter[1:])

    for name in namen or []:
        name = " ".join(ohne_unsichtbare(str(name)).split())
        woerter = name.split(" ")
        if not 2 <= len(woerter) <= 4 or not gross(woerter):
            continue
        # Fundstellen in der Quelle (lower() behält bei deutschen Texten die Länge, auch bei ß; sonst keine Fundstelle)
        # Nur ganze Wörter: vor und nach der Fundstelle kein Buchstabe und keine Ziffer („Anna Schmidt“ nicht in
        # „SUSANNA SCHMIDT“, Cursor-Prüfung Schritt 1, Befund 3)
        ende = len(name)
        stellen = [i for i in range(len(klein)) if klein.startswith(name.lower(), i)
                   and (i == 0 or not klein[i - 1].isalnum())
                   and (i + ende == len(klein) or not klein[i + ende].isalnum())] \
            if len(klein) == len(quelle) else []
        if not any(gross(quelle[i:i + len(name)].split(" ")) for i in stellen):
            continue
        if any(w in _ALLGEMEINE_WOERTER for w in _woerter(name)):
            continue
        gueltig.append(name)
    return gueltig


# Kandidat für eine Aufzählung: großgeschriebene Wörter (Namenszusätze dazwischen erlaubt), getrennt durch Komma,
# „&“ oder „und“; Sternchen der Fettschrift dürfen um einen Eintrag stehen
_GROSS_WORT = r"[A-ZÄÖÜ][\w'’\-]*"  # ohne Punkt: „Wolf.“ am Satzende bleibt „Wolf“
_ZUSATZ = "(?:" + "|".join(sorted(_NAMENS_ZUSATZ, key=len, reverse=True)) + ")"
_EINTRAG = rf"\**{_GROSS_WORT}(?:(?:\s+{_ZUSATZ})*\s+{_GROSS_WORT})*\**"
_TRENNER = r"\s*(?:,|&)\s*(?:und\s+)?|\s+und\s+"
_AUFZAEHLUNG = re.compile(rf"(?<![\w*]){_EINTRAG}(?:(?:{_TRENNER}){_EINTRAG})+(?![\w*])")


def namens_stellen(text: str, namen: list[str]) -> set[int]:
    """
    Indizes (in _woerter(text)) der Wörter, die zu einer Namensliste gehören (Plan E2, Fassung 3): eine Aufzählung
    aus mindestens zwei Einträgen, getrennt durch Komma, „&“ oder „und“, in der JEDER Eintrag ein gültiger Name ist.
    Fehlt ein Eintrag in `namen`, fällt die ganze Aufzählung aus der Ausnahme. Nur vor dem ersten Eintrag dürfen
    großgeschriebene Wörter stehen, die nicht zum Namen gehören („Regisseurin Anna Schmidt, …“); sie zählen nicht
    zur Liste. Die Trenner „und“ gehören zur Liste. (rein, testbar)
    """
    text = ohne_unsichtbare(text or "")
    gueltig = set(namen or [])
    if not gueltig:
        return set()
    stellen = _woerter_mit_stelle(text)
    indizes: set[int] = set()
    for m in _AUFZAEHLUNG.finditer(text):
        teile = [(t.group(), m.start() + t.start()) for t in re.finditer(_EINTRAG, m.group())]
        if len(teile) < 2:
            continue
        spannen = []
        for nr, (eintrag, anfang) in enumerate(teile):
            kern = eintrag.strip("*")
            anfang += eintrag.index(kern) if kern else 0
            woerter = [(w.group(), w.start()) for w in re.finditer(r"\S+", kern)]
            if nr == 0:
                # Vorangestellte Wörter abschneiden, bis ein gültiger Name übrig bleibt (mindestens zwei Wörter)
                for k in range(len(woerter) - 1):
                    if " ".join(w for w, _ in woerter[k:]) in gueltig:
                        anfang += woerter[k][1]
                        kern = kern[woerter[k][1]:]
                        break
            if " ".join(kern.split()) not in gueltig:
                spannen = []
                break
            spannen.append((anfang, anfang + len(kern)))
        if len(spannen) < 2:
            continue
        von, bis = spannen[0][0], spannen[-1][1]
        indizes |= {i for i, (_, a, e) in enumerate(stellen) if a >= von and e <= bis}
    return indizes


def _uebernahmen(text: str, quelle: str) -> list[tuple[int, int]]:
    """Wörtlich übernommene Wortfolgen als (Startindex im Text, Länge), längste je Startposition."""
    a, b = _woerter(text), _woerter(quelle)
    positionen: dict[str, list[int]] = {}
    for j, w in enumerate(b):
        positionen.setdefault(w, []).append(j)
    treffer = []
    for i, w in enumerate(a):
        beste = 0
        for j in positionen.get(w, []):
            n = 0
            while i + n < len(a) and j + n < len(b) and a[i + n] == b[j + n]:
                n += 1
            beste = max(beste, n)
        if beste:
            treffer.append((i, beste))
    return treffer


def _gewertete_uebernahmen(text: str, quelle: str, namen: list[str] | None = None) -> list[tuple[int, int, int]]:
    """
    Wörtliche Übernahmen als (Start, Länge, gezählte Länge). Gezählt wird die ganze Folge; enthält sie eine
    Namensliste und außer ihr höchstens NAMEN_ANDERE_MAX Wörter, zählen nur diese anderen Wörter (Plan E2).
    """
    treffer = _uebernahmen(text, quelle)
    gueltig = gueltige_namen(namen, quelle)
    namens = namens_stellen(text, gueltig) if gueltig else set()
    anzahl = len(_woerter(text))
    if namens and (len(_woerter_mit_stelle(ohne_unsichtbare(text or ""))) != anzahl
                   or len(namens) > NAMEN_ANTEIL_MAX * anzahl):
        namens = set()  # Wortzerlegung weicht ab (Sonderfall) oder zu viele Namen: keine Ausnahme
    ergebnis = []
    for i, n in treffer:
        in_liste = sum(1 for k in range(i, i + n) if k in namens)
        andere = n - in_liste
        ergebnis.append((i, n, andere if in_liste and andere <= NAMEN_ANDERE_MAX else n))
    return ergebnis


def laengste_uebernahme(text: str, quelle: str, namen: list[str] | None = None) -> int:
    """Länge (in Wörtern) der längsten wörtlich übernommenen Wortfolge; Namenslisten nach E2 ausgenommen."""
    return max((g for _, _, g in _gewertete_uebernahmen(text, quelle, namen)), default=0)


def zu_lange_uebernahmen(text: str, quelle: str, namen: list[str] | None = None) -> list[str]:
    """Wortfolgen über MAX_UEBERNAHME Wörtern, die wörtlich aus der Quelle stammen (für die Nachbesserung)."""
    woerter = _woerter(text)
    stellen, bis = [], -1
    for i, n, gezaehlt in _gewertete_uebernahmen(text, quelle, namen):
        if gezaehlt > MAX_UEBERNAHME and i > bis:
            stellen.append(" ".join(woerter[i:i + n]))
            bis = i + n
    return stellen


# ── Vorjahrestexte (Plan Beschreibungen F2, Fassung 2) ────────────────────────────────────────────
_MONATE = r"januar|jan|februar|feb|märz|maerz|mär|april|apr|mai|juni|jun|juli|jul|august|aug|september|sept|sep|oktober|okt|november|nov|dezember|dez"
_WOCHENTAGE = r"montags?|dienstags?|mittwochs?|donnerstags?|freitags?|samstags?|sonnabends?|sonntags?"
# Hinter einer Zahl: Alter, Preis, Anzahl, Dauer, Strecke – dann ist es keine Uhrzeit (Cursor 2. Nachprüfung Schritt 1)
_KEINE_ZEIT = (r"(?![.,]?\d)(?!\s*(?:jahr|j\.|monat|€|euro|eur\b|%|prozent|person|teilnehm|kind|gäst|gaest|min|stund"
               r"|km|meter|m\b|plätz|plaetz|karten|tickets?|leute"
               # Anzahlen ohne Zeitbezug („30-40 werke“, „um 3 säle erweitert“) – Restpunkt Cursor-Prüfung Schritt 2
               r"|werk|säle|saele|räum|raeum|stück|stueck|bild|objekt|arbeit|künstler|kuenstler|song|lied|titel))"
               # … oder ein großgeschriebenes Wort danach („um 3 Säle“, „ab 12 Euro“) – Restpunkt 7, 3. Nachprüfung
               r"(?!\s+(?-i:[A-ZÄÖÜ]))")
# Altersangaben ohne Einheit („FSK ab 12“, „Kinder ab 3“, „für Kinder von 6 bis 12“) – vor der Suche entfernt
_ALTERSANGABE = re.compile(r"\b(?:fsk|kinder\w*|jugendlich\w*|schüler\w*|schueler\w*|alter\w*|altersfreigabe)"
                           r"\s+(?:(?:ab|von|bis)\s+)?\d{1,2}(?:\s*(?:bis|–|-)\s*\d{1,2})?\b"
                           # „Ab 18 erlaubt“ (Restpunkt Cursor-Prüfung Schritt 2)
                           r"|\bab\s+\d{1,2}\s+(?:jahren\s+)?(?:erlaubt|freigegeben|zugelassen|geeignet)\b", re.IGNORECASE)
# Nummern und Bereiche hinter einem Zählwort („Saal 1-2“, „Klasse 5 bis 8“, „für 6-12“, „Kapitel 3-4“) – vor der Suche
# entfernt (Restpunkt Cursor-Prüfung Schritt 2). Steht eine Uhrzeit dahinter („Saal 1 ab 19“, „für 19:30“), bleibt sie.
_ZAEHLWORT = re.compile(r"\b(?:saal|säle|saele|platz|plätze|plaetze|reihe|raum|räume|raeume|halle|bühne|buehne|kapitel"
                        r"|nummer|nr\.?|klasse\w*|stufe|band|bände|baende|teil\w*|akt|akte|folge|runde|level|gruppe|für"
                        r"|fuer)\s+\d{1,2}(?![.,:]?\d)(?:\s*(?:bis|–|-)\s*\d{1,2}(?![.,:]?\d))?", re.IGNORECASE)
_VORJAHR_MUSTER = [
    ("Jahreszahl", re.compile(r"\b(?:19|20)\d{2}\b")),
    ("Datum", re.compile(r"\b\d{1,2}\.\s?\d{1,2}\.|\b\d{1,2}\.\s*(?:" + _MONATE + r")\b", re.IGNORECASE)),
    ("Monat", re.compile(r"\b(?:" + _MONATE + r")\b\.?", re.IGNORECASE)),
    ("Wochentag", re.compile(r"\b(?:" + _WOCHENTAGE + r")\b", re.IGNORECASE)),
    ("Jahreszeit", re.compile(r"\b(?:frühlings?|fruehlings?|frühjahrs?|fruehjahrs?|sommers?|herbst(?:e?s)?|winters?)"
                              r"(?:ferien|monate?n?|zeit|wochenenden?|abende?n?|tage?n?)?\b", re.IGNORECASE)),
    ("Uhrzeit", re.compile(r"\b\d{1,2}(?:[:.]\d{2})?\s*uhr\b|\b\d{1,2}[:.]\d{2}\b|\buhr\b", re.IGNORECASE)),
    ("Öffnungszeit", re.compile(r"\böffnungszeit\w*|\boeffnungszeit\w*|\bgeöffnet\b|\bgeoeffnet\b|\btäglich\b"
                                r"|\btaeglich\b|\bganztägig\w*|\bwerktags?\b|\bfeiertags?\b", re.IGNORECASE)),
    ("Wochenende", re.compile(r"\bwochenende\w*|\bwoche\b", re.IGNORECASE)),
    # Restrisiko der Cursor-Nachprüfung Schritt 1: Zeitspannen ohne „Uhr“, „jeden Tag“, Tageszeiten, Feiertage
    ("Zeitspanne", re.compile(r"\bvon\s+\d{1,2}\s*(?:bis|–|-)\s*\d{1,2}\b" + _KEINE_ZEIT
                              + r"|\b(?:ab|bis|um|gegen)\s+\d{1,2}\b" + _KEINE_ZEIT
                              # bloße Spanne „10–18“ (Restpunkt 6, 3. Nachprüfung)
                              + r"|(?<![\d.,:])\b\d{1,2}\s*[–-]\s*\d{1,2}\b" + _KEINE_ZEIT, re.IGNORECASE)),
    ("Tageszeit", re.compile(r"\bjede[nrms]?\s+(?:tag|abend|morgen|nachmittag|vormittag|nacht)\w*"
                             r"|\b(?:tagsüber|tagsueber|morgens|vormittags|mittags|nachmittags|abends|nachts)\b",
                             re.IGNORECASE)),
    ("Feiertag", re.compile(r"\b(?:zu|an|vor|nach|über|ueber|bis|seit|zwischen|um)\s+(?:de[nmr]\s+)?"
                            r"(?:ostern|pfingsten|weihnachten|silvester|neujahr|karneval|fasching|advent|himmelfahrt"
                            r"|fronleichnam|allerheiligen|nikolaus|rosenmontag|heiligabend|altweiber\w*)\b"
                            r"|\b(?:advents|oster|pfingst|weihnachts|karnevals|faschings)(?:zeit|ferien|wochenenden?"
                            r"|feiertage?n?|tage?n?|sonntage?n?)\b|\b(?:heiligabend|rosenmontag|altweiber(?:fastnacht)?"
                            r"|osterwochenende)\b", re.IGNORECASE)),
    ("Spielzeit", re.compile(r"\bspielzeit\w*|\bsaison\w*|\bspielplan\w*", re.IGNORECASE)),
    ("Zeitbezug", re.compile(r"\bvorjahr\w*|\b(?:letzte[nsm]?|vergangene[nsm]?|nächste[nsm]?|naechste[nsm]?|diese[nsm]?"
                             r"|kommende[nsm]?|folgende[nsm]?|übernächste[nsm]?|neue[nsm]?)\s+jahr\w*"
                             r"|\bheuer\b|\bheute\b|\bmorgen\b|\bbald\b|\bdemnächst\b|\bab\s+sofort\b"
                             r"|\bdiesmal\b|\berstmals\b|\bdiesjährig\w*|\bwieder\s+da\b", re.IGNORECASE)),
]


def vorjahr_verstoesse(text: str) -> list[str]:
    """
    Zeitangaben, die ein Vorjahrestext nicht enthalten darf: Jahr, Datum, Monat, Wochentag, Jahreszeit, Uhrzeit,
    Öffnungszeiten, Wochenende, Spielzeit/Saison, „Vorjahr“, „kommendes Jahr“ … (F2; Jahreszeit bis Spielzeit nach
    Cursor-Prüfung Schritt 1, Befund 1), Zeitspanne, Tageszeit und Feiertag (Restrisiko der Nachprüfung). Lieber zu
    viel finden: ein Fund führt nur zur Nachbesserung. (rein)
    """
    text = _ZAEHLWORT.sub(" ", _ALTERSANGABE.sub(" ", ohne_unsichtbare(text or "").replace("**", "")))
    funde = []
    for art, muster in _VORJAHR_MUSTER:
        m = muster.search(text)
        if m:
            funde.append(f"{art}: „{m.group().strip()}“")
    return funde


NACHBESSERUNGEN = 2  # Plan Beschreibungen E2: zwei Nachbesserungsversuche (vorher einer)


def umschreiben(client, event: dict, url: str, quelltext: str, vorjahr_erlaubt: bool = False) -> dict:
    """
    Haiku schreibt die Beschreibung; Ergebnis mit Prüfungen (Belege, wörtliche Übernahme, Vorjahr).
    vorjahr_erlaubt: nur True, wenn die Seite die eigene Event-Seite der Quelle ist (Veranstalter-Stücke, F2). Dann
    darf ein Text aus einer Vorjahresseite entstehen, wenn er keine Zeitangaben enthält; sonst wird er verworfen.
    """
    eingabe = (f"Event: {event['titel']}\nDatum: {event['datum']} {event.get('uhrzeit') or ''}\n"
               f"Ort: {event.get('ort')}\nQuelle: {url}\n\nText der Quelle:\n{quelltext[:9000]}")
    verlauf = [{"role": "user", "content": eingabe}]
    daten: dict = {}
    nachbesserungen = 0
    for versuch in range(NACHBESSERUNGEN + 1):
        antwort = client.messages.create(
            model=MODELL, max_tokens=2500, system=SYSTEM,
            output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
            messages=verlauf,
        )
        roh = next(b.text for b in antwort.content if b.type == "text")
        daten = json.loads(roh)
        if not daten.get("passt") or versuch == NACHBESSERUNGEN:
            break
        text = daten.get("beschreibung") or ""
        hinweise = []
        stellen = zu_lange_uebernahmen(text, quelltext, daten.get("namen"))
        if stellen:
            hinweise.append("Diese Stellen sind wörtlich aus der Quelle übernommen. Formuliere sie mit eigenen Worten "
                            "um (gleicher Inhalt; Namen dürfen als Liste bleiben, aber nicht im übernommenen Satz):\n- "
                            + "\n- ".join(stellen))
        if daten.get("vorjahr") and vorjahr_erlaubt and (funde := vorjahr_verstoesse(text)):
            hinweise.append("Die Seite zeigt eine frühere Ausgabe. Entferne alle Zeitangaben und alles, was sich "
                            "geändert haben kann (Programm, Mitwirkende, Preise, Öffnungszeiten, Anzahlen):\n- "
                            + "\n- ".join(funde))
        if not hinweise:
            break
        # Nächster Durchgang: beanstandete Stellen neu formulieren lassen
        nachbesserungen += 1
        verlauf += [
            {"role": "assistant", "content": roh},
            {"role": "user", "content": "\n\n".join(hinweise) + "\n\nGib die vollständige Antwort erneut aus."},
        ]
    if nachbesserungen:
        daten["nachgebessert"] = nachbesserungen
    # Fettschrift prüfen (Plan E8): übrig gebliebene ** oder mehr als 8 Paare → alle ** weg, der Text bleibt
    text, daten["fett"] = fett_pruefen(daten.get("beschreibung") or "")
    daten["beschreibung"] = text
    belege = daten.get("belege") or []
    daten["belege_ok"] = sum(1 for z in belege if belegt(z, quelltext))
    daten["belege_gesamt"] = len(belege)
    daten["uebernahme_woerter"] = laengste_uebernahme(text, quelltext, daten.get("namen"))
    daten["vorjahr"] = bool(daten.get("vorjahr"))
    daten["vorjahr_funde"] = vorjahr_verstoesse(text) if daten["vorjahr"] else []
    # Vorjahrestext: nur auf der eigenen Event-Seite und ohne Zeitangaben (F2)
    vorjahr_ok = not daten["vorjahr"] or (vorjahr_erlaubt and not daten["vorjahr_funde"])
    # Freigabe: passt, mind. 2 Belege wörtlich gefunden, höchstens 7 Wörter am Stück übernommen, Vorjahr geprüft
    daten["freigegeben"] = bool(daten.get("passt") and text.strip() and daten["belege_ok"] >= 2
                                and daten["uebernahme_woerter"] <= MAX_UEBERNAHME and vorjahr_ok)
    return daten


# ── Ablauf ─────────────────────────────────────────────────────────────────────────────────────────

def stichprobe(anzahl: int, seed: int = 7) -> list[dict]:
    """Zufällige Rausgegangen-Events, je Ort höchstens eines."""
    from database.client import get_supabase_client
    from pipeline.rausgegangen_nachziehen import _rausgegangen_eintraege

    alle = _rausgegangen_eintraege(get_supabase_client())
    random.Random(seed).shuffle(alle)
    gewaehlt, orte = [], set()
    for e in alle:
        if e.get("ort") not in orte:
            orte.add(e.get("ort"))
            gewaehlt.append(e)
        if len(gewaehlt) == anzahl:
            break
    return gewaehlt


def orte_webseiten() -> dict[str, str]:
    from database.client import get_supabase_client

    db, ergebnis, start = get_supabase_client(), {}, 0
    while True:
        seite = db.table("orte").select("name,webseite").range(start, start + 999).execute().data or []
        for o in seite:
            if o.get("webseite"):
                ergebnis[re.sub(r"[^a-z0-9]", "", o["name"].lower().translate(_UMLAUTE))] = o["webseite"]
        if len(seite) < 1000:
            return ergebnis
        start += 1000


def event_bearbeiten(client, event: dict, webseiten: dict[str, str], cache: dict) -> dict:
    """Quelle suchen und Beschreibung schreiben. Ergebnis-Dict mit 'freigegeben', 'beschreibung', 'quelle_url'."""
    eintrag = {"id": event["id"], "slug": event.get("slug"), "titel": event["titel"], "datum": event["datum"],
               "ort": event.get("ort"), "bisher": event.get("beschreibung"), "weg": None}
    website = ort_website(event.get("ort") or "", event.get("adresse"), webseiten, cache)
    eintrag["ort_website"] = website
    fund = None
    if website and not _gesperrt(website):
        fund = event_seite_auf_website(website, event)
        if fund:
            eintrag["weg"] = "Website des Orts"
    if not fund:
        fund = event_seite_aus_suche(client, event)
        if fund:
            eintrag["weg"] = "Websuche"
    if fund:
        url, text = fund
        eintrag["quelle_url"] = url
        eintrag["quelltext"] = text[:9000]
        try:
            eintrag.update(umschreiben(client, event, url, text))
        except Exception as e:
            eintrag["fehler"] = f"{type(e).__name__}: {e}"
    return eintrag


def probe(anzahl: int) -> None:
    import anthropic

    ORDNER.mkdir(parents=True, exist_ok=True)
    client = anthropic.Anthropic()
    webseiten, cache = orte_webseiten(), _cache_laden()
    ergebnisse = []
    for nr, event in enumerate(stichprobe(anzahl), 1):
        logger.info("[%d/%d] %s (%s)", nr, anzahl, event["titel"][:50], event.get("ort"))
        ergebnisse.append(event_bearbeiten(client, event, webseiten, cache))
        (ORDNER / "probe.json").write_text(json.dumps(ergebnisse, ensure_ascii=False, indent=1), encoding="utf-8")
    bericht_schreiben(ergebnisse)


# Reihenfolge im Lauf (Plan Beschreibungen E4): erst die in diesem Lauf neu aufgenommenen Termine (jedes Datum), dann
# die nächsten BESCHREIBUNG_TAGE, dann der Rückstand nach Datum. Die frühere Grenze „Fern nur Rang 1–2, höchstens 100“
# (Plan Quellen-Ausbau 5.3, Q14) entfällt; das Zeitbudget je Weg (main.py) hält den Lauf unter dem Workflow-Limit.
BESCHREIBUNG_TAGE = 60
# Nachversuch (E3): ein Termin ohne brauchbaren Text gilt nach so vielen Tagen seit der letzten Suche wieder als offen
NACHVERSUCH_TAGE = 30
GRUPPEN = ("neu", "nah", "rueckstand")
_OFFEN_SPALTEN = ("id,titel,ort,adresse,datum,datum_bis,uhrzeit,slug,beschreibung,quelle_name,quelle_url,erstellt_am,"
                  "beschreibung_gesucht_am,beschreibung_quelle,beschreibung_vorjahr")


def _fenster_ende():
    """Letzter Tag der Gruppe „nah“ (heute + BESCHREIBUNG_TAGE) als ISO-Datum."""
    from datetime import date, timedelta
    return (date.today() + timedelta(days=BESCHREIBUNG_TAGE)).isoformat()


def _nachversuch_grenze() -> str:
    """
    Erster Tag, an dem eine Suche noch als frisch gilt (heute − NACHVERSUCH_TAGE + 1), als ISO-Datum. Eine Suche vor
    diesem Tag liegt NACHVERSUCH_TAGE oder länger zurück (Plan E3: „30 Tage oder länger“). Tag der Suche in UTC.
    """
    from datetime import date, timedelta
    return (date.today() - timedelta(days=NACHVERSUCH_TAGE - 1)).isoformat()


def nachversuch_offen(event: dict, grenze: str) -> bool:
    """
    Plan E3 (Fassung 3): offen ist ein Termin, der noch nie gesucht wurde, oder dessen letzte Suche vor `grenze` liegt
    und der einen Vorjahrestext trägt oder keinen Quellentext und weniger als KURZ Zeichen hat. (rein, testbar)
    """
    gesucht = event.get("beschreibung_gesucht_am")
    if not gesucht:
        return True
    if str(gesucht)[:10] >= grenze:  # jünger als NACHVERSUCH_TAGE
        return False
    if event.get("beschreibung_vorjahr"):
        return True
    return not event.get("beschreibung_quelle") and len((event.get("beschreibung") or "").strip()) < KURZ


def _zeit(wert):
    """ISO-Zeitstempel aus der DB als datetime (None bei leer oder unlesbar)."""
    from datetime import datetime
    try:
        return datetime.fromisoformat(str(wert)) if wert else None
    except ValueError:
        return None


def gruppe(termine: list[dict], neu_ab=None) -> str:
    """
    E4: „neu“, wenn ein Termin in diesem Lauf angelegt wurde (erstellt_am ≥ neu_ab, Beginn des Laufs in main.py), sonst
    „nah“, wenn der früheste Termin in den nächsten BESCHREIBUNG_TAGE liegt (laufende Ausstellungen eingeschlossen),
    sonst „rueckstand“. (rein, testbar)
    """
    if neu_ab is not None and any((t := _zeit(e.get("erstellt_am"))) and t >= neu_ab for e in termine):
        return "neu"
    erster = min((e.get("datum") or "") for e in termine)
    return "nah" if erster <= _fenster_ende() else "rueckstand"


def reihenfolge(gruppen_liste: list[list[dict]], neu_ab=None) -> tuple[list[list[dict]], dict[str, int]]:
    """E4: Gruppen (Stücke oder einzelne Termine) nach neu → nah → Rückstand, innerhalb nach Datum. (rein, testbar)"""
    zahlen = {g: 0 for g in GRUPPEN}
    mit_gruppe = []
    for termine in gruppen_liste:
        g = gruppe(termine, neu_ab)
        zahlen[g] += 1
        mit_gruppe.append((GRUPPEN.index(g), min((e.get("datum") or "") for e in termine), termine))
    mit_gruppe.sort(key=lambda t: (t[0], t[1]))
    return [t[2] for t in mit_gruppe], zahlen


def _offene_zeilen(db, rausgegangen: bool, auch_gesuchte: bool = False) -> list[dict]:
    """
    Künftige, sichtbare Termine für die Beschreibungssuche (E3/E4), seitenweise, jedes Datum. Von der Redaktion
    geschriebene Texte (redaktion_felder) und Termine mit Quellentext (außer Vorjahrestexten) bleiben außen vor.
    rausgegangen=True: nur Rausgegangen; sonst Veranstalter-Events mit eigener URL (Rausgegangen-Detailseiten sind
    gesperrt). auch_gesuchte: nur für Probeläufe – ohne die Regel „gesucht / 30 Tage“.
    """
    grenze = _nachversuch_grenze()
    zeilen, start = [], 0
    while True:
        abfrage = (
            db.table("events").select(_OFFEN_SPALTEN)
            .or_(laeuft_noch_filter())  # läuft noch (Plan Ausstellungen 4.2)
            .eq("abgelehnt", False)
            # Feldschutz (Plan Admin-Dashboard 4.4 Teil A): von der Redaktion geschriebene Beschreibung nicht ersetzen
            .not_.contains("redaktion_felder", ["beschreibung"])
            .or_("beschreibung_quelle.is.null,beschreibung_vorjahr.eq.true")
        )
        if not auch_gesuchte:
            abfrage = abfrage.or_(f"beschreibung_gesucht_am.is.null,beschreibung_gesucht_am.lt.{grenze}")
        if rausgegangen:
            abfrage = abfrage.or_("quelle_name.ilike.*rausgegangen*,quelle_url.ilike.*rausgegangen.de*")
        else:
            abfrage = (abfrage.not_.is_("quelle_url", "null")
                       .not_.ilike("quelle_name", "*rausgegangen*")
                       .not_.ilike("quelle_url", "*rausgegangen.de*"))
        seite = abfrage.order("datum").order("id").range(start, start + 999).execute().data or []
        zeilen += seite
        start += 1000
        if len(seite) < 1000:
            break
    # Länge des Texts lässt sich in PostgREST nicht filtern – die 30-Tage-Regel wird hier vollständig geprüft
    return zeilen if auch_gesuchte else [e for e in zeilen if nachversuch_offen(e, grenze)]


def offene_rausgegangen_events(db, limit: int, neu_ab=None) -> list[dict]:
    """Offene Rausgegangen-Termine (E3), in der Reihenfolge neu → nah → Rückstand (E4), höchstens `limit`."""
    geordnet, zahlen = reihenfolge([[e] for e in _offene_zeilen(db, rausgegangen=True)], neu_ab)
    logger.info("Beschreibungen (Rausgegangen): %d offen – neu %d, nah %d, Rückstand %d (Plan E4)",
                len(geordnet), zahlen["neu"], zahlen["nah"], zahlen["rueckstand"])
    return [g[0] for g in geordnet[:limit]]


def beschreibungen_nachziehen(limit: int = 40, sicherung: bool = False, max_sekunden: int | None = None,
                              neu_ab=None) -> int:
    """
    Sucht für Rausgegangen-Events eine Veranstalter-Quelle und ersetzt die Beschreibung, wenn der neue Text
    alle Prüfungen besteht. Ohne Fund bleibt der bisherige Text. Jedes bearbeitete Event bekommt
    beschreibung_gesucht_am, damit es nicht erneut gesucht wird.
    max_sekunden: Zeitbudget im Scraper-Lauf – danach aufhören, der Rest kommt im nächsten Lauf (die Events
    behalten kein beschreibung_gesucht_am). Cursor-Prüfung 24.11.2026: ohne Budget konnten 1000 × ~25 s allein das
    Workflow-Limit von 240 Minuten sprengen.
    neu_ab: Beginn des Laufs (datetime, UTC) – in diesem Lauf angelegte Termine kommen zuerst (E4).

    Returns:
        Anzahl der Events mit neuer Beschreibung
    """
    import anthropic
    from datetime import datetime, timezone

    from database.client import get_supabase_client

    db = get_supabase_client()
    events = offene_rausgegangen_events(db, limit, neu_ab)
    if not events:
        logger.info("Beschreibungen: keine offenen Rausgegangen-Events")
        return 0
    client = anthropic.Anthropic()
    webseiten, cache = orte_webseiten(), _cache_laden()
    sicherungsdatei = ORDNER / f"sicherung_{datetime.now():%Y%m%d_%H%M%S}.jsonl"
    neu = 0
    beginn = time.monotonic()
    for nr, event in enumerate(events, 1):
        if max_sekunden and time.monotonic() - beginn > max_sekunden:
            logger.info("Beschreibungen (Rausgegangen): Zeitbudget erreicht nach %d von %d Events", nr - 1, len(events))
            break
        logger.info("Beschreibung [%d/%d]: %s (%s)", nr, len(events), event["titel"][:50], event.get("ort"))
        try:
            eintrag = event_bearbeiten(client, event, webseiten, cache)
        except Exception as e:
            logger.error("Beschreibung für '%s' fehlgeschlagen: %s", event["titel"][:40], e)
            continue
        update = {"beschreibung_gesucht_am": datetime.now(timezone.utc).isoformat()}
        if eintrag.get("freigegeben"):
            update["beschreibung"] = ohne_unsichtbare(eintrag["beschreibung"]).strip()
            update["beschreibung_quelle"] = eintrag["quelle_url"]
            update["beschreibung_vorjahr"] = False  # Websuche: Vorjahrestexte sind hier nie freigegeben (F2)
        try:
            if sicherung and "beschreibung" in update:
                ORDNER.mkdir(parents=True, exist_ok=True)
                with sicherungsdatei.open("a", encoding="utf-8") as f:
                    zeile = {"id": event["id"], "beschreibung": event.get("beschreibung")}
                    f.write(json.dumps(zeile, ensure_ascii=False) + "\n")
            db.table("events").update(update).eq("id", event["id"]).execute()
            if "beschreibung" in update:
                neu += 1
                logger.info("Neue Beschreibung (%d Zeichen) aus %s", len(update["beschreibung"]), eintrag["quelle_url"])
        except Exception as e:
            logger.error("Speichern der Beschreibung für '%s' fehlgeschlagen: %s", event["titel"][:40], e)
    logger.info("Beschreibungen: %d von %d Events mit neuem Text", neu, len(events))
    return neu


# ── Veranstalter-Events: Quelle ist die eigene Event-Seite ────────────────────────────────────────────

# Ein vorhandener Text wird nur ersetzt, wenn er fehlt, kurz ist oder der neue länger ist
KURZ = 200


# Abfrageparameter, die nur Datum/Zeit oder Tracking tragen – alles andere (zakk ?event=…, Tonhalle ?productId=…)
# kennzeichnet die Veranstaltung und bleibt Teil der Seite
# cHash: TYPO3-Prüfsumme je Termin (Theater an der Kö …/02-01-2027_16-00?cHash=…, Probelauf Plan Beschreibungen
# Schritt 1) – sie kennzeichnet keine Veranstaltung
_NUR_TERMIN_PARAMETER = {"date", "datum", "time", "uhrzeit", "zeit", "stamp", "timestamp", "acontext", "ref", "fbclid",
                         "chash"}


_TERMIN_SEGMENT = re.compile(r"\d{4}-\d{2}(-\d{2})?|\d{2}-\d{2}-\d{4}(_\d{2}-\d{2})?")


def _seiten_pfad(url: str) -> str:
    """
    Event-Seite ohne Termin-Anteile: ohne YYYY-MM(-DD)- und TT-MM-JJJJ(_HH-MM)-Segmente (Theater an der Kö
    …/elternabend/13-05-2027_20-00, Plan Beschreibungen E7) und ohne Datums-/Zeit-/Tracking-Parameter.
    /programm/spielplan/2026-11/blutbuch/3072/ → …/blutbuch/3072; kunstpalast …/open-studio/?date=…&time=… → …/open-studio;
    zakk /event-detail?event=16368 bleibt mit ?event=16368 (die Kennung steckt dort in der Abfrage).
    """
    from urllib.parse import parse_qsl

    teile = urlparse(url or "")
    pfad = "/".join(t for t in teile.path.split("/") if t and not _TERMIN_SEGMENT.fullmatch(t))
    abfrage = sorted((k, v) for k, v in parse_qsl(teile.query)
                     if k.lower() not in _NUR_TERMIN_PARAMETER and not k.lower().startswith("utm_"))
    zusatz = ("?" + "&".join(f"{k}={v}" for k, v in abfrage)) if abfrage else ""
    return f"{teile.netloc.removeprefix('www.')}/{pfad}{zusatz}"


def _stueck_schluessel(event: dict) -> tuple[str, str, str]:
    """
    Ein Stück = gleicher Titel am gleichen Ort UND dieselbe Seite beim Veranstalter. Allgemeine Titel wie
    „Öffentliche Führung“ (Kunstpalast: eine Seite je Ausstellung) bleiben so getrennt; Termine desselben Stücks
    in verschiedenen Monaten (Schauspielhaus) landen zusammen.
    """
    return (" ".join(_woerter(event.get("titel") or "")), " ".join(_woerter(event.get("ort") or "")),
            _seiten_pfad(event.get("quelle_url") or ""))


def sammel_pfade(events: list[dict]) -> set[str]:
    """
    Seiten, auf die Termine mit VERSCHIEDENEN Titeln verlinken – Kalender, Spielpläne, Programmübersichten (z. B. die
    Rückfall-URL eines Scrapers ohne Einzel-Link: d.live /events/eventkalender, Schauspielhaus-Spielplan). Das ist
    keine Event-Seite; daraus wird kein Text geschrieben (Cursor-Review 12.11.2026). (rein, testbar)
    """
    titel_je_pfad: dict[str, set[str]] = {}
    for e in events:
        if e.get("quelle_url"):
            # Nur der Titel vor einem „|“ zählt („PINK FLAMINGOS | Stationen der Filmgeschichte“ = „PINK FLAMINGOS“)
            kopf = re.split(r"\s+\|\s+", e.get("titel") or "")[0]
            titel_je_pfad.setdefault(_seiten_pfad(e["quelle_url"]), set()).add(" ".join(_woerter(kopf)))
    return {pfad for pfad, titel in titel_je_pfad.items() if len(titel) > 1 or pfad.endswith("/")}


def stuecke_bilden(events: list[dict]) -> list[list[dict]]:
    """Gruppiert Termine nach Stück, früheste Stücke zuerst; innerhalb des Stücks nach Datum. (rein, testbar)"""
    gruppen: dict[tuple[str, str, str], list[dict]] = {}
    for e in events:
        if not e.get("quelle_url") or not _stueck_schluessel(e)[0]:
            continue
        gruppen.setdefault(_stueck_schluessel(e), []).append(e)
    stuecke = [sorted(g, key=lambda e: (e.get("datum") or "", e.get("uhrzeit") or "")) for g in gruppen.values()]
    return sorted(stuecke, key=lambda g: g[0].get("datum") or "")


def ersetzen_erlaubt(alt: str | None, neu: str) -> bool:
    """Neuer Quellentext ersetzt den bisherigen, wenn der fehlt, kurz ist (meist geratener KI-Text) oder kürzer ist."""
    alt = (alt or "").strip()
    return bool(neu.strip()) and (len(alt) < KURZ or len(neu.strip()) > len(alt))


def offene_veranstalter_events(db, auch_gesuchte: bool = False) -> list[dict]:
    """
    Offene Veranstalter-Termine (E3), jedes Datum (E4): nicht von Rausgegangen (dort ist die Detailseite gesperrt), mit
    eigener Event-URL, ohne Quellentext (außer Vorjahrestexten), noch nie oder vor mehr als NACHVERSUCH_TAGE gesucht.
    auch_gesuchte: nur für Probeläufe – auch Termine, die gerade erst gesucht wurden (Plan Beschreibungen, Schritt 1).
    """
    return _offene_zeilen(db, rausgegangen=False, auch_gesuchte=auch_gesuchte)


def nachversuch_sinnvoll(stueck: list[dict], sammel: set[str]) -> bool:
    """
    E3: Ein Stück, dessen Termine alle schon gesucht wurden (reiner Nachversuch), lohnt sich nicht auf einer Sammelseite
    oder einer gesperrten Domain – das ändert sich nicht. Erstsuchen bleiben immer drin (sie werden markiert). (rein)
    """
    if any(not e.get("beschreibung_gesucht_am") for e in stueck):
        return True
    url = stueck[0].get("quelle_url") or ""
    return _seiten_pfad(url) not in sammel and not _gesperrt(url)


def text_ersetzen(termin: dict, eintrag: dict) -> bool:
    """
    Ersetzt der freigegebene Text den des Termins? E3 Fassung 3: Ein Vorjahrestext wird nur durch einen Text mit
    vorjahr = false ersetzt, dann aber immer; sonst gilt ersetzen_erlaubt. (rein, testbar)
    """
    if not eintrag.get("freigegeben"):
        return False
    if termin.get("beschreibung_vorjahr"):
        return not eintrag.get("vorjahr")
    return ersetzen_erlaubt(termin.get("beschreibung"), eintrag["beschreibung"])


def alle_event_seiten(db) -> list[dict]:
    """Titel und quelle_url aller künftigen Events (für sammel_pfade)."""
    from datetime import date

    zeilen, start = [], 0
    while True:
        seite = (
            db.table("events").select("titel,quelle_url")
            .or_(laeuft_noch_filter()).not_.is_("quelle_url", "null")  # läuft noch (Plan Ausstellungen 4.2)
            .range(start, start + 999).execute()
        ).data or []
        zeilen += seite
        start += 1000
        if len(seite) < 1000:
            return zeilen


def stueck_bearbeiten(client, stueck: list[dict]) -> dict:
    """Erste abrufbare Event-URL des Stücks laden und umschreiben. Ergebnis wie event_bearbeiten."""
    event = stueck[0]
    eintrag = {"id": event["id"], "titel": event["titel"], "datum": event["datum"], "ort": event.get("ort"),
               "bisher": event.get("beschreibung"), "weg": "Event-Seite des Veranstalters", "termine": len(stueck)}
    woerter = titel_woerter(event["titel"])
    eintrag["abruf"] = "fehler"
    for url in list(dict.fromkeys(e["quelle_url"] for e in stueck))[:2]:
        if _gesperrt(url) or not robots_erlaubt(url):
            # Endgültig: robots.txt oder Sperrliste – das Stück gilt als gesucht
            eintrag["abruf"] = "gesperrt" if eintrag["abruf"] == "fehler" else eintrag["abruf"]
            continue
        html = seite_laden(url)
        if not html:
            continue  # Netzfehler o. Ä. – bleibt „fehler“, das Stück bleibt offen
        eintrag["abruf"] = "gelesen"
        text = seiten_text(html)
        # Zu wenig Text oder Titel nicht auf der Seite: nicht dieses Event (z. B. nur ein Kalender per JavaScript)
        if len(text) < 200 or (woerter and titel_treffer(text, woerter) < 0.5):
            continue
        eintrag["quelle_url"] = url
        eintrag["quelltext"] = text[:9000]
        try:
            # Eigene Event-Seite der Quelle: ein Vorjahrestext ist hier zulässig (F2)
            eintrag.update(umschreiben(client, event, url, text, vorjahr_erlaubt=True))
        except Exception as e:
            # KI-Aufruf gescheitert (z. B. API-Fehler): Stück offen lassen, der nächste Lauf versucht es erneut
            eintrag["fehler"] = f"{type(e).__name__}: {e}"
            eintrag["abruf"] = "fehler"
            logger.warning("Umschreiben für '%s' fehlgeschlagen – bleibt offen: %s", event["titel"][:40], e)
        break
    return eintrag


def veranstalter_nachziehen(max_stuecke: int = 150, sicherung: bool = False, probe: bool = False,
                            max_sekunden: int | None = None, probe_quellen: list[str] | None = None,
                            neu_ab=None) -> int:
    """
    Beschreibungen für Veranstalter-Events aus der eigenen Event-Seite – ein Text pro Stück, für alle Termine.
    probe=True: nichts schreiben, nur Bericht (data/beschreibung_quellen/probe_veranstalter.md).
    max_sekunden: Zeitbudget (im Scraper-Lauf, der Workflow hat insgesamt 75 Minuten) – danach aufhören,
    der Rest kommt im nächsten Lauf (noch nicht gesuchte Termine bleiben offen).
    probe_quellen: nur mit probe=True – Teilwörter von Quellennamen; die Stichprobe nimmt dann gleich viele Stücke je
    Quelle, auch schon gesuchte (Probelauf Plan Beschreibungen, Schritt 1).
    neu_ab: Beginn des Laufs (datetime, UTC) – Stücke mit einem in diesem Lauf angelegten Termin kommen zuerst (E4).

    Returns:
        Anzahl der Termine mit neuer Beschreibung
    """
    import anthropic
    from datetime import datetime, timezone

    from database.client import get_supabase_client

    db = get_supabase_client()
    # Reihenfolge neu → nah → Rückstand (E4), alles im selben Zeitbudget
    auch = bool(probe and probe_quellen)
    sammel = sammel_pfade(alle_event_seiten(db))
    stuecke = [st for st in stuecke_bilden(offene_veranstalter_events(db, auch_gesuchte=auch))
               if auch or nachversuch_sinnvoll(st, sammel)]
    stuecke, zahlen = reihenfolge(stuecke, neu_ab)
    logger.info("Beschreibungen (Veranstalter): %d offene Stücke – neu %d, nah %d, Rückstand %d (Plan E4)",
                len(stuecke), zahlen["neu"], zahlen["nah"], zahlen["rueckstand"])
    if probe and probe_quellen:
        je = -(-max_stuecke // len(probe_quellen))
        gewaehlt = []
        for teil in probe_quellen:
            treffer = [st for st in stuecke if teil.lower() in (st[0].get("quelle_name") or "").lower()
                       and _seiten_pfad(st[0]["quelle_url"]) not in sammel]
            gewaehlt += treffer[:je]
        stuecke = gewaehlt
    elif probe:
        # Breite Stichprobe: je Quelle höchstens zwei Stücke
        gewaehlt, je_quelle = [], {}
        for st in stuecke:
            q = st[0].get("quelle_name")
            if je_quelle.get(q, 0) < 2:
                gewaehlt.append(st)
                je_quelle[q] = je_quelle.get(q, 0) + 1
        stuecke = gewaehlt
    stuecke = stuecke[:max_stuecke]
    if not stuecke:
        logger.info("Beschreibungen: keine offenen Veranstalter-Events")
        return 0
    client = anthropic.Anthropic()
    sicherungsdatei = ORDNER / f"sicherung_veranstalter_{datetime.now():%Y%m%d_%H%M%S}.jsonl"
    ergebnisse, neu = [], 0
    beginn = time.monotonic()
    for nr, stueck in enumerate(stuecke, 1):
        if max_sekunden and time.monotonic() - beginn > max_sekunden:
            logger.info("Beschreibungen (Veranstalter): Zeitbudget erreicht nach %d Stücken", nr - 1)
            break
        logger.info("Stück [%d/%d]: %s (%s, %d Termine)", nr, len(stuecke), stueck[0]["titel"][:50],
                    stueck[0].get("ort"), len(stueck))
        if _seiten_pfad(stueck[0]["quelle_url"]) in sammel:
            # Kalender/Spielplan statt Event-Seite: kein Text, aber als gesucht markieren (ändert sich nicht)
            eintrag = {"id": stueck[0]["id"], "titel": stueck[0]["titel"], "datum": stueck[0]["datum"],
                       "ort": stueck[0].get("ort"), "bisher": stueck[0].get("beschreibung"), "termine": len(stueck),
                       "weg": "Sammel-Seite (übersprungen)", "abruf": "sammelseite"}
        else:
            try:
                eintrag = stueck_bearbeiten(client, stueck)
            except Exception as e:
                logger.error("Beschreibung für '%s' fehlgeschlagen: %s", stueck[0]["titel"][:40], e)
                continue
        eintrag["quelle_name"] = stueck[0].get("quelle_name")
        ergebnisse.append(eintrag)
        if probe:
            continue
        if eintrag.get("abruf") == "fehler":
            # Netzfehler: nichts markieren, der nächste Lauf versucht es erneut
            logger.info("Seite nicht erreichbar – Stück bleibt offen: %s", stueck[0]["titel"][:50])
            continue
        jetzt = datetime.now(timezone.utc).isoformat()
        for e in stueck:
            update = {"beschreibung_gesucht_am": jetzt}
            if text_ersetzen(e, eintrag):
                update["beschreibung"] = ohne_unsichtbare(eintrag["beschreibung"]).strip()
                update["beschreibung_quelle"] = eintrag["quelle_url"]
                # Markiert Texte aus einer Vorjahresseite für den Nachversuch (F2, E3)
                update["beschreibung_vorjahr"] = bool(eintrag.get("vorjahr"))
            try:
                if sicherung and "beschreibung" in update:
                    ORDNER.mkdir(parents=True, exist_ok=True)
                    with sicherungsdatei.open("a", encoding="utf-8") as f:
                        f.write(json.dumps({"id": e["id"], "beschreibung": e.get("beschreibung")}, ensure_ascii=False) + "\n")
                db.table("events").update(update).eq("id", e["id"]).execute()
                neu += "beschreibung" in update
            except Exception as ex:
                logger.error("Speichern der Beschreibung für '%s' fehlgeschlagen: %s", e["titel"][:40], ex)
    if probe:
        bericht_schreiben(ergebnisse, datei="probe_veranstalter.md", art="Veranstalter-Stücke")
    logger.info("Beschreibungen (Veranstalter): %d Termine mit neuem Text aus %d Stücken", neu, len(stuecke))
    return neu


def nur_umschreiben() -> None:
    """Gefundene Quellen aus probe.json erneut umschreiben (ohne neue Suche/Abrufe)."""
    import anthropic

    client = anthropic.Anthropic()
    ergebnisse = json.loads((ORDNER / "probe.json").read_text(encoding="utf-8"))
    for e in ergebnisse:
        if e.get("quelltext"):
            for feld in ("passt", "grund", "beschreibung", "belege", "nachgebessert", "fehler"):
                e.pop(feld, None)
            try:
                e.update(umschreiben(client, e, e["quelle_url"], e["quelltext"]))
            except Exception as ex:
                e["fehler"] = f"{type(ex).__name__}: {ex}"
    (ORDNER / "probe.json").write_text(json.dumps(ergebnisse, ensure_ascii=False, indent=1), encoding="utf-8")
    bericht_schreiben(ergebnisse)


def bericht_schreiben(ergebnisse: list[dict], datei: str = "probe.md", art: str = "Rausgegangen-Events") -> None:
    """Markdown zum Gegenlesen: alter Text, Quelle, neuer Text, Prüfwerte."""
    ORDNER.mkdir(parents=True, exist_ok=True)
    frei = [e for e in ergebnisse if e.get("freigegeben")]
    zeilen = [f"# Probelauf Event-Beschreibungen ({len(ergebnisse)} {art})\n",
              f"- Quelle gefunden: {sum(1 for e in ergebnisse if e.get('quelle_url'))}",
              f"  - über Website des Orts: {sum(1 for e in ergebnisse if e.get('weg') == 'Website des Orts')}",
              f"  - über Websuche: {sum(1 for e in ergebnisse if e.get('weg') == 'Websuche')}",
              f"  - Event-Seite des Veranstalters: {sum(1 for e in ergebnisse if e.get('quelle_url') and e.get('weg') == 'Event-Seite des Veranstalters')}",
              f"- Neuer Text freigegeben (passt, belegt, eigener Wortlaut): {len(frei)}\n"]
    for e in ergebnisse:
        zeilen.append(f"## {e['titel']}\n{e['datum']} · {e['ort']}" + (f" · {e['quelle_name']}" if e.get("quelle_name") else "")
                      + (f" · {e['termine']} Termine" if e.get("termine") else "") + "\n")
        zeilen.append(f"**Bisher:** {e.get('bisher') or '–'}\n")
        if not e.get("quelle_url"):
            zeilen.append(f"**Keine Quelle gefunden** (Website des Orts: {e.get('ort_website') or 'keine'})\n")
            continue
        zeilen.append(f"**Quelle ({e['weg']}):** {e['quelle_url']}\n")
        if e.get("fehler"):
            zeilen.append(f"**Fehler:** {e['fehler']}\n")
            continue
        status = ("✅ freigegeben" if e.get("freigegeben") else "❌ nicht freigegeben") + \
            (f" (nachgebessert ×{e['nachgebessert']})" if e.get("nachgebessert") else "")
        zeilen.append(f"**{status}** – passt: {e.get('passt')}, Belege: {e.get('belege_ok')}/{e.get('belege_gesamt')}, "
                      f"längste wörtliche Übernahme: {e.get('uebernahme_woerter')} Wörter"
                      + (f", Fett: {e['fett']}" if "fett" in e else "")
                      + (f", Vorjahr (Funde: {', '.join(e.get('vorjahr_funde') or []) or 'keine'})" if e.get("vorjahr") else "")
                      + (f", Namen: {', '.join(e.get('namen') or [])}" if e.get("namen") else "")
                      + f". {e.get('grund') or ''}\n")
        if e.get("beschreibung"):
            zeilen.append("**Neu:**\n\n" + "\n".join("> " + z for z in e["beschreibung"].splitlines()) + "\n")
    (ORDNER / datei).write_text("\n".join(zeilen), encoding="utf-8")
    print("\n".join(zeilen[:6]))
    print(f"Bericht: {ORDNER / datei}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Event-Beschreibungen aus Veranstalter-Quellen (Probelauf)")
    parser.add_argument("--probe", type=int, default=20, help="Anzahl Events im Probelauf")
    parser.add_argument("--nur-umschreiben", action="store_true", help="Quellen des letzten Probelaufs neu umschreiben")
    parser.add_argument("--nachziehen", type=int, metavar="N",
                        help="N offene Rausgegangen-Events bearbeiten und in die Datenbank schreiben (mit Sicherung)")
    parser.add_argument("--probe-veranstalter", type=int, metavar="N", help="Probelauf: N Veranstalter-Stücke, schreibt nichts")
    parser.add_argument("--probe-quellen", metavar="A,B",
                        help="Mit --probe-veranstalter: nur diese Quellen (Teilwörter), auch schon gesuchte Stücke")
    parser.add_argument("--veranstalter", type=int, metavar="N",
                        help="N offene Veranstalter-Stücke bearbeiten und in die Datenbank schreiben (mit Sicherung)")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    for laut in ("httpx", "anthropic"):
        logging.getLogger(laut).setLevel(logging.WARNING)
    if args.probe_veranstalter:
        quellen = [q.strip() for q in (args.probe_quellen or "").split(",") if q.strip()] or None
        veranstalter_nachziehen(max_stuecke=args.probe_veranstalter, probe=True, probe_quellen=quellen)
    elif args.veranstalter:
        veranstalter_nachziehen(max_stuecke=args.veranstalter, sicherung=True)
    elif args.nachziehen:
        beschreibungen_nachziehen(limit=args.nachziehen, sicherung=True)
    elif args.nur_umschreiben:
        nur_umschreiben()
    else:
        probe(args.probe)


if __name__ == "__main__":
    main()
