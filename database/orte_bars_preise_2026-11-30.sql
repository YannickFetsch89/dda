-- Kneipen & Bars: Preisstufen (Auftraggeber, 30.11.2026)
-- Im Kneipen-Hub gilt nur die €-Stufe (preis_niveau): € günstig, €€ mittel, €€€ hochpreisig. Die Detailseite zeigt
-- ab dem nächsten Deploy keine Spanne pro Person mehr (z. B. Hamtorkrug „20–30 €“), sondern nur die Stufe.
-- Regeln (alle Zeilen mit typ = 'kneipe', auch noch unsichtbare):
--   1) Kneipen und Brauhäuser (unterart kneipe/brauhaus, ohne Angabe = Kneipe) → €
--   2) Bars → mindestens €€ (€€€ bleibt)
--   3) Von Hand €€€: Champagner Club Bar, Qunto, me and all lounge, Au Quai by ArabesQ, Lupin Bar, LIQ Bar, Martinis´
-- extras.preis_manuell schützt die Stufe vor dem Google-Abgleich (scraper/orte/google_places.py, ab nächstem Deploy).
-- Brauhaus Alter Bahnhof ist ein Restaurant (nur zusätzlich im Kneipen-Hub) und bleibt unverändert.
-- 4) „Kürten 40. Die Dart und Musikkneipe im Düsseldorfer Norden...“ → „Kürten 40“ (Adresse bleibt).
-- Wiederholbar.

begin;

create table if not exists public.orte_preise_sicherung_bars_2026_11_30 as
select id, name, preis_niveau, now() as gesichert_am from orte where false;
alter table public.orte_preise_sicherung_bars_2026_11_30 enable row level security;
insert into public.orte_preise_sicherung_bars_2026_11_30 (id, name, preis_niveau, gesichert_am)
select id, name, preis_niveau, now() from orte
where typ = 'kneipe'
  and not exists (select 1 from public.orte_preise_sicherung_bars_2026_11_30 s where s.id = orte.id);

-- 1) Kneipen und Brauhäuser → €
update orte
set preis_niveau = '€', extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('preis_manuell', true)
where typ = 'kneipe' and coalesce(extras->>'unterart', 'kneipe') in ('kneipe', 'brauhaus');

-- 2) Bars mindestens €€
update orte
set preis_niveau = '€€', extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('preis_manuell', true)
where typ = 'kneipe' and extras->>'unterart' = 'bar' and coalesce(preis_niveau, '') <> '€€€';

update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('preis_manuell', true)
where typ = 'kneipe' and extras->>'unterart' = 'bar' and preis_niveau = '€€€';

-- 3) Von Hand €€€
update orte
set preis_niveau = '€€€', extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('preis_manuell', true)
where id in ('d75fb5f7-b25f-4456-af30-66a30e04fcf2',   -- Champagner Club Bar
             '4c565eb6-7a02-4e34-9464-c2f9b40eead6',   -- Qunto Cigars & Lounge
             '10c76c58-1191-4edb-ac8e-6237573147e0',   -- me and all lounge
             'b2b2ac25-4c0c-4732-873f-4f1074b67015',   -- Au Quai by ArabesQ
             '40a2a0ab-ed6f-4b1c-a9af-3c44d4a02df4',   -- Lupin Bar
             '28a1e646-7d3b-477d-ab30-4d2fe00aead3',   -- LIQ Bar
             '3b0c2c02-bf97-4a02-9c7f-f238b137c538');  -- Martinis´

-- 4) Kürten 40
update orte set name = 'Kürten 40' where id = '2a722de2-d2ae-4541-a8b3-b181777adca4';

commit;

-- Prüfung 1: Verteilung (erwartet: kneipe/brauhaus nur €, bar nur €€ und €€€, keine leeren)
select coalesce(extras->>'unterart', 'kneipe') as unterart, preis_niveau, count(*) from orte
where typ = 'kneipe' group by 1, 2 order by 1, 2;

-- Prüfung 2: Hamtorkrug €, die sieben €€€-Bars, Kürten 40
select name, preis_niveau from orte
where id in ('af4572ff-be12-42be-b971-b548e85c2ea1', 'd75fb5f7-b25f-4456-af30-66a30e04fcf2', '4c565eb6-7a02-4e34-9464-c2f9b40eead6',
             '10c76c58-1191-4edb-ac8e-6237573147e0', 'b2b2ac25-4c0c-4732-873f-4f1074b67015', '40a2a0ab-ed6f-4b1c-a9af-3c44d4a02df4',
             '28a1e646-7d3b-477d-ab30-4d2fe00aead3', '3b0c2c02-bf97-4a02-9c7f-f238b137c538', '2a722de2-d2ae-4541-a8b3-b181777adca4')
order by name;
