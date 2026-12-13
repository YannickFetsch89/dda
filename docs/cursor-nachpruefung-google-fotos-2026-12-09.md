# Cursor-Nachprüfung: Google-Fotos – eingearbeitete Befunde (09.12.2026)

Grundlage: erste Prüfung `docs/cursor-pruefung-google-fotos-2026-12-09.md`, Commit
`86428dc` („Cursor-Prüfung eingearbeitet…“) auf Branch `claude/fork-orte-guide-935048`,
gegenüber `6074289`. Arbeitsbaum sauber. Kein weiterer Code geändert.

Nachvollzogen: Diff `6074289..86428dc` (7 Dateien), `vergleiche_erlaubt`, `foto_behalten`,
Workflow-Kommentare, Tests. Python `tests/test_google_fotos_erneuern.py` **24/24 OK**;
`web/tests/admin-orte.test.ts` **19/19 OK**.

## Befunde der ersten Prüfung – Status

| # | Schwere | Thema | Status |
|---|---|---|---|
| 1 | mittel | Fotograf+Maße ohne Bildvergleich (Rest-Risiko) | **bewusst offen** – Betriebsregel Probe + Stichprobe |
| 2 | mittel | Zweiter Schreib-Lauf am Montag sprengt Deckel | **behoben** |
| 3 | mittel | `google_places --aktualisieren` überschreibt Titel | **behoben** |
| 4 | gering | Filter zeigt erledigte Markierungen | bewusst offen |
| 5 | gering | Cockpit-Limit 2.000 | bewusst offen |
| 6 | gering | Test leere PATCH-Antwort | **behoben** |

## Geprüft an den Fixes

### Befund 2 – `vergleiche_erlaubt` + `main` + Workflow-Kommentar
Bildvergleich-Kontingent nur wenn `schreiben` und `--zeitplan` und `GITHUB_RUN_ATTEMPT==1` und
Laufmontag. Manuelles `workflow_dispatch` „schreiben“ ohne `--zeitplan` → 0 `/media` (erneuert
nur Fotograf+Maße). Re-run → Versuch ≥ 2 → 0. `--max-vergleiche` nur lokal, gedeckelt auf 1.000.
Tests decken Zeitplan / Hand / Re-run / Probe / Zwischenwoche / Deckel-Kappe ab.
Kein neuer Befund.

### Befund 3 – `foto_behalten` in `google_places.py`
Geschützt: vorhandenes `google_foto.name`, `foto_manuell`, eigenes `bild_url` (ohne `key=`).
Nur Orte ohne Bild bekommen Googles erstes Foto. `bild_zweit` wird von `--aktualisieren`
weiterhin nicht gesetzt. Tests für behalten / neu. Kein neuer Befund.

### Befund 6 – Test `test_gleichzeitige_neuwahl_wird_nicht_ueberschrieben`
PATCH mit 0 Treffern → `schreiben_ort` liefert `False`, Bedingung auf alten Namen bleibt.
Kein neuer Befund.

### Doku
Prüfbericht eingecheckt; Probelauf-Bericht und Handoff nennen Status, Scharfschalt-Reihenfolge
und `foto_behalten`. Stimmig.

## Neue Befunde

Keine.

## Hinweise zum Deploy (kein Code-Befund)

1. Branch enthält die Startseiten-Änderung `c5c809d` **nicht** – vor dem Merge auf den
   Hauptbranch kurz ff-merge/rebase prüfen, damit nichts verloren geht.
2. Push auf den Hauptbranch = Live-Deploy der Website-Teile (Admin-Markierungen) und des
   Workflows; der Job schreibt erst mit `GOOGLE_FOTOS_ERNEUERN=1`.
3. Reihenfolge unverändert: Deploy → Workflow einmal `probe` → Stichprobe „Fotograf und Maße“
   (Befund 1) → Variable `=1` → ersten Lauf am 14.12.2026 beobachten.

## Gesamturteil

Nachprüfung bestanden. **Deploy hinter Schalter freigabefähig: ja.**

Die mittleren Befunde 2 und 3 und der geringe Befund 6 sind korrekt und testgedeckt
eingearbeitet. Befund 1 bleibt das bekannte, akzeptierte Restrisiko mit Betriebsregel.
