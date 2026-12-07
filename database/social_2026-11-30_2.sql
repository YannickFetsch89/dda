-- social_2026-11-30_2.sql – DiesDasDüsseldorf
-- Nachtrag zu social_2026-11-30.sql (Cursor-Prüfung 6, Befund 1): Verwerfen eines Wochenend-Karussells wird abgelehnt,
-- solange das Reel derselben Woche schon postet, wartet, teilweise/unklar oder online ist – wie beim Bearbeiten (Plan E7).
-- Im Supabase-SQL-Editor ausführen. Wiederholbar.

BEGIN;

CREATE OR REPLACE FUNCTION public.admin_social_verwerfen(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    p public.social_posts;
    reel_video TEXT;
BEGIN
    PERFORM public.admin_pflicht();
    SELECT * INTO p FROM public.social_posts WHERE id = p_id FOR UPDATE;
    IF p.id IS NULL OR p.status NOT IN ('vorschlag', 'freigegeben', 'bereit') THEN
        RETURN jsonb_build_object('ok', false, 'grund', 'gesperrt', 'status', p.status);
    END IF;
    IF p.slot = 'wochenende' AND EXISTS (SELECT 1 FROM public.social_posts WHERE slot = 'reel-wochenende' AND tag = p.tag + 1
                                         AND status IN ('wird_gepostet', 'container_wartet', 'teilweise', 'unklar', 'gepostet')) THEN
        RETURN jsonb_build_object('ok', false, 'grund', 'reel_gesperrt');
    END IF;
    UPDATE public.social_posts SET status = 'verworfen', geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', p.status, 'nach', 'verworfen'))
    WHERE id = p_id;
    IF p.slot = 'wochenende' THEN reel_video := public.social_reel_zuruecksetzen(p.tag, 'Karussell verworfen'); END IF;
    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, vorher)
    VALUES ('social_verwerfen', 'social_posts', p_id::text, jsonb_build_object('status', p.status));
    RETURN jsonb_build_object('ok', true, 'alte_bilder', to_jsonb(p.bilder), 'alte_video_url', p.video_url, 'reel_video_url', reel_video);
END;
$$;

ALTER FUNCTION public.admin_social_verwerfen(uuid) OWNER TO postgres;
REVOKE EXECUTE ON FUNCTION public.admin_social_verwerfen(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_social_verwerfen(uuid) TO authenticated;

COMMIT;

-- Kontrolle (erwartet: 1 Zeile „ok“)
SELECT 'admin_social_verwerfen' AS pruefung,
       CASE WHEN p.prosecdef AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
                 AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
                 AND position('reel_gesperrt' IN p.prosrc) > 0
            THEN 'ok' ELSE 'FEHLER' END AS ergebnis
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'admin_social_verwerfen';
