-- Auftraggeber, 30.11.2026
-- 1) Cuvée Flingern (Restaurant): dies.das-Wertung 8,7 (bisher 8,1). Unter 8,9 → kein Label „dies.das Empfehlung“.
-- 2) I AM LOVE (Düsseltal): aus den Imbissen entfernt, eher Eisdiele – wie die übrigen Eisdielen ausgeblendet
--    (eigener Eis-Guide später). Zeile bleibt im Bestand, die Seite antwortet danach mit 404.
-- Wiederholbar.

begin;

update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('ddd_wertung', 8.7, 'ddd_wertung_hand', 8.7)
where id = 'a9a8cc32-62ef-4607-935b-a75491f48e75';   -- Cuvée Flingern

update orte
set aktiv = false,
    extras = coalesce(extras, '{}'::jsonb)
             || jsonb_build_object('ausgeblendet', jsonb_build_object('grund', 'Eisdiele – eigener Eis-Guide später', 'datum', '2026-11-30'))
where id = 'ec8a0806-3b62-4694-9587-0947522fb644';   -- I AM LOVE

commit;

select name, typ, aktiv, extras->>'ddd_wertung' as wertung, extras->'ausgeblendet'->>'grund' as ausgeblendet from orte
where id in ('a9a8cc32-62ef-4607-935b-a75491f48e75', 'ec8a0806-3b62-4694-9587-0947522fb644');
