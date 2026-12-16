-- einwilligungstexte_2026-12-15.sql – DiesDasDüsseldorf
-- Freigegebene Wortlaute der Einwilligungen und Hinweise für Nutzerkonten (Plan 4.4, Schritt 6).
-- Neue Fassung(en), die schriftliche Freigabe des Anwalts holt der Auftraggeber ein. ERZEUGT von web/scripts/einwilligungstexte-sql.mjs
-- aus web/lib/konto/texte.ts – nicht von Hand ändern. Neue Fassungen bekommen eine neue Version (neue Zeile).
--
-- VORAUSSETZUNG: database/konten_2026-11-16.sql ist gelaufen (Tabelle einwilligungstexte existiert).
-- Wiederholbar: Eine schon vorhandene Version wird nicht überschrieben (die Tabelle ist ohnehin unveränderlich).
-- Die Kontrollabfrage am Ende vergleicht jede gespeicherte Fassung mit der Prüfsumme aus dem Code.
-- Erwartet: eine Zeile mit „ok“. Steht dort „FEHLER“, bitte an Claude geben.
--
-- Prüfsummen (SHA-256 über den Text in UTF-8), vom Test tests/konto-texte.test.ts gegen den Code geprüft:
-- sha256 push-wochenende-2026-12 77bf99108af6bc2dafa322eb2916613e374ae8fda5c8f879bb0aca92759d79ff

INSERT INTO public.einwilligungstexte (version, art, zweck, sprache, text)
VALUES
    ('push-wochenende-2026-12', 'push_wochenende', 'Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO und § 7 Abs. 2 UWG: Wochenend-Tipps per Push-Mitteilung in der App (auch ohne Konto, Nachweis in push_geraete)', 'de',
     'Ich möchte donnerstags eine Mitteilung von dies.das mit Event-Tipps fürs Wochenende in Düsseldorf auf diesem Gerät bekommen. Dafür speichert dies.das eine Kennung dieses Geräts; zugestellt werden die Mitteilungen über Firebase Cloud Messaging von Google. Du kannst das jederzeit unter „Mitteilungen“ oder in den Einstellungen deines Handys abschalten.')
ON CONFLICT (version) DO NOTHING;

-- Kontrolle: Fassung vorhanden und Wortlaut identisch mit dem Code?
WITH erwartet (version, pruefsumme) AS (
    VALUES
    ('push-wochenende-2026-12', '77bf99108af6bc2dafa322eb2916613e374ae8fda5c8f879bb0aca92759d79ff')
)
SELECT e.version,
       t.art,
       t.gueltig_ab,
       CASE
           WHEN t.version IS NULL THEN 'FEHLER: fehlt'
           WHEN encode(sha256(convert_to(t.text, 'UTF8')), 'hex') = e.pruefsumme THEN 'ok'
           ELSE 'FEHLER: Wortlaut weicht vom Code ab'
       END AS ergebnis
FROM erwartet e
LEFT JOIN public.einwilligungstexte t ON t.version = e.version
ORDER BY e.version;
