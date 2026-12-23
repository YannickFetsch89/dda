-- Plan Scraper-Nachlauf (docs/plan-scraper-nachlauf-2026-12-22.md), Schritt 2 / E4: Tonhalle-Reihen.
-- Wiederholbar. Projekt dqckcszxoyaxiwwcgxxk (DDA), nicht Ein.Blick.
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen – das Ergebnis bitte aufheben (alte Werte,
-- einziger Rückweg) –, danach Teil 2, danach die Kontrolle (der Editor zeigt nur das Ergebnis der letzten Anweisung).
--
-- Hintergrund: scraper/tier2/tonhalle.py gab seit 24.02.2026 jedem Termin einer Reihe („15.01. – 18.01.“) das letzte
-- Datum als datum_bis. „Brahms“ stand so als Laufzeit 15.–18.01. und 18.–18.01. da und lief scheinbar auch am 16. und
-- 17. (20 Reihen am 22.12.). Seit dem Fix ist jeder Termin ein Einzeltermin; der Scraper ändert gespeicherte Zeilen
-- aber nicht zurück. Diese Datei setzt datum_bis der Tonhalle-Zeilen auf NULL – außer die Redaktion hat datum_bis
-- selbst gesetzt (redaktion_felder).
-- Erst NACH dem Deploy des Fixes ausführen (sonst ist es bis zum nächsten Lauf egal, schadet aber nicht).
-- Rückweg: datum_bis aus dem Ergebnis von Teil 1 zurückschreiben.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
SELECT e.id, e.titel, e.datum, e.datum_bis, e.ende_offen, e.abgelehnt, e.slug
FROM public.events e
WHERE e.quelle_name = 'Tonhalle Düsseldorf' AND e.datum_bis IS NOT NULL
  AND NOT ('datum_bis' = ANY (COALESCE(e.redaktion_felder, '{}')))
ORDER BY e.titel, e.datum;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
UPDATE public.events e SET datum_bis = NULL, ende_offen = false
WHERE e.quelle_name = 'Tonhalle Düsseldorf' AND e.datum_bis IS NOT NULL
  AND NOT ('datum_bis' = ANY (COALESCE(e.redaktion_felder, '{}')));

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT 'Tonhalle ohne Reihen-Laufzeit' AS pruefung,
       CASE WHEN count(*) = 0 THEN 'ok'
            ELSE count(*) || ' Zeilen mit datum_bis – Teil 2 erneut ausführen (oder von der Redaktion gesetzt?)' END AS ergebnis
FROM public.events e
WHERE e.quelle_name = 'Tonhalle Düsseldorf' AND e.datum_bis IS NOT NULL
  AND NOT ('datum_bis' = ANY (COALESCE(e.redaktion_felder, '{}')))
UNION ALL
SELECT 'Brahms 15. und 18.01. als Einzeltermine',
       CASE WHEN count(*) = 2 THEN 'ok' ELSE count(*) || ' Zeilen – bitte ansehen' END
FROM public.events e
WHERE e.quelle_name = 'Tonhalle Düsseldorf' AND e.titel = 'Brahms' AND e.abgelehnt = false
  AND e.datum IN ('2027-01-15', '2027-01-18') AND e.datum_bis IS NULL;
