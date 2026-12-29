# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (22.12.2026, Runde 15)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 15, vollständig gelesen, Abschnitte 1–8, Anhänge und Historie), `CLAUDE.md`, Bericht `docs/cursor-nachpruefung12-crawl-geschwindigkeit-plan-2026-12-21.md`, Code im Worktree, Next.js 16.4.6 unter `web/node_modules/next/dist/server/`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. AA1–AA4 und G1–G5

| Befund | Stand | Was noch fehlt |
|---|---|---|
| AA1 Reihen-Slug-Tag | erledigt | E5 nennt `cacheTag("reihe-slug-<slug>")` für `reiheLaden`, die Reihen-Seite und `reiheMetaDaten`. `slugTag(art, slug)` gilt für `event`, `ort` und `reihe`. |
| AA2 Test-Parameter und Ausnahmen | erledigt | Die Parameterliste enthält `slugs` und `kennung`. Die Ausnahmeliste nennt die Magazin-Lader, `guideHaeuserLaden(ids)` und `eventLaden(kennung)` je mit Grund. Ein neuer Eintrag braucht einen Grund im Test. |
| AA3 Programm aus Listen | erledigt | E5 sagt: Nachbarn, ähnliche Events und „in der Nähe“ kommen aus den Listen; das Ortsprogramm kommt aus `programmLaden(ids)` mit Einzel-Tags. |
| AA4 Ziel ohne K4 | erledigt | Abschnitt 3 nennt die Ausnahme Struktur Haus/Saal, eine Erneuerung später, K4 in E5. |
| G1 Rahmen und Beispieldaten | teilweise | E4 lässt `rahmenDaten()` bei nicht ladbarem Pool „ohne Zahlen“ liefern und den Hinweis nur außerhalb der Produktion. Der Test prüft in Produktion weder Zahlen noch Hinweis. Die Regel nennt nicht alle Pool-Werte von `Kopf`, `KategorieLeiste` und `Fuss`, und der Vergleich „wie heute bei einem Fehler“ trifft den Code nicht (AB1). |
| G2 Tag-Verzeichnis und Neustart | erledigt | E5 beschreibt das Verzeichnis im Arbeitsspeicher (`tags-manifest.external.js`, `new Map()`) und die Folge: nach einem Neustart vor dem nächsten Abruf ist die gezielte Verwerfung vergessen, die Seite folgt dem normalen Takt. Spike Punkt 7 e misst das. Die Aussage zu den `"use cache"`-Einträgen stimmt; siehe Prüffrage 3. Ziel und Admin-Abnahme nennen diese Ausnahme nicht (AB3). |
| G3 K3 nur Rausgegangen und Saalseiten | teilweise | `ortZeileLaden(e.ort_id)` ruft die Event-Seite nur bei Rang Rausgegangen (`page.tsx` Zeile 137). `eventOrtLink(e.id)` läuft für jedes Event (Zeile 127) und ruft `ortZeileAbfragen`, sobald `ort_id` gesetzt ist (`spielstaetten-daten.ts` Zeilen 238–244). K3 lässt diesen Weg aus (AB2). |
| G4 Grenzen von `cacheTag` | erledigt | `NEXT_CACHE_TAG_MAX_ITEMS` ist 128, `NEXT_CACHE_TAG_MAX_LENGTH` ist 256 (`lib/constants.js` Zeilen 280–281). `cacheTag` prüft die übergebenen Tags mit `validateTags` (`use-cache/cache-tag.js` Zeile 38). Über 128 in einem Aufruf fallen die weiteren weg (`patch-fetch.js` Zeilen 119–121). Blöcke zu höchstens 100 und die Kürzung auf 256 Zeichen passen dazu. |
| G5 TTFB und Proxy | erledigt | Die Abnahme „Seltener Abruf“ verweist auf die Proxy-Zeit aus Schritt 0 und auf die Rückfrage vor Schritt 2. E1 sagt dasselbe, wenn die Proxy-Zeit schon nahe 150 ms liegt. `TREFFER_MS` ist 10 Minuten (`pfad-pruefung.ts` Zeile 98). |

## 2. G1 und `components/rahmen.tsx`

`rahmen.tsx` hat kein eigenes `"use cache"`. Das Root-Layout rendert `DatenHinweis`, `Kopf`, `KategorieLeiste` und `Fuss` (`app/layout.tsx` Zeilen 68–72).

- `Kopf` liest `wochenZaehler()` und daraus `leisteKategorien(zaehler)` für das Menü (Zeilen 35–51).
- `KategorieLeiste` liest dieselbe Wochenzählung, die Zahl der kostenlosen Events `woche.filter(istKostenlos)` und `guideZahlenLaden()` (Zeilen 132–136).
- `DatenHinweis` zeigt „Vorschau mit Beispieldaten …“, sobald `pool.quelle !== "beispiel"` nicht gilt (Zeilen 198–207).
- `Fuss` liest den Pool für die Top-Stadtteile `stadtteileZaehlen(pool.events).slice(0, 5)` und noch einmal `wochenZaehler()` für die Kategoriespalte (Zeilen 211–214).

`eventPoolLaden` liefert bei einem Fehler Beispieldaten mit `quelle: "beispiel"` und gesetztem `fehler` (`daten.ts` Zeilen 271–276). Heute zeigt der Rahmen dann Beispielzahlen und den Hinweis. Die Pool-Regel „nicht ladbar“ (Beispieldaten oder `fehler`) passt zu diesem Rückgabewert. `fernPoolLaden` nutzt der Rahmen nicht.

`guideZahlenLaden` hängt an den Ortslisten, nicht am Pool. Fällt nur der Pool aus, können die Guide-Zahlen bleiben. Das widerspricht G1 nicht.

Unvollständig ist die geschriebene Regel: „ohne Zahlen“ und „Leiste und Fuß ohne Zähler“ nennen weder die Top-Stadtteile noch den Kostenlos-Zähler noch das Kopf-Menü. Der Test prüft Zahlen und Hinweis, nicht die Stadtteil-Links. „wie heute bei einem Fehler“ stimmt nicht: heute liefert der Pool bei einem Fehler Beispieldaten.

## 3. G2, Spike Punkt 6 und E5

Das Tag-Verzeichnis ist `const tagsManifest = new Map()` in `server/lib/incremental-cache/tags-manifest.external.js` (Zeile 27). Es wird nicht auf die Platte geschrieben. `areTagsExpired` liest nur diese Map (Zeilen 28–42). Nach einem Prozessstart ist sie leer. Eine Verwerfung mit `{ expire: 0 }` von vor dem Neustart ist vergessen.

Der Standard-Handler für `"use cache"` ist ein Speicher im Prozess: Kommentar „defaults to an in-memory store“, `new LRUCache(maxSize, …)` (`server/lib/cache-handlers/default.js` Zeilen 2 und 40). `get` und `set` lesen und schreiben nur diesen Speicher. `refreshTags` tut nichts, „Nothing to do for an in-memory cache handler“ (Zeilen 142–143). Ein Neustart leert diese Einträge.

Die gespeicherte Seite ist ein anderer Speicher. Next legt sie über den Dateisystem-Cache ab (`incremental-cache/index.js` bindet `file-system-cache` ein). Spike Punkt 6 und die Abnahme „Neustart“ erwarten deshalb weiter `HIT`/`STALE` von der Platte. Der leere `"use cache"`-Speicher ändert daran nichts, solange der Seiteneintrag gilt: Ein Treffer liefert das gespeicherte HTML, ohne die inneren Lader zu fragen.

Folgen für E5:

- Startet der Prozess neu, bevor die geänderte Seite abgerufen wird, fehlt der Eintrag im Tag-Verzeichnis. Der Seiteneintrag auf der Platte trägt seine Tags weiter, gilt aber nicht als verworfen. Der nächste Abruf liefert die alte Fassung.
- Die inneren `"use cache"`-Einträge sind nach dem Neustart leer. Sobald die Seite erneuert wird, lesen die Lader die Datenbank neu. E5 sagt das richtig.
- In Produktion verwirft derselbe Handler einen `"use cache"`-Eintrag schon nach `revalidate`, nicht erst nach `expire` (`default.js` Zeilen 77–80). Die Daten-Lader haben `revalidate` 600. Das stützt die Frist von etwa 10 Minuten; die 14 Tage gelten für den Seiteneintrag.
- Ein Deploy wechselt den Build-Ordner. Die zur Laufzeit gespeicherten Seiten sind danach weg (E10). G2 betrifft den Neustart im selben Ordner, nicht den Deploy.
- Spike Punkt 6 prüft den Neustart ohne vorherige Verwerfung. Er bleibt die Prüfung, dass die Seite von der Platte kommt. Die vergessene Verwerfung prüft Punkt 7 e.

## 4. Ganzer Plan

AA1–AA4 und G2, G4 und G5 sind eingearbeitet. G1 und G3 nur teilweise. E1–E13, die Einzel-Tag-Regel, die Pool-Regel und die Spike-Punkte 1–12 tragen weiter denselben Schnitt. Die Statuszeile nennt Runde 15.

Zwei Stellen sagen Verschiedenes. Das Ziel und die Admin-Abnahme sagen, die geänderte Seite sei beim nächsten Abruf aktuell. E5 nimmt davon das Wiederherstellen, K4 und jetzt G2 aus. Das Ziel nennt Wiederherstellen und K4, nicht den Neustart.

Aus den Runden 1–14 bleibt außer dem offenen Teil von G1 kein Befund hoch oder mittel. G1 war mittel und ist nicht vollständig geschlossen.

## Befunde

### AB1 · mittel · Plan E4 `rahmenDaten()`, `components/rahmen.tsx` · G1-Regel lässt Pool-Werte des Rahmens offen

G1 verlangt, dass eine Orts-, Guide- oder Reihen-Seite bei ausgefallenem Pool keine erfundenen Rahmenwerte speichert. Die neue Regel sagt „ohne Zahlen“ und „Leiste und Fuß ohne Zähler“. `Fuss` baut die Top-Stadtteile aus `pool.events` (Zeilen 212–213). `KategorieLeiste` zählt die kostenlosen Events aus derselben Woche (Zeile 135). `Kopf` blendet Kategorien nach dem Wochenzähler aus (Zeilen 37 und 51). Bleiben diese Werte am Beispiel-Pool, speichert die Seite erfundene Stadtteil-Links oder Zähler, während der Hauptdatensatz echt ist.

„wie heute bei einem Fehler“ trifft nicht zu. `eventPoolLaden` antwortet auf einen Fehler mit Beispieldaten (`daten.ts` Zeilen 271–276), nicht mit einem leeren Rahmen. Der Test verlangt in Produktion weder Zahlen noch Hinweis. Stadtteil-Links prüft er nicht.

Vorschlag: Bei nicht ladbarem Pool liefert `rahmenDaten()` keine Wochenzähler, keinen Kostenlos-Zähler, keine Top-Stadtteile und keine Beispiel-Events. Guide-Zahlen dürfen bleiben, wenn die Ortslisten laden. Der Hinweis erscheint nur außerhalb der Produktion. Der Test prüft in Produktion auch die leeren Top-Stadtteile. Den Vergleich „wie heute bei einem Fehler“ streichen.

### AB2 · niedrig · Plan E5 K3 · `eventOrtLink` hängt `ort-<id>` an weitere Event-Seiten

K3 sagt, `ort-<id>` hänge an Saalseiten und an Event-Seiten, die `ortZeileLaden` aufrufen, und das seien nur Events mit Hauptquelle Rausgegangen. Das stimmt für Zeile 137. Jede Event-Seite ruft aber `eventOrtLink(e.id)` (Zeile 127). Hat das Event eine `ort_id`, liest `eventOrtLink` die Ortszeile über `ortZeileAbfragen` (Zeilen 238–244). Nach der Einzel-Tag-Regel trägt `ortZeileAbfragen` den Tag `ort-<id>`. Der Tag wandert an den Seiteneintrag. Eine Admin-Änderung an diesem Ort macht dann auch diese Event-Seite einmal langsam, nicht nur die Rausgegangen-Seite.

Die Folge bleibt dieselbe Art wie K3: einmal neu erzeugen, Inhalt danach richtig. Falsch ist nur die Menge der Seiten.

Vorschlag: K3 um die Event-Seiten ergänzen, deren `eventOrtLink` eine `ort_id` auflöst.

### AB3 · niedrig · Plan Abschnitt 3 und Abschnitt 7 · Ziel und Admin-Abnahme ohne die Ausnahme G2

E5 sagt: Startet der Prozess neu, bevor die geänderte Seite abgerufen wird, ist die Verwerfung vergessen, und die Seite wird erst nach dem normalen Takt frisch. Das Ziel nennt als Ausnahmen nur Wiederherstellen und K4. Die Admin-Abnahme verlangt die Änderung beim nächsten Abruf. Ein Neustart dazwischen ist selten und in E5 in Kauf genommen. Ziel und Abnahme sagen das nicht.

Vorschlag: Im Ziel und in der Admin-Abnahme auf G2 verweisen, wie schon auf Wiederherstellen und K4.

## Zu den Prüffragen

1. AA1–AA4, G2, G4 und G5 sind richtig eingearbeitet. G1 und G3 nur teilweise (AB1, AB2).
2. Die Regel für `rahmenDaten()` ist nicht vollständig. `DatenHinweis` ist beschrieben. `Kopf`, `KategorieLeiste` und `Fuss` lesen weitere Pool-Werte, die „ohne Zahlen“ nicht sicher einschließt.
3. Ja. Das Tag-Verzeichnis ist eine `Map` im Arbeitsspeicher. Der Standard-Handler für `"use cache"` hält die Einträge in einem LRU-Speicher; ein Neustart leert ihn. Spike Punkt 6 bleibt gültig, weil die Seite von der Platte kommt. Für E5 gilt: Nach einem Neustart vor dem Abruf ist die gezielte Verwerfung vergessen; die spätere Erneuerung liest frisch, weil die inneren Einträge weg sind.
4. Neu sind AB1 mittel sowie AB2 und AB3 niedrig. Offen und mittel ist AB1. Sonst bleibt kein Befund hoch oder mittel aus den früheren Runden offen.

## Gesamteinschätzung

Runde 15 schreibt die Reihen-Tags aus, grenzt den Einzel-Tag-Test ein und beschreibt den Neustart richtig. Der Standard-Cache bestätigt G2. Die Rahmen-Regel zu G1 lässt die Top-Stadtteile und die übrigen Pool-Zähler offen. Solange eine gespeicherte Ortsseite bei ausgefallenem Pool noch Beispielwerte im Fuß zeigen kann, ist der Befund mittel nicht geschlossen.

umsetzungsreif: nein
