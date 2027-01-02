# Cursor-Nachprüfung: Echt-Test E36 zu Etappe A4 Stufe 2 nach AK1–AK3 (01.01.2027)

Geprüft am 01.01.2027, nur gelesen. Stand `a4368e7` auf `claude/sitemap-indexierung-5db25a`, Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Grundlage: Bericht `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a4-stufe2-echttest-2027-01-01.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 12 (E30, Abnahme) und Historie „01.01.2027 – Cursor-Prüfung Echt-Test“, `database/pool_teilung_pruefung_2027-01-01.sql`, `database/auth_rollen.sql` (RLS auf `events`, ohne `FORCE ROW LEVEL SECURITY`). PostgreSQL 17: `pg_tables.tableowner` ist der Eigentümername; der Tabelleneigentümer umgeht die RLS, solange `FORCE ROW LEVEL SECURITY` fehlt.

Die Datei wurde nicht im Editor ausgeführt. Kein Code, kein Plan und kein SQL geändert, nichts committet. Maßstab: **ausführbar: ja** nur ohne offenen Befund hoch oder mittel.

## Prüffragen

### 1. AK1–AK3

AK1 steht in der Abnahme. Die Überschrift lautet jetzt „Zeilengrenzen für den zweiten Lauf der festen Abfragen und für den Echt-Test (e)“. Die generischen Pläne (c)/(d) haben keine Ist-Zeilen und bleiben zur Info. Der Punkt „Echt-Test (e): dieselben Regeln für L, L′ und K (erste Seite)“ passt dazu. Der Kopf der SQL-Datei sagt dasselbe.

AK2 steht in der SQL-Datei und in der Abnahme. Vor dem Rollenwechsel hält das Skript `current_user` und `pg_tables.tableowner` von `public.events` fest. Die Kontrollzeile nennt beide Werte und `(ok)` oder `(UNGLEICH – Sternzahlen zählen nicht)`. Die Abnahme wertet die Sternzahlen nur, wenn Rolle und Eigentümer gleich sind.

AK3 steht in E30. Der Index liefert die Zeilen mit `datum_bis >= heute` einschließlich der abgelehnten, also Z_bis\*; die Zeilengrenze von L und L′ ist Z_bis\* + 10 %. Das trifft die Begriffe und die Abnahme.

### 2. Lauf im Editor, `pg_tables` und Vergleich vor dem Rollenwechsel

Der bisherige Aufbau bleibt: `DO`-Block, Sternzählungen, Rolle `anon` per `set_config(..., true)`, feste und generische Pläne, Teil (e) mit `PREPARE`, sechs `EXECUTE`, `EXPLAIN (ANALYZE, BUFFERS) EXECUTE` und `DEALLOCATE`, `RESET ROLE`, Ablage in `a4.teilung`. Die neuen Anweisungen liegen vor `set_config('role', 'anon', true)`. `s_rolle := current_user` ist dann die Editor-Rolle. `SELECT t.tableowner INTO s_eigner FROM pg_tables …` liest den Eigentümer von `public.events`.

`pg_tables` ist eine Systemsicht in PostgreSQL 17. `tableowner` kommt aus `pg_get_userbyid`. Die Rolle `postgres` ohne Superuser darf die Sicht lesen. Fehlt die Zeile, bleibt `s_eigner` leer; `coalesce(s_eigner, '?')` und der Vergleich mit `ELSE` halten den Block am Laufen. Der Vergleich `s_rolle = s_eigner` steht erst beim Bau der Kontrollzeile, nach den Zählungen als `anon`. Er ändert die Sternzählungen nicht. Die drei `count(*)` ohne Filter auf `abgelehnt` laufen weiter als die Rolle vor dem Wechsel.

`public.events` hat `ENABLE ROW LEVEL SECURITY` und keine `FORCE ROW LEVEL SECURITY`. Ist `current_user` der Eigentümer, sieht diese Rolle die abgelehnten Zeilen auch ohne Superuser. Abschnitt 11 hält den Editor-Lauf vom 01.01. als Eigentümer ohne RLS fest. Die Kontrollzeile macht denselben Nachweis für den nächsten Lauf sichtbar: beide Namen und `(ok)`.

Die Datei liest weiter nur. `pg_tables` legt nichts an und ändert nichts. Ein zweiter Lauf überschreibt `a4.teilung`.

### 3. Neue Widersprüche und Lücken

Die Zugriffsregeln gelten für die festen Pläne und für (e); die generischen Pläne bleiben zur Info. Die Zeilengrenzen gelten für den zweiten festen Lauf und für (e). E30, die Begriffe und die Abnahme nennen für L und L′ dieselbe Lesemenge Z_bis\*. Die Historie beschreibt die Einarbeitung von AK1–AK3.

Zwei Stellen sind unscharf und ändern den Lauf nicht. Die Abnahme sagt, die Rolle der Sternzählungen und der Eigentümer stünden „davor“; die Kontrollzeile nennt zuerst `anon` / `false` und die Zählungen als `anon`, danach die beiden Namen (AL1). Die Gleichheit bleibt ablesbar. E35 beschreibt die erste Zeile noch ohne `plan_cache_mode`, Sternzählungen, Rolle und Eigentümer (AL2). E36 und die Abnahme verlangen diese Angaben; das Skript druckt sie.

Das Zugriffsverbot „außerhalb von Z_bis“ und der Satz im Kopf der SQL-Datei sind unverändert. Z_bis bleibt die Zählung als `anon`. Die Zeilengrenzen nutzen die Sternzahlen. Die Prüfung am Plan bleibt: kein `Seq Scan`, kein `idx_events_datum` ohne untere Grenze, kein Scan über `events_pkey` mit Filter.

## Stand der Befunde

### AK1 · erledigt · Abnahme

Die Zeilengrenzen gelten für den zweiten Lauf der festen Abfragen und für den Echt-Test (e). Die generischen Pläne (c)/(d) bleiben zur Info. „nur“ steht in dieser Überschrift nicht mehr. Der Punkt zu (e) verlangt dieselben Regeln und widerspricht der Überschrift nicht.

### AK2 · erledigt · Kontrollzeile

Vor dem Rollenwechsel speichert das Skript `current_user` und den Eigentümer von `public.events`. Die Kontrollzeile nennt beide und `(ok)` oder `UNGLEICH`. Die Abnahme lässt die Sternzahlen nur gelten, wenn beide gleich sind.

### AK3 · erledigt · E30

E30 sagt, `events_datum_bis_idx` liefere die Zeilen mit `datum_bis >= heute` einschließlich der abgelehnten, also Z_bis\*, und nennt die Zeilengrenze Z_bis\* + 10 %.

## Neue Befunde

### AL1 – niedrig

**Fundstelle:** Plan Abschnitt 12, Abnahme: „erste Zeile „anon“ / „false“ …; davor die Rolle der Sternzählungen und der Eigentümer von `public.events`“. `database/pool_teilung_pruefung_2027-01-01.sql`, Kontrollzeile: zuerst `Rolle:` und `ist_admin:`, danach `Sternzählungen als` und `Eigentümer events`.

**Begründung:** „davor“ beschreibt die Reihenfolge auf der ersten Zeile. Die Kontrollzeile setzt die beiden Namen hinter die Zählungen als `anon`. Beide Namen und der Vergleich `(ok)` stehen auf derselben Zeile. Die Abnahme bleibt ablesbar.

**Vorschlag:** „davor“ streichen oder durch „dazu“ ersetzen, damit die Abnahme dieselbe Reihenfolge nennt wie die Kontrollzeile.

### AL2 – niedrig

**Fundstelle:** Plan Abschnitt 12, E35: erste Zeile mit Rolle, `ist_admin()`, heute, bis und Z_L, Z_bis, Z_K, Z_ab. E36 und Abnahme: dazu `plan_cache_mode`, die Rolle der Sternzählungen und der Eigentümer von `public.events`. SQL-Kontrollzeile.

**Begründung:** E35 listet die erste Zeile in der Fassung vor E36 und AK2. Die verbindliche Abnahme und das Skript verlangen die zusätzlichen Angaben. Wer nur E35 liest, sieht die Prüfung der Sternzählungen nicht. Der Lauf und die Abnahme hängen daran nicht, weil Abnahme und Skript die Angaben nennen.

**Vorschlag:** In E35 die erste Zeile um `plan_cache_mode`, die Sternzählungen, die Rolle davor und den Eigentümer von `public.events` ergänzen.

## Urteil

AK1–AK3 sind angekommen. Die Datei kann im Editor weiter als Ganzes laufen: `pg_tables.tableowner` und `current_user` werden vor dem Rollenwechsel gelesen, der Vergleich steht in der Kontrollzeile. AL1 und AL2 sind Formulierungen ohne offenen Befund mittel.

ausführbar: ja
