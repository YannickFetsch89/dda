-- Magazin: Darts-Beitrag – Windows-Zeilenenden (CR) aus dem Text entfernen. Der neue Text aus
-- magazin_darts_korrektur_2026-12-11.sql ist inhaltlich richtig angekommen, aber beim Kopieren mit CRLF (11.12.2026).
-- Nur im SQL-Editor (postgres). Wiederholbar: ein zweiter Lauf ändert nichts.

BEGIN;

UPDATE public.magazin_beitraege
SET inhalt_md = replace(inhalt_md, chr(13), ''),
    aktualisiert_am = now()
WHERE slug = 'darts-wm-schauen-in-duesseldorf' AND status = 'veroeffentlicht' AND strpos(inhalt_md, chr(13)) > 0;

COMMIT;

-- Kontrolle – erwartet eine Zeile mit „ok“
SELECT slug,
       CASE WHEN inhalt_md LIKE '%Den zweiten **Sutton''s**%' AND inhalt_md NOT LIKE '%Illustration: dies.das%'
                 AND strpos(inhalt_md, chr(13)) = 0 THEN 'ok' ELSE 'FEHLER' END AS kontrolle
FROM public.magazin_beitraege WHERE slug = 'darts-wm-schauen-in-duesseldorf';
