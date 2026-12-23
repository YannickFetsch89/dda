-- Club-Bilder, zweiter Teil (Auftrag 23.12.2026): Knight Club, Samy's Club, Mahiki, 102 Club als eigene Dateien,
-- QUEENZ Club wieder mit gültigem Google-Foto.
-- ERST nach dem Deploy ausführen (Dateien unter web/public/ort-bilder/clubs/ müssen live sein). Wiederholbar.
--
-- Eigene Dateien: vom Auftraggeber geliefert (Facebook bzw. Tripadvisor-Foto des Betriebs, Urheber laut Auftraggeber
-- der Club selbst), als WebP ohne Metadaten gespeichert. Nachweis = Club, Link = Website des Clubs (Samy's hat keine).
-- QUEENZ: Google-Foto über die Places-API (kein Speichern der Datei – Google-Bedingungen), Urheber „KF“, mit
-- fester Kennung, damit der Erneuerungs-Job (google_fotos_erneuern.py) den Namen alle zwei Wochen nachzieht.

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
  ('102-club-neuss', '102 Club', 'https://www.102club.net/', 'Facebook-Seite des Inhabers (Datei vom Auftraggeber)')
) AS v(slug_v, nachweis, link, quelle)
WHERE orte.slug = v.slug_v AND orte.typ = 'club'
  AND orte.bild_url IS DISTINCT FROM '/ort-bilder/clubs/' || orte.slug || '.webp';

UPDATE public.orte SET
  bild_url = NULL,
  bild_attribution = 'KF',
  extras = (extras - 'foto_neu_waehlen' - 'bild_link') || jsonb_build_object(
    'google_foto', '{"name": "places/ChIJX622hTrKuEcRIP5_VBEIIy8/photos/Af18TIq6QLUqLWVVhk3JLG0JzDOdBgHexpxHw-C4nx_v5JILMO82rbRJL22y7-k2ukbSaZCWgfB-GMOjgPo42jTUc3_cHUDGrLXy1f_GkTxHHBCc32S8uQA6g2Htm7rxbZx03F8yqzeti2sjcFc3BXmiaBc8oCjGNmMJZvNJnBtc31-UWOE5AoiC91_fStKlBWMxR0vBQQW5xUDxHsX830VaFDG8PQZCisQlmcrBTcvbCUfRgyKmZN1heCcyTQjx8LjdNs5Ohbfg4-O3V_jDEwwZEMIoZsTOmgZSC4QyUjD1VqwLI6A_YNw0XukWsIrOZ40p9CCXhPunaH07oTVXwbJr_rAvEkvNvJFmR0oIsVQYJ-ZNU2cI13EjI14NSVz6HTyPJuumB7nQksU5jPthPOLHe-ZkoA", "kennung": "CIHM0ogKEICAgIDTodfnDw", "autor": "KF", "autor_url": "https://maps.google.com/maps/contrib/113046804889909693002", "breite": 4000, "hoehe": 3000}'::jsonb,
    'foto_manuell', '23.12.2026', 'foto_version', coalesce((extras->>'foto_version')::int, 0) + 1)
WHERE slug = 'queenz-club-stadtmitte' AND typ = 'club'
  AND extras->'google_foto'->>'kennung' IS DISTINCT FROM 'CIHM0ogKEICAgIDTodfnDw';

COMMIT;

-- Kontrolle: zwei „ok“-Zeilen
SELECT CASE WHEN count(*) = 4 THEN 'ok' ELSE 'FEHLT' END || ' – vier weitere Clubs mit eigenem Bild' AS pruefung
FROM public.orte WHERE typ = 'club' AND bild_url LIKE '/ort-bilder/clubs/%' AND NOT (extras ? 'foto_neu_waehlen')
  AND slug IN ('knight-club-altstadt', 'samys-club-altstadt', 'mahiki-club-duesseldorf-altstadt', '102-club-neuss')
UNION ALL
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FEHLT' END || ' – QUEENZ Club mit neuem Google-Foto'
FROM public.orte WHERE slug = 'queenz-club-stadtmitte' AND NOT (extras ? 'foto_neu_waehlen')
  AND extras->'google_foto'->>'kennung' = 'CIHM0ogKEICAgIDTodfnDw';
