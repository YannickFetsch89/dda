"""
laufzeit.py – DiesDasDüsseldorf
Gemeinsamer Baustein für Ereignisse mit Laufzeit, vor allem Ausstellungen
(Plan docs/plan-ausstellungen-2026-12-10.md, 4.1 und 4.8).

- spanne_parsen(text): liest Beginn und Ende aus den üblichen deutschen Schreibweisen
  („12.9.2026 — 24.1.2027“, „28.09.2026 - 18.12.2026“, „12.09.–24.01.2027“, „12. September 2026 – 24. Januar 2027“,
  „bis 24. Januar 2027“, „ab 12.9.2026“).
- laeuft_noch(beginn, ende, heute): ist die Laufzeit noch nicht vorbei?
- rollierendes_ende(beginn, heute): vorläufiges Ende für Ausstellungen ohne bekanntes Ende (Q2 b, 4.8).
- laufzeit_felder(beginn, ende, heute): die Event-Felder datum, datum_bis, ende_offen – oder None, wenn nichts
  gespeichert werden soll (vorbei, oder ohne Beginn: datum wäre sonst der Lauftag und jeder Lauf ergäbe eine neue Zeile).
- laeuft_noch_filter(heute): PostgREST-Bedingung „datum ab heute oder datum_bis ab heute“ für .or_() (4.2).
"""
import re
from datetime import date, timedelta
from typing import Optional

from scraper.utils.datum import MONAT_MAP

# Vorläufiges Ende = max(Beginn, Lauftag) + ROLL_TAGE. Der Scraper läuft alle 3 Tage; ein oder zwei ausgefallene Läufe
# (6 bzw. 9 Tage) lassen die Ausstellung nicht verschwinden. Mehr als 7 Tage, damit sie auch bei Beginn heute als
# Langläufer gilt (web/lib/datum.ts, istLanglaeufer) – Plan 4.8, Cursor Nr. 20.
ROLL_TAGE = 10

# Ein Datum: „12.9.2026“, „12.09.“, „12. September 2026“, „12. Sept.“
_TAG = r"(\d{1,2})\.\s*"
_MONAT = r"(?:(\d{1,2})\.?|([A-Za-zäöüÄÖÜ]+)\.?)"
_JAHR = r"(?:\s*(\d{4}))?"
_DATUM = _TAG + _MONAT + _JAHR
_STRICH = r"\s*(?:[-–—]|bis)\s*"

_SPANNE = re.compile(_DATUM + _STRICH + _DATUM)
_BIS = re.compile(r"\bbis\s+(?:zum\s+|einschließlich\s+)?" + _DATUM, re.IGNORECASE)
_AB = re.compile(r"\b(?:ab|seit)\s+(?:dem\s+)?" + _DATUM, re.IGNORECASE)
_EINZELN = re.compile(_DATUM)


def _monat(zahl: Optional[str], name: Optional[str]) -> Optional[int]:
    if zahl:
        wert = int(zahl)
        return wert if 1 <= wert <= 12 else None
    if name:
        klein = name.lower().rstrip(".")
        if klein in MONAT_MAP:
            return MONAT_MAP[klein]
        for voll, nummer in MONAT_MAP.items():  # Abkürzungen: „Sept“, „Jan“, „Okt“
            if len(klein) >= 3 and voll.startswith(klein):
                return nummer
    return None


def _datum(tag: str, monat_zahl: Optional[str], monat_name: Optional[str], jahr: Optional[str],
           jahr_ersatz: Optional[int]) -> Optional[date]:
    monat = _monat(monat_zahl, monat_name)
    j = int(jahr) if jahr else jahr_ersatz
    if not monat or not j:
        return None
    try:
        return date(j, monat, int(tag))
    except ValueError:
        return None


def spanne_parsen(text: Optional[str]) -> Optional[tuple[Optional[date], Optional[date]]]:
    """
    (Beginn, Ende) aus einem Text; fehlt ein Teil, ist er None. None, wenn kein Datum erkennbar ist.

    Fehlt beim Beginn das Jahr („12.09.–24.01.2027“), gilt das Jahr des Endes – oder das Jahr davor, wenn der Beginn
    sonst nach dem Ende läge (Jahreswechsel).
    """
    if not text:
        return None
    t = " ".join(text.split())

    treffer = _SPANNE.search(t)
    if treffer:
        g = treffer.groups()
        ende = _datum(g[4], g[5], g[6], g[7], None)
        if ende:
            beginn = _datum(g[0], g[1], g[2], g[3], ende.year)
            if beginn and not g[3] and beginn > ende:
                beginn = _datum(g[0], g[1], g[2], None, ende.year - 1)
            if beginn and beginn <= ende:
                return beginn, ende

    bis = _BIS.search(t)
    if bis:
        ende = _datum(*bis.groups(), None)
        if ende:
            return None, ende

    ab = _AB.search(t)
    if ab:
        beginn = _datum(*ab.groups(), None)
        if beginn:
            return beginn, None

    einzeln = _EINZELN.search(t)
    if einzeln:
        beginn = _datum(*einzeln.groups(), None)
        if beginn:
            return beginn, None
    return None


def laeuft_noch(beginn: Optional[date], ende: Optional[date], heute: Optional[date] = None) -> bool:
    """Noch nicht vorbei: Ende ab heute, ohne Ende ein Beginn ab heute."""
    heute = heute or date.today()
    if ende:
        return ende >= heute
    return bool(beginn and beginn >= heute)


def rollierendes_ende(beginn: Optional[date], heute: Optional[date] = None) -> date:
    """Vorläufiges Ende: max(Beginn, heute) + ROLL_TAGE (Plan 4.8)."""
    heute = heute or date.today()
    return max(beginn or heute, heute) + timedelta(days=ROLL_TAGE)


def laufzeit_felder(beginn: Optional[date], ende: Optional[date], heute: Optional[date] = None) -> Optional[dict]:
    """
    Event-Felder einer Laufzeit: {"datum", "datum_bis", "ende_offen"} – oder None, wenn nichts gespeichert wird.

    - Ende vor heute → None (vorbei).
    - Ohne Beginn → None: datum wäre der Lauftag, jeder Lauf ergäbe eine neue Zeile (der Fehler der Kunstsammlung bis
      Dezember 2026). Der Aufrufer zählt solche Einträge im Lauf-Report.
    - Beginn und Ende → echtes Ende, ende_offen False.
    - Nur Beginn → rollierendes Ende, ende_offen True (Q2 b).
    """
    heute = heute or date.today()
    if not beginn or (ende and ende < heute):
        return None
    if ende and ende < beginn:
        return None
    if ende:
        return {"datum": beginn.isoformat(), "datum_bis": ende.isoformat(), "ende_offen": False}
    return {"datum": beginn.isoformat(), "datum_bis": rollierendes_ende(beginn, heute).isoformat(), "ende_offen": True}


def json_ld_zeitfelder(datum: Optional[str], datum_bis: Optional[str], uhrzeit: Optional[str],
                       heute: Optional[date] = None) -> Optional[dict]:
    """
    Regel für die JSON-LD-Zweige der Häuser (Plan Ausstellungen 4.1): Beginn vor heute nur verwerfen, wenn kein Ende ab
    heute da ist. Gibt {"datum", "datum_bis", "uhrzeit"} zurück (laufend zusätzlich "ende_offen": False) oder None.

    - Beginn ab heute → wie bisher, unverändert.
    - Beginn vor heute, Ende ab heute → laufende Ausstellung: datum bleibt der echte Beginn (sonst wanderte er jeden
      Lauf und es entstünde eine neue Zeile), uhrzeit None – die Zeit des Beginns ist keine Uhrzeit für die Tage danach.
    """
    heute = heute or date.today()
    if not datum:
        return None
    if date.fromisoformat(datum) >= heute:
        return {"datum": datum, "datum_bis": datum_bis, "uhrzeit": uhrzeit}
    if not datum_bis or date.fromisoformat(datum_bis) < heute:
        return None
    return {"datum": datum, "datum_bis": datum_bis, "uhrzeit": None, "ende_offen": False}


def laeuft_noch_filter(heute: Optional[str] = None) -> str:
    """PostgREST-Bedingung für .or_(): Beginn ab heute oder Ende ab heute (wie pipeline/indexnow.py)."""
    heute = heute or date.today().isoformat()
    return f"datum.gte.{heute},datum_bis.gte.{heute}"


# Dauerausstellungen und Sammlungen gehören auf die Ortsseite, nicht in den Kalender (Plan Ausstellungen Q3, Nr. 29):
# „Dauerausstellung“, „Ständige Sammlung“ und Titel, die nur „<Haus> Sammlung“ heißen. „Sammlung“ in einem Titel mit
# echtem Ende ist eine Sonderausstellung („Die Porzellan-Sammlung van Meeteren“). Genutzt von Kunstsammlung und
# VisitDüsseldorf.
_DAUER = re.compile(r"dauerausstellung|ständige\s+sammlung|^\s*(?:K20|K21)\s+sammlung\b", re.IGNORECASE)
_UNSICHTBAR = re.compile(r"[\u200b\u200c\u200d\ufeff]")


def ist_dauerausstellung(titel: str) -> bool:
    """Dauerausstellung oder Sammlung (Q3, Nr. 29) – kein Event."""
    return bool(_DAUER.search(_UNSICHTBAR.sub("", titel or "")))
