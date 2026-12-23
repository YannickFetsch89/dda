// Admin-Routen verwerfen gespeicherte Seiten gezielt (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, E5, V1).
// Je Route und Aktion: welche Tags mit `{ expire: 0 }`, Sammel-Tags nur 'max', Notfall bei unlesbaren IDs.
// Anmeldung und Datenbank sind Attrappen – kein Netz.
import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const E1 = "11111111-1111-4111-8111-111111111111";
const E2 = "22222222-2222-4222-8222-222222222222";
const O1 = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const O2 = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const V1 = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

type Antwort = { data?: unknown; error?: { message: string; code?: string } | null };

const z = vi.hoisted(() => ({
  tags: [] as [string, unknown][],
  /** Antwort je Tabelle (und optional Operation): tabelle → (Aufrufe) → Antwort */
  antworten: {} as Record<string, (aufrufe: [string, unknown[]][]) => Antwort>,
  rpc: {} as Record<string, Antwort>,
  body: {} as Record<string, unknown>,
}));

vi.mock("next/cache", () => ({
  revalidateTag: (tag: string, art: unknown) => z.tags.push([tag, art]),
  cacheLife: () => {},
  cacheTag: () => {},
}));
vi.mock("@/lib/admin/protokoll", () => ({ protokollieren: async () => {} }));
vi.mock("@/lib/admin/route", () => ({
  adminAntwort: (status: number, daten: unknown) => new Response(JSON.stringify(daten), { status }),
  adminRoute: async (_r: Request, _o: unknown, handler: (ctx: unknown) => Promise<Response>) =>
    handler({ admin: { db: db() }, body: z.body, setCookies: [] }),
}));

/** Abfragekette: jede Methode merkt sich den Aufruf, `await` liefert die Antwort der Tabelle. */
function kette(tabelle: string): unknown {
  const aufrufe: [string, unknown[]][] = [];
  const p: unknown = new Proxy(function () {}, {
    get(_ziel, prop) {
      if (prop === "then") {
        const f = z.antworten[tabelle];
        const a = f ? f(aufrufe) : { data: null, error: null };
        return (ok: (v: unknown) => unknown, nein: (e: unknown) => unknown) => Promise.resolve(a).then(ok, nein);
      }
      return (...args: unknown[]) => {
        aufrufe.push([String(prop), args]);
        return p;
      };
    },
  });
  return p;
}
function db() {
  return {
    from: (t: string) => kette(t),
    rpc: async (name: string) => z.rpc[name] ?? { data: {}, error: null },
  };
}

const sofort = () => z.tags.filter(([, a]) => JSON.stringify(a) === '{"expire":0}').map(([t]) => t).sort();
const max = () => z.tags.filter(([, a]) => a === "max").map(([t]) => t).sort();
const anfrage = () => new Request("https://admin.diesdas.events/x", { method: "POST" });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) }) as never;
const eventsStand = () => (globalThis as Record<string, unknown>).__dddEventsStand;

/** Event-Zeile, wie die Route sie vor der Änderung liest */
const eventZeile = { id: E1, slug: "konzert-zakk-2027-01-10", titel: "Konzert", datum: "2027-01-10", uhrzeit: "20:00:00", ort: "zakk", ort_id: O1, kategorie: "musik", redaktion_felder: [], abgleich_datum: null };

beforeEach(() => {
  z.tags = [];
  z.antworten = {};
  z.rpc = {};
  z.body = {};
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("Bausteine", () => {
  it("eventsVerwerfen: Einzel-, Seiten-, Slug-Tag sofort, `events` 'max', Proxy-Merker geleert", async () => {
    const { eventsVerwerfen } = await import("@/lib/admin/seiten-verwerfen");
    const vorher = eventsStand();
    await new Promise((r) => setTimeout(r, 2));
    eventsVerwerfen([E1.toUpperCase(), E1, null, ""], ["mein-slug", undefined]);
    expect(sofort()).toEqual([`event-${E1}`, `event-seite-${E1}`, "event-slug-mein-slug"].sort());
    expect(max()).toEqual(["events"]);
    expect(eventsStand()).not.toBe(vorher);
  });

  it("orteVerwerfen: Orts-Tags sofort, `orte` 'max'", async () => {
    const { orteVerwerfen } = await import("@/lib/admin/seiten-verwerfen");
    orteVerwerfen([O1], ["zakk"]);
    expect(sofort()).toEqual([`ort-${O1}`, `ort-seite-${O1}`, "ort-slug-zakk"].sort());
    expect(max()).toEqual(["orte"]);
  });

  it("sammelTagNotfall: Sammel-Tag sofort, mit Logzeile", async () => {
    const { sammelTagNotfall } = await import("@/lib/admin/seiten-verwerfen");
    sammelTagNotfall("events", "Test");
    expect(sofort()).toEqual(["events"]);
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("Test"));
  });

  it("vorschlagFolgen je Art", async () => {
    const { vorschlagFolgen } = await import("@/lib/admin/seiten-verwerfen");
    expect(vorschlagFolgen("dublette", { behalten: E1, dublette: E2 })).toEqual({ events: [E1, E2], orte: [], orteListe: false, bild: E1 });
    expect(vorschlagFolgen("gebiet", { event: E1 })?.events).toEqual([E1]);
    expect(vorschlagFolgen("adresse", { event: E1 })?.events).toEqual([E1]);
    expect(vorschlagFolgen("ort_id", { event: E1, ort_id: O2, bisher: O1 })).toEqual({ events: [E1], orte: [O2, O1], orteListe: true, bild: null });
    expect(vorschlagFolgen("ort_id", { event: E1, ort_id: O2, bisher: null })?.orte).toEqual([O2]);
    expect(vorschlagFolgen("ortsname", { events: [E1, E2] })).toEqual({ events: [E1, E2], orte: [], orteListe: true, bild: null });
    expect(vorschlagFolgen("neu", {})).toBeNull();
    // bekannte Art ohne Pflicht-IDs → Notfall (CA4)
    expect(vorschlagFolgen("dublette", { behalten: E1 })).toBeNull();
    expect(vorschlagFolgen("gebiet", {})).toBeNull();
    expect(vorschlagFolgen("adresse", { event: "kaputt" })).toBeNull();
    expect(vorschlagFolgen("ort_id", { event: E1 })).toBeNull();
    expect(vorschlagFolgen("ortsname", { events: [] })).toBeNull();
    expect(vorschlagFolgen("ortsname", { events: [E1, "kaputt"] })).toBeNull();
    expect(vorschlagFolgen("ort_id", null)).toBeNull();
  });
});

describe("events/[id]", () => {
  it("bearbeiten: nur dieses Event sofort (mit Slug), `events` 'max', keine Orte", async () => {
    z.antworten.events = (a) => (a.some(([m]) => m === "update") ? { error: null } : { data: eventZeile, error: null });
    z.body = { felder: { titel: "Konzert neu" } };
    const { POST } = await import("@/app/api/admin/events/[id]/route");
    expect((await POST(anfrage(), ctx(E1))).status).toBe(200);
    expect(sofort()).toEqual([`event-${E1}`, `event-seite-${E1}`, `event-slug-${eventZeile.slug}`].sort());
    expect(max()).toEqual(["events"]);
  });

  it("umgehängt (ort_id): auch alter und neuer Ort (K2)", async () => {
    z.antworten.events = (a) => (a.some(([m]) => m === "update") ? { error: null } : { data: eventZeile, error: null });
    z.body = { felder: { ort_id: O2 } };
    const { POST } = await import("@/app/api/admin/events/[id]/route");
    expect((await POST(anfrage(), ctx(E1))).status).toBe(200);
    expect(sofort()).toEqual(expect.arrayContaining([`ort-${O1}`, `ort-${O2}`, `ort-seite-${O1}`, `ort-seite-${O2}`, `event-${E1}`]));
    expect(max()).toEqual(["events", "orte"]);
  });

  it("Bild geändert: zusätzlich Bild-Tag sofort", async () => {
    z.antworten.events = (a) => (a.some(([m]) => m === "update") ? { error: null } : { data: eventZeile, error: null });
    z.body = { felder: { bild_url: "/ort-bilder/x.webp" } };
    const { POST } = await import("@/app/api/admin/events/[id]/route");
    await POST(anfrage(), ctx(E1));
    expect(sofort()).toContain(`event-bild-${E1}`);
  });

  it("dublette: beide Events mit Slugs, Bild des behaltenen", async () => {
    z.antworten.events = (a) =>
      a.some(([m, args]) => m === "eq" && args[1] === E2)
        ? { data: { id: E2, slug: "behalten-slug", kategorie: "musik", uhrzeit: null, quelle_name: "x", quelle_url: "y" }, error: null }
        : { data: eventZeile, error: null };
    z.body = { aktion: "dublette", behalten: E2 };
    const { POST } = await import("@/app/api/admin/events/[id]/route");
    expect((await POST(anfrage(), ctx(E1))).status).toBe(200);
    expect(sofort()).toEqual(
      [`event-${E1}`, `event-seite-${E1}`, `event-${E2}`, `event-seite-${E2}`, `event-slug-${eventZeile.slug}`, "event-slug-behalten-slug", `event-bild-${E2}`].sort(),
    );
    expect(max()).toEqual(["events"]);
  });

  it("zuruecksetzen: dieses Event", async () => {
    z.antworten.events = (a) => (a.some(([m]) => m === "update") ? { error: null } : { data: eventZeile, error: null });
    z.body = { aktion: "zuruecksetzen" };
    const { POST } = await import("@/app/api/admin/events/[id]/route");
    await POST(anfrage(), ctx(E1));
    expect(sofort()).toEqual([`event-${E1}`, `event-seite-${E1}`, `event-slug-${eventZeile.slug}`].sort());
  });
});

describe("empfehlungen", () => {
  it("jede Flagge: nur dieses Event", async () => {
    z.antworten.events = (a) => (a.some(([m]) => m === "update") ? { error: null } : { data: { tipp_des_tages: false }, error: null });
    for (const flagge of ["tipp", "highlight", "top", "nicht_empfehlen"]) {
      z.tags = [];
      z.body = { event: E1, flagge, wert: true };
      const { POST } = await import("@/app/api/admin/empfehlungen/route");
      expect((await POST(anfrage())).status).toBe(200);
      expect(sofort()).toEqual([`event-${E1}`, `event-seite-${E1}`]);
      expect(max()).toEqual(["events"]);
    }
  });
});

describe("orte/[id]", () => {
  const ortZeile = { id: O1, slug: "zakk", typ: "spielstaette", name: "zakk" };

  it("score: dieser Ort mit Slug, keine Events", async () => {
    z.antworten.orte = () => ({ data: ortZeile, error: null });
    z.body = { aktion: "score", score: 7, grund: "gut" };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    expect((await POST(anfrage(), ctx(O1))).status).toBe(200);
    expect(sofort()).toEqual([`ort-${O1}`, `ort-seite-${O1}`, "ort-slug-zakk"].sort());
    expect(max()).toEqual(["orte"]);
  });

  it("zusammenlegen: beide Orte (mit beiden Slugs, CA5) und alle vorher gelesenen Events", async () => {
    z.antworten.orte = (a) =>
      a.some(([m, args]) => m === "eq" && args[1] === O2) ? { data: { slug: "ziel-ort" }, error: null } : { data: ortZeile, error: null };
    z.antworten.events = () => ({ data: [{ id: E1 }, { id: E2 }], error: null });
    z.body = { aktion: "zusammenlegen", nach: O2, grund: "doppelt" };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    expect((await POST(anfrage(), ctx(O1))).status).toBe(200);
    expect(sofort()).toEqual(
      [`ort-${O1}`, `ort-seite-${O1}`, `ort-${O2}`, `ort-seite-${O2}`, "ort-slug-zakk", "ort-slug-ziel-ort", `event-${E1}`, `event-seite-${E1}`, `event-${E2}`, `event-seite-${E2}`].sort(),
    );
    expect(max()).toEqual(["events", "orte"]);
  });

  it("schliessen: Event-IDs nicht lesbar → Notfall auf `events`, Ort trotzdem gezielt", async () => {
    z.antworten.orte = () => ({ data: ortZeile, error: null });
    z.antworten.events = () => ({ data: null, error: { message: "Zeitgrenze" } });
    z.body = { aktion: "schliessen", grund: "geschlossen" };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    expect((await POST(anfrage(), ctx(O1))).status).toBe(200);
    expect(sofort()).toEqual(["events", `ort-${O1}`, `ort-seite-${O1}`, "ort-slug-zakk"].sort());
    expect(max()).toEqual(["orte"]);
  });

  it("schliessen: Events seitenweise ohne Obergrenze", async () => {
    z.antworten.orte = () => ({ data: ortZeile, error: null });
    const seite = (von: number, n: number) => Array.from({ length: n }, (_, i) => ({ id: `00000000-0000-4000-8000-${String(von + i).padStart(12, "0")}` }));
    z.antworten.events = (a) => {
      const range = a.find(([m]) => m === "range")?.[1] as [number, number];
      return { data: range[0] === 0 ? seite(0, 1000) : seite(1000, 5), error: null };
    };
    z.body = { aktion: "schliessen", grund: "geschlossen" };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    await POST(anfrage(), ctx(O1));
    expect(sofort().filter((t) => t.startsWith("event-seite-")).length).toBe(1005);
  });

  it("schliessen mit Ziel: Ziel-Ort mit Slug (CA5)", async () => {
    z.antworten.orte = (a) =>
      a.some(([m, args]) => m === "eq" && args[1] === O2) ? { data: { slug: "ziel-ort" }, error: null } : { data: ortZeile, error: null };
    z.antworten.events = () => ({ data: [], error: null });
    z.body = { aktion: "schliessen", ziel: O2, grund: "geschlossen" };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    expect((await POST(anfrage(), ctx(O1))).status).toBe(200);
    expect(sofort()).toEqual([`ort-${O1}`, `ort-seite-${O1}`, `ort-${O2}`, `ort-seite-${O2}`, "ort-slug-zakk", "ort-slug-ziel-ort"].sort());
  });

  // Alle übrigen Aktionen: genau dieser Ort (Einzel-, Seiten-, Slug-Tag), `orte` 'max', keine Events (CA3)
  const ORT_TAGS = [`ort-${O1}`, `ort-seite-${O1}`, "ort-slug-zakk"].sort();
  const faelle: [string, Record<string, unknown>, string[]][] = [
    ["Stammdaten", { felder: { untertitel: "Neu" } }, ORT_TAGS],
    ["Text freigegeben", { aktion: "text", text: "x".repeat(250), quellen: ["https://zakk.de"], freigeben: true }, ORT_TAGS],
    ["Bild", { aktion: "bild", bild: { art: "keins" } }, [...ORT_TAGS, "ort-foto:zakk"].sort()],
    ["Bildausschnitt", { aktion: "bild_fokus", fokus: "oben" }, ORT_TAGS],
    ["Instagram übernehmen", { aktion: "instagram", instagram: "uebernehmen", handle: "zakk_duesseldorf" }, ORT_TAGS],
    ["Club", { aktion: "club", club: "freigeben" }, ORT_TAGS],
    ["Weihnachtsmarkt", { aktion: "wm", wm: "rang", wert: 3 }, ORT_TAGS],
    ["Spielplatz", { aktion: "spielplatz", spielplatz: "bestaetigen" }, ORT_TAGS],
  ];
  for (const [name, body, erwartet] of faelle) {
    it(`${name}: dieser Ort`, async () => {
      z.antworten.orte = (a) => (a.some(([m]) => m === "update") ? { data: [{ id: O1 }], error: null } : { data: { ...ortZeile, untertitel: "Alt" }, error: null });
      z.body = body;
      const { POST } = await import("@/app/api/admin/orte/[id]/route");
      expect((await POST(anfrage(), ctx(O1))).status).toBe(200);
      expect(sofort()).toEqual(erwartet);
      expect(max()).toEqual(["orte"]);
    });
  }

  it("Text nur als Entwurf / Instagram verwerfen: nichts verworfen", async () => {
    z.antworten.orte = () => ({ data: ortZeile, error: null });
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    z.body = { aktion: "text", text: "x".repeat(250), quellen: [], freigeben: false };
    expect((await POST(anfrage(), ctx(O1))).status).toBe(200);
    z.body = { aktion: "instagram", instagram: "verwerfen", handle: "zakk_duesseldorf" };
    expect((await POST(anfrage(), ctx(O1))).status).toBe(200);
    expect(z.tags).toEqual([]);
  });

  it("zuordnung_loesen: Ort und gelöstes Event", async () => {
    z.antworten.orte = () => ({ data: ortZeile, error: null });
    z.body = { aktion: "zuordnung_loesen", event: E1 };
    const { POST } = await import("@/app/api/admin/orte/[id]/route");
    await POST(anfrage(), ctx(O1));
    expect(sofort()).toEqual([`ort-${O1}`, `ort-seite-${O1}`, "ort-slug-zakk", `event-${E1}`, `event-seite-${E1}`].sort());
  });
});

describe("protokoll (Rückgängig)", () => {
  it("Event: dieses Event mit Slug", async () => {
    z.antworten.admin_protokoll = () => ({
      data: { id: V1, aktion: "event_bearbeiten", tabelle: "events", ziel_id: E1, vorher: { titel: "Alt" }, nachher: { titel: "Konzert" } },
      error: null,
    });
    z.antworten.events = (a) => (a.some(([m]) => m === "update") ? { data: [{ id: E1 }], error: null } : { data: eventZeile, error: null });
    z.body = { aktion: "rueckgaengig", id: V1 };
    const { POST } = await import("@/app/api/admin/protokoll/route");
    expect((await POST(anfrage())).status).toBe(200);
    expect(sofort()).toEqual([`event-${E1}`, `event-seite-${E1}`, `event-slug-${eventZeile.slug}`].sort());
    expect(max()).toEqual(["events"]);
  });

  it("Ort: dieser Ort mit Slug (Abfrage liest slug)", async () => {
    z.antworten.admin_protokoll = () => ({
      data: { id: V1, aktion: "ort_bearbeiten", tabelle: "orte", ziel_id: O1, vorher: { untertitel: "Alt" }, nachher: { untertitel: "Neu" } },
      error: null,
    });
    z.antworten.orte = (a) =>
      a.some(([m]) => m === "update") ? { data: [{ id: O1 }], error: null } : { data: { id: O1, slug: "zakk", typ: "spielstaette", untertitel: "Neu" }, error: null };
    z.body = { aktion: "rueckgaengig", id: V1 };
    const { POST } = await import("@/app/api/admin/protokoll/route");
    expect((await POST(anfrage())).status).toBe(200);
    expect(sofort()).toEqual([`ort-${O1}`, `ort-seite-${O1}`, "ort-slug-zakk"].sort());
    expect(max()).toEqual(["orte"]);
  });
});

describe("vorschlaege", () => {
  it("annehmen ort_id: Event, neuer und bisheriger Ort", async () => {
    z.antworten.admin_vorschlaege = () => ({ data: { art: "ort_id", vorschlag: { event: E1, ort_id: O2, bisher: O1 } }, error: null });
    z.body = { aktion: "annehmen" };
    const { POST } = await import("@/app/api/admin/vorschlaege/[id]/route");
    expect((await POST(anfrage(), ctx(V1))).status).toBe(200);
    expect(sofort()).toEqual([`event-${E1}`, `event-seite-${E1}`, `ort-${O1}`, `ort-seite-${O1}`, `ort-${O2}`, `ort-seite-${O2}`].sort());
    expect(max()).toEqual(["events", "orte"]);
  });

  it("annehmen dublette: beide Events und Bild des behaltenen", async () => {
    z.antworten.admin_vorschlaege = () => ({ data: { art: "dublette", vorschlag: { behalten: E1, dublette: E2 } }, error: null });
    z.body = { aktion: "annehmen" };
    const { POST } = await import("@/app/api/admin/vorschlaege/[id]/route");
    await POST(anfrage(), ctx(V1));
    expect(sofort()).toEqual([`event-${E1}`, `event-seite-${E1}`, `event-${E2}`, `event-seite-${E2}`, `event-bild-${E1}`].sort());
    expect(max()).toEqual(["events"]);
  });

  it("Vorschlag nicht lesbar: Notfall auf beide Sammel-Tags", async () => {
    z.antworten.admin_vorschlaege = () => ({ data: null, error: { message: "kaputt" } });
    z.body = { aktion: "annehmen" };
    const { POST } = await import("@/app/api/admin/vorschlaege/[id]/route");
    await POST(anfrage(), ctx(V1));
    expect(sofort()).toEqual(["events", "orte"]);
  });

  it("bekannte Art ohne Event-ID: Notfall statt stiller Lücke (CA4)", async () => {
    z.antworten.admin_vorschlaege = () => ({ data: { art: "gebiet", vorschlag: {} }, error: null });
    z.body = { aktion: "annehmen" };
    const { POST } = await import("@/app/api/admin/vorschlaege/[id]/route");
    await POST(anfrage(), ctx(V1));
    expect(sofort()).toEqual(["events", "orte"]);
  });

  it("ablehnen: nichts verworfen", async () => {
    z.antworten.admin_vorschlaege = () => ({ data: { art: "ort_id", vorschlag: { event: E1 } }, error: null });
    z.body = { aktion: "ablehnen" };
    const { POST } = await import("@/app/api/admin/vorschlaege/[id]/route");
    await POST(anfrage(), ctx(V1));
    expect(z.tags).toEqual([]);
  });

  it("sammel: Vereinigung über alle angenommenen Vorschläge", async () => {
    z.antworten.admin_vorschlaege = () => ({
      data: [
        { id: V1, art: "ortsname", status: "offen", vorschlag: { events: [E1, E2] } },
        { id: E2, art: "adresse", status: "offen", vorschlag: { event: E1 } },
      ],
      error: null,
    });
    z.body = { aktion: "annehmen", ids: [V1, E2] };
    const { POST } = await import("@/app/api/admin/vorschlaege/sammel/route");
    expect((await POST(anfrage())).status).toBe(200);
    expect(sofort()).toEqual([`event-${E1}`, `event-seite-${E1}`, `event-${E2}`, `event-seite-${E2}`].sort());
    expect(max()).toEqual(["events", "orte"]);
  });
});

describe("meldungen (Quelltext: Freigabe und Übernahme haben viele Datenbankschritte)", () => {
  const quelle = fs.readFileSync(path.join(__dirname, "../app/api/admin/meldungen/route.ts"), "utf8");
  it("freigeben: neues Event über eventsVerwerfen (V1), `vorhanden` mit ID und Slug", () => {
    expect(quelle).toContain("eventsVerwerfen([eventId]);");
    expect(quelle).toContain("eventsVerwerfen([ziel.id], [ziel.slug]);");
  });
});

describe("Tag-Regel (E5): Sammel-Tags nur mit 'max'", () => {
  /** Alle .ts/.tsx unter app/ und lib/ */
  function dateien(ordner: string): string[] {
    return fs.readdirSync(ordner, { withFileTypes: true }).flatMap((d) => {
      const p = path.join(ordner, d.name);
      return d.isDirectory() ? dateien(p) : /\.tsx?$/.test(d.name) ? [p] : [];
    });
  }
  const wurzel = path.join(__dirname, "..");
  const alle = [...dateien(path.join(wurzel, "app")), ...dateien(path.join(wurzel, "lib"))];

  it("kein revalidateTag auf `events`/`orte` außer mit 'max' (Ausnahme: sammelTagNotfall)", () => {
    const verstoesse: string[] = [];
    for (const datei of alle) {
      const text = fs.readFileSync(datei, "utf8");
      for (const m of text.matchAll(/revalidateTag\(\s*([^,]+?)\s*,\s*([^)]+?)\s*\)/g)) {
        const [, tag, art] = m;
        const sammel = /^(EVENTS_CACHE_TAG|ORTE_CACHE_TAG|"events"|"orte"|'events'|'orte')$/.test(tag);
        const ausnahme = datei.endsWith(path.join("lib", "admin", "seiten-verwerfen.ts")) && tag === "tag";
        if (sammel && art !== '"max"' && !ausnahme) verstoesse.push(`${path.relative(wurzel, datei)}: ${m[0]}`);
      }
    }
    expect(verstoesse).toEqual([]);
  });

  it("Admin-Routen nutzen die Bausteine statt eigener Sammel-Aufrufe", () => {
    for (const r of ["events/[id]", "empfehlungen", "meldungen", "orte/[id]", "protokoll", "vorschlaege/[id]", "vorschlaege/sammel"]) {
      const text = fs.readFileSync(path.join(wurzel, "app/api/admin", r, "route.ts"), "utf8");
      expect(text, r).toMatch(/eventsVerwerfen|orteVerwerfen|vorschlaegeVerwerfen/);
      expect(text, r).not.toMatch(/revalidateTag\((EVENTS|ORTE)_CACHE_TAG/);
    }
  });
});

describe("Magazin-Routen (E4): Verweise auf Event-Seiten nur mit 'max'", () => {
  it("jede Route, die `magazin` sofort leert, leert `magazin-verweise` mit 'max'", () => {
    for (const r of ["magazin/route.ts", "magazin/[id]/route.ts", "magazin/[id]/aufmacher/route.ts"]) {
      const text = fs.readFileSync(path.join(__dirname, "../app/api/admin", r), "utf8");
      const sofortMagazin = (text.match(/revalidateTag\(MAGAZIN_CACHE_TAG, \{ expire: 0 \}\)/g) ?? []).length;
      const verweise = (text.match(/revalidateTag\(MAGAZIN_VERWEISE_TAG, "max"\)/g) ?? []).length;
      expect(sofortMagazin, r).toBeGreaterThan(0);
      expect(verweise, r).toBe(sofortMagazin);
      expect(text, r).not.toMatch(/MAGAZIN_VERWEISE_TAG, \{ expire: 0 \}/);
    }
  });
});
