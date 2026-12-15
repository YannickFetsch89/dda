// /datenauskunft – dieselbe Seite wie /konto/datenschutz, aber kein App-Link (Plan App-Erlebnis 2a, Befund 22).
// Die App schickt „Daten herunterladen“ über /im-browser hierher. /konto/datenschutz steht in der App-Link-Liste von
// Android; nach der Weiterleitung holte Android deshalb sofort die App zurück. Diese Adresse fehlt dort absichtlich und
// ist in der iOS-Liste (apple-app-site-association) ausgeschlossen.
import type { Metadata } from "next";
import { DatenschutzSeite } from "@/components/konto-bereich";
import { KONTO_ROBOTS, KontoRahmen } from "../konto/rahmen";

export const metadata: Metadata = { title: "Datenschutz", robots: KONTO_ROBOTS };

export default function Datenauskunft() {
  return (
    <KontoRahmen titel="Datenschutz">
      <DatenschutzSeite />
    </KontoRahmen>
  );
}
