// Strukturierte Daten für Event-Listen (SEO-/GEO-Plan Nov. 2026, Maßnahme 7):
// ItemList der SICHTBAREN Einträge (nur Verweise – das Event-Rich-Result gehört auf die Eventseite) plus
// BreadcrumbList; EventSeries für Reihen mit Zeitraum und Ort (ohne subEvent).
import { brotkrumenJsonLd } from "./kneipen-json-ld";
import { endTag, ortJsonLd, reiheUrl, startDatum } from "./json-ld";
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
 * EventSeries einer Reihe: Name, URL, Zeitraum und Ort, ohne subEvent. Rich-Results-Test 23.12.2026: Eine EventSeries
 * mit @type prüft Google nicht als Event; die „startDate/location fehlt“-Fehler der Search Console (21.12.2026, 369
 * Reihen-Seiten) kamen von den subEvent-Knoten ohne @type, die Google als eigene Events wertet (siehe unten).
 * Zeitraum und Ort bleiben, weil sie die Reihe korrekt beschreiben – jeweils nur aus nicht abgesagten Terminen
 * (Cursor-Prüfung Befund 1): Beginn und Ort = nächster stattfindender Termin; Ende = spätester letzter Tag der Termine
 * mit bekanntem Ende (Termine mit „Ende offen“ zählen nicht mit, Befund 6); ohne bekanntes Ende kein endDate.
 * Ohne stattfindenden kommenden Termin null (eine Reihe nur aus Absagen wäre falsch).
 * `kommende` muss nach Datum aufsteigend sortiert sein (reiheLaden).
 */
export function reiheJsonLd(siteUrl: string, reihe: { slug: string; titel: string; ort: string }, kommende: DddEvent[]): Record<string, unknown> | null {
  const stattfindend = kommende.filter((e) => !e.abgesagt);
  const naechster = stattfindend[0];
  if (!naechster) return null;
  const daten: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "EventSeries",
    // @id = URL der Reihenseite: superEvent der Eventseiten verweist darauf
    "@id": reiheUrl(siteUrl, reihe.slug),
    name: reihe.titel,
    url: reiheUrl(siteUrl, reihe.slug),
    startDate: startDatum(naechster),
    location: ortJsonLd(naechster, true),
  };
  const enden = stattfindend.filter((e) => !e.ende_offen).map(endTag);
  if (enden.length) daten.endDate = enden.reduce((a, b) => (b > a ? b : a));
  // Kein subEvent (Rich-Results-Test 23.12.2026): Google wertet jeden subEvent-Knoten ohne @type – auch einen reinen
  // @id-Verweis – als eigenes Event ohne startDate/location (Camden Chaos: 30 ungültige Elemente). Die Termine
  // verknüpfen sich über superEvent auf ihren Eventseiten (gleiche @id); sichtbar verlinkt sind sie auf der Seite.
  return daten;
}
