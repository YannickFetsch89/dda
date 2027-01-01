# Cursor-Prüfung: Plan Etappe A4 Stufe 2, Pool-Abfrage teilen (01.01.2027)

Geprüft am 01.01.2027, nur gelesen. Stand `6bce257` auf `claude/sitemap-indexierung-5db25a`, Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Grundlage: `CLAUDE.md` (SQL wiederholbar, Kontrollblock, Ausführung durch den Auftraggeber), Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 10, Abschnitt 11, Abschnitt 12 und Historie ab „01.01.2027 – Prüfskript vorher“, `web/lib/daten.ts` (`ausSupabaseLaden`, `seiteMitZweitemVersuch`, `SPALTEN_VARIANTEN`, `poolGrenzen`, `magazinPoolLaden`), `web/lib/spielstaetten-daten.ts` (`kommendeJeOrt`, `programmLaden`), `web/lib/reihen.ts`, `.github/workflows/diagnose.yml` (Zählung der Pool-Zeilen), `database/events_index_pruefung_2027-01-01.sql` (Muster), `database/schema.sql` (`datum` NOT NULL, `idx_events_datum`), `database/auth_rollen.sql` (Policy „Events lesen“, `ist_admin`), `scraper/utils/laufzeit.py` (`laeuft_noch_filter`).

Nur gelesen: Zählungen über den Lese-Schlüssel der Website, Filter wie die Website (`abgelehnt = false`). Kein `EXPLAIN` in diesem Lauf; die Planformen stammen aus der Historie vom 01.01. Code und Plan unverändert, nichts committet.

Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offenen Befund hoch oder mittel.

Zählung 01.01.2027, `heute` = 2027-01-01, `bis` = 2027-03-02:

| Menge | Zeilen |
|---|---|
| Heutiger Pool (ODER, Obergrenze) | 2.979 |
| Teil L (`datum` < heute, `datum_bis` ≥ heute) | 58 |
| Teil K (`datum` ≥ heute, `datum` ≤ bis) | 2.921 |
| `datum_bis` ≥ heute (alle Zeilen) | 98 |
| davon `datum` ≥ heute | 40 |
| davon `datum` < heute | 58 |
| Pool mit leerem `datum_bis` | 2.890 |
| Abgelehnt in L oder im K-Fenster | 0 |
| `kommendeJeOrt` heute | 3.162 |
| L′ / K′ | 26 / 3.136 |
| `datum` < heute (Vergangenheit) | 8.391 |

58 + 2.921 = 2.979 und 26 + 3.136 = 3.162. Die Mengen stimmen an diesem Tag.

## Prüffragen

### 1. Beweis in E30

Teil L und Teil K sind disjunkt: `datum` ist `NOT NULL`, L verlangt `datum < h`, K verlangt `datum >= h`. Eine Zeile kann nicht in beiden Teilen stehen.

Die heutige Bedingung in `ausSupabaseLaden` ist `abgelehnt = false` und `(datum >= h OR datum_bis >= h)` und `datum <= bis`. Für `datum >= h` bleibt `datum <= bis`: das ist K. Für `datum < h` bleibt `datum_bis >= h`; `datum <= bis` gilt dann, sobald `bis >= h`. `poolGrenzen` setzt `bis` auf mindestens `von + 60`, also gilt `bis >= h`, wenn `h` der erste Parameter der Funktion ist. Leeres `datum_bis`: `datum_bis >= h` ist unbekannt, die Zeile fällt aus L und aus dem heutigen ODER, sobald `datum < h`. In K spielt `datum_bis` keine Rolle; eine Zeile mit `datum >= h` bleibt drin, auch wenn `datum_bis` leer ist. Heute haben 2.890 der 2.979 Pool-Zeilen ein leeres `datum_bis`. Abgelehnte Zeilen fallen in beiden Teilen und heute über `abgelehnt = false` heraus.

Der Magazin-Pool und die Social-Auswahl rufen `magazinPoolLaden(von, bis)`. `ausSupabaseLaden` bekommt `von` als `heute` und `poolGrenzen(von, bis)` als Obergrenze, mindestens `von + 60`. Liegt `von` vor dem Kalendertag, verschiebt sich die Grenze mit. Der Beweis gilt, solange die Teilung dieselben Argumente nimmt wie die heutige ODER-Abfrage. Eine spätere Obergrenze vergrößert nur K, genau wie heute.

„L, dann K“ ist die heutige Reihenfolge `datum, id`: jedes L-Datum liegt vor jedem K-Datum, innerhalb eines Teils sortieren beide Abfragen nach `datum, id`, und `id` ist eindeutig. Gleicher Kalendertag in L und K kommt nicht vor.

Die Zahl „höchstens 85“ in E30 trifft Teil L an diesem Tag nicht als Bestandszahl. Die Historie nennt 85 Zeilen mit `datum_bis >= heute`. Am 01.01. sind es 98 solche Zeilen, Teil L hat 58 (AG8).

### 2. E31, Blättern, Diagnose

Spalten-Rückfall über beide Teile, ein Budget für den zweiten Versuch, Log-Wortlaut und unveränderter Fernpool sind benannt. `ausSupabaseLaden` hält `variante` und `budget` schon heute über den ganzen Aufruf. `diagnose.yml` zählt die Teilzeichenketten `Event-Pool: Zeitüberschreitung bei Seite`, `Fernpool: …`, `Magazin-Pool: …` und `zweiter Versuch erfolgreich`; die Seitenzahl selbst liest es nicht. Der Fernpool-Zweig setzt `datum >= heute` und `kategorie is not null` und bleibt außerhalb der Teilung.

Offen bleibt die Seitenzahl beim Blättern. Heute steuert ein Zähler `seite` zugleich `range` und die Logzeile `Seite ${seite + 1}`. E31 verlangt 20 Seiten insgesamt und eine fortlaufende Log-Seitenzahl, sagt aber nicht, dass `range` in Teil K wieder bei 0 beginnt. Derselbe Zähler für beides würde K ab der Zeile nach L lesen und den Anfang von K auslassen (AG1).

`range` ist ein Versatz. Ändert sich der Bestand zwischen zwei Seiten, kann eine Zeile fehlen oder doppelt kommen. Das gilt heute schon. Die Teilung setzt eine zweite Naht: L ist zu Ende, dann beginnt K. Eine Zeile, deren `datum` in dieser Zeit über die Grenze wandert, kann in beiden Teilen fehlen oder in beiden stehen. Die Menge ist klein (L = 58), der Fall ist derselbe wie beim heutigen Versatz (AG9).

Die gemeinsame Obergrenze von 20 Seiten zählt heute die Seiten einer Abfrage. Getrennt gilt `ceil(L/1000) + ceil(K/1000)`, heute 1 + 3 = 4. Nahe 20.000 Zeilen kann die Teilung eine Seite früher enden als die heutige Abfrage (AG10). Der heutige Pool liegt weit darunter.

### 3. E32, `kommendeJeOrt`

Die Funktion zählt `ort_id` und liest jede Seite. Die Reihenfolge ändert die Zählung nicht, solange alle Zeilen genau einmal gelesen werden. `datum, id` ist eindeutig und trägt das Blättern. L′ und K′ ohne Obergrenze ergeben dieselbe Menge wie das heutige ODER: am 01.01. 26 + 3.136 = 3.162.

Die geschriebenen Filter in E32 lassen `abgelehnt = false` weg. Der Code setzt den Filter, die Website liest als `anon`, und die Policy blendet abgelehnte Zeilen aus. Für den Website-Weg bleibt die Zählung gleich, wenn der Bau den heutigen Filter behält (AG6). Die Obergrenze von 50 Seiten steht heute in der Schleife; E32 nennt sie nicht (AG7).

### 4. E35, Pläne und Abnahme

Die Idee trägt: Pläne der geteilten Abfragen prüfen, bevor Code entsteht, als `anon`, mit generischem Plan für den vorbereiteten Weg. Ob der Planer die guten Indizes wählt, zeigt erst das noch ungeschriebene Skript. Die Abnahme, wie sie dasteht, entscheidet das nicht eindeutig.

Für Teil K mit beiden Grenzen in `Index Cond` liest `idx_events_datum` ab `heute` und endet bei `bis`. Fehlt die untere Grenze, liest derselbe Index die Vergangenheit (`datum` < heute: 8.391 Zeilen). Abnahme (b) und (c) verlangen beide Grenzen. Dieser Fall ist benannt.

Für Teil L kann der Planer `idx_events_datum` mit `datum < heute` nehmen und die Vergangenheit lesen. Abnahme (a) verlangt für den Lauf mit festen Daten `events_datum_bis_idx`. Abnahme (c) verbietet für den generischen Plan nur die Form „`Index Scan using idx_events_datum` nur mit `datum < $1`“. Ein Seq Scan oder ein Bitmap-Scan über `idx_events_datum` fällt durch diese Klammer nicht (AG3).

E35 beschreibt die generischen Pläne von L und K mit `$1` heute, `$2` bis, `$3` limit, `$4` offset. Teil L hat keine Obergrenze `bis`. Die Website-Abfrage von L bindet den Starttag an `datum <` und an `datum_bis >=` (AG2).

`kommendeJeOrt` läuft ebenfalls über PostgREST. Heute wählt der Planer `events_pkey` und verwirft die Vergangenheit; nach dem Index lag die erste Seite bei 16 ms. Abnahme (d) sagt „L′/K′ ebenso, < 100 ms“. „Ebenso“ kann (a), (b) oder (c) meinen. (b) verlangt beide Datumsgrenzen; K′ hat keine Obergrenze. Ein Plan, der die Vergangenheit liest und unter 100 ms bleibt, wäre nach der Zeitgrenze bestanden. Generische Pläne für L′ und K′ fehlen (AG4).

Abnahme (a): `events_datum_bis_idx` liefert alle Zeilen mit `datum_bis >= heute`. Am 01.01. sind das 98 Zeilen, Teil L behält 58. `2 × 58 = 116`. Der richtige Plan liegt heute darunter, mit 18 Zeilen Abstand. Wächst die Zahl der kommenden Mehrtages-Events, kann derselbe richtige Plan die Grenze reißen (AG5).

Die Zeitgrenzen 20 ms und 100 ms nennen keinen warmen Lauf. Die Historie vom 01.01. zeigt denselben schlechten Plan mit 1.560 ms im ersten Lauf und 106 ms direkt danach. „Verfehlt ein Plan das, wird nicht gebaut“ macht die Zeit zur Bauschranke (AG5).

„Gelesen“ ist nicht definiert. Abschnitt 11 hat behalten plus verworfen gezählt. „Rows Removed by Filter“ höchstens 10 % ist aus `EXPLAIN ANALYZE` lesbar. Im K-Fenster liegen am 01.01. keine abgelehnten Zeilen; der Filter `abgelehnt = false` verwirft dort heute nichts.

Ein Fall, in dem K mit beiden Grenzen im Index die Vergangenheit liest, ist in der Abnahme abgedeckt: fehlt die untere Grenze, ist die Abnahme verfehlt, und es wird nicht gebaut. Ob der Planer die untere Grenze setzt, ist ungemessen.

### 5. E33, Abschnitt 10/11, CLAUDE.md

`reihen.ts` filtert auf eine `reihe_id` (Index `events_reihe_id_idx`, höchstens 500 Zeilen). `programmLaden` filtert `ort_id in (…)`. Die Wochenend-Abfrage gilt nur Sa/So, mit kurzem Cache. Die Admin-Listen sind selten. Diese Leser in Stufe 2 stehen zu lassen, ist vertretbar: die gemessene Last sitzt im Pool und in `kommendeJeOrt`. E28 hatte für eine spätere Freigabe alle ODER-Leser verlangt; Abschnitt 12 ersetzt E28 und nennt in E33, was bleibt.

`laeuft_noch_filter` ist eine Python-Hilfe, die den PostgREST-Ausdruck `datum.gte.…,datum_bis.gte.…` baut. E33 nennt sie Datenbank-Funktion (AG8). Die Pipeline-Leser bleiben beim ODER; das ändert die Website-Last dieser Stufe nicht.

E33 begründet den Verzicht auf `(select public.ist_admin())` mit Kurzschluss, sobald `abgelehnt = false`. `ist_admin()` ist `STABLE`. PostgreSQL wertet `OR` nicht in jedem Plan zwingend nur links aus. Die Planzeile aus dem Lauf als `anon` steht nicht im Plan. Nach der Teilung liest K rund 3.000 Zeilen statt 10.373; die Entscheidung, die Policy in dieser Stufe zu lassen, bleibt vertretbar (AG8).

Abschnitt 11 bleibt die nicht abgenommene Stufe 1. Abschnitt 10 begrenzt den zweiten Versuch auf einen je Pool-Aufruf; E31 übernimmt das über beide Teile. Die Zeitgrenzen von außen in Abschnitt 12 wiederholen die Grenzen aus Abschnitt 11. CLAUDE.md verlangt für SQL eine wiederholbare, nur lesende Datei und die Ausführung durch den Auftraggeber. Das Prüfskript ist so angelegt. Kein Widerspruch, der den Bau der Teilung verhindert, sobald die Abnahme eindeutig ist.

## Befunde

### AG1 – mittel

**Fundstelle:** Plan Abschnitt 12, E31 und Schritt 2. `web/lib/daten.ts` `ausSupabaseLaden` (ein Zähler `seite` für `range` und für `seiteMitZweitemVersuch`).

**Begründung:** E31 verlangt Teil L, dann Teil K, 20 Seiten insgesamt und eine fortlaufende Log-Seitenzahl. Heute ist `seite` zugleich der Versatz (`range(seite * 1000, …)`) und die Nummer in „Zeitüberschreitung bei Seite“. Übernimmt der Bau diesen einen Zähler, beginnt K bei Versatz 1.000 oder höher und lässt den Anfang von K weg. Der Pool wäre dann eine andere Menge als heute. Die Tests in Schritt 2 verlangen gleiche Liste und „K über mehrere Seiten“, verlangen aber nicht, dass der Versatz jedes Teils bei 0 beginnt und nur die Log-Nummer weiterläuft. Ein Beispielbestand unter 1.000 kommenden Zeilen würde den Fehler nicht zeigen.

**Vorschlag:** In E31 festhalten: `range` beginnt in L bei 0 und in K bei 0; nur die Nummer in der Logzeile zählt über beide Teile weiter. In Schritt 2 einen Bestand mit mehr als 1.000 kommenden Zeilen verlangen und prüfen, dass die erste K-Seite bei Versatz 0 liegt.

### AG2 – mittel

**Fundstelle:** Plan Abschnitt 12, E35 (c): generische Pläne von L und K mit `$1::date` heute, `$2::date` bis, `$3` limit, `$4` offset. `web/lib/daten.ts` heutige Pool-Abfrage; Muster `database/events_index_pruefung_2027-01-01.sql` Zeilen 65–70.

**Begründung:** Stufe 1 ist am generischen Plan gescheitert. Teil K hat heute, Obergrenze, limit und offset. Teil L hat `datum < h` und `datum_bis >= h`, keine Obergrenze `bis`. Dieselbe Parameterliste für beide Teile beschreibt die Website-Abfrage von L nicht. Ein Skript, das `$2` als `bis` in L einsetzt, prüft einen anderen Plan als PostgREST.

**Vorschlag:** Die generische Form je Teil ausschreiben. L: `$1::date` für beide Grenzen von L, `$2` limit, `$3` offset. K: `$1::date` heute, `$2::date` bis, `$3` limit, `$4` offset. Dazu dieselben Spalten, der Reihen-Join, `abgelehnt = false` und `ORDER BY datum, id` wie im Muster aus Abschnitt 11.

### AG3 – mittel

**Fundstelle:** Plan Abschnitt 12, Abnahme (a) und (c). Historie 01.01.2027 „Index angelegt“: generischer Plan der heutigen Abfrage bleibt `idx_events_datum` mit nur der Obergrenze.

**Begründung:** Teil L soll über `events_datum_bis_idx` lesen. Der Planer kann stattdessen `idx_events_datum` mit `datum < heute` wählen und die 8.391 vergangenen Zeilen lesen, oder die Tabelle sequentiell lesen. Abnahme (a) gilt für den Lauf mit festen Daten. Abnahme (c) verbietet für den generischen Plan nur „`Index Scan using idx_events_datum` nur mit `datum < $1`“. Ein Seq Scan, ein Bitmap-Scan auf `idx_events_datum` oder ein Index Scan, dessen Bedingung neben `datum < $1` noch einen weiteren Ausdruck trägt, erfüllt den Wortlaut von (c) und liest trotzdem die Vergangenheit. Der Website-Weg nutzt den vorbereiteten Plan.

**Vorschlag:** Für den generischen Plan von L verlangen: `events_datum_bis_idx` (oder ein anderer Zugriff, dessen gelesene Zeilen in der Größenordnung der Zeilen mit `datum_bis >= heute` liegen) und kein Lesen der Zeilen mit `datum < heute`, die `datum_bis` leer oder vor heute haben. Dieselbe Regel für den Lauf mit festen Daten, zusätzlich zum Indexnamen.

### AG4 – mittel

**Fundstelle:** Plan Abschnitt 12, E32, E35 (d), Abnahme (d). `web/lib/spielstaetten-daten.ts` `kommendeJeOrt`. Historie 01.01.2027: `kommendeJeOrt` nutzt `events_pkey`, erste Seite 16 ms nach dem Index. Abschnitt 11, Abnahme zu CE3.

**Begründung:** `kommendeJeOrt` ist die zweitteuerste Abfrage und läuft vorbereitet über PostgREST. E35 (d) prüft nur die erste Seite mit festen Daten. Abnahme (d) „ebenso, < 100 ms“ sagt nicht, welche Regel aus (a), (b) oder (c) gilt. (b) verlangt `datum >= … and datum <= …`; K′ hat keine Obergrenze. Heute liest `kommendeJeOrt` die Vergangenheit über den Primärschlüssel und lag nach dem Index bei 16 ms. Eine reine Zeitgrenze unter 100 ms lässt diesen Plan durch. Abschnitt 11 hatte für dieselbe Abfrage deshalb „kein Scan über die Vergangenheit“ verlangt, nicht den Indexnamen.

**Vorschlag:** Für L′ und K′ je einen generischen Plan in der PostgREST-Form, mit `abgelehnt = false`, `ort_id is not null`, `ORDER BY datum, id`, limit und offset. Abnahme: kein Lesen der Vergangenheit; gelesene Zeilen in der Größenordnung der Treffer der jeweiligen ersten Seite; Zeitgrenze wie im Plan. Für K′ die untere Grenze `datum >= heute` im Zugriff verlangen. Die Obergrenze aus (b) für K′ streichen.

### AG5 – mittel

**Fundstelle:** Plan Abschnitt 12, Abnahme (a) „gelesen ≤ 2 × Treffer von L“ und „< 20 ms“, Abnahme (b) „je < 100 ms“, Abnahme (d) „< 100 ms“. Historie 01.01.2027: derselbe Plan 1.560 ms im ersten Lauf, 106 ms warm. Zählung 01.01.: 98 Zeilen mit `datum_bis >= heute`, 58 Treffer in L.

**Begründung:** `events_datum_bis_idx` findet alle Zeilen mit `datum_bis >= heute`, auch die 40 kommenden Mehrtages-Events. Teil L behält nur die 58 mit `datum < heute`. Der richtige Plan liest heute etwa 98 Zeilen für 58 Treffer. Die Grenze `2 × 58 = 116` hält mit 18 Zeilen Abstand. Sobald die kommenden Zeilen mit gesetztem `datum_bis` stärker wachsen als Teil L, verfehlt ein richtiger Plan die Abnahme, und der Bau unterbleibt. Die Zeitgrenzen 20 ms und 100 ms sagen nicht, ob der erste oder ein warmer Lauf zählt. Am 01.01. lag derselbe Plan einmal bei 1.560 ms und einmal bei 106 ms. Ein kalter Erstlauf kann eine sonst richtige Teilung an der Zeit scheitern lassen. „Gelesen“ ist nicht als behalten plus verworfen festgehalten.

**Vorschlag:** Für L die gelesenen Zeilen an die Zahl der Zeilen mit `datum_bis >= heute` binden, mit einem kleinen Zuschlag für die Nachprüfung, und zusätzlich verlangen, dass die Vergangenheit außerhalb dieser Menge ungelesen bleibt. „Gelesen“ wie in Abschnitt 11 definieren: ausgegebene Zeilen plus `Rows Removed by Filter` plus Nachprüfung. Die Editor-Zeiten am zweiten Lauf derselben Sitzung messen, oder die Zeit nur als Hinweis führen und den Plan an Index und Zeilenzahl festmachen. Die Abnahme von außen nach Pause bleibt die Zeitprüfung für den Betrieb.

### AG6 – niedrig

**Fundstelle:** Plan Abschnitt 12, E32. `web/lib/spielstaetten-daten.ts` Zeilen 294–296.

**Begründung:** Die heutige Abfrage setzt `abgelehnt = false`. E32 schreibt für L′ und K′ nur `ort_id is not null` und die Datumsgrenzen. Als `anon` blendet die Policy abgelehnte Zeilen aus, die Zählung der Website bliebe gleich. Der Wortlaut des Plans lässt den Filter trotzdem weg.

**Vorschlag:** In E32 `abgelehnt = false` bei L′ und K′ wiederholen, wie im heutigen Code.

### AG7 – niedrig

**Fundstelle:** Plan Abschnitt 12, E32. `web/lib/spielstaetten-daten.ts` `kommendeJeOrt`, Schleife `s < 50`, `SEITE` 1000.

**Begründung:** E31 setzt für den Pool 20 Seiten insgesamt. E32 nennt für die geteilte Zählung keine Obergrenze. Heute endet die Schleife nach 50 Seiten. Ohne Zahl kann der Bau 50 Seiten je Teil oder 50 Seiten zusammen nehmen. Am 01.01. braucht die Zählung 4 Seiten; die Grenze greift heute nicht.

**Vorschlag:** In E32 festhalten: höchstens 50 Seiten über L′ und K′ zusammen, Seitengröße 1000, wie heute.

### AG8 – niedrig

**Fundstelle:** Plan Abschnitt 12, E30 („höchstens 85 Zeilen“), E33 (`laeuft_noch_filter`, Kurzschluss von `ist_admin()`). Historie 01.01.2027 („nur 85 Zeilen mit `datum_bis >= heute`“). `scraper/utils/laufzeit.py` `laeuft_noch_filter`. `database/auth_rollen.sql` `ist_admin`.

**Begründung:** Die 85 in der Historie zählen Zeilen mit `datum_bis >= heute`, nicht Teil L. Am 01.01. sind es 98 solche Zeilen und 58 Zeilen in L. `laeuft_noch_filter` baut in Python den ODER-Ausdruck für PostgREST. `ist_admin()` ist `STABLE`; dass `OR` die Funktion bei `abgelehnt = false` nie aufruft, ist im Plan nicht an einer Planzeile gezeigt. Die Entscheidung, die übrigen ODER-Leser und die Policy in dieser Stufe zu lassen, bleibt davon unberührt.

**Vorschlag:** Die Bestandszahl von L von der Zahl `datum_bis >= heute` trennen. `laeuft_noch_filter` als Python-Hilfe bezeichnen. Den Verzicht auf die Policy-Änderung an die kleinere Lesemenge nach der Teilung binden, oder die Planzeile des Laufs als `anon` in die Historie übernehmen.

### AG9 – niedrig

**Fundstelle:** Plan Abschnitt 12, Ziel („genau dieselben Events“) und E31. `web/lib/daten.ts` `range`. `web/lib/spielstaetten-daten.ts` `range`.

**Begründung:** Beide Leser blättern mit Versatz. Schreibt der Scraper zwischen zwei Seiten, kann eine Zeile fehlen oder doppelt kommen. Das gilt für die heutige Abfrage. Die Teilung fügt die Naht zwischen L und K hinzu. Eine Zeile, deren `datum` während des Ladens die Grenze `heute` überschreitet, kann in L schon vorbei sein und in K noch nicht oder schon vorbei. Der Fall ist selten; Teil L hat 58 Zeilen.

**Vorschlag:** Im Plan festhalten, dass die Mengengleichheit für einen unveränderten Bestand gilt, wie beim heutigen Blättern. Ein zusätzlicher Schlüssel über beide Teile ist für diese Stufe nicht nötig.

### AG10 – niedrig

**Fundstelle:** Plan Abschnitt 12, E31 „Obergrenze der Seiten wie heute (20 insgesamt)“. `web/lib/daten.ts` Schleife `seite < 20`, `SEITENGROESSE` 1000.

**Begründung:** Heute holt der Pool höchstens 20 Seiten einer sortierten Menge. Getrennt braucht dieselbe Menge `ceil(L/1000) + ceil(K/1000)` Seiten, höchstens eine mehr als heute. Am 01.01. sind es 4 Seiten. Erst nahe 20.000 Pool-Zeilen kann die gemeinsame Grenze von 20 die letzte Seite abschneiden, die die heutige Abfrage noch lädt.

**Vorschlag:** Die Grenze bei 20 Seiten je Pool-Aufruf lassen und den möglichen Unterschied von einer Seite nennen, oder die Grenze auf 21 setzen, damit 20 Seiten Nutzdaten wie heute möglich bleiben. Für den heutigen Bestand ändert beides nichts.

## Ergebnis

Der Beweis in E30 trägt: L und K sind disjunkt, ergeben zusammen die heutige Menge und in der Folge „L, dann K“ die heutige Reihenfolge, auch bei leerem `datum_bis`, abgelehnten Events und einer späteren Magazin-Obergrenze, sofern die Teilung die Argumente von `ausSupabaseLaden` verwendet. E31 trägt bei Spalten-Rückfall, einem Budget, Log-Wortlaut und unverändertem Fernpool; der Versatz von Teil K ist nicht festgelegt (AG1). E32 lässt die Zählung unverändert, wenn alle Seiten gelesen werden; `datum, id` ist dafür eine stabile Reihenfolge. E35 führt die Abnahme noch nicht eindeutig auf den Website-Weg: Parameter von L, generischer Plan von L, L′/K′ und die Grenzen für gelesene Zeilen und Zeit sind offen (AG2–AG5). E33 ist für die übrigen Leser vertretbar.

Plan baubar: nein
