-- Plan Ausstellungen (docs/plan-ausstellungen-2026-12-10.md), Befunde 58 und 60 (Selbstprüfung 22.12.2026),
-- nach dem Handstart des Scrapers am 22.12.2026 (Run 51033055789). Wiederholbar. Projekt dqckcszxoyaxiwwcgxxk (DDA),
-- nicht Ein.Blick.
--
-- REIHENFOLGE: ZUERST database/ausstellungen_visit_tageszeilen_2026-12-18.sql (blendet die VisitDüsseldorf-Tageszeilen
-- der Ausstellungen aus), DANN diese Datei. Grund für Teil B: Die Pipeline gleicht die Unterkategorie gleicher Titel am
-- selben Ort per Mehrheit an (pipeline/unterkategorien.py vereinheitlichen); solange die vielen Tageszeilen mit
-- „lesungen“ sichtbar sind, überstimmen sie die eine Ausstellungszeile beim nächsten Lauf wieder.
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle
-- (der Editor zeigt nur das Ergebnis der letzten Anweisung).
--
-- Teil A (Befund 58): Kopien anderer Quellen (Kulturportal, Rausgegangen) mit GLEICHEM Titel wie eine Ausstellung von
--   VisitDüsseldorf und Tag in deren Laufzeit. Feste Liste (am 22.12. aus dem Bestand erzeugt, je Zeile geprüft):
--   Kulturportal nennt keinen Ort („Düsseldorf“), Rausgegangen das Haus. Nicht dabei, weil eigene Veranstaltungen mit
--   eigenem Titel: „meet+talk – Dialoge zu Gregor Schneider“, „AfterWorkOut: Startschuss für GYM“, „ATELIERFENSTER 1
--   Julia Reisinger“, „Führung durch die Sonderausstellung Seitenwechsel“, „TRAUM AUS GLAS Malerei und Objekte …“
--   (abweichender Titel, teils Abendtermine). Ausgeblendet heißt abgelehnt = true plus 301 auf die Ausstellung
--   (event_seo_entscheidungen), wie in ausstellungen_aufraeumen_2026-12-21.sql.
-- Teil B (Befund 60): Ausstellungen von VisitDüsseldorf (Laufzeit, ohne Uhrzeit, Kultur) mit Unterkategorie „lesungen“
--   oder „keine“ bekommen „ausstellungen“ – nur, wenn die Redaktion das Feld nicht selbst gesetzt hat. Betrifft am 22.12.:
--   Adolf Bierbrauer, Das Glück der Zukunft, Motoko Aoki und Susanne Troesser, Ruth Janßen, Seitenwechsel.
-- Rückweg: abgelehnt = false und den Eintrag in event_seo_entscheidungen löschen; Unterkategorie im Admin.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
WITH paar(kopie_id, spanne_id) AS (VALUES
    ('3ed9a9b1-053a-4d59-a9c2-83fcd07e9b65'::uuid, 'd54505e4-bdce-43b2-8809-165e9f6a89b3'::uuid),  -- Kulturportal Düsseldorf, 2026-10-28: Adolf Bierbrauer: "Das innere Gesicht auf Reisen"
    ('79927dfb-9466-41a5-b38a-848cddbccfa3'::uuid, '21ef1cca-0316-4d77-8834-f312d8c72a1f'::uuid),  -- Kulturportal Düsseldorf, 2026-11-15: GYM. Fit mit Kunst
    ('4746a253-6e23-4068-8592-c6f62a5c7979'::uuid, '97d38845-d4a6-4143-8a54-c7996944909f'::uuid),  -- Kulturportal Düsseldorf, 2026-11-15: I, etcetera
    ('d8f56ff1-5cdb-4fb1-a0cf-df746a9fee2e'::uuid, '97d38845-d4a6-4143-8a54-c7996944909f'::uuid),  -- Kulturportal Düsseldorf, 2026-12-06: I, etcetera
    ('b8ede020-727b-4a56-9f31-3004db1a9111'::uuid, '97d38845-d4a6-4143-8a54-c7996944909f'::uuid),  -- Kulturportal Düsseldorf, 2026-12-20: I, etcetera
    ('e732f25b-5c43-4264-ab5f-3e7a470fd34c'::uuid, '6e25ec12-85a6-47a1-86f8-fb1c790a63bc'::uuid),  -- Kulturportal Düsseldorf, 2026-12-09: In glänzender Gesellschaft - Die Porzellan-Sammlung van Meet
    ('39db9925-c262-4d28-9f1b-03e865910dab'::uuid, '8fef78c2-90b7-41df-94ed-578baad14c51'::uuid),  -- Kulturportal Düsseldorf, 2026-11-15: Julia Reisinger. Iniusta iustitia
    ('1213104d-9e18-4824-b3ba-d2c9e004d90e'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-11-18: Ruth Janßen: Das Frauencafé Hexenkessel
    ('171440ab-ce2d-49bd-bc3a-7883867c6534'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-11-30: Ruth Janßen: Das Frauencafé Hexenkessel
    ('5853dbe7-6add-4132-a864-f9f908372540'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-12-03: Ruth Janßen: Das Frauencafé Hexenkessel
    ('7e24c373-e6e1-4b02-a93c-5dc48be2e48d'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-12-17: Ruth Janßen: Das Frauencafé Hexenkessel
    ('c3979304-f5f4-494e-b68e-de4d320f3f37'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-12-22: Ruth Janßen: Das Frauencafé Hexenkessel
    ('46288d5a-ce96-4c6e-9ef7-11071cb92b8e'::uuid, 'eefc8e1f-9085-4839-a9f3-b4d6a3324f31'::uuid)  -- Rausgegangen, 2026-12-04: Substantial Changes
)
SELECT 'A: Kopie ausblenden' AS teil, k.quelle_name, k.datum::text, k.titel, s.titel AS ausstellung,
       CASE WHEN k.abgelehnt THEN 'schon ausgeblendet' ELSE 'wird ausgeblendet' END AS stand
FROM paar p JOIN public.events k ON k.id = p.kopie_id JOIN public.events s ON s.id = p.spanne_id
UNION ALL
SELECT 'B: Unterkategorie', s.quelle_name, s.datum::text || '–' || s.datum_bis::text, s.titel,
       COALESCE(s.unterkategorie, '–') || ' → ausstellungen', 'wird geändert'
FROM public.events s
WHERE s.abgelehnt = false AND s.kategorie = 'kultur' AND s.uhrzeit IS NULL AND s.datum_bis > s.datum
  AND s.datum_bis >= CURRENT_DATE AND s.unterkategorie IN ('lesungen', 'keine')
  AND s.quellen @> '[{"name": "VisitDüsseldorf"}]'::jsonb
  AND NOT ('unterkategorie' = ANY (COALESCE(s.redaktion_felder, '{}')))
ORDER BY 1, 4, 3;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
WITH paar(kopie_id, spanne_id) AS (VALUES
    ('3ed9a9b1-053a-4d59-a9c2-83fcd07e9b65'::uuid, 'd54505e4-bdce-43b2-8809-165e9f6a89b3'::uuid),  -- Kulturportal Düsseldorf, 2026-10-28: Adolf Bierbrauer: "Das innere Gesicht auf Reisen"
    ('79927dfb-9466-41a5-b38a-848cddbccfa3'::uuid, '21ef1cca-0316-4d77-8834-f312d8c72a1f'::uuid),  -- Kulturportal Düsseldorf, 2026-11-15: GYM. Fit mit Kunst
    ('4746a253-6e23-4068-8592-c6f62a5c7979'::uuid, '97d38845-d4a6-4143-8a54-c7996944909f'::uuid),  -- Kulturportal Düsseldorf, 2026-11-15: I, etcetera
    ('d8f56ff1-5cdb-4fb1-a0cf-df746a9fee2e'::uuid, '97d38845-d4a6-4143-8a54-c7996944909f'::uuid),  -- Kulturportal Düsseldorf, 2026-12-06: I, etcetera
    ('b8ede020-727b-4a56-9f31-3004db1a9111'::uuid, '97d38845-d4a6-4143-8a54-c7996944909f'::uuid),  -- Kulturportal Düsseldorf, 2026-12-20: I, etcetera
    ('e732f25b-5c43-4264-ab5f-3e7a470fd34c'::uuid, '6e25ec12-85a6-47a1-86f8-fb1c790a63bc'::uuid),  -- Kulturportal Düsseldorf, 2026-12-09: In glänzender Gesellschaft - Die Porzellan-Sammlung van Meet
    ('39db9925-c262-4d28-9f1b-03e865910dab'::uuid, '8fef78c2-90b7-41df-94ed-578baad14c51'::uuid),  -- Kulturportal Düsseldorf, 2026-11-15: Julia Reisinger. Iniusta iustitia
    ('1213104d-9e18-4824-b3ba-d2c9e004d90e'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-11-18: Ruth Janßen: Das Frauencafé Hexenkessel
    ('171440ab-ce2d-49bd-bc3a-7883867c6534'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-11-30: Ruth Janßen: Das Frauencafé Hexenkessel
    ('5853dbe7-6add-4132-a864-f9f908372540'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-12-03: Ruth Janßen: Das Frauencafé Hexenkessel
    ('7e24c373-e6e1-4b02-a93c-5dc48be2e48d'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-12-17: Ruth Janßen: Das Frauencafé Hexenkessel
    ('c3979304-f5f4-494e-b68e-de4d320f3f37'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-12-22: Ruth Janßen: Das Frauencafé Hexenkessel
    ('46288d5a-ce96-4c6e-9ef7-11071cb92b8e'::uuid, 'eefc8e1f-9085-4839-a9f3-b4d6a3324f31'::uuid)  -- Rausgegangen, 2026-12-04: Substantial Changes
),
treffer AS (
  SELECT k.id AS kopie_id, k.slug AS kopie_slug, '/event/' || s.kategorie || '/' || s.slug AS ziel
  FROM paar p
  JOIN public.events k ON k.id = p.kopie_id AND k.abgelehnt = false AND k.datum_bis IS NULL
   AND k.quelle_name IN ('Kulturportal Düsseldorf', 'Rausgegangen')
  JOIN public.events s ON s.id = p.spanne_id AND s.abgelehnt = false AND s.datum_bis > s.datum
   AND k.datum BETWEEN s.datum AND s.datum_bis
   -- Wächter (Cursor-Befund 1): gleicher Titel ohne Satzzeichen, wie bei der Auswahl am 22.12.
   AND regexp_replace(lower(k.titel), '[^a-z0-9äöüß]', '', 'g') = regexp_replace(lower(s.titel), '[^a-z0-9äöüß]', '', 'g')
),
ausgeblendet AS (
  UPDATE public.events e SET abgelehnt = true FROM treffer t WHERE e.id = t.kopie_id RETURNING e.id
),
weiterleitung AS (
  INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
  SELECT t.kopie_id, t.kopie_slug, 'weiterleiten', t.ziel FROM treffer t JOIN ausgeblendet a ON a.id = t.kopie_id
  ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now()
  RETURNING event_id
)
UPDATE public.events s SET unterkategorie = 'ausstellungen'
WHERE s.abgelehnt = false AND s.kategorie = 'kultur' AND s.uhrzeit IS NULL AND s.datum_bis > s.datum
  AND s.datum_bis >= CURRENT_DATE AND s.unterkategorie IN ('lesungen', 'keine')
  AND s.quellen @> '[{"name": "VisitDüsseldorf"}]'::jsonb
  AND NOT ('unterkategorie' = ANY (COALESCE(s.redaktion_felder, '{}')));

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
WITH paar(kopie_id, spanne_id) AS (VALUES
    ('3ed9a9b1-053a-4d59-a9c2-83fcd07e9b65'::uuid, 'd54505e4-bdce-43b2-8809-165e9f6a89b3'::uuid),  -- Kulturportal Düsseldorf, 2026-10-28: Adolf Bierbrauer: "Das innere Gesicht auf Reisen"
    ('79927dfb-9466-41a5-b38a-848cddbccfa3'::uuid, '21ef1cca-0316-4d77-8834-f312d8c72a1f'::uuid),  -- Kulturportal Düsseldorf, 2026-11-15: GYM. Fit mit Kunst
    ('4746a253-6e23-4068-8592-c6f62a5c7979'::uuid, '97d38845-d4a6-4143-8a54-c7996944909f'::uuid),  -- Kulturportal Düsseldorf, 2026-11-15: I, etcetera
    ('d8f56ff1-5cdb-4fb1-a0cf-df746a9fee2e'::uuid, '97d38845-d4a6-4143-8a54-c7996944909f'::uuid),  -- Kulturportal Düsseldorf, 2026-12-06: I, etcetera
    ('b8ede020-727b-4a56-9f31-3004db1a9111'::uuid, '97d38845-d4a6-4143-8a54-c7996944909f'::uuid),  -- Kulturportal Düsseldorf, 2026-12-20: I, etcetera
    ('e732f25b-5c43-4264-ab5f-3e7a470fd34c'::uuid, '6e25ec12-85a6-47a1-86f8-fb1c790a63bc'::uuid),  -- Kulturportal Düsseldorf, 2026-12-09: In glänzender Gesellschaft - Die Porzellan-Sammlung van Meet
    ('39db9925-c262-4d28-9f1b-03e865910dab'::uuid, '8fef78c2-90b7-41df-94ed-578baad14c51'::uuid),  -- Kulturportal Düsseldorf, 2026-11-15: Julia Reisinger. Iniusta iustitia
    ('1213104d-9e18-4824-b3ba-d2c9e004d90e'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-11-18: Ruth Janßen: Das Frauencafé Hexenkessel
    ('171440ab-ce2d-49bd-bc3a-7883867c6534'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-11-30: Ruth Janßen: Das Frauencafé Hexenkessel
    ('5853dbe7-6add-4132-a864-f9f908372540'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-12-03: Ruth Janßen: Das Frauencafé Hexenkessel
    ('7e24c373-e6e1-4b02-a93c-5dc48be2e48d'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-12-17: Ruth Janßen: Das Frauencafé Hexenkessel
    ('c3979304-f5f4-494e-b68e-de4d320f3f37'::uuid, '720e6f0c-d547-43d9-9d44-d849da99d195'::uuid),  -- Kulturportal Düsseldorf, 2026-12-22: Ruth Janßen: Das Frauencafé Hexenkessel
    ('46288d5a-ce96-4c6e-9ef7-11071cb92b8e'::uuid, 'eefc8e1f-9085-4839-a9f3-b4d6a3324f31'::uuid)  -- Rausgegangen, 2026-12-04: Substantial Changes
),
offen AS (
  SELECT k.id FROM paar p JOIN public.events k ON k.id = p.kopie_id AND k.abgelehnt = false
  JOIN public.events s ON s.id = p.spanne_id AND s.abgelehnt = false
),
ohne_ziel AS (
  SELECT k.id FROM paar p JOIN public.events k ON k.id = p.kopie_id AND k.abgelehnt = true
  WHERE NOT EXISTS (SELECT 1 FROM public.event_seo_entscheidungen z WHERE z.event_id = k.id AND z.aktion = 'weiterleiten')
),
falsche_unterkategorie AS (
  SELECT s.id FROM public.events s
  WHERE s.abgelehnt = false AND s.kategorie = 'kultur' AND s.uhrzeit IS NULL AND s.datum_bis > s.datum
    AND s.datum_bis >= CURRENT_DATE AND s.unterkategorie IN ('lesungen', 'keine')
    AND s.quellen @> '[{"name": "VisitDüsseldorf"}]'::jsonb
    AND NOT ('unterkategorie' = ANY (COALESCE(s.redaktion_felder, '{}')))
),
tageszeilen AS (  -- VisitDüsseldorf-Tageszeilen derselben Seite in der Laufzeit einer Ausstellung (Tageszeilen-SQL)
  SELECT d.id FROM public.events s
  JOIN public.events d ON d.quelle_url = s.quelle_url AND d.quelle_name = 'VisitDüsseldorf' AND d.abgelehnt = false
   AND d.id <> s.id AND d.datum_bis IS NULL AND d.datum BETWEEN s.datum AND s.datum_bis
  WHERE s.abgelehnt = false AND s.quelle_name = 'VisitDüsseldorf' AND s.uhrzeit IS NULL AND s.datum_bis > s.datum
    AND s.datum_bis >= CURRENT_DATE
)
SELECT 'Kopien ausgeblendet' AS pruefung,
       CASE WHEN (SELECT count(*) FROM offen) = 0 THEN 'ok'
            ELSE (SELECT count(*) FROM offen) || ' Kopien noch sichtbar – Teil 2 erneut ausführen' END AS ergebnis
UNION ALL
SELECT 'Weiterleitungen vorhanden',
       CASE WHEN (SELECT count(*) FROM ohne_ziel) = 0 THEN 'ok'
            ELSE (SELECT count(*) FROM ohne_ziel) || ' ausgeblendete Kopien ohne Weiterleitung – bitte ansehen' END
UNION ALL
SELECT 'Unterkategorie der Ausstellungen',
       CASE WHEN (SELECT count(*) FROM falsche_unterkategorie) = 0 THEN 'ok'
            ELSE (SELECT count(*) FROM falsche_unterkategorie) || ' noch „lesungen“/„keine“ – Teil 2 erneut ausführen' END
UNION ALL
SELECT 'Tageszeilen-SQL vorher gelaufen',
       CASE WHEN (SELECT count(*) FROM tageszeilen) <= 20
            THEN 'ok (' || (SELECT count(*) FROM tageszeilen) || ' Einzeltermine wie Führungen bleiben)'
            ELSE (SELECT count(*) FROM tageszeilen) || ' Tageszeilen sichtbar – erst ausstellungen_visit_tageszeilen_2026-12-18.sql ausführen' END;
