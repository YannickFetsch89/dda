# Handoff: Spielplatz-Guide (`/guides/spielplaetze`)

**Stand:** 08.12.2026 · Bereichs-Sitzung „Spielplatz-Guide“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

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

## Hauptaufgabe: Pflegeseite neu aufbauen – **erst nach ausdrücklichem OK des Auftraggebers starten**
Die lokalen Daten der Pflegeseite sind mit der alten Festplatte verloren (u. a. vorgemerkte Screenshots für
`--nach-deploy`, lokale Zwischenspeicher in `data/`). Der Code `scraper/spielplaetze/pflege.py` ist im Repo. Der
Auftraggeber beschreibt die Seite so: Pro Spielplatz wurden **alle Google-Fotos geladen**, man konnte **mehrere Bilder
speichern** (Hauptbild + weitere), und es gab **alle Infos zum Spielplatz** – welche **Geräte** es gibt, **sonstige
Ausstattung/Spezifikationen** und das **empfohlene Alter**.

Vorgehen:
1. Zuerst lesen, was `pflege.py` (und die Commits `0ce0201`, `8175aa2`, `48ac2a6`) erwarten: welche lokalen Ordner/Dateien,
   welche Abrufe (Google Places Fotos kosten Geld), welche Schlüssel aus `.env`.
2. Dem Auftraggeber einen kurzen Plan vorlegen: was neu erzeugt werden muss, was es kostet, was er eintragen muss
   (z. B. `GOOGLE_PLACES_API_KEY`, `SUPABASE_SERVICE_KEY` in `.env`), und ob am Code etwas fehlt.
3. **Erst nach seinem OK** bauen bzw. die Daten neu laden.
