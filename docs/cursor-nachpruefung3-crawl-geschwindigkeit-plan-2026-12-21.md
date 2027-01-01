# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (21.12.2026, Runde 3)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 3), Berichte `docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md` und `docs/cursor-nachpruefung-crawl-geschwindigkeit-plan-2026-12-21.md`, `CLAUDE.md`, Code im Worktree, Next.js 16.4.6, Doku unter `web/node_modules/next/dist/docs/` und Quelltext unter `web/node_modules/next/dist/server/`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. N1–N10

| Befund | Stand | Was noch fehlt |
|---|---|---|
| N1 Admin sofort auf der geänderten Seite | teilweise | Event-Seite: `eventEinzelnLaden` plus `{ expire: 0 }` auf Daten- und Seiten-Tag trägt, auch wenn der Sammel-Tag `'max'` ist (R2 prüft die Tag-Regel). Orts- und Guide-Seiten lesen andere Lader als `ortLaden` (R2). Sammel-Routen kennen die betroffenen IDs heute nicht alle (R4). |
| N2 Lebensdauer des Seiteneintrags | teilweise | Die Lesart von `explicitRevalidate`/`explicitExpire` und dem Minimum stimmt (Abschnitt 2). Der Plan übersieht die Lader im Root-Layout, die direkt unter jeder Seite laufen und `expire` 3600 melden (R1). |
| N3 `generateMetadata` und `searchParams` | erledigt | E2 nennt `generateMetadata` und verbietet das Server-`searchParams`-Promise an Client-Komponenten. |
| N4 Ersatz-Satz und kurzer Fehler-Takt | teilweise | Kein Ersatz-Satz, Build wirft: steht in E2. „Fehler → werfen“ steht in E4. `ortLaden` meldet einen Lesefehler aber als `null`, nicht als Fehler (R3). |
| N5 Vorwärmen | erledigt | Gruppe `website-server`, Sperre mit PID, Tagesmarke, Log in `dda/logs`, Jail-Prüfung beim ersten Handlauf, kein `X-DDD-Bereich`-Kopf. |
| N6 `?saal=` | erledigt | Saal-Chips werden Knöpfe ohne Adressänderung; alte `?saal=`-Adressen liefern 200 mit ganzem Programm. |
| N7 Spike | weitgehend | Neustart, exakter Kopf, Admin-Probe, Verdrängung und `RSC: 1` stehen drin. Punkt 9 gehört nicht zur Bestätigung von E2/E4 (R5). |
| N8 Test Öffnungszeiten | erledigt | Schritt 3 legt den Test mit fester Uhr an. |
| N9 `InDerNaehe` | erledigt | E3 und die Abnahme nennen den Block. |
| N10 Zeitplan | erledigt | Zwei UTC-Zeitpläne, deutsches Zeitfenster und Tagesmarke ersetzen den einen Winter-Cron. |

## Befunde

### R1 · hoch · Plan E4, Spike-Punkt 3 · Root-Layout `web/app/layout.tsx`, `web/components/rahmen.tsx`

E4 verlangt, dass Seite und `generateMetadata` keinen Lader direkt aufrufen, und ein Test sucht nur in den umgestellten Routen. Das Root-Layout rendert auf jeder Seite `DatenHinweis`, `Kopf`, `KategorieLeiste` und `Fuss`. Diese Bausteine rufen `eventPoolLaden()` und `guideZahlenLaden()` auf (`rahmen.tsx` Zeilen 30, 136, 199, 212). Beide sind `"use cache"` mit ausdrücklichem `expire: 3600` (`daten.ts` Zeilen 260–262, `guide-zahlen.ts` Zeilen 15–20).

Im Quelltext meldet die äußerste `"use cache"`-Grenze ihre Werte an den Prerender (`use-cache-wrapper.js` Zeilen 464–465 und 661–665). `propagateCacheLifeAndTagsToRevalidateStore` setzt `expire` auf das Minimum (Zeilen 608–616). Der Prerender startet bei `INFINITE_CACHE` (`app-render.js` Zeilen 5625–5627). Die Layout-Lader laufen neben der äußeren Seitenfunktion, nicht darin. Ihr `expire` 3600 drückt den Seiteneintrag deshalb wieder auf eine Stunde, auch wenn `eventSeiteDaten` 14 Tage meldet. Genau dieser Takt steht heute live auf `/impressum` und `/guides` (`stale-while-revalidate=3000`). Der seltene Google-Abruf nach mehr als einer Stunde träfe wieder den langsamen Weg. Spike-Punkt 3 würde den falschen Kopf zeigen; der Plan sollte die Ursache vorher nennen, sonst sucht der Spike nur in der Route.

Vorschlag: In E4 die Layout-Lader aufnehmen. Entweder bekommen `eventPoolLaden` und `guideZahlenLaden` dasselbe lange `expire` wie das Profil `seite` (Listen bleiben über `revalidate` 600 aktuell), oder das Layout liest sie über eine eigene äußere Grenze mit `cacheLife("seite")`. Der Test gegen direkte Lader-Aufrufe gilt auch für Layout und Rahmen, nicht nur für die Route. `guideZahlenLaden` setzt bei Fehler `expire` 120; unter `'navigation'` muss dieser Fehler werfen, sonst bricht schon der Build.

### R2 · hoch · Plan E5 · Ortsseite und Guide-Details

E5 gibt `ortLaden(slug)` den Tag `ort-<slug>` und sagt, die Ortsseite lese schon eine einzelne Zeile. Die Ortsseite `/orte/[slug]` ruft `spielstaetteLaden` auf (`web/app/orte/[slug]/page.tsx`), nicht `ortLaden`. `spielstaetteLaden` trägt nur den Sammel-Tag `orte` (`spielstaetten-daten.ts` Zeilen 118–120).

Die Guide-Details lesen den einzelnen Ort ebenfalls nicht über `ortLaden` allein:

- Restaurant und Kneipe: `ortLaden` (hier passt der Plan).
- Club: `clubLaden` liest die Liste `clubOrteLaden`, Tag nur `orte` (`clubs-daten.ts` Zeilen 12–13, `orte.ts` Zeilen 423–425).
- Spielplatz: `spielplatzLaden` liest `spielplaetzeLaden`, Tag nur `orte` (`spielplaetze-daten.ts` Zeilen 18–20 und 55–56).
- Weihnachtsmarkt: `weihnachtsmarktLaden` liest `weihnachtsmaerkteLaden`, Tag nur `orte` (`weihnachtsmaerkte-daten.ts` Zeilen 19–20 und 50–51).

Steht der Sammel-Tag künftig auf `'max'`, liefert die Liste beim Erneuern der Seite noch die alte Zeile. Die Seite speichert diese alte Fassung erneut. Dasselbe Muster wie N1, nur für Gruppe 2. `{ expire: 0 }` auf `ort-seite-<slug>` allein reicht nicht: der nächste Abruf erzeugt die Seite neu und liest dabei den noch alten Listen-Eintrag.

Vorschlag: Jeder Lader, aus dem eine Detailseite ihren eigenen Eintrag nimmt, bekommt einen Einzel-Tag (`ort-<slug>` bzw. `ort-<id>`). Wo der Lader heute aus einer Liste filtert, lädt die Detailseite die eine Zeile selbst, analog zu `eventEinzelnLaden`. Der Admin verwirft diesen Daten-Tag und den Seiten-Tag mit `{ expire: 0 }`. Die Listen-Lader der Übersichten dürfen am Sammel-Tag `'max'` bleiben.

### R3 · mittel · Plan E4 „Fehler → werfen“ · `web/lib/orte.ts` `ortLaden`

E4 lässt die äußere Funktion werfen, wenn ein Lader einen Fehler meldet, und nennt die Varianten `…MitStatus` und den fehlenden Client. `ortLaden` hat kein Fehlerkennzeichen. Fehlt der Client, scheitert die Abfrage oder wirft sie, setzt der Lader `cacheLife(KURZ)` und gibt `null` zurück (Zeilen 386–410). Die Guide-Seite behandelt `null` als „nicht gefunden“ und ruft `notFound()` auf.

Wirft die äußere Funktion nur bei `fehler: true`, bleibt dieser Fall unsichtbar. Beim ersten Abruf einer noch nie erzeugten Adresse kann dann eine 404-Seite entstehen und gespeichert werden. Beim Erneuern würde dieselbe 404 die bisherige Seite ersetzen, weil das Rendern nicht wirft.

`spielstaetteLaden` und die `…MitStatus`-Lader melden den Fehler. `eventLaden` gibt bei fehlendem Client oder Lesefehler ebenfalls `null` zurück (Zeilen 334–346); `eventEinzelnLaden` darf dieses Verhalten nicht übernehmen.

Vorschlag: In E4 festlegen: Jeder Einzel-Lader der Detailseiten unterscheidet „nicht gefunden“ von „nicht ladbar“. Nicht ladbar wirft, bevor die Seite `notFound()` aufruft. Spike-Punkt 9 prüft zusätzlich, dass eine bekannte, noch nie erzeugte Adresse bei ungültiger Datenbank keinen gespeicherten 404-Eintrag hinterlässt.

### R4 · mittel · Plan E5 · Admin-Routen und Seiten-Tag der Orte

Die sieben genannten Routen sind genau die, die heute `EVENTS_CACHE_TAG` oder `ORTE_CACHE_TAG` leeren. `stadtereignisse` und Magazin bleiben zu Recht außen vor. Die Aussage „die Routen kennen die IDs bereits“ stimmt nicht für alle:

- `vorschlaege/sammel` liest `id, art, status` der Vorschläge, nicht die geänderten Events oder Orte (`sammel/route.ts` Zeilen 20–30).
- `vorschlaege/[id]` liest `art, vorschlag`. Bei einer Dublette steht `behalten` darin; die zweite Event-ID und die betroffenen Orts-IDs holt die Route heute nicht.
- `orte/[id]` kennt `id` und `slug` (`route.ts` Zeile 118). Der Seiten-Tag im Plan heißt `ort-seite-<slug>` und `guide-seite-<slug>`. `protokoll` bei `ort_bearbeiten` kennt nur `ziel_id`, nicht den Slug (Zeilen 72–87).
- `orte/[id]` mit `zuordnung_loesen`, `schliessen` und `zusammenlegen` ändert Events und oft einen zweiten Ort. Die Route kennt die übergebene Event-ID bzw. die zweite Orts-ID, muss sie aber für die Einzel-Tags verwenden.

Ohne diese IDs und Slugs bleibt die geänderte Orts- oder Guide-Seite auf dem Sammel-Tag `'max'` und zeigt die alte Fassung.

Vorschlag: In E5 je Route die Quelle der IDs nennen. Wo die Route sie nicht hat, liest sie die betroffenen Zeilen vor dem Leeren (bei `sammel` die Vorschlagszeilen, bei Orten den Slug zu `ziel_id`). Seiten-Tags der Orte entweder über den Slug leeren oder zusätzlich einen Tag mit der Orts-ID setzen, den die äußere Funktion trägt.

### R5 · mittel · Plan Schritt 2 · Bestätigung von E2/E4

Schritt 2 sagt: E2/E4 gelten als bestätigt, wenn die Punkte 2, 3, 5, 6, 7 und 8 erfüllt sind. Punkt 9 prüft die Zusage aus E4, dass eine gescheiterte Erneuerung den Seiteneintrag behält und eine neue Adresse keinen leeren 200 speichert. Fällt Punkt 9 durch, darf E4 nicht als bestätigt gelten. Punkt 10 (404, abgelaufen, noindex) gehört zur Abnahme der Gruppe, nicht zwingend zur Spike-Bestätigung.

Punkt 9 startet den Server mit ungültigem `SUPABASE_URL` neu. Das ist lokal und schreibt nicht in die Live-Datenbank, sofern der Spike nicht gegen den Server-Prozess auf dem VServer läuft. Der Plan sollte das ausdrücklich auf den lokalen `next start` beschränken.

Vorschlag: In die Bestätigungsregel Punkt 9 aufnehmen. Punkt 9 ergänzen: Der Inhalt der gespeicherten Seite ist derselbe wie vor dem Neustart, und eine bekannte neue Adresse liefert einen Fehlerstatus, danach ist kein Seiteneintrag dieser Adresse abgelegt. Den ungültigen Schlüssel nur im lokalen Spike setzen.

### R6 · niedrig · Plan E4 · gescheiterte Erneuerung

`response-cache/index.js`: Liegt ein Eintrag vor und ist er nicht über `expire` hinaus (`isStale !== -1`), liefert der Abruf ihn aus (Zeilen 217–223). Scheitert die Erneuerung im Hintergrund, bleibt der Aufrufer bei diesem Eintrag; der Fehler wird nur geloggt (Zeilen 237–241 und 257–262). `retainPreviousCacheEntry` schreibt denselben Inhalt zurück und setzt `revalidate` auf 3 bis 30 Sekunden (Zeilen 328–337). Der Inhalt bleibt, der nächste Versuch kommt früher als nach 10 Minuten. E4 sagt „der vorhandene Seiteneintrag bleibt“; das stimmt für den Inhalt. Der Spike sollte den verkürzten Takt nicht als Fehler werten.

Wirft die Erzeugung beim ersten Abruf einer Adresse ohne Eintrag, gibt es keinen alten Wert. `handleGet` wirft weiter (Zeile 264), die Antwort ist ein Fehler, und ein Eintrag wird nur mit `cacheControl` gespeichert (Zeilen 311–314). Ein Wurf ohne erfolgreichen Prerender hinterlässt keinen Seiteneintrag. Das gilt nur, wenn die Seite wirklich wirft (R3).

Vorschlag: In E4 einen Satz: Nach einer gescheiterten Erneuerung bleibt der Inhalt, Next versucht es nach wenigen Sekunden erneut. Spike-Punkt 9 erwartet weiter HTTP 200 und denselben Inhalt.

### R7 · niedrig · Plan E11 · Zeitumstellung im Frühjahr

Die zwei Zeitpläne plus Fenster 02:00–03:59 und Tagesmarke treffen 02:30 Uhr in der Winter- und in der Sommerzeit, auch wenn GitHub bis zu etwa 90 Minuten verspätet startet. Im Sommer liegen beide Läufe im Fenster (02:30 und 03:30); die Tagesmarke lässt nur den ersten zu. In der Nacht auf den 31.10.2027 fällt 02:30 zweimal; die Marke verhindert den zweiten Lauf. In der Nacht auf den 28.03.2027 gibt es 02:30 Uhr deutscher Zeit nicht. Der Lauf um 01:30 UTC ist dann 03:30 Uhr und liegt noch im Fenster. Der Plan sollte diese eine Nacht nennen, sonst wirkt 03:30 wie ein Fehler.

Ein Lauf, der erst nach 03:59 Uhr deutscher Zeit startet, fällt aus. Das ist dieselbe Folge wie ein ausgelassener GitHub-Lauf und steht schon unter Risiken.

Vorschlag: In E11: In der Nacht der Umstellung auf Sommerzeit startet der Lauf um 03:30 Uhr, weil 02:30 nicht existiert.

### R8 · niedrig · Plan E5 und Abschnitt 3 · „spätestens nach etwa 10 Minuten“

`'max'` setzt den Tag auf stale und lässt `expire` beim Profil `max` ein Jahr (`config-shared.js` Zeilen 178–182, `revalidation-utils.js` Zeilen 109–124, `file-system-cache.js` Zeilen 89–93). Der nächste Abruf einer anderen gespeicherten Seite liefert die alte Fassung und erneuert im Hintergrund. Die Listen lesen den Pool; nach `'max'` ist der erste Abruf alt, der folgende neu, sobald die Hintergrund-Erneuerung fertig ist. „Spätestens nach etwa 10 Minuten“ ist die obere Grenze, falls diese Erneuerung die noch alten Nachbardaten mitspeichert und die Seite erst beim nächsten `revalidate` wieder drankommt. Für eine Seite, die niemand abruft, beginnt die Frist erst mit dem nächsten Abruf (F5 a). Die Formulierung passt als späteste Frist nach einem Abruf, nicht als Uhr ab der Admin-Änderung.

F5 (b) wurde am 21.12. mit „erster Abruf alt, zweiter neu“ beantwortet. Die Präzisierung auf etwa 10 Minuten ist dem Auftraggeber laut Plan noch nicht mitgeteilt.

Vorschlag: Die Frist so schreiben: Nach einem Abruf, der die Erneuerung anstößt, ist die andere Seite spätestens nach etwa 10 Minuten neu. Die Mitteilung zu F5 (b) vor der Freigabe einholen.

### R9 · niedrig · Plan Schritt 2 Punkt 4 · Ablagepfad

`file-system-cache.js` `getFilePath` legt `APP_PAGE` unter `<serverDistDir>/app` ab (Zeilen 480–483). Schlüssel, die mit `/route-cache/` beginnen, liegen direkt unter `<serverDistDir>` (Zeilen 489–491, `route-cache-key.js` Zeile 36). Der erwartete Pfad `<distDir>/server/app/event/…` ist die richtige erste Annahme. Der Spike soll den gefundenen Pfad nennen, falls zur Laufzeit erzeugte Seiten unter `route-cache` landen.

Vorschlag: Punkt 4 so lassen und den gemessenen Pfad in die Historie schreiben, auch wenn er vom erwarteten abweicht.

## Zu den Prüffragen

1. N3, N5, N6, N8, N9 und N10 sind eingearbeitet. N1, N2, N4 und N7 sind im Text angekommen, tragen aber wegen R1 bis R5 noch nicht vollständig.
2. Die Lesart stimmt für Grenzen, die direkt unter der Seite laufen. `propagateCacheLifeAndTagsToRevalidateStore` nimmt das Minimum von `stale`, `revalidate` und `expire` und die Vereinigung der Tags (`use-cache-wrapper.js` Zeilen 601–616). Eine Grenze mit ausdrücklichem `cacheLife` setzt `explicitRevalidate`/`explicitExpire` (`cache-life.js` Zeilen 59–69). Beim Abschluss der Grenze gelten diese Werte, nicht das Minimum der inneren Lader (Zeilen 798–810). Nur die äußerste Grenze meldet an den Prerender (Zeilen 464–465). Innere Lader mit `expire` 3600 drücken den Seiteneintrag deshalb nicht, solange sie in der äußeren Funktion laufen. Der Prerender startet bei `INFINITE_CACHE` (`app-render.js` Zeilen 5406–5407 und 5625–5626) und gibt `collectedRevalidate`/`collectedExpire` weiter (Zeilen 1138–1139 und 5926–5927). `applyMetadataFromPrerenderResult` schreibt sie nach `metadata.cacheControl` (Zeilen 1982–1986). `send-payload.js` Zeilen 60–61 und `getCacheControlHeader` (`cache-control.js` Zeilen 12–18) bauen `s-maxage=<revalidate>, stale-while-revalidate=<expire − revalidate>`. `1209600 − 600 = 1209000` ist richtig, sofern keine andere direkte Grenze ein kleineres `expire` meldet. Die Layout-Lader tun das heute (R1). Deshalb ist der erwartete Kopf mit dem Plan in der jetzigen Form nicht erreichbar.
3. Ja: Eine gescheiterte Erneuerung im Hintergrund lässt den vorhandenen Eintrag stehen (`response-cache/index.js` Zeilen 217–241 und 328–337). Next verkürzt dabei `revalidate` auf 3–30 Sekunden. Wirft die Funktion beim ersten Abruf einer Adresse ohne Eintrag, gibt es keinen alten Wert; die Anfrage endet mit Fehler, ein Seiteneintrag entsteht nicht. Das setzt voraus, dass ein Lesefehler wirklich wirft (R3).
4. Für die Event-Seite reicht der Weg: `areTagsExpired` ist wahr, sobald irgendein Tag des Eintrags mit `{ expire: 0 }` ungültig ist (`tags-manifest.external.js` Zeilen 28–39). `incremental-cache/index.js` setzt dann `isStale = -1` (Zeilen 461–462), und der Abruf wartet auf die neue Fassung, auch wenn `events` nur stale ist (`areTagsStale`, danach `isStale = true`). `eventEinzelnLaden` muss dabei selbst mit `{ expire: 0 }` verworfen sein, sonst speichert die neue Seite wieder den alten Pool. Die sieben Routen sind die vollständige Liste der Sammel-Tags `events`/`orte`. Für Orte und mehrere Guide-Details fehlt der Einzel-Lader (R2), und nicht jede Route kennt die IDs (R4). „Andere Seiten spätestens nach etwa 10 Minuten“ ist als obere Grenze nach dem anstoßenden Abruf richtig (R8).
5. Saal-Knöpfe, Öffnungszeiten im Browser und `InDerNaehe` stehen in E3 und in der Abnahme. Die Weihnachtsmarkt-Detailseite rechnet „heute“ schon im Browser (`wm-zustand.tsx`). Offen bleibt nur, was R1 und R2 für dieselben Seiten an der Speicherdauer und am Einzel-Tag ändern.
6. Zwei Zeitpläne, Fenster und Tagesmarke sind ganzjährig richtig, einschließlich verspäteter Läufe innerhalb von 02:00–03:59 und der doppelten Stunde im Oktober. Die Frühjahrsnacht startet um 03:30 (R7). Sperre mit PID, Abbruch bei Ordnerwechsel, Fehlerquote und Notaus, Gruppe `website-server` und die Jail-Prüfung beim ersten Handlauf reichen für den Plan. Ob der Hintergrundlauf die SSH-Sitzung überlebt, bleibt die Messung des ersten Laufs.
7. Der Spike ist lokal mit `SUPABASE_URL`/`SUPABASE_KEY` ohne `SUPABASE_SERVICE_KEY` durchführbar und schreibt nicht in die Live-Datenbank. Die Admin-Probe ruft nur `revalidateTag` auf. Eindeutig ist er erst, wenn Punkt 9 zur Bestätigung gehört und R1 im Plan steht, sonst scheitert Punkt 3 ohne benannte Ursache.
8. Es fehlen die Layout-Lader in E4, die Einzel-Lader der Orts- und Guide-Seiten, die Fehlerunterscheidung von `ortLaden`/`eventEinzelnLaden`, die Herkunft der IDs in den Sammel-Routen, Punkt 9 in der Spike-Bestätigung und die Mitteilung der geänderten F5-(b)-Frist.

## Gesamteinschätzung

Runde 3 liest den Next-Quelltext an der richtigen Stelle: Eine äußere `"use cache"`-Grenze mit eigenem `cacheLife` meldet ihre Werte an den Seiteneintrag, und `{ expire: 0 }` auf einem Tag des Eintrags erzwingt die neue Fassung trotz `'max'` auf dem Sammel-Tag. Für die Event-Seite ist der Weg damit beschrieben.

Freigeben lässt sich der Plan so nicht. Das Root-Layout lädt den Event-Pool und die Guide-Zahlen bei jeder Seite und meldet `expire` 3600; der Seiteneintrag bliebe bei einer Stunde. Die Ortsseite und die Club-, Spielplatz- und Weihnachtsmarkt-Details lesen ihren Eintrag nicht über den im Plan genannten Einzel-Lader, deshalb würde `'max'` die geänderte Seite wieder alt speichern. Beides muss vor der Freigabe im Plan stehen.

umsetzungsreif: nein
