# Cursor-Nachprüfung: Plan Etappe A2 nach AP1–AP8 (29.12.2026)

Grundlage: Bericht `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a2-plan-2026-12-29.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 9 und Historie „29.12.2026 – Cursor-Planprüfung Etappe A2“, Anhang W. Quelltext: `web/cache-speicher.cjs`, `.github/workflows/deploy.yml`, `web/deploy/website.sh`, Next 16.4.6 `file-system-cache.js`, `build/index.js` (Z. 1232 `NEXT_PHASE`, Z. 1233 `createStaticWorker`, Z. 1720 `writeBuildId`, Z. 1960 statische Seiten), `lib/worker.js`, `export/worker.js`, `route-cache-key.js`, `normalize-page-path.js`. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `c3c45a5`. Code und Plan unverändert. Nicht committet.

Maßstab wie bei der Planprüfung: **Plan baubar: ja** nur ohne offenen Befund hoch oder mittel.

## Stand der Befunde

### AP1 · erledigt · E18 R1 und R2, Erwartung

R1 löscht eine ungeschützte `noindex`-Seite, sobald die letzte Erneuerung mehr als 15 Minuten zurückliegt, unabhängig davon, wie oft sie davor abgerufen wurde. Ein Crawler, der vergangene Events regelmäßig holt, setzt die Datei-Zeit zwar neu, der nächste Lauf sechs Stunden später sieht die Seite trotzdem als älter als 15 Minuten und löscht sie. Der Bestand hängt nicht mehr an einer Tages- oder Wochenfrist, die jeder Abruf zurücksetzt. Die Folge steht offen im Plan: Ein Abruf einer `noindex`-Seite ist meist `MISS`, der Bestand zwischen zwei Läufen sind die in sechs Stunden abgerufenen `noindex`-Seiten. Die Erwartung ist an das Log gebunden, keine feste Zusage von 4.900 Seiten.

R2 bleibt an der Datei-Zeit. Für indexierbare Laufzeit-Seiten ist das die letzte Erneuerung. Seiten der Sitemap, die öfter als alle sieben Tage abgerufen und dabei erneuert werden, bleiben gespeichert. `/rss` ist `noindex`, hat aber einen Build-Eintrag und bleibt über E18 geschützt.

Eine Seite, die weniger als 15 Minuten vor dem Lauf erneuert wurde, bleibt bis zum nächsten Lauf. Das widerspricht der Unabhängigkeit von der Abrufhäufigkeit nicht in einem Maß, das L3 zurückbringt: Der Lauf kommt erst sechs Stunden später wieder.

### AP2 · erledigt · E18 Schutzregel, Ablage, Abnahme

Geschützt ist jeder Eintrag, zu dessen Pfad nach `/$/` die Datei `server/app/<Pfad>.html` gehört. Das gilt für alle vorgerenderten Seiten, nicht nur für die 50 Event-Seiten. Die Abnahme prüft zusätzlich `/heute` oder `/impressum`.

Die Zuordnung trifft die Ablage von Next 16.4.6. `getRouteCacheKey` hängt `normalizePagePath(pathname)` an. Für `/` wird daraus `/index`, der Dateiname im `route-cache` endet auf `/$/index.html`. Der Build schreibt die Startseite nach `server/app/index.html` (`export/worker.js`: `path === '/'` → `index.html`). Für `/heute` ist der Teil nach `/$/` gleich `heute`, die Build-Datei `server/app/heute.html`. `path.posix.join` legt auch einen Namen mit führendem Schrägstrich unter `server/app` ab. Dieses Projekt setzt keinen `adapterPath`; der Build schreibt die Seeds deshalb nach `server/app`, nicht direkt in den `route-cache`.

Sonderzeichen im Pfad stehen auf beiden Seiten gleich, weil Build und Laufzeit denselben Seitenpfad normalisieren. Ein Eintrag ohne passende `.html` unter `server/app` bleibt ungeschützt; das sind die zur Laufzeit erzeugten Event-Seiten, für die R1 und R2 gelten. Etappe B ist als spätere Abwägung vermerkt.

### AP3 · erledigt · E19a, Abnahme

E19a sagt, dass das Löschen der Datei den 50-MB-Speicher nicht leert, dass Next den vollständigen Speichereintrag weiter ausliefert und dass die Tag-Prüfung auch dort läuft. Die Abnahme der `noindex`-Seite verlangt den `MISS` erst nach einem Neustart ohne Deploy. Das Leeren des Arbeitsspeichers bleibt bewusst aus.

### AP4 · erledigt · E17, `build/index.js`, `lib/worker.js`

`NEXT_PHASE` reicht als Sicherung, auch in den Build-Workern. `build/index.js` setzt `process.env.NEXT_PHASE = "phase-production-build"` in Z. 1232, unmittelbar vor `createStaticWorker` in Z. 1233. Der Worker kopiert `process.env` beim Start (`lib/worker.js` Z. 80–81, Start in Z. 160). `isPageStatic` und damit der Cache-Handler laufen erst danach im Worker (Z. 1415). `next start` setzt diese Phase nicht.

`BUILD_ID` ist die zweite Sicherung nur für den Anfang des Builds. `cleanDistDir` löscht die alte Datei zu Beginn (Z. 625–632). Geschrieben wird die neue erst in Z. 1720, die statischen Seiten folgen in Z. 1960. Ab Z. 1720 existiert `BUILD_ID` also schon, während der Build noch läuft. Der Satz in E17, sie fehle „bis zum Schluss“, trifft nicht zu (AQ1). Weil E17 beide Bedingungen verlangt und `NEXT_PHASE` in den Workern gesetzt ist, startet der Zeitgeber im Build trotzdem nicht. Schritt 1 prüft `NEXT_PHASE` vor `createStaticWorker` und verbietet den Zeitgeber bei dieser Phase und ohne `BUILD_ID`.

### AP5 · erledigt · Abschnitt 9, Ablage

Die drei Sätze stimmen jetzt mit dem Quelltext: Arbeitsspeicher zuerst; fehlende `.html`, `.meta` oder verlangte `.rsc` ergeben keinen Eintrag; fehlende Segmente schluckt `get()` einzeln. Der Rückfall auf `server/app` und `routeCacheLastModified` stehen dabei. Die Quelltext-Prüfung in Schritt 1 nennt beides.

### AP6 · erledigt · E17, E19

Der Lauf ist asynchron, gibt nach jedem Eintrag die Ereignisschleife frei und pausiert alle 200 Einträge. Unmittelbar vor dem Löschen der `.html` prüft E19 Vorhandensein und Alter erneut. Vor `.meta`, `.rsc` und `.segments/` prüft er noch einmal, dass keine neue `.html` entstanden ist. Das Restfenster zwischen zweiter Prüfung und dem Löschen der übrigen Dateien ist benannt: Fehlt dem neuen Eintrag danach eine Datei, liefert `get()` keinen Eintrag, der nächste Abruf heilt ihn. Eine halbe oder falsche Seite entsteht daraus nicht.

### AP7 · erledigt · E20

E20 steht im Erfolgszweig nach „Website antwortet“ und vor der Kartenprüfung, nie im Rückfall-Zweig, nicht in `website.sh`. Der Abbruch ist beschrieben: vor der Antwortprüfung kein Löschen; danach ist ein Abbruch für die laufende Website folgenlos; ein späteres Ende der Kartenprüfung setzt den Ordner nicht zurück. Die Kartenprüfung im heutigen `deploy.yml` endet nicht mit `exit 1`.

### AP8 · erledigt · E21, Abnahme

`AUFRAEUMEN_AKTIV` gilt für E17–E19, Rückweg `false` plus Deploy. E20 hat den eigenen Rückweg, den Löschschritt zu entfernen. Die Abnahme prüft die Tag-Datei, eine vorgerenderte Seite außerhalb der Startmenge und die `noindex`-Seite nach Neustart.

## Zu den Nachprüffragen

**1. AP1.** R1 löst das Problem aus L3. Die Folge `MISS` ist benannt. R2 an der Datei-Zeit bleibt richtig.

**2. AP2.** Die Regel schützt die vorgerenderten Seiten, einschließlich `/` über `index`. Ein fehlender Fall für den heutigen Bestand ist nicht zu sehen.

**3. AP4.** `NEXT_PHASE` und `BUILD_ID` zusammen reichen, auch in den Workern. `BUILD_ID` allein reichte nicht bis zum Ende des Builds.

**4. AP6/E19.** Die zwei Prüfungen und das Restfenster sind richtig beschrieben.

**5. E20.** Die Bedingungen reichen. `deploy.yml` setzt `$AKTIV` auf `.next-a`, `.next-b` oder sonst `.next` (Z. 393–396) und baut nach dem jeweils anderen A/B-Ordner. `$AKTIV` und `$ZIEL` sind danach verschieden. Beim ersten Deploy nach der Umstellung ist `$AKTIV` gleich `.next`. `.next` ist keiner der beiden Build-Ordner, deshalb unterbleibt `rm -rf`. Das ist sicher: Nach dem Umschalten läuft die Website aus `$ZIEL`, und `.next` ist nicht der aktive Ordner. Sobald A/B läuft, löscht der bestehende Schritt E8 den ganzen Ordner `.next` (Z. 402–406). Der Befehl läuft nach `cd web` (Z. 339), der relative Pfad `$AKTIV/server/route-cache` trifft den Build-Ordner. `BUILD_ID`, `server/app` und `cache/` bleiben.

**6. Neue Punkte.** Ein niedriger Punkt zur falschen Begründung bei `BUILD_ID` (AQ1). Er verhindert den Bau nicht, weil die Sicherung `NEXT_PHASE` trägt.

## Befunde

### AQ1 · niedrig · E17 Z. 860–861 · `build/index.js` Z. 625–632, Z. 1232–1233, Z. 1720 und Z. 1960

E17 nennt `BUILD_ID` als zweite Sicherung und begründet sie damit, die Datei fehle im Build bis zum Schluss. Next löscht die alte `BUILD_ID` zu Beginn des Builds, schreibt die neue aber in Z. 1720, vor dem Erzeugen der statischen Seiten in Z. 1960. In diesem späteren Teil des Builds existiert die Datei. Der Deploy-Kommentar in `deploy.yml` Z. 408 sagt dasselbe: Next schreibt `BUILD_ID` schon mitten im Build.

Die Sicherung gegen einen Lauf im Build ist `NEXT_PHASE`. Sie wird vor dem Start des Workers gesetzt und an den Worker vererbt. `BUILD_ID` hilft nur, solange die neue Datei noch fehlt.

Vorschlag: In E17 den Satz auf den Zeitpunkt korrigieren. `BUILD_ID` fehlt nach dem Leeren des Zielordners bis Z. 1720, nicht bis zum Ende des Builds. Die Bedingung bleibt, weil sie den frühen Teil zusätzlich absichert. Die tragende Prüfung bleibt `NEXT_PHASE` ungleich `phase-production-build`.

## Urteil

AP1 bis AP8 sind im überarbeiteten Abschnitt 9 eingearbeitet. AQ1 korrigiert eine Begründung, ändert die geforderte Sicherung aber nicht.

Plan baubar: ja
