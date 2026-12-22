-- ganztaegig_2026-12-21.sql – DiesDasDüsseldorf
-- Plan Ausstellungen (docs/plan-ausstellungen-2026-12-10.md), Schritt 6, Abschnitt 4.7 „Ganztägig“.
-- VOR dem Deploy von Schritt 6 im Supabase-SQL-Editor (Projekt dqckcszxoyaxiwwcgxxk) als Ganzes ausführen. Wiederholbar.
--
-- events.ganztaegig (boolean, darf leer sein, kein Standard):
--   null  = automatisch: die Website rechnet „ganztägig“ selbst (keine Uhrzeit und Langläufer > 7 Tage, nicht
--           nightlife/food; web/lib/datum.ts istGanztaegig)
--   true  = die Redaktion sagt ganztägig (auch eintägig, z. B. Stadtführung zum Selbermachen)
--   false = die Redaktion sagt nicht ganztägig (Uhrzeit nur unbekannt)
-- Geschrieben vom Admin-Bereich (Event bearbeiten, Feld landet in redaktion_felder). Seit Plan-Notiz D27 (21.12.) setzen
-- Scraper true, wenn die Quelle „ganztägig“ sagt – nur bei null, nie false.
-- Die Spalte steht im Event-Pool der Website. Fehlt sie, lädt die Website mit der nächsten Spaltenvariante (ohne
-- „ganztägig“ aus der Redaktion); der Admin-Bereich (Protokoll-Rückgängig) braucht sie aber – deshalb vor dem Deploy.
-- Bestehende Zeilen bleiben null (automatisch) – an ihnen ändert sich nichts.
-- Die Spalte erbt die Policy „Events lesen“ wie alle anderen Spalten von events.

ALTER TABLE public.events
    ADD COLUMN IF NOT EXISTS ganztaegig BOOLEAN;

COMMENT ON COLUMN public.events.ganztaegig IS
    'null = automatisch (keine Uhrzeit und Langläufer), true/false = Redaktion (Plan Ausstellungen 4.7); Pipeline schreibt nie';

-- PostgREST den neuen Aufbau sofort mitteilen (sonst lädt die Website bis zum nächsten Schema-Abgleich ohne die Spalte)
NOTIFY pgrst, 'reload schema';

-- Kontrolle (erwartet: zwei Zeilen „ok“)
SELECT
    CASE WHEN count(*) = 1 THEN 'ok' ELSE 'FEHLER' END AS ergebnis,
    'Spalte events.ganztaegig vorhanden (boolean, darf leer sein, kein Standard)' AS pruefung
FROM information_schema.columns
WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'ganztaegig'
  AND data_type = 'boolean' AND is_nullable = 'YES' AND column_default IS NULL
UNION ALL
SELECT
    'ok',
    'Werte: automatisch (leer) ' || count(*) FILTER (WHERE ganztaegig IS NULL)
        || ', ja ' || count(*) FILTER (WHERE ganztaegig) || ', nein ' || count(*) FILTER (WHERE NOT ganztaegig)
FROM public.events;
