-- Atlantis: die beiden Termine vom 14.01.2027 direkt auf Eventim verlinken und den Preis vereinheitlichen
-- (Auftraggeber 02.01.2027: „alle Termine direkt auf Eventim verlinken, nicht erst auf Rausgegangen“; Preise wie Eventim).
-- Plan docs/plan-serien-rausgegangen-2027-01-02.md (Historie 02.01.). Im Supabase-SQL-Editor ausführen
-- (Projekt dqckcszxoyaxiwwcgxxk). Wiederholbar: ein zweiter Lauf ändert nichts mehr.
--
-- Betroffen sind nur die zwei Zeilen, die bisher aus Rausgegangen kamen:
--   bd0c5e1f-dcba-4729-926c-59584614c239  14.01. 16:00
--   d4eb1213-fe67-4ee0-a0eb-79510a7d1998  14.01. 19:30
-- Danach: quelle_name „Eventim“, quelle_url = ticket_url = Eventim-Seite der Vorstellung, Preis wie bei Eventim;
-- `preis` und `ticket_url` kommen in redaktion_felder (die Pipeline überschreibt sie nie). Eine spätere
-- Rausgegangen-Kachel landet als Dublette auf der Zeile und füllt nur leere Felder (Rang 5 gegen Eventim).
-- Text, Bild, Kategorie, Unterkategorie und Reihe bleiben.
-- Adressen: von DDD Main im Browser auf der Eventim-Serienseite abgelesen (IDs 22266894 und 22266899, vorher ungenutzt).
-- Preis: niedrigster Normalpreis laut Eventim, wie bei den übrigen 22 Terminen: „ab 29,37 €“ (Familienshow 16:00),
-- „ab 41,45 €“ (reguläre Show 19:30). Der Auftraggeber hat das am 02.01. statt „ab 20,00 €“ gewählt; die 20 € kamen aus
-- der Rausgegangen-Kachel („20,00 bis 73,00 €“).

BEGIN;

UPDATE public.events AS e
SET quelle_name = 'Eventim',
    quelle_url  = n.adresse,
    ticket_url  = n.adresse,
    preis       = n.preis
FROM (VALUES
    ('bd0c5e1f-dcba-4729-926c-59584614c239'::uuid, 'https://www.eventim.de/event/atlantis-artistik-wasserwelt-duesseldorf-simon-gatzweiler-platz-22266894/', 'ab 29,37 €'),
    ('d4eb1213-fe67-4ee0-a0eb-79510a7d1998'::uuid, 'https://www.eventim.de/event/atlantis-artistik-wasserwelt-duesseldorf-simon-gatzweiler-platz-22266899/', 'ab 41,45 €')
) AS n (id, adresse, preis)
WHERE e.id = n.id
  AND e.titel = 'ATLANTIS - Die Artistik-Wasserwelt'
  AND e.datum = DATE '2027-01-14'
  AND (e.quelle_name IS DISTINCT FROM 'Eventim' OR e.quelle_url IS DISTINCT FROM n.adresse
       OR e.ticket_url IS DISTINCT FROM n.adresse OR e.preis IS DISTINCT FROM n.preis);

UPDATE public.events
SET redaktion_felder = redaktion_felder
    || CASE WHEN 'preis' = ANY (redaktion_felder) THEN '{}'::text[] ELSE ARRAY['preis'] END
    || CASE WHEN 'ticket_url' = ANY (redaktion_felder) THEN '{}'::text[] ELSE ARRAY['ticket_url'] END
WHERE id IN ('bd0c5e1f-dcba-4729-926c-59584614c239', 'd4eb1213-fe67-4ee0-a0eb-79510a7d1998')
  AND NOT (redaktion_felder @> ARRAY['preis', 'ticket_url']);

COMMIT;


-- ══ Kontrolle (erwartet: 5 Zeilen „ok“) ═══════════════════════════════════════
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
SELECT '14.01.: 16:00 „ab 29,37 €“, 19:30 „ab 41,45 €“, zwei verschiedene Eventim-Seiten',
       CASE WHEN (SELECT count(*) FROM a WHERE datum = DATE '2027-01-14' AND uhrzeit = TIME '16:00' AND preis = 'ab 29,37 €') = 1
             AND (SELECT count(*) FROM a WHERE datum = DATE '2027-01-14' AND uhrzeit = TIME '19:30' AND preis = 'ab 41,45 €') = 1
             AND (SELECT count(DISTINCT quelle_url) FROM a WHERE datum = DATE '2027-01-14') = 2
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'keine Eventim-Seite doppelt vergeben',
       CASE WHEN (SELECT count(DISTINCT quelle_url) FROM a) = 24 THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT '14.01.: preis, ticket_url und unterkategorie geschützt',
       CASE WHEN (SELECT count(*) FROM a WHERE datum = DATE '2027-01-14'
                    AND redaktion_felder @> ARRAY['preis', 'ticket_url', 'unterkategorie']) = 2
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'nur noch zwei Preise: ab 29,37 € und ab 41,45 €',
       CASE WHEN (SELECT count(DISTINCT preis) FROM a) = 2
             AND NOT EXISTS (SELECT 1 FROM a WHERE preis NOT IN ('ab 29,37 €', 'ab 41,45 €'))
            THEN 'ok' ELSE 'FEHLER' END;
