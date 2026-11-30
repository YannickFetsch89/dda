-- Kneipen & Bars: zwei Bars unter 7,0, gespeichert vor der 7,0-Regel für Bars (Auftraggeber, 30.11.2026)
-- 1) Brauerei im Füchschen: dies.das-Wertung 7,1 (bleibt im Guide, im Kneipen-Text als Hausbrauerei verlinkt)
-- 2) Die Blende (6,9): nach der Regel ausgeblendet (Zeile bleibt im Bestand, alte Adresse antwortet mit 404)
-- Wiederholbar.

begin;

update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('ddd_wertung', 7.1, 'ddd_wertung_hand', 7.1)
where id = 'ca8bc3dd-1998-4d3e-86a6-b2cec09ff3c5';   -- Brauerei im Füchschen

update orte
set aktiv = false,
    extras = coalesce(extras, '{}'::jsonb)
             || jsonb_build_object('ausgeblendet', jsonb_build_object('grund', 'dies.das-Wertung unter 7,0', 'regel', 'wertung',
                                                                      'datum', '2026-11-30'))
where id = '69ba35bf-6ba8-4a53-bbcf-0a6bbe3c2ebc';   -- Die Blende

commit;

-- Prüfung: keine sichtbare Bar unter 7,0 (erwartet 0)
select count(*) as unter_7 from orte
where typ = 'kneipe' and aktiv and qualitaets_score >= 7 and (extras->>'ddd_wertung')::numeric < 7;
