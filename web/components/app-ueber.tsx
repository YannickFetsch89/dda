// „Über dies.das“ auf der Profil-Seite, nur in der App (Plan App-Erlebnis E7/U1): Dort gibt es keine Fußzeile, also
// stehen hier die Pflichtlinks (Impressum, Datenschutz, Kontakt; Apple 5.1.1, Impressumspflicht), die Social-Profile
// und die App-Version. Im Browser ausgeblendet (.nur-app), dort hat die Fußzeile dieselben Links.
import Link from "next/link";
import { AppVersion } from "./app-version";
import { RundgangLink } from "./rundgang-link";
import { KONTAKT_MAIL } from "./rahmen";
import { kontenAktiv } from "@/lib/konto/konfig";
import { APP_PUSH, APP_RUNDGANG, FACEBOOK_URL, INSTAGRAM_URL, SOCIAL_PROFILE_VERLINKT } from "@/lib/schalter";

export function AppUeber() {
  return (
    <section className="app-ueber nur-app" aria-labelledby="app-ueber-titel">
      <h2 id="app-ueber-titel" className="app-ueber__titel">Über dies.das</h2>
      <nav className="app-ueber__liste" aria-label="Über dies.das">
        {/* Erster Punkt: Rundgang durch die App (Plan App-Erlebnis 2f, R6) */}
        {APP_RUNDGANG && <RundgangLink />}
        {/* Auch für Gäste: Wochenend-Tipps gehen ohne Konto (Plan App Abschnitt 4 Punkt 1) */}
        {APP_PUSH && <Link href="/konto/mitteilungen">Mitteilungen</Link>}
        <Link href="/ueber">Über uns</Link>
        <a href={`mailto:${KONTAKT_MAIL}`}>Kontakt</a>
        <Link href="/event-melden">Event melden</Link>
        {SOCIAL_PROFILE_VERLINKT && <a href={INSTAGRAM_URL} target="_blank" rel="noopener">Instagram</a>}
        {SOCIAL_PROFILE_VERLINKT && <a href={FACEBOOK_URL} target="_blank" rel="noopener">Facebook</a>}
        <Link href="/impressum">Impressum</Link>
        <Link href="/datenschutz">Datenschutz</Link>
        {kontenAktiv() && <Link href="/nutzungsbedingungen">Nutzungsbedingungen</Link>}
      </nav>
      <AppVersion />
    </section>
  );
}
