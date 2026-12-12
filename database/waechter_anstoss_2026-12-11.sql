-- waechter_anstoss_2026-12-11.sql – DiesDasDüsseldorf
-- Plan docs/plan-server-ausfallsicherheit-2026-12-11.md, Teil A, Schritt A1.
--
-- Was diese Datei macht:
--   Supabase prüft alle 5 Minuten selbst, ob https://diesdas.events antwortet (pg_cron + pg_net), und merkt sich jede
--   Prüfung in public.waechter_pruefungen. Sind die zwei neuesten abgeschlossenen Prüfungen fehlgeschlagen, startet
--   Supabase den Website-Wächter auf GitHub (workflow_dispatch für .github/workflows/waechter.yml) – höchstens einmal
--   je 15 Minuten. So hängt der Neustart nicht mehr davon ab, ob GitHub seine geplanten Läufe ausführt.
--
-- Projekt: dqckcszxoyaxiwwcgxxk (DiesDasDüsseldorf) – NICHT Ein.Blick.
-- Wiederholbar: Ja. Tabellen bleiben erhalten, Funktionen und Jobs werden ersetzt.
-- Reihenfolge: (A2) diese Datei ausführen → Prüfungen laufen ab sofort, Anstöße noch nicht.
--              (A3) GitHub-Token anlegen und in den Vault legen (Anleitung unten) → ab dann sind Anstöße möglich.
--              (A4) Probe mit den Vorlagen in Abschnitt 8.
--
-- ─── A3: GitHub-Token anlegen (Auftraggeber) ─────────────────────────────────────────────────────────────────────
--   1. github.com → Profilbild oben rechts → Settings → ganz unten links „Developer settings“
--      → Personal access tokens → Fine-grained tokens → „Generate new token“.
--   2. Token name: dda-waechter-supabase · Expiration: Custom → heute + 366 Tage (Datum notieren!)
--      · Resource owner: YannickFetsch89 · Repository access: „Only select repositories“ → dda.
--   3. Permissions → Repository permissions → Actions: „Read and write“. Sonst nichts (Metadata: Read kommt von selbst).
--   4. „Generate token“, Token kopieren und hier im SQL-Editor einmal ausführen (Wert nie in den Chat):
--        SELECT vault.create_secret('HIER_DEN_TOKEN_EINFUEGEN', 'github_waechter_token', 'Website-Wächter-Anstoß (Plan Ausfallsicherheit)');
--   5. Ablaufdatum an Claude melden (kommt als Termin in CLAUDE.md, 14 Tage vorher erneuern).
--
-- ─── Token wechseln (ohne neues SQL) ────────────────────────────────────────────────────────────────────────────
--   SELECT vault.update_secret((SELECT id FROM vault.secrets WHERE name = 'github_waechter_token'), 'NEUER_TOKEN');
--
-- ─── Notaus ─────────────────────────────────────────────────────────────────────────────────────────────────────
--   Nur Anstöße stoppen (Prüfungen laufen weiter):
--     DELETE FROM vault.secrets WHERE name = 'github_waechter_token';
--   Alles stoppen:
--     SELECT cron.unschedule('waechter-pruefen'); SELECT cron.unschedule('waechter-anstossen');
--
-- ─── Sicherheit ─────────────────────────────────────────────────────────────────────────────────────────────────
--   Das Token steht nie in dieser Datei und nie in einer Tabelle. Es wird nur beim Anstoß aus vault.decrypted_secrets
--   gelesen. Solange die Anfrage in net.http_request_queue wartet (Sekunden), sind ihre Kopfzeilen für Datenbank-Rollen
--   mit pg_net-Zugriff lesbar – wie beim Takt-Schlüssel (social_takt_2026-11-30.sql). Das Token darf deshalb nur
--   „Actions: Read and write“ für dieses eine Repo. Die Funktionen sind nur für postgres ausführbar (nicht über /rpc).

-- 1. Erweiterungen (in Supabase vorhanden, hier nur eingeschaltet)
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 2. Tabellen (persistent – net._http_response ist UNLOGGED und wird nach 6 Stunden geleert)
CREATE TABLE IF NOT EXISTS public.waechter_pruefungen (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    zeit          TIMESTAMPTZ NOT NULL DEFAULT now(),
    request_id    BIGINT,                          -- ID aus net.http_get
    status_code   INTEGER,                         -- HTTP-Status der Website (200 = gesund)
    timed_out     BOOLEAN,
    fehler        TEXT,                            -- Fehlertext von pg_net (höchstens 300 Zeichen) oder 'keine Antwort'
    abgeschlossen BOOLEAN NOT NULL DEFAULT false   -- Ergebnis da oder nach 2 Minuten als 'keine Antwort' gewertet
);
CREATE INDEX IF NOT EXISTS waechter_pruefungen_zeit_idx  ON public.waechter_pruefungen (zeit DESC, id DESC);
CREATE INDEX IF NOT EXISTS waechter_pruefungen_offen_idx ON public.waechter_pruefungen (request_id) WHERE NOT abgeschlossen;

CREATE TABLE IF NOT EXISTS public.waechter_anstoesse (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    zeit          TIMESTAMPTZ NOT NULL DEFAULT now(),
    grund         TEXT NOT NULL CHECK (grund IN ('ausfall', 'test', 'fehler')),
    request_id    BIGINT,                          -- ID aus net.http_post (fehlt bei grund = 'fehler')
    http_status   INTEGER,                         -- Antwort von GitHub, erwartet 204
    meldung       TEXT,                            -- höchstens 300 Zeichen Antwort von GitHub bzw. SQLSTATE; nie Kopfzeilen
    abgeschlossen BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS waechter_anstoesse_zeit_idx ON public.waechter_anstoesse (grund, zeit DESC);

-- Rechte: lesen darf der Service-Schlüssel (z. B. späteres Cockpit), schreiben nur postgres; anon/authenticated nichts.
ALTER TABLE public.waechter_pruefungen ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waechter_anstoesse  ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.waechter_pruefungen, public.waechter_anstoesse FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.waechter_pruefungen, public.waechter_anstoesse TO service_role;

-- 3. Ergebnisse nachtragen – nur über die eigenen request_ids, fremde Antworten (z. B. social-takt) werden nie gelesen
CREATE OR REPLACE FUNCTION public.waechter_nachtragen()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
    -- Prüfungen mit Antwort abschließen
    UPDATE public.waechter_pruefungen p
       SET status_code   = r.status_code,
           timed_out     = r.timed_out,
           fehler        = left(r.error_msg, 300),
           abgeschlossen = true
      FROM net._http_response r
     WHERE NOT p.abgeschlossen
       AND r.id = p.request_id;

    -- Prüfungen ohne Antwort nach 2 Minuten als Fehlschlag abschließen (pg_net hängt, Antwort verloren).
    -- Abgeschlossene Zeilen werden nie wieder geändert – eine verspätete Antwort ändert nichts.
    UPDATE public.waechter_pruefungen
       SET timed_out     = true,
           fehler        = 'keine Antwort',
           abgeschlossen = true
     WHERE NOT abgeschlossen
       AND zeit < now() - interval '2 minutes';

    -- Anstöße: Antwort von GitHub nachtragen (204 hat keinen Inhalt; bei Fehlern kurze JSON-Meldung von GitHub
    -- bzw. Verbindungsfehler von pg_net – beides ohne Kopfzeilen)
    UPDATE public.waechter_anstoesse a
       SET http_status   = r.status_code,
           meldung       = left(coalesce(nullif(r.content, ''), r.error_msg), 300),
           abgeschlossen = true
      FROM net._http_response r
     WHERE NOT a.abgeschlossen
       AND a.request_id IS NOT NULL
       AND r.id = a.request_id;

    -- Anstöße ohne Antwort nach 10 Minuten sichtbar machen (http_status bleibt leer)
    UPDATE public.waechter_anstoesse
       SET meldung       = 'keine Antwort',
           abgeschlossen = true
     WHERE NOT abgeschlossen
       AND zeit < now() - interval '10 minutes';
END;
$$;

-- 4. Prüfung: robots.txt abrufen (kein Geheimnis nötig – läuft immer), alte Zeilen aufräumen
CREATE OR REPLACE FUNCTION public.waechter_pruefen()
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_request_id BIGINT;
BEGIN
    PERFORM public.waechter_nachtragen();

    -- Dieselbe Adresse, die der Wächter selbst von außen prüft (waechter.yml). Gesendet wird nach dem Commit.
    v_request_id := net.http_get(
        url                  := 'https://diesdas.events/robots.txt',
        timeout_milliseconds := 15000
    );
    INSERT INTO public.waechter_pruefungen (request_id) VALUES (v_request_id);

    -- Aufräumen
    DELETE FROM public.waechter_pruefungen WHERE zeit < now() - interval '7 days';
    DELETE FROM public.waechter_anstoesse  WHERE zeit < now() - interval '90 days';
    -- Eigener Block: Fehlt postgres hier je ein Recht, darf das nie die Prüfung selbst verhindern.
    BEGIN
        DELETE FROM cron.job_run_details
         WHERE end_time < now() - interval '7 days'
           AND jobid IN (SELECT jobid FROM cron.job WHERE jobname IN ('waechter-pruefen', 'waechter-anstossen'));
    EXCEPTION WHEN OTHERS THEN
        NULL;
    END;
END;
$$;

-- 5. Anstoß: bei Ausfall (oder p_test) den Wächter auf GitHub starten
--    Rückgabe: ok | kein-token | gesperrt | sperrfrist | angestossen | fehler
CREATE OR REPLACE FUNCTION public.waechter_anstossen(p_test BOOLEAN DEFAULT false)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_anzahl       INTEGER;
    v_fehlschlaege INTEGER;
    v_anstoss_id   BIGINT;
    v_request_id   BIGINT;
BEGIN
    PERFORM public.waechter_nachtragen();

    -- Die zwei neuesten abgeschlossenen Prüfungen. Weniger als zwei (Kaltstart) = kein Ausfall.
    SELECT count(*),
           count(*) FILTER (WHERE z.status_code IS DISTINCT FROM 200 OR z.timed_out IS TRUE OR z.fehler IS NOT NULL)
      INTO v_anzahl, v_fehlschlaege
      FROM (SELECT status_code, timed_out, fehler
              FROM public.waechter_pruefungen
             WHERE abgeschlossen
             ORDER BY zeit DESC, id DESC
             LIMIT 2) z;

    IF NOT p_test AND NOT (v_anzahl = 2 AND v_fehlschlaege = 2) THEN
        RETURN 'ok';
    END IF;

    -- (1) Ohne Token kein Anstoß (Schalter, wie beim Takt)
    IF NOT EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'github_waechter_token') THEN
        RETURN 'kein-token';
    END IF;

    -- (2) Sperre gegen gleichzeitige Läufe – gehört zur äußeren Transaktion, bleibt bei einem Fehler unten gehalten
    IF NOT pg_try_advisory_xact_lock(hashtext('waechter_anstossen')) THEN
        RETURN 'gesperrt';
    END IF;

    -- (3) + (4) in eigenem Block: wirft http_post oder der Vault einen Fehler, nimmt Postgres den INSERT und den
    -- Eintrag in net.http_request_queue zurück – es geht keine Anfrage an GitHub.
    BEGIN
        IF p_test THEN
            -- Test-Anstöße werden nicht gesperrt und sperren nicht (nur postgres kann sie auslösen)
            INSERT INTO public.waechter_anstoesse (grund) VALUES ('test')
            RETURNING id INTO v_anstoss_id;
        ELSE
            INSERT INTO public.waechter_anstoesse (grund)
            SELECT 'ausfall'
             WHERE NOT EXISTS (SELECT 1
                                 FROM public.waechter_anstoesse
                                WHERE grund = 'ausfall'
                                  AND zeit > now() - interval '15 minutes')
            RETURNING id INTO v_anstoss_id;
            IF v_anstoss_id IS NULL THEN
                RETURN 'sperrfrist';
            END IF;
        END IF;

        v_request_id := net.http_post(
            url     := 'https://api.github.com/repos/YannickFetsch89/dda/actions/workflows/waechter.yml/dispatches',
            body    := '{"ref": "claude/setup-project-structure-5QNOf"}'::jsonb,
            headers := jsonb_build_object(
                'Authorization', 'Bearer ' || (SELECT decrypted_secret
                                                 FROM vault.decrypted_secrets
                                                WHERE name = 'github_waechter_token'
                                                LIMIT 1),
                'Accept', 'application/vnd.github+json',
                'Content-Type', 'application/json',
                'X-GitHub-Api-Version', '2022-11-28',
                'User-Agent', 'dda-waechter'
            ),
            timeout_milliseconds := 10000
        );
        UPDATE public.waechter_anstoesse SET request_id = v_request_id WHERE id = v_anstoss_id;
        RETURN 'angestossen';
    EXCEPTION WHEN OTHERS THEN
        -- Nur der Fehlercode, nie SQLERRM (könnte Teile der Anfrage enthalten). Zählt nicht zur Sperrfrist.
        INSERT INTO public.waechter_anstoesse (grund, meldung, abgeschlossen) VALUES ('fehler', SQLSTATE, true);
        RETURN 'fehler';
    END;
END;
$$;

-- Supabase vergibt EXECUTE für neue Funktionen in public an anon, authenticated und service_role – alles entziehen.
-- Ausführen dürfen danach nur postgres (pg_cron, SQL-Editor).
REVOKE EXECUTE ON FUNCTION public.waechter_nachtragen(), public.waechter_pruefen(), public.waechter_anstossen(BOOLEAN)
    FROM PUBLIC, anon, authenticated, service_role;

-- 6. Jobs (gleichnamige vorher entfernen → wiederholbar). Anstoß 2 Minuten nach jeder Prüfung.
SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname IN ('waechter-pruefen', 'waechter-anstossen');
SELECT cron.schedule('waechter-pruefen',   '*/5 * * * *',    'SELECT public.waechter_pruefen();');
SELECT cron.schedule('waechter-anstossen', '2-57/5 * * * *', 'SELECT public.waechter_anstossen();');

-- 7. Kontrolle (jede Zeile soll „ok“ zeigen; beim Token vor A3 „noch nicht angelegt (A3)“)
SELECT 'pg_cron eingeschaltet' AS pruefung,
       CASE WHEN EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN 'ok' ELSE 'FEHLER' END AS ergebnis
UNION ALL
SELECT 'pg_net eingeschaltet',
       CASE WHEN EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'RLS auf beiden Tabellen',
       CASE WHEN (SELECT count(*) FROM pg_class
                   WHERE oid IN ('public.waechter_pruefungen'::regclass, 'public.waechter_anstoesse'::regclass)
                     AND relrowsecurity) = 2 THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Tabellen für anon/authenticated gesperrt',
       CASE WHEN NOT has_table_privilege('anon', 'public.waechter_pruefungen', 'SELECT')
             AND NOT has_table_privilege('anon', 'public.waechter_anstoesse', 'SELECT')
             AND NOT has_table_privilege('authenticated', 'public.waechter_pruefungen', 'SELECT')
             AND NOT has_table_privilege('authenticated', 'public.waechter_anstoesse', 'SELECT')
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Tabellen für service_role nur lesbar',
       CASE WHEN has_table_privilege('service_role', 'public.waechter_pruefungen', 'SELECT')
             AND has_table_privilege('service_role', 'public.waechter_anstoesse', 'SELECT')
             AND NOT has_table_privilege('service_role', 'public.waechter_pruefungen', 'INSERT,UPDATE,DELETE')
             AND NOT has_table_privilege('service_role', 'public.waechter_anstoesse', 'INSERT,UPDATE,DELETE')
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Funktionen über die API nicht aufrufbar',
       CASE WHEN NOT EXISTS (
                SELECT 1
                  FROM unnest(ARRAY['anon', 'authenticated', 'service_role']) AS rolle(name),
                       unnest(ARRAY['public.waechter_nachtragen()', 'public.waechter_pruefen()',
                                    'public.waechter_anstossen(boolean)']) AS f(sig)
                 WHERE has_function_privilege(rolle.name, f.sig, 'EXECUTE'))
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Job waechter-pruefen alle 5 Minuten',
       CASE WHEN EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'waechter-pruefen'
                                                  AND schedule = '*/5 * * * *' AND active)
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'Job waechter-anstossen 2 Minuten danach',
       CASE WHEN EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'waechter-anstossen'
                                                  AND schedule = '2-57/5 * * * *' AND active)
            THEN 'ok' ELSE 'FEHLER' END
UNION ALL
SELECT 'GitHub-Token im Vault',
       CASE WHEN EXISTS (SELECT 1 FROM vault.decrypted_secrets WHERE name = 'github_waechter_token'
                                                               AND length(decrypted_secret) >= 40)
            THEN 'ok' ELSE 'noch nicht angelegt (A3)' END;

-- 8. Probe (A4) – jeweils einzeln im SQL-Editor ausführen, erst nach A3 (Token im Vault)
--
-- A4.1 Nach 30 Minuten: mindestens fünf abgeschlossene Zeilen mit 200 (die jüngste kann noch offen sein)
-- SELECT id, zeit, status_code, timed_out, fehler, abgeschlossen
--   FROM public.waechter_pruefungen ORDER BY zeit DESC LIMIT 8;
--
-- A4.2 Entscheidung ohne Senden. Jeder Block löscht zuerst die echten Prüfungen und endet mit ROLLBACK – danach ist
--      alles wie vorher, und pg_net sendet nichts (gesendet wird nur nach einem Commit). Zeigt ein Aufruf
--      „gesperrt“, lief gerade der Job: Block einfach noch einmal ausführen.
--
-- Variante a – zwei Fehlschläge: erwartet „angestossen“, danach „sperrfrist“
-- BEGIN;
-- DELETE FROM public.waechter_pruefungen;
-- INSERT INTO public.waechter_pruefungen (request_id, status_code, abgeschlossen) VALUES (-1, 502, true), (-2, 502, true);
-- SELECT public.waechter_anstossen() AS erster_aufruf;
-- SELECT public.waechter_anstossen() AS zweiter_aufruf;
-- ROLLBACK;
--
-- Variante b – eine Prüfung ohne Antwort (3 Minuten alt) + eine 502: erwartet „angestossen“
-- BEGIN;
-- DELETE FROM public.waechter_pruefungen;
-- INSERT INTO public.waechter_pruefungen (zeit, request_id) VALUES (now() - interval '3 minutes', -1);
-- INSERT INTO public.waechter_pruefungen (request_id, status_code, abgeschlossen) VALUES (-2, 502, true);
-- SELECT public.waechter_anstossen() AS ergebnis;
-- ROLLBACK;
--
-- Variante c – eine 502 + eine 200: erwartet „ok“
-- BEGIN;
-- DELETE FROM public.waechter_pruefungen;
-- INSERT INTO public.waechter_pruefungen (request_id, status_code, abgeschlossen) VALUES (-1, 502, true), (-2, 200, true);
-- SELECT public.waechter_anstossen() AS ergebnis;
-- ROLLBACK;
--
-- Variante d – Kaltstart, nur eine Prüfung (502): erwartet „ok“
-- BEGIN;
-- DELETE FROM public.waechter_pruefungen;
-- INSERT INTO public.waechter_pruefungen (request_id, status_code, abgeschlossen) VALUES (-1, 502, true);
-- SELECT public.waechter_anstossen() AS ergebnis;
-- ROLLBACK;
--
-- A4.3 Echter Anstoß (startet einen Wächter-Lauf auf GitHub, der die Website laufend findet): erwartet „angestossen“
-- SELECT public.waechter_anstossen(p_test := true);
-- Nach 1 Minute: erwartet http_status 204. Bei 401/403 Token-Rechte und Vault-Name prüfen, bei 404/422 Workflow/Branch.
-- SELECT id, zeit, grund, http_status, meldung FROM public.waechter_anstoesse ORDER BY id DESC LIMIT 3;
--
-- A4.4 Warteschlange leer: erwartet 0
-- SELECT count(*) FROM net.http_request_queue;
--
-- A4.5 Nach 24 Stunden: erwartet keine Zeile
-- SELECT * FROM public.waechter_anstoesse WHERE grund = 'ausfall';
--
-- Läufe der Jobs (bei Fehlern hier nachsehen):
-- SELECT j.jobname, d.status, d.return_message, d.start_time
--   FROM cron.job_run_details d JOIN cron.job j USING (jobid)
--  WHERE j.jobname IN ('waechter-pruefen', 'waechter-anstossen') ORDER BY d.start_time DESC LIMIT 10;
