-- magazin_aufmacher_admin_2026-12-07.sql – DiesDasDüsseldorf
-- Plan docs/plan-magazin-aufmacher-2026-12-02.md, Schritt 4 (Admin-Kasten „Aufmacher“).
--
-- Im Supabase-SQL-Editor ausführen, VOR dem Deploy von Schritt 4. Wiederholbar.
-- Voraussetzung: magazin_2026-11-19.sql, admin_magazin_2026-11-23.sql, magazin_aufmacher_2026-12-07.sql.
--
-- 1 Trigger magazin_status_pruefen: Bei veröffentlichten Beiträgen darf die Pipeline (service_role) zusätzlich die
--   Spalte aufmacher schreiben (neue Varianten, z. B. „Neues Bild erzeugen“ oder Bestand nachziehen). hero_bild,
--   hero_alt, hero_nachweis, hero_ki und alles andere bleiben für Maschinen gesperrt. Sonst unverändert.
-- 2 admin_magazin_aufmacher_waehlen(id, variante): Variante als Aufmacher setzen (hero_* aus der Variante, Protokoll).
--   Auch bei veröffentlichten Beiträgen (die Seite zeigt sofort das neue Bild; die Adresse ist neu, kein Cache-Problem).
-- 3 admin_magazin_aufmacher_variante(id, variante, waehlen): Variante eintragen (Upload „eigenes Bild“ oder
--   „Schrift selbst setzen“), mit strenger Prüfung von id, pfad, datei und Feldern. Datei-Upload macht die Admin-API
--   mit dem Service-Schlüssel; der Admin-Token bekommt keine Bucket- oder Tabellenrechte.
-- Beide Funktionen wie die übrigen Admin-Funktionen: SECURITY DEFINER, Eigentümer postgres, zuerst admin_pflicht(),
-- fester search_path, EXECUTE nur für authenticated, Eintrag in admin_protokoll.

BEGIN;

-- ── 1. Trigger (Fassung aus magazin_2026-11-19.sql, nur die Sperre für veröffentlichte Beiträge erweitert) ──
CREATE OR REPLACE FUNCTION public.magazin_status_pruefen()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    maschine BOOLEAN := current_user IN ('service_role', 'anon', 'authenticated');
BEGIN
    -- Kennzeichen „Symbolbild (KI-generiert)“: alle Bilder aus /fallback/ sind KI-generiert (Plan 1.2, E7)
    IF NEW.hero_bild LIKE '/fallback/%' THEN
        NEW.hero_ki := TRUE;
    END IF;

    -- Veröffentlichen nur durch den Auftraggeber, nur aus in_pruefung, nur mit Pflichtfeldern und grüner Prüfung
    IF NEW.status = 'veroeffentlicht' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'veroeffentlicht') THEN
        IF maschine THEN
            RAISE EXCEPTION 'magazin_veroeffentlichen_nur_redaktion'
                USING HINT = 'Veröffentlichen kann nur der Auftraggeber im Supabase-Table-Editor (Plan T5).';
        END IF;
        IF TG_OP = 'INSERT' OR OLD.status <> 'in_pruefung' THEN
            RAISE EXCEPTION 'magazin_veroeffentlichen_nur_aus_pruefung'
                USING HINT = 'Ein Beitrag wird nur aus dem Status in_pruefung veröffentlicht.';
        END IF;
        IF NEW.veroeffentlicht_am IS NULL OR coalesce(NEW.freigegeben_von, '') = ''
           OR NEW.hero_bild IS NULL OR coalesce(NEW.hero_alt, '') = '' OR coalesce(NEW.hero_nachweis, '') = ''
           OR NEW.teaser IS NULL THEN
            RAISE EXCEPTION 'magazin_pflichtfelder_fehlen'
                USING HINT = 'Vor dem Veröffentlichen setzen: veroeffentlicht_am, freigegeben_von, hero_bild, hero_alt, hero_nachweis, teaser.';
        END IF;
        IF coalesce(NEW.pruefung ->> 'ergebnis', '') <> 'gruen' THEN
            RAISE EXCEPTION 'magazin_pruefung_nicht_gruen'
                USING HINT = 'Die automatische Prüfung (Spalte pruefung) muss ergebnis = gruen haben.';
        END IF;
        NEW.freigegeben_am := now();
        NEW.vorschau_hash := NULL;
    END IF;

    -- Veröffentlichte Beiträge: Pipeline und Website dürfen nur pruefung, gemeldet_am und aufmacher (neue Bildvarianten,
    -- Plan Magazin-Aufmacher Schritt 4/5) ändern – das Aufmacherbild selbst (hero_*) wählt nur der Admin
    IF TG_OP = 'UPDATE' AND OLD.status = 'veroeffentlicht' AND maschine
       AND (to_jsonb(NEW) - 'pruefung' - 'gemeldet_am' - 'aufmacher') IS DISTINCT FROM (to_jsonb(OLD) - 'pruefung' - 'gemeldet_am' - 'aufmacher') THEN
        RAISE EXCEPTION 'magazin_veroeffentlicht_gesperrt'
            USING HINT = 'Veröffentlichte Beiträge ändert nur der Auftraggeber; die Pipeline darf nur pruefung, gemeldet_am und aufmacher schreiben.';
    END IF;

    -- Slug-Historie: geänderter Slug eines veröffentlichten Beitrags → alter Slug in alte_slugs (308 im Proxy)
    IF TG_OP = 'UPDATE' AND OLD.status = 'veroeffentlicht' AND NEW.slug <> OLD.slug THEN
        IF NOT (OLD.slug = ANY (NEW.alte_slugs)) THEN
            NEW.alte_slugs := array_append(NEW.alte_slugs, OLD.slug);
        END IF;
    END IF;
    -- Zurück auf einen früheren Slug: aus der Historie nehmen
    NEW.alte_slugs := array_remove(NEW.alte_slugs, NEW.slug);

    -- Eindeutigkeit über Slugs und alte Slugs hinweg (sonst wäre die 308 im Proxy mehrdeutig)
    IF EXISTS (SELECT 1 FROM public.magazin_beitraege b
               WHERE b.id <> NEW.id AND (NEW.slug = ANY (b.alte_slugs) OR b.slug = ANY (NEW.alte_slugs)
                                         OR b.alte_slugs && NEW.alte_slugs)) THEN
        RAISE EXCEPTION 'magazin_slug_belegt'
            USING HINT = 'Slug oder alter Slug ist bei einem anderen Beitrag schon vergeben.';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.magazin_status_pruefen() FROM PUBLIC, anon, authenticated;


-- ── 2. Variante als Aufmacher wählen ────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.admin_magazin_aufmacher_waehlen(p_id UUID, p_variante TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    b public.magazin_beitraege%ROWTYPE;
    v JSONB;
    pfad TEXT;
    alt TEXT;
    nachweis TEXT;
    ki BOOLEAN;
BEGIN
    PERFORM public.admin_pflicht();
    SELECT * INTO b FROM public.magazin_beitraege WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'admin_magazin_fehlt'; END IF;
    IF b.status = 'zurueckgezogen' THEN RAISE EXCEPTION 'admin_magazin_zurueckgezogen'; END IF;
    SELECT x INTO v FROM jsonb_array_elements(coalesce(b.aufmacher -> 'varianten', '[]'::jsonb)) x
    WHERE x ->> 'id' = p_variante LIMIT 1;
    IF v IS NULL THEN RAISE EXCEPTION 'admin_aufmacher_variante_fehlt'; END IF;
    pfad := v ->> 'pfad';
    IF pfad IS NULL OR pfad !~ ('^/magazin-bilder/' || p_id::text || '/[a-z0-9-]+\.webp$') THEN
        RAISE EXCEPTION 'admin_aufmacher_pfad_ungueltig';
    END IF;
    alt := left(coalesce(nullif(btrim(v ->> 'alt'), ''), b.titel), 200);
    -- Eigene Fotos und KI-Bilder: „dies.das.düsseldorf“ (Website zeigt keinen Nachweis); fremde Fotos: Nachweis Pflicht
    nachweis := CASE WHEN v ->> 'art' = 'foto' AND coalesce(btrim(v ->> 'nachweis'), '') <> '' THEN btrim(v ->> 'nachweis')
                     ELSE 'dies.das.düsseldorf' END;
    -- E6: Kennzeichnung nur bei fotorealistischen KI-Bildern
    ki := v ->> 'art' = 'ki' AND coalesce((v ->> 'fotorealistisch')::boolean, false);
    UPDATE public.magazin_beitraege
    SET hero_bild = pfad, hero_alt = alt, hero_nachweis = nachweis, hero_ki = ki,
        aufmacher = jsonb_set(coalesce(aufmacher, '{}'::jsonb), '{gewaehlt}', to_jsonb(p_variante))
    WHERE id = p_id;
    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, vorher, nachher)
    VALUES ('magazin_aufmacher_waehlen', 'magazin_beitraege', p_id::text,
            jsonb_build_object('hero_bild', b.hero_bild, 'gewaehlt', b.aufmacher -> 'gewaehlt'),
            jsonb_build_object('hero_bild', pfad, 'gewaehlt', p_variante, 'hero_ki', ki));
    RETURN jsonb_build_object('ok', true, 'hero_bild', pfad, 'hero_ki', ki, 'slug', b.slug, 'status', b.status);
END;
$$;


-- ── 3. Variante eintragen (Upload, Schrift selbst setzen) ───────────────────
CREATE OR REPLACE FUNCTION public.admin_magazin_aufmacher_variante(p_id UUID, p_variante JSONB, p_waehlen BOOLEAN DEFAULT FALSE)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    b public.magazin_beitraege%ROWTYPE;
    vid TEXT := p_variante ->> 'id';
    erlaubt TEXT[] := ARRAY['id', 'art', 'pfad', 'datei', 'alt', 'nachweis', 'text_im_bild', 'bildzeile', 'unterzeile',
                            'stil', 'quelle', 'fotorealistisch', 'kosten_usd', 'erstellt_am'];
    schluessel TEXT;
    neu JSONB;
BEGIN
    PERFORM public.admin_pflicht();
    SELECT * INTO b FROM public.magazin_beitraege WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'admin_magazin_fehlt'; END IF;
    IF b.status = 'zurueckgezogen' THEN RAISE EXCEPTION 'admin_magazin_zurueckgezogen'; END IF;
    IF jsonb_typeof(p_variante) <> 'object' THEN RAISE EXCEPTION 'admin_aufmacher_eingabe_ungueltig'; END IF;
    FOR schluessel IN SELECT jsonb_object_keys(p_variante) LOOP
        IF NOT (schluessel = ANY (erlaubt)) THEN RAISE EXCEPTION 'admin_aufmacher_feld_nicht_erlaubt: %', schluessel; END IF;
    END LOOP;
    IF vid IS NULL OR vid !~ '^(ki|foto)-[0-9]{14}-[0-9a-f]{4}$'
       OR p_variante ->> 'art' NOT IN ('ki', 'foto')
       OR split_part(vid, '-', 1) <> p_variante ->> 'art'
       OR p_variante ->> 'pfad' IS DISTINCT FROM ('/magazin-bilder/' || p_id::text || '/' || vid || '.webp')
       OR (p_variante ? 'datei' AND p_variante ->> 'datei' !~ ('^' || p_id::text || '/[a-z0-9-]+\.webp$'))
       OR char_length(coalesce(p_variante ->> 'alt', '')) > 200
       OR char_length(coalesce(p_variante ->> 'nachweis', '')) > 200
       OR char_length(coalesce(p_variante ->> 'bildzeile', '')) > 40
       OR char_length(coalesce(p_variante ->> 'unterzeile', '')) > 48
       OR (p_variante ? 'text_im_bild' AND jsonb_typeof(p_variante -> 'text_im_bild') <> 'boolean') THEN
        RAISE EXCEPTION 'admin_aufmacher_eingabe_ungueltig';
    END IF;
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(coalesce(b.aufmacher -> 'varianten', '[]'::jsonb)) x WHERE x ->> 'id' = vid) THEN
        RAISE EXCEPTION 'admin_aufmacher_variante_doppelt';
    END IF;
    IF jsonb_array_length(coalesce(b.aufmacher -> 'varianten', '[]'::jsonb)) >= 40 THEN
        RAISE EXCEPTION 'admin_aufmacher_zu_viele_varianten';
    END IF;
    neu := p_variante || jsonb_build_object('erstellt_am', now(), 'durch', 'admin');
    UPDATE public.magazin_beitraege
    SET aufmacher = jsonb_set(coalesce(aufmacher, '{}'::jsonb), '{varianten}',
                              coalesce(aufmacher -> 'varianten', '[]'::jsonb) || jsonb_build_array(neu))
    WHERE id = p_id;
    INSERT INTO public.admin_protokoll (aktion, tabelle, ziel_id, vorher, nachher)
    VALUES ('magazin_aufmacher_variante', 'magazin_beitraege', p_id::text, NULL,
            jsonb_build_object('id', vid, 'art', p_variante ->> 'art', 'datei', p_variante ->> 'datei'));
    IF p_waehlen THEN
        RETURN public.admin_magazin_aufmacher_waehlen(p_id, vid);
    END IF;
    RETURN jsonb_build_object('ok', true, 'id', vid);
END;
$$;

DO $$
DECLARE
    f TEXT;
BEGIN
    FOREACH f IN ARRAY ARRAY['admin_magazin_aufmacher_waehlen(uuid, text)', 'admin_magazin_aufmacher_variante(uuid, jsonb, boolean)'] LOOP
        EXECUTE format('ALTER FUNCTION public.%s OWNER TO postgres', f);
        EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%s FROM PUBLIC, anon', f);
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
    END LOOP;
END $$;

COMMIT;


-- ── 4. Kontrolle (erwartet: alle Zeilen „ok“) ────────────────────────────────
SELECT 'Trigger erlaubt aufmacher, sperrt hero_*' AS pruefung,
       CASE WHEN pg_get_functiondef('public.magazin_status_pruefen()'::regprocedure) LIKE '%- ''aufmacher'') IS DISTINCT FROM%'
                 AND pg_get_functiondef('public.magazin_status_pruefen()'::regprocedure) LIKE '%magazin_veroeffentlicht_gesperrt%'
            THEN 'ok' ELSE 'FEHLER' END AS ergebnis
UNION ALL
SELECT 'Funktion ' || p.proname,
       CASE WHEN p.prosecdef AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
                 AND has_function_privilege('authenticated', p.oid, 'EXECUTE')
                 AND pg_get_userbyid(p.proowner) = 'postgres'
            THEN 'ok' ELSE 'RECHTE FALSCH' END
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname IN ('admin_magazin_aufmacher_waehlen', 'admin_magazin_aufmacher_variante')
UNION ALL
SELECT 'Variante-Muster', CASE WHEN 'ki-20261207154728-49b5' ~ '^(ki|foto)-[0-9]{14}-[0-9a-f]{4}$'
                                 AND 'ki-1' !~ '^(ki|foto)-[0-9]{14}-[0-9a-f]{4}$' THEN 'ok' ELSE 'FEHLER' END;
