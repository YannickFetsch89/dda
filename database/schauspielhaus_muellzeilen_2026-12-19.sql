-- Schauspielhaus: Müllzeile ausblenden, falsche Termin-Links richten (DiesDasDüsseldorf, 19.12.2026)
-- Projekt dqckcszxoyaxiwwcgxxk. Wiederholbar. Kann vor oder nach dem Deploy der Korrektur laufen.
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) allein ausführen, danach Teil 2a, Teil 2b und die Kontrolle (der Editor
-- zeigt nur das Ergebnis der letzten Anweisung).
--
-- Hintergrund: Der Scraper nahm jedes Element mit „performance“ in der Klasse als Termin, auch den Hinweistext der
-- Touchtour – daraus wurde ein Termin „0211. 36 99 11“ (Telefonnummer) mit Link tel:+49211369911. Termine ohne eigene
-- Seite nahmen irgendeinen Link: „HALBZEIT!“ (12.01.) die Startseite, „VOM RAUM ZUM SPIEL“ (28.01.) den Link von
-- „Die Tür“. Seit der Korrektur (scraper/tier2/schauspielhaus.py) zählen nur Vorstellungen (div.performance) und nur
-- Termin-Seiten des Spielplans; ohne eigene Seite gilt die Monatsseite. quelle_url wechselt im Lauf bei gleicher
-- Quelle nicht – deshalb richtet diese Datei die beiden Links, die Quellenliste gleich mit.
-- Rückweg: abgelehnt = false und den Eintrag in event_seo_entscheidungen löschen bzw. die alten Links zurückschreiben.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
SELECT datum, uhrzeit, titel, quelle_url, slug, abgelehnt
FROM public.events
WHERE quelle_name = 'Düsseldorfer Schauspielhaus'
  AND (quelle_url ~ '^(tel|mailto):'
       OR (titel = 'HALBZEIT!' AND datum = '2027-01-12')
       OR (titel = 'VOM RAUM ZUM SPIEL' AND datum = '2027-01-28'))
ORDER BY datum;

-- ── Teil 2a: Müllzeile ausblenden (Telefonnummer als Titel, tel:/mailto:-Link), Seite antwortet mit 410 ──────────────
WITH muell AS (
  UPDATE public.events SET abgelehnt = true
  WHERE quelle_name = 'Düsseldorfer Schauspielhaus' AND quelle_url ~ '^(tel|mailto):'
    AND titel !~ '[[:alpha:]]{3}' AND abgelehnt = false
  RETURNING id, slug
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT id, slug, 'gone', NULL FROM muell
ON CONFLICT (event_id) DO UPDATE SET aktion = 'gone', ziel = NULL, entschieden_am = now();

-- ── Teil 2b: Termine ohne eigene Seite auf die Monatsseite des Spielplans ───────────────────────────────────────────
-- quelle_url und der Schauspielhaus-Eintrag in quellen (alter Link raus, Monatsseite rein, falls noch nicht da)
WITH ziel (titel, datum, alt_url, neu_url) AS (
  VALUES ('HALBZEIT!', DATE '2027-01-12', 'https://www.dhaus.de',
          'https://www.dhaus.de/programm/spielplan/2027-01/'),
         ('VOM RAUM ZUM SPIEL', DATE '2027-01-28', 'https://www.dhaus.de/programm/spielplan/2027-01/die-tuer/3216/',
          'https://www.dhaus.de/programm/spielplan/2027-01/')
)
UPDATE public.events e
SET quelle_url = z.neu_url,
    quellen = (
      SELECT COALESCE(jsonb_agg(q), '[]'::jsonb) FROM jsonb_array_elements(COALESCE(e.quellen, '[]'::jsonb)) q
      WHERE NOT (q->>'name' = 'Düsseldorfer Schauspielhaus' AND rtrim(q->>'url', '/') = rtrim(z.alt_url, '/'))
    ) || CASE WHEN EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(e.quellen, '[]'::jsonb)) q
                           WHERE q->>'name' = 'Düsseldorfer Schauspielhaus' AND q->>'url' = z.neu_url)
              THEN '[]'::jsonb
              ELSE jsonb_build_array(jsonb_build_object('name', 'Düsseldorfer Schauspielhaus', 'url', z.neu_url,
                                                        'rang', 1, 'zuletzt', now())) END
FROM ziel z
WHERE e.quelle_name = 'Düsseldorfer Schauspielhaus' AND e.titel = z.titel AND e.datum = z.datum
  AND e.quelle_url IN (z.alt_url, z.alt_url || '/');

-- ── Kontrolle („ok“-Zeilen) ─────────────────────────────────────────────────────────────────────────────────────────
SELECT 'Müllzeilen ausgeblendet' AS pruefung,
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' noch sichtbar' END AS ergebnis
FROM public.events
WHERE quelle_name = 'Düsseldorfer Schauspielhaus' AND quelle_url ~ '^(tel|mailto):' AND titel !~ '[[:alpha:]]{3}'
  AND abgelehnt = false
UNION ALL
SELECT 'Links auf die Monatsseite',
       CASE WHEN count(*) FILTER (WHERE quelle_url = 'https://www.dhaus.de/programm/spielplan/2027-01/') = count(*)
             AND count(*) = 2 THEN 'ok'
            ELSE count(*) FILTER (WHERE quelle_url = 'https://www.dhaus.de/programm/spielplan/2027-01/') || ' von '
                 || count(*) || ' gerichtet – bitte ansehen' END
FROM public.events
WHERE quelle_name = 'Düsseldorfer Schauspielhaus'
  AND ((titel = 'HALBZEIT!' AND datum = '2027-01-12') OR (titel = 'VOM RAUM ZUM SPIEL' AND datum = '2027-01-28'));
