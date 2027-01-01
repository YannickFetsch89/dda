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
-- ≤ Z_bis + 10 %; K mit beiden Grenzen im Index Cond/Recheck Cond, gelesen ≤ Z_K + 10 %; K′ mit unterer Grenze,
-- gelesen ≤ Z_ab + 10 %. Gelesen = ausgegebene Zeilen + Rows Removed by Filter + Rows Removed by Index Recheck am
-- Zugriffsknoten auf events. Zeilengrenzen nur im zweiten festen Lauf; generische Pläne nur Zugriffsweg und Grenzen.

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
  i        int;
  lauf     int;
  zeile    text;
  ausgabe  text;
BEGIN
  -- Rolle der Website; true = nur bis zum Ende dieser Transaktion
  PERFORM set_config('role', 'anon', true);

  -- Zählungen als anon (RLS blendet abgelehnte ohnehin aus, der Filter steht wie auf der Website trotzdem da)
  SELECT count(*) INTO z_l   FROM public.events e WHERE e.abgelehnt = false AND e.datum < heute AND e.datum_bis >= heute;
  SELECT count(*) INTO z_bis FROM public.events e WHERE e.abgelehnt = false AND e.datum_bis >= heute;
  SELECT count(*) INTO z_k   FROM public.events e WHERE e.abgelehnt = false AND e.datum >= heute AND e.datum <= bis;
  SELECT count(*) INTO z_ab  FROM public.events e WHERE e.abgelehnt = false AND e.datum >= heute;

  ausgabe := 'Rolle: ' || current_user || ' · ist_admin: ' || coalesce(public.ist_admin()::text, 'null')
          || ' · heute ' || heute || ' · bis ' || bis
          || ' · Z_L ' || z_l || ' · Z_bis ' || z_bis || ' · Z_K ' || z_k || ' · Z_ab ' || z_ab
          || ' · Grenzen +10 %: Z_bis ' || floor(z_bis * 1.1) || ' · Z_K ' || floor(z_k * 1.1)
          || ' · Z_ab ' || floor(z_ab * 1.1);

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

  -- Rolle zurück, dann den Text für die letzte Anweisung ablegen (false = für die Verbindung)
  EXECUTE 'RESET ROLE';
  PERFORM set_config('a4.teilung', ausgabe, false);
END
$pruefung$;

-- Ausgabe: erste Zeile = Kontrollzeile, danach die Pläne in Reihenfolge
SELECT t.zeile
FROM unnest(string_to_array(current_setting('a4.teilung'), E'\n')) WITH ORDINALITY AS t(zeile, nr)
ORDER BY t.nr;
