# Plan: „Zum Kalender hinzufügen“

Stand 18.12.2026 · Status: **Entwurf, wartet auf Freigabe**

## 1. Anlass

Der Auftraggeber möchte, dass man jedes Event mit einem Tipp in den eigenen Kalender übernehmen kann. Das gilt auf
der ganzen Website und in der App. Bisher gibt es das nirgends. Die Highlights im Ausblick
(`docs/plan-ausblick-highlights-2026-12-18.md`, E19) brauchen dieselben Bausteine für ihren Export mit Auswahl.

## 2. Ziel

- Auf jeder Event-Seite gibt es einen Knopf **„Zum Kalender hinzufügen“**. Ein Tipp liefert eine Kalenderdatei
  (`.ics`). iPhone, Android, Google Kalender und Outlook übernehmen sie als Termin.
- Mehrere Events lassen sich in **einer** Datei exportieren. Das nutzen die Highlights.
- Es gibt **kein Kalender-Abo** (Entscheidung des Auftraggebers vom 18.12.2026).

## 3. Entscheidungen

Mit K und Auftraggeber markierte Punkte sind entschieden. Mit K und Vorschlag markierte Punkte schlage ich vor, sie
werden mit der Freigabe verbindlich.

| Nr. | Thema | Entscheidung |
|---|---|---|
| K1 | Ort des Knopfs (Vorschlag) | Event-Seite (`web/app/event/[kategorie]/[slug]/page.tsx`): in der Kopfzeile neben „Teilen“ und „Merken“ als Symbol `calendar_add_on` (Material Symbols, wie die übrigen Knöpfe) mit Beschriftung für Vorlesehilfen; zusätzlich als Textlink unter Datum und Uhrzeit. Nicht bei abgesagten und vergangenen Events. |
| K2 | Welcher Termin (Vorschlag) | Der Termin, den die Seite zeigt: Datum und Uhrzeit des Events. Gibt es mehrere Uhrzeiten am Tag („3 Termine an diesem Tag“), gilt die Uhrzeit dieser Seite. Ohne Uhrzeit wird der Termin ganztägig. Ein mehrtägiges Event (`datum_bis`) wird ganztägig von–bis eingetragen. |
| K3 | Dauer (Vorschlag) | Das Ende kennen wir fast nie. Vorschlag: Beginn plus 2 Stunden. In der Beschreibung steht dann „Ende nicht bekannt“. |
| K4 | Inhalt (Vorschlag) | Titel; Ort mit Adresse; Beschreibung: die ersten etwa 300 Zeichen unseres Textes, dazu „Mehr: “ und der Link zur Event-Seite; Link (`URL`) zur Event-Seite. `UID` = `<event-id>@diesdas.events`, damit ein erneuter Import den Termin aktualisiert statt ihn zu verdoppeln. Zeitzone Europe/Berlin mit `VTIMEZONE`. Text nach RFC 5545 maskiert und umgebrochen (Zeilen höchstens 75 Byte, CRLF). Dateiname nach dem Slug des Events. Abgesagte Events bekommen `STATUS:CANCELLED`, falls sie über eine Auswahl doch hineinkommen. |
| K5 | Technik (Vorschlag) | Reine Bausteine in `web/lib/kalender.ts` (getestet). Route `GET /api/kalender?ids=<id>[,<id>…]` (höchstens 100 IDs, nur sichtbare, nicht abgelehnte Events) liefert `text/calendar` als Download. Die IDs sind keine persönlichen Daten, die Antwort darf kurz zwischengespeichert werden. |
| K6 | App (Vorschlag) | In der App-Hülle laden Downloads aus dem WebView nicht zuverlässig. Die App öffnet die Kalender-Adresse deshalb mit dem vorhandenen Plugin `@capacitor/app-launcher` im System. Auf dem iPhone bietet Safari dann „Zum Kalender hinzufügen“, auf Android öffnet die Kalender-App. Am Gerät zu prüfen (Abnahme 3). |
| K7 | Datenschutz (Vorschlag) | Es wird nichts gespeichert und nichts an Dritte übertragen. Die Datei entsteht auf unserem Server aus öffentlichen Event-Daten. Die Datenschutzerklärung braucht keine Änderung. |
| K8 | Schalter (Vorschlag) | `KALENDER_EXPORT_AKTIV` in `web/lib/schalter.ts`. Ist er aus, gibt es keinen Knopf und keine Route. |

### Fragen an den Auftraggeber

- **Q1 Weitere Stellen:** Nur auf der Event-Seite oder zusätzlich auf den Event-Karten in Listen, z. B. per langem
  Druck oder im Menü der Karte? Und in der Merkliste mit „Alle gemerkten in den Kalender“? Vorschlag: Event-Seite
  und Merkliste. Auf den Karten wird es zu voll.
- **Q2 Dauer:** Passen 2 Stunden als Standard, wenn das Ende unbekannt ist?

## 4. Schritte

| Nr. | Schritt | Inhalt |
|---|---|---|
| 1 | Bausteine | `web/lib/kalender.ts`: Termin aus Event (K2–K4), Datei aus mehreren Terminen, Maskieren und Umbrechen. Tests für Uhrzeit, ganztägig, mehrtägig, Sommer- und Winterzeit, Sonderzeichen (Komma, Semikolon, Umlaute, Zeilenumbruch), lange Titel. |
| 2 | Route | `GET /api/kalender` mit ID-Liste, Prüfung der IDs, Fehler auf Deutsch, Tests. |
| 3 | Knopf | Event-Seite (K1), Schalter (K8), App-Weg (K6). |
| 4 | Gerätetest | Abnahme 3 auf echten Geräten. |
| 5 | Prüfung | Cursor (Anhang A), Befunde einarbeiten. |
| 6 | Livegang | Deploy mit Schalter aus, Gerätetest live, dann Schalter an. |

## 5. Abnahme

1. Ein Tipp auf der Event-Seite liefert eine Datei. Titel, Ort, Beginn (auch an Tagen mit Zeitumstellung), Dauer,
   Beschreibung und Link stimmen.
2. Ganztägige und mehrtägige Events stehen als ganze Tage im Kalender. Ein zweiter Import verdoppelt nichts.
3. Geprüft mit iPhone (Safari und App), Android (Chrome und App), Google Kalender im Browser und Outlook.
4. Abgesagte und vergangene Events haben keinen Knopf.
5. Tests, `tsc` und Lint sind grün.

## 6. Risiken und Rückweg

- **App:** Verhalten des Systems beim Öffnen von `.ics` unterscheidet sich je nach Version (K6). Notfalls zeigt die
  App den Knopf erst nach erfolgreichem Gerätetest.
- **Rückweg:** Schalter `KALENDER_EXPORT_AKTIV` aus.

## 7. Historie

- 18.12.2026: Auftrag des Auftraggebers („auf allen Seiten die neue Funktion ‚Zum Kalender hinzufügen' erstellen“),
  Abo verworfen. Plan als Entwurf angelegt.

## Anhang A – Prüfauftrag für Cursor

```text
Prüfe im Projekt DiesDasDüsseldorf (C:\Claude_DDD) den Plan docs/plan-kalender-export-2026-12-18.md und die Umsetzung
(git diff origin/claude/setup-project-structure-5QNOf..HEAD). Nichts ändern außer deinem Bericht, nicht pushen.
Grundlage CLAUDE.md. Prüfe besonders: RFC-5545-Korrektheit (VTIMEZONE Europe/Berlin, DTSTART/DTEND bei Uhrzeit,
ganztägig und mehrtägig – DTEND exklusiv, Maskierung von , ; \ und Zeilenumbrüchen, Zeilenumbruch bei 75 Byte mit
UTF-8, CRLF, stabile UID); Route /api/kalender (ID-Prüfung, Obergrenze, nur sichtbare Events, Content-Type und
Content-Disposition, Cache); Knopf nur bei kommenden, nicht abgesagten Events; App-Weg über @capacitor/app-launcher;
Schalter KALENDER_EXPORT_AKTIV; Barrierefreiheit.
Tests: cd web; npx vitest run; npx tsc --noEmit
Bericht nach docs/cursor-pruefung-kalender-export-<datum>.md, Befunde mit Schwere, Datei:Zeile, Ersatztext, am Ende
„pushfähig: ja/nein“.
```
