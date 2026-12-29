-- Plan Ausstellungen Häuser 2 (docs/plan-ausstellungen-haeuser-2-2026-12-22.md), Schritt 4 (E4, F2):
-- Ausstellungen des Oberschlesischen Landesmuseums (Ratingen) und LVR „Entgrenzungen“ (Cromford) von Hand anlegen.
-- Wiederholbar. Projekt dqckcszxoyaxiwwcgxxk (DDA), nicht Ein.Blick.
--
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) markieren und allein ausführen, danach Teil 2, danach die Kontrolle.
--
-- Hintergrund: Beide Häuser nennen ihre Ausstellungen nur im Fließtext (kein Scraper, Plan Abschnitt „Prüfung“).
-- Daten am 29.12.2026 von den Seiten gelesen (Bau-Notiz D8):
--   Ans Licht! …                    17.05.2026 – 19.12.2027   Blogbeitrag 21.04.2026
--   Da kommst Du nicht drauf! …     15.11.2026 – 10.01.2027   Blogbeitrag 06.10.2026 („Ausstellungsdauer“)
--   Das gemalte Staunen …           31.01.2027 – 01.08.2027   Blogbeitrag 09.12.2026 („(31.01.–01.08.2027)“)
--   Zerbrechliche Kunstwerke …      28.02.2027 – 04.04.2027   eigener Kalender: Ausstellungseröffnung 28.02., Finissage 04.04.
--   Entgrenzungen (LVR)             ab 04.12.2026, Ende offen  „Laufzeit: Ab 4. Dezember 2026“ → datum_bis 31.12.2027,
--                                                             ende_offen = true (Wiedervorlage Ende Juni 2027)
-- Nicht angelegt: Dauerausstellung, Kinderausstellung „Jesderkusch!“ (seit 2024, kein Datum), Escape Room (OSLM);
-- Dauerausstellung und „Weiße Kleider“ (LVR, dauerhaft).
--
-- Nur anlegen, nie neu schreiben (Befund 6): eine Zeile entsteht nur, wenn es weder dieselbe Seite mit demselben Titel
-- (auch ausgeblendet) noch denselben Slug noch dieselbe Kombination Titel + Beginn + Ort gibt. Ein zweiter Lauf legt
-- nichts an; eine spätere Korrektur im Admin bleibt. redaktion_felder schützt Titel, Beginn, Ende, offenes Ende und
-- Unterkategorie vor den Scraper-Läufen. Beschreibung bleibt leer – die Pipeline (Kategorisierung,
-- beschreibung_quellen) füllt sie wie bei Scraper-Zeilen aus der Seite der Ausstellung. Ohne temporäre Tabelle (D11).
-- Slugs wie pipeline/slug_generator.slug_erzeugen(titel, ort, datum) am 29.12. (alle frei). ort_id über orte.slug
-- „oberschlesisches-landesmuseum“ (wie bei den Terminen des Hauses); LVR Cromford hat keinen Ort-Eintrag (NULL).
-- Rückweg: die fünf Zeilen über ihre Slugs ausblenden (abgelehnt = true) oder löschen.

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
WITH neu (titel, datum, ort, quelle_url, slug) AS (VALUES
  ('Ans Licht! Objekte und Geschichte(n) aus der Sammlung des Oberschlesischen Landesmuseums', DATE '2026-05-17',
   'Oberschlesisches Landesmuseum',
   'https://oberschlesisches-landesmuseum.de/blog/2026/04/21/ans-licht-objekte-und-geschichten-aus-der-sammlung-des-oberschlesischen-landesmuseums/',
   'ans-licht-objekte-und-geschichte-n-aus-der-sammlung-des-ober-oberschlesisches-landesmu-2026-05-17'),
  ('Da kommst Du nicht drauf! Schlesische Persönlichkeiten auf Briefmarken und Ansichtskarten aus der Sammlung von Leonhard Wons',
   DATE '2026-11-15', 'Oberschlesisches Landesmuseum',
   'https://oberschlesisches-landesmuseum.de/blog/2026/10/06/da-kommst-du-nicht-drauf-schlesische-persoenlichkeiten-auf-briefmarken-und-ansichtskarten-aus-der-sammlung-von-leonhard-wons/',
   'da-kommst-du-nicht-drauf-schlesische-persoenlichkeiten-auf-b-oberschlesisches-landesmu-2026-11-15'),
  ('Das gemalte Staunen. Werke aus der Sammlung Otten', DATE '2027-01-31', 'Oberschlesisches Landesmuseum',
   'https://oberschlesisches-landesmuseum.de/blog/2026/12/09/das-gemalte-staunen-sammlung-otten/',
   'das-gemalte-staunen-werke-aus-der-sammlung-otten-oberschlesisches-landesmu-2027-01-31'),
  ('Zerbrechliche Kunstwerke – Oberschlesische Ostereier gestalten, erforschen und bewahren', DATE '2027-02-28',
   'Oberschlesisches Landesmuseum',
   'https://oberschlesisches-landesmuseum.de/veranstaltungen/ausstellungseroeffnung_workshop-fuer-kinder-kannte-jesus-den-osterhasen/',
   'zerbrechliche-kunstwerke-oberschlesische-ostereier-gestalten-oberschlesisches-landesmu-2027-02-28'),
  ('Entgrenzungen', DATE '2026-12-04', 'LVR-Industriemuseum Textilfabrik Cromford',
   'https://www.lvr.de/industriemuseum/textilfabrik-cromford/ausstellungen/entgrenzungen/',
   'entgrenzungen-lvr-industriemuseum-texti-2026-12-04')
)
SELECT n.titel, n.datum,
       CASE WHEN EXISTS (SELECT 1 FROM public.events e WHERE e.quelle_url = n.quelle_url AND e.titel = n.titel)
            THEN 'schon vorhanden'
            WHEN EXISTS (SELECT 1 FROM public.events e WHERE e.slug = n.slug) THEN 'Slug belegt – wird übersprungen'
            WHEN EXISTS (SELECT 1 FROM public.events e WHERE e.titel = n.titel AND e.datum = n.datum AND e.ort = n.ort)
            THEN 'Titel + Beginn + Ort belegt – wird übersprungen'
            ELSE 'wird angelegt' END AS stand,
       -- Andere Laufzeit-Zeilen am selben Ort (mögliche Kopien, z. B. VisitDüsseldorf) – nur zur Ansicht
       (SELECT string_agg(e.titel || ' (' || e.quelle_name || ', ' || e.datum || '–' || e.datum_bis || ')', '; ')
          FROM public.events e
         WHERE e.ort = n.ort AND e.datum_bis IS NOT NULL AND e.datum_bis >= CURRENT_DATE AND e.abgelehnt = false
           AND e.slug IS DISTINCT FROM n.slug) AS andere_laufzeiten_am_ort
FROM neu n;

-- ── Teil 2: ausführen ───────────────────────────────────────────────────────────────────────────────────────────────
BEGIN;

WITH neu (titel, datum, datum_bis, ende_offen, ort, adresse, stadtteil, quelle_name, quelle_url, bild_url, slug, preis,
          ort_slug) AS (VALUES
  ('Ans Licht! Objekte und Geschichte(n) aus der Sammlung des Oberschlesischen Landesmuseums', DATE '2026-05-17',
   DATE '2027-12-19', false, 'Oberschlesisches Landesmuseum', 'Bahnhofstraße 62, 40883 Ratingen', 'Ratingen',
   'Oberschlesisches Landesmuseum',
   'https://oberschlesisches-landesmuseum.de/blog/2026/04/21/ans-licht-objekte-und-geschichten-aus-der-sammlung-des-oberschlesischen-landesmuseums/',
   'https://oberschlesisches-landesmuseum.de/wp-content/uploads/2026/02/Ans-Licht-Oberschlesisches-Landesmuseum-©-SHOS_OSLM-Nonnenmacher-1-scaled.jpg',
   'ans-licht-objekte-und-geschichte-n-aus-der-sammlung-des-ober-oberschlesisches-landesmu-2026-05-17', NULL, 'oberschlesisches-landesmuseum'),
  ('Da kommst Du nicht drauf! Schlesische Persönlichkeiten auf Briefmarken und Ansichtskarten aus der Sammlung von Leonhard Wons',
   DATE '2026-11-15', DATE '2027-01-10', false, 'Oberschlesisches Landesmuseum', 'Bahnhofstraße 62, 40883 Ratingen',
   'Ratingen', 'Oberschlesisches Landesmuseum',
   'https://oberschlesisches-landesmuseum.de/blog/2026/10/06/da-kommst-du-nicht-drauf-schlesische-persoenlichkeiten-auf-briefmarken-und-ansichtskarten-aus-der-sammlung-von-leonhard-wons/',
   'https://oberschlesisches-landesmuseum.de/wp-content/uploads/2026/10/Da-kommst-du-nicht-drauf-OSLM.jpg',
   'da-kommst-du-nicht-drauf-schlesische-persoenlichkeiten-auf-b-oberschlesisches-landesmu-2026-11-15', NULL, 'oberschlesisches-landesmuseum'),
  ('Das gemalte Staunen. Werke aus der Sammlung Otten', DATE '2027-01-31', DATE '2027-08-01', false,
   'Oberschlesisches Landesmuseum', 'Bahnhofstraße 62, 40883 Ratingen', 'Ratingen', 'Oberschlesisches Landesmuseum',
   'https://oberschlesisches-landesmuseum.de/blog/2026/12/09/das-gemalte-staunen-sammlung-otten/',
   'https://oberschlesisches-landesmuseum.de/wp-content/uploads/2026/12/Pawel-Wrobel-Winter-in-Kattowitz-1974-Oel-auf-Leinwand-50-×-60-cm-scaled.jpeg',
   'das-gemalte-staunen-werke-aus-der-sammlung-otten-oberschlesisches-landesmu-2027-01-31', NULL, 'oberschlesisches-landesmuseum'),
  ('Zerbrechliche Kunstwerke – Oberschlesische Ostereier gestalten, erforschen und bewahren', DATE '2027-02-28',
   DATE '2027-04-04', false, 'Oberschlesisches Landesmuseum', 'Bahnhofstraße 62, 40883 Ratingen', 'Ratingen',
   'Oberschlesisches Landesmuseum',
   'https://oberschlesisches-landesmuseum.de/veranstaltungen/ausstellungseroeffnung_workshop-fuer-kinder-kannte-jesus-den-osterhasen/',
   'https://oberschlesisches-landesmuseum.de/wp-content/uploads/2026/11/EiFaszination.jpg',
   'zerbrechliche-kunstwerke-oberschlesische-ostereier-gestalten-oberschlesisches-landesmu-2027-02-28', NULL, 'oberschlesisches-landesmuseum'),
  ('Entgrenzungen', DATE '2026-12-04', DATE '2027-12-31', true, 'LVR-Industriemuseum Textilfabrik Cromford',
   'Cromforder Allee 24, 40878 Ratingen', NULL, 'LVR-Industriemuseum Cromford',
   'https://www.lvr.de/industriemuseum/textilfabrik-cromford/ausstellungen/entgrenzungen/',
   'https://www.lvr.de/industriemuseum/media/textilfabrik/sonderausstellungen/entgrenzungen/entgrenzungen-jeongmoon-choi-image-1920w-1080h.webp',
   'entgrenzungen-lvr-industriemuseum-texti-2026-12-04', 'Zahl, was Du willst', NULL)
)
INSERT INTO public.events (titel, datum, datum_bis, ende_offen, uhrzeit, ort, adresse, stadtteil, kategorie,
                           unterkategorie, beschreibung, preis, quelle_name, quelle_url, quellen, bild_url,
                           bild_generiert, status, slug, abgelehnt, abgesagt, redaktion_felder, ort_id)
SELECT n.titel, n.datum, n.datum_bis, n.ende_offen, NULL, n.ort, n.adresse, n.stadtteil, 'kultur',
       'ausstellungen', NULL, n.preis, n.quelle_name, n.quelle_url,
       jsonb_build_array(jsonb_build_object('name', n.quelle_name, 'url', n.quelle_url, 'rang', 1,
                                            'zuletzt', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"+00:00"'))),
       n.bild_url, false, 'neu', n.slug, false, false,
       ARRAY['datum', 'datum_bis', 'titel', 'ende_offen', 'unterkategorie'],
       -- Ort-Eintrag für die Ortsseite (Cursor Schritt 4, Befund niedrig); LVR Cromford hat keinen Ort-Eintrag
       (SELECT o.id FROM public.orte o WHERE o.slug = n.ort_slug)
FROM neu n
WHERE NOT EXISTS (SELECT 1 FROM public.events e WHERE e.quelle_url = n.quelle_url AND e.titel = n.titel)
  AND NOT EXISTS (SELECT 1 FROM public.events e WHERE e.slug = n.slug)
  AND NOT EXISTS (SELECT 1 FROM public.events e WHERE e.titel = n.titel AND e.datum = n.datum AND e.ort = n.ort);

COMMIT;

-- ── Kontrolle ───────────────────────────────────────────────────────────────────────────────────────────────────────
WITH soll (slug, datum, datum_bis, ende_offen) AS (VALUES
  ('ans-licht-objekte-und-geschichte-n-aus-der-sammlung-des-ober-oberschlesisches-landesmu-2026-05-17',
   DATE '2026-05-17', DATE '2027-12-19', false),
  ('da-kommst-du-nicht-drauf-schlesische-persoenlichkeiten-auf-b-oberschlesisches-landesmu-2026-11-15',
   DATE '2026-11-15', DATE '2027-01-10', false),
  ('das-gemalte-staunen-werke-aus-der-sammlung-otten-oberschlesisches-landesmu-2027-01-31',
   DATE '2027-01-31', DATE '2027-08-01', false),
  ('zerbrechliche-kunstwerke-oberschlesische-ostereier-gestalten-oberschlesisches-landesmu-2027-02-28',
   DATE '2027-02-28', DATE '2027-04-04', false),
  ('entgrenzungen-lvr-industriemuseum-texti-2026-12-04', DATE '2026-12-04', DATE '2027-12-31', true)
), ist AS (
  SELECT s.slug AS soll_slug, s.datum AS soll_datum, s.datum_bis AS soll_bis, s.ende_offen AS soll_offen, e.*
  FROM soll s LEFT JOIN public.events e ON e.slug = s.slug
)
SELECT 'genau eine Zeile je Ausstellung (5)' AS pruefung,
       CASE WHEN count(DISTINCT soll_slug) FILTER (WHERE id IS NOT NULL) = 5 AND count(id) = 5 THEN 'ok'
            ELSE count(id) || ' Zeilen – Teil 1 ansehen' END AS ergebnis
FROM ist
UNION ALL
SELECT 'Laufzeit ohne Uhrzeit, Beginn/Ende/offenes Ende wie geplant',
       CASE WHEN count(*) FILTER (WHERE datum = soll_datum AND datum_bis = soll_bis AND ende_offen = soll_offen
                                    AND uhrzeit IS NULL) = 5 THEN 'ok' ELSE 'bitte ansehen' END
FROM ist
UNION ALL
SELECT 'Unterkategorie ausstellungen, Felder geschützt, sichtbar',
       CASE WHEN count(*) FILTER (WHERE unterkategorie = 'ausstellungen' AND abgelehnt = false
                                    AND redaktion_felder @> ARRAY['datum', 'datum_bis', 'titel', 'ende_offen', 'unterkategorie'])
                 = 5 THEN 'ok' ELSE 'bitte ansehen' END
FROM ist
UNION ALL
SELECT 'OSLM-Zeilen mit Ort-Eintrag (Ortsseite)',
       CASE WHEN count(*) FILTER (WHERE ort = 'Oberschlesisches Landesmuseum'
                                    AND ort_id = (SELECT o.id FROM public.orte o WHERE o.slug = 'oberschlesisches-landesmuseum'))
                 = 4 THEN 'ok' ELSE 'bitte ansehen' END
FROM ist
UNION ALL
SELECT 'keine zweite Zeile derselben Seite mit gleichem Titel',
       CASE WHEN NOT EXISTS (
         SELECT 1 FROM public.events e JOIN ist i ON e.quelle_url = i.quelle_url AND e.titel = i.titel AND e.id <> i.id)
            THEN 'ok' ELSE 'bitte ansehen' END;
