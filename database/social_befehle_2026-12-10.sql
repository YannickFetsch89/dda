-- social_befehle_2026-12-10.sql – DiesDasDüsseldorf
-- Plan docs/plan-social-folienkorrektur-2026-12-10.md, Stufe B (3.3, Schritt 5): Protokoll und Monatsdeckel des
-- KI-Befehlsfelds im Social-Admin.
--
-- Im Supabase-SQL-Editor des Projekts dqckcszxoyaxiwwcgxxk ausführen (NICHT Ein.Blick). Wiederholbar.
-- Unkritisch: legt nur eine neue Tabelle an, bestehende Tabellen bleiben unberührt.
--
-- 1. Tabelle social_befehle (je Befehl eine Zeile: Befehl, Operationen, Modell, Token, Kosten)
-- 2. Zugriff: schreiben nur service_role (Website-Route), lesen auch Admins
-- 2a. Funktion social_befehl_beginnen: Monatsdeckel atomar (Cursor-Prüfung 2) – prüft unter Sperre die Monatssumme
--     und legt die Zeile mit dem Höchstbetrag als Vorbehalt an; die Route trägt danach die echten Kosten ein
-- 3. Selbsttest (wird zurückgerollt)
-- 4. Kontrolle (erwartet: alle Zeilen „ok“)

BEGIN;

-- ── 1. Tabelle ───────────────────────────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.social_befehle (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    zeitpunkt   TIMESTAMPTZ NOT NULL DEFAULT now(),
    post_id     UUID REFERENCES public.social_posts(id) ON DELETE SET NULL,
    nutzer_id   UUID,
    befehl      TEXT NOT NULL CHECK (char_length(befehl) BETWEEN 1 AND 300),
    operationen JSONB NOT NULL DEFAULT '[]'::jsonb,
    verworfen   JSONB NOT NULL DEFAULT '[]'::jsonb,
    erklaerung  TEXT CHECK (erklaerung IS NULL OR char_length(erklaerung) <= 2000),
    modell      TEXT,
    tokens_ein  INTEGER CHECK (tokens_ein IS NULL OR tokens_ein >= 0),
    tokens_aus  INTEGER CHECK (tokens_aus IS NULL OR tokens_aus >= 0),
    kosten_usd  NUMERIC(8, 4) NOT NULL DEFAULT 0 CHECK (kosten_usd >= 0),
    fehler      TEXT CHECK (fehler IS NULL OR char_length(fehler) <= 2000)
);

CREATE INDEX IF NOT EXISTS social_befehle_zeitpunkt ON public.social_befehle (zeitpunkt);


-- ── 2. Zugriff ───────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.social_befehle ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.social_befehle FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.social_befehle TO service_role;
GRANT SELECT ON public.social_befehle TO authenticated;
DROP POLICY IF EXISTS social_befehle_admin_lesen ON public.social_befehle;
CREATE POLICY social_befehle_admin_lesen ON public.social_befehle FOR SELECT TO authenticated USING (public.ist_admin());


-- ── 2a. Monatsdeckel atomar ──────────────────────────────────────────────────────────────────────────
-- Gibt die id der neuen Zeile zurück oder NULL, wenn Summe des Monats (UTC) + Vorbehalt den Deckel überschreiten würde.
-- Die Transaktionssperre reiht parallele Befehle hintereinander, sodass keine zwei zugleich unter den Deckel rutschen.
CREATE OR REPLACE FUNCTION public.social_befehl_beginnen(
    p_post_id UUID, p_nutzer_id UUID, p_befehl TEXT, p_vorbehalt NUMERIC, p_deckel NUMERIC
) RETURNS UUID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    v_summe NUMERIC;
    v_id    UUID;
BEGIN
    IF p_vorbehalt IS NULL OR p_vorbehalt < 0 OR p_deckel IS NULL OR p_deckel <= 0 THEN
        RAISE EXCEPTION 'social_befehl_beginnen: Vorbehalt und Deckel müssen positiv sein';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('social_befehle_monatsdeckel'));
    SELECT coalesce(sum(kosten_usd), 0) INTO v_summe
      FROM public.social_befehle
     WHERE zeitpunkt >= (date_trunc('month', now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC');
    IF v_summe + p_vorbehalt > p_deckel THEN
        RETURN NULL;
    END IF;
    INSERT INTO public.social_befehle (post_id, nutzer_id, befehl, kosten_usd)
    VALUES (p_post_id, p_nutzer_id, p_befehl, p_vorbehalt)
    RETURNING id INTO v_id;
    RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION public.social_befehl_beginnen(UUID, UUID, TEXT, NUMERIC, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.social_befehl_beginnen(UUID, UUID, TEXT, NUMERIC, NUMERIC) TO service_role;

COMMIT;


-- ── 3. Selbsttest (zurückgerollt) ─────────────────────────────────────────────────────────────────────
BEGIN;
DO $$
BEGIN
    INSERT INTO public.social_befehle (befehl, kosten_usd) VALUES ('Selbsttest', 0.0123);
    IF (SELECT count(*) FROM public.social_befehle WHERE befehl = 'Selbsttest') <> 1 THEN
        RAISE EXCEPTION 'Selbsttest social_befehle: Zeile fehlt';
    END IF;
    BEGIN
        INSERT INTO public.social_befehle (befehl) VALUES (repeat('x', 301));
        RAISE EXCEPTION 'Selbsttest social_befehle: zu langer Befehl angenommen';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    -- Deckel: mit riesigem Deckel gibt es eine Zeile, mit einem Deckel unter der Monatssumme keine
    IF public.social_befehl_beginnen(NULL, NULL, 'Selbsttest Deckel', 0.05, 1000000) IS NULL THEN
        RAISE EXCEPTION 'Selbsttest social_befehle: Vorbehalt unter dem Deckel abgelehnt';
    END IF;
    IF public.social_befehl_beginnen(NULL, NULL, 'Selbsttest Deckel', 0.05, 0.01) IS NOT NULL THEN
        RAISE EXCEPTION 'Selbsttest social_befehle: Deckel überschritten und trotzdem angenommen';
    END IF;
END $$;
ROLLBACK;


-- ── 4. Kontrolle (erwartet: alle Zeilen „ok“) ────────────────────────────────────────────────────────
SELECT 'Tabelle social_befehle' AS pruefung,
       CASE WHEN to_regclass('public.social_befehle') IS NOT NULL THEN 'ok' ELSE 'FEHLT' END AS ergebnis
UNION ALL
SELECT 'RLS an',
       CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.social_befehle'::regclass) THEN 'ok' ELSE 'RLS AUS' END
UNION ALL
SELECT 'anon ohne Zugriff, authenticated nur lesen',
       CASE WHEN NOT has_table_privilege('anon', 'public.social_befehle', 'SELECT')
             AND has_table_privilege('authenticated', 'public.social_befehle', 'SELECT')
             AND NOT has_table_privilege('authenticated', 'public.social_befehle', 'INSERT')
            THEN 'ok' ELSE 'RECHTE FALSCH' END
UNION ALL
SELECT 'Funktion social_befehl_beginnen nur für service_role',
       CASE WHEN to_regprocedure('public.social_befehl_beginnen(uuid,uuid,text,numeric,numeric)') IS NOT NULL
             AND has_function_privilege('service_role', 'public.social_befehl_beginnen(uuid,uuid,text,numeric,numeric)', 'EXECUTE')
             AND NOT has_function_privilege('authenticated', 'public.social_befehl_beginnen(uuid,uuid,text,numeric,numeric)', 'EXECUTE')
             AND NOT has_function_privilege('anon', 'public.social_befehl_beginnen(uuid,uuid,text,numeric,numeric)', 'EXECUTE')
            THEN 'ok' ELSE 'FEHLT ODER RECHTE FALSCH' END
UNION ALL
SELECT 'Leseregel nur für Admins',
       CASE WHEN EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'social_befehle' AND policyname = 'social_befehle_admin_lesen')
            THEN 'ok' ELSE 'FEHLT' END;
