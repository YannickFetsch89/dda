-- social_takt_2026-11-30.sql – DiesDasDüsseldorf
-- Plan docs/plan-social-2026-11-25.md, Schritt 8 (E9): Takt alle 5 Minuten aus Supabase (pg_cron + pg_net).
--
-- ERST NACH DEM DEPLOY ausführen (die Route /api/intern/social-takt muss live sein) und erst, wenn der
-- Takt-Schlüssel im Vault liegt (Anleitung docs/social-schritt8-anleitung-2026-11-30.md, Teil C).
-- Der Schlüssel steht NICHT in dieser Datei: Er wird einmal mit vault.create_secret() angelegt (Anleitung) und hier
-- nur über vault.decrypted_secrets gelesen – bei jedem Aufruf neu, ein Wechsel des Schlüssels braucht kein neues SQL.
--
-- Wiederholbar. Rückgängig: SELECT cron.unschedule('social-takt');
--
-- pg_net legt die Anfrage nur kurz in net.http_request_queue ab (wird nach dem Senden gelöscht). In
-- net._http_response stehen Status und Antwort (der Takt-Bericht mit Zahlen), nicht die Anfrage-Köpfe.
-- Der Modus (aus/vorschau/an) steht in social_einstellungen; im Modus „aus“ oder „vorschau“ räumt der Takt nur auf.

-- 1. Erweiterungen (in Supabase vorhanden, hier nur eingeschaltet)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 2. Alten Job gleichen Namens entfernen (wiederholbar)
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'social-takt';

-- 3. Job anlegen: alle 5 Minuten POST an die Takt-Route, Schlüssel nur im Kopf x-social-schluessel.
--    Ohne Schlüssel im Vault wird nichts gesendet. Zeitlimit 60 s (die Route arbeitet höchstens 45 s).
SELECT cron.schedule(
    'social-takt',
    '*/5 * * * *',
    $job$
    SELECT net.http_post(
        url := 'https://diesdas.events/api/intern/social-takt',
        headers := jsonb_build_object(
            'Content-Type', 'application/json',
            'x-social-schluessel', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'social_takt_schluessel' LIMIT 1)
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 60000
    )
    WHERE EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'social_takt_schluessel');
    $job$
);

-- 4. Kontrolle (jede Zeile soll „ok“ zeigen)
SELECT 'pg_cron eingeschaltet' AS pruefung,
       CASE WHEN EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN 'ok' ELSE 'FEHLER' END AS ergebnis
UNION ALL
SELECT 'pg_net eingeschaltet',
       CASE WHEN EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Takt-Schlüssel im Vault',
       CASE WHEN EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'social_takt_schluessel'
                                                               AND length(decrypted_secret) >= 32) THEN 'ok' ELSE 'FEHLER (Teil C)' END
UNION ALL
SELECT 'Job social-takt alle 5 Minuten',
       CASE WHEN EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'social-takt' AND schedule = '*/5 * * * *' AND active)
            THEN 'ok' ELSE 'FEHLER' END;

-- 5. Nach 10 Minuten (eigene Abfrage): Antworten der Takt-Route – erwartet Status 200, Inhalt mit "modus".
--    Status 404 = Schlüssel im Vault passt nicht zu SOCIAL_TAKT_SCHLUESSEL auf dem Server.
-- SELECT id, status_code, left(content, 200) AS antwort, created
-- FROM net._http_response ORDER BY created DESC LIMIT 5;
-- SELECT status, return_message, start_time FROM cron.job_run_details
-- WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'social-takt') ORDER BY start_time DESC LIMIT 5;
