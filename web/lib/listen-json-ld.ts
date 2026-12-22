// Strukturierte Daten für Event-Listen (SEO-/GEO-Plan Nov. 2026, Maßnahme 7):
// ItemList der SICHTBAREN Einträge (nur Verweise – das Event-Rich-Result gehört auf die Eventseite) plus
// BreadcrumbList; EventSeries für Reihen mit Zeitraum, Ort und subEvent als Verweis auf die kommenden Termine.
import { brotkrumenJsonLd } from "./kneipen-json-ld";
import { endTag, ortJsonLd, startDatum } from "./json-ld";
import { eventPfad } from "./pfade";
import { anzeigeTitel } from "./termine";
import type { DddEvent } from "./typen";

/** Höchstzahl Einträge in einer ItemList (die Liste selbst kann länger sein). */
export const MAX_LISTE = 30;

export interface Krume { name: string; pfad: string }

/** ItemList + BreadcrumbList. Ohne Einträge keine ItemList (ein leeres ItemList wird nicht ausgezeichnet). */
export function eventListeJsonLd(siteUrl: string, name: string, krumen: Krume[], events: DddEvent[]): Record<string, unknown>[] {
  const daten: Record<string, unknown>[] = [brotkrumenJsonLd(siteUrl, krumen)];
  const liste = events.slice(0, MAX_LISTE);
  if (liste.length) {
    daten.push({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name,
      numberOfItems: liste.length,
      itemListElement: liste.map((e, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${siteUrl}${eventPfad(e)}`,
        name: anzeigeTitel(e.titel, e.ort),
      })),
    });
  }
  return daten;
}

/**
 * EventSeries einer Reihe: Name, URL, Zeitraum und Ort plus die kommenden Termine als Verweise (keine Kopie der
 * Event-Daten). Google wertet EventSeries als Event und verlangt `startDate` und `location` (Search Console 21.12.2026:
 * 369 Reihen-Seiten ungültig). Daher: Beginn = erster kommender Termin, Ende = letzter Tag des spätesten kommenden
 * Termins (entfällt, wenn ein Termin „Ende offen“ hat), Ort = Ort des nächsten Termins.
 * Ohne kommende Termine null – eine EventSeries ohne Datum und Ort wäre wieder ungültig.
 * `kommende` muss nach Datum aufsteigend sortiert sein (reiheLaden).
 */
export function reiheJsonLd(siteUrl: string, reihe: { slug: string; titel: string; ort: string }, kommende: DddEvent[]): Record<string, unknown> | null {
  const naechster = kommende[0];
  if (!naechster) return null;
  const daten: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "EventSeries",
    name: reihe.titel,
    url: `${siteUrl}/reihe/${encodeURIComponent(reihe.slug)}`,
    startDate: startDatum(naechster),
    location: ortJsonLd(naechster),
  };
  if (!kommende.some((e) => e.ende_offen)) {
    daten.endDate = kommende.map(endTag).reduce((a, b) => (b > a ? b : a));
  }
  // Nur Verweise per @id (= URL der Eventseite) – Teil-Objekte mit @type Event ohne Ort würde der
  // Rich-Results-Test als unvollständige Events melden
  daten.subEvent = kommende
    .slice(0, MAX_LISTE)
    .map((e) => ({ "@id": `${siteUrl}${eventPfad(e)}`, url: `${siteUrl}${eventPfad(e)}`, name: anzeigeTitel(e.titel, e.ort) }));
  return daten;
}
