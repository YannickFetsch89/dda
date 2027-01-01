-- events_index_pruefung_2027-01-01.sql – DiesDasDüsseldorf
-- Prüfskript zu Etappe A4 (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, Abschnitt 11, Schritt 2): zeigt die
-- Abfragepläne der Pool-Seite und von kommendeJeOrt so, wie die Website sie bekommt – als Rolle anon, mit RLS
-- („Events lesen“), Sortierung datum, id, limit/offset. Projekt dqckcszxoyaxiwwcgxxk (nicht Ein.Blick).
--
-- NUR LESEN: nur EXPLAIN (ANALYZE führt die SELECTs aus, ändert aber nichts) und eine Einstellung der Verbindung
-- (a4.plan, verfällt mit der Sitzung). Keine Tabelle, kein Index, keine Rechte werden angelegt oder geändert.
-- Ausführen: ganze Datei im Supabase-SQL-Editor, einmal VOR und einmal NACH events_index_datum_bis_2027-01-01.sql,
-- jeweils wenn kein Scraper-Lauf läuft. Ergebnis (eine Spalte „zeile“) vollständig kopieren und weitergeben.
--
-- Aufbau: Der Editor zeigt nur das Ergebnis der letzten Anweisung, und ein Rollenwechsel gilt nur in einer Transaktion.
-- Deshalb läuft alles in einem DO-Block: Rolle anon, erste Zeile = Kontrollzeile (muss „Rolle: anon · ist_admin: false“
-- lauten, sonst zählt der Lauf nicht), dann die Pläne zeilenweise angehängt, am Ende Rolle zurück und Text in a4.plan.
-- Hinweis: Die Zeitgrenze der Rolle anon (3 s) gilt hier nicht – sie wird beim Anmelden gesetzt, nicht beim
-- Rollenwechsel. Die Ausführungszeiten sind also die echten Laufzeiten ohne Abbruch.
--
-- Teile: (a) Pool-Seite mit festen Daten, offset 0 und offset 2000, EXPLAIN (ANALYZE, BUFFERS);
--        (b) derselbe Pool als vorbereitete Anweisung wie PostgREST, EXPLAIN (GENERIC_PLAN):
--            $1 heute, $2 Obergrenze, $3 limit, $4 offset;
--        (c) kommendeJeOrt (web/lib/spielstaetten-daten.ts), EXPLAIN (ANALYZE, BUFFERS).
-- Abnahme (Plan Abschnitt 11): (a) und (b) nutzen events_datum_bis_idx (BitmapOr); in (a) gelesene Zeilen höchstens
-- „kommend ohne Obergrenze“ + 10 % (Stand 01.01.2027: ≈ 5.700, vorher 10.373). (c): kein Scan über die Vergangenheit,
-- gleiche Grenze, Ausführung < 300 ms (Indexname egal).

DO $pruefung$
DECLARE
  -- „heute“ wie die Website (heuteBerlin), Obergrenze wie TAGE_VORAUS = 60 in web/lib/daten.ts
  heute   date := (now() AT TIME ZONE 'Europe/Berlin')::date;
  bis     date := (now() AT TIME ZONE 'Europe/Berlin')::date + 60;
  -- Spalten wie SPALTEN_VARIANTEN[0] in web/lib/daten.ts; Reihe als Join (PostgREST bettet sie per LATERAL ein –
  -- laut Cursor-Nachprüfung ändert das den Zugriffsweg auf events nicht)
  spalten text := 'e.id, e.titel, e.datum, e.datum_bis, e.uhrzeit, e.ort, e.adresse, e.kategorie, e.beschreibung, '
               || 'e.preis, e.quelle_name, e.quelle_url, e.bild_url, e.stadtteil, e.slug, e.erstellt_am, '
               || 'e.tipp_des_tages, e.highlight_der_woche, e.top_event_des_monats, e.ort_id, e.abgesagt, '
               || 'e.unterkategorie, e.highlight_gesetzt_am, e.top_gesetzt_am, e.nicht_empfehlen, e.ticket_url, '
               || 'e.uhrzeit_hinweis, e.inhalt_geaendert_am, e.bild_fokus, e.ende_offen, e.ausblick_highlight, '
               || 'e.bekanntheit, e.quellen, e.ganztaegig, r.slug AS reihe_slug, r.titel AS reihe_titel';
  von_teil text := ' FROM public.events e LEFT JOIN public.reihen r ON r.id = e.reihe_id ';
  zeile   text;
  ausgabe text;
BEGIN
  -- Rolle der Website; true = nur bis zum Ende dieser Transaktion
  PERFORM set_config('role', 'anon', true);
  ausgabe := 'Rolle: ' || current_user || ' · ist_admin: ' || coalesce(public.ist_admin()::text, 'null')
          || ' · heute ' || heute || ' · bis ' || bis;

  ausgabe := ausgabe || E'\n' || '── (a) Pool-Seite, offset 0';
  FOR zeile IN EXECUTE 'EXPLAIN (ANALYZE, BUFFERS) SELECT ' || spalten || von_teil
      || format('WHERE e.abgelehnt = false AND (e.datum >= %L::date OR e.datum_bis >= %L::date) AND e.datum <= %L::date ',
                heute, heute, bis)
      || 'ORDER BY e.datum, e.id LIMIT 1000 OFFSET 0'
  LOOP
    ausgabe := ausgabe || E'\n' || zeile;
  END LOOP;

  ausgabe := ausgabe || E'\n' || '── (a) Pool-Seite, offset 2000';
  FOR zeile IN EXECUTE 'EXPLAIN (ANALYZE, BUFFERS) SELECT ' || spalten || von_teil
      || format('WHERE e.abgelehnt = false AND (e.datum >= %L::date OR e.datum_bis >= %L::date) AND e.datum <= %L::date ',
                heute, heute, bis)
      || 'ORDER BY e.datum, e.id LIMIT 1000 OFFSET 2000'
  LOOP
    ausgabe := ausgabe || E'\n' || zeile;
  END LOOP;

  ausgabe := ausgabe || E'\n' || '── (b) Pool als vorbereitete Anweisung (generischer Plan)';
  FOR zeile IN EXECUTE 'EXPLAIN (GENERIC_PLAN) SELECT ' || spalten || von_teil
      || 'WHERE e.abgelehnt = false AND (e.datum >= $1::date OR e.datum_bis >= $1::date) AND e.datum <= $2::date '
      || 'ORDER BY e.datum, e.id LIMIT $3::bigint OFFSET $4::bigint'
  LOOP
    ausgabe := ausgabe || E'\n' || zeile;
  END LOOP;

  ausgabe := ausgabe || E'\n' || '── (c) kommendeJeOrt, erste Seite';
  FOR zeile IN EXECUTE 'EXPLAIN (ANALYZE, BUFFERS) SELECT e.ort_id FROM public.events e '
      || format('WHERE e.abgelehnt = false AND e.ort_id IS NOT NULL AND (e.datum >= %L::date OR e.datum_bis >= %L::date) ',
                heute, heute)
      || 'ORDER BY e.id LIMIT 1000'
  LOOP
    ausgabe := ausgabe || E'\n' || zeile;
  END LOOP;

  -- Rolle zurück, dann den Text für die letzte Anweisung ablegen (false = für die Verbindung, nicht nur die Transaktion)
  EXECUTE 'RESET ROLE';
  PERFORM set_config('a4.plan', ausgabe, false);
END
$pruefung$;

-- Ausgabe: erste Zeile = Kontrollzeile, danach die Pläne in Reihenfolge
SELECT t.zeile
FROM unnest(string_to_array(current_setting('a4.plan'), E'\n')) WITH ORDINALITY AS t(zeile, nr)
ORDER BY t.nr;
