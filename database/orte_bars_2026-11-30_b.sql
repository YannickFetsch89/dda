-- Kneipen & Bars, zweite 50 der Durchsicht (Auftraggeber, 30.11.2026)
-- 1) Haus Rheingarten (Golzheim): Kneipen & Bars → Restaurants (Wertung 7,5 bleibt, also weiter sichtbar).
--    Neue Adresse /guides/restaurants-cafes/haus-rheingarten-golzheim, die alte Kneipen-Adresse antwortet danach
--    mit 404 (eine Adresse je Ort, lib/pfad-pruefung.ts). typ_fest schützt vor den Einteilungs-Skripten.
-- 2) Neue Texte und Kurztexte: Déjà vu Bar – SKY, Engel Rockbar, Freie Tankstelle – Trommel, Fridays, Janot's.
--    Fridays bleibt unsichtbar, bis es eine Wertung ab 7,0 bekommt (gerechnet 6,4). Sicherung vorher.
-- Wiederholbar.

begin;

update orte
set typ = 'restaurant',
    extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('typ_fest', true, 'vorher_typ', 'kneipe')
where id = '69e26180-296e-4cd4-88ed-32c6edfac9e4';  -- Haus Rheingarten

create table if not exists public.orte_texte_sicherung_bars_2026_11_30_b as
select id, name, beschreibung, highlight, now() as gesichert_am from orte where false;
alter table public.orte_texte_sicherung_bars_2026_11_30_b enable row level security;
insert into public.orte_texte_sicherung_bars_2026_11_30_b (id, name, beschreibung, highlight, gesichert_am)
select id, name, beschreibung, highlight, now() from orte
where id in ('451f24f9-7802-4e19-8776-3f3dfc8c1854', 'c68b379f-8409-40a5-8487-837138a814bd', 'c614786f-afd3-4ad5-b232-37d4ac49af83',
             'e2b7ce22-de26-463f-aeae-c670d8fd1e14', '7d76d683-9b5e-49f5-a03c-9d72c3081d0b')
  and not exists (select 1 from public.orte_texte_sicherung_bars_2026_11_30_b s where s.id = orte.id);

-- Déjà vu Bar – SKY (Ratingen)
update orte set beschreibung = replace($t$Die **Déjà vu Bar – SKY** an der Bahnstraße in Ratingen ist eine **schlichte Sportkneipe**: Mehrere **Fernseher**, **Dartautomaten** und eine einfache Einrichtung prägen das Bild. Ein Design-Highlight ist der Laden nicht, will er aber auch gar nicht sein.

Dafür sind die Leute nett, und es ist alles da, was man für einen **Sportabend** braucht: Die Spiele laufen auf den Bildschirmen, und zwischendurch geht es an die **Dartscheibe**.

Wer mit Freunden ein Spiel schauen und dabei ein Bier trinken möchte, ist hier richtig. Die Zahl der Sitzplätze ist überschaubar, deshalb lohnt es sich, nicht zu spät zu kommen.$t$, chr(13), ''),
    highlight = 'Schlichte Sportkneipe mit Fernsehern und Darts – nette Leute und alles da für einen Sportabend.'
where id = '451f24f9-7802-4e19-8776-3f3dfc8c1854';

-- Engel Rockbar (Altstadt)
update orte set beschreibung = replace($t$Die **Engel Rockbar** auf der Bolkerstraße ist eine **rustikale Rockkneipe** mit verzierter **Holzbar** und ausgelassener **Partystimmung**. Aus den Boxen kommt laute Musik von **Rock über Metal bis Punk**, dazu gibt es Bier und Drinks, und ab und zu stehen auch **Livekonzerte** auf dem Programm.

Wer Rock mag, kann hier viel Spaß haben und trifft schnell auf **Gleichgesinnte**. Der Abend dauert dann gern mal etwas länger.

Eins sollte man aber wissen: Die Engel Rockbar lebt von ihrer Musik. Hierher kommt man am besten nur, wenn Rock **wirklich die eigene Musikrichtung** ist. Wer damit wenig anfangen kann oder einen ruhigen Abend sucht, ist woanders besser aufgehoben.$t$, chr(13), ''),
    highlight = 'Rustikale Rockkneipe mit verzierter Holzbar und Partystimmung – ein Abend für alle, die Rock lieben.'
where id = 'c68b379f-8409-40a5-8487-837138a814bd';

-- Freie Tankstelle – Trommel (Ratingen)
update orte set beschreibung = replace($t$Die **Freie Tankstelle – Trommel** an der Lintorfer Straße ist seit **mehr als 40 Jahren** in Ratingen bekannt und beliebt. Sie ist eine **ehrliche Kneipe ohne viel Schnickschnack**: Bier vom Fass, freundliches Personal und ein gemischtes Publikum aus ganz unterschiedlichen Altersgruppen.

Regelmäßig gibt es **Live-Musik**. An diesen Abenden wird es voll, und die Stimmung steigt.

An den übrigen Abenden ist die Trommel ein entspannter **Treffpunkt** für ein Bier nach Feierabend oder einen längeren Abend mit Freunden.$t$, chr(13), ''),
    highlight = 'Seit über 40 Jahren in Ratingen beliebt: ehrliche Kneipe ohne Schnickschnack, mit regelmäßiger Live-Musik.'
where id = 'c614786f-afd3-4ad5-b232-37d4ac49af83';

-- Fridays Bar & Eventlocation (Neuss)
update orte set beschreibung = replace($t$**Fridays** an der Büttger Straße in Neuss ist **Bar und Eventlocation** zugleich. Wichtig vorab: Weil hier sehr häufig **geschlossene Veranstaltungen** stattfinden, sollte man **vor dem Besuch nachsehen, ob die Bar geöffnet** ist.

Gefeiert wird bei Fridays vieles, von **privaten Partys** über **Firmenevents** bis zu **Hochzeiten**. Zur Location gehört ein **Garten**, der sich auch für eine freie Trauung eignet.

Wer eine Location für die eigene Feier sucht, sollte sich Fridays merken: Das Team kümmert sich um die Organisation, von der ersten Anfrage bis zum Fest.$t$, chr(13), ''),
    highlight = 'Bar und Eventlocation in Neuss – vorher nachsehen, ob geöffnet ist, denn oft finden geschlossene Feiern statt.'
where id = 'e2b7ce22-de26-463f-aeae-c670d8fd1e14';

-- Janot's Bar Bistrot (Flingern)
update orte set beschreibung = replace($t$**Janot's Bar Bistrot** an der Flurstraße in Flingern ist in erster Linie eine **Bar**: unkompliziert, urig und mit einem Hauch **französischem Bistro**. Es gibt eine gute **Weinauswahl** und **Cocktails**, und an lauen Abenden sitzt man draußen.

Wer hier auch gut essen möchte, wird auf der **kleinen Karte** fündig: Zur Auswahl stehen **Sushi**, **Brot** und **Feinkost**, ideal zum Teilen bei einem Glas Wein.

Besonders gemütlich sind die **Plätze auf der Fensterbank**. Der Laden ist gut besucht, eine Reservierung lohnt sich.$t$, chr(13), ''),
    highlight = 'Bar mit Bistro-Flair, guter Weinauswahl und kleiner Karte mit Sushi, Brot und Feinkost.'
where id = '7d76d683-9b5e-49f5-a03c-9d72c3081d0b';

commit;

-- Prüfung 1: Haus Rheingarten ist Restaurant und sichtbar (aktiv, Score 7, Wertung 7,5)
select name, typ, aktiv, qualitaets_score, extras->>'ddd_wertung' as wertung from orte
where id = '69e26180-296e-4cd4-88ed-32c6edfac9e4';

-- Prüfung 2: fünf neue Texte mit Absätzen und fett, ohne \r (erwartet 5 / 5 / 0)
select count(*) as texte, count(*) filter (where beschreibung like '%**%' and beschreibung like E'%\n\n%') as mit_fett_absatz,
       count(*) filter (where beschreibung like '%' || chr(13) || '%') as mit_cr
from orte where id in ('451f24f9-7802-4e19-8776-3f3dfc8c1854', 'c68b379f-8409-40a5-8487-837138a814bd',
                       'c614786f-afd3-4ad5-b232-37d4ac49af83', 'e2b7ce22-de26-463f-aeae-c670d8fd1e14',
                       '7d76d683-9b5e-49f5-a03c-9d72c3081d0b');
