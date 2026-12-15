// Social-Admin: POST-Vorschau einer ungespeicherten Folie (docs/plan-social-folienkorrektur-2026-12-10.md, 2.3;
// Cursor-Prüfung 6). Admin-Rahmen, Datenbank, Bildabruf und Render werden ersetzt – geprüft wird, dass nur Bilder aus
// dem gespeicherten Post geholt werden und fremde Stände abgelehnt werden.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Folie } from "@/lib/social/folien";
import { MUSTER } from "@/lib/social/muster";

type EventF = Extract<Folie, { art: "event" }>;
type CollageF = Extract<Folie, { art: "collage" }>;
const muster = (name: string) => structuredClone(MUSTER.find((m) => m.name === name)!.folie);
const eventZu = (x: { event_id: string; datum: string; uhrzeit: string | null; ort: string }): EventF => ({
  art: "event", event_id: x.event_id, kategorie: "musik", titel: x.event_id, datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort, warum: null, gratis: true, preis: null,
  bild: { quelle: "eigen", original: `/ort-bilder/${x.event_id}.webp`, host: null, nennung: null, breite: 1200, hoehe: 900 },
});
function r2(): Folie[] {
  const c = muster("l2-collage") as CollageF;
  return [c, ...c.bilder.map(eventZu), eventZu({ event_id: "z", datum: "2026-12-12", uhrzeit: "20:00", ort: "Zakk" }), { art: "schluss", zeile1: "", zeile2: "" }];
}

const stand = vi.hoisted(() => ({
  post: null as Record<string, unknown> | null,
  geholt: [] as string[],
  zuschnitt: [] as (string | undefined)[],
  gerendert: [] as Folie[],
}));

vi.mock("@/lib/admin/route", async (orig) => {
  const echt = await orig<typeof import("@/lib/admin/route")>();
  return {
    ...echt,
    adminRoute: async (request: Request, _o: unknown, handler: (ctx: unknown) => Promise<Response>) =>
      handler({
        request, ip: "1.2.3.4", lokal: false, setCookies: [], body: request.method === "POST" ? await request.json() : {},
        admin: {
          sitzung: { nutzerId: "admin-1" },
          db: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: stand.post, error: null }) }) }) }) },
        },
      }),
  };
});
vi.mock("@/lib/supabase-server", () => ({ dienstClient: () => ({}) }));
vi.mock("@/lib/social/bildpruefung", async (orig) => ({
  ...(await orig<typeof import("@/lib/social/bildpruefung")>()),
  bildHostsLaden: async () => new Map(),
}));
vi.mock("@/lib/social/schnappschuss", async (orig) => ({
  ...(await orig<typeof import("@/lib/social/schnappschuss")>()),
  folienBildBytes: async (original: string) => {
    stand.geholt.push(original);
    return Buffer.from("bild");
  },
}));
vi.mock("@/lib/social/folien", async (orig) => ({
  ...(await orig<typeof import("@/lib/social/folien")>()),
  bildZuschneiden: async (_b: Buffer, _w: number, _h: number, ausschnitt?: string) => {
    stand.zuschnitt.push(ausschnitt);
    return "data:image/jpeg;base64,";
  },
  folieRendern: async (folie: Folie) => {
    stand.gerendert.push(folie);
    return Buffer.from([0xff, 0xd8]);
  },
}));

const ID = "11111111-2222-3333-4444-555555555555";
async function vorschau(n: number, folien: unknown) {
  const { POST } = await import("@/app/api/admin/social/[id]/folie/[n]/route");
  const r = await POST(new Request(`https://admin.diesdas.events/api/admin/social/${ID}/folie/${n}`, { method: "POST", body: JSON.stringify({ folien }) }), {
    params: Promise.resolve({ id: ID, n: String(n) }),
  } as never);
  return { status: r.status, typ: r.headers.get("Content-Type"), cache: r.headers.get("Cache-Control"), j: r.status === 200 ? null : ((await r.json()) as { fehler?: string }) };
}

describe("POST /api/admin/social/[id]/folie/[n]", () => {
  beforeEach(() => {
    stand.post = { typ: "karussell", serie: "gratis", folien: r2() };
    stand.geholt = [];
    stand.zuschnitt = [];
    stand.gerendert = [];
  });

  it("rendert die geänderte Folie mit dem neuen Ausschnitt, ohne Cache, Bild aus dem gespeicherten Post", async () => {
    const neu = r2();
    (neu[1] as EventF).bild = { ...(neu[1] as EventF).bild, original: "https://fremd.example/x.jpg", ausschnitt: "ganz" };
    const r = await vorschau(1, neu);
    expect([r.status, r.typ, r.cache]).toEqual([200, "image/jpeg", "no-store"]);
    expect(stand.geholt).toEqual(["/ort-bilder/m2.webp"]);
    expect(stand.zuschnitt).toEqual(["ganz"]);
  });

  it("Collage-Tausch: Bild der getauschten Kachel kommt von der Event-Folie", async () => {
    const neu = r2();
    (neu[0] as CollageF).bilder[0] = { ...(neu[0] as CollageF).bilder[0], event_id: "z" };
    const r = await vorschau(0, neu);
    expect(r.status).toBe(200);
    expect(stand.geholt).toContain("/ort-bilder/z.webp");
  });

  it("fremdes Event im Stand → 400, nichts geholt oder gerendert", async () => {
    const neu = r2();
    (neu[0] as CollageF).bilder[0] = { ...(neu[0] as CollageF).bilder[0], event_id: "fremd" };
    const r = await vorschau(0, neu);
    expect(r.status).toBe(400);
    expect(stand.geholt).toEqual([]);
    expect(stand.gerendert).toEqual([]);
  });

  it("unbekannter Post → 404, Foliennummer außerhalb → 404, ungültige Nummer → 400", async () => {
    stand.post = null;
    expect((await vorschau(0, r2())).status).toBe(404);
    stand.post = { typ: "karussell", serie: null, folien: r2() };
    expect((await vorschau(9, r2())).status).toBe(404);
    expect((await vorschau(-1, r2())).status).toBe(400);
  });
});
