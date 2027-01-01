-- Club-Guide: Handwerte für fehlende und angepasste Teilwerte (Auftraggeber 23.12.2026). Wiederholbar.
-- Nach dem Deploy ausführen. Handwerte (extras.club_score_hand) gehen der Berechnung vor, der Neulauf nach jedem
-- Scraper-Lauf (main.py → scores_neu) hält sie; als Handwert folgt ein Teil nicht mehr Events/Google/Quellen.
--
-- zakk: alle vier Teilwerte je 0,5 niedriger (9,5 / 7,0 / 7,5 / 9,5).
-- Fehlende Szene-/Programmwerte nach Liste des Auftraggebers; Programm 5,0 bei Samy’s Club, REX by Night,
-- Chocolate City (dort auch Szene 6,5); Profil unter 3,0 pauschal auf 3,0 (Mahiki, REX by Night, Ambis), GRAF Event Location Profil 5,0.
-- Danach alle Club-Scores neu: Teilwerte floor(x*2+0.5)/2 (Handwert vor berechnetem Wert), Gesamt aus den Teilen.

BEGIN;

-- 1. Handwerte ergänzen (bestehende Handwerte anderer Teile bleiben)
UPDATE public.orte o SET extras = o.extras || jsonb_build_object('club_score_hand',
    coalesce(CASE WHEN jsonb_typeof(o.extras->'club_score_hand') = 'object' THEN o.extras->'club_score_hand' END, '{}'::jsonb)
    || v.hand::jsonb)
FROM (VALUES
  ('am-blankenwasser-neuss', '{"programm": 6.5, "szene": 5.0}'),
  ('ambis-flingern', '{"profil": 3.0, "szene": 6.0}'),
  ('chocolate-city-altstadt', '{"programm": 5.0, "szene": 6.5}'),
  ('diamond-club-cocktailbar-duesseldorf-altstadt', '{"programm": 5.0, "szene": 6.0}'),
  ('graf-event-location-stadtmitte', '{"profil": 5.0, "szene": 7.5}'),
  ('knight-club-altstadt', '{"szene": 5.0}'),
  ('kuhstall-duesseldorf-altstadt', '{"programm": 3.0, "szene": 2.5}'),
  ('mahiki-club-duesseldorf-altstadt', '{"profil": 3.0, "szene": 4.5}'),
  ('revolution-nachtpalast-neuss', '{"szene": 7.0}'),
  ('rex-by-night-duesseldorf-stadtmitte', '{"profil": 3.0, "programm": 5.0, "szene": 4.5}'),
  ('samys-club-altstadt', '{"programm": 5.0, "szene": 6.5}'),
  ('smiley-club-duesseldorf-altstadt', '{"programm": 5.0, "szene": 4.5}'),
  ('zakk-flingern', '{"beliebtheit": 9.5, "profil": 7.5, "programm": 9.5, "szene": 7.0}')
) AS v(slug_v, hand)
WHERE o.slug = v.slug_v
  AND NOT coalesce(o.extras->'club_score_hand', '{}'::jsonb) @> v.hand::jsonb;

-- 2. Teilwerte halbe Schritte, Gesamt neu (wie orte_clubs_scores_namen_2026-12-23.sql, Teil 2)
WITH t AS (
  SELECT id,
    floor(coalesce((extras->'club_score_hand'->>'programm')::numeric, (extras->'club_score'->>'programm')::numeric, 0) * 2 + 0.5) / 2 AS programm,
    floor(coalesce((extras->'club_score_hand'->>'szene')::numeric, (extras->'club_score'->>'szene')::numeric, 0) * 2 + 0.5) / 2 AS szene,
    floor(coalesce((extras->'club_score_hand'->>'profil')::numeric, (extras->'club_score'->>'profil')::numeric, 0) * 2 + 0.5) / 2 AS profil,
    floor(coalesce((extras->'club_score_hand'->>'beliebtheit')::numeric, (extras->'club_score'->>'beliebtheit')::numeric, 0) * 2 + 0.5) / 2 AS beliebtheit,
    (SELECT coalesce(jsonb_agg(k ORDER BY k), '[]'::jsonb) FROM jsonb_object_keys(coalesce(extras->'club_score_hand', '{}'::jsonb)) AS k) AS hand
  FROM public.orte
  WHERE jsonb_typeof(extras->'club_score') = 'object' AND (typ = 'club' OR extras->>'auch_club' = 'true')
), g AS (
  SELECT t.*, greatest(1, least(10, floor(0.35 * programm + 0.15 * szene + 0.25 * profil + 0.25 * beliebtheit + 0.5)))::int AS gesamt
  FROM t
)
UPDATE public.orte o SET
  extras = jsonb_set(o.extras, '{club_score}',
    ((o.extras->'club_score') - 'hand') || jsonb_build_object(
      'programm', g.programm::float8, 'szene', g.szene::float8, 'profil', g.profil::float8,
      'beliebtheit', g.beliebtheit::float8, 'gesamt', g.gesamt)
    || CASE WHEN jsonb_array_length(g.hand) > 0 THEN jsonb_build_object('hand', g.hand) ELSE '{}'::jsonb END),
  qualitaets_score = CASE WHEN o.typ = 'club' THEN g.gesamt ELSE o.qualitaets_score END
FROM g WHERE o.id = g.id;

COMMIT;

-- Kontrolle: drei „ok“-Zeilen
SELECT CASE WHEN count(*) = 13 THEN 'ok' ELSE 'FEHLT (' || count(*) || ' von 13)' END || ' – 13 Clubs mit den neuen Handwerten' AS pruefung
FROM public.orte o JOIN (VALUES
  ('am-blankenwasser-neuss', '{"programm": 6.5, "szene": 5.0}'),
  ('ambis-flingern', '{"profil": 3.0, "szene": 6.0}'),
  ('chocolate-city-altstadt', '{"programm": 5.0, "szene": 6.5}'),
  ('diamond-club-cocktailbar-duesseldorf-altstadt', '{"programm": 5.0, "szene": 6.0}'),
  ('graf-event-location-stadtmitte', '{"profil": 5.0, "szene": 7.5}'),
  ('knight-club-altstadt', '{"szene": 5.0}'),
  ('kuhstall-duesseldorf-altstadt', '{"programm": 3.0, "szene": 2.5}'),
  ('mahiki-club-duesseldorf-altstadt', '{"profil": 3.0, "szene": 4.5}'),
  ('revolution-nachtpalast-neuss', '{"szene": 7.0}'),
  ('rex-by-night-duesseldorf-stadtmitte', '{"profil": 3.0, "programm": 5.0, "szene": 4.5}'),
  ('samys-club-altstadt', '{"programm": 5.0, "szene": 6.5}'),
  ('smiley-club-duesseldorf-altstadt', '{"programm": 5.0, "szene": 4.5}'),
  ('zakk-flingern', '{"beliebtheit": 9.5, "profil": 7.5, "programm": 9.5, "szene": 7.0}')
) AS v(slug_v, hand) ON o.slug = v.slug_v
WHERE o.extras->'club_score_hand' @> v.hand::jsonb
UNION ALL
SELECT CASE WHEN (extras->'club_score'->>'programm')::numeric = 9.5 AND (extras->'club_score'->>'szene')::numeric = 7
         AND (extras->'club_score'->>'profil')::numeric = 7.5 AND (extras->'club_score'->>'beliebtheit')::numeric = 9.5
         AND (extras->'club_score'->>'gesamt')::int = 9
       THEN 'ok' ELSE 'FEHLT' END || ' – zakk 9,5 / 7,0 / 7,5 / 9,5, Gesamt 9'
FROM public.orte WHERE slug = 'zakk-flingern'
UNION ALL
SELECT CASE WHEN (extras->'club_score'->>'gesamt')::int = 6 AND (extras->'club_score'->>'programm')::numeric = 6.5
       THEN 'ok' ELSE 'FEHLT' END || ' – Am Blankenwasser: Programm 6,5, Gesamt 6'
FROM public.orte WHERE slug = 'am-blankenwasser-neuss';
