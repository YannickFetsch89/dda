# Cursor: Nachprüfung Weihnachtsmärkte (WM-1–WM-4) und Prüfung Foto-Regel F7 – Prompt

Branch `claude/fork-orte-guide-935048`, Commit d3e4974d (gegenüber 5fb89d19). Bitte zwei Nachträge mit je einem Urteil
„pushfähig: ja/nein“ schreiben:
1. an `docs/cursor-pruefung-weihnachtsmaerkte-saisonende-2027-01-02.md`,
2. als neuer Bericht `docs/cursor-pruefung-fingerabdruck-f7-2027-01-02.md`.

## A. Weihnachtsmärkte, Nachprüfung
- **Neu:** `web/lib/guide-schalter.ts` mit `guideGesperrt(pfad)`.
  - Für Weihnachtsmärkte (`/guides/weihnachtsmaerkte…`, `/weihnachtsmaerkte…`) richtet es sich nach
    `WEIHNACHTSMAERKTE_VERLINKT`, für `/guides/spielplaetze…` nach `SPIELPLAETZE_VERLINKT`.
  - Es steht in einer eigenen Datei, damit Tests den Schalter ersetzen können.
- **WM-1:** `bandZiel` in `lib/stadtereignisse.ts` nutzt `guideGesperrt`. Ohne internen Link bleibt die Website als Ziel.
- **WM-2:** In `components/magazin.tsx` nutzen `GuideKasten` und interne Markdown-Links `guideGesperrt`; gesperrte Links
  stehen als Text.
  Reicht das für alle Magazin-Wege? Dazu gehören auch Feed, JSON-LD, Aufmacher, Übersicht, Teaser und Social-Folien,
  die Beiträge zeigen.
- **WM-3:** Tests in `tests/stadtereignisse.test.ts` (Schalter per Getter) und `tests/magazin.test.ts`.
- **WM-4:** Kommentar in `lib/schalter.ts`.
- Weiter gilt: Seiten erreichbar und in der Sitemap (E10). Vitest 1.697, `tsc` ohne Fehler.

## B. Foto-Regel F7 (Plan `docs/plan-google-fotos-fingerabdruck-2026-12-29.md`, Historie 02.01.2027)
Entscheidung des Auftraggebers: Erscheint ein Bild mit neuer Kennung und demselben Fotografen in Googles Liste und ist
der Abdruck-Abstand 0, wird es automatisch übernommen statt markiert.

Umsetzung: `gleiches_bild_suchen` in `scraper/orte/google_fotos_erneuern.py`, Regel-2-Zweig in `bild_pruefen`.
Zu prüfen:
- **Übernahme:** Nur bei Abstand genau 0 und nur beim selben Fotografen (`vom_fotografen`: `autor_url`, sonst Name).
  Kann ein falsches Bild übernommen werden, etwa zwei verschiedene, fast gleiche Fotos desselben Betriebs mit 17×16
  Raster Abstand 0? Ist das Risiko vertretbar?
- **Eintrag:** Er entsteht über `google_foto_eintrag` mit neuem Abdruck, Kennung und `name_datum`. Die Markierung
  entfällt (Grund `None`). Schreiben über `schreiben_versuchen` mit Bedingung über alle Rollen (S4-1). Zwei Schritte
  nur, wenn die alte Kennung fehlt.
- **Kosten:** Bereits markierte Bilder vergleichen täglich nur mit Fotos desselben Fotografen und derselben Maße;
  beim ersten Fehlen alle Fotos des Fotografen. Stand 02.01.: 16 Bilder mit fehlender Kennung. Passt das zur
  Notbremse und zum Kostenrahmen?
- **Probe:** Sie zählt die Abrufe und schreibt nichts. Der Massen-Schutz bleibt unberührt.
- **Sitemap:** Der Trigger wertet die neue Kennung als Inhaltsänderung. Ist das gewollt (S7)?
- **Tests:** `tests/test_google_fotos_erneuern.py` (Übernahme, nur gleiche Maße bei Markierten, ähnlich ≠ gleich,
  fremder Fotograf, geänderter Hinweis-Test). Python 1.686 grün.
