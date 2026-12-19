-- Schauspielhaus: falsches „kostenlos“ leeren (DiesDasDüsseldorf, 19.12.2026)
-- Projekt dqckcszxoyaxiwwcgxxk. Wiederholbar.
-- ERST NACH DEM DEPLOY DER KORREKTUR in scraper/tier2/schauspielhaus.py ausführen – sonst setzt der nächste Lauf das
-- falsche „kostenlos“ wieder (ein leerer Preis wird aufgefüllt).
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) allein ausführen, danach Teil 2 samt Kontrolle.
--
-- Hintergrund: Der Scraper wertete jedes „frei“ im Text des ganzen Spieltags als „kostenlos“ („Freies Training“ der
-- Freestyle Session machte den Hobbit am 23.12. kostenlos; auch „Freitag“, „freigegeben“). 57 kommende Termine
-- standen am 19.12. auf „kostenlos“, darunter Hobbit, NEINhorn, Samurai X, Dschinns. Ein vorhandener Preis wird bei der
-- Anreicherung nie ersetzt, deshalb wird er hier geleert. Der nächste Lauf füllt ihn neu: „kostenlos“ nur für
-- Vorstellungen mit dem Hinweis „Frei“ des Spielplans (Klima Café, Move it!, Theaterbar …), sonst den Preis einer
-- anderen Quelle, falls es einen gibt. Von der Redaktion gepflegte Preise (redaktion_felder) bleiben.
-- Rückweg: keiner nötig – der Lauf setzt den richtigen Wert.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
SELECT datum, left(uhrzeit::text, 5) AS uhrzeit, titel, quelle_url
FROM public.events
WHERE quelle_name = 'Düsseldorfer Schauspielhaus' AND preis = 'kostenlos' AND datum >= CURRENT_DATE
  AND NOT ('preis' = ANY (COALESCE(redaktion_felder, '{}')))
ORDER BY datum, uhrzeit;

-- ── Teil 2: leeren ──────────────────────────────────────────────────────────────────────────────────────────────────
UPDATE public.events
SET preis = NULL
WHERE quelle_name = 'Düsseldorfer Schauspielhaus' AND preis = 'kostenlos' AND datum >= CURRENT_DATE
  AND NOT ('preis' = ANY (COALESCE(redaktion_felder, '{}')));

-- ── Kontrolle („ok“) ────────────────────────────────────────────────────────────────────────────────────────────────
SELECT 'Schauspielhaus kostenlos geleert' AS pruefung,
       CASE WHEN count(*) = 0 THEN 'ok'
            ELSE count(*) || ' Zeilen noch kostenlos – Teil 2 erneut ausführen' END AS ergebnis
FROM public.events
WHERE quelle_name = 'Düsseldorfer Schauspielhaus' AND preis = 'kostenlos' AND datum >= CURRENT_DATE
  AND NOT ('preis' = ANY (COALESCE(redaktion_felder, '{}')));
