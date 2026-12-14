# Prüfprotokoll App, Schritt 4 (Geräteprüfung)

Grundlage: `docs/plan-app-2026-11-25.md`, Schritt 4 und „Abnahme 4“. Je Punkt und Gerät **ja** oder **nein**, bei
„nein“ kurz notieren, was passiert ist (gern mit Bildschirmfoto). Android (Xiaomi, Android 16) jetzt, iPhone 11 sobald
es da ist (vorher Abschnitt „iPhone vorbereiten“).

Stand der App: Android aus dem internen Play-Test (Versionscode 3), iOS aus TestFlight (Build 3).

## 0. Sofort starten: 8-Tage-Messung (Xiaomi)
1. Am **14.12.2026** in der App anmelden (Profil → Anmelden). Datum hier eintragen: ____________
2. Handy einmal **neu starten**, App öffnen: noch angemeldet? → Punkt 1 unten.
3. Danach die App **8 Tage nicht öffnen** (Hintergrund ist egal, nur nicht antippen).
4. Am **22.12.2026** (oder später) öffnen: noch angemeldet? Ergebnis: ____________

Für das iPhone dasselbe ab dem Tag, an dem die App drauf ist. Ohne „ja“ nach 8 Tagen wird nicht eingereicht (Abnahme 6).

## 1. Prüfpunkte

| Nr. | Prüfung | So geht's | Xiaomi | iPhone |
|---|---|---|---|---|
| 1 | Anmeldung bleibt nach Neustart | anmelden, Handy neu starten, App öffnen | | |
| 2 | App lädt diesdas.events | Startseite erscheint, Tab-Leiste unten | | |
| 3 | Kein Cookie-Banner in der App | frisch installiert öffnen | | |
| 4 | Sichere Ränder, helles Design | Kopfzeile unter der Statusleiste, Uhrzeit/Akku lesbar, Tab-Leiste über der Gestenleiste bzw. dem Home-Balken | | |
| 5 | Sichere Ränder, dunkles Design | dasselbe mit Handy im Dunkelmodus | | |
| 6 | Erste Sekunde nach dem Start | springt die Kopfzeile sichtbar nach unten? (bekannt aus dem Simulator, ~1,5 s) | | |
| 7 | Leisten nach dem Scrollen | auf einer Eventseite und im Spielplatz-Guide nach unten scrollen: Leiste EVENTS/GUIDES und Filterleiste ganz sichtbar unter der Statusleiste | | |
| 8 | Tab-Leiste | Start · Events · Guides · Merkliste · Profil, als Gast und angemeldet gleich | | |
| 9 | App-Link aus Nachricht | Link auf eine Eventseite per WhatsApp an dich selbst schicken und antippen → App öffnet genau diese Seite, Tab „Events“ aktiv | | |
| 10 | App-Link bei beendeter App | App ganz schließen (aus der Übersicht wischen), Link antippen → Zielseite einmal, Neuladen bleibt dort | | |
| 11 | Link aus der Geburtstagsmail auf `/heute` | darf die App öffnen | | |
| 12 | Token-Links öffnen den **Browser** | Konto-Bestätigung, Passwort zurücksetzen, `/newsletter/bestaetigen`, `/konto/geburtstag-abmelden`, `/konto/passwort-vergessen` → Chrome/Safari, nicht die App; Bestätigen/Reset gelingen dort, danach Anmeldung in der App möglich | | |
| 13 | Fremde Links | z. B. Ticket-Link einer Eventseite, Instagram im Fuß → öffnet in Chrome/Safari, nie in der App | | |
| 14 | Link mit neuem Tab auf diesdas.events | bleibt in der App | | |
| 15 | Offline beim Start | Flugmodus an, App starten → Fehlerseite „Keine Verbindung“, Flugmodus aus, „Erneut versuchen“ → Startseite | | |
| 16 | Offline mitten in der Nutzung | App offen, Flugmodus an, einen Link antippen → Fehlerseite oder Meldung, nie leere Seite ohne Ausweg | | |
| 17 | Teilen | Teilen-Knopf auf einer Eventseite → Teilen-Menü des Handys | | |
| 18 | Kopieren | ein Kopieren-Knopf (z. B. beim Teilen) → Link liegt in der Zwischenablage | | |
| 19 | Zurück-Taste (nur Android) | auf Unterseite → eine Seite zurück; auf der Startseite ohne Verlauf → App schließt | entfällt iPhone | |
| 20 | Standort | Guide-Karte (z. B. Spielplätze) → Standort-Knopf fragt nach Erlaubnis und sortiert nach Nähe | | |
| 21 | Bild-Upload | „Event melden“ mit Bild aus der Galerie und einmal mit der Kamera, kein Absturz | | |
| 22 | Datenauskunft | Profil → „Deine Daten herunterladen“ → Hinweis, öffnet den Browser | | |
| 23 | Konto löschen | mit einem **Wegwerf-Konto** in der App löschen → gelingt | | |
| 24 | Kein Google Analytics | (prüft Claude über den Simulator bzw. die Netzwerkanfragen; hier nur ankreuzen, wenn erledigt) | | |

## 2. iPhone vorbereiten (TestFlight)
1. iPhone einrichten, mit deiner Apple-ID anmelden, auf das neueste iOS aktualisieren.
2. App Store Connect (appstoreconnect.apple.com) → **Apps** → dies.das → Reiter **TestFlight**.
3. Links **Interne Tests** → **+** → Gruppe „Team“ anlegen, „Automatische Verteilung“ an.
4. In der Gruppe **Tester hinzufügen** → dich selbst (dein App-Store-Connect-Benutzer) auswählen.
5. Unter **Builds** Build 3 der Gruppe zuordnen (falls nicht automatisch). Steht dort „Fehlende Compliance“: Die App
   nutzt keine eigene Verschlüsselung (`ITSAppUsesNonExemptEncryption` = NO ist schon gesetzt), dann verschwindet der
   Hinweis von selbst.
6. Auf dem iPhone: App **TestFlight** aus dem App Store laden, mit derselben Apple-ID → dies.das → **Installieren**.
7. Danach Abschnitt 0 (8-Tage-Messung) und Abschnitt 1 für das iPhone.

## 3. Ergebnis
- Xiaomi geprüft am: ____________ · iPhone geprüft am: ____________
- Abweichungen (Nr., was, Foto):
  - **Xiaomi, 14.12.2026** (Auftraggeber): 6 ja (springt nicht). 7 **nein** (Guides: Lücke unter der Kopfzeile, Leiste
    verdeckt Inhalt; danach auch auf Musik). 12 ja (Reset öffnet den Browser – so gewollt). 15/16 ja, Wunsch: Logo statt
    Text. 17 ja, Wünsche: WhatsApp direkt, Instagram direkt (geht nicht, siehe Plan App-Erlebnis 2a), „Kopiert!“ ändert
    die Knopfbreite. 19 ja, aber Android-Tasten liegen über den Tab-Symbolen, oben zu knapp. 22 **nein** (Browser und
    sofort zurück in die App). Weitere: Guide-Liste lädt alle 347 Einträge, nach Zurück oben; Karten-Info oben
    abgeschnitten. Ursachen und Korrekturen: `docs/plan-app-erlebnis-2026-12-14.md`, Abschnitt 2a.
