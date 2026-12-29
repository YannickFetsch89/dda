# Cursor-Prüfung: Code Etappe A3, zweiter Versuch bei Zeitüberschreitung (29.12.2026)

Geprüft am 29.12.2026, nur gelesen. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, HEAD `21c6b77`. Die Umsetzung steht in `dadc680`; die beiden folgenden Commits ändern nur den Plan. Grundlage: `CLAUDE.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` E16, Abschnitt 10 (E22–E26, Schritt 1) und Historie ab „Cursor-Prüfung Plan A3“, dazu `web/lib/daten.ts`, `web/app/api/magazin/auswahl/route.ts`, `web/tests/pool-zweiter-versuch.test.ts`, `web/tests/pool-fehler-takt.test.ts`, `.github/workflows/diagnose.yml`, `web/deploy/website.sh`, Next 16.4.6 (`use-cache-wrapper.js`, `cacheComponents`) und `@supabase/postgrest-js` 2.118.0 (`PostgrestBuilder.then`).

Kein Code und kein Plan geändert, nichts committet, nichts gepusht. `next build` habe ich nicht erneut ausgeführt; der genannte Prüfstand (Build mit Live-Daten, 205 Seiten) bleibt die Angabe der bauenden Sitzung. Maßstab: „pushfähig: ja“ nur ohne offenen Befund hoch oder mittel.

## Läufe

| Lauf | Ergebnis |
|---|---|
| `npx vitest run` | 114 Dateien, 1.503 Tests, grün |
| `npx vitest run tests/pool-zweiter-versuch.test.ts tests/pool-fehler-takt.test.ts` | 23 Tests, grün, 221 ms (die 1-s-Pause läuft über die gefälschte Uhr) |
| `npx tsc --noEmit` | ohne Fehler |
| `npx eslint` der vier geänderten Web-Dateien | ohne Befund |
| `logZeit` auf Node 22.23.5, ICU 78.3 | Winter, Sommer, Mitternacht, Beginn und Ende der Sommerzeit: `JJJJ-MM-TT HH:MM:SS` |
| awk aus `diagnose.yml` mit `--posix` an einem Beispiel-Log | drei Abschnitte, Zähler wie erwartet; leeres Log ohne Ausgabe; Log, das mit der Startzeile beginnt, ohne Abschnitt „vor dem ersten Start“ |

## Abgleich mit E22–E26

**E22.** `seiteMitZweitemVersuch` wiederholt nur, wenn der Schalter an ist, das Budget frei ist und `istZeitgrenze` am Fehlerobjekt der ersten Antwort greift (`web/lib/daten.ts:175–181`). Erkannt wird `code === "57014"` oder eine Meldung mit „statement timeout“, ohne Rücksicht auf Groß-/Kleinschreibung (`:154–156`). Das Budget liegt in `ausSupabaseLaden` und gilt für den ganzen Aufruf (`:207`). Nach dem ersten zweiten Versuch bleibt `budget.frei` falsch; eine spätere Zeitgrenze kommt unverändert zurück und wird geworfen (`:231`). Wiederholt wird nur die aktuelle Seite. `events.push` steht erst nach der fehlerfreien Antwort (`:231–232`). Andere Fehler gehen unverändert an die Spalten-Rückfallregel, die weiter vor dem Werfen steht und `seite -= 1` setzt (`:225–229`). `spaltenFehlt` trifft die Timeout-Meldung nicht (`:122–123`). Die geworfene Meldung bleibt `Supabase-Fehler: ${error.message}` ohne Code; die Erkennung hängt deshalb am Antwortobjekt, wie E22 verlangt. Event-Pool, Fernpool und Magazin-Pool rufen dieselbe Schleife mit eigenem Namen (`:343`, `:380`, `:398`).

**E23.** Höchstens ein abgebrochener Abruf und eine Pause von 1.000 ms je Pool-Aufruf (`:145`, `:179`). `setTimeout` blockiert den Prozess nicht. `fetchWithRetry` in postgrest-js wiederholt nur Netzfehler und die Status 503 und 520, nicht die Antwort mit 57014. Der zweite Versuch ist damit die einzige zusätzliche Abfrage.

**E24.** Die neuen Zeilen lauten `<Zeit> <Name>: Zeitüberschreitung bei Seite N, zweiter Versuch` und `<Zeit> <Name>: zweiter Versuch erfolgreich (Seite N)` (`:178`, `:181`). Die Seite ist 1-basiert (`seite + 1`). Mit Uhrzeit beginnen außerdem `Events konnten nicht geladen werden …` (`:348`), `Fernpool konnte nicht geladen werden …` (`:385`) und `Magazin-Auswahl …` (`web/app/api/magazin/auswahl/route.ts:34`). `website.sh` schreibt stdout und stderr von `next start` nach `logs/website.log` (`web/deploy/website.sh:190`). Die Next-Zeile „Event-Pool nicht ladbar“ bleibt ohne Uhrzeit.

**E25.** Der awk-Block liest nur `logs/website.log`, zählt je Abschnitt ab „Website wird gestartet“ und zeigt die letzten fünf Abschnitte (`diagnose.yml:48–59`). Ein Anfang ohne Startzeile heißt „vor dem ersten Start“. Die letzten drei Pool-Zeilen kommen per `grep -E` (`:60`).

**E26.** `POOL_ZWEITER_VERSUCH = true` (`daten.ts:143`). `seiteMitZweitemVersuch` nimmt den Schalter als Argument, Vorgabe ist die Konstante (`:173`). Aus liefert die erste Antwort unverändert. Die Uhrzeit in den Warnzeilen der Lader bleibt.

**E16** bleibt: nach dem endgültigen Fehler speichern `eventPoolLaden` und `fernPoolLaden` mit `POOL_FEHLER_TAKT` (`:351`, `:386`). `magazinPoolLaden` wirft weiter.

## Prüffragen

### 1. E22–E26

Der Code hält die Regeln aus Abschnitt 10. Höchstens ein zweiter Versuch je Aufruf, nur bei Zeitgrenze am Fehlerobjekt, nur die betroffene Seite, Zeilen erst nach fehlerfreier Antwort, Rückfallregel unverändert und für Spaltenfehler vorrangig, weil diese Fehler `istZeitgrenze` nicht erfüllen und deshalb nicht wiederholt werden.

### 2. Abfrage neu bauen, Closure

`PostgrestBuilder` ist `PromiseLike`. `then` startet bei jedem Aufruf ein neues `executeWithRetry` und merkt sich die Antwort nicht (`PostgrestBuilder.ts:254–290`). Ein zweites `await` auf demselben Builder würde erneut laden, wäre aber an denselben, schon veränderten Builder gebunden. Der Code baut die Kette deshalb in `seitenAbfrage` bei jedem Versuch neu (`daten.ts:211–223`) und wartet in `seiteMitZweitemVersuch` zweimal auf einen neuen Rückgabewert (`:175`, `:180`).

`spalten` und `von` sind `const` der aktuellen Schleifenrunde (`:209–210`). Der zweite Versuch derselben Runde sieht dieselbe Variante und dieselbe Seite. Die Rückfallregel setzt `variante += 1` und `seite -= 1` und verlässt die Runde mit `continue` (`:227–229`). Die nächste Runde legt eine neue Closure mit der nächsten Variante und derselben Seite an. Eine alte Closure bleibt nicht stehen. `fern`, `heute` und `bis` ändern sich innerhalb eines Aufrufs nicht.

### 3. `"use cache"`, `setTimeout`, `new Date()`

`eventPoolLaden` und `fernPoolLaden` tragen `"use cache"` (`:335`, `:373`) und lasen schon bisher `new Date()` für `heute` und `jetzt` (`:340–341`, `:377–378`). `cacheComponents` ist an (`web/next.config.ts:15`). Next 16.4.6 bricht eine Cache-Füllung nach `useCacheTimeout` ab; der Wert ist 90 % von `staticPageGenerationTimeout` (`use-cache-wrapper.js:587–590`, `config.js:1113–1114`), also 54 s bei der Vorgabe 60 s. Eine Pause von 1 s liegt darunter. `setTimeout` ist keine Laufzeitquelle wie `cookies()` oder `connection()`.

`logZeit` ruft `new Date()` nur beim Schreiben der Warnung (`:159–160`, `:178`, `:181`, `:348`, `:385`). Der Rückgabewert der Lader enthält `heute`, `jetzt`, die Events, `quelle` und `fehler`, nicht die Log-Uhrzeit (`:345`, `:353`, `:382`, `:387`). Die Uhrzeit landet nicht im gespeicherten Pool. Beim Vorrendern ohne Zeitüberschreitung läuft weder die Pause noch `logZeit`.

### 4. `logZeit`

`toLocaleString("sv-SE", { timeZone: "Europe/Berlin", hour12: false })` lieferte auf Node 22.23.5 durchgehend `JJJJ-MM-TT HH:MM:SS`: `2026-12-29 14:24:05`, Mitternacht `2026-12-30 00:00:00` und `2027-07-02 00:00:00`, Sommerzeit-Beginn `2027-03-28 01:59:59` → `03:00:00`, Ende `2027-10-31 02:59:59` → `02:00:00`. Der Test prüft Winterzeit und Sommermitternacht (`pool-zweiter-versuch.test.ts:97–100`). Die Startzeile von `website.sh` nutzt `date "+%F %T"` (`website.sh:189`), dasselbe Format.

### 5. `diagnose.yml`

Das awk-Programm nutzt `function`, `printf`, `BEGIN`/`END`, `NR`, `$1`/`$2`, `next` und Regex. Das ist POSIX. `--posix` zählte das Beispiel-Log richtig: Abschnitt vor dem ersten Start mit einer alten Fehlerzeile, erster Start mit Event-Pool-Timeout, einem Erfolg und einem Fernpool-Fehler, zweiter Start mit Magazin-Timeout, Magazin-Erfolg, einer Magazin-Auswahl-Zeile und einer Event-Fehlerzeile. Die Startzeile selbst wird nicht mitgezählt (`next`).

Im YAML-Block `script: |` steht das Programm in einfachen Anführungszeichen. `$1` und `$2` bleiben für die lokale Shell der Action erhalten und werden erst auf dem Server von awk gelesen. `%` in `printf` ist kein GitHub-Ausdruck. Der Block schreibt nichts. `2>/dev/null | tail -5 || true` lässt die Diagnose weiterlaufen, wenn das Log fehlt.

### 6. Tests

`pool-zweiter-versuch.test.ts` deckt Schritt 1: Seite 1 mit zweitem Versuch, Pool aus Supabase, normaler Takt, zwei Abrufe derselben Seite (`:104–116`); zweimal Zeitgrenze, Beispieldaten, `POOL_FEHLER_TAKT`, genau zwei Abrufe (`:127–135`); Seite 2 ohne erneutes Laden von Seite 1, 2.019 Events, keine doppelten IDs (`:138–151`, AZ4); Seite 1 geheilt, Seite 3 ohne dritten Abruf (`:154–165`, AZ1); anderer Fehler ohne zweiten Versuch (`:168–174`); fehlende Spalte mit Rückfall und ohne zweiten Versuch (`:177–188`); Erkennung allein über `code: "57014"` (`:119–124`, AZ4); Fernpool und Magazin-Pool mit eigenem Namen, Fernpool leer mit kurzem Takt, Magazin wirft (`:193–221`); Warnzeilen mit Uhrzeit und Ladername; Schalter aus an der Hilfsfunktion (`:225–230`, AZ5). Die Pause wird an der Hilfsfunktion auf die Millisekunde geprüft (`:240–253`).

Die gefälschte Uhr steht in `beforeEach` auf `2026-12-29T13:24:05Z` (`:68–70`). Nach 1 s zeigt die Erfolgszeile `14:24:06`. `mitUhr` startet den Lader, lässt 3 s ablaufen und wertet die Ablehnung erst danach aus (`:59–64`). Die Antwortfolge kommt aus `antworten.shift()`; ein fehlender Eintrag wirft (`:49–53`). `pool-fehler-takt.test.ts` wartet bei der Zeitgrenze ebenfalls mit gefälschter Uhr (`:16–24`, `:56`, `:79`). Die beiden Läufe waren grün, die Pause hat die Suite nicht um echte Sekunden verlängert.

### 7. Sonst

Kommentare und Logzeilen sind deutsch. Fehler der Lader bleiben gefangen wie bisher; der Magazin-Pool wirft weiter. `vergangeneWochenendEvents` hat weiter keinen zweiten Versuch (`daten.ts:259–268`), wie „bewusst nicht“ (AZ6). Die Spalten-Warnung `Neue Spalte fehlt …` (`:226`) trägt keine Uhrzeit; E24 verlangt sie für diese Zeile nicht.

## Befunde

Keine.

## Nicht als Befund

- Fernpool und Magazin-Pool wiederholen nicht jeden Fall von Seite 2 und der Rückfallregel. Die Schleife ist dieselbe; die Tests halten Name, Leer-Ergebnis und Werfen fest.
- Die Rückfallregel auf einer späteren Seite mit `seite -= 1` hat keinen eigenen Test. Die neue Closure entsteht je Runde neu; der gelesene Ablauf trägt Variante und Seite richtig.
- `diagnose.yml` zeigt die letzten fünf Start-Abschnitte. E25 verlangt die Zählung je Abschnitt, nicht die Ausgabe aller Abschnitte seit der Log-Drehung.
- Ob der Server dieselbe ICU-Fassung wie das lokale Node 22.23.5 hat, habe ich nicht auf dem Server gelesen. Das Format hing in der lokalen Probe nicht an der Zeitzone des Prozesses, sondern an `Europe/Berlin`.

pushfähig: ja
