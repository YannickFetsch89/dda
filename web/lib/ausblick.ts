// Ausblick (Plan docs/plan-quellen-ausbau-2026-11-23.md, 6.1/6.4, Schritt W2): große Events von Tag 61 bis 365.
// Seite /ausblick und Startseiten-Box. Aus dem Fernpool nur Quellen mit Rang 1–2 (Haus, Ticketverkauf), nur Orte mit
// eigener Ortsseite und nur große Events (Grundstufe 3 der Startseite: Zugpferd-Häuser, Zugpferd-Titel, Heimspiele;
// ohne Stammformate). Gleicher Titel am gleichen Ort wird ein Eintrag („6 Termine bis 14.03.“). Eingegrenzt nach der
// Browser-Prüfung vom 25.11.2026: der breite Filter ließ 1.085 Karten durch, darunter Kurse und Kindertheater.
// Die Suche auf /entdecken und die Ortsseiten nutzen den Fernpool ohne diesen Filter.
import { grundstufe, istKleinformat, istStamm, nachBeliebtheit } from "./ableitungen";
import { eventPoolLaden, fernPoolLaden } from "./daten";
import { kurzDatum, monatName } from "./datum";
import { rangGespeichert, TICKETVERKAUF } from "./quellen-rang";
import { grosseOrtIdsLaden, spielstaettenLaden } from "./spielstaetten-daten";
import { basisTitel, norm } from "./termine";
import type { DddEvent } from "./typen";

/** Einträge der Startseiten-Box (Q10) */
export const AUSBLICK_BOX = 6;

/** Ein Eintrag im Ausblick: erster Termin (Karte, Link) und Zahl der Termine dieses Titels am selben Ort. */
export interface AusblickEintrag {
  e: DddEvent;
  termine: number;
  /** Datum des letzten Termins (gleich e.datum bei einem Termin) */
  bis: string;
}

function nachDatum(a: DddEvent, b: DddEvent): number {
  return a.datum.localeCompare(b.datum) || (a.uhrzeit ?? "").localeCompare(b.uhrzeit ?? "") || a.titel.localeCompare(b.titel);
}

/**
 * Eigenes Bild (Plan Highlights E18): `bild_url` gesetzt und kein Symbolbild aus web/public/fallback/. Das Symbolbild
 * ist nur ein Anzeige-Ersatz (lib/symbolbild.ts) und steht praktisch nie in `bild_url`.
 */
export function hatEigenesBild(e: Pick<DddEvent, "bild_url">): boolean {
  const b = e.bild_url?.trim();
  return !!b && !b.startsWith("/fallback/") && !b.includes("/fallback/");
}

/**
 * Großes Event: Grundstufe 3 (Zugpferd-Haus, Zugpferd-Titel, Heimspiel) oder ein Haus der Größenklasse L/XL
 * (Plan Highlights E23) – dort ohne Kleinformat und ohne Szene-Format (Grundstufe 1).
 */
function istGross(e: DddEvent, grosseOrtIds: ReadonlySet<string>): boolean {
  const stufe = grundstufe(e);
  if (stufe === 3) return true;
  return stufe === 2 && !!e.ort_id && grosseOrtIds.has(e.ort_id) && !istKleinformat(e);
}

/**
 * Gehört ein Event zum Ausblick? Nicht abgesagt, Rang ≤ 2, Ort mit Ortsseite, großes Event (istGross), kein
 * Stammformat, eigenes Bild (E18). Dieselbe Regel für die Seite /ausblick, die Startseiten-Box und die Teil-Sitemap
 * `ausblick` (Plan Sitemap-Indexierung E4) – ändert sich die Regel hier, ändert sich die Sitemap mit.
 * `grosseOrtIds`: Häuser der Klasse L/XL (grosseOrtIdsLaden); leer = Verhalten wie vor E23.
 */
export function istAusblickEvent(e: DddEvent, ortIds: ReadonlySet<string>, grosseOrtIds: ReadonlySet<string> = new Set()): boolean {
  return (
    !e.abgesagt &&
    rangGespeichert(e) <= TICKETVERKAUF &&
    !!e.ort_id &&
    ortIds.has(e.ort_id) &&
    istGross(e, grosseOrtIds) &&
    !istStamm(e) &&
    hatEigenesBild(e)
  );
}

/** Auswahl für den Ausblick (istAusblickEvent), nach Datum. */
export function ausblickAuswahl(events: DddEvent[], ortIds: ReadonlySet<string>, grosseOrtIds: ReadonlySet<string> = new Set()): DddEvent[] {
  return events.filter((e) => istAusblickEvent(e, ortIds, grosseOrtIds)).sort(nachDatum);
}

/** Gleicher Titel (ohne Uhrzeit im Titel, normalisiert) am gleichen Ort → ein Eintrag mit dem ersten Termin. */
export function ausblickBuendeln(events: DddEvent[]): AusblickEintrag[] {
  const gruppen = new Map<string, AusblickEintrag>();
  for (const e of [...events].sort(nachDatum)) {
    const schluessel = `${e.ort_id ?? norm(e.ort)}|${norm(basisTitel(e.titel))}`;
    const g = gruppen.get(schluessel);
    if (!g) gruppen.set(schluessel, { e, termine: 1, bis: e.datum });
    else {
      g.termine += 1;
      if (e.datum > g.bis) g.bis = e.datum;
    }
  }
  return [...gruppen.values()];
}

/** Hinweis unter der Karte bei mehreren Terminen, sonst null. */
export function termineHinweis(x: AusblickEintrag): string | null {
  if (x.termine < 2) return null;
  return x.bis === x.e.datum ? `${x.termine} Termine an diesem Tag` : `${x.termine} Termine bis ${kurzDatum(x.bis)}`;
}

/**
 * Monate der Ausblick-Seite. Laufende Termine (Beginn vor heute, z. B. eine Ausstellung seit November) stehen im
 * aktuellen Monat, nicht unter ihrem Startmonat – die Seite zeigt erst ab heute (Plan Ausblick-Highlights E2).
 */
export function ausblickMonate(events: DddEvent[], heute: string): { schluessel: string; monat: string; termine: DddEvent[] }[] {
  const gruppen = new Map<string, DddEvent[]>();
  for (const e of events) {
    const m = (e.datum < heute ? heute : e.datum).slice(0, 7);
    gruppen.set(m, [...(gruppen.get(m) ?? []), e]);
  }
  return [...gruppen.keys()].sort().map((m) => ({ schluessel: m, monat: monatName(`${m}-01`), termine: gruppen.get(m)! }));
}

/**
 * Startseiten-Box: höchstens ein Eintrag je Haus, über die Monate verteilt (reihum, je Monat der beliebteste
 * noch freie Eintrag; Events mit eigenem Bild zuerst, über nachBeliebtheit), danach nach Datum.
 */
export function ausblickBox(eintraege: AusblickEintrag[], anzahl = AUSBLICK_BOX, nachRang = true, heute?: string): AusblickEintrag[] {
  const monate = new Map<string, AusblickEintrag[]>();
  for (const x of eintraege) {
    // Laufende Termine zählen zum aktuellen Monat, wie auf der Seite (ausblickMonate, Cursor-Prüfung Befund 2)
    const m = (heute && x.e.datum < heute ? heute : x.e.datum).slice(0, 7);
    const liste = monate.get(m);
    if (liste) liste.push(x);
    else monate.set(m, [x]);
  }
  // nachRang = false: Reihenfolge der Eingabe behalten (Stadt-Highlights kommen schon nach Highlight-Wert, E17)
  const reihen = [...monate.keys()].sort().map((m) => (nachRang ? monate.get(m)!.sort((a, b) => nachBeliebtheit(a.e, b.e)) : monate.get(m)!));
  const haeuser = new Set<string>();
  const auswahl: AusblickEintrag[] = [];
  let weiter = true;
  while (auswahl.length < anzahl && weiter) {
    weiter = false;
    for (const reihe of reihen) {
      if (auswahl.length >= anzahl) break;
      const i = reihe.findIndex((x) => !haeuser.has(x.e.ort_id ?? norm(x.e.ort)));
      if (i < 0) continue;
      const [x] = reihe.splice(i, 1);
      haeuser.add(x.e.ort_id ?? norm(x.e.ort));
      auswahl.push(x);
      weiter = true;
    }
  }
  return auswahl.sort((a, b) => nachDatum(a.e, b.e));
}

/** Kategorien, die im Ausblick vorkommen (für die Filter-Chips), in der Reihenfolge der Häufigkeit. */
export function ausblickKategorien(eintraege: AusblickEintrag[]): { slug: string; anzahl: number }[] {
  const zaehler = new Map<string, number>();
  for (const { e } of eintraege) zaehler.set(e.kategorie, (zaehler.get(e.kategorie) ?? 0) + 1);
  return [...zaehler].map(([slug, anzahl]) => ({ slug, anzahl })).sort((a, b) => b.anzahl - a.anzahl || a.slug.localeCompare(b.slug));
}

/**
 * Events für den Ausblick ab heute (Plan Highlights E2, Schritt 2b): Nahpool (Tag 0–60) und Fernpool (Tag 61–365),
 * ohne Dubletten. Beispieldaten des Nahpools (Supabase-Fehler) zählen nie – der Ausblick zeigt dann nur den Fernpool.
 */
export function ausblickPool(nah: { events: DddEvent[]; quelle: string }, fern: { events: DddEvent[] }): DddEvent[] {
  const gesehen = new Set<string>();
  const liste: DddEvent[] = [];
  for (const e of [...(nah.quelle === "supabase" ? nah.events : []), ...fern.events]) {
    if (gesehen.has(e.id)) continue;
    gesehen.add(e.id);
    liste.push(e);
  }
  return liste;
}

/**
 * Lädt den Ausblick ab heute: Nah- und Fernpool (eigene Caches; Fernpool bei Fehler leer – nie Beispieldaten), die
 * aktiven Spielstätten (Orte mit Seite unter /orte) und die großen Häuser (E23). `heute` für Monats-Labels, `letzter`
 * für den Seitentitel („bis <Monat Jahr>“).
 */
export async function ausblickLaden(): Promise<{ heute: string; eintraege: AusblickEintrag[]; letzter: string | null }> {
  const [nah, fern, { orte }, gross] = await Promise.all([eventPoolLaden(), fernPoolLaden(), spielstaettenLaden(), grosseOrtIdsLaden()]);
  const events = ausblickAuswahl(ausblickPool(nah, fern), new Set(orte.map((o) => o.id)), new Set(gross));
  return { heute: fern.heute, eintraege: ausblickBuendeln(events), letzter: events.length ? events[events.length - 1].datum : null };
}
