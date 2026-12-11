# Cursor-Prüfung: SQL `waechter_anstoss_2026-12-11.sql` (Schritt A1)

Grundlage: `database/waechter_anstoss_2026-12-11.sql`,
`docs/plan-server-ausfallsicherheit-2026-12-11.md` (Abschnitt 3, A1–A4, Risiken, Historie Z. 251–256),
`database/social_takt_2026-11-30.sql`, `database/social_befehle_2026-12-10.sql`,
`CLAUDE.md`. pg_net-/Postgres-Docs Abruf 11.12.2026.
Kein Code geändert außer diesem Bericht.

Maßstab: „SQL ausführbereit: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

## Befunde

**Keine Befunde mit Schwere hoch, mittel oder niedrig.**

Die Datei setzt A1 plantreu um, ist in Supabase gültig und erfüllt die Projektregeln. Details der Prüfung:

### 1. Plantreue

| Vorgabe (Plan A1) | Umsetzung |
|---|---|
| Tabellen + Spalten, RLS, `REVOKE ALL` inkl. `service_role`, `GRANT SELECT` | Z. 46–73 |
| `waechter_nachtragen` (request_id, 2-Minuten-Regel, keine Änderung abgeschlossener Zeilen) | Z. 76–119 |
| `waechter_pruefen` (GET robots.txt 15 s, Aufräumen 7/90 Tage + `cron.job_run_details`) | Z. 123–152 |
| `waechter_anstossen`: Reihenfolge Token → Lock → INSERT → `http_post`, Rückgabewörter, Sperrfrist nur `ausfall`, Kaltstart, Fehlerpfad mit `SQLSTATE` | Z. 157–237 |
| Jobs `*/5` und `2-57/5`, vorher unschedule | Z. 246–248 |
| Kontrollblock inkl. Vault „noch nicht angelegt (A3)“ | Z. 250–298 |
| Kopf A3-Anleitung, Token-Wechsel, Notaus | Z. 16–33 |
| Testvorlagen A4.1–A4.5 (a–d) | Z. 300–354 |
| `SECURITY INVOKER`, `SET search_path = ''`, `REVOKE EXECUTE` von PUBLIC/anon/authenticated/service_role | Z. 79–80, 126–127, 160–161, 242–243 |

**Umsetzungsnotizen (Plan Historie Z. 251–256):** Alle vier Punkte stehen in der SQL-Datei und sind sinnvoll: Spalte `abgeschlossen` an Anstößen (Z. 65, 104–118), Anstöße ohne Antwort nach 10 Minuten (Z. 113–118), Aufräumen `cron.job_run_details` im eigenen `EXCEPTION`-Block (Z. 145–151), Indizes (Z. 55–56, 67). Keine stillen Abweichungen von E1–E5.

Stil: entspricht `social_takt` (Extensions, Vault, Cron, Kontrollblock) und `social_befehle` (`hashtext`-Sperre).

### 2. Gültigkeit (Supabase / Postgres)

- `net.http_get` / `net.http_post`: Parameternamen `url`, `body`, `headers`, `timeout_milliseconds` – wie [pg_net Docs](https://supabase.com/docs/guides/database/extensions/pg_net) (Abruf 11.12.2026); Versand erst nach Commit (Grundlage A4.2).
- `net._http_response`: Spalten `id`, `status_code`, `content`, `timed_out`, `error_msg` – genutzt Z. 85–111; Schema wie Docs.
- `SET search_path = ''`: Schema-qualifiziert `public.*`, `net.*`, `vault.*`, `cron.*`. Ungeschützte Aufrufe (`now`, `left`, `hashtext`, `pg_try_advisory_xact_lock`, `jsonb_build_object`) liegen in `pg_catalog`, das Postgres auch bei leerem `search_path` immer durchsucht ([PostgreSQL search_path](https://www.postgresql.org/docs/current/ddl-schemas.html)); gleiches Muster wie `database/magazin_2026-11-19.sql` mit `now()`. `hashtext`+Advisory-Lock wie `social_befehle_2026-12-10.sql` Z. 62.
- `RETURN` im inneren `BEGIN … EXCEPTION`: beendet die Funktion; bei Erfolg wird die Subtransaction freigegeben, bei Fehler zuerst zurückgerollt – INSERT und Queue-Eintrag entfallen (Z. 195–236).
- `INSERT … SELECT … WHERE NOT EXISTS … RETURNING id INTO`: gültiges PL/pgSQL; 0 Zeilen → Variable bleibt `NULL` → `sperrfrist` (Z. 203–212).
- `has_table_privilege(..., 'INSERT,UPDATE,DELETE')`: Kommaliste = **eines** der Rechte ([Postgres Docs](https://www.postgresql.org/docs/current/functions-info.html), Abruf 11.12.2026); `NOT …` prüft damit korrekt „keines der Schreibrechte“.
- `has_function_privilege` mit `waechter_anstossen(boolean)`: Signatur stimmt zu Z. 157.
- Cron `2-57/5 * * * *`: Minuten 2,7,…,57 – zwei Minuten nach `*/5`. `DELETE` auf `cron.job_run_details` als `postgres` erlaubt (Supabase KB); Fehler werden geschluckt (Z. 145–151).
- Wiederholbar: `IF NOT EXISTS`, `CREATE OR REPLACE`, unschedule, `REVOKE`/`GRANT` jedes Mal.

### 3. Verhalten

| Rückgabe | Pfad |
|---|---|
| `ok` | kein Test und nicht genau zwei Fehlschläge (Z. 181–183) |
| `kein-token` | Vault-Name fehlt (Z. 186–188) |
| `gesperrt` | Advisory-Lock nicht bekommen (Z. 191–193) |
| `sperrfrist` | `ausfall` in den letzten 15 Min. (Z. 203–212) |
| `angestossen` | INSERT + `http_post` + `request_id` (Z. 215–231) |
| `fehler` | EXCEPTION → nur `SQLSTATE`, zählt nicht zur Sperre (Z. 232–235) |

**Testvorlagen a–d (Z. 310–338):** Mit Token liefern sie die genannten Ergebnisse (`nachtragen` macht Variante b über die 2-Minuten-Regel fertig). `ROLLBACK` nimmt erfundene Zeilen, Anstoß-Zeilen und Queue-Einträge zurück (pg_net sendet erst nach Commit). Läuft parallel der Job: Kommentar Z. 308 – bei `gesperrt` Block wiederholen; der Job sieht die uncommittete `DELETE` nicht und stört die echten Daten nicht dauerhaft.

### 4. Sicherheit

- Token nur aus `vault.decrypted_secrets` in den `http_post`-Headers (Z. 219–222); nicht in Tabellen, `meldung` (nur Antwort/`SQLSTATE`), Rückgabewörtern oder `cron.job_run_details.return_message`.
- Kurz in `net.http_request_queue` – wie Plan/Risiken und `social_takt`.
- Funktionen: `REVOKE EXECUTE` von PUBLIC/anon/authenticated/service_role (Z. 242–243), Kontrollzeile Z. 276–283; nach erneutem Ausführen erneut entzogen.
- Tabellen: RLS an, keine Policies; anon/authenticated ohne SELECT; service_role nur SELECT (Z. 70–73, 262–274).

### 5. Projektregeln

Wiederholbar, Kontrollblock mit „ok“ / „noch nicht angelegt (A3)“, deutsche Kommentare, kein Secret in der Datei – erfüllt.

## Fazit

**SQL ausführbereit: ja**

Die Datei kann im Supabase-SQL-Editor des Projekts `dqckcszxoyaxiwwcgxxk` ausgeführt werden (A2). Danach Kontrollblock prüfen, A3 (Token), dann A4.
