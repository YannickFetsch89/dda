-- einwilligungstexte_2026-12-17.sql – DiesDasDüsseldorf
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
-- sha256 push-wochenende-2026-12-2 eb5fa80e25508bf43ca20b21abaf06c78a96d8d62ef4f5dd8731a197c9b6fe56

INSERT INTO public.einwilligungstexte (version, art, zweck, sprache, text)
VALUES
    ('push-wochenende-2026-12-2', 'push_wochenende', 'Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO und § 7 Abs. 2 UWG: Wochenend-Tipps per Push-Mitteilung in der App (auch ohne Konto, Nachweis in push_geraete)', 'de',
     'Ich bin mindestens 16 Jahre alt und möchte einmal pro Woche, in der Regel donnerstags, von dies.das eine Mitteilung mit redaktionell ausgewählten Event-Tipps fürs Wochenende in Düsseldorf auf diesem Gerät bekommen. Dafür verarbeitet dies.das eine Kennung dieser App-Installation; zugestellt werden die Mitteilungen über Firebase Cloud Messaging von Google, auf dem iPhone zusätzlich über den Push-Dienst von Apple. Die Einwilligung ist freiwillig. Du kannst sie jederzeit unter „Mitteilungen“ in der App mit Wirkung für die Zukunft widerrufen oder Mitteilungen in den Einstellungen deines Handys abschalten. Mehr dazu in der Datenschutzerklärung.')
ON CONFLICT (version) DO NOTHING;

-- Kontrolle: Fassung vorhanden und Wortlaut identisch mit dem Code?
WITH erwartet (version, pruefsumme) AS (
    VALUES
    ('push-wochenende-2026-12-2', 'eb5fa80e25508bf43ca20b21abaf06c78a96d8d62ef4f5dd8731a197c9b6fe56')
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
