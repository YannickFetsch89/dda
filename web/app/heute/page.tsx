import type { Metadata } from "next";
import { seitenMetadaten } from "@/lib/seo";
import { Tagesplaner } from "@/components/tagesplaner";
import { eventPoolLaden } from "@/lib/daten";
import { tagSeitenTitel } from "@/lib/tagestext";

// Seitentitel mit Wochentag und Datum (Plan Search-Console-Befunde, Schritt 3, E6). „heute“ aus demselben Event-Pool
// wie die Liste – kein eigenes cacheLife, damit Titel und Liste nach Mitternacht gleich alt sind.
export async function generateMetadata(): Promise<Metadata> {
  const { heute } = await eventPoolLaden();
  return seitenMetadaten({
    pfad: "/heute",
    titel: tagSeitenTitel("heute", heute),
    socialTitel: "Heute in Düsseldorf",
    beschreibung: "Dein Tagesplaner: alle Events in Düsseldorf von morgens bis nachts.",
  });
}

// Ohne äußere Suspense-Grenze: H1, Tages-Satz und Liste stehen im ersten HTML (SEO-/GEO-Plan, Maßnahme 1)
export default function Heute() {
  return <Tagesplaner pfad="/heute" />;
}
