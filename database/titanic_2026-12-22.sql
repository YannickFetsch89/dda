-- Plan Scraper-Nachlauf (docs/plan-scraper-nachlauf-2026-12-22.md), Schritt 7 (E1, F1): Titanic als eine Ausstellung.
-- Wiederholbar. Projekt dqckcszxoyaxiwwcgxxk (DDA), nicht Ein.Blick.
--
-- ERST NACH DEM SCRAPER-LAUF AUSFÜHREN, der die Titanic als Laufzeit gespeichert hat (regulär 25.12.2026). Vorher
-- findet Teil 1 keine Laufzeit-Zeile, Teil 2 ändert nichts, und die Kontrolle meldet „Laufzeit-Zeile fehlt“.
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle
-- (der Editor zeigt nur das Ergebnis der letzten Anweisung).
--
-- Hintergrund: „Titanic: Eine Immersive Reise“ (Story Hall) hat bei VisitDüsseldorf nur Zeitfenster-Termine, keine
-- Öffnungsregeln – bisher eine Tageszeile je Tag (am 22.12.: 91 bis 04.04.2027, dazu Kopien von PRINZ und Kulturportal).
-- Seit Schritt 7 liefert der Scraper eine Zeile mit Laufzeit und dem Hinweis „Zeitfenster-Tickets“. Die
-- Tageszeilen-SQL greift hier nicht (Hinweis ohne Uhrzeit, wechselnde Zeiten). Diese Datei:
--   - blendet alle sichtbaren Titanic-Tageszeilen von VisitDüsseldorf, PRINZ und Kulturportal aus (Titel beginnt mit
--     „Titanic: Eine Immersive Reise“, eintägig, Tag bis zum Ende der Laufzeit – auch vergangene) + 301 auf die
--     Laufzeit; Weiterleitungen auf eine dieser Zeilen zeigen danach direkt auf die Laufzeit;
--   - setzt den Beginn der Laufzeit auf den frühesten Tag dieser Zeilen (Toubiz nennt nur den nächsten Termin; am
--     22.12. war der früheste bekannte Tag der 02.12.) und die Unterkategorie „ausstellungen“ – beides nur, wenn die
--     Redaktion das Feld nicht selbst gesetzt hat.
-- Die Laufzeit-Zeile: sichtbar, VisitDüsseldorf, Seite …-b0fca5d857, datum_bis nach datum, ohne Uhrzeit.
-- Rückweg: abgelehnt = false für die Zeilen aus Teil 1, ihre Einträge in event_seo_entscheidungen löschen; Beginn und
-- Unterkategorie im Admin.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
WITH laufzeit AS (
  SELECT l.id, l.datum, l.datum_bis, l.slug, l.kategorie, l.unterkategorie, l.redaktion_felder
  FROM public.events l
  WHERE l.abgelehnt = false AND l.quelle_name = 'VisitDüsseldorf'
    AND l.quelle_url = 'https://www.visitduesseldorf.de/event/titanic-eine-immersive-reise-b0fca5d857'
    AND l.datum_bis > l.datum AND l.uhrzeit IS NULL
  ORDER BY l.datum, l.erstellt_am LIMIT 1
)
SELECT 'Laufzeit' AS art, l.datum::text || '–' || l.datum_bis::text AS tage, l.unterkategorie AS info, count(*) OVER () AS anzahl
FROM laufzeit l
UNION ALL
SELECT 'Tageszeile ' || k.quelle_name, min(k.datum)::text || '–' || max(k.datum)::text, string_agg(DISTINCT k.titel, ' / '),
       count(*)
FROM public.events k, laufzeit l
WHERE k.abgelehnt = false AND k.id <> l.id
  AND k.quelle_name IN ('VisitDüsseldorf', 'PRINZ.de Düsseldorf', 'Kulturportal Düsseldorf')
  AND lower(k.titel) LIKE 'titanic: eine immersive reise%'
  AND (k.datum_bis IS NULL OR k.datum_bis <= k.datum) AND k.datum <= l.datum_bis
GROUP BY k.quelle_name;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
-- Ohne temporäre Tabelle: jede Anweisung bestimmt Laufzeit und Tageszeilen selbst (WITH …), damit es egal ist, ob der
-- Editor Teil 2 als Ganzes oder Anweisung für Anweisung ausführt. Darum wird erst ganz am Ende ausgeblendet (die
-- Tageszeilen werden über abgelehnt = false gefunden).
BEGIN;

WITH titanic_laufzeit AS (
  SELECT l.id, l.datum, l.datum_bis,
         '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug AS ziel
  FROM public.events l
  WHERE l.abgelehnt = false AND l.quelle_name = 'VisitDüsseldorf'
    AND l.quelle_url = 'https://www.visitduesseldorf.de/event/titanic-eine-immersive-reise-b0fca5d857'
    AND l.datum_bis > l.datum AND l.uhrzeit IS NULL
  ORDER BY l.datum, l.erstellt_am LIMIT 1
),
titanic_kopie AS (
  SELECT k.id, k.slug, k.datum,
         '/event/' || CASE WHEN lower(k.kategorie) = 'family' THEN 'familie' ELSE lower(k.kategorie) END || '/' || k.slug AS pfad
  FROM public.events k, titanic_laufzeit l
  WHERE k.abgelehnt = false AND k.id <> l.id
    AND k.quelle_name IN ('VisitDüsseldorf', 'PRINZ.de Düsseldorf', 'Kulturportal Düsseldorf')
    AND lower(k.titel) LIKE 'titanic: eine immersive reise%'
    AND (k.datum_bis IS NULL OR k.datum_bis <= k.datum) AND k.datum <= l.datum_bis
)
UPDATE public.events e SET datum = k.frueh
FROM (SELECT min(datum) AS frueh FROM titanic_kopie) k, titanic_laufzeit l
WHERE e.id = l.id AND k.frueh < e.datum AND NOT ('datum' = ANY (COALESCE(e.redaktion_felder, '{}')));

WITH titanic_laufzeit AS (
  SELECT l.id, l.datum, l.datum_bis,
         '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug AS ziel
  FROM public.events l
  WHERE l.abgelehnt = false AND l.quelle_name = 'VisitDüsseldorf'
    AND l.quelle_url = 'https://www.visitduesseldorf.de/event/titanic-eine-immersive-reise-b0fca5d857'
    AND l.datum_bis > l.datum AND l.uhrzeit IS NULL
  ORDER BY l.datum, l.erstellt_am LIMIT 1
)
UPDATE public.events e SET unterkategorie = 'ausstellungen'
FROM titanic_laufzeit l
WHERE e.id = l.id AND e.unterkategorie IS DISTINCT FROM 'ausstellungen'
  AND NOT ('unterkategorie' = ANY (COALESCE(e.redaktion_felder, '{}')));

WITH titanic_laufzeit AS (
  SELECT l.id, l.datum, l.datum_bis,
         '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug AS ziel
  FROM public.events l
  WHERE l.abgelehnt = false AND l.quelle_name = 'VisitDüsseldorf'
    AND l.quelle_url = 'https://www.visitduesseldorf.de/event/titanic-eine-immersive-reise-b0fca5d857'
    AND l.datum_bis > l.datum AND l.uhrzeit IS NULL
  ORDER BY l.datum, l.erstellt_am LIMIT 1
),
titanic_kopie AS (
  SELECT k.id, k.slug, k.datum,
         '/event/' || CASE WHEN lower(k.kategorie) = 'family' THEN 'familie' ELSE lower(k.kategorie) END || '/' || k.slug AS pfad
  FROM public.events k, titanic_laufzeit l
  WHERE k.abgelehnt = false AND k.id <> l.id
    AND k.quelle_name IN ('VisitDüsseldorf', 'PRINZ.de Düsseldorf', 'Kulturportal Düsseldorf')
    AND lower(k.titel) LIKE 'titanic: eine immersive reise%'
    AND (k.datum_bis IS NULL OR k.datum_bis <= k.datum) AND k.datum <= l.datum_bis
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT k.id, k.slug, 'weiterleiten', l.ziel FROM titanic_kopie k, titanic_laufzeit l
ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();

-- Ketten auflösen: Weiterleitungen auf eine Tageszeile zeigen direkt auf die Laufzeit
WITH titanic_laufzeit AS (
  SELECT l.id, l.datum, l.datum_bis,
         '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug AS ziel
  FROM public.events l
  WHERE l.abgelehnt = false AND l.quelle_name = 'VisitDüsseldorf'
    AND l.quelle_url = 'https://www.visitduesseldorf.de/event/titanic-eine-immersive-reise-b0fca5d857'
    AND l.datum_bis > l.datum AND l.uhrzeit IS NULL
  ORDER BY l.datum, l.erstellt_am LIMIT 1
),
titanic_kopie AS (
  SELECT k.id, k.slug, k.datum,
         '/event/' || CASE WHEN lower(k.kategorie) = 'family' THEN 'familie' ELSE lower(k.kategorie) END || '/' || k.slug AS pfad
  FROM public.events k, titanic_laufzeit l
  WHERE k.abgelehnt = false AND k.id <> l.id
    AND k.quelle_name IN ('VisitDüsseldorf', 'PRINZ.de Düsseldorf', 'Kulturportal Düsseldorf')
    AND lower(k.titel) LIKE 'titanic: eine immersive reise%'
    AND (k.datum_bis IS NULL OR k.datum_bis <= k.datum) AND k.datum <= l.datum_bis
)
UPDATE public.event_seo_entscheidungen x SET ziel = l.ziel, entschieden_am = now()
FROM titanic_kopie k, titanic_laufzeit l
WHERE x.aktion = 'weiterleiten' AND x.ziel = k.pfad AND x.event_id <> k.id;

-- Zuletzt ausblenden
WITH titanic_laufzeit AS (
  SELECT l.id, l.datum, l.datum_bis,
         '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug AS ziel
  FROM public.events l
  WHERE l.abgelehnt = false AND l.quelle_name = 'VisitDüsseldorf'
    AND l.quelle_url = 'https://www.visitduesseldorf.de/event/titanic-eine-immersive-reise-b0fca5d857'
    AND l.datum_bis > l.datum AND l.uhrzeit IS NULL
  ORDER BY l.datum, l.erstellt_am LIMIT 1
),
titanic_kopie AS (
  SELECT k.id, k.slug, k.datum,
         '/event/' || CASE WHEN lower(k.kategorie) = 'family' THEN 'familie' ELSE lower(k.kategorie) END || '/' || k.slug AS pfad
  FROM public.events k, titanic_laufzeit l
  WHERE k.abgelehnt = false AND k.id <> l.id
    AND k.quelle_name IN ('VisitDüsseldorf', 'PRINZ.de Düsseldorf', 'Kulturportal Düsseldorf')
    AND lower(k.titel) LIKE 'titanic: eine immersive reise%'
    AND (k.datum_bis IS NULL OR k.datum_bis <= k.datum) AND k.datum <= l.datum_bis
)
UPDATE public.events e SET abgelehnt = true FROM titanic_kopie k WHERE e.id = k.id;

COMMIT;

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
WITH laufzeit AS (
  SELECT l.id, l.datum, l.datum_bis, l.unterkategorie, l.redaktion_felder,
         '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug AS ziel
  FROM public.events l
  WHERE l.abgelehnt = false AND l.quelle_name = 'VisitDüsseldorf'
    AND l.quelle_url = 'https://www.visitduesseldorf.de/event/titanic-eine-immersive-reise-b0fca5d857'
    AND l.datum_bis > l.datum AND l.uhrzeit IS NULL
  ORDER BY l.datum, l.erstellt_am LIMIT 1
)
SELECT 'Laufzeit-Zeile vorhanden' AS pruefung,
       CASE WHEN (SELECT count(*) FROM laufzeit) = 1 THEN 'ok'
            ELSE 'Laufzeit-Zeile fehlt – erst nach dem Scraper-Lauf ausführen' END AS ergebnis
UNION ALL
SELECT 'Keine sichtbaren Titanic-Tageszeilen',
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' sichtbar – Teil 2 erneut ausführen' END
FROM public.events k, laufzeit l
WHERE k.abgelehnt = false AND k.id <> l.id
  AND k.quelle_name IN ('VisitDüsseldorf', 'PRINZ.de Düsseldorf', 'Kulturportal Düsseldorf')
  AND lower(k.titel) LIKE 'titanic: eine immersive reise%'
  AND (k.datum_bis IS NULL OR k.datum_bis <= k.datum) AND k.datum <= l.datum_bis
UNION ALL
SELECT 'Beginn früh, Unterkategorie ausstellungen',
       CASE WHEN l.datum <= DATE '2026-12-02' AND (l.unterkategorie = 'ausstellungen'
                 OR 'unterkategorie' = ANY (COALESCE(l.redaktion_felder, '{}'))) THEN 'ok'
            ELSE 'Beginn ' || l.datum || ', Unterkategorie ' || COALESCE(l.unterkategorie, '–') || ' – bitte ansehen' END
FROM laufzeit l
UNION ALL
SELECT 'Keine Weiterleitung auf eine Titanic-Tageszeile',
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' Ketten – Teil 2 erneut ausführen' END
FROM public.event_seo_entscheidungen x
JOIN public.events w ON x.ziel = '/event/' || CASE WHEN lower(w.kategorie) = 'family' THEN 'familie' ELSE lower(w.kategorie) END || '/' || w.slug
WHERE x.aktion = 'weiterleiten' AND w.abgelehnt = true AND lower(w.titel) LIKE 'titanic: eine immersive reise%';
