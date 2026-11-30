-- Küche nach Wegfall der Google-Einordnung „vegan/vegetarisch“ (Auftraggeber, 30.11.2026)
-- Die Website zeigt „Vegan & Vegetarisch“ ab dem nächsten Deploy nur noch für Orte mit extras.fleischlos (Auswahlseite,
-- Reiter „Vegan/Vegetarisch?“). Zwei Orte hätten danach gar keine Küche mehr, weil Google sie fälschlich so führt:
--   Pizzeria Trattoria La Ruota → Italienisch, Orient Restaurant Neuss (Imbiss) → Orientalisch.
-- vorher_primaertyp hält Googles Wert fest. Der Google-Abgleich (google_places.py) überschreibt google_primaertyp nicht.
-- Wiederholbar.

begin;

update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('google_primaertyp', 'italian_restaurant',
             'vorher_primaertyp', 'vegetarian_restaurant')
where id = '69bab8df-0cf3-4c85-8800-418024c614d9';   -- Pizzeria Trattoria La Ruota

update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('google_primaertyp', 'middle_eastern_restaurant',
             'vorher_primaertyp', 'vegan_restaurant')
where id = 'a2b8d47f-eb8f-40a8-baaa-bca1bdc72ad8';   -- Orient Restaurant Neuss

commit;

select name, extras->>'google_primaertyp' as primaertyp from orte
where id in ('69bab8df-0cf3-4c85-8800-418024c614d9', 'a2b8d47f-eb8f-40a8-baaa-bca1bdc72ad8');
