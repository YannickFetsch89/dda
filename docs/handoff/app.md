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
- `.github/workflows/app-simulator.yml` – Probelauf im iOS-Simulator mit Bildschirmfotos (nur von Hand, ohne Signierung);
  Eingabe `diagnose`: echte Seite über einen Zwischen-Server auf dem Runner mit Messanzeige (sichere Ränder), Modus
  `live` gegen `neu` (Kopf-Skript aus dem gestarteten Branch) – so lassen sich Website-Korrekturen vor dem Deploy prüfen
- `web/lib/app.ts`, `web/lib/app-kopf-skript.ts`, `web/components/app-bruecke.tsx`, `web/app/im-browser/route.ts`, Tests `web/tests/app.test.ts`
- `web/public/.well-known/apple-app-site-association`, `web/public/.well-known/assetlinks.json`
- `docs/plan-app-erlebnis-2026-12-14.md` – Plan App-Erlebnis (Startanimation, App-Unterschiede, Konto-Hinweis, Icon,
  Befunde der Xiaomi-Prüfung in Abschnitt 2a); `docs/app-pruefprotokoll-schritt4-2026-12-14.md` – Prüfprotokoll Schritt 4
- Startanimation: `web/components/startanimation.tsx` (Lader), `startanimation-ebene.tsx` + `startanimation.module.css`
  (Animation), Kaltstart-Merker im Kopf-Skript, Abdeckung `html[data-start]` in `globals.css`, Tests
  `web/tests/startanimation.test.tsx`; Vorschau zum Anschauen `app/vorschau/` (`node app/vorschau/bauen.mjs`)
- `web/public/logo/app-icon.svg` – neues Icon (14.12.2026, Vorlage des Auftraggebers), erzeugt von `tools/logo_svg.py`

## Aktueller Stand (16.12.2026)
- **16.12.:** iPhone eingerichtet, App über TestFlight (Gruppe „DiesDas Tester“, Build 4) installiert. **Schwebende
  Tab-Leiste live** (Plan App-Erlebnis 2e, Variante C, App und mobile Website, Schalter `TABLEISTE_SCHWEBEND`,
  `072f850`, Lauf 49769178219, Cursor-Prüfung 7 „deploybereit ja“). Kein App-Build nötig. Offen: Abnahme auf iPhone
  (20 px über der Unterkante, Home-Balken frei) und Xiaomi (10 px über den Tasten). Mockups unter `docs/mockups/`.
- **16.12. (später):** Schatten unter der Tab-Leiste entfernt (c2d3837). Seiten zu breit auf dem Handy behoben
  (`/kategorie/food` langer Preis, `/stadtteile` Raster; Leiste fehlte dort beim Öffnen) und Guide-Karten G2 (Info-Fenster
  immer ganz sichtbar, Zoom ab 13) – Cursor-Prüfung 8, live seit `ed4f866`. Auf Xiaomi und iPhone abgenommen.
- **Push:** `APP_PUSH` **live seit 16.12.** (Merge d27bf92, Lauf 49790403571, Auftraggeber: „push kannst du gerne
  deployen“). `PUSH_AKTIV = 1` hat der Auftraggeber schon gesetzt (vor dem Test-Push). Offen: Schalter auf Xiaomi und
  iPhone, Tokens → `PUSH_TESTGERAETE`, Test-Mitteilung (`push.yml`, nur nach Rückfrage).
- **16.12.:** Startbild nur Navy (E5 neu) und Kacheln 98 % beim Antippen; Website-Teil live (`7a55669`), App-Build 5 ok
  (Lauf 49793137048, iOS und Android hochgeladen; Play-Entwurf einführen). **Test-Push ok** (Lauf 49792982599, 2/2 zugestellt), `PUSH_AKTIV = 1` – Push läuft.
  iPhone-Prüfliste abgehakt.
- **16.12.: Rundgang durch die App live** (Plan App-Erlebnis 2f, Schalter `APP_RUNDGANG`; Cursor 9 + Nachprüfung
  „deploybereit: ja“; Deploy-Lauf 49824727876, Commit 4348f50). Nur in der App: beim ersten Kaltstart nach der
  Startanimation, danach Konto-Hinweis; erneut über Profil → „Über dies.das“ → „Rundgang durch die App“. Geräteabnahme
  16.12.: klappt, zwei Befunde (Weiter nach Wischen, Rahmen daneben) behoben, Cursor „ja“, **live** (Deploy
  49834899097, Commit 48acc57). Gerätetest durch den Auftraggeber: alles sauber. Wer die App schon installiert hat, sieht ihn beim nächsten Kaltstart einmal (Merker
  `ddd_rundgang` fehlt dort noch).
- **16.12.:** Android-Mitteilungssymbol größer, Kreis Navy; Farbe live (`1d4c2aa`), zweiter Test-Push 2/2. Größe mit
  Android-Build 6 (Lauf 49796084186, Play-Entwurf; Auftraggeber führt ein). iOS-App-Icon bleibt (Auftraggeber: „nur für Android“).
- **14.12.:** Xiaomi-Prüfung durch den Auftraggeber, Befunde mit Ursachen im Plan App-Erlebnis 2a (Schritt 0 wartet auf
  Freigabe). Neues App-Icon als SVG (kommt mit dem nächsten Release). Startanimation freigegeben (Nebeneinander, Gold,
  5,5 s) und in `web/` eingebaut, nur auf dem Branch; Simulator-Prüfung und Deploy stehen aus.
- **14.12. (später):** Schritt 0 (Befunde 7, 17, 19, 22) gebaut, neues Icon in alle App-Bilder übernommen, Logo auf der
  Fehlerseite. Alles nur auf dem Branch; geplant: ein gemeinsamer Website-Deploy, danach App-Build „beide“ (Build 4) und
  Prüfung auf Xiaomi/Simulator (iPhone 11 bestellt).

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
  einführen (erledigt, Update auf dem Xiaomi); TestFlight-Installation auf einem iPhone. Kleinkram: `actions/checkout@v4`/`setup-node@v4` melden die
  Node-20-Abkündigung (auf v5 heben, bei Gelegenheit).
- **iOS-Simulator (13.12.):** App läuft, `data-app` greift (kein Cookie-Banner), Fehlerseite und Tab-Leiste stimmen.
  **Fehler gefunden:** Kopfzeile lag unter Statusleiste/Dynamic Island. Ursache: Next/React fügt beim Hydrieren ein
  zweites Viewport-Tag ohne `viewport-fit=cover` ein, das letzte gilt → `env(safe-area-inset-top)` = 0. Korrektur im
  Kopf-Skript (`web/lib/app-kopf-skript.ts`: alle Viewport-Tags ergänzen, `<head>` per MutationObserver beobachten, nur in
  der App). Im Simulator mit der echten Seite geprüft: 62 px oben, Navy-Streifen unter der Statusleiste. Reine
  Website-Änderung, kein neuer App-Build nötig. **Live seit 14.12.** (fd879e2, Deploy 49177534716); Gegenprobe
  `app-simulator.yml` auf dem Hauptbranch (Lauf 49276206075): alle Seiten hell/dunkel mit Navy-Streifen unter der
  Statusleiste, Safari unverändert (kein Streifen, Cookie-Banner da). Hinweis: auch dann liefert iOS den Rand erst ~1,5 s nach dem Laden.
- **Navigation (15.12., Plan App-Erlebnis 2b, N1–N5) live** (e9c25fc, Deploy 49503874891): ab 1200 px klebt die
  Kopfzeile, Events-Menü mit Spalte „Kategorien“; darunter klebt EVENTS/GUIDES überall, auch auf Guide-Seiten, die
  goldene Empfehlungsleiste rollt am Handy weg. Gemeinsame Höhe `--kleben-oben` in `globals.css` (inkl. `--app-oben`).
  Live geprüft (1400 und 1024 px). Auf dem Gerät noch nicht gesehen. U1–U8 weiterhin nicht freigegeben.
- **Cursor-Prüfung (15.12.)** dazu und zu Startanimation/Schritt 0: freigabefähig; mittlere Befunde 1–3 auf dem
  App-Branch eingearbeitet (Bericht mit Abschnitt „Einarbeitung“); Cursor-Prüfung 2 deploybereit, eingearbeitet.
  **Live seit 15.12.** (252108f, Deploy 49518005467). Offen: Kurzcheck in der App (Link auf die Startseite ohne
  Animation, Guide-Filter, Sprung im Magazin/Stadtteile).
- **Website-Wünsche (15.12., Plan App-Erlebnis 2c) live** (3980da5): Spielplätze mit kompakter Filterleiste,
  „33 Clubs“ auf /guides, gewählter Tag fest im Claim der Startseite. **W3 erledigt:** Claim rotierte in Safari beim
  Kollegen nicht – auf dem iPhone des Auftraggebers sauber (16.12.), erledigt.
- **Live seit 17.12.:** Tab-Leiste fest (Schalter weg), Workflows auf Node-24-Actions und die rechtlichen Nacharbeiten
  (Laufzeit 24 h, Firebase-Kennung löschen, Karten-Widerruf auf der Datenschutzseite, Datenschutz-Abschnitt „App“,
  Einwilligung Wochenend-Tipps `push-wochenende-2026-12-2`, KI-Abschnitt/GitHub in der Datenschutzerklärung). Cursor 10:
  deploybereit ja. Privacy Manifest (Push-Kennung) wirkt erst mit dem nächsten App-Build; Store-Angaben in
  `docs/store-auftritt-2026-12-16.md` §6/§7 entsprechend ausfüllen. Verzeichnis der Verarbeitungstätigkeiten liegt nur
  lokal (git-ignoriert), 17 offene Punkte für den Auftraggeber.
- Schritte 4 und 5 abgenommen, Schritt 6 (Store) in Vorbereitung (Entwurf `docs/store-auftritt-2026-12-16.md`), 7 offen. Anwaltsfragen F1–F9: beantwortet durch `docs/rechtliche-pruefung-app-2026-12-17.md`, eingearbeitet (Plan App Abschnitt 8). 8-Tage-Messung: Auftraggeber reicht nach, Einreichung wartet nicht darauf (Plan App §12, 16.12.).

## Hinweise aus dieser Sitzung (Windows)
- Der Auftraggeber nutzt die **PowerShell ISE**: Externe Programme (`openssl`, `keytool`, `gh` ohne `--body`) können dort
  nicht nach Eingaben fragen. Passwörter per `Read-Host -AsSecureString` + Umgebungsvariable bzw. Pipe übergeben
  (steht in der Anleitung). `openssl` liegt unter `C:\Program Files\Git\usr\bin\openssl.exe`.
- Android Studio ist per winget installiert (keytool unter `…\Android Studio\jbr\bin`); SDK beim ersten Start noch laden.
- Play Console: App-Signatur steht jetzt unter „Mit Google Play geschützt“ → Google Play Store-Schutz.

- **U1–U7 live (15.12., 5d28e1e):** Fußzeile/Brotkrumen in der App aus, „Über dies.das“ mit Pflichtlinks und
  App-Version auf `/konto`, Bedienelemente nicht markierbar; für App und Website: Tipp-Rückmeldung, Überscroll-Hintergrund,
  16-px-Eingaben, Ladebalken. Cursor-Prüfung 4 eingearbeitet. U8: Newsletter-Box bleibt in der App
  (Auftraggeber 15.12.). Offen: Geräteprüfung auf Xiaomi/iPhone. Hinweis: `tests/social-jetzt-posten.test.ts` (Social) läuft in der
  vollen Testreihe lokal in den 5-s-Timeout, einzeln grün.

- **Guides-Navigation und Konto-Hinweis live (15.12., 1743e81):** Plan Abschnitt 2d (G1–G3) und E9–E11 (Text
  freigegeben, Punkt „Erinnerung“ kommt mit Push). Cursor-Prüfung 5 eingearbeitet. Offen: Gerätecheck (Kaltstart als
  Gast, Leiste in den Guides).

- **Konto-Hinweis in Variante G live (15.12., 74d53da):** Gestaltung aus der Vorschau
  `app/vorschau/konto-hinweis.vorlage.html` (A–G, Wahl G), dritter Vorteil „Tickets“, Cursor-Prüfung 6 eingearbeitet.
  Offen: Blick auf dem Gerät (Kaltstart als Gast; zum erneuten Zeigen App-Daten löschen).

## Merkregeln

- **Store-Hinweis nie in der App (Auftraggeber 15.12.2026):** Jeder Hinweis „App herunterladen“, jedes Store-Abzeichen
  und jeder Link auf App Store/Google Play auf der Website bekommt die Klasse `nur-browser` (`globals.css`: unter
  `html[data-app]` ausgeblendet). Gilt auch, wenn ein anderer Bereich (Magazin, Guides, Social, Newsletter) so einen
  Hinweis baut.
- Nur-App-Elemente bekommen `nur-app` (im Browser ausgeblendet), App-Regeln stehen in `globals.css` unter `html[data-app]`.

## Nächste Schritte
- **23.12.2026: iOS-App im App Store live.** Google: Altersfreigabe (IARC) live, Store-Freigabe steht aus.
- **Eingereicht am 17.12.2026.** Nach Freigabe veröffentlicht der Auftraggeber selbst
  (Apple manuell, Google ggf. verwaltete Veröffentlichung). Bei Ablehnung/Rückfrage: Text der Mail auswerten. Nächstes
  App-Update: `docs/store-auftritt-2026-12-16.md` Abschnitt 14.
- **Einreichung (Stand 17.12.):** Lösch-Seite live (`/konto-loeschen`, in der Play Console als Lösch-URL eintragen).
  Build 7 fertig: Android im Play-Entwurf, iOS in TestFlight (dritter Versuch nach GitHub-Engpass). Danach reicht der Auftraggeber ein (Checkliste `docs/store-auftritt-2026-12-16.md` Abschnitt 1).
0. **Merkposten Ausflüge (Auftraggeber 17.12.):** Sobald `/guides/ausfluege` live ist, Store-Texte ergänzen und ein
   weiteres Store-Bild mit Ausflugstipp machen – genau beschrieben in `docs/store-auftritt-2026-12-16.md` Abschnitt 12.
1. Live seit 14.12. (2b2a1b8); Build 4 (Lauf 49340772623) liegt als Entwurf im internen Play-Test und in App Store
   Connect. Auftraggeber: Entwurf einführen, App aktualisieren; Prüfung: Startanimation (Kaltstart, Link-Start,
   Überspringen), Befunde 7/17/19/22, neues Icon, Fehlerseite (Flugmodus) auf dem Xiaomi.
2. TestFlight: interne Gruppe anlegen, iPhone (gebraucht, A18) über TestFlight installieren.
3. Geräteprüfung (Schritt 4) abschließen.
4. **Push (Schritt 5) deployt mit Schalter `APP_PUSH` aus** (Merge 9a212aa, Lauf 49580988512, 15.12.; Plan „Umsetzung
   Schritt 5“ P1–P7). Beide SQL-Dateien sind ausgeführt (alles „ok“), Wortlaut `push-wochenende-2026-12` damit freigegeben.
   - Cursor-Prüfung eingearbeitet (fcf687a), Nachprüfung: deploybereit ja (P8 im Plan); **live seit 15.12.** (2fcf8d0,
     Lauf 49618017566, `APP_PUSH` aus). Nächster Schritt: `APP_PUSH` an (eigener Deploy), dann Test auf Xiaomi und iPhone.
   - Firebase-Dienstkonto und Secrets gesetzt; Probelauf (`push.yml`, Aufgabe `probe`, prüft jetzt auch den Zugang mit
     `validate_only`) am 15.12. ok.
   - Weiter (P6): SQL ✓ → Deploy ✓ → Firebase-Dienstkonto anlegen (Firebase-Konsole →
     Projekteinstellungen → Dienstkonten → neuen privaten Schlüssel; Datei nur nach `C:\diesdas-app-schluessel`), als
     Secret `FIREBASE_DIENSTKONTO_JSON` (Base64) und `FIREBASE_PROJEKT_ID` (Projekt-ID aus der Firebase-Konsole, = `project_id` im JSON) setzen → `APP_PUSH` an
     (Commit + Deploy) → auf dem Xiaomi Wochenend-Tipps einschalten → Token aus `push_geraete` als Secret
     `PUSH_TESTGERAETE` → Workflow „Push-Mitteilungen“ mit `test-wochenende` (nur nach Rückfrage) → `PUSH_AKTIV` = 1.
   - Datenschutz-Entwurf: `docs/entwurf-datenschutz-app-2026-12-15.md` (live erst in Schritt 6).
   - Lokal prüfen: `.claude/launch.json` hat „web-dev-konten“ (Port 3124, `KONTEN_AKTIV=1`); App-Hülle im Browser per
     `data-app` und einem Ersatz für `window.Capacitor.Plugins.FirebaseMessaging` nachspielen.
