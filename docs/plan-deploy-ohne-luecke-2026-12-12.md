# Plan: Deploy ohne Fehlerlücke (Bauen neben der laufenden Website)

**Stand:** 15.12.2026 · **Status:** **Freigegeben 15.12.2026** (Auftraggeber) · V1 fertig · V2 (Cursor) „pushfähig: ja“, Befunde eingearbeitet · V3 Push 15.12.2026 · **V4 abgenommen 15.12.2026** · **Bereich:** Server/Deploy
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
| E2 | Woher weiß die Website, welcher Ordner aktiv ist? | Datei `~/bin/next-ordner` (neben `~/bin/node-pfad`) mit genau einem der drei Namen. `website.sh` liest sie **vor jedem Start** von Next (auch in der Wächter-Schleife und nach einem Hoster-Neustart) und exportiert `DDA_NEXT_ORDNER`. Fehlt sie oder steht etwas anderes darin → `.next` (Verhalten wie heute). Der Deploy schreibt sie atomar (Hilfsdatei + `mv`). `website.sh` liest die Datei in `schleife()` **in jeder Iteration** vor `./node_modules/.bin/next start` und exportiert `DDA_NEXT_ORDNER` (dieselbe Allowlist wie in `next.config.ts`) – nicht nur einmal beim Start der Schleife. Zusätzlich prüft `website.sh`, ob `<ordner>/BUILD_ID` existiert. Fehlt sie: Warnung ins Log, dann Startversuch in dieser Reihenfolge, jeweils nur mit vorhandener `BUILD_ID`: (1) der andere A/B-Ordner (`.next-a` ↔ `.next-b`; bei `.next` in `next-ordner` erst `.next-a`, dann `.next-b`), (2) `.next`. **Bau-Markierung `~/bin/next-baut`:** Next schreibt `BUILD_ID` schon mitten im Build (E3), ein halb gebauter Ordner sähe also fertig aus. Deshalb setzt der Deploy vor dem Build `trap 'rm -f /home/dies_das_duesseldorfadmin/bin/next-baut' EXIT` und schreibt dann **atomar** (Hilfsdatei + `mv`) eine Zeile `<zielordner> <sekunden seit 1970>` (`date +%s`) nach `~/bin/next-baut`. **Sofort nach Ende von `npm run build`** – bei Erfolg, **bevor** `next-ordner` umgeschrieben und `website.sh neustart` aufgerufen wird – löscht er `next-baut` ausdrücklich; scheitert der Build, löscht sie der Trap beim Abbruch (`set -e`, `deploy.yml` Z. 96). `website.sh` liest die Zeile einmal in Variablen und schließt den genannten Ordner **nur beim Ausweichen** aus, nie als Primärordner aus `next-ordner`. Ist der Eintrag älter als 45 Minuten (Vergleich mit Bash-eigenem `printf '%(%s)T' -1`, ohne externe Werkzeuge), gilt er als veraltet (z. B. abgerissene SSH-Sitzung ohne Trap): Logzeile „Bau-Markierung veraltet – ignoriert“, der Ordner darf wieder als Ausweich-Ordner dienen. Ist die Datei leer, fehlt die Zahl oder besteht die zweite Spalte nicht nur aus Ziffern: ebenso behandeln (Logzeile „Bau-Markierung unlesbar – ignoriert“), Ordner nicht vom Ausweichen ausschließen. Der nächste Deploy überschreibt oder löscht die Datei. Hat kein Ordner eine `BUILD_ID`: **kein** `next start` alle 3 s gegen einen leeren Ordner, sondern Logzeile „Kein gebauter Ordner gefunden – warte 60 s“, `sleep 60`, neu prüfen (reparieren muss ein Deploy; die Website ist dann ohnehin aus, und der Supabase-Wächter meldet das). `website.sh` schreibt `~/bin/next-ordner` **nie** um – die Datei gehört allein dem Deploy. Die Startzeile im Log nennt den **tatsächlich** genutzten Ordner: „Website wird gestartet (Ordner .next-a)“ – daran sind Abnahme und Fehlersuche ablesbar. |
| E3 | Wann wird umgeschaltet? | Erst nach **erfolgreichem** Build: `next-ordner` auf den neuen Ordner setzen, dann `website.sh neustart`. Scheitert der Build, bleibt `next-ordner` unverändert, die laufende Website merkt nichts. „Erfolgreich“ heißt: `npm run build` endet mit 0 **und** `<neuer Ordner>/BUILD_ID` existiert. `BUILD_ID` allein reicht nicht: Next schreibt sie mitten im Build (`build/index.js` Z. 1720), lange vor dessen Ende – umgeschaltet wird nur, wenn `npm run build` mit Exit 0 **beendet** ist und danach `BUILD_ID` liegt. Welcher Ordner inaktiv ist: aktiv `.next-a` → bauen nach `.next-b`, aktiv `.next-b` → `.next-a`, aktiv `.next` oder unbekannt → `.next-a`. |
| E4 | Was, wenn die neue Version nicht startet? | Die Prüfung nach dem Neustart (`curl` auf `/`, `deploy.yml` Z. 328) bekommt einen **Rückfall**: antwortet die neue Version nicht, schreibt der Deploy den **vorigen** Ordnernamen atomar zurück, startet neu, prüft erneut. Antwortet der Rückfall: Log „Rückfall auf `<voriger>` ok“, Deploy endet mit **Fehler** (Exit 1, GitHub-Mail), damit klar ist, dass der neue Build unbrauchbar war. Antwortet auch der Rückfall nicht: `next-ordner` bleibt auf dem vorigen Namen, Log mit beiden Fehlern, Exit 1; kein weiteres Umschalten. Der Wächter/Anstoß versucht weiter den vorigen Ordner – manuelles Eingreifen (Diagnose, ggf. Not-Deploy). Der vorige Ordner ist durch A/B noch vollständig da; ein dritter Notfall-Pfad (z. B. `.next`) ist nicht nötig und nach E8 ohnehin weg. **Prüfung mit Geduld:** Nach dem Neustart wie heute 5 s warten, dann bis zu 6 Versuche: jeweils `curl -sf -m 10` auf `/`, bei Misserfolg `sleep 5`, dann der nächste Versuch; erst danach Rückfall (Gesamtdauer höchstens etwa 1,5 min). Sonst löst ein langsamer erster Seitenaufruf nach dem Kaltstart einen falschen Rückfall aus. Die Prüf-URL bleibt bewusst `/` (wie heute im Deploy), nicht `/robots.txt` wie der Wächter in `website.sh` (`laeuft`): Der Deploy soll die echte Startseite sehen, die mit `cacheComponents` nach dem Kaltstart deutlich schwerer ist – deshalb sind Timeout und Wiederholungen Pflicht. **Grenze:** Hat dieser Deploy `npm ci` ausgeführt (E5), läuft der Rückfall-Build gegen die **neuen** Pakete und startet womöglich nicht; der Rückfall wird trotzdem versucht, das Log sagt dann „Rückfall nach Paketwechsel – unsicher“. |
| E5 | `npm ci` ersetzt `node_modules` unter der laufenden Website | `npm ci` läuft nur, wenn sich etwas geändert hat. Prüfwert = SHA-256 des Inhalts von `web/package-lock.json` plus Ausgabe von `node -v`, eine Zeile, Datei `web/node_modules/.dda-stand`. **Schreiben nur nach erfolgreichem** `npm ci` (Exit 0). Gleicher Wert und `node_modules/.bin/next` ausführbar → `npm ci` überspringen; sonst `npm ci`, danach Stand-Datei neu schreiben. Fehlt die Stand-Datei oder `.bin/next` → immer `npm ci`. Bei geänderten Paketen bleibt die Lücke für diesen einen Deploy bestehen (selten; in der Historie zählen). `prebuild` (Karte-Worker) läuft weiter vor jedem `npm run build`. Ein zweiter `node_modules`-Ordner lohnt den Platz nicht. Die SHA-256 rechnet wie bei Node 22 die Python-Umgebung des Servers (`sha256sum` fehlt, Diagnose B0 der Ausfallsicherheit); Aufruf wie `deploy.yml` Z. 259 über `dda/venv/bin/python` und `hashlib`. Schlägt die Hash-Berechnung fehl → wie bei abweichendem Stand: `npm ci` ausführen (kein Überspringen). |
| E6 | `tsconfig.json` und Typprüfung | **Eigene tsconfig je A/B-Ordner** über `typescript.tsconfigPath` in `next.config.ts`: bei `DDA_NEXT_ORDNER=.next-a` → `tsconfig.next-a.json`, bei `.next-b` → `tsconfig.next-b.json`, sonst wie bisher `tsconfig.json`. Beide Dateien liegen im Repo, erben per `"extends": "./tsconfig.json"` alle Einstellungen und ersetzen nur `include`: `next-env.d.ts`, `**/*.ts`, `**/*.tsx`, `**/*.mts` und **nur die eigenen** `<ordner>/types/**/*.ts` und `<ordner>/dev/types/**/*.ts`. `tsconfig.json` bleibt unverändert (nur `.next`). **Warum:** `next build` prüft die Typen aller Dateien, die die tsconfig einschließt, und filtert nur seinen **eigenen** `dev/types` heraus (`node_modules/next/dist/lib/typescript/runTypeCheck.js` Z. 31–40). Stünden `.next-a` und `.next-b` (und `.next`) zusammen in einer tsconfig, würde beim Bau von `.next-b` die **veraltete** `validator.ts` aus `.next-a` mitgeprüft – sie importiert jede Seite (`../../app/…/page.js`). Wurde seit dem letzten Build eine Seite gelöscht oder umbenannt, scheitert der Build (lokal nachgestellt 15.12.2026: `TS2307 Cannot find module '../../app/admin/geloeschte-seite/page.js'`). Die Website bliebe heil, aber jeder weitere Deploy scheiterte. `tsconfigPath` gilt in Next 16.4.6 für Typprüfung und das Schreiben fehlender Einträge (`lib/verify-typescript-setup.js` Z. 108) und für die Pfad-Aliase `@/*` (`build/load-jsconfig.js` Z. 106, Webpack/SWC). Im Turbopack-Build geht `nextConfig` samt `typescript.tsconfigPath` an `createProject` (`build/turbopack-build/impl.js` Z. 66–67, 111); `@/*` steht ohnehin in der Basis-`tsconfig.json` und bleibt über `extends` erhalten. Die entscheidende Trennung leistet die Typprüfung über `tsconfigPath`. Next trägt eigene Einträge nur ein, wenn sie fehlen (`writeConfigurationDefaults.js` Z. 302–317) – sie stehen schon drin, also bleibt `git status` sauber. `next-env.d.ts` schreibt Next je Build neu (verweist dann auf den Bau-Ordner), ist gitignored. `*.tsbuildinfo` legt Next im `cache` ab (`runTypeCheck.js` Z. 106) und ist ohnehin gitignored. Abnahme prüft `git status` auf dem Server. |
| E7 | Weitere Stellen | `web/.gitignore`: `/.next-a/` und `/.next-b/`. `web/eslint.config.mjs`: beide Ordner ignorieren. Diagnose-Zeile im Deploy (Z. 73) und `diagnose.yml`: aktiven Ordner und Größe beider Ordner zeigen, außerdem `~/bin/next-baut` (Inhalt oder „fehlt“) und eine Warnung, wenn die letzte Startzeile im Log einen anderen Ordner nennt als `next-ordner` (Ausweichen nach E2). Der Deploy merkt sich vor `npm ci` die Zeilenzahl von `logs/website.log` und gibt nach dem Build, vor dem Neustart, die Zahl neuer Zeilen mit `Error` oder `⨯` aus (für Abnahme 2). Wurde das Log dazwischen gekürzt (`log_rotieren`, ab 20 MB), steht das dabei – dann ist die Zahl nicht aussagekräftig. `deploy.yml`: am SSH-Schritt (`appleboy/ssh-action@v1.0.3`, heute ohne Angabe, Standard 10 min) `command_timeout: 20m` setzen. Heutige Deploys dauern 1–1,5 min; im ungünstigsten Fall kommen `npm ci`, ein Build ohne Cache, bis 120 s Social-Takt-Warten (`neustart`) und bis 1,5 min E4 plus Rückfall zusammen. 20 statt 30 min, weil ein hängender Deploy die Concurrency-Gruppe `website-server` hält und damit auch den Wächter sperrt. **Admin „Technik“** (`web/app/api/admin/technik/route.ts` Z. 60, Anzeige `web/app/admin/technik/ansicht.tsx` Z. 71) misst heute fest `web/.next` – nach E8 stünde dort „–“. Künftig misst die Route den aktiven Ordner aus `process.env.DDA_NEXT_ORDNER` (von `website.sh` gesetzt, dieselbe Allowlist, sonst `.next`) und zeigt seinen Namen. Bewusst die Umgebungsvariable und nicht `next-ordner`: Sie nennt den Ordner, aus dem die Website **tatsächlich** läuft, auch nach einem Ausweichen (E2); die Datei nennt nur den gewünschten. Zur Laufzeit verfügbar, weil Next `DDA_*` nicht beim Build einsetzt (`build/define-env.js`); Test in `web/tests`. **Regeln für den Deploy-Code** (`set -e` ab `deploy.yml` Z. 96): Befehle, die regulär mit Code ≠ 0 enden, dürfen den Deploy nicht abbrechen – `grep -c` bei null Treffern (Fehlerzählung E7) mit `|| true`, Hash-Berechnung (E5) und Prüfschleife (E4) in `if`-Bedingungen. **`next-ordner` nur sicher lesen:** `AKTIV=$(cat /home/dies_das_duesseldorfadmin/bin/next-ordner 2>/dev/null || true)` – beim ersten Umstell-Deploy fehlt die Datei; leer oder nicht in der Allowlist → wie E3 „unbekannt“ (aktiv gilt `.next`, gebaut wird nach `.next-a`). Nie nacktes `cat` unter `set -e`. Ebenso `du … 2>/dev/null || true` für noch fehlende `.next-a`/`.next-b`, falls Größenzeilen nach `set -e` stehen, und `rm -f` statt `rm` für Markierungen. Nur POSIX-sh im Deploy-Skript (heute ohne `[[`/`((`; die Login-Shell des Jails ist nicht festgelegt); Bash-Eigenheiten wie `printf '%(%s)T'` nur in `website.sh` (`#!/bin/bash`). |
| E8 | Alter Ordner `.next` | Nach dem ersten erfolgreichen Umschalten bleibt `.next` noch genau einen Deploy lang als Rückfall liegen. Der **zweite** Deploy löscht ihn **vor** seinem Build (spart Platz), aber nur, wenn der aktive Ordner `.next-a` oder `.next-b` ist und dort `BUILD_ID` liegt; danach gibt es `.next-a` und `.next-b`. |
| E9 | Platz | `web/.next` ist heute **944 MB** groß (Deploy-Log 48975779071). `next build` leert seinen Ordner zu Beginn bis auf `cache`, `dev`, `diagnostics`, `lock`, `trace` (`node_modules/next/dist/build/index.js` Z. 625–632). Deshalb liegen auf Dauer zwei Ordner nebeneinander (aktiv + Rückfall), jeder mit eigenem `cache`: etwa das **Doppelte**. Die Regel F1 verlangt das Dreifache als Reserve, weil die Caches beider Ordner wachsen. `df`/`quota` liefern im Jail nichts (Diagnose B0); der Platz ist über F1 geklärt (37 G frei, 15.12.2026), die Maßzahl steht in jedem Deploy-Log. **Abgespeckte Variante (S):** (1) **Vor** dem Build den **inaktiven** Ordner ganz löschen (auch seinen `cache`) – inaktiv nach derselben Regel wie E3; nie den Ordner aus `next-ordner`, nie einen Ordner ohne klare Inaktiv-Zuordnung. (2) **Nach** dem Umschalten **und** bestandener Prüfung der neuen Version (E4, HTTP ok) nur das Verzeichnis `cache` des nun inaktiven (vorher aktiven) Ordners löschen – nicht früher und nie den ganzen Ordner. Scheitert E4, wird kein Cache des Rückfall-Ordners gelöscht. Dann liegt nur ein Ordner mit Cache auf der Platte; der Rückfall-Ordner startet auch ohne Cache. Preis: längerer Build und ein neu aufzubauender Bild-Cache nach jedem Wechsel. |

**Pfade:** Überall fest, wie `node-pfad` in `website.sh` – nie `$HOME` oder `~` im Code:
`/home/dies_das_duesseldorfadmin/bin/next-ordner`, `/home/dies_das_duesseldorfadmin/bin/next-baut`. (`~/bin/…` im
Fließtext ist nur Kurzschreibweise.)

**Checkliste `website.sh`, vor jedem `next start` in `schleife()`** (Zusammenfassung von E2, keine neue Regel):

1. `next-ordner` lesen; nur `.next`, `.next-a`, `.next-b` gelten, sonst `.next`.
2. `next-baut` einmal lesen: Ordner + Zeitstempel. Unlesbar oder älter als 45 min → Logzeile, ignorieren.
3. Hat der Ordner aus 1 eine `BUILD_ID` → diesen nehmen (auch wenn er in `next-baut` steht).
4. Sonst Warnung, dann ausweichen: anderer A/B-Ordner, dann `.next` – jeweils nur mit `BUILD_ID` und nicht der
   gültige Ordner aus `next-baut`.
5. Nichts gefunden → Logzeile „Kein gebauter Ordner gefunden – warte 60 s“, `sleep 60`, zurück zu 1.
6. `DDA_NEXT_ORDNER` exportieren, Startzeile „Website wird gestartet (Ordner …)“ mit dem tatsächlichen Ordner,
   `next start`. `next-ordner` wird nie geschrieben.

**Reihenfolge im Deploy, Website-Block** (Zusammenfassung von E2–E9):

1. Zeilenzahl von `logs/website.log` merken (E7).
2. `npm ci` ausführen oder überspringen (E5).
3. `next-ordner` sicher lesen (`… 2>/dev/null || true`, E7), inaktiven Ordner bestimmen (E3). E8: `.next` löschen, falls die Schutzregel erfüllt ist. Variante S (1): inaktiven
   Ordner ganz löschen.
4. Trap setzen, `next-baut` atomar schreiben.
5. `npm run build` mit `DDA_NEXT_ORDNER=<inaktiv>`.
6. `next-baut` löschen.
7. Exit 0 und `<inaktiv>/BUILD_ID` prüfen, sonst Abbruch (alte Website läuft unberührt weiter).
8. Neue `Error`/`⨯`-Zeilen zählen und ausgeben (E7).
9. `next-ordner` atomar auf `<inaktiv>` setzen, `website.sh neustart`.
10. E4-Prüfung (5 s, dann bis 6 × `curl -sf -m 10` auf `/`), bei Fehlschlag Rückfall.
11. Nur nach bestandenem E4: Variante S (2) – `cache` des vorigen Ordners löschen.

### Fragen an den Auftraggeber

| Nr. | Frage | Vorschlag |
|---|---|---|
| F1 | Platz | Bitte im Timme-Kundenbereich ablesen, wie viel Speicher das Paket hat und wie viel belegt ist. **Regel:** Maßzahl ist die Größe von `web/.next` (`du -sh web/.next`, steht in jedem Deploy-Log – **nicht** Home, **nicht** `node_modules`). Reicht der freie Platz für das **Dreifache dieser Maßzahl** plus 1 GB Puffer, bauen wir E1 so. Reicht er nicht, gilt die abgespeckte Variante S (E9). Reicht auch das nicht, ruht der Plan, und Claude legt die Lage vor. **Antwort 15.12.2026 (Auftraggeber, Timme-Kundencenter, Daten vom 15.12. 10:24):** `/dev/sda2` (ext4, `/`) 375 G groß, 338 G belegt, **37 G frei** (91 %). Bedarf nach Regel mit dem bisher bekannten Wert (944 MB): 3 × 0,944 + 1 ≈ 3,9 GB – reichlich gedeckt, auch wenn `web/.next` bis zum Push deutlich wächst (Grenze: Maßzahl bis etwa 12 GB). **F1 erfüllt, volle Variante E1 (ohne S)**. Maßzahl laut Deploy-Log vom 14.12. (49340405193): 1023 MB → Bedarf ≈ 4,1 GB. Die 91 % Belegung betreffen den ganzen Server (viele andere Websites beim Hoster, laut Auftraggeber; dies.das selbst etwa 5 GB) und sind nicht Teil dieses Plans. |
| F2 | Zeitpunkt | Bau und Push an einem Werktag zwischen 10 und 12 Uhr (wie Ausfallsicherheit B3). |

## 4. Schritte

Zeilenangaben zu `deploy.yml` und `website.sh` in diesem Plan beziehen sich auf den Stand **vor** der Umsetzung.
Umsetzung und spätere Prüfungen richten sich nach den Schritten der Checklisten in Abschnitt 3; nach V3 werden die
Angaben in der Historie einmal aktualisiert.

- **V0 – entfällt (15.12.2026):** Gedacht war ein eigener Diagnose-Push nur für Größen. Nicht mehr nötig: F1 ist beantwortet, und die Maßzahl steht in **jedem** Deploy-Log (`deploy.yml` Z. 73, `du -sh logs web/.next`) – am 14.12.2026 (Deploy 49340405193) **1023 MB**; 3 × 1,023 + 1 ≈ 4,1 GB bei 37 G frei. Das spart einen Deploy mit der heutigen Lücke. Die Größen-Zeilen für A/B kommen mit E7 in V1.
- **V1 (Claude, lokal, nichts live):** Umsetzung E1–E9 auf dem Hauptbranch lokal, nicht gepusht. Die Deploy-Logik
  (E3–E5, E8, E4, `next-baut`-Trap) wird lokal nur als herausgelöster Shell-Teil im Trockenlauf geprüft (Schritte 5
  und 7); E8, Variante S und `command_timeout` werden in Anhang C (Umsetzungsprüfung) und in der Abnahme V4 gegen den
  echten `deploy.yml`-Block abgenommen. Lokaler Test in `web/`, **in Git Bash** (die Schreibweise `VAR=wert befehl` gibt es in PowerShell nicht):
  1. `npm run build` ohne Variable → baut wie bisher nach `.next`, `git status` sauber.
  2. `DDA_NEXT_ORDNER=.next-a npm run build` → baut nach `.next-a`, `.next` unverändert (Zeitstempel), `git status`
     sauber (E6).
  3. `DDA_NEXT_ORDNER=.next-a npx next start -p 3999` → Startseite, `/magazin`, `/tag/<heute>`, `/api/events`,
     ein Ort, ein Guide antworten 200. (Der lokale Build liest die Live-Datenbank nur lesend über `web/.env.local`;
     die Datei ist vorhanden, `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_KEY`, `SITE_URL` gesetzt.)
  4. Vorher in `.next-a/types/validator.ts` einen Import auf eine nicht vorhandene Seite umbiegen (veralteter Ordner nach gelöschter Seite, E6).
     Während 3 läuft: `DDA_NEXT_ORDNER=.next-b npm run build` – muss trotzdem durchlaufen → die Website auf 3999 antwortet währenddessen
     weiter fehlerfrei (Schleife mit `curl` jede Sekunde, Ergebnis zählen) – das ist der eigentliche Beweis.
     Zusätzlich: `.next-a/BUILD_ID` und `.next` sind danach unverändert (Zeitstempel und Inhalt).
  5. `website.sh`-Änderung: Lesen von `next-ordner` mit `bash -n` und einem kleinen Trockenlauf der Lese-Funktion
     (leere, falsche und gültige Datei) und der Ausweich-Reihenfolge aus E2 mit Test-Ordnern: genannter Ordner ohne
     `BUILD_ID` → anderer A/B-Ordner; dieser steht in `next-baut` → `.next`; derselbe Fall mit einem 46 Minuten alten
     `next-baut` → anderer A/B-Ordner mit Meldung „veraltet“; leere bzw. zahlenlose `next-baut` → ebenso mit
     Meldung „unlesbar“; `next-baut` nennt den Primärordner aus `next-ordner` →
     dieser startet trotzdem; nirgends `BUILD_ID` → Warte-Meldung statt Start; `next-ordner` danach unverändert.
     Außerdem im Deploy-Teil: `next-baut` ist nach erfolgreichem Build weg, **bevor** `next-ordner` umgeschrieben
     wird, und nach einem absichtlich scheiternden Build ebenfalls (Trap).
  6. `npm test` (inkl. neuem Test der Technik-Route, E7), `npm run lint`, `npx tsc --noEmit` (Standard-tsconfig unverändert grün).
  7. Rückfall E4 als Trockenlauf: den Prüf- und Rückfall-Teil des Deploy-Skripts lokal (Git Bash) gegen einen
     absichtlich leeren Ordner laufen lassen – erwartet: Rückschreiben des vorigen Namens, zweiter Start, Abbruch mit
     Fehlermeldung.
  8. Aufräumen: lokale `.next-a` und `.next-b` löschen, danach einmal `npm run build` ohne Variable – Next schreibt `next-env.d.ts` dabei wieder
     auf `.next` zurück (nach Schritt 2/4 verweist sie auf den A/B-Ordner, IDE und `tsc` meldeten sonst Fehler). `git status` sauber.
  9. Prüfauftrag für Cursor zur **Umsetzung** als Anhang C schreiben (Anhang A war der Plan). Er prüft ausdrücklich:
     feste Pfade statt `$HOME`, `next-baut` unlesbar/veraltet, Löschen von `next-baut` vor dem Umschalten,
     E4-Schleife, `command_timeout`, E8-Schutzregel, Variante S (2) nur nach bestandenem E4, beide Checklisten aus
     Abschnitt 3 Schritt für Schritt gegen den Code, eigene tsconfig je Ordner (E6, auch Pfad-Aliase), Technik-Route (E7) und die
     `set -e`-Regeln (kein Abbruch durch `grep -c` ohne Treffer, nur POSIX-sh im Deploy-Skript).
- **V2 (Cursor):** Prüfung der Umsetzung (Anhang C, entsteht in V1 Schritt 9). Befunde einarbeiten, im Plan vermerken.
- **V3 (Claude, nach Freigabe):** F1 ist erfüllt (15.12.2026); kurz vor dem Push die Größe aus dem letzten Deploy-Log noch einmal gegen die
  Regel halten (≥ 3 × `web/.next` + 1 GB frei). Push in der Reihenfolge, die keinen halben Zustand erlaubt: `website.sh`,
  `next.config.ts` und `tsconfig.next-a/b.json` kommen im selben Commit wie die `deploy.yml`-Änderung. Der Deploy kopiert `website.sh` vor dem
  Build (Z. 308), baut nach `.next-a` (aktiv ist beim ersten Mal `.next`, weil `next-ordner` fehlt), schaltet um.
- **V4 (Claude):** Abnahme (Abschnitt 5), danach ein **zweiter** Deploy (z. B. mit der Historie) als Probe für
  `.next-b`, das Löschen von `.next` (E8) und das Überspringen von `npm ci` (E5).

## 5. Abnahme

1. Deploy-Log zeigt: aktiver Ordner vorher/nachher, „npm ci übersprungen“ bzw. „npm ci ausgeführt (Grund)“, Build
   in den inaktiven Ordner, Umschalten, Neustart, Website antwortet.
2. Während des Builds keine neuen Fehler im Website-Log, die vom Deploy kommen (zwischen „Website wird gestartet“ des alten und des neuen
   Prozesses keine Zeile zu fehlendem Manifest, `ENOENT` unter `.next*`, `Cannot find module` oder fehlenden Chunks). Andere `Error`/`⨯`-Zeilen
   (z. B. Zeitüberschreitung bei Supabase) werden einzeln genannt und bewertet, sie sperren die Abnahme nicht automatisch.
3. `git status --porcelain` auf dem Server leer (Diagnose-Lauf).
4. Diagnose: `~/bin/next-ordner` = neuer Ordner, letzte Startzeile im Log nennt denselben Ordner, `next-baut`
   fehlt, Next und Schleife leben, HTTP 200. Nennt die Startzeile einen anderen Ordner (Ausweichen nach E2), zeigt
   die Diagnose eine Warnung – dann keine Abnahme ohne Klärung.
5. Wächter-Lauf von Hand (`workflow_dispatch`): Herzschlag `ok`.
6. Zweiter Deploy: Build nach `.next-b`, `.next` gelöscht, `npm ci` übersprungen.
7. Rückfall E4 wird **lokal** geprüft (V1, Schritt 7), nicht auf dem Server.
8. Im Deploy-Log ist der E4-Pfad als Code erkennbar (Rückschreiben, zweiter curl, klare
   Meldung bei doppeltem Fehlschlag) – Live-Auslösen auf dem Server bleibt verboten (nur V1
   Trockenlauf).

## 6. Risiken und Rückweg

- **Platz reicht nicht:** Download/Build scheitert vor dem Umschalten → die laufende Website bleibt unberührt (besser
  als heute). Regel F1.
- **Next liest `distDir` beim Start anders als beim Build:** fällt in V1 (Schritt 3) auf, bevor etwas live geht.
- **`website.sh` und Deploy uneinig über den Ordner:** beide lesen dieselbe Datei; fehlt sie, gilt überall `.next`.
- **Speicher während des Builds:** unverändert (der Build lief schon immer neben der alten Website).
- **Supabase-Wächter (Ausfallsicherheit Teil A):** Die Neustart-Lücke von wenigen Sekunden kann höchstens eine
  Prüfung treffen; ein Anstoß braucht zwei Fehlschläge in Folge (5 min Abstand) – kein Fehlalarm.
- **Alte Schleife während des ersten Umstell-Deploys:** Der Deploy überschreibt `~/bin/website.sh` (Z. 308), während
  die alte Schleife läuft. Das ist heute schon so und unschädlich: Bash hat die laufende `case`-Anweisung samt
  `schleife()` vollständig eingelesen, die Schleife kehrt nie zurück. Stürzt Next während des Builds ab, startet die
  alte Schleife es aus `.next` – der bleibt beim ersten Umstell-Deploy unberührt (Build geht nach `.next-a`).
- **Paketwechsel:** siehe E4 (Rückfall unsicher) und E5 (Lücke bleibt für diesen Deploy).
- **Alte Browser-Tabs nach dem Umschalten:** Eine noch offene Seite der alten Version lädt beim Weiterklicken Chunks nach, die der neue
  Ordner nicht hat (404) – Next lädt die Seite dann neu. Das ist heute genauso (der Build löscht die alten Chunks), also nicht schlechter.
  Geprüft 15.12.2026: nginx liefert `/_next/static` **nicht** selbst aus dem Ordner, sondern reicht an Next weiter (Antwort-Kopf `ETag`
  im Format von Node `send`, `W/"<größe>-<zeit>"`) – ein anderer `distDir` braucht also keine nginx-Änderung.
- **`git pull` und `public/`:** A/B schützt nur den Build-Ordner von Next. Dateien unter `web/public/` (und der
  Quelltext auf der Platte) können sich schon durch `git pull` ändern, während die alte Version noch läuft – wie
  heute. Bewusst akzeptiert, kein zweiter `public`-Ordner.
- **Bewusst bleibende Restlücken** (laut Gesamtprüfung kein Planfehler, nicht wegoptimieren): `npm ci` bei
  geändertem Lockfile oder `node -v` (E5), das Neustart-Fenster selbst (kein zweiter Port, nginx nicht änderbar),
  der unsichere Rückfall nach Paketwechsel (E4). (Platz ist seit F1 geklärt, 37 G frei.)
- **Rückweg:** Commit zurücknehmen und pushen. Der alte Deploy baut dann wieder nach `.next`
  und startet `website.sh` ohne `next-ordner`-Logik – `.next` muss dafür nicht mehr existieren,
  der Build legt ihn an. Nach dem Revert-Deploy: Diagnose – aktiver Build ist wieder
  `web/.next`; danach `.next-a`/`.next-b`, `~/bin/next-ordner` und ggf. `~/bin/next-baut` löschen (Platz) – oder denselben
  Aufräum-Schritt in den Rückweg-Commit legen.

## 7. Historie

- 12.12.2026: Entwurf (Claude) nach der Beobachtung bei Ausfallsicherheit B3. Grundlage gelesen: `deploy.yml`
  (Z. 60–100, 296–345), `web/deploy/website.sh`, `web/next.config.ts`, `web/tsconfig.json`, `web/.gitignore`,
  `web/eslint.config.mjs`, Next 16.4.6 `writeConfigurationDefaults.js` / `type-paths.js` (E6).
- 12.12.2026: **Cursor-Prüfung** (`docs/cursor-pruefung-deploy-ohne-luecke-2026-12-12.md`): „umsetzungsreif: nein“,
  drei mittlere Befunde, alle mit den Ersatztexten des Berichts eingearbeitet: (1) V0 ist ein voller Deploy, kein
  reiner Diagnose-Push; ohne F1-OK kein V3. (2) E4 regelt jetzt auch „Rückfall startet ebenfalls nicht“ (Exit 1, kein
  weiteres Umschalten, manuelles Eingreifen); Abnahme Punkt 8. (3) E5: Prüfwert ausdrücklich (SHA-256 von
  `package-lock.json` + `node -v`), Stand-Datei nur nach erfolgreichem `npm ci`. Niedrig: E6-Zeilen korrigiert und
  `next-env.d.ts` erwähnt (4), E2 liest den Ordner in jeder Schleifen-Iteration (5), F1-Sperre am Anfang von V3 (6),
  Rückweg mit Diagnose nach dem Revert-Deploy (7). Bestätigt: `next start` liest `distDir` zur Laufzeit, Umschalten
  per Zeiger (nicht Umbenennen) ist sicher, Wechselwirkungen mit Wächter, Social-Takt und Kartendatei unkritisch.
  Eigene Ergänzung: SHA-256 in E5 per Python (kein `sha256sum` auf dem Server).
- 12.12.2026: **Cursor-Nachprüfung** (`docs/cursor-nachpruefung-deploy-ohne-luecke-2026-12-12.md`): Befunde 1–7 und
  die Python-Ergänzung richtig eingearbeitet; „umsetzungsreif: nein“ nur wegen eines mittleren Punkts – die
  Platzregel („größter Wert aus V0“) war mehrdeutig, weil V0 auch das ganze Home misst. Eingearbeitet: Maßzahl ist
  `web/.next` (F1, V3; V0 misst `web/.next` jetzt ausdrücklich). Niedrig: Rückweg ohne Doppelung, E5 nennt den
  Python-Aufruf und den Fall „Hash-Berechnung scheitert → `npm ci`“. Laut Bericht ist der Plan nach dieser
  Klarstellung freigabefähig.
- 12.12.2026: **Eigene Nachprüfung (Claude)** auf Wunsch des Auftraggebers, Plan Zeile für Zeile gegen `deploy.yml`,
  `website.sh`, `vitest.config.mts`, `web/.env.local` (nur ob gesetzt) und Next 16.4.6 (`build/index.js` Z. 625–632)
  geprüft. Ergänzt: (S1) Platzrechnung begründet – `next build` leert seinen Ordner bis auf `cache` u. a., Dauerbedarf
  ≈ das Doppelte; E8 löscht `.next` vor dem Build und nur mit Schutzbedingung. (S2) Abgespeckte Variante genau
  beschrieben. (S3) Rückfall nach `npm ci` ist unsicher, wird benannt und geloggt. (S4) Prüfung nach dem Neustart
  bis zu 6 × 5 s, damit ein langsamer Kaltstart keinen falschen Rückfall auslöst. (S5) `website.sh` prüft `BUILD_ID`
  des Ordners und nennt den Ordner in der Startzeile. (S6) „Build erfolgreich“ = Exit 0 + `BUILD_ID`; Regel für den
  inaktiven Ordner. (S7) Fehlerzählung während des Builds im Deploy-Log (Abnahme 2 messbar). (S8) V1: lokale
  `.env.local` vorhanden, `.next-a` bleibt beim Bau von `.next-b` unberührt, Aufräumen. (S9) Eigener Prüfauftrag
  für die Umsetzung (Anhang C). (S10) Supabase-Wächter, alte Schleife beim Umstell-Deploy und Paketwechsel in den
  Risiken. Keine offene Frage außer F1 (Platz) und F2 (Zeitpunkt).
- 14.12.2026: **Cursor-Prüfung 3** der Ergänzungen S1–S10 (`docs/cursor-pruefung3-deploy-ohne-luecke-2026-12-12.md`):
  „umsetzungsreif: nein“ wegen zweier mittlerer Befunde, beide eingearbeitet: (1) E2 – das Ausweichen auf `.next`
  ohne `BUILD_ID` wäre nach E8 (`.next` gelöscht) eine Startschleife gegen einen leeren Ordner. Jetzt: Ausweich-
  Reihenfolge anderer A/B-Ordner → `.next`, nur mit `BUILD_ID`; nirgends gebaut → 60 s warten statt alle 3 s starten;
  `next-ordner` gehört allein dem Deploy. Eigene Ergänzung dazu: Der Ordner, der gerade gebaut wird, steht in
  `~/bin/next-baut` und ist vom Ausweichen ausgenommen, weil Next `BUILD_ID` mitten im Build schreibt (sonst könnte
  `website.sh` bei einem Absturz während des Deploys einen halb gebauten Ordner starten); V1 Schritt 5 prüft die
  Reihenfolge, Rückweg räumt `next-baut` mit ab. (2) E9 Variante S – Cache des Rückfall-Ordners erst nach bestandener
  E4-Prüfung löschen, nie den Ordner aus `next-ordner`. Niedrig: E3 „Exit 0 beendet, dann `BUILD_ID`“ (3), E4 genaue
  Prüfschleife `curl -sf -m 10` (4), `vitest.config.mts` (5), Statuszeile (6). Bestätigt: E9-Leeren und `BUILD_ID`
  (Next-Quelltext), Platzrechnung, E8-Löschschutz, E7, Begründung zur alten Schleife. Kurz-Nachprüfung: Anhang E.
- 14.12.2026: **Cursor-Nachprüfung 3** (`docs/cursor-nachpruefung3-deploy-ohne-luecke-2026-12-12.md`): Befunde 1–6
  sinngleich eingearbeitet; `next-baut` schließt die Lücke „halb gebaut mit `BUILD_ID`“. „umsetzungsreif: nein“
  wegen eines mittleren Punkts, eingearbeitet: (1) `next-baut` wird nach erfolgreichem Build **sofort** gelöscht,
  vor dem Umschreiben von `next-ordner` und dem Neustart (der Trap allein käme zu spät); atomar geschrieben; gilt nur
  beim Ausweichen, nie für den Primärordner; Einträge älter als 45 min gelten als veraltet. Eigene Abweichung vom
  Ersatztext: Das Alter steht als Zeitstempel in der Datei und wird mit Bash-Bordmitteln verglichen (`printf
  '%(%s)T'`), weil das Jail nicht alle Werkzeuge hat (`sha256sum` fehlte, Diagnose B0) – kein `stat`/`find` nötig.
  V1 Schritt 5 prüft die neuen Fälle. Niedrig: Diagnose zeigt `next-baut` und warnt bei Ausweichen, Abnahme 4
  entsprechend (2); Stand-Datum (3). Schlussblick: Anhang F.
- 14.12.2026: **Cursor-Schlussblick** (`docs/cursor-schlussblick-deploy-ohne-luecke-2026-12-12.md`): „umsetzungsreif:
  ja“, zwei niedrige Punkte – kaputter `next-baut`-Inhalt, Deploy-Reihenfolge als Liste. Beide mit der
  Gesamtprüfung eingearbeitet (nächster Eintrag).
- 15.12.2026: **Cursor-Gesamtprüfung**, vom Auftraggeber eigenständig angestoßen
  (`docs/cursor-gesamtpruefung-deploy-ohne-luecke-2026-12-15.md`): „freigabefähig nach F1: ja“, Kernansatz trägt
  gegen den Code, acht niedrige Befunde. Claude hat jeden gegen den Code geprüft, alle zutreffend und eingearbeitet:
  (1) Status; `next-baut` unlesbar → wie veraltet (E2, V1 Schritt 5); Reihenfolge als Checkliste. (2) Feste Pfade
  statt `$HOME`/`~` (Absatz „Pfade“, Trap in E2) – `website.sh` Z. 15–31 arbeitet ebenso. (3) E4 prüft bewusst `/`,
  nicht `/robots.txt` wie der Wächter (`website.sh` `laeuft`). (4) `command_timeout: 20m` am SSH-Schritt (E7):
  `appleboy/ssh-action@v1.0.3` hat heute keine Angabe; die letzten acht Deploys dauerten 56–76 s; 20 statt 30 min
  wegen der Concurrency-Gruppe. (5) Zeilenangaben gelten für den Stand vor der Umsetzung (Abschnitt 4). (6) V1 setzt
  E1–E9 um, Deploy-Teile werden lokal nur als Trockenlauf geprüft, Rest in Anhang C/V4; Anhang C mit Prüfliste.
  (7) Risiko `git pull`/`public/` benannt. (8) Checklisten „`website.sh` je Start“ und „Reihenfolge im Deploy“ unter
  der Tabelle (keine Sachänderung). Bewusste Restlücken in den Risiken gesammelt. Keine neue Frage außer F1/F2.
- 15.12.2026: **F1 beantwortet** (Auftraggeber, Timme-Kundencenter): 375 G, davon 338 G belegt, 37 G frei. Regel
  3 × `web/.next` + 1 GB ≈ 3,9 GB erfüllt → volle Variante, Variante S nicht nötig. Offen nur noch die Freigabe
  (und F2 Zeitpunkt).
- 15.12.2026: **Eigene Gesamtprüfung (Claude)** auf Wunsch des Auftraggebers, Plan gegen `deploy.yml`, `website.sh`, `next.config.ts`,
  `tsconfig.json`, Admin-Technik-Route und Next 16.4.6 (`runTypeCheck.js`, `type-paths.js`, `verify-typescript-setup.js`, `load-jsconfig.js`),
  dazu lokale Versuche mit `tsc` und eine Live-Prüfung der Antwort-Köpfe. Befunde:
  **(K1, hoch)** E6 hätte jeden Deploy nach dem Löschen oder Umbenennen einer Seite scheitern lassen: Next prüft die veraltete `validator.ts`
  des anderen A/B-Ordners mit (nur der eigene `dev/types` wird gefiltert); lokal nachgestellt (TS2307). Ohne Seitenänderung fiel es nicht auf
  (doppelte `declare global` in `routes.d.ts` verdeckt `skipLibCheck`). E6 neu: eigene tsconfig je Ordner über `typescript.tsconfigPath`;
  V1 Schritt 4 stellt den Fall nach. Keine der vier Cursor-Prüfungen hatte das gefunden.
  **(K2, mittel)** Admin „Technik“ misst fest `web/.next` – nach E8 leer. E7: aktiver Ordner aus `DDA_NEXT_ORDNER`.
  **(K3, mittel)** `set -e` im Deploy: `grep -c` ohne Treffer endet mit 1 und hätte jeden fehlerfreien Deploy nach dem Build abgebrochen;
  Regeln für den Deploy-Code in E7 (auch: nur POSIX-sh).
  **(K4, niedrig)** V0 entfällt: Maßzahl steht in jedem Deploy-Log (1023 MB am 14.12.), F1 beantwortet – ein Deploy weniger.
  **(K5, niedrig)** Abnahme 2 unterscheidet Deploy-Fehler von anderen Logzeilen.
  **(K6, niedrig)** V1 in Git Bash; `next-env.d.ts` nach den A/B-Tests zurückbauen; `tsc` mit Standard-tsconfig.
  **(K7, niedrig)** Risiko „alte Browser-Tabs“ benannt (wie heute). Geprüft und unkritisch: nginx liefert `/_next/static` nicht aus dem
  Ordner (Antwort-Köpfe von Next), `prebuild` schreibt nur `public/karte/maplibre-gl-worker.mjs` (fällt unter „`git pull` und `public/`“),
  kein anderer Workflow baut auf dem Server (`waechter.yml` ruft nur `website.sh`), kein bestehender `trap` im Deploy-Skript.
- 15.12.2026: **Cursor-Prüfung K1–K7** (`docs/cursor-pruefung-k1-k7-deploy-ohne-luecke-2026-12-15.md`): K1 (eigene tsconfig je Ordner),
  K2 (Umgebungsvariable zur Laufzeit) und K4 (V0 entfällt) tragen. „freigabefähig: nein“ wegen eines mittleren Punkts, eingearbeitet:
  (1) `next-ordner` fehlt beim ersten Umstell-Deploy – nacktes `cat` hätte unter `set -e` vor dem Build abgebrochen; jetzt sicher
  lesen (E7, Checkliste Schritt 3), ebenso `du`/`rm -f`. Niedrig: (2) V0-Reste in F1 gestrichen; (4) Turbopack-Beleg in E6.
  **Nicht übernommen:** (3) Technik-Route soll `next-ordner` lesen – sie bleibt bei `DDA_NEXT_ORDNER`, weil die Variable den
  tatsächlich laufenden Ordner nennt (auch nach Ausweichen), die Datei nur den gewünschten; Begründung in E7.
- 15.12.2026: **Cursor-Schlussurteil** zur Einarbeitung (vom Auftraggeber weitergegeben): „freigabefähig: ja, bulletproof: nein – und das
  ist ok“; Befunde 1/2/4 richtig eingearbeitet, Befund 3 bei `DDA_NEXT_ORDNER` zu lassen richtig. Nachgezogen: veralteter Satz „Platz
  erst nach F1 bekannt“ in den Risiken. Hinweise für die Umsetzung: Anhang C prüft die Checklisten 1:1 gegen den Code; der Plan
  beschreibt den Sollzustand, `deploy.yml`/`website.sh`/`next.config.ts` bleiben bis V1/V3 im Altstand.
- 15.12.2026: **Plan vom Auftraggeber freigegeben.** Beginn V1 (lokal, nichts live).
- 15.12.2026: **V1 fertig (Claude, lokal committet, nichts gepusht).** Umgesetzt: `web/next.config.ts` (distDir + tsconfigPath
  aus `DDA_NEXT_ORDNER`, Allowlist), `web/tsconfig.next-a.json`/`-b.json`, `web/lib/next-ordner.ts`, `web/deploy/website.sh`
  (Ordnerwahl, Checkliste website.sh), `.github/workflows/deploy.yml` (Website-Block nach „Reihenfolge im Deploy“,
  `command_timeout: 20m`, Diagnose-Zeilen), `.github/workflows/diagnose.yml`, Admin-Technik (Route + Ansicht), `.gitignore`,
  ESLint-Ignores. Ergebnisse der V1-Schritte:
  1. Build ohne Variable → `.next`, 71 s, `git status` sauber.
  2. Build nach `.next-a` → 68 s, `.next` unberührt, `git status` sauber (`next-env.d.ts` ist gitignored, verweist danach auf `.next-a`).
  3. `next start -p 3999` aus `.next-a`: `/`, `/magazin`, `/tag/2026-12-15`, `/api/events`, `/orte/4padel`,
     `/guides/weihnachtsmaerkte` → 200; die Startseite trägt die `BUILD_ID` von `.next-a`.
  4. `.next-a/types/validator.ts` auf `app/gibt-es-nicht/page.js` umgebogen (`tsc -p tsconfig.next-a.json` → 2 Fehler, die
     Probe greift). Build nach `.next-b` währenddessen → Exit 0 in 80 s; die Website auf 3999 beantwortete **41 von 41**
     Abfragen (je `/` und `/magazin`, jede Sekunde) mit 200, im Server-Log kein Fehler; `.next/BUILD_ID` und
     `.next-a/BUILD_ID` nach Zeitstempel und Inhalt unverändert. **Damit ist der Kern des Plans lokal belegt.**
  5. Trockenlauf Ordnerwahl als Skript `web/deploy/ordnerwahl-trockenlauf.sh`: 13 von 13 Fällen wie in E2, `next-ordner` unverändert.
  6. `npm test` 1.095/1.095 grün (neu: `tests/next-ordner.test.ts`; `tests/social-bildquellen.test.ts` suchte die alte
     Zeile `npm run build` und erkennt jetzt auch `DDA_NEXT_ORDNER=… npm run build`), `npx tsc --noEmit` grün, `npm run lint`
     unverändert gegenüber vorher (3 Fehler, 1.130 Warnungen, alle schon vorhanden, keiner in geänderten Dateien).
  7. Trockenlauf des echten Deploy-Blocks als Skript `web/deploy/deploy-trockenlauf.sh` (schneidet den Block aus
     `deploy.yml`, läuft mit `dash` unter `set -e`, Attrappen für npm/curl/node/sleep/website.sh): 10 von 10 Fällen –
     erster und zweiter Deploy (E8 löscht `.next`, E5 überspringt `npm ci`), Build scheitert (nichts umgeschaltet),
     Rückfall gelingt bzw. scheitert (je Exit 1, `next-ordner` zurück), Fehlerzählung, gekürztes Log, Paketwechsel mit
     „unsicher“-Meldung; `next-baut` bei keinem Neustart vorhanden und am Ende jeweils weg.
  8. `.next-a`/`.next-b` gelöscht, Build ohne Variable → `next-env.d.ts` zeigt wieder auf `.next`, `git status` sauber.
  Nebenbei gefunden: Turbopack warnte bei `path.join(web, nextName)` in der Technik-Route („Dynamic filesystem access causes
  tracing of the whole project“) → `/* turbopackIgnore: true */` gesetzt, Warnung weg. Variante S ist nicht gebaut (F1 erfüllt).
- 15.12.2026: **V2 – Cursor-Prüfung der Umsetzung** (`docs/cursor-pruefung-umsetzung-deploy-ohne-luecke-2026-12-15.md`):
  „Umsetzung pushfähig: ja“, beide Checklisten Schritt für Schritt belegt, beide Trockenläufe selbst ausgeführt. Drei
  Befunde, alle niedrig, alle eingearbeitet: (1) Trockenlauf ohne Fall „harter Abbruch mitten im Build“ → neue Fälle J
  (Deploy-Shell hart beendet, kein Trap: `next-ordner` bleibt, `next-baut` bleibt stehen, die echte Ordnerwahl aus
  `website.sh` meidet den halb gebauten Ordner), K (nächster Deploy läuft danach normal) und L (siehe 3); jetzt 14
  Prüfungen, alle ok. (2) Diagnose in `deploy.yml` nennt jetzt immer die letzte Startzeile (wie `diagnose.yml`).
  (3) Der Deploy entfernt Leerzeichen/Zeilenumbrüche aus `next-ordner` wie `website.sh` (`tr -d '[:space:]'`, POSIX) –
  sonst hätte ein von Hand bearbeitetes „.next-a “ in den laufenden Ordner gebaut. Tests 1.095/1.095, `dash -n` ok.
- 15.12.2026: Rebase auf den GitHub-Stand (9 Commits der App-Sitzung, ohne Konflikte); danach Tests 1.108/1.108, Build,
  `tsc` und beide Trockenläufe grün. **V3 – Push am 15.12.2026 gegen 13 Uhr** auf ausdrückliche Anweisung des Auftraggebers
  („Jetzt pushen“), also außerhalb des F2-Fensters (Werktag 10–12 Uhr); der Auftraggeber ist erreichbar. F1 unverändert erfüllt.
- 15.12.2026: **V4 – erster Deploy nach der Umstellung** (Run 49533691233, Commit ec769bb, grün). Deploy-Log: „npm ci
  ausgeführt (keine Stand-Datei)“ (erwartet beim ersten Mal, 5 s), „Aktiver Build-Ordner: .next – gebaut wird nach .next-a“,
  Build 45 s, „Neue Fehlerzeilen im Website-Log während npm ci/Build: 0“, „Umgeschaltet: .next → .next-a“, „Website antwortet
  (Ordner .next-a)“. Live-Abfrage von außen (`https://diesdas.events/` und `/magazin`, alle 2–3 s, ab 12:52:53 – `npm ci`
  lief 12:52:44–49 also vorher): während des ganzen Builds 200, **genau eine** Abfrage 502 um 12:53:36, eine Sekunde nach dem
  Umschalten (Neustart-Fenster, wie in Abschnitt 2 vorgesehen), 2 s später wieder 200. Vorher fiel die Website bei jedem Deploy
  rund eine Minute aus. Abnahme: (1) erfüllt; (2) erfüllt, 0 Fehlerzeilen; (4) Diagnose (Run 49534117622): `next-ordner` =
  `.next-a`, letzte Startzeile nennt `.next-a`, `next-baut` fehlt, HTTP 200, Schleife lebt, keine Warnung; (5) Wächter von
  Hand (Run 49534123279): Herzschlag `ergebnis=ok`. (3) **nicht leer:** `?? logs/waechter.txt` – die Herzschlag-Datei des
  Wächters (Ausfallsicherheit), älter als dieser Plan; `.gitignore` ignorierte nur `logs/*.log`. Nachgezogen: `logs/waechter.txt`
  in `.gitignore`, kommt mit dem zweiten Deploy (Abnahme 6). Nebenbei im Website-Log: viele Zeilen „Ort-Foto für … nicht
  geladen: HTTP 400“ – unabhängig von diesem Plan, an die Orte-Sitzung weitergegeben.
- 15.12.2026: **V4 – zweiter Deploy** (Run 49534338555, grün): „npm ci übersprungen (package-lock.json und Node unverändert)“,
  „Aktiver Build-Ordner: .next-a – gebaut wird nach .next-b“, „Alter Build-Ordner .next gelöscht (E8)“, 0 Fehlerzeilen,
  „Umgeschaltet: .next-a → .next-b“, „Website antwortet (Ordner .next-b)“ – **Abnahme 6 erfüllt**. Live-Abfrage jede Sekunde
  von außen, schon vor dem Push gestartet: 58 Abfragen, nur zwei im Neustart-Fenster (12:57:13 `/magazin` 502, 12:57:15 `/` 502),
  sonst 200 – die Lücke ist von rund einer Minute auf etwa 2–3 Sekunden geschrumpft. Diagnose danach (Run 49534637482):
  `next-ordner` = `.next-b`, Startzeile `.next-b`, `next-baut` fehlt, BUILD_ID nur in `.next-a`/`.next-b`, keine Warnung.
  Größen: `.next-a` 308 MB, `.next-b` 309 MB (das alte `.next` hatte 1,1 GB samt Build-Cache) – Platzbedarf weit unter F1.
  Abnahme 3 (`git status` leer): nach `logs/waechter.txt` zeigte die Diagnose noch `logs/website.pid`,
  `logs/website-schleife.pid` (von `website.sh`, ebenfalls alt) und `start_dashboard.sh` (nie im Repo, vermutlich Rest des
  früheren Streamlit-Dashboards). `logs/*.pid` steht jetzt in `.gitignore` (geht mit dem nächsten Push raus);
  `start_dashboard.sh` bleibt bis zur Entscheidung des Auftraggebers liegen. Keine dieser Dateien stammt vom A/B-Bau –
  **Plan abgenommen.** Zeilenangaben zu `deploy.yml` in diesem Plan sind Altstand (Abschnitt 4); maßgeblich ist der Code.
- 15.12.2026: `start_dashboard.sh` auf Wunsch des Auftraggebers entfernt: einmalige Regel im Deploy (nach dem Aufräumen des alten
  Streamlit-Dashboards), die die Datei nur löscht, wenn sie Streamlit startet, und im Log nur die Streamlit-Zeilen mit
  unkenntlichen Werten zeigt (Repo öffentlich). Lokal mit `dash` unter `set -e` geprüft (Streamlit-Datei, fremde Datei, keine Datei).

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

## Anhang B – Nachprüfung für Cursor

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) nach, ob die Befunde aus deinem Bericht
docs/cursor-pruefung-deploy-ohne-luecke-2026-12-12.md im Plan docs/plan-deploy-ohne-luecke-2026-12-12.md richtig
eingearbeitet sind. Ändere nichts außer deinem Bericht.

1. Befunde 1–7: Steht jeder Ersatztext sinngemäß an der richtigen Stelle (V0, E4 + Abnahme 8, E5, E6, E2, V3,
   Rückweg)? Ist etwas verfälscht, verkürzt oder widersprüchlich zum Rest des Plans geworden?
2. Die eigene Ergänzung in E5 (SHA-256 per Python aus dem venv des Servers, weil sha256sum fehlt): stimmig?
3. Lies den Plan danach einmal ganz von vorn: Gibt es neue Widersprüche zwischen Entscheidungen, Schritten (V0–V4),
   Abnahme, Risiken, Rückweg und Historie?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-deploy-ohne-luecke-2026-12-12.md: nummerierte Befunde mit Schwere
(hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext, am Ende „Plan umsetzungsreif: ja/nein“ – „ja“ nur, wenn kein
Befund mit Schwere hoch oder mittel offen ist.
```

## Anhang D – Prüfauftrag für Cursor (eigene Nachprüfung S1–S10)

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) den Plan docs/plan-deploy-ohne-luecke-2026-12-12.md
erneut. Nach deiner Nachprüfung (docs/cursor-nachpruefung-deploy-ohne-luecke-2026-12-12.md) hat Claude den Plan
selbst durchgesehen und Ergänzungen S1–S10 eingebaut (Historie, letzter Eintrag; Änderungen in E2, E3, E4, E7, E8,
E9, V1, V2, Abnahme 4 und Risiken). Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg (Datei und
Zeile oder Next-Quelltext unter web/node_modules/next, Version 16.4.6).

Lies dazu: den Plan ganz, .github/workflows/deploy.yml, web/deploy/website.sh, web/vitest.config.ts,
web/node_modules/next/dist/build/index.js (Z. 600–640), und was du für distDir/BUILD_ID brauchst.

Prüfe:
1. Stimmen die neuen Aussagen sachlich? Insbesondere: Leert next build seinen Ordner bis auf cache, dev,
   diagnostics, lock, trace (E9)? Liegt BUILD_ID nach jedem erfolgreichen Build direkt in <distDir>/ und taugt sie
   als Erfolgsmerkmal (E3) und als Startprüfung in website.sh (E2)? Ist die Platzrechnung (Dauerbedarf ≈ doppelt,
   Regel dreifach als Reserve) richtig?
2. E4: Sind 6 Versuche à 5 s sinnvoll (Kaltstart, curl-Timeout, Gesamtdauer des Deploys)? Ist die Aussage zum
   Rückfall nach npm ci richtig und ausreichend behandelt?
3. E8 und abgespeckte Variante (S): Kann eine Löschregel je den aktiven oder den Rückfall-Ordner treffen? Ist die
   Reihenfolge (löschen vor dem Build, Cache-Löschen nach dem Umschalten) widerspruchsfrei mit E3/E4?
4. E2: Ausweichen auf .next, wenn BUILD_ID fehlt – kann das zu einem schlechteren Zustand führen als heute (z. B.
   .next schon gelöscht nach E8)? Was passiert dann genau?
5. E7 Fehlerzählung: Ist „Zeilenzahl vor npm ci, neue Error/⨯-Zeilen nach dem Build“ zuverlässig genug, auch mit
   log_rotieren (website.sh)?
6. Risiken: Ist die Begründung zur alten Schleife beim ersten Umstell-Deploy (Bash hat case und schleife() schon
   eingelesen) richtig?
7. Gesamtlektüre: neue Widersprüche zwischen Entscheidungen, Schritten V0–V4, Abnahme, Risiken, Historie? Offene
   Fragen außer F1/F2?

Schreibe den Bericht nach docs/cursor-pruefung3-deploy-ohne-luecke-2026-12-12.md: nummerierte Befunde mit Schwere
(hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext, am Ende „Plan umsetzungsreif: ja/nein“ – „ja“ nur, wenn kein
Befund mit Schwere hoch oder mittel offen ist.
```

## Anhang E – Kurz-Nachprüfung für Cursor (Prüfung 3 eingearbeitet)

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) kurz nach, ob die Befunde deiner Prüfung 3
(docs/cursor-pruefung3-deploy-ohne-luecke-2026-12-12.md) richtig in docs/plan-deploy-ohne-luecke-2026-12-12.md
eingearbeitet sind (Historie, Eintrag 14.12.2026; Änderungen in E2, E3, E4, E9, V1 Schritt 5, Rückweg, Status).
Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg (Datei und Zeile).

Prüfe:
1. Befunde 1–6: jeweils eingearbeitet ja/nein, sinngleich mit deinem Ersatztext?
2. Neue Ergänzung von Claude in E2: ~/bin/next-baut (Deploy schreibt vor dem Build den Zielordner hinein, löscht
   die Datei per trap … EXIT; website.sh lässt diesen Ordner beim Ausweichen aus). Schließt das die Lücke „halb
   gebauter Ordner hat schon BUILD_ID“? Kann eine veraltete next-baut oder ein Wettlauf (website.sh liest, während
   der Deploy schreibt/löscht) zu einem schlechteren Zustand führen? Passt trap EXIT zum Deploy-Skript
   (.github/workflows/deploy.yml, SSH-Block mit set -e)?
3. Ausweich-Reihenfolge in E2 (anderer A/B-Ordner, dann .next; 60-s-Warten): widerspruchsfrei mit E3, E4 (Rückfall
   schreibt next-ordner zurück), E8 und Variante S? Kann das Ausweichen eine ältere Version starten, ohne dass das im
   Log oder in der Diagnose auffällt?
4. Neue Widersprüche oder offene Fragen außer F1/F2?

Schreibe den Bericht nach docs/cursor-nachpruefung3-deploy-ohne-luecke-2026-12-12.md: nummerierte Befunde mit
Schwere (hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext, am Ende „Plan umsetzungsreif: ja/nein“ – „ja“ nur,
wenn kein Befund mit Schwere hoch oder mittel offen ist.
```

## Anhang F – Schlussblick für Cursor (Nachprüfung 3 eingearbeitet)

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) kurz nach, ob die Befunde deiner Nachprüfung 3
(docs/cursor-nachpruefung3-deploy-ohne-luecke-2026-12-12.md) richtig in docs/plan-deploy-ohne-luecke-2026-12-12.md
eingearbeitet sind (Historie, zweiter Eintrag 14.12.2026; Änderungen in E2 „Bau-Markierung“, E7, V1 Schritt 5,
Abnahme 4, Stand). Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg (Datei und Zeile).

Prüfe:
1. Befunde 1–3: jeweils eingearbeitet ja/nein, sinngleich?
2. Claudes Abweichung: Zeitstempel in next-baut statt Dateialter, Vergleich mit Bash-eigenem printf '%(%s)T' -1.
   Trägt das (Bash-Version auf dem Server unbekannt, %(…)T gibt es ab Bash 4.2; Debian 12 hat Bash 5.2)? Was passiert
   bei kaputtem Inhalt (leer, ohne Zahl)? Muss das im Plan stehen?
3. Ist die Reihenfolge im Deploy jetzt eindeutig: Trap setzen → next-baut schreiben → npm run build → next-baut
   löschen → BUILD_ID prüfen → next-ordner schreiben → neustart → E4-Prüfung → (Variante S: Cache löschen)?
4. Neue Widersprüche oder offene Fragen außer F1/F2?

Schreibe den Bericht nach docs/cursor-schlussblick-deploy-ohne-luecke-2026-12-12.md: nummerierte Befunde mit
Schwere (hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext, am Ende „Plan umsetzungsreif: ja/nein“ – „ja“ nur,
wenn kein Befund mit Schwere hoch oder mittel offen ist.
```

## Anhang G – Prüfauftrag für Cursor (eigene Gesamtprüfung K1–K7)

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) die Änderungen aus Claudes eigener Gesamtprüfung im Plan
docs/plan-deploy-ohne-luecke-2026-12-12.md (Historie, Eintrag „Eigene Gesamtprüfung (Claude)“ 15.12.2026; geändert: E6, E7,
E9, F1, V0, V1, V3, Abnahme 2, Risiken). Ändere nichts außer deinem Bericht. Jeder Befund braucht einen Beleg (Datei und
Zeile, Next-Quelltext unter web/node_modules/next, Version 16.4.6).

Prüfe:
1. K1/E6: Stimmt, dass next build nur den eigenen <distDir>/dev/types aus der Typprüfung filtert
   (lib/typescript/runTypeCheck.js) und eine veraltete validator.ts eines anderen eingeschlossenen Ordners den Build
   scheitern lässt? Trägt die Lösung typescript.tsconfigPath mit tsconfig.next-a.json / tsconfig.next-b.json
   („extends“ + eigenes include)? Gilt tsconfigPath wirklich für Typprüfung, das Nachtragen fehlender Einträge und die
   Pfad-Aliase @/* – auch unter Turbopack (prüfe, woher Turbopack die Aliase liest)? Bleibt git status sauber? Was
   passiert mit next-env.d.ts?
2. K2/E7: Admin-Technik-Route (web/app/api/admin/technik/route.ts) – ist DDA_NEXT_ORDNER zur Laufzeit im Next-Prozess
   verfügbar (website.sh exportiert sie vor next start)?
3. K3/E7: Sind die set -e-Regeln vollständig? Gibt es im geplanten Deploy-Block weitere Befehle, die regulär mit
   Code ≠ 0 enden (z. B. [ … ] && … als letzter Befehl, grep ohne Treffer, kill auf tote PID, cmp)?
4. K4: Ist der Wegfall von V0 vertretbar (Maßzahl aus deploy.yml Z. 73 in jedem Deploy-Log)?
5. Neue Widersprüche oder offene Fragen außer F2?

Schreibe den Bericht nach docs/cursor-pruefung-k1-k7-deploy-ohne-luecke-2026-12-15.md: nummerierte Befunde mit Schwere
(hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext, am Ende „Plan freigabefähig: ja/nein“ – „ja“ nur, wenn kein
Befund mit Schwere hoch oder mittel offen ist.
```

---

## Anhang C – Prüfauftrag für Cursor (Umsetzung V1)

```text
Du prüfst im Projekt DiesDasDüsseldorf (Ordner C:\Claude_DDD) die lokale Umsetzung (V1) des freigegebenen Plans
docs/plan-deploy-ohne-luecke-2026-12-12.md gegen den Plan. Die Umsetzung ist lokal committet, nicht gepusht (jeder Push
auf den Hauptbranch ist ein Live-Deploy – also nicht pushen). Ändere nichts außer deinem Bericht. Jeder Befund braucht
einen Beleg (Datei und Zeile; Next-Quelltext unter web/node_modules/next, Version 16.4.6).

Geänderte Dateien: web/next.config.ts, web/tsconfig.next-a.json, web/tsconfig.next-b.json, web/lib/next-ordner.ts,
web/deploy/website.sh, .github/workflows/deploy.yml, .github/workflows/diagnose.yml, web/app/api/admin/technik/route.ts,
web/app/admin/technik/ansicht.tsx, web/.gitignore, web/eslint.config.mjs, Tests web/tests/next-ordner.test.ts und
web/tests/social-bildquellen.test.ts, Trockenläufe web/deploy/ordnerwahl-trockenlauf.sh und web/deploy/deploy-trockenlauf.sh.
Die Ergebnisse von V1 stehen in der Historie (Eintrag „V1 fertig“).

Prüfe:
1. Abschnitt 3, „Checkliste website.sh“: jeden Schritt einzeln gegen web/deploy/website.sh (ordner_erlaubt,
   ordner_waehlen, schleife). Insbesondere: next-baut unlesbar (leer, ohne Zahl) und veraltet (> 45 min) → ignoriert mit
   Meldung; Ausweich-Reihenfolge; der Ordner aus next-baut wird nie gewählt, außer er ist der Primärordner; kein gebauter
   Ordner → 60 s warten statt Start; website.sh schreibt next-ordner nie; DDA_NEXT_ORDNER wird vor next start
   exportiert; feste absolute Pfade statt $HOME (die WEBSITE_*-Variablen dienen nur dem Trockenlauf).
2. Abschnitt 3, „Reihenfolge im Deploy“: alle 11 Schritte einzeln gegen den Website-Block in deploy.yml. Insbesondere:
   next-ordner sicher gelesen (2>/dev/null || true, fehlt beim ersten Mal); next-baut gesetzt vor dem Build, gelöscht
   direkt nach dem Build und vor dem Umschalten, Trap für Abbruch; Erfolg = Exit 0 UND BUILD_ID; next-ordner atomar
   (tmp + mv); E4-Schleife (5 s, bis 6 Versuche, 5 s Abstand, „/“); Rückfall schreibt den vorigen Namen, startet neu,
   Exit 1 in beiden Fällen; „unsicher“-Hinweis nach Paketwechsel; E5 (Prüfwert per venv-Python, .dda-stand nur nach
   Erfolg, Gründe im Log); E8-Schutzregel (.next nur löschen, wenn der aktive A/B-Ordner eine BUILD_ID hat);
   command_timeout: 20m.
3. set -e (deploy.yml setzt es vor dem Block): Gibt es im Block einen Befehl, der regulär mit Code ≠ 0 endet und so den
   Deploy abbricht (grep -c ohne Treffer, [ … ] && … als letzter Befehl, cat auf fehlende Datei, wc auf fehlende Datei,
   Arithmetik mit leerem Wert)? Nur POSIX-sh (keine [[ ]], kein local, keine Arrays, kein printf -v)?
4. E6: next.config.ts – Allowlist, distDir, typescript.tsconfigPath nur für A/B; tsconfig.next-a/-b.json schließen nur die
   eigenen Typen ein und erben paths/@/* aus tsconfig.json. Gilt tsconfigPath unter Turbopack auch für die Aliase?
5. E7: Technik-Route misst den Ordner aus DDA_NEXT_ORDNER (über lib/next-ordner.ts, gleiche Allowlist wie
   next.config.ts) – ist das turbopackIgnore-Kommentar an der richtigen Stelle und wirkungslos auf das Ergebnis?
   diagnose.yml und die Diagnose-Zeilen in deploy.yml: aktiver Ordner, next-baut, Warnung bei Ausweichen – korrekt
   auch, wenn website.log fehlt oder noch keine Startzeile mit Ordner hat?
6. Führe beide Trockenläufe selbst aus (Git Bash, aus C:\Claude_DDD): bash web/deploy/ordnerwahl-trockenlauf.sh und
   bash web/deploy/deploy-trockenlauf.sh. Decken sie die Fälle des Plans ab? Fehlt ein Fall, der auf dem Server
   auftreten kann (z. B. Abbruch durch command_timeout mitten im Build, website.sh-Neustart während next-baut steht)?
7. Erster Deploy nach dem Push (V3): Reihenfolge laut deploy.yml – wird website.sh vor dem Build kopiert? Läuft die alte
   Website während des ersten Builds aus .next weiter, und startet sie nach dem Umschalten aus .next-a?
8. Abweichungen zwischen Plan und Code, die nicht in der Historie stehen.

Schreibe den Bericht nach docs/cursor-pruefung-umsetzung-deploy-ohne-luecke-2026-12-15.md: nummerierte Befunde mit
Schwere (hoch/mittel/niedrig), Beleg und wörtlichem Ersatztext (Code), am Ende „Umsetzung pushfähig: ja/nein“ – „ja“
nur, wenn kein Befund mit Schwere hoch oder mittel offen ist.
```
