# Handoff: App (Capacitor, iOS/Android)

**Stand:** 08.12.2026 · Bereichs-Sitzung „App“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Dünne Capacitor-Hülle, die `https://diesdas.events` live lädt (Website-Änderungen ohne Store-Release). Nativ in Version 1:
Push (FCM), App-Links, Teilen, fremde Links im Systembrowser, Fehlerseite, Statusleiste. Die Website erkennt die App am
User-Agent-Zusatz `DiesDasApp/<v> (ios|android)` und setzt `html[data-app]` (kein Cookie-Banner, kein GA).

## Wichtige Dateien
- `docs/plan-app-2026-11-25.md` – Plan (Schritte 0–7 §6, Secret-Namen A10, Historie §12)
- `docs/anleitung-app-schritt3-2026-12-07.md` – Anleitung für den Auftraggeber (Schlüssel, `gh secret set`, erste Läufe)
- `docs/cursor-pruefung-app-gesamt-2026-12-07.md` – Gesamtprüfung nach Schritt 1–3
- `app/capacitor.config.json`, `app/package.json` (Capacitor 8.6.3, `@capacitor-firebase/messaging` 8.7.0)
- `app/android/…` (Manifest, `MainActivity.java`, `build.gradle` mit Signierung über Umgebungsvariablen), `app/ios/App/App/…`
- `app/fastlane/Fastfile` – TestFlight und interner Play-Test
- `.github/workflows/app.yml` – Build-Workflow (nur von Hand)
- `web/lib/app.ts`, `web/lib/app-kopf-skript.ts`, `web/components/app-bruecke.tsx`, `web/app/im-browser/route.ts`, Tests `web/tests/app.test.ts`
- `web/public/.well-known/apple-app-site-association`, `web/public/.well-known/assetlinks.json`

## Aktueller Stand
- Schritt 0 großteils erledigt (Konten, Team-ID, Firebase-Projekt `diesdas-app`, App-Namen); laut Plan offen: Firebase-Apps
  anlegen, APNs-Schlüssel hochladen, Firebase-Dateien als Secrets.
- Schritt 1 erledigt, Schritt 2 live seit 07.12. (Website erkennt die App), Schritt 3 vorbereitet (Workflow, Fastfile,
  Anleitung), noch kein Lauf. Schritte 4–7 offen.

## Befund aus der Bestandsaufnahme (Auftraggeber beantwortet das in dieser Sitzung)
- **Alle 14 Signier- und Store-Secrets fehlen auf GitHub** – Apple: `ASC_KEY_P8`, `ASC_KEY_ID`, `ASC_ISSUER_ID`,
  `APPLE_TEAM_ID`, `IOS_ZERTIFIKAT_P12`, `IOS_ZERTIFIKAT_PASSWORT`, `IOS_PROFIL`, `GOOGLE_SERVICE_INFO_PLIST`;
  Google/Firebase: `ANDROID_KEYSTORE`, `ANDROID_KEY_ALIAS`, `ANDROID_KEYSTORE_PASSWORT`, `ANDROID_KEY_PASSWORT`,
  `PLAY_DIENSTKONTO_JSON`, `GOOGLE_SERVICES_JSON`. Jeder Job in `app.yml` bricht deshalb ab.
- **SHA-256-Fingerabdrücke für `assetlinks.json` fehlen** (dort steht `[]`); kommen nach der ersten AAB aus der Play Console.
- **Push (Schritt 5) hat noch keinen Code** (keine Tabelle `push_geraete`, keine Route, kein `push_versand.py`).
- Anwaltsfragen F1–F9 (vor dem Einreichen, Schritt 6) – beim Auftraggeber nachfragen, ob beantwortet.

## Nächste Schritte
1. Mit dem Auftraggeber die Anleitung (`docs/anleitung-app-schritt3-2026-12-07.md`) Schritt für Schritt durchgehen;
   Secrets setzt er selbst (nie Werte in den Chat).
2. Erster Android-Lauf nur Build → AAB von Hand hochladen → Fingerabdrücke in `assetlinks.json` → Deploy (mit OK).
3. iOS-Lauf nach TestFlight, dann Abnahme 3; danach Geräteprüfung (Schritt 4) und Push (Schritt 5).
