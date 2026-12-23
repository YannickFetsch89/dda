-- Nachtrag events.ort_id für den Bestand (Plan docs/plan-locations-2026-11-18.md, 3.4, Deploy-Punkt 3)
-- Erzeugt am 2026-12-18 von `python -m pipeline.ort_zuordnung --sql` (nur lesend).
-- Wiederholbar: setzt nur Treffer, die vom gespeicherten Wert abweichen; schreibt nie NULL.
-- Ein zweiter Lauf des Skripts nach dem Ausführen erzeugt keine Änderung mehr.

-- Rheinterrasse (rheinterrasse-duesseldorf, spielstaette): 11 Events
UPDATE public.events SET ort_id = '2a53af82-0824-43cf-b56d-85554b59b92a' WHERE id IN ('487d4167-ab1a-4f5d-8ed2-ec85a8d0d263', 'eeda9dc2-0e10-4cf4-98c6-a8c3fa9ff427', '50ab04d2-74f7-4c47-ab63-089db3a78a4e', '12874024-aeda-4598-b200-2420936c84f7', 'fd48ef29-4dd5-4526-ba8b-a9b0272fa205', 'aeceaa9f-e573-4243-a7e2-3266cae18b73', 'b888ee2b-599a-4da9-a163-2baad90fd052', '493f0ec4-d6f3-40e3-940e-e95bc3314deb', '8571c928-3e58-4315-9d3f-87a3dee32850', '02af0086-a06c-4b95-b502-0499c8bc215d', '697c8d90-eb9f-4cc2-8876-552061aee8ed');
-- Paul-Janes-Stadion (paul-janes-stadion, spielstaette): 2 Events
UPDATE public.events SET ort_id = 'b780356c-d3c4-47aa-8d18-870b6372a1cf' WHERE id IN ('ce4664e8-242f-4241-adf9-ded1cb3ccd65', 'a079f3fe-ba7a-40c4-b66d-1d3078c6f9b2');

-- Kontrolle: Events mit ort_id je Typ des Orts
SELECT o.typ, count(*) FROM public.events e JOIN public.orte o ON o.id = e.ort_id GROUP BY o.typ ORDER BY 2 DESC;
