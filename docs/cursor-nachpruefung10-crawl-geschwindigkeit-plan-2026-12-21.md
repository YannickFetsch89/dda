# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (22.12.2026, Runde 12)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 12, vollständig gelesen, Abschnitte 1–8, Anhänge und Historie), `CLAUDE.md`, Bericht `docs/cursor-nachpruefung9-crawl-geschwindigkeit-plan-2026-12-21.md`, Code im Worktree, Next.js 16.4.6, Doku unter `web/node_modules/next/dist/docs/` und Quelltext unter `web/node_modules/next/dist/server/`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

Danach ist der ganze Plan noch einmal gegen Code und die früheren Befunde hoch und mittel gelesen.

## 1. X1–X3

| Befund | Stand | Was noch fehlt |
|---|---|---|
| X1 Slug-Tag in `…MetaDaten` | erledigt | E4 und E5 lassen `…MetaDaten` denselben Slug-Tag vor dem Laden setzen und nach dem Laden die ID-Tags. Spike Punkte 4 und 11 prüfen beide Einträge. Die Abnahme verlangt nach dem Wiederherstellen den richtigen `<title>`. Die heutigen Metadaten liefern bei fehlendem Event den Titel „Event nicht gefunden“ und werfen nicht (`web/app/event/[kategorie]/[slug]/page.tsx` Zeile 46). |
| X2 Proxy-Fehltreffer | erledigt | E5 nennt höchstens 2 Minuten (`FEHLT_MS`, `web/lib/pfad-pruefung.ts` Zeile 99) und dass `events/[id]` und `protokoll` den Merker nicht leeren. Die Abnahme wartet mehr als 2 Minuten. |
| X3 Statuszeile | erledigt | Der Kopf nennt Runde 12. |

## 2. Weitere `"use cache"`-Einträge

Neben der Seitenkomponente, `…MetaDaten` und `rahmenDaten()` haben die Daten-Lader eigene Einträge. Die Doku sagt das ausdrücklich: Eine innere gecachte Funktion behält ihren eigenen Eintrag; ein späterer Aufruf mit demselben Schlüssel liest ihn, statt neu zu laden (`use-cache.md` Zeile 140). Der äußere Eintrag mit ausdrücklichem `cacheLife` behält seine Lebensdauer, nicht den Inhalt des inneren Eintrags (`cacheLife.md` Zeilen 404–406). Wird nur der Seiteneintrag über den Slug-Tag verworfen, läuft die Seitenkomponente neu und ruft den Lader erneut. Liegt dort noch `null`, entsteht wieder eine 404.

Diese Lader sind heute `"use cache"` und lesen eine Zeile per Slug:

- `eventLaden` (`web/lib/daten.ts` Zeilen 323–347): sucht im Pool, sonst Einzelabfrage mit `abgelehnt = false`. Fehlt die Zeile, ist das Ergebnis `null`. Tag heute nur `events`.
- `ortLaden` (`web/lib/orte.ts` Zeilen 382–411): `null`, wenn die Zeile fehlt. Tag nur `orte`.
- `spielstaetteLaden` (`web/lib/spielstaetten-daten.ts` Zeilen 118–140): `{ ort: null, fehler: false }`, wenn die Zeile fehlt. Tag nur `orte`.
- `reiheLaden` (`web/lib/reihen.ts` Zeilen 27–35): `null`, wenn die Reihe fehlt. Heute ohne `cacheTag`.
- `clubLaden`, `spielplatzLaden` und `weihnachtsmarktLaden` filtern heute die Listen (`clubs-daten.ts` Zeilen 12–13, `spielplaetze-daten.ts` Zeilen 55–56, `weihnachtsmaerkte-daten.ts` Zeilen 50–51). Die Listen sind eigene Einträge mit Tag `orte` (`orte.ts`, `spielplaetze-daten.ts` Zeile 19, `weihnachtsmaerkte-daten.ts`).

Der Plan ersetzt die Einzel-Lektüre durch `eventEinzelnLaden`, `ortEinzelnLaden`, `ortLaden` und `spielstaetteLaden` und gibt ihnen den ID-Tag, sobald die ID bekannt ist (E5). Fehlt der Datensatz, gibt es keine ID. Den Slug-Tag setzt der Plan nur an der Seitenkomponente und an `…MetaDaten`, nicht am Lader. Nach dem Ablehnen kann der Lader `null` speichern. Wiederherstellen verwirft `event-slug-<slug>` bzw. `ort-slug-<slug>` und die ID-Tags. Der Lader-Eintrag trägt diese Tags nicht. Trägt er weiter nur `events` bzw. `orte`, macht `'max'` ihn höchstens veraltet; der nächste Abruf kann das gespeicherte `null` noch ausliefern. Die Abnahme „Wiederherstellen“ prüft Seite und Titel, nicht den Lader. Spike Punkt 11 ebenfalls nicht.

`rahmenDaten()` und die Sammel-Lader (`eventPoolLaden`, `fernPoolLaden`, Ortslisten, `guideZahlenLaden`, `magazinVerweiseLaden`) entscheiden nicht, ob eine Detailseite existiert. Ihr veralteter Stand ist die schon beschriebene Frist von etwa 10 Minuten über die Sammel-Tags. `guideZahlenLaden` läuft innerhalb von `rahmenDaten()`. Im Layout und in den Bausteinen unter `web/components` steht kein eigenes `"use cache"`. `heuteKurz` und `saisonTag` gehören zu Übersichten außerhalb dieses Plans.

## 3. Ganzer Plan

X1–X3 sind eingearbeitet. E1–E13, die Hauptdatensatz-Tabelle, die Pool-Regel, die Vorwärm-Muster und die Spike-Punkte 1–12 tragen weiter denselben Schnitt. Die Quelltext-Aussagen zu äußerer Lebensdauer, Tag-Weitergabe, `{ expire: 0 }` und behaltenem Eintrag bleiben richtig. Aus den Runden 1–11 bleibt außer dem neuen Punkt unten kein Befund hoch oder mittel offen.

Eine Stelle sagt Verschiedenes, ohne den Bau umzulenken: Abschnitt 3 und die Admin-Abnahme sagen, die geänderte Seite sei beim nächsten Abruf aktuell. E5 und die Abnahme „Wiederherstellen“ nehmen davon die bis zu 2 Minuten des Proxy-Fehltreffers aus. Das Ziel beschreibt den Normalfall, E5 die Ausnahme.

## Befunde

### Y1 · mittel · Plan E5, Spike Punkt 11, Abnahme · Einzel-Lader speichert „nicht gefunden“ ohne Slug-Tag

Die Seitenkomponente und `…MetaDaten` setzen den Slug-Tag. Der Einzel-Lader, den beide aufrufen, ist selbst `"use cache"` und hat einen eigenen Eintrag. Bei fehlender Zeile liefert er `null` bzw. `ort: null` und kennt keine ID. Der Plan gibt ihm den ID-Tag erst nach dem Laden und den Slug-Tag gar nicht.

Ablauf: Event ablehnen, Seite abrufen, der Lader speichert `null`. Wiederherstellen verwirft den Slug-Tag. Der nächste Abruf baut Seite und Metadaten neu, liest aber das gespeicherte `null` und antwortet wieder mit 404 bzw. dem Titel „nicht gefunden“. Dasselbe gilt für `ortLaden`, `ortEinzelnLaden` und `spielstaetteLaden`, sobald ein Ort wieder sichtbar wird. Die heutigen Tags dieser Lader sind nur `events` bzw. `orte` (`daten.ts` Zeile 327, `orte.ts` Zeile 384, `spielstaetten-daten.ts` Zeile 120). Nach dem Plan werden diese Sammel-Tags nur mit `'max'` verworfen.

Vorschlag: Jeder Einzel-Lader setzt denselben Slug-Tag wie die Seite, aus demselben dekodierten Slug, bevor er lädt. Spike Punkt 11 prüft nach dem Verwerfen des Slug-Tags auch, dass der Lader die Zeile neu liest. Die Sammel-Tags bleiben davon unberührt.

### Y2 · niedrig · Plan Abschnitt 3 · Ziel „nächster Abruf“ ohne die Proxy-Frist

Das Ziel sagt, eine Admin-Änderung erscheine auf der geänderten Seite beim nächsten Abruf. E5 und die Abnahme „Wiederherstellen“ sagen: erst nach Ablauf eines gemerkten Proxy-Fehltreffers, höchstens 2 Minuten. Für eine Inhaltsänderung ohne vorherige 404 stimmt das Ziel. Für das Wiederherstellen nicht.

Vorschlag: Im Ziel auf E5 verweisen oder den Satz auf Änderungen beschränken, bei denen der Proxy die Adresse weiter durchlässt.

## Zu den Prüffragen

1. X1–X3 sind vollständig und richtig eingearbeitet.
2. Ja. Die Einzel-Lader und die Ortslisten sind eigene `"use cache"`-Einträge. Die Einzel-Lader können `null` ohne Slug- und ohne ID-Tag speichern (Y1). `rahmenDaten()` und die Sammel-Lader entscheiden nicht über die Existenz der Detailseite.
3. Runde 12 erzeugt den Widerspruch zwischen dem Ziel „nächster Abruf“ und der 2-Minuten-Frist nur als niedrigen Punkt (Y2). Offen und mittel ist Y1. Sonst bleibt kein Befund hoch oder mittel aus den früheren Runden offen.

## Gesamteinschätzung

Runde 12 setzt den Slug-Tag auch an `…MetaDaten`, nennt die Proxy-Wartezeit und berichtigt die Statuszeile. Der gespeicherte Fehlschlag des Einzel-Laders liegt eine Ebene tiefer. Solange dieser Eintrag den Slug-Tag nicht trägt, kann das Wiederherstellen die Seite neu bauen und trotzdem das gespeicherte „nicht gefunden“ lesen.

umsetzungsreif: nein
