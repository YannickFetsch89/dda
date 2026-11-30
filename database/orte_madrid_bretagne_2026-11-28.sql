-- Café Madrid und Café de Bretagne (Auftraggeber, 28.11.2026)
-- 1) Café Madrid (Altstadt): Kneipen & Bars → Restaurants. typ_fest schützt vor den Einteilungs-Skripten.
--    Neue Adresse /guides/restaurants-cafes/cafe-madrid-altstadt, die alte Kneipen-Adresse antwortet danach mit 404
--    (eine Adresse je Ort, lib/pfad-pruefung.ts). Achtung: Wertung 6,9 liegt unter der 7,0-Regel für Restaurants –
--    Entscheidung 30.11.: 6,9 bleibt, Café Madrid wird ausgeblendet (Zeile bleibt im Bestand).
-- 2) Café de Bretagne (Altstadt, schon Restaurant): dies.das-Wertung 7,2 statt 2,0 (Tippfehler)

begin;

-- Café Madrid: Restaurant und – wie vom Auftraggeber entschieden (30.11.) – wegen Wertung 6,9 ausgeblendet.
-- Ohne „and typ = …“, damit die Datei auch nach einem ersten Lauf noch einmal ausgeführt werden kann.
update orte
set typ = 'restaurant',
    aktiv = false,
    extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('typ_fest', true, 'vorher_typ', 'kneipe',
             'ausgeblendet', jsonb_build_object('grund', 'dies.das-Wertung unter 7,0', 'regel', 'wertung', 'datum', '2026-11-30'))
where id = 'a8729bdf-093d-417c-ba3f-12fc96ce39b2';  -- Café Madrid

update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('ddd_wertung', 7.2, 'ddd_wertung_hand', 7.2)
where id = '49ad5469-9c6b-48af-9646-75ee603c92bb';  -- Café de Bretagne

commit;

-- Prüfung
select name, typ, aktiv, extras->'ddd_wertung' as wertung from orte
where id in ('a8729bdf-093d-417c-ba3f-12fc96ce39b2', '49ad5469-9c6b-48af-9646-75ee603c92bb');
