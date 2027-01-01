-- unsichtbare_zeichen_2026-12-29.sql – DiesDasDüsseldorf
-- Plan Search-Console-Befunde 2026-12-29, Schritt 1 (Befund 3): U+00AD (weicher Trennstrich), U+200B (Nullbreite-
-- Leerzeichen) und U+FEFF aus events.titel, events.beschreibung und events.abgleich_titel entfernen. Slugs bleiben, die
-- Adressen ändern sich nicht. abgleich_titel ist der Titel der Quelle bei einer Redaktionsänderung; der Scraper vergleicht
-- ihn in Schritt 0 mit dem bereinigten Titel (Cursor-Prüfung der Umsetzung, Befund 1).
--
-- REIHENFOLGE (verbindlich): erst NACH dem Deploy des Scraper-Codes ausführen (sonst schreibt der nächste Lauf die
-- Zeichen wieder), danach den Dubletten-Nachlauf: python -m pipeline.dubletten_sql
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle.
-- Wiederholbar: ein zweiter Lauf findet nichts mehr. Ohne temporäre Tabelle (jede Anweisung trägt ihr WITH selbst).
-- Wächter Titel: Ergäbe der bereinigte Titel eine schon vorhandene Zeile (Titel + Datum + Ort + Uhrzeit, Unique-Schlüssel
-- events_titel_datum_ort_uhrzeit_key), bleibt die Zeile unverändert und erscheint in Teil 1 und in der Kontrolle als
-- „Kollision“ – dann ist sie eine Dublette, die der Nachlauf bzw. der Admin zusammenführt. Stand 29.12. (anon, nur
-- sichtbare Zeilen): 106 Titel (97 Schauspielhaus, 9 Rausgegangen), 4 Beschreibungen, keine Kollision.
-- Website: Eventseiten lesen ihre Daten nach höchstens 10 Minuten neu (Plan Crawl-Geschwindigkeit E4).
-- Rückweg: keiner nötig – es werden nur unsichtbare Zeichen entfernt.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
WITH roh AS (
  SELECT e.id, e.titel, e.datum, e.ort, e.uhrzeit, e.abgelehnt, e.quelle_name,
         btrim(regexp_replace(translate(e.titel, U&'\00AD\200B\FEFF', ''), ' {2,}', ' ', 'g')) AS neu
  FROM public.events e
  WHERE translate(e.titel, U&'\00AD\200B\FEFF', '') <> e.titel
)
SELECT r.quelle_name, r.abgelehnt AS ausgeblendet,
       count(*) AS titel_mit_zeichen,
       count(*) FILTER (WHERE r.datum >= current_date) AS davon_kommend,
       count(*) FILTER (WHERE EXISTS (
         SELECT 1 FROM public.events o
         WHERE o.id <> r.id AND o.titel = r.neu AND o.datum = r.datum
           AND o.ort IS NOT DISTINCT FROM r.ort AND o.uhrzeit IS NOT DISTINCT FROM r.uhrzeit)) AS kollision
FROM roh r
GROUP BY 1, 2
UNION ALL
SELECT 'Beschreibungen', null,
       count(*), count(*) FILTER (WHERE e.datum >= current_date OR e.datum_bis >= current_date), 0
FROM public.events e
WHERE translate(e.beschreibung, U&'\00AD\200B\FEFF', '') <> e.beschreibung
UNION ALL
SELECT 'Abgleich-Titel (Redaktion)', null,
       count(*), count(*) FILTER (WHERE e.datum >= current_date OR e.datum_bis >= current_date), 0
FROM public.events e
WHERE translate(e.abgleich_titel, U&'\00AD\200B\FEFF', '') <> e.abgleich_titel
ORDER BY 1, 2;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
BEGIN;

-- Titel: je Ziel-Schlüssel nur eine Zeile (zwei Schreibweisen desselben Titels am selben Termin) und nur ohne Kollision
WITH roh AS (
  SELECT e.id, e.datum, e.ort, e.uhrzeit,
         btrim(regexp_replace(translate(e.titel, U&'\00AD\200B\FEFF', ''), ' {2,}', ' ', 'g')) AS neu,
         row_number() OVER (
           PARTITION BY btrim(regexp_replace(translate(e.titel, U&'\00AD\200B\FEFF', ''), ' {2,}', ' ', 'g')),
                        e.datum, e.ort, e.uhrzeit
           ORDER BY e.abgelehnt, e.erstellt_am, e.id) AS nr
  FROM public.events e
  WHERE translate(e.titel, U&'\00AD\200B\FEFF', '') <> e.titel
)
UPDATE public.events e SET titel = r.neu
FROM roh r
WHERE e.id = r.id AND r.nr = 1 AND r.neu <> ''
  AND NOT EXISTS (
    SELECT 1 FROM public.events o
    WHERE o.id <> e.id AND o.titel = r.neu AND o.datum = e.datum
      AND o.ort IS NOT DISTINCT FROM e.ort AND o.uhrzeit IS NOT DISTINCT FROM e.uhrzeit);

-- Beschreibung: nur die Zeichen, Absätze und Leerzeichen bleiben
UPDATE public.events SET beschreibung = translate(beschreibung, U&'\00AD\200B\FEFF', '')
WHERE translate(beschreibung, U&'\00AD\200B\FEFF', '') <> beschreibung;

-- Abgleich-Titel wie der Titel (ohne Unique-Schlüssel, also ohne Kollisionswächter)
UPDATE public.events
SET abgleich_titel = btrim(regexp_replace(translate(abgleich_titel, U&'\00AD\200B\FEFF', ''), ' {2,}', ' ', 'g'))
WHERE translate(abgleich_titel, U&'\00AD\200B\FEFF', '') <> abgleich_titel;

COMMIT;

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT 'Kommende sichtbare Titel ohne Zeichen' AS pruefung,
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' noch mit Zeichen (Kollision?) – Teil 1 ansehen' END AS ergebnis
FROM public.events
WHERE abgelehnt = false AND (datum >= current_date OR datum_bis >= current_date)
  AND translate(titel, U&'\00AD\200B\FEFF', '') <> titel
UNION ALL
SELECT 'Kommende sichtbare Beschreibungen ohne Zeichen',
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' noch mit Zeichen – bitte ansehen' END
FROM public.events
WHERE abgelehnt = false AND (datum >= current_date OR datum_bis >= current_date)
  AND translate(beschreibung, U&'\00AD\200B\FEFF', '') <> beschreibung
UNION ALL
SELECT 'Alle Zeilen ohne Zeichen (auch vergangene/ausgeblendete)',
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' übrig (Kollisionen bleiben stehen) – Teil 1 ansehen' END
FROM public.events
WHERE translate(titel, U&'\00AD\200B\FEFF', '') <> titel
   OR translate(beschreibung, U&'\00AD\200B\FEFF', '') <> beschreibung
UNION ALL
SELECT 'Abgleich-Titel ohne Zeichen',
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' noch mit Zeichen – bitte ansehen' END
FROM public.events
WHERE translate(abgleich_titel, U&'\00AD\200B\FEFF', '') <> abgleich_titel;
