-- social_befehle_2026-12-10.sql – DiesDasDüsseldorf
-- Plan docs/plan-social-folienkorrektur-2026-12-10.md, Stufe B (3.3, Schritt 5): Protokoll und Monatsdeckel des
-- KI-Befehlsfelds im Social-Admin.
--
-- Im Supabase-SQL-Editor des Projekts dqckcszxoyaxiwwcgxxk ausführen (NICHT Ein.Blick). Wiederholbar.
-- Unkritisch: legt nur eine neue Tabelle an, bestehende Tabellen bleiben unberührt.
--
-- 1. Tabelle social_befehle (je Befehl eine Zeile: Befehl, Operationen, Modell, Token, Kosten)
-- 2. Zugriff: schreiben nur service_role (Website-Route), lesen auch Admins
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
SELECT 'Leseregel nur für Admins',
       CASE WHEN EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'social_befehle' AND policyname = 'social_befehle_admin_lesen')
            THEN 'ok' ELSE 'FEHLT' END;
