-- Geänderte Uhrzeit wurde zweiter Termin – Altzeilen ausblenden (DiesDasDüsseldorf, 10.12.2026)
-- Projekt dqckcszxoyaxiwwcgxxk. Wiederholbar. Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen,
-- danach Teil 2 samt Kontrolle (der Editor zeigt nur das Ergebnis der letzten Anweisung).
--
-- Hintergrund: d.live hat Uhrzeiten geändert (Promi-Tischtennis-WM 20:15 → 20:00, Manifest Girls 20:30 → 21:00,
-- Broilers 19:00 → 20:00). Der Lauf legte die neue Uhrzeit als weitere Vorstellung an, die alte Zeile blieb, die Website
-- zeigte „div. Zeiten“. Mit dem Fix in database/client.py stellt der Lauf künftig die bestehende Zeile um. Schon
-- vorhandene Altzeilen blendet er bewusst NICHT aus (Cursor-Prüfung 10.12., Befund 1). Diese Datei räumt die drei
-- bekannten Fälle auf (Teil 2) und zeigt weitere Verdachtsfälle zum Ansehen (Teil 1) – ausblenden dann im Admin.

-- ── Teil 1: Verdachtsfälle ansehen (nur lesen) ───────────────────────────────────────────────────────────────────
-- Gleiche Quelle, gleiche Seite, gleicher Tag, verschiedene Uhrzeiten. Die Quelle bestätigt die alte Zeile seit über
-- 12 Tagen nicht mehr, die andere aber schon (`zuletzt` wird höchstens alle 7 Tage geschrieben, gelaufen wird alle
-- 3 Tage – eine Zeile, die die Quelle noch liefert, ist also nie älter als etwa 10 Tage). Keine zweite Quelle, keine
-- Redaktion. Nur ansehen: Fällt ein Lauf aus oder liefert eine Quelle Vorstellungen nur zeitweise, steht hier auch
-- Echtes.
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
WHERE alt.zuletzt < now() - interval '12 days'
  AND neu.zuletzt >= now() - interval '12 days'
  AND (SELECT count(DISTINCT q->>'name') FROM jsonb_array_elements(alt.quellen) q) = 1
  AND COALESCE(array_length(alt.redaktion_felder, 1), 0) = 0
ORDER BY alt.datum, alt.quelle_name, alt.slug;

-- ── Teil 2: die drei bekannten Fälle ausblenden und umleiten ────────────────────────────────────────────────────
-- Eine einzige Anweisung (atomar, ohne temporäre Tabelle – die verträgt der SQL-Editor nicht, Fehler 42P01 am 10.12.).
-- Nur wenn die alte Zeile noch die alte Uhrzeit hat und die neue Zeile mit der neuen Uhrzeit sichtbar ist.
WITH verlegt (alt_slug, alt_zeit, neu_slug, neu_zeit, ziel) AS (
  VALUES
    ('die-prosieben-promi-tischtennis-wm-castello-duesseldorf-2026-12-12', '20:15',
     'die-prosieben-promi-tischtennis-wm-castello-duesseldorf-2026-12-12-b', '20:00',
     '/event/sport/die-prosieben-promi-tischtennis-wm-castello-duesseldorf-2026-12-12-b'),
    ('manifest-girls-mitsubishi-electric-halle-2026-12-12', '20:30',
     'manifest-girls-mitsubishi-electric-halle-2026-12-12-b', '21:00',
     '/event/musik/manifest-girls-mitsubishi-electric-halle-2026-12-12-b'),
    ('broilers-mitsubishi-electric-halle-2026-12-25', '19:00',
     'broilers-mitsubishi-electric-halle-2026-12-25-b', '20:00',
     '/event/musik/broilers-mitsubishi-electric-halle-2026-12-25-b')
),
treffer AS (
  SELECT alt.id AS alt_id, alt.slug AS alt_slug, v.ziel
  FROM verlegt v
  JOIN public.events alt ON alt.slug = v.alt_slug AND left(alt.uhrzeit::text, 5) = v.alt_zeit
  JOIN public.events neu ON neu.slug = v.neu_slug AND left(neu.uhrzeit::text, 5) = v.neu_zeit AND neu.abgelehnt = false
),
ausgeblendet AS (
  UPDATE public.events e SET abgelehnt = true FROM treffer t WHERE e.id = t.alt_id RETURNING e.id
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT t.alt_id, t.alt_slug, 'weiterleiten', t.ziel FROM treffer t JOIN ausgeblendet a ON a.id = t.alt_id
ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();

-- ── Kontrolle („ok“ je Fall) ────────────────────────────────────────────────────────────────────────────────────
WITH verlegt (alt_slug, alt_zeit, neu_slug, neu_zeit, ziel) AS (
  VALUES
    ('die-prosieben-promi-tischtennis-wm-castello-duesseldorf-2026-12-12', '20:15',
     'die-prosieben-promi-tischtennis-wm-castello-duesseldorf-2026-12-12-b', '20:00',
     '/event/sport/die-prosieben-promi-tischtennis-wm-castello-duesseldorf-2026-12-12-b'),
    ('manifest-girls-mitsubishi-electric-halle-2026-12-12', '20:30',
     'manifest-girls-mitsubishi-electric-halle-2026-12-12-b', '21:00',
     '/event/musik/manifest-girls-mitsubishi-electric-halle-2026-12-12-b'),
    ('broilers-mitsubishi-electric-halle-2026-12-25', '19:00',
     'broilers-mitsubishi-electric-halle-2026-12-25-b', '20:00',
     '/event/musik/broilers-mitsubishi-electric-halle-2026-12-25-b')
)
SELECT v.alt_slug,
       CASE WHEN e.abgelehnt AND s.aktion = 'weiterleiten' AND s.ziel = v.ziel THEN 'ok'
            WHEN e.id IS NULL THEN 'alte Zeile nicht gefunden (schon gelöscht?)'
            ELSE 'nicht geändert – Uhrzeit oder neue Zeile passt nicht, bitte ansehen' END AS ergebnis
FROM verlegt v
LEFT JOIN public.events e ON e.slug = v.alt_slug
LEFT JOIN public.event_seo_entscheidungen s ON s.event_id = e.id
ORDER BY v.alt_slug;
