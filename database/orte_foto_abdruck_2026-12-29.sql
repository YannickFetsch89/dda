-- orte_foto_abdruck_2026-12-29.sql – DiesDasDüsseldorf
-- Fingerabdruck (extras.google_foto.abdruck) und name_datum auch bei der Bildwahl im Admin speichern.
-- Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, Schritt S2 (Abschnitt 4 Verfahren v2, N9).
--
-- Im Supabase-SQL-Editor ausführen (Projekt dqckcszxoyaxiwwcgxxk). Wiederholbar (CREATE OR REPLACE), Signatur unverändert
-- (uuid, jsonb) – Rechte bleiben, alte Aufrufer laufen weiter.
-- Reihenfolge: ERST diese Datei, DANN der Website-Deploy mit S2. Umgekehrt ginge auch: Die alte Funktion ließe den
-- Abdruck dann nur weg (der tägliche Job lernt ihn ab S3 nach). Nach dieser Datei lehnt die Funktion Google-Bilder
-- ohne gültigen Abdruck ab – das alte Admin-Formular (vor dem Deploy) bekommt dann die Meldung „Fingerabdruck fehlt“.
--
-- Änderung gegenüber orte_foto_kennung_2026-12-15.sql: google_foto bekommt 'abdruck' ({v: 2, hex: 64 Zeichen 0–9a-f},
-- Pflicht bei art google) und 'name_datum' (heute, Berlin). Das Objekt wird wie bisher neu gebaut – ein alter Abdruck
-- bleibt nie stehen. Alles andere unverändert.

BEGIN;

CREATE OR REPLACE FUNCTION public.admin_ort_bild_setzen(p_id UUID, p_bild JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    o public.orte%ROWTYPE;
    art TEXT := p_bild->>'art';
    g JSONB := p_bild->'google_foto';
    url TEXT := nullif(btrim(coalesce(p_bild->>'bild_url', '')), '');
    nachweis TEXT := nullif(btrim(coalesce(p_bild->>'bild_attribution', '')), '');
    link TEXT := nullif(btrim(coalesce(p_bild->>'bild_link', '')), '');
    abdruck JSONB := CASE WHEN jsonb_typeof(p_bild->'google_foto') = 'object' THEN p_bild->'google_foto'->'abdruck' END;
    basis JSONB;
BEGIN
    PERFORM public.admin_pflicht();
    SELECT * INTO o FROM public.orte WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'admin_ort_fehlt: Ort existiert nicht'; END IF;

    basis := (coalesce(o.extras, '{}'::jsonb) - 'bild_fokus')
             || jsonb_build_object('foto_manuell', public.admin_heute(),
                                   'foto_version', coalesce((o.extras->>'foto_version')::int, 0) + 1);

    IF art = 'google' THEN
        IF o.typ = 'spielstaette' THEN RAISE EXCEPTION 'admin_bild_google: Spielstätten bekommen keine Google-Fotos'; END IF;
        IF jsonb_typeof(g) <> 'object' OR coalesce(g->>'name', '') !~ '^places/[A-Za-z0-9_-]+/photos/[A-Za-z0-9_-]+$' THEN
            RAISE EXCEPTION 'admin_bild_google: ungültiger Foto-Name';
        END IF;
        IF coalesce(g->>'autor_url', '') <> '' AND g->>'autor_url' !~ '^https://' THEN
            RAISE EXCEPTION 'admin_bild_google: Urheber-Link muss https sein';
        END IF;
        -- Plan Fingerabdruck S2: Pflicht bei Google-Bildern; die Admin-Route rechnet ihn aus dem 400-px-Bild
        IF jsonb_typeof(abdruck) IS DISTINCT FROM 'object' OR abdruck->>'v' IS DISTINCT FROM '2'
           OR coalesce(abdruck->>'hex', '') !~ '^[0-9a-f]{64}$' THEN
            RAISE EXCEPTION 'admin_bild_google: Fingerabdruck fehlt oder ist ungültig';
        END IF;
        UPDATE public.orte
        SET bild_url = NULL,
            bild_attribution = left(nullif(btrim(coalesce(g->>'autor', '')), ''), 200),
            extras = (basis - 'bild_link') || jsonb_build_object('google_foto', jsonb_build_object(
                'name', g->>'name',
                'kennung', CASE WHEN coalesce(g->>'kennung', '') ~ '^[A-Za-z0-9_-]{8,200}$' THEN g->>'kennung' END,
                'breite', (g->>'breite')::int, 'hoehe', (g->>'hoehe')::int,
                'autor', g->>'autor', 'autor_url', nullif(g->>'autor_url', ''),
                'name_datum', public.admin_heute(),
                'abdruck', jsonb_build_object('v', 2, 'hex', abdruck->>'hex')))
        WHERE id = o.id;
    ELSIF art = 'eigen' THEN
        IF url IS NULL OR url !~ '^/ort-bilder/[a-z0-9][a-z0-9/_-]*\.(webp|jpg|jpeg|png)$' OR url LIKE '%..%' THEN
            RAISE EXCEPTION 'admin_bild_eigen: Bild muss unter /ort-bilder/ liegen (webp, jpg, png)';
        END IF;
        IF link IS NOT NULL AND link !~ '^https://[^\s]+$' THEN RAISE EXCEPTION 'admin_bild_eigen: Link muss https sein'; END IF;
        UPDATE public.orte
        SET bild_url = url,
            bild_attribution = left(nachweis, 200),
            extras = CASE WHEN link IS NULL THEN basis - 'bild_link' ELSE basis || jsonb_build_object('bild_link', link) END
        WHERE id = o.id;
    ELSIF art = 'keins' THEN
        UPDATE public.orte
        SET bild_url = NULL, bild_attribution = NULL, extras = basis - 'google_foto' - 'bild_link'
        WHERE id = o.id;
    ELSE
        RAISE EXCEPTION 'admin_bild_art: unbekannte Art';
    END IF;

    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, vorher, nachher)
    VALUES ('ort_bild', 'orte', o.id::text,
            jsonb_build_object('bild_url', o.bild_url, 'bild_attribution', o.bild_attribution,
                               'google_foto', o.extras->'google_foto', 'bild_link', o.extras->'bild_link'),
            p_bild);
    RETURN jsonb_build_object('ok', true, 'slug', o.slug);
END;
$$;

ALTER FUNCTION public.admin_ort_bild_setzen(uuid, jsonb) OWNER TO postgres;
REVOKE EXECUTE ON FUNCTION public.admin_ort_bild_setzen(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_ort_bild_setzen(uuid, jsonb) TO authenticated;

COMMIT;


-- ── Kontrolle (erwartet: 6 Zeilen „ok“) ──
SELECT CASE WHEN p.prosecdef THEN 'ok' ELSE 'FEHLER' END || ' – Funktion läuft als Definer' AS pruefung
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'admin_ort_bild_setzen'
UNION ALL
SELECT CASE WHEN pg_get_functiondef(p.oid) LIKE '%''kennung''%' THEN 'ok' ELSE 'FEHLER' END || ' – speichert die Kennung'
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'admin_ort_bild_setzen'
UNION ALL
SELECT CASE WHEN pg_get_functiondef(p.oid) LIKE '%''abdruck''%' AND pg_get_functiondef(p.oid) LIKE '%Fingerabdruck fehlt%'
            THEN 'ok' ELSE 'FEHLER' END || ' – verlangt und speichert den Abdruck'
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'admin_ort_bild_setzen'
UNION ALL
SELECT CASE WHEN pg_get_functiondef(p.oid) LIKE '%''name_datum''%' THEN 'ok' ELSE 'FEHLER' END || ' – speichert name_datum'
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'admin_ort_bild_setzen'
UNION ALL
SELECT CASE WHEN NOT has_function_privilege('anon', 'public.admin_ort_bild_setzen(uuid, jsonb)', 'EXECUTE') THEN 'ok' ELSE 'FEHLER' END
       || ' – anon darf nicht'
UNION ALL
SELECT CASE WHEN has_function_privilege('authenticated', 'public.admin_ort_bild_setzen(uuid, jsonb)', 'EXECUTE') THEN 'ok' ELSE 'FEHLER' END
       || ' – authenticated darf';
