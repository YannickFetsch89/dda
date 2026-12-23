# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (22.12.2026, Runde 11)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 11, vollständig gelesen, Abschnitte 1–8, Anhänge und Historie), `CLAUDE.md`, Bericht `docs/cursor-nachpruefung8-crawl-geschwindigkeit-plan-2026-12-21.md`, Code im Worktree, Next.js 16.4.6, Doku unter `web/node_modules/next/dist/docs/` und Quelltext unter `web/node_modules/next/dist/server/`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

Danach ist der ganze Plan noch einmal gegen Code, Sitemap-Pfade und die früheren Befunde hoch und mittel gelesen.

## 1. W1–W6

| Befund | Stand | Was noch fehlt |
|---|---|---|
| W1 Slug-Tag vor `notFound()` | teilweise | Die gespeicherte Seitenkomponente setzt den Slug-Tag vor dem Laden. Die drei Admin-Routen sind genannt. `events/[id]` liest `slug` schon (`SPALTEN`, Zeilen 16 und 52). `orte/[id]` liest `bisher.slug` (Zeile 118). `protokoll` liest bei Events `slug` (`EVENT_SPALTEN`), bei Orten heute nicht (Zeile 73); der Plan ergänzt das. Offen bleibt die zweite Cache-Grenze `…MetaDaten` (X1). |
| W2 Muster-Test | erledigt | E11 schreibt die Muster aus. Schritt 4 prüft Detail gegen Übersicht, Stadtteilseite und `/stadtteile` gegen `/stadtteil/…`. |
| W3 Mengenangaben | erledigt | E10, E11 und die Präzisierung in F4 nennen ≈ 3.000 Detailseiten, ≈ 75 Minuten und ≈ 0,6 GB je Ordner. Der Fragetext von F4 behält die alte Zahl und korrigiert sie im selben Satz. |
| W4 Tests und Abnahme | erledigt | Schritt 2 und 3 nennen den Event-Vergleich. Die Abnahme verlangt eine ferne Event-Seite und das Wiederherstellen. Der Satz „beim nächsten Abruf“ trifft den Proxy-Merker nicht (X2). |
| W5 `connection()` | erledigt | Abschnitt 2 nennt die Guide-Details. Die Weihnachtsmarkt-Details rechnen im Browser; `connection()` steht auf der Übersicht (`web/app/guides/weihnachtsmaerkte/page.tsx` Zeile 328). |
| W6 Reihen-Tag | erledigt | E5 gibt `reiheLaden` ausdrücklich `cacheTag("events")`. Heute setzt die Funktion kein `cacheTag` (`web/lib/reihen.ts` Zeilen 27–30). |

## 2. Slug-Tag

**„Erste Anweisung“ und `"use cache"`.** Umsetzbar. Die Direktive muss die erste Anweisung im Funktionskörper bleiben. `cacheTag` folgt unmittelbar danach, vor jedem `await` und vor `notFound()`. Außerhalb einer `"use cache"`-Grenze wirft `cacheTag` (`use-cache/cache-tag.js` Zeilen 21–31). Der Slug steht schon als Prop bereit. Ein Tag darf höchstens 256 Zeichen haben, sonst wird er verworfen (`patch-fetch.js` Zeilen 108–110, `NEXT_CACHE_TAG_MAX_LENGTH` 256). Die Kürzung im Plan passt dazu. Event-Slugs aus `pipeline/slug_generator.py` bleiben mit dem Präfix `event-slug-` darunter.

**Die drei Routen.** Für das Wiederherstellen im Admin reichen sie, sobald jede betroffene Adresse den Slug-Tag trägt:

- Ablehnen und Wiederfreigeben eines Events laufen über `events/[id]` (`abgelehnt` ist bearbeitbar, `web/lib/admin/events.ts` Zeile 28).
- Rückgängig von `event_bearbeiten` und `ort_bearbeiten` läuft über `protokoll`. Andere Aktionen lassen sich dort nicht zurücknehmen (`rueckgaengig.ts` Zeile 7).
- Orte werden über `aktiv` und die Guide-Aktionen in `orte/[id]` wieder sichtbar. `aktiv` steht in `STAMMDATEN_FELDER`. Jede dieser Aktionen ruft heute `cacheLeeren`.
- Der Slug selbst ist weder bei Events noch bei Orten im Admin änderbar. „Alter und neuer Slug“ schadet nicht.

**Weitere Wege.** Der Scraper setzt `abgelehnt` nur auf wahr, und nur beim Reisefilter (`pipeline/categorizer.py` Zeilen 343–346). Er stellt keine Seite wieder her. Neue Events und neue Reihen legt die Pipeline an. Solange der Proxy antwortet, bekommt er für einen noch unbekannten Slug selbst 404 und merkt den Fehltreffer 2 Minuten (`FEHLT_MS`). Die Seite rendert dann nicht. SQL von Hand kann `abgelehnt` zurücksetzen; dafür gibt es keine Admin-Route und kein `revalidateTag`. `meldungen` `freigeben` erzeugt ein neues Event. Die übrigen Admin-Routen ändern sichtbare Seiten, sie holen keine abgelehnte Seite zurück.

**F2.** Der Satz stimmt für Inhaltsänderungen des Scrapers an einer schon sichtbaren Seite: Der Eintrag wird nach `revalidate` 600 beim nächsten Abruf im Hintergrund erneuert, die Daten sind höchstens etwa 10 Minuten alt. Für das Wiederherstellen gilt F2 nicht. Dort verlangt das Ziel den nächsten Abruf, und das leistet nur `{ expire: 0 }` auf einem Tag, den der gespeicherte Eintrag trägt. Eine SQL-Änderung ohne Admin-Route fällt nicht unter „Änderungen im Admin wirken sofort“. Sie wird sichtbar, sobald der Eintrag veraltet ist und erneut abgerufen wird, sofern der 404-Eintrag denselben Takt `seite` trägt. Das misst Spike Punkt 11. Ohne diesen Takt bliebe auch eine SQL-Wiederherstellung bis `expire` stehen.

**Proxy.** `orte/[id]` und `protokoll` leeren bei Orten den Proxy-Merker (`orteZwischenspeicherVerwerfen`). Die Event-Routen leeren den Merker `event:` nicht. Nach dem Ablehnen kann der Proxy den Fehltreffer 2 Minuten behalten und selbst 404 antworten. Das ist kürzer als 14 Tage und gilt schon heute.

## 3. Muster in E11

Die Teil-Sitemaps stehen in `web/lib/sitemap.ts` Zeilen 13–15. Die Pfade kommen aus `web/lib/sitemap-gruppen.ts`:

- `seiten` mischt `/kategorie/…` mit Hub-Adressen. Das Muster `^/kategorie/[^/]+(/[^/]+)?$` trifft nur die Kategorie- und Unterkategorie-Seiten.
- `tage` enthält nur `/tag/JJJJ-MM-TT`.
- `stadtteile` enthält `/stadtteile` und `/stadtteil/…`. Nur das zweite Muster trifft.
- `guides` enthält `/guides`, die Hub-Adressen, die Detailpfade aus `ortPfad`, `clubKanonischerPfad` und `spielplatzPfad` sowie `/guides/<hub>/stadtteil/…`. Das Detailmuster verlangt genau ein Segment nach dem Hub. `/guides/clubs/stadtteil/bilk` trifft es nicht, das Stadtteil-Muster trifft es.
- `weihnachtsmaerkte` nutzt `wmPfad` = `/guides/weihnachtsmaerkte/<slug>`. Der Hub hat kein weiteres Segment und fällt heraus.
- `orte` enthält `/orte` und `/orte/<slug>`.
- `reihen`, `events` und `ausblick` enthalten nur `/reihe/…` bzw. `/event/…`.
- `magazin` liest das Skript nicht.

Gegenprobe mit denselben regulären Ausdrücken: die genannten Detailpfade treffen, die Übersichten und `/guides/weihnachtsmaerkte/stadtteil/…` treffen nicht. Die Sitemap-URLs sind absolut; der Plan filtert den Pfad. Das Skript muss den Pfad aus `<loc>` nehmen. Das steht in E11.

## 4. Ganzer Plan

Die Entscheidungen E1–E13, die Hauptdatensatz-Tabelle, die Pool-Regel und die Spike-Punkte 1–12 tragen weiter denselben Schnitt. Die Quelltext-Aussagen aus Runde 10 zu äußerer Lebensdauer, Tag-Weitergabe, `{ expire: 0 }` und behaltenem Eintrag sind unverändert richtig (`use-cache-wrapper.js` Zeilen 601–616 und 798–802, `tags-manifest.external.js` Zeilen 28–42, `default.js` Zeilen 83–85, `response-cache/index.js` Zeilen 328–338).

`notFound()` wirft `NEXT_HTTP_ERROR_FALLBACK;404`. Ob der Wurf innerhalb von `"use cache"` einen Eintrag hinterlässt, sagt die Doku nicht. Im Standard-Handler scheitert `set`, wenn der Strom fehlerhaft endet (`default.js` Zeilen 124–136). `collectResult` schließt den Strom als fehlerhaft, wenn der Render einen Fehler meldet (`use-cache-wrapper.js` Zeilen 738–771 und 888–902). Ob der 404-Wurf diesen Weg nimmt oder als Nutzlast gespeichert wird, bleibt Sache von Spike Punkt 11. `generateMetadata` wirft heute nicht: fehlt das Event, liefert sie den Titel „Event nicht gefunden“ (`page.tsx` Zeile 46). Dieser Rückgabewert ist ein normaler Cache-Eintrag.

Aus den Runden 1–7 bleibt kein Befund hoch oder mittel offen. W2–W6 sind eingearbeitet. W1 ist für die Seitenkomponente eingearbeitet, für `…MetaDaten` nicht.

Zwei Stellen sagen Verschiedenes, ohne den Bau umzulenken: die Statuszeile nennt noch Runde 10, Historie und Anhang I nennen Runde 11 (X3). Die Abnahme „Wiederherstellen“ sagt „beim nächsten Abruf“, E5 nennt den Proxy-Fehltreffer von 2 Minuten (X2).

## Befunde

### X1 · mittel · Plan E4, E5, Spike Punkt 11 · Slug-Tag fehlt in `…MetaDaten`

E4 lässt `generateMetadata` nur `…MetaDaten(slug)` mit eigenem `"use cache"` und `cacheLife("seite")` aufrufen. Diese Funktion liegt außerhalb der gespeicherten Seitenkomponente. Ein Tag, den nur die Seitenkomponente setzt, hängt nicht am Eintrag von `…MetaDaten`.

Fehlt das Event, liefert die heutige `generateMetadata` einen Titel und wirft nicht (`web/app/event/[kategorie]/[slug]/page.tsx` Zeile 46, ebenso die Guide-Details, etwa `guides/restaurants-cafes/[slug]/page.tsx` Zeile 30). `…MetaDaten` speichert diese Antwort mit Profil `seite`. Beim Fehlen kennt der Einzel-Lader keine ID, der Eintrag trägt also weder `event-<id>` noch `event-seite-<id>`. Nach dem Wiederherstellen verwirft `{ expire: 0 }` auf dem Slug-Tag nur Einträge, die diesen Tag tragen. Der nächste Abruf kann die Seite neu bauen und trotzdem die gespeicherten Metadaten „nicht gefunden“ lesen, bis deren eigener Takt greift. Spike Punkt 11 prüft den Eintrag der Seitenkomponente, nicht den von `…MetaDaten`.

Vorschlag: `…MetaDaten` setzt denselben Slug-Tag aus demselben dekodierten Slug, bevor sie lädt. Spike Punkt 4 und 11 lesen die Tags beider Einträge. Die drei Admin-Routen bleiben dieselben.

### X2 · niedrig · Plan Abschnitt 7, E5 · Abnahme „Wiederherstellen“ und Proxy-Merker

Die Abnahme verlangt: Event ablehnen, Seite abrufen (404), im Protokoll rückgängig, beim nächsten Abruf wieder da. Der Abruf nach dem Ablehnen kann den Proxy-Fehltreffer für 2 Minuten merken (`FEHLT_MS`, `web/lib/pfad-pruefung.ts` Zeile 99). `events/[id]` und das Event-Rückgängig leeren diesen Merker nicht. Der nächste Abruf innerhalb dieser 2 Minuten bleibt 404, auch wenn der Slug-Tag schon verworfen ist. E5 nennt den Merker. Die Abnahme nicht.

Vorschlag: In der Abnahme nach dem Rückgängig den Fehltreffer abwarten oder den Merker leeren, und den Satz an E5 angleichen.

### X3 · niedrig · Plan Kopf · Status nennt Runde 10

Die Statuszeile sagt „Runde 10“ und „Cursor-Gesamtprüfung Runde 10 (W1–W6) eingearbeitet“. Historie und Anhang I beschreiben Runde 11.

Vorschlag: Die Statuszeile auf Runde 11 setzen.

## Zu den Prüffragen

1. W2–W6 sind eingearbeitet. W1 ist für die Seitenkomponente und die drei Admin-Routen eingearbeitet. Der Slug-Tag fehlt in `…MetaDaten` (X1).
2. „Erste Anweisung“ ist mit `"use cache"` umsetzbar, wenn die Direktive zuerst steht. Die drei Routen reichen für das Wiederherstellen im Admin, nicht für den Proxy-Merker der Events. Der Scraper stellt keine abgelehnte Seite wieder her. F2 stimmt für Scraper-Änderungen an sichtbaren Seiten. Für das Wiederherstellen ist F2 der falsche Maßstab; dort gilt der nächste Abruf. SQL ohne Admin-Route folgt dem Takt des gespeicherten Eintrags, nicht F2.
3. Die Muster treffen die umgestellten Routen und keine der genannten Übersichten.
4. Neu ist der Widerspruch zwischen Slug-Tag nur an der Seitenkomponente und der eigenen Cache-Grenze von `generateMetadata` (X1). Aus den früheren Runden bleibt sonst kein Befund hoch oder mittel offen.

## Gesamteinschätzung

Runde 11 schließt die Muster, die Mengen, die Abnahme der fernen Event-Seite und den Reihen-Tag. Der Slug-Tag vor `notFound()` und die drei Admin-Routen passen zum Code. `generateMetadata` hat eine eigene gespeicherte Funktion. Solange diese den Slug-Tag nicht setzt, kann nach dem Wiederherstellen der Titel „nicht gefunden“ stehen bleiben, obwohl die Seite selbst wieder gebaut wird.

umsetzungsreif: nein
