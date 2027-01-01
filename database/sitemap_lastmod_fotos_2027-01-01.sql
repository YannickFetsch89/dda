-- sitemap_lastmod_fotos_2027-01-01.sql – DiesDasDüsseldorf
-- Sitemap-lastmod: Google-Fotos zählen nur noch als Änderung, wenn ein ANDERES Foto gezeigt wird
-- (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, Schritt S7 / Befund B13).
--
-- Im Supabase-SQL-Editor (Projekt dqckcszxoyaxiwwcgxxk) als Ganzes ausführen. Wiederholbar (CREATE OR REPLACE).
-- Reihenfolge zum Deploy egal – die Website ändert sich dafür nicht. Vor S3 (Erstbefüllung) ausführen.
--
-- Bisher (database/sitemap_lastmod_2026-12-12.sql) setzte jede Änderung an extras.google_foto oder extras.bild_zweit
-- inhalt_geaendert_am – also auch ein neuer Foto-Name desselben Fotos (Erneuerungs-Job), ein nachgetragener Abdruck
-- (S3, einmal für alle Orte) oder neue Maße. Jetzt:
--   google_foto: gleich, wenn Urheber und Urheber-Link gleich sind (Bildnachweis, sichtbar) und beide Seiten dieselbe
--                Kennung haben; hat eine Seite keine Kennung, entscheidet der Name (so zählt das Nachtragen einer
--                Kennung zum selben Namen nicht – S3 behält deshalb den Namen, wenn es dasselbe Foto ist).
--   bild_zweit:  gleich, wenn alles außer google_foto gleich ist (art, bild_url, nachweis, link …) und das
--                google_foto darin nach derselben Regel gleich ist.
-- Alles andere am Trigger bleibt wie am 12.12. (Spalten, übrige extras-Schlüssel, Scores ausgenommen).
-- Bekannt bis S4: Ein Namenswechsel, der foto_version erhöht (Spielplatz-Pflege namen_erneuern_ort), zählt weiter
-- über foto_version; S4 ersetzt diesen Weg.
--
-- Rückweg: Abschnitt 4 von database/sitemap_lastmod_2026-12-12.sql erneut ausführen (Funktion orte_inhalt_geaendert);
-- die beiden Hilfsfunktionen können stehen bleiben.

BEGIN;

-- ── 1) Hilfsfunktionen ────────────────────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.google_foto_gleich(a JSONB, b JSONB)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN a IS NULL OR jsonb_typeof(a) = 'null' THEN b IS NULL OR jsonb_typeof(b) = 'null'
    WHEN b IS NULL OR jsonb_typeof(b) = 'null' THEN false
    WHEN jsonb_typeof(a) <> 'object' OR jsonb_typeof(b) <> 'object' THEN a = b
    -- Urheber und sein Link stehen im Bildnachweis (sichtbar) – sie zählen immer mit (Cursor S7-3)
    WHEN (a->>'autor') IS DISTINCT FROM (b->>'autor') OR (a->>'autor_url') IS DISTINCT FROM (b->>'autor_url') THEN false
    WHEN coalesce(a->>'kennung', '') <> '' AND coalesce(b->>'kennung', '') <> '' THEN a->>'kennung' = b->>'kennung'
    ELSE (a->>'name') IS NOT DISTINCT FROM (b->>'name')
  END;
$$;

CREATE OR REPLACE FUNCTION public.bild_zweit_gleich(a JSONB, b JSONB)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN a IS NULL OR jsonb_typeof(a) = 'null' THEN b IS NULL OR jsonb_typeof(b) = 'null'
    WHEN b IS NULL OR jsonb_typeof(b) = 'null' THEN false
    WHEN jsonb_typeof(a) <> 'object' OR jsonb_typeof(b) <> 'object' THEN a = b
    ELSE (a - 'google_foto') = (b - 'google_foto') AND public.google_foto_gleich(a -> 'google_foto', b -> 'google_foto')
  END;
$$;

-- ── 2) Trigger-Funktion orte (wie 12.12., Fotos über die Hilfsfunktionen) ─────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.orte_inhalt_geaendert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  -- Spalten (Liste wie web/lib/orte.ts SPALTEN, ohne Scores/Sortierung/Google-Kennungen und -Bewertungszahlen)
  spalten TEXT[] := ARRAY[
    'name', 'slug', 'typ', 'untertitel', 'beschreibung', 'highlight', 'adresse', 'stadtteil', 'latitude', 'longitude',
    'bild_url', 'bild_attribution', 'tags', 'preis_niveau', 'oeffnungszeiten', 'webseite', 'telefon', 'instagram',
    'aktiv', 'parent_id'
  ];
  -- extras-Schlüssel (Liste wie web/lib/orte.ts EXTRAS_FELDER plus spielstaette, ohne vorab_score, club_score,
  -- google_primaertyp; spielplatz und weihnachtsmarkt ohne ihren score). google_foto und bild_zweit werden unten
  -- eigens verglichen (nur das sichtbare Foto, Plan Fingerabdruck S7).
  extras_felder TEXT[] := ARRAY[
    'google_maps_url', 'kueche', 'highlight_gericht', 'reservierung_url', 'terrasse',
    'unterart', 'spezialitaeten', 'vibes', 'happy_hour', 'raucher', 'auch_restaurant', 'auch_kneipe',
    'biergarten', 'fleischlos', 'oeffnungszeiten_perioden', 'preis_pp', 'google_preisspanne',
    'club', 'auch_club', 'club_unterart', 'club_beschreibung', 'club_highlight', 'club_freigegeben', 'vorher_typ',
    'bild_fokus', 'foto_version', 'bild_link', 'kindercafe', 'ddd_wertung', 'spielstaette'
  ];
  n JSONB;
  o JSONB;
  f TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.inhalt_geaendert_am := COALESCE(NEW.inhalt_geaendert_am, now());
    RETURN NEW;
  END IF;
  n := to_jsonb(NEW);
  o := to_jsonb(OLD);
  FOREACH f IN ARRAY spalten LOOP
    IF (n -> f) IS DISTINCT FROM (o -> f) THEN
      NEW.inhalt_geaendert_am := now();
      RETURN NEW;
    END IF;
  END LOOP;
  FOREACH f IN ARRAY extras_felder LOOP
    IF (n -> 'extras' -> f) IS DISTINCT FROM (o -> 'extras' -> f) THEN
      NEW.inhalt_geaendert_am := now();
      RETURN NEW;
    END IF;
  END LOOP;
  -- Fotos: gleiches Foto = gleiche Kennung (ohne Kennung: gleicher Name); Name, Abdruck, name_datum, Maße zählen nicht
  IF NOT public.google_foto_gleich(n -> 'extras' -> 'google_foto', o -> 'extras' -> 'google_foto')
     OR NOT public.bild_zweit_gleich(n -> 'extras' -> 'bild_zweit', o -> 'extras' -> 'bild_zweit') THEN
    NEW.inhalt_geaendert_am := now();
    RETURN NEW;
  END IF;
  IF public.ohne_score(n -> 'extras' -> 'spielplatz') IS DISTINCT FROM public.ohne_score(o -> 'extras' -> 'spielplatz')
     OR public.ohne_score(n -> 'extras' -> 'weihnachtsmarkt') IS DISTINCT FROM public.ohne_score(o -> 'extras' -> 'weihnachtsmarkt') THEN
    NEW.inhalt_geaendert_am := now();
  END IF;
  -- Sonst bleibt der bisherige Wert (NEW enthält ihn schon)
  RETURN NEW;
END;
$$;

COMMIT;

-- ── 3) Kontrolle (erwartet: 16 Zeilen „ok“) ──────────────────────────────────────────────────────────────────────
WITH f AS (
  SELECT '{"name": "places/A/photos/1", "kennung": "KENNUNG_1", "breite": 800, "autor": "A", "autor_url": "https://u/1"}'::jsonb AS k1,
         '{"name": "places/A/photos/2", "kennung": "KENNUNG_1", "breite": 900, "autor": "A", "autor_url": "https://u/1", "abdruck": {"v": 2, "hex": "00"}, "name_datum": "2027-01-01"}'::jsonb AS k1_neu,
         '{"name": "places/A/photos/1", "kennung": "KENNUNG_1", "autor": "A", "autor_url": "https://u/2"}'::jsonb AS k1_link,
         '{"name": "places/A/photos/3", "kennung": "KENNUNG_2"}'::jsonb AS k2,
         '{"name": "places/A/photos/1", "autor": "A", "autor_url": "https://u/1"}'::jsonb AS ohne1,
         '{"name": "places/A/photos/9", "autor": "A", "autor_url": "https://u/1"}'::jsonb AS ohne9
)
SELECT CASE WHEN public.google_foto_gleich(k1, k1_neu) THEN 'ok' ELSE 'FEHLER' END
       || ' – gleiche Kennung, neuer Name/Abdruck/Maße: keine Änderung' AS pruefung FROM f
UNION ALL SELECT CASE WHEN NOT public.google_foto_gleich(k1, k2) THEN 'ok' ELSE 'FEHLER' END || ' – andere Kennung: Änderung' FROM f
UNION ALL SELECT CASE WHEN public.google_foto_gleich(ohne1, k1) THEN 'ok' ELSE 'FEHLER' END || ' – Kennung zum selben Namen nachgetragen: keine Änderung' FROM f
UNION ALL SELECT CASE WHEN NOT public.google_foto_gleich(ohne1, ohne9) THEN 'ok' ELSE 'FEHLER' END || ' – ohne Kennung, anderer Name: Änderung' FROM f
UNION ALL SELECT CASE WHEN NOT public.google_foto_gleich(ohne9, k1) THEN 'ok' ELSE 'FEHLER' END || ' – nur eine Seite mit Kennung, anderer Name: Änderung' FROM f
UNION ALL SELECT CASE WHEN NOT public.google_foto_gleich(k1, k1_link) THEN 'ok' ELSE 'FEHLER' END || ' – gleiche Kennung, anderer Urheber-Link: Änderung' FROM f
UNION ALL SELECT CASE WHEN NOT public.google_foto_gleich(NULL, k1) AND NOT public.google_foto_gleich(k1, NULL)
                           AND public.google_foto_gleich(NULL, NULL) AND public.google_foto_gleich('null'::jsonb, NULL)
                      THEN 'ok' ELSE 'FEHLER' END || ' – Foto neu/weg zählt, beide leer nicht' FROM f
UNION ALL SELECT CASE WHEN public.bild_zweit_gleich(jsonb_build_object('art', 'google', 'nachweis', 'A', 'google_foto', k1),
                                                    jsonb_build_object('art', 'google', 'nachweis', 'A', 'google_foto', k1_neu))
                      THEN 'ok' ELSE 'FEHLER' END || ' – zweites Bild, gleiches Foto neuer Name: keine Änderung' FROM f
UNION ALL SELECT CASE WHEN NOT public.bild_zweit_gleich(jsonb_build_object('art', 'google', 'google_foto', k1),
                                                        jsonb_build_object('art', 'google', 'google_foto', k2))
                      THEN 'ok' ELSE 'FEHLER' END || ' – zweites Bild, anderes Foto: Änderung' FROM f
UNION ALL SELECT CASE WHEN NOT public.bild_zweit_gleich('{"art": "eigen", "bild_url": "/ort-bilder/a.webp"}'::jsonb,
                                                        '{"art": "eigen", "bild_url": "/ort-bilder/b.webp"}'::jsonb)
                      THEN 'ok' ELSE 'FEHLER' END || ' – zweites Bild, eigene Datei getauscht: Änderung'
UNION ALL SELECT CASE WHEN NOT public.bild_zweit_gleich(NULL, '{"art": "eigen", "bild_url": "/ort-bilder/a.webp"}'::jsonb)
                      THEN 'ok' ELSE 'FEHLER' END || ' – zweites Bild neu: Änderung'
UNION ALL SELECT CASE WHEN NOT public.bild_zweit_gleich(jsonb_build_object('art', 'google', 'nachweis', 'A', 'google_foto', k1),
                                                        '{"art": "eigen", "bild_url": "/ort-bilder/a.webp", "nachweis": "A"}'::jsonb)
                      THEN 'ok' ELSE 'FEHLER' END || ' – zweites Bild, Wechsel Google ↔ eigen: Änderung' FROM f
UNION ALL SELECT CASE WHEN NOT public.bild_zweit_gleich(jsonb_build_object('art', 'google', 'nachweis', 'A', 'google_foto', k1),
                                                        jsonb_build_object('art', 'google', 'nachweis', 'B', 'google_foto', k1))
                      THEN 'ok' ELSE 'FEHLER' END || ' – zweites Bild, anderer Nachweis: Änderung' FROM f
UNION ALL
SELECT CASE WHEN pg_get_functiondef(p.oid) LIKE '%google_foto_gleich%' AND pg_get_functiondef(p.oid) LIKE '%bild_zweit_gleich%'
                 AND pg_get_functiondef(p.oid) NOT LIKE '%''google_foto'', ''google_maps_url''%'
            THEN 'ok' ELSE 'FEHLER' END || ' – Trigger-Funktion vergleicht Fotos über die Hilfsfunktionen'
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'orte_inhalt_geaendert'
UNION ALL
SELECT CASE WHEN pg_get_functiondef(p.oid) LIKE '%''spielstaette''%' AND pg_get_functiondef(p.oid) LIKE '%ohne_score%'
            THEN 'ok' ELSE 'FEHLER' END || ' – übrige Regeln unverändert (spielstaette, Scores)'
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'orte_inhalt_geaendert'
UNION ALL
SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_orte_inhalt_geaendert' AND NOT tgisinternal AND tgenabled = 'O')
            THEN 'ok' ELSE 'FEHLER' END || ' – Trigger orte aktiv';
