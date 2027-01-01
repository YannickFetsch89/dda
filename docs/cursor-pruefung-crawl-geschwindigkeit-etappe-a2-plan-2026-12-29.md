# Cursor-Prüfung: Plan Etappe A2, Aufräumen des Seiten-Speichers (29.12.2026)

Grundlage: `CLAUDE.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (E15, E16, Abschnitt 9, Historie ab „29.12.2026 – Befund L3“, Anhang V), `web/cache-speicher.cjs`, `.github/workflows/deploy.yml` (Umschalten, Antwortprüfung, Rückfall), `web/deploy/website.sh`, Next 16.4.6 `file-system-cache.js` (`get`, `set`, `promoteSeed`, `getFilePath`) und `route-cache-key.js`. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `bcac5f5`. Code und Plan unverändert. Nicht committet.

Live-HTML am 29.12.2026, nur lesend: zwei vergangene Event-Seiten, eine kommende Event-Seite, `/rss`, `/heute`, `/impressum`, `/guides`.

Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offene Befunde hoch oder mittel.

## Was an den Annahmen stimmt

Der Pfad stimmt. `route-cache-key.js` setzt `ROUTE_CACHE_DIRECTORY` auf `route-cache` und den Schlüssel auf `/route-cache/<kind>/<sha256(sourceRoute)>/$/<Pfad>`. `getFilePath` legt Schlüssel mit diesem Anfang unter `serverDistDir` ab, also unter `<distDir>/server/route-cache/…`. Die ältere Formulierung in E15 („Build-Kennung“) ist in Abschnitt 9 durch „Hash je Route“ ersetzt.

`get()` liest bei `APP_PAGE` zuerst `${readKey}.html` (Z. 168–170). Fehlt die `.html` und gibt es keinen Build-Stand, wirft das Lesen, der `catch` gibt `null` zurück (Z. 268–272). Fehlt die `.meta`, scheitert `JSON.parse` bzw. das Lesen ebenso. Fehlt die `.rsc`, und `get()` verlangt sie (`!isFallback && (!isRoutePPREnabled || postponed == null)`, Z. 226–227), gilt dasselbe. Ein Eintrag ohne `.html` wird nicht ausgeliefert.

Für die Startmenge gibt es den Build-Eintrag unter `server/app/…`. Fehlt die `.html` im `route-cache`, liest `get()` den Stand aus `server/app`, sofern `meta.routeCache.key` zum Schlüssel passt (Z. 126–146). `promoteSeed` kopiert diesen Stand danach in den `route-cache` und schreibt die `.html` zuletzt (Z. 348–377).

`set()` schreibt bei einer Laufzeit-Seite die `.html` und die `.meta` neu. Die `.meta` einer normalen Erneuerung enthält kein `routeCacheLastModified`. `get()` nimmt dann die mtime der `.html` (Z. 230). Ein Abruf innerhalb der 10 Minuten schreibt die Datei nicht neu. Ein Abruf danach erneuert und setzt das Änderungsdatum. Für R2 und R3 auf sieben bzw. vierzehn Tage reicht diese Genauigkeit, solange das Alter die letzte Erneuerung meint.

R1 trifft die live ausgelieferte Kennzeichnung. Am 29.12.2026 trugen `/event/musik/ebi-mitsubishi-electric-halle-2026-11-15` und `/event/musik/soulport-funk-soul-revue-ratinger-hof-ratinger-hof-2026-11-22` genau `<meta name="robots" content="noindex, follow"/>` bei Byte 1364 bzw. 1393. Das Muster `name="robots" content="noindex` lag in den ersten 8 KB. Eine kommende Event-Seite trug `index, follow, max-video-preview:…` und das Muster nicht. `/rss` trug dasselbe `noindex, follow` bei Byte 1410.

E20 hält die Bedingungen aus LV4 ein, soweit der Plantext reicht: Löschen in `deploy.yml` nach „Website antwortet“ (Z. 456–457), nur der dann inaktive Ordner, `BUILD_ID`, `server/app` und `cache/` bleiben, kein Eintrag in `website.sh`, kein Lauf im Rückfall-Zweig (Z. 458–473, `exit 1`). `website.sh` weicht nur aus, wenn dem gewünschten Ordner die `BUILD_ID` fehlt (Z. 93–110). E20 lässt diese Datei stehen.

Ein Lauf über etwa 14.000 Einträge alle sechs Stunden ist von der Menge her klein: ein `stat`, bei R1 höchstens 8 KB Lesen, gelegentlich wenige `unlink`. Das trägt, wenn der Lauf die Ereignisschleife freigibt (AP6).

## Befunde

### AP1 · hoch · Plan Abschnitt 9, R1 und R2, Z. 846–847 und Z. 859–862, Erwartung Z. 880–882 · `file-system-cache.js` `get()` Z. 230, `set()` Z. 424 · Historie L3

R1 und R2 nehmen das Änderungsdatum der `.html` als Alter. Der Plan setzt dieses Datum mit „zuletzt abgerufen“ gleich, auf 10 Minuten genau. Das trifft nur die letzte Erneuerung. Jeder Abruf nach mehr als 10 Minuten schreibt die Dateien neu und setzt das Datum zurück.

L3 hält fest, dass Crawler auch vergangene Event-Adressen weiter abrufen. Eine `noindex`-Seite, die mindestens einmal am Tag erneuert wird, bleibt jünger als ein Tag. R1 löscht sie nicht. Dieselbe Seite, mindestens einmal in sieben Tagen erneuert, bleibt auch unter R2 liegen. Die Erwartung, R1 entferne dauerhaft etwa 4.900 Seiten und etwa 1,1 GB, folgt aus der Regel nicht. Nach dem Löschen legt der nächste Abruf die Seite wieder an. Bleibt der Abrufabstand unter einem Tag, wächst der Ordner wieder auf denselben Bestand.

Die eine Tagesfrist für wiederholte Abrufe am selben Tag und das Ziel, den Bestand vergangener Events klein zu halten, widersprechen sich, solange das Alter an der letzten Erneuerung hängt. Für `noindex`-Seiten ist die Geschwindigkeit nach dem Plan selbst unerheblich.

Vorschlag: R1 vom Änderungsdatum lösen. Entweder `noindex`-Seiten bei jedem Lauf löschen, sobald sie älter als die Frist für den Arbeitsspeicher und die laufende Erneuerung sind, oder das Alter ab dem ersten Speichern dieser `noindex`-Fassung zählen und bei einer Erneuerung nicht zurücksetzen. Die Erwartung in Abschnitt 9 an den gemessenen Abrufabstand binden. R2 für indexierbare Seiten kann beim Änderungsdatum bleiben: Seiten der Sitemap, die Google öfter als alle sieben Tage abruft, sollen gespeichert bleiben.

### AP2 · mittel · Plan E18 Z. 865–866, Abnahme Z. 902–903 · `get()` Z. 126–146, `promoteSeed` Z. 330–377 · Live-Köpfe `/heute`, `/impressum`, `/guides`, `/rss`

E18 schützt „Einträge mit Build-Eintrag in `server/app/…`“ und setzt in Klammern „Startmenge“. Die Startmenge sind die 50 Event-Seiten aus `generateStaticParams`. Der Build legt aber viele weitere Seiten unter `server/app` ab. Live am 29.12.2026 kamen `/heute`, `/impressum`, `/guides` und `/rss` mit `x-nextjs-prerender: 1`. Nach dem ersten Abruf kopiert `promoteSeed` sie in den `route-cache`. `/heute` trug `stale-while-revalidate=3000`, `/impressum` denselben langen Kopf wie die Event-Seiten (`1209000`).

Hängt der Schutz nur an der Liste der 50 Event-Adressen, löscht R1 `/rss` (`noindex`, Meta in den ersten 8 KB) und R2 jede vorgerenderte Seite, deren `route-cache`-Kopie sieben Tage alt ist. Fehlt die Kopie, liest Next den Build-Stand aus `server/app` und erneuert danach. Bei einer Event-Seite der Startmenge kann dieser Stand bis zu Tage alt sein und innerhalb von `expire` (14 Tage) noch ausgeliefert werden. Deshalb lässt E18 diese Einträge zu Recht stehen. Dieselbe Rückfallregel gilt für jede andere Seite mit Build-Eintrag.

`/tag/2026-11-01` kam in dieser Stichprobe mit `x-nextjs-postponed: 1` und `private, no-store`. Solche Antworten liegen nicht als vollständige Seite im `route-cache`. Die Guide-Details sind auf diesem Stand noch nicht umgestellt (Etappe B). Sobald sie wie die Event-Seiten zur Laufzeit im `route-cache` landen und keine Build-Datei haben, macht R2 den nächsten seltenen Abruf zum `MISS`. Das ist für Etappe B dieselbe Abwägung wie bei den Event-Seiten und gehört vor dem Bau von B in den Plan. Für den heutigen Bestand ist der fehlende Satz der Schutz aller Build-Einträge, nicht nur der Startmenge.

Vorschlag: In E18 die Klammer „Startmenge“ streichen. Geschützt ist jeder Eintrag, zu dessen Pfad nach `/$/` eine Datei `server/app/<Pfad>.html` gehört. Die Abnahme prüft zusätzlich `/heute` oder `/impressum`: nach dem Lauf weiter `HIT` oder `STALE`, nicht der kalte Build-Stand.

### AP3 · mittel · Plan E17–E19, Abnahme Z. 902–903 · `file-system-cache.js` `get()` Z. 111–116 und Z. 275–291 · `config-shared.js` `cacheMaxMemorySize` 50 MB

`get()` liest zuerst `FileSystemCache.memoryCache`. Ein Treffer dort geht nicht auf die Platte. Das Aufräumen löscht nur Dateien. Eine Seite, die noch im Arbeitsspeicher liegt, liefert Next weiter aus, bis der Eintrag aus den 50 MB verdrängt ist (etwa 220 Event-Seiten). Die ausgelieferte Fassung ist der vollständige Speichereintrag, keine halbe Seite.

Die Tag-Prüfung läuft nach dem Laden, auch beim Treffer im Arbeitsspeicher (Z. 275–291). Eine Admin-Verwerfung bleibt wirksam, solange der Speichereintrag die Tags und `lastModified` trägt. Ist der Speicher leer und die Datei gelöscht, ist der Abruf ein `MISS`, die Seite entsteht neu. Die Tag-Datei unter `<distDir>/cache/` bleibt unberührt, solange der Lauf nur `server/route-cache` betritt.

Die Abnahme verlangt, eine `noindex`-Seite sei nach dem Aufräumen beim ersten Abruf `MISS`. Liegt dieselbe Seite noch im Arbeitsspeicher, kommt `HIT` oder `STALE`, obwohl die Datei fehlt. Der Prüfpunkt wäre dann falsch rot, oder ein zweiter Abruf derselben Adresse kurz vor dem Lauf hält sie im Speicher.

Vorschlag: Im Plan festhalten, dass das Löschen der Datei den Arbeitsspeicher nicht leert und die Auslieferung bis zur Verdrängung aus dem Speicher kommt. Die Abnahme nimmt eine `noindex`-Seite, die seit dem letzten Abruf aus dem 50-MB-Speicher gefallen ist, oder prüft nach einem Neustart. Den Speicher beim Aufräumen zu leeren, ist nicht nötig.

### AP4 · mittel · Plan E17 Z. 853–857, Schritt 2 · `web/next.config.ts` `cacheHandler` · `next/dist/build/utils.js` `isPageStatic` Z. 668–675

`cache-speicher.cjs` ist der `cacheHandler`. Next legt den Handler auch beim Build an: `isPageStatic` ruft `createIncrementalCache` mit demselben `cacheHandler` auf. Der Konstruktor von `DddCacheSpeicher` läuft damit im Build-Prozess, nicht nur bei `next start`.

E17 setzt den ersten Lauf 15 Minuten nach dem Start. Ein Server-Build dieses Deploys kann länger als 15 Minuten dauern; das Zeitlimit des SSH-Schritts ist 20 Minuten. Startet der Zeitgeber im Build, läuft das Aufräumen im Zielordner, während `next build` schreibt. `route-cache` ist dort zunächst leer oder wird gerade gefüllt. Ein Löschen in diesem Fenster trifft Dateien, die der Build oder die ersten Abrufe danach brauchen, und der Zeitgeber gehört nicht in den Build.

Vorschlag: Den Zeitgeber nur starten, wenn der Prozess die Website ausliefert: `NEXT_PHASE` ist nicht `phase-production-build`, und der Lauf gilt nur für den Ordner des eigenen Prozesses. Der Test lädt das Modul und prüft, dass der Build-Pfad keinen Zeitgeber setzt.

### AP5 · niedrig · Plan Abschnitt 9 Z. 840–847 · `get()` Z. 126–146 und Z. 214–223 · `promoteSeed` Z. 348

Drei Sätze in Abschnitt 9 sind weiter gefasst als der Quelltext.

Fehlt die `.html` im `route-cache`, gibt es nicht immer „keinen Eintrag“. Bei einer Seite mit Build-Eintrag liest Next `server/app` und liefert diesen Stand. Der Satz gilt für Laufzeit-Seiten ohne Build-Datei.

Fehlt eine Segment-Datei, schluckt `get()` den Lesefehler und behandelt das Segment als nicht vorabrufbar (Z. 216–222). Der Eintrag bleibt. Nur fehlende `.html`, `.meta` und, wo verlangt, `.rsc` führen zu `null`. E19 löscht die `.html` zuerst, deshalb entsteht daraus keine halbe Auslieferung. Die Begründung „fehlt eine der übrigen Dateien → kein Eintrag“ stimmt für die Segmente nicht.

`promoteSeed` kopiert die `.html` des Builds und setzt `meta.routeCacheLastModified` auf das Alter des Build-Stands. Next rechnet die Frische mit diesem Feld, nicht mit der mtime der kopierten `.html`. Für Laufzeit-Seiten ohne dieses Feld ist die mtime die letzte Erneuerung. Das Aufräumen darf die kopierten Build-Seiten nicht nach der mtime der `.html` beurteilen. E18 nimmt sie aus, sofern AP2 umgesetzt ist.

Vorschlag: Die drei Sätze in Abschnitt 9 an den Quelltext anpassen. Die Quelltext-Prüfung in Schritt 1 um den Rückfall auf `server/app` und um `routeCacheLastModified` ergänzen.

### AP6 · niedrig · Plan E17 Z. 855–856, E19 Z. 867–870

Zwischen der erneuten Altersprüfung und dem Löschen der `.html` kann eine Erneuerung die neue `.html` schreiben. Löscht der Lauf danach diese Datei, ist der nächste Abruf ein `MISS` und die Seite entsteht neu. Eine halbe Seite sieht `get()` nicht, weil die `.html` fehlt. Schreibt die Erneuerung die übrigen Dateien, nachdem der Lauf die alte `.html` gelöscht hat, und löscht der Lauf danach `.meta` und `.rsc`, fehlt dem neuen Eintrag die `.meta`. `get()` gibt dann `null` zurück, der nächste Abruf heilt den Eintrag. E19 verlangt, die übrigen Dateien stehen zu lassen, wenn zwischendurch eine neue `.html` entstanden ist. Das schließt das Fenster nur, wenn die Prüfung unmittelbar vor dem Löschen der `.html` und noch einmal vor `.meta`, `.rsc` und `.segments/` steht.

Der Plan sagt „nacheinander“ und „kurze Pause alle 200 Einträge“, aber nicht, dass Lesen und Löschen asynchron sind. Ein synchroner Lauf über 14.000 Dateien hält die Ereignisschleife an und verzögert Abrufe im selben Prozess.

Vorschlag: Unmittelbar vor jedem Löschen Alter und Vorhandensein der `.html` erneut prüfen. Den Lauf mit asynchronem Dateizugriff schreiben und zwischen den Einträgen die Ereignisschleife freigeben. Die Pause alle 200 Einträge bleibt.

### AP7 · niedrig · Plan E20 Z. 871–874 · `deploy.yml` Z. 437–483

Bricht der Deploy nach dem Umschalten und nach „Website antwortet“ ab, bevor E20 löscht, bleibt der inaktive Ordner mit seinem `route-cache` liegen. Die neue Website läuft weiter. Der nächste erfolgreiche Deploy kann denselben Ordner leeren; der nächste Build in diesen Ordner räumt `server/` ohnehin. Bricht der Lauf während des Löschens ab, fehlen Teile des inaktiven `route-cache`. `BUILD_ID`, `server/app` und `cache/` bleiben, der Ordner bleibt ein Rückfall mit Startmenge.

Bricht der Deploy zwischen Umschalten und Antwortprüfung ab, darf E20 nicht laufen. Der Plantext sagt das. Im heutigen Ablauf steht nach der Antwortprüfung noch die Kartenprüfung und „Deployment abgeschlossen“; ein Fehlschlag dort setzt den Ordner nicht zurück. E20 gehört in diesen Erfolgszweig, hinter die Antwortprüfung, und vor ein späteres `exit 1` darf er nicht rutschen.

Vorschlag: In E20 einen Satz zum Abbruch aufnehmen: nach erfolgreicher Antwortprüfung ist ein Abbruch vor oder während des Löschens für die laufende Website folgenlos; vor der Antwortprüfung wird nicht gelöscht.

### AP8 · niedrig · Plan E21, Abnahme Z. 899–905, Schritte Z. 890–897

`AUFRAEUMEN_AKTIV` und der Rückweg „auf `false` plus Deploy“ decken den Lauf im Website-Prozess. E20 liegt in `deploy.yml` und hat keinen eigenen Schalter. Der Rückweg für E20 ist, den Löschschritt wieder zu entfernen und zu deployen. Der bereits geleerte inaktive Ordner bleibt leer; als Rückfall mit Startmenge reicht er weiter.

Die Abnahme prüft die Logzeile, die Größe des inaktiven Ordners, den freien Platz, eine Startmengen-Seite, eine oft abgerufene Event-Seite und eine `noindex`-Seite. Es fehlt: die Tag-Datei nach dem Lauf noch vorhanden, eine vorgerenderte Seite außerhalb der Event-Startmenge weiter aus dem Speicher (AP2), und die `noindex`-Seite so gewählt, dass sie nicht mehr im Arbeitsspeicher liegt (AP3). „Keine Warnzeilen“ ist als Abnahme in Ordnung, solange ein einzelner Löschfehler den Lauf nicht abbricht.

Vorschlag: Abnahme und Rückweg um diese drei Punkte und um E20 ergänzen. Der Schalter in `cache-speicher.cjs` bleibt für E17–E19.

## Urteil

AP1 lässt die Regel, die den Bestand aus L3 senken soll, an einem Datum hängen, das jeder weitere Crawler-Abruf zurücksetzt. AP2 bis AP4 sind vor dem Bau zu klären: Schutz aller Build-Einträge, Arbeitsspeicher gegenüber der Abnahme, kein Zeitgeber im Build. Die übrigen Punkte sind im Plantext nachziehbar.

Plan baubar: nein
