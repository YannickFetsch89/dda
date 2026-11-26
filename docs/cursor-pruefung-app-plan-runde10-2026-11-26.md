# Cursor-Prüfung: Plan App – Runde 10 (26.11.2026)

Gleiche Arbeitsweise wie zuvor (Anhang A des Plans): Ordner `C:\Claude_DDD\DD-app`, nur `docs/plan-app-2026-11-25.md` ändern, kein Code, kein Commit, `C:\Claude_DDD\DD` nicht anfassen. Belege mit `Datei:Zeile` (Stand Branch `claude/setup-project-structure-5QNOf` auf origin) bzw. offizieller Quelle und Abrufdatum. Wer nur „sollte gehen“ schreibt, ohne Beleg, hat nicht geprüft.

Der Plan ist vom Auftraggeber **freigegeben** (A1–A18). Danach hat Claude den ganzen Plan selbst noch einmal geprüft und zehn Befunde eingearbeitet, einer davon kritisch (Anhang A, Runde 10, Nr. 69–78, Commit `16f5118`). Dass Claude diese Lücken nach neun Runden noch gefunden hat, heißt: Die bisherigen Gesamtdurchgänge waren nicht gründlich genug. Prüfe diesmal so, als müsstest du die App morgen allein nach diesem Plan bauen und in beide Stores bringen.

## Aufgabe

1. **Claudes Befunde 69–78 prüfen**, jeden gegen Code und offizielle Quellen. Stimmt der Befund, und ist die Änderung im Plan richtig, vollständig und an allen betroffenen Stellen gleich (A-Tabelle, Abschnitte 3–5, Schritte, Abnahmen, Rückwege, Tests, Risiken)? Besonders:
   - **69 Lebenszeichen:** Kommt `tokenReceived` bei `@capacitor-firebase/messaging` wirklich nur bei einem neuen Token (iOS und Android, Quelle)? Widerspricht das tägliche Melden über `/api/konto/push-geraet` einer Regel aus A6 (z. B. „Wechselt `nutzer_id`, wird `erinnerungen` false“, Abmelden, Kontowechsel auf demselben Gerät, abgelaufene Sitzung mit `html[data-konto]`)? Fehlt ein Test in der Testliste?
   - **70 `assetlinks.json` und erster Play-Upload:** Nimmt die Google-Play-Developer-API (fastlane `supply`) die erste Datei einer neuen App tatsächlich nicht an (Quelle)? Ist eine leere Liste `[]` als `assetlinks.json` gültig und unschädlich? Wann genau steht der SHA-256 des App-Signaturschlüssels in der Play Console? Reicht Neuinstallation für eine neue Prüfung auf Android 12+?
   - **71 Kaltstart:** Liefert `App.getLaunchUrl()` bei einer per `server.url` geladenen Seite die Link-Adresse (Quelle/Quellcode)? Überlebt `sessionStorage` ein Neuladen der WebView und endet es mit dem App-Prozess (iOS und Android)? Kommt `notificationActionPerformed` bei beendeter App noch an, wenn der Hörer erst nach dem Laden der entfernten Seite registriert wird (Plugin-Quellcode, „retain until consumed“)?
   - **72 Mitteilungen:** Meta-Daten-Name für das Standard-Symbol, Kanal-Anlage, `presentationOptions` – stimmen sie mit der Doku des Plugins und von Firebase überein?
   - **73 Website-Funktionen in der WebView:** Stürzt iOS bei `<input type="file">` ohne `NSCameraUsageDescription` wirklich ab (Quelle)? Braucht Android dafür eine Berechtigung? Kann die WebView von Capacitor `navigator.geolocation` auf beiden Systemen nutzen, und mit welchen Einträgen? Gibt es weitere Stellen in `web/`, die in einer WebView anders laufen (z. B. `window.print`, `mailto:`, `tel:`, `blob:`- oder `data:`-Adressen, `<a download>`, `navigator.share`, Popups, Vollbild, Video, Formulare mit `target`)? Systematisch mit `git grep` suchen, nicht stichprobenhaft.
   - **74 Sichere Ränder:** Welche Einstellung bietet die aktuelle Capacitor-Hauptversion für Statusleiste und randlose Darstellung (Android 15, iOS)? Sind beide Wege im Plan umsetzbar, und welcher ist besser? Ein Weg muss festgelegt oder die Entscheidung messbar an Schritt 1/2 gebunden sein.
   - **75 Build-Grundlagen:** Welche Xcode-/SDK-Version verlangt Apple aktuell für Uploads, und hat `macos-latest` sie (Runner-Images-Doku)? Welche Android-Zielversion verlangt Google Play aktuell für neue Apps? Was verlangt Capacitor für `PrivacyInfo.xcprivacy` genau?
   - **77 Zeitpunkte:** Ist `PUSH_AKTIV` = `1` in Schritt 5 ungefährlich, solange nur Testgeräte die App haben? Was passiert nach dem Store-Livegang ohne weitere Handlung? Steht die Anwalt-Regel des Auftraggebers („kein Blocker, Anmerkungen vor dem Einreichen“) überall gleich, und widerspricht ihr noch irgendein Satz (z. B. „entscheidet der Anwalt“, „nur falls der Anwalt verlangt“)?
2. **Gesamtdurchgang, kritisch und vollständig:** Den kompletten Plan von vorn bis hinten lesen. Gesucht sind:
   - Fehler (falsche Zeilen, falsche APIs, falsche Store-Regeln, veraltete Quellen),
   - Widersprüche zwischen Abschnitten, besonders nach den Änderungen 69–78,
   - Lücken: Was braucht ein Fremder, um Schritt 0 bis 7 auszuführen, und steht nicht im Plan? (z. B. Firebase-Einrichtung im Detail, APNs-Schlüssel hochladen, Capabilities, Profile, Secrets-Namen, Reihenfolge der Store-Formulare, App-Store-Connect-Felder, Play-Console-Erklärungen, Datenschutz-Abschnitt, Hilfe-Seite „Mitteilungen“),
   - nicht messbare Abnahmen und Rückwege ohne klares Ende,
   - offene Fragen, die erst beim Bauen auffallen würden,
   - Risiken für die laufende Website (gecachte Seiten, Kopf-Skript, Deploys, Proxy, nginx).

   Neue Befunde als Runde 10 mit fortlaufender Nummer ab 79, mit Schweregrad (kritisch, mittel, gering), Abschnitt, Beleg und Änderung im Plan.

Am Ende im Chat: alle Zeilen der Runde 10 mit Schweregrad und Abschnitt. Wenn du keine kritischen und keine mittleren Befunde mehr hast, schreib das ausdrücklich („keine kritischen und keine mittleren Befunde“).
