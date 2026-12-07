# Cursor-Prüfung: App, Schritt 1 – Hülle in `app/` (07.12.2026)

Ordner `C:\Claude_DDD\DD-app` (Branch `claude/plan-app`, Commits `077eb70` und `034a42e`). Plan: `docs/plan-app-2026-11-25.md` (freigegeben, Prüfschleife abgeschlossen). Geprüft wird der **gebaute Ordner `app/`** gegen den Plan, nicht der Plan selbst.

**Arbeitsweise:** Nichts ändern, kein Commit, `C:\Claude_DDD\DD` nicht anfassen. Befunde nur im Chat, jeweils mit `Datei:Zeile` und Beleg (offizielle Doku mit Abrufdatum oder Quellcode in `app/node_modules/…`). Wer nur „sollte gehen“ schreibt, ohne Beleg, hat nicht geprüft. Hier gibt es weder Java noch Android-SDK noch einen Mac; gebaut wird erst im Workflow (Schritt 3). Deshalb besonders auf Fehler achten, die erst beim Build oder beim Hochladen auffallen würden.

## Was gebaut ist (Kurzfassung)

- Capacitor **8.6.3** statt 9.x (Grund: `@capacitor-firebase/messaging` 8.7.0 ist für Capacitor 8; 8.6.3 enthält den Fix zu GHSA-rvm3-566m-v7fv). Dazu `firebase` 12.19.0, weil die Plugin-Anleitung es verlangt. Alles fest in `app/package-lock.json`.
- `app/capacitor.config.json`: `server.url`, `errorPath`, `appendUserAgent` je Plattform, Startbildschirm, `SystemBars`, `FirebaseMessaging.presentationOptions`, SPM-Option `symlink` für das Firebase-Plugin.
- iOS: `Info.plist` (Zweck-Texte, `ITSAppUsesNonExemptEncryption`, `UIBackgroundModes`, `FirebaseMessagingAutoInitEnabled` = false, nur Hochformat, `UIStatusBarStyle`), `App.entitlements` (aps-environment production, Associated Domains), `PrivacyInfo.xcprivacy`, drei Weiterleitungen in `AppDelegate.swift`, `project.pbxproj` von Hand ergänzt (Dateireferenzen, `TARGETED_DEVICE_FAMILY = 1`, `CODE_SIGN_ENTITLEMENTS`, `GoogleService-Info.plist` als Ressource, die erst im Workflow entsteht).
- Android: `AndroidManifest.xml` (ein Intent-Filter mit Positivliste, Berechtigungen, Mitteilungs-Metadaten, Auto-Init aus), `MainActivity.java` (zwei Kanäle), `strings.xml`, `colors.xml`, `styles.xml`, `build.gradle` (`versionCode`/`versionName` aus Gradle-Eigenschaften), Zielversion 36.
- Bilder aus `app/werkzeuge/bilder_erzeugen.py` (Playwright, Logo der Website).
- `.gitignore`: keine Schlüssel, keine Firebase-Dateien, kein `node_modules`.

## Aufgabe

1. **Abnahme 1 aus dem Plan** (Abschnitt 6) Punkt für Punkt gegen die Dateien prüfen.
2. **Plan gegen Umsetzung:** Alles, was der Plan für die Hülle festlegt (A1–A19, Abschnitte 3–5, Schritt 1), steht es so in `app/`? Besonders:
   - Positivliste im Manifest gegen Abschnitt 3 Punkt 4 (jeder Pfad, `path` vs. `pathPrefix`, keine Token-Pfade, kein `/konto` als Präfix, http und https, ein Filter).
   - AASA-Pfade sind Schritt 2, nicht hier; aber: passt die App-ID `TEAMID.events.diesdas.app` zu Bundle-ID und Entitlements?
   - Push: Weiterleitungen, Hintergrundmodus, Entitlement, Kanäle (Kennungen `erinnerungen`/`wochenende` wie im Plan), Standard-Kanal, Symbol, Auto-Init aus. Ist „Auto-Init aus“ mit `getToken()` aus dem Plugin vereinbar (Quellcode des Plugins in `node_modules`, iOS und Android)? Bricht es den iOS-Fall „`tokenReceived` bei jedem Start“ (Plan Abschnitt 4 Punkt 5)?
   - `SystemBars`: Sind `insetsHandling`, `initialViewportFitValueHint`, `style` = `DARK` gültige Werte für 8.6.3 (`node_modules/@capacitor/cli/dist/declarations.d.ts`, Plugin-Quellcode)? Wirkt `style` auf iOS (laut Typen nur Android) – reicht dann `UIStatusBarStyle` mit `UIViewControllerBasedStatusBarAppearance` = YES?
3. **Build- und Upload-Fehler vorab finden:**
   - `project.pbxproj`: gültige Struktur, eindeutige IDs, Referenzen vollständig (Dateireferenz, Build-Datei, Gruppe, Ressourcen-Phase)? Bricht die Referenz auf `GoogleService-Info.plist` einen Build, solange die Datei fehlt, und ist das für den Workflow in Ordnung?
   - Entitlements `aps-environment` = production mit TestFlight- und Store-Profil; `com.apple.developer.associated-domains` passend zur App-ID mit Capability (Schritt 0).
   - `Info.plist`: Schlüssel und Werte gültig? `UIRequiredDeviceCapabilities` = arm64, nur Hochformat bei `TARGETED_DEVICE_FAMILY = 1` – lehnt App Store Connect etwas davon ab?
   - `PrivacyInfo.xcprivacy`: Reicht UserDefaults CA92.1, oder nutzen Capacitor 8.6.3 bzw. die Plugins weitere begründungspflichtige Schnittstellen, die die App selbst angeben muss (Quellcode in `node_modules/@capacitor/ios`, `@capacitor/*`, Capacitor-Doku zum Privacy Manifest)?
   - Android: Manifest-Merge mit den Plugins (doppelte Berechtigungen, `exported`), `screenOrientation="portrait"` bei Zielversion 36 (Android 16 ignoriert Orientierungssperren auf großen Bildschirmen – Folgen für Play?), `postSplashScreenTheme`, `windowSplashScreenBackground`, Ressourcennamen. Fehlt etwas für `google-services` oder Firebase Messaging in Gradle?
   - `gradlew` ist im Repo ausführbar (Modus 100755)?
4. **Sicherheit und Datenschutz:** Kein Schlüssel, kein Token, keine Firebase-Datei im Repo (`git ls-files app`). `webContentsDebuggingEnabled` aus, `allowMixedContent` aus, `cleartext` aus, `allowNavigation` nicht gesetzt.
5. **Fehlerseite und Bilder:** `www/fehler.html` ohne externe Dateien und ohne Plugin-Aufruf; Icon 1024 × 1024 ohne Alpha; adaptives Icon im sicheren Bereich; Mitteilungssymbol einfarbig weiß auf transparent.

Befunde nummeriert, mit Schweregrad (kritisch, mittel, gering), Datei:Zeile, Beleg und Vorschlag. Am Ende ausdrücklich: „keine kritischen und keine mittleren Befunde“, wenn das so ist.
