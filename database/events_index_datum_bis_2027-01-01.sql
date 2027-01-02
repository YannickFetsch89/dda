-- events_index_datum_bis_2027-01-01.sql – DiesDasDüsseldorf
-- Etappe A4, Stufe 1 (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, Abschnitt 11, E27): Index auf
-- events.datum_bis, damit die Pool-Abfrage der Website „datum >= heute ODER datum_bis >= heute“ über zwei Indizes
-- (BitmapOr mit idx_events_datum) lesen kann, statt jedes Mal die ganze Vergangenheit (01.01.2027: 10.373 Zeilen
-- gelesen, 9.370 verworfen, 1,64 s für die erste Seite). Projekt dqckcszxoyaxiwwcgxxk (nicht Ein.Blick).
--
-- Vorher (Schritt 0, 01.01.2027): kein Index auf datum_bis vorhanden (pg_indexes), kommend ohne Obergrenze 5.163.
-- Reihenfolge: 1. events_index_pruefung_2027-01-01.sql ausführen (Stand vorher), 2. diese Datei, 3. Prüfskript erneut.
-- Ausführen, wenn KEIN Scraper-Lauf und keine andere schreibende SQL-Arbeit auf events läuft: Der Aufbau sperrt
-- Schreiben auf events (geschätzt unter einer Sekunde bei 35 MB, nicht gemessen), Lesen nicht. Ohne CONCURRENTLY,
-- weil der Editor diese Datei aus mehreren Anweisungen in einem Block ausführt.
-- Wartet die Sperre länger als 5 s auf einen offenen Schreiber, bricht die Datei ab (lock_timeout) – dann später
-- erneut ausführen. Wiederholbar (IF NOT EXISTS). Am Website-Code ändert sich nichts.
--
-- Bricht die Datei am lock_timeout ab, bleibt die Einstellung auf dieser Verbindung stehen: dann einmal
-- RESET lock_timeout; ausführen (oder einen neuen Editor-Tab nehmen), bevor anderes SQL läuft (Cursor AF2).
--
-- Prüfabfrage (Plan Schritt 1/2, Cursor AF1): die Pläne vorher/nachher liefert die eigene Datei
-- database/events_index_pruefung_2027-01-01.sql. Kurzform nur für den Pool-Plan als Eigentümer (ohne RLS):
--   EXPLAIN (ANALYZE, BUFFERS) SELECT e.id FROM public.events e
--   WHERE e.abgelehnt = false AND (e.datum >= CURRENT_DATE OR e.datum_bis >= CURRENT_DATE)
--     AND e.datum <= CURRENT_DATE + 60 ORDER BY e.datum, e.id LIMIT 1000;
--
-- Rückweg (E29): DROP INDEX IF EXISTS public.events_datum_bis_idx;

SET lock_timeout = '5s';

CREATE INDEX IF NOT EXISTS events_datum_bis_idx
  ON public.events (datum_bis)
  WHERE datum_bis IS NOT NULL;

RESET lock_timeout;

-- Statistik neu, damit der Planer den Index gleich richtig bewertet
ANALYZE public.events;

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT 'Index events_datum_bis_idx vorhanden und gültig' AS pruefung,
       CASE WHEN EXISTS (
         SELECT 1
         FROM pg_index i
         JOIN pg_class c ON c.oid = i.indexrelid
         JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public' AND c.relname = 'events_datum_bis_idx' AND i.indisvalid AND i.indisready
       ) THEN 'ok' ELSE 'fehlt oder ungültig – Datei erneut ausführen (kein Scraper-Lauf)' END AS ergebnis
UNION ALL
SELECT 'Genau ein Index auf datum_bis',
       CASE WHEN count(*) = 1 THEN 'ok' ELSE count(*) || ' Indizes auf datum_bis – Liste in pg_indexes ansehen' END
FROM pg_indexes
WHERE schemaname = 'public' AND tablename = 'events' AND indexdef ILIKE '%(datum_bis)%'
UNION ALL
SELECT 'Index idx_events_datum weiter vorhanden (zweiter Zweig des BitmapOr)',
       CASE WHEN count(*) = 1 THEN 'ok' ELSE 'fehlt – nicht weitermachen, Plan Abschnitt 11 ansehen' END
FROM pg_indexes
WHERE schemaname = 'public' AND tablename = 'events' AND indexname = 'idx_events_datum'
UNION ALL
-- Zur Info: Die Statistikansicht kann ein ANALYZE aus demselben Lauf erst nach dessen Ende zeigen, daher kein ok/Fehler
SELECT 'Letztes ANALYZE von events (zur Info)',
       coalesce(to_char(greatest(last_analyze, last_autoanalyze) AT TIME ZONE 'Europe/Berlin', 'DD.MM.YYYY HH24:MI'), '–')
FROM pg_stat_user_tables
WHERE schemaname = 'public' AND relname = 'events'
UNION ALL
SELECT 'Größe des neuen Index (zur Info)',
       coalesce(pg_size_pretty(pg_relation_size(to_regclass('public.events_datum_bis_idx'))), '– (Index fehlt)');
