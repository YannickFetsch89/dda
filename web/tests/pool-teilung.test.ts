// Geteilte Pool-Abfrage (Plan Crawl-Geschwindigkeit, Etappe A4 Stufe 2, E30–E34): Teil L „laufend“ (datum < heute,
// datum_bis ≥ heute) und Teil K „kommend“ (heute ≤ datum ≤ bis) ergeben zusammen genau die Menge und Reihenfolge der
// ODER-Abfrage. Eine kleine Datenbank-Attrappe wendet die Filter, die Sortierung und `range` wirklich an.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { zustand } = vi.hoisted(() => ({ zustand: { client: null as unknown } }));
vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {} }));
vi.mock("@/lib/supabase-server", () => ({ leseClient: () => zustand.client, dienstClient: () => null }));

import { ausSupabaseLaden, POOL_GETEILT } from "@/lib/daten";
import { kommendeZaehlen } from "@/lib/spielstaetten-daten";

type Zeile = Record<string, unknown>;
type Abruf = { filter: string[]; von: number; bis: number; sortierung: string[] };

const HEUTE = "2027-01-01";

/**
 * Datenbank-Attrappe für `events`: eq, lt, gte, lte, not(… is null), or("a.gte.x,b.gte.x"), order und range wie
 * PostgREST (NULL-Vergleiche sind falsch). `abrufe` hält je Anfrage Filter, Range und Sortierung fest.
 * `immerVoll`: jede Seite liefert 1.000 Zeilen (Obergrenze der Seiten prüfen).
 */
function datenbank(zeilen: Zeile[], optionen: { immerVoll?: boolean; fehlerBeiAbruf?: number } = {}) {
  const abrufe: Abruf[] = [];
  const vergleich = (wert: unknown, op: string, soll: unknown): boolean => {
    if (wert === null || wert === undefined) return false;
    const a = String(wert);
    const b = String(soll);
    return op === "eq" ? wert === soll : op === "lt" ? a < b : op === "gte" ? a >= b : op === "lte" ? a <= b : false;
  };
  const from = () => {
    const bedingungen: ((z: Zeile) => boolean)[] = [];
    const abruf: Abruf = { filter: [], von: 0, bis: 0, sortierung: [] };
    const k: Record<string, unknown> = {};
    k.select = () => k;
    for (const op of ["eq", "lt", "gte", "lte"]) {
      k[op] = (spalte: string, soll: unknown) => {
        abruf.filter.push(`${spalte}.${op}.${soll}`);
        bedingungen.push((z) => vergleich(z[spalte], op, soll));
        return k;
      };
    }
    k.not = (spalte: string, op: string, soll: unknown) => {
      abruf.filter.push(`${spalte}.not.${op}.${soll}`);
      bedingungen.push((z) => z[spalte] !== null && z[spalte] !== undefined);
      return k;
    };
    k.or = (ausdruck: string) => {
      abruf.filter.push(`or(${ausdruck})`);
      const teile = ausdruck.split(",").map((t) => t.split("."));
      bedingungen.push((z) => teile.some(([spalte, op, ...rest]) => vergleich(z[spalte], op, rest.join("."))));
      return k;
    };
    k.order = (spalte: string) => (abruf.sortierung.push(spalte), k);
    k.range = async (von: number, bis: number) => {
      abruf.von = von;
      abruf.bis = bis;
      abrufe.push(abruf);
      if (optionen.fehlerBeiAbruf === abrufe.length) return { data: null, error: { message: "kaputt" } };
      if (optionen.immerVoll) return { data: Array.from({ length: 1000 }, (_, i) => zeile(`v${abrufe.length}-${i}`, "2027-02-01")), error: null };
      const treffer = zeilen
        .filter((z) => bedingungen.every((b) => b(z)))
        .sort((x, y) => {
          for (const s of abruf.sortierung) {
            const a = String(x[s]);
            const b = String(y[s]);
            if (a !== b) return a < b ? -1 : 1;
          }
          return 0;
        });
      return { data: treffer.slice(von, bis + 1), error: null };
    };
    return k;
  };
  return { client: { from }, abrufe };
}

function zeile(id: string, datum: string, extra: Zeile = {}): Zeile {
  return { id, titel: `Event ${id}`, datum, datum_bis: null, ort: "Zakk", kategorie: "musik", abgelehnt: false, ort_id: null, ...extra };
}

/** Beispielbestand: Vergangenheit, laufende (> 1.000, mehrere Seiten), kommende (> 1.000), abgelehnte, späte, leeres datum_bis. */
function bestand(): Zeile[] {
  const z: Zeile[] = [
    zeile("vorbei-1", "2026-12-01"),
    zeile("vorbei-2", "2026-12-20", { datum_bis: "2026-12-31" }), // gestern zu Ende
    zeile("laeuft-heute-ende", "2026-12-10", { datum_bis: HEUTE }), // endet heute → laufend
    zeile("laeuft-abgelehnt", "2026-12-10", { datum_bis: "2027-02-01", abgelehnt: true }),
    zeile("heute-1", HEUTE),
    zeile("heute-0", HEUTE), // gleiche datum, Reihenfolge nach id
    zeile("heute-mehrtaegig", HEUTE, { datum_bis: "2027-01-05" }), // datum ≥ heute → nur in K
    zeile("grenze-bis", "2027-03-02"), // = bis (heute + 60) → noch dabei
    zeile("spaet", "2027-03-03"), // hinter bis → nicht im Pool
    zeile("spaet-mehrtaegig", "2027-03-10", { datum_bis: "2027-04-01" }), // hinter bis, datum_bis ≥ heute → nicht im Pool
    zeile("kommend-abgelehnt", "2027-01-10", { abgelehnt: true }),
  ];
  for (let i = 0; i < 1200; i++) {
    const tag = String(1 + (i % 28)).padStart(2, "0");
    z.push(zeile(`lauf-${String(i).padStart(4, "0")}`, `2026-11-${tag}`, { datum_bis: "2027-01-20", ort_id: i % 3 ? `ort-${i % 7}` : null }));
  }
  for (let i = 0; i < 2500; i++) {
    const tag = String(1 + (i % 59));
    const datum = new Date(Date.UTC(2027, 0, Number(tag))).toISOString().slice(0, 10);
    z.push(zeile(`komm-${String(i).padStart(4, "0")}`, datum, { ort_id: i % 4 ? `ort-${i % 9}` : null }));
  }
  // weit in der Zukunft (nur für kommendeJeOrt ohne Obergrenze)
  for (let i = 0; i < 30; i++) z.push(zeile(`fern-${i}`, "2027-06-01", { ort_id: "ort-fern" }));
  return z;
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T10:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("Pool geteilt (E30, E31)", () => {
  it("Schalter im Betrieb an", () => {
    expect(POOL_GETEILT).toBe(true);
  });

  it("geteilt und ODER-Abfrage liefern am Beispielbestand dieselbe Liste in derselben Reihenfolge", async () => {
    const zeilen = bestand();
    const geteilt = datenbank(zeilen);
    zustand.client = geteilt.client;
    const neu = await ausSupabaseLaden("Event-Pool", HEUTE, undefined, false, true);
    const alt = datenbank(zeilen);
    zustand.client = alt.client;
    const vorher = await ausSupabaseLaden("Event-Pool", HEUTE, undefined, false, false);

    expect(neu.map((e) => e.id)).toEqual(vorher.map((e) => e.id));
    expect(neu).toHaveLength(1 + 1200 + 3 + 1 + 2500); // laeuft-heute-ende, laufende, heute-*, grenze-bis, komm-*
    const ids = new Set(neu.map((e) => e.id));
    for (const raus of ["vorbei-1", "vorbei-2", "laeuft-abgelehnt", "spaet", "spaet-mehrtaegig", "kommend-abgelehnt"]) {
      expect(ids.has(raus)).toBe(false);
    }
    for (const drin of ["laeuft-heute-ende", "heute-0", "heute-1", "heute-mehrtaegig", "grenze-bis"]) expect(ids.has(drin)).toBe(true);
    expect(new Set(neu.map((e) => e.id)).size).toBe(neu.length); // keine Doppelten
  });

  it("Versatz beginnt in jedem Teil bei 0 (L über zwei Seiten, K über drei), Filter je Teil", async () => {
    const db = datenbank(bestand());
    zustand.client = db.client;
    await ausSupabaseLaden("Event-Pool", HEUTE, undefined, false, true);
    expect(db.abrufe.map((a) => a.von)).toEqual([0, 1000, 0, 1000, 2000]);
    const [l1, , k1] = db.abrufe;
    expect(l1.filter).toEqual(["abgelehnt.eq.false", `datum.lt.${HEUTE}`, `datum_bis.gte.${HEUTE}`]);
    expect(k1.filter).toEqual(["abgelehnt.eq.false", `datum.gte.${HEUTE}`, "datum.lte.2027-03-02"]);
    for (const a of db.abrufe) expect(a.sortierung).toEqual(["datum", "id"]);
  });

  it("L leer → nur eine L-Anfrage, dann K", async () => {
    const db = datenbank([zeile("a", HEUTE), zeile("b", "2027-01-02")]);
    zustand.client = db.client;
    const pool = await ausSupabaseLaden("Event-Pool", HEUTE, undefined, false, true);
    expect(pool.map((e) => e.id)).toEqual(["a", "b"]);
    expect(db.abrufe).toHaveLength(2);
  });

  it("Magazin-Pool: spätere Obergrenze gilt für Teil K", async () => {
    const db = datenbank([zeile("a", "2027-04-01"), zeile("b", "2027-05-01")]);
    zustand.client = db.client;
    const pool = await ausSupabaseLaden("Magazin-Pool", HEUTE, "2027-04-15", false, true);
    expect(pool.map((e) => e.id)).toEqual(["a"]);
    expect(db.abrufe[1].filter).toContain("datum.lte.2027-04-15");
  });

  it("Schalter aus → eine ODER-Abfrage wie vor Stufe 2", async () => {
    const db = datenbank(bestand());
    zustand.client = db.client;
    await ausSupabaseLaden("Event-Pool", HEUTE, undefined, false, false);
    expect(db.abrufe[0].filter).toEqual(["abgelehnt.eq.false", `or(datum.gte.${HEUTE},datum_bis.gte.${HEUTE})`, "datum.lte.2027-03-02"]);
    expect(db.abrufe.every((a) => a.filter[1].startsWith("or("))).toBe(true);
  });

  it("Fernpool bleibt ungeteilt", async () => {
    const db = datenbank([zeile("a", "2027-03-10")]);
    zustand.client = db.client;
    await ausSupabaseLaden("Fernpool", "2027-03-03", "2027-12-31", true, true);
    expect(db.abrufe).toHaveLength(1);
    expect(db.abrufe[0].filter).toEqual(["abgelehnt.eq.false", "datum.gte.2027-03-03", "kategorie.not.is.null", "datum.lte.2027-12-31"]);
  });

  it("Obergrenze: geteilt höchstens 21 Seiten, ungeteilt 20", async () => {
    const geteilt = datenbank([], { immerVoll: true });
    zustand.client = geteilt.client;
    const neu = await ausSupabaseLaden("Event-Pool", HEUTE, undefined, false, true);
    expect(geteilt.abrufe).toHaveLength(21);
    expect(neu).toHaveLength(21_000);
    const alt = datenbank([], { immerVoll: true });
    zustand.client = alt.client;
    await ausSupabaseLaden("Event-Pool", HEUTE, undefined, false, false);
    expect(alt.abrufe).toHaveLength(20);
  });
});

describe("kommendeJeOrt geteilt (E32)", () => {
  type Client = Parameters<typeof kommendeZaehlen>[0];

  it("geteilt und ODER-Abfrage zählen gleich, auch ohne Obergrenze und bei leerem ort_id", async () => {
    const zeilen = bestand();
    const neu = await kommendeZaehlen(datenbank(zeilen).client as unknown as Client, HEUTE, true);
    const alt = await kommendeZaehlen(datenbank(zeilen).client as unknown as Client, HEUTE, false);
    expect([...neu.entries()].sort()).toEqual([...alt.entries()].sort());
    expect(neu.get("ort-fern")).toBe(30);
    expect(neu.has("null")).toBe(false);
  });

  it("Versatz je Teil ab 0, Sortierung datum, id, Filter wie im Code", async () => {
    const db = datenbank(bestand());
    await kommendeZaehlen(db.client as unknown as Client, HEUTE, true);
    const laufend = db.abrufe.filter((a) => a.filter.includes(`datum.lt.${HEUTE}`));
    const kommend = db.abrufe.filter((a) => !a.filter.includes(`datum.lt.${HEUTE}`));
    expect(laufend.map((a) => a.von)).toEqual([0]); // 800 laufende mit ort_id
    expect(kommend.map((a) => a.von)).toEqual([0, 1000]); // 1.875 + 30 kommende mit ort_id
    expect(laufend[0].filter).toEqual(["abgelehnt.eq.false", "ort_id.not.is.null", `datum.lt.${HEUTE}`, `datum_bis.gte.${HEUTE}`]);
    expect(kommend[0].filter).toEqual(["abgelehnt.eq.false", "ort_id.not.is.null", `datum.gte.${HEUTE}`]);
    for (const a of db.abrufe) expect(a.sortierung).toEqual(["datum", "id"]);
  });

  it("Schalter aus → ODER-Abfrage nach id", async () => {
    const db = datenbank(bestand());
    await kommendeZaehlen(db.client as unknown as Client, HEUTE, false);
    expect(db.abrufe[0].filter[2]).toBe(`or(datum.gte.${HEUTE},datum_bis.gte.${HEUTE})`);
    expect(db.abrufe[0].sortierung).toEqual(["id"]);
  });

  it("höchstens 50 Seiten über beide Teile; Fehler wirft", async () => {
    const voll = datenbank([], { immerVoll: true });
    await kommendeZaehlen(voll.client as unknown as Client, HEUTE, true);
    expect(voll.abrufe).toHaveLength(50);
    await expect(
      kommendeZaehlen(datenbank(bestand(), { fehlerBeiAbruf: 2 }).client as unknown as Client, HEUTE, true),
    ).rejects.toThrow("kaputt");
  });
});
