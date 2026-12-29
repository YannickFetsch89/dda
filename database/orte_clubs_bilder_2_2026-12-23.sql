-- Club-Bilder, zweiter Teil (Auftrag 23.12.2026). ERST nach dem Deploy ausführen. Wiederholbar.
--
-- Eigene Dateien (web/public/ort-bilder/clubs/): Knight Club, Samy's Club, Mahiki, 102 Club, The Eight, Nachtresidenz –
-- Dateien vom Auftraggeber (Website bzw. Facebook/Tripadvisor-Foto des Betriebs, Urheber laut Auftraggeber der Club
-- selbst), als WebP ohne Metadaten. Nachweis = Club, Link = Website des Clubs (Samy's hat keine).
-- Google-Fotos (nie als Datei – Google-Bedingungen): QUEENZ, Revolution Nachtpalast, Rio Arriba, Kulturschlachthof R25,
-- über die Places-API demselben Foto zugeordnet (Bildvergleich), mit Urheber und fester Kennung – der Erneuerungs-Job
-- (google_fotos_erneuern.py) zieht den Fotonamen alle zwei Wochen nach.
-- Am Ende: Text von Rio Arriba (Bar-Hinweis).

BEGIN;

UPDATE public.orte SET
  bild_url = '/ort-bilder/clubs/' || slug || '.webp',
  bild_attribution = v.nachweis,
  extras = (extras - 'foto_neu_waehlen' - 'bild_fokus' - 'bild_link') || jsonb_strip_nulls(jsonb_build_object(
    'bild_link', v.link, 'bild_quelle', v.quelle, 'bild_abruf', '2026-12-23', 'erlaubnis', 'nachtraeglich',
    'foto_manuell', '23.12.2026', 'foto_version', coalesce((extras->>'foto_version')::int, 0) + 1))
FROM (VALUES
  ('knight-club-altstadt', 'Knight Club', 'https://www.knight-club.de/', 'Facebook-Seite des Clubs (Datei vom Auftraggeber)'),
  ('samys-club-altstadt', 'Samy''s Club', NULL, 'Facebook-Seite des Clubs (Datei vom Auftraggeber)'),
  ('mahiki-club-duesseldorf-altstadt', 'Mahiki', 'https://mahikiclub.de/', 'Foto des Clubs auf Tripadvisor (Datei vom Auftraggeber)'),
  ('102-club-neuss', '102 Club', 'https://www.102club.net/', 'Facebook-Seite des Inhabers (Datei vom Auftraggeber)'),
  ('the-eight', 'the-eight.de', 'https://www.the-eight.de/', 'Website des Clubs (Datei vom Auftraggeber)'),
  ('nachtresidenz-duesseldorf-pempelfort', 'Nachtresidenz', 'https://www.nachtresidenz.de/', 'Facebook-Seite des Inhabers (Datei vom Auftraggeber)')
) AS v(slug_v, nachweis, link, quelle)
WHERE orte.slug = v.slug_v AND orte.typ = 'club'
  AND orte.bild_url IS DISTINCT FROM '/ort-bilder/clubs/' || orte.slug || '.webp';

UPDATE public.orte SET
  bild_url = NULL,
  bild_attribution = 'Revolution Nachtpalast',
  extras = (extras - 'foto_neu_waehlen' - 'bild_link') || jsonb_build_object(
    'google_foto', '{"name": "places/ChIJv4tvUTa0uEcR9GZmA2GGQ9M/photos/Af18TIqlhLLg1kkmgXc4WifP-Kf-RRz2lMCGmEoakCdjNpy1QhTZMDgpOEpmIBdckD_wKtqTxh2-327uFSaiAvPR7bCtN9pIDCXi6gvealDYarXp4K5YsWoeXG_7sNxE_wo2qXEst2bR_lx82_7_8SjVgUP-U9NW-TPWvul1Lr3gANXrGHvoA8tvvivtrywjrxLKtwVttvvajWTIWNpiVz9Ewds-j2soaT5K4h3A1xm55ns2wXzdTEBS7rNxCyO7v6F3qrtSuWNSdrZAp6Ga8a6vpqMkyaoUO0kIKjggcxm_yxkab0HFqOfNFTGk7Dl4LaEWZFpRkhjGiYfmdh0Kx3AxgQSL6iIBig1CgJCHm73StuzX5hTMXqqqLWjDTCRra9UvtWGVFrNVQI2zX7BJ3BwM-8FV0vpW5Cc", "kennung": "CIHM0ogKEICAgICeoYy6sgE", "autor": "Revolution Nachtpalast", "autor_url": "https://maps.google.com/maps/contrib/107382531283687926968", "breite": 1200, "hoehe": 857}'::jsonb,
    'foto_manuell', '23.12.2026', 'foto_version', coalesce((extras->>'foto_version')::int, 0) + 1)
WHERE slug = 'revolution-nachtpalast-neuss' AND typ = 'club' AND extras->'google_foto'->>'kennung' IS DISTINCT FROM 'CIHM0ogKEICAgICeoYy6sgE';

UPDATE public.orte SET
  bild_url = NULL,
  bild_attribution = 'houzan Taher',
  extras = (extras - 'foto_neu_waehlen' - 'bild_link') || jsonb_build_object(
    'google_foto', '{"name": "places/ChIJh6yYZBjKuEcRmBtQN1OPUm4/photos/Af18TIrPQy8BokPAUbPEWy2AvwVpU1Oy6MyX2JgXKsxhabYhbngG_W6155bj23YXFqF2X3lN6-lKiVE62_SgoQp-RojqHP7LJ21BZJEGf-EezjMVLWKNTHVmb-Oo6ZTtYQe8tC6l6ZRuXynQ4ZPFy4fxSfjeaiqQ_CXsy6Q_Fr-tE87xlw94srVLUbpIwR84aKPBNsrRmcb_hTHgAF3xwWZwk8rhS9WLXyajw2oUlBPaszvCky9QOlm7FrlsBjwZJKnJRs6jtowCQhkQ1YafPTO4v2S14yzB2V99UnsYmLFFeH5BBlHTvcs-ySQObNzgcv12RHA5DMpkai8JX3wkkr-RnPU9vit496ZHtUT0sxQZoUi3F3eF2EuAjpaFHPp0_pUyJEYZTi6FTS5l8O43Q-zZDcZ4NaJV", "kennung": "CIHM0ogKEICAgIDH_JrxtgE", "autor": "houzan Taher", "autor_url": "https://maps.google.com/maps/contrib/106636692741062066085", "breite": 4000, "hoehe": 2252}'::jsonb,
    'foto_manuell', '23.12.2026', 'foto_version', coalesce((extras->>'foto_version')::int, 0) + 1)
WHERE slug = 'rio-arriba-altstadt' AND typ = 'club' AND extras->'google_foto'->>'kennung' IS DISTINCT FROM 'CIHM0ogKEICAgIDH_JrxtgE';

UPDATE public.orte SET
  bild_url = NULL,
  bild_attribution = 'Alexander Ries',
  extras = (extras - 'foto_neu_waehlen' - 'bild_link') || jsonb_build_object(
    'google_foto', '{"name": "places/ChIJ5U_l65bJuEcRdzcBDa75aNI/photos/Af18TIq_EDot81iW4HzSIs9UUtsLEJRcTmgZnKPTsUz-cDgC_iQ3lKrDzhc462znvz0YfdLg46detKR_Ft9_slqh2oplBHdpIlmmCAwYcXkmG8iUeaWN1Q5fliaw4_Dq82QM1Sk2bFXXpvLs3ahmH7GZWm6oLCkPkV7MF04pZ5OGTmRHWfFqJ_qPjDWPlJsUVjzTZ57twaKsrDJtzYpY7tT_HuFkrDi5XR-sEbowduqGMces6GNOOHwf1Dd9ksI8PhP8t5tbFwBYMcsuUh2zixKN6i1IITHfFo-VoZfQf7DkYyfaTemlfoT6P5Pw5Nydlr1tAL-0EJsS3sVriITCRDnBIqmIPcxFKb9TSPjgEYGhMREm-q2SfmG4V88W7ICV4d849BCZlmmReOqAExXxMdQE5VzktH8", "kennung": "CIHM0ogKEICAgICE37L8Yw", "autor": "Alexander Ries", "autor_url": "https://maps.google.com/maps/contrib/110343048603683275216", "breite": 4032, "hoehe": 3024}'::jsonb,
    'foto_manuell', '23.12.2026', 'foto_version', coalesce((extras->>'foto_version')::int, 0) + 1)
WHERE slug = 'kulturschlachthof-r25' AND typ = 'club' AND extras->'google_foto'->>'kennung' IS DISTINCT FROM 'CIHM0ogKEICAgICE37L8Yw';

UPDATE public.orte SET
  bild_url = NULL,
  bild_attribution = 'KF',
  extras = (extras - 'foto_neu_waehlen' - 'bild_link') || jsonb_build_object(
    'google_foto', '{"name": "places/ChIJX622hTrKuEcRIP5_VBEIIy8/photos/Af18TIq6QLUqLWVVhk3JLG0JzDOdBgHexpxHw-C4nx_v5JILMO82rbRJL22y7-k2ukbSaZCWgfB-GMOjgPo42jTUc3_cHUDGrLXy1f_GkTxHHBCc32S8uQA6g2Htm7rxbZx03F8yqzeti2sjcFc3BXmiaBc8oCjGNmMJZvNJnBtc31-UWOE5AoiC91_fStKlBWMxR0vBQQW5xUDxHsX830VaFDG8PQZCisQlmcrBTcvbCUfRgyKmZN1heCcyTQjx8LjdNs5Ohbfg4-O3V_jDEwwZEMIoZsTOmgZSC4QyUjD1VqwLI6A_YNw0XukWsIrOZ40p9CCXhPunaH07oTVXwbJr_rAvEkvNvJFmR0oIsVQYJ-ZNU2cI13EjI14NSVz6HTyPJuumB7nQksU5jPthPOLHe-ZkoA", "kennung": "CIHM0ogKEICAgIDTodfnDw", "autor": "KF", "autor_url": "https://maps.google.com/maps/contrib/113046804889909693002", "breite": 4000, "hoehe": 3000}'::jsonb,
    'foto_manuell', '23.12.2026', 'foto_version', coalesce((extras->>'foto_version')::int, 0) + 1)
WHERE slug = 'queenz-club-stadtmitte' AND typ = 'club' AND extras->'google_foto'->>'kennung' IS DISTINCT FROM 'CIHM0ogKEICAgIDTodfnDw';

-- Rio Arriba (Auftraggeber 23.12.2026): eher eine Bar mit Club-Abenden. Bleibt Club (typ unverändert, nicht im
-- Bar-Guide – Bar-Wertung 6,8 liegt unter 7,0), Text mit diesem Hinweis. Die Bar-Wertung steht nur als Vermerk in
-- extras.bar_pruefung (nicht als ddd_wertung: die würde im Admin den Club-Score überdecken).
UPDATE public.orte SET
  beschreibung = 'Das Rio Arriba ist eher eine kleine Latino-Bar als ein klassischer Club: mitten in der Altstadt, mit Cocktails, Latin-Musik und Raucherbereich. Regelmäßig werden die Tische weggeräumt – dann wird aus der Bar ein Club mit DJ und es wird getanzt.

• Clubabende mit DJ am Wochenende
• Live-Musik bei einzelnen Veranstaltungen
• Tanzkurse für Salsa, Bachata, Kizomba und Lambada

Den ganzen Laden kannst Du für eigene Feiern mieten, für bis zu 100 Personen.

Die Google-Bewertungen sind gemischt: Manche loben Musik und Drinks, andere kritisieren Sauberkeit, Türpolitik und Service.',
  highlight = 'Latino-Bar in der Altstadt, in der regelmäßig die Tische weichen und DJs zum Tanzen auflegen.',
  extras = extras || '{"bar_pruefung": {"wertung": 6.8, "datum": "2026-12-23", "ergebnis": "eher Bar mit Clubabenden, bleibt Club, nicht im Bar-Guide"}}'::jsonb
WHERE slug = 'rio-arriba-altstadt' AND typ = 'club';

COMMIT;

-- Kontrolle: drei „ok“-Zeilen
SELECT CASE WHEN count(*) = 6 THEN 'ok' ELSE 'FEHLT' END || ' – 6 Clubs mit eigenem Bild' AS pruefung
FROM public.orte WHERE typ = 'club' AND bild_url LIKE '/ort-bilder/clubs/%' AND NOT (extras ? 'foto_neu_waehlen')
  AND slug IN ('knight-club-altstadt', 'samys-club-altstadt', 'mahiki-club-duesseldorf-altstadt', '102-club-neuss', 'the-eight', 'nachtresidenz-duesseldorf-pempelfort')
UNION ALL
SELECT CASE WHEN count(*) = 4 THEN 'ok' ELSE 'FEHLT' END || ' – 4 Clubs mit neuem Google-Foto'
FROM public.orte o JOIN (VALUES ('revolution-nachtpalast-neuss', 'CIHM0ogKEICAgICeoYy6sgE'), ('rio-arriba-altstadt', 'CIHM0ogKEICAgIDH_JrxtgE'), ('kulturschlachthof-r25', 'CIHM0ogKEICAgICE37L8Yw'), ('queenz-club-stadtmitte', 'CIHM0ogKEICAgIDTodfnDw')) AS k(slug_k, kennung)
  ON o.slug = k.slug_k AND o.extras->'google_foto'->>'kennung' = k.kennung AND o.bild_url IS NULL AND NOT (o.extras ? 'foto_neu_waehlen')
UNION ALL
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FEHLT' END || ' – Rio Arriba mit Bar-Hinweis im Text'
FROM public.orte WHERE slug = 'rio-arriba-altstadt' AND typ = 'club' AND beschreibung LIKE 'Das Rio Arriba ist eher eine kleine Latino-Bar%'
  AND extras->'bar_pruefung'->>'wertung' = '6.8';
