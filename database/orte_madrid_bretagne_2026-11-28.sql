-- Café Madrid und Café de Bretagne (Auftraggeber, 28.11.2026)
-- 1) Café Madrid (Altstadt): Kneipen & Bars → Restaurants. typ_fest schützt vor den Einteilungs-Skripten.
--    Neue Adresse /guides/restaurants-cafes/cafe-madrid-altstadt, die alte Kneipen-Adresse antwortet danach mit 404
--    (eine Adresse je Ort, lib/pfad-pruefung.ts). Achtung: Wertung 6,9 liegt unter der 7,0-Regel für Restaurants –
--    die Auswahlseite würde es beim nächsten Speichern ausblenden, solange kein Wert ab 7 eingetragen ist.
-- 2) Café de Bretagne (Altstadt, schon Restaurant): dies.das-Wertung 7,2 statt 2,0 (Tippfehler)

begin;

update orte
set typ = 'restaurant',
    extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('typ_fest', true, 'vorher_typ', 'kneipe')
where id = 'a8729bdf-093d-417c-ba3f-12fc96ce39b2' and typ = 'kneipe';  -- Café Madrid

update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('ddd_wertung', 7.2, 'ddd_wertung_hand', 7.2)
where id = '49ad5469-9c6b-48af-9646-75ee603c92bb';  -- Café de Bretagne

commit;

-- Prüfung
select name, typ, aktiv, extras->'ddd_wertung' as wertung from orte
where id in ('a8729bdf-093d-417c-ba3f-12fc96ce39b2', '49ad5469-9c6b-48af-9646-75ee603c92bb');
