// Sitemap (Plan docs/plan-sitemap-indexierung-2026-12-11.md): reine Bausteine ohne Datenzugriff – XML-Schreiber für
// <urlset> und <sitemapindex>, die zehn Teil-Sitemaps, Inhaltsdaten für lastmod, Reihen-Zählung (E5) und die
// eindeutige Zuordnung der Events zu `events` oder `ausblick` (E3, E3a, E4). Geladen wird in lib/sitemap-gruppen.ts.
import type { MetadataRoute } from "next";
import { istAbgelaufen } from "./abgelaufen";
import { plusTage } from "./datum";
import { autorPfad, beitragPfad, istArchiviert, RUBRIKEN, rubrikPfad, type MagazinAutor, type MagazinBeitrag } from "./magazin";
import { heroFuer } from "./magazin-bilder";
import { buendeln } from "./termine";
import type { DddEvent } from "./typen";

/** Die zehn Teil-Sitemaps unter /sitemaps/<gruppe>.xml (E2) – jede Adresse steht in genau einer. */
export const SITEMAP_GRUPPEN = [
  "seiten", "tage", "stadtteile", "guides", "weihnachtsmaerkte", "orte", "magazin", "reihen", "events", "ausblick",
] as const;
export type SitemapGruppe = (typeof SITEMAP_GRUPPEN)[number];

export function istSitemapGruppe(x: string): x is SitemapGruppe {
  return (SITEMAP_GRUPPEN as readonly string[]).includes(x);
}

/** Nahe Events: so viele Tage ab heute stehen in `events` (E3; Kontrolle nach 4 Wochen, ggf. 28). */
export const EVENTS_NAH_TAGE = 60;
/** Reihen-Seiten erst ab so vielen kommenden Terminen in `reihen`; ab dann gilt für ihre Termine die Serienregel (E5, E3a). */
export const REIHE_MIN_TERMINE = 3;

export interface SitemapEintrag {
  url: string;
  lastmod?: Date;
  bilder?: string[];
  /** Nur die alte Sitemap (Schalter aus) schreibt changefreq und priority; die Teil-Sitemaps nie (E6) */
  changefreq?: string;
  priority?: number;
}

/** Einträge im Format der Next.js-Metadatei umwandeln; `altangaben` = changefreq/priority behalten (nur alte Sitemap). */
export function ausMetadaten(liste: MetadataRoute.Sitemap, altangaben: boolean): SitemapEintrag[] {
  return liste.map((e) => {
    const lastmod = e.lastModified === undefined ? undefined : new Date(e.lastModified);
    return {
      url: e.url,
      ...(lastmod && !Number.isNaN(lastmod.getTime()) ? { lastmod } : {}),
      ...(e.images?.length ? { bilder: e.images } : {}),
      ...(altangaben && e.changeFrequency ? { changefreq: e.changeFrequency } : {}),
      ...(altangaben && e.priority !== undefined ? { priority: e.priority } : {}),
    };
  });
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

function zeit(d: Date | undefined): string | null {
  return d && !Number.isNaN(d.getTime()) ? d.toISOString() : null;
}

/** <urlset> mit Bild-Erweiterung (wie die bisherige Next.js-Sitemap). */
export function urlsetXml(eintraege: SitemapEintrag[]): string {
  const z = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
  ];
  for (const e of eintraege) {
    z.push("<url>", `<loc>${esc(e.url)}</loc>`);
    for (const b of e.bilder ?? []) z.push("<image:image>", `<image:loc>${esc(b)}</image:loc>`, "</image:image>");
    const lastmod = zeit(e.lastmod);
    if (lastmod) z.push(`<lastmod>${lastmod}</lastmod>`);
    if (e.changefreq) z.push(`<changefreq>${esc(e.changefreq)}</changefreq>`);
    if (e.priority !== undefined) z.push(`<priority>${e.priority}</priority>`);
    z.push("</url>");
  }
  z.push("</urlset>");
  return `${z.join("\n")}\n`;
}

/** <sitemapindex> auf /sitemaps/<gruppe>.xml – immer alle Gruppen, auch leere (E11). */
export function indexXml(siteUrl: string, teile: { gruppe: SitemapGruppe; lastmod?: Date }[]): string {
  const z = ['<?xml version="1.0" encoding="UTF-8"?>', '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  for (const t of teile) {
    z.push("<sitemap>", `<loc>${esc(`${siteUrl}/sitemaps/${t.gruppe}.xml`)}</loc>`);
    const lastmod = zeit(t.lastmod);
    if (lastmod) z.push(`<lastmod>${lastmod}</lastmod>`);
    z.push("</sitemap>");
  }
  z.push("</sitemapindex>");
  return `${z.join("\n")}\n`;
}

/** Jüngstes erstellt_am einer Event-Menge (Inhaltsdatum), sonst undefined – nie die Uhrzeit des Abrufs. */
export function juengstes(events: { erstellt_am: string | null }[]): Date | undefined {
  let max = "";
  for (const e of events) if (e.erstellt_am && e.erstellt_am > max) max = e.erstellt_am;
  const d = max ? new Date(max) : undefined;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
}

/** Inhaltsdatum eines Events (E8): letzte Änderung eines sichtbaren Felds, ohne die Spalte das Anlagedatum. */
export function inhaltsDatum(e: { inhalt_geaendert_am?: string | null; erstellt_am: string | null }): string | null {
  return e.inhalt_geaendert_am ?? e.erstellt_am;
}

/** Jüngstes Inhaltsdatum einer Event-Menge (Hubs, Tages-, Kategorie-, Stadtteil- und Reihen-Seiten). */
export function juengstesInhalt(events: { inhalt_geaendert_am?: string | null; erstellt_am: string | null }[]): Date | undefined {
  return juengstes(events.map((e) => ({ erstellt_am: inhaltsDatum(e) })));
}

/** Jüngstes inhalt_geaendert_am einer Orte-Menge; fehlt es überall: undefined (nie aktualisiert_am, E8). */
export function juengstesOrt(orte: { inhalt_geaendert_am?: string | null }[]): Date | undefined {
  return juengstes(orte.map((o) => ({ erstellt_am: o.inhalt_geaendert_am ?? null })));
}

/** Jüngstes Datum einer Liste (Index-lastmod je Teil-Sitemap). */
export function neuestes(daten: (Date | undefined)[]): Date | undefined {
  let max: Date | undefined;
  for (const d of daten) if (d && !Number.isNaN(d.getTime()) && (!max || d > max)) max = d;
  return max;
}

/**
 * Magazin-Einträge (Plan Redaktion 5.7): nur mit Schalter; Beiträge ohne archivierte (E12), lastModified = Inhaltsdatum,
 * Bild über heroFuer (dasselbe wie og:image und Feed, Cursor-Prüfung 4 Befund 4). Rubriken und Autoren nur mit Beiträgen.
 */
export function magazinEintraege(
  siteUrl: string, verlinkt: boolean, beitraege: MagazinBeitrag[], autoren: MagazinAutor[], heute: string,
): MetadataRoute.Sitemap {
  if (!verlinkt) return [];
  const sichtbar = beitraege.filter((b) => b.veroeffentlicht_am && !istArchiviert(b, heute));
  const datum = (b: MagazinBeitrag) => new Date(b.aktualisiert_am ?? b.veroeffentlicht_am!);
  const juengster = (liste: MagazinBeitrag[]) => (liste.length ? { lastModified: new Date(Math.max(...liste.map((b) => datum(b).getTime()))) } : {});
  return [
    { url: `${siteUrl}/magazin`, ...juengster(sichtbar), changeFrequency: "daily", priority: 0.7 },
    { url: `${siteUrl}/magazin/redaktion`, changeFrequency: "monthly", priority: 0.4 },
    ...RUBRIKEN.filter((r) => sichtbar.some((b) => b.rubrik === r)).map((r) => ({
      url: `${siteUrl}${rubrikPfad(r)}`, ...juengster(sichtbar.filter((b) => b.rubrik === r)), changeFrequency: "weekly" as const, priority: 0.6,
    })),
    ...autoren.filter((a) => sichtbar.some((b) => b.autor_slug === a.slug)).map((a) => ({
      url: `${siteUrl}${autorPfad(a)}`, changeFrequency: "monthly" as const, priority: 0.4,
    })),
    ...sichtbar.map((b) => ({
      url: `${siteUrl}${beitragPfad(b)}`,
      lastModified: datum(b),
      changeFrequency: "weekly" as const,
      priority: 0.6,
      images: [`${siteUrl}${heroFuer(b).pfad}`],
    })),
  ];
}

/** Event-Kandidaten: Pool (Tag 0–60, mit laufenden) ∪ Fernpool (Tag 61–365), jede ID einmal, ungebündelt (S4). */
export function eventKandidaten(nah: DddEvent[], fern: DddEvent[]): DddEvent[] {
  const ids = new Set(nah.map((e) => e.id));
  return [...nah, ...fern.filter((e) => !ids.has(e.id))];
}

/**
 * Kommende Termine je Reihe (E5, Cursor S1): nicht abgesagt, nicht abgelaufen, aus Pool ∪ Fernpool (heute bis Tag 365),
 * mehrere Uhrzeiten am selben Tag = ein Termin (buendeln). Bewusst ohne die Termine nach Tag 365, die die Reihen-Seite zeigt.
 */
export function reihenTermine(kandidaten: DddEvent[], heute: string): Map<string, number> {
  const jeReihe = new Map<string, DddEvent[]>();
  for (const e of kandidaten) {
    if (!e.reihe || e.abgesagt || istAbgelaufen(e, heute)) continue;
    const liste = jeReihe.get(e.reihe.slug);
    if (liste) liste.push(e);
    else jeReihe.set(e.reihe.slug, [e]);
  }
  return new Map([...jeReihe].map(([slug, liste]) => [slug, buendeln(liste).length]));
}

/** Reihenfolge der Termine: Datum, dann Uhrzeit (ohne Uhrzeit zuletzt), dann ID (E3a Punkt 5, Cursor F-S5). */
export function nachTermin(a: DddEvent, b: DddEvent): number {
  if (a.datum !== b.datum) return a.datum.localeCompare(b.datum);
  if (a.uhrzeit !== b.uhrzeit) {
    if (!a.uhrzeit) return 1;
    if (!b.uhrzeit) return -1;
    return a.uhrzeit.localeCompare(b.uhrzeit);
  }
  return a.id.localeCompare(b.id);
}

export interface EventZuordnung {
  events: DddEvent[];
  ausblick: DddEvent[];
}

/**
 * Eindeutige Zuordnung je Event (E3a, Reihenfolge 1–5): abgelaufen/abgesagt → nirgends; Ausblick-Event (Tag 0–365) →
 * `ausblick`; sonst außerhalb der nahen Tage → nirgends; ohne Reihe oder Reihe unter REIHE_MIN_TERMINE → `events`; sonst
 * nur der nächste Nicht-Ausblick-Termin der Reihe (früheste Uhrzeit), und nur, wenn er in den nahen Tagen liegt.
 * Events ohne Slug haben keine Seite und fehlen.
 */
export function eventsZuordnen(o: {
  kandidaten: DddEvent[];
  /** IDs aus dem Event-Pool (Tag 0–60 inkl. laufender) */
  nahIds: ReadonlySet<string>;
  heute: string;
  istAusblick: (e: DddEvent) => boolean;
  reihenZahl: ReadonlyMap<string, number>;
  nahTage?: number;
}): EventZuordnung {
  const grenze = plusTage(o.heute, o.nahTage ?? EVENTS_NAH_TAGE);
  const ausblick: DddEvent[] = [];
  const rest: DddEvent[] = [];
  for (const e of o.kandidaten) {
    if (!e.slug || e.abgesagt || istAbgelaufen(e, o.heute)) continue;
    (o.istAusblick(e) ? ausblick : rest).push(e);
  }
  const serie = (e: DddEvent) => !!e.reihe && (o.reihenZahl.get(e.reihe.slug) ?? 0) >= REIHE_MIN_TERMINE;
  const naechster = new Map<string, DddEvent>();
  for (const e of rest) {
    if (!serie(e)) continue;
    const bisher = naechster.get(e.reihe!.slug);
    if (!bisher || nachTermin(e, bisher) < 0) naechster.set(e.reihe!.slug, e);
  }
  const events = rest.filter(
    (e) => o.nahIds.has(e.id) && e.datum <= grenze && (!serie(e) || naechster.get(e.reihe!.slug) === e),
  );
  return { events: events.sort(nachTermin), ausblick: ausblick.sort(nachTermin) };
}

/** Adresse einer Event-Seite. */
export function eventUrl(siteUrl: string, e: Pick<DddEvent, "kategorie" | "slug">): string {
  return `${siteUrl}/event/${encodeURIComponent(e.kategorie)}/${encodeURIComponent(e.slug ?? "")}`;
}
