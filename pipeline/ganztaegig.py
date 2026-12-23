"""„Ganztägig“ (Plan docs/plan-ausstellungen-2026-12-10.md, 4.7) – dieselbe Regel wie web/lib/datum.ts istGanztaegig.

Ganztägig heißt: den ganzen Tag offen (Ausstellung), nicht „Uhrzeit unbekannt“. Eine Uhrzeit schlägt alles; sonst gilt
die gespeicherte Wahl (events.ganztaegig ja/nein); sonst automatisch: Langläufer, also datum_bis mehr als 7 Tage nach
datum und nicht nightlife/food (web/lib/datum.ts istLanglaeufer). „Nein“ setzt nur die Redaktion. „Ja“ setzt die
Redaktion oder – seit D27 (21.12.2026) – ein Scraper, wenn die Quelle einen Termin ausdrücklich ganztägig nennt; dann
nur in eine Zeile, die noch auf automatisch (null) steht (database/client.py _ganztaegig_update).
"""
from __future__ import annotations

from datetime import date
from typing import Any, Optional

# Party und Food laufen an jedem Tag der Spanne – keine Langläufer (wie LAEUFT_JEDEN_TAG in web/lib/datum.ts)
LAEUFT_JEDEN_TAG = {"nightlife", "food"}
LANGLAEUFER_TAGE = 7
# Spielzeiten (Bühne, Film) wie BUEHNE_UNTERKATEGORIEN in web/lib/datum.ts
BUEHNE_UNTERKATEGORIEN = {"theater", "oper-tanz", "film", "comedy"}


def _tag(wert: Any) -> Optional[date]:
    """ISO-Datum (auch mit Uhrzeit-Teil) → date; sonst None."""
    if isinstance(wert, date):
        return wert
    try:
        return date.fromisoformat(str(wert)[:10]) if wert else None
    except ValueError:
        return None


def ist_langlaeufer(e: dict) -> bool:
    """Wie istLanglaeufer: datum_bis mehr als 7 Tage nach datum, nicht nightlife/food."""
    von, bis = _tag(e.get("datum")), _tag(e.get("datum_bis"))
    return bool(von and bis) and (bis - von).days > LANGLAEUFER_TAGE and e.get("kategorie") not in LAEUFT_JEDEN_TAG


def ganztaegig_automatisch(e: dict) -> bool:
    """Wie ganztaegigAutomatisch: Langläufer, aber keine Konzertreihe (musik) und keine Spielzeit (D29)."""
    if e.get("kategorie") == "musik":
        return False
    if e.get("kategorie") == "kultur" and (e.get("unterkategorie") or "") in BUEHNE_UNTERKATEGORIEN:
        return False
    return ist_langlaeufer(e)


def ist_ganztaegig(e: dict) -> bool:
    """Wie istGanztaegig: Uhrzeit → nein; gespeicherte Wahl ja/nein; sonst automatisch (ganztaegig_automatisch)."""
    if e.get("uhrzeit") or e.get("uhrzeiten"):
        return False
    if isinstance(e.get("ganztaegig"), bool):
        return e["ganztaegig"]
    return ganztaegig_automatisch(e)


def ganztaegig_anzeigen(e: dict) -> bool:
    """Wie ganztaegigAnzeigen: ein Zeitfenster (uhrzeit_hinweis) geht vor, dann kein Wort „ganztägig“."""
    return not (e.get("uhrzeit_hinweis") or "").strip() and ist_ganztaegig(e)
