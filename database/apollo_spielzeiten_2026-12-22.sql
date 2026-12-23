-- Plan Scraper-Nachlauf (docs/plan-scraper-nachlauf-2026-12-22.md), Schritt 3 / E2 / E5: mehrfache Apollo-Spielzeiten.
-- Wiederholbar. Projekt dqckcszxoyaxiwwcgxxk (DDA), nicht Ein.Blick.
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle
-- (der Editor zeigt nur das Ergebnis der letzten Anweisung).
--
-- Hintergrund: scraper/tier2/apollo_variete.py setzte den Beginn laufender Shows auf „heute“; jeder Lauf legte eine
-- weitere Zeile an („Leise rieselt der Schmäh“: Beginn 30.11., 20.12., 22.12., je bis 10.01.). Seit dem Fix nimmt der
-- Scraper den echten Beginn, und der Speicherpfad erkennt die Laufzeit derselben Seite wieder (E2, frühester Beginn).
-- Diese Datei räumt die vorhandenen Mehrfachzeilen auf: Je Quelle, Seite und Titel (ohne Satzzeichen) bleibt die
-- sichtbare Laufzeit mit dem frühesten Beginn (bei Gleichstand die ältere); jede weitere, die sich mit ihr überschneidet,
-- wird ausgeblendet und per 301 auf sie umgeleitet. Getrennte Termine derselben Seite (Probe 22.12.: „Wein am Rhein“,
-- Event-Meldung, Juni und August) und andere Shows unter derselben Adresse bleiben unberührt
-- (event_seo_entscheidungen, wie die Dubletten-SQLs). Gilt für alle Quellen, nicht nur das Apollo – am 22.12. gab es
-- Mehrfachzeilen nur beim Apollo und bei der Tonhalle (die Tonhalle räumt tonhalle_reihen_2026-12-22.sql auf, sie
-- ist deshalb hier ausgenommen).
-- Rückweg: abgelehnt = false und den Eintrag in event_seo_entscheidungen löschen.

-- ── Teil 1: ansehen (nur lesen) – erwartet am 22.12.: 2 Zeilen, beide „Leise rieselt der Schmäh“ ──────────────────
WITH laufzeit AS (
  SELECT e.id, e.slug, e.kategorie, e.titel, e.datum, e.datum_bis, e.uhrzeit, e.quelle_name,
         row_number() OVER w AS nr, first_value(e.id) OVER w AS bleibt_id
  FROM public.events e
  WHERE e.abgelehnt = false AND e.datum_bis > e.datum AND e.datum_bis >= CURRENT_DATE
    AND e.quelle_name <> 'Tonhalle Düsseldorf' AND COALESCE(e.quelle_url, '') <> ''
  WINDOW w AS (PARTITION BY e.quelle_name, e.quelle_url, regexp_replace(lower(e.titel), '[^a-z0-9äöüß]', '', 'g')
               ORDER BY e.datum, e.erstellt_am, e.id)
),
treffer AS (
  SELECT l.id AS weg_id, l.slug AS weg_slug, l.quelle_name, l.titel, l.datum, l.datum_bis, l.uhrzeit,
         b.datum AS bleibt_datum, '/event/' || b.kategorie || '/' || b.slug AS ziel
  FROM laufzeit l JOIN laufzeit b ON b.id = l.bleibt_id
  WHERE l.nr > 1 AND l.datum <= b.datum_bis AND l.datum_bis >= b.datum
)
SELECT quelle_name, titel, datum, datum_bis, uhrzeit, bleibt_datum, ziel FROM treffer ORDER BY quelle_name, titel, datum;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
WITH laufzeit AS (
  SELECT e.id, e.slug, e.kategorie, e.titel, e.datum, e.datum_bis, e.uhrzeit, e.quelle_name,
         row_number() OVER w AS nr, first_value(e.id) OVER w AS bleibt_id
  FROM public.events e
  WHERE e.abgelehnt = false AND e.datum_bis > e.datum AND e.datum_bis >= CURRENT_DATE
    AND e.quelle_name <> 'Tonhalle Düsseldorf' AND COALESCE(e.quelle_url, '') <> ''
  WINDOW w AS (PARTITION BY e.quelle_name, e.quelle_url, regexp_replace(lower(e.titel), '[^a-z0-9äöüß]', '', 'g')
               ORDER BY e.datum, e.erstellt_am, e.id)
),
treffer AS (
  SELECT l.id AS weg_id, l.slug AS weg_slug, l.quelle_name, l.titel, l.datum, l.datum_bis, l.uhrzeit,
         b.datum AS bleibt_datum, '/event/' || b.kategorie || '/' || b.slug AS ziel
  FROM laufzeit l JOIN laufzeit b ON b.id = l.bleibt_id
  WHERE l.nr > 1 AND l.datum <= b.datum_bis AND l.datum_bis >= b.datum
),
ausgeblendet AS (
  UPDATE public.events e SET abgelehnt = true FROM treffer t WHERE e.id = t.weg_id RETURNING e.id
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT t.weg_id, t.weg_slug, 'weiterleiten', t.ziel FROM treffer t JOIN ausgeblendet a ON a.id = t.weg_id
ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
WITH laufzeit AS (
  SELECT e.id, e.slug, e.kategorie, e.titel, e.datum, e.datum_bis, e.uhrzeit, e.quelle_name,
         row_number() OVER w AS nr, first_value(e.id) OVER w AS bleibt_id
  FROM public.events e
  WHERE e.abgelehnt = false AND e.datum_bis > e.datum AND e.datum_bis >= CURRENT_DATE
    AND e.quelle_name <> 'Tonhalle Düsseldorf' AND COALESCE(e.quelle_url, '') <> ''
  WINDOW w AS (PARTITION BY e.quelle_name, e.quelle_url, regexp_replace(lower(e.titel), '[^a-z0-9äöüß]', '', 'g')
               ORDER BY e.datum, e.erstellt_am, e.id)
),
treffer AS (
  SELECT l.id AS weg_id, l.slug AS weg_slug, l.quelle_name, l.titel, l.datum, l.datum_bis, l.uhrzeit,
         b.datum AS bleibt_datum, '/event/' || b.kategorie || '/' || b.slug AS ziel
  FROM laufzeit l JOIN laufzeit b ON b.id = l.bleibt_id
  WHERE l.nr > 1 AND l.datum <= b.datum_bis AND l.datum_bis >= b.datum
)
SELECT 'Keine überschneidenden Laufzeiten derselben Seite' AS pruefung,
       CASE WHEN (SELECT count(*) FROM treffer) = 0 THEN 'ok'
            ELSE (SELECT count(*) FROM treffer) || ' Zeilen übrig – Teil 2 erneut ausführen' END AS ergebnis
UNION ALL
SELECT 'Leise rieselt der Schmäh (Apollo)',
       CASE WHEN count(*) = 1 THEN 'ok' ELSE count(*) || ' sichtbare Laufzeiten – bitte ansehen' END
FROM public.events e
WHERE e.abgelehnt = false AND e.quelle_name = 'Roncalli''s Apollo Varieté' AND e.titel = 'Leise rieselt der Schmäh'
  AND e.datum_bis > e.datum AND e.datum_bis >= CURRENT_DATE
UNION ALL
SELECT 'Wein am Rhein (Juni und August) bleibt',
       CASE WHEN count(*) >= 2 THEN 'ok' ELSE count(*) || ' sichtbar – bitte ansehen' END
FROM public.events e
WHERE e.abgelehnt = false AND e.titel = 'Wein am Rhein' AND e.datum_bis > e.datum AND e.datum_bis >= CURRENT_DATE;
