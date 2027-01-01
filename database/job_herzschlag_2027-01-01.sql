-- job_herzschlag_2027-01-01.sql – DiesDasDüsseldorf
-- Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, Schritt S4 („Herzschlag und Anstoß“, N11).
--
-- Was diese Datei macht:
--   Legt die kleine Tabelle public.job_herzschlag an. Der tägliche Google-Foto-Job (scraper/orte/google_fotos_erneuern.py,
--   Workflow .github/workflows/google-fotos.yml) schreibt nach jedem Schreiblauf eine Zeile je Job: Zeitpunkt des Laufs,
--   Kennzahlen (Abrufe, Ergebnis, Alarme) und das Datum der letzten Wochenmail. Daran sieht man, ob der Job läuft, und
--   der Job holt eine ausgefallene Wochenmail nach. Fehlt die Tabelle, läuft der Job trotzdem (Warnung im Log, Wochenmail
--   dann nur montags).
--   Nur der Dienst-Schlüssel (service_role) liest und schreibt; öffentlicher Schlüssel und angemeldete Nutzer sehen nichts.
--   Der optionale Anstoß per pg_cron (Lauf älter als 2 Tage → workflow_dispatch) ist hier NICHT enthalten (eigene SQL,
--   falls gewünscht).
--
-- Projekt: dqckcszxoyaxiwwcgxxk (DiesDasDüsseldorf) – NICHT Ein.Blick.
-- Wiederholbar: Ja (IF NOT EXISTS, Rechte werden neu gesetzt, vorhandene Zeilen bleiben).
-- Rückweg: DROP TABLE public.job_herzschlag;  (der Job läuft ohne Tabelle weiter)

BEGIN;

CREATE TABLE IF NOT EXISTS public.job_herzschlag (
  job            TEXT PRIMARY KEY,
  letzter_lauf   TIMESTAMPTZ NOT NULL,
  kennzahlen     JSONB NOT NULL DEFAULT '{}'::jsonb,
  wochenmail_am  DATE
);

COMMENT ON TABLE public.job_herzschlag IS
  'Herzschlag geplanter Jobs (Plan Fingerabdruck S4): letzter Schreiblauf, Kennzahlen, letzte Wochenmail. Nur service_role.';

ALTER TABLE public.job_herzschlag ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.job_herzschlag FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.job_herzschlag TO service_role;

COMMIT;

-- ── Kontrolle (erwartet: 4 Zeilen „ok“) ─────────────────────────────────────────────────────────────────────────────
SELECT CASE WHEN to_regclass('public.job_herzschlag') IS NOT NULL THEN 'ok' ELSE 'FEHLER' END || ' – Tabelle job_herzschlag da'
UNION ALL
SELECT CASE WHEN (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.job_herzschlag'::regclass)
            THEN 'ok' ELSE 'FEHLER' END || ' – Zeilensicherheit an'
UNION ALL
SELECT CASE WHEN NOT has_table_privilege('anon', 'public.job_herzschlag', 'SELECT')
                 AND NOT has_table_privilege('authenticated', 'public.job_herzschlag', 'SELECT')
            THEN 'ok' ELSE 'FEHLER' END || ' – öffentlicher Schlüssel und Nutzer lesen nichts'
UNION ALL
SELECT CASE WHEN has_table_privilege('service_role', 'public.job_herzschlag', 'INSERT')
                 AND has_table_privilege('service_role', 'public.job_herzschlag', 'UPDATE')
            THEN 'ok' ELSE 'FEHLER' END || ' – Dienst-Schlüssel schreibt';
