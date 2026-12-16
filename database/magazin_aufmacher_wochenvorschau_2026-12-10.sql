-- Magazin: Aufmacher der Wochenvorschauen 23.–29.11. und 30.11.–6.12. setzen (10.12.2026)
-- Auftrag des Auftraggebers: je eine der neuen, mittig korrigierten Varianten (Plan Aufmacher Abschnitt 12) wählen.
-- Gewählt: 23.11. → ki-20261210095050-6ba4, 30.11. → ki-20261210095416-e5ca.
--
-- Tut dasselbe wie der Admin-Knopf „Als Aufmacher wählen“ (admin_magazin_aufmacher_waehlen in
-- database/magazin_aufmacher_admin_2026-12-07.sql): hero_bild, hero_alt, hero_nachweis, hero_ki und aufmacher.gewaehlt.
-- Läuft im Supabase-SQL-Editor als postgres; der Trigger sperrt hero_* nur für Maschinen (service_role/anon/
-- authenticated). Kein Eintrag in admin_protokoll (dort ist admin_id = auth.uid() Pflicht, im SQL-Editor leer).
-- Wiederholbar: setzt immer denselben Zustand. Bricht ab, wenn eine Variante fehlt.

BEGIN;

DO $$
DECLARE
    w RECORD;
    b public.magazin_beitraege%ROWTYPE;
    v JSONB;
BEGIN
    FOR w IN SELECT * FROM (VALUES
        ('82e1e392-6afd-4ef8-8584-343ca716dc9c'::uuid, 'ki-20261210095050-6ba4'),
        ('fac17d1b-6417-44d6-a4f2-a59a08ec894f'::uuid, 'ki-20261210095416-e5ca')) AS t(id, variante)
    LOOP
        SELECT * INTO b FROM public.magazin_beitraege WHERE id = w.id FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Beitrag % fehlt', w.id; END IF;
        SELECT x INTO v FROM jsonb_array_elements(coalesce(b.aufmacher -> 'varianten', '[]'::jsonb)) x
        WHERE x ->> 'id' = w.variante LIMIT 1;
        IF v IS NULL THEN RAISE EXCEPTION 'Variante % fehlt bei %', w.variante, b.slug; END IF;
        IF v ->> 'pfad' !~ ('^/magazin-bilder/' || w.id::text || '/[a-z0-9-]+\.webp$') THEN
            RAISE EXCEPTION 'Pfad der Variante % ungültig', w.variante;
        END IF;
        UPDATE public.magazin_beitraege
        SET hero_bild = v ->> 'pfad',
            hero_alt = left(coalesce(nullif(btrim(v ->> 'alt'), ''), b.titel), 200),
            hero_nachweis = 'dies.das.düsseldorf',
            hero_ki = coalesce((v ->> 'fotorealistisch')::boolean, false),
            aufmacher = jsonb_set(coalesce(aufmacher, '{}'::jsonb), '{gewaehlt}', to_jsonb(w.variante))
        WHERE id = w.id;
    END LOOP;
END $$;

COMMIT;


-- ── Kontrolle (erwartet: zwei Zeilen „ok“) ─────────────────────────────────
SELECT b.slug AS pruefung,
       CASE WHEN b.hero_bild = '/magazin-bilder/' || b.id || '/' || (b.aufmacher ->> 'gewaehlt') || '.webp'
                 AND b.aufmacher ->> 'gewaehlt' IN ('ki-20261210095050-6ba4', 'ki-20261210095416-e5ca')
                 AND b.hero_ki = false AND b.status = 'veroeffentlicht'
            THEN 'ok' ELSE 'FEHLER' END AS ergebnis
FROM public.magazin_beitraege b
WHERE b.id IN ('82e1e392-6afd-4ef8-8584-343ca716dc9c', 'fac17d1b-6417-44d6-a4f2-a59a08ec894f');
