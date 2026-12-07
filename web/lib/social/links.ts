// Linkseite für die Instagram-Bio (Plan docs/plan-social-2026-11-25.md, E14): Events der Posts der letzten 7 Tage.
// Liest über den Dienst-Client nur event_ids und gepostet_am gesendeter Posts (Abschnitt 7) und die öffentlichen Event-Felder.
import "server-only";
import { cacheLife } from "next/cache";
import { heuteBerlin } from "../datum";
import { eventPfad } from "../pfade";
import { dienstClient } from "../supabase-server";
import type { KategorieSlug } from "../typen";

export interface LinkEvent {
  titel: string;
  datum: string;
  uhrzeit: string | null;
  ort: string;
  pfad: string;
}

/**
 * Events aus Posts der letzten 7 Tage, noch nicht vorbei, neueste Posts zuerst, ohne Doppelte. Fehler → leer.
 * Datum und Uhrzeit nur innerhalb von "use cache" (Cache Components: keine Laufzeitdaten beim Vorrendern).
 */
export async function linkEvents(): Promise<LinkEvent[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  const heute = heuteBerlin();
  const db = dienstClient();
  if (!db) return [];
  const seit = new Date(Date.now() - 7 * 86_400_000).toISOString();
  const posts = await db.from("social_posts").select("event_ids, gepostet_am").in("status", ["gepostet", "teilweise"]).gte("gepostet_am", seit).order("gepostet_am", { ascending: false }).limit(40);
  if (posts.error) return [];
  const ids = [...new Set((posts.data ?? []).flatMap((p) => (p.event_ids as string[] | null) ?? []))].slice(0, 60);
  if (!ids.length) return [];
  const ev = await db.from("events").select("id, titel, datum, datum_bis, uhrzeit, ort, kategorie, slug, abgelehnt").in("id", ids);
  if (ev.error) return [];
  const je = new Map((ev.data ?? []).map((e) => [e.id as string, e]));
  return ids
    .map((id) => je.get(id))
    .filter((e) => !!e && !e.abgelehnt && String(e.datum_bis ?? e.datum) >= heute)
    .map((e) => ({
      titel: String(e!.titel),
      datum: String(e!.datum),
      uhrzeit: (e!.uhrzeit as string | null)?.slice(0, 5) ?? null,
      ort: String(e!.ort),
      pfad: eventPfad({ id: String(e!.id), kategorie: e!.kategorie as KategorieSlug, slug: (e!.slug as string | null) ?? null }),
    }));
}
