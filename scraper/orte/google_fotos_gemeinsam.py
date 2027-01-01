"""
google_fotos_gemeinsam.py – DiesDasDüsseldorf

Gemeinsame reine Hilfsfunktionen für den Erneuerungs-Job (google_fotos_erneuern.py) und die Erstbefüllung
(google_fotos_abdruck_nachtrag.py), Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md: Fotoliste von Google in
die Kurzform bringen und ein gespeichertes Foto darin wiederfinden (Kennung, Fotograf, Maße). Eigenes Modul, damit sich
die beiden Werkzeuge nicht gegenseitig importieren.
"""
from __future__ import annotations

from scraper.orte.foto_kennung import KENNUNG, foto_kennung


def foto_info(f: dict) -> dict:
    """Kurzform eines Fotos aus Place Details (Name, Kennung, Maße, Urheber)."""
    a = (f.get("authorAttributions") or [{}])[0]
    return {"name": f.get("name"), "kennung": foto_kennung(f), "breite": f.get("widthPx"), "hoehe": f.get("heightPx"),
            "autor": a.get("displayName"), "autor_url": a.get("uri")}


def nach_kennung(alt: dict, heute: list[dict]) -> int | None | bool:
    """Index des heutigen Fotos mit der gespeicherten Kennung; None, wenn sie fehlt; False, wenn das Bild keine (gültige)
    Kennung hat. Achtung: Index 0 ist falsy – immer mit „is False“ / „is None“ prüfen."""
    k = alt.get("kennung")
    if not (isinstance(k, str) and KENNUNG.match(k)):
        return False
    return next((i for i, f in enumerate(heute) if f.get("kennung") == k), None)


def vom_fotografen(alt: dict, heute: list[dict]) -> list[int]:
    """Indizes der heutigen Fotos desselben Fotografen (autor_url, sonst Anzeigename)."""
    url, name = alt.get("autor_url"), alt.get("autor")
    treffer = [i for i, f in enumerate(heute) if url and f.get("autor_url") == url]
    if not treffer and name:
        treffer = [i for i, f in enumerate(heute) if f.get("autor") == name]
    return treffer


def gleiche_masse(alt: dict, heute: list[dict], indizes: list[int]) -> list[int]:
    """Teilmenge der Indizes mit denselben Maßen wie das gespeicherte Foto."""
    b, h = alt.get("breite"), alt.get("hoehe")
    return [i for i in indizes if b and h and heute[i].get("breite") == b and heute[i].get("hoehe") == h]
