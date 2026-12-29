-- Club-Guide: Handwerte im Club-Score, alle Teilwerte auf ,0/,5, kürzere Namen (Auftraggeber 23.12.2026)
-- Nach dem Deploy ausführen (die Website zeigt dann „7,0“; Python rechnet ab dem Deploy genauso, sodass der Neulauf
-- nach jedem Scraper-Lauf – main.py → scores_neu – nichts zurückdreht). Wiederholbar.
--
-- 1. extras.club_score_hand: von Hand gesetzte Teilwerte, gehen der Berechnung vor (scraper/orte/clubs_profil.py).
-- 2. Alle Club-Scores: Teilwerte floor(x*2+0.5)/2 (Handwert vor berechnetem Wert), Gesamt aus den gerundeten Teilen
--    (35 % Programm, 15 % Szene, 25 % Profil, 25 % Beliebtheit, halbe aufwärts, 1–10). qualitaets_score nur bei
--    typ = club (bei auch_club-Orten wie Schleuse Zwei gilt der Score des eigenen Hubs).
-- 3. Namen ohne „Düsseldorf“ und ohne „Club“ (außer Diamond Club & Cocktailbar, Samy’s Club, Kö Club). Slugs bleiben
--    (keine neuen URLs). Der Abgleich mit dem Eventkalender ignoriert „Düsseldorf“/„Club“ ohnehin (ort_schluessel).
--    102 Club bleibt (Auftraggeber 23.12.: „102“ allein träfe im Kalender nur noch exakt „102“).

BEGIN;

-- 1. Handwerte
UPDATE public.orte o SET extras = o.extras || jsonb_build_object('club_score_hand', v.hand::jsonb)
FROM (VALUES
  ('kulturschlachthof-r25', '{"programm": 8.5, "profil": 7.5}'),
  ('schleuse-zwei-s2-hafen', '{"beliebtheit": 7.0, "szene": 7.0}'),
  ('zakk-flingern', '{"szene": 7.5}'),
  ('ratinger-hof-duesseldorf-altstadt', '{"szene": 5.5}'),
  ('rudas-studios-club-lierenfeld', '{"szene": 6.5}')
) AS v(slug_v, hand)
WHERE o.slug = v.slug_v AND o.extras->'club_score_hand' IS DISTINCT FROM v.hand::jsonb;

-- 2. Teilwerte halbe Schritte, Gesamt neu
WITH t AS (
  SELECT id, typ,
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

-- 3. Namen (nur Orte im Club-Guide, per Slug)
UPDATE public.orte o SET name = v.neu
FROM (VALUES
  ('diamond-club-cocktailbar-duesseldorf-altstadt', 'Diamond Club & Cocktailbar'),
  ('knight-club-altstadt', 'Knight'),
  ('kuhstall-duesseldorf-altstadt', 'Kuhstall'),
  ('koe-club-duesseldorf-friedrichstadt', 'Kö Club'),
  ('mahiki-club-duesseldorf-altstadt', 'Mahiki'),
  ('nachtresidenz-duesseldorf-pempelfort', 'Nachtresidenz'),
  ('queenz-club-stadtmitte', 'QUEENZ'),
  ('ratinger-hof-duesseldorf-altstadt', 'Ratinger Hof'),
  ('rex-by-night-duesseldorf-stadtmitte', 'REX by Night'),
  ('rudas-studios-club-lierenfeld', 'Rudas Studios'),
  ('samys-club-altstadt', 'Samy’s Club'),
  ('smiley-club-duesseldorf-altstadt', 'Smiley'),
  ('stahlwerk-duesseldorf-lierenfeld', 'Stahlwerk'),
  ('sub-duesseldorf-friedrichstadt', 'SUB')
) AS v(slug_v, neu)
WHERE o.slug = v.slug_v AND o.typ = 'club' AND o.name IS DISTINCT FROM v.neu;

COMMIT;

-- Kontrolle: vier „ok“-Zeilen
SELECT CASE WHEN count(*) = 5 THEN 'ok' ELSE 'FEHLT' END || ' – 5 Clubs mit Handwerten' AS pruefung
FROM public.orte WHERE jsonb_typeof(extras->'club_score_hand') = 'object'
  AND slug IN ('kulturschlachthof-r25', 'schleuse-zwei-s2-hafen', 'zakk-flingern', 'ratinger-hof-duesseldorf-altstadt', 'rudas-studios-club-lierenfeld')
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FEHLT (' || count(*) || ')' END || ' – keine krummen Teilwerte mehr'
FROM public.orte, LATERAL (VALUES ('programm'), ('szene'), ('profil'), ('beliebtheit')) AS teil(k)
WHERE jsonb_typeof(extras->'club_score') = 'object' AND (typ = 'club' OR extras->>'auch_club' = 'true')
  AND (extras->'club_score'->>k)::numeric * 2 <> floor((extras->'club_score'->>k)::numeric * 2)
UNION ALL
SELECT CASE WHEN szene = 7.5 AND gesamt = 9 THEN 'ok' ELSE 'FEHLT' END || ' – zakk: Szene 7,5, Gesamt 9'
FROM (SELECT (extras->'club_score'->>'szene')::numeric AS szene, (extras->'club_score'->>'gesamt')::int AS gesamt
      FROM public.orte WHERE slug = 'zakk-flingern') z
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FEHLT (' || count(*) || ')' END || ' – keine Club-Namen mehr mit „Düsseldorf“'
FROM public.orte WHERE typ = 'club' AND aktiv AND name ILIKE '%düsseldorf%' AND jsonb_typeof(extras->'club_score') = 'object'
  AND extras->'club'->>'passt' = 'true' AND NOT (extras ? 'kein_club');
