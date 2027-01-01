# Cursor-Prüfung: Prüfskript Etappe A4 Stufe 2 (01.01.2027)

Geprüft am 01.01.2027, nur gelesen. Stand `29f0599` auf `claude/sitemap-indexierung-5db25a`, Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Grundlage: `CLAUDE.md` (SQL wiederholbar, Ausführung durch den Auftraggeber im Editor, Projekt `dqckcszxoyaxiwwcgxxk`), Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 12 (E30–E35, Abnahme) und Historie „01.01.2027 – Stufe 2 freigegeben, Prüfskript geschrieben“, `database/auth_rollen.sql` (Policy „Events lesen“, `ist_admin`), `database/reihen_2026-11-05.sql` (Policy „Reihen lesen“), `web/lib/daten.ts` (`SPALTEN_VARIANTEN`, `ausSupabaseLaden`, `poolGrenzen`, `TAGE_VORAUS` 60), `web/lib/spielstaetten-daten.ts` (`kommendeJeOrt`), Muster `database/events_index_pruefung_2027-01-01.sql`. Geprüft: `database/pool_teilung_pruefung_2027-01-01.sql`.

Die Datei wurde nicht im Editor ausgeführt. Das Muster lief am 01.01. zweimal fehlerfrei; der Aufbau folgt diesem Muster. Kein Code und kein Plan geändert, nichts committet. Maßstab: **ausführbar: ja** nur ohne offenen Befund hoch oder mittel. Niedrige Abweichungen, die den Lauf nicht verhindern, stehen darunter.

## Prüffragen

### 1. Lauf im Editor, PostgreSQL 17.6, Rolle postgres ohne Superuser

Der Aufbau trägt für den Editor. Alles außer der letzten Anweisung liegt im `DO`-Block. `set_config('role', 'anon', true)` entspricht `SET LOCAL ROLE` und gilt in der Transaktion der `DO`-Anweisung. Die Arrays `titel`, `abfrage` und `fest` sind in PL/pgSQL zulässig; die Schleife `1 .. array_length(abfrage, 1)` läuft über die neun Einträge. `count(*)` nach dem Rollenwechsel läuft als `anon`. Die Policy „Events lesen“ lässt `anon` die nicht abgelehnten Zeilen sehen; `ist_admin()` ist für `anon` ausführbar. Der Reihen-Join braucht `SELECT` auf `reihen`; die Policy „Reihen lesen“ gilt für `anon`, und das Muster hat denselben Join am 01.01. als `anon` ausgeführt.

Jede feste Abfrage läuft zweimal per `EXPLAIN (ANALYZE, BUFFERS)`. Vom ersten Lauf bleibt die Zeile `Execution Time:`. Der zweite Lauf hängt den ganzen Plan an. Die generischen Pläne laufen per `EXECUTE` ohne `USING`, damit `$1::date` und `$n::bigint` stehen bleiben; `GENERIC_PLAN` steht ohne `ANALYZE`. Dieselbe Form hat das Muster für `$1` bis `$4` verwendet. `EXECUTE 'RESET ROLE'` setzt die Rolle zurück. `set_config('a4.teilung', …, false)` legt den Text für die Verbindung ab. Der Name `a4.teilung` ist ein gültiger zweiteiliger Einstellungsname; die frühere Prüfung zu `a4.plan` gilt hier ebenso: `postgres` darf den Platzhalter ohne Superuser setzen und lesen. Die letzte Anweisung teilt den Text in Zeilen.

Die Datei liest nur: vier `count(*)`, `EXPLAIN` der `SELECT`s und eine Einstellung der Verbindung. `EXPLAIN ANALYZE` führt die `SELECT`s aus und ändert keine Zeile. Keine Tabelle, kein Index, kein Recht wird angelegt oder geändert. Ein zweiter Lauf überschreibt `a4.teilung` und ist wiederholbar.

Die Kontrollzeile beginnt mit `Rolle:` und `current_user` sowie `ist_admin()`. Schlägt der Rollenwechsel fehl, bricht der Block ab oder die erste Zeile ist nicht `anon` / `false`.

### 2. Abfragen (a)–(d) und generische Formen

**(a) Teil L fest:** `abgelehnt = false`, `datum < heute`, `datum_bis >= heute`, Spalten wie `SPALTEN_VARIANTEN[0]`, `LEFT JOIN` auf `reihen`, `ORDER BY datum, id`, `LIMIT 1000 OFFSET 0`. Keine Obergrenze `bis`. Das ist Teil L aus E30.

**(b) Teil K fest:** `abgelehnt = false`, `datum >= heute`, `datum <= bis`, dieselben Spalten und derselbe Join, `ORDER BY datum, id`, `offset 0` und `offset 2000`. Das ist Teil K aus E30. `heute` ist das Datum in `Europe/Berlin`, `bis` ist `heute + 60`, wie `poolGrenzen` für den Event-Pool.

**(c) generisch:** L mit `datum < $1::date and datum_bis >= $1::date`, `LIMIT $2::bigint`, `OFFSET $3::bigint`. K mit `datum >= $1::date and datum <= $2::date`, `LIMIT $3::bigint`, `OFFSET $4::bigint`. Das entspricht E35 (c) und der festgehaltenen Annäherung: ein Platzhalter je Datumswert, `abgelehnt = false` als Text, `limit` und `offset` als Parameter.

**(d) L′ und K′:** `select e.ort_id`, `abgelehnt = false`, `ort_id IS NOT NULL`, ohne Reihen-Join. L′ hat `datum < heute` und `datum_bis >= heute`. K′ hat `datum >= heute` und keine Obergrenze. Beide sortieren `datum, id`, `LIMIT 1000 OFFSET 0`. Die generischen Formen nutzen `$1::date` und für `limit`/`offset` `$2::bigint` und `$3::bigint`, wie E35 (d). Die heutige Funktion `kommendeJeOrt` sortiert noch nach `id` und nutzt das ODER; das Skript prüft die geplanten Teile vor dem Bau, wie der Kopf der Datei sagt.

### 3. Zählungen, Grenzen und Ablesen der Abnahme

Die vier Zählungen laufen als `anon` und setzen zusätzlich `abgelehnt = false`, wie die Website:

- Z_L: `datum < heute` und `datum_bis >= heute`
- Z_bis: `datum_bis >= heute`
- Z_K: `datum >= heute` und `datum <= bis`
- Z_ab: `datum >= heute` ohne Obergrenze

Das sind die Begriffe der Abnahme. Die erste Ausgabezeile enthält Rolle, `ist_admin()`, heute, bis und die vier Zählungen. Die Planregeln stehen im Kopf der Datei: Zugriffsweg für alle Pläne, Zeilengrenzen nur im zweiten festen Lauf, gelesene Zeilen als ausgegebene Zeilen plus „Rows Removed by Filter“ plus „Rows Removed by Index Recheck“ am Zugriffsknoten auf `events`. Der zweite Lauf druckt diese Felder. Die Abnahme lässt sich aus der Ausgabe ablesen.

Die Kontrollzeile druckt die Grenzen als `ceil(Z * 1.1)`. Der Plan sagt „+ 10 %“. Wo `Z * 1.1` keine ganze Zahl ist, liegt die gedruckte Grenze eine Zeile über dem genauen Zehntel (AJ1). Mit den Zählungen vom 01.01. wären das Z_bis 98 → 108 statt höchstens 107, Z_K 2.921 → 3.214 statt höchstens 3.213, Z_ab 5.105 → 5.616 statt höchstens 5.615. Der Lauf selbst bleibt davon unberührt; die Ausgabe nennt die Zahl, gegen die der Leser vergleicht.

### 4. Plan Abschnitt 12 und CLAUDE.md

E35 verlangt die Datei, den `DO`-Block als `anon`, die Kontrollzeile mit den vier Zählungen, die Abfragen (a)–(d), zwei Läufe je fester Abfrage und die Ausgabe über eine Einstellung der Verbindung. Die Datei folgt dem. CLAUDE.md verlangt die Ausführung durch den Auftraggeber im Editor, Projekt `dqckcszxoyaxiwwcgxxk`, und wiederholbare Dateien. Der Kopf nennt Projekt, Nur-Lesen und den Lauf ohne Scraper. Die letzte Anweisung gibt die Planzeilen aus, nicht „ok“-Zeilen; das ist dieselbe Form wie beim Prüfskript aus Abschnitt 11, das der Plan für diese Prüfung als Muster setzt.

## Befunde

### AJ1 – niedrig

**Fundstelle:** `database/pool_teilung_pruefung_2027-01-01.sql`, Kontrollzeile, `ceil(z_bis * 1.1)`, `ceil(z_k * 1.1)`, `ceil(z_ab * 1.1)`. Plan Abschnitt 12, Abnahme: gelesene Zeilen ≤ Z_bis + 10 %, ≤ Z_K + 10 %, ≤ Z_ab + 10 %.

**Begründung:** `ceil` rundet das Zehntel auf die nächste ganze Zahl auf. Die Abnahme verlangt höchstens die Zählung plus 10 %. Bei Z_bis = 98 ist das Zehntel 107,8; `ceil` druckt 108. Eine gelesene Zeilenzahl von 108 läge über 107,8 und unter der gedruckten Grenze. Der Unterschied ist höchstens eine Zeile. Die Ausgabe bleibt lesbar, weil sie die gerundete Grenze selbst nennt.

**Vorschlag:** Die Grenze als größte ganze Zahl ausgeben, die noch ≤ Zählung × 1,1 ist, etwa `floor(z_bis * 1.1)`. Dieselbe Rechnung für Z_K und Z_ab. In der Kontrollzeile vermerken, dass die Zahl die Grenze „+ 10 %“ für ganze Zeilenzahlen ist.

## Urteil

Die Datei folgt dem Muster, das im Editor gelaufen ist: `DO`-Block, Rolle `anon`, Zählungen, feste Pläne zweimal, generische Pläne mit Platzhaltern, `RESET ROLE`, Ablage in `a4.teilung`. Die Abfragen entsprechen Teil L, K, L′ und K′ und den generischen Formen aus E35. Die Zählungen entsprechen den Begriffen der Abnahme. AJ1 verschiebt die gedruckte 10-%-Grenze um höchstens eine Zeile und verhindert den Lauf nicht.

ausführbar: ja
