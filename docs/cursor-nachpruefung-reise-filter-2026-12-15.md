# Cursor-Nachprüfung: Reisefilter (15.12.2026)

Grundlage: Anhang B in `docs/plan-reise-filter-2026-12-15.md`, Einarbeitung laut Historie
„Cursor-Prüfung“, Vorbefund `docs/cursor-pruefung-reise-filter-2026-12-15.md`. Nichts geändert
außer diesem Bericht. Nicht gepusht.

Python-Tests: `.venv\Scripts\python.exe -m unittest discover -s tests` → **Ran 1166 tests in 19.856s, OK**.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

---

## 1. Befund 1 – robustes Lesen (`categorizer.py`)

**Eingearbeitet.** `_ist_ja()` Z. 40–43; Zeilen-Schleife Z. 146–167 (`strip`, `partition(":")`,
Schlüssel ohne Markdown/`#-_` und ohne Groß-/Kleinschreibung).

| Eingabe | `ist_reise` | Beleg |
|---|---|---|
| `REISE: ja` / `Ja.` / `JA!` / führendes Leerzeichen / `reise: yes` / `REISE:ja` / `**REISE: ja**` / `- REISE: ja` | True | nachgestellt + `test_reise_ja_robust` |
| `REISE: nein, …` / `REISE:` / `REISE: jain` / `REISE: Nein.` / fehlende Zeile | False | nachgestellt + `test_nein_robust_…` / `test_reise_nein_…` |

**KATEGORIE / WIEDERKEHREND:** unbeabsichtigte Verschlechterung nicht gefunden – eher robuster:
`KATEGORIE: Kultur.` → `kultur` (Punkt weg), unbekannte Kategorie → Warnung + bisherige Kategorie,
Zeile ohne `:` → übersprungen. `WIEDERKEHREND: Ja.` → True über `_ist_ja`. Abgedeckt in
`test_nein_robust_und_wiederkehrend`.

---

## 2. Befund 2 – drei Ziele (`gebiet.py` + Plan E2)

**Eingearbeitet.** `reiseangebot()` Z. 141–144: `len(ziele) >= 3` inkl. Kommentar zum Indie-Night-
Fall. Plan E2 Z. 32: „**drei verschiedene** Reiseziele (bis zur Cursor-Prüfung: zwei, siehe Historie)“.
Historie begründet Uniflucht-Routen und 13/18 ohne Anbieternamen / Stufe 2 für Zwei-Ziel-Titel.

Tests `tests/test_gebiet.py`: „Berlin meets Hamburg: Indie Night“, „Paris / London Double Feature“
in `test_drin` (Z. 212–214); Drei-Ziel- und Uniflucht-Fälle weiter in `test_draussen`. Nachgestellt:
zwei Städte → None; Como/Milan/Florence → Treffer; Colmar & Strasbourg ohne Anbieter → None
(Anbieter über Ort weiter).

---

## 3. Befund 3 – SQL-Kopf

**Eingearbeitet.** `sql_erzeugen` Z. 293–294 nennt ausdrücklich Reiseangebote aus Sammelquellen
(Regel 6 / Plan).

---

## 4. Neue Probleme durch die Änderungen?

Keine mit Schwere hoch/mittel. Restnotiz (kein Befund): Kategorie-*Werte* mit Markdown-Sternchen
(`KATEGORIE: **kultur**`) würden nicht matchen – Schlüssel werden bereinigt, Werte bei KATEGORIE
nur Satzzeichen am Ende; in der Praxis liefert Haiku nackte Kategorienamen.

---

## Befunde dieser Nachprüfung

Keine.

---

## pushfähig: ja

Alle drei Vorbefunde richtig eingearbeitet; Tests grün; Plan/Historie und Code deckungsgleich.
Push weiter nur mit OK des Auftraggebers (und F2-Zeitfenster, falls parallel andere Deploys).
