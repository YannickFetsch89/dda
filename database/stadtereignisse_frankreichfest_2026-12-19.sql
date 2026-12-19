-- Stadtereignisse: Frankreichfest 2027 auf „Termin folgt“ (Cursor-Prüfung Highlights 19.12.2026, Befund 5)
-- Visit Düsseldorf nennt nur den Beginn (Fr 02.07.2027); das Ende 04.07. war abgeleitet. Plan Schritt 1: unsichere
-- Termine stehen bis zur Bestätigung als „Termin folgt“. Beschreibung ohne den falschen Bezug zum Nationalfeiertag
-- (14. Juli). Wiederholbar. Belegt wird der Termin später im Admin unter „Stadtereignisse“.
UPDATE public.stadtereignisse
SET termin_belegt = false,
    datum_bis = NULL,
    beschreibung = 'Französisches Essen, Wein und Musik in der Altstadt.',
    geaendert_am = now()
WHERE lower(name) = lower('25. Düsseldorfer Frankreichfest') AND monat = '2027-07';

-- ── Kontrolle: Zeile „ok“ ──────────────────────────────────────────────────────────────────────────────────
SELECT CASE WHEN EXISTS (SELECT 1 FROM public.stadtereignisse
                         WHERE lower(name) = lower('25. Düsseldorfer Frankreichfest') AND monat = '2027-07'
                           AND NOT termin_belegt AND datum_bis IS NULL)
            THEN 'ok: Frankreichfest steht als „Termin folgt“'
            ELSE 'FEHLER: Frankreichfest nicht gefunden oder noch belegt' END AS kontrolle;
