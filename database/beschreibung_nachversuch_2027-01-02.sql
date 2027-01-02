-- beschreibung_nachversuch_2027-01-02.sql – DiesDasDüsseldorf
-- Plan docs/plan-beschreibungen-2027-01-01.md, Schritt 3 (E3, einmalige Rücksetzung):
--   Seit Schritt 1 (live 02.01.2027) liest die Pipeline Seiten, die vorher scheiterten (robots nach der Google-Regel,
--   Namensausnahme, Termin-Pfade). Termine, die in den letzten 30 Tagen gesucht wurden und dabei keinen Text bekamen,
--   öffnet der Nachversuch (E3) erst nach 30 Tagen wieder. Diese SQL setzt für sie beschreibung_gesucht_am einmalig
--   zurück, damit der nächste Scraper-Lauf sie gleich neu versucht.
--
-- Betroffen sind nur Termine, die
--   sichtbar sind (abgelehnt = false) und noch laufen (datum ≥ heute ODER datum_bis ≥ heute, heute in Europe/Berlin),
--   schon gesucht wurden (beschreibung_gesucht_am gesetzt), keinen Quellentext haben (beschreibung_quelle IS NULL),
--   keinen Redaktionstext haben ('beschreibung' nicht in redaktion_felder) und
--   keinen oder einen kurzen Text haben (< 200 Zeichen ohne Leerraum am Rand, wie KURZ in pipeline/beschreibung_quellen.py).
-- Geändert wird nur beschreibung_gesucht_am (→ NULL). Texte bleiben unverändert.
--
-- Stand 02.01.2027 (lesend gezählt): ≈ 1.000 Termine, davon ≈ 780 in den letzten 30 Tagen gesucht, ≈ 750 ganz ohne Text.
-- Reihenfolge: erst nach dem Deploy von Schritt 3 ausführen, vor dem nächsten Scraper-Lauf.
--
-- Im Supabase-SQL-Editor ausführen (Projekt dqckcszxoyaxiwwcgxxk). Wiederholbar: ein zweiter Lauf findet nur Termine,
-- die seither erneut ohne Erfolg gesucht wurden, und setzt auch diese zurück (unschädlich, kostet einen Nachversuch).
-- Teil 1 nur ansehen (ändert nichts), dann Teil 2 ausführen, am Ende der Kontrollblock.


-- ══ Teil 1: Ansehen (ändert nichts) ══════════════════════════════════════════
-- Erwartet: fremd_mit_doppelstern = 0, zurueckzusetzen ≈ 1.000. „**“ tragen seit Schritt 2 (live 02.01.2027) nur eigene
-- Texte (beschreibung_quelle gesetzt oder Redaktionstext); Scraper- und Meldetexte verlieren sie beim Speichern (Plan E9).
WITH grenzen AS (
    SELECT (now() AT TIME ZONE 'Europe/Berlin')::date AS heute
), kandidaten AS (
    SELECT e.*
    FROM public.events e, grenzen g
    WHERE e.abgelehnt = false
      AND (e.datum >= g.heute OR e.datum_bis >= g.heute)
      AND e.beschreibung_gesucht_am IS NOT NULL
      AND e.beschreibung_quelle IS NULL
      AND NOT ('beschreibung' = ANY (e.redaktion_felder))
      AND length(btrim(coalesce(e.beschreibung, ''), E' \t\r\n')) < 200
)
SELECT
    (SELECT count(*) FROM kandidaten)                                                           AS zurueckzusetzen,
    (SELECT count(*) FROM kandidaten WHERE coalesce(btrim(beschreibung), '') = '')              AS davon_ohne_text,
    (SELECT count(*) FROM kandidaten k, grenzen g
      WHERE k.beschreibung_gesucht_am >= (g.heute - 29))                                        AS davon_juenger_30_tage,
    (SELECT count(*) FROM kandidaten
      WHERE quelle_name ILIKE '%rausgegangen%' OR quelle_url ILIKE '%rausgegangen.de%')         AS davon_rausgegangen,
    (SELECT count(*) FROM public.events e, grenzen g
      WHERE (e.datum >= g.heute OR e.datum_bis >= g.heute) AND e.beschreibung LIKE '%**%'
        AND e.beschreibung_quelle IS NULL AND NOT ('beschreibung' = ANY (e.redaktion_felder))) AS fremd_mit_doppelstern;


-- ══ Teil 2: Ausführen ═════════════════════════════════════════════════════════

UPDATE public.events e
SET beschreibung_gesucht_am = NULL
WHERE e.abgelehnt = false
  AND (e.datum >= (now() AT TIME ZONE 'Europe/Berlin')::date
       OR e.datum_bis >= (now() AT TIME ZONE 'Europe/Berlin')::date)
  AND e.beschreibung_gesucht_am IS NOT NULL
  AND e.beschreibung_quelle IS NULL
  AND NOT ('beschreibung' = ANY (e.redaktion_felder))
  AND length(btrim(coalesce(e.beschreibung, ''), E' \t\r\n')) < 200;


-- ══ Kontrolle (erwartet: 3 Zeilen „ok“) ═══════════════════════════════════════
WITH grenzen AS (
    SELECT (now() AT TIME ZONE 'Europe/Berlin')::date AS heute
)
SELECT 'Keine gesuchten, laufenden Termine ohne Quelle mit kurzem Text mehr' AS pruefung,
       CASE WHEN NOT EXISTS (
           SELECT 1 FROM public.events e, grenzen g
           WHERE e.abgelehnt = false
             AND (e.datum >= g.heute OR e.datum_bis >= g.heute)
             AND e.beschreibung_gesucht_am IS NOT NULL
             AND e.beschreibung_quelle IS NULL
             AND NOT ('beschreibung' = ANY (e.redaktion_felder))
             AND length(btrim(coalesce(e.beschreibung, ''), E' \t\r\n')) < 200
       ) THEN 'ok' ELSE 'FEHLER' END AS ergebnis
UNION ALL
SELECT 'Spalte events.beschreibung_vorjahr vorhanden (liest der Nachversuch, Schritt 0)',
       CASE WHEN EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'beschreibung_vorjahr'
       ) THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Kein fremder Text mit „**“ (Plan E9: nur eigene Texte tragen Fettschrift)',
       CASE WHEN NOT EXISTS (
           SELECT 1 FROM public.events e, grenzen g
           WHERE (e.datum >= g.heute OR e.datum_bis >= g.heute) AND e.beschreibung LIKE '%**%'
             AND e.beschreibung_quelle IS NULL AND NOT ('beschreibung' = ANY (e.redaktion_felder))
       ) THEN 'ok' ELSE 'FEHLER' END;
