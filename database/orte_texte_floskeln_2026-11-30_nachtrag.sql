-- Nachtrag zu orte_texte_floskeln_2026-11-30.sql (30.11.2026): vier restliche Floskel-Sätze in Fami, La Turka by Seda und
-- Bar Lola in eigener Stimme. Ersetzt nur genau diese Sätze (replace), der übrige Text bleibt.
-- Bewusst unverändert: Bar Lola „… in den Bewertungen … Berichte über abweisende Türentscheidungen …“ (Bewertungs-Zitat,
-- als Tatsachenbehauptung rechtlich heikel). Wiederholbar.

begin;

update orte set beschreibung = replace(beschreibung,
  'Der Kaffee wird gelobt, etwa ein doppelter Espresso, und der **Chai Latte** ist schön gewürzt.',
  'Der Kaffee ist gut, etwa der doppelte Espresso, und der **Chai Latte** ist schön gewürzt.')
where name = 'Fami' and typ = 'cafe';

update orte set beschreibung = replace(replace(beschreibung,
  'Das Essen wird als geschmackvoll und schön angerichtet beschrieben, mit viel Liebe zubereitet und **authentisch im Geschmack**.',
  'Das Essen ist geschmackvoll und schön angerichtet, mit viel Liebe zubereitet und **authentisch im Geschmack**.'),
  'Ein Hauptgang wurde ausdrücklich als hervorragend gelobt, und auch die Vorspeisen kommen gut an, auch wenn sie eher schlicht gehalten sind.',
  'Die Hauptgänge überzeugen, und auch die Vorspeisen sind gut, wenn auch eher schlicht gehalten.')
where name = 'La Turka by Seda' and typ = 'restaurant';

update orte set beschreibung = replace(beschreibung,
  'Das Personal wird als sehr freundlich und aufmerksam beschrieben, sodass man sich schnell willkommen fühlt.',
  'Das Personal ist sehr freundlich und aufmerksam, sodass man sich schnell willkommen fühlt.')
where name = 'Bar Lola' and typ = 'kneipe';

commit;

-- Prüfung: erwartet 0 (keine der alten Formulierungen mehr)
select count(*) as rest from orte
where name in ('Fami', 'La Turka by Seda', 'Bar Lola')
  and (beschreibung like '%Der Kaffee wird gelobt%' or beschreibung like '%Das Essen wird als geschmackvoll%'
       or beschreibung like '%Hauptgang wurde ausdrücklich%' or beschreibung like '%Das Personal wird als sehr freundlich%');
