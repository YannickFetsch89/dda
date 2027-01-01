"""
Dauerangebote – jederzeit machbare Touren als eine Zeile (Plan docs/plan-dauerangebote-2027-01-01.md, E2–E5).

Rausgegangen setzt Smartphone-Stadtführungen, Escape-Spiele und Ähnliches immer auf den nächsten Tag, mit „00:00 Uhr“
und jeden Tag unter einer neuen Adresse (…-883/, …-924/). Ohne diesen Baustein legte jeder Lauf eine neue Zeile an
(383 Zeilen aus 17 Angeboten bis 01.01.2027).

Erkennung: der Scraper markiert eine Kachel mit „00:00“ (scraper/tier1/rausgegangen.DAUER_KANDIDAT). Beim Speichern
gilt sie als Dauerangebot, wenn derselbe URL-Stamm (Pfad ohne die Zahl am Ende) am selben Ort schon gespeichert ist:
- als Dauerzeile (uhrzeit_hinweis „jederzeit“) → verlängern (E4);
- als Tageszeile an einem früheren Tag → diese wird zur Dauerzeile (E3, jüngste frühere Sichtung);
- sonst → normale Tageszeile ohne Uhrzeit (erste Sichtung).
Die Dauerzeile läuft bis zur letzten Sichtung + NACHLAUF_TAGE (E5), mit ende_offen. Die Website erkennt sie an
uhrzeit_hinweis == HINWEIS (web/lib/dauerangebote.ts).
"""
from __future__ import annotations

import re
from datetime import date, timedelta
from typing import Optional
from urllib.parse import urlsplit

HINWEIS = "jederzeit"  # Q1 (Auftraggeber 01.01.2027), steht statt der Uhrzeit
NACHLAUF_TAGE = 14
# Felder der neuesten Sichtung, die die Dauerzeile übernimmt – außer die Redaktion hat sie gesetzt
_NEUESTE_FELDER = ("titel", "bild_url", "preis", "quelle_url")

_ZAHL_AM_ENDE = re.compile(r"-\d+$")


def url_stamm(url: Optional[str]) -> Optional[str]:
    """„https://rausgegangen.de/events/true-crime-…-smartphone-924/“ → „/events/true-crime-…-smartphone“ (None ohne Pfad)."""
    if not url:
        return None
    pfad = urlsplit(url).path.rstrip("/").lower()
    if not pfad.startswith("/events/"):
        return None
    stamm = _ZAHL_AM_ENDE.sub("", pfad)
    return stamm if len(stamm) > len("/events/") else None


def _ort(wert: Optional[str]) -> str:
    return re.sub(r"\s+", " ", (wert or "").strip().lower())


def ist_dauerzeile(zeile: dict) -> bool:
    """Gespeicherte Dauerzeile: Hinweis „jederzeit“ und ohne Uhrzeit."""
    return (zeile.get("uhrzeit_hinweis") or "").strip() == HINWEIS and not zeile.get("uhrzeit")


def passende(bestand: list[dict], event: dict) -> tuple[Optional[dict], Optional[dict]]:
    """
    (Dauerzeile, frühere Tageszeile) zum Event – gleicher URL-Stamm und gleicher Ort, sichtbar. Die Dauerzeile geht
    vor; sonst die jüngste Tageszeile mit früherem Datum. (None, None) = erste Sichtung.
    """
    stamm, ort, tag = url_stamm(event.get("quelle_url")), _ort(event.get("ort")), str(event.get("datum"))[:10]
    if not stamm:
        return None, None
    gleich = [z for z in bestand
              if not z.get("abgelehnt") and url_stamm(z.get("quelle_url")) == stamm and _ort(z.get("ort")) == ort]
    dauer = [z for z in gleich if ist_dauerzeile(z)]
    if dauer:
        return min(dauer, key=lambda z: str(z.get("datum"))), None
    frueher = [z for z in gleich if str(z.get("datum"))[:10] < tag and not z.get("datum_bis")]
    if frueher:
        return None, max(frueher, key=lambda z: (str(z.get("datum")), str(z.get("erstellt_am") or "")))
    return None, None


def laufzeit_ende(tag: str) -> str:
    """Ende der Dauerzeile: Tag der Sichtung + NACHLAUF_TAGE."""
    return (date.fromisoformat(str(tag)[:10]) + timedelta(days=NACHLAUF_TAGE)).isoformat()


def update_bauen(bestehend: dict, neu: dict, umwandeln: bool) -> dict:
    """
    Änderungen an der gespeicherten Zeile. umwandeln=True: Tageszeile → Dauerzeile (E3: Hinweis, ohne Uhrzeit,
    ende_offen). datum_bis wandert nur nach hinten (E4). Felder der Redaktion bleiben.
    """
    geschuetzt = set(bestehend.get("redaktion_felder") or [])
    update: dict = {}
    if umwandeln:
        update.update({"uhrzeit": None, "uhrzeit_hinweis": HINWEIS, "ende_offen": True})
        for feld in ("uhrzeit", "uhrzeit_hinweis", "ende_offen"):
            if feld in geschuetzt:
                update.pop(feld)
    ende = laufzeit_ende(neu["datum"])
    if "datum_bis" not in geschuetzt and ende > str(bestehend.get("datum_bis") or "")[:10]:
        update["datum_bis"] = ende
    for feld in _NEUESTE_FELDER:
        wert = neu.get(feld)
        if wert and feld not in geschuetzt and wert != bestehend.get(feld):
            update[feld] = wert
    return update
