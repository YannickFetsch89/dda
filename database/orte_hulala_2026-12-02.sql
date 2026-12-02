-- Hulala (Altstadt), Auftraggeber 02.12.2026: dies.das-Wertung 8,7 (bisher 9,5 → unter 8,9 kein Empfehlungs-Label mehr),
-- Text: Musik-Satz nach Vorgabe, Hinweis auf Systemgastronomie (Bestellung am Terminal, gleichbleibende Qualität),
-- dabei zwei übrig gebliebene Bewertungs-Floskeln („die viele begeistern“, „besonders gelobt werden“) entfernt.
-- Sicherung des alten Textes. Wiederholbar.

begin;

create table if not exists public.orte_texte_sicherung_hulala_2026_12_02 as
select id, name, beschreibung, now() as gesichert_am from orte where false;
alter table public.orte_texte_sicherung_hulala_2026_12_02 enable row level security;
insert into public.orte_texte_sicherung_hulala_2026_12_02 (id, name, beschreibung, gesichert_am)
select id, name, beschreibung, now() from orte
where id = 'a57c5f3a-848c-40ec-ba0a-26a5b201edd2'
  and not exists (select 1 from public.orte_texte_sicherung_hulala_2026_12_02 s where s.id = orte.id);

update orte
set extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('ddd_wertung', 8.7, 'ddd_wertung_hand', 8.7),
    beschreibung = replace($t$Im Hulala in der Altstadt landet man schnell mal zufällig und bleibt gern. Die Auswahl an **vegetarischen und veganen Gerichten** ist richtig stark, dazu gibt es Bowls, Wraps und Burger. Ein Tipp sind der **Signature Truffle Double Smash** und die California Corn Ribs. Die Limonaden sind erfrischend und passen perfekt zum Essen.

Das Ambiente ist gemütlich und schön eingerichtet, mit **Tischen drinnen und draußen**, wenn das Wetter mitspielt. Es laufen lässige Beats, und wenn die Backstreet Boys in Town sind, passt man sich sogar musikalisch an.

Ein Stück weit ist das Hulala **Systemgastronomie**: Bestellt wird am Terminal oder **per QR-Code**, das Essen wird an den Tisch gebracht. Dafür kann man sich auf eine gleichbleibend gute Qualität verlassen. Die Inhaber sind herzlich, und wer zur **Mädels-Runde** oder zum entspannten Abendessen kommt, fühlt sich schnell wohl.$t$, chr(13), '')
where id = 'a57c5f3a-848c-40ec-ba0a-26a5b201edd2';   -- Hulala

commit;

select name, extras->>'ddd_wertung' as wertung, left(beschreibung, 60) as anfang from orte
where id = 'a57c5f3a-848c-40ec-ba0a-26a5b201edd2';
