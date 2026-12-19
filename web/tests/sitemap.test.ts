// Sitemap-Routen (Plan docs/plan-sitemap-indexierung-2026-12-11.md): /sitemap.xml mit Schalter aus (bisherige Sitemap)
// und an (Index), Teil-Sitemaps /sitemaps/<gruppe>.xml, Fehlerverhalten (E9). Die Regeln selbst prüft
// tests/sitemap-zuordnung.test.ts.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ev } from "./hilfen";
import type { DddEvent } from "@/lib/typen";

const HEUTE = "2026-11-05";

const z = vi.hoisted(() => ({
  aufgeteilt: false,
  magazinVerlinkt: true,
  poolFehler: null as string | null,
  poolQuelle: "supabase" as "supabase" | "beispiel",
  fernFehler: null as string | null,
  orteFehler: false,
  wmFehler: false,
  wmLeer: false,
  magazinFehler: false,
  spielstaettenFehler: false,
  hausFehler: false,
}));

vi.mock("next/server", async (original) => ({ ...(await original<object>()), connection: async () => {} }));
vi.mock("@/lib/schalter", async (original) => {
  const echt = await original<object>();
  return { ...echt, get SITEMAP_AUFGETEILT() { return z.aufgeteilt; }, get MAGAZIN_VERLINKT() { return z.magazinVerlinkt; } };
});

function poolAus(alle: DddEvent[], fehler: string | null, quelle: "supabase" | "beispiel") {
  return { heute: HEUTE, jetzt: `${HEUTE}T10:00:00Z`, events: alle, alle, quelle, fehler };
}
const tour = (i: number) => ev({ id: `tour${i}`, titel: "Altstadt-Tour", datum: `2026-11-${String(10 + i).padStart(2, "0")}`, slug: `tour-2026-11-${10 + i}`, reihe: { slug: "altstadt-tour", titel: "Tour" } });
vi.mock("@/lib/daten", () => ({
  eventPoolLaden: async () => poolAus([
    ev({ id: "gestern", datum: "2026-11-04", slug: "gestern-2026-11-04" }),
    ev({ id: "heute", datum: HEUTE, slug: "heute-2026-11-05", inhalt_geaendert_am: "2026-11-03T08:00:00Z", erstellt_am: "2026-10-01T08:00:00Z" }),
    ev({ id: "laufend", datum: "2026-10-01", datum_bis: "2026-12-01", slug: "ausstellung-2026-10-01", erstellt_am: "2026-10-02T08:00:00Z" }),
    ev({ id: "vorbei", datum: "2026-10-01", datum_bis: "2026-11-01", slug: "vorbei-2026-10-01" }),
    ev({ id: "reihe-kommend", datum: "2026-11-20", slug: "comedy-2026-11-20", reihe: { slug: "comedy-zakk", titel: "Comedy" } }),
    ev({ id: "reihe-vorbei", datum: "2026-11-01", slug: "lesung-2026-11-01", reihe: { slug: "lesung-alt", titel: "Lesung" } }),
    tour(0), tour(1), tour(2), tour(3),
    ev({ id: "gross-nah", titel: "Großkonzert", datum: "2026-11-25", slug: "gross-2026-11-25", ort_id: "tonhalle" }),
  ], z.poolFehler, z.poolQuelle),
  fernPoolLaden: async () => poolAus(z.fernFehler ? [] : [
    ev({ id: "fern", datum: "2027-03-14", slug: "konzert-2027-03-14" }),
    ev({ id: "gross-fern", titel: "Großkonzert", datum: "2027-04-01", slug: "gross-2027-04-01", ort_id: "tonhalle" }),
    ev({ id: "heute", datum: HEUTE, slug: "heute-2026-11-05" }),
  ], z.fernFehler, "supabase"),
}));
// Ausblick-Regel selbst prüfen tests zum Ausblick; hier: Titel „Groß…“ an einer Spielstätte
vi.mock("@/lib/ausblick", () => ({
  istAusblickEvent: (e: DddEvent, ids: ReadonlySet<string>) => e.titel.startsWith("Groß") && !!e.ort_id && ids.has(e.ort_id),
}));
const restaurant = { id: "r", slug: "r", typ: "restaurant", aktualisiert_am: "2026-12-09T10:00:00Z", inhalt_geaendert_am: null, extras: {} };
vi.mock("@/lib/orte", () => ({
  // wie die echte Abfrage: nur die verlangten Typen
  orteLaden: async (typ: string | string[]) => [restaurant].filter((o) => [typ].flat().includes(o.typ)),
  orteLadenMitStatus: async (typ: string | string[]) => ({
    liste: z.orteFehler ? [] : [restaurant].filter((o) => [typ].flat().includes(o.typ)), fehler: z.orteFehler,
  }),
  clubOrteLaden: async () => [],
  clubOrteLadenMitStatus: async () => ({ liste: [], fehler: false }),
  ortBildUrl: () => null,
}));
// Spielplätze: ein indexierbarer und ein dünner Platz
const geraet = { wert: "ja", quelle: "osm", beleg: "x" };
const spielplaetze = [
  { id: "s1", slug: "gut-bilk", typ: "spielplatz", aktualisiert_am: null, inhalt_geaendert_am: "2026-11-20T10:00:00Z", extras: { spielplatz: { beschreibung: "x", ausstattung: { rutsche: geraet, schaukel: geraet } } } },
  { id: "s2", slug: "duenn-bilk", typ: "spielplatz", aktualisiert_am: null, inhalt_geaendert_am: null, extras: { spielplatz: { beschreibung: null } } },
];
vi.mock("@/lib/spielplaetze-daten", () => ({
  spielplaetzeLaden: async () => spielplaetze,
  spielplaetzeLadenMitStatus: async () => ({ liste: spielplaetze, fehler: false }),
}));
vi.mock("@/components/ort-karten", () => ({ ortPfad: () => "/guides/x" }));
vi.mock("@/lib/magazin-daten", () => ({
  beitraegeLaden: async () => [],
  autorenLaden: async () => [],
  magazinHeute: async () => HEUTE,
  beitraegeLadenMitStatus: async () => ({ liste: [], fehler: z.magazinFehler }),
  autorenLadenMitStatus: async () => ({ liste: [], fehler: false }),
}));
// Ortsseiten: ein indexierbares Haus mit Event, eines ohne (Regel selbst: tests/ortsseiten.test.ts)
vi.mock("@/lib/spielstaetten-daten", () => {
  const haus = (id: string) => ({ id, slug: id, typ: "spielstaette", parentId: id === "saal" ? "tonhalle" : null, aktualisiert_am: null, inhalt_geaendert_am: null, extras: {} });
  return {
    indexierbareOrte: (alle: { id: string }[], anzahl: Map<string, number>) => alle.filter((o) => (anzahl.get(o.id) ?? 0) > 0),
    spielstaettenLaden: async () => ({ orte: [haus("tonhalle"), haus("leer"), haus("saal")], fehler: z.spielstaettenFehler }),
    kommendeJeOrt: async () => ({ anzahl: new Map([["tonhalle", 3]]), fehler: false }),
    grosseOrtIdsLaden: async () => [],
    ortZeileLaden: async () => null,
    ortZeileAbfragen: async () => ({ ort: null, fehler: z.hausFehler }),
  };
});
// Weihnachtsmärkte: ein indexierbarer (Zeitraum + Wochenzeiten + Beschreibung) und einer ohne Zeiten
const wmSaison = { "2026": { von: "2026-11-19", bis: "2026-12-30", zeiten: [{ tage: ["mo"], von: "11:00", bis: "20:00" }] } };
const maerkte = [
  { id: "w1", slug: "altstadt-markt", typ: "weihnachtsmarkt", beschreibung: "x", aktualisiert_am: null, inhalt_geaendert_am: null, extras: { weihnachtsmarkt: { saisons: wmSaison } } },
  { id: "w2", slug: "ohne-zeiten", typ: "weihnachtsmarkt", beschreibung: "x", aktualisiert_am: null, inhalt_geaendert_am: null, extras: { weihnachtsmarkt: { saisons: {} } } },
];
vi.mock("@/lib/weihnachtsmaerkte-daten", () => ({
  weihnachtsmaerkteLaden: async () => maerkte,
  weihnachtsmaerkteLadenMitStatus: async () => ({ liste: z.wmFehler || z.wmLeer ? [] : maerkte, fehler: z.wmFehler }),
}));

const GRUPPEN = ["seiten", "tage", "stadtteile", "guides", "weihnachtsmaerkte", "orte", "magazin", "reihen", "events", "ausblick"];
const locs = (xml: string) => [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, "&"));

async function hauptAbruf(): Promise<Response> {
  const { GET } = await import("@/app/sitemap.xml/route");
  return GET();
}
async function teilAbruf(datei: string): Promise<Response> {
  const { GET } = await import("@/app/sitemaps/[datei]/route");
  return GET(new Request(`https://diesdas.events/sitemaps/${datei}`), { params: Promise.resolve({ datei }) });
}
async function teilUrls(gruppe: string): Promise<string[]> {
  const r = await teilAbruf(`${gruppe}.xml`);
  expect(r.status).toBe(200);
  return locs(await r.text());
}

beforeEach(() => {
  Object.assign(z, {
    aufgeteilt: false, magazinVerlinkt: true, poolFehler: null, poolQuelle: "supabase", fernFehler: null, orteFehler: false, wmFehler: false,
    wmLeer: false, magazinFehler: false, spielstaettenFehler: false, hausFehler: false,
  });
});

describe("/sitemap.xml mit Schalter aus: bisherige Sitemap (E10)", () => {
  it("liefert ein <urlset> mit den bisherigen Adressen und Altangaben", async () => {
    const r = await hauptAbruf();
    expect(r.status).toBe(200);
    expect(r.headers.get("Content-Type")).toBe("application/xml; charset=utf-8");
    const xml = await r.text();
    expect(xml).toContain("<urlset");
    expect(xml).toContain("<changefreq>");
    const urls = locs(xml);
    expect(urls).toContain("https://diesdas.events/guides/spielplaetze/gut-bilk");
    expect(urls.some((u) => u.includes("duenn-bilk"))).toBe(false);
    expect(urls).toContain("https://diesdas.events/guides/weihnachtsmaerkte/altstadt-markt");
    expect(urls.some((u) => u.includes("ohne-zeiten"))).toBe(false);
    // alle kommenden Events, auch ferne; abgelaufene nicht; jede Adresse einmal
    expect(urls.some((u) => u.endsWith("/heute-2026-11-05"))).toBe(true);
    expect(urls.filter((u) => u.endsWith("/heute-2026-11-05"))).toHaveLength(1);
    expect(urls.some((u) => u.endsWith("/konzert-2027-03-14"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/vorbei-2026-10-01"))).toBe(false);
    // bisherige Reihen-Regel: jede Reihe mit einem kommenden Termin
    expect(urls).toContain("https://diesdas.events/reihe/comedy-zakk");
    expect(urls).not.toContain("https://diesdas.events/reihe/lesung-alt");
    expect(urls).toContain("https://diesdas.events/orte/tonhalle");
    expect(urls).not.toContain("https://diesdas.events/orte/leer");
  });

  it("Teil-Sitemaps sind trotzdem erreichbar (Live-Prüfung vor dem Umlegen)", async () => {
    for (const g of GRUPPEN) expect((await teilAbruf(`${g}.xml`)).status).toBe(200);
  });
});

describe("/sitemap.xml mit Schalter an: Index (E1, E2)", () => {
  it("nennt alle zehn Teil-Sitemaps", async () => {
    z.aufgeteilt = true;
    const xml = await (await hauptAbruf()).text();
    expect(xml).toContain("<sitemapindex");
    expect(locs(xml)).toEqual(GRUPPEN.map((g) => `https://diesdas.events/sitemaps/${g}.xml`));
  });

  it("jede Adresse in genau einer Teil-Sitemap; dauerhafte Seiten wie bisher", async () => {
    const alt = locs(await (await hauptAbruf()).text());
    const jeGruppe = Object.fromEntries(await Promise.all(GRUPPEN.map(async (g) => [g, await teilUrls(g)] as const)));
    const alle = Object.values(jeGruppe).flat();
    expect(new Set(alle).size).toBe(alle.length);
    const ohneEvents = (u: string) => !u.includes("/event/") && !u.includes("/reihe/");
    expect(alle.filter(ohneEvents).sort()).toEqual(alt.filter(ohneEvents).sort());
    expect(jeGruppe.weihnachtsmaerkte).toContain("https://diesdas.events/guides/weihnachtsmaerkte");
    expect(jeGruppe.guides).not.toContain("https://diesdas.events/guides/weihnachtsmaerkte");
    expect(jeGruppe.stadtteile).toContain("https://diesdas.events/stadtteile");
  });

  it("Events: Serienregel, Ausblick getrennt, Reihen erst ab 3 Terminen", async () => {
    const events = await teilUrls("events");
    const ausblick = await teilUrls("ausblick");
    const reihen = await teilUrls("reihen");
    expect(events.filter((u) => u.includes("/tour-"))).toEqual(["https://diesdas.events/event/musik/tour-2026-11-10"]);
    expect(reihen).toEqual(["https://diesdas.events/reihe/altstadt-tour"]);
    expect(events).toContain("https://diesdas.events/event/musik/comedy-2026-11-20");
    expect(events).not.toContain("https://diesdas.events/event/musik/konzert-2027-03-14");
    expect(ausblick).toEqual(["https://diesdas.events/event/musik/gross-2026-11-25", "https://diesdas.events/event/musik/gross-2027-04-01"]);
    expect(events.some((u) => u.includes("gross-"))).toBe(false);
  });

  it("ohne changefreq/priority; lastmod aus inhalt_geaendert_am, bei Orten nie aus aktualisiert_am", async () => {
    const events = await (await teilAbruf("events.xml")).text();
    expect(events).not.toContain("<changefreq>");
    expect(events).not.toContain("<priority>");
    expect(events).toMatch(/heute-2026-11-05<\/loc>\n<lastmod>2026-11-03T08:00:00.000Z<\/lastmod>/);
    expect(events).toMatch(/ausstellung-2026-10-01<\/loc>\n<lastmod>2026-10-02T08:00:00.000Z<\/lastmod>/);
    const guides = await (await teilAbruf("guides.xml")).text();
    expect(guides).not.toContain("2026-12-09"); // aktualisiert_am des Restaurants
    expect(guides).toContain("2026-11-20T10:00:00.000Z"); // inhalt_geaendert_am des Spielplatzes
  });

  it("Index-lastmod = jüngster Eintrag je Teil-Sitemap", async () => {
    z.aufgeteilt = true;
    const xml = await (await hauptAbruf()).text();
    expect(xml).toMatch(/sitemaps\/guides\.xml<\/loc>\n<lastmod>2026-11-20T10:00:00.000Z<\/lastmod>/);
  });
});

describe("Teil-Sitemaps: Fehler ≠ leer (E9, Schritt 5)", () => {
  it("unbekannte Gruppe oder ohne .xml → 404", async () => {
    expect((await teilAbruf("gibtsnicht.xml")).status).toBe(404);
    expect((await teilAbruf("guides")).status).toBe(404);
  });

  const fehlerFaelle: [string, () => void, string[]][] = [
    ["Event-Pool-Fehler", () => { z.poolFehler = "kaputt"; }, ["seiten", "tage", "stadtteile", "events", "reihen", "ausblick"]],
    ["Beispieldaten im Pool", () => { z.poolQuelle = "beispiel"; }, ["seiten", "tage", "stadtteile", "events", "reihen", "ausblick"]],
    ["Fernpool-Fehler", () => { z.fernFehler = "kaputt"; }, ["events", "reihen", "ausblick"]],
    ["Spielstätten-Fehler", () => { z.spielstaettenFehler = true; }, ["orte", "events", "ausblick"]], // reihen nicht (E9, Cursor C1)
    ["Fehler beim Laden eines Hauses", () => { z.hausFehler = true; }, ["orte"]],
    ["Guide-Orte-Fehler (auch: kein Supabase-Client)", () => { z.orteFehler = true; }, ["guides"]],
    ["Weihnachtsmarkt-Fehler", () => { z.wmFehler = true; }, ["weihnachtsmaerkte"]],
    ["Magazin-Fehler", () => { z.magazinFehler = true; }, ["magazin"]],
  ];
  for (const [name, stoeren, betroffen] of fehlerFaelle) {
    it(`${name} → 503 mit Retry-After nur für ${betroffen.join(", ")}`, async () => {
      stoeren();
      for (const g of GRUPPEN) {
        const r = await teilAbruf(`${g}.xml`);
        if (betroffen.includes(g)) {
          expect(r.status, g).toBe(503);
          expect(r.headers.get("Retry-After")).toBe("600");
          expect(r.headers.get("Cache-Control")).toBe("no-store");
        } else {
          expect(r.status, g).toBe(200);
        }
      }
    });
  }

  it("korrekt leere Gruppe → 200 (Weihnachtsmärkte nach der Saison, Magazin ohne Beiträge)", async () => {
    z.wmLeer = true;
    const wm = await teilAbruf("weihnachtsmaerkte.xml");
    expect(wm.status).toBe(200);
    expect(locs(await wm.text())).toEqual([]);
    const magazin = await teilAbruf("magazin.xml");
    expect(magazin.status).toBe(200);
    expect(locs(await magazin.text())).toEqual(["https://diesdas.events/magazin", "https://diesdas.events/magazin/redaktion"]);
  });

  it("Magazin nicht verlinkt → leere Teil-Sitemap mit 200, auch bei Ladefehler", async () => {
    z.magazinVerlinkt = false;
    z.magazinFehler = true;
    const r = await teilAbruf("magazin.xml");
    expect(r.status).toBe(200);
    expect(locs(await r.text())).toEqual([]);
  });

  it("Index bei Ladefehler: 200, alle Teile, betroffene ohne lastmod", async () => {
    z.aufgeteilt = true;
    z.orteFehler = true;
    const r = await hauptAbruf();
    expect(r.status).toBe(200);
    const xml = await r.text();
    expect(locs(xml)).toHaveLength(10);
    expect(xml).toMatch(/sitemaps\/guides\.xml<\/loc>\n<\/sitemap>/);
  });
});
