// /ort-foto/[slug] als echter Lauf von GET (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, S5 + S5b; Cursor
// S5-1): Markierung „lädt nicht mehr“ → 404 ohne Datenbank-Stand und ohne Google; Schalter aus → wie früher;
// bildQuelle ruft Google mit dem Namen aus dem eigenen Stand ab; passt der Stand nicht zum Schlüssel → kein Bild.
// Datenbank, Google und Bildabruf sind Attrappen – kein Netz. "use cache" wirkt im Test nicht (jeder Aufruf rechnet).
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const z = vi.hoisted(() => ({
  ort: null as Record<string, unknown> | null,
  stand: null as Record<string, unknown> | null,
  standGelesen: 0,
  google: [] as string[],
  geholt: [] as string[],
  ausblenden: true,
  jeKennung: true,
  profile: [] as unknown[],
}));

vi.mock("next/cache", () => ({ revalidateTag: () => {}, cacheLife: (p: unknown) => z.profile.push(p), cacheTag: () => {} }));
vi.mock("@/lib/schalter", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  get FOTO_MARKIERUNG_AUSBLENDEN() { return z.ausblenden; },
  get FOTO_CACHE_JE_KENNUNG() { return z.jeKennung; },
}));
vi.mock("@/lib/orte", async (orig) => ({ ...(await orig<Record<string, unknown>>()), ortLaden: async () => z.ort }));
vi.mock("@/lib/clubs-daten", () => ({ clubLaden: async () => null }));
vi.mock("@/lib/spielplaetze-daten", () => ({ spielplatzLaden: async () => null }));
vi.mock("@/lib/weihnachtsmaerkte-daten", () => ({ weihnachtsmarktLaden: async () => null }));
vi.mock("@/lib/supabase-server", () => {
  const kette: unknown = new Proxy(function () {}, {
    get(_z, prop) {
      // Zeile so, wie die Abfrage sie liefert (select slug,typ,bild_url,google_foto:…,bild_zweit:…)
      if (prop === "maybeSingle") return async () => {
        z.standGelesen++;
        const s = z.stand as { slug: string; typ: string; bild_url: string | null; extras: Record<string, unknown> } | null;
        return { data: s && { slug: s.slug, typ: s.typ, bild_url: s.bild_url, google_foto: s.extras.google_foto ?? null, bild_zweit: s.extras.bild_zweit ?? null }, error: null };
      };
      return () => kette;
    },
  });
  return { leseClient: () => ({ from: () => kette }) };
});
vi.mock("@/lib/bild-proxy", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  bildHolen: async (adresse: string) => {
    z.geholt.push(adresse);
    return { bild: { bytes: new Uint8Array([1, 2, 3]), typ: "image/jpeg" }, status: 200 };
  },
}));

const { GET } = await import("@/app/ort-foto/[slug]/route");

const NAME = "places/ChIJv4tvUTa0uEcR9GZmA2GGQ9M/photos/Name_Alt";
const NAME_NEU = "places/ChIJv4tvUTa0uEcR9GZmA2GGQ9M/photos/Name_Neu";
const KENNUNG = "CIHM0ogKEICAgIC6lJGFPQ";
const LAEDT = { name: NAME, datum: "2026-12-20", grund: "lädt nicht mehr" };

function ortMit(extras: Record<string, unknown>): Record<string, unknown> {
  return { id: "1", slug: "the-eight", name: "The Eight", typ: "restaurant", bild_url: null, extras };
}
const aufruf = (query = "") => GET(new NextRequest(`https://diesdas.events/ort-foto/the-eight${query}`), { params: Promise.resolve({ slug: "the-eight" }) } as never);

beforeEach(() => {
  Object.assign(z, { ort: null, stand: null, standGelesen: 0, google: [], geholt: [], ausblenden: true, jeKennung: true, profile: [] });
  process.env.GOOGLE_PLACES_API_KEY = "test-schluessel";
  vi.stubGlobal("fetch", async (url: string) => {
    z.google.push(String(url));
    return new Response(JSON.stringify({ photoUri: "https://lh3.googleusercontent.com/foto-abc" }), { status: 200 });
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("GET /ort-foto (Lauf)", () => {
  it("ohne Markierung: Google-Abruf mit dem Namen aus dem eigenen Stand, Bild 200, nur Browser-Cache", async () => {
    z.ort = ortMit({ google_foto: { name: NAME, kennung: KENNUNG } });
    // Stand in der DB ist neuer als der (gecachte) Ort: gleiche Kennung, neuer Name → dieser Name geht an Google
    z.stand = ortMit({ google_foto: { name: NAME_NEU, kennung: KENNUNG } });
    const r = await aufruf();
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toMatch(/^private/);
    expect(z.google).toHaveLength(1);
    expect(z.google[0]).toContain(`/v1/${NAME_NEU}/media`);
    expect(z.geholt).toEqual(["https://lh3.googleusercontent.com/foto-abc"]);
  });

  it("„lädt nicht mehr“: 404 ohne Datenbank-Stand und ohne Google", async () => {
    z.ort = ortMit({ google_foto: { name: NAME, kennung: KENNUNG }, foto_neu_waehlen: { titel: LAEDT } });
    z.stand = z.ort;
    const r = await aufruf();
    expect(r.status).toBe(404);
    expect(z.standGelesen).toBe(0);
    expect(z.google).toEqual([]);
  });

  it("Schalter FOTO_MARKIERUNG_AUSBLENDEN aus: kein vorzeitiges 404", async () => {
    z.ausblenden = false;
    z.ort = ortMit({ google_foto: { name: NAME, kennung: KENNUNG }, foto_neu_waehlen: { titel: LAEDT } });
    z.stand = z.ort;
    expect((await aufruf()).status).toBe(200);
    expect(z.google).toHaveLength(1);
  });

  it("„nicht mehr unter den 10“: Bild bleibt (Übergangsfrist)", async () => {
    z.ort = ortMit({ google_foto: { name: NAME, kennung: KENNUNG }, foto_neu_waehlen: { titel: { ...LAEDT, grund: "Foto nicht mehr bei Google (Kennung fehlt in der Liste)" } } });
    z.stand = z.ort;
    expect((await aufruf()).status).toBe(200);
  });

  it("?bild=zweit: eigene Markierung der Rolle zweit; die des Titels zählt dort nicht", async () => {
    const zweit = { art: "google", google_foto: { name: NAME_NEU, kennung: "KENNUNGzweit1" }, nachweis: "Bert" };
    z.ort = ortMit({ google_foto: { name: NAME, kennung: KENNUNG }, bild_zweit: zweit, foto_neu_waehlen: { zweit: { name: NAME_NEU, grund: "lädt nicht mehr" } } });
    z.stand = z.ort;
    expect((await aufruf("?bild=zweit")).status).toBe(404);
    expect(z.google).toEqual([]);
    expect((await aufruf()).status).toBe(200);
    z.ort = ortMit({ google_foto: { name: NAME, kennung: KENNUNG }, bild_zweit: zweit, foto_neu_waehlen: { titel: LAEDT } });
    z.stand = z.ort;
    expect((await aufruf("?bild=zweit")).status).toBe(200);
    expect(z.google.at(-1)).toContain(`/v1/${NAME_NEU}/media`);
  });

  it("Stand passt nicht zum Schlüssel (Foto gerade getauscht, Lesefehler): kein Bild, kein Google", async () => {
    z.ort = ortMit({ google_foto: { name: NAME, kennung: KENNUNG } });
    z.stand = ortMit({ google_foto: { name: NAME_NEU, kennung: "andereKennung1" } });
    expect((await aufruf()).status).toBe(404);
    z.stand = null;
    expect((await aufruf()).status).toBe(404);
    expect(z.google).toEqual([]);
  });

  it("Schalter FOTO_CACHE_JE_KENNUNG aus: Schlüssel ist der Name – neuer Name im Stand passt dann nicht", async () => {
    z.jeKennung = false;
    z.ort = ortMit({ google_foto: { name: NAME, kennung: KENNUNG } });
    z.stand = ortMit({ google_foto: { name: NAME_NEU, kennung: KENNUNG } });
    expect((await aufruf()).status).toBe(404);
    z.stand = z.ort;
    expect((await aufruf()).status).toBe(200);
  });

  it("Google lehnt den Namen ab: Fehlschlag höchstens 1 Stunde gemerkt (S4, Plan M1/K2)", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      z.google.push(String(url));
      return new Response("{}", { status: 400 });
    });
    z.ort = ortMit({ google_foto: { name: NAME, kennung: KENNUNG } });
    z.stand = z.ort;
    expect((await aufruf()).status).toBe(404);
    expect(z.profile).toEqual([{ stale: 60, revalidate: 300, expire: 3600 }]);
  });

  it("unbekannter Ort: 404 ohne Stand und ohne Google", async () => {
    expect((await aufruf()).status).toBe(404);
    expect(z.standGelesen).toBe(0);
    expect(z.google).toEqual([]);
  });
});
