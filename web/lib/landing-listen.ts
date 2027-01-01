// Event-Listen und Indexierungsregeln der Landingpages – eine Quelle für Seiten, Sitemap und Eventseite
// (Feinschliff-Roadmap Nov. 2026). Gleiches Fenster überall: die nächsten LANDING_TAGE Tage, gebündelt, ohne Langläufer.
import { filtern, nachZeit } from "./ableitungen";
import { BUEHNE_UNTERKATEGORIEN, istDauerangebot, istLanglaeufer, plusTage } from "./datum";
import { AUSSTELLUNGEN_TEXTE, KOSTENLOS_TEXTE, UNTERKATEGORIE_TEXTE } from "./landing-texte";
import { LANDING_TAGE, MIN_EINTRAEGE, unterkategorieGueltig } from "./landing";
import type { DddEvent, EventPool, KategorieSlug } from "./typen";

function fenster(pool: EventPool) {
  return { von: pool.heute, bis: plusTage(pool.heute, LANDING_TAGE - 1) };
}

export function kategorieEvents(pool: EventPool, kategorie: KategorieSlug): DddEvent[] {
  // Dauerangebote (Plan Dauerangebote Q2) stehen auf der Kategorieseite, aber hinter den Terminen – ihr Beginn liegt
  // in der Vergangenheit und stünde sonst jeden Tag oben
  const alle = filtern(pool.events, { ...fenster(pool), kategorie, mitDauerangeboten: true }).sort(nachZeit);
  return [...alle.filter((e) => !istDauerangebot(e)), ...alle.filter((e) => istDauerangebot(e))];
}

export function unterkategorieEvents(pool: EventPool, kategorie: KategorieSlug, unter: string): DddEvent[] {
  return kategorieEvents(pool, kategorie).filter((e) => e.unterkategorie === unter);
}

export function kostenlosEvents(pool: EventPool): DddEvent[] {
  return filtern(pool.events, { ...fenster(pool), preis: "kostenlos" }).sort(nachZeit);
}

/** Text für eine Unterkategorie-Seite, nur wenn freigegeben. */
export function unterkategorieText(kategorie: string, unter: string): string[] | null {
  return UNTERKATEGORIE_TEXTE[`${kategorie}/${unter}`] ?? null;
}

/** Indexierbar nur mit freigegebenem Text UND mindestens MIN_EINTRAEGE Events (Feinschliff-Roadmap, Paket 4). */
export function unterkategorieIndexierbar(pool: EventPool, kategorie: KategorieSlug, unter: string): boolean {
  if (!unterkategorieGueltig(kategorie, unter) || !unterkategorieText(kategorie, unter)) return false;
  return pool.quelle === "supabase" && unterkategorieEvents(pool, kategorie, unter).length >= MIN_EINTRAEGE;
}

// ---------- /ausstellungen (Plan Ausstellungen 4.5, Schritt 6) ----------

/** Spielzeiten (Bühne, Film): ein Kultur-Langläufer damit ist keine Ausstellung (Varieté-Show) – web/lib/datum.ts */
const KEINE_AUSSTELLUNG = BUEHNE_UNTERKATEGORIEN;

/**
 * Ausstellung mit Laufzeit: datum_bis nach datum UND (Unterkategorie „Ausstellungen“ ODER Kultur-Langläufer, der nicht
 * als Bühnenstück/Film einsortiert ist). Eintägige Termine mit Unterkategorie „Ausstellungen“ (Führungen, Workshops,
 * Vernissagen) haben kein „läuft bis“ und stehen in den Tageslisten (Umsetzungsnotiz D19).
 */
export function istAusstellung(e: DddEvent): boolean {
  if (e.abgesagt || !e.datum_bis || e.datum_bis <= e.datum) return false;
  if (e.unterkategorie === "ausstellungen") return true;
  return e.kategorie === "kultur" && istLanglaeufer(e) && !KEINE_AUSSTELLUNG.has(e.unterkategorie ?? "");
}

/**
 * Ausstellungen auf /ausstellungen: laufend (Beginn ≤ heute ≤ Ende) oder Beginn in den nächsten LANDING_TAGE Tagen.
 * Erst die laufenden – die bald endenden zuerst, „Ende offen“ dahinter (4.8) –, dann die kommenden nach Eröffnung.
 * Aus pool.events (gebündelt, wie die anderen Landingpages); Abgesagtes fällt raus.
 */
export function ausstellungenListe(pool: EventPool): { laufend: DddEvent[]; bald: DddEvent[] } {
  const bis = plusTage(pool.heute, LANDING_TAGE - 1);
  const alle = pool.events.filter((e) => istAusstellung(e) && e.datum_bis! >= pool.heute && e.datum <= bis);
  const titel = (a: DddEvent, b: DddEvent) => a.titel.localeCompare(b.titel, "de");
  const laufend = alle
    .filter((e) => e.datum <= pool.heute)
    .sort((a, b) => Number(!!a.ende_offen) - Number(!!b.ende_offen) || a.datum_bis!.localeCompare(b.datum_bis!) || titel(a, b));
  const bald = alle.filter((e) => e.datum > pool.heute).sort((a, b) => a.datum.localeCompare(b.datum) || titel(a, b));
  return { laufend, bald };
}

export function ausstellungenIndexierbar(pool: EventPool): boolean {
  const { laufend, bald } = ausstellungenListe(pool);
  return AUSSTELLUNGEN_TEXTE.length > 0 && pool.quelle === "supabase" && laufend.length + bald.length >= MIN_EINTRAEGE;
}

export function kostenlosIndexierbar(pool: EventPool): boolean {
  return KOSTENLOS_TEXTE.length > 0 && pool.quelle === "supabase" && kostenlosEvents(pool).length >= MIN_EINTRAEGE;
}
