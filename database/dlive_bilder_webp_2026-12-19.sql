-- d-live: tote Bildadressen auf .webp umstellen (DiesDasDüsseldorf, 19.12.2026)
-- Projekt dqckcszxoyaxiwwcgxxk. Wiederholbar. Kann SOFORT ausgeführt werden (unabhängig vom Deploy).
-- Im Supabase-SQL-Editor: Teil 1 (nur lesen) allein ausführen, danach Teil 2 samt Kontrolle (der Editor zeigt nur
-- das Ergebnis der letzten Anweisung).
--
-- Hintergrund: d-live liefert die Event-Bilder seit kurzem als .webp statt .jpg/.png (gleicher Pfad, gleicher Hash).
-- Die gespeicherten Adressen antworten mit 404 (Stichprobe 19.12.: 6 von 6, die .webp-Fassung jeweils 200); der
-- Bild-Proxy /bild/event/<id> liefert dann 404 und die Karten zeigen Symbolbilder. Die API nennt für 201 von 202
-- kommenden Terminen genau die .webp-Fassung derselben Adresse. Der Scraper ersetzte ein vorhandenes Bild bisher nie;
-- ab dem Deploy der Korrektur (database/client.py, _gleiche_hauptquelle) übernimmt der Lauf die neue Adresse der
-- Hauptquelle selbst. Diese Datei zieht den Bestand sofort nach.
-- Die Website hält die Bildadresse je Event bis zu einem Tag im Zwischenspeicher – die Bilder erscheinen also
-- spätestens nach einem Tag.
-- Rückweg: dieselbe Ersetzung von .webp zurück (die alten Adressen sind aber tot).

-- ── Teil 1: ansehen (nur lesen) ─────────────────────────────────────────────────────────────────────────────────────
SELECT count(*) AS umzustellen,
       count(*) FILTER (WHERE bild_url ~* '\.png$') AS davon_png,
       min(bild_url) AS beispiel_alt,
       regexp_replace(min(bild_url), '\.(jpe?g|png)$', '.webp', 'i') AS beispiel_neu
FROM public.events
WHERE quelle_name = 'd-live' AND datum >= CURRENT_DATE
  AND bild_url ~* '^https://www\.d-live\.de/fileadmin/_processed_/.+/csm_[^/]+\.(jpe?g|png)$'
  AND NOT ('bild_url' = ANY (COALESCE(redaktion_felder, '{}')));

-- ── Teil 2: umstellen ───────────────────────────────────────────────────────────────────────────────────────────────
UPDATE public.events
SET bild_url = regexp_replace(bild_url, '\.(jpe?g|png)$', '.webp', 'i')
WHERE quelle_name = 'd-live' AND datum >= CURRENT_DATE
  AND bild_url ~* '^https://www\.d-live\.de/fileadmin/_processed_/.+/csm_[^/]+\.(jpe?g|png)$'
  AND NOT ('bild_url' = ANY (COALESCE(redaktion_felder, '{}')));

-- ── Kontrolle („ok“) ────────────────────────────────────────────────────────────────────────────────────────────────
SELECT 'd-live-Bilder auf .webp' AS pruefung,
       CASE WHEN count(*) = 0 THEN 'ok'
            ELSE count(*) || ' Zeilen noch mit .jpg/.png – Teil 2 erneut ausführen' END AS ergebnis
FROM public.events
WHERE quelle_name = 'd-live' AND datum >= CURRENT_DATE
  AND bild_url ~* '^https://www\.d-live\.de/fileadmin/_processed_/.+/csm_[^/]+\.(jpe?g|png)$'
  AND NOT ('bild_url' = ANY (COALESCE(redaktion_felder, '{}')));
