-- event_bild_fokus_2026-12-15.sql – DiesDasDüsseldorf
-- Bildausschnitt eines Event-Bilds in beschnittenen Karten (4:3, 1:1): links, rechts, oben, unten; leer = Mitte.
-- Anlass: Plakat „The Wall and The Dark Side of the Moon – Friends of Floyd“ (Capitol Theater, 21.01.2027) – Titel
-- und Gaststars stehen rechts und wurden auf dem Handy abgeschnitten. Die Website liest die Spalte erst nach dem
-- Deploy (web/lib/daten.ts, eventBildFokus in web/lib/bilder.ts); vorher fällt sie ohne Fehler auf die Mitte zurück.
-- Im Admin unter Events → Bearbeiten → „Bildausschnitt in Karten“ pflegbar. Wiederholbar.

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS bild_fokus TEXT;
ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_bild_fokus_wert;
ALTER TABLE public.events ADD CONSTRAINT events_bild_fokus_wert
    CHECK (bild_fokus IS NULL OR bild_fokus IN ('links', 'rechts', 'oben', 'unten'));

-- Pink-Floyd-Plakat: Ausschnitt rechts, vor der Pipeline geschützt (redaktion_felder wie im Admin)
UPDATE public.events
SET bild_fokus = 'rechts',
    redaktion_felder = (SELECT array_agg(DISTINCT f ORDER BY f) FROM unnest(coalesce(redaktion_felder, '{}') || '{bild_fokus}'::text[]) AS f)
WHERE id = '619cd689-9598-4b14-807d-48ded1d955cc';

-- Kontrolle: drei Zeilen „ok“
SELECT CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                         WHERE table_schema = 'public' AND table_name = 'events' AND column_name = 'bild_fokus')
            THEN 'ok: Spalte bild_fokus da' ELSE 'FEHLT: Spalte bild_fokus' END AS kontrolle
UNION ALL
SELECT CASE WHEN EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'events_bild_fokus_wert')
            THEN 'ok: nur links/rechts/oben/unten erlaubt' ELSE 'FEHLT: Prüfregel' END
UNION ALL
SELECT CASE WHEN bild_fokus = 'rechts' AND 'bild_fokus' = ANY (redaktion_felder)
            THEN 'ok: Friends of Floyd rechts' ELSE 'FEHLT: Friends of Floyd' END
FROM public.events WHERE id = '619cd689-9598-4b14-807d-48ded1d955cc';
