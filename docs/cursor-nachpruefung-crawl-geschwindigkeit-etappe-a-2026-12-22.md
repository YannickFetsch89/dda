# Cursor-Nachprüfung: Crawl-Geschwindigkeit Etappe A, Befunde CA1–CA5 (23.12.2026)

Grundlage: `CLAUDE.md`, `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Schritt 2 Punkt 5 und 10, Anhang R, Historie ab „Etappe A umgesetzt“), Erstprüfung `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md`. Geprüft im Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, HEAD `90b62b2`. Diff `git diff a14558f HEAD -- web/`: 6 Dateien, 174 Einfügungen, 20 Löschungen (`cache-speicher.cjs`, Orts-Route, `seiten-verwerfen.ts`, drei Testdateien). Commit `90b62b2` ändert nur den Plan. Next.js 16.4.6. Nichts geändert außer diesem Bericht. Nicht committet, nicht gepusht.

Maßstab wie in der Erstprüfung: `pushfähig: ja` nur ohne offenen Befund der Schwere hoch oder mittel.

## Tests

| Lauf | Ergebnis |
|---|---|
| `npx vitest run tests/cache-speicher.test.ts tests/seiten-speicher.test.ts tests/admin-seiten-verwerfen.test.ts` | 3 Dateien, 70 Tests, grün |
| `fs.renameSync` auf diesem Windows-Rechner, Ziel existiert | Ziel enthält danach den neuen Inhalt, die temporäre Datei ist weg |

`tsc`, Lint und Build sind in dieser Nachprüfung nicht gelaufen. Die Historie vom 22.12. nennt 1.409 Tests, Lint und Build grün nach `ec32d44`.

## Antworten

1. **CA1.** Das Ersetzen der `.rsc` ist atomar für gleichzeitige Leser, auch unter Linux auf dem Server. `atomarSchreiben` legt die temporäre Datei im selben Ordner an und benennt sie danach um (`web/cache-speicher.cjs` Z. 33–43). Auf Linux ersetzt `rename(2)` eine vorhandene Datei in einem Schritt; ein Leser öffnet die alte oder die neue Datei ganz. Der Name enthält Prozess und Zähler, zwei Schreiber derselben Seite teilen keine temporäre Datei. Nach Erfolg und nach einem abgefangenen Fehler bleibt keine `.tmp` (Z. 40–42). Die Tests „Erneuerung“ und „atomarSchreiben“ sind grün. Ein Abbruch des Prozesses zwischen Schreiben und Umbenennen kann eine `.tmp` liegen lassen; `get()` liest nur `.html`, `.meta` und `.rsc`, diese Datei nicht. Beim ersten Schreiben liegt die vollständige `.rsc` weiter vor `super.set()` (Z. 111–119). `get()` liest zuerst `.html` (`file-system-cache.js` Z. 168). Fehlt `.html`, liefert `get()` `null` (Z. 268–272). Ein Eintrag mit `.html` hat die `.rsc` schon vollständig.
2. **CA2.** Die Historie hält Messwerte fest. Sie belegen Schritt 2 nicht (CB1).
3. **CA3–CA5.** Umgesetzt, soweit Anhang R es festlegt. Die neuen Tests prüfen die dort genannten Fälle und sind grün.
4. Durch die Code-Änderungen ist kein neuer Fehler der Schwere hoch oder mittel aufgefallen. Offen bleibt die Messung zu CA2.

## CA1 im Einzelnen

`set()` ruft `atomarSchreiben` nur, wenn `flushToDisk` und `rscNoetig` gelten, und erst danach `super.set()` (`web/cache-speicher.cjs` Z. 110–119). `rscNoetig` ist unverändert der Spiegel der Lesebedingung. Next schreibt `.html` weiter mit `writeFile` ohne Umbenennen (`multi-file-writer.js` Z. 61); das war schon vor CA1 so und ist in Anhang R festgehalten.

Bei der Erneuerung ersetzt das Umbenennen die alte `.rsc`, bevor Next `.html` und `.meta` neu schreibt. Ein Abruf in diesem Fenster kann altes HTML mit der neuen `.rsc` lesen. Das Fenster ist kürzer als das frühere Überschreiben am Zielpfad, in dem die `.rsc` gekürzt und halb geschrieben lesbar war. `readFile` einer halb geschriebenen Datei wirft nicht; genau das hat CA1 geschlossen.

Schlägt `atomarSchreiben` bei einer Erneuerung fehl, fängt `set()` den Fehler, die alte `.rsc` bleibt, und `super.set()` schreibt trotzdem das neue HTML. Leser können dann neues HTML mit der alten `.rsc` bekommen. Dieser Fang bestand schon vor dem Commit; der Commit ändert ihn nicht.

## CA3–CA5 ohne neuen Befund

- **CA3.** Speicher: Die Erneuerung ersetzt die `.rsc`, liest den neuen Inhalt und lässt keine `.tmp`; ein Schreibfehler mit ungültigem Inhalt lässt die alte Datei stehen (`tests/cache-speicher.test.ts` Z. 153–171). `'max'` übersteht den Neustart als `stale`, die Seite bleibt lesbar (Z. 173–186). Der Quelltext-Test hält das endliche Ablaufdatum des Profils „max“ fest (Z. 56–59); `config-shared.js` Z. 178–182 setzt `expire` auf 365 Tage. Next reicht `'max'` als `{ expire }` an den Handler (`revalidation-utils.js` Z. 114–124 und Z. 137). Admin: Stammdaten, freigegebener Text, Bild, `bild_fokus`, Instagram übernehmen, Club, Weihnachtsmarkt und Spielplatz prüfen je die Orts-Tags (`tests/admin-seiten-verwerfen.test.ts` Z. 247–263). Entwurf und Instagram-Verwerfen verwerfen nichts (Z. 265–271); die Route ruft `cacheLeeren` nur bei Freigabe bzw. Übernehmen (`web/app/api/admin/orte/[id]/route.ts` Z. 173 und Z. 238). Schließen mit Ziel prüft den Ziel-Slug. Seite: `eventMetaDaten` und `EventSeiteGespeichert` setzen Slug-Tag, Profil `seite` und `poolPflicht` (`page.tsx` Z. 71–81 und Z. 101–111). Jeder Aufruf von `eventPoolLaden`/`fernPoolLaden` auf der Seite steht in `poolPflicht`. `meldungen` bleibt der vereinbarte Quelltext-Test.
- **CA4.** `vorschlagFolgen` liefert `null` bei fehlender oder ungültiger Pflicht-ID: Dublette beide, Gebiet und Adresse `event`, Ortszuordnung `event` und `ort_id`, Ortsname nur eine nicht leere Liste gültiger IDs (`web/lib/admin/seiten-verwerfen.ts` Z. 85–112). `pipeline/vorschlaege.py` schreibt diese IDs. Die Route macht aus `null` den Notfall auf beide Sammel-Tags (`vorschlaege/[id]/route.ts` Z. 20–21, `vorschlaegeVerwerfen` Z. 119–123). Unit-Tests und der Routen-Test „gebiet ohne Event-ID“ sind grün.
- **CA5.** `ortSlug` liest den Slug des Ziels nach erfolgreichem Schließen bzw. Zusammenlegen (`orte/[id]/route.ts` Z. 67–73, Z. 191 und Z. 203). Lesefehler ergibt `null`, `eindeutig` übergeht ihn, die Orts-ID wird trotzdem verworfen. Die Tests für Zusammenlegen und Schließen mit Ziel erwarten `ort-slug-ziel-ort`.

## Befunde

### CB1 · mittel · Plan Schritt 2 Z. 674–675, Z. 703–704 und Z. 720–722 · Historie Z. 1709–1721

Schritt 2 verlangt für Punkt 5 einen Abruf nach mehr als einer Stunde ohne weiteren Abruf, bei weiterlaufendem Server: `HIT` oder `STALE`, TTFB wie Punkt 3. Punkt 3 der Spike-Messung lag bei 5–11 ms. Die Historie nennt für den ersten Abruf nach über einer Stunde `STALE` und 53–2.023 ms. 2.023 ms ist eine andere Zeit als die aus Punkt 3. Der Rechner war im Ruhezustand; nach dem Aufwachen scheiterte die Erneuerung an der Datenbank. Damit fehlen die Bedingung „Server läuft weiter“ und die geforderte Antwortzeit. Dass die alte Fassung danach noch ausgeliefert wurde, zeigt der Eintrag `STALE`.

Punkt 10 verlangt den Kopf genau mit `stale-while-revalidate=1209000` und einen weiter grünen Build mit `'navigation'`. Die Historie nennt den Kopf `s-maxage=600, stale-while-revalidate=1209000` und `HIT` nach 11 ms. Den Build nach dem erzwungenen Guide-Zahlen-Fehler nennt sie nicht. Der Build-Satz weiter oben in derselben Historienzeile steht vor der Messung und gehört zu `ec32d44`. Die Schlusszeile „Punkte 2–11 erfüllt oder entschieden“ trägt deshalb noch nicht. CA2 bleibt offen.

Vorschlag: Punkt 5 bei durchlaufendem `next start` wiederholen, ohne Ruhezustand und ohne weiteren Abruf dazwischen, und je Seite Cache-Zustand, Kopf und TTFB festhalten. Punkt 10 um den Build mit `'navigation'` ergänzen. Beides in die Historie schreiben. Erst dann E2 und E4 als bestätigt führen.

## Gesamturteil

CA1, CA3, CA4 und CA5 sind im Code und in den Tests eingearbeitet. Das Umbenennen der `.rsc` ersetzt die Datei auf dem Linux-Server in einem Schritt, der erste Eintrag bleibt vollständig, bevor `.html` existiert. CA2 ist mit den festgehaltenen Werten nicht belegt: Punkt 5 verfehlt die Antwortzeit aus Schritt 2 und die Bedingung des weiterlaufenden Servers, bei Punkt 10 fehlt der Build-Nachweis.

pushfähig: nein
