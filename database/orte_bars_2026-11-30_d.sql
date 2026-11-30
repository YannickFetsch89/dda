-- Kneipen & Bars, letzte Betriebe der Durchsicht (Auftraggeber, 30.11.2026)
-- 1) The funky Deli (Bilk): Kneipen & Bars → Restaurants (Wertung 8,5 bleibt → sichtbar, „dies.das Empfehlung“).
--    Neue Adresse /guides/restaurants-cafes/the-funky-deli-bilk, die alte Kneipen-Adresse antwortet danach mit 404
--    (eine Adresse je Ort, lib/pfad-pruefung.ts). typ_fest schützt vor den Einteilungs-Skripten.
-- 2) Neue Texte: The Brothers (Billard), The funky Deli (ohne einzelne Tagesgerichte), Tumult (Weinbar mit kleiner Karte),
--    Zum Goldenen Einhorn (bewusst Kneipe, vielseitig: auch Bar, Restaurant, guter Kaffee). Sicherung vorher.
-- Wiederholbar.

begin;

update orte
set typ = 'restaurant',
    extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('typ_fest', true, 'vorher_typ', 'kneipe')
where id = '49c7633c-cc38-42af-94b4-21c688200ada';  -- The funky Deli

-- Zum Goldenen Einhorn bleibt bewusst Kneipe
update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('unterart', 'kneipe', 'unterart_fest', true)
where id = 'aa809067-b83c-4ff7-9e39-0dc64389be8f';

create table if not exists public.orte_texte_sicherung_bars_2026_11_30_d as
select id, name, beschreibung, highlight, now() as gesichert_am from orte where false;
alter table public.orte_texte_sicherung_bars_2026_11_30_d enable row level security;
insert into public.orte_texte_sicherung_bars_2026_11_30_d (id, name, beschreibung, highlight, gesichert_am)
select id, name, beschreibung, highlight, now() from orte
where id in ('c6597f3d-55d2-4832-9697-9cf6741f5256', '49c7633c-cc38-42af-94b4-21c688200ada', 'fd9774fa-7037-4d31-96a8-ad747a1bede8',
             'aa809067-b83c-4ff7-9e39-0dc64389be8f')
  and not exists (select 1 from public.orte_texte_sicherung_bars_2026_11_30_d s where s.id = orte.id);

-- The Brothers Cocktailbar (Oberbilk)
update orte set beschreibung = replace($t$**The Brothers Cocktailbar** an der Kölner Straße in Oberbilk ist eine entspannte **Cocktailbar** für einen Abend mit Freunden oder spontan zu zweit. Die **Cocktails** sind lecker, im Hintergrund läuft gute Musik, und das Team ist herzlich und aufmerksam.

Wer zwischendurch etwas anderes machen möchte, spielt eine Runde **Billard**. Der Tisch gehört hier fest zum Abend.

Auch zum Essen gibt es etwas. Wer einmal da war, bleibt oft länger als geplant.$t$, chr(13), ''),
    highlight = 'Cocktailbar in Oberbilk mit Billardtisch, guter Musik und herzlichem Team.'
where id = 'c6597f3d-55d2-4832-9697-9cf6741f5256';

-- The funky Deli (Bilk)
update orte set beschreibung = replace($t$**The funky Deli** an der Brunnenstraße in Bilk ist ein kleines Lokal, in dem **gutes Essen und guter Wein** zusammenkommen. Die Atmosphäre ist modern und stilvoll, und man fühlt sich schnell wohl.

Gegessen werden **kleine Gerichte zum Teilen** mit kreativen Ideen und klarer Handschrift. Wer verschiedene Richtungen probieren möchte, wählt das **Degustationsmenü**. Dazu gibt es eine große, gut sortierte **Weinauswahl**, und der Service berät gern.

Ideal für einen Abend zu zweit oder in kleiner Runde.$t$, chr(13), ''),
    highlight = 'Kleine, kreative Gerichte zum Teilen, ein Degustationsmenü und eine große Weinauswahl.'
where id = '49c7633c-cc38-42af-94b4-21c688200ada';

-- Tumult Wein & Delikatessen Bar (Derendorf)
update orte set beschreibung = replace($t$Das **Tumult** an der Tannenstraße in Derendorf ist eine **Weinbar** mit **kleiner Speisekarte**. Im Mittelpunkt steht der **Wein**, dazu gibt es hochwertig angerichtete Gerichte mit ungewöhnlichen Kombinationen, und auch für Vegetarier ist etwas dabei.

Das Ambiente ist gemütlich, und das Kochteam kommt gern mit den Gästen ins Gespräch und erzählt etwas zu den Gerichten.

Ideal für einen entspannten Abend mit Wein, kleinen Tellern und guten Gesprächen.$t$, chr(13), ''),
    highlight = 'Weinbar mit kleiner, kreativer Speisekarte und einem Kochteam, das gern mit den Gästen ins Gespräch kommt.'
where id = 'fd9774fa-7037-4d31-96a8-ad747a1bede8';

-- Zum Goldenen Einhorn (Altstadt)
update orte set beschreibung = replace($t$**Zum Goldenen Einhorn** auf der Ratinger Straße ist ein **vielseitiger Betrieb** in **urigem Kneipenambiente**. Im Guide steht es bei den Kneipen, ebenso gut passt es aber als **Bar** oder **Restaurant**, und auch wer einen **guten Kaffee** sucht, ist hier richtig.

Drinnen sorgen Tische und Stühle aus unbehandeltem Holz und Kronleuchter für Gemütlichkeit. Auf der Karte stehen **Frühstück**, **Hausmannskost**, ein Mittagstisch und **Kuchen**.

Im Sommer stehen Tische und Bänke draußen auf der **Ratinger Straße**, und ein kleiner **Biergarten** gehört ebenfalls dazu.$t$, chr(13), ''),
    highlight = 'Kneipe, Bar und Restaurant zugleich, in urigem Ambiente – mit Frühstück, Kuchen und gutem Kaffee.'
where id = 'aa809067-b83c-4ff7-9e39-0dc64389be8f';

commit;

-- Prüfung 1: The funky Deli ist Restaurant und sichtbar
select name, typ, aktiv, qualitaets_score, extras->>'ddd_wertung' as wertung from orte
where id = '49c7633c-cc38-42af-94b4-21c688200ada';

-- Prüfung 2: vier neue Texte mit Absätzen und fett, ohne \r (erwartet 4 / 4 / 0)
select count(*) as texte, count(*) filter (where beschreibung like '%**%' and beschreibung like E'%\n\n%') as mit_fett_absatz,
       count(*) filter (where beschreibung like '%' || chr(13) || '%') as mit_cr
from orte where id in ('c6597f3d-55d2-4832-9697-9cf6741f5256', '49c7633c-cc38-42af-94b4-21c688200ada',
                       'fd9774fa-7037-4d31-96a8-ad747a1bede8', 'aa809067-b83c-4ff7-9e39-0dc64389be8f');
