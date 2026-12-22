-- Dubletten aufräumen – DiesDasDüsseldorf, erzeugt am 2026-12-22 von pipeline/dubletten_sql.py
-- Im Supabase-SQL-Editor als Ganzes ausführen (eine Transaktion). Betrifft nur Events ab heute.
-- Dubletten werden ausgeblendet (abgelehnt = true) und per 301 auf das behaltene Event umgeleitet.

BEGIN;

-- 2. Dubletten: behaltenes Event ergänzen, Dublette ausblenden und umleiten
-- 2026-12-26: „meet+talk – Dialoge zu Gregor Schneiders Haus u r 2026“ [Kunsthalle Düsseldorf, –]  ←  „meet+talk – Dialoge zu Gregor Schneider. Haus u r 2026“ [Rausgegangen, 13:30]
UPDATE public.events k SET bild_url = COALESCE(NULLIF(k.bild_url, ''), d.bild_url), beschreibung = COALESCE(NULLIF(k.beschreibung, ''), d.beschreibung), preis = COALESCE(NULLIF(k.preis, ''), d.preis), adresse = COALESCE(NULLIF(k.adresse, ''), d.adresse), uhrzeit = d.uhrzeit FROM public.events d WHERE k.id = 'e456781a-d439-429a-bb94-fc10bbd01b5b' AND d.id = '9ee1b0a8-6466-49f1-924a-25d3c683b15e';
UPDATE public.events SET abgelehnt = true WHERE id = '9ee1b0a8-6466-49f1-924a-25d3c683b15e';
INSERT INTO public.event_seo_entscheidungen (event_id, slug, aktion, ziel) VALUES ('9ee1b0a8-6466-49f1-924a-25d3c683b15e', 'meet-talk-dialoge-zu-gregor-schneider-haus-u-r-2026-kunsthalle-duesseldorf-2026-12-26', 'weiterleiten', '/event/community/meet-talk-dialoge-zu-gregor-schneiders-haus-u-r-2026-kunsthalle-duesseldorf-2026-12-26') ON CONFLICT (event_id) DO UPDATE SET aktion = 'weiterleiten', ziel = EXCLUDED.ziel, entschieden_am = now();


COMMIT;

-- Kontrolle: neue Weiterleitungen von heute
SELECT slug, ziel FROM public.event_seo_entscheidungen WHERE aktion = 'weiterleiten' AND entschieden_am::date = CURRENT_DATE ORDER BY slug;
