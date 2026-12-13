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
- `.github/workflows/app-simulator.yml` – Probelauf im iOS-Simulator mit Bildschirmfotos (nur von Hand, ohne Signierung)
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
  **live seit 13.12.** (Commit 9302840, Deploy 49110858823): HTTP 200, `application/json`, kein `location`; die Digital-
  Asset-Links-API von Google liest beide Fingerabdrücke. Auftraggeber installiert die App auf dem Xiaomi neu (Prüfung
  bei der Installation) und testet einen Link aus WhatsApp.
- **iOS:** Lauf 49110863420 grün (Xcode 26.6, Version 1.0.0, Build-Nummer 2), Upload nach App Store Connect erfolgreich.
  Profil läuft am 12.12.2027 ab (Zertifikat ebenso etwa dann) – rechtzeitig erneuern. Apple-Hinweis ITMS-90725 (ab
  April 2027 Xcode 27): `app.yml` nimmt jetzt das neueste fertige Xcode des Runners und warnt unter 27.
- **Android-App-Link geprüft:** nach Neuinstallation öffnet ein Link aus WhatsApp die App (13.12.).
- **Zweiter Lauf `beide`** (49162523233): beide grün, Build 3; iOS hochgeladen, Android per fastlane als Entwurf im
  internen Track. Runner bietet Xcode bis 26.6 (noch kein 27). Offen für Abnahme 3: Entwurf in der Play Console
  einführen; TestFlight-Installation auf einem iPhone. Kleinkram: `actions/checkout@v4`/`setup-node@v4` melden die
  Node-20-Abkündigung (auf v5 heben, bei Gelegenheit).
- Schritte 4–7 offen; Push (Schritt 5) hat noch keinen Code. Anwaltsfragen F1–F9: Antwort noch offen (vor Schritt 6).

## Hinweise aus dieser Sitzung (Windows)
- Der Auftraggeber nutzt die **PowerShell ISE**: Externe Programme (`openssl`, `keytool`, `gh` ohne `--body`) können dort
  nicht nach Eingaben fragen. Passwörter per `Read-Host -AsSecureString` + Umgebungsvariable bzw. Pipe übergeben
  (steht in der Anleitung). `openssl` liegt unter `C:\Program Files\Git\usr\bin\openssl.exe`.
- Android Studio ist per winget installiert (keytool unter `…\Android Studio\jbr\bin`); SDK beim ersten Start noch laden.
- Play Console: App-Signatur steht jetzt unter „Mit Google Play geschützt“ → Google Play Store-Schutz.

## Nächste Schritte
1. TestFlight: interne Gruppe anlegen, iPhone (gebraucht, A18) über TestFlight installieren.
2. Zweiter Lauf `beide`, Hochladen an, Play-Status `draft` (Abnahme 3: höhere Build-Nummern, fastlane-Upload zu Google
   zum ersten Mal), danach Entwurf in der Play Console einführen.
3. Geräteprüfung (Schritt 4), danach Push (Schritt 5).
