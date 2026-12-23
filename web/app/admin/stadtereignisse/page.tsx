// Admin-Bereich – Stadtereignisse für das Band über den Highlights im Ausblick (Plan Ausblick-Highlights E12, Schritt 7).
import type { Metadata } from "next";
import { StadtereignisseListe } from "./liste";

export const metadata: Metadata = { title: "Stadtereignisse" };

export default function AdminStadtereignisse() {
  return <StadtereignisseListe />;
}
