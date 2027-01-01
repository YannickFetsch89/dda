# Cursor-Prüfung: Echt-Test E36 zu Etappe A4 Stufe 2 (01.01.2027)

Geprüft am 01.01.2027, nur gelesen. Stand `47f62a7` auf `claude/sitemap-indexierung-5db25a`, Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Grundlage: Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 12 (Begriffe, E36, Abnahme) und Historie ab „01.01.2027 – Prüfskript Stufe 2 ausgeführt“, Bericht `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-skript-2027-01-01.md`, `database/pool_teilung_pruefung_2027-01-01.sql`, `database/auth_rollen.sql` (RLS auf `events`, ohne `FORCE ROW LEVEL SECURITY`). PostgreSQL-17-Dokumentation zu `PREPARE`: bei `plan_cache_mode = auto` die ersten fünf Ausführungen mit festem Plan, danach der generische, wenn seine geschätzten Kosten unter dem Mittel der festen Pläne liegen; `EXPLAIN EXECUTE` zeigt `$n` beim generischen und die Werte beim festen Plan. Supabase-FAQ: PostgREST nutzt einen eigenen Verbindungspool, nicht den gemeinsamen Pooler im Transaktionsmodus; `db-prepared-statements` ist bei PostgREST voreingestellt an.

Die Datei wurde nicht im Editor ausgeführt. Kein Code, kein Plan und kein SQL geändert, nichts committet. Maßstab: **ausführbar: ja** nur ohne offenen Befund hoch oder mittel.

## Prüffragen

### 1. Lauf im Editor

Der bisherige Teil bleibt: `DO`-Block, Zählungen, Rolle `anon` per `set_config(..., true)`, feste Pläne zweimal, generische Pläne per `EXECUTE` ohne `USING`, `RESET ROLE`, Ablage in `a4.teilung`. Die Arrays für (e) haben je vier Einträge.

`PREPARE`, `EXECUTE` und `DEALLOCATE` laufen über dynamisches `EXECUTE` in PL/pgSQL. Das ist zulässig: PL/pgSQL reicht diese Anweisungen an die Sitzung weiter. Die Namen `a4_pruef_l`, `a4_pruef_lo`, `a4_pruef_k` und `a4_pruef_alt` sind einfache Bezeichner. Die Datumswerte setzt `format('%L', …)` in Anführungszeichen; `1000` und `0` passen zu `bigint`. `EXPLAIN (ANALYZE, BUFFERS) EXECUTE name(...)` liefert Planzeilen; `FOR zeile IN EXECUTE` liest sie wie beim bisherigen `EXPLAIN`.

Vor jedem `PREPARE` prüft das Skript `pg_prepared_statements` auf denselben Namen und entfernt ihn mit `DEALLOCATE`. Die Sicht zeigt die vorbereiteten Anweisungen der eigenen Sitzung. Am Ende jeder der vier Anweisungen steht wieder `DEALLOCATE`. Bricht der Block vorher ab, bleibt die Anweisung bis zum Sitzungsende; der nächste Lauf entfernt sie vor dem neuen `PREPARE`. Alles in (e) läuft nach dem Rollenwechsel, also als `anon`. `anon` darf `SELECT` auf `events` und `reihen`; das Muster und der erste Lauf vom 01.01. haben das gezeigt.

Die Sternzählungen stehen vor dem Rollenwechsel. Im SQL-Editor ist die Sitzung `postgres`. `public.events` hat RLS ohne `FORCE ROW LEVEL SECURITY`. Der Eigentümer der Tabelle umgeht die RLS auch ohne Superuser. Der Plan vom 01.01. hält den Editor-Lauf als Eigentümer ohne RLS fest. Die drei Abfragen filtern `abgelehnt` nicht und sehen deshalb die abgelehnten Zeilen. Die Kontrollzeile entsteht erst nach dem Wechsel und nennt `current_user` der Sternzählung nicht (AK2).

`floor(s_bis * 1.1)` setzt AJ1 um: die gedruckte Grenze ist die größte ganze Zahl innerhalb von plus 10 %.

### 2. Was (e) nach sechs Ausführungen zeigt

Bei `plan_cache_mode = auto` plant PostgreSQL die ersten fünf `EXECUTE` fest. Ab der sechsten vergleicht es den generischen Plan mit dem Mittel der festen. Das Skript führt sechsmal `EXECUTE` aus und erklärt die siebte Ausführung. Diese Erklärung zeigt den Plan, den die vorbereitete Anweisung in dieser Sitzung dann nimmt. Stehen `$n` im `Index Cond`, ist es der generische Plan; stehen die Daten darin, der feste. Die Kontrollzeile nennt `plan_cache_mode`.

Die Parameterliste von L ist `date, date, bigint, bigint` für `datum < $1`, `datum_bis >= $2`, `LIMIT` und `OFFSET`. Das trifft die zwei Datumswerte und die Seitenparameter. `abgelehnt = false` bleibt Text, wie in E35 und E36. PostgREST bindet `abgelehnt` aus `.eq` zusätzlich als Parameter und schickt die Werte als Text, dessen Typ PostgreSQL ableitet. Für den Zugriffsweg auf `events` reicht die Liste: die Datumsgrenzen, `LIMIT` und `OFFSET` sind Parameter, und genau diese Schätzung hat den generischen Plan von L auf `idx_events_datum` gelenkt. Die Hülle von PostgREST (`WITH pgrst_source`, `json_agg`) ändert nach der früheren Prüfung den Zugriffsweg nicht. Sie kann die geschätzten Kosten beider Pläne verschieben; der erste Lauf schätzte den generischen Plan von L mit 907 gegen etwa 180 für den festen. Ein Aufschlag auf beide Seiten dreht einen so großen Abstand nicht.

Wenn PostgREST keine vorbereiteten Anweisungen nutzt, plant jede Anfrage mit den gebundenen Werten. Dann gilt der feste Plan aus (a) und (d), und der generische Plan der Website entfällt. (e) prüft in dem Fall den schärferen Weg der vorbereiteten Anweisung. Ein bestandener Echt-Test bleibt auf der sicheren Seite. Auf Supabase spricht der eigene Pool von PostgREST und die Voreinstellung für vorbereitete Anweisungen; der erste Lauf hat den generischen Plan der heutigen Abfrage bereits gezeigt.

### 3. Abnahme, Sternzahlen, E36

Die Sternzahlen passen zum Fehlschlag vom 01.01.: K mit `offset 2000` las 2.923 Treffer und 532 abgelehnte Zeilen im Fenster. Z_K zählt als `anon` ohne diese 532. Z_K* zählt sie mit. Die Grenze Z_K* + 10 % lässt den richtigen Scan des Fensters zu.

E36 macht (e) für L und L′ entscheidend und lässt die generischen Pläne (c)/(d) zur Info. Die Abnahme sagt dasselbe für die Zugriffsregeln: feste Pläne und Echt-Test (e), generische Pläne zur Info.

Die Zeilengrenzen stehen unter der Überschrift **„Zeilengrenzen nur für den zweiten Lauf der festen Abfragen“**. Darunter folgt „Echt-Test (e): dieselben Regeln“. „nur“ und „dieselben Regeln“ widersprechen sich. (e) liefert mit `EXPLAIN ANALYZE` Ist-Zeilen; die Begründung der Überschrift (generischer Plan ohne Ist-Zeilen) gilt für (e) nicht. Ohne klare Zeilengrenze für (e) bleibt offen, ob ein Echt-Test mit richtigem Index, aber zu vielen gelesenen Zeilen den Bau sperrt (AK1).

K′ fehlt in (e). E36 nennt L, L′ und K. Für K′ bleibt der feste Plan die gewertete Prüfung; der generische Plan von K′ war am 01.01. in Ordnung. Das ist mit E36 vereinbar.

E30 sagt weiter, `events_datum_bis_idx` liefere alle Z_bis-Zeilen. Die Begriffe zählen Z_bis als `anon`. Der Index liest auch abgelehnte Zeilen mit `datum_bis >= heute`; die Abnahme misst L deshalb an Z_bis*. Der Satz in E30 ist die ältere Kurzform (AK3).

## Befunde

### AK1 – mittel

**Fundstelle:** Plan Abschnitt 12, Abnahme: „Zeilengrenzen nur für den zweiten Lauf der festen Abfragen“ und der Punkt „Echt-Test (e): dieselben Regeln für L, L′ und K (erste Seite).“ E36. `database/pool_teilung_pruefung_2027-01-01.sql` Kopf: Zeilengrenzen für den zweiten festen Lauf und (e).

**Begründung:** Die Überschrift beschränkt die Zeilengrenzen auf den zweiten festen Lauf. Der Punkt zu (e) verlangt dieselben Regeln. Beides kann nicht zugleich gelten. (e) führt die Abfrage aus und zeigt gelesene Zeilen, „Rows Removed by Filter“ und „Rows Removed by Index Recheck“. Die Begründung der Überschrift trifft nur den generischen Plan ohne `ANALYZE`. Der Kopf der SQL-Datei wertet die Zeilengrenzen auch für (e). Die Abnahme im Plan sagt das nicht eindeutig. Der Bau hängt an dieser Abnahme.

**Vorschlag:** Die Überschrift ersetzen durch: Zeilengrenzen für den zweiten Lauf der festen Abfragen und für den Echt-Test (e); die generischen Pläne (c)/(d) haben keine Ist-Zeilen und bleiben zur Info. Den Punkt zu (e) bei den Zugriffsregeln und bei den Zeilengrenzen belassen.

### AK2 – niedrig

**Fundstelle:** `database/pool_teilung_pruefung_2027-01-01.sql`, Sternzählungen vor `set_config('role', 'anon', true)`; Kontrollzeile nach dem Wechsel. Plan Abschnitt 12, Begriffe: Sternzählungen als Eigentümer.

**Begründung:** Die Sternzählungen laufen vor dem Rollenwechsel. Im Editor ist das `postgres`. Als Eigentümer von `public.events` ohne `FORCE ROW LEVEL SECURITY` sieht diese Rolle die abgelehnten Zeilen. Die Kontrollzeile entsteht nach dem Wechsel und zeigt `anon`. Sie belegt nicht, unter welcher Rolle Z_bis*, Z_K* und Z_ab* gezählt wurden. Liegen Z_K* und Z_K gleichauf, obwohl im Fenster abgelehnte Zeilen stehen, wäre die Sternzählung unter RLS gelaufen.

**Vorschlag:** Vor dem Rollenwechsel `current_user` und den Eigentümer von `public.events` aus `pg_tables` in die Kontrollzeile schreiben. Der Lauf zählt für die Sternzahlen nur, wenn beide `postgres` sind oder der Eigentümer mit dem gezählten Benutzer übereinstimmt und RLS für ihn nicht greift.

### AK3 – niedrig

**Fundstelle:** Plan Abschnitt 12, E30: `events_datum_bis_idx` liefere alle Z_bis-Zeilen. Begriffe: Z_bis als `anon`, Z_bis* einschließlich der abgelehnten. Abnahme: L und L′ gelesene Zeilen ≤ Z_bis* + 10 %.

**Begründung:** Z_bis lässt die abgelehnten Zeilen weg. Der Index liest jede Zeile mit `datum_bis >= heute`, auch eine abgelehnte, und der Filter verwirft sie. Die Abnahme misst deshalb an Z_bis*. E30 nennt für dieselbe Indexmenge noch Z_bis.

**Vorschlag:** In E30 festhalten: der Index liefert die Zeilen mit `datum_bis >= heute` einschließlich der abgelehnten, also Z_bis*; die Zeilengrenze von L und L′ ist Z_bis* + 10 %.

## Urteil

Die erweiterte Datei kann im Editor laufen: Sternzählungen vor dem Rollenwechsel, (e) mit `PREPARE`, sechs Ausführungen, `EXPLAIN EXECUTE` und `DEALLOCATE`, alles danach als `anon`. Nach sechs Ausführungen zeigt (e) bei `plan_cache_mode = auto` den Plan, den die vorbereitete Anweisung dann nimmt. Die Parameterliste reicht für den Zugriffsweg. Die Sternzahlen beheben den Fehlschlag von K mit `offset 2000`. Die Abnahme ist an einer Stelle nicht eindeutig: die Zeilengrenzen heißen „nur“ für den zweiten festen Lauf und sollen zugleich für (e) gelten (AK1).

ausführbar: nein
