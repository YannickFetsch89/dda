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

## Pflegeseite nach dem Neuaufsetzen (13.12.2026, gemergt und deployt 14.12., Merge 8b96fa4)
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
- **Lauf 13.12.:** `--google-alle` lief für 269 Plätze und lud 1.972 Fotos (etwa 18,63 $, 1,1 GB unter
  `C:/Claude_DDD/data/spielplatz_pflege/`). `--haken-aus-db` hat 23 Haken gesetzt.
- **Befund 13.12.: Google lässt Fotonamen ablaufen.** Gespeicherte Namen liefern HTTP 400. Die Website zeigt ein Hauptbild
  nur noch, solange die zwischengespeicherte Bildadresse lebt. Bei 49 Plätzen antwortet `/ort-foto/<slug>` schon mit 404.
  `google_places --aktualisieren` erfasst Spielplätze nicht.
- **Seit Plan Fingerabdruck S4 (Orte-Sitzung) entfallen:** `--namen-erneuern` gibt es nicht mehr. Die Google-Fotonamen aller
  Spielplätze (Haupt- und Zusatzbilder) erneuert der tägliche Job `scraper/orte/google_fotos_erneuern.py` über Kennung
  und Abdruck; was er nicht wiederfindet, markiert er in `extras.foto_neu_waehlen`. Stand vor S4 zur Einordnung:
  `--namen-erneuern [--trocken]` ordnete alte Namen (Haupt- und weitere Bilder) frisch geladenen zu: über Urheber und
  Bildgröße, bei mehreren Treffern über einen Bildvergleich mit dem heutigen Hauptbild der Website (16×16 Graustufen; im
  Test alle Treffer mit Abstand 0,0, der zweitbeste ≥ 53). Geschrieben wird nur `…google_foto.name` und `foto_version`,
  protokolliert als Aktion „namen“. **Trockenlauf 13.12.: 193 erneuert, 14 noch gültig, 62 ohne Zuordnung.**
  **Live ausgeführt 13.12. (OK des Auftraggebers): 192 Namen bei 187 Plätzen erneuert, 14 gültig, 63 ohne Zuordnung.**
  Die Orte-Sitzung hat einen eigenen Foto-Job für Restaurants, Bars und Clubs (live seit 09.12.). Er nimmt Spielplätze
  bewusst aus, für Spielplätze bleibt dieses Skript zuständig. Google lässt die Namen wieder ablaufen, deshalb
  gelegentlich `--google-alle` (nur noch für neue Plätze) bzw. einen frischen Abruf und `--namen-erneuern` wiederholen.
- Reiter **„Bild abgelaufen“**: seit S4 Plätze, deren Google-Hauptbild der tägliche Job markiert hat
  (`extras.foto_neu_waehlen.titel`: „lädt nicht mehr“, „nicht mehr unter den 10“, „keine Place-ID“); vorher der
  Namensvergleich mit den lokal geladenen Fotos. Dort das Hauptbild von Hand neu wählen. Weitere Bilder ohne Vorschau bleiben beim
  Speichern erhalten, können aber ersetzt werden.

Start: `C:/Claude_DDD/.venv/Scripts/python.exe -m scraper.spielplaetze.pflege` → http://127.0.0.1:3660

## Offen
- Auftraggeber: im Reiter „Bild abgelaufen“ die 50 Hauptbilder neu wählen (Hauptordner erst nach `git pull`; eine ältere `pflege.py` liest den Platzhalter aus `web/.env.local`).
- Später: Wiederholung der Namens-Erneuerung für Spielplätze regeln. `--google-alle` überspringt schon geladene Plätze,
  für einen erneuten Abruf braucht es eine Option „neu laden“ oder einen Job wie den Foto-Job der Orte.
- Schritt 10 (Suchanfragen auswerten) später.
