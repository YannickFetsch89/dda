-- Plan Ausstellungen Häuser 2 (docs/plan-ausstellungen-haeuser-2-2026-12-22.md), Schritt 5 (E3, E3b) nach dem ersten
-- Lauf mit den Schritten 1–3 (Scraper-Lauf 31.12.2026, Run 52964616287). Wiederholbar. Projekt dqckcszxoyaxiwwcgxxk
-- (DDA), nicht Ein.Blick.
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle.
--
-- Stand 01.01.2027 (Bau-Notiz D9): Von den 13 Ausstellungen der Schritte 1–4 hat nur Taras Polataiko (Gerhart-Hauptmann-
-- Haus) noch Kopien anderer Quellen. Ruth Weber (Goethe) hat die Visit-Zeile im Lauf übernommen, die übrigen haben keine.
--
-- Teil A (E3, E3b): Kopien von Taras Polataiko → ausblenden (abgelehnt = true) und per 301 auf die Hauszeile
--   726db048 (20.11.2026–29.01.2027). Feste Liste, je Zeile geprüft (Paare in Teil 1 sichtbar, Cursor-Hinweis):
--   - VisitDüsseldorf-Laufzeit ab 19.11. (Eröffnungsabend als Beginn, Ort „Stiftung Gerhart-Hauptmann-Haus“; E3: wird
--     wegen des anderen Beginns nicht zusammengeführt). Die ausgeblendete Zeile fängt spätere Visit-Läufe ab.
--   - 12 Rausgegangen-Tageszeilen um 10:00 (Öffnungszeit, nicht in die Laufzeit gemischt, weil sie vor dem ersten
--     Hauslauf gespeichert wurden), davon eine künftige (04.01.2027).
--   - 3 Kulturportal-Tageszeilen (Ort „Düsseldorf“).
--   Nicht dabei: „Ausstellungseröffnung: »Taras Polataiko …«“ am 19.11. um 19:00 (eigener Termin, Plan E2).
--   Wächter: Zeile noch sichtbar, Tag und Quelle unverändert, Hauszeile sichtbar. Vergangene Kopien bekommen ihre 301
--   wie in ausstellungen_aufraeumen_2026-12-21.sql, damit ihre Adressen nicht ins Leere laufen.
-- Teil B (D9): „Wachhaus #24: Lillith Sachsenhauser“ (Insel Hombroich) hat die Kategorisierung von kultur auf musik
--   gestellt (Beschreibung noch leer, Titel ohne Hinweis auf eine Ausstellung), daraus folgte „open-stage“. Zurück auf
--   kultur/ausstellungen, beide Felder in redaktion_felder, damit Kategorisierung und Unterkategorien sie nicht erneut
--   ändern. Die alte Adresse /event/musik/… leitet die Website selbst auf /event/kultur/… weiter (Kategorie-Prüfung der
--   Eventseite, 308) – keine eigene Weiterleitung nötig. Nur, solange die Zeile noch auf musik steht.
-- Ohne temporäre Tabelle (D11). Rückweg: Teil A abgelehnt = false und die Einträge in event_seo_entscheidungen löschen;
-- Teil B im Admin.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
WITH kopie (id, datum, quelle) AS (VALUES
  ('6518706b-79f8-4116-839d-f2555983e052'::uuid, DATE '2026-11-19', 'VisitDüsseldorf'),
  ('a9475fd6-97aa-4964-8e60-a17690175713'::uuid, DATE '2026-11-20', 'Rausgegangen'),
  ('395bba80-5347-4564-9810-546114d1b9ea'::uuid, DATE '2026-11-25', 'Rausgegangen'),
  ('d3fe054e-4109-4365-9fd3-9023e2ea4952'::uuid, DATE '2026-11-27', 'Rausgegangen'),
  ('826d95ff-b596-41eb-9b7a-9d84b14e64a3'::uuid, DATE '2026-11-30', 'Rausgegangen'),
  ('c95e82a0-c4cc-4d9a-a140-6334cd337b7d'::uuid, DATE '2026-12-03', 'Rausgegangen'),
  ('9788b706-211c-4c0f-9d15-7904f18808d5'::uuid, DATE '2026-12-07', 'Rausgegangen'),
  ('4327133f-4363-4430-97fe-e862401ae904'::uuid, DATE '2026-12-09', 'Rausgegangen'),
  ('48da9f6d-0429-4857-ab0c-e7cbc3fde862'::uuid, DATE '2026-12-14', 'Rausgegangen'),
  ('8fea7ba8-4bcc-4732-b415-b6eec1fba89c'::uuid, DATE '2026-12-17', 'Rausgegangen'),
  ('6f4ccd65-f252-4a2c-9338-87e9fc3e22a5'::uuid, DATE '2026-12-21', 'Rausgegangen'),
  ('5304a187-b12f-4677-98f7-a9aebf55402a'::uuid, DATE '2026-12-22', 'Rausgegangen'),
  ('807c35b8-a07f-4004-a66a-cd038905b0e5'::uuid, DATE '2027-01-04', 'Rausgegangen'),
  ('2de6e019-5c5b-4f03-b08c-e76a9d720c64'::uuid, DATE '2026-11-20', 'Kulturportal Düsseldorf'),
  ('95aadd0b-83c4-4323-b042-b6947b2ad760'::uuid, DATE '2026-12-17', 'Kulturportal Düsseldorf'),
  ('df31ffd9-425b-4d88-a597-e4843462a8d6'::uuid, DATE '2026-12-22', 'Kulturportal Düsseldorf')
)
SELECT 'A' AS teil, e.quelle_name, e.datum, e.datum_bis, e.uhrzeit, e.ort, e.titel,
       l.titel || ' (' || l.datum || '–' || l.datum_bis || ')' AS ziel_ausstellung,
       CASE WHEN e.id IS NULL THEN 'fehlt'
            WHEN e.abgelehnt THEN 'schon ausgeblendet'
            WHEN e.datum = k.datum AND e.quelle_name = k.quelle AND l.abgelehnt = false THEN 'wird ausgeblendet + 301'
            ELSE 'übersprungen (geändert)' END AS stand
FROM kopie k
LEFT JOIN public.events e ON e.id = k.id
LEFT JOIN public.events l ON l.id = '726db048-da11-4b95-b5c9-ef17d0b0a358'::uuid
UNION ALL
SELECT 'B', e.quelle_name, e.datum, e.datum_bis, e.uhrzeit, e.ort, e.titel,
       e.kategorie || ' / ' || coalesce(e.unterkategorie, '-') || ' → kultur / ausstellungen',
       CASE WHEN e.kategorie = 'musik' THEN 'wird korrigiert'
            WHEN e.kategorie = 'kultur' AND e.unterkategorie = 'ausstellungen' THEN 'schon korrigiert'
            ELSE 'übersprungen (geändert)' END
FROM public.events e WHERE e.id = 'f16b4054-098c-4388-93c3-a946d40becf6'::uuid
ORDER BY 1, 3;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
BEGIN;

-- A1: Weiterleitungen auf die Ausstellung
WITH kopie (id, datum, quelle) AS (VALUES
  ('6518706b-79f8-4116-839d-f2555983e052'::uuid, DATE '2026-11-19', 'VisitDüsseldorf'),
  ('a9475fd6-97aa-4964-8e60-a17690175713'::uuid, DATE '2026-11-20', 'Rausgegangen'),
  ('395bba80-5347-4564-9810-546114d1b9ea'::uuid, DATE '2026-11-25', 'Rausgegangen'),
  ('d3fe054e-4109-4365-9fd3-9023e2ea4952'::uuid, DATE '2026-11-27', 'Rausgegangen'),
  ('826d95ff-b596-41eb-9b7a-9d84b14e64a3'::uuid, DATE '2026-11-30', 'Rausgegangen'),
  ('c95e82a0-c4cc-4d9a-a140-6334cd337b7d'::uuid, DATE '2026-12-03', 'Rausgegangen'),
  ('9788b706-211c-4c0f-9d15-7904f18808d5'::uuid, DATE '2026-12-07', 'Rausgegangen'),
  ('4327133f-4363-4430-97fe-e862401ae904'::uuid, DATE '2026-12-09', 'Rausgegangen'),
  ('48da9f6d-0429-4857-ab0c-e7cbc3fde862'::uuid, DATE '2026-12-14', 'Rausgegangen'),
  ('8fea7ba8-4bcc-4732-b415-b6eec1fba89c'::uuid, DATE '2026-12-17', 'Rausgegangen'),
  ('6f4ccd65-f252-4a2c-9338-87e9fc3e22a5'::uuid, DATE '2026-12-21', 'Rausgegangen'),
  ('5304a187-b12f-4677-98f7-a9aebf55402a'::uuid, DATE '2026-12-22', 'Rausgegangen'),
  ('807c35b8-a07f-4004-a66a-cd038905b0e5'::uuid, DATE '2027-01-04', 'Rausgegangen'),
  ('2de6e019-5c5b-4f03-b08c-e76a9d720c64'::uuid, DATE '2026-11-20', 'Kulturportal Düsseldorf'),
  ('95aadd0b-83c4-4323-b042-b6947b2ad760'::uuid, DATE '2026-12-17', 'Kulturportal Düsseldorf'),
  ('df31ffd9-425b-4d88-a597-e4843462a8d6'::uuid, DATE '2026-12-22', 'Kulturportal Düsseldorf')
), gueltig AS (
  SELECT e.id, e.slug,
         '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug AS ziel
  FROM kopie k
  JOIN public.events e ON e.id = k.id
  JOIN public.events l ON l.id = '726db048-da11-4b95-b5c9-ef17d0b0a358'::uuid
  WHERE e.abgelehnt = false AND e.datum = k.datum AND e.quelle_name = k.quelle AND l.abgelehnt = false
)
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel)
SELECT g.id, g.slug, 'weiterleiten', g.ziel FROM gueltig g
ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();

-- A2: ausblenden – nur Zeilen, deren Weiterleitung auf die (sichtbare) Ausstellung steht
WITH kopie (id, datum, quelle) AS (VALUES
  ('6518706b-79f8-4116-839d-f2555983e052'::uuid, DATE '2026-11-19', 'VisitDüsseldorf'),
  ('a9475fd6-97aa-4964-8e60-a17690175713'::uuid, DATE '2026-11-20', 'Rausgegangen'),
  ('395bba80-5347-4564-9810-546114d1b9ea'::uuid, DATE '2026-11-25', 'Rausgegangen'),
  ('d3fe054e-4109-4365-9fd3-9023e2ea4952'::uuid, DATE '2026-11-27', 'Rausgegangen'),
  ('826d95ff-b596-41eb-9b7a-9d84b14e64a3'::uuid, DATE '2026-11-30', 'Rausgegangen'),
  ('c95e82a0-c4cc-4d9a-a140-6334cd337b7d'::uuid, DATE '2026-12-03', 'Rausgegangen'),
  ('9788b706-211c-4c0f-9d15-7904f18808d5'::uuid, DATE '2026-12-07', 'Rausgegangen'),
  ('4327133f-4363-4430-97fe-e862401ae904'::uuid, DATE '2026-12-09', 'Rausgegangen'),
  ('48da9f6d-0429-4857-ab0c-e7cbc3fde862'::uuid, DATE '2026-12-14', 'Rausgegangen'),
  ('8fea7ba8-4bcc-4732-b415-b6eec1fba89c'::uuid, DATE '2026-12-17', 'Rausgegangen'),
  ('6f4ccd65-f252-4a2c-9338-87e9fc3e22a5'::uuid, DATE '2026-12-21', 'Rausgegangen'),
  ('5304a187-b12f-4677-98f7-a9aebf55402a'::uuid, DATE '2026-12-22', 'Rausgegangen'),
  ('807c35b8-a07f-4004-a66a-cd038905b0e5'::uuid, DATE '2027-01-04', 'Rausgegangen'),
  ('2de6e019-5c5b-4f03-b08c-e76a9d720c64'::uuid, DATE '2026-11-20', 'Kulturportal Düsseldorf'),
  ('95aadd0b-83c4-4323-b042-b6947b2ad760'::uuid, DATE '2026-12-17', 'Kulturportal Düsseldorf'),
  ('df31ffd9-425b-4d88-a597-e4843462a8d6'::uuid, DATE '2026-12-22', 'Kulturportal Düsseldorf')
)
UPDATE public.events e SET abgelehnt = true
FROM kopie k, public.events l, public.event_seo_entscheidungen x
WHERE e.id = k.id AND l.id = '726db048-da11-4b95-b5c9-ef17d0b0a358'::uuid AND x.event_id = e.id
  AND x.aktion = 'weiterleiten'
  AND x.ziel = '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie' ELSE lower(l.kategorie) END || '/' || l.slug
  AND e.abgelehnt = false AND l.abgelehnt = false AND e.datum = k.datum AND e.quelle_name = k.quelle;

-- B: Wachhaus #24 zurück auf kultur / ausstellungen, beide Felder geschützt
UPDATE public.events e
SET kategorie = 'kultur', unterkategorie = 'ausstellungen',
    redaktion_felder = ARRAY(SELECT DISTINCT f FROM unnest(e.redaktion_felder || ARRAY['kategorie', 'unterkategorie']) AS f)
WHERE e.id = 'f16b4054-098c-4388-93c3-a946d40becf6'::uuid AND e.kategorie = 'musik';

COMMIT;

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
WITH kopie (id) AS (VALUES
  ('6518706b-79f8-4116-839d-f2555983e052'::uuid), ('a9475fd6-97aa-4964-8e60-a17690175713'::uuid),
  ('395bba80-5347-4564-9810-546114d1b9ea'::uuid), ('d3fe054e-4109-4365-9fd3-9023e2ea4952'::uuid),
  ('826d95ff-b596-41eb-9b7a-9d84b14e64a3'::uuid), ('c95e82a0-c4cc-4d9a-a140-6334cd337b7d'::uuid),
  ('9788b706-211c-4c0f-9d15-7904f18808d5'::uuid), ('4327133f-4363-4430-97fe-e862401ae904'::uuid),
  ('48da9f6d-0429-4857-ab0c-e7cbc3fde862'::uuid), ('8fea7ba8-4bcc-4732-b415-b6eec1fba89c'::uuid),
  ('6f4ccd65-f252-4a2c-9338-87e9fc3e22a5'::uuid), ('5304a187-b12f-4677-98f7-a9aebf55402a'::uuid),
  ('807c35b8-a07f-4004-a66a-cd038905b0e5'::uuid), ('2de6e019-5c5b-4f03-b08c-e76a9d720c64'::uuid),
  ('95aadd0b-83c4-4323-b042-b6947b2ad760'::uuid), ('df31ffd9-425b-4d88-a597-e4843462a8d6'::uuid)
)
SELECT 'Taras-Kopien ausgeblendet (16)' AS pruefung,
       CASE WHEN count(*) FILTER (WHERE e.abgelehnt = true) = 16 THEN 'ok'
            ELSE (16 - count(*) FILTER (WHERE e.abgelehnt = true)) || ' nicht ausgeblendet oder fehlend – Teil 1 ansehen'
       END AS ergebnis
FROM kopie k LEFT JOIN public.events e ON e.id = k.id
UNION ALL
SELECT 'Weiterleitung auf die Ausstellung (16)',
       CASE WHEN count(*) FILTER (WHERE x.ziel = '/event/' || CASE WHEN lower(l.kategorie) = 'family' THEN 'familie'
                                                              ELSE lower(l.kategorie) END || '/' || l.slug) = 16
            THEN 'ok' ELSE 'bitte ansehen' END
FROM kopie k
JOIN public.events l ON l.id = '726db048-da11-4b95-b5c9-ef17d0b0a358'::uuid
LEFT JOIN public.event_seo_entscheidungen x ON x.event_id = k.id AND x.aktion = 'weiterleiten'
UNION ALL
SELECT 'Ausstellung und Eröffnung sichtbar',
       CASE WHEN count(*) FILTER (WHERE e.abgelehnt = false) = 2 THEN 'ok' ELSE 'bitte ansehen' END
FROM public.events e
WHERE e.id IN ('726db048-da11-4b95-b5c9-ef17d0b0a358'::uuid, '8058f0fb-0bae-4bbe-a376-3893b601171d'::uuid)
UNION ALL
SELECT 'Wachhaus #24: kultur / ausstellungen, geschützt',
       CASE WHEN count(*) FILTER (WHERE e.kategorie = 'kultur' AND e.unterkategorie = 'ausstellungen'
                                    AND e.redaktion_felder @> ARRAY['kategorie', 'unterkategorie']) = 1
            THEN 'ok' ELSE 'bitte ansehen' END
FROM public.events e WHERE e.id = 'f16b4054-098c-4388-93c3-a946d40becf6'::uuid;
