-- sensibel_ausnahme_bierbrauer_2026-12-18.sql – DiesDasDüsseldorf
-- Fehltreffer „Gesundheit (regel)“: Ausstellung „Adolf Bierbrauer: Das innere Gesicht auf Reisen“ im Maxhaus.
--
-- WARUM: VisitDüsseldorf liefert die Ausstellung als einen Termin je Öffnungstag (eine Zeile je Tag, als Reihe
-- zusammengefasst). Die Beschreibung nennt Bierbrauer „Arzt und Psychotherapeut“ und spricht von Patienten und
-- Therapie – die Stichwortregel kennzeichnet deshalb jede Tageszeile als Gesundheit. Für eine Kunstausstellung ist das
-- ein Fehltreffer (Grundsatz wie sensibel_nachtrag_2026-11-17.sql: Stichwort nur im Inhalt einer Ausstellung). Der Knopf
-- „Fehltreffer“ im Admin gilt je Zeile; diese Datei erledigt alle Zeilen auf einmal, auch die vergangenen.
--
-- WAS PASSIERT (eine Anweisung, wiederholbar):
--   1. Alle Zeilen der Ausstellung am Maxhaus kommen in event_sensibel_ausnahmen (bestehende Notiz bleibt).
--   2. Ihre Kennzeichnung in event_sensibel wird gelöscht.
-- Der Trigger kennzeichnet Zeilen mit Ausnahme nie wieder. Neue Tageszeilen eines späteren Laufs wären nicht erfasst
-- (letzter Termin der Quelle: 23.01.2027, das 120-Tage-Fenster reicht weiter – alle Termine sind gespeichert); dann diese Datei
-- einfach noch einmal ausführen.
-- Kein Eintrag im admin_protokoll: admin_id braucht auth.uid(), die es im SQL-Editor nicht gibt.
-- Als postgres im Supabase-SQL-Editor (Projekt dqckcszxoyaxiwwcgxxk) ausführen.

WITH ziel AS (
    SELECT e.id
    FROM public.events e
    WHERE e.titel ILIKE 'Adolf Bierbrauer%Das innere Gesicht auf Reisen%'
      AND e.ort ILIKE 'Maxhaus%'
),
ausnahmen AS (
    INSERT INTO public.event_sensibel_ausnahmen (event_id, notiz)
    SELECT z.id, 'Admin 18.12.2026: Kunstausstellung Adolf Bierbrauer (Maxhaus) – Stichwort nur im Inhalt'
    FROM ziel z
    ON CONFLICT (event_id) DO NOTHING
    RETURNING event_id
),
entfernt AS (
    DELETE FROM public.event_sensibel s
    USING ziel z
    WHERE s.event_id = z.id
    RETURNING s.event_id
)
SELECT
    (SELECT count(*) FROM ziel)      AS zeilen_der_ausstellung,
    (SELECT count(*) FROM ausnahmen) AS ausnahmen_neu,
    (SELECT count(*) FROM entfernt)  AS kennzeichnungen_entfernt;

-- Kontrolle: jede Zeile hat eine Ausnahme und keine Kennzeichnung mehr (erwartet: zwei Zeilen „ok“)
SELECT
    CASE WHEN count(*) > 0 AND count(*) = count(a.event_id) THEN 'ok' ELSE 'FEHLER' END AS ergebnis,
    'alle ' || count(*) || ' Zeilen der Ausstellung haben eine Ausnahme' AS pruefung
FROM public.events e
LEFT JOIN public.event_sensibel_ausnahmen a ON a.event_id = e.id
WHERE e.titel ILIKE 'Adolf Bierbrauer%Das innere Gesicht auf Reisen%' AND e.ort ILIKE 'Maxhaus%'
UNION ALL
SELECT
    CASE WHEN count(s.event_id) = 0 THEN 'ok' ELSE 'FEHLER' END,
    'keine Zeile der Ausstellung ist noch als sensibel gekennzeichnet (' || count(s.event_id) || ')'
FROM public.events e
JOIN public.event_sensibel s ON s.event_id = e.id
WHERE e.titel ILIKE 'Adolf Bierbrauer%Das innere Gesicht auf Reisen%' AND e.ort ILIKE 'Maxhaus%';
