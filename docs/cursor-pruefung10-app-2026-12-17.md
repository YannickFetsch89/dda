# Cursor-Prüfung 10: Rechtliche Nacharbeiten + Tab-Leiste/Workflows (17.12.2026)

Grundlage: `docs/plan-app-2026-11-25.md` Anhang C (ersetzt den engeren Anhang-J-Prompt des App-Erlebnis-Plans);
Historie 16./17.12. und Abschnitt 8; `docs/rechtliche-pruefung-app-2026-12-17.md`.  
Branch `claude/fork-app-885097` (Tip `56e6a44`), Diff `git diff 5501ebc origin/claude/fork-app-885097 -- web pipeline app database .github tests`.
Kein Code geändert.

Selbst nachvollzogen: Diff der betroffenen Dateien, Spezifität der Tab-Leiste, FCM-HTTP-v1-Doku zu `ttl` /
`apns-expiration`, Push-Merker/`keineMitteilungMehr` gegen Server-`zustandNach`, Karten-Widerruf inkl. `storage`-Event,
Datenschutz-App-Abschnitt gegen Code, Einwilligungs-SQL/Test, KI- und Job-Log-Stichproben.

## 1. Tab-Leiste fest und Workflows (Anhang J)

Bereits in der Kurzprüfung zu `277dc11` abgedeckt; im Gesamtdiff unverändert bestätigt.

- Schalter/`data-tableiste` weg; `--leiste-*` an `:root`, iOS über `html[data-app="ios"]`. Geringere Spezifität von
  `.tabbar` trifft keine Gegnerregel (Konto-Leisten nur `display`, Admin `display: none !important`, Theme/
  `@supports`/`prefers-reduced-transparency`/≥768 px bleiben stimmig). Desktop-Resets für `main`/`.fuss`/
  `.merk-hinweis` erhalten; `--leiste-platz` überall definiert (auch `.rundgang-hinweis` ohne Fallback).
- Actions: `checkout@v7`, `setup-node@v7`, `setup-java@v6` (`temurin`/21), `upload-artifact@v7`, `setup-python@v7`
  mit `cache: pip` – keine unserer Inputs betroffen (kein `registry-url`/`pip-install`/`adopt`, kein
  `pull_request_target`). `push.yml` fachlich gleich.

## 2. Laufzeit FCM (`pipeline/push_versand.py`)

`GUELTIG_SEKUNDEN = 86400`. In `fcm_nachricht`: `android.ttl = "86400s"` (Duration-String laut FCM REST),
`apns.headers["apns-expiration"] = str(unix_jetzt + 86400)` (absolute Unix-Zeit als String). Test
`test_gueltigkeit_begrenzt` deckt das ab. Format laut Firebase-Doku korrekt.

`zugang_pruefen`: baut dieselbe Nachricht inkl. ttl/expiration, setzt `validate_only: True`, Token
`PRUEF_TOKEN` (existiert nicht). Antwort `OK` oder `UNGUELTIG` → Zugang ok; Header stören die Probe nicht
(validate_only prüft Payload/Auth, stellt nichts zu).

## 3. Firebase-Kennung (`web/lib/app.ts`)

`keineMitteilungMehr` → nur wenn weder `wochenende` noch `erinnerungen` strikt `true`. Dann Merker weg +
`deleteToken` (still). Aufruf über `merkerNachAntwort` nach erfolgreichem `tokenMelden` / `pushSchalten`
(Lebenszeichen, `tokenReceived`, Schalter).

Ungewolltes Abmelden: Lebenszeichen/tokenReceived schicken nur `{token, plattform}`; Server antwortet mit
`zustandNach` aus der **Zeile**. Wochenend-Tipps an + Erinnerungen aus (z. B. abgemeldetes Konto, Zeile ohne
`nutzer_id`) → `wochenende: true` → Kennung bleibt. Konto-Route bei 401 → Fallback `/api/app/push-geraet`.
Nur wenn die Zeile weg ist bzw. beide Schalter aus (`aktion` löschen/keine) kommt beides `false` →
`deleteToken` beabsichtigt.

`pushStatus` ohne Merker: kein `getToken`, UI „alles aus“. Serverseitig kann die Zeile noch stehen (z. B. Merker
gelöscht, Gerät aber noch in `push_geraete`) – UI weicht ab, bis erneut eingeschaltet oder Aufräumen greift.
**Hinnehmbar** (F3 d: Kennung erst beim Einschalten; Privacy vor Perfektion der Anzeige).

## 4. Karten-Zustimmung (`KartenZustimmung`, Datenschutz)

Server-Snapshot `() => false` → Hydration zeigt zuerst „keine dauerhafte Zustimmung“, Client korrigiert bei
gespeichertem `ddd-karte-zustimmung` (kurz möglich Flicker, üblich). Widerruf: `removeItem` + `KARTE_EVENT`;
`GoogleKarte` abonniert dasselbe Event und `storage` → offene Karten in **anderen Tabs** klappen zu; gleicher Tab
über das Custom-Event. Knopf: `type="button"`, Klasse `konto-textknopf` (Link-Optik); Tipfläche kleiner als 44 px
möglich (Befund gering). Zustand ohne Zustimmung: `role="status"`.

## 5. Abschnitt „App“ (`app-abschnitt.tsx`)

Stimmt mit dem Code überein: Push erst nach Einschalten + Erlaubnis; Daten in `push_geraete`; Firebase/APNs;
24 h Gültigkeit; Speicherdauer bis Abschalten / Konto löschen / ungültiges Token / **90 Tage**
(`AUFRAEUMEN_TAGE` in `push_versand.py`); `deleteToken` beim Alles-aus; kein Analytics in der App; OSM-Kacheln
vom eigenen Server; Standort nur lokal in der Guide-Karte. Nummerierung: `AppAbschnitt nr={nr(17)}` mit
`nr = konten && alt >= 13 ? alt + 1 : alt` → 17 ohne Konten, 18 mit Konten; Folgeabschnitt Aktualität `nr(18)`.

## 6. Einwilligung Wochenend-Tipps

Version `push-wochenende-2026-12-2` in `konfig.ts` / `texte.ts`; SQL
`database/einwilligungstexte_2026-12-17.sql` mit `ON CONFLICT DO NOTHING` und Kontroll-`ok`-Zeile; alte Fassung
`-2026-12` bleibt in der Tabelle für bestehende Nachweise. Vitest `konto-texte.test.ts` prüft SHA-256 Code ↔ SQL.
**Vor dem Deploy SQL im Supabase-Editor ausführen** – sonst scheitert Einschalten am Fremdschlüssel (Plan-Historie).

## 7. Datenschutz allgemein (KI, GitHub, Auftragsverarbeiter)

- **KI:** Text nennt Claude API + xAI Grok Imagine (statt DALL-E). Pipelines (`categorizer`/`beschreibung_*`/
  `magazin*`/`social.py`, `web/lib/social/befehl-ki.ts`) arbeiten mit Event-/Orts-/Redaktionstexten bzw. Magazin-
  Briefings, nicht mit Konto, Merkliste, Newsletter, Push oder „Event melden“-Kontaktdaten – Aussage stimmig.
- **GitHub (Abschnitt 9):** Jobs newsletter / meldung-mail / geburtstag / push loggen Zähler, Fehlertypen und
  „Testgerät *nr*“, **keine** E-Mail-Adressen, Vornamen oder Token-Strings. `scrape.yml` gehört nicht zu den
  genannten Personen-Jobs; dort keine Nutzer-PII in den geprüften echo-Zeilen.
- **Keine Weitergabe:** Liste nennt Hosting, Supabase, GitHub, Firebase – konsistent mit Abschnitt 9 und App.

## 8. Sonst gegen Deploy?

Voraussetzung SQL (Punkt 6). Privacy Manifest / Store-Werkzeuge wirken erst mit App-Build – laut Plan ok.
Sonst nichts Blockierendes im Diff.

## Befunde

### 1. mittel · Betrieb · `database/einwilligungstexte_2026-12-17.sql` vor Deploy

Ursache: Neue Textversion ist Fremdschlüssel für `push_geraete.wochenende_textversion`. Ohne ausgeführtes SQL
schlägt Einschalten der Tipps fehl.

Vorschlag: SQL im Projekt `dqckcszxoyaxiwwcgxxk` ausführen, Kontrollzeile „ok“; danach Deploy. Kein Code-Fix nötig.

### 2. gering · `web/components/client.tsx:184` · Tipfläche Widerruf-Knopf

Ursache: `.konto-textknopf` im Fließtext ohne `min-height: 44px` (anders als Push-Widerruf).

Vorschlag: optional `.karten-zustimmung .konto-textknopf { min-height: 44px; }` – kein Blocker.

### 3. gering · `docs/plan-app-erlebnis-2026-12-14.md` §2e · alter Schalter-Rückweg

Ursache: Text nennt noch `TABLEISTE_SCHWEBEND`; Code hat den Schalter entfernt.

Vorschlag: Doku auf „Revert im Git“ umbiegen.

## Fazit

**deploybereit: ja** – sofern `database/einwilligungstexte_2026-12-17.sql` zuvor ausgeführt und die Kontrolle „ok“
zeigt.

Tab-Leiste/Workflows, FCM-24h, Kennungs-Löschung, Karten-Widerruf, App-Datenschutz, Einwilligung -2 und
Datenschutz-Nachzug (KI/GitHub) sind stimmig; keine kritischen Code-Befunde. Nach Deploy: kurz Mitteilungen
(Wochenende an/aus, `deleteToken`), Karten-Widerruf und Datenschutz `#app` auf dem Gerät prüfen.


## Einarbeitung (Claude, 17.12.2026)

| Nr. | Schwere | Entscheidung |
|---|---|---|
| 1 | mittel | Kein Code. Reihenfolge festgehalten (Plan App Historie 17.12., Übergabe): Auftraggeber führt `database/einwilligungstexte_2026-12-17.sql` aus und meldet „ok“, erst dann Deploy. |
| 2 | gering | Angenommen: `.karten-zustimmung .konto-textknopf` mit `min-height: 44px` (`web/app/globals.css`). |
| 3 | gering | Angenommen: Rückweg in Plan App-Erlebnis §2e auf „Revert von `277dc11`“ umgestellt. |
