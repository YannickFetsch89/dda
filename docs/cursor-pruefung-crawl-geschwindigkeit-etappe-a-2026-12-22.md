# Cursor-Prüfung: Umsetzung Crawl-Geschwindigkeit Etappe A (22.12.2026)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (E2, E4, E5 mit V1 und K1–K4, E10, E14, E15, E16, Schritt 2, Abschnitt 7, Historie ab 22.12.2026, Anhang Q), `CLAUDE.md`. Geprüft im Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, HEAD `a14558f`, Diff `git diff ccf7a97 HEAD -- web/` (34 Dateien). Der Merge `5e4f8ed` des Hauptbranchs ändert `web/` nicht. Next.js 16.4.6 unter `web/node_modules`. Nichts geändert außer diesem Bericht. Nicht gepusht, nicht committet.

Maßstab: `pushfähig: ja` nur ohne offenen Befund der Schwere hoch oder mittel.

## Tests

| Lauf | Ergebnis |
|---|---|
| `npx vitest run tests/cache-speicher.test.ts tests/seiten-speicher.test.ts tests/admin-seiten-verwerfen.test.ts tests/pool-fehler-takt.test.ts tests/sensibel-ids.test.ts tests/robots.test.ts` | 6 Dateien, 66 Tests, grün |
| `npm test` | 1393 Tests, davon 2 rot in `tests/social-jetzt-posten.test.ts` (Zeitüberschreitung 5 s, danach Folgefehler). Derselbe Lauf der Datei allein: 5 Tests grün. Die Datei gehört nicht zu Etappe A; die Historie vom 22.12. nennt denselben Ausreißer. |
| `npx tsc --noEmit` | grün |

ESLint und `npm run build` sind in dieser Prüfung nicht gelaufen. Die Historie vom 22.12. nennt Build grün und die Laufzeitprobe `MISS` → `HIT`.

## Geprüft ohne Befund

- **`.rsc`-Bedingung im Normalfall.** `get()` liest `.rsc`, wenn `!ctx.isFallback && (!ctx.isRoutePPREnabled || meta.postponed == null)` (`file-system-cache.js` Z. 225–227). `rscNoetig` schreibt nur für `APP_PAGE`, mit PPR, ohne Fallback, `postponed == null` und vorhandenem `rscData` (`cache-speicher.cjs` Z. 30–39). Ohne PPR schreibt Next die Datei selbst (`set()` Z. 426). `getCacheContext` der Antwort-Zwischenspeicher setzt `kind`, `isRoutePPREnabled` und `isFallback`, kein `fetchCache` (`response-cache/index.js` Z. 341–357). Die Zusatzprüfungen `fetchCache` und `rscData` ändern den Laufzeitpfad der Event-Seite nicht. `meta.postponed` stammt aus `data.postponed` (`set()` Z. 443).
- **Erstes Schreiben.** `.rsc` entsteht vor `super.set()`. `get()` liest zuerst `.html` (Z. 168). Fehlt `.html`, liefert `get()` `null`. Ein Abbruch vor dem HTML hinterlässt keinen lesbaren Eintrag.
- **Tag-Datei.** Pfad `<serverDistDir>/../cache/ddd-verworfene-tags.json`. Next übergibt `serverDistDir` an den Handler (`incremental-cache/index.js` Z. 140–148). `next build` leert den Zielordner und lässt `cache` stehen (`build/index.js` Z. 625–632). Deploy baut in den gerade inaktiven Ordner `.next-a` oder `.next-b`. `website.sh` startet einen `next start`-Prozess. Laden einmal je Prozess, vorhandene Einträge im Manifest gewinnen, Aufbewahrung 15 Tage, Speichern über temporäre Datei und Umbenennen, `revalidateTag` des Handlers wird von `IncrementalCache.revalidateTag` aufgerufen (Z. 195–197). `{ expire: 0 }` setzt `expired` auf jetzt; `'max'` setzt nur `stale` (`file-system-cache.js` Z. 84–95). `behalten` merkt beide Fälle. Nach dem Neustart gilt ein Eintrag als abgelaufen, wenn `expired > lastModified` (`areTagsExpired`). Alte Tags aus einem früheren Leben desselben Ordners sind älter als neu gebaute Seiten und treffen sie nicht. Der Test liest nach geleertem Modul und `maxMemoryCacheSize: 0` von der Platte; die Gegenprobe ohne eigenen Speicher liefert `null`.
- **Event-Seite.** `generateStaticParams` nimmt `eventStartmenge()` aus derselben Zuordnung wie die Teil-Sitemap `events`; Kategorie kommt aus `kategorieAusDb`. `ensureStatic = "navigation"`, `instant = false`. Slug-Tag ist die erste Anweisung in `eventMetaDaten`, `EventSeiteGespeichert` und `eventEinzelnLaden`, jeweils aus dem dekodierten Slug. Unbekanntes Event: Metadaten „nicht gefunden“, Seite `notFound()`. Lesefehler und fehlender Client werfen. Pool und Fernpool laufen über `poolPflicht` (`quelle === "supabase"` und kein `fehler`). Beispieldaten und Fehler-Leerlisten der Nachbarn werden nicht gespeichert. Nebenblöcke (Clubs, Guide-Orte, Ticket-Quellen, Ortszeile, Weihnachtsmärkte, Magazin-Verweise) dürfen bei Fehler leer bleiben. `ErwaehntImMagazin` liest `magazinVerweiseLaden` mit Tag `magazin-verweise`. Der Default-Export liest nur `params`.
- **Admin-Routen.** Alle sieben Routen nutzen `eventsVerwerfen` / `orteVerwerfen` / `vorschlaegeVerwerfen`. Kein `revalidateTag` auf `events` oder `orte` mit `{ expire: 0 }` außerhalb von `sammelTagNotfall`. Bild-Tags `event-bild-<id>` und `ort-foto:<slug>` bleiben sofort. `bild_fokus` am Event ist bearbeitbar und läuft über dieselbe Verwerfung wie jede andere Feldänderung. Slug von Event und Ort ist im Admin nicht änderbar. `events/[id]` verwirft bei `ort_id` alten und neuen Ort. `orte/[id]` liest vor Schließen und Zusammenlegen die Event-IDs seitenweise; Lesefehler → `sammelTagNotfall("events")`. Vorschlag nicht lesbar oder Art unbekannt → Notfall auf beide Sammel-Tags. `protokoll` liest `slug` bei Event und Ort. `eventsVerwerfen` leert den Proxy-Merker, sobald mindestens eine Event-ID dabei ist (V1); `freigeben` übergibt die neue ID. Ablehnen eines Vorschlags verwirft nichts.
- **E16.** Erfolg: Pool 300/600/3600, Fernpool 300/900/3600. Lesefehler mit Lese-Client: 30/60/120. Ohne `SUPABASE_URL`/`SUPABASE_KEY`: normaler Takt. `poolFehlerTakt` fragt denselben `leseClient` wie die Pool-Abfrage. `generateStaticParams` wirft bei nicht ladbarem Pool, der Build scheitert. `/heute` hat kein äußeres `cacheLife`; dort bestimmt der Pool-Takt die Seite, der kurze Fehlertakt verkürzt die Beispieldaten wie beabsichtigt. `rahmenDaten()` und die Event-Seite setzen `cacheLife("seite")` vor dem Laden; `use-cache-wrapper.js` Z. 801–802 nimmt bei gesetztem `explicitExpire` diesen Wert, kurze innere Takte verkürzen die äußere Grenze nicht.
- **Einzel-Tag-Regel.** Lader mit ID- oder Slug-Eingabe setzen den Einzel- bzw. Slug-Tag zuerst: `eventEinzelnLaden`, `eventOrtLink`, `eventQuellenLaden`, `ortZeileAbfragen`, `programmLaden` (Blöcke zu 100), `ortLaden`, `spielstaetteLaden`, `reiheLaden`. Ausnahmen im Test: `eventLaden`, `beitragLaden`, `eventsFuerIds`, `orteFuerSlugs`, `guideHaeuserLaden`. Gründe stehen in Plan E4/E5 (Listen-Weg, Magazin-Seiten, Übersicht `/orte`). `reiheLaden` trägt zusätzlich `events` (W6).
- **Startmenge und Rahmen.** Leere Startmenge wirft. `rahmen.tsx` liest nur `rahmenDaten()`. Bei nicht ladbarem Pool rechnet `rahmenAusPool` keine Wochenzahlen.

## Befunde

### CA1 · mittel · `web/cache-speicher.cjs` Z. 9–10 und Z. 93–104 · `file-system-cache.js` Z. 168 und Z. 225–227

E15 verlangt, `.rsc` unter genau der Lesebedingung zu schreiben, und zwar vor den übrigen Dateien, damit ein Eintrag mit `.html` vollständig ist. Das gilt für das erste Schreiben. Bei der Erneuerung liegen altes `.html` und altes `.meta` schon da. `set()` überschreibt `.rsc` mit `fs.promises.writeFile` am Zielpfad. `writeFile` kürzt die Datei und schreibt danach. `get()` liest `.html`, dann `.meta`, dann `.rsc` und gibt den gelesenen Puffer zurück. Ein Leser, der die Platte trifft (Arbeitsspeicher 50 MB, Seite verdrängt, oder Neustart mitten im Schreiben), kann altes HTML mit einer gekürzten oder neuen `.rsc` bekommen. `readFile` einer halb geschriebenen Datei wirft nicht; der `catch` in `get()` greift nur bei Lesefehlern. Next schreibt HTML ebenfalls ohne Umbenennen (`multi-file-writer.js` Z. 61); der neue Pfad verlängert dieses Fenster um die `.rsc` und stellt sie zeitlich vor das HTML.

Vorschlag: `.rsc` in eine temporäre Datei schreiben und erst nach erfolgreichem `super.set()` umbenennen, oder die Ziel-Datei atomar ersetzen. Den Test um den Fall „Erneuerung bei vorhandenem Eintrag“ ergänzen.

### CA2 · mittel · Plan Schritt 2 Z. 720–722 · Historie 22.12. (Spike und Etappe A) · Anhang Q Z. 1380–1382

Schritt 2 sagt: E2 und E4 gelten als bestätigt, wenn die Punkte 2, 3, 4, 5, 6, 7, 8, 9, 10 und 11 erfüllt oder entschieden sind; sonst Rückfrage mit den Messwerten. Nach E15 sind 6, 7e, 8 und 9 gemessen. Punkt 5 (Abruf nach mehr als einer Stunde, `HIT`/`STALE`) und Punkt 10 (kurzer Fehler-Takt innen, Kopf der Seite weiter `stale-while-revalidate=1209000`) fehlen. Die Historie verschiebt beide auf die Umsetzung von Etappe A. Die Historie zu Etappe A und Anhang Q halten fest, dass sie weiter nicht gemessen sind. Punkt 10 ist aus dem Quelltext gefolgert (`rahmenDaten` und Event-Seite setzen `cacheLife("seite")`). Punkt 5 ist durch die Neustart- und Verdrängungsmessung nicht ersetzt: jene prüfen die Platte, nicht das Alter des Eintrags. Die Live-Abnahme wiederholt den Abruf nach mehr als einer Stunde erst nach dem Push.

Vorschlag: beide Punkte lokal messen und in die Historie schreiben, oder die Rückfrage aus Schritt 2 einholen, bevor Gruppe 1 live geht.

### CA3 · niedrig · `web/tests/cache-speicher.test.ts` · `web/tests/admin-seiten-verwerfen.test.ts` Z. 315–320 · `web/tests/seiten-speicher.test.ts` Z. 206–211

Die Speicher-Tests sichern Version, zwei Quelltextstellen, Neustart-Lesen, Tag-Datei und das Aufbewahrungsfenster. Ungeprüft bleiben das Überschreiben einer vorhandenen `.rsc`, mehrere Prozesse, der echte Pfad unter `.next-a`/`.next-b` und das Übernehmen eines `'max'`-Eintrags nach dem Neustart. Der Admin-Test führt `meldungen` nur als Suche im Quelltext aus. Von `orte/[id]` fehlen eigene Tag-Prüfungen für Bearbeiten, freigegebenen Text, Bild, `bild_fokus`, Instagram, Club, Weihnachtsmarkt und Spielplatz; der Code ruft dort `cacheLeeren`. Der Seiten-Test liest `ensureStatic` und die Startmenge, prüft `poolPflicht` auf der Event-Seite und in `eventMetaDaten` nicht am Quelltext.

Vorschlag: die fehlenden Aktionen und die Pool-Regel der Seite in die bestehenden Tests aufnehmen; den Speicher-Test um Erneuerung und `'max'` nach Neustart erweitern.

### CA4 · niedrig · `web/lib/admin/seiten-verwerfen.ts` Z. 82–98 und Z. 105–113 · `web/app/api/admin/vorschlaege/[id]/route.ts` Z. 21

`vorschlagFolgen` liefert `null` nur bei unbekannter Art. Ist die Art bekannt und fehlt die ID im JSON, kommt eine leere ID-Liste. `vorschlaegeVerwerfen` ruft dann `eventsVerwerfen([])`: Sammel-Tag `'max'`, kein Einzel-Tag, kein Notfall, Proxy-Merker unverändert. Die geänderte Event-Seite bliebe bis zur nächsten Erneuerung die alte Fassung. Die Route behandelt nur den Lesefehler und die fehlende Zeile als Notfall.

Vorschlag: bekannte Art ohne gültige Event-ID wie eine unbekannte Art behandeln und `sammelTagNotfall` aufrufen.

### CA5 · niedrig · `web/app/api/admin/orte/[id]/route.ts` Z. 183–184 und Z. 194–195

Beim Schließen und Zusammenlegen verwirft die Route die ID des zweiten Ortes, dessen Slug aber nicht. Für Gruppe 1 reicht die Orts-ID: die Event-Seite trägt `ort-<id>` über `ortZeileAbfragen`. Gespeicherte Orts- und Guide-Seiten der Etappe B tragen den Slug-Tag. Fehlt der Slug des Ziels, bleibt ein gespeichertes „nicht gefunden“ unter der Ziel-Adresse bis zum Ablauf stehen, sobald diese Seiten umgestellt sind.

Vorschlag: vor Etappe B den Slug des zweiten Ortes mitlesen und an `orteVerwerfen` übergeben.

## Antworten auf die Prüfschwerpunkte

1. Die Schreibbedingung trifft die Lesebedingung im Laufzeitpfad. Ein halb geschriebener Eintrag kann bei der Erneuerung gelesen werden (CA1). Tag-Datei, ein Prozess und die Ordner `.next-a`/`.next-b` passen zum Deploy. Der Test sichert die genannten Next-Stellen; das Überschreiben der `.rsc` sichert er nicht (CA3).
2. Pool-Regel, Slug-Tag, gespeicherte 404, Metadaten, Startmenge und `ensureStatic` sind umgesetzt. Eine Seite mit Beispiel- oder Pool-Fehlerdaten wird nicht gespeichert. Fehler in Nebenblöcken können einen leeren Block speichern, wie E4 es vorsieht.
3. Die sieben Routen decken die E5-Tabelle. Ergänzungen aus Anhang Q (alter und neuer Ort bei `ort_id`, neue Event-ID bei Meldungs-Freigabe, `orte` mit `'max'` beim Ortsnamen) sind im Code. `sammelTagNotfall` steht bei unlesbarem Orts-Event und unlesbarem oder unbekanntem Vorschlag. CA4 ist der Restfall bekannte Art ohne ID. `{ expire: 0 }` auf `events`/`orte` gibt es nur in `sammelTagNotfall`.
4. E16 setzt den Takt je Pfad richtig. Der Build scheitert über die Startmenge. Seiten ohne äußeres `cacheLife` folgen dem Pool-Takt; Seiten mit `cacheLife("seite")` behalten die lange Grenze.
5. Die Einzel-Tag-Regel gilt für die Lader mit ID- oder Slug-Eingabe. Die Ausnahmen sind im Plan begründet und im Test genannt.
6. Die neuen Tests sind grün und prüfen Pool-Regel, Vergleich der Einzel-Lader, Tag-Namen und die Speicherannahmen. Sie decken die Abnahme von Etappe A in den oben genannten Lücken nicht vollständig (CA3). Spike-Punkte 5 und 10 sind keine Unit-Tests und fehlen als Messung (CA2).
7. Die gemeinsamen Bausteine für Gruppe 1 sind im Code: Event-Seite, Rahmen, Pool-Regel, Magazin-Verweise, sieben Admin-Routen, Notfall, V1, Einzel-Tag-Regel, E15, E16. Vor dem Push fehlen die Messung oder die Entscheidung zu Spike-Punkt 5 und 10 (CA2) und die Absicherung der `.rsc` beim Überschreiben (CA1). Live-Abnahme, Vorwärmen und die Gruppen 2–4 gehören zu späteren Schritten.

## Gesamturteil

Zwei mittlere Befunde sind offen: die `.rsc` kann bei der Erneuerung halb geschrieben gelesen werden, und die Spike-Punkte 5 und 10 sind entgegen Schritt 2 nicht gemessen und nicht entschieden.

pushfähig: nein
