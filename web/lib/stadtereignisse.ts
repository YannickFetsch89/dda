// Stadtereignisse für das Band über den Highlights (Plan docs/plan-ausblick-highlights-2026-12-18.md, E12, E22 c):
// Rheinkirmes, Japan-Tag, Karneval, Weihnachtsmärkte … – Pflege im Admin, Tabelle stadtereignisse (SQL Schritt 0).
// Ein Termin steht nur mit Beleg (termin_belegt), sonst „Termin folgt“. Das Band zählt nicht zu den 12 Highlights.
// Laden: gecacht, jeder Fehler (auch die fehlende Tabelle vor dem SQL) ergibt eine leere Liste und eine Log-Zeile.
import { cacheLife, cacheTag } from "next/cache";
import { kurzDatum, tagKurz } from "./datum";
import { eventPfad } from "./pfade";
import { guideGesperrt } from "./guide-schalter";
import { leseClient } from "./supabase-server";
import type { AusblickEintrag } from "./ausblick";

export const STADTEREIGNISSE_CACHE_TAG = "stadtereignisse";

export interface Stadtereignis {
  id: string;
  name: string;
  kategorie: string | null;
  /** YYYY-MM */
  monat: string;
  datum_von: string | null;
  datum_bis: string | null;
  termin_belegt: boolean;
  ort: string | null;
  beschreibung: string | null;
  website: string | null;
  link_intern: string | null;
}

/** Ein Eintrag im Band eines Monats – nur öffentliche, fertig formatierte Felder (Client-Komponente). */
export interface BandEintrag {
  id: string;
  name: string;
  /** „Sa 13.06.“, „03.–12.07.“ oder „Termin folgt“ */
  wann: string;
  ort: string | null;
  /** interner Pfad (Event-Seite, Guide) oder https-Adresse; null = kein Link */
  href: string | null;
  extern: boolean;
  /** Termin belegt und vollständig → exportierbar (E19, später) */
  belegt: boolean;
}

const SPALTEN = "id, name, kategorie, monat, datum_von, datum_bis, termin_belegt, ort, beschreibung, website, link_intern";
// Fehler der neuen Highlights-Abfragen (vor allem: SQL noch nicht ausgeführt): nicht KURZ, denn Caches unter 5 Minuten
// gelten beim Vorab-Rendern als Laufzeitdaten – /ausblick und die Sitemap ließen sich dann nicht mehr vorab bauen
const FEHLT_NOCH = { stale: 60, revalidate: 300, expire: 900 };
const NORMAL = { stale: 300, revalidate: 900, expire: 3600 };

export async function stadtereignisseLaden(): Promise<Stadtereignis[]> {
  "use cache";
  cacheTag(STADTEREIGNISSE_CACHE_TAG);
  const client = leseClient();
  if (!client) {
    cacheLife(FEHLT_NOCH);
    return [];
  }
  try {
    // RLS: anon liest nur aktive Zeilen
    const { data, error } = await client.from("stadtereignisse").select(SPALTEN).eq("aktiv", true).order("monat").range(0, 499);
    if (error) {
      console.error(`Stadtereignisse nicht ladbar (Band leer): ${error.message}`);
      cacheLife(FEHLT_NOCH);
      return [];
    }
    cacheLife(NORMAL);
    return (data ?? []) as Stadtereignis[];
  } catch (err) {
    console.error(`Stadtereignisse nicht ladbar (Band leer): ${err instanceof Error ? err.message : err}`);
    cacheLife(FEHLT_NOCH);
    return [];
  }
}

/** „Termin folgt“, ein Tag („Sa 13.06.“) oder eine Spanne („03.–12.07.“, über Monatsgrenzen „30.06.–02.07.“). */
export function wannText(s: Pick<Stadtereignis, "termin_belegt" | "datum_von" | "datum_bis">): string {
  if (!s.termin_belegt || !s.datum_von) return "Termin folgt";
  if (!s.datum_bis || s.datum_bis === s.datum_von) return tagKurz(s.datum_von);
  const von = kurzDatum(s.datum_von);
  const bis = kurzDatum(s.datum_bis);
  return s.datum_von.slice(0, 7) === s.datum_bis.slice(0, 7) ? `${von.slice(0, 3)}–${bis}` : `${von}–${bis}`;
}

/** Monate (YYYY-MM), in denen ein Ereignis steht: belegte Spanne, sonst sein Monat. Höchstens 12 Monate. */
export function ereignisMonate(s: Pick<Stadtereignis, "monat" | "termin_belegt" | "datum_von" | "datum_bis">): string[] {
  if (!s.termin_belegt || !s.datum_von) return [s.monat];
  const bis = (s.datum_bis ?? s.datum_von).slice(0, 7);
  const monate: string[] = [];
  let [j, m] = s.datum_von.slice(0, 7).split("-").map(Number);
  while (monate.length < 12) {
    const schluessel = `${j}-${String(m).padStart(2, "0")}`;
    monate.push(schluessel);
    if (schluessel >= bis) break;
    m += 1;
    if (m > 12) { m = 1; j += 1; }
  }
  return monate;
}

const normal = (t: string) =>
  t.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, " ").trim();

/**
 * Kurzer Kern eines langen Namens für den Abgleich mit Event-Titeln (Cursor-Prüfung Befund 4): Teil vor Klammer,
 * Schrägstrich oder Gedankenstrich, ohne führende Ordnungszahl und ohne „Düsseldorf(er)“/„NRW“.
 * „Japan-Tag Düsseldorf/NRW“ → „japan tag“, „25. Düsseldorfer Frankreichfest“ → „frankreichfest“.
 * Kürzer als 6 Zeichen (z. B. „Art“, „boot“, „CSD“) → null, damit kein allgemeines Wort trifft.
 */
export function kernName(name: string): string | null {
  const vorne = name.split(/\s*[(/]|\s+[–-]\s+/)[0].replace(/^\s*\d+\.\s*/, "");
  const kern = normal(vorne)
    .split(" ")
    .filter((w) => !["dusseldorf", "dusseldorfer", "nrw"].includes(w))
    .join(" ");
  return kern.length >= 6 ? kern : null;
}

/**
 * Ziel des Band-Eintrags (E12): ein passendes echtes Event (Name im Titel, Termin in der belegten Spanne), sonst der
 * interne Link (Guide), sonst die Website. Der Weihnachtsmarkt-Guide nur, solange er verlinkt ist (Schalter).
 */
export function bandZiel(s: Stadtereignis, eintraege: readonly AusblickEintrag[]): { href: string | null; extern: boolean } {
  const name = normal(s.name);
  const namen = [...new Set([name.length >= 4 ? name : null, kernName(s.name)].filter((n): n is string => !!n))];
  if (s.termin_belegt && s.datum_von && namen.length) {
    const bis = s.datum_bis ?? s.datum_von;
    const passt = (titel: string) => namen.some((n) => ` ${normal(titel)} `.includes(` ${n} `));
    const treffer = eintraege.find((x) => x.e.datum >= s.datum_von! && x.e.datum <= bis && passt(x.e.titel));
    if (treffer) return { href: eventPfad(treffer.e), extern: false };
  }
  const intern = s.link_intern && /^\/[a-z0-9/_-]*$/.test(s.link_intern) ? s.link_intern : null;
  // Guide außerhalb der Saison (Weihnachtsmärkte, auch /guides/…): kein interner Link, ggf. Website (Cursor WM-1)
  if (intern && !guideGesperrt(intern)) return { href: intern, extern: false };
  if (s.website && /^https:\/\//.test(s.website)) return { href: s.website, extern: true };
  return { href: null, extern: false };
}

/**
 * Band je Monat ab dem aktuellen Monat (`heute`), höchstens 12 Monate. Vergangene belegte Ereignisse fallen weg,
 * „Termin folgt“ im laufenden Monat bleibt stehen. Sortierung: belegte nach Datum, dann „Termin folgt“ nach Name.
 */
export function bandJeMonat(liste: readonly Stadtereignis[], heute: string, eintraege: readonly AusblickEintrag[] = []): Record<string, BandEintrag[]> {
  const ab = heute.slice(0, 7);
  const ergebnis: Record<string, (BandEintrag & { sort: string })[]> = {};
  for (const s of liste) {
    if (s.termin_belegt && s.datum_von && (s.datum_bis ?? s.datum_von) < heute) continue;
    const ziel = bandZiel(s, eintraege);
    const eintrag = {
      id: s.id,
      name: s.name,
      wann: wannText(s),
      ort: s.ort,
      href: ziel.href,
      extern: ziel.extern,
      belegt: !!(s.termin_belegt && s.datum_von),
      sort: s.termin_belegt && s.datum_von ? `0${s.datum_von}` : `1${s.name}`,
    };
    for (const m of ereignisMonate(s)) {
      if (m < ab) continue;
      (ergebnis[m] ??= []).push(eintrag);
    }
  }
  return Object.fromEntries(
    Object.entries(ergebnis).map(([m, l]) => [m, l.sort((a, b) => a.sort.localeCompare(b.sort, "de")).map(({ id, name, wann, ort, href, extern, belegt }) => ({ id, name, wann, ort, href, extern, belegt }))]),
  );
}
