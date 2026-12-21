-- Plan Ausstellungen (docs/plan-ausstellungen-2026-12-10.md), Schritt 7 / Abschnitt 4.6 / Q5: Altlasten der Kunstsammlung.
-- Wiederholbar. Projekt dqckcszxoyaxiwwcgxxk (DDA), nicht Ein.Blick.
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle
-- (der Editor zeigt nur das Ergebnis der letzten Anweisung).
--
-- Hintergrund: Bis Schritt 2 legte der Kunstsammlung-Scraper je Lauf eine Zeile mit dem Datum des Laufs an (Franz Marc,
-- Playground, Thomas Schütte, Julia Phillips – 72 Zeilen seit 27.10., alle vergangen). Rausgegangen und VisitDüsseldorf
-- lieferten dieselben Ausstellungen als Tageszeilen. Seit Schritt 2 steht je Ausstellung EINE Zeile mit Laufzeit da;
-- die alten Seiten zeigen „bereits stattgefunden“ zu einer Ausstellung, die noch läuft.
--
-- Auswahl:
-- - Ausstellung: sichtbare Kunstsammlung-Zeile mit Laufzeit (datum_bis > datum), Adresse …/de/exhibitions/…
-- - Altzeile: sichtbar, ohne datum_bis, vor heute, und entweder
--   a) gleiche Seite (quelle_url) wie die Ausstellung – die Laufdatum-Zeilen der Kunstsammlung (Plan 4.6), oder
--   b) gleicher Titel (ohne Satzzeichen, oder nur der Teil vor dem ersten Punkt: „Franz Marc“) und Tag in der Laufzeit,
--      aus beliebiger Quelle (Rausgegangen, VisitDüsseldorf, Kulturportal) – Umsetzungsnotiz D24 –, und Ort oder Adresse
--      nennt das Haus (K20, K21, Kunstsammlung – nicht nur „Grabbeplatz“/„Ständehaus“, das träfe auch die Kunsthalle)
--      oder VisitDüsseldorf/Kulturportal nennen keinen Ort („Düsseldorf“ ohne Adresse) – Cursor-Befunde 43 und 45.
--   Führungen, Workshops, Eröffnungen haben eigene Titel oder liegen vor dem Beginn und bleiben.
-- Ausgeblendet heißt abgelehnt = true plus 301 auf die Ausstellung (event_seo_entscheidungen, wie
-- ausstellungen_visit_tageszeilen_2026-12-18.sql; D24), damit die Adressen nicht ins Leere (404) laufen.
-- Dazu: Kunstsammlung-Ausstellungen mit falscher Unterkategorie (Thomas Schütte, Julia Phillips: „lesungen“) bekommen
-- „ausstellungen“ – nur, wenn die Redaktion das Feld nicht selbst gesetzt hat (D25).
-- Rückweg: abgelehnt = false und den Eintrag in event_seo_entscheidungen löschen; Unterkategorie im Admin.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
WITH spanne AS (
  SELECT s.id, s.slug, s.kategorie, s.titel, s.datum, s.datum_bis, s.quelle_url, s.unterkategorie,
         regexp_replace(lower(s.titel), '[^a-z0-9äöüß]', '', 'g') AS t_voll,
         regexp_replace(lower(split_part(s.titel, '.', 1)), '[^a-z0-9äöüß]', '', 'g') AS t_kurz
  FROM public.events s
  WHERE s.abgelehnt = false AND s.quelle_name = 'Kunstsammlung NRW (K20/K21)'
    AND s.quelle_url LIKE '%kunstsammlung.de/de/exhibitions/%' AND s.datum_bis > s.datum
),
treffer AS (
  SELECT DISTINCT ON (d.id) d.id, s.titel AS ausstellung, s.slug AS ausstellung_slug, d.quelle_name, d.datum,
         CASE WHEN d.quelle_url = s.quelle_url THEN 'gleiche Seite' ELSE 'gleicher Titel' END AS grund
  FROM spanne s
  JOIN public.events d ON d.abgelehnt = false AND d.id <> s.id AND d.datum_bis IS NULL AND d.datum < CURRENT_DATE
   AND (d.quelle_url = s.quelle_url
        OR (d.datum BETWEEN s.datum AND s.datum_bis
            AND regexp_replace(lower(d.titel), '[^a-z0-9äöüß]', '', 'g') IN (s.t_voll, s.t_kurz)
            -- Haus der Kunstsammlung oder kein Ort bekannt („Düsseldorf“ ohne Adresse, VisitDüsseldorf/Kulturportal);
            -- ein gleichnamiger Termin an einem anderen Ort bleibt (Cursor-Befunde 43, 45)
            AND (concat_ws(' ', d.ort, d.adresse) ~* '(\mK2[01]\M|Kunstsammlung)'
                 OR (d.ort = 'Düsseldorf' AND COALESCE(d.adresse, '') = ''
                     AND d.quelle_name IN ('VisitDüsseldorf', 'Kulturportal Düsseldorf')))))
  ORDER BY d.id, (d.quelle_url = s.quelle_url) DESC
)
SELECT ausstellung, ausstellung_slug, grund, quelle_name, count(*) AS ausblenden,
       min(datum) AS von, max(datum) AS bis,
       (SELECT string_agg(DISTINCT s.unterkategorie, ', ') FROM spanne s WHERE s.titel = t.ausstellung)
         AS unterkategorie_jetzt
FROM treffer t
GROUP BY ausstellung, ausstellung_slug, grund, quelle_name
ORDER BY ausstellung, grund, quelle_name;

-- ── Teil 2: ausblenden, umleiten, Unterkategorie (eine Anweisung, atomar) ───────────────────────────────────────────
WITH spanne AS (
  SELECT s.id, s.slug, s.kategorie, s.titel, s.datum, s.datum_bis, s.quelle_url,
         regexp_replace(lower(s.titel), '[^a-z0-9äöüß]', '', 'g') AS t_voll,
         regexp_replace(lower(split_part(s.titel, '.', 1)), '[^a-z0-9äöüß]', '', 'g') AS t_kurz
  FROM public.events s
  WHERE s.abgelehnt = false AND s.quelle_name = 'Kunstsammlung NRW (K20/K21)'
    AND s.quelle_url LIKE '%kunstsammlung.de/de/exhibitions/%' AND s.datum_bis > s.datum
),
treffer AS (
  SELECT DISTINCT ON (d.id) d.id AS alt_id, d.slug AS alt_slug, '/event/' || s.kategorie || '/' || s.slug AS ziel
  FROM spanne s
  JOIN public.events d ON d.abgelehnt = false AND d.id <> s.id AND d.datum_bis IS NULL AND d.datum < CURRENT_DATE
   AND (d.quelle_url = s.quelle_url
        OR (d.datum BETWEEN s.datum AND s.datum_bis
            AND regexp_replace(lower(d.titel), '[^a-z0-9äöüß]', '', 'g') IN (s.t_voll, s.t_kurz)
            -- Haus der Kunstsammlung oder kein Ort bekannt („Düsseldorf“ ohne Adresse, VisitDüsseldorf/Kulturportal);
            -- ein gleichnamiger Termin an einem anderen Ort bleibt (Cursor-Befunde 43, 45)
            AND (concat_ws(' ', d.ort, d.adresse) ~* '(\mK2[01]\M|Kunstsammlung)'
                 OR (d.ort = 'Düsseldorf' AND COALESCE(d.adresse, '') = ''
                     AND d.quelle_name IN ('VisitDüsseldorf', 'Kulturportal Düsseldorf')))))
  ORDER BY d.id, (d.quelle_url = s.quelle_url) DESC
),
uk_neu AS (  -- Unterkategorie der Ausstellung (D25)
  UPDATE public.events e SET unterkategorie = 'ausstellungen'
  FROM spanne s
  WHERE e.id = s.id AND e.unterkategorie IS DISTINCT FROM 'ausstellungen'
    AND NOT ('unterkategorie' = ANY (COALESCE(e.redaktion_felder, '{}')))
  RETURNING e.id
),
ausgeblendet AS (
  UPDATE public.events e SET abgelehnt = true FROM treffer t WHERE e.id = t.alt_id RETURNING e.id
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT t.alt_id, t.alt_slug, 'weiterleiten', t.ziel FROM treffer t JOIN ausgeblendet a ON a.id = t.alt_id
ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();

-- ── Kontrolle („ok“-Zeilen) ─────────────────────────────────────────────────────────────────────────────────────────
WITH spanne AS (
  SELECT s.id, s.slug, s.kategorie, s.titel, s.datum, s.datum_bis, s.quelle_url, s.unterkategorie, s.redaktion_felder,
         regexp_replace(lower(s.titel), '[^a-z0-9äöüß]', '', 'g') AS t_voll,
         regexp_replace(lower(split_part(s.titel, '.', 1)), '[^a-z0-9äöüß]', '', 'g') AS t_kurz
  FROM public.events s
  WHERE s.abgelehnt = false AND s.quelle_name = 'Kunstsammlung NRW (K20/K21)'
    AND s.quelle_url LIKE '%kunstsammlung.de/de/exhibitions/%' AND s.datum_bis > s.datum
),
offen AS (  -- Altzeilen, die Teil 2 hätte ausblenden müssen
  SELECT DISTINCT d.id
  FROM spanne s
  JOIN public.events d ON d.abgelehnt = false AND d.id <> s.id AND d.datum_bis IS NULL AND d.datum < CURRENT_DATE
   AND (d.quelle_url = s.quelle_url
        OR (d.datum BETWEEN s.datum AND s.datum_bis
            AND regexp_replace(lower(d.titel), '[^a-z0-9äöüß]', '', 'g') IN (s.t_voll, s.t_kurz)
            -- Haus der Kunstsammlung oder kein Ort bekannt („Düsseldorf“ ohne Adresse, VisitDüsseldorf/Kulturportal);
            -- ein gleichnamiger Termin an einem anderen Ort bleibt (Cursor-Befunde 43, 45)
            AND (concat_ws(' ', d.ort, d.adresse) ~* '(\mK2[01]\M|Kunstsammlung)'
                 OR (d.ort = 'Düsseldorf' AND COALESCE(d.adresse, '') = ''
                     AND d.quelle_name IN ('VisitDüsseldorf', 'Kulturportal Düsseldorf')))))
),
ohne_ziel AS (  -- ausgeblendete Altzeilen (gleiche Seite oder gleicher Titel) ohne Weiterleitung (Cursor-Befund 44)
  SELECT DISTINCT d.id
  FROM spanne s
  JOIN public.events d ON d.abgelehnt = true AND d.id <> s.id AND d.datum_bis IS NULL AND d.datum < CURRENT_DATE
   AND (d.quelle_url = s.quelle_url
        OR (d.datum BETWEEN s.datum AND s.datum_bis
            AND regexp_replace(lower(d.titel), '[^a-z0-9äöüß]', '', 'g') IN (s.t_voll, s.t_kurz)
            AND (concat_ws(' ', d.ort, d.adresse) ~* '(\mK2[01]\M|Kunstsammlung)'
                 OR (d.ort = 'Düsseldorf' AND COALESCE(d.adresse, '') = ''
                     AND d.quelle_name IN ('VisitDüsseldorf', 'Kulturportal Düsseldorf')))))
  WHERE NOT EXISTS (SELECT 1 FROM public.event_seo_entscheidungen z WHERE z.event_id = d.id AND z.aktion = 'weiterleiten')
)
SELECT 'Altzeilen ausgeblendet' AS pruefung,
       CASE WHEN (SELECT count(*) FROM offen) = 0 THEN 'ok'
            ELSE (SELECT count(*) FROM offen) || ' Altzeilen noch sichtbar – Teil 2 erneut ausführen' END AS ergebnis
UNION ALL
SELECT 'Weiterleitungen vorhanden',
       CASE WHEN (SELECT count(*) FROM ohne_ziel) = 0 THEN 'ok'
            ELSE (SELECT count(*) FROM ohne_ziel) || ' ausgeblendete Altzeilen ohne Weiterleitung – bitte ansehen (evtl. früher aus anderem Grund ausgeblendet)' END
UNION ALL
SELECT 'Unterkategorie der Ausstellungen',
       CASE WHEN NOT EXISTS (SELECT 1 FROM spanne WHERE unterkategorie IS DISTINCT FROM 'ausstellungen'
                               AND NOT ('unterkategorie' = ANY (COALESCE(redaktion_felder, '{}'))))
            THEN 'ok' ELSE 'noch nicht „ausstellungen“ – Teil 2 erneut ausführen' END
UNION ALL
SELECT 'Ausstellungen mit Laufzeit (Kunstsammlung)',
       CASE WHEN (SELECT count(*) FROM spanne) > 0 THEN 'ok (' || (SELECT count(*) FROM spanne) || ')'
            ELSE 'keine – stimmt etwas mit dem Kunstsammlung-Scraper nicht?' END;
