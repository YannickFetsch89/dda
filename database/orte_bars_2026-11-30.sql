-- Kneipen & Bars, erste 50 der Durchsicht (Auftraggeber, 30.11.2026)
-- 1) ARIA - Café Food Bar (Hassels): Kneipen & Bars → Restaurants, dies.das-Wertung 8,2 (steht schon).
--    Neue Adresse /guides/restaurants-cafes/aria-cafe-food-bar-hassels, die alte Kneipen-Adresse antwortet danach
--    mit 404 (eine Adresse je Ort, lib/pfad-pruefung.ts). typ_fest schützt vor den Einteilungs-Skripten.
-- 2) Brauerei Kürzer (Altstadt, Kurze Straße): Unterart Kneipe statt Brauhaus. Die eigentliche Brauerei ist
--    Brauerei Kürzer Flingern – dort bleibt alles. unterart_fest: Einordnungs-Skripte lassen die Unterart stehen.
-- 3) Brauhaus Joh. Albrecht (Lörick): ist schon Brauhaus, wird nur festgeschrieben.
-- 4) Neue Texte: BALLABALLA Bar, Bar & Smokers Lounge, Bayes Cocktailbar, Bei Bobby, Concept Riesling
--    (dazu passende Kurztexte für BALLABALLA, Smokers Lounge, Bayes und Concept Riesling). Sicherung vorher.
-- Wiederholbar: kein Schritt hängt vom vorherigen Zustand ab.

begin;

-- 1) ARIA
update orte
set typ = 'restaurant',
    extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('typ_fest', true, 'vorher_typ', 'kneipe',
             'ddd_wertung', 8.2, 'ddd_wertung_hand', 8.2)
where id = 'c6f223ed-8b9f-4e95-a3a8-d1fea57a3f4f';  -- ARIA - Café Food Bar

-- 2) + 3) Unterarten festschreiben
update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('unterart', 'kneipe', 'unterart_fest', true)
where id = '92314b8e-e7b0-4954-a7e3-7c679ed59466';  -- Brauerei Kürzer (Altstadt)

update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('unterart', 'brauhaus', 'unterart_fest', true)
where id = '37e08366-679b-4be8-840b-d2e562d1e67c';  -- Brauhaus Joh. Albrecht

-- 4) Texte – Sicherung
create table if not exists public.orte_texte_sicherung_bars_2026_11_30 as
select id, name, beschreibung, highlight, now() as gesichert_am from orte where false;
alter table public.orte_texte_sicherung_bars_2026_11_30 enable row level security;
insert into public.orte_texte_sicherung_bars_2026_11_30 (id, name, beschreibung, highlight, gesichert_am)
select id, name, beschreibung, highlight, now() from orte
where id in ('ba0398d1-e777-4e14-b7df-42457922f2a7', '68e164a5-92ca-4ac8-b991-562cd0e5b6e4', 'ef3d4cb2-5659-46ba-9c6b-4242fd09e2cc',
             '602087cd-a16f-42d5-b7cb-b9f0d2e8dc23', '0c96e368-031f-464f-a841-fdf21539fcbc')
  and not exists (select 1 from public.orte_texte_sicherung_bars_2026_11_30 s where s.id = orte.id);

-- BALLABALLA Bar (Pempelfort)
update orte set beschreibung = replace($t$In der **BALLABALLA Bar** an der Derendorfer Straße dreht sich fast alles um **Tischtennis**. Profi-Turniere gibt es hier nicht: Gespielt wird **ganz locker mit Freunden**, an Platten für zwei bis sechs Personen oder in der **Rundlauf-Suite**, in der bis zu acht Leute um die Platte laufen.

Neben den Platten gibt es **Cocktails** und andere Drinks, Musik und viel Platz. Ob man seit Jahren keinen Schläger mehr in der Hand hatte oder jeden Ballwechsel gewinnen will, ist egal: Im Vordergrund stehen **Spaß und gute Laune**, nicht das Ergebnis.

Regelmäßig stehen **Rundlauf-Partys**, Community-Treffen und Disco-Abende auf dem Programm. Gegründet hat die Bar **Alain Bieber**, zuvor künstlerischer Leiter des NRW-Forums.$t$, chr(13), ''),
    highlight = 'Tischtennis zum lockeren Zocken – mit Rundlauf, Drinks und viel Spaß statt Turnierernst.'
where id = 'ba0398d1-e777-4e14-b7df-42457922f2a7';

-- Bar & Smokers Lounge (Breidenbacher Hof)
update orte set beschreibung = replace($t$Die **Bar & Smokers Lounge** liegt in der **ersten Etage des Breidenbacher Hofs** an der Königsallee und gehört zu den luxuriösesten Adressen der Stadt für einen Drink. Das Preisniveau ist entsprechend **sehr gehoben**.

Besonderheit ist die **Smokers Lounge**: Hier lassen sich **Zigarren** direkt vor Ort kaufen und gleich in Ruhe rauchen. Dazu passen fein gemixte **Cocktails** und ausgesuchte Spirituosen, serviert von einem aufmerksamen, professionellen Team.

Das Publikum ist überwiegend **gut situiert und geschäftlich unterwegs**. Für einen ausgelassenen Abend mit Freunden ist die Bar weniger gedacht, wohl aber für Abende, an denen man **wirklich einmal schick ausgehen** möchte.$t$, chr(13), ''),
    highlight = 'Luxuriöse Hotelbar im Breidenbacher Hof – mit Zigarren zum Kaufen und Rauchen vor Ort.'
where id = '68e164a5-92ca-4ac8-b991-562cd0e5b6e4';

-- Bayes Cocktailbar (Flingern)
update orte set beschreibung = replace($t$Die **Bayes Cocktailbar** an der Dorotheenstraße in Flingern ist eine kleine, gemütlich eingerichtete Bar mit **großer Auswahl**: Schon das gut gefüllte Rückbuffet zeigt, was alles möglich ist. Die **Cocktails** werden frisch gemixt, dazu gibt es Bier, Wein und kleine Gerichte.

Wer sich nicht entscheiden kann, bekommt eine gute **Beratung an der Theke**, und auch individuelle Wünsche werden gern umgesetzt. Am Wochenende lohnt sich eine Reservierung.

Wer selbst einmal mixen möchte, kann einen **Cocktail-Workshop** buchen und dort lernen, Drinks selbst zuzubereiten – eine schöne Idee für Gruppen. Außerdem bietet die Bar **mobile Events** an: Dann kommt die Cocktailbar direkt zu Feiern und Veranstaltungen vor Ort.$t$, chr(13), ''),
    highlight = 'Frisch gemixte Cocktails, Workshops zum Selbermixen und eine mobile Bar für Feiern vor Ort.'
where id = 'ef3d4cb2-5659-46ba-9c6b-4242fd09e2cc';

-- Bei Bobby (Derendorf)
update orte set beschreibung = replace($t$**Bei Bobby** ist eine **urige, authentische Nachbarschaftskneipe** in Derendorf, wie man sie in Düsseldorf schätzt: herzlich, unkompliziert und ohne Schnickschnack. Der Service ist freundlich, und das **Bier kommt frisch gezapft** auf den Tisch.

Bei wichtigen Spielen läuft **Live-Fußball**, auch die Fortuna wird hier verfolgt. Dann ist die Stimmung besonders gut, und man kommt schnell mit den Leuten am Nebentisch ins Gespräch.

**Essen** gibt es nicht an jedem Abend, und die Auswahl an **vegetarischen Gerichten** ist begrenzt. Wer vor allem zum Essen kommen möchte, fragt am besten vorher nach. Für einen gemütlichen Abend in einer echten **Stadtteilkneipe** ist man hier genau richtig.$t$, chr(13), '')
where id = '602087cd-a16f-42d5-b7cb-b9f0d2e8dc23';

-- Concept Riesling (Carlsplatz)
update orte set beschreibung = replace($t$**Concept Riesling** ist keine klassische Bar, sondern ein **kleiner Stand auf dem Carlsplatz**, dem Markt am Rand der Altstadt. Im Container wartet eine **sehr gute Weinauswahl**, und die Mitarbeiter beraten kompetent, wenn man noch nicht weiß, was ins Glas soll.

Die Weine gibt es **zum Mitnehmen** oder zum Trinken vor Ort. Getrunken wird **im Stehen am Stehtisch**: Wer Glück hat, findet einen freien Platz, sonst nimmt man das Glas mit in das Markttreiben.

Rundherum bieten die Marktstände reichlich Auswahl zum Essen, sodass sich ein Glas Wein gut mit einem **Bummel über den Carlsplatz** verbinden lässt.$t$, chr(13), ''),
    highlight = 'Weinstand auf dem Carlsplatz: sehr gute Auswahl zum Mitnehmen oder für ein Glas am Stehtisch.'
where id = '0c96e368-031f-464f-a841-fdf21539fcbc';

commit;

-- Prüfung 1: ARIA ist Restaurant (8,2), Kürzer Altstadt Kneipe, Joh. Albrecht Brauhaus
select name, typ, aktiv, extras->>'ddd_wertung' as wertung, extras->>'unterart' as unterart, extras->>'unterart_fest' as fest
from orte where id in ('c6f223ed-8b9f-4e95-a3a8-d1fea57a3f4f', '92314b8e-e7b0-4954-a7e3-7c679ed59466',
                       '37e08366-679b-4be8-840b-d2e562d1e67c');

-- Prüfung 2: fünf neue Texte mit Absätzen und fett, ohne \r (erwartet 5 / 5 / 0)
select count(*) as texte, count(*) filter (where beschreibung like '%**%' and beschreibung like E'%\n\n%') as mit_fett_absatz,
       count(*) filter (where beschreibung like '%' || chr(13) || '%') as mit_cr
from orte where id in ('ba0398d1-e777-4e14-b7df-42457922f2a7', '68e164a5-92ca-4ac8-b991-562cd0e5b6e4',
                       'ef3d4cb2-5659-46ba-9c6b-4242fd09e2cc', '602087cd-a16f-42d5-b7cb-b9f0d2e8dc23',
                       '0c96e368-031f-464f-a841-fdf21539fcbc');
