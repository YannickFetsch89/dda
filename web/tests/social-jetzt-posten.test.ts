// Social-Admin: „Jetzt posten“ (Auftraggeber 10.12.2026) – nur im Modus „an“, beim Vorschlag als „Freigeben und sofort
// posten“, nie beim Reel ohne Video. Admin-Rahmen, Datenbank und Schnappschuss werden ersetzt.
import { beforeEach, describe, expect, it, vi } from "vitest";

const stand = vi.hoisted(() => ({
  modus: "an" as string,
  post: null as Record<string, unknown> | null,
  rpcs: [] as string[],
}));

vi.mock("@/lib/admin/route", async (orig) => {
  const echt = await orig<typeof import("@/lib/admin/route")>();
  const kette = (daten: () => unknown) => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: daten(), error: null }) }) }) });
  return {
    ...echt,
    adminRoute: async (request: Request, _o: unknown, handler: (ctx: unknown) => Promise<Response>) =>
      handler({
        request, ip: "1.2.3.4", lokal: false, setCookies: [], body: await request.json(),
        admin: {
          sitzung: { nutzerId: "admin-1" },
          db: {
            from: (tabelle: string) => (tabelle === "social_einstellungen" ? kette(() => ({ modus: stand.modus })) : kette(() => stand.post)),
            rpc: async (name: string) => {
              stand.rpcs.push(name);
              return { data: name === "admin_social_freigeben" ? { ok: true, status: "bereit" } : true, error: null };
            },
          },
        },
      }),
  };
});
vi.mock("@/lib/supabase-server", () => ({ dienstClient: () => ({}) }));
vi.mock("@/lib/job-anstoss", () => ({ jobAnstossen: () => undefined }));
vi.mock("@/lib/social/bildpruefung", async (orig) => ({ ...(await orig<typeof import("@/lib/social/bildpruefung")>()), bildHostsLaden: async () => new Map() }));
vi.mock("@/lib/social/schnappschuss", async (orig) => ({
  ...(await orig<typeof import("@/lib/social/schnappschuss")>()),
  schnappschussErstellen: async () => ({ ok: true, bilder: ["https://x/1.jpg"], pfade: [] }),
  pfadeLoeschen: async () => undefined,
}));

const ID = "11111111-2222-3333-4444-555555555555";
async function rufe(body: Record<string, unknown>) {
  const { POST } = await import("@/app/api/admin/social/route");
  const r = await POST(new Request("https://admin.diesdas.events/api/admin/social", { method: "POST", body: JSON.stringify({ id: ID, ...body }) }));
  return { status: r.status, j: (await r.json()) as { fehler?: string } };
}

describe("Jetzt posten", () => {
  beforeEach(() => {
    stand.modus = "an";
    stand.post = { id: ID, typ: "karussell", status: "vorschlag", folien: [], version: 0, serie: null, bearbeitet_am: null, geaendert_am: "2026-12-10T10:00:00Z" };
    stand.rpcs = [];
  });

  it("im Modus „vorschau“ abgelehnt, nichts geändert", async () => {
    stand.modus = "vorschau";
    expect((await rufe({ aktion: "jetzt" })).status).toBe(409);
    expect((await rufe({ aktion: "freigeben", jetzt: true })).status).toBe(409);
    expect(stand.rpcs).toEqual([]);
  });

  it("bereiter Post im Modus „an“: Postzeit auf jetzt", async () => {
    expect((await rufe({ aktion: "jetzt" })).status).toBe(200);
    expect(stand.rpcs).toEqual(["admin_social_jetzt"]);
  });

  it("Vorschlag: freigeben und danach jetzt posten", async () => {
    expect((await rufe({ aktion: "freigeben", jetzt: true })).status).toBe(200);
    expect(stand.rpcs).toEqual(["admin_social_freigeben", "admin_social_jetzt"]);
  });

  it("normales Freigeben bleibt im Modus „vorschau“ möglich und postet nicht sofort", async () => {
    stand.modus = "vorschau";
    expect((await rufe({ aktion: "freigeben" })).status).toBe(200);
    expect(stand.rpcs).toEqual(["admin_social_freigeben"]);
  });

  it("Reel ohne Video: kein sofortiges Posten", async () => {
    stand.post = { ...stand.post!, typ: "reel" };
    const r = await rufe({ aktion: "freigeben", jetzt: true });
    expect(r.status).toBe(409);
    expect(stand.rpcs).toEqual([]);
  });
});
