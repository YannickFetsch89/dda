"""
foto_markierung.py – DiesDasDüsseldorf

Feste Gründe der Markierung „Foto neu wählen“ (extras.foto_neu_waehlen[<rolle>].grund), Plan
docs/plan-google-fotos-fingerabdruck-2026-12-29.md, Abschnitt 3 (M5). Der Job setzt ab S4 genau drei Texte; die heute
gespeicherten Gründe des alten Jobs werden über den Textanfang zugeordnet. Gleiche Tabelle in
web/lib/foto-markierung.ts (Tests mit je einem Beispiel je Zeile).
"""
from __future__ import annotations

NICHT_UNTER_DEN_10 = "nicht mehr unter den 10"
LAEDT_NICHT_MEHR = "lädt nicht mehr"
KEINE_PLACE_ID = "keine Place-ID"
GRUENDE = (NICHT_UNTER_DEN_10, LAEDT_NICHT_MEHR, KEINE_PLACE_ID)

# Textanfang alter bzw. fester Gründe → Art; alles andere gilt als „nicht mehr unter den 10“ (Bild bleibt sichtbar,
# der Job prüft den Namen)
_ANFAENGE = (
    ("altes Foto lädt nicht mehr", LAEDT_NICHT_MEHR),
    (LAEDT_NICHT_MEHR, LAEDT_NICHT_MEHR),
    (KEINE_PLACE_ID, KEINE_PLACE_ID),
)


def markierung_art(grund) -> str:
    """Art einer Markierung aus ihrem gespeicherten Grund (Textanfang, Groß-/Kleinschreibung egal)."""
    text = grund.strip().lower() if isinstance(grund, str) else ""
    for anfang, art in _ANFAENGE:
        if text.startswith(anfang.lower()):
            return art
    return NICHT_UNTER_DEN_10
