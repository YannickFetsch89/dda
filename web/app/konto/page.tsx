// /konto – Übersicht „Mein dies.das“ (Plan Mein Bereich 3.1): Kacheln „Für mich“ und Links „Konto“.
import type { Metadata } from "next";
import { AppUeber } from "@/components/app-ueber";
import { UebersichtSeite } from "@/components/mein-bereich";
import { KONTO_ROBOTS, KontoRahmen } from "./rahmen";

export const metadata: Metadata = { title: "Mein dies.das", robots: KONTO_ROBOTS };

export default function Konto() {
  return (
    // Überschrift „mein düsseldorf“, klein, „mein“ dunkelblau, „düsseldorf“ gold (Auftraggeber 17.12.2026)
    <KontoRahmen
      titel={<><span className="mein-titel__mein">mein</span> <span className="mein-titel__ort">düsseldorf</span></>}
      zurueck={false}
      nachher={<AppUeber />}
    >
      <UebersichtSeite />
    </KontoRahmen>
  );
}
