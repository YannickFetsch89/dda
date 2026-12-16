// /konto/mitteilungen – Push-Mitteilungen der App (Plan docs/plan-app-2026-11-25.md, Abschnitt 4 Punkt 1, Schritt 5).
// Auch ohne Konto erreichbar (Wochenend-Tipps); Erinnerungen nur mit Konto. Ohne Schalter APP_PUSH: 404.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MitteilungenSeite } from "@/components/push";
import { APP_PUSH } from "@/lib/schalter";
import { KONTO_ROBOTS, KontoRahmen } from "../rahmen";

export const metadata: Metadata = { title: "Mitteilungen", robots: KONTO_ROBOTS };

export default function Mitteilungen() {
  if (!APP_PUSH) notFound();
  return (
    <KontoRahmen titel="Mitteilungen">
      <MitteilungenSeite />
    </KontoRahmen>
  );
}
