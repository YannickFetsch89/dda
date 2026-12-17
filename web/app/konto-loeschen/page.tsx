// /konto-loeschen – öffentliche Anleitung zum Löschen des Kontos (Google Play „Lösch-URL“, Store-Auftritt Abschnitt 8;
// Auftraggeber 17.12.2026: „bitte lösch seite bauen“). Muss ohne Anmeldung und ohne App erreichbar sein und nennen:
// App/Anbieter, Schritte, was gelöscht wird, was (warum, wie lange) bleibt. Fristen wie in der Datenschutzerklärung
// (konto-abschnitt.tsx „Löschung“, app-abschnitt.tsx, Abschnitt 3 Server-Logs) – bei Änderungen dort hier nachziehen.
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Konto löschen",
  description:
    "So löschst du dein Konto bei dies.das.düsseldorf in der App oder auf der Website – und welche Daten dabei gelöscht werden.",
  alternates: { canonical: "/konto-loeschen" },
};

export default function KontoLoeschenSeite() {
  return (
    <div className="container sektion rechtliches">
      <h1 className="d">Konto löschen</h1>
      <p>
        Hier steht, wie du dein Konto bei <b>dies.das.düsseldorf</b> löschst – in der App „dies.das.düsseldorf“ für
        iPhone und Android oder auf <Link href="/">diesdas.events</Link>. Anbieter ist die Rocktician e.&thinsp;K.,
        Inhaber Yannick Fetsch (siehe <Link href="/impressum">Impressum</Link>).
      </p>

      <h2>So löschst du dein Konto</h2>
      <ol>
        <li>Öffne die App oder diesdas.events und melde dich an.</li>
        <li>
          Tippe auf <b>Profil</b> (in der App unten rechts) und dann auf <b>Konto und Sicherheit</b>. Auf der Website
          kommst du auch direkt dorthin: <Link href="/konto/einstellungen">Konto und Sicherheit</Link>.
        </li>
        <li>
          Ganz unten findest du <b>Konto löschen</b>. Gib dein aktuelles Passwort ein, tippe zur Bestätigung LÖSCHEN und
          bestätige. Das Konto ist danach sofort gelöscht.
        </li>
      </ol>
      <p>
        Du kommst nicht mehr in dein Konto, zum Beispiel weil du das Passwort vergessen hast? Setz es über „Passwort
        vergessen“ bei der Anmeldung zurück oder schreib uns von der Mailadresse deines Kontos an{" "}
        <a href="mailto:hallo@diesdas.events?subject=Konto%20l%C3%B6schen">hallo@diesdas.events</a>. Wir löschen das
        Konto dann für dich, in der Regel innerhalb weniger Tage, spätestens innerhalb eines Monats.
      </p>

      <h2>Was gelöscht wird</h2>
      <p>Mit dem Konto löschen wir sofort:</p>
      <ul>
        <li>deine Mailadresse, dein Passwort und deine Anmeldungen (auch das Anmeldeprotokoll),</li>
        <li>deinen Vor- und Nachnamen, dein Geburtsdatum und deine Angaben zu Interessen,</li>
        <li>deine Merkliste im Konto,</li>
        <li>die Nachweise deiner Einwilligungen (zum Beispiel für die Geburtstagsmail),</li>
        <li>die mit deinem Konto verbundenen Geräte für Mitteilungen samt ihrer Kennung.</li>
      </ul>

      <h2>Was bleibt – und wie lange</h2>
      <ul>
        <li>
          <b>Datensicherungen:</b> Gelöschte Daten können noch bis zu 7 Tage in den Datensicherungen unseres
          Dienstleisters Supabase enthalten sein und werden dort danach überschrieben.
        </li>
        <li>
          <b>Server-Logs:</b> Unser Server protokolliert Aufrufe mit anonymisierter IP-Adresse für Betrieb und Sicherheit;
          diese Einträge löschen wir nach 30 Tagen. Sie sind nicht mit deinem Konto verknüpft.
        </li>
        <li>
          <b>Auf deinem Gerät:</b> Die Merkliste ohne Konto und deine Einstellungen liegen im Speicher der App bzw. des
          Browsers. Sie verschwinden, wenn du die App löschst oder die Website-Daten im Browser entfernst.
        </li>
        <li>
          <b>Newsletter:</b> Ein Newsletter-Abo hängt nicht am Konto. Abmelden kannst du dich über den Link in jeder
          Newsletter-Mail.
        </li>
        <li>
          <b>Event melden:</b> Hast du uns ein Event vorgeschlagen, hängt auch diese Meldung nicht am Konto. Wir löschen
          sie mit deinen Kontaktdaten automatisch sechs Monate nach dem (letzten) Event-Tag; ein veröffentlichtes Event
          bleibt ohne deine Kontaktdaten im Kalender. Eine frühere Löschung kannst du per Mail an{" "}
          <a href="mailto:hallo@diesdas.events">hallo@diesdas.events</a> verlangen.
        </li>
        <li>
          <b>Wochenend-Tipps ohne Konto:</b> Hast du die Wochenend-Tipps in der App ohne Anmeldung eingeschaltet, hängt
          dieses Gerät nicht an deinem Konto. Schalte sie in der App unter „Mitteilungen“ ab, dann löschen wir die
          Gerätezeile; ohne Abschalten spätestens, wenn du die App 90 Tage nicht geöffnet hast.
        </li>
        <li>
          <b>Firebase:</b> Hattest du in der App Mitteilungen eingeschaltet, kann die Kennung der App-Installation noch
          bei Firebase (Google) liegen. Schaltest du alle Mitteilungen ab, bittet die App Firebase, sie zu löschen; Google
          gibt an, solche Kennungen nach einer Löschanforderung innerhalb von 180 Tagen zu entfernen.
        </li>
      </ul>
      <p>
        Mehr dazu in der <Link href="/datenschutz">Datenschutzerklärung</Link>. Fragen beantworten wir unter{" "}
        <a href="mailto:hallo@diesdas.events">hallo@diesdas.events</a>.
      </p>
    </div>
  );
}
