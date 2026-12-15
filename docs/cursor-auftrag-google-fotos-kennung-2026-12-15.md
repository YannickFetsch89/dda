# Prüfauftrag für Cursor: feste Google-Foto-Kennung (Umsetzung, 15.12.2026)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert keinen Code und schreibt nur den Bericht.

---

Du prüfst eine fertige Umsetzung im Projekt DiesDasDüsseldorf (Repo `YannickFetsch89/dda`) **vor dem Deploy**.
Branch `claude/fork-orte-guide-935048`, verglichen mit dem Hauptbranch `claude/setup-project-structure-5QNOf`
(`git diff claude/setup-project-structure-5QNOf...claude/fork-orte-guide-935048`; neu sind die Commits ab dem
15.12.2026). Jeder Push auf den Hauptbranch ist ein Live-Deploy. **Ändere keinen Code**, schreibe nur den Bericht nach
`docs/cursor-pruefung-google-fotos-kennung-2026-12-15.md` – auf Deutsch, im Aufbau von
`docs/cursor-pruefung-google-fotos-2026-12-09.md` („Befunde“ mit Schwere kritisch/mittel/gering · Datei und Stelle ·
Titel, Fehlerfall, „Vorschlag:“; danach „Geprüft, ohne Befund“; am Ende Gesamturteil „abnahmefähig: ja/nein“).
Nur echte, belegte Befunde; Vermutungen als solche kennzeichnen. Regeln des Projekts: `CLAUDE.md`.

## Hintergrund

Der Job `scraper/orte/google_fotos_erneuern.py` (Workflow `.github/workflows/google-fotos.yml`, live seit 09.12.,
geprüft in `docs/cursor-pruefung-google-fotos-2026-12-09.md` und `docs/cursor-nachpruefung-google-fotos-2026-12-09.md`)
erneuert alle 2 Wochen die ablaufenden Google-Foto-Namen der Orte und findet dabei das gewählte Foto wieder (Fotograf +
Maße, sonst Bildvergleich über `/media`, höchstens 1.000 Abrufe je Monat). Erster Lauf 14.12.: rund 240 Bilder sind über
Fotograf + Maße nicht eindeutig und bräuchten in **jedem** Lauf einen Bildvergleich (~1.800 Abrufe statt erlaubter
333–500) – ein Teil läuft deshalb immer wieder ab (HTTP 400 im Website-Log).

Umbau (Auftraggeber 15.12.2026): Google liefert zu jedem Foto `googleMapsUri` mit fester Kennung
(`…/data=!3m4!1e2!3m2!1s<KENNUNG>!2e10!4m2!3m1!1s<Ort>`). Stichprobe: 295 Fotos, alle mit Kennung, keine doppelt,
gleich über zwei Abrufe. Einzelheiten: `docs/google-fotos-probelauf-2026-12-08.md`, letzter Abschnitt.

## Bitte prüfen

**A. Job (`scraper/orte/google_fotos_erneuern.py`, `scraper/orte/foto_kennung.py`)**
1. `foto_kennung`/`KENNUNG_IN_LINK`: greift die Regex sicher die Foto-Kennung (nicht die Orts-Kennung am Ende des Links)?
   Werte nur `[A-Za-z0-9_-]{8,200}`? Verhalten bei fehlendem/fremdem Link.
2. `wiederfinden`: Kennung vorhanden → Treffer ohne Bildabruf; Kennung nicht in der Liste → Markierung
   `NICHT_MEHR_BEI_GOOGLE` (kein Rückfall auf Fotograf + Maße). Ungültige Kennung zählt als keine. Reihenfolge der Schritte.
3. `schreiben_ort`: schreibt `name`, `kennung`, Maße, Fotograf (`FELDER`), übrige Felder (Fokus, foto_manuell …) bleiben;
   Namensbedingung im PATCH unverändert. `ausfuehren`: gleicher Name, aber Kennung fehlt → wird geschrieben.
4. Kann eine **alte Kennung neben einem neu gewählten Foto** stehen bleiben (dann „fände“ der Job das alte Foto und
   setzte die Auswahl zurück)? Bitte alle Schreibstellen durchgehen (unten B, C) – das ist der wichtigste Prüfpunkt.

**B. Auswahlwerkzeuge (lokal, Python)**
5. `scraper/orte/google_places.py` (`_foto_info`), `google_fotos_auswahl.py` (`info`), `google_fotos_pruefen.py`
   (`foto_schreiben`: Zusammenführen `{**alt, **neu}` – `kennung` muss immer mitgeschrieben werden),
   `bilder_nachwahl.py`, `restaurant_bilder.py`, `restaurant_bilder_auswahl.py` (`bild_daten`; ältere Kandidaten-Dateien
   ohne `kennung`). Importreihenfolge in `google_places.py` (nach `sys.path.insert`).
6. Bewusst nicht angefasst: `scraper/spielplaetze/*` (eigene Sitzung), `scraper/weihnachtsmaerkte/google_lauf.py`
   (baut `google_foto` neu ohne `kennung` – unkritisch?).

**C. Admin (Website + SQL)**
7. `web/lib/admin/guides.ts` (`fotoKennung`, `googleKandidaten`): gleiche Regel wie Python; der Admin schickt das Objekt
   unverändert an `admin_ort_bild_setzen`.
8. `database/orte_foto_kennung_2026-12-15.sql`: Funktion gegenüber `database/admin_guides_2026-11-23.sql` Abschnitt 1
   nur um `kennung` erweitert (Prüfung per Regex, sonst NULL; Objekt wird neu gebaut)? Rechte (Owner, REVOKE anon,
   GRANT authenticated), wiederholbar, Kontrollblock. Reihenfolge SQL ↔ Deploy wirklich egal?
9. `web/app/ort-foto/[slug]/route.ts`: nur Kommentar geändert.

**D. Allgemein**
10. Datenschutz/Nutzungsbedingungen: gespeichert wird zusätzlich nur die Kennung aus Googles Foto-Link (kein Bild, keine
    Bildadresse). Bitte als Hinweis bewerten, nicht als Rechtsgutachten.
11. Python 3.11 (keine 3.12-Syntax), deutsche Kommentare/Logs, Tests: `tests/test_google_fotos_erneuern.py`
    (u. a. Klasse `Kennung`), `web/tests/admin-guides.test.ts`.

Stand der Prüfungen durch Claude: Python 1.159 Tests OK, Web 1.115 Tests OK, `tsc` 0 Fehler (nach `next typegen`),
eslint auf den geänderten Dateien ohne Befund.
