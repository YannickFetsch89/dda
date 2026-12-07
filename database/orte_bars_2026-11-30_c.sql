-- Kneipen & Bars, dritte 50 der Durchsicht (Auftraggeber, 30.11.2026)
-- 1) Pink Pepper (Steigenberger Icon Parkhotel): Kneipen & Bars → Restaurants, Küche „Fine Dining“
--    (google_primaertyp fine_dining_restaurant, vorher bar) und Preis „ab 100 € p. P.“ als Einschätzung der Redaktion
--    (Guide Michelin: Preisklasse €€€€) → Preisfilter „Fine Dining“.
-- 2) SECRETO tapas & vino: Kneipen & Bars → Restaurants, Küche „Spanisch“ (tapas_restaurant, vorher bar).
--    Beide: neue Adresse unter /guides/restaurants-cafes/…, die alte Kneipen-Adresse antwortet danach mit 404
--    (eine Adresse je Ort, lib/pfad-pruefung.ts). typ_fest schützt vor den Einteilungs-Skripten.
-- 3) Mcstar星麥克KTV → „Mcstar星麥克KTV Karaoke Bar“ (nur der Name, die Adresse /guides/kneipen-bars/mcstarktv-ratingen bleibt).
-- 4) Neue Texte und Kurztexte: Luna Bar, Mcstar, MindiBu, me and all lounge, OBK Der Salon, Pink Pepper, Pitcher,
--    Qunto, Second Home. Fakten geprüft 30.11.: Observatory Rooftop Bar im 13. Stock (ruby-hotels.com),
--    me and all Lounge im 11. Stock und Pink Pepper mit einem Michelin-Stern (guide.michelin.com). Sicherung vorher.
-- Wiederholbar.

begin;

update orte
set typ = 'restaurant',
    extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('typ_fest', true, 'vorher_typ', 'kneipe',
             'google_primaertyp', 'fine_dining_restaurant', 'vorher_primaertyp', 'bar',
             'preis_pp', jsonb_build_object('von', 100, 'bis', null, 'quelle', 'manuell'))
where id = 'c7742308-d211-4f2d-8201-5f313658f28d';  -- Pink Pepper

update orte
set typ = 'restaurant',
    extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('typ_fest', true, 'vorher_typ', 'kneipe',
             'google_primaertyp', 'tapas_restaurant', 'vorher_primaertyp', 'bar')
where id = 'f5a965a7-86a3-40e7-a9ec-3ca600d74880';  -- SECRETO tapas & vino

update orte set name = 'Mcstar星麥克KTV Karaoke Bar'
where id = '911ad94e-9880-4131-9ac4-c06c93b396b4';

create table if not exists public.orte_texte_sicherung_bars_2026_11_30_c as
select id, name, beschreibung, highlight, now() as gesichert_am from orte where false;
alter table public.orte_texte_sicherung_bars_2026_11_30_c enable row level security;
insert into public.orte_texte_sicherung_bars_2026_11_30_c (id, name, beschreibung, highlight, gesichert_am)
select id, name, beschreibung, highlight, now() from orte
where id in ('0f1f57ff-ae62-4a24-bf1d-27f2e100fcbc', '911ad94e-9880-4131-9ac4-c06c93b396b4', '2f62dd20-72e6-4b77-819a-5b3d483fd231',
             '10c76c58-1191-4edb-ac8e-6237573147e0', '50c51a49-c471-4b86-a26e-099525c9440c', 'c7742308-d211-4f2d-8201-5f313658f28d',
             '5e612ada-62ed-4176-9744-48714d30f5b8', '4c565eb6-7a02-4e34-9464-c2f9b40eead6', '6ee10976-3ea0-4fdc-8136-8c85f567d534')
  and not exists (select 1 from public.orte_texte_sicherung_bars_2026_11_30_c s where s.id = orte.id);

-- Luna Bar (Ruby Luna Hotel)
update orte set beschreibung = replace($t$Die **Luna Bar** gehört zum **Ruby Luna Hotel** an der Kasernenstraße, das in einem markanten Gebäude von 1962 untergebracht ist. Das eigentliche Highlight liegt ganz oben: Im **13. Stock** befindet sich die **Observatory Rooftop Bar** mit **Panoramablick über Düsseldorf**.

Bei gutem Wetter geht es hinaus auf die **Dachterrasse**, ein schöner Ort für einen Cocktail zum Sonnenuntergang.

Die Aussicht hat allerdings ihren Preis: Die Drinks liegen eher im **gehobenen Preisbereich**. Wer die Stadt einmal von oben erleben möchte, nimmt das gern in Kauf.$t$, chr(13), ''),
    highlight = 'Rooftop-Bar im 13. Stock des Ruby Luna Hotels mit Panoramablick über Düsseldorf.'
where id = '0f1f57ff-ae62-4a24-bf1d-27f2e100fcbc';

-- Mcstar星麥克KTV Karaoke Bar (Ratingen)
update orte set beschreibung = replace($t$Die **Mcstar星麥克KTV Karaoke Bar** in Ratingen ist eine beliebte **Karaoke-Bar** mit eigenen **Separees**, die man für sich und seine Gruppe **mieten** kann. So singt man ungestört im Kreis von Freunden statt vor einem ganzen Saal.

Die Räume sind modern eingerichtet und mit **Sound- und Lichttechnik** ausgestattet. Dazu gibt es Getränke, **Cocktails** und **asiatische Gerichte**.

Besonders beliebt ist das Mcstar für **Geburtstage**, **Junggesellenabschiede** und andere Feiern. Am Wochenende lohnt es sich, ein Separee vorab zu reservieren.$t$, chr(13), ''),
    highlight = 'Karaoke-Bar mit mietbaren Separees – ungestört singen mit Freunden, dazu Drinks und asiatische Küche.'
where id = '911ad94e-9880-4131-9ac4-c06c93b396b4';

-- MindiBu Biergarten (Vennhausen)
update orte set beschreibung = replace($t$Der **MindiBu Biergarten** am Kleinforst liegt im Grünen nahe dem **Unterbacher See** und ist ein entspanntes Ziel nach einem Ausflug oder einer Radtour. Es gibt **Bier vom Fass** und aus der Flasche, Softdrinks und bodenständige Speisen.

Ideal ist der Biergarten auch für **Familien**: Zum Gelände gehört ein **großer Sandbereich**, in dem die Kinder spielen können, während die Erwachsenen in Ruhe sitzen bleiben.

Die Sitzplätze sind großzügig verteilt, und **Fahrräder** lassen sich gut abstellen.$t$, chr(13), ''),
    highlight = 'Biergarten im Grünen nahe dem Unterbacher See – mit großem Sandbereich zum Spielen für Kinder.'
where id = '2f62dd20-72e6-4b77-819a-5b3d483fd231';

-- me and all lounge (Stadtmitte)
update orte set beschreibung = replace($t$Die **me and all lounge** liegt im **11. Stock** des me and all Hotels an der Immermannstraße, mitten im **Japanviertel**. Von hier oben hat man einen **tollen Blick über Düsseldorf**, abends ist er besonders schön.

Am besten reserviert man einen **Platz am Fenster**. Dazu gibt es **Cocktails**, eine gute **Gin-Auswahl** und eine Karte mit kleinen und größeren Gerichten.

Die Einrichtung ist gemütlich und stilvoll, und so passt die Lounge für einen Drink nach der Arbeit genauso wie für einen längeren Abend mit Aussicht.$t$, chr(13), ''),
    highlight = 'Lounge im 11. Stock mit weitem Blick über Düsseldorf – abends am schönsten am Fenster.'
where id = '10c76c58-1191-4edb-ac8e-6237573147e0';

-- OBK I Der Salon Weinbar (Oberkassel)
update orte set beschreibung = replace($t$**Der Salon** an der Oberkasseler Straße ist eine gemütliche **Weinbar** mit großer Auswahl an **offenen Weinen**, die deutlich über das Übliche hinausgeht. Das Team stellt die Weine gern vor und berät.

Wer hier nicht nur guten Wein trinken möchte, wird auch auf der **ausgewählten Speisekarte** fündig: Zur Wahl stehen **saisonale Gerichte** und **Desserts**, dazu kleine Snacks für zwischendurch.

Das Ambiente ist schön und wohnlich, ideal für einen entspannten Abend mit Wein und gutem Essen.$t$, chr(13), ''),
    highlight = 'Weinbar mit großer Auswahl offener Weine und ausgewählter Karte mit saisonalen Gerichten und Desserts.'
where id = '50c51a49-c471-4b86-a26e-099525c9440c';

-- Pink Pepper (Steigenberger Icon Parkhotel)
update orte set beschreibung = replace($t$Das **Pink Pepper** im **Steigenberger Icon Parkhotel** am Anfang der Königsallee ist in erster Linie ein **Fine-Dining-Restaurant**. Küchenchef **Benjamin Kriegel** kocht moderne Menüs aus regionalen und internationalen Produkten, der Guide Michelin hat das Restaurant mit einem **Stern** ausgezeichnet. Gegessen wird in einem Wintergarten mit Blick auf die Kö.

Dazu gehört eine elegante **Bar** mit fein gemixten **Cocktails**, viel Gold und tiefen Sesseln. Das Preisniveau ist **sehr gehoben**.

Für einen lockeren Abend mit Freunden ist das Pink Pepper weniger gedacht: Das Publikum ist überwiegend **gut situiert**, viele Gäste sind **geschäftlich unterwegs**. Wer dagegen einen besonderen Anlass feiern oder **wirklich einmal schick essen gehen** möchte, ist hier richtig.$t$, chr(13), ''),
    highlight = 'Sternerestaurant im Steigenberger Icon Parkhotel mit eleganter Bar – sehr gehoben, für besondere Anlässe.'
where id = 'c7742308-d211-4f2d-8201-5f313658f28d';

-- Pitcher (Oberbilker Allee)
update orte set beschreibung = replace($t$Der **Pitcher** an der Oberbilker Allee ist eine kleine **Rockkneipe mit eigener Bühne**. Hier finden **viele Konzerte und Live-Events** statt, von Tribute-Bands bis zu bekannteren Acts aus **Rock und Punk**.

Vor allem **am Wochenende** wird zu **Livemusik** gefeiert. Die Bühne ist nah am Publikum, und die Stimmung ist entsprechend gut. **Unter der Woche** läuft eher normaler **Barbetrieb**, dann geht es gemütlicher zu, mit **Billard, Kicker und Darts**.

Gespielt wird hauptsächlich **Rockmusik**. Wer die mag, ist hier genau richtig.$t$, chr(13), ''),
    highlight = 'Rockkneipe mit eigener Bühne: am Wochenende Konzerte und Livemusik, unter der Woche gemütlicher Barbetrieb.'
where id = '5e612ada-62ed-4176-9744-48714d30f5b8';

-- Qunto Cigars & Lounge (Pempelfort)
update orte set beschreibung = replace($t$**Qunto Cigars & Lounge** an der Liesegangstraße ist eine **edle Zigarrenlounge** im klassischen **Club-Stil**: Holzvertäfelung, **Chesterfield-Sessel**, Bücherregale und Kronleuchter prägen den Raum.

Eine klassische Bar ist das Qunto nicht, hier stehen die **Zigarren im Vordergrund**. Die Auswahl ist groß, es gibt auch **eigene Sorten**, und der Inhaber nimmt sich Zeit für die Beratung. Dazu passen Wein und andere Begleiter.

Hierher kommt, wer **wirklich gern Zigarre raucht** und sich dafür in Ruhe Zeit nehmen möchte.$t$, chr(13), ''),
    highlight = 'Edle Zigarrenlounge im Club-Stil – für alle, die wirklich gern Zigarre rauchen.'
where id = '4c565eb6-7a02-4e34-9464-c2f9b40eead6';

-- Second Home Rock Kneipe (Neuss)
update orte set beschreibung = replace($t$Die **Second Home Rock Kneipe** an der Further Straße in Neuss ist eine echte **Rockkneipe** mit familiärer Atmosphäre, und der Name ist Programm. Das Team ist herzlich, und auch unter den Gästen kommt man schnell ins Gespräch.

Regelmäßig finden hier **Rockkonzerte** statt. Dann wird die Kneipe zur Bühne, und es geht laut und ausgelassen zu.

An den übrigen Abenden läuft **Rockmusik** aus den Boxen, dazu gibt es eine große **Getränkeauswahl**. Eine eigene Küche gibt es nicht, Essen kann man sich aber bestellen.$t$, chr(13), ''),
    highlight = 'Familiäre Rockkneipe in Neuss mit häufigen Rockkonzerten und herzlichem Team.'
where id = '6ee10976-3ea0-4fdc-8136-8c85f567d534';

commit;

-- Prüfung 1: Pink Pepper und SECRETO sind Restaurants (sichtbar), Mcstar umbenannt
select name, typ, aktiv, qualitaets_score, extras->>'ddd_wertung' as wertung, extras->>'google_primaertyp' as primaertyp
from orte where id in ('c7742308-d211-4f2d-8201-5f313658f28d', 'f5a965a7-86a3-40e7-a9ec-3ca600d74880',
                       '911ad94e-9880-4131-9ac4-c06c93b396b4');

-- Prüfung 2: neun neue Texte mit Absätzen und fett, ohne \r (erwartet 9 / 9 / 0)
select count(*) as texte, count(*) filter (where beschreibung like '%**%' and beschreibung like E'%\n\n%') as mit_fett_absatz,
       count(*) filter (where beschreibung like '%' || chr(13) || '%') as mit_cr
from orte where id in ('0f1f57ff-ae62-4a24-bf1d-27f2e100fcbc', '911ad94e-9880-4131-9ac4-c06c93b396b4', '2f62dd20-72e6-4b77-819a-5b3d483fd231',
                       '10c76c58-1191-4edb-ac8e-6237573147e0', '50c51a49-c471-4b86-a26e-099525c9440c', 'c7742308-d211-4f2d-8201-5f313658f28d',
                       '5e612ada-62ed-4176-9744-48714d30f5b8', '4c565eb6-7a02-4e34-9464-c2f9b40eead6', '6ee10976-3ea0-4fdc-8136-8c85f567d534');
