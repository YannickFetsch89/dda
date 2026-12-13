# Cursor-Prüfung: Google-Fotos erneuern + Admin-Anzeige (09.12.2026)

Grundlage: Auftrag `docs/cursor-auftrag-google-fotos-2026-12-09.md`, Probelauf
`docs/google-fotos-probelauf-2026-12-08.md`, Handoff `docs/handoff/orte-guide.md`.
Branch `claude/fork-orte-guide-935048` (`6074289`) gegen Hauptbranch
`claude/setup-project-structure-5QNOf` (`c5c809d` enthält zusätzlich nur den Startseiten-Commit, unabhängig von diesem Vorhaben).
Kein Code geändert.

Selbst nachvollzogen: Diff (17 Dateien, +2032/−9), Job, Workflow, Admin, lokale Werkzeuge;
Python-Tests `tests/test_google_fotos_erneuern.py` 20/20 grün im Worktree; Admin-Tests
`web/tests/admin-orte.test.ts` (Abschnitt Foto-Markierungen) grün.

## Befunde

### 1. mittel · `scraper/orte/google_fotos_erneuern.py` (`wiederfinden`, Fotograf + Maße) · Rest-Risiko: falsches Foto ohne Bildvergleich

Wenn der alte Name nicht mehr in der heutigen Liste steht und **genau ein** heutiges Foto denselben
Fotografen (`autor_url`, sonst Anzeigename) **und** dieselben Pixelmaße hat, wird dieses Foto ohne
dHash-Vergleich übernommen. Das ist bewusst so (Kosten). Fehlerfall: Derselbe Beitragende lädt ein
neues Foto in exakt derselben Auflösung hoch und entfernt das alte – der Job ersetzt die bewusste
Auswahl still. Mehrere Treffer gleicher Maße fallen korrekt in den Bildvergleich; ohne Maße oder
ohne Fotografen ebenfalls.

Vorschlag: Vor dem ersten Live-Schreiben einmal manuell `probe` laufen lassen und die Fälle
„erneuert: Fotograf und Maße“ stichprobenartig im Admin prüfen. Optional später (nach Anwalt):
kleinen Fingerabdruck speichern und bei „genau einem“ Treffer trotzdem vergleichen, sobald Kontingent
frei ist. Kein Deploy-Blocker, wenn die Probe-Stichprobe sauber ist.

### 2. mittel · `scraper/orte/google_fotos_erneuern.py` (`main` / Deckel) · Manuelle Wiederholung am Laufmontag sprengt den Monatsdeckel

Der Monatsdeckel (1.000 `/media`) wird nur je Prozesslauf über `deckel_je_lauf` eingehalten, ohne
gespeicherten Zähler. Ein zweiter manueller Start mit `--schreiben` am selben Laufmontag bekommt
erneut das volle Laufkontingent (333 oder 500). Der Zeitplan allein hält den Deckel; die Gefahr
liegt bei wiederholtem `workflow_dispatch` / lokalem Schreiben.

Vorschlag: In der Betriebsanleitung festschreiben: am Laufmontag höchstens ein Schreib-Lauf; weitere
Läufe nur als `probe` oder an Nicht-Montagen (dann `max_vergleiche = 0`). Kein Blocker für den
ersten Deploy hinter dem Schalter.

### 3. mittel · `scraper/orte/google_places.py` (`bestehende_aktualisieren`) · Kollision mit erneuerten Titeln ohne `foto_manuell`

`--aktualisieren` schützt nur Orte mit `extras.foto_manuell`. Automatisch gesetzte bzw. nur vom
Erneuerungs-Job gepflegte Titelbilder werden wieder durch Googles **erstes** Foto ersetzt. Der
Erneuerungs-Job erhält die Auswahl über Namen/Maße/Hash; dieser Import macht sie danach zunichte.
Im Probelauf-Bericht und Handoff bereits angesprochen.

Vorschlag: Vor dem Scharfschalten von `GOOGLE_FOTOS_ERNEUERN` klären, ob `--aktualisieren` noch
bewusst läuft. Wenn ja: entweder nur noch Bewertungen/Öffnungszeiten schreiben oder jedes vorhandene
`google_foto` (nicht nur `foto_manuell`) unangetastet lassen. Betriebsregel reicht als Sofortmaßnahme.

### 4. gering · `web/app/api/admin/orte/route.ts` (Filter `foto_neu`) · Erledigte Markierungen bleiben in der Filtermenge

Der PostgREST-Filter ist `extras.foto_neu_waehlen IS NOT NULL`. Orte, deren Markierung laut
`fotoMarkierungen` schon erledigt ist (Neuwahl, eigenes Titelbild), erscheinen weiter in der
gefilterten Liste, bis der nächste Job die Markierung entfernt – mit Chip „Foto-Markierung erledigt“.
Das Cockpit zählt korrekt nur `offen.length > 0`.

Vorschlag: optional clientseitig ausblenden oder den Job-Cleanup belassen. Kein Blocker.

### 5. gering · `web/lib/admin/cockpit.ts` (Aufgabe „Orte: Foto neu wählen“) · Grenze 2.000 Zeilen

Es werden höchstens 2.000 aktive Orte mit gesetztem `foto_neu_waehlen` geladen und danach gefiltert.
Darüber würde die Aufgabe unterzählen. Bei der aktuellen Ortzahl unrealistisch.

Vorschlag: nichts tun, oder bei Bedarf `count` mit Serverfilter nachziehen.

### 6. gering · Tests · leere PATCH-Antwort (gleichzeitige Neuwahl) ohne eigenen Fall

`schreiben_ort` wertet `len(r.json()) != 1` aus und bricht ab. Die Namensbedingung im PATCH ist
getestet; der Fall „0 Zeilen → nicht geschrieben“ fehlt als eigener Unit-Test.

Vorschlag: einen Mock-Fall in `tests/test_google_fotos_erneuern.py` ergänzen. Kein Blocker.

## Geprüft, ohne Befund

1. **Bildvergleich.** dHash 16×16, `MAX_ABSTAND` 24, `MIN_VORSPRUNG` 16; doppelte Lieferungen untereinander
   nah → eindeutig. Altes Foto lädt nicht → Markierung, kein Ersatz. Grenze vor dem Abruf geprüft;
   jeder `/media`-Versuch zählt (auch Fehlschläge). Bytes und `photoUri` nur im Speicher, nicht in DB/Logs/Dateien.

2. **Schreiben.** Nur `name`/`breite`/`hoehe`/`autor`/`autor_url` (https); `foto_manuell`, Fokus und übrige
   `extras` bleiben. Frisch lesen, PATCH mit Bedingung auf den alten Namen, Markierung `{datum, grund, name}`
   mit erstem Datum. Veraltete Markierungen werden entfernt. Flache `dict`-Kopie von `extras` ist hier sicher,
   weil verschachtelte Ziele ersetzt statt in-place mutiert werden.

3. **Deckel und Takt.** `laufwoche` ab 14.12.2026 inkl. KW-53-Pfad; `deckel_je_lauf` Summe ≤ 1.000 je Monat
   (Tests). `--zeitplan` beendet Nicht-Laufwochen. Probe und Nicht-Laufmontage: kein Bildvergleich.
   `min(grenze, DECKEL_MONAT)` begrenzt auch `--max-vergleiche`.

4. **Workflow.** Zeitplan nur mit `vars.GOOGLE_FOTOS_ERNEUERN == '1'`; manuelle Probe ohne Variable möglich.
   `--schreiben` ohne Variable bleibt in Python Probe. Secrets nur über `env`. `AUFGABE` aus Choice-Input,
   keine freie Shell-Einschleusung. `concurrency: google-fotos`, `cancel-in-progress: false`. Exit ≠ 0 bei
   massivem Ausfall der Fotolisten.

5. **Admin.** `fotoMarkierungen` an dieselbe Regel gebunden wie Job/Website (Name muss noch passen; eigenes
   `bild_url` ohne `key=` erledigt Titel). Grund als React-Text (escapet), max. 200 Zeichen. Liste, Chip,
   Detail-Hinweis, Cockpit-Aufgabe und API-Spalten (`->>`) stimmig. Rechte über bestehende Admin-Routen/Policies.

6. **Lokale Werkzeuge.** Schreiben nur nach bewusster Auswahl; Google-Hosts für eigene Adressen gesperrt;
   robots.txt und Pause bei Website-Bildern; Nachweis/Link für Zweitbilder gesetzt; Protokoll unter
   `data/google_fotos/` (gitignored). HTML der Auswahlseiten escapet Namen. `photoUri`-Cache nur im Prozessgedächtnis.

7. **Website-Kontingent.** `/ort-foto` cached die Bildadresse je Foto-Name (`bildQuelle`, `use cache`). Jeder
   erneuerte Name kostet beim nächsten Aufruf einen `/media`-Abruf – Abschätzung im Probelauf-Bericht bleibt
   gültig. Biwöchentlicher Takt und Deckel mindern das gegenüber dem früheren Wochen-Vorschlag. Einfache
   Verbesserung (nur Vorschlag): Cache-TTL nicht am Namen allein, oder Erneuerung nur wenn `/media` auf den
   alten Namen schon scheitert – eigenes Vorhaben, nicht Teil dieses Deploys.

8. **Python 3.11 / Stil.** Keine 3.12-only-Syntax gesehen; Kommentare und Logs deutsch; externe Abrufe mit
   try/except bzw. Statusprüfung.

9. **`next build` / fehlende `.env.local` im Worktree.** Betrifft Vorrendern von `/ausblick` u. ä., nicht diesen
   Diff. Bestätigt: unabhängig vom Branch-Inhalt der Google-Fotos-Änderung.

## Gesamturteil

abnahmefähig für Deploy hinter Schalter `GOOGLE_FOTOS_ERNEUERN`: **ja**

Keine kritischen Befunde. Die drei mittleren Punkte sind Betriebs- bzw. Restrisiken (Stichprobe nach erster
Probe, kein Doppel-Schreib-Lauf am Montag, `google_places --aktualisieren` nicht gegen den Job laufen lassen).
Vor dem Live-Schalter: Workflow einmal als `probe` auf GitHub, Variable erst danach auf `1`, ersten echten Lauf
am 14.12.2026 (oder nächstem Laufmontag) beobachten.

## Einarbeitung (Claude, 09.12.2026)

Befunde 2, 3 und 6 umgesetzt, 1, 4 und 5 bewusst gelassen bzw. als Betriebsregel festgehalten – Einzelheiten in
`docs/google-fotos-probelauf-2026-12-08.md`, Abschnitt „Cursor-Prüfung (09.12.2026)“.
