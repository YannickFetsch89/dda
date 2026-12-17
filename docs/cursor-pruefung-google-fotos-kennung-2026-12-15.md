# Cursor-Prüfung: feste Google-Foto-Kennung (Umsetzung, 15.12.2026)

Grundlage: Auftrag `docs/cursor-auftrag-google-fotos-kennung-2026-12-15.md`, Probelauf-Abschnitt
„Erster echter Lauf / feste Foto-Kennung“, Handoff `docs/handoff/orte-guide.md`.
Branch `claude/fork-orte-guide-935048` (`374d78f`) gegen Hauptbranch
`claude/setup-project-structure-5QNOf` (`e4cc61a`). Diff: 16 Dateien, +361/−19.
Kein Code geändert.

Selbst nachvollzogen: `foto_kennung.py`, Job `wiederfinden`/`schreiben_ort`/`ausfuehren`, alle
genannten Schreibstellen, Admin `guides.ts` + SQL, Tests. Python
`tests/test_google_fotos_erneuern.py` **31/31 OK**; `web/tests/admin-guides.test.ts` **9/9 OK**.

## Befunde

### 1. gering · `database/orte_foto_kennung_2026-12-15.sql` / `admin_ort_bild_setzen` (`art = 'eigen'`) · `google_foto` bleibt bei eigenem Titelbild stehen

Bei `art = 'google'` wird `google_foto` neu gebaut (Kennung mit oder als NULL). Bei `art = 'keins'`
wird `google_foto` entfernt. Bei `art = 'eigen'` setzt die Funktion `bild_url`, lässt aber ein
zuvor gespeichertes `extras.google_foto` (inkl. alter `kennung`) stehen – so war es schon in
`admin_guides_2026-11-23.sql`.

Der Job nutzt das Titel-`google_foto` nur, wenn kein eigenes `bild_url` ohne `key=` gesetzt ist
(`bilder_des_orts`). Solange das eigene Bild liegt, kein Rückfall. Fehlerfall: Jemand leert später
`bild_url` (oder setzt eine Key-URL), ohne `google_foto` zu löschen – dann „findet“ der Job über die
stehende Kennung das **alte** Google-Foto wieder und schreibt es als Titel. Die lokale
Restaurant-Auswahl (`restaurant_bilder_auswahl.py`) entfernt `google_foto` bei eigenem Bild bereits;
der Admin-SQL-Pfad nicht.

Vorschlag: in `admin_ort_bild_setzen` bei `art = 'eigen'` wie bei der Auswahlseite
`google_foto` aus `extras` nehmen (`basis - 'google_foto'` o. Ä.). Kein Deploy-Blocker für den
Kennungs-Umbau; sinnvoll in demselben oder einem kurzen Folge-SQL.

## Geprüft, ohne Befund

1. **Regex / `foto_kennung`.** Muster `!1e2!3m2!1s…!2e10` trifft die Foto-Kennung, nicht die
   Orts-ID hinter `!4m2!3m1!1s…`. Zeichensatz und Länge `[A-Za-z0-9_-]{8,200}` in Python und SQL
   gleich. Fehlender/fremder Link → `None` / ungültig. TypeScript `fotoKennung` spiegelt das.

2. **`wiederfinden`.** Reihenfolge: Name unverändert → `nach_kennung` → sonst Fotograf+Maße →
   Bildvergleich. Gültige Kennung in der Liste → Treffer ohne `/media`. Kennung gesetzt, aber nicht
   in der heutigen Liste → `NICHT_MEHR_BEI_GOOGLE`, **kein** Raten über Fotograf+Maße. Ungültige
   Kennung zählt als keine (`False` → Fallback wie bisher). Tests decken das ab.

3. **`schreiben_ort` / `ausfuehren`.** `FELDER` enthält `kennung`; Merge `{**ziel, **FELDER}` setzt
   Kennung mit (auch `None`). Übrige Felder (Fokus, `foto_manuell`, …) bleiben. PATCH-Bedingung auf
   den alten Namen unverändert. Gleicher Name, Kennung fehlt noch, API liefert eine → wird
   geschrieben; sonst „unverändert“.

4. **Alte Kennung neben neuem Foto (Prüfpunkt A4).** Durchgegangen:
   - Job: überschreibt `kennung` immer mit.
   - `foto_schreiben` / Auswahl / Nachwahl / `restaurant_bilder*`: Kennung immer im Objekt
     (auch leer); Test `test_auswahl_ohne_kennung_loescht_die_alte`.
   - Admin-SQL `art=google`: Objekt neu gebaut, keine Mitnahme der alten Kennung.
   - Weihnachtsmärkte `google_lauf.py`: ersetzt `google_foto` komplett ohne Kennung (wischt alt weg);
     Job ergänzt später – unkritisch für Rücksetzen der Auswahl.
   - Spielplätze: Job schließt sie aus; eigene Sitzung bewusst unberührt.
   Einziger Rest: Befund 1 (eigenes Admin-Bild).

5. **Import `google_places.py`.** `sys.path.insert` vor `from scraper.orte.foto_kennung` – in Ordnung.

6. **Admin Web.** `googleKandidaten` setzt `kennung`; Admin schickt das Objekt an
   `admin_ort_bild_setzen`. Ohne ausgeführtes SQL verwirft die alte Funktion die Kennung beim
   Speichern (Job holt sie nach) – Reihenfolge SQL ↔ Deploy wie dokumentiert egal für Korrektheit,
   SQL aber nötig, damit die Admin-Wahl die Kennung sofort hält.

7. **SQL.** Gegenüber `admin_guides` Abschnitt 1 nur `kennung` ergänzt; Regex; Owner/REVOKE/GRANT;
   wiederholbar; Kontrollblock (4× ok). `/ort-foto`: nur Kommentar.

8. **Datenschutz (Hinweis, kein Gutachten).** Zusätzlich gespeichert wird nur die Kennung aus
   Googles `googleMapsUri` (kein Bild, keine `photoUri`). Passt zur bestehenden Speicherung von
   Name/Maßen/Fotograf; geringer Zusatzgehalt.

9. **Python 3.11 / Stil / Tests.** Keine 3.12-only-Syntax gesehen; Kommentare/Logs deutsch;
   Klasse `Kennung` und Admin-Guide-Tests grün.

## Gesamturteil

abnahmefähig: **ja**

Ein geringer Befund (Admin `art=eigen` lässt `google_foto` stehen) – kein Blocker, Folge-SQL
empfohlen. Vor dem Scharfschalten der Kennungs-Wirkung im Admin: SQL
`database/orte_foto_kennung_2026-12-15.sql` im Projekt `dqckcszxoyaxiwwcgxxk` ausführen.
Deploy erst nach OK des Auftraggebers (Push = Live). Übergang 28.12./Jan. wie im Probelauf-Bericht
beschrieben bleibt plausibel.

## Einarbeitung (Claude, 15.12.2026)

**Befund 1 – bewusst so gelassen (Entscheidung Auftraggeber 15.12.2026: „Rückfall behalten“).** Dass `google_foto`
neben einem eigenen Titelbild stehen bleibt, ist gewollt: Es ist der Rückfall, wenn das eigene Bild wieder entfernt wird
(so beschrieben in `scraper/weihnachtsmaerkte/bilder.py`: „Zurück zum Google-Foto: bild_url und bild_attribution
leeren“). Der beschriebene Fehlerfall ist genau dieser Rückfall; die Kennung sorgt dann dafür, dass das richtige Foto
zurückkommt. Kein Code geändert. Nachprüfung: `docs/cursor-nachpruefauftrag-google-fotos-kennung-2026-12-15.md`.
