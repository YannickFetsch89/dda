-- Dubletten aufräumen – DiesDasDüsseldorf, erzeugt am 2026-12-22 von pipeline/dubletten_sql.py
-- Im Supabase-SQL-Editor als Ganzes ausführen (eine Transaktion). Betrifft nur Events ab heute.
-- Dubletten werden ausgeblendet (abgelehnt = true) und per 301 auf das behaltene Event umgeleitet.
-- Plan Scraper-Nachlauf Schritt 5 (E3, Ortsname im Titelvergleich). Die vier Paare „Leise rieselt der Schmäh“
-- (VisitDüsseldorf ← PRINZ, 23./25./26./27.12.) sind von Hand herausgenommen (Cursor-Prüfung Schritte 5–7, Befund 2):
-- apollo_vorstellungen_2026-12-22.sql blendet beide Zeilen aus und leitet direkt auf die Spielzeit – so ist die
-- Reihenfolge der beiden Dateien egal. Übrig: 5 Paare.

BEGIN;

-- 2. Dubletten: behaltenes Event ergänzen, Dublette ausblenden und umleiten
-- 2026-12-31: „Silvester Spezial w/ Secondfloor, Karmaboy, BENINCASA, Majus“ [Bilker Bunker, 21:00]  ←  „Schleuse Zwei: Silvester Spezial“ [VisitDüsseldorf, 21:00]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse) FROM public.events d WHERE k.id = '701ae299-a3f5-43cb-a0dd-3133e559a54e' AND d.id = 'e58a63c8-0639-4dff-bbc6-3902b753d87c';
UPDATE public.events SET abgelehnt = true WHERE id = 'e58a63c8-0639-4dff-bbc6-3902b753d87c';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('e58a63c8-0639-4dff-bbc6-3902b753d87c', 'schleuse-zwei-silvester-spezial-schleuse-zwei-im-bilker-b-2026-12-31', 'weiterleiten', '/event/nightlife/silvester-spezial-w-secondfloor-karmaboy-benincasa-majuskica-schleuse-zwei-2026-12-31') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();
-- 2026-12-31: „Silvestermenü im Zweigleisig – vier Gänge japanische Fusionk“ [Event-Meldung, 17:00]  ←  „Silvestermenü 2026 – Vier Gänge im Restaurant Zweigleisig Dü“ [AllEvents.in Düsseldorf, 17:00]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse) FROM public.events d WHERE k.id = '6661107f-f68b-4758-953b-8bc54a0a5cc7' AND d.id = '7edebdd8-e884-41cb-bd15-77ad1b302c6e';
UPDATE public.events SET abgelehnt = true WHERE id = '7edebdd8-e884-41cb-bd15-77ad1b302c6e';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('7edebdd8-e884-41cb-bd15-77ad1b302c6e', 'silvestermenue-2026-vier-gaenge-im-restaurant-zweigleisig-du-restaurant-zweigleisig-du-2026-12-31', 'weiterleiten', '/event/food/silvestermenue-im-zweigleisig-vier-gaenge-japanische-fusionk-restaurant-zweigleisig-2026-12-31') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();
-- 2027-01-09: „Tim Peters - Herzrasen Tour 2027“ [Capitol Theater Düsseldorf, 20:00]  ←  „Tim Peters in Düsseldorf“ [AllEvents.in Düsseldorf, 20:00]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse) FROM public.events d WHERE k.id = 'f1d12822-a8ee-45c2-b973-131603a4d8d0' AND d.id = '841bc288-43b1-4686-ae59-2dcc712790b6';
UPDATE public.events SET abgelehnt = true WHERE id = '841bc288-43b1-4686-ae59-2dcc712790b6';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('841bc288-43b1-4686-ae59-2dcc712790b6', 'tim-peters-in-duesseldorf-capitol-theater-club-2027-01-09', 'weiterleiten', '/event/kultur/tim-peters-herzrasen-tour-2027-capitol-theater-2027-01-09') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();
-- 2027-01-10: „„Die Unfassbaren“ – Magie und Hypnose live in Düsseldorf“ [Capitol Theater Düsseldorf, –]  ←  „Die Unfassbaren: Magie, Comedy & Hypnose“ [Rausgegangen, 14:30]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse), uhrzeit = d.uhrzeit FROM public.events d WHERE k.id = '7b016286-5ab5-40c5-8b26-bb2fb10cc293' AND d.id = 'd6fc2ffa-5350-4578-b68f-761441285104';
UPDATE public.events SET abgelehnt = true WHERE id = 'd6fc2ffa-5350-4578-b68f-761441285104';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('d6fc2ffa-5350-4578-b68f-761441285104', 'die-unfassbaren-magie-comedy-hypnose-capitol-theater-2027-01-10', 'weiterleiten', '/event/kultur/die-unfassbaren-magie-und-hypnose-live-in-duesseldorf-capitol-theater-2027-01-10') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();
-- 2027-01-20: „London Symphony Orchestra & Víkingur Ólafsson, Klavier“ [VisitDüsseldorf, 20:00]  ←  „London Symphony Orchestra in Düsseldorf“ [AllEvents.in Düsseldorf, 20:00]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse) FROM public.events d WHERE k.id = '514c1a3a-7539-4635-8aef-ffd2471964e2' AND d.id = '519b9f20-ad3f-4fcb-aeb6-194a920fee2e';
UPDATE public.events SET abgelehnt = true WHERE id = '519b9f20-ad3f-4fcb-aeb6-194a920fee2e';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('519b9f20-ad3f-4fcb-aeb6-194a920fee2e', 'london-symphony-orchestra-in-duesseldorf-tonhalle-duesseldorf-2027-01-20', 'weiterleiten', '/event/musik/london-symphony-orchestra-vikingur-olafsson-klavier-tonhalle-duesseldorf-2027-01-20') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();


COMMIT;

-- Kontrolle: neue Weiterleitungen von heute
SELECT slug, ziel FROM public.event_seo_entscheidungen WHERE aktion = 'weiterleiten' AND entschieden_am::date = CURRENT_DATE ORDER BY slug;
