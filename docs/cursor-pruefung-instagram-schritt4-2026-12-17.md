# Cursor-Prüfung: Instagram-Handles Schritt 4 – Schreiblauf (17.12.2026)

Grundlage: Branch `claude/fork-orte-guide-935048`, Commit `b96d4ac`. Plan
`docs/plan-orte-instagram-2026-12-16.md` (4.3, F3, F6, Schritt 4). SQL
`database/orte_instagram_2026-12-17.sql` vom Auftraggeber ausgeführt (9× „ok“). Vorprüfung
Schritte 2+3: `docs/cursor-pruefung-instagram-schritt2-3-2026-12-17.md`. Kein Code geändert.

Geprüft: `scraper/orte/instagram_handles.py` (`schreiben`, `lauf`, `Datenbank`),
`.github/workflows/instagram-handles.yml`, `tests/test_instagram_handles.py` (46, grün),
E13-Schutztest `Ausnahme instagram-handles` (vitest grün).

## Befunde

### 1. gering · `main` / `markdown` · Titel „Probe“ nach abgebrochenem Schreiblauf

Bei `--schreiben` und `meta_abbruch` wird nichts geschrieben und Exit 1 gesetzt – richtig. Der
Schlüssel `geschrieben` fehlt dann im Bericht; `markdown` wählt deshalb die Überschrift
„Probe … (nichts geschrieben)“ statt „Schreiblauf“. Die Meta-Abbruch-Zeile steht darunter.

Fehlerfall: In der Job-Zusammenfassung wirkt es wie eine absichtliche Probe, obwohl die Aufgabe
„schreiben“ war.

Vorschlag: Bei `a.schreiben` immer Schreiblauf-Titel nutzen und ggf.
`geschrieben: {abgebrochen: meta_abbruch}` vermerken.

### 2. gering · `schreiben` · Teilschreibungen bei HTTP-Fehlern

Pro Ort wird einzeln RPC aufgerufen. Schlägt Ort N fehl, bleiben 1…N−1 bereits geschrieben;
Zähler `fehler`, Exit 1, Log nur Fehlertyp. Sinnvoll und transparent; kein Rollback.

Fehlerfall: Admin sieht nach fehlgeschlagenem Job gemischten Stand (manche Orte frisch, andere alt).

Vorschlag: so belassen; im Bericht optional die fehlgeschlagenen Ortsnamen (ohne Secrets) listen.
Kein Push-Blocker.

### 3. gering · Tests · `main(--schreiben)` bei Meta-Abbruch und `verworfen`-Formen

Abgedeckt: Überspringen bei gesetztem Handle, Verworfene ohne Meta-Abfrage, `schreiben` mit
Gruppen-Hinweis und Fehlerzählung, Aufruf-Pflicht/`--probe`⊕`--schreiben` ausgeschlossen.
Fehlt: End-to-End `main(["--schreiben", …])` mit `meta_abbruch` (kein RPC), sowie
`verworfen=None` / kein Array / Objekt-Müll (Code behandelt das bereits als leere Menge).

Vorschlag: optional ein Test; Verhalten ist im Code klar.

## Geprüft, ohne Befund

1. **Nur Kandidaten, nie `orte.instagram`.** Einziger Schreibweg: `POST …/rpc/ort_instagram_kandidaten_setzen`
   mit Service-Key. Kein PATCH/`UPDATE` auf `orte`, keine anderen Tabellen. Lesen nur GET.
2. **Wann nichts geschrieben wird.** Meta-Abbruch (Token/Limit) → gar kein RPC, Exit 1. Orte ohne
   Kandidaten werden in `schreiben` übersprungen (frühere Kandidaten bleiben – sinnvoll bei
   vorübergehend leerer Website). Orte mit gesetztem Handle: in `lauf` gar nicht gesucht; SQL
   schriebe dort ohnehin `hat_instagram`. Konsistent mit F3/4.5.
3. **Verworfene.** `orte_welle1` liest `extras->instagram_verworfen`; `lauf` setzt
   `set(…)`, wenn Liste, sonst `set()` (NULL/Objekt → nichts filtern, SQL filtert nach).
   Doppelte Absicherung in SQL (`verw ? h`). Robust für den normalen String-Array-Stand.
4. **Gruppen F6.** `gruppe_empfehlung` ist genau `'eigene Konten' | 'übergeordnetes Konto'`;
   `gruppe_orte = len(orte)` ≥ 2 – passt zu SQL-Whitelist und TS `GRUPPEN_EMPFEHLUNGEN`.
5. **Fehler/Bericht.** Zählung gesetzt/leer/hat_instagram/fehler in Markdown und Summary; Logs ohne
   Schlüssel. Reicht für den Betrieb.
6. **Workflow / E13.** Aufgabe `schreiben` ergänzt; weiter nur `workflow_dispatch`,
   `contents: read`, `META_TOKEN` in genau einer Zeile, Eingaben über Umgebung, `GRENZE` numerisch,
   `case` mit `*) exit 1`, Artefakt auch für schreiben (`aufgabe != test`). Schutztest grün.
7. **Aufruf / Wiederholbarkeit.** `--probe` und `--schreiben` mutual exclusive, eines Pflicht.
   Zweiter Schreiblauf ersetzt Kandidaten (SQL), lässt Verworfene und übernommene Orte unangetastet –
   ok.
8. **Service-Key.** Schon für probe nötig; Schreiben nur über die eng geschnittene RPC (kein
   allgemeines Orte-UPDATE) – vertretbar.

## Gesamturteil

pushfähig: **ja**

Schritt 4 hält F3 (nur Kandidaten, Bestätigung im Admin), bricht bei Meta-Abbruch sauber ab und
erfüllt die E13-Auflagen. Die drei geringen Punkte betreffen Berichts-Titel, Teilschreibungen und
Testlücken – kein Push-Hindernis.

## Einarbeitung (Claude, 18.12.2026)
- Befund 1: Bei `--schreiben` mit Meta-Abbruch steht im Bericht `geschrieben: {abgebrochen: …}`; Titel „Schreiblauf“
  und Zeile „Nichts geschrieben: Meta-Abgleich abgebrochen“.
- Befund 2: kein Rollback (wie vorgeschlagen); die Orte mit Fehler stehen jetzt namentlich im Bericht
  („Nicht gespeichert (alter Stand bleibt): …“).
- Befund 3: Tests ergänzt – `main(--schreiben)` bei Meta-Abbruch (kein RPC, Exit 1, Titel) und `verworfen` als NULL,
  Text, Objekt und gemischte Liste. Python 1294 grün (48 in `test_instagram_handles.py`).
