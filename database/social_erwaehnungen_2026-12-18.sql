-- Social: Collabs (Mitwirkende) je Post – Plan docs/plan-social-erwaehnungen-2026-12-18.md (M5, M7)
-- Ausführen im Supabase-SQL-Editor, Projekt dqckcszxoyaxiwwcgxxk (DDA, nicht Ein.Blick!). Wiederholbar.
--
-- 1. Spalte social_posts.collabs: Instagram-Handles, die der Takt als Mitwirkende einlädt (höchstens 3, ohne „@“).
-- 2. Funktion admin_social_collabs(id, handles[]): setzt die Liste aus dem Admin. Ändert keine Bilder und keine
--    Caption, deshalb ohne Rücksetzen auf „vorschlag“; nur solange der Post noch nicht gepostet wird.
--    M7: Ein Profil höchstens zweimal in 7 Tagen (Slot-Tag ± 7, ohne verworfene/verfallene/fehlerhafte Posts).
-- Markierungen im Bild (M4) brauchen keine Spalte: Der Takt liest die Handles beim Posten aus orte.instagram.

BEGIN;

-- ── 1. Spalte ─────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.social_posts ADD COLUMN IF NOT EXISTS collabs TEXT[] NOT NULL DEFAULT '{}';

ALTER TABLE public.social_posts DROP CONSTRAINT IF EXISTS social_posts_collabs_check;
ALTER TABLE public.social_posts ADD CONSTRAINT social_posts_collabs_check CHECK (
    cardinality(collabs) <= 3
    AND array_to_string(collabs, ',') ~ '^([A-Za-z0-9._]{1,30}(,[A-Za-z0-9._]{1,30})*)?$'
);


-- ── 2. Admin-Funktion ─────────────────────────────────────────────────────────────────────────────────
-- Rückgabe: {ok:true, collabs[]} oder {ok:false, grund[, handle]}
CREATE OR REPLACE FUNCTION public.admin_social_collabs(p_id UUID, p_collabs TEXT[])
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    p public.social_posts;
    liste TEXT[];
    h TEXT;
BEGIN
    PERFORM public.admin_pflicht();
    SELECT * INTO p FROM public.social_posts WHERE id = p_id FOR UPDATE;
    IF p.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'grund', 'fehlt'); END IF;
    IF p.typ = 'story' THEN RETURN jsonb_build_object('ok', false, 'grund', 'story_ohne_collabs'); END IF;
    IF p.status NOT IN ('vorschlag', 'freigegeben', 'bereit') THEN
        RETURN jsonb_build_object('ok', false, 'grund', 'gesperrt', 'status', p.status);
    END IF;

    -- Kleinschreibung, ohne „@“, ohne Doppelte, Reihenfolge wie übergeben
    SELECT coalesce(array_agg(x ORDER BY n), '{}') INTO liste
    FROM (SELECT DISTINCT ON (lower(ltrim(trim(e), '@'))) lower(ltrim(trim(e), '@')) AS x, n
          FROM unnest(coalesce(p_collabs, '{}')) WITH ORDINALITY AS t(e, n)
          WHERE trim(e) <> ''
          ORDER BY lower(ltrim(trim(e), '@')), n) d;
    IF cardinality(liste) > 3 THEN RETURN jsonb_build_object('ok', false, 'grund', 'zu_viele'); END IF;
    FOREACH h IN ARRAY liste LOOP
        IF h !~ '^[a-z0-9._]{1,30}$' THEN RETURN jsonb_build_object('ok', false, 'grund', 'ungueltig', 'handle', h); END IF;
        IF h = 'dies.das.duesseldorf' THEN RETURN jsonb_build_object('ok', false, 'grund', 'eigenes_profil'); END IF;
        IF (SELECT count(*) FROM public.social_posts o
            WHERE o.id <> p_id AND h = ANY (o.collabs)
              AND o.tag BETWEEN p.tag - 7 AND p.tag + 7
              AND o.status NOT IN ('verworfen', 'verfallen', 'fehler')) >= 2 THEN
            RETURN jsonb_build_object('ok', false, 'grund', 'zu_oft', 'handle', h);
        END IF;
    END LOOP;

    UPDATE public.social_posts SET collabs = liste, geaendert_am = now() WHERE id = p_id;
    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, vorher, nachher)
    VALUES ('social_collabs', 'social_posts', p_id::text, jsonb_build_object('collabs', to_jsonb(p.collabs)),
            jsonb_build_object('collabs', to_jsonb(liste)));
    RETURN jsonb_build_object('ok', true, 'collabs', to_jsonb(liste));
END;
$$;

ALTER FUNCTION public.admin_social_collabs(uuid, text[]) OWNER TO postgres;
REVOKE EXECUTE ON FUNCTION public.admin_social_collabs(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_social_collabs(uuid, text[]) TO authenticated;

COMMIT;


-- ── 3. Kontrolle (erwartet: alle Zeilen „ok“) ─────────────────────────────────────────────────────────
SELECT 'Spalte social_posts.collabs' AS pruefung,
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                         WHERE table_schema = 'public' AND table_name = 'social_posts' AND column_name = 'collabs'
                           AND data_type = 'ARRAY' AND is_nullable = 'NO')
            THEN 'ok' ELSE 'FEHLT' END AS ergebnis
UNION ALL
SELECT 'Regel höchstens 3 gültige Handles',
       CASE WHEN EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'social_posts_collabs_check')
            THEN 'ok' ELSE 'FEHLT' END
UNION ALL
SELECT 'Funktion admin_social_collabs für authenticated, nicht für anon',
       CASE WHEN to_regprocedure('public.admin_social_collabs(uuid,text[])') IS NOT NULL
             AND has_function_privilege('authenticated', 'public.admin_social_collabs(uuid,text[])', 'EXECUTE')
             AND NOT has_function_privilege('anon', 'public.admin_social_collabs(uuid,text[])', 'EXECUTE')
            THEN 'ok' ELSE 'FEHLT ODER RECHTE FALSCH' END
UNION ALL
SELECT 'Bestehende Posts ohne Collabs',
       CASE WHEN NOT EXISTS (SELECT 1 FROM public.social_posts WHERE collabs IS NULL) THEN 'ok' ELSE 'NULL-WERTE' END;
