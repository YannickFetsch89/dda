# Anleitung App, Schritt 0 (26.11.2026)

Zum Plan `docs/plan-app-2026-11-25.md`, Schritt 0. Alles im Browser, kein Mac nötig. Dauer etwa eine Stunde.

**Wichtig vorab**
- **Schlüsseldateien** (`.p8`, `GoogleService-Info.plist`, `google-services.json`) legst du in einen Ordner **außerhalb** von `C:\Claude_DDD`, z. B. `Dokumente\diesdas-app-schluessel\`, oder in deinen Passwort-Manager. Nie ins Repo, nie in den Chat. In Schritt 3 kommen sie als GitHub-Secrets dazu (Namen in A10).
- Die `.p8`-Datei von Apple lässt sich **nur einmal** herunterladen.
- Sieht eine Maske anders aus als hier beschrieben, schreib mir kurz, was du siehst. Die Oberflächen ändern sich gelegentlich.

---

## A. Team-ID notieren (Apple)

1. https://developer.apple.com/account → anmelden.
2. **Membership details** (Mitgliedschaft) → **Team ID** notieren (10 Zeichen, z. B. `AB12CD34EF`).
3. Prüfen, dass dort die Firma als **Organization** steht.

## B. App-ID anlegen (Apple)

1. https://developer.apple.com/account/resources/identifiers/list → **+**.
2. **App IDs** → Weiter → Typ **App** → Weiter.
3. **Description:** `diesdas duesseldorf` (nur Buchstaben, Ziffern, Leerzeichen).
4. **Bundle ID:** **Explicit**, `events.diesdas.app`. Achtung: Die Kennung lässt sich nach dem ersten Upload nicht mehr ändern (A17).
5. Unter **Capabilities** anhaken:
   - **Associated Domains**
   - **Push Notifications**
6. **Continue** → **Register**.

## C. APNs-Schlüssel erzeugen (Apple)

1. https://developer.apple.com/account/resources/authkeys/list → **+**.
2. **Key Name:** `diesdas APNs`.
3. **Apple Push Notifications service (APNs)** anhaken. Fragt Apple nach Umgebung und Geltung: **Sandbox & Production** und **Team Scoped (All Topics)**.
4. **Continue** → **Register** → **Download**. Die Datei heißt `AuthKey_XXXXXXXXXX.p8` → sofort in den Schlüssel-Ordner.
5. **Key ID** notieren (steht im Dateinamen und auf der Seite).

Das ist **nicht** der App-Store-Connect-API-Schlüssel für das Hochladen. Den legen wir in Schritt 3 an (A10).

## D. App in App Store Connect anlegen (reserviert den Namen)

1. https://appstoreconnect.apple.com → **Apps** → **+** → **Neue App**.
2. Plattform **iOS**, Name **`dies.das.düsseldorf`**, Primärsprache **Deutsch**, Bundle-ID **`events.diesdas.app`** (aus B), SKU **`diesdas-app`**, Benutzerzugriff **Vollzugriff**.
3. **Erstellen.** Ist der Name schon vergeben, abbrechen und mir Bescheid geben. Bitte nicht selbst einen anderen Namen wählen.

Mehr nicht ausfüllen, die Store-Texte kommen in Schritt 6.

## E. Firebase-Projekt anlegen

1. https://console.firebase.google.com → **Projekt hinzufügen**. Am besten mit dem Google-Konto, zu dem auch die Play Console gehört.
2. Name: `diesdas-app`. Die **Projekt-ID** notieren: Sie steht in der Adresszeile (`console.firebase.google.com/project/<Projekt-ID>/…`) und unter Einstellungen → Allgemein.
3. **Google Analytics für dieses Projekt: aus** (Plan A8, kein Analytics). Bietet die Seite KI-Funktionen (Gemini) an, ebenfalls aus.
4. **Projekt erstellen.**

### E1. iOS-App in Firebase

1. Projektübersicht → **App hinzufügen** → **iOS+**.
2. **Apple-Bundle-ID:** `events.diesdas.app`. Spitzname `diesdas iOS`. App-Store-ID leer lassen.
3. **App registrieren** → **`GoogleService-Info.plist` herunterladen** → in den Schlüssel-Ordner.
4. Die übrigen Schritte (SDK hinzufügen, Initialisierungscode) mit **Weiter** überspringen, das mache ich in Schritt 1.

### E2. Android-App in Firebase

1. Projektübersicht → **App hinzufügen** → **Android**.
2. **Paketname:** `events.diesdas.app`. Spitzname `diesdas Android`. SHA-1 leer lassen, das braucht Push nicht.
3. **App registrieren** → **`google-services.json` herunterladen** → in den Schlüssel-Ordner.
4. Restliche Schritte mit **Weiter** überspringen.

### E3. APNs-Schlüssel in Firebase hochladen

1. Zahnrad → **Projekteinstellungen** → Reiter **Cloud Messaging**.
2. Prüfen, dass **Firebase Cloud Messaging API (V1)** als **aktiviert** angezeigt wird. Die alte „Legacy“-API brauchen wir nicht.
3. Unter **Apple-App-Konfiguration** bei der iOS-App → **APNs-Authentifizierungsschlüssel** → **Hochladen**: die `.p8` aus C, dazu **Key ID** (C) und **Team ID** (A).

Das Dienstkonto für den Versand legen wir erst in Schritt 5 an, mit eigener, enger Rolle (A10).

## F. App in der Google Play Console anlegen

1. https://play.google.com/console → **App erstellen**.
2. App-Name **`dies.das.düsseldorf`**, Standardsprache **Deutsch – de-DE** (voreingestellt ist oft Englisch, umstellen), **App**, **Kostenlos**.
3. Die Erklärungen (Programmrichtlinien, US-Exportgesetze) liest du selbst und hakst sie an. Das ist deine Zustimmung als Anbieter, das übernehme ich nicht.
4. **Paketname:** `events.diesdas.app` eintragen und **Verfügbarkeit prüfen** (die Play Console fragt ihn inzwischen schon beim Anlegen ab, Stand 07.12.2026). Er lässt sich danach nicht mehr ändern (A17).
5. **App erstellen.**
6. Unter **Einrichtung → App-Integrität → App-Signatur** nichts ändern; Play App Signing wird beim ersten Upload aktiv (A10).

## G. Testgeräte (A18)

1. **Xiaomi:** Einstellungen → **Über das Telefon** → die **Android-Version** notieren, nicht die HyperOS-Version.
2. Optional jetzt schon: **Android Studio** installieren (https://developer.android.com/studio). Das brauchen wir für den Emulator und in Schritt 3 für `keytool`.
3. **iPhone:** reicht bis Schritt 4. Dann TestFlight aus dem App Store installieren.

---

## Was ich von dir zurück brauche

Nur diese Angaben, **keine** Dateien und keine Schlüssel:

- **Team-ID** (A). Sie ist nicht geheim, sie steht später öffentlich in der AASA-Datei.
- **Key ID** des APNs-Schlüssels (C), nur zur Kontrolle.
- **Firebase-Projekt-ID** (E).
- Ob der Name in App Store Connect (D) und in der Play Console (F) geklappt hat.
- **Android-Version** des Xiaomi (G).
- Bestätigung: `.p8`, `GoogleService-Info.plist` und `google-services.json` liegen im Schlüssel-Ordner außerhalb des Repos.

Danach baue ich Schritt 1, die App-Hülle in `app/`.
