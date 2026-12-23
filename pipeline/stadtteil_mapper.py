"""
stadtteil_mapper.py – DiesDasDüsseldorf
Ordnet Events automatisch einem Düsseldorfer Stadtteil zu.
Priorität: 0) Quelle (Scraper-Herkunft) → 1) Venue-Name → 2) PLZ → 3) Straßenname → 4) None
"""
import logging
import re

logger = logging.getLogger(__name__)

# Priorität 0: Scraper-Quelle → Stadtteil (Tier-2-Scraper = Venue bekannt)
QUELLE_STADTTEIL: dict[str, str] = {
    "FFT Düsseldorf": "Stadtmitte",  # KAP1, Konrad-Adenauer-Platz 1 (40210)
    "Deutsche Oper am Rhein": "Stadtmitte",  # Auftraggeber 20.11.2026: Oper und Schauspielhaus = Stadtmitte
    "Tonhalle Düsseldorf": "Pempelfort",
    "Düsseldorfer Schauspielhaus": "Stadtmitte",
    "Kunstpalast": "Pempelfort",
    "NRW-Forum Düsseldorf": "Pempelfort",
    "zakk": "Flingern",
    "Kasematten Düsseldorf": "Altstadt",
    "Capitol Theater Düsseldorf": "Flingern",
    "Tanzhaus NRW": "Flingern",
    "Jazz-Schmiede Düsseldorf": "Bilk",
    "Salon des Amateurs": "Altstadt",
    "Kunstsammlung NRW": "Altstadt",
    "Kunsthalle Düsseldorf": "Altstadt",
    "Filmmuseum Düsseldorf": "Altstadt",
    "Kom(m)ödchen": "Altstadt",
    "Stadtbüchereien Düsseldorf": "Friedrichstadt",
    "Stahlwerk Düsseldorf": "Lierenfeld",
    "Rudas Studios": "Lierenfeld",
    "Kulturschlachthof R25": "Derendorf",  # Rather Straße 25 (18.11.2026, vorher fälschlich Lierenfeld)
    # d.live betreibt mehrere Hallen in verschiedenen Stadtteilen (Arena Stockum, Mitsubishi Electric Halle Oberbilk,
    # PSD Bank Dome Rath, Castello Reisholz) – deshalb KEIN Pauschalwert für die Quelle, die Halle entscheidet (Venue-Liste)
    "Mitsubishi Electric HALLE": "Oberbilk",
    "STARTPLATZ Düsseldorf": "Hafen",
    "Messe Düsseldorf": "Stockum",
    "Fortuna Düsseldorf": "Stockum",
    "DEG Eishockey": "Rath",  # Heimspiele im PSD Bank Dome
}

# Priorität 1: Bekannte Venues → Stadtteil
VENUE_STADTTEIL: dict[str, str] = {
    # --- Pempelfort ---
    "Tonhalle Düsseldorf": "Pempelfort",
    "Tonhalle": "Pempelfort",
    "Deutsche Oper am Rhein": "Stadtmitte",
    "Oper am Rhein": "Stadtmitte",
    "Düsseldorfer Schauspielhaus": "Stadtmitte",
    "Schauspielhaus": "Stadtmitte",
    "D'haus": "Stadtmitte",
    "Junges Schauspiel": "Pempelfort",
    "Central — D'haus": "Stadtmitte",
    "Kunstpalast": "Pempelfort",
    "NRW-Forum": "Pempelfort",
    "FFT Düsseldorf": "Stadtmitte",
    "Forum Freies Theater": "Stadtmitte",
    "FFT": "Stadtmitte",
    "Nachtresidenz": "Pempelfort",
    "Goethe-Museum": "Pempelfort",
    "Theatermuseum": "Pempelfort",
    "TMD Theatermuseum": "Pempelfort",
    "Hofgartenhaus": "Pempelfort",
    "Bühne I": "Pempelfort",
    "Bühne II": "Pempelfort",
    # --- Flingern ---
    "zakk": "Flingern",
    "Capitol Theater": "Flingern",
    "Tanzhaus NRW": "Flingern",
    "Pitcher": "Flingern",
    "Weltkunstzimmer": "Flingern",
    "Atelier am Eck": "Flingern",
    "Bar Lola": "Flingern",
    "Cube Sports": "Flingern",
    # --- Lierenfeld ---
    "Stahlwerk": "Lierenfeld",
    "Rudas Studios": "Lierenfeld",
    # Kulturschlachthof R25 liegt in Derendorf (Rather Straße 25), nicht in Lierenfeld (18.11.2026)
    "Kulturschlachthof R25": "Derendorf",
    "R25 Kulturschlachthof": "Derendorf",
    "Kulturschlachthof": "Derendorf",
    # --- Altstadt ---
    "Salon des Amateurs": "Altstadt",
    "Kunstsammlung NRW": "Altstadt",
    "K20": "Altstadt",
    "Kunsthalle Düsseldorf": "Altstadt",
    "Filmmuseum": "Altstadt",
    "Black Box Kino": "Altstadt",
    "Kom(m)ödchen": "Altstadt",
    "Kommödchen": "Altstadt",
    "Komödchen": "Altstadt",
    "Japan Center": "Altstadt",
    "EKŌ-Haus": "Niederkassel",  # Brüggener Weg 6, 40547
    "EKO-Haus": "Niederkassel",
    "Japanisches Kulturzentrum": "Altstadt",
    "Robert-Schumann-Saal": "Altstadt",
    "Savoy Theater": "Altstadt",
    "Marionetten-Theater": "Altstadt",
    "Heinrich-Heine-Institut": "Altstadt",
    "Haus der Universität": "Altstadt",
    "Maxhaus": "Altstadt",
    "Balletthaus": "Bilk",  # Ballett am Rhein, Merowingerstraße 88 (vor der Quelle „Deutsche Oper am Rhein“ → Stadtmitte)
    "Brauerei Kürzer": "Altstadt",
    "Uerige": "Altstadt",
    "Füchschen": "Altstadt",
    "Stadtstrand": "Altstadt",
    "Stone": "Altstadt",
    "The Old Irish Pub": "Altstadt",
    "Comedy Club Düsseldorf": "Altstadt",
    "Comedy Club": "Altstadt",
    "Altstadt Düsseldorf": "Altstadt",
    "Altstadtherbst": "Altstadt",
    # --- Friedrichstadt ---
    "K21": "Friedrichstadt",
    "Stadtbücherei": "Friedrichstadt",
    "Zentralbibliothek": "Friedrichstadt",
    "IHK Düsseldorf": "Friedrichstadt",
    "IHK": "Friedrichstadt",
    "Tube Club": "Friedrichstadt",
    "Sub": "Friedrichstadt",
    "Bürgerhaus Salzmannbau": "Friedrichstadt",
    "Salzmannbau": "Friedrichstadt",
    # --- Bilk ---
    "Jazz-Schmiede": "Bilk",
    "Palais Wittgenstein": "Bilk",
    "Malkasten": "Bilk",
    # --- Hafen / Unterbilk ---
    "STARTPLATZ": "Hafen",
    "Startplatz": "Hafen",
    "RheinRiff": "Hafen",
    "Rheinriff": "Hafen",
    "Schleuse Zwei": "Hafen",
    "Schleuse2": "Hafen",
    "KIT": "Unterbilk",
    "KIT – Kunst im Tunnel": "Unterbilk",
    # --- Stockum ---
    "Merkur Spiel-Arena": "Stockum",
    "ESPRIT arena": "Stockum",
    "Messe Düsseldorf": "Stockum",
    # --- Oberbilk: Mitsubishi Electric Halle, Siegburger Straße 15 (bis 2026-11-12 fälschlich Stockum) ---
    "Mitsubishi Electric HALLE": "Oberbilk",
    "Mitsubishi Electric Halle": "Oberbilk",
    # --- Rath: PSD Bank Dome (früher ISS Dome), Theodorstraße ---
    "PSD BANK DOME": "Rath",
    "ISS DOME": "Rath",
    # --- Reisholz: Castello ---
    "CASTELLO": "Reisholz",
    # --- Heerdt ---
    "Areal Böhler": "Heerdt",
    "Böhler-Areal": "Heerdt",
    "Böhler": "Heerdt",
    # --- Benrath ---
    "Schloss Benrath": "Benrath",
    "Museum für Gartenkunst": "Benrath",
    "Naturkundemuseum": "Benrath",
    # --- Sonstige ---
    "Classic Remise": "Wersten",  # Harffstraße 110a, 40591
    "Volksgarten": "Oberbilk",
    "Ghorban": "Pempelfort",
    "The Craft Studio": "Friedrichstadt",
    "Oberschlesisches Landesmuseum": "Ratingen",
}

# Sortiert nach Länge (längster Key zuerst) für präziseres Matching
_VENUE_KEYS_SORTED = sorted(VENUE_STADTTEIL.keys(), key=len, reverse=True)

# Priorität 2: PLZ → Stadtteil
# Alle 50 Düsseldorfer Stadtteile (amtlich) und gebräuchliche Namen – wie BEZIRKE in web/lib/stadtteile.ts
# (Test tests/test_titel_ortsangabe.py gleicht beide ab). Genutzt für Ortsangaben in Titeln (pipeline/deduplication.py).
ALLE_STADTTEILE: tuple[str, ...] = (
    "Altstadt", "Carlstadt", "Stadtmitte", "Pempelfort", "Derendorf", "Golzheim", "Flingern", "Flingern-Nord",
    "Flingern-Süd", "Düsseltal", "Friedrichstadt", "Unterbilk", "Hafen", "Medienhafen", "Hamm", "Volmerswerth", "Bilk",
    "Oberbilk", "Flehe", "Oberkassel", "Heerdt", "Lörick", "Niederkassel", "Stockum", "Lohausen", "Kaiserswerth",
    "Wittlaer", "Angermund", "Kalkum", "Mörsenbroich", "Rath", "Unterrath", "Lichtenbroich", "Gerresheim",
    "Grafenberg", "Ludenberg", "Hubbelrath", "Knittkuhl", "Lierenfeld", "Eller", "Vennhausen", "Unterbach", "Wersten",
    "Holthausen", "Reisholz", "Benrath", "Urdenbach", "Itter", "Himmelgeist", "Hassels", "Garath", "Hellerhof",
)

PLZ_STADTTEIL: dict[str, str] = {
    "40210": "Stadtmitte",
    "40211": "Pempelfort",
    "40212": "Stadtmitte",
    "40213": "Altstadt",
    "40215": "Friedrichstadt",
    "40217": "Unterbilk",
    "40219": "Unterbilk",
    "40221": "Hafen",
    "40223": "Bilk",
    "40225": "Bilk",
    "40227": "Oberbilk",
    "40229": "Eller",
    "40231": "Lierenfeld",
    "40233": "Flingern",
    "40235": "Flingern",
    "40237": "Düsseltal",
    "40239": "Düsseltal",
    "40468": "Derendorf",
    "40470": "Mörsenbroich",
    "40472": "Rath",
    "40474": "Golzheim",
    "40476": "Derendorf",
    "40477": "Pempelfort",
    "40479": "Pempelfort",
    "40489": "Kaiserswerth",
    "40545": "Oberkassel",
    "40547": "Lörick",
    "40549": "Heerdt",
    "40589": "Holthausen",
    "40591": "Wersten",
    "40593": "Benrath",
    "40595": "Garath",
    "40597": "Benrath",
    "40599": "Hassels",
    "40625": "Gerresheim",
    "40627": "Vennhausen",
    "40629": "Grafenberg",
}

_PLZ_REGEX = re.compile(r"\b(40\d{3})\b")

# Priorität 3: Bekannte Straßen/Gebiete → Stadtteil
STRASSEN_STADTTEIL: dict[str, str] = {
    "Königsallee": "Stadtmitte",
    "Kö ": "Stadtmitte",
    "Schadowstraße": "Stadtmitte",
    "Bolkerstraße": "Altstadt",
    "Ratinger Straße": "Altstadt",
    "Rheinufer": "Altstadt",
    "Burgplatz": "Altstadt",
    "Marktplatz": "Altstadt",
    "Flinger Straße": "Altstadt",
    "Medienhafen": "Hafen",
    "Speditionstr": "Hafen",
    "Zollhof": "Hafen",
    "Erkrather Str": "Flingern",
    "Ackerstraße": "Flingern",
    "Birkenstraße": "Flingern",
    "Hermannplatz": "Flingern",
    "Grafenberger Allee": "Düsseltal",
    "Rethelstraße": "Düsseltal",
    "Luegallee": "Oberkassel",
    "Belsenplatz": "Oberkassel",
    "Nordstraße": "Pempelfort",
    "Ehrenhof": "Pempelfort",
    "Münsterstraße": "Derendorf",
    "Oberbilker Allee": "Oberbilk",
    "Friedrichstraße": "Friedrichstadt",
    "Bilker Allee": "Bilk",
    "Universitätsstraße": "Bilk",
    "Aachener Straße": "Bilk",
}


def stadtteil_ermitteln(ort: str, adresse: str | None = None, quelle_name: str | None = None) -> str | None:
    """
    Ermittelt den Düsseldorfer Stadtteil für ein Event.

    Args:
        ort: Venue-Name (z.B. "Tonhalle Düsseldorf")
        adresse: Straßenadresse mit PLZ (z.B. "Ehrenhof 1, 40479 Düsseldorf")
        quelle_name: Scraper-Quelle (z.B. "FFT Düsseldorf") – bei Tier-2-Scrapern
                     entspricht die Quelle direkt dem Venue

    Returns:
        Stadtteil-Name oder None wenn nicht zuordenbar
    """
    if not ort:
        return None

    # Mehrfache Leerzeichen vereinheitlichen („Mitsubishi Electric  Halle“ aus AllEvents fiel sonst durch die Venue-Liste)
    ort_lower = re.sub(r"\s+", " ", ort).lower()

    # Priorität 1: Venue-Name Lookup (längster Match zuerst)
    for venue_key in _VENUE_KEYS_SORTED:
        if venue_key.lower() in ort_lower:
            return VENUE_STADTTEIL[venue_key]

    # Priorität 2: Quelle = Venue (Tier-2-Scraper). Die Scraper hängen oft „ Düsseldorf“ an („DEG Eishockey
    # Düsseldorf“, „Kunstpalast Düsseldorf“) – deshalb auch Präfix-Treffer, längster Schlüssel zuerst.
    if quelle_name:
        if quelle_name in QUELLE_STADTTEIL:
            return QUELLE_STADTTEIL[quelle_name]
        for schluessel in sorted(QUELLE_STADTTEIL, key=len, reverse=True):
            if quelle_name.startswith(schluessel):
                return QUELLE_STADTTEIL[schluessel]

    # Priorität 3: PLZ aus Adresse
    if adresse:
        plz_match = _PLZ_REGEX.search(adresse)
        if plz_match:
            plz = plz_match.group(1)
            if plz in PLZ_STADTTEIL:
                return PLZ_STADTTEIL[plz]

    # Priorität 4: Straßennamen in Adresse oder Ort
    texte = [ort]
    if adresse:
        texte.append(adresse)
    kombiniert = " ".join(texte)

    for strasse, stadtteil in STRASSEN_STADTTEIL.items():
        if strasse.lower() in kombiniert.lower():
            return stadtteil

    return None


def stadtteil_batch_zuordnen(events: list[dict]) -> list[dict]:
    """
    Weist allen Events in der Liste einen Stadtteil zu (in-place).
    Bereits gesetzte Stadtteile werden nicht überschrieben.
    """
    zugeordnet = 0
    for event in events:
        if event.get("stadtteil"):
            continue
        stadtteil = stadtteil_ermitteln(
            event.get("ort", ""),
            event.get("adresse"),
            event.get("quelle_name"),
        )
        if stadtteil:
            event["stadtteil"] = stadtteil
            zugeordnet += 1

    logger.info(
        "Stadtteil-Zuordnung: %d von %d Events zugeordnet",
        zugeordnet, len(events),
    )
    return events
