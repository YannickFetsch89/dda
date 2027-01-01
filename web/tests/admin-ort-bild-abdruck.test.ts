// Admin-Bildwahl rechnet den Fingerabdruck selbst (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, S2):
// Ein Abdruck aus dem Browser zählt nie; lädt das Foto nicht, wird nichts gespeichert. GET gibt keinen Abdruck heraus.
// Anmeldung, Datenbank und Google sind Attrappen – kein Netz.
import { beforeEach, describe, expect, it, vi } from "vitest";

const O1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const ABDRUCK = { v: 2, hex: "f".repeat(64) };

const z = vi.hoisted(() => ({
  body: {} as Record<string, unknown>,
  rpcs: [] as [string, Record<string, unknown>][],
  geladen: [] as string[],
  laedt: true,
  ort: {} as Record<string, unknown>,
}));

vi.mock("next/cache", () => ({ revalidateTag: () => {}, cacheLife: () => {}, cacheTag: () => {} }));
vi.mock("@/lib/admin/protokoll", () => ({ protokollieren: async () => {} }));
vi.mock("@/lib/admin/seiten-verwerfen", () => ({ eventsVerwerfen: () => {}, orteVerwerfen: () => {}, sammelTagNotfall: () => {} }));
vi.mock("@/lib/pfad-pruefung", async (orig) => ({ ...(await orig<Record<string, unknown>>()), orteZwischenspeicherVerwerfen: () => {} }));
vi.mock("@/lib/foto-abdruck", () => ({
  abdruckVonGoogle: async (name: string) => {
    z.geladen.push(name);
    if (!z.laedt) throw new Error("Foto lädt nicht");
    return { v: 2, hex: "f".repeat(64) };
  },
}));
vi.mock("@/lib/admin/route", () => ({
  adminAntwort: (status: number, daten: unknown) => new Response(JSON.stringify(daten), { status }),
  adminRoute: async (_r: Request, _o: unknown, handler: (ctx: unknown) => Promise<Response>) =>
    handler({ admin: { db: db() }, body: z.body, setCookies: [] }),
}));

function kette(): unknown {
  const p: unknown = new Proxy(function () {}, {
    get(_ziel, prop) {
      if (prop === "then") return (ok: (v: unknown) => unknown) => Promise.resolve({ data: z.ort, error: null, count: 0 }).then(ok);
      return () => p;
    },
  });
  return p;
}
function db() {
  return {
    from: () => kette(),
    rpc: async (name: string, args: Record<string, unknown>) => {
      z.rpcs.push([name, args]);
      return { data: {}, error: null };
    },
  };
}

const anfrage = () => new Request("https://admin.diesdas.events/x", { method: "POST" });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;
const NAME = "places/ChIJabc123456/photos/Foto_1";

beforeEach(() => {
  z.body = {};
  z.rpcs = [];
  z.geladen = [];
  z.laedt = true;
  z.ort = { id: O1, slug: "zakk", typ: "restaurant", name: "zakk" };
  process.env.GOOGLE_PLACES_API_KEY = "k";
});

describe("POST aktion bild, art google", () => {
  it("lädt das Foto und gibt den eigenen Abdruck an die Funktion – der aus dem Browser zählt nicht", async () => {
    z.body = { aktion: "bild", bild: { art: "google", google_foto: { name: NAME, autor: "A", abdruck: { v: 2, hex: "0".repeat(64) } } } };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    expect((await POST(anfrage(), ctx(O1))).status).toBe(200);
    expect(z.geladen).toEqual([NAME]);
    const [name, args] = z.rpcs[0];
    expect(name).toBe("admin_ort_bild_setzen");
    expect((args.p_bild as { google_foto: { abdruck: unknown } }).google_foto.abdruck).toEqual(ABDRUCK);
  });
  it("Foto lädt nicht → 502, nichts gespeichert", async () => {
    z.laedt = false;
    z.body = { aktion: "bild", bild: { art: "google", google_foto: { name: NAME } } };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    const r = await POST(anfrage(), ctx(O1));
    expect(r.status).toBe(502);
    expect(((await r.json()) as { fehler: string }).fehler).toBe("Foto lädt gerade nicht, bitte ein anderes wählen.");
    expect(z.rpcs).toEqual([]);
  });
  it("ohne Schlüssel → 503, kein Abruf, nichts gespeichert", async () => {
    delete process.env.GOOGLE_PLACES_API_KEY;
    z.body = { aktion: "bild", bild: { art: "google", google_foto: { name: NAME } } };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    expect((await POST(anfrage(), ctx(O1))).status).toBe(503);
    expect(z.geladen).toEqual([]);
    expect(z.rpcs).toEqual([]);
  });
  it("ungültiger Foto-Name → 400 ohne Abruf", async () => {
    z.body = { aktion: "bild", bild: { art: "google", google_foto: { name: "https://x" } } };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    expect((await POST(anfrage(), ctx(O1))).status).toBe(400);
    expect(z.geladen).toEqual([]);
    expect(z.rpcs).toEqual([]);
  });
  it("eigenes Bild: kein Google-Abruf", async () => {
    z.body = { aktion: "bild", bild: { art: "eigen", bild_url: "/ort-bilder/x.webp" } };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    expect((await POST(anfrage(), ctx(O1))).status).toBe(200);
    expect(z.geladen).toEqual([]);
    expect((z.rpcs[0][1].p_bild as Record<string, unknown>).google_foto).toBeUndefined();
  });
});

describe("GET gibt Abdruck und name_datum nicht heraus (N9)", () => {
  it("google_foto ohne abdruck/name_datum", async () => {
    z.ort = { id: O1, slug: "zakk", typ: "restaurant", name: "zakk", google_foto: { name: NAME, kennung: "K12345678", abdruck: ABDRUCK, name_datum: "2026-12-29" } };
    const { GET } = await import("@/app/api/admin/orte/[id]/route");
    const r = await GET(new Request("https://admin.diesdas.events/x"), ctx(O1));
    expect(r.status).toBe(200);
    const text = await r.text();
    expect(text).toContain("K12345678");
    expect(text).not.toContain("abdruck");
    expect(text).not.toContain("name_datum");
  });
});
