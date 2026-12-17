# Store-Auftritt der App (Entwurf, 16.12.2026)

Grundlage: `docs/plan-app-2026-11-25.md`, Schritt 6 und Entscheidungen A8, A11–A14. **Entwurf zum Freigeben**, nichts
davon ist schon in App Store Connect oder der Play Console eingetragen. Eintragen und Einreichen macht der Auftraggeber
(Plan Schritt 6: „Claude bereitet vor, Auftraggeber reicht ein“). Zugangsdaten des Prüfer-Kontos kommen **nicht** in
dieses Dokument und nicht ins Repo.

Ansprache in den Store-Texten: **du**, wie auf der Website. Zeichenzahlen sind nachgezählt (Grenzen in Klammern).

---

## 1. Checkliste bis zur Einreichung

| # | Punkt | Wer | Stand |
|---|---|---|---|
| 1 | Anmerkungen des Anwalts zu F1–F9 abgleichen und einarbeiten | Auftraggeber, dann Claude | erledigt, live 17.12. |
| 2 | Abschnitt „App“ der Datenschutzerklärung live | Claude, Deploy nach OK | erledigt, live 17.12. |
| 3 | Seite zum Löschen des Kontos für Google (Abschnitt 8) | Claude, Deploy nach OK | live 17.12.: `https://diesdas.events/konto-loeschen` |
| 4 | Texte in diesem Dokument freigeben | Auftraggeber | offen |
| 4a | Ausflüge: für Version 1 aus den Texten genommen (Auftraggeber 17.12.: „okay, satz entfernen“). Nachtrag, sobald live: Abschnitt 12 | Claude erinnert | erledigt für V1 |
| 5 | Screenshots (Abschnitt 5) | Auftraggeber (anderer App-Fork) | fertig (Auftraggeber 17.12.) |
| 6 | Google-Grafik 1024 × 500 (Abschnitt 5) | Claude erzeugt, Auftraggeber gibt frei | offen |
| 7 | Prüfer-Testkonto mit mindestens einem gemerkten Event in der Zukunft | Auftraggeber | offen |
| 8 | Datenschutzangaben (Abschnitt 6 und 7) und Altersfreigabe (Abschnitt 9) eintragen | Auftraggeber | offen |
| 9 | Build für die Einreichung (Version 1.0.0) mit Privacy Manifest (Push-Kennung) | Claude startet nach OK | Build 7 fertig (Lauf 50064555517): Android im Play-Entwurf, iOS in TestFlight (dritter Versuch, GitHub-Engpass) |
| 10 | Einreichen | Auftraggeber | — |

Bewusste Abweichung vom Plan (16.12.2026, Auftraggeber): Die 8-Tage-Messung der Anmeldung wird nachgereicht, die
Einreichung wartet nicht darauf (Plan App §12).

---

## 2. Grunddaten (beide Stores)

| Feld | Wert |
|---|---|
| App-Name | **dies.das.düsseldorf** (19 von 30) |
| Untertitel (Apple) | **Was geht heute in Düsseldorf?** (29 von 30) |
| Kategorie | Apple: Lifestyle, zweite Kategorie Unterhaltung · Google: Lifestyle (Google kennt nur eine) |
| Preis | kostenlos, keine In-App-Käufe, kein Abo |
| Sprache | Deutsch |
| Länder | **Vorschlag: nur Deutschland** (Inhalt ist Düsseldorf). Alternative: alle Länder – schadet nicht, bringt aber kaum Nutzer und mehr Länder-Formulare (z. B. Südkorea, Frankreich) |
| Geräte | nur iPhone (kein iPad, Plan A13) · Android-Telefone |
| Support-URL | `https://diesdas.events/ueber` |
| Marketing-URL (Apple, freiwillig) | `https://diesdas.events` |
| Datenschutz-URL | `https://diesdas.events/datenschutz` (muss bei der Einreichung den Abschnitt „App“ enthalten) |
| Kontakt-E-Mail (Google, öffentlich) | `hallo@diesdas.events` |
| Copyright (Apple) | „2026 “ + Firmenname wie im Impressum |
| Bundle-ID / Paketname | `events.diesdas.app` |

---

## 3. Texte App Store (Apple)

**Werbetext** (Promotional Text, 170 Zeichen, jederzeit ohne neue Prüfung änderbar):

> Konzerte, Partys, Kultur und Märkte: jeden Tag frisch, was in Düsseldorf los ist. Dazu Guides zu den besten Orten der
> Stadt.

**Beschreibung** (4.000 Zeichen):

> Was geht heute in Düsseldorf? dies.das.düsseldorf sammelt jeden Tag die Events der Stadt an einem Ort: Konzerte,
> Partys, Theater, Ausstellungen, Märkte, Sport, Familien-Events und vieles mehr. Dazu kommen Guides zu den besten Orten
> der Stadt.
>
> EVENTS FÜR JEDEN TAG
> • Heute, morgen oder am Wochenende: Tag wählen und sehen, was los ist
> • Nach Kategorien stöbern – Musik, Kultur, Food, Nightlife, Sport, Outdoor, Familie und mehr
> • Kostenlose Events auf einen Blick
> • Zu jedem Event Ort, Uhrzeit, Preis und, wo vorhanden, der Weg zu den Tickets
>
> GUIDES
> • Restaurants & Cafés, Kneipen & Bars, Clubs und Spielplätze
> • Mit Karte und Filtern, zur passenden Jahreszeit auch saisonale Guides wie die Weihnachtsmärkte
>
> MERKLISTE UND ERINNERUNGEN
> • Events mit einem Tipp aufs Herz merken
> • Mit kostenlosem Konto: Merkliste auf all deinen Geräten und Vorschläge nach deinen Interessen
> • Auf Wunsch eine Erinnerung am Abend vor deinem Event
> • Donnerstags die Wochenend-Tipps als Mitteilung – nur wenn du sie einschaltest
>
> MAGAZIN
> • Wochenvorschau, Tipps und Geschichten aus Düsseldorf
>
> Die App ist kostenlos. Ein Konto brauchst du nur für die Merkliste auf mehreren Geräten, Erinnerungen und persönliche
> Vorschläge.
>
> Fehlt ein Event? Über „Event melden“ kannst du uns Veranstaltungen vorschlagen.

**Stichwörter** (100 Zeichen, mit Komma ohne Leerzeichen; Wörter aus Name und Untertitel zählen schon und stehen hier
nicht noch einmal):

> events,konzerte,party,ausgehen,wochenende,tipps,kultur,restaurants,bars,clubs,spielplatz,kalender

**Neu in dieser Version:** entfällt bei der ersten Version.

---

## 4. Texte Google Play

**Kurzbeschreibung** (80 Zeichen):

> Events, Konzerte, Partys und die besten Orte in Düsseldorf – jeden Tag aktuell.

**Vollständige Beschreibung** (4.000 Zeichen): wie die Apple-Beschreibung in Abschnitt 3 (Google erlaubt dieselbe
Gliederung; Aufzählungspunkte „•“ werden angezeigt).

---

## 5. Bilder

**Entwurf gerendert (17.12.2026, Auftraggeber: „Ja, Entwurf rendern“):** `app/store-bilder/entwurf-2026-12-17/`
(nur lokal, per `.gitignore` nicht im Repo, weil Veranstalterbilder darin sind). Je sechs Bilder für Apple
(`ios/`, 1179 × 2556) und Google (`android/`, 1080 × 1920), dazu `google-grafik-1024x500.png` und
`google-symbol-512.png` (aus dem iOS-Symbol), alles PNG ohne Transparenz. Aufgenommen von der Live-Seite mit App-Kennung,
nachgestellter Statusleiste (9:41), Rundgang und Hinweise ausgeblendet, Merkliste mit vier Beispielen nur im
Gerätespeicher, kein Konto. Werkzeuge: `app/store-bilder/werkzeug/aufnehmen.py` und `setzen.py`.

| Nr. | Überschrift (Gold-Zeile / Titel) | Motiv |
|---|---|---|
| 1 | Jeden Tag aktuell / Was geht heute in Düsseldorf? | Startseite |
| 2 | Jeden Donnerstag neu / Die besten Tipps fürs Wochenende | `/wochenende` mit Umschalter |
| 3 | Zeit, Ort, Tickets / Alles zum Event auf einen Blick | Klassik Radio Live in Concert |
| 4 | Guides / Die besten Orte der Stadt | `/guides` |
| 5 | Merkliste / Merken mit einem Tipp | Merkliste, Konto-Hinweis ausgeblendet |
| 6 | Mein dies.das / Alles Wichtige an einem Ort | Profil als Gast |

**Vor dem Hochladen offen:** (1) Die Bilder zeigen Veranstalterfotos (Klassik Radio, NHL Global Series u. a.). In der
App-Werbung brauchen wir dafür dieselbe Erlaubnis wie bei Social-Folien, sonst Events mit eigenem oder freigegebenem
Bild wählen bzw. neu aufnehmen. (2) Profil zeigt „nicht angemeldet“; mit dem Prüfer-Konto am Gerät wäre es voller.
(3) Ausflüge: siehe Abschnitt 12. (4) Die Inhalte sind vom 17.12. (Weihnachtsmärkte,
Dezember-Daten); kurz vor der Einreichung neu rendern.

**Screenshots, Vorschlag: am echten Gerät aufnehmen** (Plan A13 „aus der laufenden App“). Vor dem Aufnehmen: helles
Design, Uhrzeit egal, kein Rundgang und kein Konto-Hinweis offen; angemeldet mit dem Prüfer-Konto, damit Merkliste und
Profil gefüllt sind.

| Nr. | Motiv | Hinweis |
|---|---|---|
| 1 | Startseite mit „Was geht heute …“, Tagesleiste und Kategorien | erstes Bild, zeigt die Oberfläche |
| 2 | Events (`/entdecken`), Umschalter Heute/Wochenende | Tab-Leiste sichtbar |
| 3 | Eine Eventseite mit Bild und Ticket-Button | ein Event mit eigenem, freigegebenem Bild (kein Ticketmaster-/Aggregator-Bild) |
| 4 | Guides (`/guides`) oder ein Guide mit Karte | |
| 5 | Merkliste mit einigen Events | |
| 6 | Profil mit „Über dies.das“ und Mitteilungen | |

- **Apple, Pflicht:** iPhone mit Dynamic Island, **1206 × 2622 oder 1179 × 2556**. Ein iPhone 16 liefert 1179 × 2556,
  passt also direkt. 3 bis 10 Bilder, Vorschlag 6.
- **Google:** 2 bis 8 Telefonbilder, für die Empfehlungsflächen mindestens 4 mit mindestens 1080 × 1920; lange Seite
  höchstens das 2,3-Fache der kurzen. Bildschirmfotos vom Xiaomi (meist 1080 × 2400, Verhältnis 2,22) passen.
- Ersatzweise baut der Simulator-Workflow (`app-simulator.yml`, iPhone 17 Pro = 1206 × 2622) die Bilder. Dafür müsste er
  Rundgang und Konto-Hinweis vorher als gesehen markieren; das ist heute nicht eingebaut.
- **Google-Grafik** (Feature Graphic, Pflicht): **1024 × 500**, JPEG oder PNG ohne Transparenz. Vorschlag: Navy-Fläche,
  Logo und „Was geht heute in Düsseldorf?“, dazu die bunten Kategorie-Kreise wie auf der Willkommensseite des Rundgangs.
  Erzeugt Claude nach Freigabe.
- **App-Symbol für Google:** 512 × 512 PNG, aus `web/public/logo/app-icon.svg` (erzeugt Claude). Apple nimmt das Symbol
  aus dem Build.

---

## 6. Apple „App-Datenschutz“ (App Privacy)

Grundsatz (Plan A8): **kein Tracking**, also bei jeder Datenart „Wird nicht zum Tracking verwendet“. Daten, die nur auf
dem Gerät bleiben (Standort für die Guide-Karte, Merkliste ohne Konto), gelten bei Apple nicht als „erhoben“.

| Datenart (Apple) | Was bei uns | Verknüpft mit der Person? | Zweck |
|---|---|---|---|
| Kontaktinformationen → Name | Vor- und Nachname im Konto | ja | App-Funktionalität |
| Kontaktinformationen → E-Mail-Adresse | Konto, Newsletter, Event melden | ja | App-Funktionalität; beim Newsletter zusätzlich „Werbung oder Marketing des Entwicklers“ |
| Nutzerinhalte → Fotos oder Videos | freiwilliges Bild bei „Event melden“ | ja (mit der Meldung) | App-Funktionalität |
| Nutzerinhalte → Andere Nutzerinhalte | Event-Meldungen, Anmerkung | ja | App-Funktionalität |
| Kennungen → Nutzer-ID | Konto-ID | ja | App-Funktionalität |
| Kennungen → Geräte-ID | Push-Token und Firebase-Installations-ID (A8) | ja (rechtliche Prüfung 17.12.: zuordenbare Installationskennung gilt als verknüpft) | App-Funktionalität; Wochenend-Tipps zusätzlich „Werbung oder Marketing des Entwicklers“ |
| Andere Daten → Andere Datentypen | Geburtsdatum (Mindestalter 16, Geburtstagsmail) | ja | App-Funktionalität; Geburtstagsmail: „Werbung oder Marketing des Entwicklers“ |
| Nutzungsdaten → Produktinteraktion | Merkliste im Konto, Interessen-Fragebogen, Zeitpunkte von Anmeldung und letzter Nutzung (Push) | ja | App-Funktionalität, Personalisierung |
| Sensible Daten | Merkungen sensibler Events im Konto, nur mit ausdrücklicher Einwilligung (Art. 9, E13 Plan Nutzerkonten) | ja | App-Funktionalität |
| Diagnose → Andere Diagnosedaten | Server-Logs des Hosters (anonymisierte IP-Adresse, Browser, Seite), 30 Tage | nein | App-Funktionalität (Betrieb, Fehler, Missbrauch) |

**Nicht erhoben:** Standort, Finanzen, Kontakte, Suchverlauf, Browserverlauf, Absturzdaten (kein
Crashlytics), Werbedaten.

**Geklärt (rechtliche Prüfung 17.12.2026, F4 c/d, vom Auftraggeber übernommen):** Server-Logs werden angegeben (Apple:
Diagnose, nach Zweck eingeordnet); Daten mit Konto oder zuordenbarer Installationskennung gelten als „verknüpft“; eine
Einwilligung nimmt Daten nicht von der Angabe aus. Sensible Merkungen werden vorsorglich als „Sensible Daten“ angegeben,
weil sie mit Einwilligung im Konto liegen können. Das Privacy Manifest der App (`PrivacyInfo.xcprivacy`) nennt nur, was
der native Teil selbst erhebt: die Geräte-ID (Push), verknüpft, App-Funktionalität, kein Tracking.

---

## 7. Google „Datensicherheit“ (Data safety)

| Frage | Antwort |
|---|---|
| Erhebt oder teilt die App Nutzerdaten? | Ja (erhoben, nicht geteilt) |
| Werden Daten bei der Übertragung verschlüsselt? | Ja (nur HTTPS) |
| Können Nutzer das Löschen ihrer Daten anfordern? | Ja – in der App (Profil → „Konto und Sicherheit“ → „Konto löschen“) und über die Lösch-URL (Abschnitt 8) |
| Daten mit Dritten **geteilt**? | Nein. Firebase (Push) und der Hoster sind Dienstleister im Auftrag; das zählt bei Google nicht als Teilen. Google Maps lädt erst auf ausdrücklichen Klick des Nutzers (vom Nutzer veranlasste Übermittlung, die er erwartet) – nach den Google-Play-Regeln ebenfalls kein Teilen (rechtliche Prüfung F4 e, F8) |

| Datentyp (Google) | Erhoben | Pflicht oder freiwillig | Zweck |
|---|---|---|---|
| Personenbezogene Daten → Name | ja | freiwillig (nur mit Konto) | App-Funktionen, Kontoverwaltung |
| Personenbezogene Daten → E-Mail-Adresse | ja | freiwillig | App-Funktionen, Kontoverwaltung, Kommunikation des Entwicklers (Newsletter, Geburtstagsmail) |
| Personenbezogene Daten → Sonstige Informationen | ja (Geburtsdatum) | freiwillig | Kontoverwaltung |
| Fotos und Videos → Fotos | ja (Event melden) | freiwillig | App-Funktionen |
| App-Aktivitäten → Sonstige von Nutzern erstellte Inhalte | ja (Event-Meldungen) | freiwillig | App-Funktionen |
| App-Aktivitäten → Sonstige Aktionen | ja (Merkliste im Konto, Interessen) | freiwillig | App-Funktionen, Personalisierung |
| Geräte- oder sonstige IDs | ja (Push-Token, Firebase-Installations-ID) | freiwillig (nur bei eingeschalteten Mitteilungen) | App-Funktionen; Wochenend-Tipps: Kommunikation des Entwicklers |
| Personenbezogene Daten → Sexuelle Orientierung / Politische oder religiöse Überzeugungen / Ethnische Herkunft | ja (Merkungen sensibler Events im Konto, nur mit ausdrücklicher Einwilligung) | freiwillig | App-Funktionen |
| App-Informationen und -Leistung → Sonstige App-Leistungsdaten | ja (Server-Logs, anonymisierte IP, 30 Tage) | Pflicht (technisch) | App-Funktionen (Betrieb, Missbrauchsschutz) |

**Nicht erhoben:** Standort (bleibt auf dem Gerät), Finanzen, Gesundheit, Nachrichten, Kontakte, Kalender,
Absturzberichte.

Hinweis: Die Zeile zu sensiblen Merkungen ist vorsichtig gewählt. Gesundheit fällt formal auch darunter
(Selbsthilfegruppen); Google hat dafür „Gesundheit und Fitness → Gesundheitsinformationen“. Vor dem Ausfüllen die
aktuellen Typen im Formular ansehen und alle passenden ankreuzen.

---

## 8. Lösch-URL (nur Google)

Google verlangt eine öffentliche Seite, die ohne App erreichbar ist und erklärt: App- bzw. Anbietername, die Schritte zum
Löschen, welche Daten gelöscht und welche (warum, wie lange) behalten werden. `/konto` allein reicht nicht, weil man dort
erst angemeldet sein muss.

**Live seit 17.12.2026:** `https://diesdas.events/konto-loeschen` – diese Adresse in der
Play Console unter Datensicherheit → „Konto löschen“ eintragen. Inhalt:

1. In der App oder auf der Website anmelden → Profil → „Konto und Sicherheit“ → „Konto löschen“.
2. Ohne Zugang: E-Mail an `hallo@diesdas.events` mit der Mail-Adresse des Kontos.
3. Was gelöscht wird: Konto, Name, Geburtsdatum, Merkliste, Interessen, Einwilligungen, Geräte für Mitteilungen.
4. Was bleibt: nach den Fristen der Datenschutzerklärung (z. B. Nachweise von Einwilligungen, Server-Logs).

Alternativ als Abschnitt mit Anker in der Datenschutzerklärung (`/datenschutz#konto-loeschen`).

---

## 9. Altersfreigabe

**Apple** (Fragebogen seit 31.01.2026, Ziel 13+, Plan A14 – das Ergebnis rechnet Apple):

| Frage | Antwort | Begründung |
|---|---|---|
| Alkohol, Tabak, Drogen (Verweise oder Konsum) | **selten / mild** | Bars im Guide, Tastings als Events, ohne Konsum darzustellen (Entscheidung des Auftraggebers 26.11.) |
| Uneingeschränkter Webzugriff | **Nein** | fremde Links öffnen im Systembrowser, die App zeigt nur diesdas.events |
| Gewalt, Horror, Sexualität, Nacktheit, Glücksspiel, Wettbewerbe, medizinische Inhalte | keine | |
| Anstößige Sprache, reife/anzügliche Themen | keine (ehrlich prüfen: Event-Titel z. B. aus Comedy oder Nightlife) | |
| Nutzergenerierte Inhalte | **Entscheidung nötig**, Vorschlag „Nein“ | „Event melden“ ist ein Vorschlag an die Redaktion; veröffentlicht wird nur nach Prüfung, als Eintrag im Kalender. Kein Profil, keine Kommentare, kein Chat |
| Nachrichten und Chat | Nein | |

**Google (IARC):** Kategorie „Alle anderen App-Typen“; Verweise auf Alkohol: ja (Bars, Tastings); keine Interaktion
zwischen Nutzern, kein Teilen des Standorts, keine digitalen Käufe. Das Ergebnis (USK-Stufe) wird notiert.

**Google „Zielgruppe und Inhalte“:** Zielgruppe **16–17 und 18+** (Konto ab 16, keine Kinder, kein Familienprogramm);
„Enthält Werbung“: **Nein**, solange `PARTNERLINKS_AKTIV` aus ist (F6); **Merkposten (17.12.2026, Frage des Auftraggebers):** Google
zählt nicht nur Werbenetzwerke, sondern auch eigene Banner und gesponserte Inhalte im Feed als Werbung (Play-Hilfe
„Prepare your app for review“, Abschnitt Ads). Sobald verkaufte Platzierungen (hervorgehobene Events, Partner-Orte,
gesponserte Magazin-Beiträge, Banner) oder Partner-Links live gehen: vorher die Erklärung in der Play Console unter
„App-Inhalte → Anzeigen“ auf **Ja** stellen (dann Label „Enthält Werbung“), Apple „App-Datenschutz“ prüfen (Daten für
Werbung?) und die Datenschutzerklärung anpassen; Nachrichten-App: Nein; Finanz-, Gesundheits-,
Behörden-App: Nein.

---

## 10. Hinweise für die Prüfer (Englisch, beide Stores)

> dies.das.düsseldorf is a daily guide to events and places in Düsseldorf, Germany. The app is in German only.
>
> The app shows our website diesdas.events in a native shell and adds these native features:
> 1. Push notifications via Firebase Cloud Messaging: weekly weekend tips on Thursdays (no account needed) and a
>    reminder the evening before a saved event (account needed). Settings: tab "Profil" → section "Über dies.das" →
>    "Mitteilungen".
> 2. Universal Links / Android App Links: links to diesdas.events event pages open in the app.
> 3. Native share sheet: share button on every event page.
> 4. External links (tickets, venues, maps) open in Safari or Chrome, never inside the app.
> 5. Offline screen with a retry button when there is no connection.
> 6. A short onboarding tour on first launch (can be restarted: tab "Profil" → "Über dies.das" → "Rundgang durch die
>    App").
>
> Test account (has saved events): tab "Profil" → "Anmelden", then sign in with the e-mail and password below. The
> account can be deleted in the app: tab "Profil" → "Konto und Sicherheit" → "Konto löschen".
>
> No in-app purchases, no ads, no tracking. Location is only used on the device to sort places on the guide map, after
> the system permission prompt.

Zugangsdaten trägt der Auftraggeber in die Formulare ein (Apple „App Review Information“, Google „App-Zugriff“), nicht
hier. Das Konto muss sich ohne Einmal-Code anmelden lassen und wiederverwendbar sein (Plan Schritt 6).

---

## 11. Weitere Angaben

- **Exportkontrolle (Apple):** `ITSAppUsesNonExemptEncryption` = `NO` steht schon in der `Info.plist` (nur HTTPS), es
  kommt keine Frage mehr.
- **Inhalte Dritter (Apple, F9):** Vorschlag „ja, die Rechte liegen vor“ – wie auf der Website (eigene Texte,
  Bildnachweise, Veranstalterbilder nur nach den Regeln der Website). Abgleich mit der Antwort des Anwalts.
- **Anmelden mit Apple (Richtlinie 4.8):** nicht nötig, die App bietet keine Anmeldung über Google, Facebook o. Ä. an.
- **Konto löschen in der App (Richtlinie 5.1.1 v):** vorhanden (Profil → „Konto und Sicherheit“ → „Konto löschen“).
- **Richtlinie 4.2 (Mindestfunktion):** Risiko bleibt (Plan §10); die Prüfer-Hinweise nennen deshalb die nativen Teile.

---

## 12. Nachtrag Ausflüge (nach Version 1)

**Merkposten (Auftraggeber 17.12.2026):** Für Version 1 ist der Satz zu Ausflügen gestrichen, weil die Ausflugsideen noch
nicht live sind (`/guides/ausfluege` 404, auf `/guides` „In Arbeit“). Sobald der Orte-Guide sie live hat:

1. **Texte wieder ergänzen.** Werbetext (Apple, jederzeit änderbar): „… Dazu Guides und Ideen für Orte und Ausflüge in und
   um Düsseldorf.“ Beschreibung (Apple nur mit einer neuen Version, Google jederzeit): Einleitung wie im Werbetext,
   Überschrift „GUIDES UND AUSFLUGSIDEEN“ und Punkt „• Ideen für Orte und Ausflüge in und um Düsseldorf“. Stichwort
   „tipps“ wieder durch „ausflug“ ersetzen.
2. **Weiteres Store-Bild** mit einem Ausflugstipp (Apple und Google), Überschrift z. B. „Raus aus der Stadt / Ideen für
   Ausflüge rund um Düsseldorf“; dafür ein Ausflug mit eigenem oder freigegebenem Bild.
3. Apple: Beschreibung und Bild mit dem nächsten App-Update einreichen („Neu in dieser Version“: Ausflugsideen).
