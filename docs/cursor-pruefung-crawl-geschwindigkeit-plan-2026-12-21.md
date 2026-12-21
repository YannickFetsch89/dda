# Cursor-Prüfung: Plan Crawl-Geschwindigkeit (21.12.2026)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md`, `CLAUDE.md`, Code im Worktree `sitemap-indexierung-5db25a`, Next.js 16.4.6 (`web/package.json`; `cacheComponents` und `partialPrefetching` in `web/next.config.ts`), Next-Doku unter `web/node_modules/next/dist/docs/`. Live-Köpfe am 21.12.2026 gegen diesdas.events. Code und Plan unverändert. Nicht committet.

Maßstab wie bei den Planprüfungen dieses Projekts: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## Was am Befund stimmt

Die Messung in Abschnitt 2 trifft zu. Am 21.12.2026, erneut von außen:

| Adresse | Kopf |
|---|---|
| `/guides`, `/impressum`, `/ausblick` | `x-nextjs-prerender: 1`, `x-nextjs-cache: HIT`, `s-maxage=600, stale-while-revalidate=3000` |
| Event-Seite (zwei Abrufe), `/orte/boston-club`, `/kategorie/musik`, `/` | `x-nextjs-postponed: 1`, `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate` |
| `/guides/restaurants-cafes` | `x-nextjs-postponed: 1`, `no-store` |
| `/karte/region.pmtiles` | 50 273 100 Bytes, `Cache-Control: public, max-age=0` |
| `robots.txt` | kein `Disallow: /karte/` |

Die Daten-Lader sind gecacht: `eventPoolLaden` und `eventLaden` in `web/lib/daten.ts` mit `cacheLife({ stale: 300, revalidate: 600, expire: 3600 })` und Tag `events`. Orte-Lader in `web/lib/orte.ts` ebenso (`NORMAL`, `expire: 3600`). Die Seite rendert trotzdem bei jedem Abruf. Die Event-HTML enthält H1 und JSON-LD.

`export const instant = false` steht in 30 Dateien unter `web/app/`, darunter `web/app/event/[kategorie]/[slug]/page.tsx` Zeile 58. Die Next-Doku zu `instant`: `false` schaltet die Prüfung der sofortigen Navigation ab. „The route still uses prerendering and streaming.“ Die Ursache der langsamen Detailseiten steht in P2.

Uhrzeit und Nutzer, soweit der Plan fragt: `Oeffnungszeiten` ruft `connection()` und liest dann `new Date()` (`web/components/ort-detail.tsx` Zeilen 50–52). Restaurant-, Kneipen-, Club- und Spielplatz-Details legen das in eine eigene Suspense-Grenze. Die Weihnachtsmarkt-Übersicht liest die Uhr nach `connection()` in `GefilterteAnsicht` (`web/app/guides/weihnachtsmaerkte/page.tsx` Zeile 328), die Startbox ebenso (`web/components/wm-startbox.tsx` Zeile 25). Konto, Merkliste und Cookie-Hinweis sind Client-Bausteine (`web/components/konto.tsx`, `cookie-banner.tsx`). App-Erkennung und Konto-Hinweis laufen als Inline-Skript im Browser (`web/lib/app-kopf-skript.ts`, `web/lib/konto/kopf-skript.ts`); das App-Skript sagt ausdrücklich, dass der Server nicht verzweigt und die HTML-Seite für Browser und App gleich ist. Das Layout liest keine Cookies. `proxy.ts` setzt Statuscodes vor dem Rendern und schreibt keine nutzerabhängige Inhaltsseite.

## Befunde

### P1 · hoch · Plan E4, Abschnitt 3, Abschnitt 7 · `cacheLife.expire`

E4 gibt den gespeicherten Seiten dieselbe Lebensdauer wie den Daten-Ladern: neu nach 10 Minuten, verworfen nach 1 Stunde ohne Abruf. Die Next-Doku zu `expire`: nach dieser Zeit ohne Abruf erzeugt der nächste Abruf den Inhalt wieder synchron. Die schon vorgerenderten Seiten zeigen live genau dieses Fenster: `s-maxage=600` und `stale-while-revalidate=3000` (600 + 3000 = 3600). `/guides` bleibt warm, weil oft jemand die Seite abruft.

Google crawlt die Detailseiten selten. Plan Abschnitt 1: Restaurant-, Orts- und Club-Seiten zuletzt am 5./6.12. Beim nächsten Google-Abruf derselben Adresse ist der Seiteneintrag dann älter als eine Stunde und weg. Die Antwort ist wieder so langsam wie heute. Die Abnahme misst den zweiten Abruf unmittelbar nach dem ersten und wäre grün, ohne die Crawl-Zeit zu senken.

Die Daten-Lader dürfen bei `expire: 3600` bleiben: Listen und die Startseite halten den Pool warm. Die gespeicherte HTML-Seite braucht ein eigenes, längeres `expire`.

Vorschlag: Für die gespeicherten Seiten `revalidate` bei 10 Minuten lassen und `expire` deutlich über den üblichen Crawl-Abstand setzen (Tage). Ein seltener Abruf liefert dann die vorhandene Fassung sofort und erneuert im Hintergrund. Das weicht von „höchstens 10 Minuten alt“ beim ersten seltenen Abruf ab. F2 deckt nur die Scraper-Verzögerung der Daten. Diese Abweichung gehört als eigene Entscheidung in den Plan. Abnahme ergänzen: dieselbe Adresse nach mehr als einer Stunde ohne weiteren Abruf zeigt weiter `x-nextjs-cache: HIT` oder `STALE` und TTFB ≤ 150 ms. Reicht das nicht, die Sitemap-Adressen nach dem Deploy und danach regelmäßig vorwärmen.

### P2 · hoch · Plan Abschnitt 2 und E2 · fehlendes `generateStaticParams`, `partialPrefetching`

Im `web/`-Baum gibt es kein `generateStaticParams`. Die Next-Doku: fehlt die Funktion, wird die dynamische Route zur Laufzeit gerendert. Mit Cache Components muss sie mindestens einen Parametersatz liefern; ein leeres Array ist ein Build-Fehler. Die Event-Seite liest `params` oben, ohne äußere Suspense-Grenze, damit H1 und Termin im ersten HTML stehen. Genau dieses Lesen zur Anfrage erklärt `x-nextjs-postponed` und `no-store`. Dasselbe Muster haben Kategorie, Reihe, Tag und die Guide-Details. `instant = false` ist die Folge der SEO-Entscheidung „volles HTML“, nicht die Render-Ursache.

`partialPrefetching` ist an. Die Doku „ISR with Cache Components“: für einen Slug außerhalb von `generateStaticParams` liefert Next die App-Shell und ergänzt die Seite im Hintergrund. Erst der nächste Abruf bekommt die fertige Seite. `ensureStatic = 'navigation'` lässt den ersten Abruf auf die vollständige statische Seite warten. Google ruft eine Detailseite oft nur einmal ab. Eine Shell ohne H1, Termin und JSON-LD wäre für die Suche schlechter als die heutige langsame, aber vollständige Seite.

Die Event-Seite hat heute keine `loading.tsx` und keine äußere Suspense-Grenze. Ob der erste Abruf nach dem Umbau trotzdem die Shell schickt, muss der Spike am HTML messen. E2 und Schritt 2 prüfen `x-nextjs-cache` und TTFB, nicht den Inhalt der ersten Antwort. `instant = false` soll für Variante A entfallen; ohne Ersatz kann die erste Antwort die Shell sein.

Vorschlag: In E2 und Schritt 2 festlegen: der erste Abruf eines Slugs außerhalb der Startmenge liefert die vollständige Seite (H1, Termin, JSON-LD im HTML), etwa mit `ensureStatic = 'navigation'`. Jeder Satz in `generateStaticParams` enthält alle dynamischen Abschnitte der Route, bei Events `kategorie` und `slug`. Die Startmenge bleibt klein, wie im Plan. Unbekannte Slugs bleiben Sache von `proxy.ts` (404), `dynamicParams` bleibt an.

### P3 · mittel · Plan E2 Variante A und E4 · Ablage, `cacheLife`, `revalidateTag`

Die Richtung von Variante A stimmt. Self-Hosting-Doku: der Seitencache liegt standardmäßig auf der Platte der einen `next start`-Instanz, zusätzlich im Speicher (Standard 50 MB, `cacheMaxMemorySize`). „Kein RAM-Limit“ stimmt so nicht: fällt ein Eintrag aus dem Speicher, kann die Platte ihn halten. Der Spike soll den tatsächlichen Ordner nennen, erwartet unter dem aktiven `distDir` (`.next-a` oder `.next-b`).

`cacheLife` gilt nur in einem `'use cache'`-Bereich. Variante A speichert die Seite über den ISR-Cache, nicht über `'use cache'` auf der Seite. Welche Lebensdauer der Seiteneintrag dann hat, sagt der Plan nicht. Live folgen die vorgerenderten Seiten dem 10-Minuten-/1-Stunden-Takt der Lader. Ohne eigene Vorgabe erbt die Detailseite voraussichtlich denselben Takt, und P1 bleibt.

`revalidateTag` wirkt auf Einträge, die den Tag tragen. Die Admin-Routen rufen schon `revalidateTag(EVENTS_CACHE_TAG, { expire: 0 })` (`web/app/api/admin/events/[id]/route.ts` Zeile 41). `{ expire: 0 }` heißt: der nächste Abruf wartet auf die neue Fassung, alte Fassung wird nicht ausgeliefert. Das passt zu „im Admin sofort sichtbar“, macht diesen einen Abruf aber wieder langsam. Ob der HTML-Seiteneintrag den Tag `events` trägt, ist offen. Trägt nur der Daten-Lader den Tag, kann die gespeicherte Seite die alte Fassung behalten, bis ihr eigenes `revalidate` greift.

Vorschlag: Spike-Protokoll um Ablagepfad, Lebensdauer des Seiteneintrags, Tag an der Seite und einen Admin-Eingriff mit `expire: 0` ergänzen. Erst wenn danach die neue Fassung kommt, gilt E4. `expire` und `stale` der Seite über den Schwellen halten, ab denen Next den Teil nicht mehr vorab erzeugt (`expire` unter 5 Minuten, `stale` unter 30 Sekunden).

### P4 · mittel · Plan E3 und E5 Gruppe 2 · Suspense auf den Guide-Details

E3 nennt Öffnungszeiten, Weihnachtsmärkte und die Startbox. Die Guide-Details haben weitere Suspense-Grenzen. Restaurant-Detail: Öffnungszeiten, `OrtProgramm`, `EventsInDerNaehe`, `Aehnliche` (`web/app/guides/restaurants-cafes/[slug]/page.tsx` Zeilen 153–197). Kneipen, Clubs und Spielplätze ebenso für die Öffnungszeiten. Die Doku zum ISR-Upgrade: erreicht das Rendern ungecachte Daten oder `connection()` in Suspense, speichert Next die Seite mit diesen Platzhaltern. Öffnungszeiten sollen Platzhalter bleiben. Programm, Events in der Nähe und ähnliche Orte sind Inhalt, den Google sehen soll. Bleiben sie hinter Suspense und sind ihre Daten nicht für die Vorab-Erzeugung geeignet, fehlt dieser Teil im gespeicherten HTML.

Vorschlag: In E3 und Schritt 3 je Guide-Detail die Suspense-Grenzen auflisten. Uhrzeit bleibt Loch. Programm, Nähe und Ähnliche gehören in die gespeicherte Hülle, sobald ihre Lader gecacht sind und `expire` mindestens 5 Minuten beträgt. Abnahme: Stichprobe der Guide-Details enthält diese Abschnitte im ersten HTML, nicht nur H1 und JSON-LD.

### P5 · mittel · Plan Abschnitt 7 · Abnahme

Es fehlen Abnahmepunkte, ohne die das Crawl-Ziel ungeprüft bleibt:

- Erster Abruf eines Slugs außerhalb der Startmenge enthält H1 und JSON-LD (P2).
- Abruf nach mehr als einer Stunde ohne Verkehr bleibt schnell (P1).
- Nach einem Deploy: eine Adresse aus der Startmenge und eine Adresse, die nur zur Laufzeit erzeugt wurde. Der neue Ordner hat den Laufzeit-Cache des vorigen Ordners nicht.
- `?_rsc=` derselben Detailseite ist nach dem zweiten Abruf gespeichert oder nicht langsamer als das HTML. E7 behauptet das, die Abnahme prüft es nicht.
- `/karte/region.pmtiles` bleibt für Besucher erreichbar (HTTP 200). robots.txt sperrt nur Crawler.
- Guide-Detail: Programm bzw. die übrigen Inhaltsblöcke stehen im gespeicherten HTML (P4).

Schritt 1 nennt schon `tests/robots.test.ts`. Der Test „lässt Inhaltsseiten frei“ soll `/karte/…` nach der Sperre nicht mehr als frei erwarten; ein eigener Fall für `Disallow: /karte/` fehlt im Plan als konkreter Fall, der Schritt sagt nur „Test“.

Vorschlag: Diese Punkte in Abschnitt 7 aufnehmen. Schritt 0 soll je Routen-Typ die Ursache trennen: fehlendes `generateStaticParams`, Lesen von `params` oder `searchParams`, `connection()`, Renderzeit, Zeit in `proxy.ts`.

### P6 · niedrig · Plan Abschnitt 2 · `instant = false`

Die Zahl 30 stimmt. Die Zuordnung als Render-Ursache nicht (P2). `/guides` in der Messtabelle ist die Übersicht ohne `instant = false` und ohne `params`; sie ist deshalb schnell. Die Guide-Detailseite ist ein anderes Muster. Für den Spike reicht die Tabelle, die Historie sollte die gemessenen Adressen nennen.

Vorschlag: Abschnitt 2 auf die tatsächliche Ursache umstellen: kein `generateStaticParams`, Parameter erst zur Anfrage, deshalb `postponed` und `no-store`.

### P7 · niedrig · Plan E2 Variante B · Arbeitsspeicher

Die Bewertung trifft den Kern. `'use cache'` liegt standardmäßig im Speicher, je Prozess, und geht beim Neustart verloren (`cacheHandlers`-Doku). `cacheMaxMemorySize` begrenzt diesen Speicher und den Seitencache, Standard 50 MB. 3.000 Seiten zu je etwa 150 KB sind rund 450 MB und passen nicht. Googlebot, der selten dieselbe Seite trifft, fände den Eintrag oft nicht mehr. Variante B nur mit größerem Speicher oder einem Handler auf der Platte, und auch dann erst nach dem Spike. Die Vorentscheidung für A ist richtig, sofern P1 und P2 geklärt sind.

### P8 · niedrig · Plan E10 · Deploy und Cache

0,7 GB je Ordner ist als Größenordnung vertretbar; der Deploy-Plan nennt 37 GB frei. Zwei Ordner liegen gleichzeitig. E10 sagt, der Deploy leere den jeweils anderen Ordner wie heute. `deploy.yml` löscht vor dem Build nur den alten Ordner `.next`, nicht `.next-a`/`.next-b`. `next build` leert den Zielordner bis auf `cache` und wenige andere Verzeichnisse (Deploy-Plan E9). Ein alter Laufzeit-Cache im Zielordner kann einen Deploy überdauern oder mit der neuen Build-ID wertlos sein. Nach dem Umschalten startet der neue Ordner ohne die zur Laufzeit erzeugten Seiten des vorigen Ordners. Die Seiten aus `generateStaticParams` entstehen beim Build neu.

Vorschlag: Im Spike und nach dem ersten Live-Deploy die Größe des aktiven Ordners und einen Abruf einer nur zur Laufzeit erzeugten Seite vor und nach dem nächsten Deploy. E10 um diesen Kaltstart ergänzen und den Satz zum Leeren des anderen Ordners an `deploy.yml` und das Verhalten von `next build` anpassen. Die Rückfall-Kopie des vorigen Ordners behält ihren Cache; das gehört in die Platzschätzung.

### P9 · niedrig · Plan E6 · `/karte/`

`Disallow: /karte/` ist für die Indexierung unbedenklich. Die Karte lädt MapLibre, Worker, Schriften und `region.pmtiles` erst im Browser (`guide-karte-lazy.tsx` mit `ssr: false`, `guide-karte.tsx`). Der Seitentext steht im HTML. `/api/guide-karte` ist schon über `/api/` gesperrt. Der Live-Test einer Guide-Seite kann die Karte als blockierte Ressource melden; das ist kein fehlender Seitentext. `max-age=86400` ohne `immutable` passt zum Dateinamen ohne Prüfsumme. Die Datei liegt auf dem Server unter `web/public/karte/`, nicht im Git.

Vorschlag: In der Abnahme „Live-Test ohne Fehler“ so fassen: Seite abrufbar, Text und Canonical da. Blockierte `/karte/`-Dateien sind erwartet. Ein Abruf von `/karte/region.pmtiles` ohne Googlebot bleibt 200.

### P10 · niedrig · Plan E5 Gruppe 5 · Startseite und `/entdecken`

`/` und `/entdecken` lesen `searchParams` oben, ohne äußere Suspense-Grenze (`web/app/page.tsx` Zeilen 56–66, `web/app/entdecken/page.tsx`). Deshalb sind sie live `postponed`, zusätzlich zum fehlenden `generateStaticParams` bei den dynamischen Routen. `/orte` liest Filter schon in Suspense und liefert die ungefilterte Ansicht als Fallback. Gruppe 5 kommt nur, wenn Schritt 0 Nutzen zeigt. Ohne diesen Hinweis kann der Umbau die Startseite für gespeichert halten, obwohl das Lesen der Parameter sie dynamisch hält.

Vorschlag: In E5 oder Schritt 0 vermerken: Startseite und `/entdecken` bleiben dynamisch, solange `searchParams` oben gelesen werden. Die Sitemap nennt `/` ohne Parameter. `/entdecken` mit Einzelfilter leitet `proxy.ts` um; die Seite ohne Parameter ist der Kandidat, falls Gruppe 5 kommt.

### P11 · niedrig · Plan E3 · `/orte/[slug]?saal=`

Die Ortsseite liest `searchParams` (`?saal=`) in `Programm`, und `Programm` steht schon in Suspense (`web/app/orte/[slug]/page.tsx` Zeilen 131–132 und 357–358). Die Hülle ohne Parameter kann gespeichert werden. `?saal=` bleibt ein Loch und gehört nicht in die Sitemap. E3 nennt diesen Fall nicht.

Vorschlag: In E3 `searchParams` nennen. Abnahme: `/orte/<slug>` ohne Parameter ist gespeichert.

### P12 · niedrig · Plan E9 · kein Schalter

Vertretbar. Ob eine Route vorgerendert wird, steht im Routen-Code; eine Konstante schaltet das nicht sauber um. Eigener Commit je Gruppe und Rückweg per Revert plus Deploy entsprechen dem Deploy ohne Lücke. Die Abweichung von der Schalter-Regel in CLAUDE.md ist im Plan benannt. Bedingung: P2 ist vorher erfüllt, sonst kann ein Deploy unvollständige erste Antworten ausliefern.

### P13 · niedrig · `proxy.ts` · Zeit vor der gespeicherten Seite

`proxy.ts` läuft auch vor einer gespeicherten Seite. Für Event, Reihe und Ort prüft `pfadPruefen` die Existenz; Treffer merkt der Prozess (`gemerkt` in `web/lib/pfad-pruefung.ts`). Der Matcher umfasst die Detailrouten, `/karte/` und `/_next` nicht. Nach dem Umbau bleibt diese Prüfung in der Antwortzeit. Schritt 0 misst Renderzeit, nicht ausdrücklich die Zeit im Proxy.

Vorschlag: In Schritt 0 die Proxy-Zeit je Routen-Typ mit ausweisen. Liegt sie schon nahe an 150 ms, reicht das Speichern der Seite allein nicht für die Abnahme.

## Zu den Prüffragen

1. Die Messwerte und das Rendern je Abruf stimmen. `instant = false` ist nicht die Ursache. `ort-detail.tsx` erklärt die Öffnungszeiten. Die Daten-Lader sind gecacht und machen die Seite allein nicht schnell. Es fehlt `generateStaticParams`, und die Seite liest `params` zur Anfrage.
2. E2 ist mit Next 16.4 und `cacheComponents` umsetzbar, wenn `generateStaticParams` mindestens einen vollständigen Satz liefert und der erste Abruf die volle Seite speichert. Unbekannte Slugs beantwortet weiter `proxy.ts`. Erzeugte Seiten liegen im Server-Cache auf der Platte, mit 50 MB im Speicher davor. `cacheLife` und `revalidateTag` wirken nur, wenn der Seiteneintrag die Lebensdauer und den Tag wirklich trägt; das muss der Spike zeigen. Variante B im Arbeitsspeicher ist richtig als Risiko bewertet.
3. Konto, Merkliste, Cookie-Hinweis und App-Erkennung werden nicht in die Server-Seite geschrieben. Die Uhrzeit-Teile, die der Plan nennt, sind schon in Suspense bzw. rufen `connection()`. Offen sind die weiteren Suspense-Grenzen der Guide-Details (P4) und `searchParams` (P10, P11). `proxy.ts` speichert nichts Nutzerabhängiges und kostet weiter Zeit (P13).
4. `/karte/` sperren ist unbedenklich. `?_rsc=` nicht zu sperren ist richtig.
5. E9 ist vertretbar. E10 ist als Größenordnung vertretbar; der Satz zum Leeren des anderen Ordners und der Kaltstart nach dem Deploy fehlen (P8).
6. Es fehlen die Punkte aus P1, P2, P4 und P5.

## Gesamteinschätzung

Der Plan setzt am richtigen Engpass an. Vorgerenderte Seiten sind live schnell und kommen aus dem Cache. Detailseiten rendern bei jedem Abruf neu, obwohl die Daten schon gecacht sind. Die 50-MB-Kartendatei für Crawler zu sperren und `?_rsc=` offen zu lassen, ist sinnvoll. Variante A ist der passende Weg, Variante B im Standardspeicher nicht.

In der jetzigen Fassung behebt der Plan die Crawl-Zeit nicht zuverlässig. Mit `expire` von einer Stunde ist der Seitencache beim nächsten seltenen Google-Abruf leer. Ohne volle erste Antwort kann Google eine Shell statt der Event-Seite bekommen. Beides muss der Plan vor der Freigabe festlegen. Danach kann der Spike zeigen, ob Variante A die Seiten auf der Platte hält, die erste Antwort vollständig ist und eine Admin-Änderung sofort sichtbar wird.

Auch danach bleiben Grenzen, die der Plan selbst nennt: die erste Erzeugung eines Slugs bleibt langsamer, jeder Deploy leert den Laufzeit-Cache des neuen Ordners, und Google erhöht die Crawl-Rate nur langsam. Die Erfolgsmessung nach 2–3 Wochen ist dafür der richtige Maßstab. Die Abnahme muss zusätzlich den seltenen Abruf und den ersten Abruf prüfen, sonst gilt ein Umbau als fertig, der Google weiter langsam antwortet.

umsetzungsreif: nein
