// Teil-Sitemaps laden (Plan docs/plan-sitemap-indexierung-2026-12-11.md, E2–E9): je Gruppe nur die Daten, die sie
// braucht, aus den gecachten Ladefunktionen. Ladefehler werfen SitemapLadeFehler – die Route antwortet dann 503 statt
// einer leeren Liste (E9, Cursor S6/F-S1). Eine korrekt leere Gruppe (Weihnachtsmärkte nach der Saison, Magazin ohne
// Beiträge) liefert dagegen eine leere Liste mit HTTP 200.
import type { MetadataRoute } from "next";
import { istAusblickEvent } from "@/lib/ausblick";
import { clubIndexierbar, eigeneClubSeite, istSichtbarerClub } from "@/lib/clubs";
import { clubKanonischerPfad } from "@/lib/clubs-json-ld";
import { eventPoolLaden, fernPoolLaden } from "@/lib/daten";
import { findetStatt, plusTage, zeitraumAuflösen } from "@/lib/datum";
import { hubOrteMitStatus, orteImStadtteil, stadtteileImHub } from "@/lib/guide-stadtteile";
import { KATEGORIEN } from "@/lib/kategorien";
import { GUIDE_HUBS, LANDING_TAGE, MIN_EINTRAEGE, guideStadtteilPfad, stadtteilPfad, unterkategoriePfad, type GuideHub } from "@/lib/landing";
import {
  ausstellungenIndexierbar,
  ausstellungenListe,
  kostenlosEvents,
  kostenlosIndexierbar,
  unterkategorieEvents,
  unterkategorieIndexierbar,
} from "@/lib/landing-listen";
import { autorenLadenMitStatus, beitraegeLadenMitStatus, magazinHeute } from "@/lib/magazin-daten";
import { clubOrteLadenMitStatus, ortBildUrl, orteLadenMitStatus } from "@/lib/orte";
import { MAGAZIN_VERLINKT } from "@/lib/schalter";
import {
  ausMetadaten, eventKandidaten, eventsZuordnen, eventUrl, juengstesInhalt, juengstesOrt, magazinEintraege, neuestes,
  REIHE_MIN_TERMINE, reihenTermine, SITEMAP_GRUPPEN, type EventZuordnung, type SitemapEintrag, type SitemapGruppe,
} from "@/lib/sitemap";
import { ortIndexierbar } from "@/lib/spielplaetze";
import { spielplaetzeLadenMitStatus } from "@/lib/spielplaetze-daten";
import { spielplatzPfad } from "@/lib/spielplaetze-json-ld";
import { profil as spielstaettenProfil } from "@/lib/spielstaetten";
import { grosseOrtIdsLaden, indexierbareOrte, kommendeJeOrt, ortZeileAbfragen, spielstaettenLaden } from "@/lib/spielstaetten-daten";
import { BEZIRKE } from "@/lib/stadtteile";
import { istIndexierbar as wmIndexierbar, wmPfad } from "@/lib/weihnachtsmaerkte";
import { weihnachtsmaerkteLadenMitStatus } from "@/lib/weihnachtsmaerkte-daten";
import { ortPfad } from "@/components/ort-karten";
import type { DddEvent, EventPool } from "@/lib/typen";

export const SITE_URL = process.env.SITE_URL ?? "https://diesdas.events";

/** Daten einer Teil-Sitemap nicht ladbar (Supabase-Fehler, kein Client, Beispieldaten) → HTTP 503 (E9). */
export class SitemapLadeFehler extends Error {}

function pruefen(fehler: unknown, was: string): void {
  if (fehler) throw new SitemapLadeFehler(`${was} nicht ladbar`);
}

const mit = (d: Date | undefined) => (d ? { lastmod: d } : {});

/** Laufende und kommende Ausstellungen in einer Liste (für lastmod von /ausstellungen) */
const alleAusstellungen = (pool: EventPool): DddEvent[] => Object.values(ausstellungenListe(pool)).flat();

/** Event-Pool (Tag 0–60): Fehler oder Beispieldaten → 503. */
async function poolLaden(): Promise<EventPool> {
  const pool = await eventPoolLaden();
  pruefen(pool.fehler || pool.quelle !== "supabase", "Event-Pool");
  return pool;
}

async function fernLaden(): Promise<EventPool> {
  const fern = await fernPoolLaden();
  pruefen(fern.fehler, "Fernpool");
  return fern;
}

/** Reihen-Zählung (E5) aus Pool ∪ Fernpool – braucht keine Spielstätten (E9: `reihen` nur Pool/Fernpool, Cursor C1). */
async function reihenDaten(): Promise<{ pool: EventPool; reihenZahl: Map<string, number>; kandidaten: DddEvent[] }> {
  const [pool, fern] = await Promise.all([poolLaden(), fernLaden()]);
  const kandidaten = eventKandidaten(pool.alle, fern.alle);
  return { pool, reihenZahl: reihenTermine(kandidaten, pool.heute), kandidaten };
}

/** Zuordnung der Events (E3, E3a, E4) – für `events` und `ausblick`; Spielstätten-Fehler → 503 (istAusblickEvent). */
async function eventDaten(): Promise<{ zuordnung: EventZuordnung }> {
  const [{ pool, reihenZahl, kandidaten }, stand, gross] = await Promise.all([reihenDaten(), spielstaettenLaden(), grosseOrtIdsLaden()]);
  pruefen(stand.fehler, "Spielstätten");
  const ortIds = new Set(stand.orte.map((o) => o.id));
  const grosseOrtIds = new Set(gross); // Fehler → leer, kein 503 (Plan Highlights E23, Cursor 37)
  const zuordnung = eventsZuordnen({
    kandidaten,
    nahIds: new Set(pool.alle.map((e) => e.id)),
    heute: pool.heute,
    istAusblick: (e) => istAusblickEvent(e, ortIds, grosseOrtIds),
    reihenZahl,
  });
  return { zuordnung };
}

/** Größe der Startmenge je umgestellter Route (Plan Crawl-Geschwindigkeit E2, Schritt 2 Punkt 12). */
export const STARTMENGE_MAX = 50;

/** Erste Einträge einer Event-Liste der Sitemap (schon nach Termin sortiert) als Parameter der Event-Route. */
export function eventStartmengeAus(events: DddEvent[], max = STARTMENGE_MAX): { kategorie: string; slug: string }[] {
  return events.filter((e) => !!e.slug).slice(0, max).map((e) => ({ kategorie: e.kategorie, slug: e.slug! }));
}

/**
 * Startmenge der Event-Route (generateStaticParams, E2): die nächsten Events aus DERSELBEN Zuordnung wie die Teil-Sitemap
 * `events` – sonst entstünden beim Build Seiten unter Adressen, die der Proxy weiterleitet. Kein Ersatz-Satz: nicht
 * ladbar → wirft, der Build scheitert, die laufende Website bleibt (Cursor N4).
 */
export async function eventStartmenge(): Promise<{ kategorie: string; slug: string }[]> {
  const satz = eventStartmengeAus((await eventDaten()).zuordnung.events);
  if (!satz.length) throw new SitemapLadeFehler("Startmenge der Event-Seiten leer");
  return satz;
}

const eventEintrag = (e: DddEvent): SitemapEintrag => ({ url: eventUrl(SITE_URL, e), ...mit(juengstesInhalt([e])) });

async function seiten(): Promise<SitemapEintrag[]> {
  const pool = await poolLaden();
  const zwischen = (von: string, bis: string) => pool.alle.filter((e) => findetStatt(e, von, bis, true));
  const amTag = (tag: string) => zwischen(tag, tag);
  const imZeitraum = (key?: string) => {
    const z = zeitraumAuflösen(key, pool.heute);
    return zwischen(z.von, z.bis);
  };
  const bis = plusTage(pool.heute, LANDING_TAGE - 1);
  const landing = (filter: (e: DddEvent) => boolean) => pool.events.filter((e) => findetStatt(e, pool.heute, bis) && filter(e));
  return [
    { url: `${SITE_URL}/`, ...mit(juengstesInhalt(imZeitraum(undefined))) },
    { url: `${SITE_URL}/heute`, ...mit(juengstesInhalt(amTag(pool.heute))) },
    { url: `${SITE_URL}/morgen`, ...mit(juengstesInhalt(amTag(plusTage(pool.heute, 1)))) },
    { url: `${SITE_URL}/entdecken`, ...mit(juengstesInhalt(imZeitraum("woche"))) },
    { url: `${SITE_URL}/wochenende`, ...mit(juengstesInhalt(imZeitraum("wochenende"))) },
    { url: `${SITE_URL}/ausblick` },
    { url: `${SITE_URL}/event-melden` },
    { url: `${SITE_URL}/ueber` },
    ...KATEGORIEN.flatMap((k) => {
      const ev = landing((e) => e.kategorie === k.slug);
      return ev.length >= MIN_EINTRAEGE ? [{ url: `${SITE_URL}/kategorie/${k.slug}`, ...mit(juengstesInhalt(ev)) }] : [];
    }),
    ...KATEGORIEN.flatMap((k) =>
      k.unterkategorien
        .filter((u) => unterkategorieIndexierbar(pool, k.slug, u.slug))
        .map((u) => ({ url: `${SITE_URL}${unterkategoriePfad(k.slug, u.slug)}`, ...mit(juengstesInhalt(unterkategorieEvents(pool, k.slug, u.slug))) })),
    ),
    ...(kostenlosIndexierbar(pool) ? [{ url: `${SITE_URL}/kostenlos`, ...mit(juengstesInhalt(kostenlosEvents(pool))) }] : []),
    // /ausstellungen (Plan Ausstellungen 4.5): nur indexierbar ab MIN_EINTRAEGE, lastModified aus dem Inhalt
    ...(ausstellungenIndexierbar(pool) ? [{ url: `${SITE_URL}/ausstellungen`, ...mit(juengstesInhalt(alleAusstellungen(pool))) }] : []),
  ];
}

async function tage(): Promise<SitemapEintrag[]> {
  const pool = await poolLaden();
  return Array.from({ length: 14 }, (_, i) => {
    const tag = plusTage(pool.heute, i);
    return { url: `${SITE_URL}/tag/${tag}`, ...mit(juengstesInhalt(pool.alle.filter((e) => findetStatt(e, tag, tag, true)))) };
  });
}

async function stadtteile(): Promise<SitemapEintrag[]> {
  const pool = await poolLaden();
  const woche = zeitraumAuflösen("woche", pool.heute);
  const bis = plusTage(pool.heute, LANDING_TAGE - 1);
  return [
    { url: `${SITE_URL}/stadtteile`, ...mit(juengstesInhalt(pool.alle.filter((e) => findetStatt(e, woche.von, woche.bis, true)))) },
    ...BEZIRKE.flatMap((b) => b.stadtteile).flatMap((st) => {
      const ev = pool.events.filter((e) => findetStatt(e, pool.heute, bis) && e.stadtteil === st);
      return ev.length >= MIN_EINTRAEGE ? [{ url: `${SITE_URL}${stadtteilPfad(st)}`, ...mit(juengstesInhalt(ev)) }] : [];
    }),
  ];
}

async function guides(): Promise<SitemapEintrag[]> {
  const hubs = Object.keys(GUIDE_HUBS) as GuideHub[];
  const [orteS, clubsS, spielS, ...hubS] = await Promise.all([
    orteLadenMitStatus(["restaurant", "imbiss", "cafe", "kneipe"]), clubOrteLadenMitStatus(), spielplaetzeLadenMitStatus(),
    ...hubs.map((h) => hubOrteMitStatus(h)),
  ]);
  pruefen(orteS.fehler || clubsS.fehler || spielS.fehler || hubS.some((h) => h.fehler), "Guide-Orte");
  const orte = orteS.liste;
  // Guide-Stadtteilseiten wie bisher unabhängig davon, ob Restaurants geladen sind
  const guideStadtteile: SitemapEintrag[] = hubs.flatMap((h, i) =>
    stadtteileImHub(h, hubS[i].liste).map((x) => ({
      url: `${SITE_URL}${guideStadtteilPfad(h, x.stadtteil)}`,
      ...mit(juengstesOrt(orteImStadtteil(hubS[i].liste, x.stadtteil))),
    })),
  );
  if (!orte.length) return guideStadtteile;
  const clubsAlle = clubsS.liste.filter(istSichtbarerClub);
  const spielplaetzeAlle = spielS.liste;
  const kneipen = orte.filter((o) => o.typ === "kneipe");
  const restaurants = orte.filter((o) => o.typ !== "kneipe");
  // Club-Hub: nur Club-Seiten, die selbst kanonisch und indexierbar sind (wie bisher)
  const clubs = clubsAlle.filter((o) => eigeneClubSeite(o) && clubIndexierbar(o));
  return [
    { url: `${SITE_URL}/guides`, ...mit(juengstesOrt([...orte, ...clubsAlle, ...spielplaetzeAlle])) },
    { url: `${SITE_URL}/guides/restaurants-cafes`, ...mit(juengstesOrt(restaurants)) },
    ...(kneipen.length ? [{ url: `${SITE_URL}/guides/kneipen-bars`, ...mit(juengstesOrt(kneipen)) }] : []),
    ...(clubsAlle.length ? [{ url: `${SITE_URL}/guides/clubs`, ...mit(juengstesOrt(clubsAlle)) }] : []),
    ...(spielplaetzeAlle.length ? [{ url: `${SITE_URL}/guides/spielplaetze`, ...mit(juengstesOrt(spielplaetzeAlle)) }] : []),
    ...[
      ...orte.map((o) => ({ o, pfad: ortPfad(o) })),
      ...clubs.map((o) => ({ o, pfad: clubKanonischerPfad(o) })),
      ...spielplaetzeAlle.filter(ortIndexierbar).map((o) => ({ o, pfad: spielplatzPfad(o) })),
    ].map(({ o, pfad }) => ({ url: `${SITE_URL}${pfad}`, ...mit(juengstesOrt([o])) })),
    ...guideStadtteile,
  ];
}

async function weihnachtsmaerkte(): Promise<SitemapEintrag[]> {
  const s = await weihnachtsmaerkteLadenMitStatus();
  pruefen(s.fehler, "Weihnachtsmärkte");
  if (!s.liste.length) return [];
  // Hub immer, Details nur indexierbar; kein Saisonende-Ausschluss (Plan Weihnachtsmärkte E10). Bilder wie bisher.
  return [
    { url: `${SITE_URL}/guides/weihnachtsmaerkte`, ...mit(juengstesOrt(s.liste)), bilder: [`${SITE_URL}/guides/weihnachtsmaerkte.webp`] },
    ...s.liste.filter(wmIndexierbar).map((o) => ({
      url: `${SITE_URL}${wmPfad(o)}`,
      ...mit(juengstesOrt([o])),
      bilder: [`${SITE_URL}${ortBildUrl(o) ?? "/guides/weihnachtsmaerkte.webp"}`],
    })),
  ];
}

async function orte(): Promise<SitemapEintrag[]> {
  const [stand, zaehlung] = await Promise.all([spielstaettenLaden(), kommendeJeOrt()]);
  pruefen(stand.fehler || zaehlung.fehler, "Spielstätten");
  if (!stand.orte.length) return [];
  const hausIds = [...new Set(stand.orte.map((o) => o.parentId).filter((x): x is string => !!x))];
  const haeuser = await Promise.all(hausIds.map((id) => ortZeileAbfragen(id)));
  pruefen(haeuser.some((h) => h.fehler), "Häuser der Spielstätten");
  const hausAdresse = new Map(hausIds.map((id, i) => {
    const h = haeuser[i].ort;
    return [id, !!h && (h.typ === "spielstaette" ? spielstaettenProfil(h).adresseBestaetigt : !!h.adresse)];
  }));
  const indexierbar = indexierbareOrte(stand.orte, zaehlung.anzahl, hausAdresse);
  return [
    { url: `${SITE_URL}/orte`, ...mit(juengstesOrt(indexierbar)) },
    ...indexierbar.map((o) => ({ url: `${SITE_URL}/orte/${encodeURIComponent(o.slug)}`, ...mit(juengstesOrt([o])) })),
  ];
}

async function magazin(): Promise<SitemapEintrag[]> {
  if (!MAGAZIN_VERLINKT) return [];
  const [beitraege, autoren, heute] = await Promise.all([beitraegeLadenMitStatus(), autorenLadenMitStatus(), magazinHeute()]);
  pruefen(beitraege.fehler || autoren.fehler, "Magazin");
  const liste: MetadataRoute.Sitemap = magazinEintraege(SITE_URL, true, beitraege.liste, autoren.liste, heute);
  return ausMetadaten(liste, false);
}

async function reihen(): Promise<SitemapEintrag[]> {
  const { reihenZahl, kandidaten } = await reihenDaten();
  const termine = new Map<string, DddEvent[]>();
  for (const e of kandidaten) if (e.reihe) termine.set(e.reihe.slug, [...(termine.get(e.reihe.slug) ?? []), e]);
  return [...reihenZahl]
    .filter(([, n]) => n >= REIHE_MIN_TERMINE)
    .map(([slug]) => slug)
    .sort()
    .map((slug) => ({ url: `${SITE_URL}/reihe/${encodeURIComponent(slug)}`, ...mit(juengstesInhalt((termine.get(slug) ?? []).filter((e) => !e.abgesagt))) }));
}

const LADER: Record<SitemapGruppe, () => Promise<SitemapEintrag[]>> = {
  seiten,
  tage,
  stadtteile,
  guides,
  weihnachtsmaerkte,
  orte,
  magazin,
  reihen,
  events: async () => (await eventDaten()).zuordnung.events.map(eventEintrag),
  ausblick: async () => (await eventDaten()).zuordnung.ausblick.map(eventEintrag),
};

/** Einträge einer Teil-Sitemap; wirft SitemapLadeFehler, wenn Daten fehlen (→ 503). */
export async function gruppeEintraege(gruppe: SitemapGruppe): Promise<SitemapEintrag[]> {
  return LADER[gruppe]();
}

/** Teile des Index mit dem jüngsten lastmod je Teil-Sitemap; bei Ladefehler ohne lastmod (Index bleibt HTTP 200, E9). */
export async function indexTeile(): Promise<{ gruppe: SitemapGruppe; lastmod?: Date }[]> {
  return Promise.all(
    SITEMAP_GRUPPEN.map(async (gruppe) => {
      try {
        const lastmod = neuestes((await gruppeEintraege(gruppe)).map((e) => e.lastmod));
        return lastmod ? { gruppe, lastmod } : { gruppe };
      } catch {
        return { gruppe };
      }
    }),
  );
}
