import type { Metadata } from "next";
import { seitenMetadaten } from "@/lib/seo";
import { Tagesplaner } from "@/components/tagesplaner";
import { eventPoolLaden } from "@/lib/daten";
import { plusTage } from "@/lib/datum";
import { tagSeitenTitel } from "@/lib/tagestext";

// /morgen (SEO-/GEO-Plan, Phase B): dieselbe Vorlage wie /heute, um einen Tag verschoben, mit eigenem Canonical.
// Seitentitel mit Datum aus demselben Pool wie die Liste (Plan Search-Console-Befunde, Schritt 3, E6).
export async function generateMetadata(): Promise<Metadata> {
  const { heute } = await eventPoolLaden();
  return seitenMetadaten({
    pfad: "/morgen",
    titel: tagSeitenTitel("morgen", plusTage(heute, 1)),
    socialTitel: "Morgen in Düsseldorf",
    beschreibung: "Was morgen in Düsseldorf los ist: alle Events von morgens bis nachts.",
  });
}

export default function Morgen() {
  return <Tagesplaner tageVoraus={1} pfad="/morgen" />;
}
