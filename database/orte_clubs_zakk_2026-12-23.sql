-- zakk: alle vier Club-Score-Teilwerte je 0,5 niedriger (Auftraggeber 23.12.2026). Wiederholbar.
-- Vorher Programm 10 / Szene 7,5 (Hand) / Profil 8 / Beliebtheit 10 → jetzt 9,5 / 7 / 7,5 / 9,5, alle als Handwert
-- (extras.club_score_hand), damit der Neulauf nach dem Scraper-Lauf sie hält. Genau 8,63 → Gesamt 9.
-- Hinweis: Als Handwerte folgen Programm und Beliebtheit künftig nicht mehr Events bzw. Google-Bewertungen.

BEGIN;

UPDATE public.orte SET
  extras = jsonb_set(
    extras || jsonb_build_object('club_score_hand',
      '{"programm": 9.5, "szene": 7.0, "profil": 7.5, "beliebtheit": 9.5}'::jsonb),
    '{club_score}',
    (extras->'club_score') || '{"programm": 9.5, "szene": 7.0, "profil": 7.5, "beliebtheit": 9.5, "gesamt": 9,
      "hand": ["beliebtheit", "profil", "programm", "szene"]}'::jsonb),
  qualitaets_score = 9
WHERE slug = 'zakk-flingern' AND typ = 'club' AND jsonb_typeof(extras->'club_score') = 'object';

COMMIT;

-- Kontrolle: eine „ok“-Zeile
SELECT CASE WHEN (extras->'club_score'->>'programm')::numeric = 9.5 AND (extras->'club_score'->>'szene')::numeric = 7
         AND (extras->'club_score'->>'profil')::numeric = 7.5 AND (extras->'club_score'->>'beliebtheit')::numeric = 9.5
         AND (extras->'club_score'->>'gesamt')::int = 9 AND qualitaets_score = 9
         AND jsonb_typeof(extras->'club_score_hand') = 'object'
       THEN 'ok' ELSE 'FEHLT' END || ' – zakk 9,5 / 7,0 / 7,5 / 9,5, Gesamt 9' AS pruefung
FROM public.orte WHERE slug = 'zakk-flingern';
