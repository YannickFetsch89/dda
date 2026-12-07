# App-Hülle dies.das.düsseldorf

Plan: `docs/plan-app-2026-11-25.md`. Dünne Capacitor-Hülle, die `https://diesdas.events` live lädt (A1).
Website-Änderungen brauchen kein Store-Release; was eins braucht, steht in Abschnitt 7 des Plans.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `capacitor.config.json` | `server.url`, `errorPath`, User-Agent-Zusatz `DiesDasApp/<version> (ios|android)`, Startbildschirm, `SystemBars`, Push-Darstellung |
| `www/` | `fehler.html` (Fehlerseite ohne Plugins) und ein Platzhalter `index.html` |
| `ios/` | Xcode-Projekt: nur iPhone, Hochformat, `App.entitlements` (Push, Associated Domains), `PrivacyInfo.xcprivacy`, Zweck-Texte in `Info.plist` |
| `android/` | Gradle-Projekt: Intent-Filter mit Positivliste (`AndroidManifest.xml`), zwei Mitteilungskanäle (`MainActivity.java`), Mitteilungssymbol, Zielversion 36 |
| `fastlane/Fastfile` | Upload nach TestFlight und in den internen Play-Test, nur im Workflow `.github/workflows/app.yml` |
| `werkzeuge/bilder_erzeugen.py` | erzeugt Icons, Startbildschirm und Mitteilungssymbol aus `web/public/logo/` |

## Versionen

Capacitor 8.6.3 (nicht 9): `@capacitor-firebase/messaging` 8.7.0 ist für Capacitor 8 gebaut, die Version 9
des Plugins gibt es noch nicht (Stand 07.12.2026). Alle Pakete fest in `package-lock.json`.
Das npm-Paket `firebase` verlangt die Plugin-Anleitung; es wird nicht in die App ausgeliefert
(die App lädt die Website, `www/` importiert nichts).

## Nicht im Repo

`GoogleService-Info.plist`, `google-services.json`, Signierschlüssel und Profile schreibt der Workflow
(Schritt 3) aus GitHub-Secrets in die Projekte. Namen der Secrets: Plan A10.

## Nach Änderungen an Konfiguration oder Plugins

```
npm ci
npx cap sync
```

`cap sync ios` legt auf Windows keine Symlinks an (Plugin-Option `symlink`); das macht der macOS-Runner.
