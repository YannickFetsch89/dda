-- Ausstellungen: alte VisitDüsseldorf-Tageszeilen ausblenden und auf die Ausstellung umleiten (DiesDasDüsseldorf)
-- Plan docs/plan-ausstellungen-2026-12-10.md, 4.6 und Schritt 5. Projekt dqckcszxoyaxiwwcgxxk. Wiederholbar.
-- ERST NACH DEM ERSTEN SCRAPER-LAUF MIT SCHRITT 5 ausführen: vorher gibt es die Ausstellungs-Zeilen mit Laufzeit noch
-- nicht, dann ändert Teil 2 nichts.
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle
-- (der Editor zeigt nur das Ergebnis der letzten Anweisung).
--
-- Hintergrund: Bis Schritt 5 legte VisitDüsseldorf je Öffnungstag einer Ausstellung eine Zeile an (Bierbrauer 69 Tage,
-- Gregor Schneider 89 …). Seit Schritt 5 kommt je Ausstellung EINE Zeile mit Laufzeit (datum bis datum_bis, ohne
-- Uhrzeit, Öffnungszeiten in uhrzeit_hinweis). Die alten Tageszeilen derselben Seite stünden sonst daneben.
--
-- Auswahl:
-- - Ausstellung: sichtbare Zeile mit Laufzeit (datum_bis > datum), ohne Uhrzeit, Ende ab heute, die VisitDüsseldorf in
--   ihrer Quellenliste hat (auch wenn ein Haus Hauptquelle ist, z. B. Stadtbüchereien beim Fotobuchpreis). Je
--   VisitDüsseldorf-Seite genau eine solche Zeile – sonst bleibt alles, wie es ist.
-- - Tageszeile: sichtbar, quelle_name VisitDüsseldorf, gleiche Seite (quelle_url), kein datum_bis, Tag in der Laufzeit,
--   ohne Uhrzeit oder mit einer Uhrzeit, mit der eine Öffnungsregel beginnt („Di–Fr 11–18 Uhr“ → 11:00). Einzeltermine
--   mit eigener Uhrzeit (Vernissage 18:00 bei „11 Jahre Rock im Apollo“) bleiben – der Scraper liefert sie weiter.
--   Steht kein Hinweis mit Uhrzeiten da („Öffnungszeiten auf der Seite des Hauses“), bleiben die Zeilen mit Uhrzeit.
-- - Auch vergangene Tageszeilen werden umgeleitet, sonst bliebe eine Seite „bereits stattgefunden“.
-- Ausgeblendet heißt abgelehnt = true plus 301 auf die Ausstellung (event_seo_entscheidungen, wie
-- uhrzeit_verlegt_2026-12-10.sql). Rückweg: abgelehnt = false und den Eintrag in event_seo_entscheidungen löschen.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
WITH spanne AS (
  SELECT s.id, s.slug, s.titel, s.kategorie, s.datum, s.datum_bis, s.uhrzeit_hinweis, q->>'url' AS url
  FROM public.events s
  CROSS JOIN LATERAL jsonb_array_elements(COALESCE(s.quellen, '[]'::jsonb)) q
  WHERE s.abgelehnt = false AND s.datum_bis > s.datum AND s.uhrzeit IS NULL AND s.datum_bis >= CURRENT_DATE
    AND q->>'name' = 'VisitDüsseldorf' AND COALESCE(q->>'url', '') <> ''
),
eindeutig AS (
  SELECT url FROM spanne GROUP BY url HAVING count(DISTINCT id) = 1
),
beginn AS (  -- Beginn-Zeiten aus dem Hinweis: „Mo–Fr 9–21 Uhr, So 11–18 Uhr“ → 9, 11; „täglich ab 10 Uhr“ → 10
  SELECT s.id, COALESCE(m[1], m[2]) AS zeit
  FROM spanne s JOIN eindeutig USING (url)
  CROSS JOIN LATERAL regexp_matches(COALESCE(s.uhrzeit_hinweis, ''),
                                    '(\d{1,2}(?:\.\d{2})?)–|ab (\d{1,2}(?:\.\d{2})?) Uhr', 'g') AS m
),
tag AS (
  SELECT d.datum, d.uhrzeit, s.titel, s.slug AS spanne_slug, s.uhrzeit_hinweis,
         (d.uhrzeit IS NULL OR EXISTS (SELECT 1 FROM beginn b WHERE b.id = s.id AND b.zeit =
            CASE WHEN extract(minute FROM d.uhrzeit::time) = 0 THEN extract(hour FROM d.uhrzeit::time)::int::text
                 ELSE extract(hour FROM d.uhrzeit::time)::int::text || '.'
                      || lpad(extract(minute FROM d.uhrzeit::time)::int::text, 2, '0') END)) AS weg
  FROM spanne s JOIN eindeutig USING (url)
  JOIN public.events d ON d.quelle_url = s.url AND d.quelle_name = 'VisitDüsseldorf' AND d.abgelehnt = false
   AND d.id <> s.id AND d.datum_bis IS NULL AND d.datum BETWEEN s.datum AND s.datum_bis
)
SELECT t.titel AS ausstellung, t.spanne_slug, t.uhrzeit_hinweis,
       count(*) FILTER (WHERE t.weg) AS ausblenden,
       string_agg(t.datum::text || ' ' || left(t.uhrzeit::text, 5), ', ' ORDER BY t.datum) FILTER (WHERE NOT t.weg)
         AS bleiben_einzeltermine
FROM tag t
GROUP BY t.titel, t.spanne_slug, t.uhrzeit_hinweis
ORDER BY t.titel;

-- ── Teil 2: ausblenden und umleiten (eine Anweisung, atomar) ────────────────────────────────────────────────────────
WITH spanne AS (
  SELECT s.id, s.slug, s.kategorie, s.datum, s.datum_bis, s.uhrzeit_hinweis, q->>'url' AS url
  FROM public.events s
  CROSS JOIN LATERAL jsonb_array_elements(COALESCE(s.quellen, '[]'::jsonb)) q
  WHERE s.abgelehnt = false AND s.datum_bis > s.datum AND s.uhrzeit IS NULL AND s.datum_bis >= CURRENT_DATE
    AND q->>'name' = 'VisitDüsseldorf' AND COALESCE(q->>'url', '') <> ''
),
eindeutig AS (
  SELECT url FROM spanne GROUP BY url HAVING count(DISTINCT id) = 1
),
beginn AS (
  SELECT s.id, COALESCE(m[1], m[2]) AS zeit
  FROM spanne s JOIN eindeutig USING (url)
  CROSS JOIN LATERAL regexp_matches(COALESCE(s.uhrzeit_hinweis, ''),
                                    '(\d{1,2}(?:\.\d{2})?)–|ab (\d{1,2}(?:\.\d{2})?) Uhr', 'g') AS m
),
treffer AS (
  SELECT d.id AS tag_id, d.slug AS tag_slug, '/event/' || s.kategorie || '/' || s.slug AS ziel
  FROM spanne s JOIN eindeutig USING (url)
  JOIN public.events d ON d.quelle_url = s.url AND d.quelle_name = 'VisitDüsseldorf' AND d.abgelehnt = false
   AND d.id <> s.id AND d.datum_bis IS NULL AND d.datum BETWEEN s.datum AND s.datum_bis
  WHERE d.uhrzeit IS NULL
     OR EXISTS (SELECT 1 FROM beginn b WHERE b.id = s.id AND b.zeit =
          CASE WHEN extract(minute FROM d.uhrzeit::time) = 0 THEN extract(hour FROM d.uhrzeit::time)::int::text
               ELSE extract(hour FROM d.uhrzeit::time)::int::text || '.'
                    || lpad(extract(minute FROM d.uhrzeit::time)::int::text, 2, '0') END)
),
ausgeblendet AS (
  UPDATE public.events e SET abgelehnt = true FROM treffer t WHERE e.id = t.tag_id RETURNING e.id
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT t.tag_id, t.tag_slug, 'weiterleiten', t.ziel FROM treffer t JOIN ausgeblendet a ON a.id = t.tag_id
ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();

-- ── Kontrolle („ok“-Zeilen) ─────────────────────────────────────────────────────────────────────────────────────────
WITH spanne AS (
  SELECT s.id, s.slug, s.kategorie, s.datum, s.datum_bis, s.uhrzeit_hinweis, q->>'url' AS url
  FROM public.events s
  CROSS JOIN LATERAL jsonb_array_elements(COALESCE(s.quellen, '[]'::jsonb)) q
  WHERE s.abgelehnt = false AND s.datum_bis > s.datum AND s.uhrzeit IS NULL AND s.datum_bis >= CURRENT_DATE
    AND q->>'name' = 'VisitDüsseldorf' AND COALESCE(q->>'url', '') <> ''
),
eindeutig AS (
  SELECT url FROM spanne GROUP BY url HAVING count(DISTINCT id) = 1
),
beginn AS (
  SELECT s.id, COALESCE(m[1], m[2]) AS zeit
  FROM spanne s JOIN eindeutig USING (url)
  CROSS JOIN LATERAL regexp_matches(COALESCE(s.uhrzeit_hinweis, ''),
                                    '(\d{1,2}(?:\.\d{2})?)–|ab (\d{1,2}(?:\.\d{2})?) Uhr', 'g') AS m
),
offen AS (  -- Tageszeilen, die Teil 2 hätte ausblenden müssen
  SELECT d.id
  FROM spanne s JOIN eindeutig USING (url)
  JOIN public.events d ON d.quelle_url = s.url AND d.quelle_name = 'VisitDüsseldorf' AND d.abgelehnt = false
   AND d.id <> s.id AND d.datum_bis IS NULL AND d.datum BETWEEN s.datum AND s.datum_bis
  WHERE d.uhrzeit IS NULL
     OR EXISTS (SELECT 1 FROM beginn b WHERE b.id = s.id AND b.zeit =
          CASE WHEN extract(minute FROM d.uhrzeit::time) = 0 THEN extract(hour FROM d.uhrzeit::time)::int::text
               ELSE extract(hour FROM d.uhrzeit::time)::int::text || '.'
                    || lpad(extract(minute FROM d.uhrzeit::time)::int::text, 2, '0') END)
)
SELECT 'Tageszeilen ausgeblendet' AS pruefung,
       CASE WHEN (SELECT count(*) FROM offen) = 0 THEN 'ok'
            ELSE (SELECT count(*) FROM offen) || ' Tageszeilen noch sichtbar – Teil 2 erneut ausführen' END AS ergebnis
UNION ALL
SELECT 'Weiterleitungen vorhanden',
       CASE WHEN NOT EXISTS (
              SELECT 1 FROM public.events e
              LEFT JOIN public.event_seo_entscheidungen s ON s.event_id = e.id AND s.aktion = 'weiterleiten'
              WHERE e.abgelehnt = true AND e.quelle_name = 'VisitDüsseldorf' AND s.event_id IS NULL
                AND e.quelle_url IN (SELECT url FROM eindeutig))
            THEN 'ok' ELSE 'ausgeblendete Tageszeilen ohne Weiterleitung – bitte ansehen' END
UNION ALL
SELECT 'Ausstellungen mit Laufzeit (VisitDüsseldorf)',
       CASE WHEN (SELECT count(*) FROM eindeutig) > 0 THEN 'ok (' || (SELECT count(*) FROM eindeutig) || ')'
            ELSE 'keine – erst nach dem ersten Lauf mit Schritt 5 ausführen' END;
