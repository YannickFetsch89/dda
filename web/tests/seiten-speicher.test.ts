// Gespeicherte Detailseiten (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, E4/E5, Etappe A):
// Pool-Regel, Tag-Helfer, Einzel-Tag-Regel (Quelltext), Rahmen nur über rahmenDaten(), rahmenAusPool,
// eventEinzelnLaden im Vergleich zu eventLaden, Startmenge, Proxy-Merker für Events (V1).
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { heuteBerlin, plusTage } from "@/lib/datum";
import type { DddEvent, EventPool } from "@/lib/typen";

const z = vi.hoisted(() => ({ zeilen: [] as Record<string, unknown>[], fehler: false, client: true }));

vi.mock("next/cache", () => ({ cacheLife: () => {}, cacheTag: () => {}, revalidateTag: () => {} }));

/** Supabase-Attrappe für `events`: Pool-Abfrage (range) und Einzelabfrage (maybeSingle) mit ihren Filtern. */
function client() {
  const kette = () => {
    const eq: Record<string, unknown> = {};
    let lte: string | null = null;
    let lt: string | null = null; // Teil L der geteilten Pool-Abfrage: datum < heute (Plan A4 Stufe 2)
    let gteDatum: string | null = null; // Teil K / Fernpool: datum ≥ …
    const k: Record<string, unknown> = {};
    for (const m of ["select", "or", "not", "order"]) k[m] = () => k;
    k.eq = (f: string, w: unknown) => ((eq[f] = w), k);
    k.lte = (_f: string, w: string) => ((lte = w), k);
    k.lt = (_f: string, w: string) => ((lt = w), k);
    k.gte = (f: string, w: string) => (f === "datum" && (gteDatum = w), k);
    const sichtbar = (r: Record<string, unknown>) => eq.abgelehnt === undefined || r.abgelehnt === eq.abgelehnt;
    k.range = async (von: number) => {
      if (z.fehler) return { data: null, error: { message: "Zeitgrenze" } };
      const heute = heuteBerlin();
      const treffer = z.zeilen.filter(
        (r) =>
          sichtbar(r) &&
          (String(r.datum) >= heute || String(r.datum_bis ?? "") >= heute) &&
          (!lte || String(r.datum) <= lte) &&
          (!lt || String(r.datum) < lt) &&
          (!gteDatum || String(r.datum) >= gteDatum),
      );
      return { data: von === 0 ? treffer : [], error: null };
    };
    k.maybeSingle = async () => {
      if (z.fehler) return { data: null, error: { message: "Zeitgrenze" } };
      const r = z.zeilen.find((r) => sichtbar(r) && (eq.slug !== undefined ? r.slug === eq.slug : r.id === eq.id));
      return { data: r ?? null, error: null };
    };
    return k;
  };
  return { from: () => kette() };
}
vi.mock("@/lib/supabase-server", () => ({ leseClient: () => (z.client ? client() : null), dienstClient: () => null }));

import { eventEinzelnLaden, eventLaden } from "@/lib/daten";
import { rahmenAusPool } from "@/lib/rahmen-daten";
import { echteEvents, poolLadbar, poolPflicht, slugTag, tagBloecke } from "@/lib/seiten-speicher";
import { eventStartmengeAus } from "@/lib/sitemap-gruppen";

const WEB = path.join(__dirname, "..");
const lies = (p: string) => fs.readFileSync(path.join(WEB, p), "utf8");

describe("Pool-Regel und Tag-Helfer", () => {
  const pool = (quelle: EventPool["quelle"], fehler: string | null) => ({ quelle, fehler, events: [{ id: "x" }] as DddEvent[] });

  it("ladbar nur aus Supabase ohne Fehler", () => {
    expect(poolLadbar(pool("supabase", null))).toBe(true);
    expect(poolLadbar(pool("beispiel", null))).toBe(false);
    expect(poolLadbar(pool("supabase", "Zeitgrenze"))).toBe(false);
    expect(() => poolPflicht(pool("beispiel", "x"), "Event-Pool")).toThrow(/Event-Pool nicht ladbar/);
    expect(echteEvents(pool("supabase", "x"))).toEqual([]);
    expect(echteEvents(pool("supabase", null))).toHaveLength(1);
  });

  it("Slug-Tags höchstens 256 Zeichen, Blöcke höchstens 100", () => {
    expect(slugTag("event", "a-b")).toBe("event-slug-a-b");
    expect(slugTag("ort", "x".repeat(400))).toHaveLength(256);
    expect(tagBloecke(Array.from({ length: 250 }, (_, i) => `t${i}`)).map((b) => b.length)).toEqual([100, 100, 50]);
  });
});

describe("Einzel-Tag-Regel (E5): Lader mit ID- oder Slug-Eingabe setzen zuerst ihren Tag", () => {
  /** Bewusste Ausnahmen (Plan E5): eventLaden (Listen-Weg, auf gespeicherten Seiten nicht mehr benutzt),
   *  Magazin-Lader und guideHaeuserLaden (hängen an Sammel-Tags, keine Detailseite dieses Plans). */
  const AUSNAHMEN = new Set(["eventLaden", "beitragLaden", "eventsFuerIds", "orteFuerSlugs", "guideHaeuserLaden"]);
  const PARAMETER = /^(kennung|slug|eventId|id|ids)\s*:/;

  function lader(): { datei: string; name: string; erste: string }[] {
    const ergebnis: { datei: string; name: string; erste: string }[] = [];
    for (const datei of fs.readdirSync(path.join(WEB, "lib")).filter((d) => d.endsWith(".ts"))) {
      const text = lies(`lib/${datei}`);
      for (const m of text.matchAll(/export async function (\w+)\(([^)]*)\)[^\n]*\{\s*\n\s*"use cache";\s*((?:\/\/[^\n]*\n\s*)*)([^\n]+)/g)) {
        const [, name, param, , erste] = m;
        if (PARAMETER.test(param.trim())) ergebnis.push({ datei, name, erste: erste.trim() });
      }
    }
    return ergebnis;
  }

  it("findet die erwarteten Lader", () => {
    const namen = lader().map((l) => l.name);
    for (const n of ["eventEinzelnLaden", "eventOrtLink", "eventQuellenLaden", "ortZeileAbfragen", "programmLaden", "ortLaden", "spielstaetteLaden", "reiheLaden"]) {
      expect(namen).toContain(n);
    }
  });

  it("erste Anweisung ist ein cacheTag mit Einzel- oder Slug-Tag", () => {
    const verstoesse = lader()
      .filter((l) => !AUSNAHMEN.has(l.name))
      .filter((l) => !/^(cacheTag\((slugTag|eventTag|ortTag)\(|for \(const block of tagBloecke\()/.test(l.erste))
      .map((l) => `${l.datei} ${l.name}: ${l.erste}`);
    expect(verstoesse).toEqual([]);
  });
});

describe("Rahmen (E4)", () => {
  it("rahmen.tsx liest nur rahmenDaten(), keine Lader direkt", () => {
    const text = lies("components/rahmen.tsx");
    expect(text).toContain("rahmenDaten()");
    expect(text).not.toMatch(/eventPoolLaden|guideZahlenLaden|wochenZaehler|fernPoolLaden/);
  });

  const event = (id: string, datum: string, extra: Partial<DddEvent> = {}) =>
    ({ id, titel: id, datum, kategorie: "musik", stadtteil: "Bilk", preis: null, ...extra }) as DddEvent;
  const poolAus = (quelle: EventPool["quelle"], fehler: string | null): EventPool => {
    const heute = "2027-01-04";
    const events = [event("a", heute), event("b", "2027-01-05", { preis: "kostenlos" }), event("c", "2027-02-01")];
    return { heute, jetzt: "", events, alle: events, quelle, fehler };
  };

  it("echter Pool: Wochenzahlen, Gratis, Stadtteile", () => {
    const r = rahmenAusPool(poolAus("supabase", null), { spielplaetze: 3 } as never);
    expect(r.zaehler.musik).toBe(2);
    expect(r.gratis).toBe(1);
    expect(r.topStadtteile[0]).toBeTruthy();
  });

  it("Beispieldaten: keine Zahlen", () => {
    expect(rahmenAusPool(poolAus("beispiel", "x"), {})).toEqual({ zaehler: {}, gratis: 0, topStadtteile: [], guideZahlen: {} });
  });

  it("Beispieldaten-Hinweis ist restlos entfernt (Auftraggeber 23.12.2026)", () => {
    for (const datei of ["components/rahmen.tsx", "app/layout.tsx", "lib/rahmen-daten.ts", "app/globals.css", "app/admin/admin.css"]) {
      const text = lies(datei);
      expect(text, datei).not.toMatch(/DatenHinweis|daten-hinweis|Daten-Hinweis|beispielHinweis|Beispieldaten-Hinweis|Vorschau mit Beispieldaten/);
    }
  });

  it("Pool mit Fehler: keine Zahlen", () => {
    expect(rahmenAusPool(poolAus("supabase", "Zeitgrenze"), {}).zaehler).toEqual({});
  });
});

describe("eventEinzelnLaden wie eventLaden (E5)", () => {
  const heute = heuteBerlin();
  const zeile = (slug: string, datum: string, extra: Record<string, unknown> = {}) => ({
    id: `00000000-0000-4000-8000-${String(z.zeilen.length + 1).padStart(12, "0")}`,
    slug,
    titel: slug,
    datum,
    uhrzeit: "20:00:00",
    ort: "zakk",
    kategorie: "musik",
    abgelehnt: false,
    ...extra,
  });

  beforeEach(() => {
    z.fehler = false;
    z.client = true;
    z.zeilen = [];
    z.zeilen.push(zeile("im-pool", plusTage(heute, 3)));
    z.zeilen.push(zeile("vergangen", plusTage(heute, -20)));
    z.zeilen.push(zeile("laeuft", plusTage(heute, -10), { datum_bis: plusTage(heute, 30), ganztaegig: true }));
    z.zeilen.push(zeile("fern", plusTage(heute, 200)));
    z.zeilen.push(zeile("abgelehnt", plusTage(heute, 3), { abgelehnt: true }));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  for (const slug of ["im-pool", "vergangen", "laeuft", "fern"]) {
    it(`gleiche Daten: ${slug}`, async () => {
      const einzeln = await eventEinzelnLaden(slug);
      expect(einzeln?.slug).toBe(slug);
      expect(einzeln).toEqual(await eventLaden(slug));
    });
  }

  it("Altlink per UUID", async () => {
    const id = String(z.zeilen[1].id);
    expect((await eventEinzelnLaden(id))?.slug).toBe("vergangen");
  });

  it("abgelehnt und unbekannt → null", async () => {
    expect(await eventEinzelnLaden("abgelehnt")).toBeNull();
    expect(await eventEinzelnLaden("gibt-es-nicht")).toBeNull();
    expect(await eventLaden("abgelehnt")).toBeNull();
  });

  it("Lesefehler und fehlende Zugangsdaten → wirft (nie eine gespeicherte 404)", async () => {
    z.fehler = true;
    await expect(eventEinzelnLaden("im-pool")).rejects.toThrow(/nicht ladbar/);
    z.fehler = false;
    z.client = false;
    await expect(eventEinzelnLaden("im-pool")).rejects.toThrow(/nicht ladbar/);
  });
});

describe("Startmenge (E2)", () => {
  it("die ersten Events der Sitemap-Liste mit Slug, höchstens max", () => {
    const events = [
      { kategorie: "musik", slug: "a" },
      { kategorie: "kultur", slug: null },
      { kategorie: "familie", slug: "c" },
      { kategorie: "sport", slug: "d" },
    ] as DddEvent[];
    expect(eventStartmengeAus(events, 2)).toEqual([
      { kategorie: "musik", slug: "a" },
      { kategorie: "familie", slug: "c" },
    ]);
  });

  it("Event-Route nimmt die Startmenge aus derselben Zuordnung wie die Sitemap", () => {
    expect(lies("lib/sitemap-gruppen.ts")).toContain("eventStartmengeAus((await eventDaten()).zuordnung.events)");
    const seite = lies("app/event/[kategorie]/[slug]/page.tsx");
    expect(seite).toMatch(/generateStaticParams[\s\S]*eventStartmenge\(\)/);
    expect(seite).toContain('export const ensureStatic = "navigation"');
  });

  it("Event-Seite und Metadaten: Pool nur über poolPflicht, Slug-Tag zuerst, Profil „seite“ (CA3)", () => {
    const seite = lies("app/event/[kategorie]/[slug]/page.tsx");
    for (const name of ["eventMetaDaten", "EventSeiteGespeichert"]) {
      const start = seite.indexOf(`async function ${name}(`);
      expect(start, name).toBeGreaterThan(-1);
      const rumpf = seite.slice(start, start + 2500);
      expect(rumpf, name).toMatch(/"use cache";\s*(\/\/[^\n]*\n\s*)*cacheTag\(slugTag\("event", slug\)\);\s*(\/\/[^\n]*\n\s*)*cacheLife\("seite"\)/);
      expect(rumpf, name).toMatch(/poolPflicht\(await eventPoolLaden\(\)/);
    }
    // Kein Pool ohne Pool-Regel: jeder Aufruf von eventPoolLaden/fernPoolLaden steht in poolPflicht oder echteEvents
    const aufrufe = [...seite.matchAll(/(\w+)\(await (eventPoolLaden|fernPoolLaden)\(\)/g)].map((m) => m[1]);
    const nackt = [...seite.matchAll(/await (eventPoolLaden|fernPoolLaden)\(\)/g)].length;
    expect(aufrufe.length).toBe(nackt);
    expect(aufrufe.every((f) => f === "poolPflicht" || f === "echteEvents")).toBe(true);
  });
});

describe("Proxy-Merker für Events (V1)", () => {
  it("nach eventsZwischenspeicherVerwerfen fragt der Proxy neu", async () => {
    const { pfadPruefen, speicherLeeren, eventsZwischenspeicherVerwerfen } = await import("@/lib/pfad-pruefung");
    speicherLeeren();
    const alt = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_KEY };
    process.env.SUPABASE_URL = "https://test.supabase.co";
    process.env.SUPABASE_KEY = "test";
    let sichtbar = false;
    let abfragen = 0;
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("/events?") && url.includes("slug=eq.wieder-da")) {
        abfragen += 1;
        return new Response(sichtbar ? '[{"id":"x","kategorie":"musik","slug":"wieder-da"}]' : "[]", { status: 200 });
      }
      return new Response("[]", { status: 200 });
    });
    try {
      const vorher = await pfadPruefen("/event/musik/wieder-da");
      sichtbar = true; // im Admin wieder freigegeben
      expect(await pfadPruefen("/event/musik/wieder-da")).toEqual(vorher); // noch gemerkt
      const n = abfragen;
      await new Promise((r) => setTimeout(r, 2));
      eventsZwischenspeicherVerwerfen();
      await new Promise((r) => setTimeout(r, 2));
      const nachher = await pfadPruefen("/event/musik/wieder-da");
      expect(abfragen).toBeGreaterThan(n);
      expect(nachher).not.toEqual(vorher);
    } finally {
      vi.unstubAllGlobals();
      for (const [k, v] of [["SUPABASE_URL", alt.url], ["SUPABASE_KEY", alt.key]] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  });
});
