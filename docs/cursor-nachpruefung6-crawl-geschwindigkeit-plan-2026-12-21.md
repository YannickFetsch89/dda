# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (21.12.2026, Runde 6)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 6), Bericht `docs/cursor-nachpruefung5-crawl-geschwindigkeit-plan-2026-12-21.md`, `CLAUDE.md`, Code im Worktree, Next.js 16.4.6, Doku unter `web/node_modules/next/dist/docs/` und Quelltext unter `web/node_modules/next/dist/server/`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

Live gemessen am 21.12.2026: `/heute`, `/morgen` und `/kostenlos` antworten mit `x-nextjs-prerender: 1` und `Cache-Control: s-maxage=600, stale-while-revalidate=3000`. `/wochenende`, `/kategorie/musik`, `/tag/2026-12-22` und `/guides/restaurants-cafes` antworten mit `x-nextjs-postponed: 1` und `private, no-store`. `/stadtteile` trägt beides, `prerender` und `postponed`, und bleibt `no-store`.

## 1. T1–T6

| Befund | Stand | Was noch fehlt |
|---|---|---|
| T1 Tag `magazin` auf Event-Seiten | erledigt | E4 trennt den Lader `magazinVerweiseLaden()` mit Tag `magazin-verweise`. Die Magazin-Routen behalten `magazin` mit `{ expire: 0 }` und verwerfen `magazin-verweise` mit `'max'`. Spike Punkt 4 und 7d prüfen das. Die Gruppen 2–4 rufen heute keinen Magazin-Lader; Lesetipp, Wochenvorschau und Start-Box stehen nur auf Hub-, Wochenend- und Startseite. |
| T2 Hauptdatensätze | teilweise | Die Tabelle nennt je Route den Hauptdatensatz, das Ortsprogramm, Beispieldaten, den Fernpool und `hubOrteMitStatus`. Offen bleibt der Event-Pool in den Nebenblöcken der Guide-Details (U1). |
| T3 `bisher` bei `ort_id` | erledigt | Die Vorschlagszeile nennt `event`, den neuen Ort `ort_id` und den bisherigen Ort `bisher`. |
| T4 Routen der Gruppe 4 | erledigt | E13 nennt die Adressen. `/heute`, `/morgen` und `/kostenlos` sind live schon vorgerendert. `/wochenende` liest `searchParams` und bleibt draußen. |
| T5 308 auf Restaurant und Kneipe | erledigt | Schritt 3 prüft 308 auf die Club-Seite und 404 für einen unbekannten Slug. |
| T6 `bild_fokus`, Proxy, nur `annehmen` | erledigt | Die Ortstabelle nennt `bild_fokus`. `orteZwischenspeicherVerwerfen()` bleibt. Die Vorschlagszeile gilt nur für `annehmen`. |

## Befunde

### U1 · mittel · Plan E4 · Guide-Details, `web/lib/daten.ts`, `EventsInDerNaehe`, `FamilienEvents`

Die Tabelle in E4 setzt für Restaurant, Kneipe, Club, Spielplatz und Weihnachtsmarkt den Hauptdatensatz auf `ortEinzelnLaden` bzw. `ortLaden`. Nähe, Programm im Guide-Detail und Cafés gelten als Nebenblöcke und sollen bei Fehler leer bleiben, „wie heute“.

„Wie heute“ trifft den Event-Pool nicht. `eventPoolLaden` liefert bei einem Datenbankfehler Beispieldaten und behält `quelle: "beispiel"` (`daten.ts` Zeilen 271–276). Die Regel „Beispieldaten → werfen“ steht nur beim Hauptdatensatz der Event-Seite und der Kategorie-, Stadtteil- und Tagesseiten.

Die Guide-Details lesen denselben Pool in Nebenblöcken und prüfen `quelle` nicht:

- Restaurant und Kneipe: `EventsInDerNaehe` filtert `pool.events` ohne Prüfung (`restaurants-cafes/[slug]/page.tsx` Zeilen 43–49, `kneipen-bars/[slug]/page.tsx` Zeilen 58–66).
- Spielplatz: `FamilienEvents` ebenso (`spielplaetze/[slug]/page.tsx` Zeilen 188–194).
- Club: `AehnlicheClubs` übergibt den Pool an `naechsteEvents`. Dieser Helfer lässt Beispieldaten weg (`clubs-daten.ts` Zeilen 19–20). Der Block bleibt leer. Das ist der einzige der drei Fälle, der heute schon keine Beispieldaten zeigt.

Wird die Guide-Seite gespeichert, während der Pool auf Beispieldaten steht, enthält „Events in der Nähe“ bzw. „Familien-Events“ erfundene Termine. Der kurze Fehler-Takt greift nicht: der Pool behält den normalen Takt, und die äußere Seitengrenze meldet ohnehin 14 Tage. Google kann diese Seite aus dem Seiteneintrag bekommen.

`rahmenDaten()` darf Beispieldaten zeigen; der Plan sagt das ausdrücklich. Die Inhaltsblöcke der Detailseite dürfen das nicht.

Vorschlag: In E4 festhalten, dass jeder Aufruf von `eventPoolLaden` innerhalb einer gespeicherten Seite bei `quelle !== "supabase"` den Nebenblock leer lässt oder wirft, und dass Beispieldaten nie im gespeicherten HTML stehen. Die Tabelle der Guide-Details nennt den Pool bei „Nähe“. Schritt 3 prüft Restaurant, Kneipe und Spielplatz darauf. `rahmenDaten()` bleibt die Ausnahme.

### U2 · mittel · Plan E4 und E5 · Allowlist, Test, Notfall-Rückfall

Die Tag-Regel stimmt für den Normalweg. Innere Tags gehen an den Seiteneintrag (`propagateCacheLifeAndTagsToRevalidateStore`, `collectResult`). `areTagsExpired` macht den nächsten Abruf blockierend, sobald irgendein Tag mit `{ expire: 0 }` verworfen ist. Unter `web/app` gibt es nur `revalidateTag`, kein `updateTag` und kein `revalidatePath`.

Nach dem geplanten Umbau tragen die Seiten der Gruppen 1–4 diese Tags, die irgendein Code mit `{ expire: 0 }` verwerfen darf oder soll:

- Einzel-Tags `event-<id>`, `event-seite-<id>`, `ort-<id>`, `ort-seite-<id>`: gewollt, nur die geänderte Seite.
- `events` und `orte`: jede Seite trägt sie über `rahmenDaten()` und die inneren Lader. `programmLaden` setzt den Tag `orte`, nicht `events` (`spielstaetten-daten.ts` Zeile 185). Die Ortsseite trägt `events` trotzdem über den Rahmen. `reiheLaden` setzt heute gar keinen Tag; die Reihen-Seite trägt `events` über `rahmenDaten()`, sobald der Rahmen den Pool liest.

Die Allowlist nennt `event-bild-<id>`, `ort-foto:<slug>`, `magazin` und `stadtereignisse`. Diese Tags setzt keine Seite der Gruppen 1–4: die Bild-Tags sitzen in den Bild-Routen, `magazin` nach dem neuen Lader nur auf Magazin-Seiten, `stadtereignisse` nur auf `/ausblick`. Die Liste ist als Erlaubnis vollständig.

E5 erlaubt daneben einen Rückfall: Sind die IDs nicht ermittelbar, leert die Route den Sammel-Tag mit `{ expire: 0 }`. Dann ist der nächste Abruf jeder gespeicherten Seite wieder kalt. Der Test soll alle `revalidateTag(…, { expire: 0 })` unter `web/app` gegen die Allowlist prüfen. `events` und `orte` stehen nicht auf der Liste. Der Test und der Rückfall widersprechen sich.

Vorschlag: Den Rückfall in der Tag-Regel und im Test ausdrücklich als einzigen erlaubten `{ expire: 0 }`-Aufruf auf `events` oder `orte` nennen, mit Logzeile. Der Test lässt genau diese Stelle zu und schlägt bei jedem anderen Sammel-Tag fehl. Spike oder Test halten fest, dass der Normalweg `events` und `orte` nur mit `'max'` verwirft.

### U3 · niedrig · Plan E5 · `web/app/api/admin/empfehlungen/route.ts`

Die Empfehlungs-Route nimmt vier Flaggen an: `tipp`, `highlight`, `top` und `nicht_empfehlen` (`empfehlungen.ts` Zeile 120). Jede Änderung schreibt nur das Event aus dem Body und leert heute den Sammel-Tag (`route.ts` Zeilen 22–37). `nicht_empfehlen` nimmt Highlight, Top und Tipp aus den öffentlichen Ableitungen (`ableitungen.ts`).

Die Tabelle nennt „Tipp, Highlight, Top“. Die Pfad- bzw. Body-ID ist dieselbe. Fehlt die vierte Flagge, kann ein Test „je Aktion“ sie auslassen. Die Seite des Events muss beim nächsten Abruf stimmen, weil die Einzel-Lader die Zeile lesen.

Vorschlag: In der Zeile `empfehlungen` alle vier Flaggen nennen, ID weiter aus `body.event`.

### U4 · niedrig · Plan E4 · Tabelle gegen den Code

Die Hauptdatensätze der Tabelle treffen den Code, mit drei Abweichungen in der Spalte Nebenblöcke und einem fehlenden Ladernamen:

- `/kategorie/[slug]` und `/kategorie/[slug]/[unter]` lesen nur `eventPoolLaden`. Guide-Links sind feste Adressen, kein Magazin-Block (`kategorie/[slug]/page.tsx`).
- `/stadtteil/[slug]` liest den Pool als Hauptliste, dazu `hubOrte` und `spielstaettenLaden` für Guide-Links. Einen Magazin-Block gibt es nicht. `hubOrte` lässt `fehler` weg; als Nebenblock ist eine leere Linkzeile die beschlossene Folge.
- Die Guide-Stadtteilseite lädt keine Events. Der Kommentar im Baustein sagt das (`guide-stadtteil.tsx` Zeile 3). Die Tabelle nennt „Events im Stadtteil“.
- `/orte/[slug]` lädt für einen Saal zusätzlich `ortZeileAbfragen`. Deren `fehler` geht in `listeFehler` (`orte/[slug]/page.tsx` Zeilen 51–63). Die Tabelle nennt `spielstaetteLaden`, `programmLaden` und `spielstaettenLaden`, nicht die Haus-Abfrage. Die Regel „bei `listeFehler` werfen“ deckt sie, wenn die Umsetzung `listeFehler` übernimmt.

`ortLaden`, `clubLaden`, `spielplatzLaden` und `weihnachtsmarktLaden` liefern bei Fehler heute `null` bzw. eine leere Liste. Die Tabelle verlangt den werfenden Einzel-Lader. Das reicht, wenn Schritt 3 die Tabelle gegen den Code hält.

Vorschlag: Die Nebenblock-Spalte an die Seiten anpassen und bei `/orte/[slug]` `ortZeileAbfragen` nennen.

### U5 · niedrig · Plan E13 · `/stadtteile`

E13 nennt die umzustellenden Routen und die Ausnahmen `/heute`, `/morgen`, `/kostenlos`, `/wochenende`, Startseite, `/entdecken` und `/orte`. `/stadtteile` steht in der Sitemap (`sitemap-gruppen.ts` Zeile 127) und liest `searchParams` in `generateMetadata` (`stadtteile/page.tsx` Zeilen 15–21). `'navigation'` verbietet Server-`searchParams` auch in `generateMetadata`. Die Seite ist live nicht als gespeicherte Seite ausgeliefert.

Ohne Erwähnung kann die Abnahme „je Gruppe“ unklar lassen, ob `/stadtteile` dazugehört.

Vorschlag: `/stadtteile` in E13 neben `/wochenende` als dynamisch belassen nennen, weil die Seite `searchParams` liest.

## Zu den Prüffragen

1. T1, T3, T4, T5 und T6 sind eingearbeitet. T2 ist in der Tabelle eingearbeitet; der Pool in den Guide-Nebenblöcken fehlt (U1).
2. Die Allowlist der `{ expire: 0 }`-Tags ist für den Normalweg richtig. Nach dem Umbau trägt keine Seite der Gruppen 1–4 den Tag `magazin`, sofern `magazinVerweiseLaden` keinen Lader mit diesem Tag ruft. Jede Seite trägt `events` und `orte`. Diese Tags darf der Normalweg nur mit `'max'` verwerfen. Der Notfall-Rückfall in E5 verwirft sie weiter mit `{ expire: 0 }` und steht nicht in der Liste und nicht im Test (U2). `updateTag` und `revalidatePath` kommen unter `web/` nicht vor.
3. Die Hauptdatensätze stimmen: Event und Pool auf der Event-Seite, Einzel-Ort auf den Guide-Details, Spielstätte plus Programm plus `listeFehler` auf der Ortsseite, `reiheLaden` mit Termin-Fehler, Pool auf Kategorie, Unterkategorie, Stadtteil und Tag, hinter Tag 60 der Fernpool, `hubOrteMitStatus` auf den Guide-Stadtteilseiten. Es fehlt die Regel für `eventPoolLaden` in den Guide-Nebenblöcken (U1). Die Nebenblock-Spalte weicht an drei Stellen vom Code ab (U4).
4. Die Admin-Tabelle ist bis auf die Flagge `nicht_empfehlen` vollständig (U3). `bisher`, `bild_fokus`, „nur annehmen“ und die sieben Routen stimmen gegen den Code. `schliessen` und `zusammenlegen` lesen die Event-IDs heute noch nicht vor der Änderung; der Plan verlangt das Lesen. Weitere Admin-Routen leeren keinen Sammel-Tag.
5. Die Routenliste ist für die Gruppen 1–4 vollständig. Nach E3 sind die genannten Seiten mit `'navigation'` baubar: `searchParams` steht nur noch auf `/orte/[slug]` und wandert in die Saal-Knöpfe; `connection()` steht in `Oeffnungszeiten` und wandert in den Browser; Layouts, Seite und `generateMetadata` der Liste rufen weder `cookies()` noch `headers()`. `saisonTag` auf dem Weihnachtsmarkt-Detail hat `expire` 7200 und `stale` 600 und liegt innerhalb der erlaubten Grenzen. `/stadtteile` fehlt bei den genannten Ausnahmen (U5). Die Doku zu `'navigation'` bestätigt die Prüfung von `generateMetadata`, `connection()`, `cookies()`, `headers()`, `searchParams` und kurzem `expire`.
6. Es fehlen die Regel gegen Beispieldaten in den Guide-Nebenblöcken, die Abstimmung von Rückfall und Tag-Test, die vierte Empfehlungs-Flagge und die Erwähnung von `/stadtteile`. Spike und Abnahme der Event-Seite bleiben eindeutig. Die Abnahme der Guide-Details sollte verlangen, dass „Events in der Nähe“ keine Beispieldaten enthält.

## Gesamteinschätzung

Runde 6 zieht die Befunde der Runde 5 nach. Der Magazin-Tag hängt nach dem eigenen Lader nicht mehr an den Event-Seiten. Die Hauptdatensätze, der bisherige Ort, die Admin-Ergänzungen und die feste Routenliste stehen im Plan. Die Tagesseiten `/heute`, `/morgen` und `/kostenlos` sind live schon vorgerendert.

Freigeben lässt sich der Plan so nicht. Die Guide-Details können bei einem Datenbankfehler Beispieldaten in einem gespeicherten Nebenblock zeigen, weil `eventPoolLaden` dann Beispieldaten liefert und die Nebenblock-Regel das nicht abfängt. Außerdem widersprechen sich der Notfall-Rückfall auf den Sammel-Tag und der Test, der `{ expire: 0 }` nur für die Allowlist zulässt.

umsetzungsreif: nein
