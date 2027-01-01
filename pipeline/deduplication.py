"""
deduplication.py – DiesDasDüsseldorf
In-Memory-Deduplizierung der Event-Liste vor dem Datenbank-Schreiben.

Zwei Regeln:
1. Doppelte Events (gleicher Titel + Datum + Ort) werden gemergt statt
   verworfen: Fehlende Felder des ersten Eintrags werden aus dem
   Duplikat ergänzt.
2. Beim bild_url wird ein Rausgegangen-Bild immer durch ein Bild einer
   anderen Quelle ersetzt, sofern vorhanden.
3. Hauptquelle ist die Quelle mit dem besseren Rang (pipeline/quellen_rang.py: Haus vor Ticketverkauf vor
   Portalen vor Aggregatoren vor Rausgegangen; Plan docs/plan-quellen-ausbau-2026-11-23.md, 4.2).

Erstellt: 2026-03-05
"""
import logging
import re
from typing import Optional

from pipeline.ortsnamen import einheitlicher_name, ortsname_vereinheitlichen
from pipeline.stadtteil_mapper import ALLE_STADTTEILE, PLZ_STADTTEIL
from pipeline.unsichtbare_zeichen import ohne_unsichtbare
from pipeline.quellen_rang import HAUS, PORTAL, QUELLEN_FELD, TICKETVERKAUF, quellen_eintrag, quellen_rang, quellen_vereinigen

logger = logging.getLogger(__name__)

# Felder die bei Duplikaten ergänzt werden dürfen (wenn None/leer)
_ANREICHERBARE_FELDER: list[str] = [
    "abgesagt",  # False → True, wenn eine Quelle die Absage meldet (z. B. „ENTFÄLLT!“ im Titel)
    "adresse",
    "uhrzeit",
    "beschreibung",
    "preis",
    "bild_url",
    "instagram_location_id",
    "kategorie",
    "ticket_url",  # Ticket-Link des Hauses (Plan Quellen-Ausbau 5.5.2, P1): die bessere Quelle zuerst, sonst ergänzen
    "uhrzeit_hinweis",  # Öffnungszeiten einer Ausstellung (VisitDüsseldorf), wenn das Haus keine nennt (Plan Ausst. 4.1)
]

# Erkennung von Rausgegangen-Bildern
_RAUSGEGANGEN_MUSTER = re.compile(r"rausgegangen", re.IGNORECASE)


def _ist_rausgegangen_bild(bild_url: Optional[str]) -> bool:
    """
    Erkennt ob eine Bild-URL von Rausgegangen stammt.

    Rausgegangen nutzt imageflow.rausgegangen.de als CDN
    und s3.eu-central-1.amazonaws.com/rausgegangen als Ursprung.

    Args:
        bild_url: Zu prüfende Bild-URL

    Returns:
        True wenn die URL von Rausgegangen stammt
    """
    if not bild_url:
        return False
    return bool(_RAUSGEGANGEN_MUSTER.search(bild_url))


# "stadtfuehrung" ersetzt beim Zusammenführen eine allgemeine Kategorie aus einem Kalender
# (z.B. Visit-Düsseldorf-Kalender "kultur" → Führungs-Scraper "stadtfuehrung").
# Eine thematische Kategorie (food, nightlife, outdoor) nur, wenn die Kategorie von einer Quelle
# stammt, die ausschließlich Führungen liefert. Solche Scraper setzen dafür im Event das interne
# Feld KATEGORIE_FEST_FELD = True (wird nicht gespeichert) – keine Kopplung über Quellennamen.
KATEGORIE_FEST_FELD = "_kategorie_fest"
_ALLGEMEINE_KATEGORIEN = {"kultur", "sonstiges"}
_THEMEN_KATEGORIEN = {"food", "nightlife", "outdoor"}


def kategorie_ersetzen(bisher: Optional[str], neu: Optional[str], neu_fest: bool = False) -> bool:
    """True, wenn die neue Kategorie die bisherige ersetzen soll (statt nur leere Felder zu füllen)."""
    if neu != "stadtfuehrung" or not bisher or bisher == neu:
        return False
    if bisher in _ALLGEMEINE_KATEGORIEN:
        return True
    return bisher in _THEMEN_KATEGORIEN and neu_fest


def _uhrzeit(event: dict) -> Optional[str]:
    """Uhrzeit als HH:MM ("20:00:00" → "20:00"), leer → None."""
    wert = event.get("uhrzeit")
    return str(wert)[:5] if wert else None


# ── Ähnlichkeit: dasselbe Event aus zwei Quellen mit abweichendem Titel oder Ortsnamen ─────────
# Beispiele (2026-11-09): „Sibel Schick im Gespräch“ in „zakk - Zentrum für Aktion, Kultur und
# Kommunikation“ und „zakk – Studio“; „European Outdoor Film Tour 2026 - EOFT“ und „… 26/27 – EOFT“
# im Savoy Theater – jeweils gleiche Zeit.

# Wörter, die einen Ort nicht unterscheiden (Raum- und Gattungsbezeichnungen, Stadt)
_ORT_FUELLWOERTER = {
    "zentrum", "fuer", "und", "the", "das", "der", "die", "im", "in", "am", "an", "auf", "von", "duesseldorf",
    "dusseldorf", "neuss", "ratingen", "halle", "saal", "studio", "raum", "buehne", "club", "bar", "kulturzentrum",
    "theater", "kino", "e", "v", "ev", "gmbh", "stadtbuecherei", "zentralbibliothek", "foyer", "kleiner", "grosser",
    "kleine", "grosse", "obergeschoss", "eg", "og",
}
# Wörter, die einen Titel nicht unterscheiden
_TITEL_FUELLWOERTER = {
    "der", "die", "das", "den", "dem", "des", "ein", "eine", "und", "im", "in", "am", "an", "mit", "von", "zu", "zum",
    "zur", "auf", "fuer", "the", "a", "an", "of", "and", "feat", "ft", "live", "tour", "presents", "praesentiert",
}
_UMLAUTE = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


def _woerter(text: str) -> list[str]:
    """Ohne unsichtbare Zeichen („NEIN\u00adhorn“ = „NEINhorn“), klein, Umlaute ausgeschrieben, nur Buchstaben/Ziffern."""
    return re.findall(r"[a-z0-9]+", ohne_unsichtbare(text or "").lower().translate(_UMLAUTE))


def ort_kern(ort: str) -> set[str]:
    """Unterscheidende Wörter eines Ortsnamens („zakk – Studio“ → {"zakk"})."""
    return {w for w in _woerter(ort) if w not in _ORT_FUELLWOERTER and len(w) > 1}


def titel_kern(titel: str) -> set[str]:
    """Unterscheidende Wörter eines Titels ohne Zahlen und Füllwörter („… Tour 26/27 – EOFT“ → {…, "eoft"})."""
    return {w for w in _woerter(titel) if w not in _TITEL_FUELLWOERTER and not w.isdigit() and len(w) > 1}


# Trenner zwischen Titel und Zusatz („S.O.S. EISBERG | Filmreihe … – Black Box im Filmmuseum“)
# bzw. Original- und deutschem Titel („RONJA RÖVARDOTTER · RONJA RÄUBERTOCHTER“)
_TITEL_TRENNER = re.compile(r"\s+[|·]\s+")


# Städte und Stadtteile: ein Titelteil nur aus diesen Wörtern ist eine Ortsangabe, kein Titel. VisitDüsseldorf schreibt
# „Titanic: Eine Immersive Reise | Düsseldorf | …“ – der Teil „Düsseldorf“ passte als einzelnes langes Wort zu jedem
# Titel mit „Düsseldorf“ (Adress-Vorschläge „Rather Kreuzweg 106“ für Schatzsuchen und Lesungen, 22.12.2026)
# Stadtteile aus der vollständigen Liste (Cursor-Befund: Stockum, Niederkassel, Reisholz fehlten in PLZ_STADTTEIL)
_ORTS_WOERTER: set[str] = {"duesseldorf", "dusseldorf", "neuss", "ratingen", "nrw"} | {
    w for name in (*ALLE_STADTTEILE, *PLZ_STADTTEIL.values()) for w in _woerter(name) if len(w) > 2}


def _titel_teile(titel: str, mit_ort: bool = False) -> list[set[str]]:
    """Kernwörter der einzelnen Titelteile (nur wenn der Titel Trenner enthält); reine Ortsangaben fallen weg
    (mit_ort=True: bleiben, nur zum Zählen)."""
    teile = [titel_kern(t) for t in _TITEL_TRENNER.split(titel or "")]
    return [t for t in teile if t and (mit_ort or not t <= _ORTS_WOERTER)] if len(teile) > 1 else []


def _teile_passen(a: set[str], b: set[str]) -> bool:
    """Gleicher Titelteil – auch wenn einer ein einzelnes, längeres Wort ist („BACKROOMS“ ⊂ „BACKROOMS (Extended Cut)“)."""
    a, b = _genitiv_angleichen(a, b)  # Cursor-Befund 2 (22.12.2026)
    if a == b:
        return True
    klein, gross = sorted((a, b), key=len)
    return klein <= gross and (len(klein) >= 2 or len(next(iter(klein))) >= 5)


def _ort_haus_regel(a: dict, b: dict) -> Optional[bool]:
    """
    Regel über die Ortszuordnung (Plan docs/plan-locations-2026-11-18.md, 3.4) – None heißt: Namensvergleich.
    Die internen Felder _haus_id/_kette setzt pipeline/ort_zuordnung.annotieren(); ohne geladene Häuser fehlen sie,
    und es gilt der heutige Namensvergleich (z. B. in rausgegangen_nachziehen.py).
    - gleiche ort_id → gleicher Ort
    - beide zugeordnet, verschiedene Häuser → verschiedener Ort
    - gleiches Haus, verschiedene Säle → Namensvergleich („zakk – Studio“ ~ „zakk - Zentrum für …“)
    - verschiedene Häuser an derselben Adresse (Straße + Hausnummer) zur selben Uhrzeit → gleicher Ort
      (27.11.2026: Bilker Bunker und Schleuse Zwei, beide Aachener Str. 39; Rausgegangen listet denselben Talk
      unter beiden Namen). Andere Uhrzeit bleibt getrennt (Talk 19:00 im Bunker, Barabend 20:00 in der S2).
    - Kette auf einer Seite, andere ohne ort_id → nur bei passender Adresse
    """
    id_a, id_b = a.get("ort_id"), b.get("ort_id")
    haus_a, haus_b = a.get("_haus_id"), b.get("_haus_id")
    if id_a and id_b and id_a == id_b:
        return True
    if haus_a and haus_b:
        if haus_a == haus_b:
            return None
        from pipeline.ort_zuordnung import adresse_passt
        return bool(_uhrzeit(a) and _uhrzeit(a) == _uhrzeit(b) and adresse_passt(a.get("adresse"), b.get("adresse")))
    if (a.get("_kette") and not id_b) or (b.get("_kette") and not id_a):
        from pipeline.ort_zuordnung import adresse_passt
        return adresse_passt(a.get("adresse"), b.get("adresse"))
    return None


def _ort_passt(a: dict, b: dict) -> bool:
    """Gemeinsamer Ortskern („zakk – Studio“ ~ „zakk - Zentrum für …“); ohne Kern muss der Ortsname gleich sein."""
    regel = _ort_haus_regel(a, b)
    if regel is not None:
        return regel
    # Gleicher einheitlicher Name (pipeline/ortsnamen.py) = gleicher Ort – auch ohne gemeinsames Kernwort
    # („Zentrum für Aktion, Kultur und Kommunikation“ ~ „zakk“, „Dusseldorf, Germany“ ~ „Düsseldorf“)
    if einheitlicher_name(a.get("ort")) and einheitlicher_name(a.get("ort")) == einheitlicher_name(b.get("ort")):
        return True
    ort_a, ort_b = ort_kern(a.get("ort") or ""), ort_kern(b.get("ort") or "")
    if ort_a and ort_b:
        return bool(ort_a & ort_b)
    return _woerter(a.get("ort") or "") == _woerter(b.get("ort") or "")


def _titel_passt(a: dict, b: dict) -> bool:
    """Fast gleicher Titel (Schreibweise, Zusatz, Original-/deutscher Titel, Jahresangabe)."""
    titel_a, titel_b = titel_kern(a.get("titel") or ""), titel_kern(b.get("titel") or "")
    if not titel_a or not titel_b:
        return False
    # Genitiv-s vor allen Vergleichen angleichen (Gleichheit, Teilmenge, Jaccard; Cursor-Befund 2, 22.12.2026)
    titel_a, titel_b = _genitiv_angleichen(titel_a, titel_b)
    if titel_a == titel_b:
        return True
    # Titel mit Zusatz bzw. Original-/deutschem Titel: Teile einzeln vergleichen
    teile_a = _titel_teile(a.get("titel") or "") or [titel_a]
    teile_b = _titel_teile(b.get("titel") or "") or [titel_b]
    # Teile vergleichen, sobald ein Titel mehrere Teile hat – gezählt vor dem Wegfall reiner Ortsangaben, damit
    # „BACKROOMS | Düsseldorf“ weiter zu „BACKROOMS (Extended Cut)“ passt
    getrennt = any(len(_titel_teile(t.get("titel") or "", mit_ort=True)) > 1 for t in (a, b))
    if getrennt and any(_teile_passen(x, y) for x in teile_a for y in teile_b):
        return True
    klein, gross = sorted((titel_a, titel_b), key=len)
    # Ein Titel enthält den anderen ganz („Sibel Schick“ ⊂ „Sibel Schick im Gespräch“) – mindestens 2 Wörter
    if len(klein) >= 2 and klein <= gross:
        return True
    return len(titel_a & titel_b) / len(titel_a | titel_b) >= 0.75


def _titel_ohne_ort_passt(a: dict, b: dict) -> bool:
    """
    Plan Scraper-Nachlauf 2026-12-22, E3: Titel passen, wenn man die Wörter der Ortsnamen beider Zeilen und Städte/
    Stadtteile streicht. PRINZ schreibt „Leise rieselt der Schmäh 2026 – Roncalli’s Apollo Varieté“, VisitDüsseldorf
    „Leise rieselt der Schmäh - Wiener Kaffeehaus …“ – gleicher Tag, gleiche Zeit, aber unter 75 % gleiche Wörter.
    Streng: je Titel bleiben mindestens 2 Kernwörter, und jedes Kernwort des kürzeren Titels steht im längeren – gleich
    oder als Ende eines zusammengesetzten Worts (_wort_enthalten, „Food“ ~ „XFood“). Bei gleich vielen Kernwörtern
    reicht eine der beiden Richtungen, damit das Ergebnis nicht von der Reihenfolge abhängt. Nur für die
    Dubletten-Prüfung (aehnliches_event: gleicher Tag, passender Ort, Uhrzeitregeln), nicht in _titel_passt – die
    Adress-Ergänzung prüft keinen Ort.
    """
    ort = ort_kern(a.get("ort") or "") | ort_kern(b.get("ort") or "") | _ORTS_WOERTER
    titel_a = titel_kern(a.get("titel") or "") - ort
    titel_b = titel_kern(b.get("titel") or "") - ort
    if len(titel_a) < 2 or len(titel_b) < 2:
        return False
    def gedeckt(klein: set[str], gross: set[str]) -> bool:
        return all(_wort_enthalten(w, gross) for w in klein)

    if len(titel_a) == len(titel_b):
        return gedeckt(titel_a, titel_b) or gedeckt(titel_b, titel_a)
    klein, gross = sorted((titel_a, titel_b), key=len)
    return gedeckt(klein, gross)


# Kürzestes Wort, das als Ende eines zusammengesetzten Worts zählt („Food“ in „XFood“, „Tour“ wäre Füllwort)
_KOMPOSITUM_MIN = 4


def _wort_enthalten(wort: str, menge: set[str]) -> bool:
    """
    Wort in der Menge – oder als Ende eines zusammengesetzten Worts („food“ ⊂ „xfood“, „markt“ ⊂ „weihnachtsmarkt“).
    01.01.2027: VisitDüsseldorf „Flingern kulinarisch – Die Food Tour“ und PRINZ „XFood Tour – Flingern kulinarisch |
    Adventure World Tours“, täglich 15:00 am Bahnhof Flingern, blieben getrennt. Nur in _titel_ohne_ort_passt (dort
    gelten gleicher Tag, passender Ort, Uhrzeitregeln und je Titel mindestens zwei Kernwörter), nicht in _titel_passt.
    """
    if wort in menge:
        return True
    return len(wort) >= _KOMPOSITUM_MIN and any(len(v) > len(wort) and v.endswith(wort) for v in menge)


def _genitiv_angleichen(a: set[str], b: set[str]) -> tuple[set[str], set[str]]:
    """
    Genitiv-s gleich behandeln: „Dialoge zu Gregor Schneiders Haus“ (Kunsthalle) und „… zu Gregor Schneider. Haus“
    (Rausgegangen) hatten 5 von 7 gleichen Wörtern und blieben getrennt (22.12.2026). Ein Wort mit angehängtem „s“
    zählt als das Wort ohne, wenn der andere Titel genau dieses Wort enthält.
    Bewusst auch Plural-s („Talks“/„Talk“, „Abends“/„Abend“, Cursor-Befund 1): Dubletten verlangen zusätzlich
    denselben Tag, einen passenden Ort und passende Uhrzeit – zwei Titel, die sich nur darin unterscheiden, sind dort
    dasselbe Event.
    """
    def angleichen(x: set[str], y: set[str]) -> set[str]:
        return {w[:-1] if w.endswith("s") and len(w) > 4 and w[:-1] in y and w not in y else w for w in x}
    return angleichen(a, b), angleichen(b, a)


# Wie weit dürfen Uhrzeiten zweier Quellen auseinanderliegen und trotzdem dasselbe Event meinen (Einlass/Beginn)?
ZEIT_TOLERANZ_MINUTEN = 120


def ist_aggregator(event: dict) -> bool:
    """
    True für Quellen, die Termine nur weitergeben (Rang ≥ 2: Ticketverkauf, Portale, Aggregatoren, Rausgegangen),
    False für Veranstalter (Rang 1). Dort ist die Uhrzeit oft der Einlass statt des Beginns (Shinedown: d-live 19:30,
    Rausgegangen 18:30) – bei Abweichungen gilt die Zeit des Veranstalters. Rang: pipeline/quellen_rang.py.
    """
    return quellen_rang(event) >= TICKETVERKAUF


def _quelle(event: dict) -> str:
    return (event.get("quelle_name") or "").strip().lower()


def zeit_abstand(a: dict, b: dict) -> Optional[int]:
    """Abstand der Uhrzeiten in Minuten; None, wenn bei einem die Uhrzeit fehlt."""
    za, zb = _uhrzeit(a), _uhrzeit(b)
    if not za or not zb:
        return None
    try:
        ha, ma = (int(x) for x in za.split(":"))
        hb, mb = (int(x) for x in zb.split(":"))
    except ValueError:
        return None
    return abs((ha * 60 + ma) - (hb * 60 + mb))


def aehnliches_event(a: dict, b: dict) -> bool:
    """
    Dasselbe Event trotz abweichender Schreibweise? Gleiches Datum, gemeinsamer Ortskern, fast gleicher Titel – und:
    - gleiche Uhrzeit, oder
    - verschiedene Quellen: Uhrzeiten höchstens ZEIT_TOLERANZ_MINUTEN auseinander (Einlass vs. Beginn) oder eine fehlt,
    - oder ein Titel trug einen Absage-/Status-Zusatz („ENTFÄLLT! …“) und bei einem fehlt die Uhrzeit.
    Dieselbe Quelle mit anderer Uhrzeit bleibt ein weiterer Termin.
    """
    if not a.get("datum") or a.get("datum") != b.get("datum"):
        return False
    if not _ort_passt(a, b):
        return False
    andere_quelle = bool(_quelle(a) and _quelle(b) and _quelle(a) != _quelle(b))
    if not (_titel_passt(a, b) or _titel_ohne_ort_passt(a, b) or (andere_quelle and _bandname_enthalten(a, b))):
        return False
    zeit_a, zeit_b = _uhrzeit(a), _uhrzeit(b)
    if zeit_a and zeit_a == zeit_b:
        return True
    if andere_quelle:
        abstand = zeit_abstand(a, b)
        return abstand is None or abstand <= ZEIT_TOLERANZ_MINUTEN
    return bool((a.get(TITEL_STATUS_FELD) or b.get(TITEL_STATUS_FELD)) and (not zeit_a or not zeit_b))


# Einzelwörter, die als ganzer Titel zu allgemein sind, um einen längeren Titel sicher zuzuordnen
_ALLGEMEINE_EINZELTITEL = {
    "konzert", "party", "fuehrung", "workshop", "lesung", "vortrag", "ausstellung", "flohmarkt", "markt",
    "vernissage", "kabarett", "comedy", "karaoke", "quiz", "brunch", "tanzabend", "disco",
}


def _bandname_enthalten(a: dict, b: dict) -> bool:
    """
    Ein Titel ist ein einzelnes, prägnantes Wort und steckt im längeren Titel der anderen Quelle:
    „SHINEDOWN“ (Rausgegangen) ~ „SHINEDOWN – Dance Kid Dance Act II – Düsseldorf, Mitsubishi Electric Halle“
    (AllEvents). Nur zwischen verschiedenen Quellen und bei gleichem Ort/Tag (prüft aehnliches_event).
    """
    titel_a, titel_b = titel_kern(a.get("titel") or ""), titel_kern(b.get("titel") or "")
    if not titel_a or not titel_b:
        return False
    klein, gross = sorted((titel_a, titel_b), key=len)
    if len(klein) != 1:
        return False
    wort = next(iter(klein))
    return len(wort) >= 5 and wort not in _ALLGEMEINE_EINZELTITEL and wort in gross


# ── Gleiche Quell-Adresse ───────────────────────────────────────────────────────────────────────────────
# Dasselbe Event unter anderem Titel (26.11.2026: „Bryson Tiller, Majid Jordan in Düsseldorf“, „Bryson Tiller at
# Mitsubishi Electric Halle“, „Bryson Tiller – Bryson Tiller Presents: The Neo Trapsoul Tour“ – alle mit der Seite
# …/event/bryson-tiller-presents-the-neo-trapsoul-tour, 20:00). Sammeladressen dürfen dabei nicht zählen: die Messe
# nennt für alle Messen dieselbe Übersichtsseite, das Savoy nur seine Startseite.
_URL_WORT_UMLAUT = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})
_URL_FUELLWORTE = {
    "duesseldorf", "dusseldorf", "neuss", "ratingen", "event", "events", "tickets", "ticket", "live", "tour", "konzert",
    "programm", "veranstaltung", "veranstaltungen", "halle", "theater", "show", "with", "mit", "der", "die", "das",
    "und", "the", "and", "2026", "2027",
}


def _url_woerter(text: str) -> set[str]:
    # Ohne unsichtbare Zeichen: „NEIN\u00adhorn“ zerfiele sonst in „nein“ + „horn“ (Search-Console-Plan, Befund 2)
    woerter = re.split(r"[^a-z0-9]+", ohne_unsichtbare(text or "").lower().translate(_URL_WORT_UMLAUT))
    return {w for w in woerter if len(w) >= 4 and w not in _URL_FUELLWORTE and not w.isdigit()}


def url_ist_eigen(url: str, titel: str) -> bool:
    """
    Ist die Adresse die eigene Seite dieses Events? Ja, wenn Pfad oder Abfrage eine Kennnummer tragen (mindestens vier
    Ziffern, keine Jahreszahl) oder ein markantes Titelwort enthalten. Startseiten und Übersichtsseiten zählen nicht.
    """
    teil = re.sub(r"^[a-z]+://[^/?#]+", "", (url or "").strip().lower())
    if not teil.strip("/"):
        return False
    if any(not re.fullmatch(r"(19|20)\d\d", z) for z in re.findall(r"(?<!\d)\d{4,}(?!\d)", teil)):
        return True
    return bool(_url_woerter(teil) & _url_woerter(titel))


def _host(url: str) -> str:
    treffer = re.match(r"^[a-z]+://(?:www\.)?([^/?#]+)", url.lower())
    return treffer.group(1) if treffer else ""


def quell_urls(event: dict) -> set[str]:
    """quelle_url und alle URLs aus `quellen` (Datenbank) bzw. `_quellen` (im Lauf), ohne Schrägstrich am Ende."""
    urls = {event.get("quelle_url")}
    for q in [*(event.get("quellen") or []), *(event.get(QUELLEN_FELD) or [])]:
        if isinstance(q, dict):
            urls.add(q.get("url"))
    return {u.strip().rstrip("/") for u in urls if isinstance(u, str) and u.strip()}


def gleiche_eigene_url(a: dict, b: dict) -> bool:
    """Gleiche Uhrzeit (bei beiden gesetzt) und eine gemeinsame Quell-Adresse, die für beide Titel die eigene ist."""
    if not _uhrzeit(a) or _uhrzeit(a) != _uhrzeit(b):
        return False
    # Zwei verschiedene Hauptadressen beim selben Anbieter = zwei Seiten = zwei Events (26.11.2026: zakk-Workshops
    # „Wort“ und „Körper“ am selben Abend, beim einen stand die Adresse des anderen fälschlich in `quellen`)
    ha, hb = (a.get("quelle_url") or "").strip().rstrip("/"), (b.get("quelle_url") or "").strip().rstrip("/")
    if ha and hb and ha != hb and _host(ha) == _host(hb):
        return False
    gemeinsam = quell_urls(a) & quell_urls(b)
    return any(url_ist_eigen(u, a.get("titel") or "") and url_ist_eigen(u, b.get("titel") or "") for u in gemeinsam)


def ist_laufzeit(event: dict) -> bool:
    """Mehrtägig: datum_bis nach datum (Ausstellung, Festival)."""
    bis, von = event.get("datum_bis"), event.get("datum")
    return bool(bis and von and str(bis)[:10] > str(von)[:10])


def laufzeit_und_termin(a: dict, b: dict) -> bool:
    """
    Ausstellung (Laufzeit) und ein Einzeltermin mit Uhrzeit sind nicht dasselbe Event, auch bei gleichem Titel, Ort und
    Tag (Vernissage, Eröffnung, Führung am Beginn-Tag) – im Lauf dieselbe Regel wie beim Speichern
    (database/client._laufzeit_und_termin, Cursor-Befunde 35/36/38; Plan Ausstellungen, D14).
    """
    lang_a, lang_b = ist_laufzeit(a), ist_laufzeit(b)
    if lang_a == lang_b:
        return False
    return _uhrzeit(b if lang_a else a) is not None


_UMLAUTE = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


def titel_norm(titel: str) -> str:
    """Titel für den Vergleich: ohne unsichtbare Zeichen, klein, Umlaute ausgeschrieben, nur Buchstaben und Ziffern
    (wie database/client)."""
    return " ".join(re.findall(r"[a-z0-9]+", ohne_unsichtbare(titel or "").lower().translate(_UMLAUTE)))


def spannen_treffer(bestand: list[dict], event: dict, rang=quellen_rang) -> Optional[dict]:
    """
    Rausgegangen-Tageskopie einer Ausstellung (Plan Ausstellungen 4.4): die eine Ausstellung des Hauses, in deren
    Spanne der Tag liegt – Rang Haus bis Portal (D33: auch VisitDüsseldorf, das Ausstellungen ohne Hausquelle als
    Laufzeit liefert; Sammelquellen wie PRINZ und Rausgegangen selbst nicht), Laufzeit ohne Uhrzeit, Titel normalisiert gleich (nicht _titel_passt: das träfe
    auch „K21 Ausstellungseröffnung: Thomas Schütte“), dasselbe Haus (_haus_id, ohne Zuordnung _ort_passt).
    Uhrzeit der Kopie egal (Nr. 30: sie trägt die Öffnungszeit). Mehrere passende Spannen → None (nicht mischen).
    rang: Rang einer Zeile – im Lauf quellen_rang, für gespeicherte Zeilen rang_gespeichert über quelle_name.
    """
    tag, titel = str(event.get("datum") or "")[:10], titel_norm(event.get("titel") or "")
    if not tag or not titel:
        return None
    passend = []
    for k in bestand:
        if k is event or not ist_laufzeit(k) or _uhrzeit(k) or rang(k) > PORTAL:
            continue
        if not (str(k["datum"])[:10] <= tag <= str(k["datum_bis"])[:10]) or titel_norm(k.get("titel") or "") != titel:
            continue
        haus_k, haus_e = k.get("_haus_id"), event.get("_haus_id")
        if (haus_k and haus_e and haus_k != haus_e) or (not (haus_k and haus_e) and not _ort_passt(k, event)):
            continue
        passend.append(k)
    return passend[0] if len(passend) == 1 else None


# ── Spielzeiten (Plan Scraper-Nachlauf 2026-12-22, Schritt 6, F4 = A) ─────────────────────────────────────────────────
# Häuser, die nur die Spielzeit einer Show nennen (eine Zeile mit Laufzeit), während Portale und Sammelquellen die
# einzelnen Vorstellungen mit Uhrzeit liefern. Die Vorstellungen gehen in die Spielzeit, ihre Uhrzeiten in den Hinweis.
# Feste Liste, keine Unterkategorie-Regel: Theater mit Spielzeit-Zeilen bleiben außen vor.
SPIELZEIT_HAEUSER: frozenset[str] = frozenset({"Roncalli's Apollo Varieté"})
_VORSTELLUNGEN = "Vorstellungen"
_HOECHSTENS_ZEITEN = 4


# Hinweis einer Zeitfenster-Ausstellung (scraper/tier1/visitduesseldorf.HINWEIS_ZEITFENSTER, Plan Scraper-Nachlauf
# Schritt 7) – deren Tageskopien anderer Quellen (Kulturportal, PRINZ, Rausgegangen: „Titanic: Eine Immersive Reise |
# Düsseldorf | …“ zu 10:00) gehören wie Apollo-Vorstellungen in die eine Zeile (Cursor-Prüfung D12–D14, Befund 1).
HINWEIS_ZEITFENSTER = "Zeitfenster-Tickets"


def ist_spielzeit(event: dict) -> bool:
    """
    Laufzeit, in die Vorstellungen/Tageskopien gemischt werden (die Uhrzeit zählt nicht): Haus aus SPIELZEIT_HAEUSER
    oder Zeitfenster-Ausstellung (Hinweis „Zeitfenster-Tickets“). Ein anderer Hinweis bleibt dabei stehen
    (vorstellungen_hinweis, database/client._spielzeit_hinweis_update).
    """
    if not ist_laufzeit(event):
        return False
    return ((event.get("quelle_name") or "").strip() in SPIELZEIT_HAEUSER
            or (event.get("uhrzeit_hinweis") or "").strip() == HINWEIS_ZEITFENSTER)


def _kern_enthalten(spielzeit: dict, vorstellung: dict) -> bool:
    """Der Titelkern der Spielzeit (≥ 2 Wörter) steckt ganz im Kern der Vorstellung („Leise rieselt der Schmäh“ ⊂ …)."""
    kern = titel_kern(spielzeit.get("titel") or "")
    return len(kern) >= 2 and kern <= titel_kern(vorstellung.get("titel") or "")


def spielzeit_treffer(bestand: list[dict], event: dict, rang=quellen_rang) -> Optional[dict]:
    """
    Die eine Spielzeit (SPIELZEIT_HAEUSER), in die eine Vorstellung gehört: Vorstellung mit Uhrzeit, ohne Laufzeit, aus
    Rang Portal oder schlechter (VisitDüsseldorf, PRINZ, AllEvents, Rausgegangen); Tag in der Spanne, Ort passt, Titel
    passt (_titel_passt, _titel_ohne_ort_passt oder Kern der Spielzeit im Kern der Vorstellung). Genau eine Spielzeit,
    sonst None. rang: Rang der Vorstellung.
    """
    tag = str(event.get("datum") or "")[:10]
    if not tag or not _uhrzeit(event) or ist_laufzeit(event) or rang(event) < PORTAL:
        return None
    passend = [
        k for k in bestand
        if k is not event and ist_spielzeit(k) and str(k["datum"])[:10] <= tag <= str(k["datum_bis"])[:10]
        and _ort_passt(k, event)
        and (_titel_passt(k, event) or _titel_ohne_ort_passt(k, event) or _kern_enthalten(k, event))
    ]
    return passend[0] if len(passend) == 1 else None


def _zeit_text(hhmm: str) -> str:
    """„19:30“ → „19.30“, „14:00“ → „14“."""
    stunde, minute = hhmm.split(":")
    return str(int(stunde)) if minute == "00" else f"{int(stunde)}.{minute}"


def vorstellungen_zeiten(hinweis: Optional[str]) -> list[str]:
    """Uhrzeiten (HH:MM) aus einem Regel-Hinweis „Vorstellungen u. a. 14, 18 und 19.30 Uhr“; sonst leer (Befund 8)."""
    if not hinweis or not hinweis.startswith(_VORSTELLUNGEN):
        return []
    return sorted({f"{int(h):02d}:{m or '00'}" for h, m in re.findall(r"\b(\d{1,2})(?:\.(\d{2}))?\b", hinweis)
                   if int(h) < 24})


def vorstellungen_hinweis(alt: Optional[str], zeiten) -> Optional[str]:
    """
    uhrzeit_hinweis einer Spielzeit: vereinigt die Uhrzeiten mit denen eines vorhandenen Regel-Hinweises (Anfang
    „Vorstellungen“), sortiert, höchstens vier – „Vorstellungen u. a. 14, 18 und 19.30 Uhr“. Ein anderer Hinweis
    (Redaktion, Quelle) bleibt stehen. Ohne Zeiten bleibt der alte Hinweis.
    """
    if alt and not alt.startswith(_VORSTELLUNGEN):
        return alt
    alle = sorted(set(vorstellungen_zeiten(alt)) | {str(z)[:5] for z in zeiten if z})[:_HOECHSTENS_ZEITEN]
    if not alle:
        return alt
    texte = [_zeit_text(z) for z in alle]
    liste = texte[0] if len(texte) == 1 else ", ".join(texte[:-1]) + " und " + texte[-1]
    return f"{_VORSTELLUNGEN} u. a. {liste} Uhr"


def _spielzeiten_mischen(ergebnis: list[dict]) -> list[dict]:
    """
    Zweiter Durchgang nach dem Hauptdurchgang (Cursor-Befund 6: VisitDüsseldorf, PRINZ und AllEvents laufen vor dem
    Apollo). Jede passende Vorstellung fällt aus dem Ergebnis; die Spielzeit übernimmt ihre (schon vereinigte)
    Quellenliste und ihre Uhrzeit im Hinweis – nie in uhrzeit, keine anderen Felder (eine abgesagte Vorstellung sagt
    nicht die Spielzeit ab).
    """
    spielzeiten = [e for e in ergebnis if ist_spielzeit(e)]
    if not spielzeiten:
        return ergebnis
    zeiten: dict[int, list[str]] = {}
    bleibt = []
    for event in ergebnis:
        treffer = None if ist_spielzeit(event) else spielzeit_treffer(spielzeiten, event)
        if treffer is None:
            bleibt.append(event)
            continue
        if treffer.get(QUELLEN_FELD) is not None or event.get(QUELLEN_FELD) is not None:
            treffer[QUELLEN_FELD] = quellen_vereinigen(treffer.get(QUELLEN_FELD), event.get(QUELLEN_FELD))[0]
        zeiten.setdefault(id(treffer), []).append(_uhrzeit(event))
    for spielzeit in spielzeiten:
        if id(spielzeit) in zeiten:
            spielzeit["uhrzeit_hinweis"] = vorstellungen_hinweis(spielzeit.get("uhrzeit_hinweis"), zeiten[id(spielzeit)])
    gemischt = len(ergebnis) - len(bleibt)
    if gemischt:
        logger.info("Deduplizierung: %d Vorstellungen in %d Spielzeiten gemischt", gemischt, len(zeiten))
    return bleibt


def bester_treffer(bestand: list[dict], event: dict) -> Optional[dict]:
    """
    Das passendste Event eines Tagesbestands: zuerst dieselbe eigene Quell-Adresse zur selben Uhrzeit (nur bei genau
    einem Treffer), dann gleiche Uhrzeit vor naher Uhrzeit.
    Liegen mehrere Termine derselben Quelle in Reichweite (Matinee 18:00 und Abend 20:00, Aggregator 19:00),
    ist die Zuordnung mehrdeutig – dann bleibt das Event lieber getrennt, statt mit dem falschen zu verschmelzen.
    Ausstellung und Einzeltermin mit Uhrzeit sind nie ein Treffer (laufzeit_und_termin).
    """
    bestand = [k for k in bestand if not laufzeit_und_termin(k, event)]
    gleiche_url = [k for k in bestand if k is not event and gleiche_eigene_url(k, event)]
    if len(gleiche_url) == 1:
        return gleiche_url[0]
    treffer = [k for k in bestand if k is not event and aehnliches_event(k, event)]
    exakte = [k for k in treffer if _uhrzeit(k) and _uhrzeit(k) == _uhrzeit(event)]
    if exakte:
        return exakte[0]
    pro_quelle: dict[str, int] = {}
    for k in treffer:
        pro_quelle[_quelle(k)] = pro_quelle.get(_quelle(k), 0) + 1
    eindeutig = [k for k in treffer if pro_quelle[_quelle(k)] == 1]

    def abstand(k: dict) -> int:
        a = zeit_abstand(k, event)
        return 999 if a is None else a

    return min(eindeutig, key=abstand) if eindeutig else None


# ── Absage- und Status-Zusätze im Titel ─────────────────────────────────────────────────────────
# Beispiele: „ENTFÄLLT! 11.11.2026 | "Kinder sicher im Internet" in Bilk“, „Leider abgesagt: Sarah Kuttner …“,
# „! ENTFÄLLT ! Musikstudio …“, „VERLEGT AUF 11.11.2026 Musikstudio …“, „AUSGEBUCHT! 09.12.2026 | 3D-Druckstifte …“,
# „Swiss & Die Anderen – Punk Lebt Tour 2026 (AUSVERKAUFT)“. Ohne Bereinigung entstand ein zweites Event.
TITEL_STATUS_FELD = "_titel_status"  # intern, wird nicht gespeichert: "abgesagt" | "voll"
_STATUS_PRAEFIX = re.compile(
    r"^[\s!*]*(?:(?P<abgesagt>leider\s+abgesagt|abgesagt|entf(?:ä|ae)llt|f(?:ä|ae)llt\s+aus|verlegt(?:\s+auf)?)"
    r"|(?P<voll>ausgebucht|ausverkauft))(?![a-zäöüß])[\s!:]*(?:\d{1,2}\.\d{1,2}\.(?:\d{2,4})?)?[\s|:–—-]*",
    re.IGNORECASE,
)
_STATUS_SUFFIX = re.compile(
    r"\s*[(\[]\s*(?:(?P<abgesagt>abgesagt|entf(?:ä|ae)llt)|(?P<voll>ausverkauft|ausgebucht))\s*[)\]]\s*$",
    re.IGNORECASE,
)


def titel_status_bereinigen(event: dict) -> dict:
    """
    Entfernt Absage-/Status-Zusätze aus dem Titel. „Entfällt/abgesagt/verlegt“ markiert das Event als abgesagt
    (für diesen Termin), „ausverkauft/ausgebucht“ wird nur entfernt. Ändert das Event an Ort und Stelle.
    """
    titel = event.get("titel") or ""
    for muster in (_STATUS_PRAEFIX, _STATUS_SUFFIX):
        m = muster.search(titel)
        if not m:
            continue
        rest = (titel[: m.start()] + titel[m.end():]).strip()
        if not rest:
            continue  # nur der Zusatz – Titel lieber stehen lassen
        status = "abgesagt" if m.group("abgesagt") else "voll"
        logger.debug("Titel-Zusatz entfernt (%s): '%s' → '%s'", status, titel[:60], rest[:60])
        titel = rest
        event["titel"] = titel
        if status == "abgesagt":
            event["abgesagt"] = True
        if event.get(TITEL_STATUS_FELD) != "abgesagt":
            event[TITEL_STATUS_FELD] = status
    return event


_KOSTENLOS = re.compile(
    r"^(?:eintritt[: ]*frei|freier eintritt|kostenlos|kostenfrei|gratis|umsonst|frei|free|0(?:[,.]0{1,2})? ?€|€ ?0)$",
    re.IGNORECASE,
)


def preis_normalisieren(preis: Optional[str]) -> Optional[str]:
    """Einheitliche Schreibweise: „Eintritt frei“, „gratis“, „0,00 €“ … → „kostenlos“; sonst unverändert."""
    if not preis:
        return preis
    return "kostenlos" if _KOSTENLOS.match(preis.strip()) else preis


def _normalisiere_schluessel(titel: str, datum: str, ort: str) -> str:
    """
    Erstellt einen normalisierten Deduplizierungs-Schlüssel.

    Kleinschreibung, Leerzeichen-Normalisierung und Sonderzeichen-Entfernung
    reduzieren Falsch-Negative (z. B. Groß-/Kleinschreibung, Leerzeichen).

    Args:
        titel: Event-Titel
        datum: Event-Datum (ISO 8601)
        ort: Venue-Name

    Returns:
        Normalisierter Schlüssel-String
    """
    def _norm(s: str) -> str:
        s = s.lower().strip()
        s = re.sub(r"\s+", " ", s)
        s = re.sub(r"[^\w\s\-äöüß]", "", s)
        return s

    return f"{_norm(titel)}|{datum}|{_norm(ort)}"


def ist_rausgegangen(event: dict) -> bool:
    """True, wenn ein Event (bzw. DB-Eintrag) Rausgegangen als Quelle hat."""
    name = (event.get("quelle_name") or "").lower()
    url = (event.get("quelle_url") or "").lower()
    return "rausgegangen" in name or "rausgegangen.de" in url


def _events_mergen(basis: dict, duplikat: dict) -> dict:
    """
    Mergt zwei Events: Fehlende Felder der Basis werden aus dem Duplikat ergänzt.
    Bei bild_url: Rausgegangen-Bilder werden durch andere Quellen ersetzt.

    Vorrang (Plan Quellen-Ausbau 4.2, Schritt R1): Die Quelle mit dem strikt besseren Rang (pipeline/quellen_rang.py)
    wird zur Basis (Link, Quelle, Bild, Beschreibung, Preis, Adresse) – aber nur, wenn sie einen eigenen Link
    (quelle_url) hat. Bei gleichem Rang bleibt die zuerst gekommene. Die andere Quelle füllt danach nur noch Felder
    auf, die in der Basis fehlen.

    Args:
        basis: Primärer Event-Eintrag (wird angereichert)
        duplikat: Zweiter Event-Eintrag (Lieferant fehlender Daten)

    Returns:
        Angereicherter Event-Dict
    """
    rang_basis, rang_duplikat = quellen_rang(basis), quellen_rang(duplikat)
    if rang_duplikat < rang_basis and duplikat.get("quelle_url"):
        logger.debug(
            "Quelle getauscht: '%s' (Rang %d) → '%s' (Rang %d) für '%s'",
            basis.get("quelle_name", "?"), rang_basis, duplikat.get("quelle_name", "?"), rang_duplikat,
            (duplikat.get("titel") or "")[:40],
        )
        basis, duplikat = duplikat, basis
        rang_basis, rang_duplikat = rang_duplikat, rang_basis

    merged = dict(basis)
    # Alle Quellen beider Einträge merken (Spalte events.quellen, Plan Quellen-Ausbau 4.3)
    if basis.get(QUELLEN_FELD) is not None or duplikat.get(QUELLEN_FELD) is not None:
        merged[QUELLEN_FELD] = quellen_vereinigen(basis.get(QUELLEN_FELD), duplikat.get(QUELLEN_FELD))[0]

    # Ortszuordnung (Plan Locations 3.4): Treffer des verbleibenden Namens zuerst, sonst der des Duplikats –
    # nie NULL über einen vorhandenen Wert („zakk – Halle“ von Rausgegangen behält die Saal-ID, wenn die
    # Veranstalter-Schreibweise keinen Treffer hat)
    if not merged.get("ort_id") and duplikat.get("ort_id"):
        for feld in ("ort_id", "_haus_id", "_kette"):
            if feld in duplikat:
                merged[feld] = duplikat[feld]

    # Uhrzeit: Bei Abweichung gilt die des Veranstalters (Rang 1; die anderen nennen oft den Einlass). Greift nur, wenn
    # der Veranstalter nicht Basis wurde (ohne eigenen Link); gleicher Rang ändert die Uhrzeit nicht.
    if (_uhrzeit(duplikat) and _uhrzeit(basis) and _uhrzeit(basis) != _uhrzeit(duplikat)
            and rang_duplikat == HAUS and rang_basis > HAUS):
        merged["uhrzeit"] = duplikat["uhrzeit"]

    # „ganztägig“ einer Quelle (Plan Ausstellungen D27) geht beim Zusammenführen nicht verloren
    if duplikat.get("ganztaegig") is True and basis.get("ganztaegig") is not True:
        merged["ganztaegig"] = True

    for feld in _ANREICHERBARE_FELDER:
        basis_wert = basis.get(feld)
        dupli_wert = duplikat.get(feld)

        if feld == "bild_url":
            # Rausgegangen-Bild durch bessere Quelle ersetzen
            if _ist_rausgegangen_bild(basis_wert) and dupli_wert and not _ist_rausgegangen_bild(dupli_wert):
                merged["bild_url"] = dupli_wert
                logger.debug(
                    "Bild ersetzt: Rausgegangen → '%s' (%s)",
                    duplikat.get("quelle_name", "?"), dupli_wert[:60],
                )
            elif not basis_wert and dupli_wert:
                merged["bild_url"] = dupli_wert
        elif feld == "kategorie" and kategorie_ersetzen(
            basis_wert, dupli_wert, bool(duplikat.get(KATEGORIE_FEST_FELD))
        ):
            merged["kategorie"] = dupli_wert
            # Herkunft der Kategorie mitnehmen – entscheidet später auch beim Abgleich mit der DB
            merged[KATEGORIE_FEST_FELD] = bool(duplikat.get(KATEGORIE_FEST_FELD))
        elif feld == "uhrzeit" and _laufzeit_ohne_uhrzeit(basis):
            # Ausstellung des Hauses (Laufzeit ohne Uhrzeit): die Uhrzeit einer Tageszeile am Beginn-Tag
            # (VisitDüsseldorf-Öffnungszeit, Vernissage) gälte sonst für jeden Tag (Plan Ausstellungen, D12)
            continue
        else:
            # Feld ergänzen wenn leer
            if not basis_wert and dupli_wert:
                merged[feld] = dupli_wert
                logger.debug(
                    "Feld '%s' ergänzt von '%s': %s",
                    feld, duplikat.get("quelle_name", "?"), str(dupli_wert)[:60],
                )

    return merged


def _laufzeit_ohne_uhrzeit(event: dict) -> bool:
    """Mehrtägig (datum_bis nach datum) und ohne Uhrzeit – eine Ausstellung, wie die Scraper sie mit Laufzeit liefern."""
    return ist_laufzeit(event) and not _uhrzeit(event)


def deduplizieren(events: list[dict]) -> list[dict]:
    """
    Dedupliziert eine Event-Liste in-Memory mit Merge-Logik.

    Duplikate (gleicher Titel + Datum + Ort) werden nicht verworfen,
    sondern in den ersten Eintrag gemergt. Fehlende Felder werden
    ergänzt, Rausgegangen-Bilder durch bessere Quellen ersetzt. Liefert eine Quelle mit
    besserem Rang dasselbe Event, wird sie zur Hauptquelle (siehe _events_mergen).

    Verschiedene Uhrzeiten am selben Tag sind KEINE Duplikate, sondern weitere
    Termine (z.B. Führungen um 11 und 14 Uhr) und bleiben getrennt. Fehlt bei
    einem der beiden die Uhrzeit, gilt es als dasselbe Event.

    Args:
        events: Rohe Event-Liste aus allen Scrapern

    Returns:
        Deduplizierte und angereicherte Event-Liste
    """
    if not events:
        return []

    reihenfolge: list[str] = []
    index: dict[str, dict] = {}
    spannen: list[str] = []  # Schlüssel mehrtägiger Events (für Rausgegangen-Tageskopien, Plan Ausstellungen 4.4)
    kopien_anzahl = 0
    varianten: dict[str, list[str]] = {}  # Titel|Datum|Ort → Schlüssel der einzelnen Uhrzeiten
    pro_datum: dict[str, list[str]] = {}  # Datum → Schlüssel (für den Ähnlichkeitsvergleich)
    duplikat_anzahl = 0
    angereichert_anzahl = 0
    from datetime import datetime, timezone
    jetzt = datetime.now(timezone.utc).isoformat(timespec="seconds")

    for event in events:
        # Eigene Quelle merken, bevor ein Merge sie mit anderen vereinigt (Plan Quellen-Ausbau 4.3)
        if event.get(QUELLEN_FELD) is None and event.get("quelle_name"):
            event[QUELLEN_FELD] = [quellen_eintrag(event, jetzt)]
        # Eine Schreibweise pro Spielstätte (pipeline/ortsnamen.py) – vor allen Vergleichen
        ortsname_vereinheitlichen(event)
        titel_status_bereinigen(event)
        titel = event.get("titel") or ""
        datum = event.get("datum") or ""
        ort = event.get("ort") or ""

        if not titel or not datum:
            # Pflichtfelder fehlen – trotzdem aufnehmen
            schluessel = f"_unvollstaendig_{id(event)}"
        else:
            basis = _normalisiere_schluessel(titel, datum, ort)
            zeit = _uhrzeit(event)
            schluessel = None
            # Rausgegangen-Tageskopie einer laufenden Ausstellung des Hauses (4.4): in die Ausstellung, Uhrzeit egal.
            # Rausgegangen steht in QUELLEN zuletzt – die Hauszeile ist dann schon im Index.
            if ist_rausgegangen(event):
                treffer = spannen_treffer([index[k] for k in spannen], event)
                schluessel = next((k for k in spannen if index[k] is treffer), None) if treffer else None
                if schluessel:
                    kopien_anzahl += 1
            # Gleiche Uhrzeit (oder eine fehlt) = dasselbe Event, sonst weiterer Termin am selben Tag; Ausstellung und
            # Einzeltermin mit Uhrzeit bleiben getrennt (D14)
            if schluessel is None:
                schluessel = next(
                    (k for k in varianten.get(basis, [])
                     if (zeit is None or _uhrzeit(index[k]) in (None, zeit)) and not laufzeit_und_termin(index[k], event)),
                    None,
                )
            if schluessel is None:
                # Abweichende Schreibweise aus einer anderen Quelle (Titel/Ort leicht anders, gleiche Zeit)?
                kandidaten = pro_datum.get(datum, [])
                treffer = bester_treffer([index[k] for k in kandidaten], event)
                schluessel = next((k for k in kandidaten if index[k] is treffer), None) if treffer else None
            if schluessel is None:
                schluessel = f"{basis}|{zeit or '-'}|{len(varianten.get(basis, []))}"
                varianten.setdefault(basis, []).append(schluessel)
                pro_datum.setdefault(datum, []).append(schluessel)

        if schluessel not in index:
            index[schluessel] = event
            reihenfolge.append(schluessel)
            if ist_laufzeit(event):
                spannen.append(schluessel)
        else:
            # Duplikat gefunden: mergen statt verwerfen
            duplikat_anzahl += 1
            vorher = dict(index[schluessel])
            index[schluessel] = _events_mergen(index[schluessel], event)
            nachher = index[schluessel]

            # Prüfen ob tatsächlich etwas angereichert wurde
            veraenderte_felder = [
                f for f in ["quelle_name", *_ANREICHERBARE_FELDER]
                if vorher.get(f) != nachher.get(f)
            ]
            if veraenderte_felder:
                angereichert_anzahl += 1
                logger.info(
                    "Duplikat angereichert: '%s' (%s) – Felder ergänzt: %s (Quelle: %s)",
                    titel[:40], datum,
                    ", ".join(veraenderte_felder),
                    event.get("quelle_name", "?"),
                )
            else:
                logger.debug(
                    "Duplikat verworfen (keine neuen Daten): '%s' (%s) von '%s'",
                    titel[:40], datum, event.get("quelle_name", "?"),
                )

    ergebnis = _spielzeiten_mischen([index[s] for s in reihenfolge])

    logger.info(
        "Deduplizierung: %d → %d Events (%d Duplikate, %d angereichert)",
        len(events), len(ergebnis), duplikat_anzahl, angereichert_anzahl,
    )
    if kopien_anzahl:
        logger.info("Deduplizierung: %d Rausgegangen-Tageskopien in laufende Ausstellungen gemischt", kopien_anzahl)
    return ergebnis
