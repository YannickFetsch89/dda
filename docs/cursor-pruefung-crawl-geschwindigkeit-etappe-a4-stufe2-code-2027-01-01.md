# Cursor-Prüfung: Code Etappe A4 Stufe 2, Pool-Abfrage geteilt (01.01.2027)

Geprüft am 01.01.2027, nur gelesen. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, HEAD `6af99ec`. `git diff HEAD~1 -- web/` vergleicht gegen den Plan-Commit `a459220`. `.github/workflows/diagnose.yml` ist in diesem Commit unverändert.

Grundlage: `CLAUDE.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 12 (E30–E36, Schritte, Abnahme) und Historie ab „01.01.2027 – Prüfskript mit Echt-Test ausgeführt“, `web/lib/daten.ts`, `web/lib/spielstaetten-daten.ts`, die fünf genannten Testdateien und `diagnose.yml`.

Kein Code und kein Plan geändert, nichts committet. `next build` und den Live-Vergleich habe ich nicht erneut ausgeführt; die Angabe der bauenden Sitzung (Build 205 Seiten, ODER und geteilt 2.976 Zeilen in derselben Reihenfolge) bleibt deren Stand. vitest, `tsc` und ESLint der geänderten Dateien habe ich selbst laufen lassen.

## Läufe

| Lauf | Ergebnis |
|---|---|
| `npx vitest run` | 116 Dateien, 1.534 Tests, grün |
| `npx vitest run` der fünf genannten Testdateien | 118 Tests, grün |
| `npx tsc --noEmit` | ohne Fehler |
| `npx eslint` der sieben geänderten Web-Dateien | ohne Befund |

## Prüffragen

### 1. E30–E34 im Code

`POOL_GETEILT = true` steht in `web/lib/daten.ts:154`. `ausSupabaseLaden` nimmt ohne `fern` und mit dem Schalter die Teile `laufend`, dann `kommend` (`:232`). L filtert `abgelehnt = false`, `datum < heute`, `datum_bis >= heute` (`:249`). K filtert `abgelehnt = false`, `datum >= heute`, `datum <= bis` (`:251`). Beide sortieren `datum, id` (`:254–255`). `heute` und `bis` kommen weiter aus dem Aufruf und `poolGrenzen` (`:231`), auch für den Magazin-Pool (`:434`). Der Versatz beginnt in jedem Teil bei 0, weil `seite` je Teil neu bei 0 startet (`:239–241`). Die Seitennummer `nummer` zählt über beide Teile; `seiteMitZweitemVersuch` schreibt `Seite ${seite + 1}` (`:189`, `:258`).

Das Budget `{ frei: true }` liegt außerhalb der Teileschleife (`:237`). Ein zweiter Versuch gilt für den ganzen Aufruf. `variante` bleibt über L und K erhalten (`:235`, `:240`). Spalten-Rückfall setzt `seite -= 1` und erhöht `nummer` nicht (`:259–263`); der zweite Versuch liegt in `seiteMitZweitemVersuch` und zählt ebenfalls nicht als weitere Seite. Geteilt gilt `MAX_SEITEN + 1` = 21, sonst 20 (`:156`, `:233`). Der Fernpool nimmt den Teil `fern` mit `datum >= heute`, `kategorie` nicht leer und `datum <= bis` (`:232`, `:247`), höchstens 20 Seiten. Schalter aus nimmt den Teil `alle` mit dem bisherigen ODER und `datum <= bis` (`:252`).

`kommendeZaehlen` teilt L′ (`datum < heute`, `datum_bis >= heute`, `ort_id` gesetzt) und K′ (`datum >= heute`, ohne Obergrenze), sortiert beide nach `datum, id`, beginnt den Versatz je Teil bei 0 und bricht nach 50 Seiten über beide Teile ab (`web/lib/spielstaetten-daten.ts:294–308`). Schalter aus bleibt die ODER-Abfrage nach `id` (`:302`). `kommendeJeOrt` ruft diese Zählung (`:324`). `programmLaden` (`:208`), `reihen.ts` (`:48`) und `vergangeneWochenendEvents` (`web/lib/daten.ts:300`) behalten das ODER (E33).

### 2. Fehlerwege und Log-Wortlaut

`eventPoolLaden` fängt weiter jeden Fehler aus `ausSupabaseLaden`, schreibt `Events konnten nicht geladen werden, nutze Beispieldaten` und setzt bei eingerichtetem Client den kurzen Takt (`web/lib/daten.ts:382–388`). `fernPoolLaden` bleibt leer mit kurzem Takt (`:420–423`). `magazinPoolLaden` fängt nichts und wirft (`:433–435`). `kommendeJeOrt` fängt den Wurf aus `kommendeZaehlen`, schreibt `Zählung kommender Events je Ort fehlgeschlagen`, setzt `cacheLife(KURZ)` und gibt eine leere Zählung mit `fehler: true` zurück (`web/lib/spielstaetten-daten.ts:323–328`). Ein Fehler in K verwirft die schon gezählten L-Zeilen, wie früher ein Fehler auf einer späteren ODER-Seite die bisherige Zählung verwarf.

Die Zeilen für `diagnose.yml` sind unverändert: `<Name>: Zeitüberschreitung bei Seite n` (`web/lib/daten.ts:189`), `zweiter Versuch erfolgreich` (`:192`), `Events konnten nicht geladen` (`:384`). Die Diagnose zählt dieselben Muster (`.github/workflows/diagnose.yml:52–56`).

### 3. Tests zu Schritt 2 und die alten Attrappen

`pool-teilung.test.ts` vergleicht geteilt und ODER an einem Bestand mit Vergangenheit, laufenden Events über zwei Seiten, kommenden über drei Seiten, abgelehnten, späten und leerem `datum_bis` (`:82–108`, `:126–143`). Dieselbe Liste, dieselbe Reihenfolge, keine Doppelten. Die erste K-Seite hat Versatz 0 (`:145–153`). L leer, Magazin-Obergrenze in K, Schalter aus, Fernpool ungeteilt, 21 und 20 Seiten sind geprüft (`:156–197`). `kommendeZaehlen` zählt geteilt und mit ODER gleich, einschließlich der Termine hinter dem 60-Tage-Fenster; Versatz je Teil ab 0, Sortierung `datum, id`, Schalter aus nach `id`, 50 Seiten, Fehler wirft (`:204–238`).

`pool-zweiter-versuch.test.ts` prüft den zweiten Versuch auf der ersten L-Seite, den Wortlaut mit Uhrzeit (`:113–125`), die fortlaufende Seitennummer (L = Seite 1, die zweite K-Seite heißt Seite 3, `:147–162`), das gemeinsame Budget über L und K (`:165–177`), den Spalten-Rückfall in L mit derselben Spaltenliste in K (`:189–202`), den Fernpool ungeteilt und das Werfen des Magazin-Pools (`:233–236`). Die zusätzlichen `L_LEER`-Antworten halten die alte Fallfolge fest; die Prüfungen sind nicht schwächer.

`magazin.test.ts` verlangt jetzt die Filter von L und von K statt des ODER und weiter die Obergrenze `von + 60` (`:366–370`). Die Attrappe liefert für L nichts, weil die beiden Beispielzeilen in K liegen (`:44–46`); Länge und Bündelung bleiben geprüft (`:372–373`). Der Fehler wirft weiter (`:375`). `seiten-speicher.test.ts` wendet zusätzlich `datum < heute` und `datum >= heute` an (`:35–37`), damit L und K den laufenden und den kommenden Termin trennen (`:169–171`). `pool-fehler-takt.test.ts` kennt `lt` (`:33`), damit die Kette nicht abbricht; der Takt nach Erfolg und nach Fehler bleibt geprüft. Der Erfolgsfall liefert leere Seiten, L und K verdoppeln deshalb nichts.

### 4. Sonst

Kommentare sind deutsch. `ausSupabaseLaden` und `kommendeZaehlen` sind für die Tests exportiert. `spielstaetten-daten.ts` liest `POOL_GETEILT` aus `daten.ts` (`:8`); `daten.ts` importiert die Ortsdaten nicht. `tsc` und ESLint der geänderten Dateien sind sauber. E33 bleibt unangetastet. Kein Widerspruch zu `CLAUDE.md`.

## Befunde

Keine.

## Nicht als Befund

- Schritt 2 nennt den Spalten-Rückfall in L und in K. Der Test löst ihn auf der ersten L-Seite aus und prüft, dass K dieselbe Spaltenliste nimmt. Ein Rückfall, der erst in K beginnt, läuft in derselben Schleife mit derselben `variante` (`web/lib/daten.ts:235–263`).
- Dass Rückfall und zweiter Versuch nicht zur Obergrenze 21 zählen, hat keinen eigenen Test. `nummer` steigt erst nach einer erfolgreichen Seite (`:266`); Rückfall setzt `seite` zurück, der zweite Versuch liegt in `seiteMitZweitemVersuch`.
- Der kurze Cache von `kommendeJeOrt` nach einem Fehler ist nicht eigens aufgerufen. `kommendeZaehlen` wirft im Test; der `catch` in `kommendeJeOrt` ist derselbe wie vor der Teilung (`web/lib/spielstaetten-daten.ts:325–328`).
- Die Attrappe in `seiten-speicher.test.ts` prüft `datum_bis >= heute` für L weiter über das alte ODER, nicht über den neuen `gte`-Aufruf (`:26`, `:34`). Für den kleinen Bestand dieses Tests reicht das; `pool-teilung.test.ts` prüft die Filter von L genau (`:151`).
- `kommendeJeOrt` holt bei leerem L′ trotzdem die eine leere Seite und danach K′. Das entspricht dem Pool (eine L-Anfrage, dann K) und bleibt unter der bisherigen Last des ODER-Scans.
- Die Obergrenze 21 bzw. 50 mit `immerVoll` füllt nur Teil L, weil jede Seite 1.000 Zeilen liefert (`web/tests/pool-teilung.test.ts:60`, `:188–197`, `:232–235`). Die gemeinsame Zählung über beide Teile prüft derselbe Zähler `nummer` bzw. `seiten`; der Versatztest läuft L und K nacheinander (`:145–149`).

## Urteil

Der Code setzt E30–E34 um: Filter je Teil, L vor K, Versatz je Teil ab 0, fortlaufende Seitennummer, ein Budget, Spalten-Rückfall über beide Teile, 21 bzw. 20 Seiten, Fernpool unverändert, `kommendeJeOrt` mit `datum, id` und 50 Seiten, Schalter aus als alter Weg. Fehlerwege und der Log-Wortlaut für die Diagnose bleiben. Die Tests decken Schritt 2; die angepassten Attrappen schwächen keine Prüfung ab. vitest, `tsc` und ESLint der geänderten Dateien sind grün.

pushfähig: ja
