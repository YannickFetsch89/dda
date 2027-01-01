-- Club-Bilder als eigene Dateien + QUEENZ Club dauerhaft geschlossen (Auftrag 23.12.2026)
-- ERST nach dem Deploy ausführen (die Bilddateien unter web/public/ort-bilder/clubs/ müssen live sein,
-- und die Website muss extras.dauerhaft_geschlossen kennen). Wiederholbar: ändert nur, was noch nicht so ist.
--
-- Bilder: von der Website des Clubs, als WebP ohne Metadaten gespeichert (scraper/orte/ortsbilder.py: abrufen,
-- umwandeln, robots.txt geprüft). Eigene Datei geht vor dem Google-Foto (lib/orte.ts ortBildUrl) – rotiert nicht mehr.
-- erlaubnis = nachtraeglich wie bei den Ortsseiten (Freigabe holt der Auftraggeber). Social nutzt den Ordner clubs/ nicht.
-- foto_neu_waehlen entfällt (Hinweis des Google-Erneuerungs-Jobs), foto_version + 1 bricht den Bild-Cache.

BEGIN;

UPDATE public.orte SET
  bild_url = '/ort-bilder/clubs/' || slug || '.webp',
  bild_attribution = v.nachweis,
  extras = (extras - 'foto_neu_waehlen' - 'bild_fokus') || jsonb_build_object(
    'bild_link', v.seite, 'bild_quelle', v.bild, 'bild_abruf', '2026-12-23', 'erlaubnis', 'nachtraeglich',
    'foto_manuell', '23.12.2026', 'foto_version', coalesce((extras->>'foto_version')::int, 0) + 1)
FROM (VALUES
  ('graf-event-location-stadtmitte', 'graf.events', 'https://graf.events/',
   'https://graf.events/img/fotos/graf-saal-licht-klein.webp'),
  ('smiley-club-duesseldorf-altstadt', 'smiley-club.de', 'https://smiley-club.de/',
   'https://smiley-club.de/wp-content/uploads/2026/10/Suky-2026-10-29-21.46.59-1-1536x864.jpg'),
  ('diamond-club-cocktailbar-duesseldorf-altstadt', 'diamondcocktailbar.de', 'https://diamondcocktailbar.de/',
   'https://diamondcocktailbar.de/fotos/diamond-bar.jpg')
) AS v(slug_v, nachweis, seite, bild)
WHERE orte.slug = v.slug_v AND orte.typ = 'club'
  AND orte.bild_url IS DISTINCT FROM '/ort-bilder/clubs/' || orte.slug || '.webp';

-- QUEENZ Club: dauerhaft geschlossen. Bleibt aktiv, damit die Detailseite mit Hinweis erreichbar bleibt (noindex);
-- Liste, Karte, Stadtteilseiten, Sitemap und „Ähnliche Clubs“ blenden ihn aus (web/lib/clubs.ts istGeschlossen).
UPDATE public.orte SET extras = extras || '{"dauerhaft_geschlossen": "2026-12-23"}'::jsonb
WHERE slug = 'queenz-club-stadtmitte' AND typ = 'club' AND NOT (extras ? 'dauerhaft_geschlossen');

COMMIT;

-- Kontrolle: drei „ok“-Zeilen
SELECT CASE WHEN count(*) = 3 THEN 'ok' ELSE 'FEHLT' END || ' – drei Clubs mit eigenem Bild' AS pruefung
FROM public.orte WHERE typ = 'club' AND bild_url LIKE '/ort-bilder/clubs/%'
  AND slug IN ('graf-event-location-stadtmitte', 'smiley-club-duesseldorf-altstadt', 'diamond-club-cocktailbar-duesseldorf-altstadt')
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FEHLT' END || ' – kein Hinweis „Foto neu wählen“ mehr bei diesen drei'
FROM public.orte WHERE extras ? 'foto_neu_waehlen'
  AND slug IN ('graf-event-location-stadtmitte', 'smiley-club-duesseldorf-altstadt', 'diamond-club-cocktailbar-duesseldorf-altstadt')
UNION ALL
SELECT CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FEHLT' END || ' – QUEENZ Club dauerhaft geschlossen, weiter aktiv'
FROM public.orte WHERE slug = 'queenz-club-stadtmitte' AND aktiv AND extras->>'dauerhaft_geschlossen' = '2026-12-23';
