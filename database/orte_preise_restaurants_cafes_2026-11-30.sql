-- Restaurants & Cafés ohne Preisangabe (Auftraggeber, 30.11.2026): 6 Cafés und 3 Restaurants bekommen eine €-Stufe.
-- € = bis 20 € p. P., €€ = 20–40 €, €€€ = 40–100 € (Preisfilter). extras.preis_manuell schützt vor dem Google-Abgleich.
-- Konditorei Heinemann hat zwei Filialen in Stadtmitte (Martin-Luther-Platz 32 und Bahnstraße 16) – beide €.
-- Wiederholbar.

begin;

update orte
set preis_niveau = '€', extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('preis_manuell', true)
where id in ('0556de22-e697-49ba-937f-163a96c83793',   -- Isabella Glutenfreie Pâtisserie
             '8cd7d90c-158c-4afb-a4b3-e80a8cffadd4',   -- Kaffeerösterei Lamëng
             'a0c66e33-deca-428f-b9ee-3f77927271fd',   -- Konditorei Heinemann (Martin-Luther-Platz)
             'a2a4cc57-7486-4d27-a804-225fa808c089',   -- Konditorei Heinemann (Bahnstraße)
             'b932061a-f267-49d7-8762-5e805e7e1c47',   -- Kaffeerösterei Röstzeit
             'fd7e705e-2b9e-407a-8d13-4f1841ccc66e');  -- Café Nikan

update orte
set preis_niveau = '€€', extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('preis_manuell', true)
where id in ('4284a4ec-84e0-4ccb-a15a-3a40da1e7d90',   -- Ristorante la Volpe
             '5998ee53-4343-4bea-9901-8b458a008536');  -- Ross & Reiter – Gastro Bar

update orte
set preis_niveau = '€€€', extras = coalesce(extras, '{}'::jsonb) || jsonb_build_object('preis_manuell', true)
where id = '9725fc38-fc5f-49a8-b484-7215730822cb';     -- NØRDS

commit;

-- Prüfung: sichtbare Restaurants und Cafés ohne Preis (erwartet 0)
select count(*) as ohne_preis from orte
where typ in ('restaurant', 'cafe') and aktiv and qualitaets_score >= 7 and preis_niveau is null
  and not (extras->'preis_pp' ? 'von');
