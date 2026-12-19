// Sensible Events für die öffentlichen Stadt-Highlights (Plan docs/plan-ausblick-highlights-2026-12-18.md, Abschnitt 4;
// Cursor-Prüfung Umsetzung, Befund 1). Eigene, gecachte Ladefunktion statt sensibelMenge() aus lib/konto/mein-bereich:
// Die liest Date.now() für ihren Prozess-Cache, was beim Vorrendern der statischen Seiten (/ausblick, Startseite) nicht
// erlaubt ist. Die IDs bleiben auf dem Server (Filter vor dem Rendern), sie stehen nie in einer Antwort.
import "server-only";
import { cacheLife } from "next/cache";
import { dienstClient } from "./supabase-server";

// Fehler nie kürzer als 5 Minuten cachen, sonst gilt der Cache beim Vorrendern als Laufzeitdaten (wie FEHLT_NOCH)
const FEHLT_NOCH = { stale: 60, revalidate: 300, expire: 900 };
const NORMAL = { stale: 300, revalidate: 900, expire: 3600 };

/** IDs aus event_sensibel; null, wenn nicht lesbar (dann zeigen Seite und Box keine Stadt-Highlights). */
export async function sensibleIdsLaden(): Promise<string[] | null> {
  "use cache";
  const dienst = dienstClient();
  if (!dienst) {
    cacheLife(FEHLT_NOCH);
    return null;
  }
  const ids: string[] = [];
  try {
    for (let von = 0; ; von += 1000) {
      const { data, error } = await dienst.from("event_sensibel").select("event_id").range(von, von + 999);
      if (error) {
        console.error(`Sensible Events nicht lesbar, Stadt-Highlights ausgesetzt (${error.code ?? "fehler"})`);
        cacheLife(FEHLT_NOCH);
        return null;
      }
      for (const z of data ?? []) ids.push(String(z.event_id));
      if (!data || data.length < 1000) break;
    }
  } catch (err) {
    console.error(`Sensible Events nicht lesbar, Stadt-Highlights ausgesetzt: ${err instanceof Error ? err.message : err}`);
    cacheLife(FEHLT_NOCH);
    return null;
  }
  cacheLife(NORMAL);
  return ids;
}
