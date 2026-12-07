-- social_stufe2a_2026-12-07.sql – DiesDasDüsseldorf
-- Bauplan docs/plan-social-stufe2a-2026-12-02.md (freigegeben 07.12.2026), Schritt 1 (Abschnitt 4, F2, F6, F24, F28, F36).
--
-- Im Supabase-SQL-Editor ausführen. Wiederholbar.
-- Voraussetzung: social_2026-11-30.sql und social_2026-11-30_2.sql sind ausgeführt.
--
-- Was diese Datei ändert:
-- 1. Neue Sendeplätze in social_posts.slot: mitte-woche, story-abend, story-stadtteil (F6).
-- 2. Neue Spalte social_posts.serie (klassisch, geheimtipp, gratis, lastminute, unter10, stadtteil, zahlen, magazin).
-- 3. social_vorschlag_setzen übernimmt serie (Anlegen und Auffrischen; Auffrischen darf Typ und Serie wechseln, F2).
--    Fehlt serie (heutiger Job), gilt „magazin“ für die Magazin-Slots, sonst „klassisch“. Automatisch freigegeben wird
--    nur noch story-heute (F5).
-- 4. Zweite Freigabe-Funktion mit fünf Parametern (F24, F28): bricht ab, wenn der Vorschlag seit dem Lesen neu erzeugt
--    wurde (geaendert_am). Die alte Fassung mit vier Parametern bleibt unverändert, bis die neue Website live ist;
--    sie wird nach dem Deploy (Schritt 6) mit einem eigenen Aufräum-SQL entfernt.
-- 5. Wochenplan ergänzen (F36): fehlende neue Slots anhängen, Monats-Tipps nur von 18:00 auf 20:00. Eigene Änderungen
--    bleiben. Der heutige Job kennt die neuen Slots noch nicht und überspringt sie; die Monats-Tipps-Zeit gilt sofort.

BEGIN;

-- ── 1. Neue Sendeplätze ──────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
    c TEXT;
BEGIN
    -- alle CHECK-Bedingungen, die nur die Spalte slot betreffen, durch die neue ersetzen
    FOR c IN
        SELECT con.conname
        FROM pg_constraint con
        WHERE con.conrelid = 'public.social_posts'::regclass AND con.contype = 'c'
          AND con.conkey = ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid = 'public.social_posts'::regclass AND attname = 'slot')]
    LOOP
        EXECUTE format('ALTER TABLE public.social_posts DROP CONSTRAINT %I', c);
    END LOOP;
    ALTER TABLE public.social_posts ADD CONSTRAINT social_posts_slot_check CHECK (slot IN (
        'story-heute', 'tipp-woche', 'mitte-woche', 'wochenende', 'reel-wochenende', 'wochenvorschau', 'monats-tipps',
        'story-abend', 'story-stadtteil'));
END $$;


-- ── 2. Serie ─────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.social_posts ADD COLUMN IF NOT EXISTS serie TEXT NOT NULL DEFAULT 'klassisch'
    CONSTRAINT social_posts_serie_check CHECK (serie IN ('klassisch', 'geheimtipp', 'gratis', 'lastminute', 'unter10',
                                                         'stadtteil', 'zahlen', 'magazin'));
-- Bestehende Magazin-Posts einmalig als „magazin“ kennzeichnen
UPDATE public.social_posts SET serie = 'magazin'
WHERE slot IN ('wochenvorschau', 'monats-tipps') AND serie = 'klassisch';


-- ── 3. Vorschlag anlegen oder auffrischen (mit Serie) ────────────────────────────────────────────────
-- Nur ein unbearbeiteter Vorschlag wird überschrieben (wie bisher). Rückgabe: 'angelegt' | 'aufgefrischt' | 'unveraendert'
CREATE OR REPLACE FUNCTION public.social_vorschlag_setzen(p JSONB)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    neu_status TEXT := coalesce(p ->> 'status', 'vorschlag');
    neu_serie TEXT := coalesce(nullif(p ->> 'serie', ''),
                               CASE WHEN p ->> 'slot' IN ('wochenvorschau', 'monats-tipps') THEN 'magazin' ELSE 'klassisch' END);
    eingefuegt BOOLEAN;
BEGIN
    IF neu_status NOT IN ('vorschlag', 'freigegeben') THEN RAISE EXCEPTION 'social_status_unzulaessig'; END IF;
    -- Automatisch freigegeben wird nur die tägliche Story (Plan 2a F5)
    IF neu_status = 'freigegeben' AND ((p ->> 'typ') <> 'story' OR (p ->> 'slot') <> 'story-heute') THEN
        RAISE EXCEPTION 'social_nur_story_auto';
    END IF;

    INSERT INTO public.social_posts AS sp (slot, typ, serie, kanaele, geplant_fuer, tag, event_ids, beitrag_id, folien,
                                           caption_ig, caption_fb, pruefung, status, freigegeben_von, freigegeben_am,
                                           ki_kosten_usd, verlauf)
    VALUES (
        p ->> 'slot', p ->> 'typ', neu_serie,
        CASE WHEN p ? 'kanaele' THEN ARRAY(SELECT jsonb_array_elements_text(p -> 'kanaele')) ELSE ARRAY['instagram'] END,
        (p ->> 'geplant_fuer')::timestamptz, (p ->> 'tag')::date,
        coalesce(ARRAY(SELECT jsonb_array_elements_text(p -> 'event_ids'))::uuid[], '{}'),
        nullif(p ->> 'beitrag_id', '')::uuid,
        coalesce(p -> 'folien', '[]'::jsonb),
        p ->> 'caption_ig', p ->> 'caption_fb', p -> 'pruefung',
        neu_status,
        CASE WHEN neu_status = 'freigegeben' THEN 'auto' END,
        CASE WHEN neu_status = 'freigegeben' THEN now() END,
        nullif(p ->> 'ki_kosten_usd', '')::numeric,
        jsonb_build_array(jsonb_build_object('am', now(), 'nach', neu_status, 'grund', 'angelegt'))
    )
    ON CONFLICT (slot, tag) DO UPDATE SET
        typ = EXCLUDED.typ, serie = EXCLUDED.serie, kanaele = EXCLUDED.kanaele, geplant_fuer = EXCLUDED.geplant_fuer,
        event_ids = EXCLUDED.event_ids, beitrag_id = EXCLUDED.beitrag_id, folien = EXCLUDED.folien,
        caption_ig = EXCLUDED.caption_ig, caption_fb = EXCLUDED.caption_fb, pruefung = EXCLUDED.pruefung,
        ki_kosten_usd = coalesce(sp.ki_kosten_usd, 0) + coalesce(EXCLUDED.ki_kosten_usd, 0),
        verlauf = public.social_verlauf_neu(sp.verlauf, jsonb_build_object('am', now(), 'nach', 'vorschlag', 'grund', 'aufgefrischt')),
        geaendert_am = now()
    WHERE sp.status = 'vorschlag' AND sp.bearbeitet_am IS NULL
    RETURNING (xmax = 0) INTO eingefuegt;

    IF eingefuegt IS NULL THEN RETURN 'unveraendert'; END IF;
    RETURN CASE WHEN eingefuegt THEN 'angelegt' ELSE 'aufgefrischt' END;
END;
$$;


-- ── 4. Freigeben mit Schutz gegen gleichzeitiges Neu-Erzeugen (F24, F28) ──────────────────────────────
-- Wie die Fassung mit vier Parametern, zusätzlich p_erwartet_geaendert = geaendert_am, das die Freigabe-Route vor dem
-- Schnappschuss gelesen hat. Kein Standardwert (sonst wären Aufrufe mit vier Argumenten mehrdeutig).
-- Rückgabe: {ok, status} oder {ok:false, grund}; grund 'inzwischen_neu_erzeugt' bei abweichendem geaendert_am.
CREATE OR REPLACE FUNCTION public.admin_social_freigeben(p_id UUID, p_version INTEGER, p_bilder TEXT[], p_erwartet TIMESTAMPTZ,
                                                         p_erwartet_geaendert TIMESTAMPTZ)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    p public.social_posts;
    k public.social_posts;
    neu TEXT;
BEGIN
    PERFORM public.admin_pflicht();
    SELECT * INTO p FROM public.social_posts WHERE id = p_id FOR UPDATE;
    IF p.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'grund', 'fehlt'); END IF;
    IF p.status <> 'vorschlag' OR p.bearbeitet_am IS DISTINCT FROM p_erwartet THEN
        RETURN jsonb_build_object('ok', false, 'grund', 'inzwischen_geaendert');
    END IF;
    IF p_erwartet_geaendert IS NULL OR p.geaendert_am IS DISTINCT FROM p_erwartet_geaendert THEN
        RETURN jsonb_build_object('ok', false, 'grund', 'inzwischen_neu_erzeugt');
    END IF;
    IF p.typ = 'reel' THEN
        SELECT * INTO k FROM public.social_posts WHERE slot = 'wochenende' AND tag = p.tag - 1 AND status IN ('bereit', 'gepostet');
        IF k.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'grund', 'karussell_nicht_freigegeben'); END IF;
        p.folien := k.folien;
    END IF;
    -- Alles oder nichts (Plan E10): je Folie genau ein Schnappschuss
    IF coalesce(cardinality(p_bilder), 0) = 0 OR cardinality(p_bilder) <> jsonb_array_length(p.folien) THEN
        RETURN jsonb_build_object('ok', false, 'grund', 'schnappschuss_unvollstaendig');
    END IF;
    IF p.typ = 'reel' THEN
        neu := 'freigegeben';
        UPDATE public.social_posts SET event_ids = k.event_ids, folien = k.folien WHERE id = p_id;
    ELSE
        neu := 'bereit';
    END IF;

    UPDATE public.social_posts SET
        status = neu, version = p_version, bilder = p_bilder,
        freigegeben_von = auth.uid()::text, freigegeben_am = now(), geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', 'vorschlag', 'nach', neu, 'grund', 'freigegeben'))
    WHERE id = p_id;

    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, nachher)
    VALUES ('social_freigeben', 'social_posts', p_id::text, jsonb_build_object('status', neu, 'version', p_version, 'slot', p.slot,
                                                                              'tag', p.tag, 'serie', p.serie));
    RETURN jsonb_build_object('ok', true, 'status', neu);
END;
$$;


-- ── 5. Rechte ────────────────────────────────────────────────────────────────────────────────────────
DO $$
BEGIN
    ALTER FUNCTION public.social_vorschlag_setzen(jsonb) OWNER TO postgres;
    REVOKE EXECUTE ON FUNCTION public.social_vorschlag_setzen(jsonb) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.social_vorschlag_setzen(jsonb) TO service_role;

    ALTER FUNCTION public.admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz) OWNER TO postgres;
    REVOKE EXECUTE ON FUNCTION public.admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz) TO authenticated;
END $$;


-- ── 6. Wochenplan ergänzen (F36; nur die Zeile id = 1, der Spalten-Standard bleibt) ───────────────────
UPDATE public.social_einstellungen e SET wochenplan = neu.plan, geaendert_am = now()
FROM (
    SELECT
        (SELECT coalesce(jsonb_agg(CASE WHEN x ->> 'slot' = 'monats-tipps' AND x ->> 'zeit' = '18:00'
                                        THEN jsonb_set(x, '{zeit}', '"20:00"') ELSE x END ORDER BY n), '[]'::jsonb)
         FROM jsonb_array_elements(alt.wochenplan) WITH ORDINALITY AS t(x, n))
        ||
        (SELECT coalesce(jsonb_agg(z ORDER BY m), '[]'::jsonb)
         FROM jsonb_array_elements('[
             {"slot": "mitte-woche",     "typ": "auto",  "wochentage": [3],    "zeit": "18:00"},
             {"slot": "story-abend",     "typ": "story", "wochentage": [5, 6], "zeit": "17:00"},
             {"slot": "story-stadtteil", "typ": "story", "wochentage": [6],    "zeit": "10:00"}
         ]'::jsonb) WITH ORDINALITY AS s(z, m)
         WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(alt.wochenplan) y WHERE y ->> 'slot' = z ->> 'slot')) AS plan
    FROM public.social_einstellungen alt
    WHERE alt.id = 1 AND jsonb_typeof(alt.wochenplan) = 'array'
) neu
WHERE e.id = 1 AND e.wochenplan IS DISTINCT FROM neu.plan;

COMMIT;


-- ── 7. Selbsttest (eigener Block; hinterlässt keine Daten) ────────────────────────────────────────────
DO $$
DECLARE
    r TEXT;
    s TEXT;
    t TEXT;
BEGIN
    DELETE FROM public.social_posts WHERE tag BETWEEN DATE '1999-01-04' AND DATE '1999-01-10';
    -- Neue Slots lassen sich anlegen, Serie wird gespeichert
    r := public.social_vorschlag_setzen('{"slot":"story-abend","typ":"story","serie":"lastminute","geplant_fuer":"1999-01-08T16:00:00Z","tag":"1999-01-08"}');
    IF r <> 'angelegt' THEN RAISE EXCEPTION 'Selbsttest 2a-1: %', r; END IF;
    r := public.social_vorschlag_setzen('{"slot":"story-stadtteil","typ":"story","serie":"stadtteil","geplant_fuer":"1999-01-09T09:00:00Z","tag":"1999-01-09"}');
    IF r <> 'angelegt' THEN RAISE EXCEPTION 'Selbsttest 2a-2: %', r; END IF;
    IF (SELECT serie FROM public.social_posts WHERE slot = 'story-abend' AND tag = DATE '1999-01-08') <> 'lastminute' THEN
        RAISE EXCEPTION 'Selbsttest 2a-3: Serie nicht gespeichert';
    END IF;
    -- Ohne Serie (heutiger Job): Magazin-Slot → magazin, sonst klassisch
    r := public.social_vorschlag_setzen('{"slot":"wochenvorschau","typ":"karussell","geplant_fuer":"1999-01-04T17:00:00Z","tag":"1999-01-04"}');
    r := public.social_vorschlag_setzen('{"slot":"tipp-woche","typ":"feed","geplant_fuer":"1999-01-05T17:00:00Z","tag":"1999-01-05"}');
    IF (SELECT serie FROM public.social_posts WHERE slot = 'wochenvorschau' AND tag = DATE '1999-01-04') <> 'magazin'
       OR (SELECT serie FROM public.social_posts WHERE slot = 'tipp-woche' AND tag = DATE '1999-01-05') <> 'klassisch' THEN
        RAISE EXCEPTION 'Selbsttest 2a-4: Standard-Serie';
    END IF;
    -- R4 → R6 am selben Tag: Auffrischen ändert Typ und Serie (F2)
    r := public.social_vorschlag_setzen('{"slot":"mitte-woche","typ":"karussell","serie":"unter10","geplant_fuer":"1999-01-06T17:00:00Z","tag":"1999-01-06","folien":[{},{},{}]}');
    IF r <> 'angelegt' THEN RAISE EXCEPTION 'Selbsttest 2a-5: %', r; END IF;
    r := public.social_vorschlag_setzen('{"slot":"mitte-woche","typ":"feed","serie":"zahlen","geplant_fuer":"1999-01-06T17:00:00Z","tag":"1999-01-06","folien":[{}]}');
    SELECT typ, serie INTO t, s FROM public.social_posts WHERE slot = 'mitte-woche' AND tag = DATE '1999-01-06';
    IF r <> 'aufgefrischt' OR t <> 'feed' OR s <> 'zahlen' THEN RAISE EXCEPTION 'Selbsttest 2a-6: % % %', r, t, s; END IF;
    -- Bearbeitet → Auffrischen ändert nichts, auch nicht die Serie
    UPDATE public.social_posts SET bearbeitet_am = now() WHERE slot = 'mitte-woche' AND tag = DATE '1999-01-06';
    r := public.social_vorschlag_setzen('{"slot":"mitte-woche","typ":"karussell","serie":"unter10","geplant_fuer":"1999-01-06T17:00:00Z","tag":"1999-01-06"}');
    SELECT serie INTO s FROM public.social_posts WHERE slot = 'mitte-woche' AND tag = DATE '1999-01-06';
    IF r <> 'unveraendert' OR s <> 'zahlen' THEN RAISE EXCEPTION 'Selbsttest 2a-7: % %', r, s; END IF;
    -- Automatische Freigabe nur für story-heute (F5)
    BEGIN
        PERFORM public.social_vorschlag_setzen('{"slot":"story-abend","typ":"story","status":"freigegeben","geplant_fuer":"1999-01-09T16:00:00Z","tag":"1999-01-09"}');
        RAISE EXCEPTION 'Selbsttest 2a-8: story-abend ließ sich automatisch freigeben';
    EXCEPTION WHEN raise_exception THEN
        IF SQLERRM <> 'social_nur_story_auto' THEN RAISE; END IF;
    END;
    r := public.social_vorschlag_setzen('{"slot":"story-heute","typ":"story","status":"freigegeben","geplant_fuer":"1999-01-07T07:30:00Z","tag":"1999-01-07"}');
    IF r <> 'angelegt' THEN RAISE EXCEPTION 'Selbsttest 2a-9: %', r; END IF;
    -- Unbekannte Serie wird abgelehnt
    BEGIN
        PERFORM public.social_vorschlag_setzen('{"slot":"tipp-woche","typ":"feed","serie":"quatsch","geplant_fuer":"1999-01-10T17:00:00Z","tag":"1999-01-10"}');
        RAISE EXCEPTION 'Selbsttest 2a-10: unbekannte Serie angenommen';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    -- Unbekannter Slot wird abgelehnt
    BEGIN
        PERFORM public.social_vorschlag_setzen('{"slot":"quatsch","typ":"feed","geplant_fuer":"1999-01-10T17:00:00Z","tag":"1999-01-10"}');
        RAISE EXCEPTION 'Selbsttest 2a-11: unbekannter Slot angenommen';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    DELETE FROM public.social_posts WHERE tag BETWEEN DATE '1999-01-04' AND DATE '1999-01-10';
END $$;


-- ── 8. Kontrolle (erwartet: alle Zeilen „ok“; die letzte Zeile zeigt den Wochenplan) ──────────────────
SELECT 'Selbsttest Stufe 2a' AS pruefung, 'ok' AS ergebnis
UNION ALL
SELECT 'Slots ' || s, CASE WHEN EXISTS (
           SELECT 1 FROM pg_constraint WHERE conrelid = 'public.social_posts'::regclass AND conname = 'social_posts_slot_check'
             AND pg_get_constraintdef(oid) LIKE '%' || s || '%') THEN 'ok' ELSE 'FEHLT' END
FROM unnest(ARRAY['mitte-woche', 'story-abend', 'story-stadtteil']) s
UNION ALL
SELECT 'Spalte serie', CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
                                         AND table_name = 'social_posts' AND column_name = 'serie') THEN 'ok' ELSE 'FEHLT' END
UNION ALL
SELECT 'Freigabe mit 5 Parametern',
       CASE WHEN to_regprocedure('public.admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz)') IS NULL THEN 'FEHLT'
            WHEN NOT has_function_privilege('anon', 'public.admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz)', 'EXECUTE')
             AND has_function_privilege('authenticated', 'public.admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz)', 'EXECUTE')
            THEN 'ok' ELSE 'RECHTE FALSCH' END
UNION ALL
SELECT 'Freigabe mit 4 Parametern (bleibt bis nach dem Deploy)',
       CASE WHEN to_regprocedure('public.admin_social_freigeben(uuid, integer, text[], timestamptz)') IS NOT NULL THEN 'ok' ELSE 'FEHLT' END
UNION ALL
SELECT 'Vorschlag setzen nur service_role',
       CASE WHEN NOT has_function_privilege('anon', 'public.social_vorschlag_setzen(jsonb)', 'EXECUTE')
             AND NOT has_function_privilege('authenticated', 'public.social_vorschlag_setzen(jsonb)', 'EXECUTE')
            THEN 'ok' ELSE 'RECHTE FALSCH' END
UNION ALL
SELECT 'Wochenplan ' || s, CASE WHEN EXISTS (SELECT 1 FROM public.social_einstellungen, jsonb_array_elements(wochenplan) x
                                            WHERE id = 1 AND x ->> 'slot' = s) THEN 'ok' ELSE 'FEHLT' END
FROM unnest(ARRAY['mitte-woche', 'story-abend', 'story-stadtteil']) s
UNION ALL
SELECT 'Wochenplan monats-tipps ' || coalesce((SELECT x ->> 'zeit' FROM public.social_einstellungen, jsonb_array_elements(wochenplan) x
                                               WHERE id = 1 AND x ->> 'slot' = 'monats-tipps'), '–'), 'ok'
UNION ALL
SELECT 'Wochenplan (Ansicht)', (SELECT wochenplan::text FROM public.social_einstellungen WHERE id = 1);
