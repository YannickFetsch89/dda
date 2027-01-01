"""
categorizer.py – DiesDasDüsseldorf
KI-basierte Kategorisierung und Beschreibungsgenerierung für Events.
Nutzt Claude Haiku um Events mit status='neu' zu kategorisieren.
Erstellt: 2026-02-24
"""
import logging
import os
import time
from datetime import date
from typing import Optional

import anthropic
from dotenv import load_dotenv

from database.client import get_supabase_client
from pipeline.gebiet import REISE_QUELLEN
from pipeline.deduplication import SPIELZEIT_HAEUSER
from pipeline.quellen_rang import HAUS, quellen_rang

load_dotenv()

logger = logging.getLogger(__name__)

# Gültige Kategorien laut Datenschema
GUELTIGE_KATEGORIEN = {
    "kultur", "musik", "food", "sport", "outdoor", "stadtfuehrung",
    "community", "nightlife", "family", "dating", "sonstiges"
}

# Kategorien, die eine Quelle bewusst setzt und die die KI nicht überschreiben soll
# (Stadtführungs-Anbieter liefern ausschließlich Führungen)
FESTE_KATEGORIEN = {"stadtfuehrung"}



def _reise_ki_aktiv() -> bool:
    """Stufe 2 des Reisefilters (Plan docs/plan-reise-filter-2026-12-15.md, E4/E6); Notaus REISE_KI_AUS=1."""
    return os.getenv("REISE_KI_AUS", "").strip() != "1"


def _ist_ja(wert: str) -> bool:
    """Erstes Wort einer KI-Antwort als ja/nein lesen: „ja“, „Ja.“, „JA!“, „yes“, „true“, „1“ → True."""
    worte = wert.strip().lower().split()
    return bool(worte) and worte[0].strip(".,!;:\"'*()") in ("ja", "yes", "true", "1")


# Wartezeit zwischen Claude API Aufrufen (Rate Limiting)
API_WARTEZEIT_SEKUNDEN = 1


def _claude_client_erstellen() -> anthropic.Anthropic:
    """
    Erstellt einen Claude API Client.

    Returns:
        Anthropic-Client-Instanz

    Raises:
        EnvironmentError: Wenn der API Key fehlt
    """
    api_key = os.getenv("ANTHROPIC_API_KEY")
    if not api_key:
        raise EnvironmentError(
            "ANTHROPIC_API_KEY muss in der .env Datei gesetzt sein."
        )
    return anthropic.Anthropic(api_key=api_key)


def _event_kategorisieren_und_beschreiben(
    client: anthropic.Anthropic,
    event: dict
) -> tuple[str, str, bool, bool] | tuple[None, None, None, None]:
    """
    Nutzt Claude Haiku um Kategorie, Beschreibung und Wiederkehrend-Status zu bestimmen.

    Signal 2 für ist_wiederkehrend: Claude Haiku erkennt anhand von Titel,
    Beschreibung und Kontext ob ein Event wiederkehrend oder eine Dauerveranstaltung ist.
    Signal 1 (datum_bis vorhanden) wird in kategorisieren() NACH diesem Aufruf
    als Überschreibung angewendet.

    Args:
        client: Anthropic API Client
        event: Event-Dict mit Pflichtfeldern

    Returns:
        Tuple (kategorie, beschreibung, ist_wiederkehrend, ist_reise) oder (None, None, None, None) bei Fehler.
        ist_reise: Reiseangebot laut KI (Plan Reisefilter, Stufe 2) – immer False, wenn REISE_KI_AUS=1.
    """
    titel = event.get("titel", "")
    ort = event.get("ort", "")
    aktuelle_kategorie = event.get("kategorie", "sonstiges")
    preis = event.get("preis", "")
    datum = event.get("datum", "")

    reise_frage = _reise_ki_aktiv()
    # Stufe 2 des Reisefilters (Plan docs/plan-reise-filter-2026-12-15.md, E4): Reisen, die hier nur beginnen
    reise_aufgabe = (
        "\n3. Ist das ein Reiseangebot – eine Reise, ein Ausflug oder Trip in eine andere Stadt, Region oder ins Ausland,\n"
        "   der hier nur beginnt oder gebucht wird (z. B. Busreise, Städtetrip, Wochenendtrip, „Paris Escape“)? → ja\n"
        "   Findet das Event hier statt und handelt nur vom Reisen oder von einem anderen Land (Reise-Diashow, Vortrag,\n"
        "   Konzert, Länderabend, Stadtführung durch Düsseldorf, Neuss oder Ratingen) → nein"
        if reise_frage else ""
    )
    format_reise = "\nREISE: ja/nein" if reise_frage else ""
    zeilen_anzahl = "drei Zeilen" if reise_frage else "zwei Zeilen"

    # Keine Beschreibung mehr aus Titel/Ort/Preis erfinden (bis 12.11.2026: „ein intensives Theatererlebnis …“).
    # Echte Texte kommen aus der Veranstalter-Seite (pipeline/beschreibung_quellen.py). Hier nur Kategorie und
    # Wiederkehrend; die Beschreibung bleibt leer ("" = kategorisiert, noch ohne Quellentext).
    prompt = f"""Du kategorisierst Events für einen Düsseldorf Stadtguide.

Event-Daten:
- Titel: {titel}
- Ort: {ort}
- Datum: {datum}
- Preis: {preis if preis else 'nicht angegeben'}
- Aktuelle Kategorie: {aktuelle_kategorie}

Aufgabe:
1. Bestimme die beste Kategorie aus dieser Liste: kultur, musik, food, sport, outdoor, stadtfuehrung, community, nightlife, family, dating, sonstiges
   (stadtfuehrung = geführte Stadt-, Viertel-, kulinarische und Kneipentouren, Stadtrundgänge und -rundfahrten;
   Führungen durch eine Ausstellung im Museum bleiben kultur)
2. Ist das ein wiederkehrendes oder langfristiges Event? (z.B. Ausstellung, Dauerveranstaltung, Konzertreihe, wöchentlicher Markt → ja | Einzelkonzert, einmaliges Event → nein){reise_aufgabe}

Antworte NUR in diesem Format ({zeilen_anzahl}):
KATEGORIE: [eine Kategorie aus der Liste]
WIEDERKEHREND: ja/nein{format_reise}"""

    try:
        antwort = client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=80,
            messages=[
                {"role": "user", "content": prompt}
            ]
        )

        antwort_text = antwort.content[0].text.strip()
        zeilen = antwort_text.split("\n")

        kategorie = None
        # Leer statt None: markiert „kategorisiert“ (sonst wählte kategorisieren() das Event bei jedem Lauf erneut aus)
        beschreibung = ""
        ist_wiederkehrend = False
        ist_reise = False

        for roh in zeilen:
            # Robust lesen (Cursor-Prüfung Reisefilter, Befund 1): Leerzeichen, Groß-/Kleinschreibung, „Ja.“/„JA!“
            zeile = roh.strip()
            schluessel, trenner, wert = zeile.partition(":")
            if not trenner:
                continue
            # auch „**REISE: ja**“ oder „- REISE: ja“ (Markdown) lesen
            schluessel = schluessel.strip(" *#-_").upper()
            if schluessel == "KATEGORIE":
                rohe_kategorie = wert.strip().lower().rstrip(".,!;:")
                if rohe_kategorie in GUELTIGE_KATEGORIEN:
                    kategorie = rohe_kategorie
                else:
                    logger.warning(
                        "Ungültige Kategorie von KI erhalten: '%s' – behalte '%s'",
                        rohe_kategorie, aktuelle_kategorie
                    )
                    kategorie = aktuelle_kategorie
            elif schluessel == "WIEDERKEHREND":
                ist_wiederkehrend = _ist_ja(wert)
            elif schluessel == "REISE" and reise_frage:
                ist_reise = _ist_ja(wert)

        if not kategorie or aktuelle_kategorie in FESTE_KATEGORIEN:
            kategorie = aktuelle_kategorie

        return kategorie, beschreibung, ist_wiederkehrend, ist_reise

    except anthropic.RateLimitError:
        logger.error(
            "Claude API Rate Limit erreicht bei Event '%s' – warte 30 Sekunden", titel
        )
        time.sleep(30)
        return None, None, None, None
    except anthropic.APIStatusError as e:
        logger.error(
            "Claude API Fehler (Status %s) bei Event '%s': %s",
            e.status_code, titel, str(e)
        )
        return None, None, None, None
    except Exception as e:
        logger.error("Unerwarteter Fehler bei KI-Kategorisierung von '%s': %s", titel, str(e))
        return None, None, None, None


def ist_haus_ausstellung(event: dict) -> bool:
    """True für eine Ausstellung, die ein Haus selbst als Laufzeit liefert: Kultur, Rang HAUS, mehrtägig, ohne Uhrzeit.

    Ihre Kategorie stellt die KI nicht um (Plan Ausstellungen Häuser 2, D10): Bei „Wachhaus #24: Lillith
    Sachsenhauser“ (Insel Hombroich) hielt sie den Namen ohne Beschreibung für eine Musikerin und stellte auf musik.
    Nicht für Spielzeiten (SPIELZEIT_HAEUSER, z.B. Apollo Varieté): Der Scraper legt sie als kultur an, die KI ordnet die
    Show richtig ein („Camden Chaos“ → musik, „Club Tropicana“ → nightlife; Cursor-Prüfung D10, Befund mittel).
    """
    bis, von = event.get("datum_bis"), event.get("datum")
    return (
        (event.get("kategorie") or "").strip().lower() == "kultur"
        and bool(bis) and bool(von) and str(bis)[:10] > str(von)[:10]
        and not event.get("uhrzeit")
        and quellen_rang(event) == HAUS
        and (event.get("quelle_name") or "").strip() not in SPIELZEIT_HAEUSER
    )


def kategorisieren(limit: int = 10, max_sekunden: Optional[float] = None) -> int:
    """
    Lädt Events mit status='neu' aus Supabase und kategorisiert sie mit Claude Haiku.
    Aktualisiert Beschreibung und ggf. korrigierte Kategorie in Supabase.
    Status bleibt 'neu' – Kategorisierung ist kein eigener Status-Schritt.

    Args:
        limit: Maximale Anzahl zu verarbeitender Events (seitenweise geladen – PostgREST liefert je Abfrage
            höchstens 1.000 Zeilen; Lauf 25.11.2026: „max. 1500“, aber nur 1.000 geladen)
        max_sekunden: Zeitbudget; danach hören die KI-Aufrufe auf, der Rest kommt im nächsten Lauf

    Returns:
        Anzahl erfolgreich verarbeiteter Events
    """
    logger.info("--- Kategorisierung gestartet (max. %d Events) ---", limit)

    try:
        db = get_supabase_client()
    except Exception as e:
        logger.error("Datenbankverbindung fehlgeschlagen: %s", str(e))
        return 0

    try:
        client = _claude_client_erstellen()
    except EnvironmentError as e:
        logger.error("Claude Client konnte nicht erstellt werden: %s", str(e))
        return 0

    # Events mit status='neu' laden (inkl. datum_bis für Signal-1-Erkennung)
    try:
        events: list[dict] = []
        seite = 1000
        while len(events) < limit:
            von = len(events)
            bis = min(von + seite, limit) - 1
            ergebnis = (
                db.table("events")
                .select("id, titel, ort, datum, datum_bis, uhrzeit, preis, kategorie, redaktion_felder, quelle_name, quelle_url")
                .eq("status", "neu")
                .is_("beschreibung", "null")
                # Nächste Events zuerst, vergangene nicht mehr kategorisieren; id als zweiter Schlüssel,
                # damit die Seiten bei gleichem Datum stabil bleiben
                .gte("datum", date.today().isoformat())
                .order("datum")
                .order("id")
                .range(von, bis)
                .execute()
            )
            teil = ergebnis.data or []
            events.extend(teil)
            if len(teil) < bis - von + 1:
                break
    except Exception as e:
        logger.error("Fehler beim Laden der Events aus Supabase: %s", str(e))
        return 0
    try:
        # Danach laufende Events mit Beginn in der Vergangenheit (Ausstellungen, Plan Ausstellungen 4.2, Q6): sie zählen
        # ins selbe Kontingent, kommen aber erst nach den Events ab heute dran
        heute = date.today().isoformat()
        gelesen = 0
        while len(events) < limit:
            rest = min(seite, limit - len(events))
            teil = (
                db.table("events")
                .select("id, titel, ort, datum, datum_bis, uhrzeit, preis, kategorie, redaktion_felder, quelle_name, quelle_url")
                .eq("status", "neu")
                .is_("beschreibung", "null")
                .lt("datum", heute)
                .gte("datum_bis", heute)
                .order("datum_bis")
                .order("id")
                .range(gelesen, gelesen + rest - 1)
                .execute()
            ).data or []
            events.extend(teil)
            gelesen += len(teil)
            if len(teil) < rest:
                break
    except Exception as e:
        # Ohne die laufenden geht es mit den Events ab heute weiter 
        logger.warning("Laufende Events für die Kategorisierung nicht ladbar: %s", str(e))

    if not events:
        logger.info("Keine Events mit status='neu' und fehlender Beschreibung gefunden.")
        return 0

    logger.info("%d Events zur Kategorisierung geladen", len(events))

    verarbeitet = 0
    start = time.monotonic()

    for nummer, event in enumerate(events):
        if max_sekunden is not None and time.monotonic() - start > max_sekunden:
            logger.info("Kategorisierung: Zeitbudget erreicht nach %d von %d Events – Rest im nächsten Lauf",
                        nummer, len(events))
            break
        event_id = event.get("id")
        titel = event.get("titel", "?")

        logger.info("Kategorisiere Event: '%s'", titel)

        # Rate Limiting zwischen API Aufrufen
        if verarbeitet > 0:
            time.sleep(API_WARTEZEIT_SEKUNDEN)

        kategorie, beschreibung, ist_wiederkehrend_ki, ist_reise = _event_kategorisieren_und_beschreiben(client, event)

        if beschreibung is None:
            # Fehler bei diesem Event – Status auf 'fehler' setzen und weitermachen
            try:
                db.table("events").update({"status": "fehler"}).eq("id", event_id).execute()
                logger.warning("Event '%s' (ID: %s) auf Status 'fehler' gesetzt", titel, event_id)
            except Exception as update_fehler:
                logger.error(
                    "Konnte Status nicht aktualisieren für '%s': %s", titel, str(update_fehler)
                )
            continue

        # Signal 1: Wenn datum_bis vorhanden → immer wiederkehrend (überschreibt KI)
        # Signal 2: KI-Erkennung als Fallback wenn kein datum_bis
        if event.get("datum_bis"):
            ist_wiederkehrend = True
            logger.info("Event '%s': wiederkehrend via datum_bis (%s)", titel, event.get("datum_bis"))
        else:
            ist_wiederkehrend = ist_wiederkehrend_ki
            if ist_wiederkehrend:
                logger.info("Event '%s': wiederkehrend via KI-Erkennung", titel)

        # Supabase aktualisieren
        try:
            aktualisierung = {
                "beschreibung": beschreibung,
                "ist_wiederkehrend": ist_wiederkehrend,
            }

            # Kategorie nur aktualisieren wenn KI eine bessere vorschlägt
            # Feldschutz (Plan Admin-Dashboard 4.4 Teil A, Cursor-Prüfung 4): eine von der Redaktion gesetzte Kategorie
            # bleibt; Beschreibung und ist_wiederkehrend kommen trotzdem.
            geschuetzt = "kategorie" in (event.get("redaktion_felder") or [])
            if kategorie and kategorie != event.get("kategorie") and not geschuetzt and ist_haus_ausstellung(event):
                logger.info("Kategorie bleibt kultur (Ausstellung eines Hauses), KI schlug '%s' vor: '%s'",
                            kategorie, titel)
            elif kategorie and kategorie != event.get("kategorie") and not geschuetzt:
                aktualisierung["kategorie"] = kategorie
                logger.info(
                    "Kategorie korrigiert: '%s' → '%s' für Event '%s'",
                    event.get("kategorie"), kategorie, titel
                )

            # Reisefilter Stufe 2 (Plan docs/plan-reise-filter-2026-12-15.md, E3/E4): nur Sammelquellen ausblenden; eine
            # Redaktionsentscheidung über „abgelehnt“ (redaktion_felder) bleibt. Kein Eintrag in redaktion_felder.
            if ist_reise:
                if (event.get("quelle_name") or "") not in REISE_QUELLEN:
                    logger.info("Reiseangebot laut KI, aber Haus-Quelle – bleibt sichtbar: '%s' (%s)",
                                titel, event.get("quelle_name"))
                elif "abgelehnt" in (event.get("redaktion_felder") or []):
                    logger.info("Reiseangebot laut KI, aber von der Redaktion freigegeben – bleibt: '%s'", titel)
                else:
                    aktualisierung["abgelehnt"] = True
                    logger.warning("Reiseangebot erkannt (KI) – ausgeblendet: '%s' (%s, %s)",
                                   titel, event.get("ort"), event.get("quelle_name"))

            db.table("events").update(aktualisierung).eq("id", event_id).execute()
            verarbeitet += 1
            logger.info(
                "Event kategorisiert: '%s' | Kategorie: %s | Wiederkehrend: %s",
                titel, kategorie, ist_wiederkehrend
            )

        except Exception as e:
            logger.error(
                "Fehler beim Aktualisieren von Event '%s' (ID: %s): %s",
                titel, event_id, str(e)
            )
            # Status auf 'fehler' setzen
            try:
                db.table("events").update({"status": "fehler"}).eq("id", event_id).execute()
            except Exception:
                pass

    logger.info(
        "Kategorisierung abgeschlossen – %d von %d Events erfolgreich verarbeitet",
        verarbeitet, len(events)
    )
    return verarbeitet
