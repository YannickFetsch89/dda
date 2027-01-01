-- Dubletten aufräumen – DiesDasDüsseldorf, erzeugt am 2027-01-01 von pipeline/dubletten_sql.py
-- Im Supabase-SQL-Editor als Ganzes ausführen (eine Transaktion). Betrifft nur Events ab heute.
-- Dubletten werden ausgeblendet (abgelehnt = true) und per 301 auf das behaltene Event umgeleitet.

BEGIN;

-- 2. Dubletten: behaltenes Event ergänzen, Dublette ausblenden und umleiten
-- 2027-01-02: „Flingern kulinarisch – Die Food Tour“ [VisitDüsseldorf, 15:00]  ←  „XFood Tour – Flingern kulinarisch | Adventure World Tours“ [PRINZ.de Düsseldorf, 15:00]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse) FROM public.events d WHERE k.id = 'ac417c06-bd4b-48c4-a5cf-5e305e4bc1c3' AND d.id = '0624d800-d5b3-45b4-b7b7-4f7a13dbae12';
UPDATE public.events SET abgelehnt = true WHERE id = '0624d800-d5b3-45b4-b7b7-4f7a13dbae12';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('0624d800-d5b3-45b4-b7b7-4f7a13dbae12', 'xfood-tour-flingern-kulinarisch-adventure-world-tours-s-und-u-bahnhof-flingern-2027-01-02', 'weiterleiten', '/event/stadtfuehrung/flingern-kulinarisch-die-food-tour-s-und-u-bahnhof-flingern-2027-01-02') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();
-- 2027-01-03: „Flingern kulinarisch – Die Food Tour“ [VisitDüsseldorf, 15:00]  ←  „XFood Tour – Flingern kulinarisch | Adventure World Tours“ [PRINZ.de Düsseldorf, 15:00]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse) FROM public.events d WHERE k.id = '22978910-0bb1-49b9-b46b-ebde03bd5408' AND d.id = 'd69b8c4f-3c1b-4d4f-ae7f-e7338a3981c6';
UPDATE public.events SET abgelehnt = true WHERE id = 'd69b8c4f-3c1b-4d4f-ae7f-e7338a3981c6';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('d69b8c4f-3c1b-4d4f-ae7f-e7338a3981c6', 'xfood-tour-flingern-kulinarisch-adventure-world-tours-s-und-u-bahnhof-flingern-2027-01-03', 'weiterleiten', '/event/stadtfuehrung/flingern-kulinarisch-die-food-tour-s-und-u-bahnhof-flingern-2027-01-03') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();
-- 2027-01-04: „Flingern kulinarisch – Die Food Tour“ [VisitDüsseldorf, 15:00]  ←  „XFood Tour – Flingern kulinarisch | Adventure World Tours“ [PRINZ.de Düsseldorf, 15:00]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse) FROM public.events d WHERE k.id = '026cdb9b-2ebf-4718-bd10-efba58da65e2' AND d.id = '8cf75988-6ba0-46bc-bb0d-e5537e4c734c';
UPDATE public.events SET abgelehnt = true WHERE id = '8cf75988-6ba0-46bc-bb0d-e5537e4c734c';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('8cf75988-6ba0-46bc-bb0d-e5537e4c734c', 'xfood-tour-flingern-kulinarisch-adventure-world-tours-s-und-u-bahnhof-flingern-2027-01-04', 'weiterleiten', '/event/stadtfuehrung/flingern-kulinarisch-die-food-tour-s-und-u-bahnhof-flingern-2027-01-04') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();
-- 2027-01-05: „Flingern kulinarisch – Die Food Tour“ [VisitDüsseldorf, 15:00]  ←  „XFood Tour – Flingern kulinarisch | Adventure World Tours“ [PRINZ.de Düsseldorf, 15:00]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse) FROM public.events d WHERE k.id = '1843bae7-5cfe-4ec0-bd7b-c90421a4263f' AND d.id = '752433b8-d2f3-4ef5-89f0-c6696f68123e';
UPDATE public.events SET abgelehnt = true WHERE id = '752433b8-d2f3-4ef5-89f0-c6696f68123e';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('752433b8-d2f3-4ef5-89f0-c6696f68123e', 'xfood-tour-flingern-kulinarisch-adventure-world-tours-s-und-u-bahnhof-flingern-2027-01-05', 'weiterleiten', '/event/stadtfuehrung/flingern-kulinarisch-die-food-tour-s-und-u-bahnhof-flingern-2027-01-05') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();
-- 2027-01-06: „Flingern kulinarisch – Die Food Tour“ [VisitDüsseldorf, 15:00]  ←  „XFood Tour – Flingern kulinarisch | Adventure World Tours“ [PRINZ.de Düsseldorf, 15:00]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse) FROM public.events d WHERE k.id = 'a9eb3bc7-2443-4a3a-875c-082a37326dce' AND d.id = '35c2f5db-7d76-4468-b2da-cdcd9513f938';
UPDATE public.events SET abgelehnt = true WHERE id = '35c2f5db-7d76-4468-b2da-cdcd9513f938';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('35c2f5db-7d76-4468-b2da-cdcd9513f938', 'xfood-tour-flingern-kulinarisch-adventure-world-tours-s-und-u-bahnhof-flingern-2027-01-06', 'weiterleiten', '/event/stadtfuehrung/flingern-kulinarisch-die-food-tour-s-und-u-bahnhof-flingern-2027-01-06') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();


COMMIT;

-- Kontrolle: neue Weiterleitungen von heute
SELECT slug, ziel FROM public.event_seo_entscheidungen WHERE aktion = 'weiterleiten' AND entschieden_am::date = CURRENT_DATE ORDER BY slug;
