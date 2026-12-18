-- ausblick_highlights_daten_2026-12-18.sql – DiesDasDüsseldorf
-- Daten für die Highlights im Ausblick (Plan docs/plan-ausblick-highlights-2026-12-18.md, Schritt 1).
-- ERST ausblick_highlights_2026-12-18.sql ausführen (Spalten und Tabelle), dann diese Datei.
-- 1. Ortsgrößen aus der geprüften Recherche (docs/highlights/kapazitaet-pruefung-2026-12-18.csv, vom Auftraggeber
--    durchgesehen; Castello 3.300 XL und zakk – Halle L entschieden am 18.12.2026).
-- 2. Drei neue Spielstätten aus der Sonderflächen-Recherche (E22 a) mit Schreibweisen für die Ortszuordnung
--    (extras.spielstaette.event_orte). Danach den Bestand mit `python -m pipeline.ort_zuordnung --sql` nachziehen.
--    Koordinaten, Stadtteil, Bild und Beschreibung fehlen noch (Orte-Pflege im Admin); bis dahin hat die Ortsseite
--    keine Karte.
-- 3. Stadtereignisse (Band je Monat, E12) aus der geprüften Liste.
-- Wiederholbar.

-- ── 1. Ortsgrößen ──────────────────────────────────────────────────────────────────────────────────────────────
UPDATE public.orte AS o
SET kapazitaet = d.kapazitaet,
    kapazitaet_klasse = d.klasse,
    kapazitaet_quelle = d.quelle,
    kapazitaet_quelle_url = d.url
FROM (VALUES
    ('59c73f72-9867-4347-8b7c-9c565f9a8789'::uuid, 600::int, NULL, 'belegt', 'https://www.brauhaus-alterbahnhof.de/seite/feiern'),  -- Alter Bahnhof Oberkassel
    ('6730723c-3c8b-4dc9-a6a1-f22d3177f78c'::uuid, 3900::int, 'XL', 'belegt', 'https://areal-boehler.de/location/schmiedehalle'),  -- Areal Böhler
    ('43bb5fe7-39ff-4743-8c86-6f278673f597'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Berger Kirche
    ('2998135c-489b-4043-b60a-a5c49f15ada8'::uuid, 199::int, 'M', 'belegt', 'https://venuu.com/de/en/venues/bilker-bunker-dusseldorf'),  -- Bilker Bunker
    ('4a5400e2-6ca0-491f-bb49-013a43fe3385'::uuid, NULL::int, 'M', 'geschätzt', NULL),  -- Blumengroßmarkt
    ('ae0aac92-ab58-4835-839d-116213d7fdab'::uuid, NULL::int, 'M', 'geschätzt', NULL),  -- Boston Club
    ('7c6bcab1-8184-49e6-b1ca-a8905035d8dd'::uuid, 160::int, 'M', 'belegt', 'https://www.duesseldorf.de/buergerhaeuser/bilk-stadtteilzentrum/vermietung'),  -- Bürgerhaus Bilk
    ('e5e36ca2-1674-4750-88ff-5a01fc4893f7'::uuid, 180::int, 'M', 'belegt', 'https://www.duesseldorf.de/buergerhaeuser/reisholz/vermietung'),  -- Bürgerhaus Reisholz
    ('7fb26589-4b41-4d86-8e15-530e94e80ff8'::uuid, 80::int, 'S', 'belegt', 'https://www.duesseldorf.de/buergerhaeuser/salzmannbau/vermietung'),  -- Bürgerhaus Salzmannbau
    ('2c34c006-b3ee-4145-8953-d4bb131cd7a2'::uuid, 1250::int, 'L', 'belegt', 'https://www.capitol-theater.de/'),  -- Capitol Theater
    ('d821f145-2a51-4602-9efe-0f2eb1283d42'::uuid, 475::int, 'M', 'belegt', 'https://www.capitol-theater.de/'),  -- Capitol Theater – Club Saal
    ('a448d28a-c22b-42a2-8eee-5f8eac28666e'::uuid, 3300::int, 'XL', 'belegt', 'https://feverup.com/en/dusseldorf/venue/castello-dusseldorf-dlive'),  -- CASTELLO Düsseldorf
    ('ff5b2c5e-bdbf-4b4c-b2f6-cfaeca8f8504'::uuid, 2503::int, NULL, 'belegt', 'https://eventlocations.com/en/venues/cinestar-dusseldorf-filmpalast-dusseldorf'),  -- Cinestar
    ('64b2a4c5-64c3-4fa1-a0c0-cd5af5e3aaac'::uuid, 600::int, 'M', 'belegt', 'https://remise.de/duesseldorf/eventlocation'),  -- Classic Remise Düsseldorf
    ('78015e6d-95c5-4671-985b-2af1dd0e5547'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Comedy Club Düsseldorf
    ('bf3c2bd4-5bab-42e0-8248-315208ed0f4a'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Comedy für Freunde Club Düsseldorf
    ('533ca7cc-3f76-44ab-aa93-ba8b7f658f55'::uuid, NULL::int, 'M', 'geschätzt', NULL),  -- D’haus Central
    ('e922881f-3c27-464c-843b-f1e1f62c82f8'::uuid, NULL::int, 'M', 'geschätzt', NULL),  -- D’haus Central 1
    ('484bdfa9-85de-4375-99db-18eced7112f8'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- D’haus Central 2
    ('50f3622a-77b0-4174-964a-2a5e541abf00'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- D’haus Central Brücke
    ('408aabcb-a929-42f6-938f-365c42ce67b1'::uuid, 50::int, 'S', 'belegt', 'https://www.dasdazwischen.de/'),  -- Das Dazwischen
    ('def8b43b-cbff-4e61-8291-024aecb7b26b'::uuid, 443::int, 'M', 'belegt', 'https://de.wikipedia.org/wiki/Rheinisches_Landestheater_Neuss'),  -- Das Rheinische Landestheater
    ('abf9c7a9-58e8-4dd0-b00a-4fd570fdef7b'::uuid, 100::int, 'S', 'belegt', 'https://www.visitduesseldorf.de/en/attractions/duesseldorfer-marionetten-theater-puppet-theatre-4e1a45d11f'),  -- Düsseldorfer Marionetten-Theater
    ('d4bae7aa-2c22-4311-8df9-f31f4fd07a09'::uuid, 738::int, 'M', 'belegt', 'https://de.wikipedia.org/wiki/Düsseldorfer_Schauspielhaus'),  -- Düsseldorfer Schauspielhaus
    ('a3a2dcf1-f644-4ff9-abd2-ed82f3c588d1'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Düsseldorfer Schauspielhaus – Foyer
    ('ae6b2fdf-325f-4b1c-9dcf-a3529f93a9b9'::uuid, 738::int, 'M', 'belegt', 'https://de.wikipedia.org/wiki/Düsseldorfer_Schauspielhaus'),  -- Düsseldorfer Schauspielhaus – Großes Haus
    ('95f4d18d-6b6a-4858-b314-de72e9972fee'::uuid, 309::int, 'M', 'belegt', 'https://de.wikipedia.org/wiki/Düsseldorfer_Schauspielhaus'),  -- Düsseldorfer Schauspielhaus – Kleines Haus
    ('2bd27790-d682-411b-9e4b-8051250c1e6e'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Düsseldorfer Schauspielhaus – Unterhaus
    ('c2e19407-8289-496a-8186-2c29ee40d478'::uuid, NULL::int, 'M', 'geschätzt', NULL),  -- EKŌ-Haus der Japanischen Kultur
    ('ba553ad5-8cee-4db3-9ca6-898ff0743871'::uuid, NULL::int, 'M', 'geschätzt', NULL),  -- ES365 Art Center
    ('0764bec9-09a9-40eb-a388-a0a1713ee188'::uuid, 180::int, 'M', 'belegt', 'https://www.event-theater-schwanenhoefe.de/'),  -- Event-Theater Schwanenhöfe
    ('1dfc69ef-b338-439b-9352-b05f70b0bce1'::uuid, 232::int, 'M', 'belegt', 'https://www.fft-duesseldorf.de/files/FFT_Ausstattung_Technik_Fest_16.10.21.pdf'),  -- FFT Düsseldorf
    ('d71c96f9-014e-4d4b-ac58-52412c36495a'::uuid, 232::int, 'M', 'belegt', 'https://www.fft-duesseldorf.de/files/FFT_Ausstattung_Technik_Fest_16.10.21.pdf'),  -- FFT Düsseldorf – Bühne I
    ('7949dcf3-204a-4f8d-ad5b-f48730dfecd2'::uuid, 60::int, 'S', 'belegt', 'https://www.fft-duesseldorf.de/files/FFT_Ausstattung_Technik_Fest_16.10.21.pdf'),  -- FFT Düsseldorf – Bühne II
    ('0e99047d-4b2e-486a-89dd-30d13602889c'::uuid, 133::int, NULL, 'belegt', 'https://www.duesseldorf.de/filmmuseum/black-box/das-kino'),  -- Filmmuseum Düsseldorf – Black Box
    ('7eb6b094-aea9-482b-9d55-116285b0df19'::uuid, 30::int, NULL, 'belegt', 'https://www.filmwerkstatt-duesseldorf.de/vermietung/'),  -- Filmwerkstatt Düsseldorf
    ('b8ed0702-ef7b-4388-addd-ea4b3470b11e'::uuid, NULL::int, 'M', 'geschätzt', NULL),  -- Gare Du Neuss
    ('585ecc21-a7ff-4510-99ab-9962ff3f8c5a'::uuid, 150::int, 'S', 'belegt', 'https://www.g-h-h.de/im-ghh/im-ghh/vermietung'),  -- Gerhart Hauptmann Haus
    ('67d4e943-80c9-48d3-864e-c79274c7b40e'::uuid, 180::int, 'M', 'belegt', 'https://www.neussfeiert.de/locations/hamtorkrug'),  -- Hamtorkrug
    ('5de6946f-c4f4-4822-8e72-6e1e2fe9b5ee'::uuid, 100::int, 'S', 'belegt', 'https://duesseldorf-festival.de/en/?p=5571'),  -- Haus der Universität
    ('7c70947d-2d80-4c80-92cd-fd078e500d87'::uuid, 120::int, 'S', 'belegt', 'https://www.heinehaus.de/index.php/vermietung/'),  -- Heine Haus Literaturhaus Düsseldorf
    ('276be899-1061-4a44-8c1b-2bc26fc65a8f'::uuid, 1600::int, 'L', 'belegt', 'https://www.eventlocations.com/de/venues/schlager-cafe-henkel-saal-dusseldorf'),  -- Henkel-Saal
    ('505e8b9b-94cd-4f70-98f7-1eebd729e204'::uuid, 100::int, NULL, 'belegt', 'https://www.ihk.de/duesseldorf/ihre-ihk/veranstaltungsmanagement-und-raumvermietung/raumvermietung-6291358'),  -- IHK Düsseldorf
    ('2a282606-d002-4d3d-9aca-668e89be3390'::uuid, 200::int, 'M', 'belegt', 'https://de.wikipedia.org/wiki/Jazz-Schmiede'),  -- Jazz-Schmiede
    ('abb00f41-0d22-463a-9970-e78e956a9283'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Jugendkirche
    ('58ff1eaa-ba38-4c4f-bb56-2623f75deebe'::uuid, 65::int, 'S', 'belegt', 'https://eventlocations.com/en/venues/kabarett-flin-dusseldorf'),  -- KaBARett FLiN
    ('f3ae6d5b-f9ae-4638-8ab1-8203b1701827'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Klanghaus
    ('9e15beee-8960-4880-9bcf-586550289425'::uuid, 200::int, 'M', 'belegt', 'https://www.klonkk.de/'),  -- KLONKK – StadtStrand Indoor-Location
    ('b739d3b0-8879-4dd5-a35a-4c37cb6b0dc6'::uuid, 199::int, 'M', 'belegt', 'https://eventlocations.com/en/venues/kloster-flingern-dusseldorf'),  -- Kloster Flingern
    ('73a61fca-79da-47f0-8a55-7746d5c392fd'::uuid, 200::int, 'M', 'belegt', 'https://www.kommoedchen.de/theater/'),  -- Kom(m)ödchen Düsseldorf
    ('fce0eccc-b891-43c8-83cd-23e0bf3efcce'::uuid, 320::int, 'M', 'belegt', 'https://www.duesseldorf.de/kulturhaus-sued'),  -- Kulturhaus Süd / Freizeitstätte Garath
    ('5f6c9f87-d146-4d46-841a-ba5192bb67d0'::uuid, 190::int, 'M', 'belegt', 'https://maxhaus.de/vermietung/klosterhof/'),  -- Maxhaus
    ('631e7ff9-a551-4444-a373-a5551436dbc4'::uuid, 66000::int, 'XL', 'belegt', 'https://en.wikipedia.org/wiki/Merkur_Spiel-Arena'),  -- Merkur Spiel-Arena
    ('a3d07336-0e88-4d39-b0b8-3c172c1c8758'::uuid, 10000::int, 'XL', 'belegt', 'https://www.duesseldorfcongress.de/en/function-room/exhibition-hall-8a/'),  -- Messe Düsseldorf
    ('64ed6b56-5243-465f-981d-6c90c6d4fa38'::uuid, 7500::int, 'XL', 'belegt', 'https://www.mitsubishi-electric-halle.de/veranstalter/raumuebersicht'),  -- Mitsubishi Electric Halle
    ('7f7d43f3-bcce-4ec9-ad7b-ced8f0579ee9'::uuid, 1000::int, 'L', 'belegt', 'https://www.k-d.com/flotte/ms-rheinfantasie/'),  -- MS RheinFantasie
    ('87f62fe5-6246-4596-9a42-ab463ef319aa'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Niemandsland e.V.
    ('06aa7efd-fe14-4e78-ac00-c97681150f49'::uuid, NULL::int, 'M', 'geschätzt', NULL),  -- NRW Akademie der Wissenschaften und der Künste
    ('24d1317f-bd55-4c06-8158-1aa3fecf3534'::uuid, 1252::int, 'L', 'belegt', 'https://miz.org/de/institutionen/deutsche-oper-am-rhein-i8374'),  -- Opernhaus Düsseldorf
    ('17587cf9-fa34-42c1-8c39-1039f6d3c5f9'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Opernhaus Düsseldorf – Foyer
    ('49053587-54ed-4783-b145-f9abe777491f'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Palais Wittgenstein
    ('adffd26f-e4bf-4237-888d-88477dc47e8a'::uuid, 300::int, 'M', 'belegt', 'https://venuu.com/de/en/venues/pm5-dusseldorf'),  -- Plange Mühle FUENF
    ('8f978e6b-3201-4b5e-8e16-5ca937e74c93'::uuid, 15151::int, 'XL', 'belegt', 'https://www.psd-bank-dome.de/veranstalter/raumuebersicht'),  -- PSD Bank Dome
    ('8b274b05-f5a2-4e9e-b59d-abb72aefa8b7'::uuid, 200::int, 'M', 'belegt', 'https://de.wikipedia.org/wiki/Robert-Schumann-Hochschule_D%C3%BCsseldorf'),  -- Robert Schumann Hochschule Düsseldorf
    ('6c042572-50bd-4cde-9dec-c405679a8a12'::uuid, 796::int, 'M', 'belegt', 'https://www.kunstpalast.de/wp-content/uploads/2023/03/RSS_Technische_Daten.pdf'),  -- Robert-Schumann-Saal
    ('0754e499-19fe-4a80-afe7-63ecca18e3b8'::uuid, 476::int, 'M', 'belegt', 'https://www.apollo-variete.com/weihnachtsfeier/'),  -- Roncalli's Apollo Varieté
    ('3e4176f7-9f25-40ac-84a5-65a7df6809ad'::uuid, 555::int, 'M', 'belegt', 'https://cinematreasures.org/theaters/34013'),  -- Savoy Theater
    ('94602683-ebdd-4d26-98c9-daf57e17c44e'::uuid, 120::int, 'S', 'belegt', 'https://www.schloss-benrath.de/en/rent-rooms'),  -- Schloss Benrath
    ('90482ce9-903a-4a16-99b7-ca2734f4f463'::uuid, 318::int, 'M', 'belegt', 'https://tanzhaus-nrw.de/de/vermietung'),  -- Tanzhaus NRW
    ('dbbc71d7-e401-42c5-9178-b63b5634a577'::uuid, 400::int, 'M', 'belegt', 'https://www.visitduesseldorf.de/attraktionen/theater-an-der-koe-0e9566ced0'),  -- Theater an der Kö
    ('858e3f42-619f-40a9-b8fb-09529a2e4edf'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Theater an der Luegallee
    ('f27a08c9-7056-41f1-9617-74c5bdbfc6da'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Theater der Klänge Probenbühne
    ('1acccde9-89c4-4867-a4ac-84f2c5443979'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Theaterfabrik
    ('99d0789e-6fcd-40c4-8c40-d18364f961b7'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- TheaterLabor TraumGesicht e.V.
    ('064d6ccb-0edf-4913-a23b-dd5c7e2ca182'::uuid, 1854::int, 'L', 'belegt', 'https://miz.org/de/institutionen/tonhalle-duesseldorf-i28419'),  -- Tonhalle Düsseldorf
    ('d1f75caf-eb3d-4aeb-8462-841b11dad28f'::uuid, 1854::int, 'L', 'belegt', 'https://en.wikipedia.org/wiki/Tonhalle_D%C3%BCsseldorf'),  -- Tonhalle Düsseldorf – Mendelssohn-Saal
    ('a0f4f135-0547-4139-bfbe-842ac9d7239c'::uuid, 400::int, 'M', 'belegt', 'https://miz.org/de/institutionen/tonhalle-duesseldorf-i28419'),  -- Tonhalle Düsseldorf – Rotunde
    ('6c14be63-dedb-4e56-9990-da9286c20142'::uuid, NULL::int, 'S', 'geschätzt', NULL),  -- Tonhalle Düsseldorf – Terrace
    ('82a31f48-50fb-4af7-9dac-6a4365d36c35'::uuid, NULL::int, 'M', 'geschätzt', NULL),  -- Tonhalle Düsseldorf – Trautvetter-Brückner-Saal
    ('2f32c1e3-967d-4f2b-a58d-aed1d5ae0f87'::uuid, 2850::int, NULL, 'belegt', 'https://www.visitduesseldorf.de/en/attractions/ufa-palast-duesseldorf-c4ccf6bf26'),  -- UFA-Palast
    ('59f20e50-4b53-495a-9089-497e34e081e1'::uuid, 1000::int, 'L', 'belegt', 'https://www.neussfeiert.de/locations/wetthalle'),  -- Wetthalle Neuss
    ('7df7fca4-5dbd-40b4-bafc-390cd8751b7e'::uuid, 250::int, 'M', 'belegt', 'https://www.visitduesseldorf.de/storys/2026/07/09/zakk-duesseldorf-miguel-passarge-lieblingsplatte/'),  -- zakk – Club
    ('a7efb9af-fd7e-4363-bc01-0828b3a3823e'::uuid, 800::int, 'L', 'belegt', 'https://www.visitduesseldorf.de/storys/2026/07/09/zakk-duesseldorf-miguel-passarge-lieblingsplatte/'),  -- zakk – Halle
    ('c766d19d-223e-48af-8378-777b0558638e'::uuid, 100::int, NULL, 'belegt', 'https://www.visitduesseldorf.de/storys/2026/07/09/zakk-duesseldorf-miguel-passarge-lieblingsplatte/')  -- zakk – Kneipe
) AS d(id, kapazitaet, klasse, quelle, url)
WHERE o.id = d.id;

-- ── 2. Neue Spielstätten (E22 a) ───────────────────────────────────────────────────────────────────────────────
INSERT INTO public.orte (name, slug, typ, adresse, aktiv, extras, kapazitaet, kapazitaet_klasse, kapazitaet_quelle, kapazitaet_quelle_url)
SELECT 'Rheinterrasse', 'rheinterrasse-duesseldorf', 'spielstaette', 'Joseph-Beuys-Ufer 33, 40479 Düsseldorf', true, '{"spielstaette": {"event_orte": ["Rheinterrasse", "Rheinterrasse Düsseldorf", "Rheinterrassen"]}}'::jsonb, 3000, 'XL', 'belegt', 'https://travel2fair.com/venues/rheinterrasse-dusseldorf'
WHERE NOT EXISTS (SELECT 1 FROM public.orte WHERE slug = 'rheinterrasse-duesseldorf');
UPDATE public.orte
SET extras = jsonb_set(coalesce(extras, '{}'::jsonb), '{spielstaette,event_orte}',
                       (SELECT jsonb_agg(DISTINCT x) FROM jsonb_array_elements_text(
                            coalesce(extras #> '{spielstaette,event_orte}', '[]'::jsonb) || '["Rheinterrasse", "Rheinterrasse Düsseldorf", "Rheinterrassen"]'::jsonb) AS x)),
    kapazitaet = coalesce(kapazitaet, 3000), kapazitaet_klasse = coalesce(kapazitaet_klasse, 'XL')
WHERE slug = 'rheinterrasse-duesseldorf';

INSERT INTO public.orte (name, slug, typ, adresse, aktiv, extras, kapazitaet, kapazitaet_klasse, kapazitaet_quelle, kapazitaet_quelle_url)
SELECT 'Paul-Janes-Stadion', 'paul-janes-stadion', 'spielstaette', 'Flinger Broich 87, 40235 Düsseldorf', true, '{"spielstaette": {"event_orte": ["Paul-Janes-Stadion"]}}'::jsonb, 7200, 'XL', 'belegt', 'https://en.wikipedia.org/wiki/Paul-Janes-Stadion'
WHERE NOT EXISTS (SELECT 1 FROM public.orte WHERE slug = 'paul-janes-stadion');
UPDATE public.orte
SET extras = jsonb_set(coalesce(extras, '{}'::jsonb), '{spielstaette,event_orte}',
                       (SELECT jsonb_agg(DISTINCT x) FROM jsonb_array_elements_text(
                            coalesce(extras #> '{spielstaette,event_orte}', '[]'::jsonb) || '["Paul-Janes-Stadion"]'::jsonb) AS x)),
    kapazitaet = coalesce(kapazitaet, 7200), kapazitaet_klasse = coalesce(kapazitaet_klasse, 'XL')
WHERE slug = 'paul-janes-stadion';

INSERT INTO public.orte (name, slug, typ, adresse, aktiv, extras, kapazitaet, kapazitaet_klasse, kapazitaet_quelle, kapazitaet_quelle_url)
SELECT 'Open Air Park Düsseldorf', 'open-air-park-duesseldorf', 'spielstaette', 'Messeparkplatz P1, 40474 Düsseldorf', true, '{"spielstaette": {"event_orte": ["Open Air Park", "Open Air Park Düsseldorf", "Messeparkplatz P1"]}}'::jsonb, 80000, 'XL', 'belegt', 'https://www.visitduesseldorf.de/storys/2026/07/08/duesseldorf-mit-broilers-system-of-a-down/'
WHERE NOT EXISTS (SELECT 1 FROM public.orte WHERE slug = 'open-air-park-duesseldorf');
UPDATE public.orte
SET extras = jsonb_set(coalesce(extras, '{}'::jsonb), '{spielstaette,event_orte}',
                       (SELECT jsonb_agg(DISTINCT x) FROM jsonb_array_elements_text(
                            coalesce(extras #> '{spielstaette,event_orte}', '[]'::jsonb) || '["Open Air Park", "Open Air Park Düsseldorf", "Messeparkplatz P1"]'::jsonb) AS x)),
    kapazitaet = coalesce(kapazitaet, 80000), kapazitaet_klasse = coalesce(kapazitaet_klasse, 'XL')
WHERE slug = 'open-air-park-duesseldorf';

-- ── 3. Stadtereignisse (E12, E22 c) ──────────────────────────────────────────────────────────────────────────────
-- Startbestand aus docs/highlights/stadtereignisse-start-2026-12-18.csv (Termine gegen ihre Quelle geprüft, 18.12.2026).
-- termin_belegt = false → auf der Website „Termin folgt“. Gleicher Name und Monat wird aktualisiert – nach Pflege im
-- Admin diese Datei nicht erneut ausführen.
INSERT INTO public.stadtereignisse (name, kategorie, monat, datum_von, datum_bis, termin_belegt, ort, beschreibung, besucher_ca, bedeutung, website, quelle_url, link_intern)
VALUES
    ('Düsseldorfer Weihnachtsmarkt (Saison 2026)', 'food', '2026-12', '2026-11-19'::date, '2026-12-30'::date, true, 'Altstadt, Königsallee, Schadowstraße (mehrere Themenmärkte)', 'Mehrere Themenmärkte zwischen Altstadt und Kö mit Hütten, Glühwein und Kunsthandwerk. Am 25.12. geschlossen.', 'Größenordnung Millionen je Saison (keine geprüfte Zahl)', 1, 'https://www.visitduesseldorf.de/weihnachtsmarkt', 'https://www.visitduesseldorf.de/erleben/veranstaltungen/weihnachtsmarkt-duesseldorf', '/guides/weihnachtsmaerkte'),
    ('Die leuchtenden Gärten – Schloss Benrath', 'outdoor', '2026-12', '2026-11-26'::date, '2027-01-10'::date, true, 'Schlosspark Benrath', 'Abendlicher Rundgang durch den beleuchteten Schlosspark mit Licht- und Klanginstallationen.', NULL, 2, 'https://www.schloss-benrath.de/en/the-illuminated-gardens', 'https://www.schloss-benrath.de/en/the-illuminated-gardens', NULL),
    ('Silvester in Altstadt und am Rhein (Jahreswechsel 2026/27)', 'nightlife', '2026-12', '2026-12-31'::date, '2026-12-31'::date, true, 'Altstadt, Rheinuferpromenade', 'Jahreswechsel mit Partys in der Altstadt und an den Kasematten am Rhein. In der Altstadt gilt wieder eine Feuerwerksverbotszone.', NULL, 1, 'https://www.duesseldorf.de', 'https://www.visitduesseldorf.de/event/silvester-2026-an-den-kasematten-83bed4f695', NULL),
    ('boot Düsseldorf', 'sport', '2027-01', '2027-01-23'::date, '2027-01-31'::date, true, 'Messe Düsseldorf', 'Eine der größten Boots- und Wassersportmessen der Welt, offen für Publikum.', 'über 200.000 (2026, Messe-Pressemitteilung)', 2, 'https://www.boot.com', 'https://www.boot.com/en/Media_News/Press/Press_Material/Press_Releases/Cast_off_for_boot_D%C3%BCsseldorf_2027', NULL),
    ('düsseldorf photo+ (Biennale für Fotografie und Medienkunst)', 'kultur', '2027-02', '2027-02-16'::date, '2027-03-29'::date, true, 'stadtweit, zentrale Ausstellung im Kunstpalast', 'Stadtweite Biennale mit Ausstellungen zu Fotografie und medienbasierter Kunst, 2027 mit Zentralausstellung im Kunstpalast.', NULL, 2, 'https://www.duesseldorf.de/fotografie/duesseldorf-photo-plus', 'https://www.duesseldorf.de/fotografie/duesseldorf-photo-plus', NULL),
    ('Altweiberfastnacht', 'community', '2027-02', '2027-02-04'::date, '2027-02-04'::date, true, 'Altstadt, Marktplatz', 'Auftakt des Straßenkarnevals: Um 11:11 Uhr stürmen die Möhnen das Rathaus, danach feiert die ganze Altstadt.', NULL, 1, 'https://www.visitduesseldorf.de/erleben/veranstaltungen/karneval', 'https://www.visitduesseldorf.de/erleben/veranstaltungen/karneval', NULL),
    ('Kinder- und Jugendumzug (Karneval)', 'familie', '2027-02', '2027-02-06'::date, '2027-02-06'::date, true, 'Innenstadt', 'Karnevalsumzug der Kinder- und Jugendgruppen durch die Innenstadt.', NULL, 2, 'https://www.visitduesseldorf.de/erleben/veranstaltungen/karneval', 'https://www.visitduesseldorf.de/erleben/veranstaltungen/karneval', NULL),
    ('Kö-Treiben (Karnevalssonntag)', 'community', '2027-02', '2027-02-07'::date, '2027-02-07'::date, true, 'Königsallee', 'Kostümiertes Treiben auf der ganzen Kö am Sonntag vor Rosenmontag.', NULL, 1, 'https://www.visitduesseldorf.de/erleben/veranstaltungen/karneval', 'https://www.visitduesseldorf.de/erleben/veranstaltungen/karneval', NULL),
    ('Rosenmontagszug', 'community', '2027-02', '2027-02-08'::date, '2027-02-08'::date, true, 'Innenstadt, Altstadt, Königsallee', 'Höhepunkt des Karnevals mit politischen Mottowagen, Fußgruppen und Kamelle.', 'ca. 600.000–700.000 (2025/2026, Presse und Stadt)', 1, 'https://www.visitduesseldorf.de/erleben/veranstaltungen/karneval', 'https://www.visitduesseldorf.de/erleben/veranstaltungen/karneval', NULL),
    ('ISTAF Indoor Düsseldorf', 'sport', '2027-02', '2027-02-13'::date, '2027-02-13'::date, true, 'PSD Bank Dome', 'Hallenleichtathletik-Meeting mit internationalen Stars, Teil der World Athletics Indoor Tour.', NULL, 2, 'https://www.visitduesseldorf.de/en/calendar-of-events/athletics-istaf-indoor-duesseldorf-2027-4690eaa41e', 'https://www.visitduesseldorf.de/en/calendar-of-events/athletics-istaf-indoor-duesseldorf-2027-4690eaa41e', NULL),
    ('Cyclingworld Europe', 'sport', '2027-03', '2027-03-12'::date, '2027-03-14'::date, true, 'Areal Böhler', 'Publikumsmesse rund ums Fahrrad mit Ausstellern und Testparcours.', NULL, 2, 'https://cyclingworld.de/en/', 'https://cyclingworld.de/en/', NULL),
    ('Art Düsseldorf', 'kultur', '2027-04', '2027-04-09'::date, '2027-04-11'::date, true, 'Areal Böhler', 'Kunstmesse für zeitgenössische Kunst mit internationalen Galerien im Industriedenkmal Areal Böhler.', NULL, 2, 'https://art-dus.de', 'https://art-dus.de', NULL),
    ('Uniper Düsseldorf Marathon', 'sport', '2027-04', '2027-04-18'::date, '2027-04-18'::date, true, 'Innenstadt, Rheinufer (Start Joseph-Beuys-Ufer)', 'Stadtmarathon mit Halbmarathon, Staffel und Kinderläufen; entlang der Strecke feiern Zehntausende.', 'ca. 16.100 Läufer und 250.000 Zuschauer (2025, Presse)', 1, 'https://www.visitduesseldorf.de/erleben/veranstaltungen/sport/uniper-duesseldorf-marathon', 'https://www.visitduesseldorf.de/erleben/veranstaltungen/sport/uniper-duesseldorf-marathon', NULL),
    ('Frühlingskirmes am Tonhallenufer', 'familie', '2027-04', NULL::date, NULL::date, false, 'Tonhallenufer (Joseph-Beuys-Ufer)', 'Frühjahrskirmes am Rheinufer mit Fahrgeschäften und Feuerwerk, rund zehn Tage.', NULL, 3, 'https://www.festivalsindeutschland.de/festival/duesseldorf-fruehlingskirmes', NULL, NULL),
    ('Kirchentag 2027 (40. Deutscher Evangelischer Kirchentag)', 'community', '2027-05', '2027-05-05'::date, '2027-05-09'::date, true, 'stadtweit', 'Großtreffen mit rund 1.000 Veranstaltungen, Konzerten und Gottesdiensten in der ganzen Stadt.', 'rund 100.000 erwartet (evangelisch.de)', 1, 'https://www.kirchentag.de', 'https://www.kirchentag.de', NULL),
    ('IIHF Eishockey-Weltmeisterschaft 2027', 'sport', '2027-05', '2027-05-14'::date, '2027-05-30'::date, true, 'PSD Bank Dome (Vorrundengruppe B, Finalrunde)', 'Heim-WM mit Vorrundengruppe B und Finale in Düsseldorf; das Eröffnungsspiel läuft am 13.5. auf Schalke.', NULL, 1, 'https://www.visitduesseldorf.de/erleben/veranstaltungen/sport/eishockey-wm-duesseldorf-2027', 'https://www.visitduesseldorf.de/erleben/veranstaltungen/sport/eishockey-wm-duesseldorf-2027', NULL),
    ('Japan-Tag Düsseldorf/NRW', 'kultur', '2027-05', '2027-05-22'::date, '2027-05-22'::date, true, 'Rheinuferpromenade, Burgplatz', 'Großes japanisches Kulturfest mit Bühnenprogramm, Cosplay, Essen und japanischem Feuerwerk über dem Rhein.', 'ca. 600.000 (Visit Düsseldorf, Pressemitteilung)', 1, 'https://www.visitduesseldorf.de/en/experience/events/japan-day-duesseldorf-nrw', 'https://www.visitduesseldorf.de/en/experience/events/japan-day-duesseldorf-nrw', NULL),
    ('CSD Düsseldorf', 'community', '2027-05', '2027-05-27'::date, '2027-05-30'::date, true, 'Innenstadt, Rheinufer, Johannes-Rau-Platz', 'Pride-Wochenende mit Demonstration „Que(e)r durch die Innenstadt“ am Samstag, Straßenfest und Bühnenprogramm am Rhein.', 'ca. 7.500 Demo-Teilnehmende erwartet (2026, Polizeiprognose)', 2, 'https://www.csd-d.de/de/', 'https://www.csd-d.de/de/', NULL),
    ('Bücherbummel auf der Kö', 'kultur', '2027-05', NULL::date, NULL::date, false, 'Königsallee', 'Mehrtägiges Literaturfest mit Bücherständen, Lesungen, Bühnen und Kinderlesezelt auf der Kö.', 'rund 200.000 (Veranstalterangabe laut ddorf-aktuell.de, Jahr unklar)', 2, NULL, NULL, NULL),
    ('Schumannfest', 'musik', '2027-06', NULL::date, NULL::date, false, 'Tonhalle und weitere Spielorte', 'Musikfest der Tonhalle rund um Robert und Clara Schumann mit Konzerten an vielen Orten.', NULL, 2, 'https://www.schumannfest.de', NULL, NULL),
    ('Art:walk Festival (Nachfolger der Nacht der Museen)', 'kultur', '2027-06', NULL::date, NULL::date, false, 'über 50 Kulturorte stadtweit, Außenbühnen', 'Museumsnacht und Bühnentag mit Programm in Museen, Galerien und Außenorten; ersetzt die Nacht der Museen.', NULL, 2, 'https://www.visitduesseldorf.de/erleben/veranstaltungen/art-walk-festival-2026', NULL, NULL),
    ('Foo Fighters – Stadionkonzert', 'musik', '2027-06', '2027-06-17'::date, '2027-06-17'::date, true, 'Merkur Spiel-Arena', 'Stadionkonzert der US-Rockband auf ihrer „Take Cover Tour 2027“.', NULL, 2, 'https://www.visitduesseldorf.de/en/our-top-events/', 'https://www.visitduesseldorf.de/en/our-top-events/', NULL),
    ('25. Düsseldorfer Frankreichfest', 'food', '2027-07', '2027-07-02'::date, '2027-07-04'::date, true, 'Burgplatz, Rathaus-Innenhof, Rheinuferpromenade', 'Drei Tage französisches Essen, Wein und Musik in der Altstadt rund um den französischen Nationalfeiertag.', 'ca. 100.000–115.000 (Visit Düsseldorf / t-online)', 1, 'https://www.visitduesseldorf.de/event/25.-duesseldorfer-frankreichfest-9c9105fc57', 'https://www.visitduesseldorf.de/en/our-top-events/', NULL),
    ('DIE GROSSE Kunstausstellung NRW', 'kultur', '2027-07', '2027-07-04'::date, '2027-08-08'::date, true, 'Kunstpalast, NRW-Forum, Ehrenhof', 'Große Verkaufsausstellung mit Werken von Künstlerinnen und Künstlern aus NRW.', NULL, 2, 'https://www.kunstpalast.de/en/programme/exhibitions/', 'https://www.visitduesseldorf.de/event/die-grosse-kunstausstellung-nrw-58ad6311aa', NULL),
    ('DoKomi', 'kultur', '2027-07', '2027-07-09'::date, '2027-07-11'::date, true, 'Messe Düsseldorf', 'Großes Anime- und Japan-Festival mit Cosplay, Händlern und Bühnenprogramm.', 'über 230.000 (2026, DoKomi-Programmheft)', 2, 'https://dokomi.de', 'https://dokomi.de/en/event/when-and-where', NULL),
    ('Die Toten Hosen – Tourfinale „Trink aus! Wir müssen gehen“', 'musik', '2027-07', '2027-07-10'::date, '2027-07-10'::date, true, 'Merkur Spiel-Arena', 'Heimspiel der Düsseldorfer Band zum Abschluss ihrer Stadiontour.', NULL, 1, 'https://www.dth.de', 'https://news.pollstar.com/2025/11/20/die-toten-hosen-sell-1m-tickets-for-open-air-stadium-tour-2026-2027/', NULL),
    ('asphalt Festival', 'kultur', '2027-07', '2027-07-14'::date, '2027-08-01'::date, true, 'Schauspielhaus und weitere Spielorte', 'Sommerfestival für Theater, Tanz, Musik und Performance an wechselnden Orten.', NULL, 2, 'https://www.asphalt-festival.de', 'https://www.asphalt-festival.de', NULL),
    ('Rheinkirmes (Größte Kirmes am Rhein)', 'familie', '2027-07', '2027-07-16'::date, '2027-07-25'::date, true, 'Oberkasseler Rheinwiesen', 'Riesige Kirmes der St.-Sebastianus-Schützen mit Fahrgeschäften, Festzelten, Drohnenshows und Höhenfeuerwerk.', 'fast 4 Mio. (2024, ddorf-aktuell.de)', 1, 'https://www.visitduesseldorf.de/erleben/veranstaltungen/rheinkirmes-duesseldorf', 'https://www.visitduesseldorf.de/event/rheinkirmes-duesseldorf-7a1c80d850', NULL),
    ('Lichterfest Schloss Benrath', 'musik', '2027-07', '2027-07-17'::date, '2027-07-17'::date, true, 'Park Schloss Benrath', 'Klassik-Open-Air mit den Düsseldorfer Symphonikern, Picknick am Spiegelweiher und Licht- und Wassershow.', 'über 10.000 (2022, ddorf-aktuell.de)', 2, 'https://www.schloss-benrath.de/en/light-festival', 'https://www.schloss-benrath.de/en/light-festival', NULL),
    ('Karol G – Stadionkonzert', 'musik', '2027-07', '2027-07-17'::date, '2027-07-17'::date, true, 'Merkur Spiel-Arena', 'Stadionkonzert der kolumbianischen Sängerin auf ihrer Tropitour.', NULL, 2, 'https://www.visitduesseldorf.de/en/our-top-events/', 'https://www.visitduesseldorf.de/en/our-top-events/', NULL),
    ('Henkel-Preis der Diana (Henkel-Renntag)', 'sport', '2027-08', NULL::date, NULL::date, false, 'Galopprennbahn Grafenberg', 'Wichtigstes deutsches Stutenrennen und größter Renntag der Düsseldorfer Rennbahn, mit Familienprogramm.', 'ca. 18.000 (2026, Henkel-Pressemitteilung)', 2, 'https://www.duesseldorf-galopp.de', NULL, NULL),
    ('Rund um die Kö (Radrennen)', 'sport', '2027-08', NULL::date, NULL::date, false, 'Königsallee', 'Traditionelles Radrennen auf einem Rundkurs um die Kö mit Nachwuchs- und Profirennen.', NULL, 2, 'https://www.visitduesseldorf.de/informieren/duesseldorf-mit-dem-rad/rund-um-die-koe', NULL, NULL),
    ('Gourmet Festival Düsseldorf', 'food', '2027-08', '2027-08-20'::date, '2027-08-22'::date, true, 'Königsallee', 'Open-Air-Genussfest mit rund 200 Ständen auf über zwei Kilometern Kö, Eintritt frei.', 'bis 100.000 (Veranstalterangabe laut festivalsindeutschland.de)', 2, 'https://www.wellfairs.de', 'https://www.wellfairs.de', NULL),
    ('Caravan Salon Düsseldorf', 'outdoor', '2027-08', '2027-08-27'::date, '2027-09-05'::date, true, 'Messe Düsseldorf', 'Weltgrößte Messe für Reisemobile und Caravans, offen für Publikum.', '259.000 (2026, caravan-salon.de)', 2, 'https://www.caravan-salon.de', 'https://www.caravan-salon.de', NULL),
    ('Neusser Bürger-Schützenfest', 'community', '2027-08', '2027-08-28'::date, '2027-08-31'::date, true, 'Innenstadt Neuss, Festwiese', 'Eines der größten Schützenfeste der Welt mit Paraden, Fackelzug und Kirmes.', 'bis 1 Mio. über alle Tage (Stadt Neuss, älterer Wert)', 2, 'https://www.schuetzenfest-neuss.com', 'https://www.schuetzenfest-neuss.com', NULL),
    ('DC Open (Düsseldorf Cologne Open Galleries)', 'kultur', '2027-09', NULL::date, NULL::date, false, 'Galerien in Düsseldorf und Köln', 'Galerienwochenende zum Start der Kunstsaison mit rund 50 Galerien in beiden Städten.', NULL, 2, 'https://www.dc-open.de', NULL, NULL),
    ('Street Food & Music Festival', 'food', '2027-09', NULL::date, NULL::date, false, 'Schadowplatz', 'Streetfood-Stände und Live-Musik mitten in der Innenstadt, Eintritt frei.', NULL, 3, 'https://www.festivalsindeutschland.de/festival/street-food-music-festival-duesseldorf-september', NULL, NULL),
    ('Kunstpunkte (offene Ateliers)', 'kultur', '2027-09', NULL::date, NULL::date, false, 'Ateliers und Off-Räume stadtweit', 'Hunderte Künstlerinnen und Künstler öffnen an zwei Wochenenden ihre Ateliers für Besuch und Gespräch.', NULL, 2, 'https://www.kunstpunkte.de', NULL, NULL),
    ('Weltkindertag – Kinderfest am Rhein', 'familie', '2027-09', NULL::date, NULL::date, false, 'Rheinuferpromenade (Rheinknie bis Burgplatz)', 'Großes nichtkommerzielles Familienfest zum Weltkindertag mit Bühnen und Mitmachständen entlang des Rheinufers.', 'über 130.000 (2019, Stadt laut ddorf-aktuell.de)', 2, 'https://www.duesseldorf.de/jugendamt/veranstaltungen/weltkindertag', NULL, NULL),
    ('Düsseldorf Festival!', 'kultur', '2027-09', '2027-09-15'::date, '2027-10-03'::date, true, 'Theaterzelt am Burgplatz und weitere Orte', 'Festival für Theater, Tanz, Musik und Artistik im großen Zelt am Rhein.', 'ca. 20.000 je Jahr (nrw-tourism.com)', 2, 'https://www.duesseldorf-festival.de', 'https://www.duesseldorf-festival.de', NULL),
    ('Tag der Deutschen Einheit – Bürgerfest', 'community', '2027-10', '2027-10-01'::date, '2027-10-03'::date, true, 'Innenstadt', 'Dreitägiges Bürgerfest unter dem Motto „Gemeinsam verbunden“ mit Programm im Herzen der Stadt und Festakt.', 'ca. 800.000 erwartet (dpa, laut Entwurf)', 1, 'https://www.tagderdeutscheneinheit.de', 'https://www.land.nrw/brp', NULL),
    ('New Fall Festival', 'musik', '2027-10', NULL::date, NULL::date, false, 'wechselnde besondere Spielorte (z. B. Rheinterrasse, Johanneskirche)', 'Konzertreihe mit internationalem Indie, Pop und Art-Pop an ungewöhnlichen Orten.', NULL, 2, 'https://www.visitduesseldorf.de/event/new-fall-festival-2026-50cfc2b5fa', NULL, NULL),
    ('Hoppeditz-Erwachen (Sessionsauftakt Karneval)', 'community', '2027-11', NULL::date, NULL::date, false, 'Marktplatz vor dem Rathaus', 'Der Hoppeditz erwacht um 11:11 Uhr auf dem Marktplatz und eröffnet die Karnevalssession.', NULL, 1, 'https://www.visitduesseldorf.de/erleben/veranstaltungen/karneval', NULL, NULL),
    ('Düsseldorfer Weihnachtsmarkt (Saison 2027)', 'food', '2027-11', NULL::date, NULL::date, false, 'Altstadt, Königsallee, Schadowstraße (mehrere Themenmärkte)', 'Themenmärkte zwischen Altstadt und Kö in der Adventszeit.', 'Größenordnung Millionen je Saison (keine geprüfte Zahl)', 1, 'https://www.visitduesseldorf.de/weihnachtsmarkt', NULL, '/guides/weihnachtsmaerkte'),
    ('Silvester in Altstadt und am Rhein (Jahreswechsel 2027/28)', 'nightlife', '2027-12', NULL::date, NULL::date, false, 'Altstadt, Rheinuferpromenade', 'Jahreswechsel mit Partys in der Altstadt und am Rhein; Regeln zum Feuerwerksverbot werden jährlich neu veröffentlicht.', NULL, 1, 'https://www.duesseldorf.de', NULL, NULL)
ON CONFLICT ((lower(name)), monat) DO UPDATE
SET kategorie = EXCLUDED.kategorie, datum_von = EXCLUDED.datum_von, datum_bis = EXCLUDED.datum_bis,
    termin_belegt = EXCLUDED.termin_belegt, ort = EXCLUDED.ort, beschreibung = EXCLUDED.beschreibung,
    besucher_ca = EXCLUDED.besucher_ca, bedeutung = EXCLUDED.bedeutung, website = EXCLUDED.website,
    quelle_url = EXCLUDED.quelle_url, link_intern = EXCLUDED.link_intern, geaendert_am = now();

-- ── Kontrolle: alle Zeilen „ok“ ──────────────────────────────────────────────────────────────────────────────
SELECT CASE WHEN (SELECT count(*) FROM public.orte WHERE kapazitaet_klasse IS NOT NULL OR kapazitaet IS NOT NULL) >= 84
            THEN 'ok: Ortsgrößen eingetragen' ELSE 'FEHLT: Ortsgrößen (erwartet mindestens 84)' END AS kontrolle
UNION ALL
SELECT CASE WHEN (SELECT kapazitaet_klasse FROM public.orte WHERE id = 'a448d28a-c22b-42a2-8eee-5f8eac28666e') = 'XL'
             AND (SELECT kapazitaet_klasse FROM public.orte WHERE id = 'a7efb9af-fd7e-4363-bc01-0828b3a3823e') = 'L'
            THEN 'ok: Castello XL, zakk – Halle L' ELSE 'FEHLT: Castello/zakk' END
UNION ALL
SELECT CASE WHEN (SELECT count(*) FROM public.orte WHERE slug IN ('rheinterrasse-duesseldorf', 'paul-janes-stadion', 'open-air-park-duesseldorf')
                  AND typ = 'spielstaette' AND aktiv AND kapazitaet_klasse = 'XL'
                  AND jsonb_array_length(extras #> '{spielstaette,event_orte}') >= 1) = 3
            THEN 'ok: drei neue Spielstätten' ELSE 'FEHLT: neue Spielstätten' END
UNION ALL
SELECT CASE WHEN (SELECT count(*) FROM public.stadtereignisse WHERE aktiv) >= 45
            THEN 'ok: Stadtereignisse eingetragen' ELSE 'FEHLT: Stadtereignisse (erwartet mindestens 45)' END;
