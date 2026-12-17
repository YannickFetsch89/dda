# Rechtliche Prüfung der App „dies.das.düsseldorf“

**Stand: 17. Dezember 2026**  
**Gegenstand:** iOS- und Android-App für diesdas.events, einschließlich Push-Mitteilungen, Datenschutz, Store-Einreichung und Nutzung fremder Inhalte.

Grundlage: das vorgelegte Dokument „Für den Anwalt: App dies.das.düsseldorf (iPhone und Android)“, Stand 16.12.2026, Fragen F1–F9. Die folgenden Einschätzungen beruhen auf den recherchierten deutschen und europäischen Rechtsvorschriften, der Rechtsprechung sowie den Vorgaben von Apple, Google und Firebase. Es handelt sich nicht um anwaltliche Rechtsberatung oder eine verbindliche Freigabe.

## 1. Zusammenfassung und Gesamtbewertung

Die App ist nach dem geschilderten Konzept grundsätzlich datenschutzrechtlich gut aufgestellt. Insbesondere der Verzicht auf Analytics, Werbetracking und Crash-Tracking, die getrennte Aktivierung der Push-Mitteilungen und die vorgesehenen Löschfristen sind positiv.

**Ich sehe kein grundsätzliches rechtliches Hindernis für die Veröffentlichung der App.** Allerdings würde ich eine Einreichung erst nach Klärung einiger konkreter Punkte empfehlen.

| Frage | Einschätzung | Handlungsbedarf |
|---|---|---|
| F1 – Event-Erinnerungen | 🟡 Mit Einschränkungen zulässig | Sensible Daten und Push-Inhalte |
| F2 – Wochenend-Tipps | 🟢 Grundsätzlich zulässig | Einwilligungstext präzisieren |
| F3 – Firebase / Google | 🟢 Grundsätzlich zulässig | AV-Vertragsbedingungen und SDK-Konfiguration prüfen |
| F4 – Datenschutz / Store-Angaben | 🟡 Ergänzungsbedarf | Datenflüsse vollständig erfassen |
| F5 – Impressum / Nutzungsbedingungen | 🟢 Grundsätzlich ausreichend | Zugang ohne Konto sicherstellen |
| F6 – Partnerlinks | 🟢 Grundsätzlich zulässig | Bei Aktivierung neu bewerten |
| F7 – Kein Cookie-Banner | 🟡 Bedingt zulässig | Auch Firebase und Karten berücksichtigen |
| F8 – Karten | 🔴 Besonderer Prüfbedarf | Externe Datenübermittlung und Einwilligung |
| F9 – Inhalte Dritter | 🟡 Rechteabhängig | Lizenznachweise sicherstellen |

Die Ampelbewertungen gelten auf Grundlage der beschriebenen Technik. Die tatsächliche Implementierung, die bestehende Datenschutzerklärung, die vollständigen Entwürfe der Anlagen A und B und die jeweiligen Lizenzvereinbarungen liegen mir nicht vor. Eine uneingeschränkte Freigabe dieser Dokumente ist daher nicht möglich.

Zu unterscheiden sind außerdem zwei eigenständige Ebenen: **gesetzliche Zulässigkeit** einerseits und **Einhaltung der privaten Store-Richtlinien** von Apple beziehungsweise Google andererseits. Eine rechtlich zulässige App kann trotzdem bei der Store-Prüfung abgelehnt werden.

---

# 2. Beantwortung der einzelnen Rechtsfragen

## F1 – Erinnerungen an gemerkte Events

**Einschätzung: Zulässig unter bestimmten Voraussetzungen.**

### a) Vertragserfüllung oder Einwilligung?

Meines Erachtens kann die Erinnerung an selbst gemerkte Events grundsätzlich auf **Art. 6 Abs. 1 lit. b DSGVO (Vertragserfüllung)** gestützt werden.

Dafür sprechen folgende Umstände:

- Der Nutzer entscheidet selbst, welches Event er sich merkt.
- Er aktiviert die Erinnerungsfunktion ausdrücklich.
- Der Zeitpunkt der Erinnerung steht fest.
- Es findet keine werbliche Auswahl zusätzlicher Veranstaltungen statt.
- Die Verarbeitung der Push-Kennung ist für die Bereitstellung dieser konkreten Funktion erforderlich.

Auch ein kostenlos angebotener Dienst kann Gegenstand eines Vertrags sein.

Nach den [Leitlinien 2/2019 des Europäischen Datenschutzausschusses](https://datenschutz.hessen.de/sites/datenschutz.hessen.de/files/2022-11/guidelines_2_2019.pdf) muss die Verarbeitung allerdings objektiv für die konkret vereinbarte Leistung notwendig sein. Allein die Erwähnung einer Datenverarbeitung in den Nutzungsbedingungen reicht nicht.

Ich würde die Erinnerungsfunktion deshalb ausdrücklich als optionale Leistung der App definieren, die der Nutzer durch Aktivierung anfordert.

Eine Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO wäre ebenfalls eine mögliche Gestaltung. Ich halte sie bei gewöhnlichen, ausdrücklich angeforderten Event-Erinnerungen jedoch nicht zwingend für erforderlich.

### b) Reichen der Schalter und die Erlaubnis des Handys?

**Ja, für gewöhnliche Event-Erinnerungen grundsätzlich schon.**

Der Schalter sollte standardmäßig ausgeschaltet sein und hinreichend deutlich machen, welche Leistung aktiviert wird.

Mein Vorschlag:

> **Erinnerungen an gemerkte Events**
>
> Erhalte am Vorabend eine Push-Mitteilung zu Veranstaltungen auf deiner Merkliste. Du kannst Erinnerungen jederzeit wieder ausschalten.
>
> Informationen zur Verarbeitung deiner Daten findest du in unserer Datenschutzerklärung.

Wichtig ist die Unterscheidung zwischen:

- der Aktivierung der gewünschten Leistung in der App und
- der technischen Zugriffsberechtigung des Betriebssystems.

Die Systemberechtigung allein ersetzt keine datenschutzrechtlich erforderliche Einwilligung.

### c) Erinnerungen an sensible Events

Hier besteht ein deutlich höheres rechtliches Risiko.

Art. 9 DSGVO schützt unter anderem personenbezogene Daten, aus denen sich gesundheitliche Informationen, religiöse Überzeugungen, politische Meinungen oder die sexuelle Orientierung ergeben können.

Auch Daten, die solche Informationen nur mittelbar offenbaren, können nach der Rechtsprechung des EuGH in den Anwendungsbereich dieser Vorschrift fallen (insbesondere Urteil vom 1. August 2022, [C-184/20](https://juris.curia.europa.eu/juris/document/document_print.jsf?docid=263721&doclang=EN)).

Beispiele:

- Veranstaltung einer HIV-Selbsthilfegruppe
- Treffen einer religiösen Gemeinschaft
- Veranstaltung einer politischen Partei
- Treffen einer LGBTQ+-Selbsthilfegruppe

Nicht jede Vormerkung einer solchen Veranstaltung erlaubt automatisch einen belastbaren Rückschluss auf persönliche Merkmale. Bei bestimmten Veranstaltungen ist dieser Rückschluss jedoch durchaus naheliegend.

**Die aktuell vorgesehene neutrale Erinnerung ist deshalb ausdrücklich zu begrüßen.**

| Riskante Variante | Empfohlene Variante |
|---|---|
| Morgen: HIV-Selbsthilfegruppe | Morgen: ein gemerktes Event |
| 19 Uhr · Düsseldorf | Öffne deine Merkliste. |
| Mögliche Offenlegung sensibler Daten | Datensparsame Benachrichtigung |

Die neutrale Formulierung schützt nicht nur vor einer Offenlegung auf dem Sperrbildschirm, sondern reduziert auch die Daten, die zur Zustellung an Google und gegebenenfalls Apple übermittelt werden.

Apple verlangt in Ziffer 4.5.4 seiner [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/#apple-sites-and-services), dass sensible persönliche oder vertrauliche Informationen nicht über Push-Mitteilungen versendet werden sollen.

**Allerdings gibt es einen weitergehenden Punkt, den das vorgelegte Dokument bislang nicht ausreichend beantwortet:** Bereits die serverseitige Speicherung sensibler Events in einer einem Nutzerkonto zugeordneten Merkliste kann Art. 9 DSGVO unterfallen.

Art. 6 Abs. 1 lit. b DSGVO allein reicht hierfür nicht.

Soweit solche besonderen Daten tatsächlich verarbeitet werden, wäre regelmäßig eine zusätzliche Ausnahme nach Art. 9 Abs. 2 DSGVO erforderlich, insbesondere eine ausdrückliche Einwilligung nach lit. a.

Daher empfehle ich:

1. Die bestehende Merkliste auch auf der Website auf diese Problematik prüfen.
2. Sensible Veranstaltungen ausschließlich mit neutralem Push-Inhalt versehen.
3. Auch im unsichtbaren technischen Nachrichteninhalt keine sensiblen Titel oder identifizierenden Event-Links an Firebase übermitteln.
4. Eine ausdrückliche Einwilligung für die Speicherung und Verarbeitung sensibler Vormerkungen prüfen beziehungsweise solche Daten gar nicht erst kontobezogen verarbeiten.
5. Die Stichworterkennung regelmäßig überprüfen, da sie nicht sämtliche sensiblen Veranstaltungen zuverlässig erfassen dürfte.

Die datenschutzrechtlich sicherste Alternative wäre, **sämtliche Event-Erinnerungen standardmäßig neutral zu formulieren** und detaillierte Informationen erst nach Öffnen der App anzuzeigen. Das ist bei gewöhnlichen Events allerdings keine zwingende gesetzliche Voraussetzung.

**Ergebnis F1:** Gewöhnliche Event-Erinnerungen sind auf Grundlage der beschriebenen Gestaltung vertretbar. Bei sensiblen Veranstaltungen sollte das aktuelle neutrale Push-Konzept beibehalten und die Rechtmäßigkeit der zugrunde liegenden Merkliste zusätzlich geklärt werden.

---

## F2 – Wochenend-Tipps

**Einschätzung: Mit gesonderter Einwilligung zulässig.**

### a) Redaktioneller Dienst oder Werbung?

Die Argumentation, dass die Wochenend-Tipps einen redaktionellen Dienst darstellen, ist nachvollziehbar.

Wenn ausschließlich unabhängig ausgewählte Empfehlungen versandt werden, spricht einiges dafür, sie als redaktionelles Angebot einzuordnen.

Allerdings kann bereits die Förderung der eigenen Plattform, ihrer Bekanntheit und ihrer Nutzung einen werblichen Charakter begründen. Es ist nicht erforderlich, dass Veranstalter für einzelne Empfehlungen bezahlen.

[§ 7 UWG](https://www.gesetze-im-internet.de/uwg_2004/__7.html) regelt den Schutz vor unerwünschten Werbenachrichten. Für Werbung per elektronischer Post verlangt die Vorschrift grundsätzlich eine vorherige ausdrückliche Einwilligung.

Der EuGH und der BGH legen den Begriff elektronischer Werbenachrichten weit aus, wie die Entscheidungen zur Inbox-Werbung zeigen:

- EuGH, Urteil vom 25.11.2021, [C-102/20](https://curia.europa.eu/site/upload/docs/application/pdf/2021-11/cp210210de.pdf)
- BGH, Urteil vom 13.01.2022, [I ZR 25/19](https://juris.bundesgerichtshof.de/cgi-bin/rechtsprechung/document.py?Art=en&Blank=1.pdf&Gericht=bgh&anz=2&nr=129902&pos=0&sid=33004512cdb801013abe4f7b26fea3dc)

Diese Entscheidungen betreffen nicht unmittelbar App-Push-Mitteilungen. Aus ihnen ergibt sich jedoch ein erhebliches Argument dafür, aufdringliche digitale Werbenachrichten unabhängig von ihrer konkreten technischen Übermittlungsform einem strengen Einwilligungserfordernis zu unterwerfen.

Ich würde die Wochenend-Tipps daher vorsorglich wie ein Newsletter-Abonnement behandeln.

### b) Ist eine Einwilligung ohne Nutzerkonto möglich?

**Ja, eindeutig.**

Eine wirksame Einwilligung setzt weder ein Nutzerkonto noch die Erhebung einer E-Mail-Adresse oder des Namens voraus.

Erforderlich ist vielmehr insbesondere, dass die Einwilligung freiwillig, informiert, zweckbezogen und nachweisbar erfolgt sowie widerrufen werden kann.

Dass die Einwilligung mittels Push-Kennung, Textfassung und Zeitpunkt dokumentiert wird, halte ich grundsätzlich für geeignet.

Ein Double-Opt-in-Verfahren per E-Mail ist dafür nicht erforderlich. Ein solches Verfahren wäre hier mangels E-Mail-Adresse auch nicht sinnvoll.

Apple verlangt für werbliche Push-Mitteilungen ebenfalls eine ausdrückliche Aktivierung über einen Einwilligungstext innerhalb der App und eine dort vorhandene Möglichkeit zur Abmeldung. Euer Konzept entspricht dieser Anforderung grundsätzlich (Ziffer 4.5.4 der [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)).

### c) Bewertung des vorgelegten Einwilligungstextes

Der vorhandene Text ist bereits gut formuliert. Er beschreibt:

- den Absender,
- den Inhalt,
- die Häufigkeit,
- den technischen Dienstleister,
- die Speicherung der Gerätekennung,
- die Möglichkeit, die Mitteilungen wieder abzuschalten.

Ich würde ihn geringfügig präzisieren:

> **Empfohlener Einwilligungstext**
>
> Ich möchte einmal pro Woche, in der Regel donnerstags, von dies.das eine Push-Mitteilung mit redaktionell ausgewählten Event-Tipps für das Wochenende in Düsseldorf erhalten.
>
> Hierfür willige ich ein, dass dies.das eine Kennung meiner App-Installation verarbeitet und die Mitteilungen über Firebase Cloud Messaging von Google zustellt.
>
> Die Einwilligung ist freiwillig. Ich kann sie jederzeit unter „Mitteilungen“ in der App mit Wirkung für die Zukunft widerrufen. Weitere Informationen finde ich in der Datenschutzerklärung.

Der Schalter ist freiwillig und standardmäßig deaktiviert.

Ich würde zusätzlich protokollieren:

- Einwilligungsdatum und Uhrzeit
- Fassung des angezeigten Textes
- Zuordnung zur Installation
- Zeitpunkt eines etwaigen Widerrufs

Einwilligungsnachweise können, soweit erforderlich und verhältnismäßig, getrennt von den operativen Push-Daten für eine begrenzte Zeit aufbewahrt werden. Eine unbegrenzte Speicherung des vollständigen Push-Tokens zu diesem Zweck wäre nicht angemessen.

### d) Was ändert sich bei bezahlten Partner-Tipps?

Hier würde ich die Anforderungen verschärfen.

Wenn später bezahlte Empfehlungen, Rabattaktionen oder gesponserte Veranstaltungen in den Wochenend-Tipps erscheinen, handelt es sich regelmäßig zumindest auch um kommerzielle Kommunikation.

Dann sind insbesondere [§ 5a Abs. 4 UWG](https://www.gesetze-im-internet.de/uwg_2004/__5a.html), [§ 6 DDG](https://www.gesetze-im-internet.de/ddg/__6.html) und gegebenenfalls § 22 MStV zu beachten. Werbung muss als solche erkennbar sein (vgl. [Informationen der Medienanstalt Hessen](https://www.medienanstalt-hessen.de/aufsicht/telemedien-digitale-dienste-internetaufsicht/werbung/)).

**Ich würde nicht ohne Weiteres davon ausgehen, dass eine Einwilligung in rein redaktionelle Tipps auch bezahlte Werbeinhalte umfasst.**

Bei Einführung solcher Inhalte bestehen aus meiner Sicht zwei sinnvolle Möglichkeiten:

- Erneute Einwilligung in Wochenend-Tipps, die gelegentlich gekennzeichnete Partnerangebote enthalten.
- Ein zusätzlicher, gesonderter Schalter für Partnerangebote.

Eine entsprechende Formulierung könnte lauten:

> Ich möchte einmal pro Woche Event-Tipps für das Wochenende in Düsseldorf erhalten. Die Tipps können auch eindeutig als Werbung gekennzeichnete Empfehlungen von Partnern enthalten.

Enthält bereits die Push-Nachricht eine bezahlte Empfehlung, sollte ihr werblicher Charakter grundsätzlich schon dort erkennbar sein. Eine Kennzeichnung erst nach mehreren Klicks wäre riskant.

**Ergebnis F2:** Der geplante Mechanismus ist grundsätzlich geeignet. Die Wochenend-Tipps dürfen auch ohne Nutzerkonto angeboten werden. Redaktionelle Tipps und spätere kommerzielle Erweiterungen sollten beim Einwilligungsumfang klar unterschieden werden.

---

## F3 – Firebase / Google als Auftragsverarbeiter

**Einschätzung: Kein individuell ausgehandelter AV-Vertrag erforderlich.**

### a) Genügen die Firebase-Datenverarbeitungsbedingungen?

**Ja, sofern diese wirksam in das Vertragsverhältnis einbezogen wurden.**

Art. 28 Abs. 3 und 9 DSGVO verlangt eine verbindliche Vereinbarung zur Auftragsverarbeitung. Diese kann auch elektronisch abgeschlossen werden. Ein individuell unterzeichneter Vertrag ist nicht vorgeschrieben.

Google führt Firebase Cloud Messaging ausdrücklich als Dienst auf, für den die Firebase Data Processing and Security Terms gelten. Für die darunter fallenden personenbezogenen Kundendaten übernimmt Google grundsätzlich die Rolle eines Auftragsverarbeiters.

Ich empfehle, folgende Dokumente in der Datenschutzdokumentation abzulegen:

- [Firebase Terms of Service](https://firebase.google.com/terms)
- [Firebase Data Processing and Security Terms](https://firebase.google.com/terms/data-processing-terms)
- die geltenden Informationen zu Unterauftragsverarbeitern,
- einen Nachweis über die wirksame Einbeziehung der Vertragsbedingungen,
- Angaben zur tatsächlich zuständigen Google-Vertragsgesellschaft.

Die bloße Existenz eines öffentlich abrufbaren AV-Vertrags wäre noch kein ausreichender Nachweis, wenn dieser nicht für das konkrete Firebase-Projekt gilt.

### b) Datenübermittlung in die USA

Der [Angemessenheitsbeschluss der Europäischen Kommission zum EU-US Data Privacy Framework vom 10. Juli 2023](https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj) ermöglicht grundsätzlich Datenübermittlungen an entsprechend zertifizierte US-Unternehmen.

Google LLC verfügt nach dem [offiziellen Register](https://www.dataprivacyframework.gov/participant/5780) aktuell über eine aktive Zertifizierung, die auch Daten außerhalb des Beschäftigungskontextes umfasst.

Damit können entsprechend erfasste Übermittlungen auf Art. 45 DSGVO gestützt werden.

Das Framework ist allerdings weiterhin Gegenstand gerichtlicher Überprüfung. Gegen das Urteil des Gerichts der Europäischen Union vom 3. September 2025 in der Rechtssache T-553/23 ist ein Rechtsmittel unter dem Aktenzeichen [C-703/25 P](https://infocuria.curia.europa.eu/tabs/redirect/juris/liste.jsf?language=en&num=C-703%2F25) anhängig.

Ich sehe darin gegenwärtig keinen Grund, Firebase nicht einzusetzen. Die Entwicklung sollte aber beobachtet werden. Für andere oder nicht vom Framework erfasste Drittlandübermittlungen sind geeignete Garantien zu prüfen, etwa die in den Firebase-Bedingungen vorgesehenen Standardvertragsklauseln.

### c) Apple als zusätzlicher Zustelldienst

Bei iPhones sollte die Datenschutzerklärung nicht allein Firebase erwähnen.

Die tatsächliche Zustellung erfolgt unter Einbindung des Apple Push Notification Service (APNs). Firebase ordnet dabei die Apple-Push-Kennung der Firebase-Registrierung zu (vgl. [Firebase-Dokumentation zu iOS-Datenschutzangaben](https://firebase.google.com/docs/ios/app-store-data-collection)).

Der Zustellweg ist:

- dies.das-Server → Firebase Cloud Messaging (Google) → Android-Gerät
- dies.das-Server → Firebase Cloud Messaging (Google) → Apple APNs → iPhone

Die datenschutzrechtliche Rolle von Apple sollte anhand der einschlägigen Vertragsbedingungen beurteilt und nicht ohne Prüfung pauschal als Auftragsverarbeitung bezeichnet werden.

### d) Zwei wichtige technische Punkte

**Erstens: Firebase darf nicht ungewollt vor Aktivierung der Push-Funktion Daten erheben.**

Nach der technischen Dokumentation von Firebase ist die automatische Initialisierung des Messaging-Dienstes grundsätzlich aktiviert. Dadurch können bereits beim Start der App Registrierungskennungen entstehen und Daten an Firebase übertragen werden.

Für die rechtlich risikoärmste Umsetzung empfehle ich deshalb:

- Firebase Messaging Auto-Init unter iOS und Android standardmäßig deaktivieren.
- Registrierung erst nach Aktivierung mindestens einer Push-Funktion und erteilter Systemberechtigung starten.
- Bei vollständiger Deaktivierung aller Push-Funktionen die Registrierung und gegebenenfalls die Firebase-Installations-ID löschen.
- Automatische Neuregistrierungen nach dem Löschen verhindern.

Quellen: [Android FirebaseMessaging](https://firebase.google.com/docs/reference/android/com/google/firebase/messaging/FirebaseMessaging), [iOS FIRMessaging](https://firebase.google.com/docs/reference/ios/firebasemessaging/api/reference/Classes/FIRMessaging.html).

**Zweitens: Die Löschung auf dem eigenen Server ist nicht gleichbedeutend mit der Löschung bei Firebase.**

Firebase gibt an, Installationskennungen grundsätzlich bis zu einer entsprechenden Löschanforderung zu speichern. Die Entfernung aus Produktiv- und Sicherungssystemen kann danach bis zu 180 Tage dauern (vgl. [Privacy and Security in Firebase](https://firebase.google.com/support/privacy/), [Manage Firebase installations](https://firebase.google.com/docs/projects/manage-installations)).

Die im Dokument genannten 90 Tage sind daher zunächst nur als eigene Löschfrist zu verstehen. Die automatische Löschung in der eigenen Datenbank sollte nicht als vollständige Löschung bei sämtlichen Empfängern dargestellt werden.

Bei Installationen, die nie wieder geöffnet werden, muss außerdem technisch geklärt werden, wie weit eine serverseitige Löschung bei Firebase tatsächlich möglich ist.

Auch die Laufzeit noch nicht zugestellter Nachrichten sollte begrenzt werden. Firebase kann Nachrichten andernfalls standardmäßig bis zu vier Wochen vorhalten. Bei Veranstaltungserinnerungen und Wochenend-Tipps wäre eine wesentlich kürzere Gültigkeitsdauer sinnvoll (vgl. [FCM – Set the lifespan of a message](https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-lifespan)).

### e) Ist Google ausschließlich Auftragsverarbeiter?

Diese Aussage wäre mir zu pauschal.

Google unterscheidet zwischen Kundendaten und sogenannten Firebase Service Data, zu denen technische Betriebs- und Nutzungsinformationen gehören können. Für solche Dienstdaten beschreibt Google auch eigene Verarbeitungszwecke (vgl. [Privacy and Security in Firebase](https://firebase.google.com/support/privacy/), Abschnitt „Firebase Service Data“).

Das sollte in der Datenschutzprüfung und gegebenenfalls in den Store-Angaben berücksichtigt werden.

**Ergebnis F3:** Die standardisierten Firebase-Datenverarbeitungsbedingungen sind grundsätzlich ausreichend. Ein individueller AV-Vertrag ist nicht notwendig. Die tatsächliche SDK-Konfiguration, Löschung und Verarbeitung technischer Dienstdaten sollten jedoch vor der Veröffentlichung überprüft werden.

---

## F4 – Datenschutzerklärung und Store-Angaben

**Einschätzung: Ergänzungen erforderlich.**

### a) Datenschutzerklärung

Der beschriebene Aufbau der Anlage A erscheint grundsätzlich richtig.

Art. 13 DSGVO verlangt insbesondere transparente Angaben zum Verantwortlichen, den Verarbeitungszwecken, Rechtsgrundlagen, Empfängern, Drittlandübermittlungen, Speicherdauern und Betroffenenrechten.

Ich würde folgende Punkte ausdrücklich aufnehmen beziehungsweise kontrollieren:

| Verarbeitung | Mögliche Rechtsgrundlage |
|---|---|
| Kontoführung und notwendige Kontodaten | Art. 6 Abs. 1 lit. b DSGVO |
| Gewünschte, gewöhnliche Event-Erinnerungen | Art. 6 Abs. 1 lit. b DSGVO |
| Wochenend-Tipps | Art. 6 Abs. 1 lit. a DSGVO |
| Freiwillig angegebene Interessen | Art. 6 Abs. 1 lit. a DSGVO |
| Sensible personenbezogene Vormerkungen | Zusätzlich Ausnahme nach Art. 9 Abs. 2 DSGVO erforderlich |
| Sicherheitsrelevante Server-Logs | Regelmäßig Art. 6 Abs. 1 lit. f DSGVO |
| Google-Maps-Einbettungen | Vorsorglich Art. 6 Abs. 1 lit. a DSGVO |
| Unbedingt notwendige lokale Speicherung | § 25 Abs. 2 TDDDG; bei Personenbezug zusätzlich DSGVO |

Außerdem sollten beschrieben werden:

- Push-Token und Firebase-Installations-ID,
- technische Geräte- und App-Informationen,
- die Nachrichteninhalte, soweit diese an Zustelldienste übertragen werden,
- die Zuordnung zum Nutzerkonto,
- Apple APNs,
- getrennte Speicherdauern auf eigenen Servern und bei Dienstleistern,
- Einwilligungsnachweise,
- Widerrufsmöglichkeiten,
- Kartenanbieter und damit verbundene externe Datenübermittlungen.

Es ist nicht erforderlich, sämtliche bereits in der Website-Datenschutzerklärung enthaltenen Informationen zu wiederholen. Eine gemeinsame Datenschutzerklärung mit klarer Geltung für Website und App ist zulässig und häufig sogar übersichtlicher.

### b) Vorschlag für den Abschnitt über Push-Mitteilungen

Auf Basis der beschriebenen Technik würde ich folgenden Text als Ausgangspunkt verwenden. Er setzt voraus, dass die empfohlenen technischen Maßnahmen tatsächlich umgesetzt werden.

> ### Push-Mitteilungen in unserer App
>
> Wenn Sie unsere App auf einem iOS- oder Android-Gerät nutzen, können Sie freiwillig Push-Mitteilungen aktivieren. Die App kann auch ohne Aktivierung dieser Mitteilungen genutzt werden.
>
> Wir bieten zwei voneinander unabhängige Benachrichtigungsfunktionen an:
>
> **Erinnerungen an gemerkte Veranstaltungen**
>
> Wenn Sie über ein Nutzerkonto verfügen und die Erinnerungsfunktion aktivieren, erhalten Sie Benachrichtigungen zu Veranstaltungen, die Sie auf Ihrer Merkliste gespeichert haben. Die Verarbeitung erfolgt zur Bereitstellung der von Ihnen ausdrücklich angeforderten Funktion gemäß Art. 6 Abs. 1 lit. b DSGVO.
>
> Bei Veranstaltungen, die möglicherweise Rückschlüsse auf besonders geschützte persönliche Merkmale zulassen, verwenden wir neutrale Benachrichtigungstexte.
>
> **Wochenend-Tipps**
>
> Mit Ihrer freiwilligen Einwilligung erhalten Sie in der Regel donnerstags eine Push-Mitteilung mit redaktionell ausgewählten Veranstaltungstipps für das Wochenende in Düsseldorf. Die Rechtsgrundlage hierfür ist Art. 6 Abs. 1 lit. a DSGVO.
>
> **Verarbeitete Daten und technische Zustellung**
>
> Zur Bereitstellung der Benachrichtigungen verarbeiten wir insbesondere eine Kennung Ihrer App-Installation, die für die Zustellung erforderliche Push-Kennung, das Betriebssystem, Ihre Benachrichtigungseinstellungen, technische Registrierungs- und Versandzeitpunkte sowie gegebenenfalls die Zuordnung zu Ihrem Nutzerkonto.
>
> Für die Zustellung nutzen wir Firebase Cloud Messaging von Google. Bei iOS-Geräten erfolgt die Zustellung zusätzlich über den Apple Push Notification Service. Zur technischen Bereitstellung können Daten auch außerhalb der Europäischen Union verarbeitet werden.
>
> Soweit personenbezogene Daten an nach dem EU-US Data Privacy Framework zertifizierte Unternehmen in den USA übermittelt werden, stützen wir diese Übermittlung auf den Angemessenheitsbeschluss der Europäischen Kommission gemäß Art. 45 DSGVO.
>
> **Speicherdauer und Deaktivierung**
>
> Wir speichern die für den Versand erforderlichen Daten, solange mindestens eine Benachrichtigungsfunktion aktiviert ist. Die operativen Versanddaten werden bei vollständiger Deaktivierung der Benachrichtigungsfunktionen, bei Löschung des zugeordneten Nutzerkontos, bei ungültig gewordenen Registrierungen oder spätestens nach 90 Tagen ohne Nutzung der App aus unserer Versanddatenbank entfernt.
>
> Für die Verarbeitung und Löschung durch die technischen Zustelldienste gelten deren jeweilige Speicher- und Löschverfahren. Nachweise erteilter und widerrufener Einwilligungen können im erforderlichen Umfang zur Erfüllung datenschutzrechtlicher Nachweispflichten länger gespeichert werden.
>
> Sie können die einzelnen Benachrichtigungsfunktionen jederzeit unter „Mitteilungen“ in der App deaktivieren und Ihre Einwilligung mit Wirkung für die Zukunft widerrufen. Außerdem können Sie die Berechtigung zum Anzeigen von Push-Mitteilungen in den Einstellungen Ihres Geräts entziehen. Die Rechtmäßigkeit der bis zum Widerruf erfolgten Verarbeitung bleibt unberührt.

Der endgültige Text muss noch um die konkret verifizierten Anbieterangaben, Speicherfristen und Datenschutzlinks ergänzt und mit dem Abschnitt zu besonderen Kategorien personenbezogener Daten abgestimmt werden.

### c) Apple „App-Datenschutz“ und Google „Datensicherheit“

Ein wichtiger Grundsatz: Die Tatsache, dass eure App technisch eine WebView ist, entbindet euch nicht von der Pflicht, die darüber erhobenen Daten anzugeben.

Sowohl Apple als auch Google unterscheiden zwischen einem Browser für das frei zugängliche Internet und einer App, die über eine WebView eigene, kontrollierte Inhalte bereitstellt. Eure App fällt nach der Beschreibung in die zweite Kategorie (vgl. [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/) und [Google Play Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469)).

Folgende Zuordnung würde ich als Ausgangspunkt für die Store-Formulare verwenden:

| Daten | Apple App Privacy | Google Data Safety |
|---|---|---|
| Name | Name | Name |
| E-Mail-Adresse | Email Address | Email address |
| Geburtsdatum | Other Data Types | Other personal info |
| Nutzer-ID | User ID | User IDs |
| Push-Token / Firebase-ID | Device ID | Device or other IDs |
| Hochgeladene Bilder | Photos or Videos | Photos |
| Angaben zu gemeldeten Events | Other User Content | Other user-generated content |
| Kontobezogene Merkliste | Product Interaction bzw. Other User Content | App interactions bzw. Other user-generated content |
| Interessen | Je nach Inhalt Other Data Types / Sensitive Info | Other personal info bzw. passende weitere Kategorie |
| Technische Betriebsdaten | Je nach Zweck Diagnostics / Other Data Types | Je nach Zweck App info and performance / sonstige Kategorie |
| Nutzungs- und Registrierungszeitpunkte | Product Interaction bzw. Other Usage Data | App interactions |
| Ausschließlich lokal gespeicherter Standort | Keine Erhebung | Keine Erhebung |

Die konkrete Zuordnung zu den einzelnen Kategorien hängt teilweise von der tatsächlichen Erhebung und Nutzung ab; insbesondere bei Interessen und Merkliste sind die Inhalte entscheidend.

Bei Apple dürften einige dieser Daten als **mit dem Nutzer verknüpft** anzugeben sein, insbesondere bei Nutzung eines Kontos oder einer zuordenbaren Installationskennung.

„Nicht mit dem Nutzer verknüpft“ bedeutet nicht lediglich, dass kein Klarname gespeichert wird.

Die Firebase-Dokumentation bestätigt außerdem, dass abhängig von Plattform und Konfiguration weitere technische Informationen wie Geräte-, Betriebssystem-, App-Versions- oder Sprachinformationen verarbeitet werden können ([Firebase iOS](https://firebase.google.com/docs/ios/app-store-data-collection), [Firebase Android](https://firebase.google.com/docs/android/play-data-disclosure)).

Für die Verwendungszwecke würde ich insbesondere folgende Kategorien prüfen:

- App-Funktionalität
- Kontoverwaltung
- gegebenenfalls Personalisierung
- Entwicklerkommunikation
- Sicherheit und Betrugsprävention
- Marketing, soweit Wochenend-Tipps tatsächlich auch als Eigenwerbung genutzt werden

Eine Einwilligung in die Verarbeitung bedeutet nicht, dass die Daten von der Angabe in den Store-Formularen ausgenommen wären.

### d) Müssen die IP-Adressen in den Server-Logs angegeben werden?

**Bei Apple: grundsätzlich ja, wenn die IP-Adressen über die Verarbeitung der unmittelbaren Anfrage hinaus gespeichert werden.**

Apple weist ausdrücklich darauf hin, dass gespeicherte IP-Adressen entsprechend ihrem Verwendungszweck einzuordnen sind (siehe [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/), „Additional guidance“).

Bei Logs für technische Sicherheit und Fehleranalyse käme beispielsweise die Kategorie „Diagnostics“ in Betracht. Wenn IP-Adressen dagegen zur Identifizierung oder Standortableitung genutzt werden, wäre eine andere Zuordnung erforderlich.

**Bei Google:** Die Übermittlung und Speicherung muss ebenfalls in die Prüfung der Datenerhebung einbezogen werden. Google hat allerdings kein allgemeines separates Feld für jede gespeicherte IP-Adresse; die einschlägige Kategorie richtet sich nach der Verwendung. Wird etwa ein Standort aus der IP-Adresse abgeleitet, ist die Standortkategorie zu berücksichtigen ([Google Play Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469)).

Eine Speicherung über mehrere Stunden oder Tage ist nicht allein deshalb von den Angaben ausgenommen, weil sie als kurzfristige Speicherung bezeichnet wird. Sie ist insbesondere nicht mit einer ausschließlich flüchtigen Echtzeitverarbeitung gleichzusetzen.

Datenschutzrechtlich ist die Speicherung von IP-Adressen zu Sicherheitszwecken grundsätzlich auf Basis berechtigter Interessen vertretbar, wenn die Speicherung erforderlich und zeitlich begrenzt ist. Hierfür spricht auch das EuGH-Urteil vom 19.10.2016, C-582/14 – Breyer ([Pressemitteilung des EuGH](https://curia.europa.eu/site/upload/docs/application/pdf/2016-10/cp160112de.pdf)).

### e) Darf Google Play „Keine Weitergabe an Dritte“ angegeben werden?

**Bedingt.**

Die Übermittlung an einen reinen Auftragsverarbeiter kann nach den [Google-Play-Regeln](https://support.google.com/googleplay/android-developer/answer/10787469) von der Kategorie der Datenweitergabe ausgenommen sein.

Das betrifft grundsätzlich den Hoster und Firebase, soweit sie Daten tatsächlich ausschließlich weisungsgebunden für euch verarbeiten.

Bei eigenständigen Verarbeitungszwecken des Empfängers kann die Ausnahme dagegen nicht ohne Weiteres in Anspruch genommen werden.

Besonderes Augenmerk würde ich auf die Kartenanbieter legen, denn diese sind möglicherweise keine Auftragsverarbeiter von dies.das.

Die Angaben

- „Kein Tracking“,
- „Keine Weitergabe an Dritte“ und
- „Keine Daten erhoben“

sind drei unterschiedliche Aussagen.

Eine App kann personenbezogene Daten erheben und an Dienstleister übermitteln, ohne Tracking im Sinne von Apple durchzuführen.

### f) Kontolöschung

Die geplante Löschung sowohl innerhalb der App als auch über eine öffentlich erreichbare Website entspricht grundsätzlich den Store-Vorgaben.

Apple verlangt bei Apps mit Kontoerstellung die Möglichkeit zur Kontolöschung innerhalb der App. Google verlangt einen entsprechenden Weg innerhalb und außerhalb der App (vgl. Ziffer 5.1.1 der [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) und [Google Play – Account Deletion Requirements](https://support.google.com/googleplay/android-developer/answer/13327111)).

Die Löschung sollte insbesondere umfassen:

- Konto und Profil,
- kontobezogene Merkliste,
- gespeicherte Interessen,
- zugeordnete Push-Registrierungen,
- sonstige zuordenbare Daten, soweit keine begründete weitere Aufbewahrung erforderlich ist.

Bei vom Nutzer eingereichten Veranstaltungen oder Bildern kann eine getrennte Bewertung notwendig sein, sofern diese redaktionell veröffentlicht wurden und eine weitere Rechtsgrundlage oder Nutzungsvereinbarung besteht.

**Ergebnis F4:** Die Datenschutzerklärung und die vorgesehenen Store-Angaben gehen in die richtige Richtung. Eine abschließende Bestätigung ist erst nach Einsicht in die vollständigen Unterlagen und die tatsächlichen Datenflüsse möglich. Insbesondere IP-Adressen, Firebase-Zusatzdaten, sensible Vormerkungen und Kartenanbieter müssen berücksichtigt werden.

---

## F5 – Impressum und Nutzungsbedingungen

**Einschätzung: Geplante Lösung grundsätzlich ausreichend.**

### a) Impressum in der App

Nach [§ 5 DDG](https://www.gesetze-im-internet.de/ddg/__5.html) müssen die Anbieterinformationen leicht erkennbar, unmittelbar erreichbar und ständig verfügbar sein.

Bei journalistisch-redaktionell gestalteten Angeboten kann nach [§ 18 Abs. 2 MStV](https://www.gesetze-bayern.de/Content/Document/MStV-18) zusätzlich die Benennung eines Verantwortlichen erforderlich sein. Das sollte bei einem regelmäßig redaktionell gepflegten Veranstaltungsmagazin geprüft werden.

Der von euch vorgesehene Weg über das Profil ist grundsätzlich ausreichend, wenn er auch ohne Anmeldung funktioniert:

- Profil → Über dies.das → Impressum
- Profil → Über dies.das → Datenschutz
- Profil → Über dies.das → Nutzungsbedingungen

Noch besser wäre es, wenn die drei Links direkt sichtbar im Profilbereich stehen, ohne erst eine weitere Unterseite aufrufen zu müssen.

Eine gesetzlich festgelegte maximale Anzahl von Klicks gibt es nicht. Maßgeblich ist die tatsächliche leichte Erreichbarkeit.

Wichtig:

- Keine Anmeldung für den Zugriff auf das Impressum voraussetzen.
- Eindeutige Bezeichnung „Impressum“ verwenden.
- Datenschutzerklärung bereits vor einwilligungsbedürftigen Verarbeitungen erreichbar machen.
- Eine öffentlich zugängliche Datenschutz-URL in beiden Stores hinterlegen.

### b) Standard-EULA von Apple oder eigene EULA?

Meine Empfehlung lautet: **Apple-Standard-EULA beibehalten und die bestehenden Nutzungsbedingungen für dies.das separat verwenden.**

Apple stellt eine eigene Standardlizenzvereinbarung für die App bereit, sofern keine benutzerdefinierte EULA hinterlegt wird (vgl. [Apple – Provide a custom license agreement](https://developer.apple.com/help/app-store-connect/manage-app-information/provide-a-custom-license-agreement)).

Die beiden Dokumente haben unterschiedliche Aufgaben:

| Apple-EULA | dies.das-Nutzungsbedingungen |
|---|---|
| Nutzung der heruntergeladenen Software | Nutzung des eigentlichen Online-Dienstes |
| Lizenzbedingungen der App | Nutzerkonto und Merkliste |
| Verhältnis zur Apple-Plattform | Event-Meldungen und eingereichte Inhalte |
| App-spezifische Lizenzfragen | Regeln für Inhalte und Nutzerverhalten |

Eine eigene Apple-EULA ist für die beschriebene App nicht zwingend erforderlich.

Die bestehenden Nutzungsbedingungen sollten aber für Website und App gelten und bei der Registrierung wirksam einbezogen werden. Eine bloße Verlinkung im Profil reicht für ihre vertragliche Einbeziehung nicht zwingend aus ([§ 305 Abs. 2 BGB](https://www.gesetze-im-internet.de/bgb/__305.html)).

Soweit personenbezogene Daten nicht ausschließlich für die Erbringung des Dienstes oder gesetzliche Pflichten verarbeitet werden und die weiteren Voraussetzungen vorliegen, können außerdem die verbraucherschützenden Regelungen über digitale Produkte gemäß [§§ 327 ff. BGB](https://www.gesetze-im-internet.de/bgb/__327.html) relevant werden – auch bei kostenloser Bereitstellung.

**Ergebnis F5:** Die bestehende Struktur kann beibehalten werden. Apple-Standard-EULA und eigene Dienst-Nutzungsbedingungen sollten nebeneinander bestehen.

---

## F6 – Partnerlinks

**Einschätzung: Kein automatisches Tracking allein durch Partnerlinks.**

### a) Öffnung im externen Browser

Das beschriebene Konzept halte ich grundsätzlich für datenschutzfreundlich.

Wenn ein Nutzer bewusst einen Link zu einem Veranstalter, Ticketanbieter oder Partner anklickt und die Zielseite im externen Browser öffnet, ist dies anders zu bewerten als die automatische Einbettung fremder Skripte und Inhalte in der App.

Wichtig ist insbesondere, dass:

- keine personenbezogenen Nutzerkennungen übermittelt werden,
- keine App-Installations-ID angehängt wird,
- keine Werbe-ID weitergegeben wird,
- keine zusätzlichen Tracking-Pixel geladen werden,
- ein kommerzieller Link als solcher erkennbar ist.

Je nach technischer Umsetzung sollte geprüft werden, ob ein Referrer übertragen wird, der beispielsweise private oder kontobezogene Informationen enthalten könnte.

### b) Liegt Tracking im Sinne von Apple vor?

**Nicht zwangsläufig.**

Apple versteht unter Tracking insbesondere die Verknüpfung von Nutzer- oder Gerätedaten aus der App mit unternehmensfremden Daten für zielgerichtete Werbung oder Werbeerfolgsmessung sowie die Weitergabe an Datenhändler (vgl. [Apple App Privacy Details – Tracking](https://developer.apple.com/app-store/app-privacy-details/)).

Ein allgemeiner Affiliate-Code, der lediglich dies.das als vermittelnde Plattform kennzeichnet und bei allen Nutzern identisch ist, begründet für sich genommen noch nicht zwingend ein solches Tracking.

| Beispiel | Apple-Tracking |
|---|---|
| Einfacher Link zur Veranstalter-Website | In der Regel nein |
| Allgemeiner Affiliate-Code für dies.das | Nicht automatisch |
| Individuelle Nutzer-ID im Partnerlink | Je nach Verwendung möglicherweise ja |
| Personenbezogene Click-ID für appübergreifende Werbeerfolgsmessung | Regelmäßig erhöhtes Tracking-Risiko |
| Weitergabe der Firebase-ID an Werbepartner | Je nach Zweck regelmäßig ja |

Eine App-Tracking-Transparency-Abfrage ist allein wegen einfacher externer Partnerlinks daher grundsätzlich nicht erforderlich.

### c) Kennzeichnung

Wenn dies.das für eine Verlinkung eine Vergütung oder Provision erhält, sollte der kommerzielle Charakter vor dem Anklicken deutlich werden.

Beispielsweise:

- „Anzeige“
- „Werbung“
- „Werbung – Partnerlink“

Der Begriff „Partnerlink“ allein kann je nach Darstellung für Verbraucher zu wenig eindeutig sein.

### d) Store-Angabe „Enthält Werbung“

Solange die Partnerlinks deaktiviert sind und tatsächlich keine Anzeigen oder vergleichbaren Werbeformate erscheinen, ist die Angabe „Nein“ grundsätzlich vertretbar.

Bei späterer Aktivierung ist zu unterscheiden: Google zählt ausdrücklich auch Native Ads zu Werbeanzeigen, behandelt bloße bezahlte Produktplatzierungen jedoch nicht stets als Werbung im Sinne dieses Store-Feldes (vgl. [Google Play – Prepare your app for review](https://support.google.com/googleplay/android-developer/answer/9859455)).

Entscheidend ist daher das tatsächliche Format und nicht allein die Tatsache einer Vergütung.

**Ergebnis F6:** Die geplante Gestaltung ist grundsätzlich unproblematisch. Eine spätere Aktivierung von Partnerlinks sollte Anlass für eine erneute Prüfung der Werbekennzeichnung, Datenflüsse und Store-Angaben sein.

---

## F7 – Kein Cookie-Banner in der App

**Einschätzung: Zulässig, wenn sämtliche nicht notwendigen Zugriffe ausgeschlossen sind.**

### a) Maßgebliche Rechtslage

Nicht die DSGVO allein, sondern insbesondere **[§ 25 TDDDG](https://www.gesetze-im-internet.de/ttdsg/__25.html)** ist für diese Frage entscheidend.

Die Vorschrift betrifft nicht nur Cookies, sondern grundsätzlich auch andere Arten der Speicherung von Informationen auf Endgeräten und den Zugriff darauf. Dazu können Local Storage, App-Speicher und Installationskennungen gehören.

Eine Einwilligung ist insbesondere dann entbehrlich, wenn die Speicherung oder der Zugriff unbedingt notwendig ist, um eine vom Nutzer ausdrücklich gewünschte Funktion bereitzustellen.

Die Datenschutzkonferenz weist ausdrücklich darauf hin, dass diese Anforderungen auch außerhalb klassischer Websites bei mobilen Endgeräten relevant sind (vgl. [Orientierungshilfe Digitale Dienste](https://www.datenschutzkonferenz-online.de/media/oh/OH_Digitale_Dienste.pdf)).

### b) Bewertung eurer Speichertechniken

| Speichertechnik | Zweck | Einwilligung regelmäßig erforderlich? |
|---|---|---|
| `ddd_sitzung` | Anmeldung und Sitzung | Nein |
| `ddd_konto` | Kontofunktion und gewünschte Anmeldung | Nein, soweit erforderlich |
| Lokale Merkliste | Speichern ausdrücklich gemerkter Events | Nein |
| Design-Einstellung | Speichern der vom Nutzer gewählten Darstellung | In der Regel nein |
| Gesehene Hinweise | Unterdrückung wiederholter Hinweise | Abhängig vom konkreten Zweck |
| Push-Token | Ausdrücklich aktivierte Push-Funktion | In der Regel nein, soweit unbedingt dafür erforderlich |
| Firebase-ID beim Erststart ohne aktivierten Push-Dienst | Registrierung | Gesondert zu prüfen |
| Google-Analytics-Cookies | Reichweitenmessung | Regelmäßig ja |
| Nicht notwendige Kennungen externer Kartenanbieter | Drittanbieterfunktion | Regelmäßig ja |

Bei den technischen Cookies für Anmeldung und Konto sollte insbesondere die Laufzeit verhältnismäßig sein.

Wird etwa eine dauerhafte Wiederanmeldung angeboten, stärkt ein ausdrücklicher Nutzerwunsch zur Speicherung der Anmeldung die rechtliche Argumentation.

Ein Eintrag, der lediglich festhält, dass ein kurzer Funktionsrundgang bereits abgeschlossen wurde, kann plausibel als funktional erforderlich eingeordnet werden. Wird derselbe Eintrag jedoch zusätzlich für Analysen oder Nutzerprofile eingesetzt, ändert sich die Bewertung.

### c) Ist ein Cookie-Banner gesetzlich vorgeschrieben?

**Nein. Ein Cookie-Banner ist als solches nicht vorgeschrieben.**

Das Gesetz verlangt dort, wo es notwendig ist, eine vorherige wirksame Einwilligung. Mit welcher Benutzeroberfläche diese eingeholt wird, ist grundsätzlich offen.

Wenn eure App ausschließlich notwendige Speichertechniken verwendet, ist kein allgemeines Banner erforderlich.

Auch eine gesonderte Einwilligung direkt bei einer optionalen Funktion kann ausreichend sein. Beispielsweise beim erstmaligen Aktivieren einer externen Karte.

Der Verzicht auf Google Analytics ist deshalb eine gute Grundlage, aber für sich allein noch kein Beweis, dass die gesamte App einwilligungsfrei betrieben werden kann.

Vor allem folgende Bereiche sind zusätzlich zu prüfen:

- Firebase-Initialisierung,
- externe Karten,
- gegebenenfalls eingebundene externe Veranstalterbilder,
- weitere Drittanbieter-Ressourcen wie Schriftarten oder Skripte,
- sämtliche über die WebView geladenen Seiten und Unterseiten.

**Ergebnis F7:** Ich würde ausdrücklich dazu raten, das Konzept ohne generelles Cookie-Banner beizubehalten. Voraussetzung ist allerdings, dass der konkrete App-Build tatsächlich frei von nicht notwendigen, nicht eingewilligten Gerätezugriffen ist. Optionale Drittanbieterfunktionen können jeweils separat freigegeben werden.

---

## F8 – Karten: Google Maps und OpenStreetMap

**Einschätzung: Vor Veröffentlichung unbedingt technisch und rechtlich klären.**

Dies ist neben der Verarbeitung sensibler Vormerkungen aus meiner Sicht der wichtigste offene Datenschutzpunkt.

### a) Google Maps

Dass Google Analytics deaktiviert ist, hat für eine Google-Maps-Einbettung keine unmittelbare Bedeutung. Es handelt sich um unterschiedliche Dienste.

Schon beim automatischen Laden einer extern eingebetteten Karte können insbesondere folgende Daten an Google gelangen:

- IP-Adresse
- Geräte- und Browserinformationen
- die aufgerufene Karte beziehungsweise der angezeigte Ort
- gegebenenfalls die aufgerufene Seite
- gegebenenfalls vorhandene Kennungen und weitere Informationen

Dabei gelten zwei rechtliche Ebenen:

1. § 25 TDDDG für das Speichern oder Auslesen von Informationen auf dem Endgerät.
2. Die DSGVO für die Verarbeitung personenbezogener Daten.

Nach den Grundsätzen des EuGH-Urteils Fashion ID vom 29.07.2019, C-40/17, kann ein Websitebetreiber für die durch eine Drittanbietereinbettung ausgelöste Datenerhebung und Übermittlung auch selbst beziehungsweise gemeinsam mit dem Drittanbieter verantwortlich sein. Die Entscheidung betraf einen Facebook-Button, ihre Grundsätze sind aber auch für andere externe Einbettungen relevant (vgl. [Pressemitteilung des EuGH](https://curia.europa.eu/site/upload/docs/application/pdf/2019-07/cp190099en.pdf)).

Ich würde daher eine automatisch ladende Google-Maps-Einbettung ohne vorherige Prüfung und gegebenenfalls Einwilligung nicht freigeben.

### b) Empfohlene Lösung: Zwei-Klick-Verfahren

Die Karten werden zunächst nicht geladen. Der Nutzer sieht lediglich die Adresse und eine Schaltfläche, über die er die externe Karte bewusst aktiviert.

> **Google Maps anzeigen**
>
> Beim Laden der Karte werden Daten, insbesondere deine IP-Adresse, an Google übertragen. Dabei kann eine Verarbeitung in den USA erfolgen.
>
> **[Schaltfläche: Karte laden]**
>
> Weitere Informationen in der Datenschutzerklärung.

Die Karte beziehungsweise das externe Skript darf erst nach der Zustimmung geladen werden. Ein bloßer Hinweis über einer bereits geladenen Karte reicht nicht.

Bei vorhandener dauerhafter Auswahl muss deren Widerruf möglich sein.

Eine noch datensparsamere Lösung wäre es, auf Ortsseiten nur die Adresse anzuzeigen und Google Maps optional als externe Anwendung oder Browserseite zu öffnen.

### c) OpenStreetMap

OpenStreetMap ist nicht automatisch datenschutzrechtlich unbedenklich, nur weil die Kartendaten offen lizenziert sind.

Entscheidend ist, von welchem Server die Kartenkacheln bezogen werden.

Die OpenStreetMap Foundation erklärt für ihre eigenen Kartendienste ausdrücklich, dass sie eigenständige Verantwortliche ist und nicht als Auftragsverarbeiter tätig wird. Die Kachelauslieferung kann zudem über das Content Delivery Network von Fastly erfolgen (vgl. [Services and tile users privacy FAQ](https://osmfoundation.org/wiki/Services_and_tile_users_privacy_FAQ)).

| Umsetzung | Rechtliche Einschätzung |
|---|---|
| Eigene gehostete Kartenkacheln | Datenschutzrechtlich besonders günstig |
| Europäischer Kartenanbieter mit geeignetem AV-Vertrag | Gut vertretbar |
| Direktabruf bei OpenStreetMap Foundation | Datenübermittlung an eigenständigen Anbieter prüfen |
| Automatisches Google-Maps-Iframe | Erhöhter Einwilligungs- und Prüfbedarf |
| Externer Kartenlink nach bewusstem Klick | In der Regel deutlich einfacher |

Bei der Nutzung der öffentlichen OpenStreetMap-Kachelserver sind außerdem deren Nutzungsbedingungen zu beachten, insbesondere die korrekte Quellenangabe und die technischen Vorgaben für die Kachelabfragen (vgl. [Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)).

Sofern die OSM-Einbindung tatsächlich nur die für eine ausdrücklich gewünschte Kartenfunktion notwendigen Daten übermittelt und keine weitergehenden Gerätezugriffe beinhaltet, kann eine Verarbeitung auf Grundlage berechtigter Interessen im Einzelfall vertretbar sein. Das setzt aber eine dokumentierte Prüfung voraus.

### d) Bleibt der Standort wirklich auf dem Gerät?

Dieser Punkt sollte technisch besonders sorgfältig geprüft werden.

Selbst wenn die eigentlichen GPS-Koordinaten nicht direkt an dies.das oder einen Drittanbieter übermittelt werden, können anhand der abgerufenen Kartenkacheln Rückschlüsse auf den angezeigten geografischen Bereich gezogen werden.

Sobald die App die Karte auf dem aktuellen Nutzerstandort zentriert und dafür externe Kacheln abruft, kann dem Kacheldienst unter Umständen zumindest der ungefähre Standort bekannt werden – ohne dass die GPS-Koordinaten ausdrücklich übertragen werden.

Die Aussage

> „Der Standort bleibt auf dem Gerät.“

ist deshalb nur dann uneingeschränkt richtig, wenn die tatsächlichen Datenflüsse dies bestätigen.

Die Standortberechtigung des Handys allein legitimiert zudem nicht automatisch eine externe Datenübermittlung.

### e) Müssen die Karten in der Datenschutzerklärung und den Store-Angaben stehen?

**In der Datenschutzerklärung: ja.**

Dabei genügt grundsätzlich ein gemeinsamer Abschnitt, sofern er ausdrücklich auch für die App gilt und deren konkrete Kartendienste vollständig beschreibt.

**In den Store-Angaben: abhängig von den tatsächlichen Datenflüssen, grundsätzlich aber in die Prüfung einzubeziehen.**

Wenn externe Kartenanbieter Nutzerdaten erheben, speichern oder für eigene Zwecke verwenden, darf diese Verarbeitung nicht einfach ausgeblendet werden. Dass dieselben Karten auch auf der Website erscheinen, ändert daran nichts.

**Ergebnis F8:** Vor Store-Einreichung sollte zwingend geklärt werden, ob Google Maps automatisch geladen wird, von welchem Anbieter die OSM-Kacheln bezogen werden und welche Daten die Standortfunktion tatsächlich übermittelt.

Für den ersten Release wäre es rechtlich besonders einfach, Google Maps zunächst durch externe Kartenlinks zu ersetzen und die Guide-Karte datensparsam zu betreiben.

---

## F9 – Inhalte Dritter und Erklärung gegenüber Apple

**Einschätzung: Ja, sofern die Nutzungsrechte tatsächlich vorliegen.**

### a) Rechtliche Ausgangslage

Apple verlangt in den App Review Guidelines unter Ziffer 5.2, dass verwendete Inhalte selbst erstellt oder rechtmäßig lizenziert sind. Bei der Nutzung von Drittanbieterdiensten kann Apple Nachweise verlangen (vgl. [App Review Guidelines – Intellectual Property](https://developer.apple.com/app-store/review/guidelines/)).

Die Frage ist also nicht allein, ob die App fremde Inhalte anzeigt, sondern ob dies.das zur konkreten Verwendung dieser Inhalte berechtigt ist.

Nach deutschem Urheberrecht sind insbesondere [§ 19a](https://www.gesetze-im-internet.de/urhg/__19a.html), [§ 31](https://www.gesetze-im-internet.de/urhg/__31.html) und [§ 72 UrhG](https://www.gesetze-im-internet.de/urhg/__72.html) relevant. Das Veröffentlichen fremder Bilder setzt grundsätzlich eine entsprechende Berechtigung voraus, und die Reichweite eines Nutzungsrechts bestimmt sich nach der jeweiligen Lizenzvereinbarung.

### b) Eventinformationen und Eventtexte

Reine Tatsachen wie:

- Veranstaltungsdatum,
- Uhrzeit,
- Adresse,
- Eintrittspreis,
- Veranstaltungsname

sind als solche grundsätzlich nicht urheberrechtlich geschützt.

Eigene redaktionelle Beschreibungen auf Grundlage solcher Informationen sind daher regelmäßig zulässig.

Anders kann es bei übernommenen individuellen Beschreibungstexten, Fotografien, Grafiken, Plakaten sowie bei der systematischen Übernahme fremder Datenbanken aussehen.

### c) Veranstalterbilder

**Ein Bildnachweis ersetzt keine Nutzungserlaubnis.**

Die Namensnennung des Fotografen und die Berechtigung zur Verwendung des Fotos sind zwei voneinander unabhängige Fragen.

| Herkunft eines Bildes | Verwendung grundsätzlich möglich? |
|---|---|
| Selbst aufgenommen und alle weiteren Rechte geklärt | Ja |
| Vom Veranstalter ausdrücklich für dies.das freigegeben | Ja, im Umfang der Freigabe |
| Pressebild mit passender Nutzungslizenz | Ja, unter deren Bedingungen |
| Bild von der Veranstalter-Website kopiert | Nicht automatisch |
| Bild aus Instagram übernommen | Nicht automatisch |
| Bild mit bloßer Quellenangabe | Nein, sofern keine Nutzungsberechtigung besteht |
| Bild mit geeigneter offener Lizenz | Ja, unter Beachtung der Lizenzbedingungen |

Die Anerkennung der Urheberschaft gemäß [§ 13 UrhG](https://www.gesetze-im-internet.de/urhg/__13.html) ist ebenfalls zu beachten. Bei Bildern erkennbarer Personen können daneben Persönlichkeits- und Datenschutzrechte beziehungsweise [§§ 22 f. KUG](https://www.gesetze-im-internet.de/kunsturhg/__22.html) relevant sein.

### d) Erstrecken sich bestehende Website-Rechte auf die App?

Das ist die entscheidende zusätzliche Frage.

Wenn Veranstalter Bilder allgemein für die redaktionelle Veröffentlichung auf den digitalen Angeboten von dies.das zur Verfügung gestellt haben, lässt sich eine Nutzung in der App gut vertreten.

Ist die Erlaubnis dagegen ausdrücklich auf eine bestimmte Website, ein bestimmtes Medium oder eine einzelne Veröffentlichung beschränkt, kann die App-Nutzung außerhalb der ursprünglichen Lizenz liegen.

Dass eure App technisch dieselbe Website in einer WebView darstellt, ist ein Argument dafür, dass keine völlig neue Verwertung beabsichtigt ist. Es ersetzt aber nicht die Auslegung der jeweils bestehenden Nutzungsrechte.

### e) Empfehlung für „Event melden“

Bei neuen Einreichungen würde ich eine ausdrückliche Rechteerklärung vorsehen, sofern eine solche nicht bereits existiert:

> **Vorschlag für eine Rechteerklärung bei Event-Einreichungen**
>
> Ich bestätige, dass ich berechtigt bin, die eingereichten Texte, Bilder und sonstigen Inhalte zur Veröffentlichung auf dies.das zur Verfügung zu stellen.
>
> Ich räume dies.das das einfache, unentgeltliche Recht ein, die eingereichten Inhalte zur redaktionellen Berichterstattung und Bewerbung der jeweiligen Veranstaltung auf der Website diesdas.events und in den dazugehörigen mobilen Apps zu vervielfältigen, öffentlich zugänglich zu machen und für die Darstellung technisch erforderlich anzupassen.
>
> Rechte Dritter, insbesondere Urheberrechte und Persönlichkeitsrechte abgebildeter Personen, dürfen der vorgesehenen Nutzung nicht entgegenstehen.

Für Veröffentlichungen in sozialen Medien, Newslettern, bezahlten Anzeigen oder weiteren Kanälen sollten zusätzliche Nutzungsrechte benannt werden, sofern diese Verwendungen tatsächlich beabsichtigt sind.

### f) Antwort gegenüber Apple

Ihr dürft angeben, dass Drittinhalte enthalten sind und die entsprechenden Rechte vorliegen, **wenn ihr dies nach einer Prüfung tatsächlich bestätigen könnt**.

Die pauschale Aussage, dass ihr euch an eigene redaktionelle Regeln haltet, ist dafür allein nicht ausreichend.

Ich würde für den Fall einer Rückfrage von Apple bereithalten:

- eure Richtlinien zur Bildverwendung,
- Lizenz- beziehungsweise Freigabenachweise,
- das Event-Einreichungsformular,
- die entsprechenden Nutzungsbedingungen,
- Nachweise für verwendete Karten und sonstige Drittanbieterdienste.

**Ergebnis F9:** Die Angabe „Ja, die erforderlichen Rechte liegen vor“ ist grundsätzlich möglich. Ich würde sie jedoch unter den Vorbehalt einer dokumentierten Prüfung stellen, dass bestehende Lizenzen auch die App-Nutzung umfassen.

---

# 3. Weitere rechtliche und Store-relevante Gesichtspunkte

Bei Durchsicht des Dokuments sind mir vier zusätzliche Aspekte aufgefallen, die über F1–F9 hinausgehen.

## 3.1 Altersgrenze von 16 Jahren

Die Grenze von 16 Jahren ist datenschutzrechtlich nachvollziehbar.

Art. 8 DSGVO sieht in Deutschland für einwilligungsbasierte Datenverarbeitungen bei direkt an Kinder gerichteten Diensten der Informationsgesellschaft grundsätzlich diese Altersgrenze vor.

Allerdings sind drei unterschiedliche Dinge zu unterscheiden:

- die datenschutzrechtliche Einwilligungsfähigkeit,
- die zivilrechtliche Geschäftsfähigkeit,
- die Altersfreigabe in den App-Stores.

Personen im Alter von 16 und 17 Jahren sind weiterhin beschränkt geschäftsfähig. Soweit ein Vertrag nicht lediglich rechtlich vorteilhaft ist, können [§ 107](https://www.gesetze-im-internet.de/bgb/__107.html) und [§ 108 BGB](https://www.gesetze-im-internet.de/bgb/__108.html) relevant werden.

Auch Nutzer ohne Konto können nach eurem Konzept in die Wochenend-Tipps einwilligen. Es sollte daher berücksichtigt werden, wie die Altersvoraussetzung bei dieser Funktion umgesetzt wird, soweit Art. 8 DSGVO greift. Eine Store-Altersfreigabe allein ist kein verlässlicher Altersnachweis.

Apple bietet mittlerweile eine eigene Altersfreigabestufe 16+ an. Die Einstufung erfolgt unter Berücksichtigung des Fragebogens und kann bei einer höheren Mindestalteranforderung entsprechend angepasst werden (vgl. [Apple – Updated age ratings in App Store Connect](https://developer.apple.com/news/?id=ks775ehf)).

Ich würde keine unverhältnismäßig aufwendige Altersverifikation für einen allgemeinen Veranstaltungskalender einführen. Die Altersgestaltung sollte aber konsistent sein.

Auch würde ich prüfen, ob wirklich das vollständige Geburtsdatum gespeichert werden muss oder ob eine weniger detaillierte Altersangabe für den konkreten Zweck genügt.

## 3.2 Apple-Risiko wegen der WebView

Unabhängig von der Rechtslage besteht ein gewisses Risiko bei der Apple-App-Prüfung.

Ziffer 4.2 der [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) verlangt einen eigenständigen Nutzwert, der über eine bloß verpackte Website hinausgeht.

Eure nativen Funktionen verbessern die Ausgangslage bereits:

- Erinnerungen an gemerkte Events
- regelmäßige Wochenend-Tipps
- App-Links
- natives Teilen
- Offline-Fehlerbehandlung
- Einführung beim ersten Start

Ich würde insbesondere die Erinnerungsfunktion an die Merkliste als eigenständigen Mehrwert in den Review Notes hervorheben.

Eine Garantie für die Zulassung durch Apple lässt sich daraus allerdings nicht ableiten.

## 3.3 Privacy Manifest für iOS

Für bestimmte eingebundene SDKs und den Zugriff auf bestimmte Betriebssystem-APIs verlangt Apple Privacy Manifests und gegebenenfalls SDK-Signaturen.

Vor Einreichung sollte deshalb geprüft werden:

- ob die verwendeten Firebase- und Capacitor-Bibliotheken aktuelle Privacy Manifests enthalten,
- ob die App ein eigenes `PrivacyInfo.xcprivacy` benötigt,
- ob die Angaben mit den Store-Datenschutzinformationen übereinstimmen.

Apple stellt hierfür unter anderem den zusammengefassten Privacy Report in Xcode zur Verfügung.

Quellen: [Third-party SDK requirements](https://developer.apple.com/support/third-party-SDK-requirements/), [Privacy manifest files](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files).

## 3.4 Datenschutzdokumentation

Die wiederkehrende Verarbeitung von Nutzerkonten, Merklisten, Push-Kennungen und möglicherweise sensiblen personenbezogenen Daten sollte in einem Verzeichnis der Verarbeitungstätigkeiten dokumentiert werden.

Zusätzlich empfehle ich:

- dokumentierte Interessenabwägungen für Sicherheits-Logs und gegebenenfalls externe Karten,
- Prüfung der Verarbeitung besonderer Kategorien personenbezogener Daten,
- Prüfung, ob eine Datenschutz-Folgenabschätzung nach Art. 35 DSGVO erforderlich ist,
- Dokumentation der technischen und organisatorischen Maßnahmen,
- ein abgestimmtes Löschkonzept.

Eine Datenschutz-Folgenabschätzung ist nicht allein wegen der Verwendung von Firebase oder Push-Mitteilungen zwingend erforderlich. Bei einer umfangreichen Verarbeitung sensibler, kontobezogener Interessen oder Vormerkungen kann sich die Bewertung jedoch ändern.

---

# 4. Konkrete Checkliste vor Store-Einreichung

## Priorität 1 – Vor Veröffentlichung klären

- [ ] Rechtsgrundlage für kontobezogene sensible Events auf der Merkliste prüfen.
- [ ] Neutrale Push-Inhalte bei sensiblen Events auch im technischen Nachrichteninhalt sicherstellen.
- [ ] Google-Maps-Einbettung und erforderliche Einwilligung prüfen oder durch externe Links ersetzen.
- [ ] OSM-Kachelanbieter und tatsächliche Standortübermittlung prüfen.
- [ ] Firebase-Auto-Initialisierung vor Aktivierung der Push-Funktion überprüfen.
- [ ] Geltung der Firebase-Auftragsverarbeitungsbedingungen dokumentieren.
- [ ] Datenschutzerklärung vervollständigen und veröffentlichen.
- [ ] Store-Datenschutzangaben mit den tatsächlichen Datenflüssen abgleichen.
- [ ] Verwendete Eventbilder auf ausreichende Nutzungsrechte für die App prüfen.

## Priorität 2 – Empfohlene Verbesserungen

- [ ] Wochenend-Tipp-Einwilligung präzisieren und Widerruf dokumentieren.
- [ ] Löschung der Firebase-Registrierung und Installations-ID überprüfen.
- [ ] Kurze Gültigkeitsdauer für nicht zugestellte Push-Nachrichten festlegen.
- [ ] Impressum und Datenschutz ohne Konto erreichbar machen.
- [ ] Kontolöschung in der App und über die Website testen.
- [ ] Altersgrenze und Erhebung des Geburtsdatums überprüfen.
- [ ] Apple Privacy Manifest und Xcode Privacy Report prüfen.
- [ ] Native Funktionen in den App Review Notes herausstellen.

## Bei späterer Einführung von Partnerangeboten

- [ ] Einwilligung für kommerzielle Push-Inhalte anpassen bzw. neu einholen.
- [ ] Werbekennzeichnung bezahlter Inhalte sicherstellen.
- [ ] Affiliate-Links auf individuelle Tracking-Parameter prüfen.
- [ ] Store-Angaben zur Werbung und Datenweitergabe erneut bewerten.

---

# 5. Wesentliche Rechtsquellen

## Gesetze und behördliche Leitlinien

- [Datenschutz-Grundverordnung (DSGVO)](https://eur-lex.europa.eu/eli/reg/2016/679/oj?locale=de)
- [§ 25 TDDDG – Schutz der Privatsphäre bei Endeinrichtungen](https://www.gesetze-im-internet.de/ttdsg/__25.html)
- [§ 7 UWG – Unzumutbare Belästigungen](https://www.gesetze-im-internet.de/uwg_2004/__7.html)
- [§ 5a UWG – Irreführung durch Unterlassen](https://www.gesetze-im-internet.de/uwg_2004/__5a.html)
- [§ 5 DDG – Allgemeine Informationspflichten](https://www.gesetze-im-internet.de/ddg/__5.html)
- [§ 6 DDG – Kommerzielle Kommunikation](https://www.gesetze-im-internet.de/ddg/__6.html)
- [§ 18 MStV – Informationspflichten und Auskunftsrechte](https://www.gesetze-bayern.de/Content/Document/MStV-18)
- [Urheberrechtsgesetz](https://www.gesetze-im-internet.de/urhg/)
- [Datenschutzkonferenz – Orientierungshilfe Digitale Dienste](https://www.datenschutzkonferenz-online.de/media/oh/OH_Digitale_Dienste.pdf)
- [Europäischer Datenschutzausschuss – Leitlinien 2/2019 zur Vertragserfüllung](https://datenschutz.hessen.de/sites/datenschutz.hessen.de/files/2022-11/guidelines_2_2019.pdf)
- [Europäischer Datenschutzausschuss – Leitlinien 2/2023 zum technischen Anwendungsbereich der ePrivacy-Richtlinie](https://www.edpb.europa.eu/documents/guideline/guidelines-22023-on-technical-scope-of-art-53-of-eprivacy-directive_en)
- [EU-US Data Privacy Framework – Angemessenheitsbeschluss](https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj)
- [EU-US Data Privacy Framework – Registereintrag Google LLC](https://www.dataprivacyframework.gov/participant/5780)

## Maßgebliche Rechtsprechung

| Entscheidung | Relevanz |
|---|---|
| [EuGH, C-582/14 – Breyer](https://curia.europa.eu/site/upload/docs/application/pdf/2016-10/cp160112de.pdf) | IP-Adressen und Server-Logs |
| [EuGH, C-40/17 – Fashion ID](https://curia.europa.eu/site/upload/docs/application/pdf/2019-07/cp190099en.pdf) | Verantwortlichkeit bei Drittanbietereinbettungen |
| [EuGH, C-102/20 – Inbox-Werbung](https://curia.europa.eu/site/upload/docs/application/pdf/2021-11/cp210210de.pdf) | Einwilligung in elektronische Werbenachrichten |
| [BGH, I ZR 25/19 – Inbox-Werbung II](https://juris.bundesgerichtshof.de/cgi-bin/rechtsprechung/document.py?Art=en&Blank=1.pdf&Gericht=bgh&anz=2&nr=129902&pos=0&sid=33004512cdb801013abe4f7b26fea3dc) | Anforderungen an die Werbeeinwilligung |
| [EuGH, C-184/20](https://juris.curia.europa.eu/juris/document/document_print.jsf?docid=263721&doclang=EN) | Mittelbare Offenlegung sensibler personenbezogener Daten |
| EuG, T-553/23 – Latombe; [Rechtsmittel C-703/25 P](https://infocuria.curia.europa.eu/tabs/redirect/juris/liste.jsf?language=en&num=C-703%2F25) | EU-US Data Privacy Framework |

## Offizielle Store- und Firebase-Dokumentationen

- [Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)
- [Apple App Privacy Details](https://developer.apple.com/app-store/app-privacy-details/)
- [Google Play Data Safety](https://support.google.com/googleplay/android-developer/answer/10787469)
- [Firebase – Privacy and Security](https://firebase.google.com/support/privacy/)
- [Firebase – Data Processing and Security Terms](https://firebase.google.com/terms/data-processing-terms)
- [Firebase – Datenschutzangaben für iOS](https://firebase.google.com/docs/ios/app-store-data-collection)
- [Firebase – Datenschutzangaben für Android](https://firebase.google.com/docs/android/play-data-disclosure)
- [OpenStreetMap – Datenschutzinformationen zu Kartendiensten](https://osmfoundation.org/wiki/Services_and_tile_users_privacy_FAQ)
- [OpenStreetMap – Tile Usage Policy](https://operations.osmfoundation.org/policies/tiles/)

---

# 6. Abschließendes Fazit

**Ich würde das bestehende App-Konzept grundsätzlich befürworten und nicht nochmals grundlegend umgestalten.**

Insbesondere würde ich:

- auf ein allgemeines Cookie-Banner verzichten, sofern die genannten Voraussetzungen erfüllt werden,
- das Push-Konzept mit zwei unabhängig aktivierbaren Funktionen beibehalten,
- Firebase weiterhin verwenden,
- die neutralen Erinnerungen für sensible Veranstaltungen beibehalten,
- die Apple-Standard-EULA verwenden,
- externe Partnerlinks in der vorgesehenen Form ermöglichen.

Die drei wichtigsten Punkte, bei denen ich vor Veröffentlichung noch Handlungsbedarf sehe, sind:

1. **Art. 9 DSGVO und sensible Veranstaltungen in der Merkliste** – unabhängig von der Darstellung auf dem Sperrbildschirm.
2. **Externe Kartendienste** – insbesondere automatisch geladene Google-Maps-Einbettungen und indirekte Standortübermittlungen.
3. **Firebase** – insbesondere der Zeitpunkt der Registrierung und die tatsächliche Löschung der Installationskennungen.

Sind diese Punkte geklärt und die Datenschutz- und Store-Angaben entsprechend angepasst, halte ich das verbleibende rechtliche Risiko auf Grundlage des beschriebenen Konzepts für grundsätzlich beherrschbar.

**Einschränkung meiner Prüfung:** Mir lag ausschließlich das beigefügte Fragen-Dokument vor, nicht der Quellcode, die vollständigen Datenschutz- und Store-Entwürfe oder die bestehenden Bildlizenzen. Insoweit handelt es sich um eine recherchierte rechtliche Einschätzung des beschriebenen Soll-Zustands und keine Prüfung oder verbindliche Freigabe der tatsächlich implementierten App.
