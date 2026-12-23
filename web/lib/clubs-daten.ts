// Daten für den Club-Hub: Clubs (typ = club) plus Orte anderer Hubs mit extras.auch_club (Pitcher, Schlager Cafe …).
// Sichtbar ist alles, was laut Profil passt (istSichtbarerClub); die Empfehlung zeigt die Stufe A/B/C.
import { clubProfil, istGeschlossen, istSichtbarerClub } from "./clubs";
import { clubOrteLaden } from "./orte";
import type { DddEvent, DddOrt, EventPool } from "./typen";

/** Clubs für Liste, Karte, Zahlen und Verweise – ohne dauerhaft geschlossene. */
export async function clubsLaden(): Promise<DddOrt[]> {
  return (await clubOrteLaden()).filter((o) => istSichtbarerClub(o) && !istGeschlossen(o));
}

/** Club für die Detailseite /guides/clubs/[slug] (auch Orte mit auch_club, die eine eigene Haupt-URL haben).
 * Auch dauerhaft geschlossene: Die Seite bleibt mit Hinweis erreichbar. */
export async function clubLaden(slug: string): Promise<DddOrt | null> {
  return (await clubOrteLaden()).find((o) => o.slug === slug && istSichtbarerClub(o)) ?? null;
}

/** Kommende Events an diesem Ort aus dem Kalender (Abgleich über die gespeicherten Schreibweisen des Orts). */
export function naechsteEvents(o: DddOrt, pool: EventPool, anzahl = 8): DddEvent[] {
  const namen = new Set(clubProfil(o)?.eventOrte ?? []);
  // Bei Ausfall liefert eventPoolLaden Beispiel-Events – nie als „Nächstes Event“ eines echten Clubs zeigen
  if (!namen.size || pool.quelle === "beispiel") return [];
  return pool.events
    .filter((e) => namen.has(e.ort) && !e.abgesagt && (e.datum >= pool.heute || (e.datum_bis ?? "") >= pool.heute))
    .sort((a, b) => a.datum.localeCompare(b.datum) || (a.uhrzeit ?? "").localeCompare(b.uhrzeit ?? ""))
    .slice(0, anzahl);
}
