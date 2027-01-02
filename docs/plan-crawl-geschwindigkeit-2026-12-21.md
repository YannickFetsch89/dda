# Plan: Crawl-Geschwindigkeit – Detailseiten schnell ausliefern

**Stand:** 22.12.2026 · **Status:** **Freigegeben am 22.12.2026** (Runde 20, inkl. V1 und E14) – Umsetzung ab Schritt 0 · **Bereich:** Website (`web/`), SEO
**Branch:** `claude/sitemap-indexierung-5db25a` (Folgeplan zum Plan Sitemap-Indexierung) · **Push = Deploy, nur nach Rückfrage**

## 1. Anlass

Nach der Sitemap-Umstellung (13.12.) fielen die Impressionen in der Search Console ab dem 15.12. Die Analyse vom 21.12.
(Search-Console- und Analytics-API über `tools/statistik.py`, Crawling-Statistik-Exporte des Auftraggebers) ergab:

- Der Rückgang ab 15.12. kommt **nicht** von der Sitemap (Saisonende Advent, wegfallende automatische Suchanfragen
  „gedenk! magazin …“/„düdodenk …“, Google Core Update 24.11.–18.12. und ab 16.12.). Die stärksten Verlierer
  (Restaurant-, Orts-, Club-Seiten) sind indexiert, Canonical korrekt, zuletzt am 5./6.12. gecrawlt.
- **Dauerhaftes Problem:** Google crawlt seit dem 12.11. nur noch einige hundert Abrufe am Tag (vorher 11.000–49.000,
  größtenteils Filter-Adressen, inzwischen per robots.txt gesperrt). Die **durchschnittliche Antwortzeit** für Google stieg
  von 140–220 ms (Ende Oktober) auf **450–1.040 ms** im Dezember. Langsame Antworten senken die Crawl-Rate; neue Events
  und Änderungen kommen dadurch spät in die Suche.
- Fehler sind erledigt: 5xx fast nur am 2./3.11. (Filter-Adressen), „robots.txt nicht verfügbar“ nur am 28.10. und
  1./2./6.11. Seit dem 7.11. keine nennenswerten Fehler.

## 2. Messungen und Ursache (21.12.2026)

| Seite | Antwort-Kopf | erste Antwort (TTFB, von außen) |
|---|---|---:|
| `/impressum`, `/guides` (Übersicht), `/ausblick` | `x-nextjs-prerender: 1`, `x-nextjs-cache: HIT/STALE`, `s-maxage=600, stale-while-revalidate=3000` | **66–90 ms** |
| `/`, `/orte`, `/kategorie/musik` | `x-nextjs-postponed: 1`, `private, no-store` | 120–290 ms |
| `/orte/boston-club`, `/guides/restaurants-cafes/oy-restaurant-unterbilk` | `x-nextjs-postponed: 1` | 290–540 ms |
| 8 zufällige Event-Seiten aus `sm-events`/`sm-reihen`/`sm-ausblick` | `x-nextjs-postponed: 1` | **310–650 ms**, 2. Abruf 250–510 ms |
| `/sitemap.xml` (Index) | Route-Handler | 4,8 s kalt, 0,5 s warm |
| `/karte/region.pmtiles` | 50.273.100 Bytes, `max-age=0` | 1,3 s Download |
| `/orte?_rsc=…` (Next-Datenpaket) | | 735 KB |

Crawling-Statistik nach Dateityp (Dezember): „Anderer Dateityp“ ≈ 1.000 ms (Beispiele: `?_rsc=`-Datenpakete,
`/karte/region.pmtiles`), Bilder 200–1.100 ms (meist 300–650), HTML (68 % der Abrufe) rechnerisch ≈ 1 s.

**Ursache (korrigiert nach Cursor P2/P6):** Im ganzen `web/`-Baum gibt es **kein `generateStaticParams`**. Die
Detailrouten lesen `params` zur Anfrage, ohne äußere Suspense-Grenze (gewollt: H1, Termin und JSON-LD stehen im
ersten HTML). Next rendert sie deshalb bei jedem Abruf (`x-nextjs-postponed`, `no-store`). `export const instant = false`
(30 Routen) ist nicht die Ursache; es schaltet nur die Prüfung der sofortigen Navigation ab und ist eine Folge der
Entscheidung „volles HTML“. Die Daten-Lader sind gecacht (`"use cache"`, Events `stale 300 / revalidate 600 /
expire 3600`), die Rechenarbeit beim Rendern (Filtern über den Event-Pool, Nachbarn, Guide-Links, JSON-LD, ~150 KB
HTML) fällt aber jedes Mal an. Googlebot ruft fast nur selten besuchte Detailseiten ab und trifft immer den langsamen Weg.
Weitere Gründe für Dynamik je Route: `searchParams` oben (Startseite, `/entdecken`), `searchParams` in Suspense
(`/orte/[slug]?saal=`), `connection()` für „heute geöffnet“ (Guide-Details über `Oeffnungszeiten` in
`components/ort-detail.tsx`; die Weihnachtsmarkt-Details rechnen den Zustand schon im Browser, `wm-zustand.tsx`,
`connection()` steht dort nur auf der Übersicht, die außerhalb dieses Plans bleibt, E13).

## 3. Ziele

- Detailseiten liefern im Normalfall eine **gespeicherte** Fassung: TTFB von außen ≤ 150 ms, **auch beim seltenen
  Abruf** (Stunden oder Tage nach dem letzten Abruf derselben Adresse). Nach einem Deploy gilt das ab dem ersten Abruf
  einer Adresse bzw. nach dem nächsten nächtlichen Vorwärmen (E11).
- Der **erste** Abruf einer Adresse liefert immer die vollständige Seite (H1, Termine, Texte, JSON-LD), nie eine leere Hülle.
- Inhalte so aktuell wie heute (Daten höchstens 10 Minuten alt, F2); eine Admin-Änderung erscheint auf der geänderten
  Event- bzw. Ortsseite beim nächsten Abruf, auch Wiederherstellen und Kategorie-Wechsel (Proxy-Merker wird geleert, V1
  in E5; Ausnahme Struktur Haus/Saal: eine Erneuerung
  später, K4 in E5; Ausnahme Neustart des Website-Prozesses zwischen Änderung und Abruf: erst nach dem normalen
  Takt, G2 in E5); auf allen anderen Seiten ist sie spätestens etwa 10 Minuten nach dem
  ersten Abruf, der die Erneuerung anstößt, sichtbar (E5, F5 b).
- Google lädt keine Dateien mehr, die für die Suche nichts bringen (50-MB-Kartendatei).
- Erfolgsmessung (kein Abnahmekriterium): Antwortzeit in der Crawling-Statistik nach 2–3 Wochen < 400 ms, mehr Abrufe
  je Tag, Restaurant-/Orts-Seiten werden häufiger als alle zwei Wochen gecrawlt.

## 4. Entscheidungen

**E1 – Zuerst messen, dann bauen.** Schritt 0 trennt je Routen-Typ die Ursachen: fehlendes `generateStaticParams`,
Lesen von `params`/`searchParams`, `connection()`, Renderzeit, **Zeit in `proxy.ts`** (Cursor P13: `pfadPruefen` prüft
Event, Reihe und Ort vor jeder Seite; Treffer merkt der Prozess in `gemerkt`). Gemessen wird lokal mit Produktions-Build
(`npm run build` + `npm start`) gegen die Live-Daten, nur lesend (F1), plus Live-Baseline: je Routen-Typ 10 Adressen,
zwei Abrufe, TTFB und Antwort-Köpfe. Ergebnis mit den gemessenen Adressen als Tabelle in die Historie. Liegt die
Proxy-Zeit schon nahe 150 ms, wird das vor Schritt 2 als eigener Punkt behandelt (Rückfrage).

**E2 – Detailseiten werden bei Bedarf statisch erzeugt (ISR mit Cache Components) und warten beim ersten Abruf auf die
volle Seite.** Je umgestellter Route:
- `generateStaticParams` liefert eine kleine Startmenge (≤ 50, z. B. die nächsten Events) und in jedem Satz **alle**
  dynamischen Abschnitte der Route (bei Events `kategorie` und `slug`). Die Sätze kommen aus **denselben** Funktionen wie
  die Sitemap (`lib/sitemap-gruppen.ts`, Pfade über `eventPfad`/`kategorieAusDb`, Orte nur sichtbare Spielstätten bzw.
  Guide-Zeilen): Sonst baut der Build Seiten unter Adressen, die der Proxy immer weiterleitet (z. B. Kategorie in
  DB-Schreibweise), und die Startmenge wäre wirkungslos. Test: jede Startmengen-Adresse steht in der Teil-Sitemap ihrer
  Gruppe (eigene Gesamtprüfung H3). Ein leeres Array ist mit Cache Components ein
  Build-Fehler. **Kein Ersatz-Satz** (Cursor N4): Lässt sich die Startmenge nicht laden, wirft die Funktion – der Build
  scheitert, der Deploy schaltet nicht um, die laufende Website bleibt (wie heute bei jedem gescheiterten Build).
- `export const ensureStatic = 'navigation'`: Der erste Abruf eines Slugs außerhalb der Startmenge **wartet auf die
  vollständige statische Seite** und speichert sie (Next-Doku „ISR with Cache Components“, Abschnitt „Wait for complete
  static output“). Ohne diese Einstellung liefert Next ab 16.3 bei `partialPrefetching` zuerst die App-Hülle und ergänzt
  im Hintergrund – Google bekäme dann eine Hülle ohne H1 (Cursor P2).
- `ensureStatic = 'navigation'` lässt Next beim Build prüfen, dass die Route nichts Anfrageabhängiges mehr enthält
  (ungecachte Daten, `connection()`, `cookies()`, `headers()`, `searchParams` auf dem Server, `use cache` mit
  `expire` < 5 min, `stale` < 30 s oder `revalidate` 0) – auch hinter Suspense und trotz `instant = false`. Fehlt etwas,
  bricht der Build mit Fundstelle. Das ist die eingebaute Sicherung gegen Seiten, die halb dynamisch bleiben.
- Die Prüfung umfasst auch `generateMetadata` derselben Route (Cursor N3). Kein `searchParams`-Promise an
  Client-Komponenten.
- `instant = false` bleibt stehen (schadet nicht, `'navigation'` validiert unabhängig davon).
- Unbekannte Slugs beantwortet weiter `proxy.ts` mit 404 vor dem Rendern; `dynamicParams` bleibt an; `notFound()`
  bleibt Rückfall.
- Variante B („`use cache` nur im Arbeitsspeicher“) ist verworfen (Cursor P7: 50 MB Standard, ≈ 450 MB nötig,
  Verlust bei jedem Neustart).

**E3 – Uhrzeit- und adressabhängige Teile wandern in den Browser.** Unter `'navigation'` sind `connection()` und
Server-`searchParams` auch in Suspense nicht erlaubt. Deshalb:
- **Öffnungszeiten** (`components/ort-detail.tsx`, genutzt in den Details von Restaurants, Kneipen, Clubs, Spielplätzen):
  Der Server rendert die vollständige Wochentabelle (bleibt im HTML, gut für die Suche) und die Überschrift
  „Öffnungszeiten“. Die Zeile „Heute: …“ / „Noch geöffnet bis … Uhr“ berechnet eine kleine Client-Komponente im Browser
  aus demselben Text (`oeffnungszeiten(text, new Date())`, reine Funktion; Schritt 3 legt dafür einen Test mit fester
  Uhr an: Zeile „Heute“ und „Noch geöffnet bis“, Cursor N8). Vor der Berechnung steht
  dieselbe Zeile wie heute als Fallback („Öffnungszeiten“). Kein Unterschied für Besucher außer einem Bruchteil einer
  Sekunde bis zur Anzeige.
- **`/orte/[slug]?saal=`** (Cursor P11/N6): Die Saal-Chips werden **Knöpfe ohne Adressänderung**, wie der vorhandene
  Saal-Filter der Guide-Seiten (`components/saal-filter.tsx`). Der Server rendert immer das ganze Programm; der Browser
  blendet beim Klick um. Ohne JavaScript bleibt das ganze Programm sichtbar. Alte Adressen mit `?saal=` liefern
  weiter 200 mit dem ganzen Programm (der Server liest den Parameter nicht mehr); Canonical ohne Parameter wie heute,
  `?saal=` steht nicht in der Sitemap.
- **Weihnachtsmarkt-Details** (`app/guides/weihnachtsmaerkte/[slug]`): keine Uhr; `InDerNaehe` („Zum Aufwärmen in der
  Nähe“, Lader `orteLaden`/`kneipenLaden`) gehört in die gespeicherte Seite (Cursor N9). Übersicht und `wm-startbox`
  sind nicht Teil dieses Plans.
- Alles, was heute „heute“ aus dem gecachten Event-Pool liest (`pool.heute`: abgelaufen-Hinweis, noindex nach 30 Tagen,
  ähnliche Events), bleibt so und wechselt mit dem nächsten Neuladen der Seite (≤ 10 Minuten nach Mitternacht, sobald
  der Pool neu geladen ist). Folge der 14 Tage (F5 a): Wird ein Event nach seinem Termin erstmals wieder abgerufen, liefert
  dieser eine Abruf noch die alte Fassung (ohne Hinweis „vorbei“, JSON-LD wie vorher); der nächste ist aktuell. Nach dem
  Termin steht das Event nicht mehr in der Sitemap und wird nicht mehr vorgewärmt; noindex nach 30 Tagen greift ebenso
  einen Abruf später.
- Inhaltsblöcke hinter Suspense, die Google sehen soll (Cursor P4: Restaurant-Detail `OrtProgramm`, `EventsInDerNaehe`,
  `Aehnliche`; Orts- und Spielplatz-Details entsprechend), kommen in die gespeicherte Seite. `'navigation'` erzwingt das:
  ihre Lader müssen gecacht sein, sonst bricht der Build. Schritt 3 listet je Route alle Suspense-Grenzen in der Historie
  auf (Inhalt → gespeichert, Uhrzeit → Browser).

**E4 – Lebensdauer der gespeicherten Seite: neu nach 10 Minuten, verworfen erst nach 14 Tagen** (Cursor P1/P3/N2/R1/S1).
Mit dem Takt der Daten-Lader (`expire` 1 h, Magazin 10 min) wäre der Seiteneintrag beim nächsten seltenen Google-Abruf weg.

*Wie Next die Lebensdauer des Seiteneintrags bestimmt* (Quelltext 16.4.6, von Cursor in Runde 3 bestätigt):
Nur die **äußerste** `"use cache"`-Grenze meldet ihre Werte an den Seiten-Render
(`server/use-cache/use-cache-wrapper.js`, `propagateCacheLifeAndTagsToRevalidateStore`). Der Seiteneintrag bekommt das
**Minimum** aller so gemeldeten `stale`/`revalidate`/`expire` (Start bei unendlich, `app-render.js`) und die
**Vereinigung** aller Tags. Eine Grenze mit ausdrücklichem `cacheLife` meldet ihre eigenen Werte, nicht die der inneren
Lader. `send-payload.js`/`cache-control.js` bauen daraus `s-maxage=<revalidate>, stale-while-revalidate=<expire − revalidate>`.

*Schnitt (Runde 5, statt Daten-Funktionen je Baustein):* **Die ganze Seite liegt in einer einzigen äußeren Grenze.**
Die Runden 3 und 4 haben gezeigt, dass jede einzelne Lader-Stelle außerhalb einer Daten-Funktion den Eintrag wieder
verkürzt (Rahmen, `ErwaehntImMagazin` mit Magazin-`expire` 600, `EventsInDerNaehe`, `Aehnliche`, `OrtProgramm`, `Cafes`,
`InDerNaehe` mit 3600). Statt jede Stelle einzeln umzubauen, gilt je umgestellter Route:
- Die Seite (Default-Export) liest nur `params` und rendert **eine** Server-Komponente, z. B.
  `<EventSeiteGespeichert slug={slug} />`, mit `"use cache"`, `cacheLife("seite")` (neues Profil in `next.config.ts`:
  `stale 300, revalidate 600, expire 1209600`) und den Tags aus E5. **Darin** steht der bisherige Seiteninhalt
  unverändert mit allen Bausteinen (Magazin-Verweise, Nähe, Programm, ähnliche Orte, Cafés). Alle Lader darin melden
  nur an diese Grenze; nach außen meldet sie ihre 14 Tage. Die Props sind einfache Werte (Slug), die Bausteine bleiben,
  wie sie sind – Client-Komponenten darin sind erlaubt.
- `generateMetadata` ruft nur eine eigene Funktion `…MetaDaten(slug)` mit `"use cache"` und `cacheLife("seite")` auf,
  die Titel, Beschreibung, Bild und noindex liefert. Sie ist ein **eigener** Eintrag neben der Seitenkomponente und
  setzt deshalb dieselben Tags selbst: den Slug-Tag als erste Anweisung nach `"use cache"` (vor dem Laden, aus demselben
  dekodierten Slug, Cursor X1) und nach dem Laden die ID-Tags (`event-<id>`/`event-seite-<id>` bzw. `ort-…`). Fehlt der
  Datensatz, liefert sie wie heute den Titel „nicht gefunden“ (`page.tsx` Z. 46, Guide-Details entsprechend) – dieser
  Eintrag trägt den Slug-Tag und wird beim Wiederherstellen mit verworfen.
- **Rahmen im Root-Layout** (Cursor R1): `DatenHinweis` (seit 23.12.2026 entfernt, Historie), `Kopf`, `KategorieLeiste`, `Fuss` (`components/rahmen.tsx`)
  lesen nur noch aus **einer** Funktion `rahmenDaten()` mit `"use cache"` und `cacheLife("seite")`, die das kleine
  Ergebnis-Objekt liefert (Wochenzähler je Kategorie, Kostenlos-Zähler, Top-Stadtteile, Guide-Zahlen,
  Hinweis-Kennzeichen).
  `rahmenDaten()` wirft nicht (der Rahmen steht auch auf den dynamischen Seiten). Was es bei einem Fehler liefert,
  regelt allein die Rahmen-Tabelle unter „Fehler beim Laden“ (Cursor AC1). **Zu Cursor S2:** Der kurze Fehler-Takt von `guideZahlenLaden` (`expire` 120) erreicht den
  Seiten-Render nicht, weil der Lader **innerhalb** von `rahmenDaten()` läuft: Die Prüfung „kurzes `expire` → aus dem
  statischen Teil nehmen“ (`use-cache-wrapper.js` ab Z. 1741, `case 'prerender'`) gilt nur für die äußerste Grenze und
  wertet deren eigenen Eintrag aus; `rahmenDaten()` meldet ausdrücklich 14 Tage. Innere Lader laufen im Speicher-Kontext
  der äußeren Grenze (`case 'cache'`), nicht im Prerender. Spike Punkt 10 misst das mit ausgelöstem Fehler-Takt.
- Weitere Layouts: `app/guides/layout.tsx` lädt keine Daten; Konto, Push, App-Brücke und Cookie-Banner im Root-Layout
  sind Client-Bausteine ohne Lader; `generateViewport` gibt es nicht (Cursor Runde 4 geprüft). Schritt 3 prüft je
  Gruppe die Layouts auf dem Weg zur Route.
- **Test** (`tests/seiten-speicher.test.ts`): Für jede umgestellte Route prüft er im Quelltext, dass der Default-Export
  außer `params` nur die gespeicherte Komponente rendert, dass diese `"use cache"` und `cacheLife("seite")` enthält,
  dass `generateMetadata` nur `…MetaDaten` aufruft und – **nur für die Gruppen 1–3**, die einen Einzel-Datensatz haben
  (Cursor AD2) – dass Seitenkomponente, `…MetaDaten` und Einzel-Lader direkt nach `"use cache"` `slugTag(…)` setzen; außerdem für **jede** `"use cache"`-Funktion unter `web/lib` mit einem Parameter
  `id`, `ids`, `eventId`, `ortId`, `slug`, `slugs` oder `kennung`, dass sie direkt nach `"use cache"` den Einzel-Tag setzt
  (Einzel-Tag-Regel, E5) – so fallen künftige Lader ohne Tag automatisch auf. **Ausnahmeliste im Test**, je mit Grund
  (Cursor AA2): die Magazin-Lader (`beitragLaden(slug)`, `eventsFuerIds(ids)`, `orteFuerSlugs(slugs)`; nur Magazin-Seiten,
  nicht umgestellt), `guideHaeuserLaden(ids)` (Liste der Übersicht `/orte`), `eventLaden(kennung)` (bleibt für die
  Altlink-Route `/event/<uuid>` und `/api/events`; die umgestellte Event-Seite ruft `eventEinzelnLaden`). Ein neuer Eintrag
  in der Ausnahmeliste braucht einen Grund im Test; für `components/rahmen.tsx`, dass nur `rahmenDaten()` geladen wird.
  Die eigentliche Sicherung ist der Antwort-Kopf: Spike Punkt 3 und die Abnahme verlangen je Gruppe genau
  `stale-while-revalidate=1209000`.
- Arbeitsspeicher: Der Eintrag der äußeren Grenze (ganzes RSC der Seite, ≈ 150 KB) liegt im Arbeitsspeicher (50 MB) und
  darf verdrängt werden. Ausgeliefert wird aus dem Seiteneintrag auf der Platte (`<distDir>/server/app`). Fehlt der
  Arbeitsspeicher-Eintrag beim Erneuern, rendert die Grenze neu – Zeit im Hintergrund, kein Risiko (anders als die
  verworfene Variante B, die nur aus dem Arbeitsspeicher ausgeliefert hätte).
- `connection()`, Server-`searchParams` und Uhrzeit dürfen in der Grenze nicht vorkommen – das deckt sich mit E3 und
  wird von `'navigation'` beim Build geprüft.
- **Tags laufen anders als die Lebensdauer** (Cursor T1): Die Tags aller inneren Lader gehen an den Seiteneintrag
  (`propagateCacheLifeAndTagsToRevalidateStore`, `collectResult`). Wird **irgendein** Tag eines Eintrags mit
  `{ expire: 0 }` verworfen, ist der nächste Abruf blockierend (`areTagsExpired`). Regel deshalb: **Ein Tag, der an
  einer gespeicherten Seite hängen kann, wird nur mit `'max'` verworfen – außer den Einzel-Tags je Datensatz (E5).**
  Erlaubt mit `{ expire: 0 }` bleiben: `event-<id>`, `event-seite-<id>`, `ort-<id>`, `ort-seite-<id>`,
  `event-slug-<slug>`, `ort-slug-<slug>`, `reihe-slug-<slug>` (Slug-Tags, siehe E5), `event-bild-<id>`,
  `ort-foto:<slug>` (nur in Bild-Routen genutzt), `magazin` (nach dem Umbau unten an keiner gespeicherten Seite mehr),
  `stadtereignisse` (lädt keine Seite der Gruppen 1–4). **Einzige Ausnahme für die Sammel-Tags `events`/`orte`:** der
  Notfall-Rückfall aus E5 (IDs nicht ermittelbar), gekapselt in **einer** Funktion `sammelTagNotfall(tag, grund)` in
  `web/lib/admin/` mit Logzeile. Ein Test durchsucht `web/app` und `web/lib` nach allen `revalidateTag(…, { expire: 0 })`
  und prüft den Tag gegen diese Liste; ein `{ expire: 0 }` auf `events`/`orte` ist nur innerhalb von
  `sammelTagNotfall` erlaubt, überall sonst schlägt der Test fehl (Cursor U2). Ein zweiter Test prüft je Admin-Route,
  dass der Normalweg `events`/`orte` nur mit `'max'` verwirft. Spike Punkt 4 liest die Tags des gespeicherten
  Eintrags aus der Ablage (Meta-Datei, Kopf `x-next-cache-tags`) und vergleicht sie mit der Liste.
- **Magazin-Verweise auf Event-Seiten** (`components/magazin-verweise.tsx`, `ErwaehntImMagazin`): rufen heute
  `beitraegeLaden()` (Tag `magazin`) auf – jede Event-Seite trüge damit `magazin`, und jede Veröffentlichung oder
  Korrektur (`{ expire: 0 }` in `app/api/admin/magazin/…`) machte alle Event-Seiten kalt. Neu: eigener kleiner Lader
  `magazinVerweiseLaden()` (eine Abfrage auf die veröffentlichten Beiträge mit den für Verweise nötigen Spalten,
  `cacheLife` wie heute, **eigener Tag `magazin-verweise`**, ruft keinen Lader mit Tag `magazin`). Die Magazin-Routen
  verwerfen `magazin` weiter mit `{ expire: 0 }` (Magazin-Seiten bleiben sofort aktuell, z. B. ist ein neuer Beitrag
  sofort erreichbar) und zusätzlich `magazin-verweise` mit `'max'` (Event-Seiten zeigen einen neuen Verweis nach
  ≈ 10 Minuten). Geprüft 21.12.: Von den Routen der Gruppen 1–4 nutzt nur die Event-Seite Magazin-Lader
  (`ErwaehntImMagazin` ruft nur `beitraegeLaden()`, nicht `magazinHeute()`); die übrigen Nutzer (Startseite,
  Guide-Übersichten, `/wochenende`, `/links`, `/rss`) werden nicht umgestellt. Schritt 3 prüft das je Gruppe erneut.
- Über `rahmenDaten()` trägt jede Seite außerdem `events` und `orte` (Guide-Zahlen) – unkritisch, weil beide künftig nur
  mit `'max'` verworfen werden; einzige Ausnahme ist der Notfall `sammelTagNotfall()` (E5), der dann bewusst alle
  Seiten kalt macht.

Das bleibt eine **Annahme aus dem Quelltext, die der Spike bestätigen muss** (Schritt 2, Punkte 3, 5, 6 und 10). Erwarteter
Antwort-Kopf genau `Cache-Control: s-maxage=600, stale-while-revalidate=1209000`. Zeigt der Kopf einen anderen Wert oder
fällt die Seite nach einem Neustart oder nach über einer Stunde Pause auf den langsamen Weg zurück: Rückfrage vor
Gruppe 1, gemessener Kopf in die Historie.

*Fehler beim Laden* (Cursor N4/R3/S4/T2):
- **Hauptdatensatz der Seite** unterscheidet **„nicht gefunden“** (`null` → `notFound()`) von **„nicht ladbar“**
  (fehlender Client, Abfragefehler, Ausnahme, `fehler` gesetzt, **Beispieldaten** `quelle !== "supabase"` → **werfen**).
  Das heutige Verhalten von `ortLaden`, `eventLaden`, `reiheLaden` (bei Fehler `null`) und der weiche Pfad von
  `eventPoolLaden` (Beispieldaten) bzw. `fernPoolLaden` (leere Liste) werden dafür nicht übernommen – sonst entstünde
  bei einem Datenbankfehler eine gespeicherte 404-, Beispiel- oder Leerseite. Je Route:

  | Route | Hauptdatensatz (wirft bei Fehler) | Nebenblöcke (bei Fehler leer) |
  |---|---|---|
  | `/event/[kategorie]/[slug]` | `eventEinzelnLaden`; Pool (nicht ladbar → werfen; speist „heute“/abgelaufen, weitere Uhrzeiten, Nachbarn, ähnliche und kommende Events, siehe Pool-Regel); bei Events hinter Tag 60 zusätzlich `fernPoolLaden` für Nachbarn (Fehler → werfen) | Clubs, Guide-Orte, Ticket-Quellen, Ortszeile, Weihnachtsmärkte, Magazin-Verweise |
  | Restaurant, Kneipe, Club, Spielplatz, Weihnachtsmarkt `[slug]` | `ortEinzelnLaden` bzw. `ortLaden` (neu: wirft) | „Events in der Nähe“ bzw. „Familien-Events“ (aus dem Pool, siehe Pool-Regel unten), ähnliche Orte, Cafés, Programm im Guide-Detail, „Zum Aufwärmen in der Nähe“ |
  | `/orte/[slug]` | `spielstaetteLaden` **und das Programm** (`programmLaden`, `spielstaettenLaden`, bei Sälen `ortZeileAbfragen` für das Haus): Hauptinhalt; bei `fehler`/`listeFehler` wird geworfen, gespeichert wird weder der Hinweis „Programm gerade nicht verfügbar“ noch `noindex` | ähnliche Orte, Nähe |
  | `/reihe/[slug]` | `reiheLaden` inkl. Termin-Abfrage (deren `error` wird neu ausgewertet) | – |
  | `/kategorie/[slug]`, `/kategorie/[slug]/[unter]` | Pool (`eventPoolLaden`, nicht ladbar → werfen) | – (Guide-Links sind feste Adressen) |
  | `/stadtteil/[slug]` | Pool (`eventPoolLaden`, nicht ladbar → werfen) | Guide-Links (`hubOrte`, `spielstaettenLaden`; bei Fehler leere Linkzeile) |
  | `/tag/[datum]` | Pool bzw. hinter Tag 60 `fernPoolLaden` (Fehler → werfen, nicht leere Liste); der Wurf sitzt in der **Route** bzw. ihrer gespeicherten Komponente, nicht im gemeinsamen `Tagesplaner` (der rendert auch `/heute`, `/morgen` und die Startseite; die behalten den heutigen weichen Pfad, Cursor AD6) | – |
  | Guide-Stadtteilseiten (`/guides/{restaurants-cafes,kneipen-bars,clubs,spielplaetze}/stadtteil/[slug]`) | `hubOrteMitStatus` (`fehler: true` → werfen) | – (lädt keine Events) |

  Schritt 3 prüft die Tabelle je Route gegen den Code und trägt Abweichungen in die Historie ein.
- **Metadaten folgen derselben Wurf-Regel wie ihre Seite** (Cursor AD1). Jedes `…MetaDaten` ist ein eigener
  gespeicherter Eintrag und liest heute denselben Hauptdatensatz, um `noindex`, Trefferzahlen oder die Beschreibung zu
  bilden. Ist der Hauptdatensatz nicht ladbar (Tabelle oben, Pool-Regel), **wirft** die Funktion – sie speichert weder
  „nicht gefunden“ noch `noindex` noch eine Beispiel- oder Null-Zahl. Bei einer Erneuerung bleibt dann der alte Eintrag
  (wie bei der Seite); beim ersten Abruf endet der Wurf mit Fehlerstatus. Betroffen, je mit heutiger Fundstelle:

  | `…MetaDaten` | liest heute | heute bei Ausfall | neu |
  |---|---|---|---|
  | `eventMetaDaten` | Einzel-Lader, Pool (`heute`) | – | wirft (schon festgelegt) |
  | Orts-/Guide-Details | Einzel-Lader; `/orte/[slug]` zusätzlich Programm | `/orte/[slug]`: `programm.fehler`/`listeFehler` → `noindex` (`page.tsx` Z. 90–91) | wirft bei Fehler von Einzel-Lader oder Programm |
  | `/kategorie/[slug]` | Pool | Beispielzahl, `noindex` nach Zählung (`page.tsx` Z. 51–58) | wirft bei nicht ladbarem Pool |
  | `/kategorie/[slug]/[unter]` | Pool | `unterkategorieIndexierbar` → `noindex`, Beschreibung mit Beispielzahl | wirft |
  | `/stadtteil/[slug]` | Pool | wie Kategorie (`page.tsx` Z. 38–45) | wirft |
  | `/tag/[datum]` | Pool (`heute`), Fernpool | Fernpool-Fehler → leere Liste → `fernOhneTermine` → `noindex` (`page.tsx` Z. 14–21) | wirft bei nicht ladbarem Pool oder Fernpool (`fehler`) |
  | Guide-Stadtteilseiten | `hubOrte` (verwirft `fehler`, `lib/guide-stadtteile.ts` Z. 12–13) | leere Liste → `noindex` | über `hubOrteMitStatus`, wirft bei `fehler` |
  | `/reihe/[slug]` | `reiheLaden` | `null` → „nicht gefunden“ | wirft bei Lesefehler (wie die Seite) |

  Test: je `…MetaDaten` mit Beispiel-Pool bzw. `fehler` → wirft; mit echten Daten dieselben Metadaten wie heute.
- **Pool-Regel** (Cursor U1, Gesamturteil 22.12.): `eventPoolLaden` liefert bei einem Datenbankfehler Beispieldaten
  (`quelle: "beispiel"`) mit normalem Takt; `fernPoolLaden` liefert eine **leere** Liste mit `quelle: "supabase"` und
  gesetztem `fehler` (`daten.ts` Z. 304–307). Ein Pool gilt deshalb als **nicht ladbar**, wenn `quelle !== "supabase"`
  **oder** `fehler` gesetzt ist – beide Lader, beide Bedingungen. Die Event-Seite nimmt bei Events hinter Tag 60 die
  Nachbarn (weitere Uhrzeiten, ähnliche Events) aus dem Fernpool (`page.tsx` Z. 75–76, `istFern`); dort ist der
  Fernpool Hauptdatensatz wie auf `/tag/[datum]` und wirft – sonst würde eine ferne Event-Seite ohne weitere Uhrzeiten
  und ähnliche Events gespeichert (Sitemap-Gruppe `ausblick`, 614 Adressen).
  **Beispieldaten und Fehler-Leerlisten stehen nie im gespeicherten HTML.** Jeder Aufruf eines Pools innerhalb einer
  gespeicherten Seite prüft beide Bedingungen: als Hauptdatensatz → werfen; als Nebenblock („Events in der Nähe“ bei Restaurant
  und Kneipe, „Familien-Events“ beim Spielplatz) → Block leer. **Auf der Event-Seite ist der Pool Hauptdatensatz**
  (Cursor V1): Er wird einmal geladen und speist `heute`/abgelaufen, weitere Uhrzeiten (`termineAmTag`), „Kommende
  Events“ (`kommendeEmpfehlungen`), den Link „Weitere Events an diesem Ort“ und „Ähnliche Events“; bei Beispieldaten
  wirft die Seite (und ebenso `eventMetaDaten`, das `heute` aus dem Pool liest), damit keiner dieser Blöcke Beispieldaten
  speichern kann. Der Club-Detail-Block lässt Beispieldaten schon heute weg (`naechsteEvents` in `clubs-daten.ts`).
  Umsetzung über einen gemeinsamen Helfer (z. B. `poolLadbar(pool)` und `echteEvents(pool)` → leere Liste bei nicht
  ladbarem Pool), Test mit Beispiel-Pool **und** mit leerem Fernpool samt `fehler` je Block; Schritt 3
  prüft Restaurant, Kneipe, Spielplatz, **Club** und die Event-Seite (nah und fern) darauf. Club-Detail: `AehnlicheClubs`
  lädt den Pool (`clubs/[slug]/page.tsx` Z. 70/91); `naechsteEvents` (`lib/clubs-daten.ts` Z. 17) lässt heute nur
  `quelle === "beispiel"` weg und prüft `fehler` nicht – neu über `poolLadbar` (Cursor AD3).
- **`rahmenDaten()`** ist die einzige Ausnahme: Es wirft nicht, behält einen weichen Pfad und setzt auch auf dem
  Fehlerpfad ausdrücklich `cacheLife("seite")` (Cursor Runde 5, Prüffrage 3). **Aber keine Beispieldaten im
  gespeicherten Rahmen** (eigene Gesamtprüfung G1): Heute rechnen `Kopf`, `KategorieLeiste` und `Fuss` ihre Zahlen aus
  `eventPoolLaden()`, und `DatenHinweis` zeigt bei Beispieldaten „Vorschau mit Beispieldaten …“ *(seit 23.12.2026 entfallen: Hinweis auf Wunsch des Auftraggebers entfernt, Historie)*
  (`components/rahmen.tsx` Z. 30, 134–136, 198–214). Auf Orts-, Guide- und Reihen-Seiten hängt der Hauptdatensatz nicht
  am Pool – fiele nur der Pool aus, würde die Seite mit erfundenen Wochenzahlen und diesem Hinweis gespeichert. Neu:
  Ist der Pool nicht ladbar (Pool-Regel: Beispieldaten oder `fehler`), rechnet `rahmenDaten()` **keinen** Wert aus
  dem Pool (Cursor AB1). Alle Pool-Werte des Rahmens und was daraus wird:
  | Wert (`components/rahmen.tsx`) | heute aus | bei nicht ladbarem Pool |
  |---|---|---|
  | Wochenzähler je Kategorie (`wochenZaehler`, Z. 29–33) | `pool.events` der nächsten 7 Tage | leer `{}` → `leisteKategorien({})` zeigt alle Kategorien (`lib/ableitungen.ts` Z. 215–218), Zahlen-Feld leer |
  | Kategorien im Kopf-Menü (`Kopf`, Z. 37/51) und im Fuß (Z. 214/230) | Wochenzähler | alle Kategorien (s. o.), im Fuß die ersten sechs |
  | Kostenlos-Zähler (`KategorieLeiste`, Z. 135) | Woche gefiltert | `0` → Eintrag „Kostenlos“ entfällt wie heute bei 0 |
  | Top-Stadtteile (`Fuss`, Z. 212–213) | `pool.events` | leere Liste → nur der feste Link „Alle Stadtteile“ |
  | Beispieldaten-Hinweis (`DatenHinweis`, Z. 198–209) | `pool.quelle` | ~~nur außerhalb der Produktion~~ entfällt: Hinweis seit 23.12.2026 entfernt (Historie) |
  | Guide-Zahlen (`guideZahlenLaden`) | Ortslisten, nicht der Pool | bleiben, wenn die Ortslisten laden |
  Der Rahmen bekommt die Beispiel-Events also nie zu sehen: `rahmenDaten()` prüft den Pool mit `poolLadbar` **bevor**
  es irgendetwas daraus ableitet. Die nächste Erneuerung (≈ 10 Minuten nach dem nächsten Abruf) bringt die Zahlen
  zurück. Test: `rahmenDaten()` mit Beispiel-Pool und mit `fehler` liefert in Produktion leere Wochenzähler,
  Kostenlos-Zähler 0, **leere Top-Stadtteile** und keinen Hinweis; mit echtem Pool dieselben Werte wie heute.
- **Nebenblöcke** (siehe Tabelle): liefern bei Fehler wie heute einen leeren
  Block. Bewusste Entscheidung: Ein Fehler in einem Nebenblock soll nicht die ganze Seite verhindern. Folge: Nach einem
  Datenbankfehler kann eine Seite bis zur nächsten Erneuerung (≈ 10 Minuten nach dem nächsten Abruf) ohne diesen Block
  gespeichert sein. Der kurze Fehler-Takt ihrer Lader (`KURZ`) wirkt innerhalb der äußeren Grenze nicht nach außen
  (siehe oben), der Build bricht daran also nicht.
- Beim Build scheitert ein Wurf den Build (der Deploy schaltet nicht um); zur Laufzeit scheitert nur die Erneuerung und
  der vorhandene Seiteneintrag bleibt. Laut Quelltext (`server/response-cache/index.js`, `retainPreviousCacheEntry`)
  behält Next den Inhalt und versucht es nach 3–30 Sekunden erneut – erwartet, kein Fehler (Cursor R6). Beim ersten
  Abruf einer noch nie erzeugten Adresse endet ein Wurf mit Fehlerstatus, ein Seiteneintrag entsteht nicht.
- Lokal ohne Datenbank (Beispieldaten) zeigen die umgestellten Seiten keine Beispieldaten mehr, sondern einen Fehler,
  und `npm run build` scheitert (`generateStaticParams` wirft). Lokal bauen geht nur mit `SUPABASE_URL`/`SUPABASE_KEY`
  (F1). Geprüft 21.12.: Nur `deploy.yml` baut die Website, und zwar auf dem Server mit den Schlüsseln; `npm test`
  braucht keinen Build.

Folge für die Aktualität: Ein Abruf nach mehr als 10 Minuten bekommt sofort die gespeicherte Fassung, die Seite wird im
Hintergrund neu erzeugt. Nach langer Pause kann diese erste Fassung älter als 10 Minuten sein; der nächste Abruf ist
aktuell (F5 a). Die Daten-Lader behalten ihre Werte (Listen und Startseite halten den Pool warm).

**E5 – Admin-Änderungen** (Cursor P3/N1/R2/R4, eigener Befund). Weil Tags nach außen weitergegeben werden (E4), trägt
jede gespeicherte Seite die Sammel-Tags `events` und `orte` (über ihre Lader und `rahmenDaten()`). Die Admin-Routen rufen heute
`revalidateTag(<Sammel-Tag>, { expire: 0 })` – an gespeicherten Seiten würde **jede** Admin-Änderung alle Seiten auf
einmal kalt machen. Ein bloßes `'max'` reicht aber nicht für die geänderte Seite: Liest sie ihren Eintrag aus einer
Liste (Pool, Ortsliste), liefert diese beim Erneuern noch die alte Fassung, und die Seite speichert sie erneut. Laut
Quelltext (`incremental-cache`, `areTagsExpired`) wartet ein Abruf auf die neue Fassung, sobald **irgendein** Tag des
Eintrags mit `{ expire: 0 }` verworfen ist – auch wenn der Sammel-Tag nur `'max'` ist. Deshalb:
- **Einzel-Lader je Detailseite, der genau eine Zeile liest** (kein Filtern aus einer Liste), mit Tags nach **ID**
  (die Admin-Routen kennen IDs, nicht immer Slugs):

  | Route | heute | neu |
  |---|---|---|
  | `/event/[kategorie]/[slug]` | `eventLaden` (aus dem Pool) | `eventEinzelnLaden(slug)`, Tag `event-<id>` |
  | `/orte/[slug]` | `spielstaetteLaden` (eine Zeile, nur Tag `orte`) | dieselbe Abfrage, + Tag `ort-<id>`, wirft bei Fehler |
  | Restaurants, Kneipen `[slug]` | `ortLaden` (eine Zeile, Fehler → `null`) | + Tag `ort-<id>`, wirft bei Fehler |
  | Clubs `[slug]` | `clubLaden` (aus `clubOrteLaden`) | `ortEinzelnLaden(slug, "club")`, Tag `ort-<id>` |
  | Spielplätze `[slug]` | `spielplatzLaden` (aus `spielplaetzeLaden`) | `ortEinzelnLaden(slug, "spielplatz")`, Tag `ort-<id>` |
  | Weihnachtsmärkte `[slug]` | `weihnachtsmarktLaden` (aus der Liste) | `ortEinzelnLaden(slug, "weihnachtsmarkt")`, Tag `ort-<id>` |

  `ortEinzelnLaden` übernimmt Filter und Sichtbarkeitsregeln der jeweiligen Liste (z. B. bei Clubs `typ = club` **oder**
  `extras.auch_club` plus `istSichtbarerClub`, Qualitäts-Score bei Restaurants), damit eine Detailseite genau dann
  existiert, wenn sie heute existiert. Ein Vergleichstest prüft je Typ Liste und Einzel-Lader an Beispielzeilen, bei
  Clubs ausdrücklich mit einem `auch_club`-Ort und einem unsichtbaren Club (Cursor S6).
  **Event:** `eventLaden` sucht heute erst im Pool und fällt sonst auf eine Einzelabfrage `events` mit
  `abgelehnt = false` per Slug (bzw. UUID für Altlinks) zurück (`daten.ts` Z. 323–347). `eventEinzelnLaden` ist genau
  diese Einzelabfrage (gleiche Spalten über `mitSpalten`, `normalisieren`), damit vergangene, ferne und nicht im Pool
  stehende Events dieselbe Seite bekommen wie heute. Vergleichstest: Event im Pool, vergangenes Event außerhalb des
  Pools, **laufendes mehrtägiges Event** (`datum` < heute ≤ `datum_bis`, z. B. Ausstellung, Feld `ganztaegig` seit
  21.12. auf dem Hauptbranch), abgelehntes Event (→ `null`), unbekannter Slug (→ `null`), Lesefehler (→ wirft).
  **Reihen** (Gruppe 3, `/reihe/[slug]`, `reiheLaden`): Hauptdatensatz mit Fehlerunterscheidung nach E4 (Cursor S4);
  die Reihe wird im Admin nicht direkt bearbeitet, ihr Inhalt kommt aus Events, daher kein eigener Admin-Tag.
  `reiheLaden` setzt heute kein `cacheTag` (`lib/reihen.ts` Z. 27–30) und bekommt ausdrücklich `cacheTag("events")`
  (Cursor W6); damit gilt die Seite als „andere Seite“ (≈ 10 Minuten), unabhängig davon, was `rahmenDaten()` lädt.
  **Gruppe 4** (Kategorie-, Unterkategorie-, Stadtteil-, Guide-Stadtteil-, Tagesseiten) sind Listenseiten ohne eigenen
  Datensatz; sie hängen nur an den Sammel-Tags.
  Nachbarn, ähnliche Events und „in der Nähe“ kommen weiter aus den Listen; das Ortsprogramm kommt aus
  `programmLaden(ids)` mit Einzel-Tags (K2, Cursor AA3).
- **Seiten-Tag** an der gespeicherten Komponente (E4), ebenfalls nach ID: `event-seite-<id>`, `ort-seite-<id>` (gesetzt, sobald der
  Einzel-Lader die ID kennt). Ändert sich der Slug, trägt der alte Eintrag dieselbe ID und wird mit verworfen.
- **Einzel-Tag-Regel für alle Lader mit ID-Eingabe** (eigene Kettenprüfung 22.12., K1/K2,
  `docs/eigene-kettenpruefung-crawl-geschwindigkeit-2026-12-22.md`): Jede `"use cache"`-Funktion, deren Eingabe eine
  Event-ID, eine Orts-ID oder ein Slug ist, setzt als **erste Anweisung** nach `"use cache"` den passenden Einzel-Tag
  (`event-<id>`, `ort-<id>` für jede übergebene ID, bzw. den Slug-Tag unten). Sonst liest die nach `{ expire: 0 }` neu
  gebaute Seite den inneren Eintrag alt und speichert ihn erneut. Gefunden und damit geschlossen:
  - **K1** – Event-Seite: `eventOrtLink(eventId)` (`lib/spielstaetten-daten.ts` Z. 229, Ortslink) und
    `eventQuellenLaden(eventId)` (`lib/ticket-button.ts` Z. 59, Ticket-Quellen) tragen heute nur `orte` bzw. `events`.
    Nach Umhängen (`ort_id`, `zuordnung_loesen`, Schließen/Zusammenlegen) oder Dublette (Quellen gehen an das
    behaltene Event) hätte die neu gebaute Seite den alten Ortslink bzw. die alten Quellen gespeichert. Neu: beide setzen
    `event-<eventId>`.
  - **K2** – Orts-Seite und Programm im Guide-Detail: `programmLaden(ids)` (`lib/spielstaetten-daten.ts` Z. 183, Hauptinhalt
    von `/orte/[slug]`, auch `components/ort-programm.tsx` Z. 18 und die Metadaten der Ortsseite) trägt heute nur
    `orte`. Nach einer Umhängung hätte die Ortsseite das alte Programm erneut gespeichert. Neu: `ort-<id>` für jede ID
    aus `ids` (Haus und Säle); die Admin-Routen verwerfen `ort-<id>` schon für alten (`bisher`) und neuen Ort.
  - ebenso `ortZeileAbfragen(id)` (`ort-<id>`) und alle Einzel-Lader aus der Tabelle oben.
  Event-Änderungen ohne Umhängung (Titel, Uhrzeit) erscheinen im Ortsprogramm weiter nach F2, wie heute.
  Grenzen von `cacheTag` (Next 16.4.6, `lib/patch-fetch.js` `validateTags`, `lib/constants.js`): höchstens 128 Tags
  **je Aufruf** (darüber verworfen mit Warnung) und 256 Zeichen je Tag. `programmLaden(ids)` setzt die Orts-Tags deshalb
  in Blöcken zu höchstens 100; Slug-Tags werden auf 256 Zeichen gekürzt (eigene Gesamtprüfung G4).
  **Bewusst in Kauf genommen** (Auftraggeber 22.12.):
  - **K3:** Über `ortZeileAbfragen(id)` hängt `ort-<id>` auch an anderen Seiten: an den Saalseiten des Hauses und an
    **jeder Event-Seite, deren Event eine `ort_id` hat** – `eventOrtLink(e.id)` (`page.tsx` Z. 127, auf jeder
    Event-Seite) liest die Ortszeile über `ortZeileAbfragen` (`spielstaetten-daten.ts` Z. 238–244); zusätzlich
    `ortZeileLaden(e.ort_id)` bei Rausgegangen-Events (Z. 137). (Eigene Gesamtprüfung G3, korrigiert nach Cursor AB2.)
    Außerdem an **Club-, Restaurant- und Kneipen-Details mit Programm**: `OrtProgramm` ruft `programmLaden([ort.id, …])`
    (`components/ort-programm.tsx` Z. 18), das nach der Einzel-Tag-Regel `ort-<id>` setzt (Cursor AD4). Dort ist das
    gewollt: Es ist der eigene Ort der Seite.
    Eine Admin-Änderung an einem Ort macht dessen Event-, Saal- und Guide-Seiten beim nächsten Abruf je einmal langsam (neu
    erzeugt statt alte Fassung, Inhalt danach richtig); das Vorwärmen holt sie nachts zurück. Bei einem Haus mit vielen
    Terminen (z. B. zakk, Tonhalle) können das einige Dutzend Seiten sein; Orts-Änderungen im Admin sind selten.
  - **K4:** Strukturänderungen Haus/Saal (`parent_id`, z. B. Zusammenlegen) liest die neu gebaute Ortsseite aus der
    Liste `spielstaettenLaden()` (nur `orte`, `'max'`); die neue Struktur erscheint eine Erneuerung später (≈ 10 Minuten
    nach dem nächsten Abruf). Jede Orts-ID an die Liste zu hängen, würde bei jeder Orts-Änderung alle Seiten mit dieser
    Liste kalt machen.
- **Slug-Tag** (Cursor W1/X1/Y1): **Jede `"use cache"`-Funktion auf dem Weg zum Hauptdatensatz, die den Slug erhält**
  – die gespeicherte Komponente, `…MetaDaten` **und die Einzel-Lader selbst** (`eventEinzelnLaden`, `ortLaden`,
  `ortEinzelnLaden`, `spielstaetteLaden`, `reiheLaden`; heute tragen sie nur `events` bzw. `orte` bzw. nichts,
  `daten.ts` Z. 327, `orte.ts` Z. 384, `spielstaetten-daten.ts` Z. 120, `reihen.ts` Z. 28) – setzt als **erste Anweisung** nach `"use cache"`, vor jedem Laden und damit
  vor einem gespeicherten `null`, einem `notFound()` bzw. dem Titel „nicht gefunden“, `cacheTag("event-slug-<slug>")`, `cacheTag("ort-slug-<slug>")` bzw. bei Reihen
  `cacheTag("reihe-slug-<slug>")` (`reiheLaden`, Reihen-Seite, `reiheMetaDaten`; Cursor AA1) aus dem URL-Slug
  (auf 256 Zeichen gekürzt, gemeinsame Hilfsfunktion `slugTag(art, slug)` mit `art` ∈ `event`, `ort`, `reihe`, aus
  demselben dekodierten Slug; bei Orten
  derselbe Tag auf `/orte/[slug]` und allen Guide-Details). Sonst läse die nach dem Wiederherstellen neu gebaute Seite
  das vom Einzel-Lader gespeicherte `null` wieder (Cursor Y1). So trägt jeder Eintrag, der „nicht gefunden“ speichern
  kann, einen Tag, den eine Admin-Änderung treffen kann – **unabhängig** vom Ergebnis von Spike
  Punkt 11 (der misst, ob ein solcher Eintrag überhaupt entsteht). Wann eine 404 entstehen kann: Der Proxy beantwortet
  unbekannte Slugs vorher selbst mit 404 (Fehltreffer 2 Minuten gemerkt, `FEHLT_MS`); die Seite rendert eine 404 nur,
  wenn der Proxy die Adresse kennt, der Einzel-Lader aber nicht (z. B. Event gerade abgelehnt, Proxy-Treffer noch
  gemerkt, `TREFFER_MS`). Verworfen wird der Slug-Tag mit `{ expire: 0 }` (alter **und** neuer Slug, falls er sich
  ändert) in:
  - `events/[id]` bei jeder Aktion (die Route liest `slug` schon, Z. 16/52), u. a. Ablehnen und Wiederfreigeben;
  - `orte/[id]` bei jeder Aktion (liest `bisher.slug`, Z. 118), u. a. Schließen, Sichtbarkeit, Club-/Typ-Wechsel;
  - `protokoll` bei Rückgängig für Events (Abfrage `EVENT_SPALTEN` enthält `slug`) und für Orte (die Abfrage Z. 73 liest
    heute kein `slug` – wird ergänzt).
  Die übrigen Routen (Vorschläge, Meldungen, Empfehlungen) machen keine Seite wieder sichtbar und brauchen ihn nicht;
  `meldungen` `freigeben` erzeugt ein neues Event, dessen Slug der Proxy bis dahin selbst mit 404 beantwortet hat. Der
  Scraper stellt keine abgelehnte Seite wieder her (Cursor Runde 11).
  **Wann die wiederhergestellte Seite erscheint:** beim nächsten Abruf (V1 unten). Ohne V1 erst nach Ablauf eines im
  Proxy gemerkten Fehltreffers (höchstens 2 Minuten, `FEHLT_MS` in `lib/pfad-pruefung.ts` Z. 99, Cursor X2).
- **V1 – Proxy-Merker für Events leeren** (vierte eigene Gesamtprüfung, Verbesserung): Der Proxy merkt sich je Event
  Kategorie und Slug (`event:slug:<slug>`, Treffer 10 Minuten, Fehltreffer 2 Minuten, `lib/pfad-pruefung.ts` Z. 177–186).
  Heute leert keine Admin-Route diesen Merker; für Orte gibt es das schon (`orteZwischenspeicherVerwerfen()`, Stand über
  `globalThis`, weil Proxy und Route-Handler getrennt gebündelt sein können, Z. 103–116). Folgen heute, mit und ohne
  diesen Plan: nach Wiederherstellen bis zu 2 Minuten 404; nach einem **Kategorie-Wechsel** im Admin (Feld `kategorie` in
  `events/[id]` bearbeitbar) leitet die neue Adresse bis zu 10 Minuten per 308 auf die alte um. Neu:
  `eventsZwischenspeicherVerwerfen()` nach demselben Muster (eigener Stand-Wert, gilt für Schlüssel mit Präfix
  `event:`), aufgerufen in **jeder** Admin-Route, die einen `event-<id>`-Tag verwirft. Kosten: Danach fragt der Proxy je
  Event-Adresse einmal die Datenbank, wie nach einem Neustart. Test wie für Orte (Merker nach dem Aufruf veraltet). Die
  SEO-Tabelle des Proxys (`lib/seo-entscheidungen.ts`, 10 Minuten; Weiterleitung einer zusammengelegten Dublette)
  bleibt, wie sie ist: In dieser Zeit liefert die Dublette 404 statt 301, danach 301 (unverändert gegenüber heute).
- **Admin-Routen** – alle sieben, die heute einen Sammel-Tag leeren. Für jede **geänderte** ID werden Daten-Tag und
  Seiten-Tag mit `{ expire: 0 }` verworfen; die Sammel-Tags `events`/`orte` künftig mit `'max'`. Herkunft der IDs
  (Cursor R4/S3):

  | Route | Aktion | betroffene IDs | Quelle |
  |---|---|---|---|
  | `events/[id]` | alle | das Event | Pfad |
  | `events/[id]` | `dublette` | das Event und das behaltene Event | Pfad, `body.behalten` |
  | `orte/[id]` | bearbeiten, Bild, `bild_fokus`, `score`, freigegebener `text`, `instagram` (übernehmen), `club`, `wm`, `spielplatz` | der Ort | Pfad |
  | `orte/[id]` | `zuordnung_loesen` | der Ort, das gelöste Event | Pfad, Body |
  | `orte/[id]` | `schliessen`, `zusammenlegen` | der Ort, ggf. der zweite Ort, alle umgehängten Events | Pfad, Body; Event-IDs liest die Route **vor** der Änderung (`select id … where ort_id = …`) |
  | `meldungen` | `vorhanden` | das gemeldete Event | `ziel.id` |
  | `meldungen` | `freigeben` | neues Event (hat noch keinen Seiteneintrag) | Rückgabe von `freigeben`; Seiten-Tag nicht nötig, nur Sammel-Tag `'max'` |
  | `protokoll` | Rückgängig | `ziel_id` (Event oder Ort je `art`) | vorhandene Zeile |
  | `vorschlaege/[id]` | nur `annehmen` (bei `ablehnen` wird wie heute nichts geleert), je `art` | `dublette`: `behalten` und `dublette`; Gebiet/Adresse: `event`; `ort_id`: `event`, neuer Ort `ort_id` **und bisheriger Ort `bisher`** (falls gesetzt – sonst zeigt dessen Programm den Termin weiter); Ortsname: alle Event-IDs im Array `events` (keine Orts-Zeile betroffen; Reihen-Seiten über den Sammel-Tag `events`) | liest vor der Änderung `art, vorschlag` (`database/admin_vorschlaege_orte_2026-11-23.sql`, `pipeline/vorschlaege.py`) |
  | `vorschlaege/sammel` | je Vorschlag wie `vorschlaege/[id]` | Vereinigung über alle gewählten Vorschläge | liest zusätzlich die Spalte `vorschlag` der gewählten Zeilen (höchstens 200 Vorschläge, wie heute) |
  | `empfehlungen` | alle vier Flaggen: `tipp`, `highlight`, `top`, `nicht_empfehlen` | das Event | `body.event` (`flaggenUpdate` setzt nur dieses Event) |

  **Keine Obergrenze für die Zahl der IDs** (Cursor S3): Die Route verwirft für jede ermittelte ID die Einzel-Tags
  (`revalidateTag` ist ein billiger Eintrag im Tag-Verzeichnis). Nur wenn die IDs **nicht ermittelbar** sind (Lesefehler
  vor der Änderung), ruft sie `sammelTagNotfall(tag, grund)` mit dem Sammel-Tag ihrer Änderung (`events` bzw. `orte`;
  ändert die Route beides, für beide Tags) (Sammel-Tag mit `{ expire: 0 }`: einmalig alle Seiten kalt, das
  nächtliche Vorwärmen holt sie zurück; Logzeile mit Route und Grund). Schritt 3 prüft die Tabelle gegen den Code jeder Route und ergänzt Fälle,
  die dabei auffallen (Historie); Tests prüfen je Route und Aktion die gesetzten Tags.
  - Bild-Tags `event-bild-<id>`, `ort-foto:<slug>` bleiben `{ expire: 0 }`; ändert sich `bild_url` oder der
    Bildausschnitt, gehört das Event bzw. der Ort zu den geänderten IDs.
  - `stadtereignisse` betrifft die Gruppen 1–4 nicht. Magazin: siehe E4 (`magazin` bleibt `{ expire: 0 }`,
    neu `magazin-verweise` mit `'max'` auf allen Magazin-Routen, die heute `magazin` leeren).
  - `orteZwischenspeicherVerwerfen()` (Proxy-Entscheidungen zu Orts-Adressen) bleibt in allen Routen, die ihn heute
    rufen, unverändert (Cursor T6).
- **Neustart zwischen Admin-Änderung und Abruf** (eigene Gesamtprüfung G2): Das Verzeichnis verworfener Tags liegt
  in Next 16.4.6 nur im Arbeitsspeicher (`server/lib/incremental-cache/tags-manifest.external.js`, `new Map()`). Startet
  der Website-Prozess neu (Wächter, Neustart von Hand), bevor die geänderte Seite abgerufen wird, ist die gezielte
  Verwerfung vergessen: Die Seite kommt aus der Ablage und wird erst nach ihrem normalen Takt erneuert (≈ 10 Minuten
  nach dem nächsten Abruf, wie F2). Die inneren `"use cache"`-Einträge liegen ebenfalls nur im Arbeitsspeicher und sind
  nach dem Neustart leer – diese Erneuerung liest also frisch. Ein Deploy ist nicht betroffen (neuer Build-Ordner, kalt).
  Selten, in Kauf genommen; Spike Punkt 7 e misst es.
- **Andere Seiten:** Nach `'max'` liefert der nächste Abruf einer anderen gespeicherten Seite die alte Fassung und
  stößt die Erneuerung an. Weil auch der Pool dabei erst im Hintergrund neu lädt, kann diese Erneuerung noch alte
  Nachbardaten speichern; spätestens die nächste Erneuerung (≈ 10 Minuten später, `revalidate` 600) ist aktuell. Für eine
  Seite, die niemand abruft, beginnt die Frist erst mit dem nächsten Abruf (F5 a, Cursor R8).
- Spike Punkt 7 prüft das Cache-Verhalten, die Live-Abnahme den Inhalt.
- Der Scraper (Python) leert keinen Cache; es gilt F2.

**E6 – Kartendatei für Google sperren.** `Disallow: /karte/` in `ROBOTS_GESPERRT` (`web/lib/seo.ts`). Die Karte lädt nur
im Browser (`guide-karte-lazy.tsx` mit `ssr: false`, MapLibre, `region.pmtiles`); `/api/guide-karte` ist über `/api/`
schon gesperrt. Zusätzlich `Cache-Control: public, max-age=86400` für `/karte/:pfad*` in `next.config.ts` (Dateiname
ohne Prüfsumme, daher kein `immutable`). Die Datei liegt auf dem Server unter `web/public/karte/` (nicht im Git).

**E7 – Next-Datenpakete (`?_rsc=`) nicht sperren.** Google empfiehlt, Ressourcen für das Rendern nicht zu sperren. Nach
E2 kommen die Datenpakete der Detailseiten aus derselben gespeicherten Fassung. Große Pakete (`/orte` 735 KB,
Startseite) werden in Schritt 5 verkleinert, wenn Schritt 0 das als lohnend zeigt.

**E8 – Sitemap-Index.** Das kalte `/sitemap.xml` (4,8 s) wird im Aufräum-Schritt des Plans Sitemap-Indexierung
(ab 27.12.) beschleunigt. Hier nur als Abhängigkeit vermerkt.

**E9 – Kein Laufzeit-Schalter, Rückweg per Revert** (Cursor P12: vertretbar). Ob eine Route statisch erzeugt wird,
steht im Code der Route. Jede Routen-Gruppe ist ein eigener Commit; Rückweg = Commit zurücknehmen + Deploy (≈ 2–3 s
Lücke). Abweichung von der Schalter-Regel in CLAUDE.md. Das Vorwärmen (E11) bekommt dagegen einen Schalter.

**E10 – Speicher und Deploy** (Cursor P8, korrigiert). Next legt die erzeugten Seiten auf der Platte im aktiven
Build-Ordner ab (`.next-a` oder `.next-b`; genauer Pfad wird im Spike ermittelt) und hält bis zu 50 MB davon zusätzlich
im Speicher. Schätzung: ≈ 3.000 Detailseiten (wie E11; die Sitemap hat 3.350 Adressen inkl. Übersichten) × ≈ 200 KB
(HTML + Datenpaket) ≈ 0,6 GB je Ordner. Beide Ordner liegen gleichzeitig auf dem Server (der vorige als Rückfall),
also ≈ 1,2 GB bei 37 GB frei. Seiten vergangener Events bleiben bis zum nächsten Deploy liegen: grob 250–350 neue Event-Seiten je Woche
× ≈ 200 KB ≈ 50–70 MB je Woche, ohne Deploy über drei Monate ≈ 1 GB (eigene Gesamtprüfung H4, vorher „wenige MB“). Das
Vorwärmen schreibt am Ende die Größe des aktiven Ordners ins Log; über 3 GB steht dort eine Warnung (dann einmal
deployen, das leert den Ordner). `deploy.yml` löscht vor dem Build nur
den alten Ordner `.next`; `next build` leert den Zielordner bis auf `cache` (Plan Deploy ohne Lücke, E9) – zur Laufzeit
erzeugte Seiten des Zielordners verschwinden dabei. **Nach jedem Umschalten startet der neue Ordner ohne die zur
Laufzeit erzeugten Seiten** (nur die Startmenge ist da); jede Adresse ist bis zu ihrem ersten Abruf oder bis zum
nächsten nächtlichen Vorwärmen kalt → E11. Die Größe beider Ordner wird nach dem ersten Live-Deploy und nach einer Woche gemessen (Historie).

**E11 – Vorwärmen einmal pro Nacht um 02:30 Uhr, nicht nach jedem Deploy (F4).** Nach jedem Deploy vorzuwärmen
lohnt sich nicht: An Tagen mit vielen Deploys (18.12.: 28) würde der Lauf fast immer vom nächsten Deploy abgebrochen.
Deploys gibt es nur an einzelnen Tagen (7.–19.12.: 6 von 13 Tagen) und meist tagsüber. Ein Lauf pro Nacht hält den
Speicher deshalb an allen Tagen ohne Deploy und in jeder Nacht warm. An Deploy-Tagen ist eine Seite nach dem ersten
Abruf gespeichert (langsam ist nur dieser erste Abruf, wie heute).
- **Anstoß:** neuer Workflow `.github/workflows/vorwaermen.yml`, `concurrency: { group: website-server,
  cancel-in-progress: false }` wie `deploy.yml`/`waechter.yml` (Cursor N5). GitHub kennt nur UTC; damit es das ganze Jahr
  **02:30 Uhr deutscher Zeit** ist, stehen zwei Zeitpläne drin (`cron: "30 0 * * *"` = 02:30 Sommerzeit,
  `cron: "30 1 * * *"` = 02:30 Winterzeit). Der Workflow prüft per `TZ=Europe/Berlin date`, dass es in Deutschland
  zwischen 02:00 und 03:59 Uhr ist (GitHub startet geplante Läufe oft verspätet), und übergibt das deutsche Datum.
  Von Hand (`workflow_dispatch`) läuft er immer (Option „erzwingen“). In der Nacht der Umstellung auf Sommerzeit
  (z. B. 28.03.2027) gibt es 02:30 Uhr nicht; der Lauf startet dann um 03:30 Uhr (Cursor R7). In der Nacht der
  Rückstellung (z. B. 31.10.2027) verhindert die Tagesmarke einen zweiten Lauf. Er startet per SSH (Zugang wie `deploy.yml`)
  das Skript auf dem Server im Hintergrund und endet nach wenigen Sekunden. Einen Server-Cron gibt es unter ISPConfig
  nicht (Plan Server-Ausfallsicherheit). Lässt GitHub einen Lauf aus, fehlt nur das Vorwärmen dieser Nacht.
- **Skript** `web/deploy/vorwaermen.sh`, Log und Hilfsdateien im selben Verzeichnis wie `website.sh`
  (`$LOGDIR` = `/home/dies_das_duesseldorfadmin/dda/logs`): `vorwaermen.log`, Sperrdatei `vorwaermen.sperre` mit PID
  (beim Ende und bei Abbruch per `trap` gelöscht; eine liegengebliebene Sperre ohne lebenden Prozess gilt als frei),
  Tagesmarke `vorwaermen.tag` (deutsches Datum des letzten Starts; ein zweiter geplanter Start am selben Tag endet sofort,
  außer „erzwingen“). `curl` über denselben Pfad wie `website.sh`.
- **Ablauf:** liest die Teil-Sitemaps von `http://127.0.0.1:3847` und ruft jede Adresse **einzeln nacheinander** ab.
  Die Sitemap-Gruppen (`web/lib/sitemap.ts`: `seiten`, `tage`, `stadtteile`, `guides`, `weihnachtsmaerkte`, `orte`,
  `magazin`, `reihen`, `events`, `ausblick`) heißen anders als die Gruppen 1–4 aus E13 und mischen umgestellte
  Detailseiten mit Hub-Adressen (Gesamturteil 22.12.). Deshalb: alle Teil-Sitemaps außer `magazin` lesen und nur
  Adressen abrufen, deren Pfad zu einer **umgestellten Route aus E13** passt. Feste Musterliste im Skript (`grep -E`,
  ganze Pfade verankert; nur die Gruppen, die schon live sind):
  - Gruppe 1: `^/event/[^/]+/[^/]+$`
  - Gruppe 2: `^/orte/[^/]+$`, `^/guides/(restaurants-cafes|kneipen-bars|clubs|spielplaetze|weihnachtsmaerkte)/[^/]+$`
  - Gruppe 3: `^/reihe/[^/]+$`
  - Gruppe 4: `^/kategorie/[^/]+(/[^/]+)?$`, `^/stadtteil/[^/]+$`, `^/tag/[0-9]{4}-[0-9]{2}-[0-9]{2}$`,
    `^/guides/(restaurants-cafes|kneipen-bars|clubs|spielplaetze)/stadtteil/[^/]+$`
  Nicht getroffen (gewollt): `/orte`, `/guides`, die fünf Guide-Übersichten, `/stadtteile`, `/heute`, `/morgen`,
  `/wochenende`, `/kostenlos`, `/entdecken`, `/ausblick`, Startseite, Magazin. Ein Guide-Detail mit zwei Abschnitten
  (`…/stadtteil/<slug>`) trifft das Detail-Muster nicht, nur das Stadtteil-Muster. **`events` und
  `ausblick` gehören beide zu Gruppe 1.** Abruf: eine Anfrage gleichzeitig, 1 s Pause, Zeitlimit 15 s; ein kalter erster Abruf braucht
  heute 0,3–0,65 s. Kein eigener `X-DDD-Bereich`-Kopf nötig (ohne Kopf gilt eine Anfrage als Website,
  `web/lib/admin/bereich.ts`). Die Guide-Bremse im Proxy (`lib/bremse.ts`, 120 Abrufe je Minute und Absender; direkte
  Abrufe ohne `X-Real-IP` zählen als „unbekannt“) greift nicht: das Vorwärmen macht höchstens ≈ 40 Abrufe je Minute.
  Reihenfolge: `events` (nächste 14 Tage zuerst), `ausblick`, dann `orte`/`guides`/`weihnachtsmaerkte`, `reihen`, Rest.
  Dauer ≈ 3.000 Detailseiten × (0,5 + 1) s ≈ 75 min, Last ≈ ein halber Prozessorkern, endet vor dem Scraper (05:00 UTC).
- **Abbruch:** sobald `~/bin/next-ordner` sich ändert (Deploy während des Laufs; ein Build allein kostet nur Rechenzeit
  und stört nicht), mehr als 5 % Fehler auftreten oder `~/bin/vorwaermen-aus` existiert. Schalter zusätzlich:
  GitHub-Variable `VORWAERMEN_AKTIV` (aus = Workflow tut nichts). Ende und Abbruchgrund stehen im Log.
- **Hintergrundlauf im SSH-Jail:** ob ein mit `nohup … &` und `setsid` gestarteter Lauf das Ende der SSH-Sitzung
  übersteht, ist ungemessen (Cursor N5). Der erste Lauf von Hand prüft das: das Log wächst nach Ende des Workflows
  weiter. Klappt es nicht, Rückfrage (Alternative: Lauf vom GitHub-Runner aus über die öffentliche Adresse, kostet
  ≈ 80 Actions-Minuten je Nacht, bei öffentlichem Repo kostenlos).
- Das Vorwärmen ruft auch Seiten ab, deren gespeicherte Fassung älter als 10 Minuten ist; sie werden dabei im
  Hintergrund erneuert. Wirkt nur, wenn die Seite danach 14 Tage gespeichert bleibt (E4).
- Später möglich, nicht Teil dieses Plans: Deploys bündeln (z. B. höchstens zweimal am Tag), dann ließe sich zusätzlich
  nach jedem Deploy vorwärmen.

**E12 – Startseite und `/entdecken` bleiben vorerst dynamisch** (Cursor P10). Sie lesen `searchParams` oben und wären
mit `'navigation'` nicht baubar. Kandidat für später ist höchstens die Startseite ohne Parameter; nur wenn Schritt 0
Nutzen zeigt, als eigener Planschritt mit Rückfrage. `/orte` (Filter schon in Suspense, ungefilterte Ansicht als
Fallback) ebenso nur nach Schritt 0.

**E13 – Routen und Reihenfolge** (Cursor T4), jede Gruppe ein eigener Commit; die Abnahme gilt genau für diese Routen:
1. `/event/[kategorie]/[slug]` (≈ 2.000 Adressen in der Sitemap).
2. `/orte/[slug]`, `/guides/restaurants-cafes/[slug]`, `/guides/kneipen-bars/[slug]`, `/guides/clubs/[slug]`,
   `/guides/spielplaetze/[slug]`, `/guides/weihnachtsmaerkte/[slug]` (≈ 1.000).
3. `/reihe/[slug]`.
4. `/kategorie/[slug]`, `/kategorie/[slug]/[unter]`, `/stadtteil/[slug]`, `/tag/[datum]`,
   `/guides/{restaurants-cafes,kneipen-bars,clubs,spielplaetze}/stadtteil/[slug]`.
Nicht dabei: `/heute`, `/morgen`, `/kostenlos` sind schon vorgerendert (gemessen 21.12.: `x-nextjs-prerender`, 70–120 ms);
**`/wochenende`** liest `searchParams` in Seite und `generateMetadata` (`?tag=`) und bleibt dynamisch – gemessen 21.12.
mit 5,3 s TTFB auffällig langsam; eigener Folgepunkt nach diesem Plan (`?tag=` in den Browser legen wie die Saal-Knöpfe).
**`/stadtteile`** liest `searchParams` in `generateMetadata` und bleibt ebenfalls dynamisch (Cursor U5).
**`/ausstellungen`** (seit 21.12. auf dem Hauptbranch, Plan Ausstellungen) gehört nicht zu den Gruppen 1–4; Schritt 0
misst sie mit, wie `/heute` (eigene Gesamtprüfung H1).
Startseite, `/entdecken`, `/orte`: E12.
**Bewusst außerhalb dieses Plans** (Gesamturteil 22.12., live weiter `x-nextjs-postponed`): die Guide-Übersichten
`/guides/restaurants-cafes`, `/guides/kneipen-bars`, `/guides/clubs`, `/guides/spielplaetze`,
`/guides/weihnachtsmaerkte` sowie Magazin-Beitrag, Autor und Rubrik (`/magazin/[slug]`, `/magazin/autor/…`,
`/magazin/rubrik/…`; `/magazin` selbst ist schon gespeichert). Wenige Adressen gegenüber ≈ 3.000 Detailseiten; das
Magazin hängt zudem am Tag `magazin`, der weiter sofort verworfen wird. Kandidaten für einen Folgeplan, sobald die
Erfolgsmessung (Schritt 6) vorliegt.

**E14 – Livegang in Etappen** (vierte eigene Gesamtprüfung H2). Bisher offen: E13 und die Abnahme sprechen „je Gruppe“,
Schritt 6 von einem Livegang, und die Admin-Routen (E5) standen in Schritt 3, obwohl schon Gruppe 1 sie braucht. Ginge
Gruppe 1 ohne sie live, verwürfen die Admin-Routen `events`/`orte` weiter mit `{ expire: 0 }`: Jede Admin-Änderung
machte alle ≈ 2.000 Event-Seiten auf einmal kalt. Festlegung:
- **Etappe A** – Gruppe 1 **mit allen gemeinsamen Bausteinen**: `rahmenDaten()`, Profil `seite`, Pool-Regel,
  `magazinVerweiseLaden` samt Magazin-Routen, **alle sieben Admin-Routen nach E5** (auch die Orts-Fälle, weil
  Event-Seiten über K3 `ort-<id>` tragen), `sammelTagNotfall`, V1, Einzel-Tag-Regel in `web/lib`, alle Tests aus E4/E5.
  Cursor-Codeprüfung, Push nur nach Rückfrage, Live-Abnahme Gruppe 1.
- **Etappe B** – Gruppen 2, 3, 4 (je eigener Commit, gemeinsame Cursor-Codeprüfung), Push nach Rückfrage, Abnahme je
  Gruppe.
- **Etappe C** – Vorwärmen (Schritt 4), erst wenn A und B live sind.
- Schritt 1 (Kartendatei) ist unabhängig und kann jederzeit vorher live gehen.
- Vor jeder Etappe wird der Hauptbranch in diesen Branch gemergt (H1, Schritt 2).

**E15 – Eigener Seiten-Speicher** (Spike Schritt 2, 22.12.2026; Entscheidung des Auftraggebers „Eigener
Cache-Speicher“). Der Spike zeigte: Next 16.4.6 legt zur Laufzeit erzeugte Seiten unter
`<distDir>/server/route-cache/APP_PAGE/<Build-Kennung>/$/…` ab, **schreibt dabei unter Cache Components (PPR) aber die
Datei `.rsc` nicht** (`file-system-cache.js` `set()`, Z. 426), **verlangt sie beim Lesen jedoch** (`get()`, Z. 225–226).
Nach einem Neustart oder sobald eine Seite aus dem Arbeitsspeicher (50 MB ≈ 220 Event-Seiten) verdrängt ist, rendert
Next sie neu (Spike-Punkte 6 und 8 nicht erfüllt). Damit trugen E4/E10 („ausgeliefert aus der Platte“) nicht. Festlegung:
- `web/cache-speicher.cjs` (über `cacheHandler` in `next.config.ts`) **erbt den Datei-Speicher von Next** und ergänzt
  nur zwei Dinge: (1) `set()` schreibt `.rsc` unter genau der Bedingung, unter der `get()` sie liest, und **vor** den
  übrigen Dateien (`get()` liest zuerst `.html`, ein Eintrag mit `.html` ist so immer vollständig); Schreibfehler →
  Warnung, der Eintrag verhält sich wie ohne Speicher. (2) `revalidateTag()` hält die verworfenen Tags zusätzlich in
  `<distDir>/cache/ddd-verworfene-tags.json` fest (15 Tage, atomar geschrieben) und lädt sie beim Start – ein Neustart
  zwischen Admin-Änderung und Abruf vergisst die Verwerfung sonst (G2). Lebensdauer, Tag-Prüfung, Arbeitsspeicher und
  Pfade bleiben Next.
- Der Speicher hängt an internen Modulen von Next. `tests/cache-speicher.test.ts` prüft die Annahmen gegen den
  installierten Quelltext (Version 16.4.6, beide Bedingungen, Tag-Liste) und mit dem echten Datei-Speicher in einem
  Temp-Ordner (Seite übersteht Neustart; Gegenprobe ohne Speicher: nicht lesbar; Tags überstehen Neustart; vor dem
  Neustart verworfene Seite gilt danach als abgelaufen). **Nach jedem Next-Update** schlägt der Versionstest fehl: dann
  prüfen, ob die Lücke behoben ist (Speicher entfernen) oder die Annahmen anpassen, und Spike-Punkte 6/8 wiederholen.
- Platz (Spike): ≈ 236 KB je Event-Seite, davon 46 KB `.rsc` – entspricht der Schätzung in E10 (≈ 200 KB inkl.
  Datenpaket); E10 bleibt sonst unverändert (Deploy leert den Zielordner; das Vorwärmen füllt ihn).
- Rückweg: Zeile `cacheHandler` entfernen und deployen (dann gilt wieder das Verhalten aus dem Spike: nur Arbeitsspeicher).

**E16 – Pool nach Lesefehler nur kurz speichern** (Spike Schritt 2, Befund Pool-Zeitüberschreitung; Entscheidung des
Auftraggebers 22.12.2026). Beim kalten Start lief die Pool-Abfrage zweimal in die Zeitgrenze von Supabase (anon 3 s).
`eventPoolLaden` speicherte die Beispieldaten dann mit normalem Takt (bis 10 min): Neue Event-Seiten lieferten so lange
500 (Pool-Regel), die übrigen Seiten zeigten Beispieldaten. Festlegung: `eventPoolLaden` und `fernPoolLaden` speichern
nach einem Lesefehler nur `POOL_FEHLER_TAKT` (30/60/120 s), sonst ihren bisherigen Takt. Ohne Zugangsdaten (lokal) bleibt
es beim normalen Takt (Einstellung, kein Fehler – wie `sensibelIdsLaden`). Folge im Build: Ein Pool-Fehler während
`next build` lässt den Build scheitern statt Beispieldaten auszuliefern; der Deploy schaltet dann nicht um (wie E2).
Tests: `tests/pool-fehler-takt.test.ts`.

## 5. Fragen an den Auftraggeber

- **F1:** Für die lokale Messung (Schritt 0) braucht es einen gültigen öffentlichen Supabase-Schlüssel.
  **Antwort 21.12.:** liegt schon in `C:\Claude_DDD\web\.env.local` (`SUPABASE_KEY`, Lesetest auf `events` HTTP 200).
  Der Worktree hat keine eigene `.env.local` – daher kamen die früheren lokalen Build-Abbrüche („SUPABASE_URL /
  SUPABASE_KEY fehlen“). Für Schritt 0 werden `SUPABASE_URL` und `SUPABASE_KEY` beim Start aus dieser Datei in die
  Umgebung geladen (nicht kopiert, nichts committet); `SUPABASE_SERVICE_KEY` wird für die Messung nicht gesetzt.
- **F2:** Ist es in Ordnung, dass eine Event-Seite nach einer Änderung durch den Scraper bis zu 10 Minuten die alte
  Fassung zeigt (wie die Listen heute schon)? Änderungen im Admin wirken sofort. **Antwort 21.12.: ja.**
- **F3:** Einverstanden, `/karte/` per robots.txt für Suchmaschinen zu sperren (die Karte selbst bleibt für Besucher)?
  **Antwort 21.12.: ja.**
- **F4 (neu):** Nach jedem Deploy ruft der Server alle Detailseiten der Sitemap einmal selbst ab (E11), etwa 80 Minuten
  lang (später genauer: ≈ 75 Minuten für ≈ 3.000 Detailseiten, E11), eine Seite pro Sekunde. Das kostet etwa einen halben Prozessorkern, solange es läuft. Einverstanden?
  **Antwort 21.12.:** Nach jedem Deploy ergibt bei mehreren Deploys am Tag wenig Sinn; stattdessen einmal am Tag nachts.
  → E11 umgestellt auf einen nächtlichen Lauf.
- **F5 (neu):** Zwei kleine Folgen für die Aktualität (E4, E5), einverstanden?
  (a) Wird eine Seite lange nicht aufgerufen, bekommt der erste Besucher danach die zuletzt gespeicherte Fassung (kann
  älter als 10 Minuten sein); ab dem nächsten Abruf ist sie aktuell.
  (b) Nach einer Admin-Änderung ist die geänderte Event- bzw. Ortsseite sofort aktuell; Listen (Startseite,
  Kategorien, Tage) zeigen die Änderung beim ersten Abruf danach noch alt, ab dem zweiten neu.
  **Antwort 21.12.:** (a) ja, wird in Kauf genommen (in der Praxis selten, die Scraper laufen nachts); (b) ja, verkraftbar.
  **Präzisierung Runde 3/4 (Cursor N1/R8):** Die geänderte Seite ist beim nächsten Abruf aktuell; Listen und andere
  Seiten zeigen eine Admin-Änderung spätestens etwa 10 Minuten nach dem ersten Abruf, der die Erneuerung anstößt (wie
  bei Scraper-Änderungen, F2). Dem Auftraggeber am 21.12. im Chat mitgeteilt; Bestätigung mit der Freigabe.
- **F6 (erledigt):** Uhrzeit des Vorwärmens. **Antwort 21.12.:** glatt 02:30 Uhr (E11).

## 6. Schritte

**Schritt 0 – Messen (nichts live).** Live-Baseline und lokale Messung je Routen-Typ nach E1 (inkl. Proxy-Zeit),
zusätzlich `/ausstellungen` (E13, Cursor AE1).
Ergebnis als Tabelle in die Historie; danach Rückfrage, ob E13 so bleibt.

**Schritt 1 – Kartendatei (E6).** `Disallow: /karte/` und Cache-Kopf. Tests in `tests/robots.test.ts`: neuer Fall
„sperrt /karte/ für alle Crawler“; der Fall „lässt Inhaltsseiten frei“ erwartet `/karte/…` nicht mehr als frei (Cursor
P5). Eigener Commit; Push nur nach Rückfrage (klein, kann vorgezogen werden).

**Schritt 2 – Spike Event-Detail (E2, E4, E5).** **Zuerst** den Hauptbranch in diesen Branch mergen (Stand 22.12.:
20 Commits voraus, u. a. Plan Ausstellungen mit Änderungen an Event-Seite, `daten.ts`, `events/[id]`, `protokoll`,
`rahmen.tsx`, `proxy.ts`, `sitemap-gruppen.ts`, neue Seite `/ausstellungen`), Tests grün, dann alle Zeilenangaben
dieses Plans in E4/E5 per Suche neu bestätigen (Abweichungen in die Historie; eigene Gesamtprüfung H1). Weil die
Event-Seite in Gruppe 1 ganz in die gespeicherte Komponente wandert, kollidiert jede parallele Änderung daran: Der
Auftraggeber stimmt während Etappe A Änderungen anderer Sitzungen an den umgestellten Seiten kurz ab.
Dann `/event/[kategorie]/[slug]` umbauen (`generateStaticParams`,
`ensureStatic = 'navigation'`, gespeicherte Komponente `EventSeiteGespeichert` mit Profil `seite` und Tags um den ganzen
bisherigen Inhalt inkl. `ErwaehntImMagazin` über `magazinVerweiseLaden()`, `eventMetaDaten` für `generateMetadata`,
`eventEinzelnLaden`, Pool-Regel, `rahmenDaten()` im Rahmen).
Lokal mit Produktions-Build messen und protokollieren:
1. Build grün mit `'navigation'` (sonst Fundstellen in die Historie, beheben).
2. Erster Abruf eines Slugs **außerhalb** der Startmenge: HTTP 200, HTML enthält H1, Termin und JSON-LD
   (`application/ld+json`), Antwort-Kopf, TTFB. Ebenso eine **ferne** Event-Seite (Termin hinter Tag 60, aus der
   Sitemap-Gruppe `ausblick`): weitere Uhrzeiten bzw. ähnliche Events stehen im HTML, Kopf wie Punkt 3. Derselbe erste
   Abruf eines **anderen** Slugs mit Kopf `RSC: 1`: Datenpaket enthält Titel und Termin (Cursor N7).
3. Zweiter Abruf: `x-nextjs-cache: HIT`, Kopf **genau** `Cache-Control: s-maxage=600, stale-while-revalidate=1209000`,
   TTFB.
4. Ablagepfad der erzeugten Seite im Build-Ordner (erwartet `<distDir>/server/app/event/…`, möglich auch
   `<distDir>/server/route-cache/…`; der gemessene Pfad kommt in die Historie, Cursor R9) und Größe je Seite. **Tags des
   Eintrags** aus der Meta-Datei (`x-next-cache-tags`): erwartet nur `events`, `orte`, `magazin-verweise` und die
   Einzel-Tags der Seite – kein `magazin` (E4). Ebenso die Tags des Eintrags von `eventMetaDaten` (Slug- und ID-Tags).
5. Abruf nach > 1 h ohne weiteren Abruf (echtes Warten, Server läuft weiter): `HIT` oder `STALE`, TTFB wie Punkt 3.
6. **Neustart** von `next start`, dann dieselbe Adresse: `HIT`/`STALE`, TTFB wie Punkt 3 (Platte, nicht Arbeitsspeicher).
7. **Admin-Probe** über eine lokale Test-Route (nur im Spike, nicht committet), je Fall danach abrufen:
   (Die lokale Messung liest die Live-Datenbank nur; Daten werden im Spike nicht geändert, geprüft wird das
   Cache-Verhalten.)
   a) `revalidateTag(event-<id>, {expire:0})` + `revalidateTag(event-seite-<id>, {expire:0})` → nächster Abruf dieser
      Seite wird neu erzeugt (`x-nextjs-cache: MISS` o. ä., TTFB wie erster Abruf), eine andere Event-Seite bleibt `HIT`;
      dabei werden auch Ortslink und Ticket-Quellen neu gelesen (K1; Nachweis über Abfragen im Log bzw. frischen
      Zeitstempel des Eintrags wie Punkt 11);
   b) `revalidateTag("events", "max")` → eine unveränderte andere Event-Seite kommt sofort (`STALE`, schnell) und ist
      beim folgenden Abruf wieder `HIT`;
   c) `revalidateTag("events", {expire:0})` (heutiges Verhalten) zum Vergleich → bestätigt, dass dann alle Seiten kalt
      sind (Begründung für E5);
   d) `revalidateTag("magazin", {expire:0})` und `revalidateTag("magazin-verweise", "max")` → eine Event-Seite mit und
      eine ohne Magazin-Verweis bleiben `HIT`/`STALE` und schnell (Cursor T1);
   e) wie a), dann **vor** dem nächsten Abruf `next start` neu starten → erwartet: gespeicherte Fassung (Verwerfung
      vergessen, G2), nach dem normalen Takt frisch; Ergebnis in die Historie.
   Dass die geänderte Seite den neuen **Inhalt** zeigt, prüft die Live-Abnahme mit einer echten Admin-Änderung.
8. **Verdrängung:** 300 verschiedene Event-Seiten außerhalb der Startmenge erzeugen (mehr als 50 MB), dann die erste
   erneut abrufen: weiter `HIT` und schnell (Cursor N7).
9. **Fehler beim Erneuern** (nur der **lokale** `next start`, nie der Server): lokalen Server mit ungültigem
   `SUPABASE_URL` neu starten (gleicher Build). (a) Eine schon gespeicherte Seite nach > 10 Minuten zweimal abrufen:
   HTTP 200, Inhalt identisch mit dem vor dem Neustart; ein verkürzter Erneuerungstakt (3–30 s) ist erwartet. (b) Eine
   bekannte, noch nie erzeugte Event-Adresse (eine nahe und eine ferne; der Proxy lässt bei Netzwerkfehler durch,
   `lib/pfad-pruefung.ts`, die Anfrage erreicht also die Seite): Fehlerstatus (5xx), danach liegt für sie
   **keine** Datei im Ablagepfad aus Punkt 4 (kein gespeicherter 404- oder Leer-Eintrag). (c) Danach mit gültigem Schlüssel neu starten: dieselbe Adresse
   wird normal erzeugt.
10. **Kurzer Fehler-Takt innen** (Gesamturteil 22.12.: bisher nur aus dem Quelltext gefolgert): lokal einen
    Nebenblock-Lader mit Fehler-Takt (`KURZ`, `expire` 120, z. B. die Guide-Zahlen in `rahmenDaten()` per ungültiger
    Tabellenabfrage nur im Spike) auslösen, Seite neu erzeugen: Kopf weiter genau `stale-while-revalidate=1209000`,
    Build mit `'navigation'` weiter grün.
11. **Gespeicherte 404:** Was speichert Next, wenn die gespeicherte Komponente zur Laufzeit `notFound()` wirft (lokal
    über die Test-Route aus Punkt 7 mit einem Slug, den der Proxy durchlässt und der Einzel-Lader verneint)? Gemessen:
    Status, ob ein Eintrag in der Ablage entsteht, seine Lebensdauer und Tags. Hintergrund: Ein im Admin abgelehntes und
    später wiederhergestelltes Event (Protokoll „Rückgängig“) darf nicht 14 Tage 404 bleiben. Der Slug-Tag (E5) ist
    schon gesetzt, bevor `notFound()` greift; geprüft wird, dass ein entstehender 404-Eintrag ihn trägt und dass
    `revalidateTag("event-slug-<slug>", { expire: 0 })` über die Test-Route den nächsten Abruf neu erzeugt. Ergebnis in
    die Historie; entsteht gar kein Eintrag, bleibt der Slug-Tag trotzdem (kostet nichts, schützt bei künftigen
    Next-Versionen). Geprüft werden **alle drei** Einträge, Seitenkomponente, `eventMetaDaten` und `eventEinzelnLaden`
    (Titel „nicht gefunden“ vor, richtiger Titel und Inhalt nach dem Verwerfen des Slug-Tags; der Lader liest die Zeile
    neu, Cursor X1/Y1). Lokal ohne Schreibzugriff: Slug eines abgelehnten Events nehmen, Proxy-Merker über einen
    Neustart leeren; nach dem Verwerfen zeigt sich das Neu-Lesen an der Anzahl der Datenbank-Abfragen im Log bzw. an
    einem frischen Zeitstempel des Lader-Eintrags.
12. **Build-Dauer** auf dem lokalen Rechner vorher/nachher (Startmenge ≤ 50 je Route wird beim Build erzeugt); in
    Schritt 3 je Gruppe erneut, auf dem Server beim ersten Deploy (Deploy-Log). Wächst sie um mehr als 2 Minuten,
    Startmenge der Gruppe verkleinern.
**Voraussetzung ist Punkt 1 (Build grün). E2/E4 gelten als bestätigt erst, wenn 2, 3, 4, 5, 6, 7, 8, 9, 10 und 11
erfüllt bzw. entschieden sind** (Cursor R5, AD5; Punkt 12 entscheidet nur über die Größe der Startmenge); sonst Rückfrage mit den
Messwerten. Unbekannter Slug (404 über proxy.ts), abgelaufenes Event (Hinweis) und noindex nach 30 Tagen prüft die
Abnahme der Gruppe. Danach
sauber umsetzen mit Tests (u. a. `tests/seiten-speicher.test.ts` für Seite, `generateMetadata` und Rahmen, E4),
**einschließlich aller gemeinsamen Bausteine von Etappe A** (E14: Admin-Routen nach E5 mit Tag-Tests, Magazin-Routen,
`sammelTagNotfall`, V1).

**Schritt 3 – Übertragen (E13, Gruppen 2–4).** Je Gruppe gleiche Umsetzung; Öffnungszeiten nach E3 in den Browser
(mit Test fester Uhr), Saal-Chips als Knöpfe; ganze Seite in der gespeicherten Komponente (E4); Einzel-Lader bzw.
`reiheLaden` mit Fehlerunterscheidung (E4/E5, Vergleichstest Liste ↔ Einzel-Lader inkl. `auch_club` und unsichtbarem
Club; der Event-Vergleichstest aus E5 entsteht schon mit Schritt 2); Slug-Tag je Route und in den drei Admin-Routen
(E5, Tests);
Layouts auf dem Weg zur Route geprüft (E4); Suspense-Grenzen je Route in die Historie (Inhalt → gespeichert,
Uhrzeit → Browser); Admin-Routen und Magazin-Routen sind seit Etappe A umgebaut (E14) – hier nur gegen die Orts-Fälle der Gruppe 2
erneut geprüft (`bild_fokus`, `bisher`, Zusammenlegen); Restaurant- und Kneipen-Detail: eine zum Club umgetypte Adresse liefert
aus der gespeicherten Komponente weiter 308 auf die Club-Seite, ein unbekannter Slug weiter 404 (Cursor T5); eigener
Commit je Gruppe.

**Schritt 4 – Nächtliches Vorwärmen (E11).** `web/deploy/vorwaermen.sh` mit Trockenlauf-Skript
`web/deploy/vorwaermen-trockenlauf.sh` (Sperre mit lebendem/totem Prozess, Tagesmarke, Notaus, Ordnerwechsel,
Fehlerquote – ohne echte Abrufe; **Muster-Test** (Cursor W2): je Muster aus E11 eine Detailadresse, die getroffen wird,
und je Übersicht eine, die nicht getroffen wird – mindestens `/guides/clubs` gegen `/guides/clubs/<slug>`,
`/guides/clubs/stadtteil/<slug>`, `/stadtteile` gegen `/stadtteil/<slug>`, `/orte` gegen `/orte/<slug>`), Workflow `.github/workflows/vorwaermen.yml` (zwei Zeitpläne + Zeitfenster-Prüfung,
von Hand mit „erzwingen“), GitHub-Variable `VORWAERMEN_AKTIV`, Notaus `~/bin/vorwaermen-aus`. Erst nach Schritt 2/3 live,
sonst wärmt es nichts. Erster Lauf von Hand: Log wächst nach Ende des Workflows weiter (Jail), Anzahl, Fehler, Dauer,
Abbruchgrund.

**Schritt 5 – Datenpakete und Größe (E7, nur wenn Schritt 0 es zeigt).** `/orte`, `/ausblick`, Startseite.

**Schritt 6 – Prüfung und Livegang** je Etappe nach E14. Cursor prüft den Code (Prompt folgt mit der Umsetzung),
Befunde eingearbeitet, Freigabe, Push = Deploy. Live-Abnahme (Abschnitt 7). Nach 2–3 Wochen Crawling-Statistik und `tools/statistik.py`
auswerten (Erfolgsmessung), Ergebnis in die Historie; Termin in CLAUDE.md „Aktueller Stand“.

## 7. Abnahme

Je umgestellter Gruppe, live:
- **Erster Abruf** einer Adresse außerhalb der Startmenge (nach Deploy, vor dem Vorwärmen dieser Adresse): HTML
  enthält H1, Termine bzw. Inhaltsblöcke und JSON-LD; TTFB ≤ 700 ms.
- **Zweiter Abruf:** `x-nextjs-cache: HIT` oder `STALE`, genau `s-maxage=600, stale-while-revalidate=1209000`,
  TTFB ≤ 150 ms.
- **Seltener Abruf:** dieselbe Adresse nach > 1 h ohne weiteren Abruf: `HIT`/`STALE`, TTFB ≤ 150 ms. Bei einem
  seltenen Abruf ist auch der Merker des Proxys kalt (Treffer 10 Minuten, `TREFFER_MS`), er fragt dann die Datenbank;
  diese Zeit misst Schritt 0 (E1). Liegt sie so hoch, dass 150 ms nicht erreichbar sind, wird die Schwelle vor Schritt 2
  per Rückfrage angepasst oder die Proxy-Prüfung als eigener Punkt behandelt (eigene Gesamtprüfung G5).
- **Nach einem weiteren Deploy:** eine Adresse aus der Startmenge ist sofort `HIT`; eine nur zur Laufzeit erzeugte
  Adresse liefert beim ersten Abruf die volle Seite und ist ab dem zweiten `HIT`.
- **Vorwärmen:** Lauf von Hand über den Workflow; `vorwaermen.log` zeigt Anzahl, Fehler (< 5 %), Dauer; danach sind
  Stichproben aus allen umgestellten Gruppen `HIT`. Abbruch bei Deploy während des Laufs und Notaus einmal ausprobiert.
  Lauf überlebt das Ende der SSH-Sitzung. Am Morgen nach dem ersten geplanten Lauf: Log zeigt einen Start zwischen
  02:30 und 03:59 Uhr und genau einen Lauf in dieser Nacht.
- **Datenpaket:** `?_rsc=` derselben Detailseite nach dem zweiten Abruf nicht langsamer als das HTML.
- **Neustart:** nach einem Neustart durch den Wächter (oder von Hand) bleiben gespeicherte Seiten `HIT`/`STALE`.
- **Guide-Details:** Programm, Events in der Nähe und ähnliche Orte stehen im gespeicherten HTML (nicht nur H1/JSON-LD),
  bei Weihnachtsmärkten „Zum Aufwärmen in der Nähe“; „Heute: …“ bzw. „Noch geöffnet bis …“ stimmt zur Abrufzeit im
  Browser.
- **Orts-Seite:** `/orte/<slug>` gespeichert; Saal-Knöpfe filtern im Browser ohne Adressänderung; ohne JavaScript ist das
  ganze Programm sichtbar; eine alte Adresse mit `?saal=<id>` liefert 200 mit ganzem Programm, Canonical ohne Parameter.
- **Inhalt unverändert:** Stichprobe je Gruppe (H1, Termine, JSON-LD, Canonical, robots-Meta, Brotkrumen) wie vorher.
- **Kategorie-Wechsel** (V1): Kategorie eines Test-Events nach Absprache ändern → die neue Adresse liefert beim nächsten
  Abruf die Seite, die alte leitet per 308 auf die neue; danach zurückstellen.
- **Admin:** echte Änderung eines Events im Admin (z. B. Bildausschnitt oder Absage eines Test-Events nach Absprache) →
  die Event-Seite zeigt sie beim nächsten Abruf; eine andere Event-Seite bleibt schnell (`HIT`/`STALE`); Listen zeigen
  die Änderung spätestens etwa 10 Minuten nach dem ersten Abruf danach. Dasselbe je einmal für eine Orts-Seite, ein
  Restaurant und einen Club (Einzel-Lader, E5). Außerdem einmal `zuordnung_loesen` an einem Test-Ort nach Absprache:
  Die Ortsseite zeigt den Termin beim nächsten Abruf nicht mehr im Programm, die Event-Seite zeigt keinen Ortslink mehr
  (K1/K2). Zwischen Admin-Änderung und Prüfabruf darf die Website nicht neu starten (sonst gilt G2, E5: erst nach dem
  normalen Takt aktuell); vor dem Prüfabruf in `~/dda/logs/website.log` nachsehen,
  dass seit der Änderung keine Zeile „Website wird gestartet“ steht (`web/deploy/website.sh` Z. 189; Cursor AB3).
- **Rahmen:** Kopf-Leiste mit Zahlen und Fußzeile erscheinen auf gespeicherten Seiten wie vorher; der Antwort-Kopf
  zeigt trotz Rahmen `stale-while-revalidate=1209000` (E4).
- Unbekannte Slugs liefern weiter 404 (proxy.ts), abgelaufene Events den Hinweis, nach 30 Tagen noindex.
- **Magazin-Verweise:** Eine Event-Seite mit „Erwähnt im Magazin“ zeigt den Block weiter im gespeicherten HTML, der Kopf
  bleibt `stale-while-revalidate=1209000`. Nach einer echten Magazin-Korrektur im Admin bleibt eine andere Event-Seite
  schnell (`HIT`/`STALE`), der neue Verweis erscheint spätestens etwa 10 Minuten nach dem ersten Abruf.
- **Reihen:** Ein Lesefehler speichert keine 404 (lokal wie Spike Punkt 9 an einer Reihe geprüft).
- **Ferne Event-Seite** (Cursor W4): eine Event-Seite hinter Tag 60 aus der Sitemap `ausblick` – erster Abruf voll
  (weitere Uhrzeiten bzw. ähnliche Events im HTML), zweiter `HIT` mit dem Kopf aus E4.
- **Wiederherstellen** (Cursor W4): ein Test-Event nach Absprache im Admin ablehnen, Seite abrufen (404), im Protokoll
  rückgängig machen → die Seite ist beim **nächsten** Abruf wieder da (Proxy-Merker geleert, V1 in E5), mit richtigem Titel in `<title>` (Slug-Tag an Seite, Metadaten **und Einzel-Lader**, E5; Cursor Z2). Die Event-Seite ist dabei gezielt
  verworfen; andere Seiten bleiben schnell.
- **Karte:** robots.txt enthält `Disallow: /karte/`; `/karte/region.pmtiles` ohne Googlebot-Kennung weiter HTTP 200
  mit `max-age=86400`; URL-Prüfung „Live-Test“ einer Guide-Seite: Seite abrufbar, Text und Canonical da (gesperrte
  `/karte/`-Dateien als blockierte Ressource sind erwartet, Cursor P9).
- `npm test` (darin `tests/seiten-speicher.test.ts`, Tag-Regel-Test, Admin-Tag-Tests je Aktion, Vergleichstest
  Liste ↔ Einzel-Lader für Orte und Events, Pool-Regel mit Beispiel-Pool und Fernpool-Fehler, Öffnungszeiten mit fester Uhr), `npx tsc --noEmit`, ESLint der
  geänderten Dateien grün; Build auf dem Server grün.

## 8. Risiken

- **Veraltete Seiten:** begrenzt durch E4/E5; Rückweg per Revert (E9).
- **Next-Verhalten** (Lebensdauer des Seiteneintrags, Weitergabe von Tags, Ablage) ist nicht vollständig dokumentiert;
  E4/E5 stützen sich auf den Quelltext 16.4.6. Deshalb Spike vor dem Umbau (Schritt 2) mit festen Prüfpunkten; fällt
  einer durch, Rückfrage. Bei einem Next-Update vor dem Livegang Spike-Punkte 3, 6, 7, 10 und 11 wiederholen.
- **Build bricht unter `'navigation'`:** gewollt (zeigt dynamische Reste mit Fundstelle); Fehler werden im Spike bzw.
  je Gruppe behoben, nie per `ensureStatic` abgeschwächt ohne Rückfrage.
- **Datenbank beim Build nicht erreichbar:** Build scheitert, Deploy schaltet nicht um (E2). Zur Laufzeit bleibt die
  gespeicherte Fassung, bis die Datenbank wieder antwortet (E4, Spike Punkt 9).
- **Späterer Code verletzt die Tag-Regel** (neues `revalidateTag(…, { expire: 0 })` auf einem Sammel-Tag, neuer
  Baustein mit Tag `magazin` auf einer gespeicherten Seite): Der Tag-Regel-Test schlägt beim ersten Fall fehl; den
  zweiten zeigt Spike Punkt 4 bzw. der Antwort-Kopf. Die Regel kommt zusätzlich in `docs/handoff/` (Website).
- **Serverlast durch Vorwärmen:** nachts, eine Anfrage gleichzeitig, Abbruch bei Fehlern oder Deploy, Schalter (E11).
- **GitHub lässt geplante Läufe aus:** dann fehlt das Vorwärmen einer Nacht; die Seiten bleiben gespeichert (14 Tage).
- **Speicher:** E10.
- **Eigener Seiten-Speicher (E15)** hängt an internen Modulen von Next: Versions- und Quelltext-Test schlagen bei jedem
  Next-Update an; Rückweg eine Zeile in `next.config.ts`.
- **Erfolg hängt auch von Google ab:** Google erhöht die Crawl-Rate nur langsam; Erfolgsmessung nach 2–3 Wochen.

## 9. Etappe A2 – Aufräumen des Seiten-Speichers (freigegeben 29.12.2026, überarbeitet nach Cursor AP1–AP8)

**Anlass:** Befund L3. Der aktive Build-Ordner wuchs in sechs Tagen auf 3,5 GB, weil jede abgerufene Event-Adresse
gespeichert wird (13.682 in der Datenbank, Crawler rufen auch vergangene ab). Next räumt den Seitenordner nie auf:
Abgelaufene Einträge (`expire` 14 Tage) bleiben als Datei liegen, bis der nächste Build in denselben Ordner ihn leert.
Platz ist da (≈ 20 GB frei laut Auftraggeber), der Auftraggeber möchte die Aufräumlogik trotzdem jetzt, damit Etappe A
sauber abschließt.

**Wie Next die Seiten ablegt (geprüft 29.12. an Next 16.4.6, `file-system-cache.js`, bestätigt von Cursor):**
- Zur Laufzeit erzeugte Seiten liegen unter `<distDir>/server/route-cache/APP_PAGE/<Hash je Route>/$/<Pfad>` als
  `.html`, `.meta`, `.rsc` (von uns, E15) und Ordner `.segments/`. Je Event-Seite ≈ 240 KB (HTML 98, Segmente 94,
  `.rsc` 47, `.meta` 1).
- `get()` liest zuerst den Arbeitsspeicher (50 MB, ≈ 220 Event-Seiten), erst bei Fehlanzeige die Platte. Dort liest es
  zuerst die `.html`. Fehlen `.html`, `.meta` oder die verlangte `.rsc`, fängt `get()` den Lesefehler ab und gibt keinen
  Eintrag zurück (Abruf = `MISS`, Seite wird neu erzeugt und wieder gespeichert). Fehlende Segment-Dateien schluckt
  `get()` dagegen einzeln: Der Eintrag bleibt, nur das Segment gilt als nicht vorabrufbar (AP5).
- **Seiten mit Build-Eintrag:** Für alles, was der Build vorrendert, liegt zusätzlich eine Datei unter
  `server/app/<Pfad>.html` – die 50 Event-Seiten der Startmenge, aber auch `/heute`, `/impressum`, `/guides`, `/rss` und
  weitere (Cursor AP2, live `x-nextjs-prerender: 1`). Fehlt die `.html` im `route-cache`, liest Next diesen Build-Stand
  (bis zu Tage alt) und kopiert ihn per `promoteSeed` wieder in den `route-cache`, mit `routeCacheLastModified` in der
  `.meta` statt der Datei-Zeit. Solche Einträge sind deshalb nie nach der Datei-Zeit zu beurteilen und bleiben stehen.
- **Datei-Zeit = letzte Erneuerung:** Bei Laufzeit-Seiten (ohne `routeCacheLastModified`) rechnet Next die Frische mit
  dem Änderungsdatum der `.html`. Jeder Abruf nach mehr als 10 Minuten erneuert und setzt es neu. Das Datum sagt also
  „zuletzt erneuert“, nicht „zuerst gespeichert“ (AP1).
- Vergangene Events tragen ab Tag 30 `<meta name="robots" content="noindex, follow"/>` bei Byte ≈ 1.360–1.410, ebenso
  `/rss` (dort mit Build-Eintrag, also geschützt). Heute ≈ 4.900 der 13.682 Event-Adressen. Für sie ist Geschwindigkeit
  unerheblich: Google nimmt sie nicht in den Index.
- **Der Cache-Speicher wird auch im Build geladen** (`isPageStatic` → `createIncrementalCache`, Cursor AP4). Next setzt
  dort vorher `process.env.NEXT_PHASE = "phase-production-build"` (`build/index.js` Z. 1232, vor `createStaticWorker`).

**Entscheidungen:**
- **E17 Aufräumen im laufenden Website-Prozess.** `web/cache-speicher.cjs` startet einmal je Prozess einen Zeitgeber
  (`unref`), **nur wenn** `NEXT_PHASE` nicht `phase-production-build` ist und `<distDir>/BUILD_ID` existiert. Tragend ist
  `NEXT_PHASE` (wird vor den Build-Workern gesetzt und vererbt); `BUILD_ID` ist nur Zusatz, Next schreibt sie schon vor
  dem Erzeugen der statischen Seiten (Cursor AQ1). Erster Lauf 15 Minuten nach dem Start, danach alle 6 Stunden; nie zwei
  Läufe gleichzeitig. Er geht nur durch `<distDir>/server/route-cache` des eigenen Prozesses, mit asynchronem
  Dateizugriff (`fs.promises`), gibt nach jedem Eintrag die Ereignisschleife frei (`setImmediate`) und pausiert alle
  200 Einträge kurz (50 ms), damit Abrufe Vorrang haben (AP6).
- **E18 Regeln** (je Eintrag = Pfad mit `.html` unter `route-cache`; Alter = Änderungsdatum der `.html` = letzte
  Erneuerung):
  - **Geschützt, nie gelöscht:** jeder Eintrag, zu dessen Pfad (Teil nach `/$/`) eine Datei
    `<distDir>/server/app/<Pfad>.html` gehört (alle vorgerenderten Seiten, nicht nur die Startmenge, AP2); außerdem
    alles außerhalb von `server/route-cache`, `<distDir>/cache/` mit der Tag-Datei, `BUILD_ID` und alle Build-Dateien.
  - **R1 `noindex` (ungeschützt):** Die `.html` enthält in den ersten 8 KB `name="robots" content="noindex` → löschen,
    **unabhängig davon, wie oft die Seite abgerufen wird**, sobald die letzte Erneuerung mehr als 15 Minuten zurückliegt
    (kein Eingriff in eine gerade laufende Erneuerung). So hält ein Crawler, der vergangene Events regelmäßig abruft, den
    Bestand nicht mehr hoch (AP1). Folge: Ein Abruf einer `noindex`-Seite ist meist wieder `MISS` (≈ 0,5 s, so wie vor
    Etappe A) – für nicht indexierte Seiten in Kauf genommen. Bestand zwischen zwei Läufen = die in 6 Stunden
    abgerufenen `noindex`-Seiten.
  - **R2 länger nicht erneuert:** letzte Erneuerung älter als **7 Tage** (Q-A2-1) → löschen. Hier ist die Datei-Zeit
    genau richtig: Seiten der Sitemap, die Google öfter als alle sieben Tage abruft, bleiben gespeichert.
  - **R3 abgelaufen:** älter als 14 Tage (`expire`) → löschen; R2 deckt R3 mit ab, R3 bleibt als feste Untergrenze.
- **E19 Reihenfolge beim Löschen** (AP6): unmittelbar vor dem Löschen der `.html` Vorhandensein und Alter erneut prüfen
  (`stat`); dann die `.html` löschen (danach sieht `get()` auf der Platte keinen Eintrag mehr); vor `.meta`, `.rsc` und
  `.segments/` noch einmal prüfen, dass keine neue `.html` entstanden ist – sonst bleiben die übrigen Dateien stehen.
  Verbleibendes Fenster: Schreibt eine gleichzeitige Erneuerung genau zwischen zweiter Prüfung und Löschen, fehlt dem
  neuen Eintrag eine Datei; `get()` gibt dann keinen Eintrag zurück, der nächste Abruf heilt ihn. Eine halbe oder
  falsche Seite wird nie ausgeliefert. Leere Ordner bleiben stehen. Fehler → eine Warnzeile, der Lauf geht weiter.
- **E19a Arbeitsspeicher** (AP3): Das Löschen der Datei leert den 50-MB-Arbeitsspeicher von Next nicht. Liegt die Seite
  dort noch, liefert Next sie weiter aus (vollständiger Eintrag, die Tag-Prüfung läuft auch dort), bis sie verdrängt
  wird oder der Prozess neu startet. Den Arbeitsspeicher beim Aufräumen zu leeren, ist nicht nötig.
- **E20 Inaktiver Ordner nach dem Deploy** (LV4, Q-A2-2 ja): In `deploy.yml` im Erfolgszweig unmittelbar nach
  „Website antwortet (Ordner $ZIEL)“ und vor der Kartenprüfung `rm -rf "$AKTIV/server/route-cache"` (der bis dahin
  aktive, jetzt inaktive Ordner; nur wenn `$AKTIV` gesetzt, nicht leer, nicht gleich `$ZIEL` und einer der beiden
  Build-Ordner ist). Nie im Rückfall-Zweig, nicht in `website.sh` (der Wächter startet denselben Ordner neu und soll
  seine Seiten behalten). `BUILD_ID`, `server/app` und `cache/` bleiben, der Ordner bleibt gültiger Rückfall mit allen
  vorgerenderten Seiten. **Abbruch** (AP7): Vor der Antwortprüfung wird nie gelöscht. Bricht der Deploy danach vor oder
  während des Löschens ab, ist das für die laufende Website folgenlos; der Rest des Ordners räumt der nächste
  erfolgreiche Deploy oder der nächste Build in diesen Ordner. Ein späteres `exit 1` (Kartenprüfung) setzt den Ordner
  nicht zurück.
- **E21 Log, Schalter, Rückweg** (AP8): Je Lauf eine Zeile im Website-Log, z. B. „Seiten-Speicher aufgeräumt: 812
  Einträge (noindex 640, 7 Tage 170, abgelaufen 2), 190 MB frei, 4.310 bleiben (1,0 GB), geschützt 61, 3,1 s“.
  Schalter für E17–E19: Konstante `AUFRAEUMEN_AKTIV` in `cache-speicher.cjs`, Rückweg = `false` + Deploy. E20 hat keinen
  Schalter; Rückweg = Löschschritt aus `deploy.yml` entfernen + Deploy (ein schon geleerter inaktiver Ordner bleibt
  leer und als Rückfall brauchbar). Zusätzlich im Deploy-Log den freien Platz sichtbar machen (`df -h .` liefert dort
  nichts; Ersatz `df -Ph "$HOME"`, sonst `stat -f`).

**Erwartung (wird am Log gemessen, keine feste Zusage):** Der Bestand an `noindex`-Seiten sinkt von ≈ 4.900 auf die in
6 Stunden abgerufenen (Log-Spalte „noindex“ zeigt, wie viele das je Lauf sind). Was R2 entfernt, hängt davon ab, wie
oft Crawler die übrigen ≈ 8.800 Adressen abrufen. Ziel: aktiver Ordner dauerhaft unter 2 GB; inaktiver Ordner nach
jedem Deploy ≈ 0,5 GB statt bis zu 3,5 GB.

**Bewusst nicht:**
- `noindex`-Seiten gar nicht erst speichern: bräuchte ein zweites Lebensdauer-Profil in der Event-Seite und eine
  Änderung am Render-Pfad. R1 erreicht fast dasselbe ohne Eingriff in die Seite.
- Ein Größen-Deckel (älteste zuerst, bis X GB): nächste Stufe, falls R1/R2 nicht reichen.
- Seiten mit Admin-Änderungen gezielt löschen: Das erledigen schon die Tags (E15).
- Etappe B (Guide-Details, Orte zur Laufzeit im `route-cache`): R2 gilt dann auch für sie; die Abwägung gehört vor
  dem Bau von B in den Plan (AP2).

**Schritte:**
1. Aufräumen in `cache-speicher.cjs` (E17–E19, E21) mit Tests in `tests/cache-speicher.test.ts` (Ordner im
   Temp-Verzeichnis): R1 frisch (< 15 min) bleibt / älter wird gelöscht, auch wenn erst vor 1 Stunde erneuert; R2 6/8
   Tage; R3; geschützter Eintrag mit `server/app/<Pfad>.html` bleibt (auch `noindex`, auch 20 Tage alt); neue `.html`
   vor dem Löschen und zwischen `.html` und Rest; Tag-Datei bleibt; Fehler beim Löschen bricht den Lauf nicht ab; kein
   Zeitgeber bei `NEXT_PHASE=phase-production-build` und ohne `BUILD_ID`; nie zwei Läufe gleichzeitig.
   Quelltext-Prüfung gegen Next: Ordnername `route-cache`, `.html` zuerst gelesen, `get()` fängt Lesefehler ab,
   Rückfall auf `server/app` mit `routeCacheLastModified`, `NEXT_PHASE` vor `createStaticWorker`.
2. Lokal mit `next build` + `next start`: kein Aufräum-Log im Build; einige Seiten erzeugen, Alter künstlich setzen,
   Lauf anstoßen, Log und Abrufe prüfen (nach Neustart, wegen E19a).
3. `deploy.yml` (E20, freier Platz), Trockenlauf mit `web/deploy/deploy-trockenlauf.sh`.
4. Cursor-Prüfung des Codes, Befunde einarbeiten, Push nach Freigabe.

**Abnahme:**
- Build-Log: keine Aufräum-Zeile. Website-Log: erste Aufräum-Zeile 15 Minuten nach dem Deploy, danach alle 6 Stunden;
  keine Warnzeilen (ein einzelner Löschfehler bräche den Lauf ohnehin nicht ab).
- Deploy-Log: inaktiver Ordner nach dem Deploy klein; freier Platz sichtbar.
- Eine Seite der Startmenge, `/heute` oder `/impressum` und eine oft abgerufene Event-Seite bleiben nach dem Lauf `HIT`
  oder `STALE`, nicht der kalte Build-Stand (AP2).
- Eine `noindex`-Seite ist nach dem Lauf **und einem Neustart ohne Deploy** (zugleich der offene Abnahmepunkt LV8)
  beim ersten Abruf `MISS`, beim zweiten `HIT` (AP3).
- Die Tag-Datei `<distDir>/cache/ddd-verworfene-tags.json` ist nach dem Lauf noch vorhanden (Website-Log beim Neustart:
  „… verworfene Tags … übernommen“, sofern Tags vorliegen).
- Nach einer Woche: Größe des aktiven Ordners im Deploy-Log unter 2 GB, sonst R2 nachschärfen (Entscheidung des
  Auftraggebers).

**Fragen an den Auftraggeber (entschieden 29.12.):** Q-A2-1 R2 mit 7 Tagen – ja. Q-A2-2 E20 mitbauen – ja.

## 10. Etappe A3 – Zweiter Versuch bei Zeitüberschreitung der Datenbank (Entwurf 29.12.2026, überarbeitet nach Cursor AZ1–AZ6, Cursor „baubar: ja“, Bau freigegeben 29.12., live seit 29.12. 20:31)

**Anlass:** Befund aus der Diagnose vom 29.12. (Historie „Untersuchung der Pool-Zeitüberschreitungen“). Die Pool-Abfrage
(`ausSupabaseLaden` in `web/lib/daten.ts`, 3.019 Events in vier Abrufen: 1.000 + 1.000 + 1.000 + 19 Zeilen, die großen je ≈ 2 MB; Cursor AZ3) braucht nach einer
Pause für die erste Seite ≈ 2 s, gleich danach 0,2–0,45 s. Die Rolle `anon` bricht jede Anweisung nach 3 s ab
(`statement timeout`, PostgREST-Code `57014`). Kommt Last dazu (SQL im Editor, Scraper, Magazin-Job, Build, Neustart mit
vielen gleichzeitigen Ladern), reißt die erste Seite die Grenze. Folgen heute: `eventPoolLaden` liefert Beispieldaten
(E16: höchstens 30–120 s gespeichert), Event-Seiten ohne gespeicherte Fassung antworten so lange 500,
`fernPoolLaden` liefert einen leeren Fernpool, `magazinPoolLaden` wirft (Magazin-Lauf bricht ab). Im Website-Log stehen
1.708 solcher Zeilen über alle bisherigen Tage. Die Ursache der Last lässt sich ohne Zeitangabe im Log nicht zuordnen.
**Zweiter Fall, Build (Meldung der Sitzung Search-Console, 29.12.):** Deploy a3e3d41 um 14:39 (13:39 UTC, Run
52532697637): Beim Vorrendern (205 Seiten, 3 Worker) 19-mal „Event-Pool nicht ladbar (… statement timeout)“ aus
`poolPflicht`; danach Abbruch an `/ausstellungen` mit „uncached or runtime data during prerendering“. Das ist die
erwartete Folge von E16: Nach dem Fehler speichert `eventPoolLaden` mit `POOL_FEHLER_TAKT` (expire 120 s), Next wertet
so kurz gespeicherte Daten beim Vorrendern als Laufzeitdaten und bricht ab (siehe Kommentar an `poolFehlerTakt`). Der
Deploy ist richtig ausgewichen („Build fehlgeschlagen – die laufende Website bleibt unverändert“), Versuch 2 um ≈ 14:50
lief durch. Zur selben Zeit lieferten zwei Event-Seiten der laufenden Website ≈ 14:40–14:42 HTTP 500: Seiten, die seit
dem Deploy 14:04 (neuer Ordner, `route-cache` leer) nicht abgerufen und daher nicht gespeichert waren – Pool-Regel E4,
wie im Spike Punkt 9 („nie erzeugte Seite 500“). Gespeicherte Seiten liefern bei Pool-Fehler die gespeicherte Fassung
(Neuerzeugung im Hintergrund scheitert, alte Fassung bleibt). Der Build lädt den Pool je Worker selbst (kein gemeinsamer
Speicher zwischen Workern) und gleichzeitig mit der laufenden Website – naheliegende Lastquelle zum Deploy-Zeitpunkt.
E22 hilft in beiden Fällen.

**Ziel:** Eine einzelne Zeitüberschreitung kommt beim Besucher nicht mehr an; Fehler lassen sich künftig zeitlich
zuordnen. Kein Eingriff in Datenbank, Rollen oder Abfrage-Form.

**Entscheidungen (Vorschlag):**
- **E22 Zweiter Versuch, höchstens einer je Pool-Abfrage.** In `ausSupabaseLaden` wird eine Seite (`range`), deren
  Antwort einen Fehler mit `code === "57014"` oder einer Meldung mit „statement timeout“ hat, **einmal** wiederholt,
  nach `POOL_WARTEN_MS` = 1.000 ms. Geprüft wird am Fehlerobjekt der Antwort, nicht an der später geworfenen Meldung
  (die den Code nicht enthält). **Je Aufruf von `ausSupabaseLaden` gibt es höchstens einen zweiten Versuch** (AZ1): Die
  Verzögerung trifft praktisch nur die erste, kalte Seite; die folgenden laufen warm (0,2–0,45 s). Läuft nach einem
  zweiten Versuch eine weitere Seite in die Zeitgrenze, wird geworfen wie heute. Nur die betroffene Seite wird
  wiederholt, schon geladene Seiten bleiben; Zeilen werden wie heute erst nach einer fehlerfreien Antwort angehängt. Scheitert auch der zweite Versuch,
  läuft alles wie heute (Fehler wird geworfen → Beispieldaten/leer/Abbruch wie bisher, E16 unverändert). Andere Fehler
  (fehlende Spalte, Netz, Rechte) werden **nicht** wiederholt; die Spalten-Rückfallregel (`spaltenFehlt`) bleibt
  unverändert und hat Vorrang. Gilt damit für alle drei Lader (Event-Pool, Fernpool, Magazin-Pool) und für den Build.
- **E23 Kosten für den ganzen Pool (AZ1).** Heute ohne Fehler im schlechtesten Fall vier Abrufe knapp unter 3 s ≈ 12 s
  (gemessen 0,6–3,0 s gesamt). Mit E22 kommen höchstens ein abgebrochener Abruf (3 s) und die Pause (1 s) dazu:
  **schlechtester Fall ≈ 16 s** für den ganzen Pool, bei Scheitern spätestens ≈ 7 s nach Beginn der kalten Seite plus
  die schon geladenen Seiten. Realistisch (gemessene Werte): 2–3 s abgebrochen + 1 s + 0,3 s + 3 × 0,3 s ≈ 5 s.
  Vergleich mit den Grenzen: Magazin-Job wartet 30 s auf `/api/magazin/auswahl` (`pipeline/magazin.py`,
  `AUSWAHL_TIMEOUT`), Social-Route 90 s, Cache-Füllung von Next 54 s, Vorrendern einer Seite 60 s – alle über 16 s, der
  Magazin-Pool braucht deshalb keine eigene Grenze. Ausnahme (Cursor BA1, niedrig): `magazinPoolLaden` zählt ab
  `von`; die automatischen Fenster haben drei Abrufe, ein von Hand nachgeholter Lauf ab 1.12. aber sechs (≈ 22 s
  schlechtester Fall), ab 1.11. acht (≈ 28 s) – knapp unter den 30 s des Magazin-Jobs. Die Regel des zweiten Versuchs
  ändert daran nur die 4 s; für nachgeholte Läufe weit zurück gilt das schon heute. Kein Eingriff in A3. Bei Erfolg im zweiten Versuch sieht der Besucher ≈ 4–5 s statt
  Beispieldaten/500. Zusätzliche Last: eine Abfrage je Pool-Aufruf und Zeitüberschreitung, keine Schleife. Können
  zweite Versuche mehrerer Prozesse (Build-Worker, Website, Magazin) in dieselbe Sekunde fallen, verlängert das eine
  knappe Lage um höchstens einen Abruf je Prozess; innerhalb eines Prozesses führt `"use cache"` gleichzeitige
  Füllungen desselben Pools zusammen. Die Wartezeit ist ein `setTimeout` (blockiert den Prozess nicht).
- **E24 Uhrzeit und Name in den Zeilen (AZ2).** `ausSupabaseLaden` bekommt den Namen des Laders mit
  (`Event-Pool`, `Fernpool`, `Magazin-Pool`). Neue Zeilen: `<Zeit> <Name>: Zeitüberschreitung bei Seite N, zweiter
  Versuch` und nach Erfolg `<Zeit> <Name>: zweiter Versuch erfolgreich (Seite N)`. Mit Datum und Uhrzeit beginnen
  außerdem die bestehenden Zeilen `Events konnten nicht geladen werden …`, `Fernpool konnte nicht geladen werden …`
  und die Fehlerzeile der Magazin-Route `Magazin-Auswahl … ` (`web/app/api/magazin/auswahl/route.ts`). Format
  Europe/Berlin `JJJJ-MM-TT HH:MM:SS`, wie die Startzeile von `website.sh`; die Uhrzeit entsteht beim Schreiben, nie als
  Teil eines Cache-Schlüssels. Die Fehler-Zeilen, die Next selbst schreibt (`⨯ Error: Event-Pool nicht ladbar …`), bleiben
  ohne Uhrzeit; sie folgen im Log direkt auf die Warnzeile.
- **E25 Diagnose je Start.** `diagnose.yml` zählt zusätzlich je Start-Abschnitt des Logs (ab Zeile „Website wird
  gestartet“, nur `awk`/`grep`/`tail`) getrennt: „zweiter Versuch erfolgreich“, „Zeitüberschreitung bei Seite“ (je
  Name), „Events konnten nicht geladen“, „Fernpool konnte nicht geladen“, „Magazin-Auswahl“, und zeigt die letzten drei
  dieser Zeilen mit Uhrzeit. Nur lesen, wie bisher. Ein Abschnitt am Dateianfang ohne Startzeile (nach Log-Drehung)
  zählt als „vor dem ersten Start“.
- **E26 Schalter.** Konstante `POOL_ZWEITER_VERSUCH = true` in `web/lib/daten.ts` (wie `AUFRAEUMEN_AKTIV`); die
  Hilfsfunktion für die Seite bekommt den Schalter als Argument, damit der Test ihn umlegen kann (AZ5). Aus =
  Verhalten wie heute (Uhrzeit in den Warnzeilen bleibt). Rückweg: Schalter aus + Deploy, oder Commit zurücknehmen.
- **Bewusst nicht:** die Zeitgrenze der Rolle `anon` anheben (der Schlüssel ist öffentlich, längere Abfragen von außen
  würden möglich); Seitengröße oder Spaltenumfang ändern (größerer Eingriff, eigene Messung nötig, ggf. Etappe B);
  Einzel-Lader (`eventLaden` u. a.) – kleine Abfragen, dort keine Zeitüberschreitungen gesehen;
  `vergangeneWochenendEvents` (AZ6) – eigene Seitenschleife, aber nur die vergangenen Wochenendtage (Fr/Sa, Stand Sa
  oder So, eine Seite mit wenigen hundert Zeilen), an Mo–Fr gar keine Abfrage; ein Fehler leert nur die Wochenend-Box
  der Startseite, keine Beispieldaten, kein 500; neue Indizes (ohne Abfrageplan nicht begründbar, siehe Q-A3-2).

**Schritte:**
1. Tests zuerst (`web/tests/pool-fehler-takt.test.ts` erweitern, gefälschte Uhr): Zeitüberschreitung auf Seite 1 →
   zweiter Versuch → Pool aus Supabase, normaler Takt, genau zwei Abfragen dieser Seite; zweimal Zeitüberschreitung →
   Beispieldaten und `POOL_FEHLER_TAKT` wie heute; Zeitüberschreitung auf Seite 2 → Seite 1 wird nicht neu geladen;
   anderer Fehler → kein zweiter Versuch; fehlende Spalte → Rückfallregel wie heute; Fernpool und Magazin-Pool
   ebenso (Magazin wirft nach zwei Fehlschlägen); Warnzeilen beginnen mit Uhrzeit und nennen den Lader (AZ2).
   Zusätzlich (AZ4, AZ1, AZ5): Erkennung allein über `code: "57014"` ohne „statement timeout“ in der Meldung;
   Zeitüberschreitung auf Seite 2, zweiter Versuch erfolgreich → Pool enthält genau die Events ohne Fehler (gleiche
   Länge, keine doppelten IDs); erste Zeitüberschreitung auf Seite 1 geheilt, zweite auf Seite 3 → geworfen, kein
   dritter Abruf; Schalter aus → kein zweiter Versuch, geprüft an der Hilfsfunktion mit übergebenem Schalter.
2. Umsetzung in `web/lib/daten.ts` (eine kleine Hilfsfunktion für die Seite, Uhrzeit-Hilfe für die Warnzeilen).
3. `diagnose.yml` (E25), YAML-Prüfung.
4. Lokal: `npm test`, `tsc`, ESLint, Build mit Live-Daten (nur lesend); einmal künstlich (Test) – keine Last auf die
   Live-Datenbank erzeugen, um die Zeitüberschreitung zu provozieren.
5. Cursor-Prüfung des Codes, Befunde einarbeiten, Push nach Freigabe.

**Abnahme:**
- Nach dem Deploy und einigen Tagen: Diagnose zeigt je Start die Zahl der Lade-Fehler; Ziel: „zweiter Versuch“-Zeilen
  dürfen auftreten, „Events konnten nicht geladen werden“ deutlich seltener als bisher (heute drei in ≈ 1 Stunde nach
  dem Deploy 13:09).
- Mit den Uhrzeiten lassen sich übrig bleibende Fehler Deploys, Jobs oder SQL-Läufen zuordnen (Abgleich mit der Liste
  der Actions-Läufe); Ergebnis in der Historie.
- Keine neue Fehlerzeile im Build-Log des Deploys.

**Zeitpunkt (E1 des Plans Search-Console-Befunde):** Die Änderung betrifft weder Titel noch Adressen noch das, was
Google sieht, nur das Verhalten bei Datenbank-Fehlern. Trotzdem entscheidet der Auftraggeber, ob sie in denselben Tagen
wie der neue Seitentitel live gehen darf (Q-A3-3).

**Fragen an den Auftraggeber:**
- Q-A3-1: Höchstens ein zweiter Versuch je Pool-Abfrage nach 1 s (schlechtester Fall ≈ 16 s) – oder einer je Seite
  (schlechtester Fall ≈ 28 s, knapp unter der Magazin-Wartezeit von 30 s)? Vorschlag: einer je Pool-Abfrage.
- Q-A3-2: Legst du ein Supabase-CLI-Token an (`secrets/supabase.env`, Vorlage daneben)? Dann sehe ich mit
  `inspect db outliers`/`long-running-queries` die langsamsten Abfragen und kann einen Index begründen oder verwerfen.
  Alternativ siehst du im Dashboard unter Reports → Database nach.
- Q-A3-3: Live in denselben Tagen wie der neue Seitentitel – ja oder warten?

## 11. Etappe A4 – Index für die Pool-Abfrage (Entwurf 01.01.2027, überarbeitet nach Cursor AE1–AE7, BE1–BE5, CE1–CE3, DE1, Cursor „baubar: ja“, freigegeben 01.01.2027, Index angelegt 01.01., Stufe 1 nicht abgenommen → Abschnitt 12)

**Anlass:** Abfrageplan der ersten Pool-Seite (Auftraggeber im SQL-Editor, 01.01.2027, `explain (analyze, buffers)`,
als Eigentümer, also ohne RLS): `Index Scan using idx_events_datum` nur mit `datum <= heute + 60`; die Bedingung
`datum >= heute OR datum_bis >= heute` kann kein Index tragen, sie wird als Filter geprüft. Die Datenbank liest deshalb
für die **erste Seite** (`limit 1000`) alle Events seit Beginn der Sammlung bis dahin: 10.373 Zeilen gelesen, 9.370
verworfen, 1.003 behalten, **1,64 s**, obwohl alles im Speicher lag (`shared hit=10432`, kein Lesen von der Platte).
Spätere Seiten (`offset 1000/2000`) hat dieser Plan nicht gezeigt; sie lesen mindestens dieselbe Vergangenheit (AE5).
Der Rest ist billig (Reihen-Join 0,04 ms je Zeile, Sortierung 0,1 s). Jeder Tag neuer Vergangenheit macht die Abfrage
langsamer: Tabelle 15.087 Zeilen (35 MB, Datenbank 95 MB, `shared_buffers` 224 MB – kleine Recheneinheit, PostgreSQL
17.6), Statistik seit 27.10.2026. Das erklärt die ≈ 2 s nach einer Pause und die Zeitüberschreitungen unter Last besser
als „Daten nicht im Speicher“ (Historie 29.12. – insoweit überholt). Dieselbe Bedingung steht in der `ort_id`-Abfrage
(`kommendeJeOrt` in `web/lib/spielstaetten-daten.ts`, Mittel 316 ms), in `reihen.ts`, der Wochenend-Abfrage, der Admin-Liste und `laeuft_noch_filter` (AE6).
Für die Rolle `anon` kommt die RLS-Regel „Events lesen“ (`abgelehnt = false or public.ist_admin()`) dazu; ob sie den
Zugriffsweg ändert, zeigt erst ein Plan als `anon` (AE1).

**Ziel:** Die Pool-Abfrage liest – auch auf dem Weg der Website (`anon`, RLS, `limit`/`offset`, `order by datum, id`) –
nur die kommenden und laufenden Events statt der ganzen Vergangenheit: **gelesene Zeilen höchstens die Zahl „kommend
ohne Obergrenze“ aus Schritt 0 plus 10 %** (Stand 01.01.: 5.163 → höchstens ≈ 5.700; heute 10.373). Der Pool selbst
(Treffer mit Obergrenze, 2.979) ist die Ergebnismenge, nicht die Lesegrenze: Der `datum`-Zweig des `BitmapOr` liest
auch Termine hinter dem 60-Tage-Fenster (BE3). Erste Seite von außen nach einer Pause unter 0,5 s, 15 gleichzeitige
Pools ohne Zeitüberschreitung. Kein Code-Eingriff in Stufe 1.

**Entscheidungen (Vorschlag):**
- **E27 Stufe 1 – ein Index, nur SQL** (`database/events_index_datum_bis_2027-01-01.sql`, führt der Auftraggeber aus):
  `events_datum_bis_idx` auf `(datum_bis) where datum_bis is not null`. Damit kann Postgres die ODER-Bedingung als
  `BitmapOr` aus `idx_events_datum` (`datum >= heute`) und diesem Index (`datum_bis >= heute`) lesen statt die ganze
  Vergangenheit. Der `datum`-Zweig liest dann alle künftigen Events auch hinter dem 60-Tage-Fenster, die Obergrenze
  wird danach gefiltert; die Sortiermenge ist deshalb größer als der Pool, aber weit unter 10.373 – die genaue Zahl
  liefert die Vorab-Zählung (Schritt 0, AE5). Danach `analyze public.events`, Kontrollblock mit „ok“-Zeilen (Index
  vorhanden und gültig, `pg_index.indisvalid`). Wiederholbar (`if not exists`).
  - Ohne `concurrently`: Die SQL-Datei besteht aus mehreren Anweisungen, die der Editor in einem Block ausführt; darin
    geht `create index concurrently` nicht (AE3). Der Aufbau sperrt Schreiben auf `events`, Lesen nicht; bei 35 MB
    geschätzt unter einer Sekunde (nicht gemessen). Die Sperre wartet auf offene Schreiber: ausführen, wenn kein
    Scraper-Lauf und keine andere schreibende SQL-Arbeit auf `events` läuft.
  - Kosten: ein kleiner Index (geschätzt unter 0,5 MB), Schreiben minimal langsamer.
- **Nicht in Stufe 1 (AE2):** Index auf `quelle_name`. Die langsamen Abfragen mit `quelle_name` (Mittel 1,0–1,3 s)
  sind nur am Anfang des Anweisungstexts bekannt; mehrere Leser nutzen `ilike` mit führendem Platzhalter, das ein
  B-Baum nicht trägt. Erst den vollständigen Text aus `pg_stat_statements` lesen, dann eigener Schritt.
- **E28 Stufe 2 – nur falls Stufe 1 auf dem Website-Weg nicht greift** (Plan als `anon` zeigt weiter den geordneten
  Scan über die Vergangenheit) **oder die Zeitgrenzen der Abnahme trotz neuem Index verfehlt** (BE5; Stufe 1 gilt bis
  dahin als nicht abgenommen): erzeugte Spalte `datum_ende = greatest(datum, datum_bis)` (PostgreSQL-`greatest`
  übergeht NULL, bei leerem `datum_bis` also `datum`) mit Index `(datum_ende, datum)` und im Code der Filter
  `datum_ende >= heute` statt des ODER. Die spätere Freigabe nennt alle heutigen ODER-Leser (Pool, `ort_id`-Abfrage,
  `reihen.ts`, Wochenende, Admin-Liste, `laeuft_noch_filter`) und die Spalten-Rückfallregel je Leser (AE6). Dort auch
  prüfen: RLS-Ausdruck `(select public.ist_admin())` statt `public.ist_admin()` (einmal je Abfrage statt je Zeile).
  Nicht Teil dieser Freigabe. **Ersetzt am 01.01.2027 durch Abschnitt 12 (Abfrage teilen, ohne neue Spalte).**
- **E29 Rückweg:** `drop index if exists public.events_datum_bis_idx` (im Kopf der SQL-Datei). Am Code ändert sich
  nichts.

**Schritte:**
0. **Vorab lesen** (Auftraggeber im Editor, nur lesen; AE5, AE7): Liste der Indizes auf `public.events` aus
   `pg_indexes`, Zahl der Pool-Treffer (mit Obergrenze) und der Zeilen mit `datum >= heute or datum_bis >= heute` ohne
   Obergrenze, Zahl der abgelehnten. Ergebnis in die Historie. Gibt es schon einen Index auf `datum_bis` unter anderem
   Namen, entfällt das Anlegen.
1. SQL-Datei schreiben (nach Freigabe des Plans). Sie enthält außerdem die Prüfabfrage aus Schritt 2 als Kommentar.
2. **Prüfskript auf dem Website-Weg** (AE1, BE1, BE2): eigene, nur lesende Datei
   `database/events_index_pruefung_2027-01-01.sql`, vor und nach dem Anlegen je einmal im Editor ausgeführt. Weil der
   Editor nur das Ergebnis der letzten Anweisung zeigt und `set local role` eine Transaktion braucht, läuft alles in
   einem `do`-Block: Rolle per `set_config('role', 'anon', true)` wechseln, als erste Ausgabezeile `current_user` und
   `public.ist_admin()` festhalten (muss „anon“ / „false“ sein, sonst zählt der Lauf nicht), dann die Pläne per
   `for zeile in execute 'explain …'` an eine Textvariable anhängen (die Kontrollzeile ist deren erste Zeile, jede
   Planzeile wird mit Zeilenumbruch angehängt, DE1), am Ende `reset role` und den Text mit
   `set_config('a4.plan', text, false)` ablegen; die letzte Anweisung liest ihn mit
   `select unnest(string_to_array(current_setting('a4.plan'), E'\n')) as zeile`. **Keine Temp-Tabelle** (CE1): so
   braucht weder `anon` ein Schreibrecht noch `postgres` nach `reset role` ein Leserecht; die eigene Einstellung
   `a4.plan` gilt nur für die Verbindung und ändert nichts an der Datenbank. Inhalt: (a) `explain (analyze, buffers)` der Pool-Seite mit festen Daten, gleiche Spalten, Filter
   (`abgelehnt = false`, ODER, Obergrenze), Reihen-Join, `order by datum, id`, `limit 1000` mit `offset 0` und
   `offset 2000`; (b) `explain (generic_plan)` derselben Abfrage in der Form, die PostgREST vorbereitet:
   `$1::date` heute, `$2::date` Obergrenze, `$3` `limit`, `$4` `offset`; (c) `explain (analyze, buffers)` von
   `kommendeJeOrt` (`select ort_id … where abgelehnt = false and ort_id is not null and (datum >= heute or datum_bis >=
   heute) order by id limit 1000`, BE4). Die Datei ändert nichts (nur `explain` und eine Einstellung der Verbindung).
3. Messung von außen wie am 29.12. (Lese-Schlüssel, exakt die Website-Abfrage): kalt nach ≥ 20 min Pause, warm,
   15 Pools gleichzeitig; alle Seiten; dazu `kommendeJeOrt` mit denselben Filtern wie im Code.
4. Nach einigen Tagen Diagnose (A3-Zählung je Start) mit den Tagen vor dem Index vergleichen.

**Abnahme (AE4):**
- Prüfskript: erste Zeile „anon“ / „false“; Plan (a) für `offset 0` und `offset 2000` und der generische Plan (b)
  nutzen `events_datum_bis_idx` (`BitmapOr`/`Bitmap Index Scan`); gelesene Zeilen in (a) höchstens Zahl „kommend ohne
  Obergrenze“ aus Schritt 0 plus 10 % (Stand 01.01.: ≈ 5.700), statt heute 10.373 gelesen / 9.370 verworfen. Für (c)
  `kommendeJeOrt` zählt nicht der Indexname (der Planer darf z. B. `idx_events_ort_id` wählen, CE3), sondern: kein
  Scan über die Vergangenheit, gelesene Zeilen höchstens dieselbe Grenze, Ausführung < 300 ms. Bleibt der geordnete Scan über die Vergangenheit, gilt Stufe 1
  als **nicht wirksam**, auch wenn der Index existiert und die Zeit warm gut aussieht → E28.
- Ausführung Seite 1 als `anon` im Editor < 300 ms.
- Von außen: erste Seite nach Pause < 0,5 s, ganzer Pool < 1,5 s; 15 gleichzeitige Pools ohne Fehler, keiner über 3 s;
  `kommendeJeOrt` kalt < 0,5 s.
- Diagnose: Zahl der „Zeitüberschreitung bei Seite“ und „Events konnten nicht geladen“ je Tag deutlich unter der Zeit
  vor dem Index (A3 fängt einzelne weiter ab; null wird nicht verlangt).

## 12. Etappe A4 Stufe 2 – Pool-Abfrage teilen (Entwurf 01.01.2027, überarbeitet nach Cursor AG1–AG10, AH1–AH6, AI1, Cursor „baubar: ja“, freigegeben 01.01.2027, Prüfskript mit Echt-Test bestanden 01.01., live seit 01.01. 15:07)

**Anlass:** Stufe 1 (Abschnitt 11) ist nicht abgenommen (Historie 01.01.2027 „Index angelegt, Prüfskript nachher“):
`events_datum_bis_idx` steht, aber für die erste Seite (`limit 1000 offset 0`) und im generischen Plan wählt der Planer
weiter den geordneten Scan über `idx_events_datum` mit nur `datum <= bis` im Index und liest 10.373 Zeilen für 1.003.
Er nimmt an, die Treffer seien gleichmäßig über `datum` verteilt; sie liegen alle am Ende. Solange die Bedingung
„`datum >= heute` **oder** `datum_bis >= heute`“ lautet, hat der Datumsindex keine untere Grenze. Nur die Seite mit
`offset 2000` nutzt den neuen Index (`BitmapOr`, 2.988 gelesen, 56 ms).

**Ziel:** Jede Seite der Pool-Abfrage und von `kommendeJeOrt` liest – auf dem Website-Weg (`anon`, RLS, vorbereitete
Anweisung) – keine vergangenen Events mehr, sondern nur Zeilen in der Größenordnung ihres Teils; der Pool liefert bei
unverändertem Bestand genau dieselben Events in derselben Reihenfolge wie heute.

**Begriffe:** *Gelesene Zeilen* eines Plans = am Zugriffsknoten auf `events` ausgegebene Zeilen plus „Rows Removed by
Filter“ plus „Rows Removed by Index Recheck“ (wie Abschnitt 11). Zählungen für die Abnahme liefert das Prüfskript selbst
als `anon` (also ohne abgelehnte): *Z_L* = Zeilen in Teil L, *Z_bis* = Zeilen mit `datum_bis >= heute`, *Z_K* = Zeilen in
Teil K, *Z_ab* = Zeilen mit `datum >= heute` ohne Obergrenze. Stand 01.01.2027 (Cursor): Z_L = 58, Z_bis = 98,
Z_L + Z_K = 2.979; der Bitmap-Scan des neuen Index lieferte 85 Zeilen (AG8). Dieselben Zählungen **einschließlich
der abgelehnten** (*Z_bis\**, *Z_K\**, *Z_ab\**) zählt das Skript als Eigentümer vor dem Rollenwechsel: Ein Index liest
auch die abgelehnten Zeilen seines Bereichs, die erst der Filter verwirft (01.01.: 532 im K-Fenster). Die Zeilengrenzen
der Abnahme beziehen sich auf diese Zählungen (E36).

**Entscheidungen:**
- **E30 Teilen statt neuer Spalte** (ersetzt E28): Die ODER-Bedingung zerfällt in zwei disjunkte Teile, die zusammen
  genau die heutige Menge sind:
  - **Teil L „laufend“:** `abgelehnt = false and datum < heute and datum_bis >= heute` (Z_L, über
    `events_datum_bis_idx`, der alle Zeilen mit `datum_bis >= heute` einschließlich der abgelehnten liefert, also
    Z_bis\*; die mit `datum >= heute` und die abgelehnten verwirft der Filter; Zeilengrenze Z_bis\* + 10 %, AK3);
  - **Teil K „kommend“:** `abgelehnt = false and datum >= heute and datum <= bis` (Z_K, Bereich im Datumsindex mit
    unterer und oberer Grenze).
  Beweis der Gleichheit: Die heutige Bedingung ist `(datum >= h or datum_bis >= h) and datum <= bis`. Für `datum >= h`
  ist das Teil K; für `datum < h` bleibt `datum_bis >= h` (und `datum <= bis` gilt dann immer, weil `bis >= h`) – das
  ist Teil L. `datum` ist `not null`; `datum_bis is null` fällt in L heraus wie heute im ODER. Beide Teile werden nach
  `datum, id` sortiert; weil jedes Event in L `datum < h` und jedes in K `datum >= h` hat, ist „L, dann K“ genau die
  heutige Reihenfolge `datum, id`. Beide Teile nehmen dieselben Werte `heute` und `bis` wie heute `ausSupabaseLaden`
  (`poolGrenzen`, also auch die spätere Obergrenze des Magazin-Pools). Kein Schema-Eingriff; `events_datum_bis_idx`
  bleibt (Teil L braucht ihn). Die Gleichheit gilt wie beim heutigen Blättern für einen Bestand, der sich während des
  Ladens nicht ändert; schreibt der Scraper zwischen zwei Anfragen, kann – wie heute zwischen zwei Seiten – eine Zeile
  fehlen oder doppelt kommen. `heute` ist für alle Anfragen eines Aufrufs derselbe Wert, die Naht zwischen L und K
  wandert also nicht (AG9). Kein zusätzlicher Schlüssel über beide Teile.
- **E31 Umsetzung im Pool** (`ausSupabaseLaden` in `web/lib/daten.ts`, nur der Zweig ohne `fern`; Event-Pool und
  Magazin-Pool): erst Teil L seitenweise (in der Regel eine Seite), dann Teil K seitenweise, Ergebnis aneinandergehängt.
  **Der Versatz (`range`) beginnt in jedem Teil bei 0** und wächst je Teil um 1.000; nur die Seitennummer in den
  Log-Zeilen zählt über beide Teile fort (AG1). Gemeinsam für beide Teile: dieselbe Spaltenwahl samt Rückfallregel
  (`variante` bleibt über die Teile erhalten), ein gemeinsames Budget für den zweiten Versuch (E22: höchstens einer je
  Pool-Aufruf), **höchstens 21 Seiten je Aufruf** über beide Teile (heute 20; die Teilung braucht höchstens eine
  Seite mehr, AG10). Spalten-Rückfall und zweiter Versuch holen dieselbe Seite erneut und zählen wie heute nicht als
  weitere Seite (AH5). Die Log-Zeilen bleiben im Wortlaut, den `diagnose.yml` zählt („`<Name>`: Zeitüberschreitung
  bei Seite n“, „zweiter Versuch erfolgreich“). Der Fernpool (`fern = true`) hat schon eine untere Grenze
  (`datum >= heute`) und bleibt unverändert. Ein Request mehr je Pool (L), dafür liest keine Seite mehr die
  Vergangenheit.
- **E32 `kommendeJeOrt`** (`web/lib/spielstaetten-daten.ts`, zweitteuerste Abfrage, Mittel 316 ms, Spitze 2,86 s):
  gleich geteilt – L′ `abgelehnt = false and ort_id is not null and datum < heute and datum_bis >= heute`, K′
  `abgelehnt = false and ort_id is not null and datum >= heute` (ohne Obergrenze wie heute, AG6) –, Sortierung beider
  Teile `datum, id` statt `id` (die Funktion zählt nur je Ort, die Reihenfolge dient allein dem stabilen Blättern).
  Versatz je Teil ab 0, höchstens 50 Seiten über L′ und K′ zusammen, Seitengröße 1.000 wie heute (AG7).
  Fehlerbehandlung wie heute (ein Fehler → leere Zählung, kurzer Cache).
- **E33 Nicht geändert:** `reihen.ts` (filtert auf `reihe_id`, eigener Index), `programmLaden` (`ort_id in (…)`),
  `vergangeneWochenendEvents` (Freitag als Grenze, 10 min Cache, wenige Aufrufe), Admin-Listen
  (`api/admin/events`, `meldungen`, `orte/[id]` – selten, Rolle mit 8 s) und die Python-Hilfe `laeuft_noch_filter`
  (`scraper/utils/laufzeit.py`, baut das ODER für den Scraper; Rolle `service_role` ohne Zeitgrenze). Sie tauchen in der
  Statistik nicht als Last auf; ein späterer Schritt kann sie nachziehen. Die Policy bleibt wie sie ist
  (`ist_admin()` nicht als `(select …)`): Nach der Teilung liest jede Abfrage nur noch ihre Treffer, ein Aufruf je
  gelesener Zeile wäre also höchstens ein Aufruf je Treffer; ob das spürbar ist, zeigt die Zeit im Prüfskript und die
  Messung von außen (AG8). Erst wenn dort Zeit fehlt, kommt die Policy in einen eigenen Schritt.
- **E34 Schalter:** `POOL_GETEILT = true` in `web/lib/daten.ts` (wie `POOL_ZWEITER_VERSUCH`); aus → heutige
  ODER-Abfrage in Pool und `kommendeJeOrt`. Rückweg: Schalter aus + Deploy, oder Commit zurücknehmen.
- **E35 Prüfung vor dem Bau:** Die Pläne der Teile lassen sich prüfen, bevor Code entsteht. Eigenes, nur lesendes
  Prüfskript `database/pool_teilung_pruefung_2027-01-01.sql` nach dem Muster von Abschnitt 11 Schritt 2 (`do`-Block als
  `anon`, Ausgabe über eine Einstellung der Verbindung). Erste Zeile: Rolle, `ist_admin()`, `plan_cache_mode`, heute,
  bis, die Zählungen Z_L, Z_bis, Z_K, Z_ab (als `anon` gezählt), Rolle der Sternzählungen und Eigentümer von
  `public.events`, die Sternzahlen Z_bis\*, Z_K\*, Z_ab\* und die Grenzen +10 % (AL2). Jede Abfrage mit denselben Spalten, dem Reihen-Join (nur Pool),
  `abgelehnt = false` und `order by datum, id` wie die Website:
  - (a) Teil L fest: `datum < heute and datum_bis >= heute`, `limit 1000 offset 0`;
  - (b) Teil K fest: `datum >= heute and datum <= bis`, `offset 0` und `offset 2000`;
  - (c) generisch (AG2): L mit `datum < $1::date and datum_bis >= $1::date … limit $2 offset $3`; K mit
    `datum >= $1::date and datum <= $2::date … limit $3 offset $4`;
  - (d) L′ und K′ (`select ort_id`, `ort_id is not null`) je fest (`offset 0`) und generisch (L′ `datum < $1::date
    and datum_bis >= $1::date … limit $2 offset $3`; K′ `datum >= $1::date … limit $2 offset $3`) (AG4, AH6).
  Annäherung an PostgREST (AH4): PostgREST bereitet jeden Filterwert als eigenen Parameter vor (auch `abgelehnt`
  aus `.eq`, beide Datumswerte von L getrennt); das Skript nimmt wie in Stufe 1 ein `$n` je Datumswert, `abgelehnt =
  false` und `ort_id is not null` als Text, `limit`/`offset` als Parameter. Diese Form hat in Stufe 1 den Weg der
  Website gezeigt (gleicher Plan wie der feste Lauf mit `offset 0`).
  Jede feste Abfrage läuft zweimal hintereinander; gewertet wird der zweite Lauf (AG5), der erste steht zur Info
  daneben. Erst wenn die Pläne die Abnahme erfüllen, wird gebaut; ändert sich dabei nichts am Plan, ohne weitere
  Plan-Runde.
- **E36 Echt-Test mit vorbereiteter Anweisung** (nach dem ersten Lauf des Prüfskripts, Historie 01.01.): Der generische
  Plan von L und L′ liest die Vergangenheit; ob die Website ihn je bekommt, entscheidet PostgreSQL bei einer
  vorbereiteten Anweisung selbst (bei `plan_cache_mode = auto` die ersten fünf Ausführungen mit festem Plan, danach
  der generische nur, wenn er nicht teurer geschätzt ist). Das Prüfskript prüft das deshalb direkt: (e) als `anon`
  je `prepare` für L, L′ und K (ein Parameter je Filterwert wie PostgREST: L `($1 date, $2 date, $3 bigint, $4 bigint)`
  für `datum < $1`, `datum_bis >= $2`, `limit`, `offset`), sechsmal `execute`, dann `explain (analyze, buffers)
  execute` – das ist der Plan, den eine wiederholt genutzte Verbindung wirklich ausführt (stehen `$n` im Plan, ist es
  der generische, stehen Daten darin, der feste). Zur Info dasselbe für die heutige ODER-Abfrage der Website (zeigt,
  ob sie live im generischen Plan läuft). Am Ende `deallocate`; vor dem `prepare` wird eine gleichnamige Anweisung aus
  einem früheren Lauf derselben Verbindung entfernt. In der Kontrollzeile steht `plan_cache_mode`. Die generischen
  Pläne (c)/(d) bleiben zur Info; **entscheidend für L und L′ ist (e)**. Zeigt (e) für L oder L′ einen Zugriff auf die
  Vergangenheit, wird nicht gebaut; Vorschlag dann: Teil L ohne `datum < heute` in der Datenbank (`datum_bis >=
  heute`), die Events ab heute wirft der Code heraus (sie kommen in K).

**Schritte:**
1. Prüfskript schreiben, Cursor prüft es, Auftraggeber führt es aus (kein Scraper-Lauf), Ergebnis in die Historie.
2. Erfüllen die Pläne die Abnahme: Code nach E31, E32, E34. Tests (vitest, gespielter Client): Reihenfolge und Menge
   gleich der heutigen Abfrage an einem Beispielbestand mit laufenden, kommenden, abgelehnten und späten Events sowie
   `datum_bis` leer; **mehr als 1.000 kommende Zeilen, und die erste K-Seite hat Versatz 0** (AG1); L leer; L über
   mehrere Seiten; K über mehrere Seiten; Spalten-Rückfall in L und in K; Budget des zweiten Versuchs über beide Teile
   (höchstens einer); Log-Wortlaut und fortlaufende Seitennummer; Obergrenze 21 Seiten (Rückfall und zweiter Versuch zählen nicht, AI1); Fernpool unverändert;
   Schalter aus → ODER-Abfrage; `kommendeJeOrt` mit beiden Teilen, Versatz je Teil ab 0, gleiche Zählung und
   Fehlerfall. Dazu `tsc`, `lint`, Build mit Live-Daten.
3. Cursor-Code-Prüfung, dann Push nach Freigabe des Auftraggebers (Deploy; Plan E1 gilt nicht, es ändert sich kein
   Seitentitel).
4. Nach dem Deploy: Messung von außen (kalt nach ≥ 20 min, warm, 15 gleichzeitig); nach einigen Tagen Diagnose und
   `pg_stat_statements` (neue Abfragetexte bekommen eigene Einträge).

**Abnahme:**
- Prüfskript: erste Zeile „anon“ / „false“ mit den Zählungen und `plan_cache_mode`; in derselben Zeile die Rolle der
  Sternzählungen und der Eigentümer von `public.events` (AL1) – beide müssen gleich sein (im Editor `postgres`), sonst zählen die
  Sternzahlen nicht (AK2). Für alle **festen** Pläne und
  den **Echt-Test (e)** gilt (die generischen Pläne (c)/(d) nur zur Info, E36):
  **kein Zugriff auf `events`, der Zeilen mit `datum < heute` außerhalb von Z_bis liest** – also kein `Seq Scan`, kein
  Index- oder Bitmap-Scan auf `idx_events_datum` ohne untere Grenze, kein Scan über `events_pkey` mit Filter (AG3,
  AG4). Dazu je Teil:
  - L und L′: Zugriff über `events_datum_bis_idx`.
  - K: Zugriff über `idx_events_datum` (geordnet oder als Bitmap) mit **beiden** Grenzen im `Index Cond`/`Recheck
    Cond`.
  - K′: untere Grenze `datum >= heute`/`$1` im Zugriff (eine Obergrenze gibt es nicht, AG4).
  **Zeilengrenzen für den zweiten Lauf der festen Abfragen und für den Echt-Test (e)**; die generischen Pläne (c)/(d)
  haben keine Ist-Zeilen und bleiben zur Info (AH1, AK1):
  - L und L′: gelesene Zeilen ≤ Z_bis\* + 10 % (AG5, E36).
  - K (`offset 0` und `offset 2000`): gelesene Zeilen ≤ Z_K\* + 10 % (AH2: erlaubt den geordneten Scan, der den letzten
    Tag der Seite nachliest, ebenso den Bitmap-Scan, der alle Treffer von K liest und danach sortiert).
  - K′: gelesene Zeilen ≤ Z_ab\* + 10 %.
  - Echt-Test (e): dieselben Regeln für L, L′ und K (erste Seite).
  Der Bau hängt **allein** an diesen Zugriffs- und Zeilenregeln. Verfehlt ein Plan eine davon, wird nicht gebaut;
  Ergebnis in die Historie und neuer Vorschlag. Zeiten des zweiten Laufs stehen nur zur Info (erwartet L/L′ < 20 ms,
  K/K′ je Seite < 100 ms); über 300 ms wird als Befund in die Historie geschrieben, ohne den Bau aufzuhalten (AH3). Die
  Zeitprüfung für den Betrieb ist die Messung von außen nach dem Deploy.
- Tests: geteilter und alter Weg liefern am Beispielbestand dieselbe Liste in derselben Reihenfolge.
- Von außen (die Zeitprüfung für den Betrieb): erste Seite nach Pause < 0,5 s, ganzer Pool < 1,5 s, 15 gleichzeitige
  Pools ohne Fehler, keiner über 3 s; `kommendeJeOrt` kalt < 0,5 s.
- Diagnose nach einigen Tagen: „Zeitüberschreitung bei Seite“ und „Events konnten nicht geladen“ je Start deutlich unter
  den Tagen vor dem Deploy (29.12.: 39 / 0 erfolgreiche Wiederholungen).

## Anhang A – Prüfauftrag für Cursor (Plan, Runde 1)

Ergebnis: `docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md` (P1–P13, „umsetzungsreif: nein“), eingearbeitet
in Runde 2 (Historie).

## Anhang B – Nachprüfung für Cursor (Plan, Runde 2)

Ergebnis: `docs/cursor-nachpruefung-crawl-geschwindigkeit-plan-2026-12-21.md` (N1–N10, „umsetzungsreif: nein“),
eingearbeitet in Runde 3 (Historie). Prompt:

```
Du prüfst die überarbeitete Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js
16.4.6 mit cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md,
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen ersten Bericht
docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md. Nutze die Next-Doku unter web/node_modules/next/dist/docs/.

Prüfe:
1. Sind P1–P13 aus deinem ersten Bericht vollständig und richtig eingearbeitet? Nenne je Befund „erledigt“ oder was fehlt.
2. E2: Ist ensureStatic = 'navigation' der richtige Weg für eine vollständige erste Antwort? Was bedeutet das für
   generateMetadata, proxy.ts und für Teile, die heute connection() oder searchParams nutzen? Ist der Ersatz-Satz für
   generateStaticParams bei nicht erreichbarer Datenbank sinnvoll?
3. E4: Übernimmt der gespeicherte Seiteneintrag bei ISR wirklich das cacheLife einer äußeren "use cache"-Grenze
   (stale 300, revalidate 600, expire 14 Tage)? Gibt es einen besseren Weg? Ist der erwartete Antwort-Kopf richtig?
4. E5: Hängen innere cacheTag-Tags am Seiteneintrag? Ist die Umstellung der Admin-Routen auf 'max' für die Sammel-Tags
   plus { expire: 0 } für den eigenen Tag richtig und vollständig (alle Admin-Routen unter web/app/api/admin)?
5. E3: Öffnungszeiten und ?saal= in den Browser – vollständig? Gibt es weitere connection()/searchParams/cookies/
   headers in den Routen der Gruppen 1–4 (inkl. Layouts und generateMetadata)?
6. E10/E11: Stimmt die Aussage zum Kaltstart nach jedem Deploy (deploy.yml, web/deploy/website.sh, Plan
   docs/plan-deploy-ohne-luecke-2026-12-12.md)? Ist das nächtliche Vorwärmen per Workflow + SSH sicher (Last, Abbruch,
   Sperrdatei, Schalter, nginx-Kopf, SSH-Jail mit web/deploy/jail-shim.cjs)? Ist nachts statt nach jedem Deploy richtig?
7. Fehlen Schritte, Tests oder Abnahmepunkte? Ist der Spike (Schritt 2) so beschrieben, dass sein Ergebnis eindeutig ist?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(N1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang C – Nachprüfung für Cursor (Plan, Runde 3)

```
Du prüfst die dritte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6 mit
cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md,
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deine Berichte docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md
und docs/cursor-nachpruefung-crawl-geschwindigkeit-plan-2026-12-21.md. Nutze die Next-Doku unter
web/node_modules/next/dist/docs/ und den Quelltext unter web/node_modules/next/dist/server/.

Prüfe:
1. Sind N1–N10 vollständig und richtig eingearbeitet? Je Befund „erledigt“ oder was fehlt.
2. E4: Stimmt die Lesart des Quelltexts (use-cache/use-cache-wrapper.js, propagateCacheLifeAndTagsToRevalidateStore,
   explicitRevalidate/explicitExpire): Bekommt der ISR-Seiteneintrag das Minimum der direkt unter der Seite gemeldeten
   Werte, und meldet eine äußere Grenze mit ausdrücklichem cacheLife ihre eigenen Werte? Wo im Quelltext werden
   revalidate/expire des Seiteneintrags aus dem Prerender übernommen (app-render, Antwort-Kopf)? Ist der erwartete Kopf
   s-maxage=600, stale-while-revalidate=1209000 richtig?
3. E4 „Fehler → werfen“: Behält Next bei einer gescheiterten Erneuerung im Hintergrund den vorhandenen Seiteneintrag?
   Was passiert beim ersten Abruf einer noch nie erzeugten Adresse, wenn die Funktion wirft?
4. E5: Reicht eventEinzelnLaden mit eigenem Tag plus { expire: 0 } auf Daten- und Seiten-Tag, damit die geänderte Seite
   beim nächsten Abruf neu ist, obwohl der Seiteneintrag auch den mit 'max' markierten Sammel-Tag trägt? Ist die Liste
   der sieben Admin-Routen vollständig? Ist die Aussage „andere Seiten spätestens nach etwa 10 Minuten“ richtig?
5. E3: Saal-Knöpfe ohne Adressänderung, Öffnungszeiten im Browser, InDerNaehe – vollständig?
6. E11: Zwei Zeitpläne + Zeitfenster + Tagesmarke für 02:30 Uhr ganzjährig – korrekt, auch bei verspäteten Läufen und
   bei der Zeitumstellung? Sperre, Abbruch, Jail-Prüfung ausreichend?
7. Ist der Spike (Schritt 2) eindeutig und lokal ohne Schreibzugriff auf die Live-Datenbank durchführbar?
8. Fehlen Schritte, Tests oder Abnahmepunkte?

Schreibe das Ergebnis nach docs/cursor-nachpruefung3-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(R1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang D – Nachprüfung für Cursor (Plan, Runde 4)

Runde 3: Prompt wie Anhang C, Ergebnis `docs/cursor-nachpruefung3-crawl-geschwindigkeit-plan-2026-12-21.md` (R1–R9,
„umsetzungsreif: nein“), eingearbeitet in Runde 4.

```
Du prüfst die vierte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6 mit
cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md,
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen letzten Bericht
docs/cursor-nachpruefung3-crawl-geschwindigkeit-plan-2026-12-21.md. Nutze die Next-Doku unter
web/node_modules/next/dist/docs/ und den Quelltext unter web/node_modules/next/dist/server/.

Prüfe:
1. Sind R1–R9 vollständig und richtig eingearbeitet? Je Befund „erledigt“ oder was fehlt.
2. E4 Rahmen: Reicht eine äußere Funktion rahmenDaten() mit cacheLife("seite") im Root-Layout, damit der Seiteneintrag
   expire 14 Tage bekommt? Gibt es weitere direkte "use cache"-Grenzen unter den Seiten der Gruppen 1–4 (Layouts,
   Bausteine aus app/layout.tsx wie konto, push, app-bruecke, generateMetadata, generateViewport), die ein kleineres
   expire melden? Ist „rahmenDaten wirft nicht“ mit 'navigation' vereinbar?
3. E5: Stimmt die Tabelle der Einzel-Lader (Fundstellen in web/lib, web/app)? Fehlen Detailrouten? Stimmt die Tabelle
   der ID-Herkunft je Admin-Route gegen den Code unter web/app/api/admin? Ist die Grenze „mehr als 200 IDs →
   Sammel-Tag mit { expire: 0 }“ sinnvoll?
4. E4/E5 Fehler: Unterscheiden die geplanten Einzel-Lader „nicht gefunden“ und „nicht ladbar“ so, dass nie ein
   gespeicherter 404 durch einen Datenbankfehler entsteht?
5. Ist der Spike (Schritt 2) mit Punkt 9 eindeutig und lokal sicher?
6. Fehlen Schritte, Tests oder Abnahmepunkte?

Schreibe das Ergebnis nach docs/cursor-nachpruefung4-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(S1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang E – Nachprüfung für Cursor (Plan, Runde 5)

Runde 4: Prompt Anhang D, Ergebnis `docs/cursor-nachpruefung4-crawl-geschwindigkeit-plan-2026-12-21.md` (S1–S6,
„umsetzungsreif: nein“), eingearbeitet in Runde 5.

```
Du prüfst die fünfte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6 mit
cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md,
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen letzten Bericht
docs/cursor-nachpruefung4-crawl-geschwindigkeit-plan-2026-12-21.md. Nutze die Next-Doku unter
web/node_modules/next/dist/docs/ und den Quelltext unter web/node_modules/next/dist/server/.

Prüfe:
1. Sind S1–S6 vollständig und richtig eingearbeitet? Je Befund „erledigt“ oder was fehlt.
2. E4 neuer Schnitt: Ist „ganze Seite in einer gespeicherten Komponente mit "use cache" + cacheLife("seite")“ mit
   Next 16.4.6, cacheComponents, ensureStatic = 'navigation' und generateStaticParams umsetzbar (Props, Suspense und
   Client-Komponenten innerhalb, notFound() innerhalb einer "use cache"-Komponente, Tags, die erst nach dem Laden
   gesetzt werden)? Melden dann nur noch diese Komponente, …MetaDaten und rahmenDaten() an den Seiten-Render?
3. E4 zu S2: Stimmt die Begründung, dass der kurze Fehler-Takt von guideZahlenLaden innerhalb von rahmenDaten() den
   Seiten-Render nicht erreicht (use-cache-wrapper.js ab Z. 1741, case 'prerender' gegen case 'cache')?
4. E4 Nebenblöcke: Ist die Entscheidung „Nebenblock bei Fehler leer, Hauptdatensatz wirft“ vertretbar und vollständig
   (welche Lader sind Hauptdatensatz je Route der Gruppen 1–4)?
5. E5: Stimmt die korrigierte Tabelle der Admin-Aktionen und ID-Quellen gegen web/app/api/admin und
   database/admin_vorschlaege_orte_2026-11-23.sql? Ist „keine Obergrenze, Sammel-Tag nur ohne ermittelbare IDs“ richtig?
6. Fehlen Schritte, Tests oder Abnahmepunkte?

Schreibe das Ergebnis nach docs/cursor-nachpruefung5-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(T1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang F – Nachprüfung für Cursor (Plan, Runde 6)

Runde 5: Prompt Anhang E, Ergebnis `docs/cursor-nachpruefung5-crawl-geschwindigkeit-plan-2026-12-21.md` (T1–T6,
„umsetzungsreif: nein“), eingearbeitet in Runde 6.

```
Du prüfst die sechste Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6 mit
cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md,
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen letzten Bericht
docs/cursor-nachpruefung5-crawl-geschwindigkeit-plan-2026-12-21.md. Nutze die Next-Doku unter
web/node_modules/next/dist/docs/ und den Quelltext unter web/node_modules/next/dist/server/.

Prüfe:
1. Sind T1–T6 vollständig und richtig eingearbeitet? Je Befund „erledigt“ oder was fehlt.
2. E4 Tag-Regel: Ist die Liste der Tags, die mit { expire: 0 } verworfen werden dürfen, vollständig und richtig? Trägt
   nach dem Umbau (magazinVerweiseLaden mit eigenem Tag) irgendeine Seite der Gruppen 1–4 noch einen Tag, den irgendein
   Code unter web/app mit { expire: 0 } verwirft? Suche alle revalidateTag/updateTag/revalidatePath-Aufrufe.
3. E4 Hauptdatensätze: Stimmt die Tabelle je Route gegen den Code? Fehlen Lader, deren Fehler eine falsche Seite
   speichern würde?
4. E5: Ist die Admin-Tabelle mit bisher, bild_fokus und „nur annehmen“ jetzt vollständig?
5. E13: Ist die Routenliste vollständig und baubar mit 'navigation' (searchParams, connection(), cookies, headers in
   Seite, generateMetadata und Layouts)?
6. Fehlen Schritte, Tests oder Abnahmepunkte?

Schreibe das Ergebnis nach docs/cursor-nachpruefung6-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(U1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang G – Nachprüfung für Cursor (Plan, Runde 7)

Runde 6: Prompt Anhang F, Ergebnis `docs/cursor-nachpruefung6-crawl-geschwindigkeit-plan-2026-12-21.md` (U1–U5,
„umsetzungsreif: nein“, keine hohen Befunde), eingearbeitet in Runde 7.

```
Du prüfst die siebte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6 mit
cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md,
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen letzten Bericht
docs/cursor-nachpruefung6-crawl-geschwindigkeit-plan-2026-12-21.md.

Prüfe:
1. Sind U1–U5 vollständig und richtig eingearbeitet? Je Befund „erledigt“ oder was fehlt.
2. Gibt es durch die Änderungen der Runde 7 (Pool-Regel, sammelTagNotfall, Tabellen) neue Widersprüche im Plan?
3. Bleiben Befunde hoch oder mittel aus allen bisherigen Runden offen?

Schreibe das Ergebnis nach docs/cursor-nachpruefung7-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(V1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang H – Gesamtprüfung für Cursor (Plan, Runde 10)

Runde 7: Prompt Anhang G, Ergebnis `docs/cursor-nachpruefung7-crawl-geschwindigkeit-plan-2026-12-21.md`
(„umsetzungsreif: ja“, V1/V2 niedrig). Danach kamen ein Cursor-Gesamturteil im Chat (22.12., „baubar, nicht
bulletproof“) und zwei eigene Gesamtprüfungen hinzu. Änderungen seit Runde 7 im Überblick:

| Runde | Befund (Herkunft) | Lösung im Plan | Fundstelle |
|---|---|---|---|
| 8 | V1: Pool auf der Event-Seite speist mehr als die Nachbarn (Cursor) | Pool ist Hauptdatensatz für alle daraus gespeisten Blöcke und für `eventMetaDaten`; nicht ladbar → werfen | E4 Pool-Regel, Tabelle |
| 8 | V2: `sammelTagNotfall()` ohne Tag/Grund, Rahmen-Absatz ohne Ausnahme (Cursor) | `sammelTagNotfall(tag, grund)` mit Tag je Route; Rahmen-Absatz nennt die Notfall-Ausnahme | E4, E5 |
| 8 | „Ähnliche Events“ als Nebenblock widersprach V1 (eigene Prüfung) | Event-Zeile der Tabelle angeglichen | E4 Tabelle |
| 8 | Magazin-Lader auf weiteren Seiten der Gruppen 1–4? (eigene Prüfung) | geprüft: nur die Event-Seite; `ErwaehntImMagazin` ruft nur `beitraegeLaden()` | E4 Magazin-Verweise |
| 8 | Liste der `{ expire: 0 }`-Tags vollständig? (eigene Prüfung) | alle `cacheTag`/`revalidateTag` im Code aufgelistet, Liste vollständig | E4, Historie |
| 8 | Lokaler Build ohne Schlüssel (eigene Prüfung) | scheitert künftig; nur `deploy.yml` baut, mit Schlüsseln | E4 Fehler beim Laden |
| 8 | Abnahme ohne Magazin-Korrektur und Testliste (eigene Prüfung) | ergänzt; Risiko „spätere Verletzung der Tag-Regel“ | 7, 8 |
| 9 | Fernpool liefert bei Fehler leere Liste mit `quelle: "supabase"` + `fehler` (Cursor-Gesamturteil, im Code bestätigt) | Pool gilt als nicht ladbar bei `quelle !== "supabase"` **oder** `fehler`; Fernpool auf fernen Event-Seiten wirft | E4 Pool-Regel, Tabelle |
| 9 | Spike ohne ferne Event-Seite (Cursor-Gesamturteil) | Spike Punkte 2 und 9 b mit ferner Event-Seite | Schritt 2 |
| 9 | Sitemap-Gruppen ≠ E13-Gruppen, `ausblick` drohte zu fehlen (Cursor-Gesamturteil, im Code bestätigt) | Vorwärmen liest alle Teil-Sitemaps außer `magazin`, ruft nur Adressen umgestellter Routen ab (feste Musterliste, Trockenlauf-Test); `events` + `ausblick` = Gruppe 1 | E11 Ablauf |
| 9 | Guide-Übersichten und Magazin-Details nicht benannt (Cursor-Gesamturteil) | bewusst außerhalb, Folgeplan nach Erfolgsmessung | E13 |
| 9 | Kurzer Fehler-Takt innerer Lader nur gefolgert (Cursor-Gesamturteil) | Spike Punkt 10 misst ihn | Schritt 2 |
| 10 | Kein Vergleichstest für den Event-Einzel-Lader (eigene Prüfung) | `eventEinzelnLaden` = heutige Einzelabfrage aus `eventLaden` (`abgelehnt = false`, Slug/UUID); Vergleichstest mit 5 Fällen | E5 |
| 10 | Was speichert Next nach `notFound()` in der gespeicherten Komponente? Wiederhergestelltes Event darf nicht 14 Tage 404 sein (eigene Prüfung) | Spike Punkt 11 misst; ohne ID-Tag → zusätzlicher Slug-Tag, den die Admin-Routen beim Wiederherstellen verwerfen | Schritt 2 |
| 10 | Startmengen verlängern den Server-Build (eigene Prüfung) | Spike Punkt 12 misst die Build-Dauer; > 2 min länger → Startmenge verkleinern | Schritt 2 |
| 10 | Abgelaufene Events: Folge der 14 Tage nicht ausgeschrieben (eigene Prüfung) | ein Abruf verspätet (wie F5 a), nicht mehr in Sitemap/Vorwärmen | E3 |
| 10 | Bremst die Guide-Bremse (`lib/bremse.ts`, 120/min) das Vorwärmen? (eigene Prüfung) | nein, ≈ 40/min | E11 |
| 10 | Erreicht Spike Punkt 9 b bei Datenbankfehler die Seite? (eigene Prüfung) | ja, der Proxy lässt bei Netzwerkfehler durch (`lib/pfad-pruefung.ts`) | Schritt 2 |
| 10 | Kleinigkeiten (eigene Prüfung) | „nicht ladbar“ einheitlich; S2-Verweis auf Spike Punkt 10; E7 → Schritt 5; Wiederholung nach Next-Update um 10/11 ergänzt | E4, E7, 8 |

```
Du prüfst die zehnte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6 mit
cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md und den KOMPLETTEN
Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md von Anfang bis Ende (Abschnitte 1–8, Anhang H und Historie), nicht
nur die Änderungen. Deine früheren Berichte liegen unter docs/cursor-*-crawl-geschwindigkeit-plan-2026-12-21.md.
Nutze die Next-Doku unter web/node_modules/next/dist/docs/ und den Quelltext unter web/node_modules/next/dist/server/.
Prüfe jede Aussage, die eine Fundstelle im Code nennt, gegen den Code.

Prüfe:
1. Anhang H: Ist jede Lösung der Runden 8–10 richtig und vollständig umgesetzt? Je Zeile „erledigt“ oder was fehlt.
2. Gesamtbild: Ist der Plan in sich widerspruchsfrei (Entscheidungen E1–E13, Tabellen, Schritte, Spike-Punkte 1–12,
   Abnahme, Risiken, Historie)? Nenne jede Stelle, an der zwei Abschnitte Verschiedenes sagen.
3. Next-Annahmen: Stimmen die Quelltext-Aussagen in E4/E5 (äußere Grenze bestimmt die Lebensdauer, Tags gehen nach
   außen, { expire: 0 } macht den nächsten Abruf blockierend, gescheiterte Erneuerung behält den Eintrag)? Was weißt du
   aus Doku und Quelltext zu notFound() und permanentRedirect() innerhalb einer "use cache"-Komponente unter ISR
   (Spike Punkt 11)?
4. Neue Punkte der Runde 10: Event-Einzel-Lader gegen eventLaden in web/lib/daten.ts, Slug-Tag-Regel, Build-Dauer,
   Guide-Bremse in web/lib/bremse.ts, Proxy-Verhalten bei Datenbankfehler in web/lib/pfad-pruefung.ts.
5. Vorwärmen (E11): Passt die Musterliste zu den Sitemap-Gruppen in web/lib/sitemap.ts und web/lib/sitemap-gruppen.ts?
6. Fehlen Schritte, Tests, Abnahmepunkte oder Risiken? Gibt es Stellen, an denen die Umsetzung eine falsche, leere
   oder veraltete Seite 14 Tage lang speichern könnte?

Schreibe das Ergebnis nach docs/cursor-nachpruefung8-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(W1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang I – Nachprüfung für Cursor (Plan, Runde 11)

Runde 10: Prompt Anhang H, Ergebnis `docs/cursor-nachpruefung8-crawl-geschwindigkeit-plan-2026-12-21.md` (W1 mittel,
W2–W6 niedrig, „umsetzungsreif: nein“), eingearbeitet in Runde 11:

| Befund | Lösung im Plan | Fundstelle |
|---|---|---|
| W1 Slug-Tag vor `notFound()`, Routen fürs Wiederherstellen | Slug-Tag als erste Anweisung der gespeicherten Komponente aus dem URL-Slug, unabhängig von Spike Punkt 11; verworfen in `events/[id]`, `orte/[id]` (jede Aktion) und `protokoll` (Rückgängig; Orts-Abfrage um `slug` ergänzt); Allowlist in E4 jetzt schon erweitert | E4, E5, Schritt 2 Punkt 11, Schritt 3 |
| W2 Muster-Test im Trockenlauf | Muster ausgeschrieben, Muster-Test mit Detail gegen Übersicht | E11, Schritt 4 |
| W3 Mengenangaben | einheitlich ≈ 3.000 Detailseiten, ≈ 75 min, ≈ 0,6 GB je Ordner | E10, E11, F4 |
| W4 Tests und Abnahme | Event-Vergleich in Schritt 2/3 genannt; Abnahme mit ferner Event-Seite und Wiederherstellen | Schritt 3, Abschnitt 7 |
| W5 `connection()` bei Weihnachtsmärkten | Abschnitt 2 auf Guide-Details beschränkt, WM-Übersicht als Grund genannt | Abschnitt 2 |
| W6 Reihen-Tag | `reiheLaden` bekommt ausdrücklich `cacheTag("events")` | E5 |

```
Du prüfst die elfte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6 mit
cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md, den kompletten Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen letzten Bericht
docs/cursor-nachpruefung8-crawl-geschwindigkeit-plan-2026-12-21.md. Prüfe Fundstellen gegen den Code.

Prüfe:
1. Sind W1–W6 vollständig und richtig eingearbeitet (Tabelle in Anhang I)? Je Befund „erledigt“ oder was fehlt.
2. Slug-Tag (E5): Ist „erste Anweisung der gespeicherten Komponente“ mit "use cache" umsetzbar, und reichen die drei
   Admin-Routen (web/app/api/admin/events/[id], orte/[id], protokoll)? Gibt es weitere Wege, auf denen eine Seite
   wieder sichtbar wird (Scraper, SQL, andere Routen), und ist F2 („bis zu 10 Minuten“) dafür richtig oder falsch?
3. Muster in E11: Treffen sie genau die umgestellten Routen und keine Übersicht (web/lib/sitemap.ts,
   web/lib/sitemap-gruppen.ts)?
4. Gibt es durch Runde 11 neue Widersprüche? Bleiben Befunde hoch oder mittel aus allen Runden offen?

Schreibe das Ergebnis nach docs/cursor-nachpruefung9-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(X1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang J – Nachprüfung für Cursor (Plan, Runde 12)

Runde 11: Prompt Anhang I, Ergebnis `docs/cursor-nachpruefung9-crawl-geschwindigkeit-plan-2026-12-21.md` (X1 mittel,
X2–X3 niedrig, „umsetzungsreif: nein“; W2–W6 erledigt, Muster in E11 bestätigt, sonst nichts Hohes oder Mittleres
offen), eingearbeitet in Runde 12:

| Befund | Lösung im Plan | Fundstelle |
|---|---|---|
| X1 Slug-Tag fehlt in `…MetaDaten` | `…MetaDaten` setzt Slug-Tag als erste Anweisung nach `"use cache"` und ID-Tags nach dem Laden; Spike Punkte 4 und 11 prüfen beide Einträge; Abnahme prüft `<title>` nach dem Wiederherstellen | E4, E5, Schritt 2, Abschnitt 7 |
| X2 Proxy-Fehltreffer 2 Minuten | E5 nennt die Wartezeit, Abnahme wartet > 2 Minuten; kein Umbau | E5, Abschnitt 7 |
| X3 Statuszeile | auf Runde 12 gesetzt | Kopf |

```
Du prüfst die zwölfte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6
mit cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md, den kompletten Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen letzten Bericht
docs/cursor-nachpruefung9-crawl-geschwindigkeit-plan-2026-12-21.md. Prüfe Fundstellen gegen den Code.

Prüfe:
1. Sind X1–X3 vollständig und richtig eingearbeitet (Tabelle in Anhang J)? Je Befund „erledigt“ oder was fehlt.
2. Gibt es weitere "use cache"-Einträge der umgestellten Routen außerhalb der Seitenkomponente (neben …MetaDaten und
   rahmenDaten()), die eine nicht gefundene oder veraltete Fassung ohne Slug- oder ID-Tag speichern könnten?
3. Gibt es durch Runde 12 neue Widersprüche? Bleiben Befunde hoch oder mittel aus allen Runden offen?

Schreibe das Ergebnis nach docs/cursor-nachpruefung10-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(Y1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang K – Nachprüfung für Cursor (Plan, Runde 13)

Runde 12: Prompt Anhang J, Ergebnis `docs/cursor-nachpruefung10-crawl-geschwindigkeit-plan-2026-12-21.md` (Y1 mittel,
Y2 niedrig, „umsetzungsreif: nein“; X1–X3 erledigt, sonst nichts Hohes oder Mittleres offen), eingearbeitet in
Runde 13:

| Befund | Lösung im Plan | Fundstelle |
|---|---|---|
| Y1 Einzel-Lader speichert `null` ohne Slug-Tag | Regel verallgemeinert: jede `"use cache"`-Funktion auf dem Weg zum Hauptdatensatz, die den Slug erhält (Seite, `…MetaDaten`, `eventEinzelnLaden`, `ortLaden`, `ortEinzelnLaden`, `spielstaetteLaden`), setzt `slugTag(…)` als erste Anweisung; Quelltext-Test; Spike Punkt 11 prüft alle drei Einträge | E4 Test, E5 Slug-Tag, Schritt 2 |
| Y2 Ziel ohne Proxy-Frist | Ziel nennt die Ausnahme Wiederherstellen (≤ 2 Minuten, E5) | Abschnitt 3 |

```
Du prüfst die dreizehnte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6
mit cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md, den kompletten Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen letzten Bericht
docs/cursor-nachpruefung10-crawl-geschwindigkeit-plan-2026-12-21.md. Prüfe Fundstellen gegen den Code.

Prüfe:
1. Sind Y1–Y2 vollständig und richtig eingearbeitet (Tabelle in Anhang K)? Je Befund „erledigt“ oder was fehlt.
2. Verfolge für jede umgestellte Route der Gruppen 1–3 die Kette Seite → …MetaDaten → Einzel-Lader → weitere
   "use cache"-Funktionen bis zur Datenbank: Gibt es noch eine Stufe, die „nicht gefunden“ oder einen alten Datensatz
   speichert und weder Slug- noch ID-Tag trägt, den die Admin-Routen aus E5 verwerfen?
3. Gibt es durch Runde 13 neue Widersprüche? Bleiben Befunde hoch oder mittel aus allen Runden offen?

Schreibe das Ergebnis nach docs/cursor-nachpruefung11-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(Z1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang L – Kurze Bestätigung für Cursor (Plan, Runde 14)

Runde 13: Prompt Anhang K, Ergebnis `docs/cursor-nachpruefung11-crawl-geschwindigkeit-plan-2026-12-21.md`
(„umsetzungsreif: ja“, Z1–Z2 niedrig). Gleichzeitig eigene Kettenprüfung
`docs/eigene-kettenpruefung-crawl-geschwindigkeit-2026-12-22.md` (K1–K2 mittel, K3–K4 niedrig). Eingearbeitet in
Runde 14:

| Befund | Lösung im Plan | Fundstelle |
|---|---|---|
| Z1 `reiheLaden` fehlt in der Slug-Tag-Liste | aufgenommen, Tag `reihe-slug-<slug>` in der Erlaubt-Liste | E4, E5 Slug-Tag |
| Z2 Abnahme „Wiederherstellen“ ohne Lader | nennt Seite, Metadaten und Einzel-Lader | Abschnitt 7 |
| K1 Ortslink und Ticket-Quellen ohne `event-<id>` | `eventOrtLink`, `eventQuellenLaden` setzen `event-<eventId>` | E5 Einzel-Tag-Regel, Spike 7 a |
| K2 Ortsprogramm ohne `ort-<id>` | `programmLaden(ids)` setzt `ort-<id>` je ID | E5 Einzel-Tag-Regel, Abnahme |
| Regel statt Einzelstellen | jede `"use cache"`-Funktion mit ID-/Slug-Eingabe setzt den Einzel-Tag zuerst; Quelltext-Test über ganz `web/lib` | E4 Test, E5 |
| K3, K4 | vom Auftraggeber am 22.12. in Kauf genommen, in E5 beschrieben | E5 |

```
Du bestätigst die vierzehnte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js
16.4.6 unter web/). Arbeite im Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf
Deutsch. Lies CLAUDE.md, den Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md (Anhang L und E5 „Einzel-Tag-Regel“),
die eigene Kettenprüfung docs/eigene-kettenpruefung-crawl-geschwindigkeit-2026-12-22.md und deinen letzten Bericht
docs/cursor-nachpruefung11-crawl-geschwindigkeit-plan-2026-12-21.md. Prüfe Fundstellen gegen den Code.

Prüfe:
1. Sind Z1, Z2, K1 und K2 richtig eingearbeitet (Tabelle in Anhang L)?
2. Ist die Einzel-Tag-Regel samt Quelltext-Test vollständig: Gibt es unter web/lib eine "use cache"-Funktion mit ID-
   oder Slug-Eingabe, die eine umgestellte Seite nutzt und die Regel nicht abdeckt (andere Parameternamen)? Sind die
   Folgen K3/K4 richtig beschrieben?
3. Neue Widersprüche durch Runde 14?

Schreibe das Ergebnis nach docs/cursor-nachpruefung12-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(AA1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang M – Runde 15 (Cursor Runde 14 und dritte eigene Gesamtprüfung)

Runde 14: Prompt Anhang L, Ergebnis `docs/cursor-nachpruefung12-crawl-geschwindigkeit-plan-2026-12-21.md`
(„umsetzungsreif: ja“, AA1–AA4 niedrig). Danach dritte eigene Gesamtprüfung des kompletten Plans gegen Code und
Next-Quelltext. Eingearbeitet in Runde 15:

| Befund | Schwere | Lösung im Plan | Fundstelle |
|---|---|---|---|
| AA1 Reihen-Slug-Tag nicht ausgeschrieben | niedrig | `reihe-slug-<slug>` in der Setz-Anweisung, `slugTag(art, slug)` mit `art` ∈ event/ort/reihe | E5 Slug-Tag |
| AA2 Test übersieht `kennung`/`slugs`, erfasst Magazin-Lader | niedrig | Parameterliste um `slugs`, `kennung` erweitert; Ausnahmeliste mit Grund (Magazin-Lader, `guideHaeuserLaden`, `eventLaden`) | E4 Test |
| AA3 „Programm aus Listen“ | niedrig | Satz korrigiert: Programm aus `programmLaden(ids)` mit Einzel-Tags | E5 |
| AA4 Ziel ohne K4 | niedrig | Ziel nennt K4 | Abschnitt 3 |
| G1 Rahmen speichert Beispieldaten-Zahlen und „Vorschau mit Beispieldaten“ auf Seiten, deren Hauptdatensatz nicht am Pool hängt | mittel | `rahmenDaten()` liefert bei nicht ladbarem Pool „ohne Zahlen“, Hinweis nur außerhalb der Produktion (seit 23.12.2026 ganz entfernt); Test | E4 Fehler beim Laden |
| G2 Verzeichnis verworfener Tags nur im Arbeitsspeicher: Neustart vergisst gezielte Verwerfung | niedrig | beschrieben und in Kauf genommen (wie F2), Spike Punkt 7 e | E5, Schritt 2 |
| G3 K3 kleiner als beschrieben (nur Rausgegangen-Events und Saalseiten) | niedrig | K3 präzisiert | E5 |
| G4 `cacheTag`-Grenzen 128 je Aufruf, 256 Zeichen | niedrig | `programmLaden` setzt Tags in Blöcken ≤ 100, Slug-Tags gekürzt | E5 |
| G5 TTFB ≤ 150 ms beim seltenen Abruf hängt an der Proxy-Datenbankprüfung | niedrig | Abnahme verweist auf Messung in Schritt 0 und Rückfrage | Abschnitt 7 |

Ohne Befund geprüft: Root-Layout und `app/guides/layout.tsx` lesen keine Anfrage-APIs; außer `/orte/[slug]` (`?saal=`,
E3) liest keine Route der Gruppen 1–4 `searchParams`, `cookies()`, `headers()` oder `connection()`; keine `loading.tsx`,
`template.tsx` oder `error.tsx` auf dem Weg; `next.config.ts` setzt für diese Routen keinen `Cache-Control`-Kopf; der
Proxy-Matcher deckt alle Routen der Gruppen 1–4 ab; Guide-Stadtteilseiten sind eigene statische Segmente
(`app/guides/<hub>/stadtteil/[slug]`) neben `[slug]`.

```
Du prüfst die fünfzehnte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6
mit cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md, den kompletten Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md und deinen letzten Bericht
docs/cursor-nachpruefung12-crawl-geschwindigkeit-plan-2026-12-21.md. Nutze den Quelltext unter
web/node_modules/next/dist/server/. Prüfe Fundstellen gegen den Code.

Prüfe:
1. Sind AA1–AA4 und G1–G5 richtig eingearbeitet (Tabelle in Anhang M)?
2. G1: Ist die Regel für rahmenDaten() vollständig (components/rahmen.tsx: Kopf, KategorieLeiste, DatenHinweis, Fuss)?
3. G2: Stimmt, dass das Tag-Verzeichnis nur im Arbeitsspeicher liegt und "use cache"-Einträge einen Neustart nicht
   überleben (Standard-Cache-Handler 16.4.6)? Welche Folgen hat das für Spike Punkt 6 und E5?
4. Neue Widersprüche? Bleiben Befunde hoch oder mittel aus allen Runden offen?

Schreibe das Ergebnis nach docs/cursor-nachpruefung13-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(AB1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang N – Kurze Bestätigung für Cursor (Plan, Runde 16)

Runde 15: Prompt Anhang M, Ergebnis `docs/cursor-nachpruefung13-crawl-geschwindigkeit-plan-2026-12-21.md`
(„umsetzungsreif: nein“, AB1 mittel, AB2–AB3 niedrig). Eingearbeitet in Runde 16:

| Befund | Lösung im Plan | Fundstelle |
|---|---|---|
| AB1 G1-Regel lässt Pool-Werte offen | Tabelle aller Pool-Werte des Rahmens mit Verhalten bei nicht ladbarem Pool (Wochenzähler, Kategorien in Kopf/Fuß, Kostenlos-Zähler, Top-Stadtteile, Hinweis, Guide-Zahlen); „wie heute bei einem Fehler“ gestrichen; Test um leere Top-Stadtteile und `fehler` ergänzt | E4 Fehler beim Laden |
| AB2 K3 ohne `eventOrtLink` | K3 nennt jede Event-Seite mit `ort_id` | E5 K3 |
| AB3 Ziel und Admin-Abnahme ohne G2 | Ziel nennt G2; Abnahme verlangt keinen Neustart dazwischen | Abschnitt 3, Abschnitt 7 |

```
Du bestätigst die sechzehnte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js
16.4.6 unter web/). Arbeite im Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf
Deutsch. Lies CLAUDE.md, den Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md (Anhang N, E4 „Fehler beim Laden“
rahmenDaten, E5 K3, Abschnitte 3 und 7) und deinen letzten Bericht
docs/cursor-nachpruefung13-crawl-geschwindigkeit-plan-2026-12-21.md. Prüfe Fundstellen gegen den Code
(web/components/rahmen.tsx, web/lib/ableitungen.ts, web/lib/spielstaetten-daten.ts).

Prüfe:
1. Sind AB1–AB3 richtig eingearbeitet (Tabelle in Anhang N)? Deckt die Rahmen-Tabelle jeden Pool-Wert in
   components/rahmen.tsx ab?
2. Neue Widersprüche durch Runde 16? Bleiben Befunde hoch oder mittel aus allen Runden offen?

Schreibe das Ergebnis nach docs/cursor-nachpruefung14-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(AC1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang O – Runde 18 (vierte eigene Gesamtprüfung)

Runde 17: Cursor „umsetzungsreif: ja“ (`docs/cursor-nachpruefung14-crawl-geschwindigkeit-plan-2026-12-21.md`). Danach
auf Wunsch des Auftraggebers noch einmal der ganze Plan gegen Code, Next-Quelltext **und den aktuellen Hauptbranch**:

| Befund | Schwere | Lösung im Plan | Fundstelle |
|---|---|---|---|
| H1 Branch 20 Commits hinter dem Hauptbranch; dort hat der Plan Ausstellungen Event-Seite, `daten.ts`, `events/[id]`, `protokoll`, `rahmen.tsx`, `proxy.ts`, `sitemap-gruppen.ts` geändert und `/ausstellungen` gebaut | mittel | Schritt 2 beginnt mit Merge des Hauptbranchs und Neubestätigung aller Zeilenangaben; Abstimmung paralleler Änderungen; `/ausstellungen` in E13 und Schritt 0; Vergleichstest um laufendes mehrtägiges Event | Schritt 2, E13, E5 |
| H2 Livegang-Reihenfolge offen, Admin-Routen erst in Schritt 3, obwohl Gruppe 1 sie braucht | mittel | E14 Etappen A/B/C; Admin-, Magazin-Routen, `sammelTagNotfall`, V1 in Etappe A | E14, Schritte 2, 3, 6 |
| H3 Startmenge könnte Adressen in DB-Schreibweise erzeugen, die der Proxy immer weiterleitet | niedrig | Startmenge aus denselben Funktionen wie die Sitemap, Test | E2 |
| H4 Wachstum durch Seiten vergangener Events unterschätzt („wenige MB“) | niedrig | ≈ 50–70 MB/Woche, Größe ins Vorwärmen-Log, Warnung über 3 GB | E10 |
| V1 Proxy-Merker für Events wird von keiner Admin-Route geleert (2 Minuten 404 nach Wiederherstellen, bis 10 Minuten falsche 308 nach Kategorie-Wechsel) | Verbesserung | `eventsZwischenspeicherVerwerfen()` wie für Orte, in jeder Route, die `event-<id>` verwirft; Ziel und Abnahme angepasst | E5, Abschnitte 3 und 7 |

Ohne Befund geprüft: `ensureStatic` gibt es in 16.4.6 mit Wert `"navigation"` (`build/segment-config/app/app-segment-config.js`
Z. 119/165); zur Laufzeit erzeugte Seiten liegen unter `<distDir>/server/app` bzw. `<distDir>/server/route-cache`,
nicht unter `<distDir>/cache` (`file-system-cache.js` `getFilePath`) – der Build leert sie also wie in E10 angenommen;
kein `revalidatePath` und keine CSP-Nonce im Code; der Proxy unterscheidet nicht nach Host (Vorwärmen über
`127.0.0.1:3847` geht); die Sammel-Bremse gilt nur für Guide-Übersichten; `ganztaegigAnzeigen` (Hauptbranch) liest keine
Uhr; die übrigen Lader der Event-Seite (`unterkategorieIndexierbar`, `rangGespeichert`, `partnerLink`) rechnen ohne
Datenbank; `stadtereignisse` nutzt nur `/ausblick`.

```
Du bestätigst die achtzehnte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js
16.4.6 unter web/). Arbeite im Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf
Deutsch. Lies CLAUDE.md, den Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md (Anhang O, E2, E5 „V1“, E10, E13,
E14, Schritte 2/3/6, Abschnitte 3 und 7) und deinen letzten Bericht
docs/cursor-nachpruefung14-crawl-geschwindigkeit-plan-2026-12-21.md. Prüfe Fundstellen gegen den Code, für H1 auch gegen
den Hauptbranch (git diff $(git merge-base HEAD origin/claude/setup-project-structure-5QNOf)
origin/claude/setup-project-structure-5QNOf -- web/).

Prüfe:
1. Sind H1–H4 und V1 richtig eingearbeitet? Ändert der Hauptbranch etwas an den Annahmen des Plans, das H1 nicht nennt?
2. V1: Ist eventsZwischenspeicherVerwerfen() nach dem Muster von orteZwischenspeicherVerwerfen() (lib/pfad-pruefung.ts)
   machbar und vollständig (alle Schlüssel, die eine Event-Adresse entscheiden)?
3. E14: Ist Etappe A vollständig, also kann Gruppe 1 allein live gehen, ohne dass eine Admin-Änderung alle Seiten kalt
   macht oder eine geänderte Seite alt bleibt?
4. Neue Widersprüche? Bleiben Befunde hoch oder mittel aus allen Runden offen?

Schreibe das Ergebnis nach docs/cursor-nachpruefung15-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(AD1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang P – Prüfung für Cursor (Plan, Runden 18 und 19)

Cursor hat Runde 17 geprüft, während die eigene vierte Gesamtprüfung lief (Runde 18, Anhang O). Cursors Befunde AD1–AD7
(`docs/cursor-nachpruefung15-crawl-geschwindigkeit-plan-2026-12-21.md`) sind in Runde 19 **zusätzlich** eingearbeitet.
Cursor kennt Runde 18 noch nicht; der Prompt deckt deshalb beide Runden ab.

| Befund | Schwere | Lösung im Plan | Fundstelle |
|---|---|---|---|
| **Runde 18 (eigene Gesamtprüfung)** | | | |
| H1 Branch 20 Commits hinter dem Hauptbranch (Plan Ausstellungen ändert Event-Seite, `daten.ts`, Admin-Routen, Proxy, Rahmen, Sitemap; neue Seite `/ausstellungen`) | mittel | Merge des Hauptbranchs vor Schritt 2 und vor jeder Etappe, Zeilenangaben neu bestätigen, parallele Änderungen abstimmen; `/ausstellungen` in E13/Schritt 0; Vergleichstest laufendes mehrtägiges Event | Schritt 2, E13, E5 |
| H2 Livegang-Reihenfolge offen, Admin-Routen erst in Schritt 3 | mittel | E14 Etappen A (Gruppe 1 + alle gemeinsamen Bausteine inkl. aller Admin-Routen) / B (Gruppen 2–4) / C (Vorwärmen) | E14, Schritte 2, 3, 6 |
| H3 Startmenge in falscher Schreibweise möglich | niedrig | aus denselben Funktionen wie die Sitemap, Test | E2 |
| H4 Platz für Seiten vergangener Events unterschätzt | niedrig | ≈ 50–70 MB/Woche, Größe im Vorwärmen-Log, Warnung > 3 GB | E10 |
| V1 Proxy-Merker für Events wird nie geleert | Verbesserung | `eventsZwischenspeicherVerwerfen()` wie für Orte in jeder Route, die `event-<id>` verwirft | E5, Abschnitte 3 und 7 |
| **Runde 19 (Cursor AD1–AD7)** | | | |
| AD1 `…MetaDaten` außer Event ohne Wurf-Regel | mittel | Tabelle aller `…MetaDaten` mit heutigem Ausfallverhalten; alle werfen bei nicht ladbarem Hauptdatensatz; Guide-Stadtteil über `hubOrteMitStatus`; Test | E4 „Fehler beim Laden“ |
| AD2 Slug-Tag-Test auch für Gruppe 4 | niedrig | auf Gruppen 1–3 begrenzt | E4 Test |
| AD3 Club-Detail fehlt in der Pool-Prüfung | niedrig | Club in Prüfliste und Test, `naechsteEvents` über `poolLadbar` | E4 Pool-Regel |
| AD4 K3 ohne Guide-Details mit Programm | niedrig | ergänzt | E5 K3 |
| AD5 Bestätigung E2/E4 ohne Punkt 4 und 1 | niedrig | Punkt 1 Voraussetzung, Punkt 4 dazu | Schritt 2 |
| AD6 Wurf im gemeinsamen `Tagesplaner` träfe `/heute`, `/morgen` | niedrig | Wurf sitzt in der Route `/tag/[datum]` | E4 Tabelle |
| AD7 Kategorie-Wechsel: neue Adresse bis 10 Minuten auf die alte | niedrig | durch V1 (Runde 18) gelöst; Ziel nennt es, Abnahme prüft es | E5 V1, Abschnitte 3 und 7 |

```
Du prüfst die neunzehnte Fassung eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js 16.4.6
mit cacheComponents und partialPrefetching unter web/). Arbeite im Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md, den kompletten Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md (besonders Anhang O und P, E2, E4 „Fehler beim Laden“ mit der neuen
Metadaten-Tabelle, E5 „V1“ und K3, E10, E13, E14, Schritte 2/3/6, Abschnitte 3 und 7) und deinen letzten Bericht
docs/cursor-nachpruefung15-crawl-geschwindigkeit-plan-2026-12-21.md. Du kennst Runde 18 noch nicht; sie entstand
parallel zu deiner letzten Prüfung. Prüfe Fundstellen gegen den Code, für H1 auch gegen den Hauptbranch
(git fetch; git diff $(git merge-base HEAD origin/claude/setup-project-structure-5QNOf)
origin/claude/setup-project-structure-5QNOf -- web/).

Prüfe:
1. Sind H1–H4, V1 und AD1–AD7 richtig eingearbeitet (Tabelle in Anhang P)? Ändert der Hauptbranch etwas an den
   Annahmen des Plans, das H1 nicht nennt?
2. AD1: Deckt die Metadaten-Tabelle jedes generateMetadata der Gruppen 1–4 ab (auch Restaurant, Kneipe, Club, Spielplatz,
   Weihnachtsmarkt, Reihe)? Gibt es Metadaten, die heute aus einem Nebenblock noindex oder Zahlen bilden?
3. V1: Ist eventsZwischenspeicherVerwerfen() nach dem Muster von orteZwischenspeicherVerwerfen() (lib/pfad-pruefung.ts)
   machbar und vollständig (alle Merker-Schlüssel, die eine Event-Adresse entscheiden, auch Reihen)?
4. E14: Kann Gruppe 1 mit Etappe A allein live gehen, ohne dass eine Admin-Änderung alle Seiten kalt macht oder eine
   geänderte Seite alt bleibt?
5. Neue Widersprüche? Bleiben Befunde hoch oder mittel aus allen Runden offen?

Schreibe das Ergebnis nach docs/cursor-nachpruefung16-crawl-geschwindigkeit-plan-2026-12-21.md: Befunde nummeriert
(AE1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„umsetzungsreif: ja“ oder „umsetzungsreif: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang Q – Code-Prüfung für Cursor (Etappe A, 22.12.2026)

Umgesetzt (Branch `claude/sitemap-indexierung-5db25a`, nicht gepusht; Hauptbranch eingemergt, er ändert `web/` nicht):
Schritt 1 (`5128ad7`), Code-Fix `sensibelIdsLaden` (`13a6be8`), Spike-Stand Event-Seite (`c2445a2`), E15 eigener
Seiten-Speicher (`1282e81`), E16 Pool-Fehlertakt (`e449f22`), Etappe A Admin-Routen/V1/Tests (`ca2bd95`).
Abweichungen bzw. Ergänzungen gegenüber dem Plan (Schritt 3 „ergänzt Fälle, die dabei auffallen“):
- `events/[id]` und `protokoll` (Rückgängig): Ändert sich `ort_id`, werden zusätzlich alter und neuer Ort verworfen
  (`programmLaden` trägt `ort-<id>`, K2). Die E5-Tabelle nannte für diese Routen nur das Event.
- `meldungen` `freigeben`: `eventsVerwerfen([neue ID])` statt nur Sammel-Tag – schadet nicht (kein Eintrag) und leert den
  Proxy-Merker (V1), sonst bis zu 2 Minuten 404 für das neue Event.
- `vorschlaege` Ortsname: `orte` 'max' (wie bisher geleert, jetzt ohne `expire: 0`), keine Orts-IDs.
- `reiheLaden` trägt schon in Etappe A `cacheTag("events")` (W6, Gruppe 3); Fehlerunterscheidung der Reihe folgt in Etappe B.
- G2 (Neustart vergisst Tag-Verwerfung) ist durch E15 geschlossen (Tag-Datei), nicht mehr „in Kauf genommen“.
- Spike-Punkt 10 nicht gemessen; laut Quelltext (`use-cache-wrapper.js` Z. 801–802) zählt bei einer äußeren Funktion
  mit eigenem `cacheLife` nur deren Wert – kurze innere Takte (Guide-Zahlen, E16) verkürzen `rahmenDaten()` und die
  Event-Seite nicht. Punkt 5 (> 1 h) nicht gemessen.

```
Du prüfst die Umsetzung von Etappe A eines Plans für das Projekt DiesDasDüsseldorf (Website diesdas.events, Next.js
16.4.6 unter web/). Arbeite im Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf
Deutsch. Lies CLAUDE.md und den Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md (E2, E4, E5 mit V1 und K1–K4, E10,
E14, E15, E16, Schritt 2, Abschnitt 7, Historie ab 22.12.2026 und Anhang Q). Prüfe den Code:
git diff ccf7a97 HEAD -- web/ (ohne Merge-Commits des Hauptbranchs).

Schwerpunkte:
1. web/cache-speicher.cjs (E15): Stimmt die Bedingung für .rsc exakt mit der Lesebedingung in
   node_modules/next/dist/server/lib/incremental-cache/file-system-cache.js überein? Kann ein halb geschriebener
   Eintrag gelesen werden? Ist die Tag-Datei (Laden, Speichern, Aufbewahrung, mehrere Prozesse, Deploy-Ordner
   .next-a/.next-b) korrekt? Hängen Annahmen an internem Code, den tests/cache-speicher.test.ts nicht absichert?
2. Event-Seite app/event/[kategorie]/[slug]/page.tsx: Pool-Regel, Slug-Tag als erste Anweisung, gespeicherte 404,
   Metadaten, Startmenge, ensureStatic. Kann eine Seite mit Beispiel- oder Fehlerdaten gespeichert werden?
3. Admin-Routen (lib/admin/seiten-verwerfen.ts und die sieben Routen): Vollständig gegen die E5-Tabelle? Fehlt eine
   geänderte ID (auch Slugs, Bild-Tags, Proxy-Merker V1)? Ist sammelTagNotfall an allen Stellen, an denen IDs
   nicht ermittelbar sind? Verwirft irgendeine Stelle `events`/`orte` noch mit `{ expire: 0 }`?
4. E16 (lib/daten.ts): Richtiger Takt je Pfad, Folgen für Build und für Seiten ohne äußeres cacheLife.
5. Einzel-Tag-Regel in web/lib: alle Lader mit ID-/Slug-Eingabe; Ausnahmen begründet?
6. Tests: Decken sie die Abnahme von Etappe A ab? Prüfen sie das, was sie zu prüfen vorgeben?
7. Ist Etappe A vollständig für den Livegang von Gruppe 1 (E14)? Was fehlt vor dem Push?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md: Befunde nummeriert
(CA1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle (Datei:Zeile), Begründung, Vorschlag. Am Ende genau eine Zeile
„pushfähig: ja“ oder „pushfähig: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang R – Nachprüfung für Cursor (Etappe A, Befunde CA1–CA5)

| Befund | Schwere | Lösung | Fundstelle |
|---|---|---|---|
| CA1 `.rsc` bei Erneuerung halb geschrieben lesbar | mittel | `atomarSchreiben`: temporäre Datei daneben, dann `rename` (ersetzt in einem Schritt), weiter **vor** `super.set()`; bei Fehler bleibt die alte Datei, Reste werden entfernt. Next schreibt `.html` weiter selbst ohne Umbenennen (unverändert) | `web/cache-speicher.cjs`, Test „Erneuerung“, „atomarSchreiben“ |
| CA2 Spike-Punkte 5 und 10 nicht gemessen | mittel | beide lokal gemessen (Historie 22.12., „Befunde CA1–CA5“) | Historie |
| CA3 Testlücken | niedrig | Speicher: Erneuerung, `'max'` nach Neustart (endliches Ablaufdatum des Profils „max“ als Quelltext-Annahme); Admin: alle übrigen Orts-Aktionen einzeln, Entwurf/Verwerfen ohne Tags, Schließen mit Ziel; Seite: `poolPflicht`, Slug-Tag zuerst und Profil „seite“ in `eventMetaDaten`/`EventSeiteGespeichert`, kein Pool ohne Pool-Regel. `meldungen` bleibt Quelltext-Test (viele Datenbankschritte) | Tests |
| CA4 bekannte Vorschlags-Art ohne Pflicht-IDs | niedrig | `vorschlagFolgen` → `null` (Notfall), wenn Pflicht-IDs fehlen oder ungültig sind (Dublette beide, Gebiet/Adresse `event`, Ortszuordnung `event` + `ort_id`, Ortsname nicht leere Liste nur gültiger IDs) | `lib/admin/seiten-verwerfen.ts` |
| CA5 Slug des zweiten Ortes fehlt | niedrig | `ortSlug()` liest ihn vor dem Verwerfen (Lesefehler → nur ID) | `app/api/admin/orte/[id]/route.ts` |

```
Du prüfst nach, ob die Befunde CA1–CA5 deiner Prüfung
docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md richtig umgesetzt sind. Projekt DiesDasDüsseldorf,
Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a, Next.js 16.4.6 unter web/. Antworte auf Deutsch.
Lies CLAUDE.md, den Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md (Anhang R und Historie ab „Etappe A umgesetzt“)
und prüfe den Code: git diff a14558f HEAD -- web/.

Prüfe:
1. CA1: Ist das Ersetzen der .rsc atomar (auch unter Linux auf dem Server), bleiben keine Reste, und ist der
   Eintrag beim ersten Schreiben weiter vollständig, bevor .html existiert?
2. CA2: Belegen die Messwerte zu Spike-Punkt 5 und 10 in der Historie, was Schritt 2 verlangt?
3. CA3–CA5: richtig und vollständig umgesetzt, Tests prüfen das Behauptete?
4. Neue Fehler durch die Änderungen? Offene Befunde hoch oder mittel?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md: Befunde nummeriert
(CB1, …) mit Schwere, Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile „pushfähig: ja“ oder
„pushfähig: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang S – Zweite Nachprüfung für Cursor (nur CB1)

```
Du prüfst nach, ob Befund CB1 deiner Nachprüfung
docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md erledigt ist. Projekt DiesDasDüsseldorf,
Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch.
Lies im Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md Schritt 2 (Punkte 3, 5, 10) und die Historie ab
„23.12.2026 – Nachprüfung CB1“ (drei Einträge vom 23.12.: Pool-Ausfall live, Nachprüfung CB1, Entscheidung).
Der Code ist seit ec32d44 unverändert (git diff ec32d44 HEAD -- web/ ist leer).

Prüfe:
1. Belegen die neuen Messwerte Punkt 10 (Kopf und Build mit 'navigation' unter erzwungenem Fehler)?
2. Belegen sie Punkt 5 im Speicher-Teil (Server lief durch, kein Ruhezustand, STALE mit richtigem Kopf,
   Erneuerung gelingt)? Ist die längere Antwortzeit mit der Vergleichsmessung schlüssig der Proxy-Prüfung
   zugeordnet, und ist die Abweichung durch die Entscheidung des Auftraggebers gedeckt (Schritt 2: „erfüllt
   oder entschieden“)?
3. Stimmt die Bewertung des Pool-Ausfalls vom 23.12. (E16 und Etappe A) mit dem Code überein?
4. Offene Befunde hoch oder mittel?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-2-crawl-geschwindigkeit-etappe-a-2026-12-23.md: Befunde
nummeriert (CC1, …) mit Schwere, Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile „pushfähig: ja“ oder
„pushfähig: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang T – Dritte Nachprüfung für Cursor (CC1 und Entfernen des Beispieldaten-Hinweises)

```
Du prüfst nach, ob Befund CC1 deiner zweiten Nachprüfung
docs/cursor-nachpruefung-2-crawl-geschwindigkeit-etappe-a-2026-12-23.md erledigt ist, und prüfst eine kleine
Code-Änderung. Projekt DiesDasDüsseldorf, Worktree C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a.
Antworte auf Deutsch. Lies im Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 3, Abschnitt 7, Schritt 2
(Punkte 3 und 5) und die beiden letzten Historie-Einträge vom 23.12. („Zweite Nachprüfung (CC1) …“ und
„Pool-Zeitüberschreitung live zum zweiten Mal; Beispieldaten-Hinweis entfernt“). Code: git diff d81eec1 HEAD -- web/.

Prüfe:
1. CC1: Deckt die erweiterte Entscheidung die lokal gemessenen 227–859 ms (auch mehrere Seiten kurz nacheinander),
   trennt sie lokal und live, und ist das Ziel TTFB ≤ 150 ms beim seltenen Abruf für die Live-Abnahme eindeutig
   festgehalten (messen, bei Abweichung erneut vorlegen, Push hängt nicht davon ab)?
2. Ist der Hinweis „Vorschau mit Beispieldaten …“ restlos entfernt (Komponente, Root-Layout, RahmenDaten, CSS,
   admin.css, Tests), ohne dass andere Teile des Rahmens (Kopf, KategorieLeiste, Fuss, Wochenzahlen, Pool-Regel)
   sich ändern? Gibt es noch Verweise im Code?
3. Neue Fehler durch die Änderungen? Offene Befunde hoch oder mittel?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-3-crawl-geschwindigkeit-etappe-a-2026-12-23.md: Befunde
nummeriert (CD1, …) mit Schwere, Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile „pushfähig: ja“ oder
„pushfähig: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang U – Cursor-Prüfung nach dem Live-Deploy von Etappe A

```
Du prüfst den Live-Stand von Etappe A des Plans Crawl-Geschwindigkeit. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a, Website https://diesdas.events (live, Next.js 16.4.6).
Antworte auf Deutsch. Lies CLAUDE.md, im Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 3, E2, E4, E5,
E11, E15, E16, Abschnitt 7 (Abnahme) und die Historie ab „23.12.2026 – Etappe A live“ (inkl. Befund L1 und L2) sowie
docs/handoff/crawl-geschwindigkeit.md. Live ist der Code ab Commit 43de76d (danach nur Orte/Clubs-Commits anderer
Sitzungen, git log 43de76d..origin/claude/setup-project-structure-5QNOf).

Prüfe:
1. Stimmen die Live-Ergebnisse in der Historie? Prüfe stichprobenartig selbst, nur lesend und mit mindestens 1 s
   Abstand: Startmenge, eine Event-Seite außerhalb der Startmenge (erster/zweiter Abruf), eine ferne Event-Seite,
   Kopf genau „s-maxage=600, stale-while-revalidate=1209000“, H1, JSON-LD, superEvent bei Reihen, Proxy 404/308,
   vergangenes Event (noindex), robots.txt und Karten-Datei, kein Beispieldaten-Hinweis, Sitemaps 200.
2. Ist die Deutung der zwei MISS beim seltenen Abruf (Deploys 6b9715f und b1ea15e nach Etappe A leeren die zur
   Laufzeit erzeugten Seiten) schlüssig, und deckt sie den Abnahmepunkt „nach einem weiteren Deploy“?
3. Bewertung der zwei STALE-Werte (144 und 300 ms) gegen das Ziel ≤ 150 ms unter Berücksichtigung des
   Verbindungsaufbaus von außen (robots.txt 67–107 ms). Was fehlt für eine belastbare Aussage?
4. Befund L1 (jeder Deploy macht Laufzeit-Seiten kalt) und L2 (Platz auf dem Server, beide Build-Ordner,
   keine Aufräumung abgelaufener Einträge): richtig eingeschätzt? Sind die Vorschläge (Vorwärmen nach jedem Deploy;
   route-cache des inaktiven Ordners beim Deploy leeren) sicher, und was wäre dabei zu beachten (web/deploy/,
   .github/workflows/deploy.yml, web/cache-speicher.cjs, Tag-Datei in <distDir>/cache)?
5. Gibt es im Live-Betrieb Risiken, die die Historie nicht nennt (z. B. Tag-Datei-Wachstum, gespeicherte Seiten mit
   veralteten Datums-Texten, Wächter-Neustart, Speicher bei 50 MB Arbeitsspeicher-Grenze)?
6. Ist die Liste der noch offenen Abnahmepunkte (Admin-Teil, Neustart) vollständig gegen Abschnitt 7?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-live-etappe-a-2026-12-24.md: Befunde nummeriert
(LV1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„Live-Betrieb verlässlich: ja“ oder „Live-Betrieb verlässlich: nein“. Ändere keinen Code und keinen Plan, committe
nichts, führe keine schreibenden Aktionen auf der Website oder in der Datenbank aus.
```

## Anhang V – Cursor-Prüfung des Plans Etappe A2 (Aufräumen)

```
Du prüfst einen Plan-Abschnitt, keinen Code. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md, im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md E15, E16, Abschnitt 9 (Etappe A2) und die Historie ab „29.12.2026 –
Befund L3“, dazu web/cache-speicher.cjs, .github/workflows/deploy.yml (Umschalten, Antwortprüfung, Rückfall),
web/deploy/website.sh und web/node_modules/next/dist/server/lib/incremental-cache/file-system-cache.js (get, set,
promoteSeed) sowie route-cache-key.js.

Prüfe:
1. Stimmen die Annahmen über die Ablage (Pfade, `.html` zuerst gelesen, Lesefehler → kein Eintrag, Build-Eintrag der
   Startmenge, Änderungsdatum ≈ letzte Erneuerung) mit dem Quelltext von Next 16.4.6 überein?
2. Kann das Aufräumen (E17–E19) eine falsche oder halbe Seite ausliefern, eine Admin-Verwerfung (Tags) aushebeln, die
   Tag-Datei treffen oder die Startmenge auf einen alten Build-Stand zurückwerfen? Ist die Reihenfolge beim Löschen bei
   gleichzeitiger Erneuerung sicher? Was gilt für den 50-MB-Arbeitsspeicher von Next (Eintrag dort, Datei gelöscht)?
3. Sind R1–R3 sinnvoll gewählt (noindex-Erkennung in den ersten 8 KB, 1/7/14 Tage)? Fehlen Seitentypen im
   route-cache außer Events (z. B. /heute, /impressum, Guides), für die R2 schlecht wäre?
4. Ist E20 unter den Bedingungen aus LV4 sicher (nur nach „Website antwortet“, nie im Rückfall-Zweig, nicht in
   website.sh)? Was passiert, wenn der Deploy zwischen Umschalten und Löschen abbricht?
5. Belastung: Ist ein Lauf über ≈ 14.000 Einträge alle 6 Stunden im selben Node-Prozess vertretbar?
6. Sind Abnahme, Schalter und Rückweg ausreichend?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a2-plan-2026-12-29.md: Befunde nummeriert
(AP1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„Plan baubar: ja“ oder „Plan baubar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang W – Nachprüfung für Cursor (Plan Etappe A2, Befunde AP1–AP8)

```
Du prüfst nach, ob die Befunde deiner Planprüfung erledigt sind. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies deinen Bericht
docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a2-plan-2026-12-29.md, im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md den überarbeiteten Abschnitt 9 (Etappe A2) und den Historie-Eintrag
„29.12.2026 – Cursor-Planprüfung Etappe A2“. Quelltext wie bisher: web/cache-speicher.cjs, .github/workflows/deploy.yml,
web/deploy/website.sh, web/node_modules/next/dist/server/lib/incremental-cache/file-system-cache.js,
web/node_modules/next/dist/build/index.js (NEXT_PHASE, createStaticWorker).

Prüfe je Befund AP1–AP8, ob er erledigt ist (erledigt / teilweise / offen, mit Begründung), besonders:
1. AP1: Löst R1 („noindex“ unabhängig von der Abrufhäufigkeit löschen, sobald die letzte Erneuerung > 15 min her ist)
   das Problem, und ist die Folge (Abrufe von noindex-Seiten meist MISS) im Plan offen benannt? Bleibt R2 an der
   Datei-Zeit richtig?
2. AP2: Schützt die Regel „Datei server/app/<Pfad>.html vorhanden“ alle vorgerenderten Seiten zuverlässig, auch
   Pfade mit Sonderzeichen oder Index-Seiten („/“ → index.html)? Fehlt ein Fall?
3. AP4: Reichen NEXT_PHASE und BUILD_ID als Sicherung gegen einen Lauf im Build (auch in Build-Workern)?
4. AP6/E19: Ist die Reihenfolge mit den zwei Prüfungen und das benannte Restfenster richtig beschrieben?
5. E20: Sind die Bedingungen für `rm -rf "$AKTIV/server/route-cache"` (gesetzt, nicht leer, nicht $ZIEL, einer der
   beiden Build-Ordner) ausreichend, auch beim ersten Deploy nach einer Umstellung (AKTIV=.next)?
6. Neue Widersprüche oder Lücken durch die Überarbeitung?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a2-plan-2026-12-29.md: je AP-Befund
der Stand, neue Befunde nummeriert (AQ1, …) mit Schwere, Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„Plan baubar: ja“ oder „Plan baubar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang X – Code-Prüfung für Cursor (Etappe A2, Aufräumen)

```
Du prüfst die Umsetzung von Etappe A2 (Aufräumen des Seiten-Speichers). Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a, Branch claude/sitemap-indexierung-5db25a. Antworte auf
Deutsch. Lies CLAUDE.md, im Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 9 (E17–E21, Abnahme) und die
Historie ab „29.12.2026 – Cursor-Nachprüfung Etappe A2“. Geänderte Dateien (git diff origin/claude/setup-project-structure-5QNOf):
web/cache-speicher.cjs, web/tests/cache-speicher-aufraeumen.test.ts, .github/workflows/deploy.yml,
web/deploy/deploy-trockenlauf.sh. Quelltext von Next: web/node_modules/next/dist/server/lib/incremental-cache/
file-system-cache.js, .../incremental-cache/index.js (Konstruktor des cacheHandler), build/index.js (NEXT_PHASE).

Prüfe:
1. Entspricht der Code E17–E21? Besonders: Zeitgeber nur außerhalb des Builds, einmal je Prozess, unref; nie zwei
   Läufe gleichzeitig; nur <serverDistDir>/route-cache; Schutz jedes Eintrags mit server/app/<Pfad>.html; R1 (noindex
   in den ersten 8 KB, > 15 min seit Erneuerung), R2 (> 7 Tage), R3 (> 14 Tage).
2. E19: Kann ein Lauf eine halbe oder falsche Seite ausliefern lassen, eine gerade geschriebene Erneuerung zerstören
   (über das benannte Restfenster hinaus) oder Dateien außerhalb eines Eintrags löschen? Stimmt die Pfadbildung auf
   Windows und Linux (Ordner „$“, Unterordner, `.segments` übersprungen)?
3. Belastung: asynchroner Zugriff, setImmediate je Eintrag, Pause alle 200; kann der Lauf den Prozess anhalten oder
   werfen (unbehandelte Ablehnung im Zeitgeber)?
4. deploy.yml E20: nur im Erfolgszweig nach „Website antwortet“, Bedingungen für $AKTIV, set -e-sicher, Rückfall-Zweig
   unberührt; Ersatzwege für den freien Platz unschädlich. Deckt der Trockenlauf (Fälle M, N) das ab?
5. Tests: decken sie die Regeln, den Schutz, die Reihenfolge, Fehler und den Build-Fall? Fehlt ein wichtiger Fall?
6. Turbopack: kein „Dynamic filesystem access“ im Build (alle neuen path.join mit turbopackIgnore)?
7. Stimmt die lokale Probe in der Historie (Build ohne Aufräum-Zeile, Lauf nach 15 min, Abrufe nach Neustart)?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a2-code-2026-12-29.md: Befunde nummeriert
(AC1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„pushfähig: ja“ oder „pushfähig: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang Y – Nachprüfung für Cursor (Etappe A2, Befunde AC1–AC3)

```
Du prüfst nach, ob die Befunde deiner Code-Prüfung erledigt sind. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a, Branch claude/sitemap-indexierung-5db25a. Antworte auf
Deutsch. Lies deinen Bericht docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a2-code-2026-12-29.md und im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md den Historie-Eintrag „29.12.2026 – Cursor-Code-Prüfung Etappe A2“.
Geändert seit 153bf4f (git diff 153bf4f): web/cache-speicher.cjs (regelFuer, eintragLoeschen),
web/tests/cache-speicher-aufraeumen.test.ts.

Prüfe je Befund AC1–AC3, ob er erledigt ist (erledigt / teilweise / offen, mit Begründung), besonders:
1. AC1: Größen vor der letzten Prüfung gemessen, dann statSync und unlinkSync der .html ohne Unterbrechung durch
   anderen Code dieses Prozesses; ist das verbleibende Fenster (Umbenennen im Thread-Pool genau dazwischen) richtig
   beschrieben und folgenlos? Deckt der neue Test „Erneuerung während der Größenmessung“ den Fall?
2. AC2: noindex vor R3/R2 – Folgen für die Laufzeit (8 KB lesen auch bei alten Seiten) vertretbar?
3. AC3: prüft der Zeitgeber-Test jetzt unref beider Zeitgeber und den 6-Stunden-Takt?
4. Neue Fehler durch die Änderung (z. B. synchrones Werfen in eintragLoeschen, Zählung, Logzeile)?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a2-code-2026-12-29.md: je AC-Befund der
Stand, neue Befunde nummeriert (AD1, …) mit Schwere, Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„pushfähig: ja“ oder „pushfähig: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang Z – Cursor-Prüfung des Plans Etappe A3 (zweiter Versuch bei Zeitüberschreitung)

```
Du prüfst einen Plan-Abschnitt, keinen Code. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md, im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md E16, Abschnitt 10 (Etappe A3) und die Historie ab „29.12.2026 –
Diagnose-Lauf 14:01“, dazu web/lib/daten.ts (ausSupabaseLaden, eventPoolLaden, fernPoolLaden, magazinPoolLaden,
poolFehlerTakt, spaltenFehlt), web/lib/supabase-server.ts, web/tests/pool-fehler-takt.test.ts,
.github/workflows/diagnose.yml und die Stellen, die eventPoolLaden/fernPoolLaden/magazinPoolLaden aufrufen
(u. a. generateStaticParams der Event-Seiten, Magazin-Route).

Prüfe:
1. Ist die Diagnose schlüssig (erste Seite nach Pause ≈ 2 s, Grenze anon 3 s, Last von außen reißt sie)? Gibt es eine
   naheliegendere Ursache im Code (z. B. viele gleichzeitige Pool-Lader beim Start oder im Build, doppelte Abfragen,
   fehlende Begrenzung), die der Plan übersieht?
2. E22: Ist die Erkennung (Code 57014 / „statement timeout“) richtig und eng genug? Wiederholt der Entwurf je Seite
   sauber, ohne schon geladene Seiten doppelt in `events` zu legen? Verträgt er sich mit der Spalten-Rückfallregel
   (variante, seite -= 1)? Wirkt er im Build (generateStaticParams) und in "use cache"-Funktionen ohne Nebenwirkung
   (Zeitgeber in "use cache", Abbruch durch Next nach einer Zeitgrenze)?
3. E23: Ist der schlechteste Fall (≈ 7 s je Seite) für Seiten-Abrufe, Build und Magazin-Lauf vertretbar? Kann der
   zweite Versuch die Last bei vielen gleichzeitigen Ladern verschlimmern?
4. E24/E25: Sind Uhrzeit-Format und Diagnose-Zählung je Start-Abschnitt brauchbar und ohne Risiko (nur lesen)?
5. E26 und Rückweg ausreichend? Fehlen Tests in Schritt 1?
6. Ist „bewusst nicht“ (Zeitgrenze anon, Seitengröße, Indizes) richtig begründet?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a3-plan-2026-12-29.md: Befunde nummeriert
(AZ1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„Plan baubar: ja“ oder „Plan baubar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang AA – Nachprüfung für Cursor (Plan Etappe A3, Befunde AZ1–AZ6)

```
Du prüfst nach, keinen Code. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies deinen Bericht
docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a3-plan-2026-12-29.md, im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 10 (überarbeitet) und den letzten Historie-Eintrag
„Cursor-Prüfung Plan A3“, dazu web/lib/daten.ts, web/app/api/magazin/auswahl/route.ts, pipeline/magazin.py
(AUSWAHL_TIMEOUT) und .github/workflows/diagnose.yml.

Prüfe:
1. Sind AZ1–AZ6 vollständig und richtig eingearbeitet? Insbesondere: Stimmt die Kostenrechnung in E23 (höchstens ein
   zweiter Versuch je Aufruf von ausSupabaseLaden, schlechtester Fall ≈ 16 s) gegen Magazin 30 s, Social 90 s,
   Füllgrenze 54 s und Vorrendern 60 s?
2. Ist „höchstens einer je Pool-Abfrage“ (statt je Seite) fachlich richtig begründet, und verträgt sich die Regel
   „zweite Zeitüberschreitung auf einer späteren Seite → werfen“ mit E16 und der Spalten-Rückfallregel?
3. Sind die neuen Zeilen (Name, Uhrzeit) und die getrennte Zählung in E25 eindeutig genug für die Abnahme?
4. Hat die Überarbeitung neue Widersprüche oder Lücken erzeugt?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a3-plan-2026-12-29.md: je Befund
AZ1–AZ6 „erledigt“ oder „offen“ mit Begründung, neue Befunde als BA1, … mit Schwere. Am Ende genau eine Zeile
„Plan baubar: ja“ oder „Plan baubar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang AB – Code-Prüfung für Cursor (Etappe A3, zweiter Versuch)

```
Du prüfst Code, ändere nichts. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a, Branch claude/sitemap-indexierung-5db25a. Antworte auf
Deutsch. Lies CLAUDE.md, im Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md E16 und Abschnitt 10 (Etappe A3,
E22–E26) sowie die Historie ab „Cursor-Prüfung Plan A3“. Die Änderung steht im Commit dadc680 (git show dadc680):
web/lib/daten.ts (POOL_ZWEITER_VERSUCH, POOL_WARTEN_MS, istZeitgrenze, logZeit, seiteMitZweitemVersuch,
ausSupabaseLaden mit Name, Warnzeilen), web/app/api/magazin/auswahl/route.ts, web/tests/pool-zweiter-versuch.test.ts,
web/tests/pool-fehler-takt.test.ts, .github/workflows/diagnose.yml.

Prüfe:
1. Entspricht der Code E22–E26? Höchstens ein zweiter Versuch je Aufruf von ausSupabaseLaden, nur bei Code 57014 oder
   „statement timeout“ am Fehlerobjekt der Antwort, nur die betroffene Seite, Zeilen erst nach fehlerfreier Antwort
   angehängt, Spalten-Rückfallregel unverändert mit Vorrang.
2. Wird die Supabase-Abfrage je Versuch wirklich neu gebaut und ausgeführt (PostgrestBuilder ist thenable)? Kann die
   Closure `seitenAbfrage` eine falsche Spaltenvariante oder Seite tragen (Rückfallregel mit `seite -= 1`)?
3. "use cache": Sind setTimeout und new Date() (logZeit) in eventPoolLaden/fernPoolLaden beim Vorrendern und in der
   Cache-Füllung unbedenklich (Next 16.4.6, cacheComponents)? Landet die Uhrzeit irgendwo im gespeicherten Ergebnis?
4. logZeit: liefert toLocaleString("sv-SE", Europe/Berlin) auf Node 22 (Server) stabil „JJJJ-MM-TT HH:MM:SS“, auch
   bei Sommerzeit und Mitternacht?
5. diagnose.yml: Ist der awk-Block für das Server-awk unbedenklich (POSIX, nur lesen), richtig gequotet im YAML-Block
   von appleboy/ssh-action, und zählt er je Start-Abschnitt richtig?
6. Tests: decken sie Plan-Schritt 1 vollständig ab (inkl. AZ4, AZ5)? Sind gefälschte Uhr und Antwortfolgen belastbar?
7. Sonst Fehler, Randfälle, Widersprüche zu CLAUDE.md (deutsche Kommentare/Logs, Fehlerbehandlung)?

Prüfstand lokal: npx vitest run (1.503 grün), npx tsc --noEmit, ESLint der geänderten Dateien, next build mit
Live-Daten (nur lesend) grün, 205 Seiten.

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a3-code-2026-12-29.md: Befunde
nummeriert (AD1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„pushfähig: ja“ oder „pushfähig: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang AC – Cursor-Prüfung des Plans Etappe A4 (Index für die Pool-Abfrage)

```
Du prüfst einen Plan-Abschnitt, keinen Code. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md (SQL-Regeln), im
Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 10 (A3) und 11 (A4) sowie die Historie ab „01.01.2027 –
Datenbank-Statistik“, dazu web/lib/daten.ts (ausSupabaseLaden, Orte-Abfrage mit ort_id), die Abfragen auf events mit
quelle_name in pipeline/ und database/client.py, und die vorhandenen Index-Definitionen in database/*.sql.

Prüfe:
1. Ist die Deutung des Abfrageplans richtig (Index nur mit datum <= heute+60, ODER als Filter, ganze Vergangenheit
   gelesen)? Wird Postgres mit events_datum_bis_idx die ODER-Bedingung als BitmapOr lesen, auch über PostgREST
   (Parameter, RLS der Rolle anon, LIMIT/OFFSET, ORDER BY datum, id)? Gibt es eine bessere Stufe 1 ohne Code?
2. Ist (quelle_name, datum) der richtige Index für die Scraper-Abfragen? Welche weiteren häufigen Abfragen auf events
   profitieren oder leiden?
3. Ist „ohne concurrently im SQL-Editor“ richtig und das Risiko (Schreibsperre) richtig eingeschätzt?
4. Sind E28 (Stufe 2), E29 (Rückweg), Abnahme und Messung ausreichend?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-plan-2027-01-01.md: Befunde nummeriert
(AE1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„Plan baubar: ja“ oder „Plan baubar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang AD – Nachprüfung für Cursor (Plan Etappe A4, Befunde AE1–AE7)

```
Du prüfst nach, keinen Code. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies deinen Bericht
docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-plan-2027-01-01.md, im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 11 (überarbeitet) und den letzten Historie-Eintrag
„Cursor-Prüfung Plan A4“, dazu database/auth_rollen.sql (Policy „Events lesen“, ist_admin) und web/lib/daten.ts.

Prüfe:
1. Sind AE1–AE7 vollständig und richtig eingearbeitet?
2. Ist die Prüfung auf dem Website-Weg (set local role anon im Editor, offset 0/2000, explain (generic_plan) mit
   Parametern, PostgreSQL 17.6) geeignet, den Zugriffsweg von PostgREST abzubilden? Fehlt etwas (z. B. Claims,
   LATERAL-Einbettung der Reihe, CTE-Hülle von PostgREST)?
3. Ist die Abnahme eindeutig und an das Ziel gebunden?
4. Hat die Überarbeitung neue Widersprüche oder Lücken erzeugt?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-plan-2027-01-01.md: je Befund
AE1–AE7 „erledigt“ oder „offen“ mit Begründung, neue Befunde als BE1, … mit Schwere. (Runde 2: Bericht nach
docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-plan-2-2027-01-01.md, je Befund AE1, AE4, BE1–BE5, neue als
CE1, ….) Am Ende genau eine Zeile
„Plan baubar: ja“ oder „Plan baubar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang AE – Prüfung für Cursor (Etappe A4, SQL-Dateien)

```
Du prüfst zwei SQL-Dateien, ändere nichts. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md (SQL-Regeln), im
Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 11 (Etappe A4) und die Historie ab „Schritt 0
ausgeführt“, dazu database/auth_rollen.sql (Policy „Events lesen“, ist_admin), web/lib/daten.ts (SPALTEN_VARIANTEN,
ausSupabaseLaden, TAGE_VORAUS) und web/lib/spielstaetten-daten.ts (kommendeJeOrt). Zu prüfen:
database/events_index_pruefung_2027-01-01.sql und database/events_index_datum_bis_2027-01-01.sql.

Prüfe:
1. Prüfskript: Läuft es im Supabase-SQL-Editor (PostgreSQL 17.6, Rolle postgres ohne Superuser) als Ganzes durch?
   Wechselt set_config('role','anon',true) im DO-Block wirklich die Rolle (Kontrollzeile), greift damit die RLS, und
   kommt die Rolle per EXECUTE 'RESET ROLE' zurück? Bildet (a)/(b)/(c) die Abfragen der Website ab (Spalten, Filter,
   Sortierung, limit/offset, Parameter-Typen im generischen Plan)? Ändert es wirklich nichts?
2. Index-Datei: richtig und wiederholbar? lock_timeout sinnvoll gesetzt und zurückgesetzt? Kontrollblock korrekt
   (auch wenn der Index fehlt: kein Abbruch der Kontrolle), Rückweg im Kopf? Passt der Teilindex
   (WHERE datum_bis IS NOT NULL) zur Bedingung datum_bis >= $1, damit der Planer ihn nutzen darf?
3. Widersprüche zum Plan Abschnitt 11 oder zu CLAUDE.md?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-sql-2027-01-01.md: Befunde nummeriert
(AF1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„ausführbar: ja“ oder „ausführbar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang AF – Cursor-Prüfung des Plans Etappe A4 Stufe 2 (Abfrage teilen)

```
Du prüfst einen Plan, keinen Code. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md, im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 11 (Stufe 1), den neuen Abschnitt 12 (Stufe 2) und die
Historie ab „Prüfskript vorher“, dazu web/lib/daten.ts (ausSupabaseLaden, seiteMitZweitemVersuch, SPALTEN_VARIANTEN,
poolGrenzen), web/lib/spielstaetten-daten.ts (kommendeJeOrt), .github/workflows/diagnose.yml (Zählung der Pool-Zeilen)
und database/events_index_pruefung_2027-01-01.sql (Muster für das neue Prüfskript).

Prüfe:
1. Stimmt der Beweis in E30: Sind Teil L und Teil K disjunkt, ergeben sie zusammen genau die heutige Menge (auch bei
   datum_bis leer, abgelehnten Events, Magazin-Pool mit späterer Obergrenze) und ist „L, dann K“ genau die heutige
   Reihenfolge datum, id?
2. Trägt E31 (Spalten-Rückfall über beide Teile, ein Budget für den zweiten Versuch, Seitenzahl fortlaufend,
   Log-Wortlaut für diagnose.yml, Fernpool unverändert)? Lücken beim Blättern mit range (Änderungen zwischen den
   Anfragen)?
3. Ist E32 für kommendeJeOrt richtig (Reihenfolge datum, id statt id, Zählung unverändert)?
4. Werden die Pläne nach E35 auf dem Website-Weg zuverlässig (auch generischer Plan) zur Abnahme führen? Sind die
   Grenzen der Abnahme eindeutig und prüfbar? Fehlt ein Fall, in dem der Planer für Teil L oder K doch die
   Vergangenheit liest?
5. Ist E33 (was unverändert bleibt) vertretbar? Widersprüche zu Abschnitt 10/11 oder CLAUDE.md?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-plan-2027-01-01.md: Befunde
nummeriert (AG1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„Plan baubar: ja“ oder „Plan baubar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang AG – Nachprüfung für Cursor (Plan Etappe A4 Stufe 2, Befunde AG1–AG10)

```
Du prüfst nach, keinen Code. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies deinen Bericht
docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-plan-2027-01-01.md, im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 12 (überarbeitet) und den letzten Historie-Eintrag, dazu
web/lib/daten.ts (ausSupabaseLaden) und web/lib/spielstaetten-daten.ts (kommendeJeOrt).

Prüfe:
1. Sind AG1–AG10 erledigt?
2. Sind die Abnahmeregeln (Begriff „gelesene Zeilen“, Z_L/Z_bis/Z_K/Z_ab, Verbot des Lesens der Vergangenheit,
   Grenzen je Teil, zweiter Lauf) eindeutig und am Plan-Text eines EXPLAIN prüfbar?
3. Bilden die generischen Formen in E35 (c)/(d) die vorbereiteten Anweisungen von PostgREST ab?
4. Neue Widersprüche oder Lücken?

Schreibe das Ergebnis nach docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-stufe2-plan-2027-01-01.md: je
Befund AG1–AG10 „erledigt“ oder „offen“ mit Begründung, neue Befunde als AH1, … mit Schwere. Am Ende genau eine Zeile
„Plan baubar: ja“ oder „Plan baubar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
(Runde 2: Bericht nach docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-stufe2-plan-2-2027-01-01.md, je Befund
AH1–AH6, neue als AI1, ….)
```

## Anhang AH – Prüfung für Cursor (Etappe A4 Stufe 2, Prüfskript)

```
Du prüfst eine SQL-Datei, ändere nichts. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md (SQL-Regeln), im
Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 12 (E30–E35, Abnahme), database/auth_rollen.sql (Policy
„Events lesen“, ist_admin), web/lib/daten.ts (SPALTEN_VARIANTEN, ausSupabaseLaden, poolGrenzen),
web/lib/spielstaetten-daten.ts (kommendeJeOrt) und das Muster database/events_index_pruefung_2027-01-01.sql
(lief am 01.01. zweimal fehlerfrei). Zu prüfen: database/pool_teilung_pruefung_2027-01-01.sql.

Prüfe:
1. Läuft die Datei im Supabase-SQL-Editor (PostgreSQL 17.6, Rolle postgres ohne Superuser) als Ganzes durch
   (Arrays im DO-Block, count(*) als anon, zwei Läufe je fester Abfrage, EXPLAIN (GENERIC_PLAN) mit $1::date und
   $n::bigint per EXECUTE ohne USING, RESET ROLE, a4.teilung)? Ändert sie wirklich nichts?
2. Entsprechen (a)–(d) genau Teil L, K, L′, K′ aus E30/E32 (Filter, abgelehnt = false, ort_id IS NOT NULL,
   Obergrenze nur bei K, Sortierung datum, id, Spalten und Reihen-Join wie die Website) und die generischen Formen
   E35 (c)/(d)?
3. Stimmen die Zählungen Z_L, Z_bis, Z_K, Z_ab und die Grenzen +10 % in der Kontrollzeile mit den Begriffen der
   Abnahme überein? Lässt sich die Abnahme aus der Ausgabe eindeutig ablesen?
4. Widersprüche zum Plan Abschnitt 12 oder zu CLAUDE.md?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-skript-2027-01-01.md: Befunde
nummeriert (AJ1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„ausführbar: ja“ oder „ausführbar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Anhang AI – Prüfung für Cursor (Etappe A4 Stufe 2, Echt-Test E36)

```
Du prüfst eine Plan-Ergänzung und eine SQL-Datei, ändere nichts. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 12 (Begriffe, E36, Abnahme) und die Historie ab „Prüfskript
Stufe 2 ausgeführt“, dazu deinen Bericht docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-skript-2027-01-01.md.
Zu prüfen: database/pool_teilung_pruefung_2027-01-01.sql (erweitert um die Zählungen als Eigentümer und Teil (e)).

Prüfe:
1. Läuft die Datei im Supabase-SQL-Editor (PostgreSQL 17.6, Rolle postgres ohne Superuser) als Ganzes durch? Vor
   allem: PREPARE, EXECUTE und EXPLAIN (ANALYZE, BUFFERS) EXECUTE über dynamisches EXECUTE in PL/pgSQL; Entfernen
   einer gleichnamigen Anweisung über pg_prepared_statements; DEALLOCATE am Ende; alles als anon. Zählen die
   Zählungen vor dem Rollenwechsel wirklich ohne RLS (Eigentümer von public.events)?
2. Zeigt (e) nach sechs Ausführungen den Plan, den eine PostgREST-Verbindung mit vorbereiteten Anweisungen bei
   plan_cache_mode = auto wirklich nimmt? Bildet die Parameterliste (ein Parameter je Filterwert, date/bigint) die
   Anweisung von PostgREST ausreichend ab? Was, wenn PostgREST bei Supabase keine vorbereiteten Anweisungen nutzt?
3. Ist die Abnahme mit Z_bis*, Z_K*, Z_ab* und E36 eindeutig? Widersprüche zum übrigen Abschnitt 12?

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-echttest-2027-01-01.md: Befunde
nummeriert (AK1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„ausführbar: ja“ oder „ausführbar: nein“. Ändere keinen Code und keinen Plan, committe nichts.
(Runde 2: Bericht nach docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-stufe2-echttest-2027-01-01.md, je
Befund AK1–AK3, neue als AL1, ….)
```

## Anhang AJ – Code-Prüfung für Cursor (Etappe A4 Stufe 2, Pool-Abfrage geteilt)

```
Du prüfst Code, ändere nichts. Projekt DiesDasDüsseldorf, Worktree
C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a. Antworte auf Deutsch. Lies CLAUDE.md, im Plan
docs/plan-crawl-geschwindigkeit-2026-12-21.md Abschnitt 12 (E30–E36, Schritte, Abnahme) und die Historie ab
„Prüfskript mit Echt-Test ausgeführt“. Zu prüfen ist der Stand des Branches gegen den letzten Plan-Commit
(git diff HEAD~1 -- web/): web/lib/daten.ts (POOL_GETEILT, MAX_SEITEN, ausSupabaseLaden), web/lib/spielstaetten-daten.ts
(kommendeZaehlen, kommendeJeOrt), neue Tests web/tests/pool-teilung.test.ts und angepasste Tests
web/tests/pool-zweiter-versuch.test.ts, magazin.test.ts, seiten-speicher.test.ts, pool-fehler-takt.test.ts.
Dazu .github/workflows/diagnose.yml (zählt die Pool-Logzeilen).

Prüfe:
1. Setzt der Code E30–E34 genau um: Filter je Teil, Reihenfolge L vor K, Versatz je Teil ab 0, fortlaufende
   Seitennummer in den Logzeilen, ein Budget für den zweiten Versuch, Spalten-Rückfall über beide Teile, 21 bzw. 20
   Seiten, Fernpool unverändert, kommendeJeOrt mit datum, id und 50 Seiten zusammen, Schalter aus = alter Weg?
2. Bleibt das Verhalten bei Fehlern gleich (Beispieldaten/kurzer Takt im Event-Pool, Werfen im Magazin-Pool, leere
   Zählung mit kurzem Cache in kommendeJeOrt)? Bleibt der Log-Wortlaut für diagnose.yml gleich?
3. Decken die Tests die Punkte aus Schritt 2 des Plans ab, und sind die Attrappen-Anpassungen in den alten Tests
   sachlich richtig (keine Prüfung abgeschwächt)?
4. Sonstige Fehler, Typprobleme, Widersprüche zu CLAUDE.md?

Stand: vitest 1.534 grün, tsc sauber, eslint ohne Befund in den geänderten Dateien (der einzige Fehler in
components/cookie-banner.tsx ist älter), Build mit Live-Daten 205 Seiten grün; live Vergleich ODER gegen geteilt:
gleiche Liste und Reihenfolge (2.976 Zeilen).

Schreibe das Ergebnis nach docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-code-2027-01-01.md: Befunde
nummeriert (AM1, …) mit Schwere (hoch/mittel/niedrig), Fundstelle, Begründung, Vorschlag. Am Ende genau eine Zeile
„pushfähig: ja“ oder „pushfähig: nein“. Ändere keinen Code und keinen Plan, committe nichts.
```

## Historie

- 21.12.2026: Plan angelegt nach der Analyse des Rückgangs in der Search Console (Ergebnis Abschnitt 1–2). Wartet auf
  F1–F3, Cursor-Prüfung des Plans (Anhang A) und Freigabe.
- 21.12.2026: F1–F3 beantwortet (Abschnitt 5): Schlüssel vorhanden und gültig (im Hauptordner, nicht im Worktree),
  10 Minuten Verzögerung nach Scraper-Änderungen in Ordnung, `/karte/` darf gesperrt werden. Nächster Schritt:
  Cursor-Prüfung des Plans (Anhang A), dann Freigabe.
- 21.12.2026: Cursor-Prüfung Runde 1 (`docs/cursor-pruefung-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, P1–P2 hoch, P3–P5 mittel, P6–P13 niedrig). Eingearbeitet, an der Next-Doku 16.4.6 geprüft:
  - P1 (expire 1 h) → E4: eigene äußere Cache-Grenze, 14 Tage `expire`, Abnahme „seltener Abruf“; F5 (a).
  - P2 (Hülle beim ersten Abruf, Ursache `generateStaticParams`) → Abschnitt 2 korrigiert, E2 mit
    `ensureStatic = 'navigation'` und vollständigen Parametersätzen.
  - P3 (Ablage, Lebensdauer, Tags, `expire: 0`) → E4, E5, Spike-Punkte 3–5 und 7. **Zusätzlich gefunden:** Die
    Admin-Routen verwerfen heute mit `{ expire: 0 }` den Sammel-Tag aller Events; an den Seiten würde das alle
    Event-Seiten auf einmal kalt machen → E5 (eigener Tag je Seite, Sammel-Tags mit `'max'`); F5 (b).
  - P4 (Suspense in Guide-Details) → E3, Abnahme Guide-Details. **Zusätzlich gefunden:** Unter `'navigation'` sind
    `connection()` und Server-`searchParams` auch in Suspense verboten → Öffnungszeiten-„heute“ und `?saal=` wandern in
    den Browser (E3).
  - P5 (Abnahme) → Abschnitt 7 und Schritt 1 (robots-Tests) ergänzt.
  - P6 → Abschnitt 2; P7 → E2 (Variante B verworfen); P8 → E10 korrigiert. **Zusätzlich gefunden:** bis zu 28 Deploys
    am Tag (18.12.) → nach fast jedem Deploy kalter Speicher → E11 Vorwärmen (F4).
  - P9 → E6/Abnahme Karte; P10 → E12; P11 → E3 (`?saal=`); P12 → E9; P13 → E1 (Proxy-Zeit).
  Neue Fragen F4/F5. Nächster Schritt: Antworten F4/F5, Cursor-Nachprüfung (Anhang B), dann Freigabe.
- 21.12.2026: F4/F5 beantwortet. F4: Vorwärmen nicht nach jedem Deploy (bei mehreren Deploys am Tag wenig sinnvoll),
  sondern einmal pro Nacht → E11 umgestellt (Workflow `vorwaermen.yml` nachts, SSH-Start des Skripts, Variable
  `VORWAERMEN_AKTIV`), Ziele, E10, Schritt 4, Abnahme, Risiken und Anhang B angepasst. F5 (a) und (b): ja.
  Nächster Schritt: Cursor-Nachprüfung (Anhang B), dann Freigabe.
- 21.12.2026: Cursor-Nachprüfung Runde 2 (`docs/cursor-nachpruefung-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, N1–N2 hoch, N3–N7 mittel, N8–N10 niedrig). Runde 3 eingearbeitet:
  - N2 → E4 am Quelltext 16.4.6 begründet (Minimum der gemeldeten Werte, äußere Grenze mit ausdrücklichem cacheLife
    meldet ihre eigenen Werte): ein äußerer Lader je Route für Seite **und** `generateMetadata`, kein direkter
    Lader-Aufruf (Test); als Annahme markiert, Spike Punkte 3, 5, 6 (Neustart), Kopf ohne „≈“.
  - N1 → E5 neu: eigener Einzel-Lader `eventEinzelnLaden` mit Daten-Tag, Seiten-Tag, beide `{ expire: 0 }` für jede
    geänderte ID (auch bei Sammel-Aktionen), Sammel-Tags `'max'`, alle sieben Admin-Routen genannt. F5 (b) präzisiert:
    andere Seiten spätestens nach etwa 10 Minuten.
  - N3 → E2 (`generateMetadata`, kein `searchParams`-Promise); N4 → kein Ersatz-Satz, „Fehler → werfen“ (E2, E4,
    Spike Punkt 9); N5 → E11 (Gruppe `website-server`, Sperre mit PID, Tagesmarke, Log in `dda/logs`, Jail-Prüfung,
    kein `X-DDD-Bereich`-Kopf); N6 → Saal-Chips als Knöpfe (E3); N7 → Spike Punkte 2, 6, 7, 8; N8 → Test Öffnungszeiten;
    N9 → `InDerNaehe` in E3 und Abnahme; N10 → Zeitplan.
  - Auftraggeber 21.12.: Vorwärmen glatt um 02:30 Uhr (F6) → zwei UTC-Zeitpläne + Zeitfenster-Prüfung + Tagesmarke.
  Nächster Schritt: Cursor-Nachprüfung Runde 3 (Anhang C), dann Freigabe.
- 21.12.2026: Cursor-Nachprüfung Runde 3 (`docs/cursor-nachpruefung3-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, R1–R2 hoch, R3–R5 mittel, R6–R9 niedrig; Lesart des Quelltexts zu E4 und zu `{ expire: 0 }`
  trotz `'max'` bestätigt). Runde 4 eingearbeitet:
  - R1 → E4: Rahmen im Root-Layout über eine äußere Funktion `rahmenDaten()` mit Profil `seite` (wirft nicht); Test
    gegen direkte Lader-Aufrufe auch für Layout und Rahmen; Spike baut `rahmenDaten()` mit ein; Abnahme „Rahmen“.
  - R2 → E5: Tabelle der Einzel-Lader je Detailroute (Event, Orts-Seite, Restaurant/Kneipe, Club, Spielplatz,
    Weihnachtsmarkt), Tags nach ID (`event-<id>`, `ort-<id>`, Seiten-Tags `…-seite-<id>`), Vergleichstest Liste ↔
    Einzel-Lader.
  - R3 → E4: „nicht gefunden“ (`null`) vs. „nicht ladbar“ (werfen) in allen Einzel-Ladern.
  - R4 → E5: Tabelle der ID-Herkunft je Admin-Route, Lesen vor der Änderung, Grenze 200 IDs.
  - R5 → Spike Punkt 9 gehört zur Bestätigung, nur lokal, Prüfung der Ablage; Punkt 10 in die Abnahme.
  - R6 → E4 (verkürzter Takt nach gescheiterter Erneuerung erwartet); R7 → E11 (Frühjahrsnacht 03:30 Uhr);
    R8 → Frist „≈ 10 Minuten nach dem anstoßenden Abruf“, F5 (b) dem Auftraggeber mitgeteilt; R9 → Spike Punkt 4.
  Nächster Schritt: Cursor-Nachprüfung Runde 4 (Anhang D), dann Freigabe.
- 21.12.2026: Cursor-Nachprüfung Runde 4 (`docs/cursor-nachpruefung4-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, S1 hoch, S2–S4 mittel, S5–S6 niedrig). Runde 5 eingearbeitet:
  - S1 → E4 neu geschnitten: Statt jede Lader-Stelle in Daten-Funktionen umzubauen, liegt die **ganze Seite** in einer
    gespeicherten Komponente (`"use cache"`, Profil `seite`); alle Bausteine (Magazin-Verweise, Nähe, Programm, Cafés,
    ähnliche Orte) laufen darin und melden nicht mehr nach außen. Dazu `…MetaDaten` und `rahmenDaten()`. Test
    `tests/seiten-speicher.test.ts`; maßgeblich bleibt der Antwort-Kopf.
  - S2 → am Quelltext entkräftet (Prüfung auf kurzes `expire` gilt nur für die äußerste Grenze, `case 'prerender'`;
    `guideZahlenLaden` läuft in `rahmenDaten()`, `case 'cache'`); Begründung in E4, Spike Punkt 3 bestätigt.
  - S3 → Admin-Tabelle je Aktion korrigiert (Dublette beide IDs, Meldungs-Freigabe, alle Orts-Aktionen, Vorschlags-Arten
    mit IDs aus `vorschlag`, Empfehlungen nur Pfad-ID); Obergrenze 200 gestrichen, Sammel-Tag `{ expire: 0 }` nur ohne
    ermittelbare IDs.
  - S4 → `reiheLaden` als Hauptdatensatz mit Fehlerunterscheidung; Nebenblöcke bei Fehler leer (bewusste Entscheidung,
    E4); Abnahme Reihen.
  - S5 → Test-Satz in Schritt 2 angeglichen; S6 → Vergleichstest mit `auch_club` und unsichtbarem Club.
  Nächster Schritt: Cursor-Nachprüfung Runde 5 (Anhang E), dann Freigabe.
- 21.12.2026: Cursor-Nachprüfung Runde 5 (`docs/cursor-nachpruefung5-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, T1 hoch, T2–T4 mittel, T5–T6 niedrig; neuer Schnitt E4 und S2-Begründung bestätigt).
  Runde 6 eingearbeitet:
  - T1 → E4 Tag-Regel: Tags an gespeicherten Seiten nur mit `'max'` verwerfen, außer Einzel-Tags; Liste der erlaubten
    `{ expire: 0 }`-Tags mit Test über `web/app`; Magazin-Verweise über eigenen Lader `magazinVerweiseLaden()` mit Tag
    `magazin-verweise` (Magazin-Routen zusätzlich `'max'`); Spike Punkt 4 liest die Tags des Eintrags, Punkt 7 d.
  - T2 → E4 Tabelle Hauptdatensatz/Nebenblöcke je Route; Beispieldaten und leere Fernliste werfen; Ortsprogramm ist
    Hauptinhalt; `reiheLaden` wertet den Termin-Fehler aus; `rahmenDaten()` setzt das Profil auch auf dem Fehlerpfad.
  - T3/T6 → Admin-Tabelle: `bisher` bei `ort_id`, Ortsname ohne „und der Ort“, `bild_fokus`, Vorschläge nur bei
    `annehmen`, `orteZwischenspeicherVerwerfen()` bleibt.
  - T4 → E13 feste Routenliste; `/heute`, `/morgen`, `/kostenlos` schon vorgerendert (gemessen); `/wochenende`
    ausgenommen (bleibt dynamisch, 5,3 s TTFB gemessen → Folgepunkt).
  - T5 → Schritt 3 prüft 308 und 404 an Restaurant/Kneipe.
  Nächster Schritt: Cursor-Nachprüfung Runde 6 (Anhang F), dann Freigabe.
- 21.12.2026: Cursor-Nachprüfung Runde 6 (`docs/cursor-nachpruefung6-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, keine hohen Befunde, U1–U2 mittel, U3–U5 niedrig). Runde 7 eingearbeitet:
  - U1 → E4 Pool-Regel: Beispieldaten nie im gespeicherten HTML; Nebenblöcke aus dem Pool leer bei `quelle !==
    "supabase"` (gemeinsamer Helfer, Test je Block); `rahmenDaten()` einzige Ausnahme.
  - U2 → Notfall-Rückfall gekapselt in `sammelTagNotfall()`; Test erlaubt `{ expire: 0 }` auf `events`/`orte` nur dort,
    zweiter Test: Normalweg nur `'max'`.
  - U3 → `empfehlungen` mit allen vier Flaggen; U4 → Tabelle Nebenblöcke an den Code angepasst, `ortZeileAbfragen`
    genannt; U5 → `/stadtteile` bleibt dynamisch (E13).
  Nächster Schritt: Cursor-Nachprüfung Runde 7 (Anhang G), dann Freigabe.
- 21.12.2026: Cursor-Nachprüfung Runde 7 (`docs/cursor-nachpruefung7-crawl-geschwindigkeit-plan-2026-12-21.md`):
  **„umsetzungsreif: ja“**, kein Befund hoch oder mittel offen; V1/V2 (niedrig) eingearbeitet: Pool auf der Event-Seite
  als Hauptdatensatz für alle daraus gespeisten Blöcke und `eventMetaDaten`; `sammelTagNotfall(tag, grund)` mit Tag je
  Route, Rahmen-Absatz nennt die Notfall-Ausnahme.
- 21.12.2026: Eigene Schlussprüfung des ganzen Plans (Runde 8), gegen den Code geprüft:
  - Event-Zeile der Tabelle E4 an V1 angeglichen (ähnliche Events nicht mehr als Nebenblock, sondern aus dem Pool).
  - Magazin-Lader: nur die Event-Seite der Gruppen 1–4 nutzt sie; `ErwaehntImMagazin` ruft nur `beitraegeLaden()`.
    Tags im Code: `events`, `orte`, `magazin`, `stadtereignisse`, `event-bild-<id>` (nur `app/bild/event/[id]`),
    `ort-foto:<slug>` (nur `app/ort-foto/[slug]`) – die Liste in E4 ist vollständig.
  - Alle `revalidateTag`-Aufrufe unter `web/app` aufgelistet (empfehlungen, events, magazin ×3, meldungen, orte,
    protokoll, stadtereignisse, vorschlaege ×2, ort-foto) – deckt sich mit E4/E5.
  - E5-Kopf: jede Seite trägt beide Sammel-Tags. Lokaler Build braucht die Schlüssel; nur `deploy.yml` baut.
  - Schritt 2 nennt `magazinVerweiseLaden()` und Pool-Regel; Abnahme um Magazin-Korrektur und Testliste ergänzt;
    Risiko „spätere Verletzung der Tag-Regel“ ergänzt. Status: wartet auf Freigabe.
- 22.12.2026: Cursor-Gesamturteil zu Runde 8 (im Chat, „baubar, nicht bulletproof“) eingearbeitet (Runde 9):
  - Fernpool: `fernPoolLaden` liefert bei Fehler leere Liste mit `quelle: "supabase"` + `fehler` (im Code bestätigt).
    Pool-Regel prüft jetzt `quelle` **und** `fehler`; Fernpool auf fernen Event-Seiten ist Hauptdatensatz (wirft);
    Spike Punkte 2 und 9 mit ferner Event-Seite.
  - Vorwärmen: Sitemap-Gruppen ≠ E13-Gruppen (im Code bestätigt, `web/lib/sitemap.ts`); Skript filtert Adressen nach
    den umgestellten Routen, `events` und `ausblick` beide dabei, `magazin` nicht.
  - Umfang: Guide-Übersichten und Magazin-Details bewusst außerhalb (E13).
  - Spike Punkt 10 misst den kurzen Fehler-Takt innerer Lader (bisher nur gefolgert). `notFound()`/`permanentRedirect()`
    in `"use cache"`: bleibt Restrisiko bis Schritt 3 (Prüfung 308/404 schon vorgesehen; bei der Event-Seite deckt
    Spike Punkt 9 b den Fehlerweg, die Abnahme den 404-Weg).
- 22.12.2026: Zweite eigene Gesamtprüfung (Runde 10), gegen den Code geprüft:
  - Event-Einzel-Lader: `eventLaden` fällt heute auf eine Einzelabfrage mit `abgelehnt = false` zurück; E5 legt
    `eventEinzelnLaden` genau darauf fest, Vergleichstest für Events ergänzt (fehlte bisher, nur Orte hatten einen).
  - Gespeicherte 404 nach `notFound()` (z. B. abgelehntes, später wiederhergestelltes Event) war ungeklärt → Spike
    Punkt 11 mit Entscheidungsregel (Slug-Tag).
  - Folge der 14 Tage für abgelaufene Events in E3 ausgeschrieben (ein Abruf verspätet, wie F5 a).
  - Guide-Bremse im Proxy (`lib/bremse.ts`, 120/min) behindert das Vorwärmen nicht (≈ 40/min); Proxy lässt bei
    Datenbankfehler durch, Spike Punkt 9 b erreicht also die Seite.
  - Build-Dauer als Spike Punkt 12 (Startmengen werden beim Build erzeugt).
  - Kleinigkeiten: Pool-Regel einheitlich „nicht ladbar“ (Beispieldaten oder `fehler`) in Text und Tabelle; S2-Verweis
    auf Spike Punkt 10; E7 verweist auf Schritt 5 (nicht 4); Risiko-Wiederholung nach Next-Update um 10 und 11 ergänzt.
- 22.12.2026: Anhang H mit allen Änderungen seit Runde 7 (Befund → Lösung → Fundstelle) und Prompt für eine
  Cursor-Gesamtprüfung des kompletten Plans angelegt.
- 22.12.2026: Cursor-Gesamtprüfung Runde 10 (`docs/cursor-nachpruefung8-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, W1 mittel, W2–W6 niedrig; Next-Aussagen in E4/E5 gegen den Quelltext bestätigt). Runde 11
  eingearbeitet (Übersicht in Anhang I): Slug-Tag als erste Anweisung und Verwerfen in drei Admin-Routen (W1, im Code
  geprüft: `events/[id]` und `orte/[id]` lesen den Slug schon, `protokoll` für Orte noch nicht); Vorwärm-Muster
  ausgeschrieben + Muster-Test (W2); Mengen einheitlich (W3); Schritt 3 und Abnahme ergänzt (W4); Abschnitt 2 (W5);
  `reiheLaden` mit Tag `events` (W6).
- 22.12.2026: Cursor-Nachprüfung Runde 11 (`docs/cursor-nachpruefung9-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, X1 mittel, X2–X3 niedrig). Runde 12 eingearbeitet (Anhang J): Slug- und ID-Tags auch an
  `…MetaDaten` (X1), Proxy-Fehltreffer ≤ 2 Minuten beim Wiederherstellen in E5 und Abnahme (X2), Statuszeile (X3).
- 22.12.2026: Cursor-Nachprüfung Runde 12 (`docs/cursor-nachpruefung10-crawl-geschwindigkeit-plan-2026-12-21.md`,
  „umsetzungsreif: nein“, Y1 mittel, Y2 niedrig). Runde 13 eingearbeitet (Anhang K): Slug-Tag auch an den
  Einzel-Ladern (Y1, im Code bestätigt: heute nur Sammel-Tags), Ziel um die Proxy-Frist ergänzt (Y2).
- 22.12.2026: Cursor-Nachprüfung Runde 13 (`docs/cursor-nachpruefung11-crawl-geschwindigkeit-plan-2026-12-21.md`):
  **„umsetzungsreif: ja“**, Z1–Z2 niedrig. Parallel eigene Kettenprüfung je Seitenart bis zur Datenbank
  (`docs/eigene-kettenpruefung-crawl-geschwindigkeit-2026-12-22.md`): K1 (Ortslink, Ticket-Quellen) und K2
  (Ortsprogramm) ohne Einzel-Tag. Auftraggeber 22.12.: K1/K2 schließen, K3/K4 in Kauf nehmen. Runde 14 eingearbeitet
  (Anhang L): Einzel-Tag-Regel mit Quelltext-Test über `web/lib`, Z1 (`reiheLaden`), Z2 (Abnahme), Spike 7 a und
  Abnahme um K1/K2 ergänzt.
- 22.12.2026: Cursor-Nachprüfung Runde 14 (`docs/cursor-nachpruefung12-crawl-geschwindigkeit-plan-2026-12-21.md`):
  „umsetzungsreif: ja“, AA1–AA4 niedrig, eingearbeitet. Dritte eigene Gesamtprüfung des kompletten Plans gegen Code und
  Next-Quelltext (Auftrag: „bulletproof“): G1 mittel (Rahmen mit Beispieldaten), G2–G5 niedrig; Übersicht und Prompt in
  Anhang M.
- 22.12.2026: Cursor-Nachprüfung Runde 15 (`docs/cursor-nachpruefung13-crawl-geschwindigkeit-plan-2026-12-21.md`):
  „umsetzungsreif: nein“, AB1 mittel (Rahmen-Regel G1 ließ Wochenzähler, Kostenlos-Zähler und Top-Stadtteile offen),
  AB2–AB3 niedrig. Runde 16 eingearbeitet (Anhang N): Tabelle aller Pool-Werte des Rahmens, K3 um `eventOrtLink`
  erweitert, G2 in Ziel und Abnahme.
- 22.12.2026: Cursor-Nachprüfung Runde 16 (`docs/cursor-nachpruefung14-crawl-geschwindigkeit-plan-2026-12-21.md`):
  **„umsetzungsreif: ja“**, kein Befund hoch oder mittel offen; AC1 niedrig (Rahmen-Absatz nennt Kostenlos-Zähler,
  verweist für den Fehlerfall auf die Tabelle) eingearbeitet. Plan wartet auf Freigabe.
- 22.12.2026: Vierte eigene Gesamtprüfung auf Wunsch des Auftraggebers („bulletproof“), auch gegen den aktuellen
  Hauptbranch: H1 mittel (Branch 20 Commits zurück, Plan Ausstellungen ändert betroffene Dateien), H2 mittel
  (Livegang-Etappen, Admin-Routen schon für Gruppe 1), H3–H4 niedrig, Verbesserung V1 (Proxy-Merker für Events leeren).
  Runde 18 eingearbeitet (E14 neu, Anhang O). V1 und E14 bestätigt der Auftraggeber mit der Freigabe.
- 22.12.2026: Cursor-Nachprüfung Runde 17 (parallel zu Runde 18, vom Auftraggeber im Chat übergeben, abgelegt als
  `docs/cursor-nachpruefung15-crawl-geschwindigkeit-plan-2026-12-21.md`): AD1 mittel (Metadaten ohne Wurf-Regel),
  AD2–AD7 niedrig, alle am Code bestätigt. Runde 19 eingearbeitet (Anhang P): Metadaten-Tabelle, Slug-Tag-Test nur
  Gruppen 1–3, Club in der Pool-Regel, K3 um Guide-Details, Bestätigungsliste Spike, Wurf für `/tag` in der Route; AD7
  war durch V1 schon gelöst. Prompt in Anhang P deckt Runden 18 und 19 ab.
- 22.12.2026: Cursor-Nachprüfung Runden 18/19 (`docs/cursor-nachpruefung16-crawl-geschwindigkeit-plan-2026-12-21.md`):
  **„umsetzungsreif: ja“** – H1–H4, V1, AD1–AD7 eingearbeitet, Metadaten-Tabelle vollständig, V1 trifft `event:slug:` und
  `event:id:`, Gruppe 1 kann mit Etappe A allein live gehen. AE1 niedrig (Schritt 0 ohne `/ausstellungen`) eingearbeitet.
  Plan wartet auf Freigabe (inkl. V1 und E14).
- 22.12.2026: **Freigabe durch den Auftraggeber** („Ja, freigeben“), einschließlich V1 (Proxy-Merker für Events
  leeren), E14 (Livegang in Etappen A/B/C) und der Präzisierung F5 (geänderte Seite beim nächsten Abruf aktuell, andere
  Seiten ≈ 10 Minuten nach dem ersten Abruf). Vorher Hauptbranch gemergt (0650290), Tests grün (Web 1.329,
  Python 1.450). Beginn Schritt 0.
- 22.12.2026: **Schritt 0, Live-Teil** (`docs/messung-crawl-geschwindigkeit-2026-12-22.md`, 14 Routen-Typen × bis zu 10
  Adressen, je zwei Abrufe): alle Detailseiten `postponed`/`no-store`; 1. Abruf Median 144–624 ms (Event nah 498, fern
  624, Max 2,7 s; Guide-Stadtteil Max 3,1 s), 2. Abruf 135–346 ms. Gespeicherte Seiten 18–33 ms. **Proxy-Zeit** (unbekannte
  Adresse, 404 aus `proxy.ts`): Event Median 52 ms, Ort 111 ms → kalte Proxy-Prüfung ≈ 30 bzw. ≈ 80–90 ms; das Ziel
  ≤ 150 ms beim seltenen Abruf ist erreichbar (G5 erledigt, keine Anpassung). **Beleg für E4:** `/morgen`,
  `/ausstellungen`, `/impressum` (heute `expire` 3600) kamen nach über einer Stunde ohne Abruf `REVALIDATED` mit
  1,4–2,5 s. `/ausstellungen` ist vorgerendert (wie `/heute`), bleibt außerhalb. Empfehlung: E13 bleibt unverändert.
  **Lokaler Teil blockiert:** `npm run build` scheitert lokal an `/wochenende` (vom Hauptbranch): `sensibelIdsLaden()`
  braucht `SUPABASE_SERVICE_KEY` (`dienstClient`), ohne ihn antwortet sie mit kurzem `cacheLife` (expire 120) → Next
  wertet das beim Vorrendern als ungespeicherte Daten außerhalb von Suspense. Auf dem Server ist der Schlüssel gesetzt.
  Rückfrage an den Auftraggeber (F1 sah vor, den Dienst-Schlüssel lokal nicht zu setzen).
- 22.12.2026: **Schritt 1 umgesetzt** (Commit 5128ad7, nicht gepusht): `/karte/` in `ROBOTS_GESPERRT`, Test „sperrt
  /karte/ für alle Crawler“. **Abweichung von E6:** `Cache-Control: public, max-age=86400` nur für
  `/karte/region.pmtiles`, `/karte/fonts/*`, `/karte/sprites/*`, **nicht** für `/karte/maplibre-gl-worker.mjs` – der Worker
  wird bei jedem Build aus `node_modules` kopiert (`scripts/karte-worker.mjs`), heißt immer gleich und muss zur
  MapLibre-Version im Bundle passen; ein Tag Browser-Cache könnte nach einem Update die Karte einen Tag lang brechen.
- 22.12.2026: **Entscheidung Auftraggeber:** Code-Fix statt Dienst-Schlüssel lokal. `sensibelIdsLaden()` speichert
  ohne Dienst-Schlüssel normal lang (`cacheLife` 300/600/3600, Rückgabe weiter `null`), bei Lesefehler weiter kurz;
  Test `tests/sensibel-ids.test.ts` (Commit 13a6be8). Auf dem Server ändert sich nichts (Schlüssel gesetzt). F1 bleibt:
  lokal nur `SUPABASE_URL`/`SUPABASE_KEY`.
- 22.12.2026: **Schritt 0, lokaler Teil abgeschlossen** (Tabelle in `docs/messung-crawl-geschwindigkeit-2026-12-22.md`):
  Build 83 s; lokal rendern Detailseiten in 50–115 ms (1. Abruf Median), warm 46–67 ms; live warm 135–346 ms → der
  Server rechnet ≈ 3× langsamer, das Rendern bei jedem Abruf ist die Ursache. Proxy-Prüfung lokal wie live ≈ 40/80 ms.
  **Ergebnis Schritt 0: E13 bleibt unverändert; Proxy-Prüfung ist kein eigener Punkt (G5).** Weiter mit Schritt 2.
- 22.12.2026: **Schritt 2 – Spike Event-Detail** (lokaler Produktions-Build gegen Live-Daten, nur lesend; Hauptbranch
  war schon gemergt, keine neuen Commits). Zeilenangaben neu bestätigt, nur verschoben: `eventLaden` jetzt `daten.ts`
  Z. 329–355 (Plan: 323–347), Tag Z. 333 (327), Fernpool-Fehlerpfad Z. 310–313 (304–307). Umgesetzt (Commit „Spike-Stand“,
  nicht gepusht): Profil `seite`, `lib/seiten-speicher.ts` (Pool-Regel, Tag-Helfer), `eventEinzelnLaden`, `rahmenDaten()`
  + Rahmen, `magazinVerweiseLaden` + Magazin-Routen, Einzel-Tag-Regel in `web/lib` (eventOrtLink, eventQuellenLaden,
  ortZeileAbfragen, programmLaden in Blöcken, ortLaden, spielstaetteLaden, reiheLaden), Event-Seite mit Startmenge,
  `ensureStatic = "navigation"`, `EventSeiteGespeichert`, `eventMetaDaten`. Messung (Test-Route und Log-Zeilen nur im
  Spike, nicht committet):
  | Punkt | Ergebnis |
  |---|---|
  | 1 Build | grün, 55–58 s; Event-Route „10m / 2w“, Startmenge 50 Seiten. Nebenwirkung: Seiten, deren einziger kurzer Lader der Rahmen war (`/impressum`, `/datenschutz`, `/event-melden`), tragen jetzt ebenfalls 2 Wochen |
  | 2 erster Abruf | nah 200, 2,2 s (kalt) bzw. 0,5–0,9 s, H1/Termin/JSON-LD im HTML; fern (Holiday on Ice 02.04.2027) 1,6 s mit „Uhrzeit wählen“ und ähnlichen Events; Datenpaket (`RSC: 1`) 200, enthält Titel und Termin |
  | 3 zweiter Abruf | `HIT`, 5–11 ms, Kopf genau `s-maxage=600, stale-while-revalidate=1209000` |
  | 4 Ablage, Tags | **`<distDir>/server/route-cache/APP_PAGE/<Build-Kennung>/$/event/<kat>/<slug>.{html,meta,segments}`**, ≈ 180 KB je Seite (Startmenge: `server/app/event/…` mit `.rsc`). Tags genau `events`, `orte`, `magazin-verweise`, `event-slug-…`, `event-<id>`, `event-seite-<id>`, `ort-<id>` – kein `magazin`; `cacheControl` 600/1209600 |
  | 5 > 1 h | nicht mehr gemessen (durch 6/8 überholt) |
  | **6 Neustart** | **nicht erfüllt:** nach Neustart rendert Next jede zur Laufzeit erzeugte Seite neu (Debug-Log: Arbeitsspeicher leer, Platte nicht gelesen) |
  | 7 a–d | erfüllt: a) nur die geänderte Seite `MISS` (359 ms), liest Event, Ortslink, Ticket-Quellen neu (K1), andere `HIT`; b) `events` 'max' → andere Seite `STALE` 15 ms, dann `HIT`; c) `events` expire 0 → alle kalt (0,4–1,2 s); d) Magazin-Verwerfen → mit/ohne Verweis `STALE`, schnell |
  | 7 e | wegen 6 ohne Aussage (nach Neustart ohnehin neu gerendert) |
  | **8 Verdrängung** | **nicht erfüllt:** nach 300 erzeugten Seiten kommen die ältesten `MISS` (neu gerendert), neuere `HIT` |
  | 9, 10 | nicht gemessen (Rückfrage zuerst) |
  | 11 gespeicherte 404 | Next **speichert** die 404 (Status 404, 14 Tage, Tags `events`, `orte`, `event-slug-…`); ohne Verwerfen bleibt sie 404; nach `event-slug-<slug>` expire 0 sofort 200 mit richtigem Titel (Seite, Metadaten, Einzel-Lader neu gelesen). Slug-Tag bestätigt nötig |
  | 12 Build-Dauer | vorher 83 s (Schritt 0), nachher 55–58 s – keine Verlängerung messbar |
  **Ursache 6/8 (Quelltext Next 16.4.6, `server/lib/incremental-cache/file-system-cache.js`):** `set()` schreibt die
  Datei `.rsc` nicht, wenn die Route mit PPR läuft (Z. 426: `!ctx.isRoutePPREnabled`; mit `cacheComponents` immer),
  `get()` liest sie aber für jede vollständig statische Seite ohne `postponed` (Z. 225–226); der Lesefehler landet im
  `catch` → `null` → neu rendern. Ausgeliefert wird damit nur aus dem Arbeitsspeicher (`cacheMaxMemorySize`, Standard
  50 MB ≈ 220 Event-Seiten). **E4/E10 („ausgeliefert aus der Platte“) tragen so nicht.** Rückfrage an den Auftraggeber.
  **Zweiter Befund (Pool-Zeitüberschreitung):** Zweimal lief die Pool-Abfrage beim kalten Start in die
  `statement_timeout` von Supabase (anon 3 s; direkt gemessen sonst 0,4–1 s je Seite, auch 9 Pools parallel fehlerfrei).
  `eventPoolLaden` speichert dann Beispieldaten mit normalem Takt (bis 10 min); die Pool-Regel wirft richtig (500 statt
  gespeicherter Beispielseite), aber jede neue Event-Seite liefert so lange 500. Heute zeigt die Website im selben Fall
  10 Minuten Beispieldaten. Vorschlag: kurzer Takt bei Fehler im Pool (Rückfrage).
- 22.12.2026: **E15 Eigener Seiten-Speicher** (Entscheidung des Auftraggebers nach der Rückfrage zu Spike-Punkt 6/8).
  `web/cache-speicher.cjs` + `cacheHandler` in `next.config.ts`, Tests `tests/cache-speicher.test.ts` (10, grün).
  Spike mit Speicher (lokaler Produktions-Build, Live-Daten nur lesend):
  | Punkt | Ergebnis |
  |---|---|
  | 1 Build | grün, 58 s, keine Warnung (Dateizugriffe mit `turbopackIgnore`, sonst verfolgt Turbopack das ganze Projekt) |
  | 8 Verdrängung | erfüllt: 300 Laufzeit-Seiten erzeugt (132 s, alle 200), danach Nr. 0, 1, 2, 50, 299 `HIT` in 5–11 ms |
  | 6 Neustart | erfüllt: nach Neustart Nr. 0, 1, 50, 150, 299 `HIT` (45–273 ms, erster Abruf liest von der Platte), Datenpaket (`RSC: 1`) `HIT` |
  | 7 e | erfüllt: `event-slug-…` vor dem Neustart verworfen → nach Neustart `MISS` (neu gerendert), dann `HIT`; Log „1 verworfene Tags … übernommen“ |
  | 9 Datenbank weg | erfüllt: Neustart mit unerreichbarer Datenbank – gespeicherte Seite `HIT`; nie erzeugte Seite 500, keine Datei angelegt |
  | Platz | 301 Seiten = 71 MB (≈ 236 KB je Seite, `.rsc` 46 KB) |
  Offen aus Schritt 2: Punkt 5 (> 1 h) und Punkt 10 (Guide-Zahlen-Fehler) – folgen mit der Umsetzung von Etappe A.
  Lint: neue Dateien sauber (`*.cjs` dürfen `require()`, Regel in `eslint.config.mjs`); der verbleibende Lint-Fehler
  in `components/cookie-banner.tsx` stammt unverändert vom Hauptbranch. Weiter offen: Befund Pool-Zeitüberschreitung
  (Rückfrage).
- 22.12.2026: **E16 Pool nach Lesefehler nur kurz speichern** (Entscheidung des Auftraggebers „Ja, kurz speichern“).
  `daten.ts`: `POOL_FEHLER_TAKT`, `poolFehlerTakt()`, Takt je Pfad in `eventPoolLaden`/`fernPoolLaden`; Tests
  `tests/pool-fehler-takt.test.ts` (6). Build grün (Event-Route weiter „10m / 2w“, `/heute` „10m / 1h“), 1.349 Tests
  grün (ein vorheriger Gesamtlauf hatte 3 Ausreißer in `ausblick-filter`/`social-jetzt-posten`, einzeln und im
  zweiten Gesamtlauf grün), TypeScript sauber.
- 22.12.2026: **Etappe A umgesetzt** (`ca2bd95`, nicht gepusht). `lib/admin/seiten-verwerfen.ts` (`eventsVerwerfen`,
  `orteVerwerfen`, `sammelTagNotfall`, `vorschlagFolgen`, `vorschlaegeVerwerfen`); alle sieben Admin-Routen nach der
  E5-Tabelle (Orts-Route liest vor Schließen/Zusammenlegen die Event-IDs seitenweise ohne Obergrenze, Lesefehler →
  Notfall); V1 `eventsZwischenspeicherVerwerfen()` in `lib/pfad-pruefung.ts`; `protokoll` liest für Orte `slug`;
  `reiheLaden` mit `events` (W6). Ergänzungen gegenüber der E5-Tabelle in Anhang Q. Tests:
  `tests/admin-seiten-verwerfen.test.ts` (26: Bausteine, jede Route und Aktion, Tag-Regel über `app/` und `lib/`,
  Magazin-Routen), `tests/seiten-speicher.test.ts` (18: Pool-Regel, Tag-Helfer, Einzel-Tag-Regel aus dem Quelltext,
  Rahmen, Vergleich `eventEinzelnLaden`/`eventLaden` mit Pool-, vergangenem, laufendem, fernem, abgelehntem, unbekanntem
  Event und Lesefehler, Startmenge, V1). Alle 1.393 Tests, TypeScript und Build grün; Laufzeitprobe: Event-Seite
  `MISS` → `HIT` (16 ms), Kopf 600/1209000, `/impressum` 600/1209000, `/heute` 600/3000. Hauptbranch eingemergt
  (ändert `web/` nicht). Cursor-Code-Prüfung: Anhang Q.
- **22.12.2026 – Etappe A: Cursor-Befunde CA1–CA5 eingearbeitet** (Bericht
  `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md`, „pushfähig: nein“; Commit ec32d44, Anhang R).
  CA1: `.rsc` wird über temporäre Datei + Umbenennen ersetzt (alte oder neue Datei ganz, keine Reste). CA4: bekannte
  Vorschlags-Art ohne Pflicht-IDs → Notfall. CA5: Slug des Ziel-Ortes beim Schließen/Zusammenlegen. CA3: Tests für
  Erneuerung, `'max'` nach Neustart, alle Orts-Aktionen einzeln, Pool-Regel der Event-Seite. 1.409 Tests und Lint grün,
  Build grün.
  **CA2 – Spike-Punkte gemessen** (lokal, `next start`, E15-Speicher):
  - Punkt 10: Guide-Zahlen-Fehler vorübergehend erzwungen (kurzer Takt 30/60/120 in `guideZahlen`). Neu erzeugte
    Event-Seite: Kopf `s-maxage=600, stale-while-revalidate=1209000`, zweiter Abruf `HIT` (11 ms). Ein kurzer innerer
    Takt kürzt weder Erneuerung noch Ablauf der Seite. Schalter wieder entfernt.
  - Punkt 5: drei Seiten um 16:13 erzeugt (`MISS` → `HIT`). Der Rechner ging danach in den Ruhezustand. Erster Abruf
    nach über einer Stunde: `STALE` mit alter Fassung (53–2.023 ms). Die Erneuerung im Hintergrund scheiterte, weil der
    Server-Prozess nach dem Aufwachen Supabase nicht erreichte (`fetch failed`). Next speicherte die alte Seite
    daraufhin erneut mit Takt 30 s und unverändertem Ablauf (`response-cache/index.js`, `retainPreviousCacheEntry`:
    `revalidate` = min(max(alt, 3), 30)), Besucher bekamen weiter die alte Seite ohne Fehler. Sobald die Verbindung
    stand, gelang die Erneuerung (19:43, `.meta` `revalidate 600, expire 1209600`, echter Inhalt), danach alle drei
    `HIT` mit 600/1209000 (10–25 ms). Keine `.tmp`-Reste im Seitenordner.
  Damit sind die Punkte 2–11 aus Schritt 2 erfüllt oder entschieden; E2 und E4 gelten als bestätigt. Nachprüfung durch
  Cursor: Anhang R.
- **23.12.2026 – Pool-Zeitüberschreitung live aufgetreten** (Meldung aus der Sitzung „Sitemap aufteilen“, Deploy
  5943124 um 09:24 UTC). 09:25–09:34 UTC lieferten Event-Seiten HTTP 200 mit „Event nicht gefunden“ (ohne H1 und
  JSON-LD), `/sitemaps/events.xml` 503; Supabase war von außen erreichbar (Pool-ähnliche Abfrage 1,06 s). Nach ≈ 10 min
  (Takt des Pools) war alles wieder richtig. Deutung, nicht am Server-Log bestätigt: Die erste Pool-Abfrage nach dem
  Neustart lief in die anon-Zeitgrenze (3 s), wie im Spike beobachtet. `eventPoolLaden` speicherte die Beispieldaten mit
  normalem Takt. Das kann nach jedem Deploy und jedem Neustart durch den Wächter passieren.
  **Bewertung:** E16 (in Etappe A, noch nicht live) behebt das Kernproblem: Nach einem Lesefehler gilt der Pool nur
  30/60/120 s, die Lücke schrumpft von ≈ 10 min auf ≈ 1 min. Etappe A behebt zusätzlich die falsche Antwort der
  Event-Seiten: Sie lesen nicht mehr aus dem Pool (`eventEinzelnLaden`). Bei Pool-Fehler antworten sie mit 500 und werden
  nicht gespeichert (Pool-Regel), statt 200 „nicht gefunden“ (für Suchmaschinen ein Soft-404). Die Startmenge ist
  schon beim Build erzeugt; scheitert dort der Pool, schaltet der Deploy nicht um. Die Sitemap bleibt bei Pool-Fehler
  503 (gewollt, `SitemapLadeFehler`), dann aber nur ≈ 1 min. Offen und nicht beschlossen: eine Wiederholung der
  Pool-Abfrage bei Zeitüberschreitung, die das Restfenster weiter verkleinern würde. Vorwärmen nach dem Deploy ist
  Etappe C. Ob E16 vorgezogen wird oder mit Etappe A kommt, entscheidet der Auftraggeber.
- **23.12.2026 – Nachprüfung CB1: Spike-Punkte 5 und 10 neu gemessen** (Bericht
  `docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md`, „pushfähig: nein“ wegen CB1). Die Werte vom
  22.12. (Ruhezustand, Build nicht unter Fehler) gelten nicht mehr als Beleg.
  - **Punkt 10:** Guide-Zahlen-Fehler vorübergehend erzwungen (`zaehlen()` → `null`, kurzer Takt 30/60/120), **auch
    beim Build**: `next build` mit `'navigation'` grün, Fehler beim Build 8-mal ausgelöst, Event-Route weiter 10m/2w.
    Laufzeit, zwei neue Seiten: `MISS` (586–2.608 ms) → `HIT` (11–18 ms), Kopf genau `s-maxage=600,
    stale-while-revalidate=1209000`. Fehler-Schalter danach entfernt, Build ohne ihn erneut grün. **Erfüllt.**
  - **Punkt 5:** Server lief durch, Rechner wach gehalten (Wanduhr und monotone Zeit je 3.900 s), kein Abruf während der
    Wartezeit. Drei Seiten um 10:00: `MISS` → `HIT` (7–15 ms, Vergleichswert Punkt 3). Um 11:05, je einmal: `STALE`, Kopf
    genau 600/1209000, **227–859 ms**; 15 s danach `HIT` (9–38 ms). Keine Fehler im Server-Log, keine `.tmp`-Reste.
  - **Ursache der längeren Antwortzeit** (Vergleichsmessung nach 11 min Pause, Abrufe 5 s auseinander): `/impressum`
    (der Proxy fragt dort keine Datenbank) `STALE` in 37 ms; Event-Seiten `STALE` in 61–157 ms; gleich danach `HIT` in
    5–10 ms. Der Mehraufwand ist die Pfad-Prüfung im Proxy: Sie merkt sich Event-Entscheidungen 10 min
    (`lib/pfad-pruefung.ts`, `TREFFER_MS`) und fragt danach Supabase (direkt gemessen 110–135 ms je Abfrage). Die 859 ms
    vom 11:05-Lauf kamen zusätzlich von drei gleichzeitig laufenden Erneuerungen (Abrufe direkt hintereinander).
    Ausliefern der gespeicherten Seite selbst bleibt schnell. Der Proxy ist heute live genauso und wird in diesem Plan
    nicht geändert.
  - **Bewertung:** Punkt 5 ist im Speicher-Teil erfüllt (`STALE` mit richtigem Kopf, Erneuerung gelingt). Die
    Antwortzeit liegt beim ersten Abruf nach über 10 min um die Proxy-Prüfung (≈ 50–150 ms) über Punkt 3. Die Abweichung
    legt diese Sitzung dem Auftraggeber zur Entscheidung vor (Schritt 2: „sonst Rückfrage mit den Messwerten“). Möglich
    wäre später ein längerer Proxy-Merker für gefundene Events; V1 leert ihn bei Admin-Änderungen ohnehin. Das ist
    nicht beschlossen.
- **23.12.2026 – Entscheidung des Auftraggebers zu Punkt 5 und E16:** Die längere Antwortzeit des ersten Abrufs nach
  über 10 min (Proxy-Prüfung, ≈ 50–150 ms) wird in Kauf genommen. Punkt 5 gilt damit als entschieden, die Punkte 2–11
  aus Schritt 2 als erfüllt oder entschieden, E2 und E4 als bestätigt. Der Proxy-Merker bleibt unverändert. Ein längerer
  Merker für gefundene Events wird erst nach der Live-Abnahme von Gruppe 1 anhand echter Antwortzeiten bewertet; zu
  klären wäre dabei, dass Änderungen aus dem Scraper-Lauf (Kategorie, Ausblenden) den Merker nicht leeren. E16 kommt mit
  Etappe A live, nicht als eigener Deploy. Zweite Nachprüfung durch Cursor, nur CB1: Anhang S.
- **23.12.2026 – Zweite Nachprüfung (CC1) und erweiterte Entscheidung des Auftraggebers** (Bericht
  `docs/cursor-nachpruefung-2-crawl-geschwindigkeit-etappe-a-2026-12-23.md`, „pushfähig: nein“ wegen CC1; Punkt 10 und
  der Speicher-Teil von Punkt 5 dort als belegt geführt). Die Entscheidung vom 23.12. nannte nur ≈ 50–150 ms
  (Proxy-Prüfung). Sie gilt jetzt ausdrücklich für den **lokal gemessenen** ungünstigen Fall: erster Abruf einer Seite
  nach über einer Stunde `STALE` in **227–859 ms**, auch wenn mehrere solche Seiten kurz nacheinander abgerufen werden.
  Die Zeit ist nicht je Seite zerlegt. Belegt ist nur der Anteil der Proxy-Prüfung (Vergleich nach 11 min mit 5 s
  Abstand: 61–157 ms gegen 37 ms bei `/impressum`). Zum Vergleich live heute (Schritt 0, 22.12.): Event-Seite 1. Abruf
  Median ≈ 0,5–0,6 s, Maximum 2,7 s, 2. Abruf ≈ 0,3 s. **Live gilt weiter das Ziel aus Abschnitt 3 und 7: TTFB ≤ 150 ms
  auch beim seltenen Abruf.** Die Live-Abnahme von Gruppe 1 misst ihn. Liegt er darüber, werden die Messwerte erneut
  vorgelegt; der Push hängt nicht davon ab. Punkt 5 gilt damit lokal als entschieden, die Punkte 2–11 aus Schritt 2 als
  erfüllt oder entschieden, E2 und E4 als bestätigt.
- **23.12.2026 – Pool-Zeitüberschreitung live zum zweiten Mal; Beispieldaten-Hinweis entfernt (Wunsch des
  Auftraggebers).** Nach dem Deploy ff0b4bc (12:57, Hauptbranch, nicht aus diesem Plan) stand auf allen Seiten etwa
  10 min „Vorschau mit Beispieldaten – die Supabase-Verbindung ist nicht konfiguriert oder nicht erreichbar“. Um 13:11
  war der Hinweis von selbst weg, Supabase war die ganze Zeit erreichbar (Pool-ähnliche Abfrage 1,3 s kalt, danach
  0,4–0,5 s). Der Auftraggeber hält den Hinweis eher für verwirrend als hilfreich. Er wird mit dem nächsten Deploy
  restlos entfernt: Komponente `DatenHinweis`, Einbindung im Root-Layout, Feld `beispielHinweis` in `RahmenDaten`, CSS
  `.daten-hinweis` (auch in `admin.css`). Test „Beispieldaten-Hinweis ist restlos entfernt“ in
  `tests/seiten-speicher.test.ts`. Die Tabelle „Rahmen“ in E4 (Zeile Beispieldaten-Hinweis) ist damit gegenstandslos.
  Bei Pool-Fehlern fehlen im Menü weiter nur kurz die Wochenzahlen.
- **23.12.2026 – Dritte Nachprüfung „pushfähig: ja“** (`docs/cursor-nachpruefung-3-crawl-geschwindigkeit-etappe-a-2026-12-23.md`).
  CC1 erledigt, Hinweis restlos entfernt. Die niedrigen Reste sind eingearbeitet: CD1 (Kommentare in `rahmen-daten.ts`
  und `globals.css`, Testmuster um `Daten-Hinweis`/`Beispieldaten-Hinweis` erweitert) und CD2 (E4, Tabelle Rahmen und
  G1 im Anhang als entfallen markiert).
- **23.12.2026 – Etappe A live** (Push 43de76d um 14:25, Deploy-Lauf 51343345220 grün: Build auf dem Server ohne neue
  Fehlerzeilen, Umschalten `.next-a` → `.next-b`, Website antwortet). **Live-Nachprüfung durch Claude** (nur lesende
  Abrufe von außen, 1 s Abstand; Skripte im Scratchpad der Sitzung):
  - Sitemaps: Index und 10 Teile HTTP 200 (`events` 1.320, `ausblick` 610 Adressen).
  - Startmenge (erste Einträge der Gruppe `events`): sofort `HIT`, Kopf genau `s-maxage=600,
    stale-while-revalidate=1209000`, H1, JSON-LD, `superEvent` bei Reihen-Terminen.
  - Erster Abruf zur Laufzeit (Ziel ≤ 700 ms): 410–599 ms `MISS`, volle Seite; zweiter Abruf (Ziel ≤ 150 ms): 18–90 ms
    `HIT`. Ferne Event-Seiten (Gruppe `ausblick`) ebenso (461–496 ms → 18–22 ms).
  - Datenpaket `RSC: 1`: nach der üblichen Weiterleitung auf `?_rsc=` `HIT` in 29–46 ms (HTML 21–22 ms).
  - Proxy: unbekannter Slug 404, falsche Kategorie 308 auf die richtige Adresse.
  - Vergangene Events (10.11.): Hinweis da, `noindex, follow`, danach `HIT`.
  - Inhalt: Canonical gleich der Adresse, robots-Meta, `BreadcrumbList`, Menü-Zahlen im gespeicherten Rahmen;
    Event mit „Erwähnt im Magazin“ `HIT` mit Kopf aus E4.
  - `/heute`, `/morgen`, `/ausblick`, `/impressum` aus dem Speicher; Start, Wochenende, Orte, Clubs wie bisher dynamisch.
  - Karte: `robots.txt` mit `Disallow: /karte/`, `/karte/region.pmtiles` `max-age=86400`, Worker weiter `max-age=0`.
  - Beispieldaten-Hinweis auf keiner Seite.
  **Seltener Abruf** (24.12., 12:02; die Messung am 23.12. um 15:37 brach an einem DNS-Fehler des Messrechners ab).
  Vier Seiten, seit 23.12. 14:28 nicht mehr von hier abgerufen, je eine neue Verbindung:
  - zwei `MISS` (619 und 1.057 ms): Nach Etappe A liefen zwei weitere Deploys (6b9715f um 14:48, b1ea15e um 15:21,
    Orte-Sitzung). Jeder Build leert die zur Laufzeit erzeugten Seiten. Das ist der in Abschnitt 3 und 7 beschriebene
    Fall „nach einem weiteren Deploy“: Die Startmenge bleibt `HIT`, eine nur zur Laufzeit erzeugte Adresse liefert beim
    ersten Abruf die volle Seite und ist ab dem zweiten `HIT`. **Erfüllt.**
  - zwei `STALE` (Zeit bis zum ersten Byte 144 und 300 ms; nach dem letzten Deploy schon einmal von dritter Seite
    abgerufen). Gleich danach `HIT` in 89–213 ms; `robots.txt` als Vergleich für den Verbindungsaufbau von hier in
    67–107 ms. **Ziel ≤ 150 ms nur bei einer der zwei Seiten erreicht.** Nach der Entscheidung vom 23.12. werden diese
    Werte dem Auftraggeber vorgelegt.
  **Neuer Befund L1 (Bewertung für Etappe C):** Am 23.12. gab es fünf Deploys. Jeder macht alle zur Laufzeit erzeugten
  Event-Seiten wieder kalt (erster Abruf 0,4–1,1 s). Das nächtliche Vorwärmen (E11) hilft nur bis zum nächsten Deploy
  am Tag. Vorschlag für Etappe C: zusätzlich nach jedem Deploy vorwärmen (Sitemap-Gruppen `events` und `ausblick`, im
  Takt wie E11). Den Seitenordner beim Deploy mitzunehmen kommt nicht in Frage: Die gespeicherten Seiten verweisen auf
  die Dateien des alten Builds. Nicht beschlossen.
  **Noch offen für die Abnahme von Gruppe 1** (braucht Admin-Änderungen des Auftraggebers): Admin-Änderung an einem
  Event, Kategorie-Wechsel, Ablehnen und Wiederherstellen, `zuordnung_loesen`, Magazin-Korrektur, Neustart ohne Deploy.
  **Datenfund (nicht dieser Plan):** In der Sitemap `events` steht eine IHK-Testveranstaltung („… bitte nicht anmelden …
  testxd01“, 24.12.), Quelle Scraper.
- **24.12.2026 – Befund L2: Platz auf dem Server.** Laut Deploy-Log sind die Build-Ordner schon heute je 450–550 MB groß
  (`web/.next-a`, `web/.next-b`, 23.12.). `.next-a` wuchs zwischen 13:48 und 14:21 im Betrieb um ≈ 80 MB. Eine
  gespeicherte Event-Seite belegt ≈ 236 KB (Spike, `.html` + `.rsc` + `.meta`). Bei voller Nutzung (≈ 1.930 Adressen in
  `events` + `ausblick`) kommen ≈ 450 MB je Ordner dazu, und zwar in **beiden** Ordnern: Der nicht aktive Ordner behält
  seine Seiten bis zum nächsten Build. Mit Etappe B (Orte, Guides, Reihen ≈ 1.300 Adressen) kommen weitere ≈ 300 MB je
  Ordner dazu. Abgelaufene Einträge räumt Next nicht von der Platte. Der freie Platz bzw. die Quote des Managed VServers
  ist von hier nicht einsehbar. Vor Etappe B klären: freier Platz (Timme-Oberfläche oder `df -h ~` im Deploy-Log), dazu
  ggf. eine Aufräumregel im Deploy (Seitenordner `server/route-cache` des **nicht** aktiven Ordners leeren; er wird beim
  nächsten Build ohnehin neu angelegt). Nicht beschlossen.
- **29.12.2026 – Cursor-Prüfung des Live-Stands** (`docs/cursor-pruefung-crawl-geschwindigkeit-live-etappe-a-2026-12-24.md`,
  „Live-Betrieb verlässlich: ja“, LV1–LV8: vier mittel, vier niedrig, keiner verlangt eine Code-Änderung).
  **LV1, seltener Abruf zerlegt** (29.12., von außen über den Anschluss des Messrechners, je Abruf neue Verbindung mit
  curl, Spalten DNS / TCP / TLS / „Server“ = TLS fertig bis erstes Byte, also eine Laufzeit plus Serverzeit).
  Zehn zufällige Event-Adressen aus `events` und `ausblick` (Startwert 4711, ohne die ersten 60), alle `STALE`:
  „Server“ 113–326 ms (Median ≈ 150 ms), TCP-Aufbau als Maß der Laufzeit 34–132 ms. Zweiter Abruf `HIT`: „Server“
  78–132 ms. `robots.txt`: „Server“ 87–116 ms. Gesamt bis zum ersten Byte mit neuer Verbindung: auch `robots.txt`
  250–380 ms. Folgerung: Mit Verbindungsaufbau erreicht von diesem Anschluss **keine** Adresse 150 ms, auch keine
  statische Datei. Das Ziel aus Abschnitt 3 und 7 ist nur als Zeit auf bestehender Verbindung messbar. Ohne die Laufzeit
  braucht der Server für den seltenen Abruf ≈ 20–260 ms (Median ≈ 100 ms), für `HIT` ≈ 0–60 ms. Der Mehraufwand passt zur
  kalten Proxy-Prüfung (Merker 10 min) und zum Lesen von der Platte. Eine Messung auf dem Server selbst (gegen
  127.0.0.1:3847, Vorschlag LV1) braucht SSH; das hat nur der Deploy-Job. Liegt dem Auftraggeber zur Entscheidung vor.
  **LV2:** Die zwei `MISS` vom 24.12. bleiben Beleg für den kalten ersten Abruf. Der Abnahmepunkt „nach einem weiteren
  Deploy“ gilt erst als erfüllt, wenn nach dem nächsten Deploy die Startmenge sofort `HIT` ist und eine benannte
  Laufzeit-Adresse beim ersten Abruf voll und beim zweiten `HIT` kommt. Die Bewertung „Erfüllt“ vom 24.12. ist damit
  zurückgenommen.
  **LV3:** Offen-Liste ergänzt um seltenen Abruf, Vorwärmen (Etappe C) und den Search-Console-Live-Test einer
  Guide-Seite (Karte).
  **LV4 (zu L2):** `df -h` im Deploy-Log liefert auf dem Server keine Ausgabe. Den freien Platz zeigt nur die
  Timme-Oberfläche (Auftraggeber). Ein Aufräumen des inaktiven Seitenordners ist nur sicher: in `deploy.yml` nach
  erfolgreichem Umschalten und Antwortprüfung, nur `server/route-cache` des dann inaktiven Ordners, nie `cache/`
  (Tag-Datei), nie `BUILD_ID` oder `server/app` (Rückfall-Ordner), nicht in `website.sh`. Gehört in den Plan zu Etappe B.
  **LV5 (zu L1):** Vorwärmen nach jedem Deploy widerspricht F4/E11. Braucht eine neue Entscheidung bei Etappe C (gleiche
  `concurrency`-Gruppe wie der Deploy, Start nach Umschalten, Abbruch bei neuem Deploy, eine Anfrage gleichzeitig).
  **LV6:** Tag-Datei je Build-Ordner, beim Ordnerwechsel lädt der Prozess die Tags des Vorlebens; 15 Tage begrenzen sie,
  neue Seiten sind jünger. Beim nächsten Blick ins Website-Log die Zeile „Seiten-Speicher: … übernommen“ und die
  Dateigröße notieren.
  **LV7:** Die erste `STALE`-Antwort kann Rahmenzahlen von vor der Erneuerung zeigen (Stichprobe: 116/20/19/21/5 statt
  118/20/14/26/4). Folge von `stale-while-revalidate` (E4), Uhrzeit- und Tagestexte rechnet ohnehin der Browser (E3).
  Bekannt, keine Änderung.
  **LV8:** Neustart ohne Deploy bleibt offen; dabei im Website-Log auf „`.rsc` … nicht geschrieben“ achten.
- **29.12.2026 – Doku-Deploy 7f76812 als Probe „nach einem weiteren Deploy“ (LV2)** (10:51, Umschalten `.next-b` →
  `.next-a`, keine Fehlerzeilen). Gleich danach: Startmenge (drei erste Adressen der Sitemap `events`) sofort `HIT`,
  Kopf 600/1209000, H1, JSON-LD. Zwei benannte Laufzeit-Adressen
  (`/event/kultur/quiz-me-baby-one-more-time-das-rheinische-landesthea-2026-12-30`,
  `/event/kultur/workshop-kunst-aber-wie-fuer-erwachsene-k21-staendehaus-2027-01-08`): erster Abruf `MISS` mit voller
  Seite (581/584 ms), zweiter `HIT`. **Erfüllt.** Die Zeiten dieses Tages (auch `HIT` 115–512 ms) gehen auf den
  Anschluss des Messrechners zurück: `robots.txt` schwankte auf derselben Verbindung zwischen 66 und 503 ms.
- **29.12.2026 – Befund L3 (hoch): Seitenordner wächst weit über die Schätzung aus L2.** Laut Deploy-Log war der bis
  dahin aktive Ordner `web/.next-b` **3,5 GB** groß (23.12.: 499 MB), nach sechs Tagen Betrieb. Ursache: Gespeichert
  wird jede **abgerufene** Event-Adresse, nicht nur die der Sitemap. In der Datenbank stehen 13.682 Event-Adressen (davon
  8.490 vergangene, die Crawler weiter abrufen; Seiten vergangener Events sind 200 mit `noindex`). 3 GB ÷ ≈ 236 KB je
  Seite ≈ 12.700 Seiten, also fast alle. Die Schätzung in L2 (≈ 1.930 Adressen, ≈ 450 MB) war falsch. Obergrenze je
  aktivem Ordner heute ≈ 13.700 × 236 KB ≈ 3,2 GB plus Grundbestand, wachsend mit jedem neuen Event (vergangene Events
  bleiben in der Datenbank). Der inaktive Ordner behält seinen Stand bis zum nächsten Build in ihn (der räumt
  `server/` und damit den Seitenordner). Ohne Deploy wächst der aktive Ordner weiter. Der freie Platz auf dem Server ist
  unbekannt (`df` liefert nichts). **Sofort:** Auftraggeber liest den freien Platz in der Timme-Oberfläche ab.
  **Lösungsrichtungen (nicht beschlossen, brauchen Plan-Ergänzung und Cursor-Prüfung):** (a) Seiten vergangener Events
  ab Tag 30 (`noindex`) nicht mehr speichern; (b) regelmäßiges Aufräumen alter Einträge im aktiven Seitenordner (ein
  fehlender Eintrag wird beim nächsten Abruf neu erzeugt); (c) Aufräumen des inaktiven Ordners nach dem Umschalten
  (LV4); (d) kleinere Einträge (je Seite liegen HTML, `.rsc` und Segment-Dateien).
- **29.12.2026 – Abschnitt 9 (Etappe A2, Aufräumen des Seiten-Speichers) als Vorschlag ergänzt** auf Wunsch des
  Auftraggebers („direkt eine Aufräumlogik integrieren, damit wir das Projekt sauber abschließen“; ≈ 20 GB frei, kein
  akuter Platzmangel). E17–E21, Fragen Q-A2-1/Q-A2-2, Cursor-Prüfauftrag Anhang V. Nicht freigegeben, nichts gebaut.
- **29.12.2026 – Etappe A2 vom Auftraggeber freigegeben** (R2 7 Tage, E20 mit), „aber bitte Prompt für Cursor-Prüfung“:
  Planprüfung nach Anhang V vor dem Bau.
- **29.12.2026 – Cursor-Planprüfung Etappe A2** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a2-plan-2026-12-29.md`,
  „Plan baubar: nein“; AP1 hoch, AP2–AP4 mittel, AP5–AP8 niedrig). Abschnitt 9 überarbeitet: **AP1** R1 löscht
  `noindex`-Seiten unabhängig von der Abrufhäufigkeit, sobald die letzte Erneuerung > 15 min zurückliegt (Datei-Zeit =
  letzte Erneuerung, nicht erstes Speichern); Folge „meist `MISS`“ benannt, Erwartung an das Log gebunden. **AP2**
  Schutz aller Einträge mit `server/app/<Pfad>.html`, nicht nur der Startmenge; Abnahme mit `/heute` oder `/impressum`.
  **AP3** E19a Arbeitsspeicher; `noindex`-Abnahme nach Neustart (zugleich LV8). **AP4** Zeitgeber nur außerhalb von
  `NEXT_PHASE=phase-production-build` und mit `BUILD_ID`. **AP5** Sätze zur Ablage an den Quelltext angepasst
  (Segmente, Rückfall auf `server/app`, `routeCacheLastModified`). **AP6** asynchron, `setImmediate` je Eintrag, zwei
  Prüfungen, Restfenster benannt. **AP7** Abbruch-Satz und Platz von E20 im Erfolgszweig vor der Kartenprüfung, mit
  Bedingungen für `$AKTIV`. **AP8** Rückweg E20, Abnahme um Tag-Datei, vorgerenderte Seite und Neustart ergänzt.
  Nachprüfung: Anhang W.
- **29.12.2026 – Cursor-Nachprüfung Etappe A2** (`docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a2-plan-2026-12-29.md`,
  „Plan baubar: ja“): AP1–AP8 erledigt; AQ1 (niedrig, `BUILD_ID` schon vor den statischen Seiten geschrieben) in E17
  korrigiert. Bau beginnt (Freigabe des Auftraggebers vom 29.12.).
- **29.12.2026 – Etappe A2 gebaut (lokal, nicht gepusht).** `web/cache-speicher.cjs`: Aufräumen nach E17–E21
  (Schalter `AUFRAEUMEN_AKTIV`). Abweichung von E21: Die Logzeile nennt die Zahl der bleibenden Einträge, nicht ihre
  Größe (dafür müsste jeder Lauf alle Segment-Ordner messen; die Größe zeigt das Deploy-Log). `.github/workflows/deploy.yml`:
  E20 im Erfolgszweig nach „Website antwortet“, Ersatzwege für den freien Platz. Tests:
  `web/tests/cache-speicher-aufraeumen.test.ts` (14 Fälle, davon 2 Quelltext-Prüfungen gegen Next), Trockenlauf
  `web/deploy/deploy-trockenlauf.sh` um M (Löschen nach Erfolg, Rückfall-Ordner heil) und N (Rückfall löscht nichts)
  ergänzt, alle Fälle grün. Web-Tests 1.448 grün, ESLint und tsc ohne Befund. Neue `path.join` mit `turbopackIgnore`
  (sonst „Dynamic filesystem access“ im Build).
  **Lokale Probe** (`next build` + `next start` auf Port 3999, Supabase-Schlüssel nur geladen): Build-Log ohne
  Aufräum-Zeile. Fünf Seiten erzeugt (Startmenge, zwei Laufzeit-Seiten, vergangenes Event mit `noindex`, `/impressum`),
  Alter gesetzt (noindex 1 Stunde, eine Laufzeit-Seite 8 Tage). Erster Lauf von selbst nach 15 Minuten: „Seiten-Speicher
  aufgeräumt: 2 Einträge (noindex 1, 7 Tage 1, abgelaufen 0), … 1 bleiben, geschützt 2, 0.0 s“. Dateien der beiden
  gelöscht, übrige und Tag-Datei vorhanden. Nach Neustart: noindex-Seite und 8-Tage-Seite erst `MISS`, dann `HIT`;
  frische Seite, Startmenge und `/impressum` `STALE` (über 10 min alt), dann `HIT`. Nächster Schritt: Cursor-Code-Prüfung
  (Anhang X).
- **29.12.2026 – Cursor-Code-Prüfung Etappe A2** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a2-code-2026-12-29.md`,
  „pushfähig: nein“; AC1 mittel, AC2/AC3 niedrig). **AC1:** `eintragLoeschen` misst die Größen jetzt vor der letzten
  Prüfung; Prüfung (`statSync`, Datei-Zeit unverändert) und Löschen der `.html` (`unlinkSync`) folgen synchron
  aufeinander, ohne dass anderer Code des Prozesses dazwischen läuft. Restfenster nur noch ein Umbenennen, das der
  Thread-Pool genau in diesem Augenblick abschließt (folgenlos, der nächste Abruf erzeugt den Eintrag neu). Neuer Test
  „Erneuerung während der Größenmessung“. **AC2:** `noindex` wird vor R3/R2 geprüft und gezählt; Test „alte
  noindex-Seite“. **AC3:** Zeitgeber-Test prüft `unref` beider Zeitgeber und den 6-Stunden-Takt. Web-Tests 1.450 grün,
  ESLint ohne Befund, Trockenlauf A–N grün, `next build` grün (ohne „Dynamic filesystem access“, ohne Aufräum-Zeile).
  Nachprüfung: Anhang Y.
- **29.12.2026 – Cursor-Nachprüfung Code Etappe A2** (`docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a2-code-2026-12-29.md`,
  Stand 568d89d, „pushfähig: ja“): AC1–AC3 erledigt, keine neuen Befunde. Präzisierung übernommen: Next schreibt die
  `.html` einer Laufzeit-Seite mit `writeFile`, nicht per Umbenennen – Kommentar in `eintragLoeschen` angepasst (nur
  Kommentar). Push wartet auf die Freigabe des Auftraggebers.
- **29.12.2026 – Etappe A2 live** (Push 5f33c01 nach Freigabe des Auftraggebers, Deploy 13:08–13:09). Deploy-Log:
  Umgeschaltet `.next-b` → `.next-a`, „Website antwortet“, „Gespeicherte Seiten im inaktiven Ordner .next-b gelöscht
  (40M)“, keine Fehlerzeilen. Der 3,5-GB-Stand aus L3 war schon vorher weg: Der Deploy 1a53646 einer anderen Sitzung
  (11:37) hatte in `.next-b` gebaut. Ordner vor diesem Deploy: `.next-a` 496 MB, `.next-b` 523 MB. **Freier Platz:**
  auch die Ersatzwege (`df -Ph`, `stat -f`) liefern auf dem Server nichts („nicht ermittelbar“); bleibt die
  Timme-Oberfläche (laut Auftraggeber ≈ 20 GB frei). Live-Probe gleich danach: Startmenge (zwei Adressen), `/impressum`
  und `/heute` sofort `HIT`; zwei Laufzeit-Seiten erst `MISS` (349/521 ms) mit voller Seite, dann `HIT`. Erster
  Aufräumlauf ≈ 13:24 im Website-Log (nur über Deploy- oder Diagnose-Job sichtbar), Prüfung beim nächsten Deploy.
- **29.12.2026 – Diagnose-Lauf 14:01** (nach Freigabe des Auftraggebers): Website antwortet (HTTP 200), letzter Start
  13:09:24 aus `.next-a`. Die letzten 30 Zeilen des Website-Logs zeigen keine Aufräum-Zeile, sondern sechs Pool-Fehler
  „Event-Pool nicht ladbar (… statement timeout)“ – Zeitüberschreitungen der Datenbank, Zeitpunkt unbekannt (Next schreibt
  keine Uhrzeit), nach 13:09. Gegenprobe 14:02: Startseite, `/heute`, `/ausblick`, `/entdecken` und eine Event-Seite 200
  ohne Beispiel-Events, gespeicherte Seiten `STALE`, drei Abfragen der Events direkt bei Supabase 0,14–0,19 s – also
  vorübergehend; E16 hat gegriffen (Event-Seiten werfen, gespeicherte Fassung bleibt). Ursache nicht geklärt (möglich:
  gleichzeitige Arbeit an der Tabelle `events` aus einer anderen Sitzung). Das Aufräumen greift nicht auf die Datenbank
  zu. Damit Aufräumläufe und Pool-Fehler künftig sichtbar sind: `diagnose.yml` zeigt zusätzlich die letzten zehn
  „Seiten-Speicher“-Zeilen mit Zeilennummer, die Zahl der Pool-Fehler und die Zeilenzahl des Logs (nur lesen).
- **29.12.2026 – Doku-Deploy b269c40 (14:04–14:05) und erweiterte Diagnose (14:06).** Deploy: `.next-a` → `.next-b`,
  „Gespeicherte Seiten im inaktiven Ordner .next-a gelöscht (65M)“. Diagnose: **erster Aufräumlauf im Log** (Zeile 16626,
  nach dem Start 13:09:24, also ≈ 13:24): „Seiten-Speicher aufgeräumt: 0 Einträge (noindex 0, 7 Tage 0, abgelaufen 0),
  0.0 MB frei, 37 bleiben, geschützt 29, 0.0 s“ – 15 Minuten nach dem Deploy gab es noch nichts zu löschen; erwartet.
  Tag-Datei je Start übernommen (14 Tags, LV6). **Pool-Fehler:** 1.708 Zeilen „Event-Pool nicht ladbar“/„Events konnten
  nicht geladen werden“ im ganzen Log (seit Beginn des Logs, alle Zeiträume), davon drei Lade-Warnungen zwischen 13:09
  und 14:05 (Zeilen 16627, 16869, 16885), jeweils Supabase „statement timeout“. Gegenmessung 14:07: Abfrage des Pools in
  vier Seiten 0,16–1,58 s. Kein Zusammenhang mit dem Aufräumen (nur Dateien, 0,0 s). Die gelegentlichen
  Zeitüberschreitungen der Datenbank sind ein eigener Befund außerhalb von A2 (Vorschlag: Ursache und Dauer der
  Pool-Abfrage untersuchen – Index, Spaltenumfang, Zeitgrenze der Rolle).
- **29.12.2026 – Untersuchung der Pool-Zeitüberschreitungen** (Auftrag des Auftraggebers; Hinweis von ihm: zur selben
  Zeit liefen evtl. Deploys oder SQL). Ohne Zugang zu den Datenbank-Statistiken (kein Token in `secrets/supabase.env`
  für `inspect db`), daher von außen mit dem Lese-Schlüssel der Website gemessen, Pool-Abfrage exakt nachgestellt
  (gleiche Spalten, Filter, Sortierung, 1000er-Seiten; 3.019 Events = 3 Seiten à ≈ 2 MB):
  | Lage | Seite 1 | Pool gesamt |
  |---|---|---|
  | nach ≈ 20 min ohne eigene Abfrage | 2,08 s | 3,0 s |
  | nach 4 min ohne Abfrage (nur kurze Spalten) | 0,85 s | – |
  | gleich danach (warm) | 0,18–0,45 s | 0,6–0,9 s |
  | 8 bzw. 15 Pools gleichzeitig | – | 1,3–3,5 s, keine Fehler |
  Kleine Abfrage (`select id limit 1`) auch kalt 0,04–0,11 s; die Verzögerung liegt also in der Ausführung der großen
  Abfrage (Daten nicht im Speicher der Datenbank), nicht in Verbindung oder Übertragung. Die Zeitgrenze der Rolle `anon`
  ist 3 s je Anweisung (Befund aus dem Spike, 21.12.). Folgerung: Die erste Pool-Abfrage nach einer Pause liegt schon
  ohne fremde Last bei ≈ 2 s; kommt Last hinzu (SQL im Editor, Scraper, Magazin-Job, Build eines Deploys, Neustart mit
  vielen gleichzeitigen Ladern), reißt sie die 3 s. Deploys selbst haben heute keine Fehlerzeile während des Builds
  erzeugt (Deploy-Log „Neue Fehlerzeilen … 0“ bei allen sechs Deploys); zeitlich eingrenzen lässt sich der Rest nicht,
  weil Next die Warnungen ohne Uhrzeit schreibt. RLS blendet abgelehnte Events für `anon` aus (Zählung 13.658 mit und
  ohne `abgelehnt=eq.false`).
  **Vorschlag (nicht beschlossen):** (a) Ein zweiter Versuch nach ≈ 1 s bei „statement timeout“ in den Pool-Ladern
  (zweiter Lauf trifft warme Daten, ≈ 0,3 s); (b) Uhrzeit in den Warnzeilen der Lader; (c) Diagnose zählt Pool-Fehler je
  Start-Abschnitt; (d) Auftraggeber sieht im Supabase-Dashboard (Reports → Database, Query Performance) nach Last um
  13:24–14:00 oder legt ein CLI-Token an. Nicht empfohlen: die Zeitgrenze von `anon` anheben (der Schlüssel ist
  öffentlich, längere Abfragen von außen würden möglich).
- **29.12.2026 – Etappe A3 entworfen** (Auftraggeber: „Ja, ausarbeiten“): Abschnitt 10 (E22–E26, Q-A3-1 bis Q-A3-3),
  Prüfauftrag Anhang Z. Nicht freigegeben, nichts gebaut.
- **29.12.2026 – Meldung Build-Abbruch 14:39** (Sitzung Search-Console, Deploy a3e3d41): 19 Pool-Zeitüberschreitungen im
  Build, Abbruch an `/ausstellungen` (kurzer Takt E16 → „uncached data“), Rückfall hat gegriffen, Versuch 2 grün; zwei
  nie gespeicherte Event-Seiten 2–3 min HTTP 500. In Abschnitt 10 (Anlass) aufgenommen.
- **29.12.2026 – Cursor-Prüfung Plan A3** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a3-plan-2026-12-29.md`,
  „Plan baubar: nein“, AZ1–AZ6) eingearbeitet: AZ1 höchstens ein zweiter Versuch je Pool-Abfrage, Kosten für den ganzen
  Pool gegen Magazin 30 s / Füllgrenze 54 s gerechnet (≈ 16 s); AZ2 Name des Laders in den neuen Zeilen, Uhrzeit auch in
  der Fehlerzeile der Magazin-Route, Diagnose zählt getrennt; AZ3 vier Abrufe statt drei (auch die Angabe „drei Seiten“
  in der Historie „Untersuchung der Pool-Zeitüberschreitungen“ ist so zu lesen); AZ4 zwei Testfälle ergänzt; AZ5
  Schalter als Argument der Hilfsfunktion; AZ6 `vergangeneWochenendEvents` unter „bewusst nicht“ mit Grund. Q-A3-1
  angepasst. Nachprüfung Anhang AA.
- **29.12.2026 – Cursor-Nachprüfung Plan A3** (`docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a3-plan-2026-12-29.md`):
  AZ1–AZ6 erledigt, neu BA1 (niedrig, nachgeholte Magazin-Läufe mit sechs bis acht Abrufen ≈ 22–28 s) als Hinweis in
  E23 aufgenommen. „Plan baubar: ja“. Bau wartet auf Freigabe des Auftraggebers und Q-A3-1 bis Q-A3-3.
- **29.12.2026 – Etappe A3 gebaut** (Auftraggeber: „bauen kannst du schon“; Q-A3-1 damit nach Vorschlag: höchstens ein
  zweiter Versuch je Pool-Abfrage; Q-A3-3 Zeitpunkt des Livegangs offen, daher nicht gepusht). `web/lib/daten.ts`:
  `POOL_ZWEITER_VERSUCH`, `POOL_WARTEN_MS` (1.000), `istZeitgrenze` (Code 57014 oder „statement timeout“),
  `logZeit` (Europe/Berlin), `seiteMitZweitemVersuch` (Budget je Pool-Aufruf, Schalter als Argument),
  `ausSupabaseLaden(name, …)` baut die Abfrage je Versuch neu; Warnzeilen der Lader und die Fehlerzeile der
  Magazin-Route mit Uhrzeit. `diagnose.yml`: Zählung je Start-Abschnitt (awk, lokal mit Beispiel-Log geprüft) und die
  letzten drei Pool-Zeilen. Tests: neu `tests/pool-zweiter-versuch.test.ts` (17), `pool-fehler-takt.test.ts` mit
  gefälschter Uhr (ein erster Gesamtlauf hatte zwei Fehlschläge ohne erkennbare Ursache, danach drei Läufe grün; die
  echten 1-s-Pausen in diesem Test sind seitdem durch die gefälschte Uhr ersetzt). Prüfstand: vitest 1.503 grün, tsc,
  ESLint, `next build` mit Live-Daten grün (205 Seiten, 15 Worker, keine Zeitüberschreitung). Code-Prüfung Anhang AB.
- **29.12.2026 – Cursor-Code-Prüfung A3** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a3-code-2026-12-29.md`):
  keine Befunde, „pushfähig: ja“. Push wartet auf die Entscheidung des Auftraggebers (Q-A3-3, Zeitpunkt neben dem
  neuen Seitentitel).
- **29.12.2026 – Etappe A3 live** (Auftraggeber: „Ja, pushen“, damit Q-A3-3: Livegang neben dem neuen Seitentitel
  in Ordnung). Vorher 24 Commits vom Hauptbranch hereingemergt (305389e, ohne Konflikte), danach Web 1.522 und Python
  1.576 Tests grün, tsc, Build mit Live-Daten (205 Seiten). Deploy Run 52597064209: `.next-a` → `.next-b`, „Website
  antwortet“, inaktiver Ordner 49 MB gelöscht, 0 neue Fehlerzeilen. Live-Probe 20:32: `/`, `/heute`, `/ausblick`,
  `/entdecken` 200 in 0,2–0,4 s ohne Beispiel-Events. Diagnose Run 52597283020: Start 20:31:34 aus `.next-b`; die
  neue Zählung je Start läuft auf dem Server (awk ok), seit dem Start 0 Zeitüberschreitungen; Aufräumläufe des Tages
  alle 0 gelöscht (Deploys alle paar Stunden leeren die Ordner ohnehin). Abnahme: in einigen Tagen Diagnose ansehen
  (Zahl „zweiter Versuch erfolgreich“ gegen „Events nicht geladen“, Uhrzeiten gegen Actions-Läufe abgleichen).
- **01.01.2027 – Datenbank-Statistik (Q-A3-2).** CLI-Token angelegt, Projektordner verknüpft; `inspect db outliers`
  scheitert ohne Recht `database_write` (die CLI legt eine Anmelderolle an), daher hat der Auftraggeber zwei lesende
  Abfragen im SQL-Editor ausgeführt. Zeitgrenzen: `anon` 3 s, `authenticated` und `authenticator` 8 s, `service_role`
  keine. `pg_stat_statements` (nur **abgeschlossene** Abfragen; abgebrochene erscheinen dort nicht, die Höchstwerte
  knapp unter 3 s sind also die Überlebenden): Die Pool-Abfragen der Website (volle Spaltenliste, mehrere Fassungen)
  liegen im Mittel bei 170–390 ms je Seite, Höchstwerte 2,6–2,99 s, zusammen ≈ 60.000 Aufrufe und ≈ 16.900 s
  Datenbankzeit seit dem letzten Zurücksetzen der Statistik (Zeitpunkt noch unbekannt). Die Abfrage der `ort_id`
  (Orte mit kommenden Events) im Mittel 316 ms, Höchstwert 2,86 s. Außerhalb der Website: Abfragen mit Filter auf
  `quelle_name` (Scraper, `service_role`, ohne Zeitgrenze) im Mittel 1,0–1,3 s, Höchstwert 5,3 s; ein Ausstellungs-SQL
  aus dem Editor 2,5–2,9 s. Folgerung: Die Pool-Abfrage ist für ≈ 3.000 Zeilen einer 13.700-Zeilen-Tabelle teuer
  (vermutlich Scan mit Sortierung, lange Texte wie `beschreibung`, Daten nicht im Speicher); die Scraper-Abfragen auf
  `quelle_name` belasten die Datenbank zusätzlich. Nächster Schritt: Abfrageplan (`explain (analyze, buffers)`) der
  Pool-Seite und Größe/Speicher der Datenbank lesen, dann über Indizes entscheiden (eigener Plan-Schritt, nichts gebaut).
- **01.01.2027 – Abfrageplan und Etappe A4 entworfen.** Statistik seit 27.10.2026, Datenbank 95 MB, `events` 35 MB /
  15.087 Zeilen, `shared_buffers` 224 MB. Abfrageplan der ersten Pool-Seite: Index auf `datum` nur mit der Obergrenze,
  ODER-Bedingung als Filter, 10.373 Zeilen gelesen, 9.370 verworfen, 1,64 s bei vollem Speichertreffer – Ursache der
  langsamen ersten Seite ist das Lesen der ganzen Vergangenheit, nicht die Platte. Abschnitt 11 (E27–E29), Prüfauftrag
  Anhang AC. Nicht freigegeben, nichts gebaut.
- **01.01.2027 – Cursor-Prüfung Plan A4** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-plan-2027-01-01.md`,
  „Plan baubar: nein“, AE1–AE7) eingearbeitet: AE1 Plan auf dem Website-Weg (`set local role anon`, `offset`, generischer
  Plan) als Prüfung und Abnahme, sonst E28; AE2 Index auf `quelle_name` aus Stufe 1 genommen (Anweisungstext
  unbekannt, `ilike`); AE3 Begründung „ohne concurrently“ auf das Skript bezogen, Sperrdauer als Schätzung, Gültigkeit
  im Kontrollblock; AE4 Abnahme mit Last, weiteren Seiten, `ort_id`-Abfrage, Vergleichszahlen, Diagnose als Vergleich;
  AE5 1.003 als erste Seite, Sortiermenge an Vorab-Zählung gebunden; AE6 E28 mit allen ODER-Lesern, `greatest` und
  NULL, dazu Hinweis `(select public.ist_admin())`; AE7 Schritt 0 Live-Indexliste vor dem Anlegen. Nachprüfung Anhang AD.
- **01.01.2027 – Diagnose Run 53120600673 (A3-Abnahme, Zwischenstand) und Meldung Kategorieseite.** Zählung je Start:
  Start 29.12. 20:31:34 (bis 01.01. 10:18) **39 Zeitüberschreitungen, 39 gescheiterte Ladevorgänge, 0 erfolgreiche zweite
  Versuche**; Start 01.01. 10:23:19: 2 / 2 / 0 (10:33:39, 10:38:03–04, der zweite während des Deploys 10:37:57–10:38:41).
  **Der zweite Versuch nach 1 s hilft nicht**: Die Abfrage ist nicht nur kalt langsam, sondern liest jedes Mal die
  ganze Vergangenheit (Abschnitt 11); unter Last (Build eines Deploys, Scraper 31.12. 13:28–15:52, andere Jobs) bleibt
  sie auch beim zweiten Versuch über 3 s. A3 bleibt als Fang ohne Schaden an, die Ursache behebt erst A4 – Dringlichkeit
  von A4 damit höher. Die Sitzung Search-Console meldet: `/kategorie/stadtfuehrung` lieferte am 01.01. ≈ 10:2x kurz
  „Gerade keine Stadtführung-Events“ (274 vorhanden), zwei Abrufe in 5 s, wenige Minuten später richtig. Erklärung:
  E16 – nach einem Pool-Fehler liefert `eventPoolLaden` Beispieldaten mit kurzem Takt (höchstens 120 s); Kategorieseiten
  nutzen kein `poolPflicht`, rendern mit den Beispieldaten (ohne Stadtführungen) und speichern diese Fassung für die
  kurze Dauer; seit dem Entfernen des Beispieldaten-Hinweises (Etappe A) ohne sichtbaren Hinweis. **Vorschlag A5 (nicht
  beschlossen):** Listen- und Kategorieseiten mit Pool im gespeicherten Teil werfen bei nicht ladbarem Pool wie die
  Event-Seiten; dann bleibt die gespeicherte gute Fassung stehen (Neuerzeugung im Hintergrund scheitert), statt eine
  leere zu speichern. Eigener Plan-Abschnitt nach A4; A4 senkt die Häufigkeit ohnehin stark.
- **01.01.2027 – Schritt 0 ausgeführt** (Auftraggeber): Indizes auf `events` live: `events_abgleich_idx`, `events_pkey`,
  `events_reihe_id_idx`, `events_titel_datum_ort_uhrzeit_key`, `events_unterkategorie_idx`, `idx_events_abgelehnt`,
  `idx_events_abgesagt`, `idx_events_datum`, `idx_events_featured`, `idx_events_kategorie`, `idx_events_ort_id`,
  `idx_events_slug`, `idx_events_stadtteil`, `idx_events_status` – **kein Index auf `datum_bis`** und keiner auf
  `quelle_name`. Pool-Treffer (mit Obergrenze) 2.979, kommend ohne Obergrenze 5.163, abgelehnt 1.224.
- **01.01.2027 – Cursor-Nachprüfung Plan A4** (`docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-plan-2027-01-01.md`,
  „Plan baubar: nein“; AE2/3/5/6/7 erledigt, AE1/AE4 offen, BE1–BE5) eingearbeitet: BE1 Rollenwechsel im `do`-Block mit
  Kontrollzeile `current_user`/`ist_admin()` (Editor zeigt nur die letzte Anweisung, `set local` braucht Transaktion);
  BE2 generischer Plan mit `$1::date`, `$2::date`, `$3` `limit`, `$4` `offset`; BE3 Ziel und Abnahme beide auf „kommend
  ohne Obergrenze + 10 %“ (≈ 5.700); BE4 `kommendeJeOrt` benannt, Plan (c) im Prüfskript; BE5 E28 auch bei verfehlten
  Zeiten. Prüfskript als eigene lesende Datei (Schritt 2). Zweite Nachprüfung Anhang AD (Prompt unverändert nutzbar,
  Bericht nach `…-a4-plan-2-2027-01-01.md`).
- **01.01.2027 – Zweite Cursor-Nachprüfung Plan A4** (`docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-plan-2-2027-01-01.md`,
  „Plan baubar: nein“; AE1, AE4, BE1–BE5 erledigt; neu CE1 mittel, CE2/CE3 niedrig) eingearbeitet: CE1 Prüfskript ohne
  Temp-Tabelle – Pläne in einer Textvariable, abgelegt per `set_config('a4.plan', …, false)` nach `reset role`, letzte
  Anweisung liest `current_setting('a4.plan')`; keine Rechte nötig. CE2: Die Zählungen aus Schritt 0 (2.979 und 5.163)
  sind mit `abgelehnt = false` und dem ODER gezählt wie auf der Website (Abfrage im Chat vom 01.01.); die 1.224 sind die
  abgelehnten. CE3: Abnahme für `kommendeJeOrt` an gelesene Zeilen und Zeit gebunden, nicht an den Indexnamen.
  Dritte Nachprüfung: Prompt Anhang AD, Bericht nach `…-a4-plan-3-2027-01-01.md`, Befunde CE1–CE3, neue als DE1, ….
- **01.01.2027 – Dritte Cursor-Nachprüfung Plan A4** (`docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-plan-3-2027-01-01.md`):
  CE1–CE3 erledigt, Prüfskript trägt (Platzhalter `a4.plan` mit `PGC_USERSET`, für `postgres` setz- und lesbar; an der
  Datenbank bleibt nichts verändert), neu DE1 (niedrig, Kontrollzeile als erste Zeile, Zeilenumbruch) eingearbeitet.
  „Plan baubar: ja“. Bau wartet auf Freigabe des Auftraggebers.
- **01.01.2027 – Etappe A4 freigegeben und SQL geschrieben** (Auftraggeber: „Ja, freigegeben“):
  `database/events_index_pruefung_2027-01-01.sql` (nur lesen: DO-Block als `anon`, Kontrollzeile, Pläne (a) Pool
  offset 0/2000, (b) generischer Plan `$1`–`$4`, (c) `kommendeJeOrt`, Ausgabe über `a4.plan`) und
  `database/events_index_datum_bis_2027-01-01.sql` (Teilindex `events_datum_bis_idx`, `lock_timeout` 5 s, `analyze`,
  Kontrollblock, Rückweg im Kopf). Cursor-Prüfung Anhang AE. Nicht ausgeführt.
- **01.01.2027 – Cursor-Prüfung der SQL-Dateien A4** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-sql-2027-01-01.md`):
  „ausführbar: ja“, zwei niedrige Befunde eingearbeitet: AF1 Kopf der Index-Datei verweist auf das Prüfskript und
  enthält eine Kurzform der Prüfabfrage; AF2 Hinweis, nach Abbruch am `lock_timeout` einmal `RESET lock_timeout;`
  auszuführen. Ausführung durch den Auftraggeber steht aus.
- **01.01.2027 – Prüfskript vorher** (Auftraggeber, Ausgabe im Chat): Kontrollzeile „Rolle: anon · ist_admin: false“,
  Lauf gültig. (a) offset 0: `Index Scan using idx_events_datum`, 1.003 behalten / 9.370 verworfen (10.373 gelesen),
  1.560 ms, alles im Speicher (`shared hit=10432`); offset 2000: 2.979 / 9.709 (12.688 gelesen), 150 ms direkt danach.
  (b) generischer Plan ebenfalls `idx_events_datum` mit `datum <= $2`, ODER nur als Filter. (c) `kommendeJeOrt`:
  `Index Scan using events_pkey`, erste Seite 1.000 / 3.797 verworfen, 63 ms. Bestätigt die Ursache; weiter mit der
  Index-Datei.
- **01.01.2027 – Index angelegt, Prüfskript nachher** (Auftraggeber): Kontrollblock alle „ok“, `events_datum_bis_idx`
  16 kB (nur 85 Zeilen mit `datum_bis >= heute`), ANALYZE 12:04. Kontrollzeile „anon“ / „false“. Ergebnis:
  **Stufe 1 nicht abgenommen.** (a) offset 0 und (b) generischer Plan unverändert `Index Scan using idx_events_datum`,
  10.373 gelesen / 9.370 verworfen (jetzt 106 ms, weil warm – derselbe Plan, dieselben Puffer; die 1.560 ms vorher waren
  der erste Lauf). (a) offset 2000 nutzt jetzt `BitmapOr` (`idx_events_datum` + `events_datum_bis_idx`), 2.988 gelesen,
  56 ms (vorher 12.688, 150 ms); Sortierung läuft dabei auf die Platte (3,6 MB, breite Zeilen). (c) unverändert
  `events_pkey`, 16 ms. Ursache: Bei `limit 1000` hält der Planer den geordneten Scan für billiger, weil er annimmt, die
  Treffer seien gleichmäßig über `datum` verteilt – sie liegen aber alle am Ende. Das ODER verhindert eine untere Grenze
  im Index. Nach E28/BE5 ist Stufe 2 dran. Vorschlag statt Spalte `datum_ende`: **Abfrage teilen** – (1) laufende
  `datum < heute and datum_bis >= heute` (heute 85 Zeilen, über den neuen Index), (2) kommende `datum >= heute and
  datum <= bis`, beide `order by datum, id`, (1) vor (2) aneinandergehängt. Die Mengen sind disjunkt und ergeben genau
  den heutigen Pool in der heutigen Reihenfolge (alle laufenden haben `datum < heute`). Kein Schema-Eingriff, der Index
  bleibt (wird gebraucht). Wartet auf Freigabe.
- **01.01.2027 – Abschnitt 12 (Stufe 2: Abfrage teilen) entworfen** (Auftraggeber: „Ja, ausarbeiten“): E30–E35 statt
  E28 (keine neue Spalte), Prüfskript vor dem Bau, Cursor-Prüfung Anhang AF. Nicht freigegeben.
- **01.01.2027 – Cursor-Prüfung Plan Stufe 2** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-plan-2027-01-01.md`,
  „Plan baubar: nein“; Beweis E30 trägt, 58 + 2.921 = 2.979) eingearbeitet: AG1 Versatz je Teil ab 0, nur die
  Log-Nummer läuft fort, Test mit > 1.000 kommenden; AG2 generische Form je Teil; AG3/AG4 Verbot des Lesens der
  Vergangenheit für alle Pläne, L′/K′ auch generisch, K′ ohne Obergrenze; AG5 Begriff „gelesene Zeilen“, Grenzen an
  Z_bis/Z_K/Z_ab (zählt das Prüfskript selbst), gewertet zweiter Lauf, Zeit nur zur Info; AG6 `abgelehnt = false` in
  L′/K′; AG7 50 Anfragen über L′/K′; AG8 Zahlen getrennt (Z_L 58, Z_bis 98), `laeuft_noch_filter` als Python-Hilfe,
  Policy-Verzicht an die Messung gebunden; AG9 Gleichheit bei unverändertem Bestand; AG10 höchstens 21 Anfragen je
  Pool. Nachprüfung Anhang AG.
- **01.01.2027 – Cursor-Nachprüfung Plan Stufe 2** (`docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-stufe2-plan-2027-01-01.md`,
  „Plan baubar: nein“; AG1–AG10 angekommen) eingearbeitet: AH1 Zeilengrenzen nur für den zweiten festen Lauf, generisch
  Zugriffsweg und Grenzen im `Index Cond`; AH2 K-Grenze einheitlich Z_K + 10 % (geordneter Scan und Bitmap-Scan
  zulässig); AH3 Bau allein an Zugriffs- und Zeilenregeln, Zeit über 300 ms nur Befund; AH4 Annäherung an die
  PostgREST-Parameter festgehalten; AH5 „21 Seiten“, Rückfall und zweiter Versuch zählen nicht; AH6 `$1::date` in (d).
  Zweite Nachprüfung: Anhang AG, Bericht nach `…-stufe2-plan-2-2027-01-01.md`.
- **01.01.2027 – Zweite Cursor-Nachprüfung Plan Stufe 2** (`docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-stufe2-plan-2-2027-01-01.md`):
  AH1–AH6 erledigt, neu AI1 (niedrig, Test nannte noch „21 Anfragen“) eingearbeitet. „Plan baubar: ja“. Wartet auf
  Freigabe des Auftraggebers; danach Schritt 1 (Prüfskript).
- **01.01.2027 – Stufe 2 freigegeben, Prüfskript geschrieben** (Auftraggeber: „Ja, freigegeben“):
  `database/pool_teilung_pruefung_2027-01-01.sql` (nur lesen; Kontrollzeile mit Z_L, Z_bis, Z_K, Z_ab und den Grenzen
  +10 %; (a) L, (b) K offset 0/2000, (c) L/K generisch, (d) L′/K′ fest und generisch; feste Abfragen zweimal, gewertet
  der zweite Lauf; Ausgabe über `a4.teilung`). Cursor-Prüfung Anhang AH. Nicht ausgeführt, kein Code.
- **01.01.2027 – Cursor-Prüfung Prüfskript Stufe 2** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-skript-2027-01-01.md`):
  „ausführbar: ja“; AJ1 (niedrig, Grenzen mit `ceil` eine Zeile zu großzügig) eingearbeitet: `floor`. Ausführung durch
  den Auftraggeber steht aus.
- **01.01.2027 – Prüfskript Stufe 2 ausgeführt** (Auftraggeber): Kontrollzeile „anon“ / „false“, Z_L 58, Z_bis 98,
  Z_K 2.923, Z_ab 5.108 (Grenzen 107 / 3.215 / 5.618). Zweiter Lauf: (a) L über `events_datum_bis_idx`, gelesen
  58 + 43 = 101 ≤ 107, 0,3 ms ✓. (b) K offset 0: `idx_events_datum` mit beiden Grenzen, gelesen 1.026 + 205 = 1.231,
  5 ms ✓; offset 2000: beide Grenzen, gelesen 2.923 + 532 = 3.455 **> 3.215** ✗ – die 532 verworfenen sind die
  abgelehnten Events im Fenster, die Z_K (als `anon` gezählt) nicht enthält; der Zugriff liest genau das Fenster, 12 ms.
  (c) K generisch ✓ (beide Grenzen); **L generisch ✗**: `Index Scan using idx_events_datum` mit `datum < $1` – liest im
  generischen Plan die Vergangenheit (geschätzt 1.457 Zeilen, weil `datum_bis >= $1` ohne Wert mit 1/3 geschätzt
  wird). (d) L′ fest ✓ (26 + 75 = 101), K′ fest ✓ (1.022 + 910 = 1.932 ≤ 5.618, 2 ms), K′ generisch ✓,
  **L′ generisch ✗** (wie L). Nach der Abnahmeregel: **nicht bauen**, neuer Vorschlag. Einordnung: Der generische Plan
  von L kostet geschätzt 907 gegen ≈ 180 für den festen Plan; PostgreSQL nimmt den generischen Plan einer vorbereiteten
  Anweisung nur, wenn er nicht teurer geschätzt ist als die bisherigen festen – für L also voraussichtlich nie. Das ist
  eine Annahme, keine Messung.
- **01.01.2027 – Echt-Test E36 ergänzt** (Auftraggeber: „Echt-Test ergänzen“): Zeilengrenzen auf die Zählungen
  einschließlich abgelehnter (Z_bis\*, Z_K\*, Z_ab\*, als Eigentümer gezählt) – behebt den Fehlschlag von K offset 2000,
  der nur an den 532 abgelehnten im Fenster lag; für L/L′ entscheidet statt des generischen Plans der Echt-Test (e) mit
  vorbereiteter Anweisung nach sechs Ausführungen. Prüfskript erweitert, Cursor-Prüfung Anhang AI.
- **01.01.2027 – Cursor-Prüfung Echt-Test** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-echttest-2027-01-01.md`,
  „ausführbar: nein“ nur wegen AK1) eingearbeitet: AK1 Zeilengrenzen gelten für den zweiten festen Lauf und (e), nur
  (c)/(d) zur Info; AK2 Kontrollzeile nennt die Rolle der Sternzählungen und den Eigentümer von `events`; AK3 E30 nennt
  Z_bis\* als Lesemenge des Index.
- **01.01.2027 – Cursor-Nachprüfung Echt-Test** (`docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-stufe2-echttest-2027-01-01.md`):
  AK1–AK3 erledigt, „ausführbar: ja“; AL1/AL2 (Wortlaut zur Kontrollzeile) eingearbeitet. Ausführung steht aus.
- **01.01.2027 – Prüfskript mit Echt-Test ausgeführt – Abnahme der Pläne bestanden** (Auftraggeber): Kontrollzeile
  „anon“ / „false“, `plan_cache_mode auto`, Sternzählungen als `postgres` = Eigentümer (ok); Z_bis\* 101, Z_K\* 3.455,
  Z_ab\* 5.855 (Grenzen 111 / 3.800 / 6.440). Zweiter Lauf: L 101 gelesen (58 + 43) über `events_datum_bis_idx`, 0,4 ms;
  K offset 0 1.231 (1.021 + 210), 5 ms, offset 2000 3.455 (2.918 + 537), 13 ms, je beide Grenzen im `Index Cond`; L′ 101,
  0,1 ms; K′ 1.932, 3 ms, untere Grenze. Echt-Test (e) nach sechs Ausführungen: L und L′ mit **festem** Plan (Daten
  im Plan) über `events_datum_bis_idx`, je 101 gelesen; K mit generischem Plan (`$1`/`$2`), beide Grenzen, 1.231
  gelesen, 5 ms. Alle Zugriffs- und Zeilenregeln erfüllt → Bau nach Schritt 2 (ohne weitere Plan-Runde, E35).
  **Zur Info:** Die heutige ODER-Abfrage der Website läuft nach sechs Ausführungen im **generischen** Plan (`datum <= $3`
  im `Index Cond`) und liest 10.466 Zeilen (1.079 + 9.387) für 1.000 – das ist der Weg, den die Website live nimmt.
- **01.01.2027 – Stufe 2 gebaut** (nicht gepusht): `POOL_GETEILT` in `web/lib/daten.ts`, `ausSupabaseLaden` mit Teilen
  L/K (Fernpool unverändert), `kommendeZaehlen` in `web/lib/spielstaetten-daten.ts` (von `kommendeJeOrt` gerufen). Neue
  Tests `web/tests/pool-teilung.test.ts` (Datenbank-Attrappe mit echten Filtern: gleiche Liste und Reihenfolge wie die
  ODER-Abfrage an einem Bestand mit > 1.000 laufenden und > 1.000 kommenden, Versatz je Teil ab 0, Magazin-Obergrenze,
  Schalter aus, Fernpool, 21/20 Seiten, `kommendeJeOrt` gleich gezählt, 50 Seiten, Fehler); alte Attrappen um Teil L
  ergänzt (pool-zweiter-versuch: Seitennummer über beide Teile; magazin: beide Teile geprüft statt des ODER).
  vitest 1.534 grün, tsc sauber, Build mit Live-Daten 205 Seiten grün. **Live-Vergleich** (Lese-Schlüssel, nur ids):
  ODER 2.976 Zeilen, Seiten 1.101 / 79 / 123 ms; geteilt L 58 (53 ms) + K 2.918 (54 / 58 / 54 ms); gleiche Liste und
  Reihenfolge. Code-Prüfung Cursor Anhang AJ.
- **01.01.2027 – Cursor-Code-Prüfung Stufe 2** (`docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-code-2027-01-01.md`):
  keine Befunde, „pushfähig: ja“. Push wartet auf Freigabe des Auftraggebers.
- **01.01.2027 – Stufe 2 live** (Auftraggeber: „Ja, pushen“): Merge 4230b3de auf den Hauptbranch, Deploy
  53149355229 erfolgreich, 0 neue Fehlerzeilen im Website-Log, inaktiver Ordner geleert. Live-Probe: /, /heute,
  /ausblick, /entdecken, /kategorie/stadtfuehrung, /orte je 200 in 0,14–0,43 s, keine Beispieldaten (Treffer
  „Beispiel“ auf /heute ist „zum Beispiel“ im Beschreibungstext). Messung von außen (Lese-Schlüssel, warm, kurz nach dem
  Deploy): je Seite mit allen Spalten alt 1.821 / 226 / 224 ms (erster Lauf), geteilt L 81 + K 188 / 257 / 209 ms; nur
  `id` alt 149 / 78 / 100, geteilt L 62 + K 60 / 59 / 62 ms. 15 gleichzeitige Pools: ohne Fehler; nur `id` je Pool
  0,22–0,40 s; mit allen Spalten 3,8–5,2 s je Pool – das ist die Übertragung von 15 × ≈ 4 MB über die Leitung des
  Messrechners, nicht die Datenbank (keine Zeitüberschreitung, die Website lädt im Rechenzentrum). Offen: Messung kalt
  nach ≥ 20 min Pause, `kommendeJeOrt` kalt, Diagnose nach einigen Tagen (Zeitüberschreitungen je Start gegen 29.12.:
  39), `pg_stat_statements` der neuen Abfragen.
- **01.01.2027 – Kaltmessung nach > 2 h Pause** (Lese-Schlüssel, vom Rechner des Auftraggebers, geteilt zuerst):
  Pool mit allen Spalten L 58 Zeilen 266 ms, K 2.919 Zeilen 563 / 434 / 415 ms; `kommendeJeOrt` L′ 26 Zeilen 37 ms,
  K′ 3.136 Zeilen 60 / 179 / 342 / 95 ms. Danach warm: L 71 ms, K 269 / 205 / 223 ms; alt (ODER) 1.355 / 234 / 198 ms,
  Orte alt 82 / 41 / 57 / 41 ms. Keine Zeitüberschreitung, kalt bleibt jede Seite unter 0,6 s (alt erste Seite 1,4 s
  noch warm). Die Zeiten mit allen Spalten enthalten die Übertragung zum Messrechner (≈ 1,3 MB je Seite). Website
  erster/zweiter Abruf: /, /heute, /ausblick, /entdecken, /orte, /kategorie/musik, /magazin 0,13–0,43 s; /morgen
  1,57 → 0,14 s (gespeicherte Seite war abgelaufen, neu gebaut); /wochenende 1,99 → 0,31 s (dynamische Seite, `no-store`,
  wird bei jedem Abruf gebaut – Kandidat für Etappe B). Offen: Diagnose nach einigen Tagen.
- **01.01.2027 – Diagnose 19:15** (diagnose.yml, Lauf 53178952039): Alle Starts des Tages (12:16 bis 19:06) gehören zu
  Deploys, einen Neustart ohne Deploy (LV8) gab es seit dem 29.12. nicht. Seit dem A4-Deploy (Starts 15:07, 15:19,
  19:06): zweiter Versuch 0, Zeitüberschreitung Event-Pool / Fernpool / Magazin-Pool je 0, nicht geladen 0; die letzte
  Zeitüberschreitung steht um 14:48 (vor dem Deploy). Aufräumen (A2) läuft 15 min nach jedem Start, zuletzt „0 Einträge
  … 49 bleiben, geschützt 37, 0,0 s“; gelöscht hat es bisher nie etwas, weil jeder Deploy den Speicher neu beginnt (der
  älteste Eintrag ist jünger als 7 Tage). Verworfene Tags werden bei jedem Start übernommen (9–28, LV6).
- **01.01.2027 – Admin-Teil der Abnahme (Gruppe 1)**, von Claude im Admin (Chrome, Sitzung des Auftraggebers, auf
  dessen Wunsch), Test-Event „Innehalten zum Jahresbeginn“ (Maxhaus, 23.01., `46fe87be…`), Vergleichsseite „Kultur aus
  der Konsole #36“. Kein Deploy und kein Neustart während der Proben (letzter Deploy 18:05 UTC).
  1. **Bearbeiten** (Preis „ab 42 €“ → „ab 42 € (Probe)“): Event-Seite beim nächsten Abruf neu (`MISS` 0,54 s, danach
     `HIT` 0,14 s) mit neuem Preis; Vergleichsseite `STALE` 0,14 s. Zurückgestellt, Seite zeigt wieder „ab 42 €“.
  2. **Kategorie-Wechsel** community → kultur: alte Adresse 308 auf `/event/kultur/…`, neue 200 (`MISS` 0,47 s, dann
     `HIT`), Canonical auf die neue Adresse. Zurück auf community: `/event/kultur/…` 308 zurück, community 200 (`MISS`
     0,66 s, dann `HIT`).
  3. **Ablehnen und Wiederherstellen:** abgelehnt → Event-Seite 404 (zweimal), Vergleichsseite `STALE` 0,14 s; im
     Protokoll „Rückgängig“ → beim nächsten Abruf wieder 200 (`MISS` 0,68 s, dann `HIT`), `<title>` richtig.
  4. **`zuordnung_loesen`** am Maxhaus: Event-Seite ohne Ortslink (`MISS` **2,0 s**, dann `HIT` 0,12 s), `/orte/maxhaus`
     (dynamisch, `no-store`) nennt das Event nicht mehr (K1/K2). Zuordnung im Event wieder eingetragen: Ortslink und
     Eintrag auf der Ortsseite wieder da.
  Danach „Redaktionsänderungen zurücksetzen“: Event wieder im Ausgangszustand (Preis, Kategorie, `ort_id`, nicht
  abgelehnt, `redaktion_felder` leer); nur `inhalt_geaendert_am` ist neuer. Alle Proben bestanden. Einziger Ausreißer:
  der erste Abruf nach `zuordnung_loesen` mit 2,0 s (Ziel erster Abruf ≤ 700 ms), die übrigen ersten Abrufe 0,47–0,68 s.
  **Magazin-Korrektur:** ein veröffentlichter Beitrag ändert sich nur mit öffentlich sichtbarem Korrekturhinweis.
  Auftraggeber: „Probe weglassen“ – sie wird bei der nächsten echten Korrektur nachgeholt (andere Event-Seite bleibt
  `HIT`/`STALE`, neuer Verweis spätestens ≈ 10 min nach dem ersten Abruf).
- **01.01.2027 – Entscheidung 150-ms-Ziel (LV1)** (Auftraggeber: „150 ms als Serverzeit werten, so machen wir es“): Das
  Ziel „TTFB ≤ 150 ms“ aus Abschnitt 7 gilt als **Serverzeit auf bestehender Verbindung** (TLS fertig bis erstes Byte,
  ohne Verbindungsaufbau). Damit erfüllt: `HIT` 78–132 ms; seltener Abruf Median ≈ 100–150 ms (einzelne Spitzen bis
  ≈ 260–326 ms). Kein weiterer Bau dafür; schneller würde es erst durch Vorwärmen (Etappe C) oder einen längeren
  Proxy-Merker.
