-- push_2026-12-15.sql – DiesDasDüsseldorf
-- Push-Mitteilungen der App, Plan docs/plan-app-2026-11-25.md Schritt 5 (A4–A6, A19, Abschnitt 4, P1–P4).
--
-- Was diese Datei anlegt:
--   1. Tabelle push_geraete (ein Gerät = ein FCM-Token; nutzer_id nur mit Konto; Schalter erinnerungen/wochenende;
--      Nachweis der Wochenend-Einwilligung auch ohne Konto; Tage gegen Doppelversand). RLS an, nur service_role.
--   2. einwilligungstexte: neue Art 'push_wochenende' im CHECK (der Wortlaut folgt mit einwilligungstexte_2026-12-15.sql)
--   3. merkliste.geplant_am (gewählter Tag bei mehrtägigen Events, A19) mit UPDATE-Recht nur auf diese Spalte und
--      einer Policy „eigene Zeile ändern“
--   4. Funktionen für den Versand-Job (pipeline/push_versand.py), nur für service_role:
--        push_erinnerung_kandidaten(morgen) – gemerkte Events, die morgen ein Erinnerungstag sein KÖNNTEN
--                                             (die genaue Regel A19 prüft der Job)
--        push_beanspruchen(geraet, art, tag) – Zeile vor dem Versand für heute belegen (gegen Doppelversand)
--        push_freigeben(geraet, art, tag, vorher) – Versand gescheitert: alten Stand zurück
--
-- REIHENFOLGE: zuerst diese Datei, danach database/einwilligungstexte_2026-12-15.sql (braucht die neue Art).
-- Wiederholbar. Erwartet am Ende: nur Zeilen mit „ok“. Steht dort „FEHLER“, bitte an Claude geben.
-- Rückweg: Die Tabelle darf stehen bleiben (Plan Rückweg 5); ohne Schalter APP_PUSH schreibt niemand hinein.

BEGIN;

-- ════════════════════════════════════════════════════════════════════════════
-- 1  push_geraete (A6)
-- ════════════════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.push_geraete (
    id                         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nutzer_id                  UUID REFERENCES public.profiles (id) ON DELETE CASCADE,   -- nur mit Konto
    token                      TEXT NOT NULL UNIQUE CHECK (length(token) BETWEEN 20 AND 4096),
    plattform                  TEXT NOT NULL CHECK (plattform IN ('ios', 'android')),
    erinnerungen               BOOLEAN NOT NULL DEFAULT FALSE,
    wochenende                 BOOLEAN NOT NULL DEFAULT FALSE,
    wochenende_einwilligung_am TIMESTAMPTZ,
    wochenende_textversion     TEXT REFERENCES public.einwilligungstexte (version),
    erstellt_am                TIMESTAMPTZ NOT NULL DEFAULT now(),
    zuletzt_gesehen_am         TIMESTAMPTZ NOT NULL DEFAULT now(),
    letzte_erinnerung_am       DATE,     -- Europe/Berlin
    letzte_wochenende_am       DATE,     -- Europe/Berlin
    CONSTRAINT push_geraete_erinnerungen_nur_mit_konto CHECK (NOT erinnerungen OR nutzer_id IS NOT NULL),
    CONSTRAINT push_geraete_wochenende_mit_nachweis
        CHECK (NOT wochenende OR (wochenende_einwilligung_am IS NOT NULL AND wochenende_textversion IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS push_geraete_nutzer_idx ON public.push_geraete (nutzer_id) WHERE nutzer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS push_geraete_gesehen_idx ON public.push_geraete (zuletzt_gesehen_am);

-- Nur der Dienst-Client (Website-Routen, Job). Eine Policy auth.uid() = nutzer_id könnte Zeilen ohne Konto nicht
-- anlegen, und den Besitz eines Tokens kann RLS nicht prüfen (A6).
ALTER TABLE public.push_geraete ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_geraete FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_geraete TO service_role;

-- ════════════════════════════════════════════════════════════════════════════
-- 2  einwilligungstexte: Art push_wochenende
-- ════════════════════════════════════════════════════════════════════════════
ALTER TABLE public.einwilligungstexte DROP CONSTRAINT IF EXISTS einwilligungstexte_art_check;
ALTER TABLE public.einwilligungstexte ADD CONSTRAINT einwilligungstexte_art_check
    CHECK (art IN ('mindestalter', 'nutzungsbedingungen', 'personalisierung', 'sensible_events', 'analyse',
                   'geburtstagsmail', 'push_wochenende'));

-- ════════════════════════════════════════════════════════════════════════════
-- 3  merkliste.geplant_am (A19)
-- ════════════════════════════════════════════════════════════════════════════
ALTER TABLE public.merkliste ADD COLUMN IF NOT EXISTS geplant_am DATE;

-- Nur diese eine Spalte ist änderbar (bisher gar kein UPDATE, konten_2026-11-16.sql „kein UPDATE“).
-- Ob der Tag in der Laufzeit liegt, prüft die Route PATCH /api/konto/merkliste/[id].
GRANT UPDATE (geplant_am) ON public.merkliste TO authenticated;

DROP POLICY IF EXISTS "Eigene Merkliste planen" ON public.merkliste;
CREATE POLICY "Eigene Merkliste planen" ON public.merkliste
    FOR UPDATE TO authenticated
    USING (nutzer_id = (SELECT auth.uid()))
    WITH CHECK (nutzer_id = (SELECT auth.uid()));

-- ════════════════════════════════════════════════════════════════════════════
-- 4  Funktionen für den Versand-Job
-- ════════════════════════════════════════════════════════════════════════════

-- Gemerkte Events von Konten mit mindestens einem Gerät „Erinnerungen an“, die morgen Erinnerungstag sein können:
-- Beginn, letzter Tag oder gewählter Tag ist morgen. Die genaue Regel (eintägig / gewählter Tag in der Laufzeit /
-- sonst letzter Tag, A19) wendet pipeline/push_versand.py an. Abgesagte und abgelehnte Events nie.
-- DROP vorher: Bei einer Wiederholung mit geänderten Spalten kann CREATE OR REPLACE den Rückgabetyp nicht ändern.
DROP FUNCTION IF EXISTS public.push_erinnerung_kandidaten(DATE);
CREATE FUNCTION public.push_erinnerung_kandidaten(morgen DATE)
RETURNS TABLE (nutzer_id UUID, event_id UUID, titel TEXT, ort TEXT, uhrzeit TEXT, datum DATE, datum_bis DATE,
               geplant_am DATE, sensibel BOOLEAN, slug TEXT, kategorie TEXT)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
    SELECT m.nutzer_id, e.id, e.titel, e.ort, to_char(e.uhrzeit, 'HH24:MI'), e.datum, e.datum_bis, m.geplant_am,
           EXISTS (SELECT 1 FROM public.event_sensibel s WHERE s.event_id = e.id), e.slug::text, e.kategorie::text
      FROM public.merkliste m
      JOIN public.events e ON e.id = m.event_id
     WHERE NOT e.abgesagt
       AND NOT e.abgelehnt
       AND (e.datum = push_erinnerung_kandidaten.morgen
            OR e.datum_bis = push_erinnerung_kandidaten.morgen
            OR m.geplant_am = push_erinnerung_kandidaten.morgen)
       AND EXISTS (SELECT 1 FROM public.push_geraete g WHERE g.nutzer_id = m.nutzer_id AND g.erinnerungen)
     ORDER BY m.nutzer_id, e.datum, e.uhrzeit NULLS LAST, e.id   -- eindeutig: der Job liest seitenweise
     LIMIT 50000
$$;

-- Vor dem Versand belegen: nur ein Lauf bekommt TRUE. art = 'erinnerung' oder 'wochenende'.
-- `vorher` ist der alte Tag für push_freigeben.
CREATE OR REPLACE FUNCTION public.push_beanspruchen(geraet BIGINT, art TEXT, tag DATE)
RETURNS TABLE (beansprucht BOOLEAN, vorher DATE)
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
    alt DATE;
BEGIN
    IF push_beanspruchen.art = 'erinnerung' THEN
        SELECT g.letzte_erinnerung_am INTO alt FROM public.push_geraete g
         WHERE g.id = push_beanspruchen.geraet AND g.erinnerungen AND g.nutzer_id IS NOT NULL
           AND (g.letzte_erinnerung_am IS NULL OR g.letzte_erinnerung_am < push_beanspruchen.tag)
           FOR UPDATE;
        IF NOT FOUND THEN RETURN QUERY SELECT FALSE, NULL::date; RETURN; END IF;
        UPDATE public.push_geraete g SET letzte_erinnerung_am = push_beanspruchen.tag WHERE g.id = push_beanspruchen.geraet;
    ELSIF push_beanspruchen.art = 'wochenende' THEN
        SELECT g.letzte_wochenende_am INTO alt FROM public.push_geraete g
         WHERE g.id = push_beanspruchen.geraet AND g.wochenende
           AND (g.letzte_wochenende_am IS NULL OR g.letzte_wochenende_am < push_beanspruchen.tag)
           FOR UPDATE;
        IF NOT FOUND THEN RETURN QUERY SELECT FALSE, NULL::date; RETURN; END IF;
        UPDATE public.push_geraete g SET letzte_wochenende_am = push_beanspruchen.tag WHERE g.id = push_beanspruchen.geraet;
    ELSE
        RAISE EXCEPTION 'push_art_unbekannt';
    END IF;
    RETURN QUERY SELECT TRUE, alt;
END;
$$;

-- Versand gescheitert: alten Tag zurück, aber nur, wenn noch der beanspruchte Tag drinsteht.
CREATE OR REPLACE FUNCTION public.push_freigeben(geraet BIGINT, art TEXT, tag DATE, vorher DATE)
RETURNS VOID
LANGUAGE sql
SET search_path = ''
AS $$
    UPDATE public.push_geraete g
       SET letzte_erinnerung_am = CASE WHEN push_freigeben.art = 'erinnerung' THEN push_freigeben.vorher ELSE g.letzte_erinnerung_am END,
           letzte_wochenende_am = CASE WHEN push_freigeben.art = 'wochenende' THEN push_freigeben.vorher ELSE g.letzte_wochenende_am END
     WHERE g.id = push_freigeben.geraet
       AND ((push_freigeben.art = 'erinnerung' AND g.letzte_erinnerung_am = push_freigeben.tag)
         OR (push_freigeben.art = 'wochenende' AND g.letzte_wochenende_am = push_freigeben.tag))
$$;

REVOKE ALL ON FUNCTION public.push_erinnerung_kandidaten(DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.push_erinnerung_kandidaten(DATE) TO service_role;
REVOKE ALL ON FUNCTION public.push_beanspruchen(BIGINT, TEXT, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.push_beanspruchen(BIGINT, TEXT, DATE) TO service_role;
REVOKE ALL ON FUNCTION public.push_freigeben(BIGINT, TEXT, DATE, DATE) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.push_freigeben(BIGINT, TEXT, DATE, DATE) TO service_role;

COMMIT;


-- ════════════════════════════════════════════════════════════════════════════
-- Kontrolle
-- ════════════════════════════════════════════════════════════════════════════
SELECT pruefung, soll, ist, CASE WHEN soll = ist THEN 'ok' ELSE 'FEHLER' END AS ergebnis
FROM (VALUES
    ('push_geraete vorhanden',                   'true',  (to_regclass('public.push_geraete') IS NOT NULL)::text),
    ('push_geraete RLS an',                      'true',  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.push_geraete'::regclass)::text),
    ('anon: push_geraete lesen',                 'false', has_table_privilege('anon', 'public.push_geraete', 'SELECT')::text),
    ('authenticated: push_geraete lesen',        'false', has_table_privilege('authenticated', 'public.push_geraete', 'SELECT')::text),
    ('authenticated: push_geraete schreiben',    'false', has_table_privilege('authenticated', 'public.push_geraete', 'INSERT')::text),
    ('service_role: push_geraete schreiben',     'true',  has_table_privilege('service_role', 'public.push_geraete', 'INSERT')::text),
    ('Kaskade nutzer_id → profiles',             'c',     (SELECT confdeltype::text FROM pg_constraint
                                                             WHERE conrelid = 'public.push_geraete'::regclass AND contype = 'f'
                                                               AND confrelid = 'public.profiles'::regclass)),
    ('einwilligungstexte kennt push_wochenende', 'true',  (SELECT bool_or(pg_get_constraintdef(oid) LIKE '%push_wochenende%')
                                                             FROM pg_constraint WHERE conrelid = 'public.einwilligungstexte'::regclass
                                                               AND contype = 'c')::text),
    ('kein alter art-CHECK übrig',               '0',     (SELECT count(*) FROM pg_constraint WHERE conrelid = 'public.einwilligungstexte'::regclass
                                                               AND contype = 'c' AND pg_get_constraintdef(oid) LIKE '%geburtstagsmail%'
                                                               AND pg_get_constraintdef(oid) NOT LIKE '%push_wochenende%')::text),
    ('merkliste.geplant_am vorhanden',           'true',  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
                                                               AND table_name = 'merkliste' AND column_name = 'geplant_am')::text),
    ('authenticated: geplant_am ändern',         'true',  has_column_privilege('authenticated', 'public.merkliste', 'geplant_am', 'UPDATE')::text),
    ('authenticated: event_id nicht änderbar',   'false', has_column_privilege('authenticated', 'public.merkliste', 'event_id', 'UPDATE')::text),
    ('authenticated: nutzer_id nicht änderbar',  'false', has_column_privilege('authenticated', 'public.merkliste', 'nutzer_id', 'UPDATE')::text),
    ('Policy „Eigene Merkliste planen“',         'true',  EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'merkliste'
                                                               AND policyname = 'Eigene Merkliste planen' AND cmd = 'UPDATE')::text),
    ('anon: push_erinnerung_kandidaten',         'false', has_function_privilege('anon', 'public.push_erinnerung_kandidaten(date)', 'EXECUTE')::text),
    ('authenticated: push_beanspruchen',         'false', has_function_privilege('authenticated', 'public.push_beanspruchen(bigint,text,date)', 'EXECUTE')::text),
    ('authenticated: push_freigeben',            'false', has_function_privilege('authenticated', 'public.push_freigeben(bigint,text,date,date)', 'EXECUTE')::text),
    ('service_role: push_erinnerung_kandidaten', 'true',  has_function_privilege('service_role', 'public.push_erinnerung_kandidaten(date)', 'EXECUTE')::text),
    ('service_role: push_beanspruchen',          'true',  has_function_privilege('service_role', 'public.push_beanspruchen(bigint,text,date)', 'EXECUTE')::text),
    ('service_role: push_freigeben',             'true',  has_function_privilege('service_role', 'public.push_freigeben(bigint,text,date,date)', 'EXECUTE')::text),
    ('Kandidaten-Abfrage läuft',                 'true',  ((SELECT count(*) FROM public.push_erinnerung_kandidaten(current_date + 1)) >= 0)::text)
) AS k (pruefung, soll, ist);
