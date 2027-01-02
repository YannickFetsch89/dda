// Zweiter Versuch bei Zeitüberschreitung der Datenbank (Plan Crawl-Geschwindigkeit, Etappe A3, E22–E26): Die erste
// Pool-Seite braucht nach einer Pause ≈ 2 s, die Rolle anon bricht nach 3 s ab (PostgREST-Code 57014). Je Aufruf von
// ausSupabaseLaden höchstens ein zweiter Versuch nach POOL_WARTEN_MS; andere Fehler und die Spalten-Rückfallregel
// bleiben wie bisher. Gefälschte Uhr, damit die Pause den Test nicht verlangsamt.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cacheLife, zustand } = vi.hoisted(() => ({
  cacheLife: vi.fn(),
  zustand: { client: null as unknown },
}));
vi.mock("next/cache", () => ({ cacheLife, cacheTag: () => {} }));
vi.mock("@/lib/supabase-server", () => ({ leseClient: () => zustand.client, dienstClient: () => null }));

import {
  eventPoolLaden,
  fernPoolLaden,
  istZeitgrenze,
  logZeit,
  magazinPoolLaden,
  POOL_FEHLER_TAKT,
  POOL_WARTEN_MS,
  POOL_ZWEITER_VERSUCH,
  seiteMitZweitemVersuch,
} from "@/lib/daten";

type Antwort = { data: unknown; error: { message: string; code?: string } | null };

const ZEITGRENZE = { message: "canceling statement due to statement timeout", code: "57014" };
const NORMAL = { stale: 300, revalidate: 600, expire: 3600 };

/** `anzahl` Zeilen mit fortlaufenden IDs ab `ab` (Datum in der Zukunft, damit nichts herausfällt). */
function zeilen(ab: number, anzahl: number) {
  return Array.from({ length: anzahl }, (_, i) => ({ id: `e${ab + i}`, titel: `Event ${ab + i}`, datum: "2099-01-01", ort: "Zakk" }));
}

/**
 * Supabase-Abfragekette mit festgelegter Antwortfolge: jeder Aufruf von `range` liefert die nächste Antwort.
 * `abrufe` hält je Abruf die Seite (Start der Range), die Spalten und den Teil fest (Plan A4 Stufe 2: L = laufend
 * über `lt`, K = kommend, F = Fernpool über `not`, alle = ODER).
 */
function client(antworten: Antwort[]) {
  const abrufe: { von: number; spalten: string; teil: string }[] = [];
  let spalten = "";
  let teil = "K";
  const kette: Record<string, unknown> = {};
  for (const m of ["eq", "gte", "lte", "order"]) kette[m] = () => kette;
  kette.lt = () => ((teil = "L"), kette);
  kette.not = () => ((teil = "F"), kette);
  kette.or = () => ((teil = "alle"), kette);
  kette.select = (s: string) => {
    spalten = s;
    teil = "K";
    return kette;
  };
  kette.range = async (von: number) => {
    abrufe.push({ von, spalten, teil });
    const a = antworten.shift();
    if (!a) throw new Error("Test: keine Antwort mehr vorgesehen");
    return a;
  };
  return { client: { from: () => kette }, abrufe };
}

/** Leere erste Seite von Teil L (keine laufenden Events), davor bei jedem Event-/Magazin-Pool. */
const L_LEER: Antwort = { data: [], error: null };

/** Lader starten, die Pause der gefälschten Uhr ablaufen lassen, Ergebnis oder Fehler zurückgeben. */
async function mitUhr<T>(lauf: () => Promise<T>): Promise<T> {
  const p = lauf();
  p.catch(() => {}); // Ablehnung erst unten auswerten
  await vi.advanceTimersByTimeAsync(POOL_WARTEN_MS * 3);
  return p;
}

let warn: { mock: { calls: unknown[][] } };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-29T13:24:05Z"));
  cacheLife.mockClear();
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const warnzeilen = (): string[] => warn.mock.calls.map((c) => String(c[0]));

describe("Erkennung und Uhrzeit", () => {
  it("Schalter im Betrieb an, Pause 1 s", () => {
    expect(POOL_ZWEITER_VERSUCH).toBe(true);
    expect(POOL_WARTEN_MS).toBe(1000);
  });

  it("Zeitgrenze über Code oder Meldung, andere Fehler nicht", () => {
    expect(istZeitgrenze(ZEITGRENZE)).toBe(true);
    expect(istZeitgrenze({ code: "57014", message: "canceling statement due to user request" })).toBe(true);
    expect(istZeitgrenze({ message: "canceling statement due to statement timeout" })).toBe(true);
    expect(istZeitgrenze({ code: "42703", message: "column events.ganztaegig does not exist" })).toBe(false);
    expect(istZeitgrenze({ message: "TypeError: fetch failed" })).toBe(false);
    expect(istZeitgrenze(null)).toBe(false);
  });

  it("Uhrzeit Europe/Berlin wie website.sh (JJJJ-MM-TT HH:MM:SS)", () => {
    expect(logZeit(new Date("2026-12-29T13:24:05Z"))).toBe("2026-12-29 14:24:05");
    expect(logZeit(new Date("2027-07-01T22:00:00Z"))).toBe("2027-07-02 00:00:00");
  });
});

describe("Event-Pool: zweiter Versuch", () => {
  it("Zeitüberschreitung auf Seite 1 (Teil L) → zweiter Versuch → Pool aus Supabase, normaler Takt", async () => {
    const c = client([{ data: null, error: ZEITGRENZE }, L_LEER, { data: zeilen(0, 5), error: null }]);
    zustand.client = c.client;
    const pool = await mitUhr(() => eventPoolLaden());
    expect(pool.quelle).toBe("supabase");
    expect(pool.fehler).toBeNull();
    expect(pool.alle).toHaveLength(5);
    expect(c.abrufe.map((a) => `${a.teil}${a.von}`)).toEqual(["L0", "L0", "K0"]);
    expect(cacheLife).toHaveBeenLastCalledWith(NORMAL);
    expect(warnzeilen()).toEqual([
      "2026-12-29 14:24:05 Event-Pool: Zeitüberschreitung bei Seite 1, zweiter Versuch",
      "2026-12-29 14:24:06 Event-Pool: zweiter Versuch erfolgreich (Seite 1)",
    ]);
  });

  it("Erkennung allein über code 57014 (Meldung ohne „statement timeout“)", async () => {
    const c = client([{ data: null, error: { code: "57014", message: "canceling statement" } }, L_LEER, { data: [], error: null }]);
    zustand.client = c.client;
    const pool = await mitUhr(() => eventPoolLaden());
    expect(pool.quelle).toBe("supabase");
    expect(c.abrufe).toHaveLength(3);
  });

  it("zweimal Zeitüberschreitung → Beispieldaten mit kurzem Takt wie heute (E16), Warnzeile mit Uhrzeit", async () => {
    const c = client([{ data: null, error: ZEITGRENZE }, { data: null, error: ZEITGRENZE }]);
    zustand.client = c.client;
    const pool = await mitUhr(() => eventPoolLaden());
    expect(pool.quelle).toBe("beispiel");
    expect(pool.fehler).toContain("statement timeout");
    expect(c.abrufe).toHaveLength(2);
    expect(cacheLife).toHaveBeenLastCalledWith(POOL_FEHLER_TAKT);
    expect(warnzeilen().at(-1)).toMatch(/^2026-12-29 14:24:06 Events konnten nicht geladen werden, nutze Beispieldaten: /);
  });

  it("Zeitüberschreitung auf der zweiten K-Seite → nur diese wiederholt, Pool vollständig ohne doppelte IDs", async () => {
    const c = client([
      L_LEER,
      { data: zeilen(0, 1000), error: null },
      { data: null, error: ZEITGRENZE },
      { data: zeilen(1000, 1000), error: null },
      { data: zeilen(2000, 19), error: null },
    ]);
    zustand.client = c.client;
    const pool = await mitUhr(() => eventPoolLaden());
    expect(pool.quelle).toBe("supabase");
    expect(c.abrufe.map((a) => `${a.teil}${a.von}`)).toEqual(["L0", "K0", "K1000", "K1000", "K2000"]);
    expect(pool.alle).toHaveLength(2019);
    expect(new Set(pool.alle.map((e) => e.id)).size).toBe(2019);
    // Seitennummer zählt über beide Teile: L = Seite 1, K = Seiten 2–4
    expect(warnzeilen()[0]).toContain("Zeitüberschreitung bei Seite 3, zweiter Versuch");
  });

  it("höchstens ein zweiter Versuch je Pool-Abfrage, auch über beide Teile: zweite Zeitüberschreitung in K → Beispieldaten", async () => {
    const c = client([
      { data: null, error: ZEITGRENZE },
      L_LEER,
      { data: zeilen(0, 1000), error: null },
      { data: zeilen(1000, 1000), error: null },
      { data: null, error: ZEITGRENZE },
    ]);
    zustand.client = c.client;
    const pool = await mitUhr(() => eventPoolLaden());
    expect(pool.quelle).toBe("beispiel");
    expect(c.abrufe.map((a) => `${a.teil}${a.von}`)).toEqual(["L0", "L0", "K0", "K1000", "K2000"]);
    expect(cacheLife).toHaveBeenLastCalledWith(POOL_FEHLER_TAKT);
  });

  it("anderer Fehler → kein zweiter Versuch", async () => {
    const c = client([{ data: null, error: { message: "TypeError: fetch failed" } }]);
    zustand.client = c.client;
    const pool = await mitUhr(() => eventPoolLaden());
    expect(pool.quelle).toBe("beispiel");
    expect(c.abrufe).toHaveLength(1);
    expect(warnzeilen().some((z) => z.includes("zweiter Versuch"))).toBe(false);
  });

  it("fehlende Spalte → Rückfallregel wie heute, kein zweiter Versuch, Spaltenwahl gilt auch für Teil K", async () => {
    const c = client([
      { data: null, error: { code: "42703", message: "column events.ganztaegig does not exist" } },
      L_LEER,
      { data: zeilen(0, 3), error: null },
    ]);
    zustand.client = c.client;
    const pool = await mitUhr(() => eventPoolLaden());
    expect(pool.quelle).toBe("supabase");
    expect(pool.alle).toHaveLength(3);
    expect(c.abrufe.map((a) => `${a.teil}${a.von}`)).toEqual(["L0", "L0", "K0"]);
    expect(c.abrufe[1].spalten).not.toContain("ganztaegig");
    expect(c.abrufe[2].spalten).toBe(c.abrufe[1].spalten);
    expect(warnzeilen().some((z) => z.includes("zweiter Versuch"))).toBe(false);
  });
});

describe("Fernpool und Magazin-Pool", () => {
  it("Fernpool: zweiter Versuch mit eigenem Namen, ungeteilt", async () => {
    const c = client([{ data: null, error: ZEITGRENZE }, { data: zeilen(0, 2), error: null }]);
    zustand.client = c.client;
    const pool = await mitUhr(() => fernPoolLaden());
    expect(pool.fehler).toBeNull();
    expect(pool.alle).toHaveLength(2);
    expect(c.abrufe.map((a) => a.teil)).toEqual(["F", "F"]);
    expect(warnzeilen()[0]).toBe("2026-12-29 14:24:05 Fernpool: Zeitüberschreitung bei Seite 1, zweiter Versuch");
  });

  it("Fernpool: zweimal Zeitüberschreitung → leer, kurzer Takt, Warnzeile mit Uhrzeit", async () => {
    zustand.client = client([{ data: null, error: ZEITGRENZE }, { data: null, error: ZEITGRENZE }]).client;
    const pool = await mitUhr(() => fernPoolLaden());
    expect(pool.events).toEqual([]);
    expect(cacheLife).toHaveBeenLastCalledWith(POOL_FEHLER_TAKT);
    expect(warnzeilen().at(-1)).toMatch(/^2026-12-29 14:24:06 Fernpool konnte nicht geladen werden \(leer\): /);
  });

  it("Magazin-Pool: zweiter Versuch erfolgreich", async () => {
    const c = client([{ data: null, error: ZEITGRENZE }, L_LEER, { data: zeilen(0, 4), error: null }]);
    zustand.client = c.client;
    const pool = await mitUhr(() => magazinPoolLaden("2099-01-01", "2099-01-07"));
    expect(pool.alle).toHaveLength(4);
    expect(warnzeilen()[0]).toBe("2026-12-29 14:24:05 Magazin-Pool: Zeitüberschreitung bei Seite 1, zweiter Versuch");
  });

  it("Magazin-Pool: zweimal Zeitüberschreitung → wirft (nie Beispieldaten im Entwurf)", async () => {
    zustand.client = client([{ data: null, error: ZEITGRENZE }, { data: null, error: ZEITGRENZE }]).client;
    await expect(mitUhr(() => magazinPoolLaden("2099-01-01", "2099-01-07"))).rejects.toThrow(/statement timeout/);
  });
});

describe("Hilfsfunktion seiteMitZweitemVersuch", () => {
  it("Schalter aus → kein zweiter Versuch, Fehler kommt unverändert zurück", async () => {
    const abfrage = vi.fn(async (): Promise<Antwort> => ({ data: null, error: ZEITGRENZE }));
    const antwort = await mitUhr(() => seiteMitZweitemVersuch(abfrage, "Event-Pool", 0, { frei: true }, false));
    expect(antwort.error).toEqual(ZEITGRENZE);
    expect(abfrage).toHaveBeenCalledTimes(1);
    expect(warnzeilen()).toEqual([]);
  });

  it("verbrauchtes Budget → kein zweiter Versuch", async () => {
    const abfrage = vi.fn(async (): Promise<Antwort> => ({ data: null, error: ZEITGRENZE }));
    const budget = { frei: false };
    await mitUhr(() => seiteMitZweitemVersuch(abfrage, "Event-Pool", 2, budget, true));
    expect(abfrage).toHaveBeenCalledTimes(1);
  });

  it("wartet POOL_WARTEN_MS vor dem zweiten Versuch und verbraucht das Budget", async () => {
    const abfrage = vi
      .fn<() => Promise<Antwort>>()
      .mockResolvedValueOnce({ data: null, error: ZEITGRENZE })
      .mockResolvedValueOnce({ data: [], error: null });
    const budget = { frei: true };
    const p = seiteMitZweitemVersuch(abfrage, "Event-Pool", 0, budget, true);
    await vi.advanceTimersByTimeAsync(POOL_WARTEN_MS - 1);
    expect(abfrage).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    const antwort = await p;
    expect(abfrage).toHaveBeenCalledTimes(2);
    expect(antwort.error).toBeNull();
    expect(budget.frei).toBe(false);
  });
});
