# Für den Anwalt: App „dies.das.düsseldorf“ (iPhone und Android)

Stand 16.12.2026. Erstellt von Claude für die schriftliche Freigabe, die der Auftraggeber einholt. Kein Rechtsrat.
Gehört zu `docs/plan-app-2026-11-25.md` (Fragen F1–F9 in Abschnitt 8, Store-Einreichung in Schritt 6).

**Stand der Technik:** Die App ist gebaut und läuft bei uns im Test (TestFlight bzw. interner Test bei Google Play).
Push-Mitteilungen sind technisch eingeschaltet und auf zwei Testgeräten erprobt. Im Store ist die App noch nicht. Vor
der Einreichung sollen die Antworten zu F1–F9 eingearbeitet und der Abschnitt „App“ der Datenschutzerklärung (Entwurf
unten in Anlage A) live sein.

## Was die App ist

1. **Hülle um die Website:** Die App zeigt die Website diesdas.events in einem App-Fenster (Capacitor-WebView). Inhalte,
   Nutzerkonto, Merkliste, Newsletter, „Event melden“ usw. sind dieselben wie auf der Website; für sie gilt die
   bestehende Datenschutzerklärung.
2. **Zusätzlich nativ:** Push-Mitteilungen (Firebase Cloud Messaging von Google), App-Links (ein Link auf eine Eventseite
   öffnet die App), Teilen über das Teilen-Menü des Handys, eine Fehlerseite ohne Internet, ein kurzer Rundgang beim
   ersten Start.
3. **Fremde Links** (Tickets, Veranstalter, Partnerlinks) öffnen immer im Browser des Handys (Safari/Chrome), nie in der
   App. Es wird keine Nutzer- oder Gerätekennung angehängt.
4. **In der App nicht:** kein Google Analytics, kein Firebase Analytics, kein Absturz-Tracking (Crashlytics), keine
   Werbe-Kennung, keine Werbung, keine In-App-Käufe. Deshalb auch **kein Cookie-Banner** in der App (auf der Website
   bleibt er für Google Analytics).
5. **Konto:** wie auf der Website, ab 16 Jahren. Die Store-Zielgruppe ist entsprechend 16+ (keine Kinder).

## Was die Push-Mitteilungen tun

| Art | Für wen | Inhalt | Wann | Einschalten |
|---|---|---|---|---|
| **Erinnerung an gemerkte Events** | nur mit Konto | „Morgen: *Titel*“, darunter Ort · Uhrzeit; bei mehreren „Morgen: N Events auf deiner Merkliste“ | einmal je gemerktem Event, am Vorabend (17:30–21:00 Uhr); bei Events über mehrere Tage am Vorabend des gewählten Tages | Schalter unter „Mitteilungen“ in der App, danach fragt das Handy um Erlaubnis |
| **Wochenend-Tipps** | auch ohne Konto | „Dein Wochenende in Düsseldorf: die Tipps“ – „Unsere Auswahl für Freitag bis Sonntag.“ Tipp öffnet unsere Seite `/wochenende` | donnerstags abends | eigener Schalter mit Einwilligungstext (unten), danach fragt das Handy um Erlaubnis |

**Sensible Events** (Rückschlüsse auf Gesundheit, Religion, sexuelle Orientierung usw., automatisch über Stichwörter
erkannt, wie heute schon bei der Merkliste): Die Erinnerung lautet nur „Morgen: ein gemerktes Event“ – ohne Titel, Ort
und Uhrzeit – und öffnet die Merkliste.

**Gespeichert** (Tabelle `push_geraete`): Push-Kennung des Geräts (Token), Gerätetyp (iOS/Android), welche Mitteilungen
an sind, Zeitpunkte von Anmeldung und letzter Nutzung, die Tage des letzten Versands, bei Wochenend-Tipps Zeitpunkt und
Fassung der Einwilligung, mit Konto die Zuordnung zum Konto. **Gelöscht** beim Abschalten (Wochenend-Tipps aus und
keine Erinnerungen), beim Löschen des Kontos, wenn Google die Kennung als ungültig meldet, und nach 90 Tagen ohne Öffnen
der App.

**Einwilligungstext Wochenend-Tipps** (Fassung `push-wochenende-2026-12`, steht unveränderlich in der Datenbank):

> Ich möchte donnerstags eine Mitteilung von dies.das mit Event-Tipps fürs Wochenende in Düsseldorf auf diesem Gerät
> bekommen. Dafür speichert dies.das eine Kennung dieses Geräts; zugestellt werden die Mitteilungen über Firebase Cloud
> Messaging von Google. Du kannst das jederzeit unter „Mitteilungen“ oder in den Einstellungen deines Handys abschalten.

## Fragen

**F1 – Erinnerung an gemerkte Events.** Ist sie ein Dienst auf Wunsch des Nutzers (Vertrag, Art. 6 Abs. 1 lit. b DSGVO),
oder braucht sie eine Einwilligung? Reichen die Erlaubnis des Handys plus unser Schalter? Darf der Titel eines
**sensiblen** Events auf dem Sperrbildschirm stehen, oder nur ein allgemeiner Satz (so ist es heute gebaut)?

**F2 – Wochenend-Tipps.** Wir sehen sie als redaktionellen Dienst, solange es keine bezahlten Inhalte gibt. Auch
unbezahlte Eigenwerbung kann aber Werbung im Sinn von § 7 UWG sein. Reicht die Einwilligung über die Erlaubnis des
Handys plus eigenen Schalter mit Text, Fassung und Zeitpunkt – auch **ohne Konto**? Passt der Wortlaut oben? Ändert sich
etwas, wenn später bezahlte Inhalte (z. B. Partner-Tipps) dazukommen?

**F3 – Firebase / Google als Auftragsverarbeiter.** Für die Zustellung nutzen wir Firebase Cloud Messaging der Google
Ireland Limited; Daten können an Google LLC (USA, EU-US Data Privacy Framework) gehen. Reichen die
Firebase-Datenverarbeitungsbedingungen, oder braucht es einen eigenen AV-Vertrag?

**F4 – Datenschutzerklärung und Store-Angaben.** Passt der Entwurf des Abschnitts „App“ (Anlage A)? Und passen unsere
geplanten Angaben in den Store-Formularen (Apple „App-Datenschutz“, Google „Datensicherheit“, Anlage B)? Erhoben werden
dort: E-Mail, Name, Geburtsdatum, Nutzer-ID, Merkliste, Interessen (mit Einwilligung), Bilder und Angaben bei „Event
melden“, Push-Kennung, Gerätetyp, Firebase-Installations-ID. Müssen die Server-Logs des Hosters (IP-Adresse, kurz
gespeichert) in den Store-Angaben auftauchen?

**F5 – Impressum und Nutzungsbedingungen.** Impressum, Datenschutz und Nutzungsbedingungen sind in der App über das
Profil („Über dies.das“) erreichbar. Reicht das? Sollen wir bei Apple die Standard-Nutzungsbedingungen (EULA) lassen oder
unsere eigenen Nutzungsbedingungen hinterlegen?

**F6 – Partnerlinks.** Partnerlinks öffnen im Browser des Handys, ohne Nutzer- oder Gerätekennung, gekennzeichnet wie auf
der Website. Reicht das? Ist das „Tracking“ nach Apples Definition (Verknüpfung mit Daten anderer Firmen)? Hinweis:
Partnerlinks sind heute ausgeschaltet; die Store-Angabe „enthält Werbung“ wäre „Nein“, solange das so bleibt.

**F7 – Kein Cookie-Banner in der App.** In der App lädt kein Analytics. Technisch notwendige Cookies für die Anmeldung
(`ddd_sitzung`, `ddd_konto`) setzt weiter der Server, dazu Einträge im Gerätespeicher (Merkliste ohne Konto, Design,
gesehene Hinweise). Ist das ohne Banner mit dem TDDDG vereinbar?

**F8 – Karten.** Die App zeigt dieselben eingebetteten Karten wie die Website (Google-Maps-Einbettung auf Ortsseiten,
OpenStreetMap-Kacheln in den Guides). Müssen sie im Abschnitt „App“ und in den Store-Angaben eigens stehen, obwohl in der
App kein Google Analytics läuft? Der Standort für die Guide-Karte bleibt auf dem Gerät (nur nach Erlaubnis des Handys).

**F9 – Inhalte Dritter.** Apple fragt bei der Einreichung, ob die App Inhalte Dritter zeigt und ob die Rechte dafür
vorliegen (Eventbilder und -texte der Veranstalter, wie auf der Website: eigene Beschreibungen, Bildnachweise,
Veranstalterbilder nur nach unseren Regeln). Dürfen wir dort „Ja, die Rechte liegen vor“ angeben?

---

## Anlage A: Entwurf Abschnitt „App“ der Datenschutzerklärung

Volltext in `docs/entwurf-datenschutz-app-2026-12-15.md` (Sie-Form wie die übrige Datenschutzerklärung). Kurz: Push-
Mitteilungen (Daten, Zwecke F1/F2, Rechtsgrundlagen, Empfänger Firebase/Google F3, Speicherdauer, Widerruf) und „Was die
App nicht tut“ (kein Analytics, kein Crashlytics, keine Werbe-Kennung, keine Verknüpfung mit Daten anderer Firmen,
Standort bleibt auf dem Gerät).

## Anlage B: Geplante Store-Angaben

Volltext in `docs/store-auftritt-2026-12-16.md`, Abschnitte 6 (Apple „App-Datenschutz“), 7 (Google „Datensicherheit“),
8 (Seite zum Löschen des Kontos) und 9 (Altersfreigabe). Grundsatz: kein Tracking, nichts an Dritte weitergegeben
(Firebase und Hoster als Dienstleister im Auftrag), Löschen in der App und über eine öffentliche Seite.
