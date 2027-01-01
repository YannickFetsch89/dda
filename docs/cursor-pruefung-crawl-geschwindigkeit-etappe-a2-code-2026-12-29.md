# Cursor-Prüfung: Code Etappe A2 (Aufräumen des Seiten-Speichers)

Geprüft am 29.12.2026, nur gelesen. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `153bf4f`. Umsetzung in `d9a3255`. Der Hauptcheckout `C:\Claude_DDD` steht auf `claude/highlights`.

Grundlage: `CLAUDE.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 9 (E17–E21, Abnahme) und Historie ab „29.12.2026 – Cursor-Nachprüfung Etappe A2“. Geprüft: `web/cache-speicher.cjs`, `web/tests/cache-speicher-aufraeumen.test.ts`, `.github/workflows/deploy.yml`, `web/deploy/deploy-trockenlauf.sh`. Next 16.4.6: `file-system-cache.js`, `incremental-cache/index.js`, `build/index.js` Z. 1232–1233, `route-cache-key.js`.

Kein Code und kein Plan geändert, nichts committet, nichts gepusht. Maßstab: „pushfähig: ja“ nur ohne offenen Befund hoch oder mittel.

## Läufe

| Lauf | Ergebnis |
|---|---|
| `npx vitest run tests/cache-speicher-aufraeumen.test.ts` | 14 Tests, grün |
| `npx vitest run tests/cache-speicher.test.ts tests/cache-speicher-aufraeumen.test.ts` | 28 Tests, grün |
| `npx eslint cache-speicher.cjs tests/cache-speicher-aufraeumen.test.ts` | ohne Befund |
| `bash web/deploy/deploy-trockenlauf.sh` (Git Bash, dash) | Fälle A–N grün, darunter M und N |

`npm run build` und ein erneuter `next start` liefen in dieser Prüfung nicht. Der vorhandene Ordner `web/.next` der lokalen Probe blieb unverändert.

## Abgleich mit E17–E21

**E17.** `aufraeumenPlanen` startet nur, wenn `AUFRAEUMEN_AKTIV` an ist, `NEXT_PHASE` nicht `phase-production-build`, der Prozess nicht `dev`, `flushToDisk` nicht aus, `serverDistDir` gesetzt und `BUILD_ID` vorhanden. Next setzt `NEXT_PHASE` in `build/index.js` Z. 1232 vor `createStaticWorker` Z. 1233. Der Zeitgeber läuft einmal je Prozess (`geplant`), der erste Lauf nach 15 Minuten, danach alle 6 Stunden, beide Timer mit `unref`. `laeuft` verhindert zwei gleichzeitige Läufe. Der Lauf geht nur durch `<serverDistDir>/route-cache`. Next legt Laufzeit-Seiten unter `server/route-cache/APP_PAGE/<Hash>/$/<Pfad>` ab (`getFilePath`, Schlüssel aus `getRouteCacheKey`).

**E18.** Geschützt ist jeder Eintrag, zu dessen Pfad nach `/$/` die Datei `server/app/<Pfad>.html` existiert. R1 liest die ersten 8 KB und sucht `name="robots" content="noindex`, und nur wenn die `.html` älter als 15 Minuten ist. R2 greift nach mehr als 7 Tagen, R3 nach mehr als 14 Tagen; R3 wird vor R2 gezählt. Tag-Datei, `BUILD_ID` und `server/app` liegen außerhalb des Laufs.

**E19.** Vor dem Löschen prüft `eintragLoeschen` die `.html` erneut. Die `.html` wird zuerst gelöscht. Danach prüft der Code, ob eine neue `.html` da ist, und lässt `.meta`, `.rsc` und `.segments` dann stehen. Fehlt nach einem Teillöschen die `.html`, `.meta` oder `.rsc`, fängt `get()` den Lesefehler und gibt `null` zurück (`file-system-cache.js` Z. 168–227 und Z. 268–272). Fehlt die `.html` einer vorgerenderten Seite, liest Next den Build-Stand und schreibt ihn mit `routeCacheLastModified` zurück (`promoteSeed`, Z. 330–377). Deshalb müssen diese Einträge stehen bleiben. Leere Ordner bleiben. Ein Fehler je Eintrag wird zur Warnung, der Lauf geht weiter.

**Pfadbildung.** Der Ordner `$` beginnt den Seitenpfad. Unterordner werden mit `path.join` angehängt. Auf Windows entsteht `event\musik\x.html`, und `path.win32.join(server, "app", pfad)` findet `server\app\event\musik\x.html`. Auf Linux bleibt `/`. Ordner mit Endung `.segments` werden übersprungen; Next nennt sie `<Seite>.segments` (`RSC_SEGMENTS_DIR_SUFFIX`). Die Tests legen echte Einträge über Next an, auch unter `event/musik/…`, und liefen auf Windows grün.

**E20.** Das Löschen steht nur im Erfolgszweig nach `Website antwortet (Ordner $ZIEL)` und vor der Kartenprüfung. `$AKTIV` muss `.next-a` oder `.next-b` sein, ungleich `$ZIEL`, und `route-cache` muss existieren. `du` und ein fehlgeschlagenes `rm` brechen den Deploy unter `set -e` nicht ab. Der Rückfall-Zweig löscht nichts. `website.sh` ist unverändert. Der Trockenlauf schneidet denselben Block aus `deploy.yml`. Fall M: nach Erfolg ist `route-cache` des vorher aktiven Ordners weg, `BUILD_ID`, `server/app` und die Tag-Datei bleiben. Fall N: im Rückfall bleibt die gespeicherte Seite.

**Freier Platz.** Die Diagnosezeile versucht `df -Ph .`, dann `df -Ph "$HOME"`, dann `stat -f`. Jeder Schritt hat `||`, der letzte schreibt „nicht ermittelbar“. Die Zeile steht vor `set -e`.

**E21.** Je Lauf eine Logzeile mit gelöschten Einträgen, den drei Regeln, freigegebenen MB, bleibenden Einträgen und geschützten Einträgen. Die Historie nennt die Abweichung: die Größe der bleibenden Einträge fehlt. E21 formuliert die Zeile als Beispiel. Schalter `AUFRAEUMEN_AKTIV`, Rückweg `false` plus Deploy.

**Turbopack.** Jedes neue `path.join` und jeder neue Dateizugriff in `cache-speicher.cjs` trägt `/*turbopackIgnore: true*/`. Das ältere `path.join` der Tag-Datei in Z. 293 gehört nicht zu diesem Schritt.

**Belastung.** Verzeichnis, Stat, Lesen und Löschen laufen über `fs.promises`. Nach jedem Eintrag folgt `setImmediate`, alle 200 Einträge eine Pause von 50 ms. `aufraeumen` fängt Fehler des Laufs und schreibt die Logzeile danach. Der Zeitgeber hängt kein zusätzliches `.catch` an; die Funktion selbst beendet den Lauf ohne Ablehnung. `existsSync` für den Schutz und für die zweite `.html`-Prüfung ist synchron, bleibt aber ein kurzer Aufruf je Eintrag und gibt danach die Ereignisschleife frei.

## Lokale Probe in der Historie

Im Worktree liegt `web/.next` mit `BUILD_ID` vom 29.12.2026, 11:45, und der Tag-Datei. Unter `route-cache` liegen genau fünf `.html`:

- `impressum` und das Event `raus-ins-museum-rein-in-deine-sammlung-k20-…` haben eine Datei unter `server/app` (die zwei geschützten Einträge der Historie);
- zwei weitere Laufzeit-Events ohne Build-Datei;
- das Event `butterzart-vino-tinto-friends-2026-10-31` mit `noindex` in den ersten 8 KB.

Das sind die fünf Seiten der Historie: Startmenge, zwei Laufzeit-Seiten, ein vergangenes Event, `/impressum`. Alle fünf `.html` tragen dieselbe Minute, 29.12.2026 12:03. Das passt zu einem Neustart, nach dem die zuvor gelöschten Seiten neu gespeichert wurden. Ein Bau-Log oder Website-Log mit der Zeile „Seiten-Speicher aufgeräumt“ und dem Zeitpunkt 15 Minuten nach dem Start liegt nicht vor. Die Abrufe `MISS`/`HIT`/`STALE` nach dem Neustart sind in dieser Prüfung nicht wiederholt. Der Dateibestand widerspricht der Historie nicht; die Logzeile selbst ist hier nicht erneut gelesen.

## Befunde

### AC1 · mittel · Altersprüfung nicht unmittelbar vor dem Löschen der `.html`

**Fundstelle:** `web/cache-speicher.cjs` Z. 175–181, `eintragLoeschen`.

**Begründung:** E19 verlangt, unmittelbar vor dem Löschen der `.html` Vorhandensein und Alter erneut zu prüfen und die `.html` dann zu löschen. Das benannte Restfenster beginnt erst nach diesem Löschen. Im Code folgt auf die zweite `stat`-Prüfung zuerst die Größenmessung von `.meta`, `.rsc` und dem ganzen Ordner `.segments`. Erst danach kommt `unlink`. Schreibt eine Erneuerung die Seite in diesem Zwischenraum neu, ist die gemerkte Datei-Zeit veraltet, der Vergleich hat aber schon stattgefunden. Der Lauf löscht dann die gerade geschriebene `.html` und, weil sie danach fehlt, auch die neuen Bei-Dateien. Eine halbe Seite liefert `get()` deswegen nicht aus: Ohne vollständigen Eintrag kommt `null`, der nächste Abruf erzeugt die Seite neu. Die frische Erneuerung ist trotzdem weg, und dieses Fenster ist breiter als das in E19 benannte. Die Tests decken eine Erneuerung während der `noindex`-Prüfung und eine neue `.html` nach dem Löschen ab, nicht eine Erneuerung zwischen `stat` und `unlink`.

**Vorschlag:** Die Größe vor der letzten Prüfung messen oder nach dem Löschen. Unmittelbar vor `unlink` erneut `stat` aufrufen und nur löschen, wenn die Datei-Zeit noch die geprüfte ist. Einen Test ergänzen, der die `.html` zwischen dieser Prüfung und dem Löschen neu schreibt.

### AC2 · niedrig · `noindex`-Seiten älter als 7 Tage zählen nicht als `noindex`

**Fundstelle:** `web/cache-speicher.cjs` Z. 160–165, `regelFuer`.

**Begründung:** R3 und R2 stehen vor R1. Eine ungeschützte `noindex`-Seite, deren letzte Erneuerung mehr als 7 Tage zurückliegt, wird gelöscht, erscheint in der Logzeile aber unter „7 Tage“ oder „abgelaufen“. Nach dem ersten Lauf sind `noindex`-Seiten höchstens etwa 6 Stunden alt, die Spalte stimmt dann. Beim ersten Lauf auf dem gewachsenen Bestand zählt die Spalte `noindex` zu niedrig. Gelöscht wird die Seite trotzdem.

**Vorschlag:** Zuerst R1 prüfen, danach R3 und R2. Oder in der Logzeile vermerken, dass alte `noindex`-Seiten unter den längeren Fristen stehen.

### AC3 · niedrig · Test zum Zeitgeber prüft `unref` und den 6-Stunden-Takt nicht

**Fundstelle:** `web/tests/cache-speicher-aufraeumen.test.ts` Z. 242–260.

**Begründung:** Der Test heißt „unref, 15 Minuten“, prüft aber nur, dass im Build kein 15-Minuten-Timer entsteht und im Website-Prozess genau einer. `unref` und `setInterval` mit 6 Stunden stehen im Code (Z. 246–250), der Test würde ein fehlendes `unref` nicht sehen. E17 verlangt `unref`, damit der Timer den Prozess nicht hält.

**Vorschlag:** Im Test prüfen, dass der 15-Minuten-Timer `unref` hat, und nach dem Auslösen des ersten Laufs den 6-Stunden-Takt.

## Nicht als Befund

- Die Pfadbildung mit `$`, Unterordnern und `.segments` stimmt auf Windows und Linux.
- Ein Lauf löscht nur Dateien des jeweiligen Eintrags unter `route-cache`.
- `get()` liefert bei fehlender `.html`, `.meta` oder `.rsc` keinen Eintrag; eine halbe Seite kommt so nicht aus der Platte.
- Der Rückfall auf `server/app` bleibt für geschützte Einträge erhalten, weil diese Einträge nicht gelöscht werden.
- E20 und der Trockenlauf M/N entsprechen dem Plan.
- Die Abweichung der Logzeile von der Beispielgröße steht in der Historie und widerspricht E21 nicht, weil die Zeile dort als Beispiel steht.

pushfähig: nein
