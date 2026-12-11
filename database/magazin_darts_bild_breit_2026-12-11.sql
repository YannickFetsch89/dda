-- Magazin: Darts-Beitrag – Zwischenbild „Dartwurf“ als Band über die ganze Bildschirmbreite (Designvariante
-- {{bild-breit:…}}, Auftraggeber 11.12.2026). Erst ausführen, wenn der Deploy mit der Variante live ist.
-- Nur im SQL-Editor (postgres). Wiederholbar: ein zweiter Lauf ändert nichts.

BEGIN;

UPDATE public.magazin_beitraege
SET inhalt_md = replace(inhalt_md, '{{bild:ki-20261211114731-bd70', '{{bild-breit:ki-20261211114731-bd70'),
    aktualisiert_am = now()
WHERE slug = 'darts-wm-schauen-in-duesseldorf' AND status = 'veroeffentlicht'
  AND strpos(inhalt_md, '{{bild:ki-20261211114731-bd70') > 0;

COMMIT;

-- Kontrolle – erwartet eine Zeile mit „ok“
SELECT slug,
       CASE WHEN strpos(inhalt_md, '{{bild-breit:ki-20261211114731-bd70') > 0
                 AND strpos(inhalt_md, '{{bild:ki-20261211114731-bd70') = 0
                 AND strpos(inhalt_md, chr(13)) = 0 THEN 'ok' ELSE 'FEHLER' END AS kontrolle
FROM public.magazin_beitraege WHERE slug = 'darts-wm-schauen-in-duesseldorf';
