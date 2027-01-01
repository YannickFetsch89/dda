# Cursor-Nachprüfung: Plan Etappe A4 nach AE1–AE7 (01.01.2027)

Grundlage: Bericht `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-plan-2027-01-01.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 11 (überarbeitet) und Historie „01.01.2027 – Cursor-Prüfung Plan A4“, Anhang AD, `database/auth_rollen.sql` (Policy „Events lesen“, `ist_admin`), `database/reihen_2026-11-05.sql` (Policy „Reihen lesen“), `web/lib/daten.ts` (`ausSupabaseLaden`, Spalten mit `reihe:reihen(slug, titel)`), `web/lib/spielstaetten-daten.ts` (`kommendeJeOrt`), `web/lib/supabase-server.ts` (Lese-Schlüssel `anon`). Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `c4e24c9`. Code und Plan unverändert. Nicht committet.

Es lief kein Explain und keine Messung an der Live-Datenbank. PostgreSQL 17.6 steht so im überarbeiteten Plan; `EXPLAIN (GENERIC_PLAN)` gibt es seit PostgreSQL 16.

Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offenen Befund hoch oder mittel.

## Prüffragen

### 1. AE1–AE7

AE2, AE3, AE5, AE6 und AE7 sind im Text angekommen: der Index auf `quelle_name` ist aus Stufe 1 genommen, die Concurrently-Begründung gilt dem Skript aus mehreren Anweisungen, die Sperrdauer ist als Schätzung gekennzeichnet, die 1.003 sind als erste Seite gelesen, die Vorab-Zählung und die Live-Indexliste stehen in Schritt 0, E28 nennt `greatest` mit NULL und die heutigen ODER-Leser.

AE1 und AE4 sind nur teilweise angekommen. Der Plan verlangt jetzt den Lauf als `anon`, `offset 0` und `offset 2000`, den generischen Plan und den Abbruch von Stufe 1, wenn der alte Scan bleibt. Die Vorschrift sichert diesen Lauf noch nicht: `SET LOCAL ROLE` wirkt nur in einer Transaktion, und ohne Prüfung von `current_user` kann der Explain weiter als Eigentümer ohne RLS laufen. Die Parameter für den generischen Plan sind nicht die von PostgREST. Die Abnahme nennt Last, weitere Seiten und die `ort_id`-Abfrage, bindet die gelesenen Zeilen aber an eine andere Menge als das Ziel.

### 2. Website-Weg im Editor

`set local role anon` trifft die Policy, sobald die Rolle wirklich `anon` ist. Die Policy „Events lesen“ lautet `abgelehnt = FALSE OR public.ist_admin()`. `ist_admin()` liest `auth.uid()`. Im SQL-Editor fehlen die JWT-Claims der Website; `auth.uid()` ist dann leer, `ist_admin()` ist falsch. Dasselbe Ergebnis hat der Lese-Schlüssel der Website: `anon`, kein Nutzer, `auth.uid()` leer. Zusätzliche Claims ändern diese Policy für den Website-Aufruf nicht. Nötig ist die Kontrolle, dass `current_user` `anon` ist und `ist_admin()` falsch. `SET LOCAL` außerhalb einer Transaktion warnt und lässt die Rolle unverändert; der Editor läuft dann weiter als Eigentümer, und RLS greift nicht. `SET ROLE` übernimmt außerdem nicht das `statement_timeout` von `anon` (3 s). Die Editor-Zeit ist deshalb nicht die Zeitgrenze der Website; die Messung von außen bleibt dafür zuständig.

`offset 0` und `offset 2000` mit `limit 1000` entsprechen `range(0, 999)` und `range(2000, 2999)`. Die Seite mit `offset 1000` liegt dazwischen; für den Zugriffsweg reichen die erste und die hintere Seite.

`EXPLAIN (GENERIC_PLAN)` gibt es in 17.6 und darf nicht mit `ANALYZE` zusammenstehen. Der Plan schreibt das getrennt. PostgREST bereitet die Anweisung vor und setzt Filterwerte, `LIMIT` und `OFFSET` als Parameter. Ein generischer Plan nur mit Datumsparametern und festem `LIMIT 1000` ist nicht derselbe Plan. Die Datumsparameter brauchen den Typ `date`, sonst bleibt `$1` unklar.

Der Reihen-Join gehört in die Prüfabfrage; Schritt 2 nennt ihn. PostgREST bettet `reihe:reihen(slug, titel)` als `LEFT JOIN LATERAL` mit `row_to_json` ein. Die Policy „Reihen lesen“ ist `USING (true)`. Der Join holt je gelieferter Zeile die Reihe über den Primärschlüssel; im bisherigen Plan kostete er 0,04 ms je Zeile. Er entscheidet nicht, ob `events` über `idx_events_datum` oder über den neuen Index gelesen wird. Die Hülle `WITH pgrst_source AS (…)` mit `json_agg` ändert den Zugriffsweg auf `events` ebenfalls nicht: maßgeblich ist das innere `SELECT` mit Filter, Sortierung, `LIMIT` und `OFFSET`. CTE-Hülle und LATERAL-Form müssen für diese Prüfung nicht nachgebaut werden. Fehlen dürfen Rolle, Filter, Sortierung, Limit, Offset und die Parametrisierung.

### 3. Abnahme und Ziel

Das Ziel verlangt zwei Dinge: die Pool-Abfrage liest auf dem Website-Weg nur Zeilen in der Größenordnung der Treffer, und die erste Seite liegt von außen nach einer Pause unter 0,5 s, 15 gleichzeitige Pools ohne Zeitüberschreitung. Die Abnahme prüft den Plan als `anon`, die Editor-Zeit, die Messung von außen und die Diagnose im Vergleich. Das ist näher am Ziel als die erste Fassung.

Eindeutig ist die Abnahme noch nicht. „Größenordnung der Treffer“ ist der Pool mit Obergrenze `datum <= heute+60`, zuletzt etwa 3.000 Zeilen. E27 und die Abnahme nehmen die größere Menge ohne Obergrenze, weil der `datum`-Zweig des `BitmapOr` auch Termine hinter dem Fenster lesen kann. Eine erfolgreiche Stufe 1 kann die Abnahme erfüllen und das Ziel in der heutigen Formulierung verfehlen. „≈“ und „wenige Prozent“ lassen die Obergrenze offen. „`ort_id`-Abfrage“ ist nicht als `kommendeJeOrt` benannt; `programmLaden` filtert ebenfalls über `ort_id` und ist eine andere Abfrage. Die Statistik vom 01.01. meint die Abfrage „Orte mit kommenden Events“, Mittel 316 ms.

### 4. Neue Widersprüche und Lücken

Die Überarbeitung hat den zweiten Index zu Recht herausgenommen und dafür keinen neuen Widerspruch erzeugt. Neu sind die Lücke bei `SET LOCAL ROLE`, die unvollständige Parametrisierung des generischen Plans und der Abstand zwischen Zielmenge und Abnahme-Menge. Dazu kommt: E28 greift nur, wenn der Plan weiter den geordneten Scan zeigt. Scheitert Stufe 1 an der Zeit, obwohl der Index im Plan steht, nennt der Abschnitt keinen nächsten Schritt. Die Abnahme wäre dann rot, der Rückweg über E29 bliebe möglich.

## Stand der Befunde

### AE1 · offen · Schritt 2, Abnahme

Schritt 2 und die Abnahme verlangen den Plan als `anon`, mit denselben Spalten, Filtern, Reihen-Join, `order by datum, id`, `limit 1000`, `offset 0` und `offset 2000`, dazu `explain (generic_plan)`. Bleibt der geordnete Scan über die Vergangenheit, gilt Stufe 1 als nicht wirksam. Das war der Kern von AE1.

Offen ist die Ausführung. `SET LOCAL ROLE anon` ohne umschließende Transaktion ändert die Rolle nicht. Der Plan sagt nicht, dass Rolle und Explain in einem Lauf stehen und dass danach `current_user` und `ist_admin()` geprüft werden. „Parametern (`$1` …)“ nennt weder die Datumswerte noch `LIMIT` und `OFFSET` als Parameter. So kann der Vorher-nachher-Vergleich wieder den Eigentümer-Plan ohne RLS zeigen.

### AE2 · erledigt · E27, „Nicht in Stufe 1“

Der Index auf `quelle_name` ist aus Stufe 1 genommen. Der Plan hält fest, dass der Anweisungstext nur am Anfang bekannt ist und dass `ilike` mit führendem Platzhalter einen B-Baum nicht nutzt. Der vollständige Text aus `pg_stat_statements` ist ein eigener späterer Schritt. Das Ziel von Stufe 1 spricht nur noch von der Pool-Abfrage.

### AE3 · erledigt · E27

Die Begründung ohne `concurrently` gilt dem Skript aus mehreren Anweisungen. Die Sperrdauer ist als Schätzung unter einer Sekunde gekennzeichnet, nicht als Messung. Ausgeführt wird nur ohne Scraper-Lauf und ohne andere schreibende Arbeit auf `events`. Der Kontrollblock prüft, dass der Index vorhanden und gültig ist (`indisvalid`).

### AE4 · offen · Ziel, Schritt 3, Abnahme

Die Abnahme enthält jetzt die erste Seite nach Pause, den ganzen Pool, 15 gleichzeitige Pools, die `ort_id`-Abfrage, den Plan mit gelesenen Zeilen gegen die Vorab-Zählung und die Diagnose als Vergleich mit den Tagen davor. Null Fehlerzeilen werden nicht mehr verlangt. A3 bleibt der Fang für eine einzelne Zeitüberschreitung.

Offen bleibt die Bindung an das Ziel. Das Ziel spricht von der Größenordnung der Treffer. Die Abnahme erlaubt die Vorab-Zahl ohne Obergrenze plus wenige Prozent. Beide Mengen sind verschieden, sobald Termine hinter dem 60-Tage-Fenster liegen. „≈“ und „wenige Prozent“ sind keine feste Obergrenze. Die `ort_id`-Abfrage ist nicht mit Filter und Sortierung benannt.

### AE5 · erledigt · Anlass, E27, Schritt 0

Die 1.003 behaltenen Zeilen sind als erste Seite mit `limit 1000` gekennzeichnet. Spätere Seiten hat der erste Plan nicht gezeigt. Die Sortiermenge ist an die Vorab-Zählung gebunden: Treffer mit Obergrenze und Zeilen mit `datum >= heute OR datum_bis >= heute` ohne Obergrenze. E27 sagt, dass der `datum`-Zweig auch Termine hinter dem Fenster lesen kann und die Zahl aus Schritt 0 kommt.

### AE6 · erledigt · E28

E28 hält fest, dass PostgreSQL-`greatest` NULL übergeht und bei leerem `datum_bis` das `datum` liefert. Die spätere Freigabe nennt Pool, `ort_id`-Abfrage, `reihen.ts`, Wochenende, Admin-Liste und `laeuft_noch_filter` sowie die Spalten-Rückfallregel je Leser. Der Hinweis auf `(select public.ist_admin())` ist eine spätere Prüfung und ändert Stufe 1 nicht.

### AE7 · erledigt · Schritt 0

Vor dem Anlegen liest der Auftraggeber `pg_indexes` für `public.events`. Gibt es schon einen Index auf `datum_bis` unter anderem Namen, entfällt das Anlegen. Das Ergebnis kommt in die Historie.

## Neue Befunde

### BE1 · mittel

**Fundstelle:** Plan Abschnitt 11, Schritt 2 und Abnahme. PostgreSQL `SET LOCAL`. `database/auth_rollen.sql` (`ist_admin`, Policy „Events lesen“).

**Begründung:** `SET LOCAL ROLE anon` gilt nur bis zum Ende der laufenden Transaktion. Außerhalb einer Transaktion gibt PostgreSQL eine Warnung aus und lässt die Rolle stehen. Der SQL-Editor läuft dann als Eigentümer, die Policy „Events lesen“ greift nicht, und der Plan ist wieder der Lauf ohne RLS. Schritt 2 verlangt diese Transaktion nicht und keine Kontrolle von `current_user` und `ist_admin()`. Ohne diese Kontrolle kann die Abnahme einen Plan als bestanden werten, der den Website-Weg nicht zeigt.

**Vorschlag:** Rolle und Explain in einem Lauf ausführen: `BEGIN`, `SET LOCAL ROLE anon`, Kontrolle `current_user = 'anon'` und `ist_admin() = false`, Explain, `ROLLBACK`. Alternativ `SET ROLE anon` für die Sitzung und danach `RESET ROLE`. Schlägt die Kontrolle fehl, zählt der Plan nicht.

### BE2 · mittel

**Fundstelle:** Plan Abschnitt 11, Schritt 2 („`explain (generic_plan)` mit Parametern (`$1` …)“) und Abnahme („auch generischer Plan“). `web/lib/daten.ts` (`range`, Filter mit Datum).

**Begründung:** PostgREST führt die Pool-Seite als vorbereitete Anweisung aus. Datumswerte, `LIMIT` und `OFFSET` sind Parameter. PostgreSQL 17.6 kann den generischen Plan mit `EXPLAIN (GENERIC_PLAN)` zeigen, ohne die Abfrage auszuführen. Ein Lauf mit festem `LIMIT 1000` und nur einzelnen Datumsparametern ist ein anderer generischer Plan. Die Abnahme verlangt den generischen Plan, beschreibt ihn aber nicht in der Form, die PostgREST vorbereitet. Unklare Parametertypen lässt `GENERIC_PLAN` scheitern oder falsch schätzen.

**Vorschlag:** Den generischen Plan mit `$1::date` für heute, `$2::date` für die Obergrenze, `$3` für `LIMIT` und `$4` für `OFFSET` verlangen, für Offset 0 und 2000. Dieselbe Form vor und nach dem Index. Der Plan mit konkreten Daten und `EXPLAIN (ANALYZE, BUFFERS)` bleibt der Lauf für die gemessene Zeit.

### BE3 · mittel

**Fundstelle:** Plan Abschnitt 11, Ziel, E27, Schritt 0, Abnahme.

**Begründung:** Das Ziel sagt, die Pool-Abfrage liest nur Zeilen in der Größenordnung der Treffer. E27 und die Abnahme nehmen die Zahl ohne Obergrenze, weil der `datum`-Zweig Termine hinter `heute+60` mitlesen kann. Schritt 0 zählt beide Mengen. Die Abnahme darf die größere Zahl plus wenige Prozent. Damit kann Stufe 1 die Abnahme bestehen und das Ziel in der heutigen Fassung verfehlen. „Wenige Prozent“ ist keine feste Grenze. Für den `BitmapOr` ist die Zahl ohne Obergrenze die richtige Lesemenge; dann muss das Ziel dieselbe Menge nennen.

**Vorschlag:** Ziel und Abnahme auf dieselbe Menge stellen: gelesene Zeilen höchstens die Vorab-Zahl ohne Obergrenze plus einen festen Zuschlag, zum Beispiel 10 Prozent, und klar unter den heutigen 10.373. Die Trefferzahl mit Obergrenze bleibt die Poolgröße, nicht die Lesegrenze des Bitmap-Scans. Die Zählung in Schritt 0 mit `abgelehnt = false` und dem ODER ausführen, wie die Website.

### BE4 · niedrig

**Fundstelle:** Plan Abschnitt 11, Schritt 3 und Abnahme („`ort_id`-Abfrage kalt < 0,5 s“). Historie „01.01.2027 – Datenbank-Statistik“. `web/lib/spielstaetten-daten.ts` (`kommendeJeOrt`, `programmLaden`).

**Begründung:** Die Statistik meint die Abfrage „Orte mit kommenden Events“: `ort_id`, `abgelehnt = false`, `ort_id` gesetzt, dasselbe ODER, Sortierung `id`, Seiten zu 1.000. `programmLaden` lädt das Programm eines Hauses über `ort_id in (…)`. Beide können von dem neuen Index profitieren. Die Abnahme nennt nur „`ort_id`-Abfrage“ und eine kalte Zeit unter 0,5 s, ohne Filter und ohne Plan.

**Vorschlag:** Die Abnahme auf `kommendeJeOrt` festlegen, mit denselben Filtern wie im Code, kalt unter 0,5 s. Ein Plan dieser Abfrage als `anon` zeigt, ob der neue Index dort vorkommt.

### BE5 · niedrig

**Fundstelle:** Plan Abschnitt 11, E28 und Abnahme.

**Begründung:** E28 greift, wenn der Plan als `anon` weiter den geordneten Scan über die Vergangenheit zeigt. Die Abnahme kann auch scheitern, wenn der Index im Plan steht und die Zeit trotzdem über der Grenze liegt. Für diesen Fall nennt E28 keinen nächsten Schritt. Der Rückweg E29 bleibt möglich; die Abnahme selbst ist dann rot.

**Vorschlag:** In E28 ergänzen: Stufe 2 kommt auch in Betracht, wenn der neue Plan die Zeitgrenzen der Abnahme verfehlt. Bis dahin gilt Stufe 1 als nicht abgenommen.

## Urteil

AE2, AE3, AE5, AE6 und AE7 sind eingearbeitet. AE1 und AE4 bleiben offen, weil der Lauf als `anon` und der generische Plan noch nicht so festgelegt sind, dass sie den Website-Weg zeigen, und weil Ziel und Abnahme verschiedene Zeilenmengen nennen. BE1, BE2 und BE3 sind vor der Freigabe zu schließen. LATERAL-Einbettung und CTE-Hülle müssen für den Zugriffsweg auf `events` nicht nachgebaut werden. Claims der Website ändern die Policy für den Lese-Schlüssel nicht, sobald `anon` und `ist_admin() = false` feststehen.

Plan baubar: nein
