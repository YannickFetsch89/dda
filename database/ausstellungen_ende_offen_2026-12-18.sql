-- ausstellungen_ende_offen_2026-12-18.sql – DiesDasDüsseldorf
-- Plan Ausstellungen (docs/plan-ausstellungen-2026-12-10.md), Schritt 1, Abschnitt 4.8 „Rollierendes Ende“.
-- VOR dem Deploy von Schritt 1 im Supabase-SQL-Editor (Projekt dqckcszxoyaxiwwcgxxk) als Ganzes ausführen. Wiederholbar.
--
-- events.ende_offen (boolean, nicht null, Standard false): true = die Quelle nennt kein Ende; datum_bis ist dann ein
-- vorläufiges Ende (Lauftag + 10 Tage), das jeder Lauf derselben oder einer besseren Quelle nachzieht. Ein echtes Ende
-- setzt ende_offen wieder auf false. Bestehende Zeilen bekommen false – an ihnen ändert sich nichts.
-- Die Spalte erbt die Policy „Events lesen“ wie alle anderen Spalten von events. Fehlt sie, speichert die Pipeline
-- ohne sie weiter und zieht kein Ende nach (database/client.py, _ende_spalte_pruefen).

ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS ende_offen BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN public.events.ende_offen IS
    'true: Quelle nennt kein Ende, datum_bis ist vorläufig (Lauftag + 10 Tage, Plan Ausstellungen 4.8)';

-- PostgREST den neuen Aufbau sofort mitteilen (sonst scheitert im ersten Lauf danach der Abgleich mit ende_offen)
NOTIFY pgrst, 'reload schema';

-- Kontrolle (erwartet: zwei Zeilen „ok“)
SELECT
    CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FEHLER' END AS ergebnis,
    'Spalte events.ende_offen vorhanden (boolean, nicht null, Standard false)' AS pruefung
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'ende_offen'
  AND data_type = 'boolean' AND is_nullable = 'NO' AND column_default = 'false'
UNION ALL
SELECT
    CASE WHEN count(*) FILTER (WHERE ende_offen IS NULL) = 0 THEN 'ok' ELSE 'FEHLER' END,
    'alle Zeilen haben einen Wert; davon ende_offen = true: ' || count(*) FILTER (WHERE ende_offen)
FROM public.events;
