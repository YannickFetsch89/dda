# Plan: Deploy ohne Fehlerlücke (Bauen neben der laufenden Website)

**Stand:** 12.12.2026 · **Status:** Entwurf, wartet auf Cursor-Prüfung und Freigabe · **Bereich:** Server/Deploy
(Hauptsitzung) · Anschluss an `docs/plan-server-ausfallsicherheit-2026-12-11.md` (Teil B, Beobachtung bei B3)

---

## 1. Anlass

Beim Deploy von Node 22 (12.12.2026, Deploy 48975779071) warf die noch laufende alte Website drei Fehler
„client reference manifest for /tag/[datum] does not exist“ und fand danach ihre Fehlerseite `500.html` nicht.
Ursache ist der Ablauf in `.github/workflows/deploy.yml` (Z. 324–326):

1. `npm ci` löscht `web/node_modules` und legt es neu an,
2. `npm run build` schreibt `web/.next` neu,
3. erst dann startet `website.sh neustart` die neue Version.

Während 1 und 2 (heute gut eine Minute) läuft die alte Website weiter und liest Dateien, die gerade gelöscht oder
ersetzt werden. Wer in dieser Zeit eine Seite aufruft, bekommt womöglich einen Fehler – Besucher, Suchmaschinen,
der Wächter. Das passiert bei **jedem** Deploy, unabhängig von Node 22.

Zweites, verwandtes Risiko: **Scheitert der Build**, bricht der Deploy zwar ab (`set -e`), aber `web/.next` ist dann
halb überschrieben, und die alte Website läuft auf einem kaputten Ordner weiter, bis jemand neu deployt.

## 2. Ziel

- Während `npm ci`/Build bleibt die laufende Website **unberührt**; Fehler gibt es nur noch in den wenigen Sekunden
  des Neustarts selbst (Prozess beenden, neuen starten – heute „Ready in ~100 ms“, Beenden bis 10 s).
- Ein gescheiterter Build lässt die laufende Website **unverändert** weiterlaufen.
- Startet die neue Version nicht, schaltet der Deploy **selbst auf den vorigen Build zurück**.
- Lokale Entwicklung (`npm run dev`, `npm run build`, Tests) bleibt wie sie ist.

Nicht Ziel: echtes Null-Ausfall-Umschalten mit zwei gleichzeitig laufenden Prozessen. Das bräuchte einen zweiten
Port und eine Umschaltung in nginx – die nginx-Konfiguration können wir auf dem verwalteten Server nicht ändern
(`web/next.config.ts`, Kommentar zu HSTS).

## 3. Entscheidungen

| Nr. | Frage | Entscheidung (Vorschlag) |
|---|---|---|
| E1 | Wohin baut der Deploy? | In **einen von zwei festen Ordnern** `web/.next-a` und `web/.next-b`, immer in den gerade **nicht** aktiven. Next erlaubt das über `distDir` in `next.config.ts`: `distDir` = Umgebungsvariable `DDA_NEXT_ORDNER`, erlaubt sind nur `.next`, `.next-a`, `.next-b`; fehlt sie oder ist sie anders → `.next` (lokal ändert sich nichts). Eigener Name statt `NEXT_DIST_DIR`, damit nichts mit Next-internen Variablen kollidiert. |
| E2 | Woher weiß die Website, welcher Ordner aktiv ist? | Datei `~/bin/next-ordner` (neben `~/bin/node-pfad`) mit genau einem der drei Namen. `website.sh` liest sie **vor jedem Start** von Next (auch in der Wächter-Schleife und nach einem Hoster-Neustart) und exportiert `DDA_NEXT_ORDNER`. Fehlt sie oder steht etwas anderes darin → `.next` (Verhalten wie heute). Der Deploy schreibt sie atomar (Hilfsdatei + `mv`). |
| E3 | Wann wird umgeschaltet? | Erst nach **erfolgreichem** Build: `next-ordner` auf den neuen Ordner setzen, dann `website.sh neustart`. Scheitert der Build, bleibt `next-ordner` unverändert, die laufende Website merkt nichts. |
| E4 | Was, wenn die neue Version nicht startet? | Die bestehende Prüfung nach dem Neustart (`curl` auf `/`, Z. 328) bekommt einen **Rückfall**: antwortet die neue Version nicht, schreibt der Deploy den vorigen Ordnernamen zurück, startet neu, prüft erneut und bricht dann mit Fehler ab (GitHub-Mail wie heute). Der vorige Ordner ist dafür noch vollständig da – genau das leistet die A/B-Aufteilung. |
| E5 | `npm ci` ersetzt `node_modules` unter der laufenden Website | `npm ci` läuft nur noch, wenn sich etwas geändert hat: Prüfwert aus `package-lock.json` **und** `node -v`, abgelegt in `web/node_modules/.dda-stand`. Gleich → überspringen; fehlt `node_modules/.bin/next` oder die Datei → `npm ci`. Bei geänderten Paketen bleibt die Lücke für diesen einen Deploy bestehen (selten; in der Historie zählen). Ein eigener zweiter `node_modules`-Ordner wäre der nächste Schritt, lohnt aber den Platz nicht. |
| E6 | `tsconfig.json` | `next build` trägt für einen anderen `distDir` selbst `<ordner>/types/**/*.ts` und `<ordner>/dev/types/**/*.ts` in `web/tsconfig.json` ein (nachgelesen in `node_modules/next/dist/lib/typescript/writeConfigurationDefaults.js`, Z. 286–305: nur wenn der Eintrag fehlt). Auf dem Server wäre `tsconfig.json` dann geändert, und `git pull` könnte beim nächsten Deploy scheitern. Deshalb stehen die Einträge für `.next-a` und `.next-b` **vorab im Repo**. Abnahme prüft `git status` auf dem Server. |
| E7 | Weitere Stellen | `web/.gitignore`: `/.next-a/` und `/.next-b/`. `web/eslint.config.mjs`: beide Ordner ignorieren. Diagnose-Zeile im Deploy (Z. 73) und `diagnose.yml`: aktiven Ordner und Größe beider Ordner zeigen. |
| E8 | Alter Ordner `.next` | Nach dem ersten erfolgreichen Umschalten bleibt `.next` noch genau einen Deploy lang als Rückfall liegen; der **zweite** Deploy im neuen Ablauf löscht ihn (dann gibt es `.next-a` und `.next-b` als Rückfall). |
| E9 | Platz | `web/.next` ist heute **944 MB** groß (Deploy-Log 48975779071). Mit zwei Ordnern braucht es etwa das Doppelte, im Übergang kurz das Dreifache. Ob der Platz reicht, ist **unbekannt** (`df`/`quota` liefern im Jail nichts, Diagnose B0). Deshalb Schritt V0 (unten) vor dem Bau, mit Regel F1. |

### Fragen an den Auftraggeber

| Nr. | Frage | Vorschlag |
|---|---|---|
| F1 | Platz | Bitte im Timme-Kundenbereich ablesen, wie viel Speicher das Paket hat und wie viel belegt ist. **Regel:** Reicht der freie Platz für das Dreifache des größten Wertes aus V0 plus 1 GB Puffer, bauen wir E1 so. Reicht er nicht, nimmt jeder Ordner vor dem Build nur noch den Teil von `.next` mit, der für den Betrieb nötig ist (ohne `cache`) – das klärt V0. Reicht auch das nicht, ruht der Plan, und Claude legt die Lage vor. |
| F2 | Zeitpunkt | Bau und Push an einem Werktag zwischen 10 und 12 Uhr (wie Ausfallsicherheit B3). |

## 4. Schritte

- **V0 (Claude, nur lesen):** `diagnose.yml` um Größen ergänzen: `du -sh` von `web/.next/cache`, `web/.next/server`,
  `web/.next/static`, `web/node_modules` und des ganzen Home-Ordners. Push = Deploy (ändert nur die Diagnose),
  Diagnose-Lauf starten, Werte in die Historie. Der Auftraggeber liest dazu den Speicher im Kundenbereich ab (F1).
- **V1 (Claude, lokal, nichts live):** Umsetzung E1–E7 auf dem Hauptbranch lokal, nicht gepusht. Lokaler Test in
  `web/`:
  1. `npm run build` ohne Variable → baut wie bisher nach `.next`, `git status` sauber.
  2. `DDA_NEXT_ORDNER=.next-a npm run build` → baut nach `.next-a`, `.next` unverändert (Zeitstempel), `git status`
     sauber (E6).
  3. `DDA_NEXT_ORDNER=.next-a npx next start -p 3999` → Startseite, `/magazin`, `/tag/<heute>`, `/api/events`,
     ein Ort, ein Guide antworten 200.
  4. Während 3 läuft: `DDA_NEXT_ORDNER=.next-b npm run build` → die Website auf 3999 antwortet währenddessen
     weiter fehlerfrei (Schleife mit `curl` jede Sekunde, Ergebnis zählen) – das ist der eigentliche Beweis.
  5. `website.sh`-Änderung: Lesen von `next-ordner` mit `bash -n` und einem kleinen Trockenlauf der Lese-Funktion
     (leere, falsche und gültige Datei).
  6. `npm test`, `npm run lint`.
  7. Rückfall E4 als Trockenlauf: den Prüf- und Rückfall-Teil des Deploy-Skripts lokal (Git Bash) gegen einen
     absichtlich leeren Ordner laufen lassen – erwartet: Rückschreiben des vorigen Namens, zweiter Start, Abbruch mit
     Fehlermeldung.
- **V2 (Cursor):** Prüfung von Plan und Umsetzung (Anhang A). Befunde einarbeiten, im Plan vermerken.
- **V3 (Claude, nach Freigabe):** Push in der Reihenfolge, die keinen halben Zustand erlaubt: `website.sh` und
  `next.config.ts` kommen im selben Commit wie die `deploy.yml`-Änderung. Der Deploy kopiert `website.sh` vor dem
  Build (Z. 308), baut nach `.next-a` (aktiv ist beim ersten Mal `.next`, weil `next-ordner` fehlt), schaltet um.
- **V4 (Claude):** Abnahme (Abschnitt 5), danach ein **zweiter** Deploy (z. B. mit der Historie) als Probe für
  `.next-b`, das Löschen von `.next` (E8) und das Überspringen von `npm ci` (E5).

## 5. Abnahme

1. Deploy-Log zeigt: aktiver Ordner vorher/nachher, „npm ci übersprungen“ bzw. „npm ci ausgeführt (Grund)“, Build
   in den inaktiven Ordner, Umschalten, Neustart, Website antwortet.
2. Während des Builds keine neuen Fehler im Website-Log (zwischen „Website wird gestartet“ des alten und des neuen
   Prozesses: keine Zeile mit `Error`/`⨯`).
3. `git status --porcelain` auf dem Server leer (Diagnose-Lauf).
4. Diagnose: `~/bin/next-ordner` = neuer Ordner, Next und Schleife leben, HTTP 200.
5. Wächter-Lauf von Hand (`workflow_dispatch`): Herzschlag `ok`.
6. Zweiter Deploy: Build nach `.next-b`, `.next` gelöscht, `npm ci` übersprungen.
7. Rückfall E4 wird **lokal** geprüft (V1, Schritt 7), nicht auf dem Server.

## 6. Risiken und Rückweg

- **Platz reicht nicht:** Download/Build scheitert vor dem Umschalten → die laufende Website bleibt unberührt (besser
  als heute). Regel F1.
- **Next liest `distDir` beim Start anders als beim Build:** fällt in V1 (Schritt 3) auf, bevor etwas live geht.
- **`website.sh` und Deploy uneinig über den Ordner:** beide lesen dieselbe Datei; fehlt sie, gilt überall `.next`.
- **Speicher während des Builds:** unverändert (der Build lief schon immer neben der alten Website).
- **Rückweg:** Commit zurücknehmen und pushen. Der alte Deploy baut dann wieder nach `.next` und startet `website.sh`
  ohne `next-ordner`-Logik – `.next` muss dafür nicht mehr existieren, der Build legt ihn an. Danach `.next-a`,
  `.next-b` und `~/bin/next-ordner` per Diagnose-Hinweis löschen lassen (Platz) – oder mit einem kleinen
  Aufräum-Schritt im Rückweg-Commit.

## 7. Historie

- 12.12.2026: Entwurf (Claude) nach der Beobachtung bei Ausfallsicherheit B3. Grundlage gelesen: `deploy.yml`
  (Z. 60–100, 296–345), `web/deploy/website.sh`, `web/next.config.ts`, `web/tsconfig.json`, `web/.gitignore`,
  `web/eslint.config.mjs`, Next 16.4.6 `writeConfigurationDefaults.js` / `type-paths.js` (E6).

---

## Anhang A – Prüfauftrag für Cursor (Plan)

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) den Plan docs/plan-deploy-ohne-luecke-2026-12-12.md,
bevor er freigegeben wird. Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg (Datei und Zeile oder
offizielle Next.js-Doku mit Abrufdatum).

Lies dazu: CLAUDE.md, .github/workflows/deploy.yml (ganz), .github/workflows/diagnose.yml, web/deploy/website.sh,
web/next.config.ts, web/tsconfig.json, web/.gitignore, web/eslint.config.mjs, web/package.json und in
web/node_modules/next (Version 16.4.6) alles, was distDir beim Build und bei „next start“ betrifft.

Prüfe:
1. Trägt der Ansatz (E1–E3): Liest „next start“ distDir zur Laufzeit aus next.config.ts, sodass Build und Start mit
   derselben Umgebungsvariable zusammenpassen? Steht in der Build-Ausgabe irgendwo ein absoluter Pfad oder der
   Ordnername so, dass ein Umbenennen oder ein anderer Ordner später schadet? Gibt es Next-Funktionen (Cache
   Components, Partial Prefetching, Bild-Optimierung, ISR-Cache, Middleware/proxy.ts, Route Handlers, OG-Bilder mit
   sharp), die mit einem eigenen distDir anders arbeiten?
2. E4 Rückfall: Ist der Ablauf vollständig (beide Ordner, next-ordner, Neustart, zweite Prüfung, Abbruch)? Was, wenn
   der vorige Ordner gar nicht mehr startet?
3. E5 npm ci überspringen: Ist der Prüfwert (package-lock.json + node -v) ausreichend? Was passiert mit dem
   „prebuild“-Skript, mit sharp und mit Paketen, die beim Installieren bauen? Gibt es einen Fall, in dem node_modules
   unbemerkt veraltet?
4. E6 tsconfig: Stimmt die Lesart von writeConfigurationDefaults.js? Fehlt eine weitere Datei, die next build auf
   dem Server verändert (next-env.d.ts ist gitignored – sonst etwas)?
5. Wechselwirkungen mit website.sh (Schleife, Wächter, takt_abwarten, Hoster-Neustart), mit dem Wächter-Workflow
   (Concurrency website-server), mit dem Social-Takt und mit der Kartendatei public/karte/region.pmtiles.
6. Platz (E9/F1) und Reihenfolge V0–V4: Fehlt ein Schritt, eine Abbruchbedingung, ein Prüfpunkt in der Abnahme?
7. Rückweg: Kommt man mit einem Revert sauber zurück? Bleibt etwas liegen, das stört?

Schreibe den Bericht nach docs/cursor-pruefung-deploy-ohne-luecke-2026-12-12.md: nummerierte Befunde mit Schwere
(hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext, am Ende „Plan umsetzungsreif: ja/nein“ – „ja“ nur, wenn kein
Befund mit Schwere hoch oder mittel offen ist.
```
