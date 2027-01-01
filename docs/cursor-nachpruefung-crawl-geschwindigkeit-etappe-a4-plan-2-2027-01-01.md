# Cursor-Nachprüfung: Plan Etappe A4 nach AE1, AE4 und BE1–BE5 (01.01.2027)

Grundlage: Berichte `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-plan-2027-01-01.md` und `docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-plan-2027-01-01.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 11 (überarbeitet) und Historie „01.01.2027 – Schritt 0 ausgeführt“ sowie „01.01.2027 – Cursor-Nachprüfung Plan A4“, Anhang AD, `database/auth_rollen.sql` (Policy „Events lesen“, `ist_admin`), `web/lib/daten.ts` (`ausSupabaseLaden`), `web/lib/spielstaetten-daten.ts` (`kommendeJeOrt`). Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `2deed11`. Code und Plan unverändert. Nicht committet.

Es lief kein Explain und keine Messung an der Live-Datenbank. Die SQL-Dateien aus Schritt 1 und 2 gibt es noch nicht; geprüft ist der Ablauf, den Abschnitt 11 für das Prüfskript festlegt. PostgreSQL 17.6 steht so im Plan. Maßgeblich für den Editor: Supabase führt die Abfrage als `postgres` aus, und `postgres` ist dort kein Superuser (Supabase-Doku „Postgres Roles“, Stand 22.12.2026).

Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offenen Befund hoch oder mittel.

## Prüffragen

### 1. AE1, AE4 und BE1–BE5

AE1 und BE1 sind im Ablauf angekommen: Rollenwechsel im `do`-Block, Kontrolle `current_user` / `ist_admin()`, Pläne per `execute`, letzte Anweisung liest die Temp-Tabelle. BE2 nennt `$1::date`, `$2::date`, `$3` und `$4`. AE4 und BE3 stellen Ziel und Abnahme auf dieselbe Menge, „kommend ohne Obergrenze“ plus 10 %. BE4 benennt `kommendeJeOrt` mit den Filtern aus dem Code. BE5 nimmt die verfehlte Zeitgrenze in E28 auf.

Offen bleibt die Ausführbarkeit des Skripts. `postgres` ist kein Superuser. Eine Temp-Tabelle gehört der Rolle, die sie anlegt, und eine neue Tabelle gibt `PUBLIC` kein Recht. Ohne festgelegte Reihenfolge und ohne `GRANT` kann der Lauf mit „permission denied“ enden, bevor ein Plan erscheint (CE1).

### 2. Prüfskript im SQL-Editor, PostgreSQL 17.6

Der `do`-Block trägt den Rollenwechsel. `set_config('role', 'anon', true)` entspricht `SET LOCAL ROLE`. `SET LOCAL` wirkt nur in einer Transaktion; ein `DO` läuft in der Transaktion seiner Anweisung. Innerhalb des Blocks bleibt die Rolle `anon`, wenn der Wechsel gelingt. Der Editor läuft als `postgres`. `SET ROLE` prüft die Sitzungsrolle, nicht die gerade gesetzte Rolle. Ob `postgres` `anon` annehmen darf, zeigt die Kontrollzeile: schlägt der Wechsel fehl, bricht das Skript ab oder `current_user` ist nicht `anon`.

`current_user` und `public.ist_admin()` nach dem Wechsel sind die richtige Kontrolle. Die Policy „Events lesen“ lautet `abgelehnt = FALSE OR public.ist_admin()`. `ist_admin()` vergleicht `auth.uid()` mit `profiles`. Im Editor fehlen die JWT-Claims, `auth.uid()` ist leer, `ist_admin()` ist falsch. Dasselbe gilt für den Lese-Schlüssel der Website. `anon` hat `EXECUTE` auf `ist_admin()`.

`reset role` am Ende des Blocks ist nötig, falls der Editor das ganze Skript in einer Transaktion ausführt. `SET LOCAL` gilt dann bis zum Ende dieser äußeren Transaktion, nicht nur bis zum Ende des `DO`. Ohne `reset role` liefe die letzte Anweisung noch als `anon`.

`explain (generic_plan)` mit `$1::date`, `$2::date`, `$3` und `$4` per `execute` ohne `USING` ist die passende Form. PL/pgSQL ersetzt im übergebenen Text keine Variablen. Ohne `USING` bleiben `$1` bis `$4` im Text. `GENERIC_PLAN` verlangt genau solche Platzhalter, führt die Abfrage nicht aus und darf nicht mit `ANALYZE` zusammenstehen. `$1::date` und `$2::date` legen den Typ fest. `LIMIT $3` und `OFFSET $4` können den Typ aus dem Zusammenhang ziehen; die Doku verlangt den Cast nur, wenn das nicht gelingt. Scheitert die Ableitung, bricht das Skript sichtbar ab. `USING` würde Werte einsetzen und wäre für den generischen Plan der falsche Weg. `FOR zeile IN EXECUTE 'explain …'` kann die Textzeilen lesen.

Die Rechte auf die Temp-Tabelle trägt der beschriebene Ablauf nicht. `PUBLIC` darf Temp-Tabellen anlegen, `anon` eingeschlossen. Danach gilt nur das Recht des Eigentümers. Legt `postgres` die Tabelle an und wechselt dann zu `anon`, fehlt `anon` das `INSERT`. Legt `anon` die Tabelle an, fehlt `postgres` nach `reset role` das `SELECT`, sofern `postgres` die Rechte von `anon` nicht erbt. Superuser wäre davon ausgenommen; `postgres` ist auf Supabase keiner. Der Plan nennt weder die Reihenfolge von `CREATE TEMP TABLE` noch ein `GRANT`. `ON COMMIT DROP` würde die Tabelle vor der letzten Anweisung löschen, falls der Editor jede Anweisung einzeln abschließt; auch das steht nicht im Plan.

Die Kontrollwerte müssen in der Temp-Tabelle landen. Ein `DO` gibt dem Editor keine Ergebniszeilen, und der Editor zeigt nur die letzte Anweisung. „Festhalten“ reicht nur, wenn die erste Zeile der späteren Ausgabe `anon` und `false` ist.

### 3. Ziel und Abnahme

Ziel und Abnahme nennen dieselbe Grenze: gelesene Zeilen höchstens die Zahl „kommend ohne Obergrenze“ aus Schritt 0 plus 10 %. Schritt 0 hat 5.163 gezählt; 10 % darüber sind 5.679, im Plan ≈ 5.700. Die heutige Lesemenge 10.373 liegt darüber. Die Poolgröße mit Obergrenze (2.979) bleibt die Ergebnismenge, nicht die Lesegrenze. Die Abnahme bindet die gelesenen Zeilen an Plan (a); der generische Plan (b) hat keine Ist-Zeilen und muss den Index zeigen. Für `kommendeJeOrt` gilt dieselbe Obergrenze („ebenso“). Diese Abfrage hat keine Datumsobergrenze und zusätzlich `ort_id is not null`; die Zahl ohne Obergrenze ist dafür die passende, etwas weite Decke. Entscheidend bleibt, dass Plan (c) den neuen Index nutzt.

### 4. Neue Widersprüche und Lücken

Ziel und Abnahme widersprechen sich nicht mehr. Neu ist die Lücke bei den Rechten der Temp-Tabelle. Dazu kommt, dass Schritt 0 die Zählung nicht ausdrücklich auf `abgelehnt = false` festlegt, obwohl die Website so filtert. Die Abnahme für `kommendeJeOrt` verlangt den neuen Index im Plan. Daneben gibt es `idx_events_ort_id` auf `ort_id where ort_id is not null`. Wählt der Planer diesen Index und bleibt die kalte Zeit unter 0,5 s, wäre die Abnahme trotzdem rot. Das ist eine enge Formulierung, kein Widerspruch zum Ziel der Pool-Abfrage.

## Stand der Befunde

### AE1 · erledigt · Schritt 2, Abnahme

Schritt 2 und die Abnahme verlangen den Plan auf dem Website-Weg: Rolle `anon`, gleiche Filter, Reihen-Join, `order by datum, id`, `limit 1000`, `offset 0` und `offset 2000`, dazu den generischen Plan. Bleibt der geordnete Scan über die Vergangenheit, gilt Stufe 1 als nicht wirksam. Die Kontrolle `current_user` / `ist_admin()` schließt den früheren Lauf als Eigentümer aus, sobald das Skript durchläuft. Dass der Lauf an den Rechten der Temp-Tabelle scheitern kann, steht unter CE1.

### AE4 · erledigt · Ziel, Schritt 3, Abnahme

Die Abnahme enthält die erste Seite nach Pause, den ganzen Pool, 15 gleichzeitige Pools, `kommendeJeOrt`, den Plan mit gelesenen Zeilen und die Diagnose als Vergleich. Ziel und Abnahme nutzen dieselbe Menge plus 10 %. Null Fehlerzeilen werden nicht verlangt.

### BE1 · erledigt · Schritt 2

Der Rollenwechsel liegt im `do`-Block, also in einer Transaktion. `set_config('role', 'anon', true)` und die Kontrollzeile sind vorgeschrieben. `reset role` steht vor der letzten Anweisung. Die fehlenden Rechte auf die Temp-Tabelle sind ein neuer Punkt (CE1), nicht die frühere Lücke von `SET LOCAL` ohne Transaktion.

### BE2 · erledigt · Schritt 2, Abnahme

Der generische Plan nutzt `$1::date` für heute, `$2::date` für die Obergrenze, `$3` für `limit` und `$4` für `offset`. Ein generischer Plan bindet den Offset nicht; ein Lauf deckt beide Seiten ab. `execute` ohne `USING` lässt die Platzhalter stehen. Der Lauf mit festen Daten und `explain (analyze, buffers)` bleibt Plan (a).

### BE3 · erledigt · Ziel, E27, Schritt 0, Abnahme

Ziel und Abnahme nennen „kommend ohne Obergrenze“ plus 10 %. Die Zahl mit Obergrenze ist die Poolgröße. Schritt 0 hat beide Zahlen geliefert.

### BE4 · erledigt · Schritt 2, Schritt 3, Abnahme

Die Abfrage heißt `kommendeJeOrt`. Schritt 2 nennt Filter und Sortierung wie im Code: `ort_id`, `abgelehnt = false`, `ort_id` gesetzt, dasselbe ODER, `order by id`, `limit 1000`. Schritt 3 und die Abnahme verlangen dieselbe Abfrage kalt unter 0,5 s. Plan (c) steht im Prüfskript.

### BE5 · erledigt · E28

E28 greift auch, wenn der neue Index im Plan steht und die Zeitgrenzen der Abnahme trotzdem verfehlt werden. Bis dahin gilt Stufe 1 als nicht abgenommen. Der Rückweg E29 bleibt möglich.

## Neue Befunde

### CE1 · mittel

**Fundstelle:** Plan Abschnitt 11, Schritt 2. PostgreSQL 17, Rechte auf Tabellen. Supabase: SQL-Editor als `postgres`, `postgres` ohne Superuser.

**Begründung:** Das Prüfskript schreibt die Pläne als `anon` in eine Temp-Tabelle und liest sie nach `reset role` als `postgres`. Eine neue Tabelle gehört der anlegenden Rolle und gibt anderen Rollen zunächst kein Recht. Der Plan legt nicht fest, wer die Tabelle anlegt, und nennt kein `GRANT`. In beiden naheliegenden Reihenfolgen fehlt ein Recht: `INSERT` für `anon`, wenn `postgres` angelegt hat, oder `SELECT` für `postgres`, wenn `anon` angelegt hat und `postgres` die Rechte von `anon` nicht erbt. Dann endet der Editor-Lauf mit „permission denied“, und die Abnahme von AE1 kann den Plan nicht zeigen. `ON COMMIT DROP` wäre ein zweiter Weg, die letzte Anweisung ins Leere laufen zu lassen, falls der Editor die Anweisungen einzeln abschließt.

**Vorschlag:** Im Plan festhalten: Temp-Tabelle ohne `ON COMMIT DROP` als `postgres` anlegen, `GRANT INSERT, SELECT` an `anon`, dann Rolle wechseln, Pläne und Kontrollzeile schreiben, `reset role`, letzte Anweisung liest die Tabelle als `postgres`. Die Kontrollzeile ist die erste Zeile dieser Ausgabe. Schlägt `current_user = 'anon'` oder `ist_admin() = false` fehl, bricht das Skript ab.

### CE2 · niedrig

**Fundstelle:** Plan Abschnitt 11, Schritt 0 und Abnahme. Historie „Schritt 0 ausgeführt“. `web/lib/daten.ts`, `web/lib/spielstaetten-daten.ts`.

**Begründung:** Die Website filtert `abgelehnt = false`. Schritt 0 verlangt die Pool-Treffer, die Zahl ohne Obergrenze und getrennt die Zahl der abgelehnten. Er sagt nicht, dass die ersten beiden Zahlen `abgelehnt = false` enthalten. Die Abnahme übernimmt „die Zahl aus Schritt 0“. Die Historie nennt 2.979 und 5.163, ohne den Filter zu wiederholen. Selbst wenn abgelehnte Zeilen mitgezählt wären, bliebe die Grenze unter den heutigen 10.373. Der alte Scan käme damit nicht durch. Die Zahl wäre nur weiter als die Lesemenge der Website.

**Vorschlag:** In Schritt 0 und in der Historie festhalten, dass 2.979 und 5.163 mit `abgelehnt = false` gezählt sind. Falls nicht, die beiden Zahlen vor der Abnahme so nachzählen.

### CE3 · niedrig

**Fundstelle:** Plan Abschnitt 11, Abnahme („Plan (a) … und der generische Plan (b) nutzen `events_datum_bis_idx` …; (c) ebenso“). `database/orte_spielstaetten_2026-11-19.sql` (`idx_events_ort_id`).

**Begründung:** Für die Pool-Abfrage ist der neue Index das Merkmal, dass die Vergangenheit nicht mehr gelesen wird. `kommendeJeOrt` filtert `ort_id is not null` und sortiert nach `id`. Der Planer kann dafür `idx_events_ort_id` wählen. Die Abnahme wäre dann rot, auch wenn die Abfrage die Vergangenheit nicht mehr liest und kalt unter 0,5 s bleibt.

**Vorschlag:** Für Plan (c) verlangen: kein Lesen der Vergangenheit in der Größenordnung des alten Scans, gelesene Zeilen unter der Grenze aus der Abnahme, und kalt unter 0,5 s. Den Namen `events_datum_bis_idx` nur verlangen, wenn der Plan ihn wirklich braucht.

## Urteil

AE1, AE4 und BE1–BE5 sind im Text eingearbeitet. Ziel und Abnahme nennen dieselbe Lesemenge. Der generische Plan und der Rollenwechsel im `do`-Block passen zu PostgreSQL 17.6 und zum Editor, soweit der Plan sie beschreibt. Das Skript ist so noch nicht ausführbar festgelegt, weil die Rechte auf die Temp-Tabelle fehlen. CE1 ist vor der Freigabe zu schließen.

Plan baubar: nein
