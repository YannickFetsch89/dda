// Pool-Lader nach einem Lesefehler nur kurz speichern (Plan Crawl-Geschwindigkeit E16): Spike Schritt 2 sah die
// Zeitgrenze von Supabase (anon 3 s) beim kalten Start; mit normalem Takt blieben Beispieldaten bis zu 10 Minuten
// gespeichert und neue Event-Seiten lieferten so lange 500 (Pool-Regel). Ohne Zugangsdaten (lokal) normaler Takt.
import { beforeEach, describe, expect, it, vi } from "vitest";

const { cacheLife, zustand } = vi.hoisted(() => ({
  cacheLife: vi.fn(),
  zustand: { client: null as unknown },
}));
vi.mock("next/cache", () => ({ cacheLife, cacheTag: () => {} }));
vi.mock("@/lib/supabase-server", () => ({ leseClient: () => zustand.client, dienstClient: () => null }));

import { eventPoolLaden, fernPoolLaden, POOL_FEHLER_TAKT, POOL_WARTEN_MS } from "@/lib/daten";

/** Seit Etappe A3 wartet der Lader vor dem zweiten Versuch POOL_WARTEN_MS – mit gefälschter Uhr ohne echte Pause. */
async function mitUhr<T>(lauf: () => Promise<T>): Promise<T> {
  vi.useFakeTimers();
  try {
    const p = lauf();
    await vi.advanceTimersByTimeAsync(POOL_WARTEN_MS * 3);
    return await p;
  } finally {
    vi.useRealTimers();
  }
}

const NORMAL = { stale: 300, revalidate: 600, expire: 3600 };
const NORMAL_FERN = { stale: 300, revalidate: 900, expire: 3600 };

/** Supabase-Abfragekette: jede Methode gibt die Kette zurück, `range` liefert die Antwort. */
function client(antwort: { data: unknown; error: unknown }) {
  const kette: Record<string, unknown> = {};
  for (const m of ["select", "eq", "or", "gte", "not", "lte", "lt", "order"]) kette[m] = () => kette;
  kette.range = async () => antwort;
  return { from: () => kette };
}

const ZEITGRENZE = { message: "canceling statement due to statement timeout" };

describe("Pool-Lader: Takt nach Fehler", () => {
  beforeEach(() => {
    cacheLife.mockClear();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("Pool gelesen: normaler Takt", async () => {
    zustand.client = client({ data: [], error: null });
    const pool = await eventPoolLaden();
    expect(pool.quelle).toBe("supabase");
    expect(cacheLife).toHaveBeenCalledTimes(1);
    expect(cacheLife).toHaveBeenLastCalledWith(NORMAL);
  });

  it("Zeitgrenze: Beispieldaten mit kurzem Takt", async () => {
    zustand.client = client({ data: null, error: ZEITGRENZE });
    const pool = await mitUhr(() => eventPoolLaden());
    expect(pool.quelle).toBe("beispiel");
    expect(pool.fehler).toContain("statement timeout");
    expect(cacheLife).toHaveBeenCalledTimes(1);
    expect(cacheLife).toHaveBeenLastCalledWith(POOL_FEHLER_TAKT);
  });

  it("ohne Zugangsdaten (lokal): Beispieldaten mit normalem Takt", async () => {
    zustand.client = null;
    const pool = await eventPoolLaden();
    expect(pool.quelle).toBe("beispiel");
    expect(cacheLife).toHaveBeenLastCalledWith(NORMAL);
  });

  it("Fernpool gelesen: normaler Takt des Fernpools", async () => {
    zustand.client = client({ data: [], error: null });
    const pool = await fernPoolLaden();
    expect(pool.fehler).toBeNull();
    expect(cacheLife).toHaveBeenLastCalledWith(NORMAL_FERN);
  });

  it("Fernpool-Fehler: leer mit kurzem Takt", async () => {
    zustand.client = client({ data: null, error: ZEITGRENZE });
    const pool = await mitUhr(() => fernPoolLaden());
    expect(pool.events).toEqual([]);
    expect(pool.fehler).toContain("statement timeout");
    expect(cacheLife).toHaveBeenLastCalledWith(POOL_FEHLER_TAKT);
  });

  it("kurzer Takt bleibt unter der Grenze für gespeicherte Seiten (5 Minuten)", () => {
    expect(POOL_FEHLER_TAKT.expire).toBeLessThan(300);
  });
});
