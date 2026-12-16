# Cursor-Prüfung: Plan und Umsetzung Reisefilter (15.12.2026)

Grundlage: Anhang A in `docs/plan-reise-filter-2026-12-15.md`, lokale Umsetzung (nicht gepusht),
`CLAUDE.md`. Geprüft: `pipeline/gebiet.py`, `pipeline/categorizer.py`, Tests, `scrape.yml`,
`quelle-testen.yml`, `docs/handoff/scraper.md`. Kein Code geändert außer diesem Bericht. Nicht gepusht.

Python-Tests: `.venv\Scripts\python.exe -m unittest discover -s tests` → **Ran 1164 tests in 41.770s, OK**.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

---

## Kurz zu den Prüffragen

### 1. Stufe 1 (E2/E3)

`reiseangebot()` (`gebiet.py` Z. 123–147) als letzte Regel in `grund_ausserhalb` (Z. 251–254): Anbieter
immer; sonst nur ohne Düsseldorf/Neuss/Ratingen im Titel; ≥2 Ziele oder 1 Ziel + Merkmal. Merkmale ohne
bloßes „Reise“/„Tour“; Escape ohne Room/Game (Z. 113–118).

**Fallen (gezielt nachgestellt):** Ein Ziel allein, „Journey“/„Adventure“/„Getaway“/„Escape“ ohne Ziel,
„2 Nights“ ohne Ziel, Datumsspanne ohne Ziel, „Romeo“/„Romantik“, Titel mit Düsseldorf → kein Treffer.
**Zwei Ziele ohne Reisemerkmal** („Berlin meets Hamburg – Indie Night“, Film-Double-Feature Paris/London)
→ Treffer (Befund 2). Probelauf laut Historie: 19/19 echt, 0 falsch auf 11.171 Events – Rest-Risiko klein,
aber ungetestet.

**REISE_QUELLEN:** alle Tier-1-`QUELLE_NAME` aus `scraper/tier1/*.py` (inkl. abgeschaltete). **StartupDorf
Meetup** (Tier 3) bewusst nicht – E3 nur Sammelquellen; Reisen dort fängt höchstens Stufe 2 nicht ab
(ebenfalls nur `REISE_QUELLEN`).

**Andere Aufrufer von `grund_ausserhalb`:** `gebiet_filtern` (main, quelle-testen), `vorschlaege.py`
(Art „gebiet“, Grundtext kann jetzt „Reiseangebot (…)“ sein – gewollt hilfreich), 
`spielstaetten_kandidaten.py` (überspringt Treffer – gut, Firmenadresse Uniflucht wird kein Ort).
Ohne `quelle_name` → Regel greift nicht (Test + E3). `adresse_im_gebiet` / `stadt_im_gebiet` /
`plz_im_gebiet` (Stagedates, Ticketmaster, RLT) unverändert.

**`python -m pipeline.gebiet --sql`:** nutzt `grund_ausserhalb` → erzeugt jetzt auch DELETEs für
Reiseangebote mit Sammelquellen-Namen (Befund 3).

### 2. Stufe 2 (E4)

Prompt (Z. 90–94): Abgrenzung Reise vs. hier stattfindend inkl. Stadtführung klar. Antwort-Lesen:
`startswith("REISE:")` + exakte Menge `ja/yes/true/1` nach `strip().lower()` – **„REISE: Ja.“**,
**„REISE: JA!“**, Zeile mit führendem Leerzeichen und **„reise: ja“** werden nicht erkannt (Befund 1).
Fehlende Zeile → `ist_reise=False` (getestet). Redaktionsschutz `abgelehnt` in `redaktion_felder` und
Beschränkung auf `REISE_QUELLEN` (Z. 301–310) korrekt; Haus → Info-Log „bleibt sichtbar“. Fehler →
vier `None`, Status `fehler`; Feldschutz Kategorie und `ist_wiederkehrend`/`datum_bis` unverändert.
Einziger Produktiv-Aufrufer von `_event_kategorisieren_und_beschreiben` ist `kategorisieren()`;
Tests (`test_reise_filter_ki.py`, `test_lauf_2026_11_25_fixes.py`) auf vier Werte umgestellt. Keine
weiteren Aufrufer in `.github/`/tools/scripts.

### 3. Schalter (E6)

`REISE_FILTER_AUS=1` → `reiseangebot` None (Test). `REISE_KI_AUS=1` → keine REISE-Frage, `ist_reise`
immer False (Test). Beide in `scrape.yml` Z. 112–114 und `quelle-testen.yml` Z. 38–40. Quelle-testen
ruft `gebiet_filtern` auf (Filter wirkt); Kategorisierung läuft dort nicht (`REISE_KI_AUS` harmlos
mitgereicht).

### 4. Tests

Stufe 1: 14 raus / 12 drin + ohne Quelle + Notaus + Filtern – gut für bekannte Fälle; keine Fälle für
Zwei-Ziele-Konzerte / Satzzeichen in KI-Antwort. Stufe 2: ja/nein/fehlend/Notaus/Fehler/Ausblenden-
Pfade – gut, ergänzen um robustes Lesen (Befund 1).

### 5. Plan ↔ Code

Umsetzung entspricht Historie und E1–E6. `CLAUDE.md` Aktueller Stand und `docs/handoff/scraper.md`
nennen den Filter. Kein Widerspruch außer den Befunden unten.

---

## Befunde

### 1. KI-Antwort „REISE:“ wird zu eng gelesen

- **Schwere:** mittel
- **Beleg:** `pipeline/categorizer.py` Z. 140–155. Nachgestellt: `REISE: Ja.` / `REISE: ja.` /
  `REISE: JA!` → `ist_reise=False`; `reise: ja` (kleingeschrieben) und ` REISE: ja` (führendes
  Leerzeichen) ebenfalls False. Anhang A fragt genau „REISE: Ja.“ / fehlende Zeile.
- **Wirkung:** Stufe 2 (Sicherheitsnetz) schweigt bei üblicher Satzzeichen-/Formatabweichung;
  neuartige Reisen ohne Stufe-1-Treffer bleiben sichtbar.
- **Ersatztext** (`_event_kategorisieren_und_beschreiben`, Zeilen-Schleife):

```python
        for roh in zeilen:
            zeile = roh.strip()
            if zeile.upper().startswith("KATEGORIE:"):
                rohe_kategorie = zeile.split(":", 1)[1].strip().lower()
                if rohe_kategorie in GUELTIGE_KATEGORIEN:
                    kategorie = rohe_kategorie
                else:
                    logger.warning(
                        "Ungültige Kategorie von KI erhalten: '%s' – behalte '%s'",
                        rohe_kategorie, aktuelle_kategorie
                    )
                    kategorie = aktuelle_kategorie
            elif zeile.upper().startswith("WIEDERKEHREND:"):
                wiederkehrend_text = zeile.split(":", 1)[1].strip().lower().split()[0].rstrip(".,!;:")
                ist_wiederkehrend = wiederkehrend_text in ("ja", "yes", "true", "1")
            elif zeile.upper().startswith("REISE:") and reise_frage:
                reise_text = zeile.split(":", 1)[1].strip().lower().split()[0].rstrip(".,!;:") if zeile.split(":", 1)[1].strip() else ""
                ist_reise = reise_text in ("ja", "yes", "true", "1")
```

Zusätzlicher Test in `tests/test_reise_filter_ki.py`:

```python
    def test_reise_ja_mit_satzzeichen_und_leerzeichen(self):
        for text in (
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\nREISE: Ja.",
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\nREISE: JA!",
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\n REISE: ja",
            "KATEGORIE: outdoor\nWIEDERKEHREND: nein\nreise: yes",
        ):
            with self.subTest(text=text):
                self.assertTrue(
                    categorizer._event_kategorisieren_und_beschreiben(ki_antwort(text), EVENT)[3]
                )
```

### 2. Zwei Reiseziele ohne Merkmal können lokale Events treffen

- **Schwere:** niedrig
- **Beleg:** `reiseangebot()` Z. 140–142; nachgestellt z. B. „Berlin meets Hamburg – Indie Night“,
  „Paris / London Double Feature Film“ → `Reiseziele …` auf Sammelquellen. Plan E2 will das so;
  Probelauf 0 Falschtreffer. Kein Test deckt die Falle ab.
- **Ersatztext** (Test in `ReiseangebotTest.test_drin` ergänzen – Dokumentation des Rest-Risikos;
  Regel nur ändern nach Auftraggeber-OK):

```python
            # Rest-Risiko E2: zwei Städte ohne Reisemerkmal (Probelauf 15.12. ohne Treffer im Bestand)
            # ("Berlin meets Hamburg – Indie Night", "zakk", "Rausgegangen"),  # würde heute rausfallen
```

Optional später: Zwei-Ziele nur zusammen mit schwachem Signal („Special“, „Escape“, …) – Planänderung.

### 3. `--sql` löscht jetzt auch Reiseangebote, Header sagt es nicht

- **Schwere:** niedrig
- **Beleg:** `sql_erzeugen` Z. 287–298 nutzt `grund_ausserhalb` inkl. Regel 6; Kommentar Z. 291–294
  spricht nur von „außerhalb von Düsseldorf, Neuss und Ratingen“.
- **Ersatztext** (Kopf von `sql_erzeugen`):

```python
        f.write("-- Events außerhalb von Düsseldorf/Neuss/Ratingen und Reiseangebote (Regel 6, nur\n")
        f.write("-- Sammelquellen) löschen. Erzeugt von python -m pipeline.gebiet --sql.\n")
```

---

## Abgehakt ohne Befund

- E1 zwei Stufen; E3/E4 nur Sammelquellen; E5 Log-Zeilen („Gebietsfilter“ / „Reiseangebot erkannt (KI)“);
  E6 Notaus; E7 `max_tokens=80`
- Escape Room / „Musikalische Reise“ / „London … in Düsseldorf“ / Häuser mit zwei Zielen bleiben
- `REISE_ANBIETER` Uniflucht über Titel und Ort
- Aufrufer ohne `quelle_name` unverändert; Stagedates/Ticketmaster/RLT nur PLZ/Stadt-Helfer
- StartupDorf bewusst außerhalb `REISE_QUELLEN`
- Workflows + Handoff + CLAUDE.md Aktueller Stand

---

## pushfähig: nein

Ein Befund **mittel** (1: robustes Lesen von `REISE:`). Nach Einarbeiten von Befund 1 und Tests erneut
prüfen; Befunde 2–3 optional/niedrig. Vor Live weiter Auftraggeber-OK zum Push.
