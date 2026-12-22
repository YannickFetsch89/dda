// Gespeicherte Seiten nach Admin-Änderungen verwerfen (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, E5).
//
// Regel: Für jede GEÄNDERTE ID werden Daten-Tag und Seiten-Tag mit `{ expire: 0 }` verworfen (die geänderte Seite wartet
// beim nächsten Abruf auf die neue Fassung), dazu der Slug-Tag (auch ein gespeichertes „nicht gefunden“ trägt ihn).
// Die Sammel-Tags `events`/`orte` nur noch mit 'max': Andere Seiten liefern einmal die alte Fassung und erneuern sich
// im Hintergrund. `{ expire: 0 }` auf einem Sammel-Tag machte alle ≈ 2.000 gespeicherten Seiten auf einmal kalt – das
// gibt es nur noch über sammelTagNotfall(), wenn die IDs nicht ermittelbar sind.
// Der Tag-Regel-Test (tests/seiten-speicher.test.ts) prüft, dass sonst niemand Sammel-Tags mit expire 0 verwirft.
import { revalidateTag } from "next/cache";
import { EVENTS_CACHE_TAG } from "@/lib/daten";
import { ORTE_CACHE_TAG } from "@/lib/orte";
import { eventsZwischenspeicherVerwerfen } from "@/lib/pfad-pruefung";
import { eventSeiteTag, eventTag, ortSeiteTag, ortTag, slugTag } from "@/lib/seiten-speicher";

/** IDs und Slugs aus Datenbank-Zeilen: alles außer nicht leeren Zeichenketten wird übergangen. */
type Kennung = unknown;

const SOFORT = { expire: 0 } as const;

/** Leere und doppelte Werte entfernen. */
function eindeutig(werte: Iterable<Kennung>): string[] {
  return [...new Set([...werte].filter((w): w is string => typeof w === "string" && w.length > 0))];
}

/** IDs wie die Lader sie taggen: aus der Datenbank, also klein geschrieben (Pfad-IDs prüft die Route nur mit /i). */
function eindeutigeIds(werte: Iterable<Kennung>): string[] {
  return eindeutig([...werte].map((w) => (typeof w === "string" ? w.toLowerCase() : w)));
}

/**
 * Geänderte Events: `event-<id>`, `event-seite-<id>` und Slug-Tags sofort, `events` mit 'max', Proxy-Merker für Events
 * leeren (V1). `ids` darf leer sein (z. B. nur ein neues Event: dann nur der Sammel-Tag).
 */
export function eventsVerwerfen(ids: Iterable<Kennung>, slugs: Iterable<Kennung> = []): void {
  const liste = eindeutigeIds(ids);
  for (const id of liste) {
    revalidateTag(eventTag(id), SOFORT);
    revalidateTag(eventSeiteTag(id), SOFORT);
  }
  for (const slug of eindeutig(slugs)) revalidateTag(slugTag("event", slug), SOFORT);
  revalidateTag(EVENTS_CACHE_TAG, "max");
  if (liste.length) eventsZwischenspeicherVerwerfen();
}

/** Geänderte Orte: `ort-<id>`, `ort-seite-<id>` und Slug-Tags sofort, `orte` mit 'max'. */
export function orteVerwerfen(ids: Iterable<Kennung>, slugs: Iterable<Kennung> = []): void {
  for (const id of eindeutigeIds(ids)) {
    revalidateTag(ortTag(id), SOFORT);
    revalidateTag(ortSeiteTag(id), SOFORT);
  }
  for (const slug of eindeutig(slugs)) revalidateTag(slugTag("ort", slug), SOFORT);
  revalidateTag(ORTE_CACHE_TAG, "max");
}

/**
 * Notfall: Die geänderten IDs sind nicht ermittelbar (Lesefehler vor der Änderung). Dann den Sammel-Tag sofort
 * verwerfen – einmalig sind alle Seiten kalt, das nächtliche Vorwärmen holt sie zurück. Mit Logzeile.
 */
export function sammelTagNotfall(tag: typeof EVENTS_CACHE_TAG | typeof ORTE_CACHE_TAG, grund: string): void {
  console.warn(`Seiten-Speicher: Sammel-Tag „${tag}“ sofort verworfen (${grund})`);
  revalidateTag(tag, SOFORT);
  if (tag === EVENTS_CACHE_TAG) eventsZwischenspeicherVerwerfen();
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Was ein angenommener Vorschlag ändert (E5-Tabelle `vorschlaege/[id]`, Felder aus pipeline/vorschlaege.py). */
export interface VorschlagFolgen {
  events: string[];
  orte: string[];
  /** Orts-Listen betroffen (Programm zeigt den Ortsnamen des Events) → `orte` 'max' */
  orteListe: boolean;
  /** Behaltenes Event einer Dublette: Bild-Tag sofort (kann ein Bild bekommen) */
  bild: string | null;
}

function uuid(w: unknown): string | null {
  return typeof w === "string" && UUID.test(w) ? w.toLowerCase() : null;
}

/** Betroffene IDs eines Vorschlags; unbekannte Art → null (dann Notfall). */
export function vorschlagFolgen(art: unknown, vorschlag: unknown): VorschlagFolgen | null {
  const v = (vorschlag && typeof vorschlag === "object" ? vorschlag : {}) as Record<string, unknown>;
  const ids = (...w: unknown[]) => w.map(uuid).filter((x): x is string => !!x);
  switch (art) {
    case "dublette":
      return { events: ids(v.behalten, v.dublette), orte: [], orteListe: false, bild: uuid(v.behalten) };
    case "gebiet":
    case "adresse":
      return { events: ids(v.event), orte: [], orteListe: false, bild: null };
    case "ort_id":
      // neuer und bisheriger Ort: sonst zeigt das Programm des bisherigen Ortes den Termin weiter
      return { events: ids(v.event), orte: ids(v.ort_id, v.bisher), orteListe: true, bild: null };
    case "ortsname":
      return { events: ids(...(Array.isArray(v.events) ? v.events : [])), orte: [], orteListe: true, bild: null };
    default:
      return null;
  }
}

/**
 * Angenommene Vorschläge verwerfen: Vereinigung der Folgen. `null` in der Liste (Vorschlag nicht lesbar oder Art
 * unbekannt) → Notfall auf beide Sammel-Tags.
 */
export function vorschlaegeVerwerfen(folgen: (VorschlagFolgen | null)[], grund: string): void {
  if (folgen.some((f) => f === null)) {
    sammelTagNotfall(EVENTS_CACHE_TAG, grund);
    sammelTagNotfall(ORTE_CACHE_TAG, grund);
    return;
  }
  const alle = folgen as VorschlagFolgen[];
  eventsVerwerfen(alle.flatMap((f) => f.events));
  const orte = alle.flatMap((f) => f.orte);
  if (orte.length || alle.some((f) => f.orteListe)) orteVerwerfen(orte);
  for (const b of new Set(alle.map((f) => f.bild).filter((x): x is string => !!x))) {
    revalidateTag(`event-bild-${b}`, SOFORT);
  }
}
