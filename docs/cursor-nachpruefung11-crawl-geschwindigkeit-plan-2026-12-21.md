# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (22.12.2026, Runde 13)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 13, vollständig gelesen, Abschnitte 1–8, Anhänge und Historie), `CLAUDE.md`, Bericht `docs/cursor-nachpruefung10-crawl-geschwindigkeit-plan-2026-12-21.md`, Code im Worktree, Next.js 16.4.6. Die Doku sagt, dass eine innere gecachte Funktion ihren eigenen Eintrag behält (`use-cache.md` Zeile 140) und dass der äußere Eintrag bei ausdrücklichem `cacheLife` seine eigene Lebensdauer behält (`cacheLife.md` Zeile 406). Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

Danach ist der ganze Plan noch einmal gegen Code und die früheren Befunde hoch und mittel gelesen.

## 1. Y1–Y2

| Befund | Stand | Was noch fehlt |
|---|---|---|
| Y1 Einzel-Lader speichert `null` ohne Slug-Tag | erledigt | E5 lässt jede `"use cache"`-Funktion auf dem Weg zum Hauptdatensatz, die den Slug erhält, den Slug-Tag als erste Anweisung setzen. Genannt sind die gespeicherte Komponente, `…MetaDaten`, `eventEinzelnLaden`, `ortLaden`, `ortEinzelnLaden` und `spielstaetteLaden`. Der Quelltext-Test in E4 prüft Seite, `…MetaDaten` und Einzel-Lader. Spike Punkt 11 prüft alle drei Event-Einträge und verlangt, dass der Lader die Zeile neu liest. Die heutigen Lader tragen nur `events` bzw. `orte` (`daten.ts` Zeile 327, `orte.ts` Zeile 384, `spielstaetten-daten.ts` Zeile 120). `reiheLaden` fehlt in der Aufzählung; das ist Z1, kein offener Teil von Y1, weil Reihen im Admin nicht wiederhergestellt werden. |
| Y2 Ziel ohne Proxy-Frist | erledigt | Abschnitt 3 nennt die Ausnahme: Wiederherstellen erst nach Ablauf eines gemerkten Proxy-Fehltreffers, höchstens 2 Minuten, Verweis auf E5. `FEHLT_MS` ist 2 Minuten (`web/lib/pfad-pruefung.ts` Zeile 99). |

## 2. Kette bis zur Datenbank

Der Hauptdatensatz entscheidet, ob die Detailseite existiert. Nebenblöcke entscheiden das nicht. Ihr alter Stand ist die schon beschriebene Frist von etwa 10 Minuten über die Sammel-Tags `events` und `orte`, die E5 mit `'max'` verwirft. Ein alter Nachbareintrag darf die geänderte Seite nicht am neuen Hauptdatensatz hindern: Der Einzel-Lader liest eine Zeile und trägt nach dem Plan den ID-Tag, den die Admin-Routen mit `{ expire: 0 }` verwerfen.

**Gruppe 1, `/event/[kategorie]/[slug]`.** Heute rufen Seite und `generateMetadata` `eventLaden` (`page.tsx` Zeilen 45 und 70). Der sucht im Pool und fragt sonst eine Zeile mit `abgelehnt = false` (`daten.ts` Zeilen 323–347). Fehlt sie, ist das Ergebnis `null`; die Metadaten liefern „Event nicht gefunden“ und werfen nicht (Zeile 46). Der Plan ersetzt das durch `eventEinzelnLaden`, genau diese Einzelabfrage, ohne Pool. Danach: gespeicherte Komponente und `eventMetaDaten` → `eventEinzelnLaden` → Datenbank. `mitSpalten` ist kein eigener Cache (`daten.ts` Zeilen 123–131). Beide und der Lader setzen nach dem Plan den Slug-Tag vor dem Laden; nach einem Treffer kommen `event-<id>` und `event-seite-<id>`. Ablehnen speichert im Lader `null` ohne ID. Wiederherstellen verwirft `event-slug-<slug>` in `events/[id]` und `protokoll`. Der nächste Seitenaufbau liest den Lader neu, nicht das gespeicherte `null`.

Weiter ruft die Seite `eventPoolLaden` bzw. bei fernen Events `fernPoolLaden` (weitere Uhrzeiten, Nachbarn, ähnliche Events), `clubsLaden` → `clubOrteLaden`, `hubOrte` → die Ortslisten, `eventOrtLink` → `ortZeileAbfragen`, `eventQuellenLaden`, `ortZeileLaden` → `ortZeileAbfragen`, `weihnachtsmaerkteLaden` und, geplant, `magazinVerweiseLaden`. Diese Einträge tragen Sammel-Tags, bei `eventQuellenLaden` und `eventOrtLink` den Schlüssel der Event-ID, keinen Slug-Tag. Sie speichern keine Entscheidung „diese Event-Seite gibt es nicht“. Der Proxy prüft den Slug selbst (`pfad-pruefung.ts` Zeilen 463–468) und lässt die UUID-Altadresse nur unter `/event/<uuid>` zu, nicht als Slug der Detailroute.

**Gruppe 2.**

- `/orte/[slug]`: Seite und Metadaten → `spielstaetteLaden` → eine Zeile (`spielstaetten-daten.ts` Zeilen 118–140). Fehlt sie, `{ ort: null, fehler: false }`. Plan: Slug-Tag und `ort-<id>`. Danach `spielstaettenLaden` (Liste), bei einem Saal `ortZeileAbfragen(parentId)` und `programmLaden(ids)`. `ortZeileAbfragen` ist `"use cache"`, Schlüssel ist die ID, Tag heute nur `orte` (Zeilen 147–164). Fehlt das Haus, bleibt die Saal-Seite bestehen; `notFound()` hängt an `spielstaetteLaden`. Den alten Haus-Datensatz trifft die Admin-Änderung des Hauses über `ort-<haus-id>` auf der Haus-Seite sofort; die Saal-Seite ist eine andere Seite. `programmLaden` und `spielstaettenLaden` sind Listen mit Tag `orte`.
- Restaurant und Kneipe: `ortLaden` → eine Zeile (`orte.ts` Zeilen 382–411). Plan: Slug-Tag, `ort-<id>`, Fehler wirft. Die Seite prüft danach den Typ und leitet einen sichtbaren Club per 308 weiter. Nebenblöcke: `orteLaden` bzw. `kneipenLaden` → `orteLaden`, `eventPoolLaden`, `OrtProgramm` → `spielstaettenLaden` und `programmLaden`.
- Club, Spielplatz, Weihnachtsmarkt: heute `clubLaden`, `spielplatzLaden` und `weihnachtsmarktLaden`, jeweils Filter über die Liste (`clubs-daten.ts` Zeilen 12–13, `spielplaetze-daten.ts` Zeilen 55–56, `weihnachtsmaerkte-daten.ts` Zeilen 50–51). Die Listen sind eigene Einträge mit Tag `orte`. Der Plan ersetzt die Einzel-Lektüre durch `ortEinzelnLaden` mit Slug-Tag und `ort-<id>`. Die Listen bleiben für ähnliche Orte, Cafés (`naheCafesLaden`) und beim Weihnachtsmarkt für Gruppe und Geschwister. Nach dem Wiederherstellen darf die Liste den Ort noch vermissen; die Detailseite liest ihn nicht mehr aus der Liste.
- `/orte/[slug]` und die Guide-Details teilen denselben Orts-Slug-Tag. `orte/[id]` liest `bisher.slug` (Zeile 118) und verwirft ihn. `protokoll` liest für Orte heute kein `slug` (Zeile 73); der Plan ergänzt das.

**Gruppe 3, `/reihe/[slug]`.** Seite und `generateMetadata` → `reiheLaden` → Tabelle `reihen`, dann die Termine aus `events` (`reihen.ts` Zeilen 27–74). Kein weiterer `"use cache"`-Aufruf. Fehlt die Reihe oder scheitert das Lesen, ist das Ergebnis heute `null`; die Metadaten liefern „Reihe nicht gefunden“. Der Plan lässt Lesefehler werfen und gibt `reiheLaden` den Tag `events`. Einen Slug-Tag nennt die Aufzählung in E5 nicht (Z1). Reihen bearbeitet der Admin nicht. Eine Admin-Änderung an einem Termin erreicht die Reihen-Seite über `events` mit `'max'`, also als andere Seite. Der Proxy beantwortet eine unbekannte Reihe selbst mit 404 (`reiheVorhanden`).

Im Layout und unter `web/components` steht kein eigenes `"use cache"`. `OrtProgramm` ruft nur die Lader oben. `rahmenDaten()` lädt den Rahmen; `guideZahlenLaden` läuft darin. `saisonTag` auf dem Weihnachtsmarkt-Detail liefert nur das Datum, keinen Datensatz. Die Sammel-Lader können einen alten Datensatz halten. Keiner von ihnen ist nach dem Plan die Quelle, aus der die wiederhergestellte Detailseite ihr „nicht gefunden“ liest.

## 3. Ganzer Plan

Y1 und Y2 sind eingearbeitet. E1–E13, die Hauptdatensatz-Tabelle, die Pool-Regel, die Vorwärm-Muster und die Spike-Punkte 1–12 tragen weiter denselben Schnitt. Die Statuszeile nennt Runde 13. Aus den Runden 1–12 bleibt kein Befund hoch oder mittel offen.

Zwei Stellen sind unscharf, ohne den Bau der Wiederherstellung umzulenken. Die Aufzählung der Slug-Tag-Lader nennt `reiheLaden` nicht, obwohl der Satz davor jede Funktion mit Slug auf dem Weg zum Hauptdatensatz meint und `reiheLaden` `null` speichern kann. Die Abnahme „Wiederherstellen“ nennt den Slug-Tag nur an Seite und Metadaten; Spike Punkt 11 und der Quelltext-Test nennen den Lader. Die Abnahme verlangt trotzdem den richtigen Titel und die wieder sichtbare Seite.

## Befunde

### Z1 · niedrig · Plan E5, E4-Test · `reiheLaden` fehlt in der Slug-Tag-Liste

E5 sagt zuerst: Jede `"use cache"`-Funktion auf dem Weg zum Hauptdatensatz, die den Slug erhält, setzt den Slug-Tag. Die Klammer danach zählt `eventEinzelnLaden`, `ortLaden`, `ortEinzelnLaden` und `spielstaetteLaden` auf. `reiheLaden` erhält den Slug, ist selbst `"use cache"` und liefert bei fehlender Reihe `null` (`web/lib/reihen.ts` Zeilen 27–35). Der Plan gibt ihm `cacheTag("events")`, keinen Slug-Tag. Der Quelltext-Test spricht von „Einzel-Lader“; Schritt 3 unterscheidet „Einzel-Lader bzw. `reiheLaden`“.

Für die Wiederherstellung fehlt dadurch kein Admin-Weg. Reihen werden im Admin nicht bearbeitet, und die drei Routen verwerfen nur Event- und Orts-Slug-Tags. Eine Reihen-Seite folgt dem Takt des Tags `events`. Der Satz „jeder Eintrag, der nicht gefunden speichern kann, trägt einen Tag, den eine Admin-Änderung treffen kann“ trifft auf `reiheLaden` so nicht zu.

Vorschlag: `reiheLaden` in der Klammer und im Quelltext-Test nennen, Slug-Tag aus dem URL-Slug, ohne neue Admin-Route. Oder im selben Absatz sagen, dass Reihen keinen Slug-Tag brauchen, weil keine Admin-Route eine Reihe wieder sichtbar macht.

### Z2 · niedrig · Plan Abschnitt 7 · Abnahme nennt den Lader nicht

Die Abnahme „Wiederherstellen“ verlangt nach mehr als 2 Minuten die Seite mit richtigem `<title>` und begründet das mit „Slug-Tag an Seite und Metadaten“. Spike Punkt 11 und der Test in E4 prüfen den Einzel-Lader mit. Die Abnahme würde einen stehengebliebenen Lader am Titel und am Inhalt trotzdem sehen. Der Klammertext ist nur kürzer als die Regel.

Vorschlag: In der Abnahme denselben Satz wie in Spike Punkt 11 verwenden: Seite, Metadaten und Einzel-Lader.

## Zu den Prüffragen

1. Y1 und Y2 sind vollständig und richtig eingearbeitet. Die Aufzählung zu Y1 lässt `reiheLaden` aus; das steht als Z1 daneben und lässt Y1 für die Admin-Wiederherstellung erledigt.
2. Auf dem Weg zum Hauptdatensatz der Gruppen 1 und 2 setzt der Plan den Slug-Tag an Seite, `…MetaDaten` und Einzel-Lader und nach dem Treffer den ID-Tag. Es bleibt keine Stufe, die dort „nicht gefunden“ oder den alten Hauptdatensatz speichert, ohne einen Tag, den die Admin-Routen aus E5 mit `{ expire: 0 }` verwerfen. Weitere `"use cache"`-Stufen speichern Listen, Nebenzeilen oder beim Saal das Haus; sie tragen Sammel-Tags und entscheiden nicht über die Existenz der Detailseite. `reiheLaden` kann `null` speichern und trägt nach der Aufzählung nur `events` (Z1). Die Admin-Routen stellen keine Reihe wieder her.
3. Runde 13 erzeugt keinen Widerspruch hoch oder mittel. Z1 und Z2 sind niedrig. Aus den früheren Runden bleibt kein Befund hoch oder mittel offen.

## Gesamteinschätzung

Runde 13 setzt den Slug-Tag auch an die Einzel-Lader und nimmt die Proxy-Frist ins Ziel. Damit liest die nach dem Wiederherstellen neu gebaute Event- oder Ortsseite nicht mehr das gespeicherte `null` des Laders. Die übrigen Einträge auf dem Weg zur Datenbank sind Listen oder Nebenzeilen mit der Frist der Sammel-Tags. Die zwei übrigen Punkte ändern diese Kette nicht.

umsetzungsreif: ja
