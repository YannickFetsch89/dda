# Eigene Kettenprüfung zum Plan Crawl-Geschwindigkeit (22.12.2026, parallel zu Cursor Runde 13)

Grundlage: Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` in Runde 13 (Commit 71032e5), Code im Worktree.
Auftrag: Für jede umgestellte Seitenart die ganze Kette verfolgen, also Seite, `generateMetadata`, Lader und jede weitere
`"use cache"`-Funktion bis zur Datenbank. Gesucht sind Stufen, die einen alten Datensatz oder „nicht gefunden“ speichern
und keinen Tag tragen, den die Admin-Routen aus E5 mit `{ expire: 0 }` verwerfen.

Die Prüfung läuft gleichzeitig mit Cursors Runde 13. Damit Cursor nicht auf einem halb geänderten Plan arbeitet, ist
der Plan selbst noch **nicht** geändert. Die Befunde unten kommen zusammen mit Cursors Bericht in Runde 14.

## Maßstab

- Eine `"use cache"`-Funktion ist ein eigener Eintrag. Wird die Seite nach `{ expire: 0 }` auf ihrem Seiten-, ID- oder
  Slug-Tag neu gebaut, liest sie innere Einträge, die nur `events`/`orte` tragen, noch **alt**. Diese Sammel-Tags werden
  künftig nur mit `'max'` verworfen: Der erste Abruf danach liefert den alten Stand und erneuert im Hintergrund.
- Für die **geänderte** Seite ist das ein Fehler, wenn der innere Eintrag deren Hauptinhalt oder den geänderten Teil
  liefert. Dann speichert die Seite den alten Stand für einen weiteren Zyklus, also bis etwa 10 Minuten nach dem
  nächsten Abruf. E5 verspricht aber „beim nächsten Abruf aktuell“.
- Für andere Seiten und für Listen ist es gewollt (F5 b).
- Der Proxy (`lib/pfad-pruefung.ts`) ist kein `"use cache"`. Er merkt sich Treffer 10 Minuten (`TREFFER_MS`) und
  Fehltreffer 2 Minuten (`FEHLT_MS`), das steht schon in E5.

## Kette je Seitenart

| Seitenart | Stufen (Funktion · Schlüssel · Tags heute) | Befund |
|---|---|---|
| Event `/event/[k]/[slug]` | Seite → `eventLaden(slug)` (neu `eventEinzelnLaden`, Slug- und ID-Tag laut Plan) · `eventPoolLaden()` · `events` · `fernPoolLaden()` · `events` · `eventOrtLink(eventId)` · `orte` · `eventQuellenLaden(eventId)` · `events` · `ortZeileLaden(ortId)` → `ortZeileAbfragen(id)` · `orte` · `clubsLaden`, `weihnachtsmaerkteLaden`, Guide-Listen · `orte` · `beitraegeLaden` (neu `magazinVerweiseLaden`) | **K1:** `eventOrtLink(eventId)` und `eventQuellenLaden(eventId)` sind nach der **Event-ID** geschlüsselt und tragen nur Sammel-Tags. Ändert der Admin die Zuordnung (`ort_id` über Vorschlag, `zuordnung_loesen`, Schließen/Zusammenlegen) oder führt Dubletten zusammen (Quellen gehen an das behaltene Event), baut die Seite neu und liest Ortslink bzw. Ticket-Quellen alt. Pool und Fernpool sind Nebendaten (weitere Uhrzeiten, ähnliche Events), siehe Maßstab: gewollt. `ortZeileAbfragen(ortId)`: Ändert sich die Zuordnung, ändert sich auch der Schlüssel, der Eintrag ist also neu. Ändert sich nur der Ort selbst, siehe K3. |
| `/orte/[slug]` | Seite → `spielstaetteLaden(slug)` · `orte` (neu Slug-/ID-Tag laut Plan) · `spielstaettenLaden()` · `orte` (Kinder/Säle) · `ortZeileAbfragen(parentId)` · `orte` (Haus) · `programmLaden(ids)` · `orte` (Hauptinhalt) · `generateMetadata` → dieselbe Kette inkl. `programmLaden` | **K2:** `programmLaden(ids)` liefert den **Hauptinhalt**, ist nach Orts-IDs geschlüsselt und trägt nur `orte`. Nach einer Umhängung (`ort_id`, `bisher`, `zuordnung_loesen`, Zusammenlegen) baut die Ortsseite über `ort-seite-<id>` neu und speichert das **alte Programm** erneut. Damit greift die Zusage aus E5 nicht. Dasselbe gilt für die Metadaten (Anzahl kommender Termine, `noindex`). **K4:** Säle und Haus über `spielstaettenLaden()` (Liste) und `ortZeileAbfragen(parentId)`: Strukturänderungen (Haus/Saal) erscheinen eine Erneuerung später. |
| Restaurant, Kneipe `[slug]` | Seite → `ortLaden(slug)` (Weiterleitung auf Club und `notFound` entscheiden aus **derselben Zeile**, gut) · `orte` (neu Slug-/ID-Tag laut Plan) · `eventPoolLaden()` (Nähe) · `orteLaden`/`kneipenLaden` (Ähnliche) · `OrtProgramm` → `spielstaettenLaden()` + `programmLaden([ort.id, …])` | **K2** gilt auch hier: Das Programm im Guide-Detail (`components/ort-programm.tsx` Z. 18) kommt aus `programmLaden`. Es ist Nebenblock, aber genau der Teil, den eine Orts-Aktion (`zuordnung_loesen`) ändert. Mit K2 gelöst. |
| Club `[slug]` | Seite → `clubLaden(slug)` aus der Liste (neu `ortEinzelnLaden`) · `clubsLaden`, `eventPoolLaden` (Nebenblöcke) · `OrtProgramm` wie oben | wie Restaurant (K2) |
| Spielplatz `[slug]` | Seite → `spielplatzLaden(slug)` aus der Liste (neu `ortEinzelnLaden`) · `orteLaden`, `naheCafesLaden()` (ohne Schlüssel) · `eventPoolLaden` · `spielplaetzeLaden` (Nebenblöcke) | kein Befund: Nebenblöcke ohne ID-Schlüssel, Folge wie F5 b |
| Weihnachtsmarkt `[slug]` | Seite → `weihnachtsmarktLaden(slug)` aus der Liste (neu `ortEinzelnLaden`) · `saisonTag()`, `heuteKurz()` (ohne Tag, nur Uhrzeit, innerhalb der Seite) · `orteLaden`, `kneipenLaden`, `weihnachtsmaerkteLaden` (Nebenblöcke) | kein Befund |
| Reihe `/reihe/[slug]` | Seite → `reiheLaden(slug)` (Reihe + Termine in **einer** Funktion; neu Tag `events` laut Plan) | kein Befund: keine Admin-Aktion auf Reihen, Termine wie F2/F5 b |
| Gruppe 4 (Kategorie, Stadtteil, Tag, Guide-Stadtteil) | Pool, Fernpool, `hubOrteMitStatus`, `hubOrte`, `spielstaettenLaden` (Listen, Sammel-Tags) | kein Befund: Listenseiten, F5 b |
| Rahmen (alle) | `rahmenDaten()` → Wochenzähler, Top-Stadtteile, `guideZahlenLaden` (Listen) | kein Befund |

## Befunde und Lösungsvorschlag

**K1 (mittel) · Event-Seite: Ortslink und Ticket-Quellen nach der Event-ID geschlüsselt, ohne ID-Tag.**
`eventOrtLink(eventId)` (`lib/spielstaetten-daten.ts` Z. 229) und `eventQuellenLaden(eventId)` (`lib/ticket-button.ts`
Z. 59) setzen als erste Anweisung `cacheTag("event-<eventId>")`. Die Admin-Routen verwerfen diesen Tag schon für jede
geänderte Event-ID, auch beim behaltenen Event einer Dublette und bei allen umgehängten Events.

**K2 (mittel) · Ortsseite: Programm nach Orts-IDs geschlüsselt, ohne ID-Tag.** `programmLaden(ids)`
(`lib/spielstaetten-daten.ts` Z. 183) setzt als erste Anweisung `cacheTag("ort-<id>")` für **jede** ID aus `ids`. Die
Admin-Routen verwerfen `ort-<id>` schon für den alten und den neuen Ort (`bisher`, `ort_id`, Zusammenlegen). Dann
stimmen Ortsseite, Saalseiten desselben Hauses und das Programm im Guide-Detail beim nächsten Abruf. Event-Änderungen
ohne Umhängung (Titel, Uhrzeit) erscheinen im Programm weiter nach F2, wie heute.

**Allgemeine Regel statt Einzelstellen (Vorschlag für E5):** Jede `"use cache"`-Funktion, deren Eingabe eine Event-ID,
eine Orts-ID oder ein Slug ist, setzt als erste Anweisung den passenden Einzel-Tag: `event-<id>`, `ort-<id>` bzw. den
Slug-Tag. Das gilt heute für `eventEinzelnLaden`, `eventOrtLink`, `eventQuellenLaden`, `ortLaden`, `ortEinzelnLaden`,
`spielstaetteLaden`, `ortZeileAbfragen`, `programmLaden` und `…MetaDaten`. Ein Quelltext-Test prüft das für **jede**
`"use cache"`-Funktion unter `web/lib` mit einem Parameter namens `id`, `ids`, `eventId`, `ortId` oder `slug`. So fängt
der Test auch künftige Lader, und wir müssen nicht Stufe für Stufe weitersuchen.

**K3 (niedrig, Folge der Regel, bewusst in Kauf nehmen):** Mit der Regel trägt `ortZeileAbfragen(id)` den Tag `ort-<id>`.
Über die Event-Seite (Ortszeile, Z. 137) und die Saalseiten hängt er dann auch an diesen Seiten. Eine Admin-Änderung an
einem Ort, etwa zakk, macht deshalb dessen Event- und Saalseiten beim nächsten Abruf je einmal langsam: Sie werden neu
erzeugt, statt die alte Fassung zu zeigen. Orts-Änderungen im Admin sind selten, das nächtliche Vorwärmen holt die
Seiten zurück, und angezeigt wird danach die richtige Ortszeile. Der Plan nennt das in E5. Die Tag-Regel aus E4 bleibt
gültig: Das sind Einzel-Tags, keine Sammel-Tags.

**K4 (niedrig, bewusst in Kauf nehmen):** Ändert der Admin die Struktur Haus/Saal (`parent_id`, z. B. beim Zusammenlegen),
liest die neu gebaute Ortsseite Kinder und Säle aus der Liste `spielstaettenLaden()`. Die trägt nur `orte` (`'max'`), die
neue Struktur erscheint also eine Erneuerung später (≈ 10 Minuten nach dem nächsten Abruf). Jede Orts-ID als Tag an die
Liste zu hängen, würde jede Seite, die die Liste nutzt, bei jeder Orts-Änderung kalt machen. Das Programm selbst ist mit
K2 aktuell. In E5 als Ausnahme vermerken.

## Tests und Spike

- **Quelltext-Test** (`tests/seiten-speicher.test.ts`): jede `"use cache"`-Funktion unter `web/lib` mit einem
  Parameter `id`, `ids`, `eventId`, `ortId` oder `slug` setzt direkt nach `"use cache"` den Einzel-Tag (Regel oben).
- **Spike Punkt 7 a erweitert:** Nach `revalidateTag("event-<id>", {expire:0})` liest die Seite auch Ortslink und
  Ticket-Quellen neu. Nachweis über einen frischen Zeitstempel bzw. Abfragen im Log, wie Punkt 11.
- **Abnahme Admin, erweitert:** einmal `zuordnung_loesen` an einem Test-Ort nach Absprache. Die Ortsseite zeigt den
  Termin beim nächsten Abruf nicht mehr, die Event-Seite zeigt keinen Ortslink mehr.

## Nicht betroffen (geprüft)

- Weiterleitung Restaurant/Kneipe → Club: Sie entscheidet aus derselben Zeile (`ortLaden`), nicht aus einer Liste.
- Reihen: Keine Admin-Aktion wirkt auf die Reihen-Zeile.
- Gruppe 4 und Rahmen: nur Listen, Folge wie F5 b.
- `saisonTag()`/`heuteKurz()` (Weihnachtsmärkte): nur Uhrzeit, ohne Datenbank.
- Bild-Routen (`event-bild-<id>`, `ort-foto:<slug>`): eigene Routen, nicht Teil des Seiteneintrags.
