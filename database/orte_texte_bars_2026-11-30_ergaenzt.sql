-- Kneipen & Bars: fehlende und zu kurze Texte (Auftraggeber, 30.11.2026: mindestens 5 Sätze, Fett, Absätze)
-- Neu: DELUXE BAR, Champagner Club Bar (bisher ohne Text). Erweitert: MindiBu Biergarten, OBK Der Salon, Tumult
-- (bisher 4 Sätze). Quellen: Google-Angaben und Gästebewertungen des Betriebs, Website (Champagner Club Bar:
-- zurheide-feine-kost.de) – nichts erfunden, keine Namen von Mitarbeitenden. Sicherung vorher. Wiederholbar.

begin;

create table if not exists public.orte_texte_sicherung_bars_2026_11_30_e as
select id, name, beschreibung, highlight, now() as gesichert_am from orte where false;
alter table public.orte_texte_sicherung_bars_2026_11_30_e enable row level security;
insert into public.orte_texte_sicherung_bars_2026_11_30_e (id, name, beschreibung, highlight, gesichert_am)
select id, name, beschreibung, highlight, now() from orte
where id in ('8e1a7947-ed6f-4472-a0a1-33144a9ecb93', 'd75fb5f7-b25f-4456-af30-66a30e04fcf2', '2f62dd20-72e6-4b77-819a-5b3d483fd231',
             '50c51a49-c471-4b86-a26e-099525c9440c', 'fd9774fa-7037-4d31-96a8-ad747a1bede8')
  and not exists (select 1 from public.orte_texte_sicherung_bars_2026_11_30_e s where s.id = orte.id);

-- DELUXE BAR (Stadtmitte)
update orte set beschreibung = replace($t$Die **DELUXE BAR** liegt zentral am **Worringer Platz** in Stadtmitte. Die Location ist schön gestaltet, im Hintergrund läuft entspannte Musik, und auf der Karte stehen vor allem **Cocktails**, dazu Bier und weitere Drinks.

Geführt wird die Bar als **Familienbetrieb**: Vater und Sohn stehen selbst hinter der Theke und empfangen ihre Gäste herzlich und zuvorkommend. So fühlt man sich auch beim ersten Besuch schnell gut aufgehoben.

Unter der Woche passt die Bar gut für einen ruhigen Drink nach der Arbeit oder nach einem Abend in der Stadt. **Am Wochenende** wird hier auch gefeiert, dann ist die Stimmung ausgelassener. Platz für **Gruppen** gibt es ebenfalls.$t$, chr(13), ''),
    highlight = 'Cocktailbar am Worringer Platz, geführt von Vater und Sohn – entspannt unter der Woche, am Wochenende wird gefeiert.'
where id = '8e1a7947-ed6f-4472-a0a1-33144a9ecb93';

-- Champagner Club Bar (Stadtmitte)
update orte set beschreibung = replace($t$Die **Champagner Club Bar** befindet sich bei **Zurheide Feine Kost** an der Berliner Allee, direkt neben dem Restaurant **Setzkasten**. Im Mittelpunkt steht eine **große Champagnerauswahl**, dazu gibt es Cocktails, Wein und Bier.

Das Team berät ausführlich und erzählt viel zu den einzelnen **Champagnerhäusern**, sodass auch Einsteiger schnell das passende Glas finden. Passend dazu gibt es eine eigene Karte mit **Austern, Kaviar** und Käse.

Das Ambiente ist elegant, und so eignet sich die Bar für einen stilvollen Drink am Tag ebenso wie für einen **Absacker nach dem Essen**. Das Preisniveau ist **gehoben**.$t$, chr(13), ''),
    highlight = 'Champagnerbar bei Zurheide an der Berliner Allee – große Auswahl, gute Beratung, dazu Austern und Kaviar.'
where id = 'd75fb5f7-b25f-4456-af30-66a30e04fcf2';

-- MindiBu Biergarten (Vennhausen)
update orte set beschreibung = replace($t$Der **MindiBu Biergarten** am Kleinforst liegt im Grünen nahe dem **Unterbacher See** und ist ein entspanntes Ziel nach einem Ausflug oder einer Radtour. Die Atmosphäre ist locker und familiär, ganz **ohne Schickimicki**.

Es gibt **Bier vom Fass** und aus der Flasche, Wein und Softdrinks. Auf der überschaubaren Karte stehen bierbegleitende Gerichte wie **Flammkuchen**, Pizza und Gegrilltes, und die Preise sind für einen Biergarten fair.

Ideal ist der Biergarten auch für **Familien**: Zum Gelände gehört ein **großer Sandbereich**, in dem die Kinder spielen können, während die Erwachsenen in Ruhe sitzen bleiben. Hunde sind ebenfalls willkommen.

Hinter der Theke und am **DJ-Pult** sorgt ein nettes Team für gute Stimmung, die Musik passt zur Tageszeit. Die Sitzplätze sind großzügig verteilt, und **Fahrräder** lassen sich gut abstellen.$t$, chr(13), '')
where id = '2f62dd20-72e6-4b77-819a-5b3d483fd231';

-- OBK I Der Salon Weinbar (Oberkassel)
update orte set beschreibung = replace($t$**Der Salon** an der Oberkasseler Straße ist eine gemütliche **Weinbar** mit großer Auswahl an **offenen Weinen**, die deutlich über das Übliche hinausgeht. Das Team stellt die Weine gern vor, erklärt sie ausführlich und berät bei der Auswahl.

Wer hier nicht nur guten Wein trinken möchte, wird auch auf der **ausgewählten Speisekarte** fündig: Zur Wahl stehen **saisonale Gerichte** und **Desserts**, dazu kleine Snacks für zwischendurch. Die Küche ist klassisch, aber modern interpretiert und passt gut als Begleitung zu den Weinen.

Das Ambiente ist schön und wohnlich, und man fühlt sich schnell wie zu Hause. Hunde sind willkommen. Ideal für einen entspannten Abend mit Wein und gutem Essen in **Oberkassel**.$t$, chr(13), '')
where id = '50c51a49-c471-4b86-a26e-099525c9440c';

-- Tumult Wein & Delikatessen Bar (Derendorf)
update orte set beschreibung = replace($t$Das **Tumult** an der Tannenstraße in Derendorf ist eine **Weinbar** mit **kleiner Speisekarte**. Im Mittelpunkt steht der **Wein**, dazu kommen hochwertig angerichtete Gerichte mit **ungewöhnlichen Kombinationen**, die man so nicht kennt.

Die Küche ist kreativ und mit viel Herz gemacht, und auch **Vegetarier** finden hier gute Optionen. Das **Kochteam** kommt gern mit den Gästen ins Gespräch und erzählt etwas zu den Gerichten.

Das Ambiente ist gemütlich, der Service freundlich und herzlich, und oft ergeben sich auch mit den Sitznachbarn gute Gespräche. Ideal für einen entspannten Abend mit Wein, **kleinen Tellern** und guten Gesprächen.$t$, chr(13), '')
where id = 'fd9774fa-7037-4d31-96a8-ad747a1bede8';

commit;

-- Prüfung: fünf Texte mit Absätzen und Fett, ohne \r (erwartet 5 / 5 / 0)
select count(*) as texte, count(*) filter (where beschreibung like '%**%' and beschreibung like E'%\n\n%') as mit_fett_absatz,
       count(*) filter (where beschreibung like '%' || chr(13) || '%') as mit_cr
from orte where id in ('8e1a7947-ed6f-4472-a0a1-33144a9ecb93', 'd75fb5f7-b25f-4456-af30-66a30e04fcf2', '2f62dd20-72e6-4b77-819a-5b3d483fd231',
                       '50c51a49-c471-4b86-a26e-099525c9440c', 'fd9774fa-7037-4d31-96a8-ad747a1bede8');
