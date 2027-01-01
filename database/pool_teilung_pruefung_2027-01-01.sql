-- pool_teilung_pruefung_2027-01-01.sql – DiesDasDüsseldorf
-- Prüfskript zu Etappe A4 Stufe 2 (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, Abschnitt 12, E35): zeigt die
-- Abfragepläne der geteilten Pool-Abfrage (Teil L „laufend“, Teil K „kommend“) und der geteilten Zählung
-- kommendeJeOrt (L′, K′) so, wie die Website sie bekäme – als Rolle anon, mit RLS („Events lesen“), Sortierung
-- datum, id, limit/offset. Läuft VOR dem Bau: Die Website nutzt diese Abfragen noch nicht.
-- Projekt dqckcszxoyaxiwwcgxxk (nicht Ein.Blick).
--
-- NUR LESEN: nur SELECT count(*) und EXPLAIN (ANALYZE führt die SELECTs aus, ändert aber nichts) und eine Einstellung
-- der Verbindung (a4.teilung, verfällt mit der Sitzung). Keine Tabelle, kein Index, keine Rechte werden angelegt.
-- Ausführen: ganze Datei im Supabase-SQL-Editor, wenn kein Scraper-Lauf läuft. Ergebnis (Spalte „zeile“) vollständig
-- kopieren und weitergeben.
--
-- Aufbau wie database/events_index_pruefung_2027-01-01.sql: DO-Block, Rolle anon nur für diese Transaktion, erste
-- Zeile = Kontrollzeile (muss mit „Rolle: anon · ist_admin: false“ beginnen, sonst zählt der Lauf nicht) mit den
-- Zählungen Z_L, Z_bis, Z_K, Z_ab (als anon gezählt), dann die Pläne, am Ende Rolle zurück und Text in a4.teilung.
-- Jede feste Abfrage läuft zweimal; vom ersten Lauf steht nur die Ausführungszeit da, gewertet wird der zweite (AG5).
-- Die Zeitgrenze der Rolle anon (3 s) gilt hier nicht (sie wird beim Anmelden gesetzt, nicht beim Rollenwechsel).
--
-- Annäherung an PostgREST (Plan E35, AH4): ein $n je Datumswert, abgelehnt = false und ort_id IS NOT NULL als Text,
-- limit/offset als Parameter – wie im Prüfskript von Stufe 1.
--
-- Abnahme (Plan Abschnitt 12), kurz: kein Plan liest Zeilen mit datum < heute außerhalb von Z_bis (kein Seq Scan,
-- kein idx_events_datum ohne untere Grenze, kein events_pkey mit Filter). L/L′ über events_datum_bis_idx, gelesen
-- ≤ Z_bis* + 10 %; K mit beiden Grenzen im Index Cond/Recheck Cond, gelesen ≤ Z_K* + 10 %; K′ mit unterer Grenze,
-- gelesen ≤ Z_ab* + 10 %. Gelesen = ausgegebene Zeilen + Rows Removed by Filter + Rows Removed by Index Recheck am
-- Zugriffsknoten auf events. Die Sternzahlen zählen die abgelehnten mit (als Eigentümer vor dem Rollenwechsel), weil
-- ein Index sie liest und erst der Filter sie verwirft (Plan E36). Zeilengrenzen für den zweiten festen Lauf und den
-- Echt-Test (e); die generischen Pläne (c)/(d) nur zur Info.
--
-- (e) Echt-Test (Plan E36): als anon je PREPARE für L, L′ und K (ein Parameter je Filterwert wie PostgREST), sechsmal
-- EXECUTE, dann EXPLAIN (ANALYZE, BUFFERS) EXECUTE – der Plan, den eine wiederholt genutzte Verbindung bei
-- plan_cache_mode = auto wirklich ausführt. Stehen $n im Plan, ist es der generische Plan, stehen Daten darin, der
-- feste. Zur Info dasselbe für die heutige ODER-Abfrage der Website. Die Anweisungen werden am Ende entfernt.

DO $pruefung$
DECLARE
  -- „heute“ wie die Website (heuteBerlin), Obergrenze wie TAGE_VORAUS = 60 in web/lib/daten.ts (poolGrenzen)
  heute    date := (now() AT TIME ZONE 'Europe/Berlin')::date;
  bis      date := (now() AT TIME ZONE 'Europe/Berlin')::date + 60;
  -- Spalten wie SPALTEN_VARIANTEN[0] in web/lib/daten.ts, Reihe als Join (wie Prüfskript Stufe 1)
  spalten  text := 'e.id, e.titel, e.datum, e.datum_bis, e.uhrzeit, e.ort, e.adresse, e.kategorie, e.beschreibung, '
                || 'e.preis, e.quelle_name, e.quelle_url, e.bild_url, e.stadtteil, e.slug, e.erstellt_am, '
                || 'e.tipp_des_tages, e.highlight_der_woche, e.top_event_des_monats, e.ort_id, e.abgesagt, '
                || 'e.unterkategorie, e.highlight_gesetzt_am, e.top_gesetzt_am, e.nicht_empfehlen, e.ticket_url, '
                || 'e.uhrzeit_hinweis, e.inhalt_geaendert_am, e.bild_fokus, e.ende_offen, e.ausblick_highlight, '
                || 'e.bekanntheit, e.quellen, e.ganztaegig, r.slug AS reihe_slug, r.titel AS reihe_titel';
  pool_von text := ' FROM public.events e LEFT JOIN public.reihen r ON r.id = e.reihe_id ';
  ort_von  text := ' FROM public.events e ';
  titel    text[];
  abfrage  text[];
  fest     boolean[];
  z_l int; z_bis int; z_k int; z_ab int;
  s_bis int; s_k int; s_ab int;      -- dieselben Zählungen einschließlich abgelehnter (als Eigentümer)
  s_rolle  text;                     -- Rolle der Sternzählungen
  s_eigner text;                     -- Eigentümer von public.events
  vn       text;
  vorb     text[];                   -- PREPARE-Texte für (e)
  aufruf   text[];                   -- Parameter für EXECUTE in (e)
  vname    text[];
  vtitel   text[];
  j        int;
  i        int;
  lauf     int;
  zeile    text;
  ausgabe  text;
BEGIN
  -- Zählungen als Eigentümer (ohne RLS, mit abgelehnten) – vor dem Rollenwechsel; Rolle und Eigentümer festhalten (AK2)
  s_rolle := current_user;
  SELECT t.tableowner INTO s_eigner FROM pg_tables t WHERE t.schemaname = 'public' AND t.tablename = 'events';
  SELECT count(*) INTO s_bis FROM public.events e WHERE e.datum_bis >= heute;
  SELECT count(*) INTO s_k   FROM public.events e WHERE e.datum >= heute AND e.datum <= bis;
  SELECT count(*) INTO s_ab  FROM public.events e WHERE e.datum >= heute;

  -- Rolle der Website; true = nur bis zum Ende dieser Transaktion
  PERFORM set_config('role', 'anon', true);

  -- Zählungen als anon (RLS blendet abgelehnte ohnehin aus, der Filter steht wie auf der Website trotzdem da)
  SELECT count(*) INTO z_l   FROM public.events e WHERE e.abgelehnt = false AND e.datum < heute AND e.datum_bis >= heute;
  SELECT count(*) INTO z_bis FROM public.events e WHERE e.abgelehnt = false AND e.datum_bis >= heute;
  SELECT count(*) INTO z_k   FROM public.events e WHERE e.abgelehnt = false AND e.datum >= heute AND e.datum <= bis;
  SELECT count(*) INTO z_ab  FROM public.events e WHERE e.abgelehnt = false AND e.datum >= heute;

  ausgabe := 'Rolle: ' || current_user || ' · ist_admin: ' || coalesce(public.ist_admin()::text, 'null')
          || ' · plan_cache_mode ' || current_setting('plan_cache_mode')
          || ' · heute ' || heute || ' · bis ' || bis
          || ' · Z_L ' || z_l || ' · Z_bis ' || z_bis || ' · Z_K ' || z_k || ' · Z_ab ' || z_ab
          || ' · Sternzählungen als ' || s_rolle || ', Eigentümer events ' || coalesce(s_eigner, '?')
          || CASE WHEN s_rolle = s_eigner THEN ' (ok)' ELSE ' (UNGLEICH – Sternzahlen zählen nicht)' END
          || ' · mit abgelehnten: Z_bis* ' || s_bis || ' · Z_K* ' || s_k || ' · Z_ab* ' || s_ab
          || ' · Grenzen +10 %: Z_bis* ' || floor(s_bis * 1.1) || ' · Z_K* ' || floor(s_k * 1.1)
          || ' · Z_ab* ' || floor(s_ab * 1.1);

  titel := ARRAY[
    '(a) Teil L fest, offset 0',
    '(b) Teil K fest, offset 0',
    '(b) Teil K fest, offset 2000',
    '(c) Teil L generisch',
    '(c) Teil K generisch',
    '(d) L′ fest, offset 0',
    '(d) K′ fest, offset 0',
    '(d) L′ generisch',
    '(d) K′ generisch'
  ];
  abfrage := ARRAY[
    -- (a) L fest
    'SELECT ' || spalten || pool_von
      || format('WHERE e.abgelehnt = false AND e.datum < %L::date AND e.datum_bis >= %L::date ', heute, heute)
      || 'ORDER BY e.datum, e.id LIMIT 1000 OFFSET 0',
    -- (b) K fest, offset 0 und 2000
    'SELECT ' || spalten || pool_von
      || format('WHERE e.abgelehnt = false AND e.datum >= %L::date AND e.datum <= %L::date ', heute, bis)
      || 'ORDER BY e.datum, e.id LIMIT 1000 OFFSET 0',
    'SELECT ' || spalten || pool_von
      || format('WHERE e.abgelehnt = false AND e.datum >= %L::date AND e.datum <= %L::date ', heute, bis)
      || 'ORDER BY e.datum, e.id LIMIT 1000 OFFSET 2000',
    -- (c) generisch: L mit $1 heute, $2 limit, $3 offset; K mit $1 heute, $2 bis, $3 limit, $4 offset
    'SELECT ' || spalten || pool_von
      || 'WHERE e.abgelehnt = false AND e.datum < $1::date AND e.datum_bis >= $1::date '
      || 'ORDER BY e.datum, e.id LIMIT $2::bigint OFFSET $3::bigint',
    'SELECT ' || spalten || pool_von
      || 'WHERE e.abgelehnt = false AND e.datum >= $1::date AND e.datum <= $2::date '
      || 'ORDER BY e.datum, e.id LIMIT $3::bigint OFFSET $4::bigint',
    -- (d) kommendeJeOrt geteilt: L′ und K′ fest
    'SELECT e.ort_id' || ort_von
      || format('WHERE e.abgelehnt = false AND e.ort_id IS NOT NULL AND e.datum < %L::date AND e.datum_bis >= %L::date ',
                heute, heute)
      || 'ORDER BY e.datum, e.id LIMIT 1000 OFFSET 0',
    'SELECT e.ort_id' || ort_von
      || format('WHERE e.abgelehnt = false AND e.ort_id IS NOT NULL AND e.datum >= %L::date ', heute)
      || 'ORDER BY e.datum, e.id LIMIT 1000 OFFSET 0',
    -- (d) L′ und K′ generisch
    'SELECT e.ort_id' || ort_von
      || 'WHERE e.abgelehnt = false AND e.ort_id IS NOT NULL AND e.datum < $1::date AND e.datum_bis >= $1::date '
      || 'ORDER BY e.datum, e.id LIMIT $2::bigint OFFSET $3::bigint',
    'SELECT e.ort_id' || ort_von
      || 'WHERE e.abgelehnt = false AND e.ort_id IS NOT NULL AND e.datum >= $1::date '
      || 'ORDER BY e.datum, e.id LIMIT $2::bigint OFFSET $3::bigint'
  ];
  fest := ARRAY[true, true, true, false, false, true, true, false, false];

  FOR i IN 1 .. array_length(abfrage, 1) LOOP
    ausgabe := ausgabe || E'\n' || '── ' || titel[i];
    IF fest[i] THEN
      -- erster Lauf: nur die Ausführungszeit zur Info
      FOR zeile IN EXECUTE 'EXPLAIN (ANALYZE, BUFFERS) ' || abfrage[i] LOOP
        IF zeile LIKE 'Execution Time:%' THEN
          ausgabe := ausgabe || E'\n' || '(erster Lauf) ' || zeile;
        END IF;
      END LOOP;
      -- zweiter Lauf: ganzer Plan, gewertet
      ausgabe := ausgabe || E'\n' || '(zweiter Lauf, gewertet)';
      FOR zeile IN EXECUTE 'EXPLAIN (ANALYZE, BUFFERS) ' || abfrage[i] LOOP
        ausgabe := ausgabe || E'\n' || zeile;
      END LOOP;
    ELSE
      FOR zeile IN EXECUTE 'EXPLAIN (GENERIC_PLAN) ' || abfrage[i] LOOP
        ausgabe := ausgabe || E'\n' || zeile;
      END LOOP;
    END IF;
  END LOOP;

  -- (e) Echt-Test mit vorbereiteter Anweisung (als anon)
  vname  := ARRAY['a4_pruef_l', 'a4_pruef_lo', 'a4_pruef_k', 'a4_pruef_alt'];
  vtitel := ARRAY['(e) Echt-Test Teil L', '(e) Echt-Test L′', '(e) Echt-Test Teil K, offset 0',
                  '(e) zur Info: heutige ODER-Abfrage der Website, offset 0'];
  vorb := ARRAY[
    'PREPARE a4_pruef_l(date, date, bigint, bigint) AS SELECT ' || spalten || pool_von
      || 'WHERE e.abgelehnt = false AND e.datum < $1 AND e.datum_bis >= $2 '
      || 'ORDER BY e.datum, e.id LIMIT $3 OFFSET $4',
    'PREPARE a4_pruef_lo(date, date, bigint, bigint) AS SELECT e.ort_id' || ort_von
      || 'WHERE e.abgelehnt = false AND e.ort_id IS NOT NULL AND e.datum < $1 AND e.datum_bis >= $2 '
      || 'ORDER BY e.datum, e.id LIMIT $3 OFFSET $4',
    'PREPARE a4_pruef_k(date, date, bigint, bigint) AS SELECT ' || spalten || pool_von
      || 'WHERE e.abgelehnt = false AND e.datum >= $1 AND e.datum <= $2 '
      || 'ORDER BY e.datum, e.id LIMIT $3 OFFSET $4',
    'PREPARE a4_pruef_alt(date, date, date, bigint, bigint) AS SELECT ' || spalten || pool_von
      || 'WHERE e.abgelehnt = false AND (e.datum >= $1 OR e.datum_bis >= $2) AND e.datum <= $3 '
      || 'ORDER BY e.datum, e.id LIMIT $4 OFFSET $5'
  ];
  aufruf := ARRAY[
    format('(%L, %L, 1000, 0)', heute, heute),
    format('(%L, %L, 1000, 0)', heute, heute),
    format('(%L, %L, 1000, 0)', heute, bis),
    format('(%L, %L, %L, 1000, 0)', heute, heute, bis)
  ];
  FOR j IN 1 .. array_length(vname, 1) LOOP
    vn := vname[j];
    -- gleichnamige Anweisung aus einem früheren Lauf dieser Verbindung entfernen
    IF EXISTS (SELECT 1 FROM pg_prepared_statements p WHERE p.name = vname[j]) THEN
      EXECUTE 'DEALLOCATE ' || vn;
    END IF;
    EXECUTE vorb[j];
    FOR lauf IN 1 .. 6 LOOP
      EXECUTE 'EXECUTE ' || vn || aufruf[j];
    END LOOP;
    ausgabe := ausgabe || E'\n' || '── ' || vtitel[j] || ' (7. Ausführung; $n im Plan = generischer Plan)';
    FOR zeile IN EXECUTE 'EXPLAIN (ANALYZE, BUFFERS) EXECUTE ' || vn || aufruf[j] LOOP
      ausgabe := ausgabe || E'\n' || zeile;
    END LOOP;
    EXECUTE 'DEALLOCATE ' || vn;
  END LOOP;

  -- Rolle zurück, dann den Text für die letzte Anweisung ablegen (false = für die Verbindung)
  EXECUTE 'RESET ROLE';
  PERFORM set_config('a4.teilung', ausgabe, false);
END
$pruefung$;

-- Ausgabe: erste Zeile = Kontrollzeile, danach die Pläne in Reihenfolge
SELECT t.zeile
FROM unnest(string_to_array(current_setting('a4.teilung'), E'\n')) WITH ORDINALITY AS t(zeile, nr)
ORDER BY t.nr;
