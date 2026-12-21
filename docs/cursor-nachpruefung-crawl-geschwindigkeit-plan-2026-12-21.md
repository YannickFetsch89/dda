# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (21.12.2026, Runde 2)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 2), erster Bericht `docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md`, `CLAUDE.md`, Code im Worktree, Next.js 16.4.6 und die Doku unter `web/node_modules/next/dist/docs/`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. P1–P13

| Befund | Stand | Was noch fehlt |
|---|---|---|
| P1 expire 1 h | eingearbeitet, nicht tragfähig | E4 setzt 14 Tage, die Abnahme prüft den seltenen Abruf, F5 (a) ist beantwortet. Der Weg über eine äußere `"use cache"`-Grenze trägt die 14 Tage nicht auf den Seiteneintrag (N2). |
| P2 erste Antwort / `generateStaticParams` | erledigt | Abschnitt 2 nennt die Ursache. E2 setzt `ensureStatic = 'navigation'`, vollständige Parametersätze, Spike prüft H1 und JSON-LD. Ersatz-Satz bei fehlender Datenbank siehe N4. |
| P3 Ablage, Lebensdauer, Tags | teilweise | Spike nennt Pfad, Kopf und `expire: 0`. E5 macht die geänderte Seite mit dem beschriebenen Ablauf nicht zuverlässig sofort neu (N1). Tag-Weitergabe bleibt Spike-Frage. |
| P4 Suspense der Guide-Details | erledigt | E3 und die Abnahme verlangen Programm, Nähe und Ähnliche im gespeicherten HTML. Weihnachtsmarkt-Detail: N9. |
| P5 Abnahme | weitgehend | Erster Abruf, seltener Abruf, Deploy, `?_rsc=`, Karte, Guide-Inhalt, robots-Tests stehen drin. Spike-Lücken: N7. |
| P6 `instant = false` | erledigt | Abschnitt 2 korrigiert. |
| P7 Variante B | erledigt | Verworfen. |
| P8 Deploy und Cache | erledigt | E10 beschreibt A/B, `cache` bleibt, `server/` wird geleert, Kaltstart, beide Ordner. |
| P9 `/karte/` | erledigt | Abnahme und E6. |
| P10 Startseite / `/entdecken` | erledigt | E12. |
| P11 `?saal=` | eingearbeitet | Filter soll in den Browser. Links bleiben echte Adressen mit `?saal=` (N6). |
| P12 kein Schalter | erledigt | E9. |
| P13 Proxy-Zeit | erledigt | E1. |

## Befunde

### N1 · hoch · Plan E5, Ziel in Abschnitt 3, Abnahme „Admin“ · `eventLaden`, Admin-Routen

E5 lässt die Admin-Routen den Sammel-Tag `events` bzw. `orte` mit `'max'` leeren und nur den eigenen Seiten-Tag mit `{ expire: 0 }`. `'max'` liefert beim nächsten Lesen die alte Fassung und erneuert im Hintergrund. `{ expire: 0 }` verwirft den Eintrag, der diesen Tag trägt.

`eventLaden` liest zuerst den Pool und trägt nur den Tag `events` (`web/lib/daten.ts` Zeilen 323–328). Wird die Event-Seite wegen `event-seite-<id>` neu erzeugt, solange `events` nur mit `'max'` markiert ist, bekommt die Seite das alte Event aus dem noch gültigen Lader und speichert diese alte Fassung erneut. Die Absage ist dann auf der Event-Seite nicht sofort sichtbar. Dasselbe gilt für die Ortsseite und den Tag `orte`.

Die geänderte Seite ist nur sofort neu, wenn auch die Daten, aus denen sie entsteht, mit `{ expire: 0 }` verworfen werden. Hängen die Sammel-Tags am Seiteneintrag (Spike-Punkt 7), macht `{ expire: 0 }` auf `events` wieder alle Event-Seiten kalt. `'max'` auf dem Sammel-Tag und sofortige Einzelseite gehen nur zusammen, wenn die Daten des einen Events bzw. Ortes einen eigenen Tag haben und die Seite nicht zusätzlich am Sammel-Tag hängt.

E5 nennt als Beispiele `events/[id]`, `orte/[id]`, `meldungen`, `protokoll`, `vorschlaege/sammel`, `empfehlungen`. `revalidateTag` mit Sammel-Tag steht außerdem in `web/app/api/admin/vorschlaege/[id]/route.ts` (Zeilen 21–23). Bild-Tags `event-bild-<id>` und `ort-foto:<slug>` bleiben `{ expire: 0 }`; die Event-Seite zeigt das Bild über `/bild/event/<id>`, die HTML-Seite muss trotzdem neu entstehen, wenn sich `bild_url` oder der Ausschnitt ändert. Sammel-Annahme ändert viele Events; E5 sagt nicht, welche Seiten-Tags dann `{ expire: 0 }` bekommen. `stadtereignisse` und Magazin-Tags betreffen die Gruppen 1–4 nicht.

Vorschlag: E5 so festlegen: eigener Daten-Tag je Event und je Ort an den Ladern, die die Detailseite liest; Admin verwirft diesen Daten-Tag und den Seiten-Tag mit `{ expire: 0 }`. Sammel-Tags der Listen mit `'max'`, und nur wenn der Spike zeigt, dass der Seiteneintrag den Sammel-Tag nicht trägt. Alle Admin-Routen mit `EVENTS_CACHE_TAG` oder `ORTE_CACHE_TAG` aufzählen, einschließlich `vorschlaege/[id]`. Bei Sammel-Aktionen die Seiten-Tags der betroffenen Einträge nennen oder ausdrücklich festhalten, dass diese Seiten bis zum nächsten `revalidate` alt bleiben (dann F5 ergänzen). Spike: nach einer Admin-Änderung zeigt der nächste Abruf der Event-Seite die neue Fassung, und eine andere Event-Seite bleibt `HIT`.

### N2 · hoch · Plan E4, Spike-Punkt 3 · äußere `"use cache"`-Grenze

Die Doku zu verschachteltem `cacheLife` gilt für einen äußeren `'use cache'`-Bereich: dessen ausdrückliche Lebensdauer geht den inneren vor. Der Seiteneintrag von ISR ist ein anderer Speicher. Self-Hosting und `file-system-cache.js`: App-Seiten liegen unter `<distDir>/server/app` bzw. `<distDir>/server/route-cache`. `'use cache'` liegt standardmäßig im Arbeitsspeicher (`use-cache.md`, „Runtime caching considerations“).

Live folgen `/guides` und `/impressum` dem Takt der Lader (`s-maxage=600`, `stale-while-revalidate=3000`), ohne äußere Seiten-Grenze. Daraus folgt nicht, dass eine äußere Grenze mit `expire` 14 Tage den ISR-Eintrag auf 14 Tage setzt. Der Arbeitsspeicher-Eintrag der äußeren Grenze kann 14 Tage meinen und trotzdem nach 50 MB oder einem Neustart fehlen. Der seltene Google-Abruf träfe dann wieder den ISR-Eintrag. Folgt der weiter dem 1-Stunden-`expire` der Lader, bleibt P1 offen.

Der erwartete Kopf `s-maxage=600, stale-while-revalidate=1209000` passt zur heutigen Rechnung (`expire` minus `revalidate`: 3600 − 600 = 3000). Er ist nur richtig, wenn der Seiteneintrag wirklich `revalidate` 600 und `expire` 1.209.600 trägt.

Ein besserer Weg, falls der Spike den Kopf nicht zeigt: die Lebensdauer dort setzen, wo Next den Seiteneintrag schreibt, nicht nur in einem `'use cache'`-Bereich. Welcher Schalter das in 16.4.6 ist, muss der Spike am Kopf und am Ablageort ablesen. Bis dahin darf E4 die Übernahme nicht als gegeben beschreiben.

Vorschlag: E4 als Annahme formulieren, die Schritt 2 bestätigt oder verwirft. Spike zusätzlich: `next start` neu starten, dieselbe Adresse erneut abrufen, weiter `HIT`/`STALE` und TTFB ≤ 150 ms. Kopf exakt `stale-while-revalidate=1209000`, nicht „≈“. Fehlt der Wert, Rückfrage vor Gruppe 1, mit dem gemessenen Kopf in der Historie.

### N3 · mittel · Plan E2, E3 · `ensureStatic = 'navigation'`

`'navigation'` ist der richtige Weg für eine vollständige erste Antwort. Die Doku: Ein Slug außerhalb von `generateStaticParams` lässt den Abruf auf das statische Ergebnis warten. `'navigation'` prüft Build und Entwicklung, auch `generateMetadata` und `generateViewport`. `connection()`, `cookies()`, `headers()` und Server-`searchParams` sind auch hinter Suspense verboten. `proxy.ts` läuft weiter davor und bleibt für 404 und 308 zuständig. `instant = false` darf stehen bleiben.

In den Routen der Gruppen 1–4 lesen `generateMetadata` und die Seiten `params`, keine `searchParams`, keine `cookies()`, keine `headers()`. `connection()` steckt in `Oeffnungszeiten`. `/orte/[slug]` liest `searchParams` in `Programm`. Das Root-Layout und `web/app/guides/layout.tsx` lesen keine Anfrage-Daten. Guide-Stadtteil-Seiten lesen nur `params`. Damit ist die Liste in E3 für diese Gruppen vollständig, sobald Öffnungszeiten und `?saal=` den Server nicht mehr zur Anfrage zwingen.

Eine Lücke bleibt bei `?saal=`: siehe N6. `'navigation'` verbietet außerdem, das Server-`searchParams`-Promise an eine Client-Komponente zu reichen.

Vorschlag: In E2 einen Satz: `generateMetadata` derselben Routen fällt unter dieselbe Prüfung. Kein `searchParams`-Promise an Client-Komponenten.

### N4 · mittel · Plan E2, Risiko „Datenbank beim Build“ · Ersatz-Satz und `cacheLife(KURZ)`

Ein fester Ersatz-Satz ist besser als ein leeres Array: Mit Cache Components und `'navigation'` braucht `generateStaticParams` mindestens einen vollständigen Satz. Die Doku warnt vor einem Platzhalter, der `notFound()` auslöst, weil die Build-Prüfung dann wenig sieht. Eine bekannte Adresse, die die Seite wirklich rendert, ist der richtige Ersatz.

Der Satz allein hält den Build nicht grün. Viele Lader setzen bei fehlendem Client oder Lesefehler `cacheLife(KURZ)` mit `expire: 120` (`web/lib/orte.ts`, `spielstaetten-daten.ts`, `spielplaetze-daten.ts`, `weihnachtsmaerkte-daten.ts`). `'navigation'` lehnt `expire` unter 5 Minuten ab. Ist die Datenbank beim Build weg, rendert Next den Ersatz-Satz, der Lader nimmt den kurzen Takt, der Build bricht. Bei Events kann `eventPoolLaden` ohne Datenbank Beispieldaten liefern; der Ersatz-Slug fehlt dort und die Seite endet in `notFound()`. Dann prüft der Build die echte Seite nicht.

Vorschlag: Ersatz-Satz nur verwenden, wenn die Adresse in den Build-Daten liegt. Schlägt das Laden der Startmenge fehl, Build abbrechen und den Deploy nicht umschalten (wie heute bei einem gescheiterten Build). Den kurzen Fehler-Takt nicht unter `'navigation'` als Build-Rettung einplanen. Spike oder Schritt 3: ein Build mit unerreichbarer Datenbank darf die laufende Website nicht ersetzen; das leistet der Deploy schon, wenn der Build mit Fehler endet.

### N5 · mittel · Plan E11 · nächtliches Vorwärmen

Nachts statt nach jedem Deploy passt zu F4. Ein Deploy macht den neuen Ordner kalt; bis zum nächsten Lauf ist nur der erste Abruf einer Adresse langsam. 14 Tage `expire` tragen eine gewärmte Seite über Nächte, in denen GitHub den Lauf auslässt, sofern N2 trägt.

Was der Plan noch nicht festlegt:

- `deploy.yml` und `waechter.yml` nutzen die Gruppe `website-server`. Fehlt sie in `vorwaermen.yml`, kann der nächtliche Lauf mit einem Wächter-Neustart oder einem Deploy zusammenfallen. Der Abbruch bei geändertem `next-ordner` greift erst beim Umschalten, nicht während der Build-Minute.
- `jail-shim.cjs` gleicht nur fehlendes `/proc` für Node aus. Er startet keinen Hintergrundlauf. Ob `nohup` im Jail den Lauf hält, wenn die SSH-Sitzung des Workflows nach wenigen Sekunden endet, ist ungemessen. `website.sh` prüft schon, ob `curl` da ist; das Skript sollte denselben festen Pfad und dasselbe Log-Verzeichnis `dda/logs` nutzen. Der Plan schreibt `~/logs`.
- Kopf `X-DDD-Bereich: web`: Fehlt der Kopf, gilt die Anfrage als Website (`web/lib/admin/bereich.ts`). Für öffentliche Seiten ist der Kopf nicht nötig. Mitschicken schadet nicht, weil nur der Wert `admin` den Admin-Bereich öffnet.
- Sperrdatei: Der Plan sagt nicht, wo sie liegt und dass ein abgebrochener Lauf sie entfernt. Bleibt sie liegen, fällt das Vorwärmen dauerhaft aus.
- Last eine Anfrage gleichzeitig, 1 s Pause, Zeitlimit 15 s, Abbruch über 5 % Fehler: für die Nacht vertretbar. Der erste Abruf einer kalten Seite darf die heutigen 300–650 ms brauchen; 15 s reichen dafür.

Vorschlag: `vorwaermen.yml` in die Gruppe `website-server`, `cancel-in-progress: false`. Erster Lauf von Hand prüft, dass das Log nach Ende der SSH-Sitzung weiterwächst. Sperrdatei mit PID, Entfernen bei Ende und bei Abbruch, liegengebliebene Datei ohne lebenden Prozess gilt als frei. Log unter `dda/logs/vorwaermen.log`. Schalter `VORWAERMEN_AKTIV` und `~/bin/vorwaermen-aus` bleiben.

### N6 · mittel · Plan E3, Abnahme Orts-Seite · `?saal=`

Heute sind die Saal-Chips Links auf `?saal=…#programm` (`web/app/orte/[slug]/page.tsx` Zeilen 161–167). E3 lässt diese Links und will den Filter im Browser mit `useSearchParams`. Beides zusammen lädt beim Klick die Seite neu. `useSearchParams` sieht den Parameter erst nach dem Laden. Ohne JavaScript bleibt die Liste ungefiltert. Die Guide-Seiten filtern Säle schon im Browser ohne Suchparameter (`web/components/saal-filter.tsx`).

Unter `'navigation'` darf die Ortsseite `searchParams` auf dem Server nicht lesen. Ein Klick auf `?saal=` ist eine andere Adresse; der Server liefert dieselbe gespeicherte Seite ohne Filter, der Browser filtert danach. Das kann die Abnahme erfüllen, ist aber ein sichtbarer Wechsel und braucht JavaScript. Der Plan sagt nicht, was ohne JavaScript erscheint.

Vorschlag: Entweder Chips als Knöpfe ohne `?saal=` (wie `SaalFilter`), Canonical unverändert. Oder Links behalten und in E3 und der Abnahme festhalten: Server-HTML zeigt immer das ganze Programm, der Browser blendet nach dem Laden um, ohne JavaScript bleibt alles sichtbar. `useSearchParams` in eine Client-Komponente mit Suspense-Grenze, ohne das Server-Promise durchzureichen.

### N7 · mittel · Plan Schritt 2 · Spike-Punkte

Schritt 2 hat feste Punkte und eine Abbruchregel für 2, 3 und 5. Für ein eindeutiges Ergebnis fehlen:

- Punkt 5: einmal `next start` neu starten und denselben Abruf wiederholen (Platte gegen Arbeitsspeicher, N2).
- Punkt 3: Kopf ohne „≈“.
- Punkt 7: zusätzlich `revalidateTag(EVENTS_CACHE_TAG, 'max')`. Danach eine unveränderte Event-Seite abrufen: bleibt sie `HIT` und schnell, oder wird sie neu erzeugt? Und nach `{ expire: 0 }` auf dem Seiten-Tag plus frischen Daten: zeigt die Seite die Änderung (N1)?
- Nach dem Erzeugen mehrerer Seiten außerhalb der Startmenge eine frühe Adresse erneut abrufen. Bleibt sie schnell, liegen die Seiten nicht nur in den 50 MB.
- Punkt 2: derselbe erste Abruf auch als `?_rsc=` bzw. mit Kopf `RSC: 1`, Inhalt prüfen. Google nutzt vor allem HTML; die Abnahme misst das Datenpaket erst später.

Vorschlag: Diese Punkte in Schritt 2 aufnehmen. „E2/E4 bestätigt“ erst wenn Kopf, Neustart, seltener Abruf und die Admin-Probe stimmen.

### N8 · niedrig · Plan E3 · Öffnungszeiten

Die Wochentabelle auf dem Server und „Heute“ im Browser sind der richtige Schnitt. `oeffnungszeiten(text, jetzt)` ist eine reine Funktion. In `web/tests/` gibt es keinen Test, der sie mit einer festen Uhr aufruft. Der Plan sagt „schon getestet“.

Vorschlag: Schritt 3 legt den Test an: fester Zeitpunkt, Zeile „Heute“ und „Noch geöffnet bis“. Bis dahin den Satz „schon getestet“ streichen.

### N9 · niedrig · Plan E3 · Weihnachtsmarkt-Detail

`InDerNaehe` steht in Suspense und lädt `orteLaden` und `kneipenLaden` (`web/app/guides/weihnachtsmaerkte/[slug]/page.tsx`). E3 sagt „bleibt“. Unter `'navigation'` darf der Block in der gespeicherten Seite stehen, wenn die Lader gecacht sind und `expire` mindestens 5 Minuten beträgt. Die Abnahme der Guide-Details nennt „Zum Aufwärmen in der Nähe“ nicht.

Vorschlag: In E3: `InDerNaehe` gehört in die gespeicherte Seite. Abnahme: der Block steht im HTML der Stichprobe.

### N10 · niedrig · Plan E11 · Zeitplan

`cron: "37 1 * * *"` ist 01:37 UTC, im Winter 02:37 Uhr in Deutschland. Der Scraper startet 05:00 UTC. Ein Lauf von etwa 80 Minuten endet vor dem Scraper. Im Sommer ist 01:37 UTC = 03:37 Uhr; der Abstand bleibt. Der Plan sollte UTC und die deutsche Uhrzeit beide nennen, damit der Zeitplan nicht als 01:37 Uhr deutscher Zeit gelesen wird.

## Zu den Prüffragen

1. P2, P4, P6–P10, P12 und P13 sind eingearbeitet. P1 und P3 sind im Text angekommen, tragen aber wegen N1 und N2 noch nicht. P5 und P11 fehlen die Punkte aus N6 und N7.
2. `'navigation'` ist richtig. `generateMetadata` wird mitgeprüft. `proxy.ts` bleibt davor. `connection()` und Server-`searchParams` müssen aus den Gruppen 1–4 verschwinden. Der Ersatz-Satz allein rettet den Build nicht (N4).
3. Die äußere `"use cache"`-Grenze übernimmt die 14 Tage nicht nachweislich für den ISR-Seiteneintrag. Der Kopf ist nur bei dieser Übernahme richtig. Besser ist, die Lebensdauer am Seiteneintrag zu messen und den Spike um den Neustart zu ergänzen.
4. Ob innere Tags am Seiteneintrag hängen, sagt die Doku nicht; der Spike muss es messen. `'max'` plus `{ expire: 0 }` nur auf dem Seiten-Tag macht die geänderte Seite nicht sicher sofort neu. Die Routenliste ist unvollständig.
5. Öffnungszeiten im Browser sind vollständig geplant, der Test fehlt. `?saal=` ist nicht vollständig (N6). In den Gruppen 1–4 gibt es sonst kein `connection()`, kein `searchParams`, keine `cookies()` und keine `headers()` in Seiten, `generateMetadata` und Layouts.
6. Der Kaltstart nach dem Deploy stimmt: `next build` löscht `server/` des Zielordners, dort liegen die App-Seiten; `cache` bleibt. Nachts statt nach jedem Deploy ist richtig. Das Vorwärmen ist noch nicht sicher genug beschrieben (N5).
7. Spike und Abnahme brauchen die Punkte aus N2, N5 und N7.

## Gesamteinschätzung

Die zweite Fassung behebt die beiden schweren Lücken der ersten Prüfung im Text: vollständige erste Antwort und längere Speicherdauer, dazu Vorwärmen und eine breitere Abnahme. Die Richtung stimmt weiter.

Freigeben lässt sich der Plan so noch nicht. E4 behauptet eine Übernahme der 14 Tage, die die Doku für den Seiteneintrag nicht hergibt. E5 kann die Zusage „Admin sofort auf der Event-Seite“ verfehlen, weil `eventLaden` den alten Pool behält, solange der Sammel-Tag nur mit `'max'` markiert ist. Beides muss vor der Freigabe im Plan stehen; der Spike kann es messen, ersetzt die Festlegung aber nicht.

umsetzungsreif: nein
