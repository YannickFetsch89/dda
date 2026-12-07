-- magazin_aufmacher_2026-12-07.sql – DiesDasDüsseldorf
-- Plan docs/plan-magazin-aufmacher-2026-12-02.md, Schritt 1 (SQL): eigene Aufmacherbilder für Magazin-Beiträge.
--
-- Im Supabase-SQL-Editor ausführen, VOR dem Deploy der Schritte 2–4. Wiederholbar.
-- Voraussetzung: magazin_2026-11-19.sql, admin_magazin_2026-11-23.sql.
--
-- Was sich ändert:
--   1 magazin_beitraege.aufmacher (JSONB) – Varianten, Prüfergebnisse, gewählte Variante (Plan Abschnitt 4.5).
--     Nicht öffentlich: anon/authenticated bekommen kein Spaltenrecht, die View magazin_oeffentlich bleibt gleich.
--     Der Admin liest die Spalte über admin_magazin_beitrag (to_jsonb der ganzen Zeile).
--     hero_bild erlaubt Pfade /magazin-bilder/<beitrag-id>/<variante>.webp bereits (CHECK aus magazin_2026-11-19.sql).
--   2 magazin_ki_kosten.posten ('text' | 'bild') – eigener Monatsdeckel für Bilder (E7, 10 $). Alte Zeilen = 'text'.
--   3 admin_magazin_kosten liefert zusätzlich die Summen je Posten (bestehende Felder bleiben gleich).
--   4 Speicher-Bucket „magazin-bilder“: NICHT öffentlich. Lesen und Schreiben nur mit service_role
--     (Bild-Job, Website-Route /magazin-bild/…, Admin-Upload über die Admin-API). Keine Policies auf storage.objects
--     nötig – service_role umgeht RLS, alle anderen Rollen haben damit keinen Zugriff.

BEGIN;

-- ── 1. Spalte aufmacher ──────────────────────────────────────────────────────
ALTER TABLE public.magazin_beitraege ADD COLUMN IF NOT EXISTS aufmacher JSONB;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazin_beitraege_aufmacher_objekt') THEN
        ALTER TABLE public.magazin_beitraege
            ADD CONSTRAINT magazin_beitraege_aufmacher_objekt CHECK (aufmacher IS NULL OR jsonb_typeof(aufmacher) = 'object');
    END IF;
END $$;

COMMENT ON COLUMN public.magazin_beitraege.aufmacher IS
    'Aufmacher-Varianten (Plan Magazin-Aufmacher 4.5): {gewaehlt, bildzeile, unterzeile, varianten:[{id, art foto|ki, '
    'stil, pfad, prompt, pruefung, text_im_bild, fotorealistisch, kosten_usd, erstellt_am}]}. Nur Pipeline und Admin.';


-- ── 2. Kostenposten ──────────────────────────────────────────────────────────
ALTER TABLE public.magazin_ki_kosten ADD COLUMN IF NOT EXISTS posten TEXT NOT NULL DEFAULT 'text';

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'magazin_ki_kosten_posten_pruefen') THEN
        ALTER TABLE public.magazin_ki_kosten
            ADD CONSTRAINT magazin_ki_kosten_posten_pruefen CHECK (posten IN ('text', 'bild'));
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS magazin_ki_kosten_posten_zeit_idx ON public.magazin_ki_kosten (posten, zeitpunkt);


-- ── 3. Admin: Kosten je Posten ───────────────────────────────────────────────
-- Gleiche Signatur und Felder wie bisher, neu: je_posten [{posten, usd}] ab p_von.
CREATE OR REPLACE FUNCTION public.admin_magazin_kosten(p_von DATE)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    PERFORM public.admin_pflicht();
    RETURN jsonb_build_object(
        'summe_usd', (SELECT coalesce(sum(kosten_usd), 0) FROM public.magazin_ki_kosten WHERE art = 'gemessen' AND zeitpunkt >= p_von),
        'je_monat', coalesce((
            SELECT jsonb_agg(jsonb_build_object('monat', m.monat, 'usd', m.usd, 'laeufe', m.laeufe) ORDER BY m.monat DESC)
            FROM (SELECT to_char(zeitpunkt AT TIME ZONE 'Europe/Berlin', 'YYYY-MM') AS monat, sum(kosten_usd) AS usd, count(*) AS laeufe
                  FROM public.magazin_ki_kosten WHERE art = 'gemessen' AND zeitpunkt >= p_von GROUP BY 1) m
        ), '[]'::jsonb),
        'je_posten', coalesce((
            SELECT jsonb_agg(jsonb_build_object('posten', p.posten, 'usd', p.usd) ORDER BY p.posten)
            FROM (SELECT posten, sum(kosten_usd) AS usd
                  FROM public.magazin_ki_kosten WHERE art = 'gemessen' AND zeitpunkt >= p_von GROUP BY 1) p
        ), '[]'::jsonb)
    );
END;
$$;

ALTER FUNCTION public.admin_magazin_kosten(DATE) OWNER TO postgres;
REVOKE EXECUTE ON FUNCTION public.admin_magazin_kosten(DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_magazin_kosten(DATE) TO authenticated;


-- ── 4. Speicher: Bucket „magazin-bilder“ (privat, nur service_role) ─────────
-- 20 MB je Datei: der Job legt WebP (< 2 MB) ab, der Admin-Upload darf größere JPEGs/PNGs bringen.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('magazin-bilder', 'magazin-bilder', FALSE, 20971520, ARRAY['image/webp', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

COMMIT;


-- ── 5. Kontrolle (erwartet: alle Zeilen „ok“) ────────────────────────────────
SELECT 'Spalte aufmacher' AS pruefung,
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                         WHERE table_schema = 'public' AND table_name = 'magazin_beitraege'
                           AND column_name = 'aufmacher' AND data_type = 'jsonb') THEN 'ok' ELSE 'FEHLT' END AS ergebnis
UNION ALL
SELECT 'anon liest aufmacher nicht',
       CASE WHEN NOT has_column_privilege('anon', 'public.magazin_beitraege', 'aufmacher', 'SELECT') THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'authenticated liest aufmacher nicht',
       CASE WHEN NOT has_column_privilege('authenticated', 'public.magazin_beitraege', 'aufmacher', 'SELECT') THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'View magazin_oeffentlich ohne aufmacher',
       CASE WHEN NOT EXISTS (SELECT 1 FROM information_schema.columns
                             WHERE table_schema = 'public' AND table_name = 'magazin_oeffentlich' AND column_name = 'aufmacher')
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'hero_bild erlaubt /magazin-bilder/<id>/<variante>.webp',
       CASE WHEN EXISTS (SELECT 1 FROM pg_constraint
                         WHERE conname = 'magazin_hero_pfad' AND conrelid = 'public.magazin_beitraege'::regclass
                           AND pg_get_constraintdef(oid) LIKE '%magazin-bilder/[a-z0-9-]+%')
            THEN 'ok' ELSE 'PRÜFEN (CHECK magazin_hero_pfad geändert?)' END
UNION ALL
SELECT 'Kostenposten (alte Zeilen = text)',
       CASE WHEN NOT EXISTS (SELECT 1 FROM public.magazin_ki_kosten WHERE posten NOT IN ('text', 'bild'))
            THEN 'ok (' || (SELECT count(*) FROM public.magazin_ki_kosten WHERE posten = 'text') || ' text, '
                        || (SELECT count(*) FROM public.magazin_ki_kosten WHERE posten = 'bild') || ' bild)'
            ELSE 'FEHLER' END
UNION ALL
SELECT 'admin_magazin_kosten nur authenticated',
       CASE WHEN NOT has_function_privilege('anon', 'public.admin_magazin_kosten(date)', 'EXECUTE')
                 AND has_function_privilege('authenticated', 'public.admin_magazin_kosten(date)', 'EXECUTE')
            THEN 'ok' ELSE 'RECHTE FALSCH' END
UNION ALL
SELECT 'Bucket magazin-bilder privat',
       CASE WHEN NOT public AND allowed_mime_types @> ARRAY['image/webp', 'image/jpeg', 'image/png'] THEN 'ok' ELSE 'FEHLER' END
FROM storage.buckets WHERE id = 'magazin-bilder'
UNION ALL
SELECT 'keine Policy öffnet magazin-bilder',
       CASE WHEN NOT EXISTS (SELECT 1 FROM pg_policies
                             WHERE schemaname = 'storage' AND tablename = 'objects'
                               AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%magazin-bilder%')
            THEN 'ok' ELSE 'PRÜFEN' END;
