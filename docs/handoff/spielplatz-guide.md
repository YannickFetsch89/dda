# Handoff: Spielplatz-Guide (`/guides/spielplaetze`)

**Stand:** 13.12.2026 · Bereichs-Sitzung „Spielplatz-Guide“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Eltern finden einen passenden öffentlichen Spielplatz in Düsseldorf nach Alter, Ausstattung, Stadtteil und Nähe. Grundlage:
Stadtdaten (344 Plätze), OSM, Google-Fotos, KI-Profile, vier Abenteuerspielplätze. Angezeigt wird nur Belegtes; der Score
bleibt intern (öffentlich nur Badge „Top“).

## Wichtige Dateien
- `docs/plan-spielplaetze-2026-11-12.md` – Plan (Ablauf §8, offene Punkte §13, Nachtrag 08.12. im Kopf)
- `scraper/spielplaetze/stadt_import.py`, `osm_abgleich.py`, `abenteuer_import.py`, `profil.py` – Import und Abgleich
- `scraper/spielplaetze/google_abgleich.py` – Google-Suche und Foto-Kandidaten
- `scraper/spielplaetze/geraete_ki.py` – Geräte per KI aus Fotos und Luftbild
- `scraper/spielplaetze/score.py` – Score, Top-Badge, Freischalt-Vorschau
- `scraper/spielplaetze/pflege.py` – **lokale Pflegeseite** (127.0.0.1:3660; Option `--nach-deploy`)
- `data/spielplaetze/korrekturen.csv`, `ausstattung.csv`, `abenteuer.csv` – eingecheckte Pflege des Auftraggebers
- `database/spielplaetze_freischalten.sql` und Foto-/Adressen-/KI-Geräte-SQL (13.–25.11.)
- `web/lib/spielplaetze*.ts`, `web/components/spielplatz-karte.tsx`, `web/app/guides/spielplaetze/…`
- `tests/test_spielplaetze_*.py`

## Aktueller Stand
Live seit 14.11.2026 (347 Plätze freigeschaltet, 105 indexierbar). Danach ergänzt: KI-Geräte, Fotos Runde 3, Adressen,
Cafés in der Nähe (25.11.), lokale Pflegeseite (02.12.), eigene Bilder (04.12.).

## Entscheidungen des Auftraggebers (08.12.2026)
- Die Typ-Illustrationen `spielplatz-typ-kinder/-wasser/-wald.webp` **entfallen dauerhaft** – nicht mehr ansprechen.
- `bilder_weitere` wird gepflegt, aber (noch) nicht angezeigt – das ist so gewollt.
- Schritt 10 (Suchanfragen auswerten) später.

## Pflegeseite nach dem Neuaufsetzen (13.12.2026, Branch `claude/fork-spielplatz-guide-6d024c`, nicht gepusht)
Der Auftraggeber hat **Variante B** gewählt: Google-Fotos aller aktiven Plätze vorab laden (269 Plätze mit Google-Eintrag,
Schätzung höchstens 23,66 $). Umgesetzt in `scraper/spielplaetze/pflege.py`:
- **Daten** liegen jetzt im `data`-Ordner des Haupt-Checkouts (`C:/Claude_DDD/data/spielplatz_pflege/`, über git ermittelt),
  auch wenn die Seite aus einem Worktree läuft. Der alte Ersatzpfad `../DD/data` ist entfernt.
- **Schlüssel** kommen aus `.env`, danach aus `web/.env.local`, jeweils hier und im Haupt-Checkout. `.env` steht vorn, weil in
  `web/.env.local` noch der Platzhalter für `SUPABASE_SERVICE_KEY` steht.
- **`--google-alle [--trocken]`**: lädt die Fotos aller noch offenen aktiven Plätze nach `spielplatz_pflege/google/<id>/`.
  Der Lauf ist wiederaufnehmbar, bricht nach 5 Fehlern in Folge ab und nennt vorher Zahl und Höchstkosten.
- **Bestand aus der Datenbank**: Schon gespeicherte weitere Google-Bilder (16 Plätze) stehen als erste Kacheln da
  („schon gespeichert“). Ohne das wären sie beim Ändern der weiteren Bilder stillschweigend verloren gegangen.
- **`--haken-aus-db`**: stellt „✓ gespeichert“ aus Spuren in der Datenbank wieder her. Das sind 23 Plätze.
- **Nicht wiederherstellbar:** das Protokoll vor dem 08.12. (`--zurueck` wirkt nur auf neue Änderungen).
  Vormerkungen für `--nach-deploy` waren keine offen; alle eigenen Bilder vom 04.12. sind live und eingetragen.
- **Befund 13.12.: Google lässt Fotonamen ablaufen.** Gespeicherte Namen liefern HTTP 400. Auf der Website fehlen dadurch
  schon einzelne Hauptbilder (`/ort-foto/<slug>` → 404, Stichprobe 2 von 12, z. B. Hirschburgwiese, Hermannplatz).
  `google_places --aktualisieren` erfasst Spielplätze nicht. Neu ist **`--namen-erneuern [--trocken]`**: Es ordnet nach
  `--google-alle` die alten Namen (Haupt- und weitere Bilder) über Urheber und Bildgröße den frischen zu und schreibt nur
  `extras.google_foto.name` bzw. `bilder_weitere[].google_foto.name` (+ `foto_version`). Protokolliert wird das als
  Aktion „namen“. Plätze ohne Zuordnung nennt der Lauf, dort das Bild auf der Pflegeseite neu wählen.

Start: `C:/Claude_DDD/.venv/Scripts/python.exe -m scraper.spielplaetze.pflege` → http://127.0.0.1:3660

## Offen
- Branch nach Freigabe in den Hauptbranch mergen (nur `pflege.py`, Tests und Handoff; nichts davon ändert die Website).
- Schritt 10 (Suchanfragen auswerten) später.
