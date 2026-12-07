-- social_2026-11-30.sql – DiesDasDüsseldorf
-- Plan docs/plan-social-2026-11-25.md, Schritt 3 (Abschnitt 7): automatische Posts auf Instagram und Facebook.
--
-- Im Supabase-SQL-Editor ausführen. Wiederholbar (IF NOT EXISTS, CREATE OR REPLACE, ON CONFLICT).
-- Voraussetzung: auth_rollen.sql (ist_admin), admin_grundlagen_2026-11-23.sql (admin_protokoll),
-- admin_magazin_2026-11-23.sql (admin_pflicht), magazin_2026-11-19.sql (magazin_beitraege).
-- Der Takt über pg_cron kommt in einer eigenen Datei NACH dem Deploy (Plan Schritt 8).
--
-- Rechte:
-- - Tabellen: nur service_role schreibt. Admins lesen über RLS (ist_admin()).
-- - Job und Takt (service_role) schreiben über die Funktionen social_* in social_posts.verlauf.
-- - Admin-Aktionen laufen über die Funktionen admin_social_* (authenticated, admin_pflicht(), admin_protokoll).
-- - Speicher: Bucket „social“ öffentlich lesbar (Meta holt dort Bilder und Videos), ohne Policies für anon/authenticated.

BEGIN;

-- ── 1. Einstellungen (genau eine Zeile) ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.social_einstellungen (
    id            SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    modus         TEXT NOT NULL DEFAULT 'aus' CHECK (modus IN ('aus', 'vorschau', 'an')),
    story_auto    BOOLEAN NOT NULL DEFAULT FALSE,
    facebook      BOOLEAN NOT NULL DEFAULT FALSE,
    -- Wochenplan (Plan E2); Zeiten Europe/Berlin, wochentag 1 = Montag … 7 = Sonntag
    wochenplan    JSONB NOT NULL DEFAULT '[
        {"slot": "story-heute",     "typ": "story",     "wochentage": [1,2,3,4,5,6,7], "zeit": "08:30"},
        {"slot": "tipp-woche",      "typ": "feed",      "wochentage": [2],             "zeit": "18:00"},
        {"slot": "wochenende",      "typ": "karussell", "wochentage": [4],             "zeit": "17:00"},
        {"slot": "reel-wochenende", "typ": "reel",      "wochentage": [5],             "zeit": "12:00"},
        {"slot": "wochenvorschau",  "typ": "karussell", "wochentage": [1],             "zeit": "18:00"},
        {"slot": "monats-tipps",    "typ": "karussell", "monatstage": [1, 2, 3],       "zeit": "18:00"}
    ]'::jsonb,
    geaendert_von UUID,
    geaendert_am  TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO public.social_einstellungen (id) VALUES (1) ON CONFLICT (id) DO NOTHING;


-- ── 2. Posts ─────────────────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.social_posts (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slot              TEXT NOT NULL CHECK (slot IN ('story-heute', 'tipp-woche', 'wochenende', 'reel-wochenende', 'wochenvorschau', 'monats-tipps')),
    typ               TEXT NOT NULL CHECK (typ IN ('feed', 'karussell', 'story', 'reel')),
    kanaele           TEXT[] NOT NULL DEFAULT ARRAY['instagram'] CHECK (kanaele <@ ARRAY['instagram', 'facebook'] AND cardinality(kanaele) >= 1),
    geplant_fuer      TIMESTAMPTZ NOT NULL,
    tag               DATE NOT NULL,                      -- Berliner Slot-Tag, vom Anleger gesetzt (Plan E10, Cursor 1/1)
    event_ids         UUID[] NOT NULL DEFAULT '{}',
    beitrag_id        UUID REFERENCES public.magazin_beitraege (id) ON DELETE SET NULL,
    folien            JSONB NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(folien) = 'array'),
    caption_ig        TEXT CHECK (caption_ig IS NULL OR char_length(caption_ig) <= 2200),
    caption_fb        TEXT CHECK (caption_fb IS NULL OR char_length(caption_fb) <= 5000),
    pruefung          JSONB,
    status            TEXT NOT NULL DEFAULT 'vorschlag' CHECK (status IN (
                          'vorschlag', 'freigegeben', 'bereit', 'wird_gepostet', 'container_wartet',
                          'gepostet', 'teilweise', 'fehler', 'unklar', 'verworfen', 'verfallen')),
    version           INTEGER NOT NULL DEFAULT 0,         -- Schnappschuss-Version (social/<id>/<version>/…)
    bilder            TEXT[] NOT NULL DEFAULT '{}',       -- Schnappschuss-URLs
    video_url         TEXT,
    ig_container_ids  TEXT[] NOT NULL DEFAULT '{}',
    ig_media_ids      TEXT[] NOT NULL DEFAULT '{}',
    ig_permalink      TEXT,
    fb_post_id        TEXT,
    fb_video_id       TEXT,
    fehler            TEXT,
    versuche          INTEGER NOT NULL DEFAULT 0 CHECK (versuche >= 0),
    takt_am           TIMESTAMPTZ,
    container_seit    TIMESTAMPTZ,
    freigegeben_von   TEXT,                               -- Nutzer-ID oder 'auto'
    freigegeben_am    TIMESTAMPTZ,
    bearbeitet_am     TIMESTAMPTZ,
    gepostet_am       TIMESTAMPTZ,
    ki_kosten_usd     NUMERIC(10, 4),
    verlauf           JSONB NOT NULL DEFAULT '[]'::jsonb,
    erstellt_am       TIMESTAMPTZ NOT NULL DEFAULT now(),
    geaendert_am      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT social_posts_slot_tag UNIQUE (slot, tag)
);
CREATE INDEX IF NOT EXISTS social_posts_status_zeit_idx ON public.social_posts (status, geplant_fuer);
CREATE INDEX IF NOT EXISTS social_posts_tag_idx ON public.social_posts (tag);


-- ── 3. Bild-Hosts (Plan S8/S9: Standard erlaubt, Sperre bei Widerspruch) ─────────────────────────────
-- Feste Sperrliste (Plan E6, S8, S9): muss mit web/lib/social/bildquellen.ts übereinstimmen.
CREATE OR REPLACE FUNCTION public.social_host_fest_gesperrt(p_host TEXT)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
    SELECT lower(coalesce(p_host, '')) ~ '(rausgegangen|ticketmaster|googleusercontent|gstatic|ggpht|reservix|prinz\.de|allevents|eventbrite|meetup|eventfinder|meinestadt|facebook|fbcdn|instagram)'
        OR lower(coalesce(p_host, '')) ~ '(^|\.)ra\.co$';
$$;

CREATE TABLE IF NOT EXISTS public.bild_hosts (
    host          TEXT PRIMARY KEY CHECK (host = lower(host) AND host ~ '^[a-z0-9.-]+$'),
    nennung       TEXT CHECK (nennung IS NULL OR char_length(nennung) BETWEEN 1 AND 80),
    gesperrt      BOOLEAN NOT NULL DEFAULT FALSE,
    grund         TEXT CHECK (grund IS NULL OR char_length(grund) <= 300),
    nachweis      TEXT CHECK (nachweis IS NULL OR char_length(nachweis) <= 300),
    ort_id        UUID,
    geaendert_von UUID,
    geaendert_am  TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Hosts der festen Sperrliste lassen sich nicht freigeben
    CONSTRAINT bild_hosts_fest_gesperrt CHECK (gesperrt OR NOT public.social_host_fest_gesperrt(host))
);


-- ── 4. Bildprüfung (Plan S5: Größe ≥ 800 × 800, Zwischenspeicher für Abruf und Maße) ──────────────────
CREATE TABLE IF NOT EXISTS public.social_bildpruefung (
    bild_url     TEXT PRIMARY KEY CHECK (char_length(bild_url) <= 2000),
    breite       INTEGER,
    hoehe        INTEGER,
    abrufbar     BOOLEAN NOT NULL,
    geprueft_am  TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- ── 5. Zugriff ───────────────────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
    t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY['social_einstellungen', 'social_posts', 'bild_hosts', 'social_bildpruefung'] LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC, anon, authenticated', t);
        EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    END LOOP;
    -- Admins lesen (nicht social_bildpruefung)
    FOREACH t IN ARRAY ARRAY['social_einstellungen', 'social_posts', 'bild_hosts'] LOOP
        EXECUTE format('GRANT SELECT ON public.%I TO authenticated', t);
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_admin_lesen', t);
        EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (public.ist_admin())', t || '_admin_lesen', t);
    END LOOP;
END $$;


-- ── 6. Hilfe: Verlauf anhängen (höchstens 50 Einträge) ──────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.social_verlauf_neu(p_verlauf JSONB, p_eintrag JSONB)
RETURNS JSONB
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
    SELECT coalesce(jsonb_agg(e ORDER BY n), '[]'::jsonb)
    FROM (
        SELECT e, n FROM jsonb_array_elements(coalesce(p_verlauf, '[]'::jsonb) || jsonb_build_array(p_eintrag)) WITH ORDINALITY AS x(e, n)
        ORDER BY n DESC LIMIT 50
    ) s;
$$;


-- ── 7. Funktionen für Job und Takt (service_role) ───────────────────────────────────────────────────

-- Vorschlag anlegen oder auffrischen (Plan Abschnitt 7, Cursor 2/1): nur ein unbearbeiteter Vorschlag wird überschrieben.
-- Rückgabe: 'angelegt' | 'aufgefrischt' | 'unveraendert'
CREATE OR REPLACE FUNCTION public.social_vorschlag_setzen(p JSONB)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    neu_status TEXT := coalesce(p ->> 'status', 'vorschlag');
    eingefuegt BOOLEAN;
BEGIN
    IF neu_status NOT IN ('vorschlag', 'freigegeben') THEN RAISE EXCEPTION 'social_status_unzulaessig'; END IF;
    IF neu_status = 'freigegeben' AND (p ->> 'typ') <> 'story' THEN RAISE EXCEPTION 'social_nur_story_auto'; END IF;

    INSERT INTO public.social_posts AS sp (slot, typ, kanaele, geplant_fuer, tag, event_ids, beitrag_id, folien,
                                           caption_ig, caption_fb, pruefung, status, freigegeben_von, freigegeben_am,
                                           ki_kosten_usd, verlauf)
    VALUES (
        p ->> 'slot', p ->> 'typ',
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
        typ = EXCLUDED.typ, kanaele = EXCLUDED.kanaele, geplant_fuer = EXCLUDED.geplant_fuer,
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

-- Status mit Prüfung des alten Status setzen und Fortschritt speichern (Plan E10).
-- Nur Felder aus der Liste werden übernommen. Rückgabe: TRUE = geschrieben, FALSE = alter Status passte nicht.
CREATE OR REPLACE FUNCTION public.social_status_setzen(p_id UUID, p_alt TEXT[], p_neu TEXT, p_felder JSONB DEFAULT '{}'::jsonb, p_grund TEXT DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    f JSONB := coalesce(p_felder, '{}'::jsonb);
    treffer INTEGER;
BEGIN
    UPDATE public.social_posts SET
        status           = p_neu,
        bilder           = CASE WHEN f ? 'bilder' THEN ARRAY(SELECT jsonb_array_elements_text(f -> 'bilder')) ELSE bilder END,
        version          = CASE WHEN f ? 'version' THEN (f ->> 'version')::int ELSE version END,
        video_url        = CASE WHEN f ? 'video_url' THEN f ->> 'video_url' ELSE video_url END,
        ig_container_ids = CASE WHEN f ? 'ig_container_ids' THEN ARRAY(SELECT jsonb_array_elements_text(f -> 'ig_container_ids')) ELSE ig_container_ids END,
        ig_media_ids     = CASE WHEN f ? 'ig_media_ids' THEN ARRAY(SELECT jsonb_array_elements_text(f -> 'ig_media_ids')) ELSE ig_media_ids END,
        ig_permalink     = CASE WHEN f ? 'ig_permalink' THEN f ->> 'ig_permalink' ELSE ig_permalink END,
        fb_post_id       = CASE WHEN f ? 'fb_post_id' THEN f ->> 'fb_post_id' ELSE fb_post_id END,
        fb_video_id      = CASE WHEN f ? 'fb_video_id' THEN f ->> 'fb_video_id' ELSE fb_video_id END,
        fehler           = CASE WHEN f ? 'fehler' THEN left(f ->> 'fehler', 500) ELSE fehler END,
        versuche         = CASE WHEN f ? 'versuche' THEN (f ->> 'versuche')::int ELSE versuche END,
        container_seit   = CASE WHEN f ? 'container_seit' THEN (f ->> 'container_seit')::timestamptz ELSE container_seit END,
        gepostet_am      = CASE WHEN f ? 'gepostet_am' THEN (f ->> 'gepostet_am')::timestamptz ELSE gepostet_am END,
        verlauf          = CASE WHEN status <> p_neu OR p_grund IS NOT NULL
                                THEN public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', status, 'nach', p_neu, 'grund', p_grund))
                                ELSE verlauf END,
        geaendert_am     = now()
    WHERE id = p_id AND status = ANY (p_alt);
    GET DIAGNOSTICS treffer = ROW_COUNT;
    RETURN treffer = 1;
END;
$$;

-- Fällige Posts: GENAU die Bedingung des Beanspruchens (Plan E10)
CREATE OR REPLACE FUNCTION public.social_faellige(p_limit INTEGER DEFAULT 3)
RETURNS UUID[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT coalesce(array_agg(id ORDER BY geplant_fuer), '{}')
    FROM (SELECT id, geplant_fuer FROM public.social_posts
          WHERE status IN ('bereit', 'teilweise', 'container_wartet') AND geplant_fuer <= now()
          ORDER BY geplant_fuer LIMIT greatest(p_limit, 0)) f;
$$;

-- Beanspruchen: atomar; NULL, wenn ein anderer Takt schneller war oder der Post nicht fällig ist
CREATE OR REPLACE FUNCTION public.social_beanspruchen(p_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    ergebnis JSONB;
BEGIN
    UPDATE public.social_posts SET
        status = 'wird_gepostet', takt_am = now(), geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', status, 'nach', 'wird_gepostet'))
    WHERE id = p_id AND status IN ('bereit', 'teilweise', 'container_wartet') AND geplant_fuer <= now()
    RETURNING to_jsonb(social_posts.*) INTO ergebnis;
    RETURN ergebnis;
END;
$$;

-- Aufräumen in fester Reihenfolge (Plan Abschnitt 8, Takt Punkt 2 a–c). Rückgabe: Anzahlen.
CREATE OR REPLACE FUNCTION public.social_aufraeumen()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    a INTEGER; b INTEGER; c INTEGER; d INTEGER;
BEGIN
    -- (a) abgebrochener Aufruf
    UPDATE public.social_posts SET status = 'unklar', fehler = 'Aufruf abgebrochen (über 15 Minuten wird_gepostet)', geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', 'wird_gepostet', 'nach', 'unklar', 'grund', '15 Minuten'))
    WHERE status = 'wird_gepostet' AND takt_am < now() - interval '15 minutes';
    GET DIAGNOSTICS a = ROW_COUNT;
    -- (b) Reel-Container zu lange in Arbeit
    UPDATE public.social_posts SET status = 'fehler', fehler = 'Reel-Container nach 60 Minuten nicht fertig', geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', 'container_wartet', 'nach', 'fehler', 'grund', '60 Minuten'))
    WHERE status = 'container_wartet' AND container_seit < now() - interval '60 minutes';
    GET DIAGNOSTICS b = ROW_COUNT;
    -- (c) 6-Stunden-Frist: nie online gegangen → verfallen; teilweise → fehler
    UPDATE public.social_posts SET status = 'verfallen', geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', status, 'nach', 'verfallen', 'grund', '6 Stunden'))
    WHERE status IN ('vorschlag', 'freigegeben', 'bereit') AND geplant_fuer < now() - interval '6 hours';
    GET DIAGNOSTICS c = ROW_COUNT;
    UPDATE public.social_posts SET status = 'fehler', fehler = 'Fehlender Kanal nicht nachgeholt (6 Stunden)', geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', 'teilweise', 'nach', 'fehler', 'grund', '6 Stunden'))
    WHERE status = 'teilweise' AND geplant_fuer < now() - interval '6 hours';
    GET DIAGNOSTICS d = ROW_COUNT;
    RETURN jsonb_build_object('unklar', a, 'container_fehler', b, 'verfallen', c, 'teilweise_fehler', d);
END;
$$;


-- ── 8. Admin-Funktionen (authenticated, admin_pflicht, Protokoll mit auth.uid()) ──────────────────────

-- Reel der Woche zu einem Wochenend-Karussell zurücksetzen (Plan E7). Gibt die alte video_url zurück (zum Löschen).
CREATE OR REPLACE FUNCTION public.social_reel_zuruecksetzen(p_karussell_tag DATE, p_grund TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    alt TEXT;
BEGIN
    UPDATE public.social_posts r SET
        status = 'vorschlag', video_url = NULL, bilder = '{}', freigegeben_von = NULL, freigegeben_am = NULL,
        geaendert_am = now(),
        verlauf = public.social_verlauf_neu(r.verlauf, jsonb_build_object('am', now(), 'von', r.status, 'nach', 'vorschlag', 'grund', p_grund))
    FROM (SELECT id, video_url FROM public.social_posts WHERE slot = 'reel-wochenende' AND tag = p_karussell_tag + 1 FOR UPDATE) v
    WHERE r.id = v.id AND r.status IN ('freigegeben', 'bereit')
    RETURNING v.video_url INTO alt;
    RETURN alt;
END;
$$;

-- Freigeben (Plan E10, Abschnitt 7, Cursor 4/5): nur aus 'vorschlag' und nur, wenn niemand inzwischen bearbeitet hat.
-- Feed/Karussell/Story → 'bereit' mit vollständigem Schnappschuss; Reel → 'freigegeben' (Video baut der Job).
-- Rückgabe: {ok, status} oder {ok:false, grund}
CREATE OR REPLACE FUNCTION public.admin_social_freigeben(p_id UUID, p_version INTEGER, p_bilder TEXT[], p_erwartet TIMESTAMPTZ)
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
    VALUES ('social_freigeben', 'social_posts', p_id::text, jsonb_build_object('status', neu, 'version', p_version, 'slot', p.slot, 'tag', p.tag));
    RETURN jsonb_build_object('ok', true, 'status', neu);
END;
$$;

-- Bearbeiten (Plan E7, Cursor 2/2, 2/3, 4/5): nur aus vorschlag/freigegeben/bereit, mit erwartetem Stand.
-- Setzt auf 'vorschlag' zurück, leert den Schnappschuss; beim Wochenend-Karussell auch das Reel der Woche.
-- Rückgabe: {ok, alte_bilder[], alte_video_url} (die Route löscht diese Dateien) oder {ok:false, grund}
CREATE OR REPLACE FUNCTION public.admin_social_bearbeiten(p_id UUID, p_aenderungen JSONB, p_erwartet TIMESTAMPTZ)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    p public.social_posts;
    a JSONB := coalesce(p_aenderungen, '{}'::jsonb);
    reel_video TEXT;
BEGIN
    PERFORM public.admin_pflicht();
    SELECT * INTO p FROM public.social_posts WHERE id = p_id FOR UPDATE;
    IF p.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'grund', 'fehlt'); END IF;
    IF p.status NOT IN ('vorschlag', 'freigegeben', 'bereit') THEN RETURN jsonb_build_object('ok', false, 'grund', 'gesperrt', 'status', p.status); END IF;
    IF p.bearbeitet_am IS DISTINCT FROM p_erwartet THEN RETURN jsonb_build_object('ok', false, 'grund', 'inzwischen_geaendert'); END IF;
    IF p.slot = 'wochenende' AND EXISTS (SELECT 1 FROM public.social_posts WHERE slot = 'reel-wochenende' AND tag = p.tag + 1
                                         AND status IN ('wird_gepostet', 'container_wartet', 'teilweise', 'unklar', 'gepostet')) THEN
        RETURN jsonb_build_object('ok', false, 'grund', 'reel_gesperrt');
    END IF;

    UPDATE public.social_posts SET
        caption_ig   = CASE WHEN a ? 'caption_ig' THEN a ->> 'caption_ig' ELSE caption_ig END,
        caption_fb   = CASE WHEN a ? 'caption_fb' THEN a ->> 'caption_fb' ELSE caption_fb END,
        folien       = CASE WHEN a ? 'folien' THEN a -> 'folien' ELSE folien END,
        event_ids    = CASE WHEN a ? 'event_ids' THEN ARRAY(SELECT jsonb_array_elements_text(a -> 'event_ids'))::uuid[] ELSE event_ids END,
        geplant_fuer = CASE WHEN a ? 'geplant_fuer' THEN (a ->> 'geplant_fuer')::timestamptz ELSE geplant_fuer END,
        kanaele      = CASE WHEN a ? 'kanaele' THEN ARRAY(SELECT jsonb_array_elements_text(a -> 'kanaele')) ELSE kanaele END,
        status = 'vorschlag', bilder = '{}', video_url = NULL, freigegeben_von = NULL, freigegeben_am = NULL,
        bearbeitet_am = now(), geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', p.status, 'nach', 'vorschlag', 'grund', 'bearbeitet'))
    WHERE id = p_id;

    IF p.slot = 'wochenende' THEN
        reel_video := public.social_reel_zuruecksetzen(p.tag, 'Karussell bearbeitet');
    END IF;

    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, vorher, nachher)
    VALUES ('social_bearbeiten', 'social_posts', p_id::text, jsonb_build_object('status', p.status), a);
    RETURN jsonb_build_object('ok', true, 'alte_bilder', to_jsonb(p.bilder), 'alte_video_url', coalesce(p.video_url, reel_video),
                              'reel_video_url', reel_video);
END;
$$;

-- „Neu erzeugen“: nur für einen Vorschlag; danach darf der Job ihn auffrischen
CREATE OR REPLACE FUNCTION public.admin_social_neu_erzeugen(p_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    treffer INTEGER;
BEGIN
    PERFORM public.admin_pflicht();
    UPDATE public.social_posts SET bearbeitet_am = NULL, geaendert_am = now() WHERE id = p_id AND status = 'vorschlag';
    GET DIAGNOSTICS treffer = ROW_COUNT;
    IF treffer = 1 THEN
        INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id) VALUES ('social_neu_erzeugen', 'social_posts', p_id::text);
    END IF;
    RETURN treffer = 1;
END;
$$;

-- Verwerfen: aus vorschlag/freigegeben/bereit; beim Wochenend-Karussell auch das Reel der Woche zurücksetzen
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
    UPDATE public.social_posts SET status = 'verworfen', geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', p.status, 'nach', 'verworfen'))
    WHERE id = p_id;
    IF p.slot = 'wochenende' THEN reel_video := public.social_reel_zuruecksetzen(p.tag, 'Karussell verworfen'); END IF;
    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, vorher)
    VALUES ('social_verwerfen', 'social_posts', p_id::text, jsonb_build_object('status', p.status));
    RETURN jsonb_build_object('ok', true, 'alte_bilder', to_jsonb(p.bilder), 'alte_video_url', p.video_url, 'reel_video_url', reel_video);
END;
$$;

-- „Jetzt posten“ (Plan E10, Cursor 3/5): nur bei 'bereit', nur Postzeit auf jetzt; Meta ruft der Takt
CREATE OR REPLACE FUNCTION public.admin_social_jetzt(p_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    treffer INTEGER;
BEGIN
    PERFORM public.admin_pflicht();
    UPDATE public.social_posts SET geplant_fuer = now(), geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', 'bereit', 'nach', 'bereit', 'grund', 'jetzt posten'))
    WHERE id = p_id AND status = 'bereit';
    GET DIAGNOSTICS treffer = ROW_COUNT;
    IF treffer = 1 THEN
        INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id) VALUES ('social_jetzt', 'social_posts', p_id::text);
    END IF;
    RETURN treffer = 1;
END;
$$;

-- Bei 'unklar': „ist online“ (→ gepostet) oder „erneut posten“ (→ teilweise, nur fehlende Kanäle/Folien)
CREATE OR REPLACE FUNCTION public.admin_social_unklar_klaeren(p_id UUID, p_ist_online BOOLEAN, p_permalink TEXT DEFAULT NULL)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    treffer INTEGER;
    neu TEXT := CASE WHEN p_ist_online THEN 'gepostet' ELSE 'teilweise' END;
BEGIN
    PERFORM public.admin_pflicht();
    UPDATE public.social_posts SET
        status = neu,
        gepostet_am = CASE WHEN p_ist_online THEN coalesce(gepostet_am, now()) ELSE gepostet_am END,
        ig_permalink = CASE WHEN p_ist_online AND p_permalink IS NOT NULL THEN left(p_permalink, 500) ELSE ig_permalink END,
        takt_am = NULL, geaendert_am = now(),
        verlauf = public.social_verlauf_neu(verlauf, jsonb_build_object('am', now(), 'von', 'unklar', 'nach', neu, 'grund',
                  CASE WHEN p_ist_online THEN 'ist online (Admin)' ELSE 'erneut posten (Admin)' END))
    WHERE id = p_id AND status = 'unklar';
    GET DIAGNOSTICS treffer = ROW_COUNT;
    IF treffer = 1 THEN
        INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, nachher)
        VALUES ('social_unklar_klaeren', 'social_posts', p_id::text, jsonb_build_object('status', neu));
    END IF;
    RETURN treffer = 1;
END;
$$;

-- Schalter und Wochenplan (Plan E12)
CREATE OR REPLACE FUNCTION public.admin_social_einstellungen(p JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    vorher JSONB;
    nachher JSONB;
BEGIN
    PERFORM public.admin_pflicht();
    SELECT to_jsonb(e) INTO vorher FROM public.social_einstellungen e WHERE id = 1;
    UPDATE public.social_einstellungen SET
        modus      = CASE WHEN p ? 'modus' THEN p ->> 'modus' ELSE modus END,
        story_auto = CASE WHEN p ? 'story_auto' THEN (p ->> 'story_auto')::boolean ELSE story_auto END,
        facebook   = CASE WHEN p ? 'facebook' THEN (p ->> 'facebook')::boolean ELSE facebook END,
        wochenplan = CASE WHEN p ? 'wochenplan' AND jsonb_typeof(p -> 'wochenplan') = 'array' THEN p -> 'wochenplan' ELSE wochenplan END,
        geaendert_von = auth.uid(), geaendert_am = now()
    WHERE id = 1
    RETURNING to_jsonb(social_einstellungen.*) INTO nachher;
    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, vorher, nachher)
    VALUES ('social_einstellungen', 'social_einstellungen', '1', vorher, nachher);
    RETURN nachher;
END;
$$;

-- Bild-Host pflegen (Plan S8): Nennung, sperren, entsperren. Feste Sperrliste lässt sich nicht freigeben (CHECK).
CREATE OR REPLACE FUNCTION public.admin_social_bild_host_setzen(p_host TEXT, p_nennung TEXT, p_gesperrt BOOLEAN, p_grund TEXT DEFAULT NULL, p_nachweis TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    h TEXT := lower(trim(p_host));
    nachher JSONB;
BEGIN
    PERFORM public.admin_pflicht();
    IF NOT coalesce(p_gesperrt, false) AND public.social_host_fest_gesperrt(h) THEN
        RAISE EXCEPTION 'social_host_fest_gesperrt';
    END IF;
    INSERT INTO public.bild_hosts (host, nennung, gesperrt, grund, nachweis, geaendert_von, geaendert_am)
    VALUES (h, nullif(trim(p_nennung), ''), coalesce(p_gesperrt, false), nullif(trim(p_grund), ''), nullif(trim(p_nachweis), ''), auth.uid(), now())
    ON CONFLICT (host) DO UPDATE SET nennung = EXCLUDED.nennung, gesperrt = EXCLUDED.gesperrt, grund = EXCLUDED.grund,
        nachweis = EXCLUDED.nachweis, geaendert_von = EXCLUDED.geaendert_von, geaendert_am = now()
    RETURNING to_jsonb(bild_hosts.*) INTO nachher;
    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, nachher) VALUES ('social_bild_host', 'bild_hosts', h, nachher);
    RETURN nachher;
END;
$$;


-- ── 9. Rechte der Funktionen ─────────────────────────────────────────────────────────────────────────
DO $$
DECLARE
    f TEXT;
BEGIN
    -- nur service_role (Job, Takt, interne Hilfen)
    FOREACH f IN ARRAY ARRAY[
        'social_vorschlag_setzen(jsonb)',
        'social_status_setzen(uuid, text[], text, jsonb, text)',
        'social_faellige(integer)',
        'social_beanspruchen(uuid)',
        'social_aufraeumen()',
        'social_reel_zuruecksetzen(date, text)',
        'social_verlauf_neu(jsonb, jsonb)'
    ] LOOP
        EXECUTE format('ALTER FUNCTION public.%s OWNER TO postgres', f);
        EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', f);
    END LOOP;
    -- Admin (authenticated mit admin_pflicht)
    FOREACH f IN ARRAY ARRAY[
        'admin_social_freigeben(uuid, integer, text[], timestamptz)',
        'admin_social_bearbeiten(uuid, jsonb, timestamptz)',
        'admin_social_neu_erzeugen(uuid)',
        'admin_social_verwerfen(uuid)',
        'admin_social_jetzt(uuid)',
        'admin_social_unklar_klaeren(uuid, boolean, text)',
        'admin_social_einstellungen(jsonb)',
        'admin_social_bild_host_setzen(text, text, boolean, text, text)'
    ] LOOP
        EXECUTE format('ALTER FUNCTION public.%s OWNER TO postgres', f);
        EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
    -- CHECK-Hilfe: muss für alle aufrufbar sein, die in bild_hosts schreiben (service_role, Funktionen als postgres)
    EXECUTE 'ALTER FUNCTION public.social_host_fest_gesperrt(text) OWNER TO postgres';
END $$;


-- ── 10. Speicher: Bucket „social“ (öffentlich lesbar, Schreiben nur service_role) ─────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('social', 'social', TRUE, 104857600, ARRAY['image/jpeg', 'video/mp4'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

COMMIT;


-- ── 11. Selbsttest (läuft in einem eigenen Block; hinterlässt keine Daten) ────────────────────────────
DO $$
DECLARE
    pid UUID;
    r TEXT;
    ok BOOLEAN;
    j JSONB;
BEGIN
    DELETE FROM public.social_posts WHERE tag = DATE '1999-01-07';
    -- Anlegen, Auffrischen, Schutz bearbeiteter/freigegebener Posts
    r := public.social_vorschlag_setzen('{"slot":"wochenende","typ":"karussell","geplant_fuer":"1999-01-07T16:00:00Z","tag":"1999-01-07","folien":[{},{}]}');
    IF r <> 'angelegt' THEN RAISE EXCEPTION 'Selbsttest 1: %', r; END IF;
    r := public.social_vorschlag_setzen('{"slot":"wochenende","typ":"karussell","geplant_fuer":"1999-01-07T16:00:00Z","tag":"1999-01-07","folien":[{},{},{}]}');
    IF r <> 'aufgefrischt' THEN RAISE EXCEPTION 'Selbsttest 2: %', r; END IF;
    SELECT id INTO pid FROM public.social_posts WHERE slot = 'wochenende' AND tag = DATE '1999-01-07';
    UPDATE public.social_posts SET bearbeitet_am = now() WHERE id = pid;
    r := public.social_vorschlag_setzen('{"slot":"wochenende","typ":"karussell","geplant_fuer":"1999-01-07T16:00:00Z","tag":"1999-01-07"}');
    IF r <> 'unveraendert' THEN RAISE EXCEPTION 'Selbsttest 3: %', r; END IF;
    -- Status nur mit passendem alten Status
    ok := public.social_status_setzen(pid, ARRAY['bereit'], 'wird_gepostet');
    IF ok THEN RAISE EXCEPTION 'Selbsttest 4: falscher alter Status wurde akzeptiert'; END IF;
    ok := public.social_status_setzen(pid, ARRAY['vorschlag'], 'bereit', '{"bilder":["a","b","c"],"version":1}');
    IF NOT ok THEN RAISE EXCEPTION 'Selbsttest 5'; END IF;
    -- Beanspruchen: genau einmal
    j := public.social_beanspruchen(pid);
    IF j IS NULL OR j ->> 'status' <> 'wird_gepostet' THEN RAISE EXCEPTION 'Selbsttest 6'; END IF;
    j := public.social_beanspruchen(pid);
    IF j IS NOT NULL THEN RAISE EXCEPTION 'Selbsttest 7: zweiter Anspruch erfolgreich'; END IF;
    IF pid = ANY (public.social_faellige(10)) THEN RAISE EXCEPTION 'Selbsttest 8: wird_gepostet als fällig'; END IF;
    -- Aufräumen: alter Anspruch → unklar
    UPDATE public.social_posts SET takt_am = now() - interval '20 minutes' WHERE id = pid;
    PERFORM public.social_aufraeumen();
    IF (SELECT status FROM public.social_posts WHERE id = pid) <> 'unklar' THEN RAISE EXCEPTION 'Selbsttest 9'; END IF;
    -- Feste Sperrliste
    IF NOT public.social_host_fest_gesperrt('imageflow.rausgegangen.de') OR NOT public.social_host_fest_gesperrt('images.ra.co')
       OR public.social_host_fest_gesperrt('www.eventim.de') OR public.social_host_fest_gesperrt('mein.toubiz.de')
       OR public.social_host_fest_gesperrt('www.tonhalle.de') THEN
        RAISE EXCEPTION 'Selbsttest 10: Sperrliste';
    END IF;
    BEGIN
        INSERT INTO public.bild_hosts (host, gesperrt) VALUES ('imageflow.rausgegangen.de', false);
        RAISE EXCEPTION 'Selbsttest 11: Rausgegangen ließ sich freigeben';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    -- Verlauf begrenzt
    IF jsonb_array_length(public.social_verlauf_neu((SELECT jsonb_agg(i) FROM generate_series(1, 60) i), '0')) <> 50 THEN
        RAISE EXCEPTION 'Selbsttest 12: Verlauf';
    END IF;
    DELETE FROM public.social_posts WHERE tag = DATE '1999-01-07';
END $$;


-- ── 12. Kontrolle (erwartet: alle Zeilen „ok“) ────────────────────────────────────────────────────────
SELECT 'Selbsttest' AS pruefung, 'ok' AS ergebnis
UNION ALL
SELECT 'RLS ' || c.relname, CASE WHEN c.relrowsecurity THEN 'ok' ELSE 'FEHLT' END
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname IN ('social_einstellungen', 'social_posts', 'bild_hosts', 'social_bildpruefung')
UNION ALL
SELECT 'anon ohne Zugriff ' || t, CASE WHEN NOT has_table_privilege('anon', 'public.' || t, 'SELECT') THEN 'ok' ELSE 'FEHLER' END
FROM unnest(ARRAY['social_einstellungen', 'social_posts', 'bild_hosts', 'social_bildpruefung']) t
UNION ALL
SELECT 'Funktion ' || p.proname,
       CASE WHEN p.prosecdef OR p.proname IN ('social_host_fest_gesperrt', 'social_verlauf_neu') THEN
           CASE WHEN NOT has_function_privilege('anon', p.oid, 'EXECUTE')
                     AND (p.proname LIKE 'admin_social_%') = has_function_privilege('authenticated', p.oid, 'EXECUTE')
                THEN 'ok' ELSE 'RECHTE FALSCH' END
       ELSE 'nicht definer' END
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND (p.proname LIKE 'social_%' OR p.proname LIKE 'admin_social_%') AND p.proname <> 'social_host_fest_gesperrt'
UNION ALL
SELECT 'Bucket social', CASE WHEN public AND 'image/jpeg' = ANY (allowed_mime_types) AND 'video/mp4' = ANY (allowed_mime_types) THEN 'ok' ELSE 'FEHLER' END
FROM storage.buckets WHERE id = 'social'
UNION ALL
SELECT 'Einstellungen: modus', CASE WHEN modus = 'aus' OR modus IN ('vorschau', 'an') THEN 'ok (' || modus || ')' ELSE 'FEHLER' END
FROM public.social_einstellungen WHERE id = 1;
