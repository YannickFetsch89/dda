-- unsichtbare_zeichen_reihen_2026-12-29.sql – DiesDasDüsseldorf
-- Nachtrag zu unsichtbare_zeichen_2026-12-29.sql (Plan Search-Console-Befunde 2026-12-29, Schritt 1): Der Seitentitel
-- von /reihe/… kommt aus reihen.titel, nicht aus events. Dort steht U+00AD weiter („Das NEIN\u00adhorn“, Live-Prüfung
-- der Search-Console-Sitzung 29.12.). Diese Datei entfernt U+00AD, U+200B und U+FEFF aus reihen.titel und reihen.ort.
-- Slug und Schlüssel bleiben (beide schon ohne die Zeichen), die Adressen ändern sich nicht.
-- Stand 29.12. (anon): 15 Reihentitel mit U+00AD (Schauspielhaus/Central), kein Ort.
-- Reihenfolge: kann sofort laufen. Neue Reihen übernehmen Titel und Ort aus events, die seit der Hauptdatei sauber sind;
-- pipeline/reihen_zuordnen.py bereinigt beim Anlegen zusätzlich (mit dem nächsten Deploy).
-- reihen.titel und reihen.ort haben keinen Unique-Schlüssel, ein Kollisionswächter ist nicht nötig.
-- Website: Reihenseiten lesen nach höchstens 10 Minuten neu (web/lib/reihen.ts, revalidate 600).
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle.
-- Wiederholbar: ein zweiter Lauf findet nichts mehr. Rückweg: keiner nötig.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
SELECT r.slug, r.titel, r.ort,
       btrim(regexp_replace(translate(r.titel, U&'\00AD\200B\FEFF', ''), ' {2,}', ' ', 'g')) AS titel_neu
FROM public.reihen r
WHERE translate(r.titel, U&'\00AD\200B\FEFF', '') <> r.titel
   OR translate(r.ort, U&'\00AD\200B\FEFF', '') <> r.ort
ORDER BY r.slug;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
BEGIN;

UPDATE public.reihen
SET titel = btrim(regexp_replace(translate(titel, U&'\00AD\200B\FEFF', ''), ' {2,}', ' ', 'g'))
WHERE translate(titel, U&'\00AD\200B\FEFF', '') <> titel
  AND btrim(regexp_replace(translate(titel, U&'\00AD\200B\FEFF', ''), ' {2,}', ' ', 'g')) <> '';

UPDATE public.reihen
SET ort = btrim(regexp_replace(translate(ort, U&'\00AD\200B\FEFF', ''), ' {2,}', ' ', 'g'))
WHERE translate(ort, U&'\00AD\200B\FEFF', '') <> ort
  AND btrim(regexp_replace(translate(ort, U&'\00AD\200B\FEFF', ''), ' {2,}', ' ', 'g')) <> '';

COMMIT;

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
SELECT 'Reihentitel ohne Zeichen' AS pruefung,
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' noch mit Zeichen – Teil 1 ansehen' END AS ergebnis
FROM public.reihen
WHERE translate(titel, U&'\00AD\200B\FEFF', '') <> titel
UNION ALL
SELECT 'Reihen-Orte ohne Zeichen',
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' noch mit Zeichen – Teil 1 ansehen' END
FROM public.reihen
WHERE translate(ort, U&'\00AD\200B\FEFF', '') <> ort
UNION ALL
SELECT 'Events weiter ohne Zeichen (Hauptdatei)',
       CASE WHEN count(*) = 0 THEN 'ok' ELSE count(*) || ' mit Zeichen – unsichtbare_zeichen_2026-12-29.sql erneut ausführen' END
FROM public.events
WHERE translate(titel, U&'\00AD\200B\FEFF', '') <> titel
   OR translate(beschreibung, U&'\00AD\200B\FEFF', '') <> beschreibung;
