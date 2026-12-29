-- Plan Scraper-Nachlauf (docs/plan-scraper-nachlauf-2026-12-22.md), Nachtrag 29.12. (D13): Sonderöffnungstage aus.
-- Wiederholbar. Projekt dqckcszxoyaxiwwcgxxk (DDA), nicht Ein.Blick.
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle.
--
-- Hintergrund: VisitDüsseldorf führt bei drei Kunstpalast-Ausstellungen Neujahr (01.01.2027, 13–18 Uhr) als einmaligen
-- Termin. Der Lauf vom 25.12. hat daraus je eine Termin-Zeile neben der Ausstellung gemacht. Seit D13 erkennt der
-- Scraper solche Sonderöffnungstage. Diese Datei blendet die drei Zeilen aus und leitet per 301 auf die Ausstellung.
-- Wächter: Zeile noch sichtbar, Titel, Tag und Uhrzeit unverändert, Ausstellung sichtbar. Ohne temporäre Tabelle.
-- Rückweg: abgelehnt = false für die drei IDs, ihre Einträge in event_seo_entscheidungen löschen.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
WITH paar (weg_id, titel, laufzeit_id) AS (VALUES
  ('b664be9f-5466-48b7-8aeb-f630af597c95'::uuid, 'Jörg Immendorff', 'a8c2e4e3-f56f-4997-9cb0-da60d5ff9c45'::uuid),
  ('22d4a08a-b596-4c95-ad4d-bd2b368bf7e4'::uuid, 'Winfred Gaul', '6772a4ce-bffc-4f5d-8488-5465065e4a18'::uuid),
  ('2381c46d-690a-4542-9442-c27081a37e4b'::uuid, 'GYM. Fit mit Kunst', '21ef1cca-0316-4d77-8834-f312d8c72a1f'::uuid)
)
SELECT e.titel, e.datum, e.uhrzeit, e.abgelehnt AS schon_ausgeblendet, l.datum AS ausstellung_ab, l.datum_bis AS bis,
       CASE WHEN e.id IS NULL THEN 'fehlt'
            WHEN e.abgelehnt THEN 'schon ausgeblendet'
            WHEN e.titel = p.titel AND e.datum = DATE '2027-01-01' AND e.uhrzeit = TIME '13:00' AND l.abgelehnt = false
            THEN 'wird ausgeblendet' ELSE 'übersprungen (geändert)' END AS stand
FROM paar p LEFT JOIN public.events e ON e.id = p.weg_id LEFT JOIN public.events l ON l.id = p.laufzeit_id;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
BEGIN;

WITH paar (weg_id, titel, laufzeit_id) AS (VALUES
  ('b664be9f-5466-48b7-8aeb-f630af597c95'::uuid, 'Jörg Immendorff', 'a8c2e4e3-f56f-4997-9cb0-da60d5ff9c45'::uuid),
  ('22d4a08a-b596-4c95-ad4d-bd2b368bf7e4'::uuid, 'Winfred Gaul', '6772a4ce-bffc-4f5d-8488-5465065e4a18'::uuid),
  ('2381c46d-690a-4542-9442-c27081a37e4b'::uuid, 'GYM. Fit mit Kunst', '21ef1cca-0316-4d77-8834-f312d8c72a1f'::uuid)
), gueltig AS (
  SELECT e.id, e.slug,
         '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug AS ziel
  FROM paar p JOIN public.events e ON e.id = p.weg_id JOIN public.events l ON l.id = p.laufzeit_id
  WHERE e.titel = p.titel AND e.datum = DATE '2027-01-01' AND e.uhrzeit = TIME '13:00' AND l.abgelehnt = false
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT g.id, g.slug, 'weiterleiten', g.ziel FROM gueltig g
ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();

-- Zuletzt ausblenden – derselbe Wächter wie oben, dazu die Weiterleitung auf die Ausstellung (Cursor D12–D14, Befund 4)
WITH paar (weg_id, titel, laufzeit_id) AS (VALUES
  ('b664be9f-5466-48b7-8aeb-f630af597c95'::uuid, 'Jörg Immendorff', 'a8c2e4e3-f56f-4997-9cb0-da60d5ff9c45'::uuid),
  ('22d4a08a-b596-4c95-ad4d-bd2b368bf7e4'::uuid, 'Winfred Gaul', '6772a4ce-bffc-4f5d-8488-5465065e4a18'::uuid),
  ('2381c46d-690a-4542-9442-c27081a37e4b'::uuid, 'GYM. Fit mit Kunst', '21ef1cca-0316-4d77-8834-f312d8c72a1f'::uuid)
)
UPDATE public.events e SET abgelehnt = true
FROM paar p, public.events l, public.event_seo_entscheidungen x
WHERE e.id = p.weg_id AND l.id = p.laufzeit_id AND x.event_id = e.id AND x.aktion = 'weiterleiten'
  AND x.ziel = '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug
  AND e.abgelehnt = false AND l.abgelehnt = false
  AND e.titel = p.titel AND e.datum = DATE '2027-01-01' AND e.uhrzeit = TIME '13:00';

COMMIT;

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
WITH paar (weg_id, laufzeit_id) AS (VALUES
  ('b664be9f-5466-48b7-8aeb-f630af597c95'::uuid, 'a8c2e4e3-f56f-4997-9cb0-da60d5ff9c45'::uuid),
  ('22d4a08a-b596-4c95-ad4d-bd2b368bf7e4'::uuid, '6772a4ce-bffc-4f5d-8488-5465065e4a18'::uuid),
  ('2381c46d-690a-4542-9442-c27081a37e4b'::uuid, '21ef1cca-0316-4d77-8834-f312d8c72a1f'::uuid)
)
SELECT 'Neujahrs-Zeilen ausgeblendet (alle drei)' AS pruefung,
       CASE WHEN count(*) FILTER (WHERE e.abgelehnt = true) = 3 THEN 'ok'
            ELSE (3 - count(*) FILTER (WHERE e.abgelehnt = true)) || ' nicht ausgeblendet oder fehlend – Teil 1 ansehen'
       END AS ergebnis
FROM paar p LEFT JOIN public.events e ON e.id = p.weg_id
UNION ALL
SELECT 'Weiterleitung auf die Ausstellung',
       CASE WHEN count(*) FILTER (WHERE x.ziel = '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie'
                                                              ELSE lower(l.kategorie) END || '/' || l.slug) = 3
            THEN 'ok' ELSE 'bitte ansehen' END
FROM paar p JOIN public.events l ON l.id = p.laufzeit_id
LEFT JOIN public.event_seo_entscheidungen x ON x.event_id = p.weg_id AND x.aktion = 'weiterleiten'
UNION ALL
SELECT 'Ausstellungen sichtbar', CASE WHEN count(*) FILTER (WHERE l.abgelehnt = false) = 3 THEN 'ok' ELSE 'bitte ansehen' END
FROM paar p LEFT JOIN public.events l ON l.id = p.laufzeit_id;
