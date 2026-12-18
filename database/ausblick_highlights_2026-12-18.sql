-- ausblick_highlights_2026-12-18.sql – DiesDasDüsseldorf
-- Highlights im Ausblick (Plan docs/plan-ausblick-highlights-2026-12-18.md, Schritt 0).
-- Neue Spalten an orte (Größe, E10), events (Redaktion E9, KI-Bekanntheit E11) und profiles (gespeicherte Ansicht,
-- E15) sowie die Tabelle stadtereignisse (Band je Monat, E12). Die Website liest alles mit Rückfall: Fehlt das SQL,
-- bleibt der Ausblick wie heute. Die Daten (Größen, neue Orte, Stadtereignisse) kommen in einer eigenen Datei.
-- Wiederholbar. Im Supabase-SQL-Editor des Projekts dqckcszxoyaxiwwcgxxk ausführen.

-- ── Orte: Größe (E10) ──────────────────────────────────────────────────────────────────────────────────────────
ALTER TABLE public.orte ADD COLUMN IF NOT EXISTS kapazitaet INTEGER;
ALTER TABLE public.orte ADD COLUMN IF NOT EXISTS kapazitaet_klasse TEXT;
ALTER TABLE public.orte ADD COLUMN IF NOT EXISTS kapazitaet_quelle TEXT;       -- 'belegt' oder 'geschätzt'
ALTER TABLE public.orte ADD COLUMN IF NOT EXISTS kapazitaet_quelle_url TEXT;
ALTER TABLE public.orte DROP CONSTRAINT IF EXISTS orte_kapazitaet_wert;
ALTER TABLE public.orte ADD CONSTRAINT orte_kapazitaet_wert CHECK (kapazitaet IS NULL OR kapazitaet > 0);
ALTER TABLE public.orte DROP CONSTRAINT IF EXISTS orte_kapazitaet_klasse_wert;
ALTER TABLE public.orte ADD CONSTRAINT orte_kapazitaet_klasse_wert
    CHECK (kapazitaet_klasse IS NULL OR kapazitaet_klasse IN ('S', 'M', 'L', 'XL'));
ALTER TABLE public.orte DROP CONSTRAINT IF EXISTS orte_kapazitaet_quelle_wert;
ALTER TABLE public.orte ADD CONSTRAINT orte_kapazitaet_quelle_wert
    CHECK (kapazitaet_quelle IS NULL OR kapazitaet_quelle IN ('belegt', 'geschätzt'));
ALTER TABLE public.orte DROP CONSTRAINT IF EXISTS orte_kapazitaet_quelle_url_wert;
ALTER TABLE public.orte ADD CONSTRAINT orte_kapazitaet_quelle_url_wert
    CHECK (kapazitaet_quelle_url IS NULL OR kapazitaet_quelle_url ~ '^https://');

-- ── Events: Redaktion (E9) und Bekanntheit (E11) ──────────────────────────────────────────────────────────────
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS ausblick_highlight TEXT;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_ausblick_highlight_wert;
ALTER TABLE public.events ADD CONSTRAINT events_ausblick_highlight_wert
    CHECK (ausblick_highlight IS NULL OR ausblick_highlight IN ('ja', 'nein'));
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS bekanntheit SMALLINT;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_bekanntheit_wert;
ALTER TABLE public.events ADD CONSTRAINT events_bekanntheit_wert
    CHECK (bekanntheit IS NULL OR bekanntheit BETWEEN 1 AND 5);

-- ── Profile: gespeicherte Ansicht (E15) ───────────────────────────────────────────────────────────────────────
-- Eigene Spalte, nicht in praeferenzen (vorliebenPruefen würde das Feld beim Speichern der Interessen löschen).
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS highlights_ansicht TEXT;
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_highlights_ansicht_wert;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_highlights_ansicht_wert
    CHECK (highlights_ansicht IS NULL OR highlights_ansicht IN ('uebersicht', 'galerie'));
-- Die RLS-Regel „Eigenes Profil ändern“ erlaubt nur die eigene Zeile; das Spaltenrecht muss dazukommen
-- (konten_2026-11-16.sql gibt authenticated UPDATE nur auf vier Spalten).
GRANT UPDATE (highlights_ansicht) ON public.profiles TO authenticated;

-- ── Stadtereignisse (E12, E22 c) ──────────────────────────────────────────────────────────────────────────────
-- Band über den Highlights eines Monats. Ein Datum erscheint nur mit termin_belegt = true (Quelle nennt es),
-- sonst steht „Termin folgt“ im Monat `monat`.
CREATE TABLE IF NOT EXISTS public.stadtereignisse (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name          TEXT NOT NULL CHECK (length(trim(name)) > 0),
    kategorie     TEXT,
    monat         TEXT NOT NULL CHECK (monat ~ '^\d{4}-(0[1-9]|1[0-2])$'),
    datum_von     DATE,
    datum_bis     DATE,
    termin_belegt BOOLEAN NOT NULL DEFAULT false,
    ort           TEXT,
    beschreibung  TEXT,
    besucher_ca   TEXT,
    bedeutung     SMALLINT NOT NULL DEFAULT 2 CHECK (bedeutung BETWEEN 1 AND 3),  -- 1 = sehr groß
    website       TEXT CHECK (website IS NULL OR website ~ '^https://'),
    quelle_url    TEXT CHECK (quelle_url IS NULL OR quelle_url ~ '^https://'),
    link_intern   TEXT CHECK (link_intern IS NULL OR link_intern ~ '^/[a-z0-9/_-]*$'),
    aktiv         BOOLEAN NOT NULL DEFAULT true,
    erstellt_am   TIMESTAMPTZ NOT NULL DEFAULT now(),
    geaendert_am  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT stadtereignisse_zeitraum CHECK (datum_bis IS NULL OR datum_von IS NULL OR datum_bis >= datum_von),
    CONSTRAINT stadtereignisse_beleg CHECK (NOT termin_belegt OR (datum_von IS NOT NULL AND quelle_url IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS stadtereignisse_name_monat ON public.stadtereignisse (lower(name), monat);
CREATE INDEX IF NOT EXISTS stadtereignisse_monat ON public.stadtereignisse (monat) WHERE aktiv;

-- Lesen darf jeder (nur aktive Einträge), schreiben nur der Service-Key (Admin, umgeht RLS)
ALTER TABLE public.stadtereignisse ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Stadtereignisse lesen" ON public.stadtereignisse;
CREATE POLICY "Stadtereignisse lesen" ON public.stadtereignisse FOR SELECT TO anon, authenticated USING (aktiv);
REVOKE INSERT, UPDATE, DELETE ON public.stadtereignisse FROM anon, authenticated;

-- ── Kontrolle: alle Zeilen „ok“ ──────────────────────────────────────────────────────────────────────────────
SELECT CASE WHEN (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'orte'
                  AND column_name IN ('kapazitaet', 'kapazitaet_klasse', 'kapazitaet_quelle', 'kapazitaet_quelle_url')) = 4
            THEN 'ok: Orte-Spalten da' ELSE 'FEHLT: Orte-Spalten' END AS kontrolle
UNION ALL
SELECT CASE WHEN (SELECT count(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'events'
                  AND column_name IN ('ausblick_highlight', 'bekanntheit')) = 2
            THEN 'ok: Event-Spalten da' ELSE 'FEHLT: Event-Spalten' END
UNION ALL
SELECT CASE WHEN (SELECT count(*) FROM pg_constraint WHERE conname IN ('orte_kapazitaet_wert', 'orte_kapazitaet_klasse_wert',
                  'orte_kapazitaet_quelle_wert', 'orte_kapazitaet_quelle_url_wert', 'events_ausblick_highlight_wert',
                  'events_bekanntheit_wert', 'profiles_highlights_ansicht_wert')) = 7
            THEN 'ok: Prüfregeln da' ELSE 'FEHLT: Prüfregeln' END
UNION ALL
SELECT CASE WHEN has_column_privilege('authenticated', 'public.profiles', 'highlights_ansicht', 'UPDATE')
            THEN 'ok: Nutzer dürfen ihre Ansicht speichern' ELSE 'FEHLT: Spaltenrecht highlights_ansicht' END
UNION ALL
SELECT CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.stadtereignisse'::regclass)
             AND EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'stadtereignisse' AND policyname = 'Stadtereignisse lesen')
            THEN 'ok: Stadtereignisse mit RLS' ELSE 'FEHLT: RLS Stadtereignisse' END
UNION ALL
SELECT CASE WHEN NOT has_table_privilege('anon', 'public.stadtereignisse', 'INSERT')
            THEN 'ok: anon darf nicht schreiben' ELSE 'FEHLT: anon darf schreiben' END;
