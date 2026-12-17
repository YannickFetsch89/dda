// Abschnitt „App“ der Datenschutzerklärung (Plan docs/plan-app-2026-11-25.md, Abschnitt 4 „Datenschutzerklärung“,
// Schritt 6). Grundlage: Entwurf docs/entwurf-datenschutz-app-2026-12-15.md und der Textvorschlag der rechtlichen
// Prüfung vom 17.12.2026 (F3, F4 b, F7, F8), vom Auftraggeber übernommen. Sie-Form wie die übrige Datenschutzerklärung.
import Link from "next/link";

export function AppAbschnitt({ nr }: { nr: number }) {
  return (
    <>
      <h2 id="app">{nr}. App für iPhone und Android</h2>
      <p>
        Unsere App „dies.das.düsseldorf“ zeigt die Website diesdas.events in einer App-Hülle. Für alles, was Sie in der
        App auf unseren Seiten tun (Merkliste, Nutzerkonto, Newsletter, Event melden, Karten), gelten die übrigen
        Abschnitte dieser Datenschutzerklärung unverändert. Zusätzlich gilt Folgendes:
      </p>

      <h3>Push-Mitteilungen</h3>
      <p>
        Sie können in der App freiwillig Push-Mitteilungen einschalten; die App lässt sich auch ohne sie nutzen. Es gibt
        zwei voneinander unabhängige Funktionen:
      </p>
      <ul>
        <li>
          <b>Erinnerungen an gemerkte Events</b> (nur mit Nutzerkonto): Am Abend vor einem Event auf Ihrer Merkliste
          erinnern wir Sie daran; bei Events über mehrere Tage können Sie einen Tag wählen, den wir zur Merkung
          speichern. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Bereitstellung der von Ihnen ausdrücklich
          eingeschalteten Funktion). Bei Events, die Rückschlüsse auf besonders geschützte persönliche Merkmale zulassen
          können, nennt die Mitteilung weder Titel noch Ort oder Uhrzeit, sondern nur „ein gemerktes Event“.
        </li>
        <li>
          <b>Wochenend-Tipps</b> (auch ohne Konto): In der Regel donnerstags eine Mitteilung mit redaktionell
          ausgewählten Veranstaltungstipps für das Wochenende in Düsseldorf. Rechtsgrundlage ist Ihre Einwilligung
          (Art. 6 Abs. 1 lit. a DSGVO, § 7 Abs. 2 UWG).
        </li>
      </ul>
      <p>
        <b>Verarbeitete Daten:</b> Erst wenn Sie eine der Funktionen einschalten und Ihr Gerät die Erlaubnis für
        Mitteilungen erteilt hat, erzeugt die App eine Kennung Ihrer App-Installation (Firebase-Installations-ID) und
        eine Push-Kennung (Token). Wir speichern die Push-Kennung, das Betriebssystem (iOS oder Android), welche
        Mitteilungen Sie gewählt haben, die Zeitpunkte der Anmeldung und der letzten Nutzung der App, die Tage, an denen
        wir Ihnen zuletzt eine Mitteilung geschickt haben, bei Wochenend-Tipps Zeitpunkt und Fassung Ihrer Einwilligung
        und bei angemeldeter Nutzung die Zuordnung zu Ihrem Konto. Titel und Text einer Mitteilung sowie die Seite, die
        sie öffnet, gehen zur Zustellung an die unten genannten Dienste.
      </p>
      <p>
        <b>Zustellung und Empfänger:</b> Für die Zustellung nutzen wir Firebase Cloud Messaging der Google Ireland
        Limited, Gordon House, Barrow Street, Dublin 4, Irland, als Auftragsverarbeiter auf Grundlage der Firebase Data
        Processing and Security Terms. Auf iPhones erfolgt die Zustellung zusätzlich über den Apple Push Notification
        Service von Apple. Daten können dabei auch außerhalb der Europäischen Union, insbesondere in den USA, verarbeitet
        werden. Soweit personenbezogene Daten an Unternehmen in den USA übermittelt werden, die nach dem EU-US Data
        Privacy Framework zertifiziert sind (darunter die Google LLC), stützen wir die Übermittlung auf den
        Angemessenheitsbeschluss der Europäischen Kommission (Art. 45 DSGVO). Darüber hinaus verarbeitet Google bestimmte
        technische Daten über die Bereitstellung von Firebase („Firebase-Dienstdaten“) in eigener Verantwortung; mehr
        dazu unter{" "}
        <a href="https://firebase.google.com/support/privacy" target="_blank" rel="noopener">
          firebase.google.com/support/privacy
        </a>
        . Mitteilungen, die Ihr Gerät nicht erreichen (z.&nbsp;B. weil es ausgeschaltet ist), verfallen nach 24 Stunden.
      </p>
      <p>
        <b>Speicherdauer:</b> Wir speichern diese Daten, solange mindestens eine Mitteilungsart eingeschaltet ist. Wir
        löschen sie aus unserer Datenbank, wenn Sie alle Mitteilungen abschalten, Ihr Konto löschen, die Kennung
        ungültig wird oder Sie die App 90 Tage nicht geöffnet haben – je nachdem, was zuerst eintritt. Schalten Sie alle
        Mitteilungen ab, bittet die App außerdem Firebase, die Push-Kennung zu löschen. Für die Löschung bei den
        Zustelldiensten gelten deren Verfahren; Google gibt an, Installationskennungen nach einer Löschanforderung
        innerhalb von 180 Tagen aus seinen Systemen zu entfernen.
      </p>
      <p>
        <b>Abschalten und Widerruf:</b> Sie können jede Mitteilungsart jederzeit in der App unter „Mitteilungen“
        abschalten und Ihre Einwilligung in die Wochenend-Tipps dort mit Wirkung für die Zukunft widerrufen; die
        Rechtmäßigkeit der bis dahin erfolgten Verarbeitung bleibt unberührt. Außerdem können Sie Mitteilungen in den
        Einstellungen Ihres Geräts abschalten. Ohne Konto können wir Ihr Gerät nur über die App selbst zuordnen; eine
        Auskunft beantworten wir per E-Mail an <a href="mailto:hallo@diesdas.events">hallo@diesdas.events</a>, die
        Gerätezeile ist ohne die Kennung jedoch nicht sicher zuzuordnen. Mit Konto enthält der Download „Auskunft über
        deine Daten“ Ihre Geräte (ohne die Kennung selbst).
      </p>

      <h3>Speicherung auf Ihrem Gerät</h3>
      <p>
        Die App speichert auf Ihrem Gerät dieselben Einträge wie die Website (Abschnitt 7), dazu einen Merker, dass
        Sie den Rundgang durch die App gesehen haben, und bei eingeschalteten Mitteilungen die Push-Kennung und den Tag
        der letzten Meldung an uns. Diese Einträge sind für die von Ihnen genutzten Funktionen erforderlich (§ 25 Abs. 2
        Nr. 2 TDDDG).
      </p>

      <h3>Was die App nicht tut</h3>
      <p>
        Die App nutzt kein Google Analytics (Abschnitt 6 gilt in der App nicht; deshalb zeigt sie auch keinen
        Cookie-Hinweis), kein Firebase Analytics, kein Absturz-Tracking und keine Werbe-Kennung. Sie verknüpft keine
        Daten mit Daten anderer Unternehmen zu Werbezwecken. Links zu Veranstaltern, Ticketanbietern und anderen
        fremden Seiten öffnen im Browser Ihres Geräts, ohne dass wir eine Nutzer- oder Gerätekennung anhängen. Google
        Maps lädt wie auf der Website erst nach Ihrem Klick (Abschnitt 9). Die Karte der Guides kommt vollständig von
        unserem Server. Wenn Sie dort Ihren Standort freigeben, berechnet Ihr Gerät die Entfernungen selbst; Ihre
        Koordinaten werden weder an uns noch an Dritte übermittelt. Zeigt die Karte daraufhin Ihre Umgebung, lädt sie
        – wie bei jedem anderen Kartenausschnitt – die passenden Kartendaten von unserem Server.
      </p>
      <p>
        Die Erlaubnis für Mitteilungen und für den Standort können Sie jederzeit in den Einstellungen Ihres Geräts
        zurücknehmen. Ihre Einstellungen in der App finden Sie unter <Link href="/konto/mitteilungen">Mitteilungen</Link>.
      </p>
    </>
  );
}
