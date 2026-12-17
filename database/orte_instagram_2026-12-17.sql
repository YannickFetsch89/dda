-- orte_instagram_2026-12-17.sql – DiesDasDüsseldorf
-- Instagram-Handles der Orte bestätigen (Plan docs/plan-orte-instagram-2026-12-16.md, Schritt 2, Abschnitte 4.3/4.4).
--
-- Im Supabase-SQL-Editor ausführen (Projekt dqckcszxoyaxiwwcgxxk, nicht Ein.Blick). Wiederholbar (CREATE OR REPLACE).
-- Keine Schemaänderung: Kandidaten stehen in orte.extras.instagram_kandidaten, verworfene Handles in
-- orte.extras.instagram_verworfen; orte.instagram ändert sich nur durch „Übernehmen“ (F3: alles wird bestätigt).
--
-- 1. instagram_handle_normal(text)   – Handle oder Profil-Link → Handle (klein, ohne @), sonst NULL. Gleiche Regeln wie
--    instagramHandle() in web/lib/admin/orte.ts und handle_aus_link() in scraper/orte/instagram_handles.py
--    (Tests vergleichen die Liste RESERVIERT in allen drei Dateien).
-- 2. admin_ort_instagram(id, aktion, handle) – Admin: uebernehmen | verwerfen | alle_verwerfen, mit Protokoll.
-- 3. ort_instagram_kandidaten_setzen(id, kandidaten) – nur service_role (Schreiblauf Schritt 4): prüft jedes Feld,
--    höchstens 5, lässt verworfene Handles weg und schreibt nichts, wenn orte.instagram schon gesetzt ist.
--
-- Reihenfolge zum Deploy egal: Ohne diese Datei meldet der Admin beim Übernehmen „Funktion fehlt“; Liste, Filter und
-- Cockpit lesen nur extras.

BEGIN;

-- ── 1. Handle normalisieren ──
CREATE OR REPLACE FUNCTION public.instagram_handle_normal(p_roh TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
    h TEXT := btrim(coalesce(p_roh, ''));
    m TEXT[];
BEGIN
    IF h = '' THEN RETURN NULL; END IF;
    -- Profil-Link (auch m./www., //…, _u/…); Beitrags- und Weiterleitungs-Links (l.instagram.com) fallen unten raus
    m := regexp_match(h, '^(?:https?:)?(?://)?(?:www\.|m\.)?instagram\.com/(?:_u/)?([^/?#]+)', 'i');
    IF m IS NOT NULL THEN
        h := m[1];
    ELSIF h ~* 'instagram\.com' OR h ~ '[/:?#\s]' THEN
        RETURN NULL;
    END IF;
    h := lower(regexp_replace(h, '^@', ''));
    IF h !~ '^[a-z0-9._]{1,30}$' THEN RETURN NULL; END IF;
    -- RESERVIERT (gleiche Liste in web/lib/admin/orte.ts und scraper/orte/instagram_handles.py)
    IF h = ANY (ARRAY['p', 'reel', 'reels', 'explore', 'stories', 'tv', 'accounts', 'direct', 'about', 'legal',
                      'developer', 'web', 'share', 's', '_n', '_u', 'oauth', 'challenge', 'emails', 'privacy', 'terms',
                      'press', 'api', 'static', 'embed', 'instagram', 'dies.das.duesseldorf']) THEN
        RETURN NULL;
    END IF;
    RETURN h;
END;
$$;

ALTER FUNCTION public.instagram_handle_normal(text) OWNER TO postgres;


-- ── 2. Admin: übernehmen / verwerfen ──
CREATE OR REPLACE FUNCTION public.admin_ort_instagram(p_id UUID, p_aktion TEXT, p_handle TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    o public.orte%ROWTYPE;
    h TEXT := public.instagram_handle_normal(p_handle);
    kand JSONB;
    verw JSONB;
    rest JSONB;
    x JSONB;
BEGIN
    PERFORM public.admin_pflicht();
    SELECT * INTO o FROM public.orte WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'admin_ort_fehlt: Ort existiert nicht'; END IF;

    x := coalesce(o.extras, '{}'::jsonb);
    kand := CASE WHEN jsonb_typeof(x->'instagram_kandidaten') = 'array' THEN x->'instagram_kandidaten' ELSE '[]'::jsonb END;
    verw := CASE WHEN jsonb_typeof(x->'instagram_verworfen') = 'array' THEN x->'instagram_verworfen' ELSE '[]'::jsonb END;

    IF p_aktion = 'uebernehmen' THEN
        IF h IS NULL THEN RAISE EXCEPTION 'admin_instagram_handle: ungültiges Handle (nur Buchstaben, Ziffern, . und _)'; END IF;
        -- Kandidaten sind damit erledigt; ein früher verworfenes Handle gilt nicht mehr als verworfen
        SELECT coalesce(jsonb_agg(v), '[]'::jsonb) INTO verw FROM jsonb_array_elements(verw) v WHERE v #>> '{}' <> h;
        UPDATE public.orte
        SET instagram = h,
            extras = (x - 'instagram_kandidaten' - 'instagram_verworfen')
                     || CASE WHEN verw = '[]'::jsonb THEN '{}'::jsonb ELSE jsonb_build_object('instagram_verworfen', verw) END
        WHERE id = o.id;
    ELSIF p_aktion = 'verwerfen' OR p_aktion = 'alle_verwerfen' THEN
        IF p_aktion = 'verwerfen' AND h IS NULL THEN RAISE EXCEPTION 'admin_instagram_handle: ungültiges Handle'; END IF;
        SELECT coalesce(jsonb_agg(k ORDER BY nr), '[]'::jsonb) INTO rest
        FROM jsonb_array_elements(kand) WITH ORDINALITY AS e(k, nr)
        WHERE p_aktion = 'verwerfen' AND public.instagram_handle_normal(k->>'handle') IS DISTINCT FROM h;
        -- Verworfene merken (ohne Doppelte, höchstens 50, neueste zuletzt)
        SELECT coalesce(jsonb_agg(to_jsonb(w) ORDER BY erst), '[]'::jsonb) INTO verw
        FROM (
            SELECT w, min(erst) AS erst FROM (
                SELECT v #>> '{}' AS w, nr AS erst FROM jsonb_array_elements(verw) WITH ORDINALITY AS a(v, nr)
                UNION ALL
                SELECT public.instagram_handle_normal(k->>'handle'), 1000 + nr
                FROM jsonb_array_elements(kand) WITH ORDINALITY AS b(k, nr)
                WHERE p_aktion = 'alle_verwerfen'
                UNION ALL
                SELECT h, 2000 WHERE p_aktion = 'verwerfen'
            ) alle
            WHERE w IS NOT NULL
            GROUP BY w
            ORDER BY min(erst) DESC
            LIMIT 50
        ) z;
        UPDATE public.orte
        SET extras = (x - 'instagram_kandidaten' - 'instagram_verworfen')
                     || CASE WHEN rest = '[]'::jsonb THEN '{}'::jsonb ELSE jsonb_build_object('instagram_kandidaten', rest) END
                     || jsonb_build_object('instagram_verworfen', verw)
        WHERE id = o.id;
    ELSE
        RAISE EXCEPTION 'admin_instagram_aktion: unbekannte Aktion';
    END IF;

    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, vorher, nachher)
    VALUES ('ort_instagram', 'orte', o.id::text,
            jsonb_build_object('instagram', o.instagram,
                               'kandidaten', (SELECT coalesce(jsonb_agg(k->'handle'), '[]'::jsonb) FROM jsonb_array_elements(kand) k)),
            jsonb_build_object('aktion', p_aktion, 'handle', h));
    RETURN jsonb_build_object('ok', true, 'handle', h);
END;
$$;

ALTER FUNCTION public.admin_ort_instagram(uuid, text, text) OWNER TO postgres;
REVOKE EXECUTE ON FUNCTION public.admin_ort_instagram(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_ort_instagram(uuid, text, text) TO authenticated;


-- ── 3. Schreiblauf (Schritt 4): Kandidaten eines Orts setzen – nur service_role ──
CREATE OR REPLACE FUNCTION public.ort_instagram_kandidaten_setzen(p_id UUID, p_kandidaten JSONB)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    o public.orte%ROWTYPE;
    verw JSONB;
    neu JSONB;
BEGIN
    IF jsonb_typeof(p_kandidaten) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'instagram_kandidaten: Liste erwartet'; END IF;
    SELECT * INTO o FROM public.orte WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RETURN 'ort_fehlt'; END IF;
    IF coalesce(btrim(o.instagram), '') <> '' THEN RETURN 'hat_instagram'; END IF;
    verw := CASE WHEN jsonb_typeof(o.extras->'instagram_verworfen') = 'array' THEN o.extras->'instagram_verworfen' ELSE '[]'::jsonb END;

    -- Jedes Feld neu gebaut (nichts Fremdes wird übernommen); erstes Vorkommen eines Handles zählt; höchstens 5
    SELECT coalesce(jsonb_agg(kandidat ORDER BY nr), '[]'::jsonb) INTO neu
    FROM (
        SELECT nr, kandidat FROM (
            SELECT DISTINCT ON (h) nr, jsonb_strip_nulls(jsonb_build_object(
                'handle', h,
                'bewertung', CASE WHEN k->>'bewertung' IN ('sicher', 'wahrscheinlich', 'prüfen') THEN k->>'bewertung' ELSE 'prüfen' END,
                'grund', left(k->>'grund', 200),
                'quelle', CASE WHEN k->>'quelle' ~ '^https?://[^\s]+$' THEN left(k->>'quelle', 300) END,
                'name', left(k->>'name', 120),
                -- nur http(s) oder Adresse ohne Schema – kein javascript:/data: (Cursor-Prüfung Schritte 2+3, Befund 1)
            'website', CASE WHEN k->>'website' ~* '^(https?://)?[a-z0-9.-]+\.[a-z]{2,}([/?#][^\s]*)?$' THEN left(k->>'website', 300) END,
                'follower', CASE WHEN k->>'follower' ~ '^[0-9]{1,12}$' THEN (k->>'follower')::bigint END,
                'name_passt', CASE WHEN jsonb_typeof(k->'name_passt') = 'boolean' THEN k->'name_passt' END,
                'gruppe_orte', CASE WHEN k->>'gruppe_orte' ~ '^[0-9]{1,4}$' THEN (k->>'gruppe_orte')::int END,
                'gruppe_empfehlung', CASE WHEN k->>'gruppe_empfehlung' IN ('eigene Konten', 'übergeordnetes Konto') THEN k->>'gruppe_empfehlung' END,
                'datum', CASE WHEN k->>'datum' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN k->>'datum' END
            )) AS kandidat
            FROM jsonb_array_elements(p_kandidaten) WITH ORDINALITY AS e(k, nr)
            CROSS JOIN LATERAL (SELECT CASE WHEN jsonb_typeof(k) = 'object' THEN public.instagram_handle_normal(k->>'handle') END AS h) n
            WHERE h IS NOT NULL AND NOT verw ? h
            ORDER BY h, nr
        ) eindeutig
        ORDER BY nr
        LIMIT 5
    ) erste;

    UPDATE public.orte
    SET extras = (coalesce(extras, '{}'::jsonb) - 'instagram_kandidaten')
                 || CASE WHEN neu = '[]'::jsonb THEN '{}'::jsonb ELSE jsonb_build_object('instagram_kandidaten', neu) END
    WHERE id = o.id;
    RETURN CASE WHEN neu = '[]'::jsonb THEN 'leer' ELSE 'gesetzt' END;
END;
$$;

ALTER FUNCTION public.ort_instagram_kandidaten_setzen(uuid, jsonb) OWNER TO postgres;
REVOKE EXECUTE ON FUNCTION public.ort_instagram_kandidaten_setzen(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ort_instagram_kandidaten_setzen(uuid, jsonb) TO service_role;

COMMIT;


-- ── Kontrolle (erwartet: 9 Zeilen „ok“) ──
SELECT CASE WHEN p.prosecdef THEN 'ok' ELSE 'FEHLER' END || ' – ' || p.proname || ' läuft als Definer' AS pruefung
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('admin_ort_instagram', 'ort_instagram_kandidaten_setzen')
UNION ALL
SELECT CASE WHEN public.instagram_handle_normal('https://www.instagram.com/_u/Zakk_Duesseldorf/?hl=de') = 'zakk_duesseldorf'
             AND public.instagram_handle_normal(' @Boston.Club ') = 'boston.club'
             AND public.instagram_handle_normal('instagram.com/kulturhaus.sued') = 'kulturhaus.sued'
            THEN 'ok' ELSE 'FEHLER' END || ' – Handle aus Link und mit @'
UNION ALL
SELECT CASE WHEN public.instagram_handle_normal('https://www.instagram.com/p/ABC123/') IS NULL
             AND public.instagram_handle_normal('https://l.instagram.com/?u=x') IS NULL
             AND public.instagram_handle_normal('https://example.com/zakk') IS NULL
             AND public.instagram_handle_normal('dies.das.duesseldorf') IS NULL
             AND public.instagram_handle_normal('zu-langer name') IS NULL
            THEN 'ok' ELSE 'FEHLER' END || ' – Beiträge, Fremdes, eigenes Konto abgelehnt'
UNION ALL
SELECT CASE WHEN NOT has_function_privilege('anon', 'public.admin_ort_instagram(uuid, text, text)', 'EXECUTE') THEN 'ok' ELSE 'FEHLER' END
       || ' – anon darf admin_ort_instagram nicht'
UNION ALL
SELECT CASE WHEN has_function_privilege('authenticated', 'public.admin_ort_instagram(uuid, text, text)', 'EXECUTE') THEN 'ok' ELSE 'FEHLER' END
       || ' – authenticated darf admin_ort_instagram (prüft admin_pflicht)'
UNION ALL
SELECT CASE WHEN NOT has_function_privilege('authenticated', 'public.ort_instagram_kandidaten_setzen(uuid, jsonb)', 'EXECUTE')
             AND NOT has_function_privilege('anon', 'public.ort_instagram_kandidaten_setzen(uuid, jsonb)', 'EXECUTE')
            THEN 'ok' ELSE 'FEHLER' END || ' – Kandidaten setzen: weder anon noch authenticated'
UNION ALL
SELECT CASE WHEN has_function_privilege('service_role', 'public.ort_instagram_kandidaten_setzen(uuid, jsonb)', 'EXECUTE') THEN 'ok' ELSE 'FEHLER' END
       || ' – service_role darf Kandidaten setzen'
UNION ALL
SELECT CASE WHEN count(*) = 0 THEN 'ok' ELSE 'FEHLER' END || ' – orte.instagram enthält nur gültige Handles ('
       || count(*) || ' ungültige Werte)'
FROM public.orte WHERE coalesce(btrim(instagram), '') <> '' AND public.instagram_handle_normal(instagram) IS DISTINCT FROM instagram;
