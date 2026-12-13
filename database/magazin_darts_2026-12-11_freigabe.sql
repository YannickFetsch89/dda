-- Magazin: „Darts-WM in Düsseldorf“ (Dan Suttner, Nachtleben) veröffentlichen – ERST nach der Durchsicht der Vorschau.
-- Der Entwurf wurde am 11.12.2026 aus der Claude-Code-Session als „in_pruefung“ angelegt (Prüfung grün, Text in
-- docs/magazin-startbeitraege/beitraege_2026_12_11.py). Nur im SQL-/Table-Editor (postgres). Alternativ: Freigabe im Admin.

BEGIN;

UPDATE public.magazin_beitraege
SET status = 'veroeffentlicht', veroeffentlicht_am = now(), freigegeben_von = 'Yannick Fetsch'
WHERE slug = 'darts-wm-schauen-in-duesseldorf' AND status = 'in_pruefung';

COMMIT;

-- Kontrollabfrage – erwartet eine Zeile mit „ok“
SELECT slug, status, veroeffentlicht_am,
       CASE WHEN status = 'veroeffentlicht' AND vorschau_hash IS NULL THEN 'ok' ELSE 'FEHLER' END AS kontrolle
FROM public.magazin_beitraege WHERE slug = 'darts-wm-schauen-in-duesseldorf';
