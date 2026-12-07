-- Jeder Ort nur in einem Guide (Auftraggeber, 30.11.2026)
-- 1) Brauhaus Alter Bahnhof (Oberkassel): Restaurants → Kneipen & Bars, Unterart Brauhaus, Preis €.
--    Neue Adresse /guides/kneipen-bars/brauhaus-alter-bahnhof-oberkassel, die alte Restaurant-Adresse antwortet danach
--    mit 404 (eine Adresse je Ort, lib/pfad-pruefung.ts). Wertung 8,0 bleibt (≥ 7,0 → sichtbar).
-- 2) Die alten Merker extras.auch_kneipe / auch_restaurant (Entscheidung E1 vom 07.11.2026: Brauhäuser in beiden Guides)
--    werden entfernt. Die Website wertet sie ab dem nächsten Deploy ohnehin nicht mehr aus (lib/kneipen-daten.ts).
--    Bis dahin stehen die 8 Brauhäuser noch zusätzlich im Restaurant-Guide – nach diesem SQL schon nicht mehr.
-- Sicherung der Merker vorher. Wiederholbar.

begin;

create table if not exists public.orte_ein_guide_sicherung_2026_11_30 as
select id, name, typ, extras->'auch_kneipe' as auch_kneipe, extras->'auch_restaurant' as auch_restaurant, now() as gesichert_am
from orte where false;
alter table public.orte_ein_guide_sicherung_2026_11_30 enable row level security;
insert into public.orte_ein_guide_sicherung_2026_11_30 (id, name, typ, auch_kneipe, auch_restaurant, gesichert_am)
select id, name, typ, extras->'auch_kneipe', extras->'auch_restaurant', now() from orte
where (extras ? 'auch_kneipe' or extras ? 'auch_restaurant' or id = 'e845eef3-d90d-4072-af56-98c4516450cc')
  and not exists (select 1 from public.orte_ein_guide_sicherung_2026_11_30 s where s.id = orte.id);

-- 1) Brauhaus Alter Bahnhof
update orte
set typ = 'kneipe',
    preis_niveau = '€',
    extras = (coalesce(extras, '{}'::jsonb) - 'auch_kneipe')
             || jsonb_build_object('typ_fest', true, 'vorher_typ', 'restaurant', 'unterart', 'brauhaus', 'unterart_fest', true,
                                   'preis_manuell', true, 'hub', 'bars')
where id = 'e845eef3-d90d-4072-af56-98c4516450cc';

-- 2) Merker entfernen
update orte
set extras = extras - 'auch_kneipe' - 'auch_restaurant'
where extras ? 'auch_kneipe' or extras ? 'auch_restaurant';

commit;

-- Prüfung 1: Alter Bahnhof ist Brauhaus im Kneipen-Guide, sichtbar, €
select name, typ, aktiv, qualitaets_score, preis_niveau, extras->>'unterart' as unterart, extras->>'ddd_wertung' as wertung
from orte where id = 'e845eef3-d90d-4072-af56-98c4516450cc';

-- Prüfung 2: keine Merker mehr (erwartet 0)
select count(*) as mit_merker from orte where extras ? 'auch_kneipe' or extras ? 'auch_restaurant';
