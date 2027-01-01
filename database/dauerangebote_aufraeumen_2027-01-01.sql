-- Plan Dauerangebote (docs/plan-dauerangebote-2027-01-01.md), Schritt 5 (E8, E9, Anhang D1/D6). Wiederholbar.
-- Projekt dqckcszxoyaxiwwcgxxk (DDA), nicht Ein.Blick.
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle.
-- Am besten vor dem nächsten Scraper-Lauf (D6). Läuft der Scraper vorher, ist das unschädlich: Er macht je Tour die
-- jüngste Zeile zur Dauerzeile, und diese SQL erkennt sie als vorhanden (kein zweites Umwandeln).
--
-- Stand 01.01.2027: 16 jederzeit machbare Touren von Rausgegangen (Smartphone-Stadtführungen, Escape the City,
-- Questies, Outdoor-Gameshow, KI-Krimitour) mit zusammen 381 Tageszeilen um „00:00“, je Tour bis zu 26 Tage. Feste
-- Liste der URL-Stämme (Adresse ohne die täglich wechselnde Zahl am Ende, wie pipeline/dauerangebote.url_stamm).
--
-- D1 Dauerzeile: Je Stamm wird die jüngste sichtbare Tageszeile (00:00, ohne Laufzeit) zur Dauerzeile: keine Uhrzeit,
--    Hinweis „jederzeit“, Ende offen, Laufzeit bis Tag + 14 (wie der Code, NACHLAUF_TAGE). Nur, wenn der Stamm noch
--    keine Dauerzeile hat und keine andere Zeile mit gleichem Titel, Tag und Ort ohne Uhrzeit existiert (Unique-Key
--    titel + datum + ort + uhrzeit, NULLS NOT DISTINCT). Redaktionell gepflegte Felder bleiben unberührt.
-- D2 Weiterleitung: Alle übrigen Tageszeilen des Stamms, vergangen wie künftig, auch mit älterer Ortsschreibweise
--    („Düsseldorf, Bolkerstraße“), bekommen eine 301 auf die Dauerzeile (event_seo_entscheidungen).
-- D3 Ausblenden: nur Zeilen, deren Weiterleitung auf die Dauerzeile ihres Stamms steht.
-- G  „Geschlossen“ (KIT, 24.12. und 31.12., E9): ausblenden, Adresse „gone“ (410) – es war nie ein Event.
-- E  Einmalige Rausgegangen-Zeilen um 00:00 (E1), außer Musik und Nightlife: Uhrzeit auf null („ganztägig“ bzw.
--    ohne Uhrzeit). Neue Touren vom 01.01. (Oberkassel, Gerresheim, „Immer der Düssel nach“) gehören dazu; der
--    nächste Lauf macht sie bei der zweiten Sichtung zur Dauerzeile.
-- Ohne temporäre Tabelle, jede Anweisung mit eigenem WITH (D11 Häuser-Plan). Rückweg: abgelehnt = false, Einträge in
-- event_seo_entscheidungen löschen, Dauerzeilen im Admin zurücksetzen (uhrzeit_hinweis leeren, datum_bis leeren).

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
WITH stamm (stamm) AS (VALUES
  ('/events/abenteuer-in-dusseldorf-questies-die-rettung-des-himmelstemp'),
  ('/events/altstadt-kneipentour-mit-allen-bier-kneipengeschichten-auf-d'),
  ('/events/bahnhofsviertel-attraktiv-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/die-ko-dusseldorfs-nobelboulevard-stadtfuhrung-mit-deinem-sm'),
  ('/events/dusseldorfs-kuriose-fakten-unnutzes-wissen-stadtfuhrung-mit-'),
  ('/events/entdecke-die-zweite-altstadt-von-dusseldorf-kaiserswerth-fuh'),
  ('/events/escape-the-city-dusseldorf-das-ungeklarte-verbrechen-mit-ech'),
  ('/events/escape-the-city-dusseldorf-der-goldene-orden-mit-echtem-spie'),
  ('/events/escape-the-city-dusseldorf-der-verdachtige-fund-am-wasser-mi'),
  ('/events/escape-the-city-dusseldorf-die-vermisste-opernsangerin-mit-e'),
  ('/events/konnichiwa-in-klein-tokio-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/medienhafen-stadtfuhrung-mal-anders-die-jagd-nach-den-flossi'),
  ('/events/outdoor-gameshow-dusseldorf-adventure-battle-fur-410-persone'),
  ('/events/selbstgefuhrte-ki-krimitour-ein-krimi-outdoor-escape-in-duss'),
  ('/events/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone'),
  ('/events/true-crime-tour-vampir-von-dusseldorf-peter-kurten-stadtfuhr')
), rg AS (
  SELECT e.*, lower(regexp_replace(regexp_replace(split_part(split_part(regexp_replace(e.quelle_url, '^https?://[^/]+', ''),
         '?', 1), '#', 1), '/+$', ''), '-[0-9]+$', '')) AS url_stamm
  FROM public.events e WHERE e.quelle_name = 'Rausgegangen'
), dauer AS (
  SELECT DISTINCT ON (rg.url_stamm) rg.url_stamm, rg.id, rg.datum,
         '/event/' || CASE WHEN lower(rg.kategorie) = 'family' THEN 'familie' ELSE lower(rg.kategorie) END || '/' || rg.slug AS pfad
  FROM rg JOIN stamm s ON s.stamm = rg.url_stamm
  WHERE rg.uhrzeit_hinweis = 'jederzeit' AND rg.uhrzeit IS NULL AND rg.abgelehnt = false AND rg.slug IS NOT NULL
  ORDER BY rg.url_stamm, rg.datum DESC, rg.id
)
SELECT 'D' AS teil, s.stamm AS was,
       count(rg.id) FILTER (WHERE rg.abgelehnt = false AND rg.uhrzeit = '00:00' AND rg.datum_bis IS NULL) AS tageszeilen_sichtbar,
       max(rg.datum) FILTER (WHERE rg.abgelehnt = false AND rg.uhrzeit = '00:00' AND rg.datum_bis IS NULL) AS juengster_tag,
       CASE WHEN max(d.id::text) IS NOT NULL THEN 'Dauerzeile vorhanden – übrige werden umgeleitet'
            WHEN count(rg.id) FILTER (WHERE rg.abgelehnt = false AND rg.uhrzeit = '00:00' AND rg.datum_bis IS NULL) = 0
              THEN 'nichts zu tun'
            ELSE 'jüngste Zeile wird Dauerzeile, übrige werden umgeleitet' END AS stand
FROM stamm s
LEFT JOIN rg ON rg.url_stamm = s.stamm
LEFT JOIN dauer d ON d.url_stamm = s.stamm
GROUP BY s.stamm
UNION ALL
SELECT 'G', e.titel || ' · ' || e.ort || ' · ' || e.datum, NULL, NULL,
       CASE WHEN e.abgelehnt THEN 'schon ausgeblendet' ELSE 'wird ausgeblendet (gone)' END
FROM public.events e WHERE e.id IN ('8e57646b-a056-4db8-87d0-95ee0a7feb7b'::uuid, '72ae4f37-1b70-4b02-8e58-b31e63948505'::uuid)
UNION ALL
SELECT 'E', e.datum || ' · ' || e.kategorie || ' · ' || e.titel || ' · ' || e.ort, NULL, NULL,
       CASE WHEN e.kategorie IN ('nightlife', 'musik') THEN 'bleibt 00:00 (Musik/Nightlife)'
            ELSE 'Uhrzeit wird null' END
FROM (
  SELECT e.*, lower(regexp_replace(regexp_replace(split_part(split_part(regexp_replace(e.quelle_url, '^https?://[^/]+', ''),
         '?', 1), '#', 1), '/+$', ''), '-[0-9]+$', '')) AS url_stamm
  FROM public.events e WHERE e.quelle_name = 'Rausgegangen'
) e
WHERE e.uhrzeit = '00:00' AND e.datum_bis IS NULL AND e.abgelehnt = false
  AND e.url_stamm NOT IN (SELECT stamm FROM stamm) AND lower(trim(e.titel)) <> 'geschlossen'
ORDER BY 1, 2;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
BEGIN;

-- D1: jüngste Tageszeile je Stamm → Dauerzeile (nur Stämme ohne Dauerzeile)
WITH stamm (stamm) AS (VALUES
  ('/events/abenteuer-in-dusseldorf-questies-die-rettung-des-himmelstemp'),
  ('/events/altstadt-kneipentour-mit-allen-bier-kneipengeschichten-auf-d'),
  ('/events/bahnhofsviertel-attraktiv-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/die-ko-dusseldorfs-nobelboulevard-stadtfuhrung-mit-deinem-sm'),
  ('/events/dusseldorfs-kuriose-fakten-unnutzes-wissen-stadtfuhrung-mit-'),
  ('/events/entdecke-die-zweite-altstadt-von-dusseldorf-kaiserswerth-fuh'),
  ('/events/escape-the-city-dusseldorf-das-ungeklarte-verbrechen-mit-ech'),
  ('/events/escape-the-city-dusseldorf-der-goldene-orden-mit-echtem-spie'),
  ('/events/escape-the-city-dusseldorf-der-verdachtige-fund-am-wasser-mi'),
  ('/events/escape-the-city-dusseldorf-die-vermisste-opernsangerin-mit-e'),
  ('/events/konnichiwa-in-klein-tokio-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/medienhafen-stadtfuhrung-mal-anders-die-jagd-nach-den-flossi'),
  ('/events/outdoor-gameshow-dusseldorf-adventure-battle-fur-410-persone'),
  ('/events/selbstgefuhrte-ki-krimitour-ein-krimi-outdoor-escape-in-duss'),
  ('/events/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone'),
  ('/events/true-crime-tour-vampir-von-dusseldorf-peter-kurten-stadtfuhr')
), rg AS (
  SELECT e.*, lower(regexp_replace(regexp_replace(split_part(split_part(regexp_replace(e.quelle_url, '^https?://[^/]+', ''),
         '?', 1), '#', 1), '/+$', ''), '-[0-9]+$', '')) AS url_stamm
  FROM public.events e WHERE e.quelle_name = 'Rausgegangen'
), dauer AS (
  SELECT DISTINCT ON (rg.url_stamm) rg.url_stamm, rg.id, rg.datum,
         '/event/' || CASE WHEN lower(rg.kategorie) = 'family' THEN 'familie' ELSE lower(rg.kategorie) END || '/' || rg.slug AS pfad
  FROM rg JOIN stamm s ON s.stamm = rg.url_stamm
  WHERE rg.uhrzeit_hinweis = 'jederzeit' AND rg.uhrzeit IS NULL AND rg.abgelehnt = false AND rg.slug IS NOT NULL
  ORDER BY rg.url_stamm, rg.datum DESC, rg.id
), neueste AS (
  SELECT DISTINCT ON (rg.url_stamm) rg.id, rg.datum
  FROM rg JOIN stamm s ON s.stamm = rg.url_stamm
  WHERE rg.uhrzeit = '00:00' AND rg.datum_bis IS NULL AND rg.abgelehnt = false AND rg.slug IS NOT NULL
    AND rg.url_stamm NOT IN (SELECT url_stamm FROM dauer)
  ORDER BY rg.url_stamm, rg.datum DESC, rg.erstellt_am DESC, rg.id
)
UPDATE public.events e
SET uhrzeit = NULL, uhrzeit_hinweis = 'jederzeit', ende_offen = true, datum_bis = n.datum + 14
FROM neueste n
WHERE e.id = n.id
  AND NOT (coalesce(e.redaktion_felder, '{}') && ARRAY['uhrzeit', 'uhrzeit_hinweis', 'datum_bis', 'ende_offen'])
  AND NOT EXISTS (SELECT 1 FROM public.events x
                  WHERE x.titel = e.titel AND x.datum = e.datum AND x.ort = e.ort AND x.uhrzeit IS NULL AND x.id <> e.id);

-- D2: übrige Tageszeilen des Stamms → 301 auf die Dauerzeile
WITH stamm (stamm) AS (VALUES
  ('/events/abenteuer-in-dusseldorf-questies-die-rettung-des-himmelstemp'),
  ('/events/altstadt-kneipentour-mit-allen-bier-kneipengeschichten-auf-d'),
  ('/events/bahnhofsviertel-attraktiv-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/die-ko-dusseldorfs-nobelboulevard-stadtfuhrung-mit-deinem-sm'),
  ('/events/dusseldorfs-kuriose-fakten-unnutzes-wissen-stadtfuhrung-mit-'),
  ('/events/entdecke-die-zweite-altstadt-von-dusseldorf-kaiserswerth-fuh'),
  ('/events/escape-the-city-dusseldorf-das-ungeklarte-verbrechen-mit-ech'),
  ('/events/escape-the-city-dusseldorf-der-goldene-orden-mit-echtem-spie'),
  ('/events/escape-the-city-dusseldorf-der-verdachtige-fund-am-wasser-mi'),
  ('/events/escape-the-city-dusseldorf-die-vermisste-opernsangerin-mit-e'),
  ('/events/konnichiwa-in-klein-tokio-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/medienhafen-stadtfuhrung-mal-anders-die-jagd-nach-den-flossi'),
  ('/events/outdoor-gameshow-dusseldorf-adventure-battle-fur-410-persone'),
  ('/events/selbstgefuhrte-ki-krimitour-ein-krimi-outdoor-escape-in-duss'),
  ('/events/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone'),
  ('/events/true-crime-tour-vampir-von-dusseldorf-peter-kurten-stadtfuhr')
), rg AS (
  SELECT e.*, lower(regexp_replace(regexp_replace(split_part(split_part(regexp_replace(e.quelle_url, '^https?://[^/]+', ''),
         '?', 1), '#', 1), '/+$', ''), '-[0-9]+$', '')) AS url_stamm
  FROM public.events e WHERE e.quelle_name = 'Rausgegangen'
), dauer AS (
  SELECT DISTINCT ON (rg.url_stamm) rg.url_stamm, rg.id, rg.datum,
         '/event/' || CASE WHEN lower(rg.kategorie) = 'family' THEN 'familie' ELSE lower(rg.kategorie) END || '/' || rg.slug AS pfad
  FROM rg JOIN stamm s ON s.stamm = rg.url_stamm
  WHERE rg.uhrzeit_hinweis = 'jederzeit' AND rg.uhrzeit IS NULL AND rg.abgelehnt = false AND rg.slug IS NOT NULL
  ORDER BY rg.url_stamm, rg.datum DESC, rg.id
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT rg.id, rg.slug, 'weiterleiten', d.pfad
FROM rg JOIN dauer d ON d.url_stamm = rg.url_stamm
WHERE rg.id <> d.id AND rg.uhrzeit = '00:00' AND rg.datum_bis IS NULL AND rg.abgelehnt = false AND rg.slug IS NOT NULL
ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();

-- D3: ausblenden – nur Zeilen, deren Weiterleitung auf die Dauerzeile ihres Stamms steht
WITH stamm (stamm) AS (VALUES
  ('/events/abenteuer-in-dusseldorf-questies-die-rettung-des-himmelstemp'),
  ('/events/altstadt-kneipentour-mit-allen-bier-kneipengeschichten-auf-d'),
  ('/events/bahnhofsviertel-attraktiv-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/die-ko-dusseldorfs-nobelboulevard-stadtfuhrung-mit-deinem-sm'),
  ('/events/dusseldorfs-kuriose-fakten-unnutzes-wissen-stadtfuhrung-mit-'),
  ('/events/entdecke-die-zweite-altstadt-von-dusseldorf-kaiserswerth-fuh'),
  ('/events/escape-the-city-dusseldorf-das-ungeklarte-verbrechen-mit-ech'),
  ('/events/escape-the-city-dusseldorf-der-goldene-orden-mit-echtem-spie'),
  ('/events/escape-the-city-dusseldorf-der-verdachtige-fund-am-wasser-mi'),
  ('/events/escape-the-city-dusseldorf-die-vermisste-opernsangerin-mit-e'),
  ('/events/konnichiwa-in-klein-tokio-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/medienhafen-stadtfuhrung-mal-anders-die-jagd-nach-den-flossi'),
  ('/events/outdoor-gameshow-dusseldorf-adventure-battle-fur-410-persone'),
  ('/events/selbstgefuhrte-ki-krimitour-ein-krimi-outdoor-escape-in-duss'),
  ('/events/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone'),
  ('/events/true-crime-tour-vampir-von-dusseldorf-peter-kurten-stadtfuhr')
), rg AS (
  SELECT e.*, lower(regexp_replace(regexp_replace(split_part(split_part(regexp_replace(e.quelle_url, '^https?://[^/]+', ''),
         '?', 1), '#', 1), '/+$', ''), '-[0-9]+$', '')) AS url_stamm
  FROM public.events e WHERE e.quelle_name = 'Rausgegangen'
), dauer AS (
  SELECT DISTINCT ON (rg.url_stamm) rg.url_stamm, rg.id, rg.datum,
         '/event/' || CASE WHEN lower(rg.kategorie) = 'family' THEN 'familie' ELSE lower(rg.kategorie) END || '/' || rg.slug AS pfad
  FROM rg JOIN stamm s ON s.stamm = rg.url_stamm
  WHERE rg.uhrzeit_hinweis = 'jederzeit' AND rg.uhrzeit IS NULL AND rg.abgelehnt = false AND rg.slug IS NOT NULL
  ORDER BY rg.url_stamm, rg.datum DESC, rg.id
)
UPDATE public.events e SET abgelehnt = true
FROM rg, dauer d, public.event_seo_entscheidungen x
WHERE rg.id = e.id AND d.url_stamm = rg.url_stamm AND x.event_id = e.id
  AND x.aktion = 'weiterleiten' AND x.ziel = d.pfad
  AND e.id <> d.id AND e.uhrzeit = '00:00' AND e.datum_bis IS NULL AND e.abgelehnt = false;

-- G: „Geschlossen“ (KIT) → gone und ausblenden
WITH kit (id, datum) AS (VALUES
  ('8e57646b-a056-4db8-87d0-95ee0a7feb7b'::uuid, DATE '2026-12-24'),
  ('72ae4f37-1b70-4b02-8e58-b31e63948505'::uuid, DATE '2026-12-31')
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT e.id, e.slug, 'gone', NULL
FROM kit k JOIN public.events e ON e.id = k.id
WHERE e.datum = k.datum AND lower(trim(e.titel)) = 'geschlossen' AND e.slug IS NOT NULL
ON CONFLICT (event_id) DO UPDATE SET aktion = 'gone', ziel = NULL, entschieden_am = now();

WITH kit (id, datum) AS (VALUES
  ('8e57646b-a056-4db8-87d0-95ee0a7feb7b'::uuid, DATE '2026-12-24'),
  ('72ae4f37-1b70-4b02-8e58-b31e63948505'::uuid, DATE '2026-12-31')
)
UPDATE public.events e SET abgelehnt = true
FROM kit k
WHERE e.id = k.id AND e.datum = k.datum AND lower(trim(e.titel)) = 'geschlossen' AND e.abgelehnt = false;

-- E: einmalige Rausgegangen-Zeilen um 00:00 (außer Musik/Nightlife) → ohne Uhrzeit
WITH stamm (stamm) AS (VALUES
  ('/events/abenteuer-in-dusseldorf-questies-die-rettung-des-himmelstemp'),
  ('/events/altstadt-kneipentour-mit-allen-bier-kneipengeschichten-auf-d'),
  ('/events/bahnhofsviertel-attraktiv-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/die-ko-dusseldorfs-nobelboulevard-stadtfuhrung-mit-deinem-sm'),
  ('/events/dusseldorfs-kuriose-fakten-unnutzes-wissen-stadtfuhrung-mit-'),
  ('/events/entdecke-die-zweite-altstadt-von-dusseldorf-kaiserswerth-fuh'),
  ('/events/escape-the-city-dusseldorf-das-ungeklarte-verbrechen-mit-ech'),
  ('/events/escape-the-city-dusseldorf-der-goldene-orden-mit-echtem-spie'),
  ('/events/escape-the-city-dusseldorf-der-verdachtige-fund-am-wasser-mi'),
  ('/events/escape-the-city-dusseldorf-die-vermisste-opernsangerin-mit-e'),
  ('/events/konnichiwa-in-klein-tokio-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/medienhafen-stadtfuhrung-mal-anders-die-jagd-nach-den-flossi'),
  ('/events/outdoor-gameshow-dusseldorf-adventure-battle-fur-410-persone'),
  ('/events/selbstgefuhrte-ki-krimitour-ein-krimi-outdoor-escape-in-duss'),
  ('/events/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone'),
  ('/events/true-crime-tour-vampir-von-dusseldorf-peter-kurten-stadtfuhr')
), rg AS (
  SELECT e.*, lower(regexp_replace(regexp_replace(split_part(split_part(regexp_replace(e.quelle_url, '^https?://[^/]+', ''),
         '?', 1), '#', 1), '/+$', ''), '-[0-9]+$', '')) AS url_stamm
  FROM public.events e WHERE e.quelle_name = 'Rausgegangen'
)
UPDATE public.events e SET uhrzeit = NULL
FROM rg
WHERE rg.id = e.id AND e.uhrzeit = '00:00' AND e.datum_bis IS NULL AND e.abgelehnt = false
  AND e.kategorie NOT IN ('nightlife', 'musik') AND lower(trim(e.titel)) <> 'geschlossen'
  AND rg.url_stamm NOT IN (SELECT stamm FROM stamm)
  AND NOT ('uhrzeit' = ANY(coalesce(e.redaktion_felder, '{}')))
  AND NOT EXISTS (SELECT 1 FROM public.events x
                  WHERE x.titel = e.titel AND x.datum = e.datum AND x.ort = e.ort AND x.uhrzeit IS NULL AND x.id <> e.id);

COMMIT;

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
WITH stamm (stamm) AS (VALUES
  ('/events/abenteuer-in-dusseldorf-questies-die-rettung-des-himmelstemp'),
  ('/events/altstadt-kneipentour-mit-allen-bier-kneipengeschichten-auf-d'),
  ('/events/bahnhofsviertel-attraktiv-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/die-ko-dusseldorfs-nobelboulevard-stadtfuhrung-mit-deinem-sm'),
  ('/events/dusseldorfs-kuriose-fakten-unnutzes-wissen-stadtfuhrung-mit-'),
  ('/events/entdecke-die-zweite-altstadt-von-dusseldorf-kaiserswerth-fuh'),
  ('/events/escape-the-city-dusseldorf-das-ungeklarte-verbrechen-mit-ech'),
  ('/events/escape-the-city-dusseldorf-der-goldene-orden-mit-echtem-spie'),
  ('/events/escape-the-city-dusseldorf-der-verdachtige-fund-am-wasser-mi'),
  ('/events/escape-the-city-dusseldorf-die-vermisste-opernsangerin-mit-e'),
  ('/events/konnichiwa-in-klein-tokio-stadtfuhrung-mit-deinem-smartphone'),
  ('/events/medienhafen-stadtfuhrung-mal-anders-die-jagd-nach-den-flossi'),
  ('/events/outdoor-gameshow-dusseldorf-adventure-battle-fur-410-persone'),
  ('/events/selbstgefuhrte-ki-krimitour-ein-krimi-outdoor-escape-in-duss'),
  ('/events/true-crime-falle-auf-der-ko-tour-mit-deinem-smartphone'),
  ('/events/true-crime-tour-vampir-von-dusseldorf-peter-kurten-stadtfuhr')
), rg AS (
  SELECT e.*, lower(regexp_replace(regexp_replace(split_part(split_part(regexp_replace(e.quelle_url, '^https?://[^/]+', ''),
         '?', 1), '#', 1), '/+$', ''), '-[0-9]+$', '')) AS url_stamm
  FROM public.events e WHERE e.quelle_name = 'Rausgegangen'
), dauer AS (
  SELECT DISTINCT ON (rg.url_stamm) rg.url_stamm, rg.id, rg.datum,
         '/event/' || CASE WHEN lower(rg.kategorie) = 'family' THEN 'familie' ELSE lower(rg.kategorie) END || '/' || rg.slug AS pfad
  FROM rg JOIN stamm s ON s.stamm = rg.url_stamm
  WHERE rg.uhrzeit_hinweis = 'jederzeit' AND rg.uhrzeit IS NULL AND rg.abgelehnt = false AND rg.slug IS NOT NULL
  ORDER BY rg.url_stamm, rg.datum DESC, rg.id
)
SELECT 'Dauerzeilen (16)' AS pruefung,
       CASE WHEN (SELECT count(*) FROM dauer) = 16 THEN 'ok'
            ELSE (16 - (SELECT count(*) FROM dauer)) || ' Touren ohne Dauerzeile – Teil 1 ansehen' END AS ergebnis
UNION ALL
SELECT 'Keine sichtbaren Tageszeilen der Touren mehr',
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' noch sichtbar – Teil 1 ansehen' END
FROM rg JOIN stamm s ON s.stamm = rg.url_stamm
WHERE rg.abgelehnt = false AND rg.uhrzeit = '00:00' AND rg.datum_bis IS NULL
UNION ALL
SELECT 'Ausgeblendete Tageszeilen leiten auf die Dauerzeile',
       CASE WHEN count(*) FILTER (WHERE x.ziel IS DISTINCT FROM d.pfad) = 0 AND count(*) > 0 THEN 'ok (' || count(*) || ')'
            ELSE count(*) FILTER (WHERE x.ziel IS DISTINCT FROM d.pfad) || ' ohne passende Weiterleitung' END
FROM rg JOIN dauer d ON d.url_stamm = rg.url_stamm
LEFT JOIN public.event_seo_entscheidungen x ON x.event_id = rg.id AND x.aktion = 'weiterleiten'
WHERE rg.abgelehnt = true AND rg.uhrzeit = '00:00' AND rg.datum_bis IS NULL
UNION ALL
SELECT '„Geschlossen“ ausgeblendet (2)',
       CASE WHEN count(*) FILTER (WHERE e.abgelehnt) = 2 THEN 'ok' ELSE 'bitte ansehen' END
FROM public.events e WHERE e.id IN ('8e57646b-a056-4db8-87d0-95ee0a7feb7b'::uuid, '72ae4f37-1b70-4b02-8e58-b31e63948505'::uuid)
UNION ALL
SELECT 'Kein sichtbares 00:00 außer Musik/Nightlife',
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' Zeilen – Teil 1 (E) ansehen' END
FROM public.events e
WHERE e.quelle_name = 'Rausgegangen' AND e.uhrzeit = '00:00' AND e.datum_bis IS NULL AND e.abgelehnt = false
  AND e.kategorie NOT IN ('nightlife', 'musik');
