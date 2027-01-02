-- Atlantis-Termine vor dem Scraper-Lauf schützen (Plan docs/plan-serien-rausgegangen-2027-01-02.md, Befund 1 der
-- Cursor-Prüfung, Sofortmaßnahme F0b). Im Supabase-SQL-Editor ausführen (Projekt dqckcszxoyaxiwwcgxxk), vor dem Lauf
-- am 03.01.2027 um 05:00 UTC. Wiederholbar: ein zweiter Lauf ändert nichts mehr.
--
-- Warum:
--   1. Die 22 von Hand angelegten Eventim-Zeilen haben beschreibung NULL. Die Kategorisierung (pipeline/categorizer.py)
--      wählt status = 'neu' und beschreibung IS NULL und könnte die Kategorie family ändern. Mit '' überspringt sie die
--      Zeilen, wie sie es bei den zwei Rausgegangen-Zeilen schon tut (die KI selbst schreibt auch nur '').
--   2. Unabhängig von der Beschreibung gleicht pipeline/unterkategorien.py vereinheitlichen() gleiche Titel am gleichen
--      Ort an die Mehrheit an: 18 × ausfluege gegen 6 × kindertheater. Ohne Schutz würden die sechs Familienshows
--      (16:00-Vorstellungen, darunter die Rausgegangen-Zeile vom 14.01.) zu ausfluege. Geschützt wird über
--      redaktion_felder, wie bei einer Änderung im Admin: geschützte Zeilen zählen bei der Mehrheit mit, werden aber
--      nicht geändert.
-- Sonst ändert sich nichts: Titel, Datum, Quelle, Preis, Bild und beschreibung_gesucht_am bleiben.

BEGIN;

-- 1. Leere statt fehlender Beschreibung (nur die 22 Eventim-Zeilen, nur wenn noch NULL)
UPDATE public.events
SET beschreibung = ''
WHERE titel = 'ATLANTIS - Die Artistik-Wasserwelt'
  AND ort = 'Simon-Gatzweiler-Platz'
  AND datum BETWEEN DATE '2027-01-14' AND DATE '2027-01-31'
  AND quelle_name = 'Eventim'
  AND beschreibung IS NULL;

-- 2. Unterkategorie aller 24 Termine schützen (nur wenn noch nicht geschützt)
UPDATE public.events
SET redaktion_felder = array_append(redaktion_felder, 'unterkategorie')
WHERE titel = 'ATLANTIS - Die Artistik-Wasserwelt'
  AND ort = 'Simon-Gatzweiler-Platz'
  AND datum BETWEEN DATE '2027-01-14' AND DATE '2027-01-31'
  AND NOT ('unterkategorie' = ANY (redaktion_felder));

COMMIT;


-- ══ Kontrolle (erwartet: 5 Zeilen „ok“) ═══════════════════════════════════════
WITH a AS (
    SELECT *
    FROM public.events
    WHERE titel = 'ATLANTIS - Die Artistik-Wasserwelt'
      AND ort = 'Simon-Gatzweiler-Platz'
      AND datum BETWEEN DATE '2027-01-14' AND DATE '2027-01-31'
)
SELECT '24 Atlantis-Termine (2 Rausgegangen, 22 Eventim)' AS pruefung,
       CASE WHEN (SELECT count(*) FROM a) = 24
             AND (SELECT count(*) FROM a WHERE quelle_name = 'Rausgegangen') = 2
             AND (SELECT count(*) FROM a WHERE quelle_name = 'Eventim') = 22
            THEN 'ok' ELSE 'FEHLER' END AS ergebnis
UNION ALL
SELECT 'keine Beschreibung mehr NULL (Kategorisierung überspringt alle)',
       CASE WHEN NOT EXISTS (SELECT 1 FROM a WHERE beschreibung IS NULL) THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Unterkategorie bei allen 24 geschützt, genau einmal',
       CASE WHEN (SELECT count(*) FROM a
                  WHERE array_position(redaktion_felder, 'unterkategorie') IS NOT NULL
                    AND cardinality(array_positions(redaktion_felder, 'unterkategorie')) = 1) = 24
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Kategorie family, Unterkategorien 18 × ausfluege und 6 × kindertheater',
       CASE WHEN (SELECT count(*) FROM a WHERE kategorie = 'family') = 24
             AND (SELECT count(*) FROM a WHERE unterkategorie = 'ausfluege') = 18
             AND (SELECT count(*) FROM a WHERE unterkategorie = 'kindertheater') = 6
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'beschreibung_gesucht_am bei den 22 Eventim-Zeilen weiter gesetzt (F0)',
       CASE WHEN (SELECT count(*) FROM a WHERE quelle_name = 'Eventim' AND beschreibung_gesucht_am IS NOT NULL) = 22
            THEN 'ok' ELSE 'FEHLER' END;
