// Gespeicherte Detailseiten (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, E4/E5): Pool-Regel und Cache-Tags.
// Ohne Next- und Supabase-Abhängigkeiten, damit Seiten, Lader, Admin-Routen und Tests dieselben Namen nutzen.
import type { DddEvent, EventPool } from "./typen";

/**
 * Pool-Regel (E4): Ein Pool ist nur ladbar, wenn er aus Supabase kommt UND keinen Fehler trägt. eventPoolLaden liefert
 * bei einem Fehler Beispieldaten, fernPoolLaden eine leere Liste mit `fehler` – beides darf nie gespeichert werden.
 */
export function poolLadbar(pool: Pick<EventPool, "quelle" | "fehler">): boolean {
  return pool.quelle === "supabase" && !pool.fehler;
}

/** Hauptdatensatz einer gespeicherten Seite: nicht ladbarer Pool → werfen (Seite wird nicht gespeichert). */
export function poolPflicht<T extends Pick<EventPool, "quelle" | "fehler">>(pool: T, was: string): T {
  if (!poolLadbar(pool)) throw new Error(`${was} nicht ladbar (${pool.quelle}${pool.fehler ? `: ${pool.fehler}` : ""})`);
  return pool;
}

/** Nebenblock einer gespeicherten Seite: nicht ladbarer Pool → leere Liste statt Beispiel- oder Fehlerdaten. */
export function echteEvents(pool: Pick<EventPool, "quelle" | "fehler" | "events">): DddEvent[] {
  return poolLadbar(pool) ? pool.events : [];
}

/** Next verwirft Tags über 256 Zeichen (lib/patch-fetch.js validateTags) – Slug-Tags werden gekürzt (G4). */
const TAG_MAX = 256;

/** Slug-Tag (E5): an jedem Eintrag, der zu einem URL-Slug „nicht gefunden“ speichern kann. */
export function slugTag(art: "event" | "ort" | "reihe", slug: string): string {
  return `${art}-slug-${slug}`.slice(0, TAG_MAX);
}

/** Daten-Tag eines Events (Einzel-Lader und jeder Lader mit Event-ID als Eingabe). */
export const eventTag = (id: string) => `event-${id}`;
/** Seiten-Tag der gespeicherten Event-Seite. */
export const eventSeiteTag = (id: string) => `event-seite-${id}`;
/** Daten-Tag eines Ortes. */
export const ortTag = (id: string) => `ort-${id}`;
/** Seiten-Tag der gespeicherten Orts- bzw. Guide-Detailseite. */
export const ortSeiteTag = (id: string) => `ort-seite-${id}`;

/** Next nimmt höchstens 128 Tags je cacheTag-Aufruf (G4) – lange Listen in Blöcken zu 100. */
export function tagBloecke(tags: string[], groesse = 100): string[][] {
  const bloecke: string[][] = [];
  for (let i = 0; i < tags.length; i += groesse) bloecke.push(tags.slice(i, i + groesse));
  return bloecke;
}
