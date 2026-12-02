-- Imbisse nach dies.das-Wertung (Auftraggeber, 02.12.2026, nach Abschluss der Imbiss-Durchsicht)
-- Regel wie bei Cafés, Restaurants und Kneipen & Bars: Imbisse unter 7,0 erscheinen NICHT im Guide
-- (aktiv = false + Vermerk extras.ausgeblendet.regel = 'wertung'). Stand heute 34 Imbisse. Die Bild-Auswahlseite hält die
-- Regel beim Speichern ein (WERTUNG_REGEL_ARTEN mit „imbiss“; Wert ≥ 7 → wieder sichtbar). Wiederholbar.

begin;

update orte
set aktiv = false,
    extras = coalesce(extras, '{}'::jsonb)
             || jsonb_build_object('ausgeblendet', jsonb_build_object('grund', 'dies.das-Wertung unter 7,0', 'regel', 'wertung',
                                                                      'datum', '2026-12-02'))
where typ = 'imbiss'
  and aktiv = true
  and (extras->>'ddd_wertung')::numeric < 7
  and coalesce(extras->>'kindercafe', '') <> 'true';

commit;

-- Prüfung 1: heute ausgeblendete Imbisse (erwartet 34)
select count(*) as ausgeblendet from orte
where typ = 'imbiss' and extras->'ausgeblendet'->>'regel' = 'wertung' and extras->'ausgeblendet'->>'datum' = '2026-12-02';

-- Prüfung 2: Imbisse im Guide (aktiv, Score ≥ 7) – erwartet 66, keiner unter 7,0
select count(*) as im_guide, count(*) filter (where (extras->>'ddd_wertung')::numeric < 7) as unter_7
from orte where typ = 'imbiss' and aktiv and qualitaets_score >= 7;
