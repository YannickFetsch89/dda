# Entwurf: Abschnitt „App“ der Datenschutzerklärung (15.12.2026)

Plan `docs/plan-app-2026-11-25.md`, Abschnitt 4 „Datenschutzerklärung“, Schritt 5 (Entwurf) und Schritt 6 (live vor dem
Einreichen, nach den Anmerkungen des Anwalts zu F1–F4). **Überholt (17.12.2026):** Der Abschnitt steht jetzt als `web/app/datenschutz/app-abschnitt.tsx` im Code (Textvorschlag der rechtlichen Prüfung vom 17.12.2026 übernommen, ergänzt um APNs, Firebase-Dienstdaten, 180 Tage, Laufzeit 24 Stunden); live mit dem nächsten Deploy. Dieser Entwurf bleibt nur als Historie. Sie-Form wie die übrige Datenschutzerklärung.
Kommt später als eigener Abschnitt mit Anker `#app` in `web/app/datenschutz/page.tsx`.

---

## App „dies.das“ für iPhone und Android

Unsere App zeigt die Website diesdas.events in einer App-Hülle. Für die Website gelten die übrigen Abschnitte dieser
Datenschutzerklärung unverändert. Zusätzlich verarbeitet die App Folgendes:

### Push-Mitteilungen

Wenn Sie in der App Mitteilungen einschalten (Seite „Mitteilungen“ oder Kasten „Wochenend-Tipps aufs Handy?“), fragt
Ihr Gerät zuerst um Ihre Erlaubnis. Erst danach speichern wir:

- eine Push-Kennung Ihres Geräts (Token), die Ihr Gerät über Firebase Cloud Messaging erzeugt,
- den Gerätetyp (iOS oder Android),
- welche Mitteilungen Sie gewählt haben, Zeitpunkte der Anmeldung und der letzten Nutzung der App sowie die Tage, an
  denen wir Ihnen zuletzt eine Mitteilung geschickt haben,
- bei Wochenend-Tipps Zeitpunkt und Fassung Ihrer Einwilligung,
- bei angemeldeter Nutzung die Zuordnung zu Ihrem Konto.

**Zwecke und Rechtsgrundlagen**

1. *Erinnerungen an gemerkte Events* (nur mit Konto): Am Abend vor einem Event auf Ihrer Merkliste erinnern wir Sie
   daran. Bei Events über mehrere Tage können Sie einen Tag wählen; diesen Tag speichern wir zur Merkung. Rechtsgrundlage
   ist Art. 6 Abs. 1 lit. b DSGVO (Dienst, den Sie in Ihrem Konto einschalten). Bei Events, die Rückschlüsse auf
   besonders schützenswerte Daten zulassen, nennt die Mitteilung weder Titel noch Ort oder Uhrzeit.
2. *Wochenend-Tipps* (auch ohne Konto): donnerstags eine Mitteilung mit unseren Tipps fürs Wochenende. Rechtsgrundlage
   ist Ihre Einwilligung (Art. 6 Abs. 1 lit. a DSGVO, § 7 Abs. 2 UWG).

**Empfänger:** Die Zustellung übernimmt Firebase Cloud Messaging der Google Ireland Limited, Gordon House, Barrow
Street, Dublin 4, Irland, als Auftragsverarbeiter. Dabei können Daten an die Google LLC in den USA übermittelt werden;
Google LLC ist nach dem EU-US Data Privacy Framework zertifiziert (Angemessenheitsbeschluss, Art. 45 DSGVO).
*[Anwalt F3: reichen die Firebase-Bedingungen als AV-Vertrag?]*

**Speicherdauer:** bis Sie die Mitteilungen abschalten, sich abmelden (ohne Wochenend-Tipps), Ihr Konto löschen, die
Kennung ungültig wird oder Sie die App 90 Tage nicht geöffnet haben – je nachdem, was zuerst eintritt.

**Widerruf und Abschalten:** jederzeit in der App unter „Mitteilungen“, über „Keine Wochenend-Tipps mehr“ auf der Seite
Wochenende in der App oder in den Einstellungen Ihres Geräts. Ohne Konto können wir Ihr Gerät nur über die App selbst
zuordnen; eine Auskunft ohne Konto beantworten wir per E-Mail an hallo@diesdas.events, die Gerätezeile ist ohne die
Kennung jedoch nicht sicher zuzuordnen. Mit Konto enthält der Download „Auskunft über deine Daten“ Ihre Geräte (ohne die
Kennung selbst).

### Was die App nicht tut

Die App nutzt kein Firebase Analytics, kein Crashlytics und keine Werbe-Kennung, und sie verknüpft keine Daten mit
Daten anderer Unternehmen (deshalb keine Tracking-Abfrage nach Apples App Tracking Transparency). Ihr Standort für die
Karte der Guides bleibt wie auf der Website auf Ihrem Gerät.
