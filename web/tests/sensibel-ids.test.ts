// sensibelIdsLaden: ohne Dienst-Schlüssel normaler Takt (lokaler Build), bei Lesefehler kurzer Takt (Plan
// Crawl-Geschwindigkeit, Schritt 0: der kurze Takt ohne Schlüssel brach `next build` an /wochenende ab).
import { beforeEach, describe, expect, it, vi } from "vitest";

const { cacheLife, dienst } = vi.hoisted(() => ({ cacheLife: vi.fn(), dienst: { client: null as unknown } }));
vi.mock("next/cache", () => ({ cacheLife, cacheTag: () => {} }));
vi.mock("@/lib/supabase-server", () => ({ dienstClient: () => dienst.client, supabaseClient: () => null }));

import { sensibelIdsLaden } from "@/lib/daten";

const KURZ = { stale: 30, revalidate: 60, expire: 120 };
const NORMAL = { stale: 300, revalidate: 600, expire: 3600 };

function client(antwort: { data: unknown; error: unknown }) {
  return { from: () => ({ select: () => ({ range: async () => antwort }) }) };
}

describe("sensibelIdsLaden", () => {
  beforeEach(() => cacheLife.mockClear());

  it("ohne Dienst-Schlüssel: null mit normalem Takt", async () => {
    dienst.client = null;
    expect(await sensibelIdsLaden()).toBeNull();
    expect(cacheLife).toHaveBeenLastCalledWith(NORMAL);
  });

  it("Lesefehler: null mit kurzem Takt", async () => {
    dienst.client = client({ data: null, error: { code: "42501" } });
    expect(await sensibelIdsLaden()).toBeNull();
    expect(cacheLife).toHaveBeenLastCalledWith(KURZ);
  });

  it("gelesen: IDs mit normalem Takt", async () => {
    dienst.client = client({ data: [{ event_id: "a" }, { event_id: 7 }], error: null });
    expect(await sensibelIdsLaden()).toEqual(["a", "7"]);
    expect(cacheLife).toHaveBeenLastCalledWith(NORMAL);
  });
});
