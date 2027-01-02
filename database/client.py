"""
client.py – DiesDasDüsseldorf
Supabase-Datenbankverbindung
Erstellt: 2026-02-24
"""
import logging
import time
import os
import re
from collections import Counter
from typing import Optional

from dotenv import load_dotenv
from supabase import create_client, Client

from pipeline.deduplication import (
    _titel_passt,
    KATEGORIE_FEST_FELD,
    TITEL_STATUS_FELD,
    bester_treffer,
    ist_rausgegangen,
    ist_spielzeit,
    kategorie_ersetzen,
    preis_normalisieren,
    spannen_treffer,
    spielzeit_treffer,
    vorstellungen_hinweis,
    vorstellungen_zeiten,
)
from pipeline.quellen_rang import (
    AGGREGATOR, HAUS, QUELLEN_FELD, quellen_der_zeile, quellen_eintrag, quellen_rang, quellen_vereinigen, rang_gespeichert,
)
from pipeline import dauerangebote
from pipeline.fett import ohne_fett
from pipeline.slug_generator import slug_fuer_event, slug_mit_suffix
from pipeline.unsichtbare_zeichen import ohne_unsichtbare

load_dotenv()

logger = logging.getLogger(__name__)

_supabase_client: Client | None = None

# Felder die beim Upsert ignoriert werden (server-seitig gesetzt)
_IGNORE_FELDER = {"id", "erstellt_am", "gepostet_am"}

# Felder die bei bereits gespeicherten Events ergänzt werden dürfen
_ANREICHERBARE_FELDER: list[str] = [
    "abgesagt",  # False → True, wenn eine Quelle die Absage meldet
    "adresse",
    "uhrzeit",
    "beschreibung",
    "preis",
    "bild_url",
    "kategorie",
    "stadtteil",
    "uhrzeit_hinweis",  # Öffnungszeiten einer Ausstellung (VisitDüsseldorf, Plan Ausstellungen 4.1), nur wenn leer
]

# Quellenangaben, die beim Vorrang-Wechsel (zur Quelle mit besserem Rang) mitgelesen werden
_QUELL_FELDER: list[str] = ["quelle_name", "quelle_url"]

# Felder, die beim Vorrang-Wechsel von der Quelle mit besserem Rang übernommen werden,
# auch wenn sie schon belegt sind (sonst gilt überall: nur leere Felder auffüllen)
_VORRANG_FELDER: list[str] = ["bild_url", "beschreibung", "preis", "adresse"]

# Spalten, die zum Abgleich bestehender Events geladen werden
# (beschreibung_quelle: Beschreibung wurde aus einer Veranstalter-Seite umgeschrieben, siehe
# pipeline/beschreibung_quellen.py – Spalte muss in der DB existieren)
# ort_id: Ortszuordnung (Plan docs/plan-locations-2026-11-18.md, 3.4) – für die Dubletten-Regel nach Häusern und
# zum Ergänzen einer fehlenden Zuordnung. Spalte muss in der DB existieren (database/orte_spielstaetten_2026-11-19.sql).
# redaktion_felder: im Admin-Bereich geänderte Felder, die die Pipeline nie überschreibt (Plan Admin-Dashboard 4.4,
# database/admin_events_2026-11-23.sql – Spalte muss in der DB existieren).
# quellen: alle Quellen des Events (Plan Quellen-Ausbau 4.3, database/quellen_spalte_2026-11-24.sql – muss existieren).
_ABGLEICH_SPALTEN_BASIS: str = ",".join(
    _QUELL_FELDER + ["beschreibung_quelle", "ort_id", "redaktion_felder"] + _ANREICHERBARE_FELDER
)
_ABGLEICH_SPALTEN: str = _ABGLEICH_SPALTEN_BASIS + ",quellen"
# ticket_url: Ticket-Link des Hauses (Plan Quellen-Ausbau 5.5.2, Schritt P1, database/ticket_url_2026-11-24.sql)

# Fehlt die Spalte quellen (SQL database/quellen_spalte_2026-11-24.sql nicht ausgeführt), scheitert sonst JEDE Abfrage
# und jeder Insert – am 24.11.2026 hat das einen ganzen Lauf gekostet (0 gespeichert, 2.909 Fehler). events_speichern
# prüft die Spalte deshalb einmal und arbeitet ohne sie weiter.
_QUELLEN_SPALTE: dict[str, bool] = {"da": True}
# Dasselbe für events.ticket_url (Schritt P1): ohne Spalte wird ohne Ticket-Link gespeichert
_TICKET_SPALTE: dict[str, bool] = {"da": True}
# events.ende_offen (Plan Ausstellungen 4.8, database/ausstellungen_ende_offen_2026-12-18.sql): Standard „nicht da“ –
# erst die Spaltenprobe in events_speichern schaltet sie ein. So scheitern Abfragen anderer Schritte, die
# _abgleich_spalten() nutzen (quellen_nachziehen, rausgegangen_nachziehen), nie an einer fehlenden Spalte. Ohne Spalte
# wird ohne ende_offen gespeichert und kein Ende nachgezogen.
_ENDE_SPALTE: dict[str, bool] = {"da": False}
# events.ganztaegig (Plan Ausstellungen 4.7, database/ganztaegig_2026-12-21.sql): null = automatisch. Seit D27 setzen
# Scraper true, wenn die Quelle einen Termin ausdrücklich „ganztägig“ nennt; nie false (das bleibt der Redaktion).
_GANZTAEGIG_SPALTE: dict[str, bool] = {"da": False}


def _abgleich_spalten() -> str:
    """Spalten für den Abgleich – mit quellen, ticket_url und Laufzeit (datum_bis, ende_offen), wenn es sie gibt."""
    spalten = _ABGLEICH_SPALTEN if _QUELLEN_SPALTE["da"] else _ABGLEICH_SPALTEN_BASIS
    if _TICKET_SPALTE["da"]:
        spalten += ",ticket_url"
    # Ohne gespeichertes Ende sähe der nächste Lauf das vorläufige Ende nicht (Plan 4.8, Cursor Nr. 18)
    if _ENDE_SPALTE["da"]:
        spalten += ",datum_bis,ende_offen"
    return spalten + ",ganztaegig" if _GANZTAEGIG_SPALTE["da"] else spalten


def _spalte_pruefen(db, spalte: str, schalter: dict, sql_datei: str, ohne: str) -> bool:
    """Gibt es events.<spalte>? Ergebnis gilt für diesen Lauf; ohne Spalte wird ohne dieses Feld gespeichert."""
    try:
        db.table("events").select(spalte).limit(1).execute()
        schalter["da"] = True
    except Exception as fehler:
        text = str(fehler)
        # Nur eine wirklich fehlende Spalte schaltet das Feld ab; ein kurzer Netz-/Serverfehler nicht
        # (sonst liefe der ganze Lauf ohne das Feld) – Cursor-Prüfung V1
        if any(z in text for z in ("42703", "PGRST204", "does not exist", "Could not find")):
            schalter["da"] = False
            logger.error("Spalte events.%s fehlt (%s) – speichere ohne %s. SQL %s ausführen!",
                         spalte, text[:120], ohne, sql_datei)
        else:
            schalter["da"] = True
            logger.warning("Spaltenprobe events.%s fehlgeschlagen (%s) – nehme an, dass die Spalte da ist",
                           spalte, text[:120])
    return schalter["da"]


def _quellen_spalte_pruefen(db) -> bool:
    """Gibt es events.quellen? Ohne Spalte wird ohne Quellenliste gespeichert."""
    return _spalte_pruefen(db, "quellen", _QUELLEN_SPALTE, "database/quellen_spalte_2026-11-24.sql", "Quellenliste")


def _ticket_spalte_pruefen(db) -> bool:
    """Gibt es events.ticket_url? Ohne Spalte wird ohne Ticket-Link gespeichert."""
    return _spalte_pruefen(db, "ticket_url", _TICKET_SPALTE, "database/ticket_url_2026-11-24.sql", "Ticket-Link")

def _ende_spalte_pruefen(db) -> bool:
    """Gibt es events.ende_offen? Ohne Spalte wird ohne sie gespeichert und kein vorläufiges Ende nachgezogen."""
    return _spalte_pruefen(db, "ende_offen", _ENDE_SPALTE, "database/ausstellungen_ende_offen_2026-12-18.sql",
                           "ende_offen (kein Nachziehen des vorläufigen Endes)")


def _ganztaegig_spalte_pruefen(db) -> bool:
    """Gibt es events.ganztaegig? Ohne Spalte wird die Angabe der Quelle nicht gespeichert."""
    return _spalte_pruefen(db, "ganztaegig", _GANZTAEGIG_SPALTE, "database/ganztaegig_2026-12-21.sql",
                           "„ganztägig“ aus der Quelle")


def _ganztaegig_update(bestehendes: dict, neu: dict) -> dict:
    """
    „ganztägig“ der Quelle (Plan Ausstellungen D27) nur in eine Zeile, die noch auf „automatisch“ (null) steht – eine
    Wahl der Redaktion (true/false) bleibt; dazu greift unten der Feldschutz. Ohne geladene Spalte: nichts.
    """
    if neu.get("ganztaegig") is True and "ganztaegig" in bestehendes and bestehendes["ganztaegig"] is None:
        return {"ganztaegig": True}
    return {}


def _laufzeit_update(bestehendes: dict, neu: dict, rang_neu: int, rang_alt: int) -> dict:
    """
    Ende einer Ausstellung mit vorläufigem Ende nachziehen (Plan Ausstellungen 4.8, Cursor Nr. 18, 23).

    Nur wenn die gespeicherte Zeile ende_offen hat (die Spalte also geladen wurde) und dieselbe Quelle oder eine mit
    strikt besserem Rang liefert – eine andere Quelle gleichen Rangs und schlechtere (Rausgegangen) nie:
    - wieder ohne Ende (ende_offen) → späteres vorläufiges Ende übernehmen, ein früheres nie;
    - mit echtem Ende → dieses Ende, auch wenn es früher liegt, und ende_offen = false (danach kein Rollieren mehr).
    ende_offen steht bewusst nicht in _ANREICHERBARE_FELDER: dort gälte false als leer.

    Außerdem (Schritt 3, Umsetzungsnotiz D12): Eine gespeicherte Zeile mit nur einem Tag (kein datum_bis nach dem Beginn,
    ende_offen false) wird zur Laufzeit, wenn ihr Haus sie jetzt mit Spanne liefert – die Stadtbüchereien haben ihre
    künftigen Ausstellungen bisher nur am ersten Tag gespeichert. Die Uhrzeit einer anderen Quelle (Öffnungszeit,
    Vernissage der VisitDüsseldorf-Tageszeile) fällt dabei weg, wenn das Haus keine nennt.
    """
    gleiche_quelle = bool(neu.get("quelle_name")) and neu.get("quelle_name") == bestehendes.get("quelle_name")
    if not (gleiche_quelle or rang_neu < rang_alt):
        return {}
    neu_bis, alt_bis = neu.get("datum_bis"), bestehendes.get("datum_bis")
    if not neu_bis:
        return {}
    if not bestehendes.get("ende_offen"):
        # Spalte nicht geladen (Schlüssel fehlt) oder schon echte Laufzeit → nichts ändern
        if "ende_offen" not in bestehendes or "ende_offen" not in neu or not _ist_laufzeit(neu):
            return {}
        if alt_bis and str(alt_bis)[:10] > str(neu.get("datum"))[:10]:
            return {}
        update = {"datum_bis": neu_bis, "ende_offen": bool(neu["ende_offen"])}
        if _uhrzeit_hhmm(neu.get("uhrzeit")) is None and bestehendes.get("uhrzeit"):
            update["uhrzeit"] = None
        return update
    if neu.get("ende_offen"):
        return {"datum_bis": neu_bis} if not alt_bis or neu_bis > alt_bis else {}
    if "ende_offen" not in neu:
        return {}  # Quelle ohne Laufzeit-Angabe (alter Scraper): nichts ändern
    update = {"ende_offen": False}
    if neu_bis != alt_bis:
        update["datum_bis"] = neu_bis
    return update


def _ist_laufzeit(zeile: dict) -> bool:
    """Mehrtägig: datum_bis nach datum (Ausstellung, Festival)."""
    bis, von = zeile.get("datum_bis"), zeile.get("datum")
    return bool(bis and von and str(bis)[:10] > str(von)[:10])


def _gleiche_quellseite(bestehendes: dict, neu: dict) -> bool:
    """Der neue Eintrag kommt von einer Seite, die die Zeile schon als Quelle hat (quelle_url oder Quellenliste)."""
    url = (neu.get("quelle_url") or "").strip()
    if not url:
        return False
    if url == (bestehendes.get("quelle_url") or "").strip():
        return True
    return any(isinstance(q, dict) and (q.get("url") or "").strip() == url for q in (bestehendes.get("quellen") or []))


def _laufzeit_und_termin(bestehendes: dict, neu: dict) -> bool:
    """
    Ausstellung (Laufzeit, ohne Uhrzeit) und Einzeltermin mit Uhrzeit am Beginn-Tag sind nicht dasselbe Event, auch bei
    gleichem Titel und Ort (Cursor-Befund 35: sonst bekäme die Ausstellung die Uhrzeit der Eröffnung oder Führung).
    Ohne geladenes datum_bis (Spalte ende_offen fehlt, _abgleich_spalten) gilt die bisherige Regel.
    Ausnahme (D12d, nur in dieser Richtung): Die gespeicherte Zeile ist der Eintagestermin und die neue Laufzeit kommt
    von einer Seite, die die Zeile schon als Quelle hat – die Ausstellung der Stadtbüchereien, deren Zeile am ersten Tag
    die Uhrzeit einer anderen Quelle bekommen hat, bleibt eine Zeile und wird zur Laufzeit (_laufzeit_update).
    Umgekehrt (gespeicherte Laufzeit, neuer Termin von derselben Seite – die Vernissage auf der VisitDüsseldorf-Seite
    der Ausstellung, Schritt 5) bleibt getrennt.
    """
    lang_alt, lang_neu = _ist_laufzeit(bestehendes), _ist_laufzeit(neu)
    if lang_alt == lang_neu:
        return False
    if lang_neu and _gleiche_quellseite(bestehendes, neu):
        return False
    termin = neu if lang_alt else bestehendes
    return _uhrzeit_hhmm(termin.get("uhrzeit")) is not None


# Spalten die noch nicht in der DB existieren – werden aus Inserts/Selects herausgefiltert
# Nachtragen via Supabase Dashboard: ALTER TABLE events ADD COLUMN instagram_location_id TEXT;
# post_typ (feed | reel) setzen einige Tier-3-Scraper, die Pipeline nutzt es aber noch nicht
_NICHT_IN_DB: set[str] = {"instagram_location_id", "post_typ"}

# Erkennung von Rausgegangen-Bildern (imageflow.rausgegangen.de / s3/.../rausgegangen)
_RAUSGEGANGEN_MUSTER = re.compile(r"rausgegangen", re.IGNORECASE)


def _gleiche_hauptquelle(bestehendes: dict, neu: dict) -> bool:
    """Neue Lieferung stammt von der Hauptquelle der Zeile und vom selben Termin (quelle_name und quelle_url gleich)."""
    name_alt, name_neu = (bestehendes.get("quelle_name") or "").strip(), (neu.get("quelle_name") or "").strip()
    url_alt, url_neu = (bestehendes.get("quelle_url") or "").strip(), (neu.get("quelle_url") or "").strip()
    return bool(name_alt and url_alt) and name_alt == name_neu and url_alt == url_neu


def _ist_rausgegangen_bild(bild_url: Optional[str]) -> bool:
    """Erkennt ob eine Bild-URL von Rausgegangen stammt."""
    return bool(bild_url and _RAUSGEGANGEN_MUSTER.search(bild_url))


def _verbindung_abgerissen(fehler: Exception) -> bool:
    """Abgerissene Verbindung zu Supabase (HTTP/2 ConnectionTerminated, Protokoll- oder Lesefehler) – lohnt einen zweiten Versuch."""
    text = f"{type(fehler).__name__} {fehler}"
    return any(k in text for k in ("ConnectionTerminated", "RemoteProtocolError", "ReadError", "ConnectError", "Server disconnected"))


def _jetzt_iso() -> str:
    from datetime import datetime, timezone
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _anreicherungs_update_bauen(
    bestehendes: dict, neu: dict, kategorie_fest: bool = False, rang_neu: Optional[int] = None,
) -> dict:
    """
    Berechnet welche Felder eines bestehenden DB-Eintrags angereichert werden sollen.

    Regeln:
    - Feld wird ergänzt wenn im bestehenden Eintrag None/leer und im neuen Eintrag belegt
      (gilt in jede Richtung – auch Rausgegangen füllt Lücken einer anderen Quelle)
    - bild_url: Rausgegangen-Bild wird durch nicht-Rausgegangen-Bild ersetzt,
      auch wenn bereits vorhanden. Liefert die gespeicherte Quelle selbst (gleicher quelle_name und gleiche
      quelle_url) eine andere Bildadresse, gilt die neue: die alte ist dann meist tot (d-live stellte am 19.12.2026
      von .jpg/.png auf .webp um, die alten Adressen liefern 404)
    - Vorrang (Plan Quellen-Ausbau 4.2, Schritt R1): Hat der neue Eintrag einen strikt besseren Rang
      (pipeline/quellen_rang.py) und einen eigenen Link, wechselt die Quelle (quelle_name, quelle_url); Preis,
      Adresse und Beschreibung kommen dann von der besseren Quelle, soweit sie dort belegt sind, das Bild nur, wenn
      das bisherige von Rang ≥ 4 stammt. Gleicher oder schlechterer Rang wechselt nie – so springt kein Event
      zwischen zwei Quellen hin und her. Slug, abgleich_* und ort_id bleiben.
      Ausnahme: Eine aus der Veranstalter-Seite recherchierte Beschreibung (beschreibung_quelle) bleibt.

    Args:
        bestehendes: Aktueller DB-Eintrag
        neu: Neu eingehender Event (ohne interne „_“-Felder, siehe events_speichern)
        rang_neu: Rang der Quelle des neuen Events. events_speichern rechnet ihn vor dem Entfernen von `_scraper`
            aus dem Anzeigenamen; ohne Angabe gilt der Rang des gespeicherten Namens (quelle_name).

    Returns:
        Dict mit Feldern die aktualisiert werden sollen (leer = kein Update nötig)
    """
    update: dict = {}
    # Plan Beschreibungen E9 (Fassung 4): auch der Handweg quellen_nachziehen übernimmt keine „**“ aus einer Quelle
    if isinstance(neu.get("beschreibung"), str) and "**" in neu["beschreibung"]:
        neu = {**neu, "beschreibung": ohne_fett(neu["beschreibung"])}
    if rang_neu is None:
        rang_neu = quellen_rang(neu)
    rang_alt = rang_gespeichert(bestehendes.get("quelle_name"), bestehendes.get("quelle_url"))

    # Ortszuordnung: nur ergänzen, wenn sie fehlt – nie NULL und nie eine vorhandene ersetzen (das tut nur der
    # Nachtrag mit einem Treffer des gespeicherten Namens, Plan Locations 3.4)
    if neu.get("ort_id") and not bestehendes.get("ort_id"):
        update["ort_id"] = neu["ort_id"]

    for feld in _ANREICHERBARE_FELDER:
        db_wert = bestehendes.get(feld)
        neu_wert = neu.get(feld)

        if feld == "bild_url":
            # Rausgegangen-Bild durch bessere Quelle ersetzen
            if _ist_rausgegangen_bild(db_wert) and neu_wert and not _ist_rausgegangen_bild(neu_wert):
                update[feld] = neu_wert
            elif not db_wert and neu_wert:
                update[feld] = neu_wert
            elif neu_wert and neu_wert != db_wert and _gleiche_hauptquelle(bestehendes, neu):
                update[feld] = neu_wert  # die Quelle hat ihre Bildadresse geändert
        elif feld == "kategorie" and kategorie_ersetzen(db_wert, neu_wert, kategorie_fest):
            # z.B. Kalender lieferte "kultur", Führungs-Scraper weiß: "stadtfuehrung"
            update[feld] = neu_wert
        else:
            if not db_wert and neu_wert:
                update[feld] = neu_wert

    # Uhrzeit: Bei Abweichung gilt die des Veranstalters (Rang 1) – die anderen nennen oft den Einlass statt des Beginns.
    # Gleicher Rang ändert die Uhrzeit nicht.
    neue_zeit = _uhrzeit_hhmm(neu.get("uhrzeit"))
    if (neue_zeit and bestehendes.get("uhrzeit") and neue_zeit != _uhrzeit_hhmm(bestehendes.get("uhrzeit"))
            and rang_neu == HAUS and rang_alt > HAUS):
        update["uhrzeit"] = neu["uhrzeit"]

    # Quellenwechsel nur zu einem strikt besseren Rang und nur mit eigenem Link (ohne ihn zeigte „Zum Termin“ ins Leere)
    if rang_neu < rang_alt and neu.get("quelle_url"):
        for feld in _QUELL_FELDER + _VORRANG_FELDER:
            if feld == "beschreibung" and bestehendes.get("beschreibung_quelle"):
                continue  # aus der Veranstalter-Seite recherchierter Text bleibt (nur Lücken würden gefüllt)
            if feld == "bild_url" and rang_alt < AGGREGATOR:
                continue  # Bild eines Hauses, Ticketverkaufs oder Portals bleibt (leere Werte füllt die Schleife oben)
            neu_wert = neu.get(feld)
            if neu_wert and neu_wert != bestehendes.get(feld):
                update[feld] = neu_wert

    # Ticket-Link des Hauses (Plan Quellen-Ausbau 5.5.2, Schritt P1): ergänzen, wenn er fehlt. Ein vorhandener bleibt,
    # wenn die neue Quelle keinen hat (leere Werte überschreiben nie). Ersetzt wird er bei einem Quellenwechsel zu
    # einem besseren Rang und von der Quelle, die schon Hauptquelle ist (das Haus hat den Link geändert) – nie von
    # einer schlechteren oder fremden Quelle gleichen Rangs.
    neu_ticket, alt_ticket = neu.get("ticket_url"), bestehendes.get("ticket_url")
    if neu_ticket and neu_ticket != alt_ticket and (
        not alt_ticket
        or (rang_neu < rang_alt and neu.get("quelle_url"))
        or (neu.get("quelle_name") and neu.get("quelle_name") == bestehendes.get("quelle_name"))
    ):
        update["ticket_url"] = neu_ticket

    # Quellenliste (Plan Quellen-Ausbau 4.3): die Quellen des neuen Eintrags ergänzen; geschrieben wird nur bei einer
    # neuen Quelle, anderem Link/Rang, veraltetem „zuletzt“ oder wenn die Zeile noch gar keine Liste hat
    if neu.get("quellen"):
        liste, geaendert = quellen_vereinigen(quellen_der_zeile(bestehendes), neu["quellen"])
        if geaendert or not bestehendes.get("quellen"):
            update["quellen"] = liste

    # Laufzeit: vorläufiges Ende nachziehen oder echtes Ende übernehmen (Plan Ausstellungen 4.8)
    update.update(_laufzeit_update(bestehendes, neu, rang_neu, rang_alt))
    update.update(_ganztaegig_update(bestehendes, neu))

    # Feldschutz (Plan docs/plan-admin-dashboard-2026-11-23.md, 4.4 Teil A, E7): Felder, die die Redaktion im
    # Admin-Bereich geändert hat, schreibt die Pipeline nie – an keiner der vier Stellen oben (ort_id-Nachtrag,
    # Schleife inkl. bild_url/kategorie/abgesagt, Uhrzeit-Block, Quellenwechsel).
    geschuetzt = set(bestehendes.get("redaktion_felder") or [])
    if geschuetzt:
        update = {k: v for k, v in update.items() if k not in geschuetzt}
    return update


def _abgleich_redaktion(db: Client, titel: str, datum: str, ort: str, uhrzeit: Optional[str],
                        neu: Optional[dict] = None) -> Optional[dict]:
    """
    Schritt 0 (Plan Admin-Dashboard 4.4 Teil B): Findet ein Event wieder, dessen Titel, Datum, Uhrzeit oder Ort die
    Redaktion geändert hat. Dafür stehen die Werte der Quelle in abgleich_titel/_datum/_uhrzeit/_ort. Getroffen wird
    nur bei genau EINER passenden Zeile (Uhrzeit wie in Schritt 1: gleich, oder eine fehlt); sonst laufen die
    Schritte 1–3 wie bisher (Cursor-Prüfung 2, Befund 3).
    Ausstellung (Laufzeit) und Einzeltermin mit Uhrzeit sind auch hier nie dasselbe Event (_laufzeit_und_termin,
    Cursor-Befund 38); verglichen wird mit dem gespeicherten datum/datum_bis der Zeile. neu: das neue Event.
    """
    treffer = (
        db.table("events")
        .select("id,datum,abgleich_uhrzeit," + _abgleich_spalten())
        .eq("abgleich_titel", titel)
        .eq("abgleich_datum", datum)
        .eq("abgleich_ort", ort)
        .execute()
    )
    neue_zeit = _uhrzeit_hhmm(uhrzeit)
    passend = [
        z for z in (treffer.data or [])
        if (neue_zeit is None or _uhrzeit_hhmm(z.get("abgleich_uhrzeit")) in (None, neue_zeit))
        and not (neu is not None and _laufzeit_und_termin(z, neu))
    ]
    if len(passend) == 1:
        logger.info("Abgleich über Redaktionsänderung (Schritt 0): '%s' (%s)", titel[:40], datum)
        return passend[0]
    return None


def _laufzeitbestand(db: Client, cache: dict) -> list[dict]:
    """
    Sichtbare Laufzeiten in der Datenbank (datum_bis ab heute und nach dem Beginn, mit oder ohne Uhrzeit) – einmal je
    Lauf geladen, mit Ortszuordnung wie _tagesbestand. Grundlage für _spannenbestand und laufzeit_derselben_seite. Nur mit
    Spalte ende_offen (sonst lädt _abgleich_spalten kein datum_bis).
    """
    if "laufzeiten" not in cache:
        cache["laufzeiten"] = []
        if _ENDE_SPALTE["da"]:
            from datetime import date as _date
            try:
                antwort = (
                    db.table("events")
                    .select("id,titel,ort,datum,slug,abgelehnt,erstellt_am," + _abgleich_spalten())
                    .gte("datum_bis", _date.today().isoformat())
                    .execute()
                )
                from pipeline.ort_zuordnung import annotieren
                cache["laufzeiten"] = [
                    annotieren(z) for z in (antwort.data or []) if not z.get("abgelehnt") and _ist_laufzeit(z)
                ]
            except Exception as e:
                logger.warning("Laufzeit-Bestand nicht ladbar: %s", str(e))
    return cache["laufzeiten"]


def _spannenbestand(db: Client, cache: dict) -> list[dict]:
    """
    Laufende Ausstellungen in der Datenbank (sichtbar, Laufzeit ab heute, ohne Uhrzeit). Rückfall für
    Rausgegangen-Tageskopien, wenn die Hausquelle im Lauf nichts geliefert hat und die Ausstellung nur in der Datenbank
    steht (Plan Ausstellungen 4.4, Teil 2).
    """
    if "spannen" not in cache:
        cache["spannen"] = [z for z in _laufzeitbestand(db, cache) if not z.get("uhrzeit")]
    return cache["spannen"]


def _spielzeit_hinweis_update(bestehendes: dict, update: dict, neu_hinweis: Optional[str] = None,
                              zeiten: Optional[list] = None) -> None:
    """
    Plan Scraper-Nachlauf Schritt 6 (Cursor-Befund 7/8): Hinweis einer gespeicherten Spielzeit (SPIELZEIT_HAEUSER).
    Ein Regel-Hinweis („Vorstellungen …“) wird mit den neuen Zeiten vereinigt – aus dem neuen Regel-Hinweis
    (vorstellungen_zeiten) oder den Zeiten gemischter Vorstellungen. Ein anderer gespeicherter Hinweis bleibt (auch gegen
    die „nur wenn leer“-Anreicherung), ebenso ein Feld der Redaktion. Schreibt nur bei einer Änderung.
    """
    alt = bestehendes.get("uhrzeit_hinweis")
    if "uhrzeit_hinweis" in (bestehendes.get("redaktion_felder") or []):
        update.pop("uhrzeit_hinweis", None)
        return
    neue_zeiten = list(zeiten or []) + vorstellungen_zeiten(neu_hinweis)
    if alt and not alt.startswith("Vorstellungen"):
        update.pop("uhrzeit_hinweis", None)
        return
    if not neue_zeiten:
        return  # kein Regel-Hinweis im neuen Eintrag – die normale Anreicherung gilt
    hinweis = vorstellungen_hinweis(alt, neue_zeiten)
    if hinweis and hinweis != alt:
        update["uhrzeit_hinweis"] = hinweis
    else:
        update.pop("uhrzeit_hinweis", None)


def laufzeit_derselben_seite(bestand: list[dict], neu: dict) -> Optional[dict]:
    """
    Plan Scraper-Nachlauf 2026-12-22, E2: Dieselbe Quelle liefert für dieselbe Seite eine Laufzeit mit anderem Beginn –
    das Apollo setzte den Beginn laufender Shows auf „heute“, VisitDüsseldorf setzt firstDate auf den nächsten Termin.
    Abgeglichen wird über Titel + Tag + Ort; ein neuer Beginn fand die Zeile nicht, jeder Lauf legte eine weitere an.
    Treffer: sichtbare gespeicherte Laufzeit derselben Quelle und derselben quelle_url, deren Zeitraum den neuen
    überschneidet, und mit passendem Titel (manche Scraper nennen die Programmseite als Rückfall-Adresse – dort stünden
    sonst verschiedene Shows unter einer URL). Nur für eine neue Laufzeit ohne Uhrzeit. Mehrere Treffer: frühester Beginn, dann die ältere Zeile
    (Cursor-Befund 2); die übrigen räumt die SQL auf.
    """
    if not _ist_laufzeit(neu) or _uhrzeit_hhmm(neu.get("uhrzeit")) is not None:
        return None
    name, url = (neu.get("quelle_name") or "").strip(), (neu.get("quelle_url") or "").strip()
    if not name or not url:
        return None
    von, bis = str(neu["datum"])[:10], str(neu["datum_bis"])[:10]
    treffer = [
        z for z in bestand
        if (z.get("quelle_name") or "").strip() == name and (z.get("quelle_url") or "").strip() == url
        and str(z.get("datum"))[:10] <= bis and str(z.get("datum_bis"))[:10] >= von
        and (z.get("titel") == neu.get("titel") or _titel_passt(z, neu))
    ]
    if not treffer:
        return None
    return min(treffer, key=lambda z: (str(z.get("datum"))[:10], str(z.get("erstellt_am") or "")))


# Merker des Rausgegangen-Scrapers (scraper/tier1/rausgegangen.DAUER_KANDIDAT) – hier als Text, damit der Speicherpfad
# den Scraper (Playwright) nicht importiert
_DAUER_KANDIDAT = "_dauer_kandidat"
_DAUER_SPALTEN = ("id,titel,datum,datum_bis,uhrzeit,uhrzeit_hinweis,ort,quelle_url,abgelehnt,redaktion_felder,"
                  "ende_offen,erstellt_am,bild_url,preis")
DAUER_RUECKBLICK_TAGE = 60


def _dauerbestand(db: Client, cache: dict) -> list[dict]:
    """
    Rausgegangen-Zeilen für die Dauerangebote (Plan Dauerangebote E2–E4), einmal je Lauf: alle Dauerzeilen (auch
    abgelaufene – kommt das Angebot wieder, lebt die Zeile wieder auf) und Tageszeilen ohne Laufzeit der letzten
    DAUER_RUECKBLICK_TAGE Tage ohne Uhrzeit oder mit 00:00 (Bestand vor E1).
    """
    if "dauer" not in cache:
        from datetime import date as _date, timedelta as _td
        zeilen: dict[str, dict] = {}
        abfragen = [
            lambda: db.table("events").select(_DAUER_SPALTEN).eq("quelle_name", "Rausgegangen")
            .eq("uhrzeit_hinweis", dauerangebote.HINWEIS),
            lambda: db.table("events").select(_DAUER_SPALTEN).eq("quelle_name", "Rausgegangen")
            .gte("datum", (_date.today() - _td(days=DAUER_RUECKBLICK_TAGE)).isoformat())
            .is_("datum_bis", "null").or_("uhrzeit.is.null,uhrzeit.eq.00:00:00"),
        ]
        for abfrage in abfragen:
            von = 0
            while True:
                teil = abfrage().order("id").range(von, von + 999).execute().data or []
                for z in teil:
                    zeilen[z["id"]] = z
                if len(teil) < 1000:
                    break
                von += 1000
        cache["dauer"] = list(zeilen.values())
    return cache["dauer"]


def _dauerangebot_speichern(db: Client, datensatz: dict, cache: dict) -> Optional[str]:
    """
    Plan Dauerangebote E3/E4: Rausgegangen-Kachel mit „00:00“ in eine bestehende Dauerzeile (verlängern) oder eine
    frühere Tageszeile desselben URL-Stamms (wird zur Dauerzeile). Rückgabe „verlaengert“, „erkannt“ oder None (erste
    Sichtung oder Fehler → normaler Speicherweg, Tageszeile ohne Uhrzeit).
    """
    try:
        bestand = _dauerbestand(db, cache)
    except Exception as e:
        logger.warning("Dauerangebote: Bestand nicht ladbar (%s) – '%s' als Tageszeile", str(e),
                       (datensatz.get("titel") or "")[:40])
        return None
    dauer, frueher = dauerangebote.passende(bestand, datensatz)
    zeile = dauer or frueher
    if zeile is None:
        return None
    update = dauerangebote.update_bauen(zeile, datensatz, umwandeln=dauer is None)
    if update:
        db.table("events").update(update).eq("id", zeile["id"]).execute()
        zeile.update(update)
    if dauer is None:
        logger.warning("Dauerangebot erkannt: '%s' (%s, Zeile vom %s bis %s)", (datensatz.get("titel") or "")[:50],
                       datensatz.get("ort"), str(zeile.get("datum"))[:10], str(zeile.get("datum_bis"))[:10])
        return "erkannt"
    logger.info("Dauerangebot verlängert: '%s' bis %s", (datensatz.get("titel") or "")[:50],
                str(zeile.get("datum_bis"))[:10])
    return "verlaengert"


def _laufzeit_seite_update(bestehendes: dict, neu: dict) -> dict:
    """
    E2: Beginn und Ende der wiedererkannten Laufzeit. Der Beginn wandert nie nach hinten (nur ein früherer wird
    übernommen); ein echtes Ende der eigenen Quelle gilt, auch wenn es früher liegt. Ein vorläufiges Ende (ende_offen)
    regelt _laufzeit_update. Felder der Redaktion bleiben.
    """
    geschuetzt = set(bestehendes.get("redaktion_felder") or [])
    update: dict = {}
    if "datum" not in geschuetzt and str(neu["datum"])[:10] < str(bestehendes.get("datum"))[:10]:
        update["datum"] = neu["datum"]
    neu_bis, alt_bis = str(neu.get("datum_bis") or "")[:10], str(bestehendes.get("datum_bis") or "")[:10]
    if ("datum_bis" not in geschuetzt and not neu.get("ende_offen") and not bestehendes.get("ende_offen")
            and neu_bis and neu_bis != alt_bis):
        update["datum_bis"] = neu["datum_bis"]
    return update


def _tagesbestand(db: Client, datum: str, cache: dict[str, list[dict]]) -> list[dict]:
    """Alle gespeicherten Events eines Tages (einmal je Lauf und Datum geladen) für den Ähnlichkeitsabgleich."""
    if datum not in cache:
        try:
            antwort = (
                db.table("events")
                .select("id,titel,ort,datum,slug," + _abgleich_spalten())
                .eq("datum", datum)
                .execute()
            )
            # Haus der Zuordnung für die Dubletten-Regel (ohne Index aus Schritt 1d: Namensvergleich wie bisher)
            from pipeline.ort_zuordnung import annotieren
            cache[datum] = [annotieren(z) for z in (antwort.data or [])]
        except Exception as e:
            logger.warning("Tagesbestand für %s nicht ladbar: %s", datum, str(e))
            cache[datum] = []
    return cache[datum]


# ── Geänderte Uhrzeit der Quelle (10.12.2026, Cursor-Prüfung eingearbeitet) ──────────────────────────────────────
# Ändert eine Quelle die Uhrzeit eines Termins (d.live: Promi-Tischtennis-WM 20:15 → 20:00, Manifest Girls 20:30 → 21:00,
# Broilers 19:00 → 20:00), hielten Schritt 1 und die Slug-Prüfung die neue Uhrzeit für eine weitere Vorstellung: Es
# entstand eine zweite Zeile, die alte blieb, und die Website zeigte „div. Zeiten“. Erkennungsmerkmal: Die Quelle liefert
# für ihre eigene Event-Seite an diesem Tag nur noch EINE Uhrzeit, gespeichert ist genau eine Zeile derselben Seite mit
# demselben Titel und einer anderen Uhrzeit. Altzeilen blendet der Lauf bewusst NICHT aus: Mehrere Scraper behalten je
# Adresse nur den ersten Termin, eine fehlende Vorstellung ist daher kein sicheres Zeichen (Cursor-Prüfung, Befund 1).
# Bestehende Altlasten: database/uhrzeit_verlegt_2026-12-10.sql.

_TERMIN_SPALTEN = "id,titel,uhrzeit,quelle_name,quelle_url,datum"
_UMLAUTE = str.maketrans({"ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss"})


def _url_norm(url: str) -> str:
    """Adresse für den Vergleich: Schema und Host klein, ohne „www.“, ohne Fragment und Schrägstrich am Ende.
    Der Abfrageteil bleibt (er trägt oft die Kennnummer, z. B. zakk ?event=…)."""
    url = (url or "").strip().split("#", 1)[0]
    treffer = re.match(r"^([a-z]+)://(?:www\.)?([^/?]+)(.*)$", url, re.IGNORECASE)
    if treffer:
        url = f"{treffer.group(1).lower()}://{treffer.group(2).lower()}{treffer.group(3)}"
    return url.rstrip("/")


def _titel_norm(titel: str) -> str:
    """Titel für den Vergleich: ohne unsichtbare Zeichen, klein, Umlaute ausgeschrieben, nur Buchstaben und Ziffern."""
    return " ".join(re.findall(r"[a-z0-9]+", ohne_unsichtbare(titel or "").lower().translate(_UMLAUTE)))


_TITEL_ROH = "_titel_roh"  # Titel der Quelle vor der Bereinigung (internes Feld, wird nicht gespeichert)


def _unsichtbare_entfernen(event: dict) -> None:
    """
    Titel und Beschreibung ohne U+00AD, U+200B, U+FEFF (pipeline/unsichtbare_zeichen). Im Titel fallen dabei
    entstandene doppelte Leerzeichen weg; die Beschreibung behält ihre Absätze. Der alte Titel bleibt in _titel_roh
    für Schritt 0: abgleich_titel einer Redaktionsänderung kann das Zeichen noch tragen (Cursor-Prüfung, Befund 1).
    """
    titel = event.get("titel")
    if isinstance(titel, str):
        sauber = ohne_unsichtbare(titel)
        if sauber != titel:
            event[_TITEL_ROH] = titel
            event["titel"] = re.sub(r" {2,}", " ", sauber).strip() or titel
    if isinstance(event.get("beschreibung"), str):
        # Plan Beschreibungen E9: Sternchen „**“ tragen nur eigene Texte (beschreibung_quellen, Redaktion) – Scraper nie
        event["beschreibung"] = ohne_fett(ohne_unsichtbare(event["beschreibung"]))


def _termin_schluessel(event: dict) -> Optional[tuple[str, str, str]]:
    """(Quelle, eigene Event-Seite, Datum) – None, wenn die Adresse keine eigene Seite des Events ist."""
    from pipeline.deduplication import url_ist_eigen
    name = (event.get("quelle_name") or "").strip()
    url = (event.get("quelle_url") or "").strip()
    datum = str(event.get("datum") or "")[:10]
    if not (name and url and datum) or not url_ist_eigen(url, event.get("titel") or ""):
        return None
    return name, _url_norm(url), datum


def _lauf_zeiten(events: list[dict]) -> dict[tuple[str, str, str], set[Optional[str]]]:
    """Je (Quelle, eigene Seite, Datum) die Uhrzeiten, die dieser Lauf liefert (None = ohne Uhrzeit)."""
    zeiten: dict[tuple[str, str, str], set[Optional[str]]] = {}
    for event in events:
        schluessel = _termin_schluessel(event)
        if schluessel:
            zeiten.setdefault(schluessel, set()).add(_uhrzeit_hhmm(event.get("uhrzeit")))
    return zeiten


def _termin_index_laden(db: Client, ab: str, schluessel: set[tuple[str, str, str]]) -> dict[tuple[str, str, str], list[dict]]:
    """
    Gespeicherte, sichtbare Termine ab `ab`, gruppiert nach (Quelle, eigene Seite, Datum) – nur für die Schlüssel dieses
    Laufs. Seitenweise, schmale Spalten. Fehler → leerer Index (dann gilt die alte Logik: weitere Vorstellung).
    """
    index: dict[tuple[str, str, str], list[dict]] = {}
    if not schluessel:
        return index
    start = 0
    try:
        while True:
            antwort = (
                db.table("events").select(_TERMIN_SPALTEN).eq("abgelehnt", False).gte("datum", ab)
                .order("id").range(start, start + 999).execute()
            )
            seite = antwort.data or []
            for zeile in seite:
                # Ob die Adresse eine eigene Seite ist, hat schon der Schlüssel des Laufs geprüft – hier reicht sie selbst
                k = ((zeile.get("quelle_name") or "").strip(), _url_norm(zeile.get("quelle_url") or ""),
                     str(zeile.get("datum") or "")[:10])
                if k in schluessel:
                    index.setdefault(k, []).append(zeile)
            if len(seite) < 1000:
                return index
            start += 1000
    except Exception as e:
        logger.warning("Termine für den Uhrzeit-Abgleich nicht ladbar – geänderte Uhrzeiten bleiben unerkannt: %s", e)
        return {}


def _verlegter_termin(db: Client, index: dict, schluessel: Optional[tuple], titel: str,
                      neue_zeit: Optional[str]) -> Optional[dict]:
    """
    Schritt 1b: Die einzige gespeicherte Zeile derselben Quelle und eigenen Seite am selben Tag, wenn sie denselben Titel
    (normalisiert) und eine andere Uhrzeit hat und die Quelle in diesem Lauf nur noch `neue_zeit` liefert (nur dann steht
    `schluessel` im Index). Ein anderer Titel unter derselben Adresse ist eine andere Vorstellung (Cursor-Prüfung,
    Befund 2). Liefert die vollständige Zeile (Abgleich-Spalten) oder None.
    """
    if not neue_zeit or schluessel not in index:
        return None
    zeilen = index[schluessel]
    if len(zeilen) != 1:
        return None
    zeile = zeilen[0]
    alte_zeit = _uhrzeit_hhmm(zeile.get("uhrzeit"))
    if not alte_zeit or alte_zeit == neue_zeit or _titel_norm(zeile.get("titel") or "") != _titel_norm(titel):
        return None
    antwort = db.table("events").select("id," + _abgleich_spalten()).eq("id", zeile["id"]).execute()
    return (antwort.data or [None])[0]


def _uhrzeit_hhmm(wert: Optional[str]) -> Optional[str]:
    """Normalisiert Uhrzeiten auf HH:MM ("20:00:00" → "20:00"), leer → None."""
    if not wert:
        return None
    return str(wert)[:5]


def _slug_pruefen(db: Client, basis: str, uhrzeit: Optional[str],
                  neu: Optional[dict] = None) -> tuple[Optional[dict], str]:
    """
    Prüft einen neuen Slug gegen bereits gespeicherte Events.

    - Gibt es unter dem Basis-Slug (oder seinen Suffix-Varianten -b, -c …) ein Event mit
      gleicher Uhrzeit (oder fehlt bei einem der beiden die Uhrzeit), ist es dasselbe Event
      aus einer anderen Quelle → dieses Event wird zur Anreicherung zurückgegeben.
    - Sonst ist es eine weitere Vorstellung am selben Tag → erster freier Slug (-b, -c …).
    - Ausstellung (Laufzeit) und Einzeltermin mit Uhrzeit sind nie dasselbe Event (_laufzeit_und_termin, Cursor-Befund
      36): die Eröffnung am Beginn-Tag hat denselben Slug wie die Ausstellung, bekommt aber einen eigenen (-b).

    Args:
        neu: das neue Event (für datum/datum_bis); ohne Angabe gilt nur die Uhrzeit-Regel

    Returns:
        (bestehendes_event_oder_None, freier_slug)
    """
    try:
        antwort = (
            db.table("events")
            .select("id,slug," + _abgleich_spalten())
            # PostgREST-Platzhalter "*" statt "%": ein "%" am Ende wird nicht URL-kodiert und lässt die
            # Anfrage beim Supabase-Gateway scheitern (Cloudflare 1101) – dann fehlte der Abgleich und jede
            # weitere Vorstellung am selben Tag scheiterte am eindeutigen Slug (bis 2026-11-05)
            .like("slug", f"{basis}*")
            .execute()
        )
    except Exception as e:
        logger.warning("Slug-Prüfung für '%s' fehlgeschlagen: %s", basis, str(e))
        return None, basis

    # Nur exakt den Basis-Slug und seine Suffix-Varianten berücksichtigen
    # (".like" findet auch längere Slugs, die zufällig mit dem Basis-Slug beginnen)
    muster = re.compile(rf"^{re.escape(basis)}(-[a-z]|-\d+)?$")
    kandidaten = [z for z in (antwort.data or []) if muster.match(z.get("slug") or "")]

    neue_zeit = _uhrzeit_hhmm(uhrzeit)
    for kandidat in kandidaten:
        alte_zeit = _uhrzeit_hhmm(kandidat.get("uhrzeit"))
        # datum steht nicht in der Select – der Slug enthält den Tag, es ist der des neuen Events
        if neu is not None and _laufzeit_und_termin({**kandidat, "datum": neu.get("datum")}, neu):
            continue
        if neue_zeit is None or alte_zeit is None or neue_zeit == alte_zeit:
            logger.info(
                "Duplikat über Slug erkannt: '%s' (%s) – wird angereichert statt neu angelegt",
                kandidat["slug"], neue_zeit or "ohne Uhrzeit",
            )
            return kandidat, kandidat["slug"]

    vergeben = {z["slug"] for z in kandidaten}
    freier_slug = slug_mit_suffix(basis, vergeben)
    if freier_slug != basis:
        logger.info("Weitere Vorstellung am selben Tag: Slug '%s'", freier_slug)
    return None, freier_slug


def get_supabase_client() -> Client:
    """
    Gibt eine Supabase-Client-Instanz zurück (Singleton).
    Wirft einen Fehler wenn die Umgebungsvariablen fehlen.
    """
    global _supabase_client

    if _supabase_client is not None:
        return _supabase_client

    url = os.getenv("SUPABASE_URL")
    # Die Pipeline schreibt Events und braucht dafür den service_role-Key (umgeht RLS).
    # SUPABASE_KEY (anon) reicht seit Einführung der Rollen nur noch zum Lesen.
    key = os.getenv("SUPABASE_SERVICE_KEY")
    if not key:
        key = os.getenv("SUPABASE_KEY")
        logger.warning(
            "SUPABASE_SERVICE_KEY fehlt – nutze SUPABASE_KEY. "
            "Mit aktiver RLS schlägt das Speichern von Events damit fehl."
        )

    if not url or not key:
        raise EnvironmentError(
            "SUPABASE_URL und SUPABASE_SERVICE_KEY müssen in der .env Datei gesetzt sein."
        )

    try:
        _supabase_client = create_client(url, key)
        logger.info("Supabase-Verbindung erfolgreich hergestellt.")
    except Exception as e:
        logger.error("Supabase-Verbindung fehlgeschlagen: %s", str(e))
        raise

    return _supabase_client


def events_speichern(events: list[dict]) -> dict:
    """
    Speichert eine Liste von Events in Supabase.

    Für neue Events: INSERT.
    Für bereits vorhandene Events (Duplikat nach Titel + Datum + Ort und gleicher bzw. fehlender Uhrzeit;
    eine andere Uhrzeit ist ein weiterer Termin am selben Tag und wird neu angelegt):
      - Fehlende Felder werden aus dem neuen Eintrag ergänzt.
      - Ein Rausgegangen-Bild wird durch ein Bild einer anderen Quelle ersetzt,
        sofern der neue Eintrag ein besseres Bild mitbringt.
      - Ein Eintrag wechselt zur Quelle mit strikt besserem Rang (Vorrang-Regel, siehe
        _anreicherungs_update_bauen, pipeline/quellen_rang.py); der Slug bleibt.

    Args:
        events: Liste von Event-Dicts im DiesDasDüsseldorf-Format

    Returns:
        Dict mit Statistiken: {"gespeichert": int, "duplikate": int,
                                "angereichert": int, "fehler": int,
                                "neu_pro_quelle": Counter}
    """
    neu_pro_quelle: Counter = Counter()
    if not events:
        logger.info("Keine Events zum Speichern übergeben.")
        return {"gespeichert": 0, "duplikate": 0, "angereichert": 0, "fehler": 0, "neu_pro_quelle": neu_pro_quelle}

    db = get_supabase_client()
    _quellen_spalte_pruefen(db)
    _ticket_spalte_pruefen(db)
    _ende_spalte_pruefen(db)
    _ganztaegig_spalte_pruefen(db)
    gespeichert = 0
    duplikate = 0
    angereichert = 0
    fehler = 0
    tagesbestand: dict[str, list[dict]] = {}  # Datum → gespeicherte Events (für den Ähnlichkeitsabgleich)
    spannen_cache: dict = {}  # laufende Ausstellungen (Rückfall für Rausgegangen-Tageskopien, Plan Ausstellungen 4.4)
    dauer_cache: dict = {}  # Rausgegangen-Dauerangebote (Plan Dauerangebote)
    dauer_erkannt = 0
    kopien = 0
    # Unsichtbare Zeichen (U+00AD, U+200B, U+FEFF) vor jedem Abgleich entfernen – sonst fände Schritt 1
    # (.eq("titel", …)) die bereinigte Zeile nicht, und der Slug-Schritt schriebe den alten Titel zurück
    # (Plan Search-Console-Befunde 2026-12-29, Schritt 1); vor _lauf_zeiten, das die Titel schon liest (Befund 2)
    for event in events:
        _unsichtbare_entfernen(event)
    # Geänderte Uhrzeiten (10.12.2026): nur Seiten, für die die Quelle in diesem Lauf genau eine Uhrzeit liefert
    einzel = {k for k, zeiten in _lauf_zeiten(events).items() if len(zeiten) == 1 and None not in zeiten}
    from datetime import date as _date
    termin_index = _termin_index_laden(db, _date.today().isoformat(), einzel)
    uhrzeit_verlegt_anzahl = 0

    for event in events:
        # Server-seitige Felder, noch nicht existierende DB-Spalten und interne Felder ("_scraper") entfernen
        datensatz = {
            k: v for k, v in event.items()
            if k not in _IGNORE_FELDER and k not in _NICHT_IN_DB and not k.startswith("_")
        }
        # Alle Quellen des Events (Deduplizierung hat sie in QUELLEN_FELD gesammelt; Plan Quellen-Ausbau 4.3)
        if datensatz.get("quelle_name") and _QUELLEN_SPALTE["da"]:
            datensatz["quellen"] = event.get(QUELLEN_FELD) or [quellen_eintrag(event, _jetzt_iso())]
        # Ticket-Link nur speichern, wenn es die Spalte gibt; leere Werte gar nicht erst mitschicken
        if not _TICKET_SPALTE["da"] or not datensatz.get("ticket_url"):
            datensatz.pop("ticket_url", None)
        # Laufzeit-Merker nur mit Spalte (Plan Ausstellungen 4.8); datum_bis wird wie bisher gespeichert
        if not _ENDE_SPALTE["da"]:
            datensatz.pop("ende_offen", None)
        # „ganztägig“ nur als true und nur mit Spalte; sonst bleibt die Zeile auf „automatisch“ (Plan Ausstellungen D27)
        if not _GANZTAEGIG_SPALTE["da"] or datensatz.get("ganztaegig") is not True:
            datensatz.pop("ganztaegig", None)
        # Einheitliche Schreibweise für freien Eintritt („Eintritt frei“, „gratis“ … → „kostenlos“)
        if datensatz.get("preis"):
            datensatz["preis"] = preis_normalisieren(datensatz["preis"])

        titel = event.get("titel", "?")
        datum = event.get("datum", "?")
        ort = event.get("ort", "?")

        # Plan Dauerangebote: jederzeit machbare Tour (Rausgegangen „00:00“) → eine Zeile statt einer je Lauf. Ein
        # Fehler beim Schreiben fällt auf den normalen Weg zurück (Tageszeile ohne Uhrzeit)
        if event.get(_DAUER_KANDIDAT) and _ENDE_SPALTE["da"]:
            try:
                dauer_ergebnis = _dauerangebot_speichern(db, datensatz, dauer_cache)
            except Exception as e:
                logger.warning("Dauerangebot nicht speicherbar (%s) – '%s' als Tageszeile", str(e), titel[:40])
                dauer_ergebnis = None
            if dauer_ergebnis:
                duplikate += 1
                angereichert += 1
                dauer_erkannt += dauer_ergebnis == "erkannt"
                continue

        # Ein abgerissener HTTP/2-Strom (ConnectionTerminated) trifft je Lauf etwa ein Event; ein zweiter Versuch
        # geht über eine neue Verbindung. Landete der erste Versuch doch in der Datenbank, findet Schritt 1 ihn.
        for versuch in (1, 2):
            try:
                # Schritt 0: Event, das die Redaktion umbenannt oder verschoben hat (abgleich_* = Werte der Quelle)
                bestehendes = _abgleich_redaktion(db, titel, datum, ort, event.get("uhrzeit"), datensatz)
                if bestehendes is None and event.get(_TITEL_ROH):
                    # abgleich_titel aus der Zeit vor der Bereinigung (bis die SQL ihn bereinigt hat, Befund 1)
                    bestehendes = _abgleich_redaktion(db, event[_TITEL_ROH], datum, ort, event.get("uhrzeit"),
                                                      datensatz)

                # Schritt 1: Prüfen ob Event bereits in DB vorhanden – gleicher Titel + Datum + Ort und
                # gleiche Uhrzeit (oder bei einem fehlt sie). Andere Uhrzeit = weiterer Termin am selben Tag.
                if bestehendes is None:
                    treffer = (
                        db.table("events")
                        .select("id," + _abgleich_spalten())
                        .eq("titel", titel)
                        .eq("datum", datum)
                        .eq("ort", ort)
                        .execute()
                    )
                    neue_zeit = _uhrzeit_hhmm(event.get("uhrzeit"))
                    # Zeilen derselben Art (Laufzeit/Termin) zuerst: Gibt es die Ausstellung schon, darf die Ausnahme
                    # D12d nicht die Vernissage-Zeile derselben Seite nehmen – sie würde zur zweiten Laufzeit mit
                    # gleichem Titel, Tag und Ort (Fehler 23505 „Schepp und Scheiern“, Maxhaus, 25./28.12.2026)
                    neu_lang = _ist_laufzeit(event)
                    kandidaten = sorted(treffer.data or [],
                                        key=lambda z: _ist_laufzeit({**z, "datum": datum}) != neu_lang)
                    bestehendes = next(
                        (
                            z for z in kandidaten
                            if (neue_zeit is None or _uhrzeit_hhmm(z.get("uhrzeit")) in (None, neue_zeit))
                            # datum steht nicht in der Abgleich-Select – es ist der gesuchte Tag
                            and not _laufzeit_und_termin({**z, "datum": datum}, event)
                        ),
                        None,
                    )

                # Schritt 1b (10.12.2026): Dieselbe Quelle nennt für ihre Seite an diesem Tag nur noch eine andere
                # Uhrzeit – der Termin wurde verlegt, keine weitere Vorstellung. Die bestehende Zeile bekommt die neue.
                schluessel = _termin_schluessel(event)
                uhrzeit_verlegt = False
                if bestehendes is None:
                    bestehendes = _verlegter_termin(db, termin_index, schluessel, titel,
                                                    _uhrzeit_hhmm(event.get("uhrzeit")))
                    uhrzeit_verlegt = bestehendes is not None

                if bestehendes is None:
                    # Slug generieren falls nicht vorhanden
                    if not datensatz.get("slug"):
                        slug = slug_fuer_event(event)
                        if slug:
                            datensatz["slug"] = slug

                    # Schritt 2: Gleicher Slug schon vergeben? Der Slug normalisiert Groß-/Kleinschreibung,
                    # Umlaute, Satzzeichen und kürzt den Ort – so fallen Duplikate aus anderen Quellen auf
                    # ("DIE MÖWE" vs. "Die Möwe"). Gleiche Uhrzeit = Duplikat, andere Uhrzeit = weitere Vorstellung.
                    if datensatz.get("slug"):
                        bestehendes, freier_slug = _slug_pruefen(db, datensatz["slug"], datensatz.get("uhrzeit"),
                                                                 datensatz)
                        if bestehendes is None:
                            datensatz["slug"] = freier_slug

                if bestehendes is None:
                    # Schritt 3: Dasselbe Event in anderer Schreibweise (Titel/Ortsname leicht anders, z.B. „zakk – Studio“
                    # vs. „zakk - Zentrum für …“) – gleiche Uhrzeit, bei anderer Quelle auch Einlass/Beginn (≤ 2 Std.) oder
                    # fehlende Uhrzeit. Der interne Titel-Status („ENTFÄLLT!“ entfernt) fließt in den Abgleich mit ein.
                    # Vorrang hat dieselbe eigene Quell-Adresse zur selben Uhrzeit, auch bei ganz anderem Titel
                    # (bester_treffer; 26.11.2026: Bryson Tiller dreimal, Lichterkinder zweimal).
                    abgleich = {**datensatz, TITEL_STATUS_FELD: event.get(TITEL_STATUS_FELD)}
                    bestehendes = bester_treffer(_tagesbestand(db, datum, tagesbestand), abgleich)
                    if bestehendes is not None:
                        logger.info("Duplikat über Ähnlichkeit erkannt: '%s' ≈ '%s' (%s)",
                                    titel[:40], (bestehendes.get("titel") or "")[:40], datum)

                # Schritt 4 (Plan Ausstellungen 4.4, Teil 2): Rausgegangen-Tageskopie einer Ausstellung, die nur in der
                # Datenbank steht – in die Ausstellung des Hauses, ohne deren Uhrzeit zu ändern
                aus_spanne = False
                if bestehendes is None and ist_rausgegangen(event):
                    bestehendes = spannen_treffer(
                        _spannenbestand(db, spannen_cache), {**datensatz, "_haus_id": event.get("_haus_id")},
                        rang=lambda z: rang_gespeichert(z.get("quelle_name"), z.get("quelle_url")),
                    )
                    aus_spanne = bestehendes is not None
                    if aus_spanne:
                        kopien += 1
                        logger.info("Rausgegangen-Tageskopie in Ausstellung gemischt: '%s' (%s)", titel[:40], datum)

                # Schritt 4b (Plan Scraper-Nachlauf E2): dieselbe Seite derselben Quelle als Laufzeit mit anderem Beginn
                aus_seite = False
                if bestehendes is None:
                    bestehendes = laufzeit_derselben_seite(_laufzeitbestand(db, spannen_cache), datensatz)
                    aus_seite = bestehendes is not None
                    if aus_seite:
                        logger.info("Laufzeit derselben Seite wiedererkannt: '%s' (%s statt %s)", titel[:40],
                                    str(bestehendes.get("datum"))[:10], datum)

                # Schritt 4c (Plan Scraper-Nachlauf Schritt 6): Vorstellung einer Spielzeit (Apollo), die nur in der
                # Datenbank steht – in die Spielzeit, Uhrzeit nur in den Hinweis
                aus_spielzeit = False
                if bestehendes is None:
                    spielzeiten = [z for z in _laufzeitbestand(db, spannen_cache) if ist_spielzeit(z)]
                    bestehendes = spielzeit_treffer(
                        spielzeiten, {**datensatz, "_haus_id": event.get("_haus_id"), "_kette": event.get("_kette")},
                        rang=lambda _z: quellen_rang(event),
                    )
                    aus_spielzeit = bestehendes is not None
                    if aus_spielzeit:
                        logger.info("Vorstellung in Spielzeit gemischt: '%s' (%s %s)", titel[:40], datum,
                                    _uhrzeit_hhmm(event.get("uhrzeit")))

                if bestehendes is None:
                    # Neues Event: direkt einfügen
                    antwort = db.table("events").insert(datensatz).execute()
                    # Für den Ähnlichkeitsabgleich späterer Events dieses Laufs merken
                    if datum in tagesbestand and antwort.data:
                        from pipeline.ort_zuordnung import annotieren
                        tagesbestand[datum].append(annotieren(antwort.data[0]))
                    gespeichert += 1
                    neu_pro_quelle[event.get("_scraper") or event.get("quelle_name") or "?"] += 1
                    if schluessel in termin_index and antwort.data:
                        termin_index[schluessel].append(antwort.data[0])

                else:
                    # Duplikat: Anreicherung prüfen
                    duplikate += 1
                    alte_quelle = bestehendes.get("quelle_name")
                    # Rang aus dem Anzeigenamen (`_scraper`) – datensatz enthält die „_“-Felder nicht mehr
                    update = _anreicherungs_update_bauen(
                        bestehendes, datensatz, bool(event.get(KATEGORIE_FEST_FELD)), quellen_rang(event)
                    )
                    alte_zeit = _uhrzeit_hhmm(bestehendes.get("uhrzeit"))
                    if uhrzeit_verlegt and "uhrzeit" not in (bestehendes.get("redaktion_felder") or []):
                        update["uhrzeit"] = event["uhrzeit"]
                    if aus_spanne:
                        update.pop("uhrzeit", None)  # Öffnungszeit der Kopie (Nr. 30) gehört nicht an die Ausstellung
                    if aus_seite:
                        update.update(_laufzeit_seite_update(bestehendes, datensatz))
                    if aus_spielzeit:
                        # Nur Quellen und Hinweis – keine Uhrzeit, keine Absage, kein Bild einer Vorstellung
                        update = {k: v for k, v in update.items() if k == "quellen"}
                        _spielzeit_hinweis_update(bestehendes, update, zeiten=[event.get("uhrzeit")])
                    elif ist_spielzeit(bestehendes):
                        _spielzeit_hinweis_update(bestehendes, update, neu_hinweis=datensatz.get("uhrzeit_hinweis"))

                    if update:
                        db.table("events").update(update).eq("id", bestehendes["id"]).execute()
                        # Index und Zähler erst nach erfolgreichem Schreiben – sonst sähe der zweite Versuch nach einer
                        # abgerissenen Verbindung die neue Uhrzeit schon im Speicher und legte doch eine zweite Zeile an
                        # (Cursor-Prüfung, Befund 3)
                        if uhrzeit_verlegt and "uhrzeit" in update:
                            uhrzeit_verlegt_anzahl += 1
                            logger.info("Uhrzeit von der Quelle geändert: '%s' (%s) %s → %s", titel[:40], datum,
                                        alte_zeit, _uhrzeit_hhmm(update["uhrzeit"]))
                            for zeile in termin_index.get(schluessel, []):
                                if zeile.get("id") == bestehendes.get("id"):
                                    zeile["uhrzeit"] = update["uhrzeit"]
                        # Zwischengespeicherten Stand nachziehen (Tagesbestand nutzt dieselben Dicts)
                        bestehendes.update(update)
                        angereichert += 1
                        if "quelle_name" in update:
                            logger.info("Quelle gewechselt: '%s' → '%s' für '%s' (%s)",
                                        alte_quelle, update["quelle_name"], titel[:40], datum)
                        logger.info(
                            "Duplikat angereichert in DB: '%s' (%s) – Felder: %s",
                            titel[:40], datum, ", ".join(update.keys()),
                        )
                    else:
                        logger.debug(
                            "Duplikat ohne neue Daten übersprungen: '%s' (%s)",
                            titel[:40], datum,
                        )

            except Exception as e:
                if versuch == 1 and _verbindung_abgerissen(e):
                    logger.warning("Verbindung abgerissen beim Speichern von '%s' (%s) – zweiter Versuch", titel[:40], datum)
                    time.sleep(2)
                    continue
                fehler += 1
                logger.error(
                    "Fehler beim Speichern von '%s' (%s): %s",
                    titel, datum, str(e),
                )
            break

    logger.info(
        "Speicherung abgeschlossen – Neu: %d | Duplikate: %d | Angereichert: %d | Fehler: %d",
        gespeichert, duplikate, angereichert, fehler,
    )
    if uhrzeit_verlegt_anzahl:
        logger.info("Geänderte Uhrzeiten: %d Termine auf die neue Uhrzeit der Quelle umgestellt", uhrzeit_verlegt_anzahl)
    if kopien:
        logger.info("Rausgegangen-Tageskopien: %d in gespeicherte Ausstellungen gemischt (Plan Ausstellungen 4.4)", kopien)
    if dauer_cache:
        logger.info("Dauerangebote: %d neu erkannt, %d Dauerzeilen im Bestand (Plan Dauerangebote)", dauer_erkannt,
                    sum(1 for z in dauer_cache.get("dauer", []) if dauerangebote.ist_dauerzeile(z)))
    return {
        "gespeichert": gespeichert, "duplikate": duplikate, "angereichert": angereichert,
        "fehler": fehler, "neu_pro_quelle": neu_pro_quelle,
        "uhrzeit_verlegt": uhrzeit_verlegt_anzahl,
    }
