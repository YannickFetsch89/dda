-- oper_adressen_2026-12-18.sql – DiesDasDüsseldorf
-- Deutsche Oper am Rhein: falsche Opernhaus-Adresse bei Vorstellungen außerhalb des Opernhauses entfernen.
--
-- Anlass (Auftraggeber 18.12.2026): „Inside Out“ im Balletthaus Studio 1 stand mit Heinrich-Heine-Allee 16a (Karte am
-- Opernhaus, Stadtteil Stadtmitte), richtig ist Merowingerstraße 88 in Bilk. Ursache: Der Spielplan der Oper enthält je
-- Termin einen versteckten Schema.org-Block mit der Adresse der Oper selbst; der Scraper hat ihn übernommen. Ab dem
-- nächsten Lauf ignoriert scraper/tier2/oper_am_rhein.py diese Adresse (Sonderregel Oper, _adresse). Gespeicherte Events
-- behalten ihre Adresse aber (die Pipeline füllt nur leere Felder) – deshalb diese einmalige Korrektur.
--
-- Was passiert (nur Quelle „Deutsche Oper am Rhein“, nur Zeilen mit der Opernhaus-Adresse, nie im Admin geschützte Felder):
--   1. Balletthaus (Studio 1, Studio 2 …): Adresse Merowingerstraße 88, Stadtteil Bilk
--   2. alle anderen Orte außer Opernhaus/Oper selbst (Maxhaus, Kino, Burgplatz, Gastspiele): Adresse leer
-- Wiederholbar: ein zweiter Lauf findet nichts mehr. Ausführen im Supabase-SQL-Editor (Projekt dqckcszxoyaxiwwcgxxk).

-- 1. Balletthaus
UPDATE public.events
SET adresse = 'Merowingerstraße 88, 40225 Düsseldorf',
    stadtteil = CASE WHEN 'stadtteil' = ANY (redaktion_felder) THEN stadtteil ELSE 'Bilk' END
WHERE quelle_name = 'Deutsche Oper am Rhein'
  AND adresse = 'Heinrich-Heine-Allee 16a, 40213 Düsseldorf'
  AND ort ILIKE '%balletthaus%'
  AND NOT ('adresse' = ANY (redaktion_felder));

-- 2. Andere Orte ohne eigene Adresse
UPDATE public.events
SET adresse = NULL
WHERE quelle_name = 'Deutsche Oper am Rhein'
  AND adresse = 'Heinrich-Heine-Allee 16a, 40213 Düsseldorf'
  AND ort <> 'Deutsche Oper am Rhein'
  AND ort NOT ILIKE '%opernhaus düsseldorf%'
  AND ort NOT ILIKE '%balletthaus%'
  AND NOT ('adresse' = ANY (redaktion_felder));

-- Kontrolle: zwei Zeilen „ok“
SELECT CASE WHEN count(*) = 0 THEN 'ok: keine fremde Spielstätte mehr mit Opernhaus-Adresse'
            ELSE 'OFFEN: ' || count(*) || ' Events (im Admin geschützt?)' END AS kontrolle
FROM public.events
WHERE quelle_name = 'Deutsche Oper am Rhein'
  AND adresse = 'Heinrich-Heine-Allee 16a, 40213 Düsseldorf'
  AND ort <> 'Deutsche Oper am Rhein'
  AND ort NOT ILIKE '%opernhaus düsseldorf%'
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'ok: Balletthaus überall mit Merowingerstraße 88'
            ELSE 'OFFEN: ' || count(*) || ' Balletthaus-Events mit anderer Adresse' END
FROM public.events
WHERE quelle_name = 'Deutsche Oper am Rhein'
  AND ort ILIKE '%balletthaus%'
  AND adresse IS DISTINCT FROM 'Merowingerstraße 88, 40225 Düsseldorf'
  AND NOT ('adresse' = ANY (redaktion_felder));
