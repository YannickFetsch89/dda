# Cursor-Prüfung: SQL zu Etappe A4 (01.01.2027)

Geprüft am 01.01.2027, nur gelesen. Stand `b068c9b` auf `claude/sitemap-indexierung-5db25a`, Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Grundlage: `CLAUDE.md` (SQL wiederholbar, Kontrollblock mit „ok“-Zeilen, Ausführung durch den Auftraggeber im Editor, Projekt `dqckcszxoyaxiwwcgxxk`), Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 11 und Historie ab „01.01.2027 – Schritt 0 ausgeführt“, `database/auth_rollen.sql` (Policy „Events lesen“, `ist_admin`), `database/reihen_2026-11-05.sql` (Policy „Reihen lesen“), `web/lib/daten.ts` (`SPALTEN_VARIANTEN`, `ausSupabaseLaden`, `TAGE_VORAUS` 60, `SEITENGROESSE` 1000), `web/lib/spielstaetten-daten.ts` (`kommendeJeOrt`, `SEITE` 1000). Geprüft: `database/events_index_pruefung_2027-01-01.sql` und `database/events_index_datum_bis_2027-01-01.sql`.

Die Dateien wurden nicht im Editor ausgeführt. Kein Code und kein Plan geändert, nichts committet. Maßstab: **ausführbar: ja** nur ohne offenen Befund hoch oder mittel. Niedrige Abweichungen, die den Lauf nicht verhindern, stehen darunter.

## Prüffragen

### 1. Prüfskript

Der Aufbau trägt für den Editor. Alles außer der letzten Anweisung liegt im `DO`-Block. `set_config('role', 'anon', true)` ist derselbe transaktionslokale Rollenwechsel, den PostgREST für die Website nutzt; `true` entspricht `SET LOCAL`. Ein `DO` läuft in der Transaktion seiner Anweisung, der Wechsel gilt also mindestens für den Block. Die Kontrollzeile hält `current_user` und `public.ist_admin()` fest. Im Editor fehlen die JWT-Claims, `auth.uid()` ist leer, `ist_admin()` ist falsch. `anon` hat `EXECUTE` auf `ist_admin()`. Schlägt der Wechsel fehl, bricht der Block ab oder die Kontrollzeile ist nicht „anon“ / „false“.

Als `anon` greift die RLS. Die Policy „Events lesen“ gilt für `anon` und `authenticated` und lautet `abgelehnt = FALSE OR public.ist_admin()`. Der Tabelleneigentümer umgeht die RLS nur, solange er selbst die aktuelle Rolle ist. `RESET ROLE` setzt die aktuelle Rolle auf die Sitzungsrolle zurück. `EXECUTE 'RESET ROLE'` ist der richtige Weg, weil `RESET` ein Utility-Befehl ist und in PL/pgSQL nicht als gewöhnliche SQL-Anweisung steht. `set_config('a4.plan', …, false)` danach läuft wieder als `postgres`. Die eigene Einstellung braucht kein Tabellenrecht. Die letzte Anweisung liest sie und behält die Reihenfolge über `WITH ORDINALITY`.

(a) bildet die Pool-Seite ab: Spalten wie `SPALTEN_VARIANTEN[0]`, Reihen-Join, `abgelehnt = false`, `datum >= heute OR datum_bis >= heute`, `datum <= heute + 60`, `ORDER BY datum, id`, `LIMIT 1000`, `OFFSET 0` und `OFFSET 2000`. Heute ist das Datum in `Europe/Berlin`. (b) ist dieselbe Abfrage mit `$1::date`, `$2::date`, `LIMIT $3::bigint` und `OFFSET $4::bigint`, per `EXPLAIN (GENERIC_PLAN)` und `EXECUTE` ohne `USING`, damit die Platzhalter stehen bleiben. `$1` steht für beide Seiten des ODER. (c) bildet die erste Seite von `kommendeJeOrt` ab: nur `ort_id`, `abgelehnt = false`, `ort_id IS NOT NULL`, dasselbe ODER, `ORDER BY id`, `LIMIT 1000`, ohne Datumsobergrenze.

Das Skript ändert keine Tabelle, keinen Index und keine Rechte. `EXPLAIN (ANALYZE, BUFFERS)` führt die `SELECT`s aus. `a4.plan` gilt nur für die Verbindung. Die 3-Sekunden-Grenze der Rolle `anon` gilt beim Rollenwechsel nicht; der Kopf der Datei sagt das.

### 2. Index-Datei

`CREATE INDEX IF NOT EXISTS events_datum_bis_idx ON public.events (datum_bis) WHERE datum_bis IS NOT NULL` entspricht E27 und ist wiederholbar. `lock_timeout` steht auf 5 s, danach `RESET lock_timeout`. Ohne `CONCURRENTLY`, wie der Plan es für den Editor-Block begründet. Danach `ANALYZE public.events`. Der Rückweg `DROP INDEX IF EXISTS public.events_datum_bis_idx` steht im Kopf (E29).

Der Kontrollblock bricht nicht ab, wenn der Index fehlt: die erste Zeile liefert dann „fehlt oder ungültig“, `to_regclass` liefert NULL, `pg_relation_size` dazu ebenfalls NULL, die Größenzeile zeigt „– (Index fehlt)“. Geprüft werden Gültigkeit (`indisvalid`, `indisready`), genau ein Index auf `datum_bis` und das Weiterbestehen von `idx_events_datum`. Die Ergebniszeilen der drei Pflichtprüfungen lauten bei Erfolg `ok`.

Der Teilindex passt zu `datum_bis >= heute` und zu `datum_bis >= $1::date`. Ein Vergleich ist nur wahr, wenn `datum_bis` gesetzt ist; das schließt `datum_bis IS NOT NULL` ein, für jeden Parameterwert einschließlich NULL. Die Einschränkung der Dokumentation zu parametrisierten Teilindizes betrifft Prädikate, deren Grenzwert vom Parameter abhängt, etwa `x < 2`. Plan (a) mit festen Daten und der generische Plan (b) dürfen den Index deshalb nutzen. Ob der Planer ihn nach dem Anlegen wirklich wählt, zeigt erst der Lauf.

### 3. Plan und CLAUDE.md

Indexname, Teilbedingung, Verzicht auf `CONCURRENTLY`, `ANALYZE`, Kontrollblock und Rückweg folgen Abschnitt 11. Das Prüfskript folgt Schritt 2 einschließlich Kontrollzeile, Zeilenumbruch und `a4.plan`. Zwei niedrige Abweichungen bleiben: Schritt 1 verlangt die Prüfabfrage zusätzlich als Kommentar in der Index-Datei, und ein Abbruch beim Indexaufbau setzt `lock_timeout` nicht zurück. Das Prüfskript endet mit der Plan-Ausgabe statt mit „ok“-Zeilen; das ist die in Abschnitt 11 festgelegte Form und kein Widerspruch zur Index-Datei, die den Kontrollblock trägt.

## Befunde

Keine Befunde hoch oder mittel.

### AF1 · niedrig

**Fundstelle:** Plan Abschnitt 11, Schritt 1. `database/events_index_datum_bis_2027-01-01.sql`.

**Begründung:** Schritt 1 sagt, die Index-Datei enthalte die Prüfabfrage aus Schritt 2 als Kommentar. Die Datei verweist auf `database/events_index_pruefung_2027-01-01.sql` und auf die Reihenfolge der Läufe, enthält den Abfragetext aber nicht. Schritt 2 legt die Prüfung als eigene Datei fest. Der fehlende Kommentar verhindert weder das Anlegen noch den Prüflauf.

**Vorschlag:** Den Kommentar in Schritt 1 streichen oder den Text des Prüfskripts als Kommentar in die Index-Datei übernehmen.

### AF2 · niedrig

**Fundstelle:** `database/events_index_datum_bis_2027-01-01.sql`, `SET lock_timeout` und `RESET lock_timeout`.

**Begründung:** `RESET lock_timeout` steht nach `CREATE INDEX`. Bricht der Aufbau ab, etwa weil die Sperre länger als 5 s wartet, führt der Editor die folgenden Anweisungen nicht mehr aus. Läuft jede Anweisung für sich, bleibt `lock_timeout` auf dieser Verbindung bei 5 s. Am Index und an den Daten ändert das nichts. Der Kopf sagt bereits, die Datei dann später erneut auszuführen.

**Vorschlag:** Im Kopf ergänzen, dass nach einem Abbruch die Verbindung neu geöffnet oder `RESET lock_timeout` einmal von Hand ausgeführt wird. Alternativ `SET LOCAL`, falls der Editor die Datei in einer Transaktion ausführt; außerhalb einer Transaktion wirkt `SET LOCAL` nicht.

## Urteil

Beide Dateien können im Editor laufen. Das Prüfskript wechselt im `DO`-Block auf `anon`, prüft die Rolle, liest unter der RLS und setzt die Rolle vor der Ablage in `a4.plan` zurück. Die drei Pläne entsprechen den Website-Abfragen. Die Index-Datei ist wiederholbar, setzt die Sperrwartezeit und nimmt sie nach Erfolg zurück, und der Kontrollblock bleibt auch ohne Index lesbar. Der Teilindex darf für `datum_bis >= heute` und für den generischen Plan genutzt werden. AF1 und AF2 halten den Lauf nicht auf.

ausführbar: ja
