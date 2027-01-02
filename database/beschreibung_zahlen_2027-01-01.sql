-- beschreibung_zahlen_2027-01-01.sql – DiesDasDüsseldorf
-- Plan docs/plan-beschreibungen-2027-01-01.md, Schritt 0 (E10, Fassungen 2–4, und Spalte für F2):
--   1. Spalte events.beschreibung_vorjahr (boolean, Standard false): markiert Texte, die aus einer Seite mit dem
--      Stand des Vorjahres entstanden sind (F2). Erst Schritt 1 schreibt sie; hier wird sie nur angelegt.
--   2. Funktion public.admin_beschreibung_zahlen(): Zahlen für die Cockpit-Kachel „Events ohne Beschreibung“.
--      Rechte wie admin_cockpit_zahlen (database/admin_cockpit_2026-11-23.sql): SECURITY DEFINER, Prüfung
--      ist_admin(), nur für authenticated. Liefert NUR Zahlen und die Grenzdaten, keine Inhalte.
--
-- Zählregeln (dieselben wie die Eventliste web/app/api/admin/events/route.ts mit filter=ohne_beschreibung):
--   sichtbar   abgelehnt = false
--   künftig    datum ≥ heute ODER datum_bis ≥ heute (laufende Ausstellungen und Dauerangebote zählen mit)
--   Obergrenze datum ≤ heute + 2 Jahre (am 29.02. der 28.02., so rechnet PostgreSQL date + interval)
--   ohne Text  beschreibung IS NULL OR beschreibung = ''   (ohne btrim, wie die Liste)
--   sehr kurz  1–79 Zeichen nach btrim, ohne '**'
--   heute      Datum in Europe/Berlin
-- Rückgabe: heute, bis (heute + 2 Jahre), bis_7 (heute + 6), gesamt, ohne, ohne_60 (datum ≤ heute + 59),
--           ohne_7 (datum ≤ heute + 6), kurz. Die Website baut ihre Links aus heute/bis/bis_7 dieser Funktion.
--
-- Im Supabase-SQL-Editor ausführen (Projekt dqckcszxoyaxiwwcgxxk). Wiederholbar.
-- Voraussetzung: auth_rollen.sql (ist_admin()).
-- Teil 1 nur ansehen (ändert nichts), dann Teil 2 ausführen, am Ende der Kontrollblock.


-- ══ Teil 1: Ansehen (ändert nichts) ══════════════════════════════════════════
-- Erwartet: nur_leerzeichen = 0, nach_zwei_jahren = 0, mit_doppelstern = 0.
-- Die übrigen Zahlen sind der Stand vor Schritt 1 (01.01.2027: ≈ 5.100 Termine, ≈ 2.100 ohne Text).
WITH grenzen AS (
    SELECT (now() AT TIME ZONE 'Europe/Berlin')::date AS heute
), kuenftig AS (
    SELECT e.*
    FROM public.events e, grenzen g
    WHERE e.abgelehnt = false
      AND (e.datum >= g.heute OR e.datum_bis >= g.heute)
)
SELECT
    (SELECT count(*) FROM kuenftig)                                                             AS kuenftig_gesamt,
    (SELECT count(*) FROM kuenftig WHERE beschreibung IS NULL OR beschreibung = '')              AS ohne_text,
    (SELECT count(*) FROM kuenftig WHERE beschreibung <> '' AND btrim(beschreibung) = '')        AS nur_leerzeichen,
    (SELECT count(*) FROM kuenftig k, grenzen g WHERE k.datum > (g.heute + interval '2 years')::date) AS nach_zwei_jahren,
    (SELECT count(*) FROM kuenftig WHERE beschreibung LIKE '%**%')                               AS mit_doppelstern;


-- ══ Teil 2: Ausführen ═════════════════════════════════════════════════════════

ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS beschreibung_vorjahr BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.events.beschreibung_vorjahr IS
    'Text aus einer Seite mit dem Stand des Vorjahres (Plan Beschreibungen F2); Nachversuch nach 30 Tagen (E3).';

CREATE OR REPLACE FUNCTION public.admin_beschreibung_zahlen()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    heute    DATE := (now() AT TIME ZONE 'Europe/Berlin')::date;
    bis      DATE := (heute + interval '2 years')::date;
    bis_60   DATE := heute + 59;
    bis_7    DATE := heute + 6;
    ergebnis JSONB;
BEGIN
    IF NOT public.ist_admin() THEN
        RAISE EXCEPTION 'admin_nur_fuer_admins' USING ERRCODE = '42501';
    END IF;

    SELECT jsonb_build_object(
        'heute',   heute,
        'bis',     bis,
        'bis_7',   bis_7,
        'gesamt',  count(*),
        'ohne',    count(*) FILTER (WHERE z.leer),
        'ohne_60', count(*) FILTER (WHERE z.leer AND z.datum <= bis_60),
        'ohne_7',  count(*) FILTER (WHERE z.leer AND z.datum <= bis_7),
        'kurz',    count(*) FILTER (WHERE NOT z.leer
                                      AND length(btrim(z.beschreibung)) BETWEEN 1 AND 79
                                      AND position('**' IN z.beschreibung) = 0)
    )
    INTO ergebnis
    FROM (
        SELECT e.datum,
               e.beschreibung,
               (e.beschreibung IS NULL OR e.beschreibung = '') AS leer
        FROM public.events e
        WHERE e.abgelehnt = false
          AND e.datum <= bis
          AND (e.datum >= heute OR e.datum_bis >= heute)
    ) z;
    RETURN ergebnis;
END;
$$;

ALTER FUNCTION public.admin_beschreibung_zahlen() OWNER TO postgres;
REVOKE EXECUTE ON FUNCTION public.admin_beschreibung_zahlen() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_beschreibung_zahlen() TO authenticated;


-- ══ Kontrolle (erwartet: 3 Zeilen „ok“) ═══════════════════════════════════════
WITH f AS (
    SELECT p.oid, p.prosecdef
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'admin_beschreibung_zahlen'
)
SELECT 'Funktion: definer, anon nein, authenticated ja' AS pruefung,
       CASE WHEN (SELECT count(*) FROM f) = 1
             AND (SELECT prosecdef FROM f)
             AND NOT has_function_privilege('anon', (SELECT oid FROM f), 'EXECUTE')
             AND has_function_privilege('authenticated', (SELECT oid FROM f), 'EXECUTE')
            THEN 'ok' ELSE 'FEHLER' END AS ergebnis
UNION ALL
SELECT 'Funktion prüft ist_admin()',
       CASE WHEN (SELECT pg_get_functiondef(oid) FROM f) LIKE '%ist_admin()%' THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Spalte events.beschreibung_vorjahr (boolean, not null, Standard false)',
       CASE WHEN EXISTS (
           SELECT 1 FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'beschreibung_vorjahr'
             AND data_type = 'boolean' AND is_nullable = 'NO' AND column_default = 'false'
       ) THEN 'ok' ELSE 'FEHLER' END;
