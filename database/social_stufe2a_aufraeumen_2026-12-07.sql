-- social_stufe2a_aufraeumen_2026-12-07.sql – DiesDasDüsseldorf
-- Bauplan docs/plan-social-stufe2a-2026-12-02.md, Schritt 6 (F28, F35; Cursor-Prüfung der Umsetzung 2a).
--
-- ERST NACH DEM DEPLOY von Stufe 2a ausführen: Die neue Website ruft nur noch die Freigabe mit fünf Parametern.
-- Im Supabase-SQL-Editor ausführen. Wiederholbar.
--
-- 1. Alte Freigabe-Funktion mit vier Parametern entfernen (F28).
-- 2. social_faellige: bei gleicher Postzeit feste Slot-Reihenfolge wie im Job (SLOT_REIHE, F35).

BEGIN;

-- ── 1. Alte Freigabe entfernen ─────────────────────────────────────────────────────────────────────────
DROP FUNCTION IF EXISTS public.admin_social_freigeben(uuid, integer, text[], timestamptz);


-- ── 2. Fällige Posts: Postzeit, dann Slot-Reihenfolge (gleich wie pipeline/social.py SLOT_REIHE) ────────
CREATE OR REPLACE FUNCTION public.social_slot_reihe(p_slot TEXT)
RETURNS INTEGER
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
    SELECT coalesce(array_position(ARRAY['story-heute', 'story-stadtteil', 'tipp-woche', 'mitte-woche', 'wochenvorschau',
                                         'monats-tipps', 'wochenende', 'reel-wochenende', 'story-abend'], p_slot), 99);
$$;

CREATE OR REPLACE FUNCTION public.social_faellige(p_limit INTEGER DEFAULT 3)
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT coalesce(array_agg(id ORDER BY geplant_fuer, reihe), '{}')
    FROM (SELECT id, geplant_fuer, public.social_slot_reihe(slot) AS reihe FROM public.social_posts
          WHERE status IN ('bereit', 'teilweise', 'container_wartet') AND geplant_fuer <= now()
          ORDER BY geplant_fuer, public.social_slot_reihe(slot) LIMIT greatest(p_limit, 0)) f;
$$;

DO $$
BEGIN
    ALTER FUNCTION public.social_faellige(integer) OWNER TO postgres;
    REVOKE EXECUTE ON FUNCTION public.social_faellige(integer) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.social_faellige(integer) TO service_role;
    ALTER FUNCTION public.social_slot_reihe(text) OWNER TO postgres;
    REVOKE EXECUTE ON FUNCTION public.social_slot_reihe(text) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.social_slot_reihe(text) TO service_role;
END $$;

COMMIT;


-- ── 3. Selbsttest (eigener Block; hinterlässt keine Daten) ────────────────────────────────────────────
DO $$
DECLARE
    a UUID;
    b UUID;
    f UUID[];
BEGIN
    DELETE FROM public.social_posts WHERE tag = DATE '1999-01-06';
    INSERT INTO public.social_posts (slot, typ, serie, geplant_fuer, tag, status)
    VALUES ('wochenvorschau', 'karussell', 'magazin', TIMESTAMPTZ '1999-01-06 17:00+00', DATE '1999-01-06', 'bereit') RETURNING id INTO a;
    INSERT INTO public.social_posts (slot, typ, serie, geplant_fuer, tag, status)
    VALUES ('mitte-woche', 'feed', 'zahlen', TIMESTAMPTZ '1999-01-06 17:00+00', DATE '1999-01-06', 'bereit') RETURNING id INTO b;
    f := public.social_faellige(100);
    IF array_position(f, b) IS NULL OR array_position(f, a) IS NULL OR array_position(f, b) > array_position(f, a) THEN
        RAISE EXCEPTION 'Selbsttest Aufräumen: Slot-Reihenfolge bei gleicher Postzeit';
    END IF;
    DELETE FROM public.social_posts WHERE tag = DATE '1999-01-06';
END $$;


-- ── 4. Kontrolle (erwartet: alle Zeilen „ok“) ────────────────────────────────────────────────────────
SELECT 'Selbsttest Aufräumen' AS pruefung, 'ok' AS ergebnis
UNION ALL
SELECT 'Alte Freigabe (4 Parameter) entfernt',
       CASE WHEN to_regprocedure('public.admin_social_freigeben(uuid, integer, text[], timestamptz)') IS NULL THEN 'ok' ELSE 'NOCH DA' END
UNION ALL
SELECT 'Neue Freigabe (5 Parameter) vorhanden, nur authenticated',
       CASE WHEN to_regprocedure('public.admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz)') IS NULL THEN 'FEHLT'
            WHEN NOT has_function_privilege('anon', 'public.admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz)', 'EXECUTE')
             AND has_function_privilege('authenticated', 'public.admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz)', 'EXECUTE')
            THEN 'ok' ELSE 'RECHTE FALSCH' END
UNION ALL
SELECT 'Fällige nur service_role',
       CASE WHEN NOT has_function_privilege('anon', 'public.social_faellige(integer)', 'EXECUTE')
             AND NOT has_function_privilege('authenticated', 'public.social_faellige(integer)', 'EXECUTE')
            THEN 'ok' ELSE 'RECHTE FALSCH' END;
