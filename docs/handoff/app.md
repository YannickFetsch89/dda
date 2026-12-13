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

## Aktueller Stand (13.12.2026)
- Schritt 0–2 erledigt (Schritt 2 live seit 07.12.). Firebase-Apps (iOS/Android) und APNs-Schlüssel stehen.
- **Schlüssel neu (12./13.12.):** Der Schlüssel-Ordner ging beim Neuaufsetzen verloren. Neu erzeugt bzw. geladen:
  APNs-Schlüssel (alter gesperrt, neuer in Firebase), Firebase-Dateien, ASC-API-Schlüssel, Verteilungszertifikat +
  `.p12`, Profil `diesdas App Store`, Upload-Keystore. Ordner jetzt `C:\diesdas-app-schluessel`; der Auftraggeber
  sichert die Dateien zusätzlich im Passwort-Manager.
- **Alle 14 Secrets aus A10 gesetzt.** `ANDROID_KEY_PASSWORT` stammt aus einem ISE-Versuch vom 12.12. – der signierte
  Build ist grün, also stimmt er (Gradle signiert mit Keystore- und Schlüssel-Passwort).
- **Android:** Lauf 49107139826 (nur bauen) grün nach Neustart (erster Versuch: Maven Central HTTP 429). AAB Versionscode 1
  vom Auftraggeber von Hand in den internen Test geladen; Play App Signing aktiv. Tester-Liste anlegen/Teilnahme-Link
  auf dem Xiaomi steht ggf. noch aus.
- **`assetlinks.json`** mit App-Signaturschlüssel `81:22:49:CF:…:18:FB` und Upload-Schlüssel `04:93:ED:66:…:EE:20`,
  Test angepasst – **lokal committet, Deploy wartet auf OK** (Branch auf den Hauptbranch rebasen, dann pushen).
- Schritte 4–7 offen; Push (Schritt 5) hat noch keinen Code. Anwaltsfragen F1–F9: Antwort noch offen (vor Schritt 6).

## Hinweise aus dieser Sitzung (Windows)
- Der Auftraggeber nutzt die **PowerShell ISE**: Externe Programme (`openssl`, `keytool`, `gh` ohne `--body`) können dort
  nicht nach Eingaben fragen. Passwörter per `Read-Host -AsSecureString` + Umgebungsvariable bzw. Pipe übergeben
  (steht in der Anleitung). `openssl` liegt unter `C:\Program Files\Git\usr\bin\openssl.exe`.
- Android Studio ist per winget installiert (keytool unter `…\Android Studio\jbr\bin`); SDK beim ersten Start noch laden.
- Play Console: App-Signatur steht jetzt unter „Mit Google Play geschützt“ → Google Play Store-Schutz.

## Nächste Schritte
1. Deploy `assetlinks.json` (mit OK), danach `curl -sI https://diesdas.events/.well-known/assetlinks.json` und Inhalt prüfen.
2. iOS-Lauf (`ios`, Hochladen an) → TestFlight; dann zweiter Lauf `beide` für Abnahme 3.
3. Geräteprüfung (Schritt 4), danach Push (Schritt 5).
