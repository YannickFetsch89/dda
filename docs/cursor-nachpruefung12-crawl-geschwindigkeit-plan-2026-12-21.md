# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (22.12.2026, Runde 14)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 14; Anhang L, E4-Test, E5 Einzel-Tag-Regel und Slug-Tag, Spike Punkt 7, Abnahme und Historie gelesen), `CLAUDE.md`, `docs/eigene-kettenpruefung-crawl-geschwindigkeit-2026-12-22.md`, Bericht `docs/cursor-nachpruefung11-crawl-geschwindigkeit-plan-2026-12-21.md`, Code im Worktree. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. Z1, Z2, K1, K2

| Befund | Stand | Was noch fehlt |
|---|---|---|
| Z1 `reiheLaden` fehlt in der Slug-Tag-Liste | erledigt | `reiheLaden` steht in der Slug-Tag-Liste (E5). Die Erlaubt-Liste in E4 nennt `reihe-slug-<slug>`. Der Quelltext-Test über `web/lib` trifft `reiheLaden(slug)`. Die Setz-Anweisung nennt als Tag nur `event-slug-<slug>` und `ort-slug-<slug>` (AA1). Keine Admin-Route muss `reihe-slug` verwerfen; Reihen bearbeitet der Admin nicht. |
| Z2 Abnahme „Wiederherstellen“ ohne Lader | erledigt | Abschnitt 7 nennt Seite, Metadaten und Einzel-Lader. |
| K1 Ortslink und Ticket-Quellen ohne `event-<id>` | erledigt | E5 lässt `eventOrtLink(eventId)` und `eventQuellenLaden(eventId)` den Tag `event-<eventId>` setzen. Die Fundstellen stimmen: `spielstaetten-daten.ts` Zeile 229, `ticket-button.ts` Zeile 59. Beide tragen heute nur `orte` bzw. `events`. Spike Punkt 7 a verlangt, dass beide nach `revalidateTag("event-<id>", { expire: 0 })` neu gelesen werden. Die Abnahme prüft `zuordnung_loesen`: die Event-Seite zeigt keinen Ortslink mehr. `events/[id]` bei Dublette und `orte/[id]` bei `zuordnung_loesen`, Schließen und Zusammenlegen kennen die betroffenen Event-IDs schon (E5-Tabelle). |
| K2 Ortsprogramm ohne `ort-<id>` | erledigt | E5 lässt `programmLaden(ids)` für jede ID `ort-<id>` setzen. Die Fundstelle stimmt (`spielstaetten-daten.ts` Zeile 183). `OrtProgramm` ruft dieselbe Funktion (`components/ort-programm.tsx` Zeile 18), die Orts-Metadaten ebenfalls (`app/orte/[slug]/page.tsx`). Die Abnahme verlangt, dass die Ortsseite den gelösten Termin beim nächsten Abruf nicht mehr im Programm zeigt. Ein Satz in E5 sagt noch, das Programm komme aus den Listen (AA3). |

K3 und K4 stehen in E5 als in Kauf genommen. Die Beschreibung trifft den Code; siehe Prüffrage 2.

## 2. Einzel-Tag-Regel und Quelltext-Test

Die Regel in E5 verlangt den Einzel-Tag als erste Anweisung für jede `"use cache"`-Funktion, deren Eingabe eine Event-ID, eine Orts-ID oder ein Slug ist. Der Test in E4 sucht unter `web/lib` die Parameternamen `id`, `ids`, `eventId`, `ortId` und `slug`.

Unter `web/lib` haben diese `"use cache"`-Funktionen eine ID- oder Slug-Eingabe:

| Funktion | Parameter | Von einer umgestellten Seite genutzt | Vom Test erfasst |
|---|---|---|---|
| `spielstaetteLaden`, `ortLaden`, `reiheLaden` | `slug` | ja | ja |
| `ortZeileAbfragen` | `id` | ja, Ortsseite und über `ortZeileLaden` die Event-Seite | ja |
| `programmLaden` | `ids` | ja, Ortsseite, Metadaten, `OrtProgramm` | ja |
| `eventOrtLink` | `eventId` | ja, Event-Seite | ja |
| `eventQuellenLaden` | `eventId` | ja, Event-Seite | ja |
| `eventLaden` | `kennung` | die umgestellte Detailseite soll `eventEinzelnLaden(slug)` rufen; `eventLaden` bleibt an der Legacy-Route `/event/<uuid>` und an `/api/events` | nein (AA2) |
| `guideHaeuserLaden` | `ids` | nein, nur `/orte` und `/api/guide-karte` | ja, die Regel nennt keinen eigenen Tag für diese Liste |
| `beitragLaden` | `slug` | nein, nur Magazin | ja, der Slug ist kein Event-, Orts- oder Reihen-Slug |
| `eventsFuerIds` in `magazin-daten.ts` | `ids` | nein, nur Magazin | ja |
| `orteFuerSlugs` | `slugs` | nein, nur Magazin | nein, Parameter heißt nicht `slug` |

`ortZeileLaden(id)`, `clubLaden(slug)`, `spielplatzLaden(slug)` und `weihnachtsmarktLaden(slug)` sind selbst kein `"use cache"`. Die geplanten Lader `eventEinzelnLaden(slug)` und `ortEinzelnLaden(slug, …)` fallen unter `slug`. Einen Parameter `ortId` hat heute keine `"use cache"`-Funktion unter `web/lib`.

Für die umgestellten Seiten deckt die Namensliste die Lader, die eine ID oder einen Slug bekommen. `kennung` und `slugs` fehlen in der Liste. `eventLaden(kennung)` liest Slug oder UUID und speichert bei einem Fehlschlag `null` (`daten.ts` Zeilen 323–347). Solange die Detailseite ihn nicht mehr ruft, bleibt die Wiederherstellung davon unberührt. Der Test würde einen späteren Rückgriff auf `eventLaden` nicht sehen.

`…MetaDaten(slug)` und die gespeicherten Seitenkomponenten liegen unter `web/app`, nicht unter `web/lib`. Sie prüft der andere Teil desselben Tests: Seitenkomponente, `…MetaDaten` und Einzel-Lader setzen `slugTag`.

**K3.** `ortZeileAbfragen(id)` bekommt `ort-<id>`. Die Saal-Seite ruft sie für das Haus (`orte/[slug]/page.tsx` Zeile 57). Die Event-Seite ruft `ortZeileLaden` für die Ortszeile nur bei Rang Rausgegangen, und `eventOrtLink` ruft `ortZeileAbfragen`, sobald das Event eine `ort_id` hat. Der Tag wandert an den Seiteneintrag. Eine Admin-Änderung an diesem Ort verwirft `ort-<id>` mit `{ expire: 0 }`, der nächste Abruf dieser Event- und Saal-Seiten wartet und erzeugt neu. E5 beschreibt das. Dass `eventOrtLink` denselben Tag mitbringt, ändert die Folge nicht.

**K4.** Kinder und Säle liest die Ortsseite aus `spielstaettenLaden()` (`kinderVon`, Zeile 59). Die Liste hat keinen ID-Parameter und trägt `orte`. Nach `'max'` bleibt die alte Zuordnung Haus/Saal eine Erneuerung sichtbar. Das Programm selbst hängt an `programmLaden` und ist mit K2 aktuell. Jede Orts-ID an die Liste zu hängen, würde Seiten kalt machen, die die Liste nutzen. E5 beschreibt das richtig. `parent_id` steht in der Admin-Abfrage der Ortsroute; Zusammenlegen ist eine eigene Aktion.

## 3. Widersprüche

Runde 14 schließt K1 und K2 und nimmt `reiheLaden` in die Slug-Tag-Liste. Drei Stellen sind danach unscharf, keine davon hoch oder mittel.

Die Slug-Tag-Anweisung zählt `reiheLaden` auf, nennt als zu setzenden Tag aber nur Event- und Orts-Slug. Die Erlaubt-Liste kennt `reihe-slug-<slug>`.

Der Satz „Programm … kommt weiter aus den Listen“ steht vor der Einzel-Tag-Regel. `programmLaden` ist keine Liste; K2 gibt ihm `ort-<id>`. Die Regel selbst ist eindeutig.

Das Ziel in Abschnitt 3 nennt als Ausnahme nur das Wiederherstellen. K4 lässt eine Strukturänderung Haus/Saal auf der Ortsseite eine Erneuerung später erscheinen. E5 hält das fest.

Aus den früheren Runden bleibt kein Befund hoch oder mittel offen. K1 und K2 waren mittel und sind eingearbeitet.

## Befunde

### AA1 · niedrig · Plan E5 Slug-Tag · Reihen-Slug-Tag nicht ausgeschrieben

`reiheLaden` steht in der Liste der Funktionen, die den Slug-Tag setzen. Der Satz danach verlangt `cacheTag("event-slug-<slug>")` oder `cacheTag("ort-slug-<slug>")`. `reihe-slug-<slug>` steht nur in der Erlaubt-Liste (E4) und in Anhang L. `slugTag(art, slug)` sagt nicht, dass `art` auch die Reihe ist.

Vorschlag: In der Slug-Tag-Anweisung `reihe-slug-<slug>` für `reiheLaden`, die Reihen-Seite und `reiheMetaDaten` nennen.

### AA2 · niedrig · Plan E4-Test · Parameternamen `kennung` und `slugs` fehlen, Magazin-Lader fallen mit hinein

Der Test erkennt ID- und Slug-Eingaben an fünf Namen. `eventLaden(kennung)` ist `"use cache"`, nimmt Slug oder UUID und liefert bei einem Fehlschlag `null`. Die umgestellte Detailseite soll stattdessen `eventEinzelnLaden(slug)` rufen. Die Legacy-Route `/event/<uuid>` und `/api/events` rufen `eventLaden` weiter. `orteFuerSlugs(slugs)` nutzt nur das Magazin.

Umgekehrt trifft die Namensliste `beitragLaden(slug)`, `eventsFuerIds(ids)` und `guideHaeuserLaden(ids)`. Keine umgestellte Seite ruft sie. Die Einzel-Tag-Regel sagt nicht, welchen Tag ein Magazin-Slug bekommt, und `guideHaeuserLaden` ist eine Liste für die Übersicht `/orte`.

Vorschlag: Den Test auf die Lader der Gruppen 1–4 begrenzen oder `kennung` aufnehmen und Magazin-Lader sowie `guideHaeuserLaden` ausdrücklich ausnehmen. `eventLaden` behält den heutigen Aufruferkreis.

### AA3 · niedrig · Plan E5 · „Programm kommt weiter aus den Listen“

Direkt vor dem Seiten-Tag steht: Nachbarn, ähnliche Events, Programm und „in der Nähe“ kommen weiter aus den Listen. Das Ortsprogramm kommt aus `programmLaden(ids)`, nicht aus einer Ortsliste. Die Einzel-Tag-Regel und K2 sagen das richtig. Der ältere Satz widerspricht ihnen.

Vorschlag: „Programm“ aus diesem Satz nehmen. Nachbarn, ähnliche Events und „in der Nähe“ bleiben Listen.

### AA4 · niedrig · Plan Abschnitt 3 · Ziel ohne die Ausnahme K4

Das Ziel sagt, eine Admin-Änderung erscheine auf der geänderten Event- oder Ortsseite beim nächsten Abruf, ausgenommen das Wiederherstellen. K4 nimmt Strukturänderungen Haus/Saal davon aus: Kinder und Säle kommen aus `spielstaettenLaden`, die neue Zuordnung erscheint eine Erneuerung später. E5 beschreibt die Ausnahme, das Ziel nicht.

Vorschlag: Im Ziel auf K4 verweisen, wie schon auf die Proxy-Frist.

## Zu den Prüffragen

1. Z2, K1 und K2 sind richtig eingearbeitet. Z1 ist in der Liste und in der Erlaubt-Liste eingearbeitet; die Setz-Anweisung nennt `reihe-slug-<slug>` nicht (AA1).
2. Für die umgestellten Seiten erfasst der Test die `"use cache"`-Lader mit ID- oder Slug-Eingabe. `eventLaden(kennung)` und `orteFuerSlugs(slugs)` haben andere Parameternamen; die umgestellten Seiten sollen sie nicht rufen (AA2). K3 und K4 sind richtig beschrieben.
3. Runde 14 erzeugt keinen Widerspruch hoch oder mittel. AA1–AA4 sind niedrig. Aus den früheren Runden bleibt kein Befund hoch oder mittel offen.

## Gesamteinschätzung

Runde 14 hängt den Einzel-Tag an Ortslink, Ticket-Quellen, Ortszeile und Programm und zieht die Regel samt Test über `web/lib`. Damit liest die neu gebaute Event- oder Ortsseite nach `{ expire: 0 }` nicht mehr den alten inneren Eintrag dieser Lader. Die übrigen Punkte sind Formulierungen und die Reichweite des Tests.

umsetzungsreif: ja
