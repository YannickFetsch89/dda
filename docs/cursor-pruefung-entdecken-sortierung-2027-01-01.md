# Cursor-Prüfung: Entdecken, Standard-Sortierung nach Datum (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `1d4aa33`. Auftrag: `/entdecken` sortiert standardmäßig nach Datum und Uhrzeit statt nach „Beliebt“ (Auftraggeber 01.01.2027). Kein Code geändert. `web/tests/entdecken-sortierung.test.ts` lief grün (3 Tests). Die Ordnung von `nachZeitAb` habe ich zusätzlich auf Antisymmetrie und Transitivität geprüft, auch gemischt mit Dauerangeboten. Öffentlich gelesen, Stand vor diesem Commit: `/entdecken` (Standard noch „Beliebt“), `?datum=woche&sort=datum` (Ausstellungen mit altem Beginn vorn), `?sort=beliebt`, `?sort=neu`, Suche `?q=True Crime&datum=alle` (Touren zwischen den Terminen) und `?q=K20`.

**Ergebnis:** kein Befund. pushfähig: ja.

## Was hält

### nachZeitAb: gültige Ordnung

`nachZeitAb(von)` vergleicht zuerst, ob genau eine der beiden Zeilen ein Dauerangebot ist (`web/lib/ableitungen.ts:121–122`, `web/lib/datum.ts:283–284`). Dauerangebote stehen damit hinter allen übrigen Treffern. Zwei Dauerangebote ordnet der Titel (`:123`). Alle übrigen Zeilen: Tag, dann Uhrzeit, ohne Uhrzeit `"99"` ans Tagesende, dann Titel (`:124`). Eine Laufzeit mit Beginn vor `von` zählt ab `von` (`:119`). Die Uhrzeit kommt als `HH:MM` aus dem Pool (`web/lib/daten.ts:81`); `"99"` liegt hinter jeder solchen Uhrzeit. `localeCompare` ist auf Zeichenketten eine totale Ordnung. Die Zusammensetzung aus Dauer-Flag, Tag, Uhrzeit und Titel ist deshalb antisymmetrisch und transitiv. Eine Gegenprobe mit Terminen, einer laufenden Ausstellung und Dauerangeboten, darunter zwei mit gleichem Titel, hat das bestätigt. `Array.sort` ist stabil; zwei Zeilen mit gleichem Schlüssel behalten ihre bisherige Reihenfolge.

Ohne Dauerangebote in der Zeitraum-Liste (`mitDauerangeboten` nur bei Suche, `web/app/entdecken/page.tsx:93–94`) wirkt derselbe Vergleich wie Datum und Uhrzeit, nur mit dem angehobenen Beginn der Laufzeiten. Live zeigt `?sort=datum` heute noch die Ausstellungen vorn, weil der alte Vergleich `nachZeit` den gespeicherten Beginn nimmt (`web/lib/ableitungen.ts:108–109`). Genau das hebt `nachZeitAb` auf.

### Standard, alte sort-Links, abhängige Teile der Seite

Ohne `sort` oder mit unbekanntem Wert gilt `"datum"` (`web/app/entdecken/page.tsx:79–80`). `?sort=beliebt` nimmt weiter `nachBeliebtheit`, `?sort=neu` weiter `nachNeu`, `?sort=datum` jetzt `nachZeitAb(z.von)` (`:100`). `SORTIERUNGEN` enthält weiter `beliebt`, `datum` und `neu` (`:29–33`). Die Startseite verlinkt „Alle beliebten Events“ mit `sort=beliebt` (`web/app/page.tsx:207`). Die Suche behält vorhandene Parameter außer `q` und `seite` (`web/app/entdecken/page.tsx:157–160`); `url()` übernimmt `sort` aus den aktuellen Parametern (`:49–51`). Die Sortierwahl steht nicht als eigene Leiste auf der Seite; die Links bleiben der Weg.

Die neue Reihenfolge betrifft die Trefferliste. Highlights kommen aus `highlights(pool)`, nicht aus der Trefferfolge (`:125–126`, `web/lib/ableitungen.ts:396–404`). Der Sachsatz zählt Kategorien und Länge, nicht die Reihenfolge (`web/lib/tagestext.ts:74–78`) und steht nur ohne Parameter (`web/app/entdecken/page.tsx:123`). Der Zähler ist `treffer.length` (`:147`). „Mehr laden“ nimmt die ersten `seite * 12` der sortierten Treffer (`:28`, `:106`, `:374–376`); die Seiten folgen derselben Ordnung. Die Event-Karten sind die sichtbare Liste. Eine eigene JSON-LD-Liste hat `/entdecken` nicht. Der Fernpool-Ausblick filtert ohne `mitDauerangeboten` und sortiert weiter mit `nachZeit` (`:108–120`); die fernen Treffer beginnen im Ausblick-Fenster, ein Anheben auf `z.von` wäre dort derselbe Tag. Orte-Treffer kommen aus `orteSuchen` und stehen vor den Events (`:73–74`, `:317–323`, `web/lib/orte-suche.ts:20–21`). Die Bezirkskarte ist ein Link, keine Event-Karte (`:248`).

### Suche und Dauerangebote

Bei einer Suche setzt die Seite `mitDauerangeboten` (`:94`) und den Zeitraum auf 60 Tage, wenn kein Datum gewählt ist (`:78`). `nachZeitAb` legt die Touren ans Ende, untereinander nach Titel. Live zeigt `?q=True Crime&datum=alle` die beiden True-Crime-Touren derzeit zwischen den Terminen, weil der Standard noch „Beliebt“ ist. Nach dem Commit stehen zuerst die Termine nach Datum und Uhrzeit, danach die Touren. `?sort=beliebt` und `?sort=neu` behalten ihre eigene Ordnung; die Touren können dort weiter zwischen den Terminen stehen. Ohne Suche kommen keine Dauerangebote in die Liste.

### Test

`web/tests/entdecken-sortierung.test.ts` prüft Uhrzeit und „ohne Uhrzeit ans Tagesende“ (`:11–19`), die laufende Ausstellung ab `von` hinter dem Termin desselben Tages (`:22–28`) und die Dauerangebote am Ende nach Titel (`:31–34`). Der Lauf war grün.

## Befunde

Keine.

## pushfähig: ja
