# Cursor-Prüfung: App, kompletter Stand nach Schritt 1–3 (07.12.2026)

Ordner `C:\Claude_DDD\DD-app`, Branch `claude/plan-app`, Stand `e098f9b`. Plan: `docs/plan-app-2026-11-25.md` (freigegeben).
Live ist bisher nur Schritt 2 (`cfbb5c5`). Schritt 3 ist lokal und noch nicht gepusht; er wird erst nach dieser Prüfung
gepusht. Ein Lauf des Workflows war deshalb noch nicht möglich.

**Arbeitsweise:** Nichts ändern, kein Commit, `C:\Claude_DDD\DD` nicht anfassen. Befunde im Chat, je mit `Datei:Zeile`
und Beleg (Quellcode in `app/node_modules/…`, offizielle Doku mit Abrufdatum). Ohne Beleg gilt ein Befund als nicht
geprüft. Kein Mac, kein Java, kein Android-SDK vorhanden: Achte besonders auf Fehler, die erst im Workflow-Lauf, beim
Signieren oder beim Hochladen auffallen würden.

## Was geprüft wird

1. **Schritt 3, neu (Schwerpunkt):**
   - `.github/workflows/app.yml`: Ablauf beider Jobs, Reihenfolge (`npm ci` → `cap sync` → Firebase-Datei → Signierung → Build → Upload), Eingaben (`plattform`, `hochladen`, `play_status`), `if`-Bedingungen mit `inputs` bei `workflow_dispatch`, Versionsprüfung gegen `appendUserAgent`, Löschen der Schlüssel. Wird irgendwo ein Secret ausgegeben (auch über `set -x`, Fehlermeldungen von `base64`, `security`, `fastlane`)? Fehlt `permissions`, `timeout-minutes` oder ein Cache, der den Lauf unnötig teuer macht?
   - iOS: eigener Schlüsselbund (`security create-keychain`, `import`, `set-key-partition-list`, `list-keychains`), Profil-Installation (beide Pfade, UUID, Name, `application-identifier`), Xcode-Auswahl, `gem install fastlane` mit `ruby/setup-ruby`. Funktioniert `update_code_signing_settings` mit `targets: ["App"]` so, dass die Swift-Pakete (Capacitor, Firebase über SPM) unsigniert bleiben? Reichen `build_app` mit `export_options.provisioningProfiles` und `xcargs` für Build-Nummer und Version? Passt das geteilte Schema `app/ios/App/App.xcodeproj/xcshareddata/xcschemes/App.xcscheme` (BlueprintIdentifier gegen `project.pbxproj`)? Lädt `upload_to_testflight` mit `skip_waiting_for_build_processing` sauber hoch?
   - Android: `setup-java` 21, `cap sync android`, Signierung über Umgebungsvariablen in `app/android/app/build.gradle`, `bundleRelease` mit `-PversionCode`/`-PversionName`, Artefakt, `upload_to_play_store` mit `track: internal` und `release_status: draft`. Ist `draft` für eine App, die bei Google noch Entwurf ist, richtig, und was muss der Auftraggeber danach in der Play Console tun? Braucht `supply` für den internen Track weitere Angaben?
   - `app/fastlane/Fastfile`: Parameter der Aktionen gegen die fastlane-Doku 2.242.0 (`app_store_connect_api_key` mit `is_key_content_base64`, `update_code_signing_settings`, `build_app`, `upload_to_testflight`, `upload_to_play_store`).
   - `docs/anleitung-app-schritt3-2026-12-07.md`: Stimmen die Schritte bei Apple (API-Schlüssel, Zertifikat per `openssl` ohne Mac, Profil), Google Cloud (API aktivieren, Dienstkonto, JSON-Schlüssel), Play Console (Berechtigungen des Dienstkontos, erster Upload von Hand, interner Test, App-Signatur) und die PowerShell-Befehle (`gh secret set` mit Base64 über die Pipeline, Funktion `Datei-Secret`)? Kann der macOS-Schlüsselbund ein PKCS#12 aus OpenSSL 3 mit `-keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1` importieren? Die 14 Secret-Namen gegen Plan A10 und gegen `app.yml`.
2. **Schritt 1 und 2 gegen den neuen Workflow:** Passt alles zusammen, z. B. `.gitignore` (Firebase-Dateien, Schlüssel), `capacitor.config.json` (SPM-Option `symlink`), `GoogleService-Info.plist` als Ressource im Xcode-Projekt, Auto-Init aus, `assetlinks.json` noch `[]` bis nach dem ersten Upload?
3. **Gesamtdurchgang Plan gegen Umsetzung:** Steht im Plan (Schritte, Abnahmen, Rückwege, A9/A10, Abschnitt 5) noch etwas, das der Bau anders macht oder vergessen hat? Und umgekehrt: Hat der Bau etwas, das nicht im Plan steht? Besonders: `/im-browser`, `/links` in der Positivliste, Navy-Streifen statt Navy-Kopf, „Nutzt du die App?“ erst in Schritt 7, Capacitor 8.6.3 statt 9.
4. **Sicherheit:** Repository ist öffentlich. Keine Schlüssel, Tokens, Profile oder Firebase-Dateien in `git ls-files`. Kann ein Fork oder ein Pull Request den Workflow mit Secrets starten (`workflow_dispatch` nur durch Berechtigte)?

Befunde nummeriert, mit Schweregrad (kritisch, mittel, gering), Datei:Zeile, Beleg und Vorschlag. Am Ende ausdrücklich: „keine kritischen und keine mittleren Befunde“, wenn das so ist.
