# Cursor-Prüfung: Beschreibungen Schritt 0, Cockpit-Kachel (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `bb757727`. Grundlage: `docs/plan-beschreibungen-2027-01-01.md`, Abschnitt 8, E10 mit Fassungen 2–4 und D1. Kein Code geändert, die SQL nicht ausgeführt, die Live-Datenbank nicht abgefragt. Die Live-Probe des Plans (5.163 sichtbare künftige Termine, 2.118 ohne Text) ist nicht nachgezählt. `web/tests/admin-beschreibung-zahlen.test.ts`: 15 Tests grün.

**Ergebnis:** keine Befunde. pushfähig: ja.

## Was hält

### SQL: Rechte, Wiederholbarkeit, Spalte, Kontrolle

`admin_beschreibung_zahlen()` folgt `database/admin_cockpit_2026-11-23.sql`: `STABLE`, `SECURITY DEFINER`, `SET search_path = public, pg_temp` (`database/beschreibung_zahlen_2027-01-01.sql:51–56`), am Anfang `IF NOT public.ist_admin() THEN RAISE EXCEPTION … ERRCODE = '42501'` (`:65–67`), Eigentümer `postgres` (`:95`), `REVOKE EXECUTE … FROM PUBLIC, anon` und `GRANT EXECUTE … TO authenticated` (`:96–97`). Das Cockpit ruft die Funktion mit dem Token des Admins auf (`web/lib/admin/cockpit.ts:169–172`, `web/lib/admin/sitzung.ts:17–18`, `web/lib/konto/clients.ts:56–62`). `ist_admin()` liest `auth.uid()` (`database/auth_rollen.sql:44–54`). Die Funktion liefert nur Zahlen und die drei Grenzdaten, keine Inhalte (`:69–79`).

Die Datei ist wiederholbar: `ADD COLUMN IF NOT EXISTS` (`:45–46`), `CREATE OR REPLACE FUNCTION` (`:51`), Kommentar, Eigentümer, REVOKE und GRANT erneut (`:48–49`, `:95–97`). Voraussetzung bleibt `auth_rollen.sql` (`:20`).

`ADD COLUMN … BOOLEAN NOT NULL DEFAULT false` auf `events` ist unbedenklich. Dasselbe Muster liegt schon auf `events.ende_offen` (`database/ausstellungen_ende_offen_2026-12-18.sql:11–12`). Bestehende Zeilen bekommen `false`. Die Website lädt feste Spaltenlisten ohne die neue Spalte (`web/lib/daten.ts:15–22`). `database/client.py` schreibt eine feste Feldliste (`:51`); die neue Spalte bleibt beim Speichern unberührt. Schritt 0 liest und schreibt `beschreibung_vorjahr` noch nicht.

Teil 1 zeigt `nur_leerzeichen`, `nach_zwei_jahren` und `mit_doppelstern`, erwartet jeweils 0 (`:24–40`). Der Kontrollblock antwortet mit drei Zeilen `ok`: genau eine Funktion, `prosecdef`, `anon` ohne EXECUTE, `authenticated` mit EXECUTE (`:107–112`); `ist_admin()` im Funktionsrumpf (`:114–115`); Spalte boolean, nicht null, Standard `false` (`:117–122`). Dieselbe Prüfung `column_default = 'false'` steht schon bei `ende_offen` (`database/ausstellungen_ende_offen_2026-12-18.sql:26`). Fehlt `REVOKE … FROM PUBLIC`, bleibt `anon` über PUBLIC ausführberechtigt, und die erste Kontrolle schlägt fehl.

### Funktion und Liste zählen dieselben Zeilen

Die Funktion nimmt `abgelehnt = false`, `datum ≤ bis` und `datum ≥ heute` oder `datum_bis ≥ heute` (`database/beschreibung_zahlen_2027-01-01.sql:87–89`). Leer heißt `beschreibung IS NULL OR beschreibung = ''` (`:85`). `heute` ist das Datum in Europe/Berlin (`:59`). `bis` ist `heute + 2 Jahre` (`:60`), am 29.02. der 28.02., so rechnet PostgreSQL `date + interval`. `ohne_7` zählt zusätzlich `datum ≤ heute + 6` (`:62`, `:76`). `ohne_60` zählt `datum ≤ heute + 59` (`:61`, `:75`), also dieselben 60 Kalendertage wie „7 Tage = heute + 6“. Laufende Ausstellungen und Dauerangebote mit `datum_bis ≥ heute` zählen mit, auch wenn `datum` schon vorbei ist.

Die Liste setzt ohne Chip „abgelehnt“ `abgelehnt = false` (`web/app/api/admin/events/route.ts:36`). Zeitraum: `datum ≤ bis` und `datum ≥ von` oder `datum_bis ≥ von` (`:25–26`). Der Filter `ohne_beschreibung` steht in `LISTEN_FILTER` (`web/lib/admin/events.ts:228`) und in der Route als `beschreibung.is.null,beschreibung.eq.` (`web/app/api/admin/events/route.ts:40–41`), ohne `btrim`. Die Chips der Liste kennen den Filter (`web/app/admin/events/liste.tsx:39`). Der Link der Kachel setzt `von` und `bis` auf `heute` und `bis` der Funktion, der Eintrag „Zu erledigen“ auf `heute` und `bis_7` (`web/lib/admin/beschreibung-zahlen.ts:52–54`). Damit gelten dieselben Grenzen wie in der Funktion. `count: "exact"` liefert die Gesamtzahl der Liste (`web/app/api/admin/events/route.ts:24`).

Das zweite `.or()` verträgt sich mit dem Datums-`.or()`. `@supabase/postgrest-js` hängt jedes `.or()` mit `searchParams.append("or", …)` an (`web/node_modules/@supabase/postgrest-js/dist/index.mjs:2002–2004`). PostgREST verbindet die Filter mit UND. Dieselbe Route hängt schon heute bei einer Suche ein zweites `.or()` an das Datums-`.or()` (`web/app/api/admin/events/route.ts:26`, `:34`). `beschreibung.eq.` für den leeren Text ist dasselbe Muster wie `instagram.eq.` in der Orte-Liste (`web/app/api/admin/orte/route.ts:46–48`).

### D1: Links aus den Grenzdaten der Funktion

Die Website rechnet weder „heute + 2 Jahre“ noch „heute + 6“. `beschreibungZahlenLesen` übernimmt `heute`, `bis` und `bis_7` nur, wenn sie `JJJJ-MM-TT` sind (`web/lib/admin/beschreibung-zahlen.ts:30–38`). `beschreibungLink` setzt genau diese Werte in die Adresse (`:52–54`). Die Kachel und der Eintrag „Zu erledigen“ nutzen nur diesen Link (`web/app/admin/cockpit.tsx:40`, `web/lib/admin/beschreibung-zahlen.ts:76`). Ohne gültige Antwort gibt es keine Zahl und keinen Link (`web/app/admin/cockpit.tsx:28–34`, `web/lib/admin/beschreibung-zahlen.ts:72–74`). `setUTCFullYear` kommt in diesen Dateien nicht vor. Der Test hält fest, dass der Link am 29.02.2028 das Datum der Funktion `2030-02-28` übernimmt (`web/tests/admin-beschreibung-zahlen.test.ts:62–64`). Die PostgreSQL-Rechnung selbst habe ich nicht ausgeführt; `date + interval '2 years'` ist der im Plan genannte Weg.

### Cockpit bleibt heil, wenn die Funktion fehlt oder fehlschlägt

`cockpitLaden` ruft die Funktion in `sicher(…)` auf (`web/lib/admin/cockpit.ts:47–53`, `:169–173`). Wirft der Aufruf, gilt `{ art: "fehler" }`. Meldet PostgREST `PGRST202` oder PostgreSQL `42883`, gilt `{ art: "sql_fehlt" }` (`web/lib/admin/beschreibung-zahlen.ts:45–47`). Jeder andere Fehler und jede unlesbare Antwort gilt als `fehler` (`:46–48`). Die Kachel zeigt dann „–“, bei fehlender Funktion zusätzlich „SQL ausstehend“ (`web/app/admin/cockpit.tsx:28–34`). Der Eintrag „Zu erledigen“ bleibt grau, ohne Link (`web/lib/admin/beschreibung-zahlen.ts:72–74`). Die übrigen Kennzahlen, Ampeln und Aufgaben kommen aus eigenen, ebenfalls abgesicherten Quellen (`web/lib/admin/cockpit.ts:110–173`). Die Tests decken `PGRST202`, `42883`, `42501` und eine unlesbare Antwort ab (`web/tests/admin-beschreibung-zahlen.test.ts:36–44`, `:84–86`).

Fehlt die SQL noch und der Code ist schon live, bleibt das Cockpit benutzbar. Die Kachel zeigt dann „SQL ausstehend“, bis die Funktion im Schema-Cache steht.

## Antworten auf die Prüffragen

- SQL: Rechte wie `admin_cockpit_zahlen` (definer, `search_path`, `ist_admin()`, REVOKE PUBLIC/anon, GRANT authenticated). Wiederholbar. `ADD COLUMN … NOT NULL DEFAULT false` auf `events` ist unbedenklich. Der Kontrollblock prüft Definer, anon nein, authenticated ja, `ist_admin()` und die Spalte.
- Funktion und Liste zählen dieselben Zeilen: `abgelehnt = false`, `datum ≤ bis`, `datum ≥ heute` oder `datum_bis ≥ heute`, `beschreibung` null oder `''`. Das zweite `.or()` hängt sich per `append` an das Datums-`.or()` und wird mit UND verbunden.
- D1: Die Links kommen nur aus `heute`, `bis` und `bis_7` der Funktion. Am 29.02. übernimmt der Link das Datum der Funktion. Ohne Funktion gibt es keinen Link.
- Cockpit: Fehlt die Funktion (`PGRST202`/`42883`) oder liefert sie einen anderen Fehler, zeigt die Kachel „–“, die übrigen Teile bleiben stehen.

## Befunde

Keine.

pushfähig: ja
