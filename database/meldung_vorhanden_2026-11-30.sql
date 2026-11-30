-- meldung_vorhanden_2026-11-30.sql – DiesDasDüsseldorf
-- Meldungen, deren Event schon im Kalender steht (Wunsch des Auftraggebers 30.11.2026): Das Dashboard schließt sie mit
-- dem neuen Status 'vorhanden' ab, verknüpft sie mit dem bestehenden Event (event_id) und setzt mail_status = 'offen'.
-- pipeline/meldung_mail.py schickt dann eine Danke-Mail mit dem Link zum bestehenden Event (Art 'vorhanden').
--
-- REIHENFOLGE: Dieses Skript VOR dem Deploy ausführen (der neue Button schreibt sonst einen unbekannten Status).
-- Wiederholbar.

BEGIN;

-- Status 'vorhanden' zulassen (die Regel stammt aus CREATE TABLE in meldungen_newsletter_2026-11-05.sql)
ALTER TABLE public.event_meldungen DROP CONSTRAINT IF EXISTS event_meldungen_status_check;
ALTER TABLE public.event_meldungen ADD CONSTRAINT event_meldungen_status_check
    CHECK (status IN ('neu', 'freigegeben', 'abgelehnt', 'vorhanden'));

-- Mail-Job: auch 'vorhanden' anschreiben und die Art mitliefern. Neue Rückgabespalte → Funktion neu anlegen.
DROP FUNCTION IF EXISTS public.meldung_mail_beanspruchen(integer);
CREATE FUNCTION public.meldung_mail_beanspruchen(p_anzahl INTEGER)
RETURNS TABLE (
    id UUID, kontakt_email TEXT, kontakt_name TEXT, kontakt_rolle TEXT,
    titel TEXT, datum DATE, datum_bis DATE, uhrzeit TIME, ort TEXT, kategorie TEXT, slug TEXT, event_id UUID,
    art TEXT
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    UPDATE public.event_meldungen m
    SET mail_status = 'entfallen', mail_beansprucht_am = NULL
    WHERE m.mail_status = 'offen'
      AND (m.mail_beansprucht_am IS NULL OR m.mail_beansprucht_am < now() - interval '30 minutes')
      AND NOT EXISTS (
          SELECT 1 FROM public.events e
          WHERE e.id = m.event_id AND e.abgelehnt = false
            AND coalesce(e.datum_bis, e.datum) >= (now() AT TIME ZONE 'Europe/Berlin')::date
      );

    UPDATE public.event_meldungen m
    SET mail_status = 'fehler', mail_beansprucht_am = NULL
    WHERE m.mail_status = 'offen' AND m.mail_versuche >= 3
      AND m.mail_beansprucht_am < now() - interval '30 minutes';

    WITH gewaehlt AS (
        SELECT o.id
        FROM public.event_meldungen o
        JOIN public.events oe ON oe.id = o.event_id
        WHERE o.status IN ('freigegeben', 'vorhanden') AND o.mail_status = 'offen' AND o.mail_versuche < 3
          AND (o.mail_beansprucht_am IS NULL OR o.mail_beansprucht_am < now() - interval '30 minutes')
          AND oe.abgelehnt = false
          AND coalesce(oe.datum_bis, oe.datum) >= (now() AT TIME ZONE 'Europe/Berlin')::date
        ORDER BY o.bearbeitet_am
        LIMIT greatest(1, least(p_anzahl, 100))
        FOR UPDATE OF o SKIP LOCKED
    ), beansprucht AS (
        UPDATE public.event_meldungen m
        SET mail_beansprucht_am = now(), mail_versuche = m.mail_versuche + 1
        FROM gewaehlt g
        WHERE m.id = g.id
        RETURNING m.id, m.kontakt_email, m.kontakt_name, m.kontakt_rolle, m.event_id, m.status
    )
    SELECT b.id, b.kontakt_email, b.kontakt_name, b.kontakt_rolle,
           e.titel, e.datum, e.datum_bis, e.uhrzeit, e.ort, e.kategorie, e.slug, e.id,
           CASE WHEN b.status = 'vorhanden' THEN 'vorhanden' ELSE 'veroeffentlicht' END
    FROM beansprucht b
    JOIN public.events e ON e.id = b.event_id;
$$;

ALTER FUNCTION public.meldung_mail_beanspruchen(integer) OWNER TO postgres;
REVOKE EXECUTE ON FUNCTION public.meldung_mail_beanspruchen(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.meldung_mail_beanspruchen(integer) TO service_role;

COMMIT;


-- ── Kontrolle ────────────────────────────────────────────────────────────────
-- Erwartet: pruefregel enthält 'vorhanden'; die Funktion hat anon_darf = false und authenticated_darf = false;
-- rueckgabe endet mit „art text“.
SELECT 'pruefregel' AS art, pg_get_constraintdef(c.oid) AS wert, NULL::boolean AS anon_darf, NULL::boolean AS authenticated_darf
FROM pg_constraint c WHERE c.conname = 'event_meldungen_status_check'
UNION ALL
SELECT 'funktion', p.proname, has_function_privilege('anon', p.oid, 'EXECUTE'), has_function_privilege('authenticated', p.oid, 'EXECUTE')
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'meldung_mail_beanspruchen'
UNION ALL
SELECT 'rueckgabe', pg_get_function_result(p.oid), NULL, NULL
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND p.proname = 'meldung_mail_beanspruchen';
