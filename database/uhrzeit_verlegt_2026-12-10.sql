-- Geänderte Uhrzeit wurde zweiter Termin – Altzeilen ausblenden (DiesDasDüsseldorf, 10.12.2026)
-- Projekt dqckcszxoyaxiwwcgxxk. Wiederholbar. Im Supabase-SQL-Editor ausführen: erst Teil 1 (nur lesen), dann Teil 2.
--
-- Hintergrund: d.live hat Uhrzeiten geändert (Promi-Tischtennis-WM 20:15 → 20:00, Manifest Girls 20:30 → 21:00,
-- Broilers 19:00 → 20:00). Der Lauf legte die neue Uhrzeit als weitere Vorstellung an, die alte Zeile blieb, die Website
-- zeigte „div. Zeiten“. Ab dem nächsten Lauf (mit dem Fix in database/client.py) stellt der Lauf die Zeile um bzw. blendet
-- Altzeilen selbst aus. Diese Datei räumt die drei bekannten Fälle sofort auf und zeigt weitere Verdachtsfälle.

-- ── Teil 1: Verdachtsfälle ansehen (nur lesen) ───────────────────────────────────────────────────────────────────
-- Gleiche Quelle, gleiche Seite, gleicher Tag, verschiedene Uhrzeiten; die ältere Zeile hat die Quelle zuletzt gesehen,
-- BEVOR die neuere angelegt wurde, und keine zweite Quelle bestätigt sie. Echte Doppelvorstellungen (Disney on Ice,
-- Holiday on Ice …) werden in jedem Lauf beide bestätigt und tauchen hier deshalb normalerweise nicht auf.
WITH sichtbar AS (
    SELECT e.id, e.slug, e.datum, e.uhrzeit, e.quelle_name, e.quelle_url, e.erstellt_am, e.quellen, e.redaktion_felder,
           (SELECT max((q->>'zuletzt')::timestamptz) FROM jsonb_array_elements(COALESCE(e.quellen, '[]'::jsonb)) q
             WHERE q->>'name' = e.quelle_name) AS zuletzt
    FROM public.events e
    WHERE e.abgelehnt = false AND e.datum >= CURRENT_DATE AND e.uhrzeit IS NOT NULL AND e.quelle_url IS NOT NULL
)
SELECT alt.datum, alt.quelle_name, alt.uhrzeit AS alte_uhrzeit, neu.uhrzeit AS neue_uhrzeit,
       alt.slug AS ausblenden, neu.slug AS behalten, alt.zuletzt AS alt_zuletzt_gesehen, neu.erstellt_am AS neu_angelegt
FROM sichtbar alt
JOIN sichtbar neu
  ON neu.quelle_name = alt.quelle_name AND neu.quelle_url = alt.quelle_url AND neu.datum = alt.datum
 AND neu.uhrzeit <> alt.uhrzeit AND neu.id <> alt.id
WHERE COALESCE(alt.zuletzt, alt.erstellt_am) < neu.erstellt_am
  AND (SELECT count(DISTINCT q->>'name') FROM jsonb_array_elements(COALESCE(alt.quellen, '[]'::jsonb)) q) <= 1
  AND COALESCE(array_length(alt.redaktion_felder, 1), 0) = 0
ORDER BY alt.datum, alt.quelle_name, alt.slug;

-- ── Teil 2: die drei bekannten Fälle ausblenden und umleiten ────────────────────────────────────────────────────
-- Nur wenn die alte Zeile noch die alte Uhrzeit hat und die neue Zeile mit der neuen Uhrzeit sichtbar ist.
BEGIN;

CREATE TEMP TABLE _verlegt (alt_slug text, alt_zeit text, neu_slug text, neu_zeit text, ziel text) ON COMMIT DROP;
INSERT INTO _verlegt VALUES
  ('die-prosieben-promi-tischtennis-wm-castello-duesseldorf-2026-12-12', '20:15',
   'die-prosieben-promi-tischtennis-wm-castello-duesseldorf-2026-12-12-b', '20:00',
   '/event/sport/die-prosieben-promi-tischtennis-wm-castello-duesseldorf-2026-12-12-b'),
  ('manifest-girls-mitsubishi-electric-halle-2026-12-12', '20:30',
   'manifest-girls-mitsubishi-electric-halle-2026-12-12-b', '21:00',
   '/event/musik/manifest-girls-mitsubishi-electric-halle-2026-12-12-b'),
  ('broilers-mitsubishi-electric-halle-2026-12-25', '19:00',
   'broilers-mitsubishi-electric-halle-2026-12-25-b', '20:00',
   '/event/musik/broilers-mitsubishi-electric-halle-2026-12-25-b');

CREATE TEMP TABLE _treffer ON COMMIT DROP AS
SELECT alt.id AS alt_id, alt.slug AS alt_slug, v.ziel
FROM _verlegt v
JOIN public.events alt ON alt.slug = v.alt_slug AND left(alt.uhrzeit::text, 5) = v.alt_zeit
JOIN public.events neu ON neu.slug = v.neu_slug AND left(neu.uhrzeit::text, 5) = v.neu_zeit AND neu.abgelehnt = false;

UPDATE public.events SET abgelehnt = true WHERE id IN (SELECT alt_id FROM _treffer);

INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT alt_id, alt_slug, 'weiterleiten', ziel FROM _treffer
ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();

-- ── Kontrolle (innerhalb der Transaktion, „ok“ je Fall) ──────────────────────────────────────────────────────────
SELECT v.alt_slug,
       CASE WHEN e.abgelehnt AND s.aktion = 'weiterleiten' AND s.ziel = v.ziel THEN 'ok'
            WHEN e.id IS NULL THEN 'alte Zeile nicht gefunden (schon gelöscht?)'
            ELSE 'nicht geändert – Uhrzeit oder neue Zeile passt nicht, bitte ansehen' END AS ergebnis
FROM _verlegt v
LEFT JOIN public.events e ON e.slug = v.alt_slug
LEFT JOIN public.event_seo_entscheidungen s ON s.event_id = e.id
ORDER BY v.alt_slug;

COMMIT;
