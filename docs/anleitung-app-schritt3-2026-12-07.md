# Anleitung App, Schritt 3: Schlüssel, Secrets, erster Testbuild (07.12.2026)

Zum Plan `docs/plan-app-2026-11-25.md`, Schritt 3, und zum Workflow `.github/workflows/app.yml`. Alles im Browser und
in PowerShell, kein Mac nötig. Dauer etwa eineinhalb Stunden.

**Regeln wie in Schritt 0:** Alle Dateien in den Schlüssel-Ordner **außerhalb** von `C:\Claude_DDD` **und sofort
zusätzlich** in den Passwort-Manager (als Anhang) oder ein verschlüsseltes Cloud-Archiv – beim Neuaufsetzen des
Rechners am 08.12.2026 ging der Schlüssel-Ordner verloren, GitHub-Secrets lassen sich nicht auslesen. Nie ins Repo, nie in den Chat. Passwörter, die du hier vergibst, gehören in den Passwort-Manager.
Die Befehle unten schicken Dateien direkt an GitHub, ohne sie anzuzeigen.

Der Schlüssel-Ordner ist **`C:\diesdas-app-schluessel`** (in Git Bash heißt er `/c/diesdas-app-schluessel`).
In den PowerShell-Befehlen steht `$S` dafür. Setz ihn einmal am Anfang jeder PowerShell:

```powershell
$S = "C:\diesdas-app-schluessel"
```

---

## A. Apple

### A1. App-Store-Connect-API-Schlüssel (zum Hochladen)

Das ist **nicht** der APNs-Schlüssel aus Schritt 0.

1. https://appstoreconnect.apple.com → **Benutzer und Zugriff** → Reiter **Integrationen** → **App Store Connect API** → **Teamschlüssel** → **+** (beim ersten Mal ggf. „Zugriff anfordern“ bestätigen).
2. Name `diesdas fastlane`, Zugriff **App-Manager** → **Generieren**.
3. **Herunterladen** (geht nur einmal) → `AuthKey_XXXXXXXXXX.p8` in den Schlüssel-Ordner. Damit du sie nicht mit dem APNs-Schlüssel verwechselst: umbenennen in `ASC_AuthKey_XXXXXXXXXX.p8`.
4. **Schlüssel-ID** (in der Zeile) und **Aussteller-ID** (oben über der Liste) notieren.

### A2. Verteilungszertifikat (ohne Mac)

In **Git Bash** (dort gibt es `openssl`), im Schlüssel-Ordner:

```bash
mkdir -p /c/diesdas-app-schluessel
cd /c/diesdas-app-schluessel
openssl genrsa -out verteilung.key 2048
MSYS_NO_PATHCONV=1 openssl req -new -key verteilung.key -out verteilung.csr -subj "/CN=dies.das App Verteilung/C=DE"
```

`MSYS_NO_PATHCONV=1` ist nötig: Ohne den Zusatz macht Git Bash aus `/CN=…` einen Windows-Pfad und `openssl`
bricht ab (geprüft 12.12.2026 mit Git 2.56 / OpenSSL 4.1).

**Alternativ in PowerShell** (dasselbe `openssl` aus Git, ohne den Zusatz; geprüft 12.12.2026):

```powershell
$O = "C:\Program Files\Git\usr\bin\openssl.exe"
cd C:\diesdas-app-schluessel
& $O genrsa -out verteilung.key 2048
& $O req -new -key verteilung.key -out verteilung.csr -subj "/CN=dies.das App Verteilung/C=DE"
```

Für die beiden Befehle in Punkt 3 unten dann ebenfalls `& $O` statt `openssl` schreiben. **Achtung:** In PowerShell
kann dieses `openssl` nicht nach einem Passwort fragen (es wartet still). Das Passwort deshalb verdeckt abfragen und
über eine Umgebungsvariable übergeben:

```powershell
$p = Read-Host "Neues Passwort fuer das iOS-Zertifikat" -AsSecureString
$env:P12_PASSWORT = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p))
& $O pkcs12 -export -inkey verteilung.key -in verteilung.pem -out verteilung.p12 -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1 -passout env:P12_PASSWORT
& $O pkcs12 -in verteilung.p12 -noout -passin env:P12_PASSWORT; "Rueckgabe: $LASTEXITCODE (0 = in Ordnung)"
Remove-Item Env:P12_PASSWORT; Remove-Variable p
```

1. https://developer.apple.com/account/resources/certificates/list → **+** → **Apple Distribution** → Weiter.
2. Die Datei `verteilung.csr` hochladen → **Herunterladen** → `distribution.cer` in den Schlüssel-Ordner.
3. Wieder in Git Bash, ein **neues Passwort** vergeben, wenn gefragt (in den Passwort-Manager als „iOS-Zertifikat“):

```bash
openssl x509 -inform DER -in distribution.cer -out verteilung.pem
openssl pkcs12 -export -inkey verteilung.key -in verteilung.pem -out verteilung.p12 -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1
```

Die Optionen am Ende sorgen dafür, dass der Schlüsselbund auf dem Mac-Runner die Datei lesen kann.
`verteilung.key` gut aufheben: Ohne sie ist das Zertifikat wertlos. Das Zertifikat läuft nach einem Jahr ab.

### A3. Profil

1. https://developer.apple.com/account/resources/profiles/list → **+** → unter Distribution **App Store Connect** → Weiter.
2. App-ID **`events.diesdas.app`** → Weiter → das Zertifikat aus A2 → Weiter.
3. Name **`diesdas App Store`** → **Generate** → **Download** → `.mobileprovision` in den Schlüssel-Ordner.

Push und Associated Domains stecken automatisch drin, weil die App-ID sie hat (Schritt 0). Auch das Profil läuft
nach einem Jahr ab.

---

## B. Android

### B1. Upload-Schlüssel

Braucht Android Studio (enthält `keytool`). In PowerShell:

```powershell
& "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore "$S\upload.jks" -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

- Passwort für den Keystore vergeben (Passwort-Manager: „Android-Keystore“). Wird nach einem Schlüssel-Passwort gefragt, dasselbe oder ein zweites nehmen (dann auch notieren).
- Name, Firma, Ort kannst du ausfüllen oder leer lassen.
- **Fragt `keytool` nicht nach dem Passwort** (z. B. in der PowerShell ISE, die externe Programme nicht nach Eingaben
  fragen lässt): Passwort verdeckt abfragen und übergeben, Name gleich mitgeben (geprüft 12.12.2026):

  ```powershell
  $p = Read-Host "Neues Passwort fuer den Android-Keystore" -AsSecureString
  $env:KS_PASSWORT = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($p))
  & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -v -keystore "$S\upload.jks" -keyalg RSA -keysize 2048 -validity 10000 -alias upload -dname "CN=dies.das App, C=DE" -storepass:env KS_PASSWORT
  & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -list -keystore "$S\upload.jks" -storepass:env KS_PASSWORT
  Remove-Item Env:KS_PASSWORT; Remove-Variable p
  ```

  Der Keystore ist PKCS12, dort gibt es kein eigenes Schlüssel-Passwort: `ANDROID_KEY_PASSWORT` = Keystore-Passwort.
- `upload.jks` gut aufheben. Geht er verloren, lässt sich der Upload-Schlüssel bei Google zurücksetzen (Play App Signing), das dauert aber.

### B2. Dienstkonto für den Upload in die Play Console

1. https://console.cloud.google.com → oben das Projekt **`diesdas-app`** wählen (dasselbe wie Firebase).
2. **APIs & Dienste** → **Bibliothek** → „Google Play Android Developer API“ → **Aktivieren**.
3. **IAM & Verwaltung** → **Dienstkonten** → **Dienstkonto erstellen**: Name `play-upload`, **keine** Rollen vergeben → Fertig.
4. Das neue Konto öffnen → **Schlüssel** → **Schlüssel hinzufügen** → **Neuen Schlüssel** → JSON → Datei in den Schlüssel-Ordner, umbenennen in `play-upload.json`.
5. Die Mailadresse des Kontos kopieren (`play-upload@diesdas-app.iam.gserviceaccount.com`).
6. https://play.google.com/console → **Nutzer und Berechtigungen** → **Neue Nutzer einladen** → diese Adresse → Reiter **App-Berechtigungen** → **dies.das.düsseldorf** → anhaken: **Apps in Test-Tracks veröffentlichen** und **App-Informationen ansehen** (Lesezugriff) → Einladen.

Das ist **nicht** das Dienstkonto für den Push-Versand. Das kommt in Schritt 5, mit anderer Rolle (A10).

---

## C. Secrets bei GitHub setzen

Braucht die GitHub-CLI `gh`, angemeldet mit deinem Konto. Datei-Secrets gehen als Base64, ohne Anzeige.
Bei den übrigen fragt `gh` nach dem Wert, du fügst ihn ein (er wird nicht angezeigt).

```powershell
$R = "YannickFetsch89/dda"
function Datei-Secret($Name, $Pfad) { [Convert]::ToBase64String([IO.File]::ReadAllBytes($Pfad)) | gh secret set $Name --repo $R }
```

Dateien (Dateinamen an deine anpassen):

```powershell
Datei-Secret ASC_KEY_P8 "$S\ASC_AuthKey_XXXXXXXXXX.p8"
Datei-Secret IOS_ZERTIFIKAT_P12 "$S\verteilung.p12"
Datei-Secret IOS_PROFIL "$S\diesdas_App_Store.mobileprovision"
Datei-Secret GOOGLE_SERVICE_INFO_PLIST "$S\GoogleService-Info.plist"
Datei-Secret ANDROID_KEYSTORE "$S\upload.jks"
Datei-Secret PLAY_DIENSTKONTO_JSON "$S\play-upload.json"
Datei-Secret GOOGLE_SERVICES_JSON "$S\google-services.json"
```

Werte (jeweils einzeln ausführen, dann einfügen):

```powershell
gh secret set ASC_KEY_ID --repo $R
gh secret set ASC_ISSUER_ID --repo $R
gh secret set APPLE_TEAM_ID --repo $R
gh secret set IOS_ZERTIFIKAT_PASSWORT --repo $R
gh secret set ANDROID_KEY_ALIAS --repo $R
gh secret set ANDROID_KEYSTORE_PASSWORT --repo $R
gh secret set ANDROID_KEY_PASSWORT --repo $R
```

- `APPLE_TEAM_ID`: `V6M28722LB`
- `ANDROID_KEY_ALIAS`: `upload`
- `ANDROID_KEY_PASSWORT`: dasselbe wie der Keystore, wenn keytool nicht extra gefragt hat

Kontrolle (zeigt nur Namen und Datum, nie Werte):

```powershell
gh secret list --repo $R
```

Es müssen 14 neue Namen dastehen (A10). Danach kannst du die Schlüssel-Dateien in den Passwort-Manager bzw. ins verschlüsselte Archiv verschieben.

---

## D. Erste Läufe

Der Workflow ist erst nutzbar, wenn er auf dem Hauptzweig liegt (das mache ich mit deinem OK).

1. **Android, nur bauen:** GitHub → Actions → **App bauen** → Run workflow: Plattform `android`, Hochladen **aus**. Nach dem Lauf unten bei „Artifacts“ `diesdas-android-…` herunterladen und entpacken (`app-release.aab`).
2. **Erste Android-Datei von Hand:** Play Console → dies.das.düsseldorf → **Testen und veröffentlichen** → **Interne Tests** → Tester anlegen (deine Google-Adresse) → **Neuen Release erstellen** → die `.aab` hochladen. Play App Signing bestätigen (Google verwaltet den App-Signaturschlüssel). Release speichern und für den internen Test freigeben.
3. **Fingerabdrücke an mich:** Play Console → **Mit Google Play geschützt** (früher „App-Integrität“, Stand 13.12.2026) → **Google Play Store-Schutz** aufklappen → **Play App-Signatur verwalten** → das „Digital Asset Links-JSON“ unten und der SHA-256 unter „Schlüssel hochladen“, also die beiden **SHA-256**-Werte (App-Signaturschlüssel und Upload-Schlüssel). Die sind nicht geheim; ich trage sie in `assetlinks.json` ein (kleiner Deploy mit deinem OK).
4. **iOS:** Run workflow: Plattform `ios`, Hochladen **an**. Nach etwa 10–30 Minuten erscheint der Build in App Store Connect → **TestFlight**. Unter **Interne Tests** eine Gruppe anlegen und dich eintragen. Exportkonformität fragt Apple nicht, das steht schon in der App.
5. **Zweiter Lauf für die Abnahme:** Plattform `beide`, Hochladen **an**, Play-Status `draft`. Beide Stores müssen ihn annehmen (höhere Build-Nummer). Danach in der Play Console → **Interne Tests** den neuen Entwurf öffnen, überprüfen und für den internen Test **einführen**; vorher sehen die Tester den neuen Stand nicht. Solange die App bei Google ein Entwurf ist, nimmt die Play-Schnittstelle nur Entwürfe an.

Schlägt ein Lauf fehl: im Log steht, welches Secret fehlt oder was nicht passt (nie ein Wert). Schick mir dann nur die Fehlermeldung.
