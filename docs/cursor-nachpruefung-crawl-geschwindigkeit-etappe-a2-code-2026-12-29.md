# Cursor-Nachprüfung: Code Etappe A2 nach AC1–AC3 (29.12.2026)

Grundlage: Bericht `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a2-code-2026-12-29.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Historie „29.12.2026 – Cursor-Code-Prüfung Etappe A2“ und Anhang Y. Geprüft: `git diff 153bf4f` an `web/cache-speicher.cjs` (`regelFuer`, `eintragLoeschen`) und `web/tests/cache-speicher-aufraeumen.test.ts`. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `568d89d`. Der Hauptcheckout `C:\Claude_DDD` steht auf `claude/highlights`. Code und Plan unverändert. Nicht committet.

Maßstab wie bei der Code-Prüfung: **pushfähig: ja** nur ohne offenen Befund hoch oder mittel.

## Läufe

| Lauf | Ergebnis |
|---|---|
| `npx vitest run tests/cache-speicher-aufraeumen.test.ts` | 16 Tests, grün |
| `npm test` in `web/` | 112 Dateien, 1.450 Tests, grün |
| `npx eslint cache-speicher.cjs tests/cache-speicher-aufraeumen.test.ts` | ohne Befund |

Deploy und Trockenlauf sind seit `153bf4f` unverändert und in dieser Nachprüfung nicht wiederholt.

## Stand der Befunde

### AC1 · erledigt · Prüfung und Löschen der `.html` ohne Unterbrechung

**Fundstelle:** `web/cache-speicher.cjs` Z. 169–197, `eintragLoeschen`; Test `web/tests/cache-speicher-aufraeumen.test.ts` Z. 204–215.

Die Größen von `.meta`, `.rsc` und `.segments` werden vor der letzten Prüfung gemessen. Danach folgen `statSync`, der Vergleich der Datei-Zeit und `unlinkSync` der `.html` nacheinander, ohne `await`. Zwischen diesen Aufrufen läuft kein anderer JavaScript-Code dieses Prozesses. Schreibt eine Erneuerung die Seite während der Größenmessung neu, sieht `statSync` die neue Datei-Zeit, und der Eintrag bleibt. Das schließt die Lücke aus AC1: Dort lag zwischen der zweiten Prüfung und `unlink` noch die asynchrone Größenmessung.

Der neue Test „AC1: Erneuerung während der Größenmessung“ setzt die Datei-Zeit der `.html` neu, sobald `readdir` den Ordner `.segments` liest, also mitten in der Größenmessung und vor dem letzten `statSync`. Erwartet werden `geloescht: 0`, `bleiben: 1`, alle vier Dateien und ein Treffer von `get()`. Der Test trifft den gemeldeten Fall. Die Lücke zwischen `statSync` und `unlinkSync` kann ein Test im selben Prozess nicht betreten, weil dort kein weiterer JavaScript-Code läuft.

**Verbleibendes Fenster.** Die Ereignisschleife steht zwischen `statSync` und `unlinkSync`. Der Thread-Pool von libuv kann eine schon laufende Dateioperation in diesem Augenblick trotzdem abschließen: `fs.promises.writeFile` und `fs.promises.rename` enden dort, nicht erst wenn ihr Rückruf auf der Ereignisschleife läuft. Next schreibt die `.html` einer Laufzeit-Seite über `MultiFileWriter` mit `writeFile` (`file-system-cache.js` Z. 421–448, `node-fs-methods.js` Z. 22), ohne Umbenennen. `promoteSeed` veröffentlicht die `.html` zuletzt mit `writeFileAtomic` (`node-fs-methods.js` Z. 23–35: temporäre Datei, dann `link`). Der eigene Speicher ersetzt `.rsc` per Umbenennen, und das geschieht vor `super.set`. Die Historie und der Kommentar in Z. 173–175 nennen deshalb nur das Umbenennen; das Fenster gilt ebenso für ein `writeFile` oder `link`, das genau dann fertig wird.

Folgenlos für die Auslieferung bleibt das Fenster. Schließt die Erneuerung die neue `.html` zwischen `statSync` und `unlinkSync` ab, löscht `unlinkSync` diese neue Datei. Danach fehlt die `.html`, `existsSync` ist falsch, und der Lauf entfernt auch `.meta`, `.rsc` und `.segments`. `get()` liest zuerst die `.html` und gibt bei einem Lesefehler `null` zurück (`file-system-cache.js` Z. 168–227 und Z. 268–272). Der nächste Abruf erzeugt den Eintrag neu. Eine halbe oder falsche Seite kommt so nicht von der Platte. Der Kommentar sagt, dem neuen Eintrag fehle die `.html`; tatsächlich ist danach der ganze Eintrag weg. Der Ausgang ist derselbe: der nächste Abruf stellt ihn her. Schließt die Erneuerung die neue `.html` erst nach `unlinkSync` und vor `existsSync` ab, bleiben die Bei-Dateien stehen. Das deckt der angepasste Test „neue `.html` zwischen Löschen und Rest“. Schreibt die Erneuerung erst nach dieser zweiten Prüfung, gilt das in E19 benannte Restfenster weiter: dem neuen Eintrag kann eine Bei-Datei fehlen, `get()` liefert keinen Eintrag, der nächste Abruf heilt ihn.

Enger als diese zwei Systemaufrufe wird ein Lauf ohne Dateisperre nicht. Das breite Fenster aus AC1 ist zu.

### AC2 · erledigt · `noindex` vor R3 und R2

**Fundstelle:** `web/cache-speicher.cjs` Z. 160–167, `regelFuer`; Test Z. 217–221.

`regelFuer` prüft `noindex` zuerst, sobald die letzte Erneuerung mehr als 15 Minuten zurückliegt, und erst danach R3 und R2. Eine ungeschützte `noindex`-Seite von 8 oder 20 Tagen zählt als `noindex`. Der Test legt beide Alter an und erwartet `noindex: 2`, `nichtErneuert: 0`, `abgelaufen: 0`.

Die Laufzeit bleibt vertretbar. Jeder ungeschützte Eintrag älter als 15 Minuten liest die ersten 8 KB, auch Seiten über 7 oder 14 Tagen, die vorher ohne dieses Lesen gelöscht wurden. Das Lesen ist asynchron, 8 KB groß, und fällt nur für Seiten an, die der Lauf ohnehin `stat` und die Regelprüfung unterzieht. Geschützte Einträge und Seiten unter 15 Minuten lesen weiter nicht. Nach dem ersten Lauf auf dem gewachsenen Bestand sind die meisten Löschkandidaten die in sechs Stunden abgerufenen `noindex`-Seiten; die zusätzlichen 8 KB je älterer Seite alle sechs Stunden ändern die Last des Laufs nicht spürbar. Der Lauf gibt nach jedem Eintrag die Ereignisschleife frei und pausiert alle 200 Einträge.

### AC3 · erledigt · Zeitgeber-Test prüft `unref` und den 6-Stunden-Takt

**Fundstelle:** `web/tests/cache-speicher-aufraeumen.test.ts` Z. 261–290; `web/cache-speicher.cjs` Z. 253–262.

Der Test erzeugt im Build keinen 15-Minuten-Timer. Im Website-Prozess entsteht genau einer, auch bei einem zweiten Speicher im selben Prozess, und `hasRef()` dieses Timers ist falsch. Der Test löst den ersten Rückruf aus, findet danach `setInterval` mit 6 Stunden und prüft dort ebenfalls `hasRef() === false`. Er wartet auf die Logzeile des ersten Laufs und räumt den Takt mit `clearInterval` ab. Damit sind `unref` beider Zeitgeber und der 6-Stunden-Takt geprüft. Der Test wartet die 15 Minuten nicht ab; er ruft den Rückruf selbst auf. Das reicht, weil der Rückruf den Lauf startet und den Takt setzt.

## Neue Fehler durch die Änderung

`unlinkSync` wirft synchron. Der Aufruf liegt im `try` je Eintrag in `aufraeumen` (Z. 213–233). Ein Fehler wird zur Warnung, der Lauf geht weiter. Der Test „Fehler beim Löschen“ wirft jetzt beim ersten `unlinkSync` und erwartet `geloescht: 1`, `fehler: 1` und eine Warnung.

Schlägt `statSync` fehl, gibt `eintragLoeschen` `null` zurück, und der Eintrag zählt als `bleiben`. Dasselbe galt vorher für das fehlgeschlagene `stat`. Ist die Datei-Zeit inzwischen anders, bleibt der Eintrag ebenfalls. Wird die `.html` gelöscht und erscheint danach eine neue, liefert die Funktion `null`, die Bei-Dateien bleiben, und der Eintrag zählt als `bleiben`. Die Bytezahl der `.html` kommt aus dem letzten `statSync` und geht nur in die Summe ein, wenn der Eintrag wirklich gelöscht wurde. Die Logzeile ist unverändert und entsteht weiter einmal je Lauf. Die Zählung der drei Regeln folgt der neuen Reihenfolge in `regelFuer`.

`statSync`, `unlinkSync` und `existsSync` halten die Ereignisschleife kurz an. Das betrifft einen Eintrag, danach gibt der Lauf sie wieder frei. E19 verlangt die Prüfung unmittelbar vor dem Löschen; die synchronen Aufrufe setzen genau das um.

## Neue Befunde

Keine.

## Nicht als Befund

- Historie und Kommentar nennen als Restfenster nur ein Umbenennen im Thread-Pool. Next schreibt die `.html` einer Laufzeit-Seite mit `writeFile`. Das Fenster und die Folge bleiben dieselben: Was in diesem Augenblick fertig wird, kann `unlinkSync` mitnehmen; ohne vollständigen Eintrag liefert `get()` `null`, der nächste Abruf erzeugt die Seite neu.
- Der Kommentar sagt, dem neuen Eintrag fehle dann die `.html`. Weil die `.html` danach fehlt, löscht der Lauf auch die Bei-Dateien. Für die Auslieferung ändert das nichts.

## Urteil

AC1, AC2 und AC3 sind erledigt. Die Änderung bringt keinen neuen Fehler von Rang hoch oder mittel.

pushfähig: ja
