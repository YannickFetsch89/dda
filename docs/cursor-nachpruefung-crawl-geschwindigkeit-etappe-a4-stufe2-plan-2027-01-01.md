# Cursor-Nachprüfung: Plan Etappe A4 Stufe 2 nach AG1–AG10 (01.01.2027)

Grundlage: Bericht `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-plan-2027-01-01.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 12 (überarbeitet) und Historie „01.01.2027 – Cursor-Prüfung Plan Stufe 2“, `web/lib/daten.ts` (`ausSupabaseLaden`), `web/lib/spielstaetten-daten.ts` (`kommendeJeOrt`). Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `8217f1b`. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`. Code und Plan unverändert. Nicht committet.

Nachgezählt am 01.01.2027 als Lese-Schlüssel, `abgelehnt = false`: Z_ab (`datum >= heute`, ohne Obergrenze) = 5.105; davon mit `ort_id` = 3.136. Im K-Fenster (2.921 Zeilen, 61 Tage) hat der stärkste Tag 102 Events (16.01.2027). `EXPLAIN (GENERIC_PLAN)` führt die Abfrage nicht aus und darf nicht mit `ANALYZE` zusammenstehen (PostgreSQL-17-Dokumentation zu `EXPLAIN`). PostgREST setzt jeden Filterwert, `LIMIT` und `OFFSET` als eigenen Parameter; `IS NOT NULL` bleibt im Text (`SqlFragment.hs`, `pgFmtFilter`, `limitOffsetF`).

Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offenen Befund hoch oder mittel.

## Prüffragen

### 1. AG1–AG10

AG1 steht in E31 und in den Tests: Versatz je Teil ab 0, nur die Log-Nummer läuft fort, Bestand mit mehr als 1.000 kommenden Zeilen. AG2 schreibt die generische Form je Teil. AG3 und AG4 verbieten das Lesen der Vergangenheit für alle Pläne; L′ und K′ haben feste und generische Pläne; K′ hat keine Obergrenze. AG5 definiert „gelesene Zeilen“, bindet die Grenzen an Z_bis, Z_K und Z_ab und wertet den zweiten Lauf; die Zeit ist zur Info gedacht. AG6 setzt `abgelehnt = false` in L′ und K′. AG7 setzt 50 Anfragen über beide Teile. AG8 trennt Z_L und Z_bis, nennt `laeuft_noch_filter` als Python-Hilfe und bindet den Policy-Verzicht an die Messung. AG9 hält die Mengengleichheit für unveränderten Bestand fest. AG10 setzt 21 Anfragen je Pool-Aufruf.

Die Einarbeitung der zehn Befunde ist im Plantext angekommen. Neue Lücken der Abnahme stehen unter AH1–AH3.

### 2. Abnahmeregeln am EXPLAIN-Text

„Gelesene Zeilen“ ist definiert: ausgegebene Zeilen am Zugriffsknoten auf `events` plus „Rows Removed by Filter“ plus „Rows Removed by Index Recheck“. Am Text von `EXPLAIN (ANALYZE, BUFFERS)` ist das ablesbar. Die vier Zählungen soll das Prüfskript als `anon` liefern. Das Verbot, die Vergangenheit außerhalb von Z_bis zu lesen, ist an den Knotennamen prüfbar: `Seq Scan`, `idx_events_datum` ohne untere Grenze, `events_pkey` mit Filter. Der zweite Lauf ist für die festen Abfragen festgelegt.

Drei Stellen sind so nicht prüfbar oder nicht eindeutig. Die Zeilenregeln gelten laut Abnahme auch für den generischen Plan; `GENERIC_PLAN` liefert keine Ist-Zeilen und kein „Rows Removed“ (AH1). Die K-Grenze für `offset 0` liegt bei 1.100 gelesenen Zeilen. `idx_events_datum` ist nur `(datum)`; `ORDER BY datum, id` kann die Gruppe des Grenztags nachlesen. Am 01.01. hat ein Tag 102 Events, 1.000 + 101 = 1.101. Ein Bitmap-Scan, den die Abnahme für K zulässt, liest die Treffer von K (heute 2.921) und liegt ebenfalls über 1.100 (AH2). Über 300 ms hängt der Bau an der Wendung „die Zeit erklärbar ist“ (AH3).

Die K′-Grenze Z_ab + 10 % liegt heute bei etwa 5.616. Die erste Seite von `kommendeJeOrt` las in der Historie 1.000 behalten und 3.797 verworfen, zusammen 4.797. Diese Zahl allein läge unter der Grenze. Das Verbot des Scans über `events_pkey` fängt diesen Plan. Die Grenze für L und L′ an Z_bis + 10 % passt zu den 98 Zeilen mit `datum_bis >= heute`.

### 3. Generische Formen und PostgREST

Die Formen in E35 (c) und (d) treffen Filter, Sortierung `datum, id`, `LIMIT` und `OFFSET` der geteilten Abfragen. `ort_id IS NOT NULL` steht bei PostgREST als Text, wie in (d). Die Hülle `WITH pgrst_source` und der LATERAL-Join der Reihe ändern nach der früheren Prüfung den Zugriffsweg auf `events` nicht.

Zwei Abweichungen bleiben in der Schreibweise. PostgREST vergibt für `datum < heute` und `datum_bis >= heute` zwei Parameter, weil jeder Filterwert ein eigener Platzhalter ist. E35 setzt beide Grenzen von L und L′ auf dasselbe `$1`. `.eq("abgelehnt", false)` wird bei PostgREST zu `abgelehnt = $n`; E35 schreibt das Literal `abgelehnt = false`, wie schon das Prüfskript aus Abschnitt 11. Für den generischen Plan zählen parametrisierte Daten, `LIMIT` und `OFFSET`. Dieselbe Annäherung hat Stufe 1 den generischen Plan der Website gezeigt. Die Abweichung steht unter AH4 und hält den Plan nicht auf, wenn die Daten Parameter bleiben.

### 4. Neue Widersprüche und Lücken

E31 und die Tests nennen 21 Anfragen. Der heutige Lader kann zusätzlich eine Seite wiederholen (fehlende Spalte, zweiter Versuch). Die 21 sind als Seitengrenze gemeint; der Wortlaut „Anfragen“ kann den zweiten Versuch mitzählen (AH5). E35 (d) schreibt für L′ `$1` ohne `::date` (AH6). Sonst passen Ziel, E30–E34 und die Abnahme von außen zusammen. Das Prüfskript ist noch nicht geschrieben; Schritt 1 lässt es danach von Cursor prüfen.

## Stand der Befunde

### AG1 · erledigt · E31, Schritt 2

Der Versatz beginnt in L und in K bei 0. Nur die Seitennummer im Log zählt über beide Teile fort. Der Test verlangt mehr als 1.000 kommende Zeilen und Versatz 0 auf der ersten K-Seite.

### AG2 · erledigt · E35 (c)

L generisch: `datum < $1::date and datum_bis >= $1::date`, `limit $2`, `offset $3`. K generisch: `datum >= $1::date and datum <= $2::date`, `limit $3`, `offset $4`. Spalten, Reihen-Join, `abgelehnt = false` und `order by datum, id` stehen im Satz davor.

### AG3 · erledigt · Abnahme

Für alle Pläne gilt das Verbot, vergangene Zeilen außerhalb von Z_bis zu lesen. Genannt sind `Seq Scan`, Index- oder Bitmap-Scan auf `idx_events_datum` ohne untere Grenze und Scan über `events_pkey` mit Filter. L und L′ müssen über `events_datum_bis_idx` laufen.

### AG4 · erledigt · E35 (d), Abnahme

L′ und K′ haben je einen festen Plan mit `offset 0` und einen generischen Plan. K′ verlangt die untere Grenze `datum >= heute` bzw. `$1` und keine Obergrenze. Die Grenze „ebenso“ ist durch eigene Zeilen für L′ und K′ ersetzt.

### AG5 · erledigt · Begriffe, Abnahme

„Gelesene Zeilen“ ist definiert. L und L′ messen gegen Z_bis + 10 %. Gewertet wird der zweite Lauf der festen Abfragen. Die erwarteten Zeiten stehen zur Info. Die neue Enge der K-Grenze und die Anwendung der Zeilenzahl auf generische Pläne stehen unter AH1 und AH2.

### AG6 · erledigt · E32

L′ und K′ enthalten `abgelehnt = false`.

### AG7 · erledigt · E32

Höchstens 50 Anfragen über L′ und K′ zusammen, Seitengröße 1.000, Versatz je Teil ab 0.

### AG8 · erledigt · Begriffe, E30, E33

Z_L = 58 und Z_bis = 98 sind getrennt. `laeuft_noch_filter` ist als Python-Hilfe bezeichnet. Der Verzicht auf die Policy-Änderung hängt an der Zeit im Prüfskript und an der Messung von außen.

### AG9 · erledigt · Ziel, E30

Die Mengengleichheit gilt bei unverändertem Bestand. `heute` bleibt für alle Anfragen eines Aufrufs derselbe Wert.

### AG10 · erledigt · E31

Höchstens 21 Anfragen je Pool-Aufruf über beide Teile. Die Lesart „Anfragen“ gegenüber dem zweiten Versuch steht unter AH5.

## Neue Befunde

### AH1 – mittel

**Fundstelle:** Plan Abschnitt 12, Abnahme: „Im Einzelnen (fest im zweiten Lauf und generisch)“ und die Zeilen „gelesene Zeilen ≤ …“. Begriffe „Gelesene Zeilen“. PostgreSQL 17, `EXPLAIN`: `GENERIC_PLAN` nicht zusammen mit `ANALYZE`.

**Begründung:** „Gelesene Zeilen“ zählt ausgegebene Zeilen und die Zeilen „Rows Removed by Filter“ und „Rows Removed by Index Recheck“. Diese Ist-Werte entstehen nur, wenn die Abfrage läuft. Der generische Plan zeigt Schätzungen und den Zugriffsweg, keine Ist-Zeilen. Die Abnahme verlangt die Zeilengrenze trotzdem für den generischen Plan. Am Plan-Text ist diese Grenze dort nicht prüfbar. Prüfbar bleiben Zugriffsweg, `Index Cond` und das Verbot, die Vergangenheit zu lesen.

**Vorschlag:** Die Zeilengrenzen nur auf den zweiten Lauf der festen Abfragen anwenden. Für jeden generischen Plan Zugriffsweg und Grenzen im `Index Cond` verlangen, dazu dasselbe Verbot, die Vergangenheit zu lesen.

### AH2 – mittel

**Fundstelle:** Plan Abschnitt 12, Abnahme K: Zugriff über `idx_events_datum` oder Bitmap darauf; gelesene Zeilen ≤ (Versatz + 1.000) + 10 %, höchstens Z_K + 10 %. `database/schema.sql` `idx_events_datum ON events (datum)`. Zählung 01.01.2027: stärkster Tag im K-Fenster 102 Events; Z_K = 2.921.

**Begründung:** Für `offset 0` ist die Grenze 1.100. Der Index trägt nur `datum`. Die Sortierung `datum, id` kann die restlichen Zeilen des Grenztags lesen. Liegt die 1.000. Zeile am Anfang eines Tages mit 102 Events, kann der Zugriff etwa 1.101 Zeilen liefern. 1.101 liegt über 1.100. Ein richtiger Plan ohne Vergangenheit kann die Zeilenregel verfehlen. Dieselbe Abnahme erlaubt für K einen Bitmap-Scan. Ein Bitmap-Scan liefert die Treffer ungeordnet; die Seite braucht danach eine Sortierung und liest dafür die Treffer von K, heute 2.921. 2.921 liegt über 1.100 und über Z_K + 10 % (etwa 3.213) bleibt es, über 1.100 nicht. „Verfehlt ein Plan eine Zeilenregel, wird nicht gebaut“ würde diesen Weg sperren, obwohl er die Vergangenheit nicht liest. Für `offset 2000` greift die Kappe Z_K + 10 %; 2.921 gelesene Zeilen lägen darunter.

**Vorschlag:** Für K mit `offset 0` die Grenze so setzen, dass der geordnete Scan den Grenztag nachlesen darf und ein Bitmap-Scan bis Z_K + 10 % zulässig bleibt. Das Verbot, die Vergangenheit zu lesen, und beide Grenzen im `Index Cond` bleiben die Prüfung, dass K nicht vor `heute` liest.

### AH3 – mittel

**Fundstelle:** Plan Abschnitt 12, Abnahme, Zeiten: „über 300 ms → Befund in die Historie, gebaut wird trotzdem nur, wenn die Zeilenregeln erfüllt sind und die Zeit erklärbar ist.“

**Begründung:** Die Zeiten sind zur Info gesetzt, und die Zeilenregeln entscheiden den Bau. Der Satz über 300 ms macht den Bau zusätzlich davon abhängig, dass die Zeit „erklärbar“ ist. Dafür gibt es keine Grenze und kein Merkmal im Plan-Text. Zwei Leser können denselben zweiten Lauf verschieden werten. Die Messung von außen bleibt die Zeitprüfung für den Betrieb.

**Vorschlag:** Über 300 ms im zweiten Lauf als Befund in die Historie schreiben. Den Bau allein an den Zeilenregeln und am Verbot, die Vergangenheit zu lesen, festmachen. Die Zeit von außen bleibt in der Abnahme nach dem Deploy.

### AH4 – niedrig

**Fundstelle:** Plan Abschnitt 12, E35 (c) und (d). PostgREST `SqlFragment.hs`: jeder Filterwert ein Parameter, `LIMIT` und `OFFSET` Parameter, `IS NOT NULL` als Text. Prüfskript Abschnitt 11: Literal `abgelehnt = false`, ein `$1` für beide Seiten des ODER.

**Begründung:** PostgREST bereitet `datum < heute` und `datum_bis >= heute` als zwei Parameter vor und `abgelehnt = false` aus `.eq` als weiteren Parameter. E35 wiederholt für L und L′ dasselbe `$1` und schreibt `abgelehnt = false` als Literal. Die Daten, `LIMIT` und `OFFSET` bleiben Parameter. Dieselbe Annäherung steht im Prüfskript, dessen generischer Plan in Stufe 1 den Weg der Website gezeigt hat.

**Vorschlag:** Im Prüfskript die Daten, `LIMIT` und `OFFSET` als Parameter lassen. Ob ein Platzhalter je Filter oder dasselbe `$1` für denselben Datumswert steht, in der Skriptprüfung festhalten. `ort_id IS NOT NULL` als Text lassen.

### AH5 – niedrig

**Fundstelle:** Plan Abschnitt 12, E31 „höchstens 21 Anfragen“; Schritt 2 testet Spalten-Rückfall, zweiten Versuch und die Obergrenze 21. `web/lib/daten.ts` `ausSupabaseLaden`, `seiteMitZweitemVersuch`.

**Begründung:** Heute zählt die Schleife 20 Seiten. Ein Rückfall auf die nächste Spaltenvariante und der eine zweite Versuch schicken dieselbe Seite erneut und erhöhen den Seitenzähler nicht. „21 Anfragen“ kann jede Antwort der Datenbank meinen. Dann würde ein zweiter Versuch nahe der Grenze eine Seite kosten, die der heutige Lader noch holt. Der heutige Pool braucht 4 Seiten.

**Vorschlag:** Die Grenze als 21 Seiten je Pool-Aufruf schreiben. Rückfall und zweiter Versuch zählen wie heute nicht als weitere Seite.

### AH6 – niedrig

**Fundstelle:** Plan Abschnitt 12, E35 (d): L′ „`$1`, `limit $2`, `offset $3`“. E35 (c) setzt `$1::date`.

**Begründung:** `GENERIC_PLAN` braucht den Parametertyp, wenn PostgreSQL ihn nicht aus der Spalte zieht. (c) schreibt `::date`. (d) lässt den Cast bei L′ weg. Scheitert die Ableitung, bricht das Skript ab; ein falsches Durchwinken entsteht daraus nicht.

**Vorschlag:** In (d) für L′ und K′ `$1::date` schreiben, `LIMIT` und `OFFSET` wie im Muster von Abschnitt 11.

## Urteil

AG1–AG10 sind im überarbeiteten Abschnitt 12 angekommen. Die festen Pläne lassen sich an Zugriffsweg, gelesenen Zeilen und dem Verbot der Vergangenheit prüfen, sobald die Zeilenregeln nur für diese Läufe gelten. Drei Stellen der Abnahme sind noch nicht eindeutig: Zeilenzahl im generischen Plan (AH1), K-Grenze bei `offset 0` (AH2) und die Zeit über 300 ms (AH3).

Plan baubar: nein
