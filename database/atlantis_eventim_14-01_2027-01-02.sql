-- Atlantis: die beiden Termine vom 14.01.2027 direkt auf Eventim verlinken und den Preis vereinheitlichen
-- (Auftraggeber 02.01.2027: „alle Termine direkt auf Eventim verlinken, nicht erst auf Rausgegangen“, Preis „ab 20,00 €“).
-- Plan docs/plan-serien-rausgegangen-2027-01-02.md (Historie 02.01.). Im Supabase-SQL-Editor ausführen
-- (Projekt dqckcszxoyaxiwwcgxxk). Wiederholbar: ein zweiter Lauf ändert nichts mehr.
--
-- Betroffen sind nur die zwei Zeilen, die bisher aus Rausgegangen kamen:
--   bd0c5e1f-dcba-4729-926c-59584614c239  14.01. 16:00
--   d4eb1213-fe67-4ee0-a0eb-79510a7d1998  14.01. 19:30
-- Danach: quelle_name „Eventim“, quelle_url = ticket_url = Eventim-Seite der Vorstellung, preis „ab 20,00 €“;
-- `preis` und `ticket_url` kommen in redaktion_felder (die Pipeline überschreibt sie nie). Eine spätere
-- Rausgegangen-Kachel landet als Dublette auf der Zeile und füllt nur leere Felder (Rang 5 gegen Eventim).
-- Text, Bild, Kategorie, Unterkategorie und Reihe bleiben.
-- Adressen: von DDD Main im Browser auf der Eventim-Serienseite abgelesen (IDs 22266894 und 22266899, vorher ungenutzt).
-- Preis: „ab 20,00 €“ auf Wunsch des Auftraggebers. Die Zahl stammt aus der Rausgegangen-Kachel, vermutlich ein
-- ermäßigter Preis. Eventim nennt als niedrigsten Normalpreis 29,37 € (Familienshow 16:00) und 41,45 € (19:30).

BEGIN;

UPDATE public.events AS e
SET quelle_name = 'Eventim',
    quelle_url  = n.adresse,
    ticket_url  = n.adresse,
    preis       = 'ab 20,00 €'
FROM (VALUES
    ('bd0c5e1f-dcba-4729-926c-59584614c239'::uuid, 'https://www.eventim.de/event/atlantis-artistik-wasserwelt-duesseldorf-simon-gatzweiler-platz-22266894/'),
    ('d4eb1213-fe67-4ee0-a0eb-79510a7d1998'::uuid, 'https://www.eventim.de/event/atlantis-artistik-wasserwelt-duesseldorf-simon-gatzweiler-platz-22266899/')
) AS n (id, adresse)
WHERE e.id = n.id
  AND e.titel = 'ATLANTIS - Die Artistik-Wasserwelt'
  AND e.datum = DATE '2027-01-14'
  AND (e.quelle_name IS DISTINCT FROM 'Eventim' OR e.quelle_url IS DISTINCT FROM n.adresse
       OR e.ticket_url IS DISTINCT FROM n.adresse OR e.preis IS DISTINCT FROM 'ab 20,00 €');

UPDATE public.events
SET redaktion_felder = redaktion_felder
    || CASE WHEN 'preis' = ANY (redaktion_felder) THEN '{}'::text[] ELSE ARRAY['preis'] END
    || CASE WHEN 'ticket_url' = ANY (redaktion_felder) THEN '{}'::text[] ELSE ARRAY['ticket_url'] END
WHERE id IN ('bd0c5e1f-dcba-4729-926c-59584614c239', 'd4eb1213-fe67-4ee0-a0eb-79510a7d1998')
  AND NOT (redaktion_felder @> ARRAY['preis', 'ticket_url']);

COMMIT;


-- ══ Kontrolle (erwartet: 4 Zeilen „ok“) ═══════════════════════════════════════
WITH a AS (
    SELECT *
    FROM public.events
    WHERE titel = 'ATLANTIS - Die Artistik-Wasserwelt'
      AND ort = 'Simon-Gatzweiler-Platz'
      AND datum BETWEEN DATE '2027-01-14' AND DATE '2027-01-31'
)
SELECT 'alle 24 Termine aus Eventim, keiner mehr aus Rausgegangen' AS pruefung,
       CASE WHEN (SELECT count(*) FROM a) = 24
             AND (SELECT count(*) FROM a WHERE quelle_name = 'Eventim'
                    AND quelle_url LIKE 'https://www.eventim.de/event/%' AND ticket_url = quelle_url) = 24
            THEN 'ok' ELSE 'FEHLER' END AS ergebnis
UNION ALL
SELECT '14.01.: Preis „ab 20,00 €“, zwei verschiedene Eventim-Seiten',
       CASE WHEN (SELECT count(*) FROM a WHERE datum = DATE '2027-01-14' AND preis = 'ab 20,00 €') = 2
             AND (SELECT count(DISTINCT quelle_url) FROM a WHERE datum = DATE '2027-01-14') = 2
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'keine Eventim-Seite doppelt vergeben',
       CASE WHEN (SELECT count(DISTINCT quelle_url) FROM a) = 24 THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT '14.01.: preis, ticket_url und unterkategorie geschützt',
       CASE WHEN (SELECT count(*) FROM a WHERE datum = DATE '2027-01-14'
                    AND redaktion_felder @> ARRAY['preis', 'ticket_url', 'unterkategorie']) = 2
            THEN 'ok' ELSE 'FEHLER' END;
