// Route /api/konto/highlights (Plan docs/plan-ausblick-highlights-2026-12-18.md, E14, E15, Schritt 5).
// Supabase, Ausblick und Merkliste-Events sind Attrappen – kein Netz.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AusblickEintrag } from "@/lib/ausblick";
import type { DddEvent } from "@/lib/typen";

type Ergebnis = { data?: unknown; error?: { message?: string; code?: string } | null };

const zustand = vi.hoisted(() => ({
  aufrufe: [] as { tabelle: string; op: string; args: unknown[] }[],
  antworten: {} as Record<string, (args: unknown[]) => unknown>,
  eintraege: [] as AusblickEintrag[],
  alle: [] as DddEvent[],
  eventsFehler: false,
  token: { sub: "11111111-1111-4111-8111-111111111111", email: "a@example.org" } as { sub: string; email: string | null } | null,
}));

const schalter = vi.hoisted(() => ({ highlights: true }));
vi.mock("@/lib/schalter", async (original) => {
  const echt = await original<object>();
  return Object.defineProperty({ ...echt }, "HIGHLIGHTS_AKTIV", { get: () => schalter.highlights, enumerable: true });
});

function kette(ergebnis: Ergebnis): unknown {
  const p: unknown = new Proxy(function () {}, {
    get(_z, prop) {
      if (prop === "then") return (ok: (v: unknown) => unknown, fehler: (e: unknown) => unknown) => Promise.resolve(ergebnis).then(ok, fehler);
      return () => p;
    },
  });
  return p;
}
function db() {
  return {
    from(tabelle: string) {
      const op = (name: string) => (...args: unknown[]) => {
        zustand.aufrufe.push({ tabelle, op: name, args });
        const f = zustand.antworten[`${tabelle}.${name}`];
        return kette((f ? f(args) : { data: [], error: null }) as Ergebnis);
      };
      return { select: op("select"), update: op("update"), upsert: op("upsert"), insert: op("insert"), delete: op("delete") };
    },
    rpc: () => Promise.resolve({ data: [], error: null }),
    auth: new Proxy({}, { get: () => () => Promise.resolve({ data: {}, error: null }) }),
  };
}

vi.mock("@/lib/konto/clients", () => ({
  ANFRAGE_OPTIONEN: {},
  authClientAnfrage: () => db(),
  nutzerClient: () => db(),
  kontoDienstClient: () => db(),
  tokenPruefen: async () => zustand.token,
}));
vi.mock("@/lib/ausblick", () => ({ ausblickLaden: async () => ({ heute: "2026-12-18", eintraege: zustand.eintraege, letzter: null }) }));
vi.mock("@/lib/spielstaetten-daten", () => ({ ortKlassenLaden: async () => [["ort-gross", "XL"]] }));
vi.mock("@/lib/konto/merkliste-events", () => ({
  eventsFuerIds: async (ids: string[]) => {
    if (zustand.eventsFehler) throw new Error("kaputt");
    const karte = new Map(zustand.alle.map((e) => [e.id, e]));
    return { heute: "2026-12-18", events: ids.map((i) => karte.get(i)).filter(Boolean) };
  },
}));

import { bremslimitZuruecksetzen } from "@/lib/formulare";
import { sitzungKodieren } from "@/lib/konto/cookies";
import { sensibelCacheLeeren } from "@/lib/konto/mein-bereich";
import { aktivitaetZuruecksetzen } from "@/lib/konto/route";
import { ev } from "./hilfen";

const A = "11111111-1111-4111-8111-111111111111";
const id = (n: number) => `aaaaaaaa-0000-4000-8000-${String(n).padStart(12, "0")}`;

function profil(teil: Record<string, unknown> = {}) {
  return {
    id: A, anzeigename: null, praeferenzen: {}, onboarding_fertig_am: "2026-11-16T10:00:00Z", mindestalter_bestaetigt_am: "2026-11-16T10:00:00Z",
    personalisierung: false, sensible_events_erlaubt: false, analyse_erlaubt: true, nutzungsbedingungen_version: "x",
    geburtstagsmail: false, geburtsdatum: "2000-01-01", geburtstagsmail_zuletzt: null, unter16_gesperrt_am: null,
    letzte_aktivitaet_am: null, merkliste_begonnen_am: null, erstellt_am: "2026-11-16T10:00:00Z", rolle: "user",
    vorname: "Erika", nachname: "Muster", ...teil,
  };
}
function jwt(): string {
  const b = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b({ alg: "ES256" })}.${b({ sub: A, exp: Math.floor(Date.now() / 1000) + 3600, email: "a@example.org" })}.sig`;
}
function anfrage(methode: "GET" | "PATCH", body?: unknown): Request {
  const headers: Record<string, string> = { cookie: `ddd_sitzung=${sitzungKodieren({ access: jwt(), refresh: "r1" })}` };
  if (body !== undefined) {
    headers["content-type"] = "application/json";
    headers.origin = "https://diesdas.events";
    headers["content-length"] = String(Buffer.byteLength(JSON.stringify(body)));
  }
  return new Request("https://diesdas.events/api/konto/highlights", { method: methode, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}
const ctx = () => ({ params: Promise.resolve({}) });

const musik = ev({ id: id(1), datum: "2027-02-10", ort: "Halle", ort_id: "ort-gross", kategorie: "musik", bild_url: "https://bild/x.jpg" });
const sport = ev({ id: id(2), datum: "2027-02-11", ort: "Arena", ort_id: "ort-gross2", kategorie: "sport", bild_url: "https://bild/x.jpg" });
const sensibel = ev({ id: id(3), datum: "2027-02-12", ort: "Saal", ort_id: "ort-gross", kategorie: "musik", bild_url: "https://bild/x.jpg" });
const eintrag = (e: DddEvent): AusblickEintrag => ({ e, termine: 1, bis: e.datum });

beforeEach(() => {
  zustand.aufrufe = [];
  zustand.eventsFehler = false;
  zustand.token = { sub: A, email: "a@example.org" };
  zustand.eintraege = [musik, sport, sensibel].map(eintrag);
  zustand.alle = [musik, sport, sensibel];
  zustand.antworten = {
    "profiles.select": (args) =>
      String(args[0]).trim() === "highlights_ansicht"
        ? { data: { highlights_ansicht: "galerie" }, error: null }
        : { data: profil({ personalisierung: true, praeferenzen: { version: 1, kategorien: ["musik"] } }), error: null },
    "merkliste.select": () => ({ data: [], error: null }),
    "event_sensibel.select": () => ({ data: [{ event_id: sensibel.id }], error: null }),
  };
  process.env.KONTEN_AKTIV = "1";
  schalter.highlights = true;
  bremslimitZuruecksetzen();
  aktivitaetZuruecksetzen();
  sensibelCacheLeeren();
});
afterEach(() => {
  delete process.env.KONTEN_AKTIV;
});

describe("GET /api/konto/highlights", () => {
  it("persönliche Monate mit Art und Grund, ohne sensible Events und ohne Werte", async () => {
    const { GET } = await import("@/app/api/konto/highlights/route");
    const res = await GET(anfrage("GET"), ctx());
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const text = await res.clone().text();
    const d = await res.json();
    expect(d).toMatchObject({ ok: true, ansicht: "galerie", personalisierung: true });
    const liste = d.monate[0].liste as { id: string; art: string; grund: string | null }[];
    expect(liste.map((e) => e.id)).not.toContain(sensibel.id);
    expect(liste.find((e) => e.id === musik.id)).toMatchObject({ art: "persoenlich", grund: "Weil du Musik magst" });
    expect(liste.find((e) => e.id === sport.id)).toMatchObject({ art: "stadt", grund: null });
    expect(text).not.toMatch(/"wert"|punkte|sensibel/);
  });

  it("ohne Einwilligung: nur die Ansicht, keine Merkliste, keine Sensibel-Menge", async () => {
    zustand.antworten["profiles.select"] = (args) =>
      String(args[0]).trim() === "highlights_ansicht" ? { data: { highlights_ansicht: null }, error: null } : { data: profil(), error: null };
    const { GET } = await import("@/app/api/konto/highlights/route");
    const d = await (await GET(anfrage("GET"), ctx())).json();
    expect(d).toEqual({ ok: true, ansicht: null, personalisierung: false });
    expect(zustand.aufrufe.some((a) => a.tabelle === "merkliste" || a.tabelle === "event_sensibel")).toBe(false);
  });

  it("Spalte fehlt (SQL nicht ausgeführt): Ansicht leer, Route läuft", async () => {
    zustand.antworten["profiles.select"] = (args) =>
      String(args[0]).trim() === "highlights_ansicht" ? { data: null, error: { code: "42703" } } : { data: profil(), error: null };
    const { GET } = await import("@/app/api/konto/highlights/route");
    const res = await GET(anfrage("GET"), ctx());
    expect(res.status).toBe(200);
    expect((await res.json()).ansicht).toBeNull();
  });
});

describe("PATCH /api/konto/highlights", () => {
  it("speichert nur die Ansicht der eigenen Zeile", async () => {
    const { PATCH } = await import("@/app/api/konto/highlights/route");
    const res = await PATCH(anfrage("PATCH", { ansicht: "galerie" }), ctx());
    expect(res.status).toBe(200);
    const update = zustand.aufrufe.find((a) => a.tabelle === "profiles" && a.op === "update" && "highlights_ansicht" in (a.args[0] as object))!;
    expect(update.args[0]).toEqual({ highlights_ansicht: "galerie" });
  });

  it("ungültiger Wert: 400, nichts gespeichert", async () => {
    const { PATCH } = await import("@/app/api/konto/highlights/route");
    for (const ansicht of ["liste", 3, "", { a: 1 }]) {
      zustand.aufrufe = [];
      expect((await PATCH(anfrage("PATCH", { ansicht }), ctx())).status).toBe(400);
      expect(zustand.aufrufe.some((a) => a.op === "update" && "highlights_ansicht" in (a.args[0] as object))).toBe(false);
    }
  });

  it("Speichern scheitert (Spalte fehlt): 409, kein 503 für die ganze Konto-API", async () => {
    zustand.antworten["profiles.update"] = () => ({ data: null, error: { code: "42703" } });
    const { PATCH } = await import("@/app/api/konto/highlights/route");
    expect((await PATCH(anfrage("PATCH", { ansicht: "uebersicht" }), ctx())).status).toBe(409);
  });

  it("Speichern scheitert sonst: 503", async () => {
    zustand.antworten["profiles.update"] = () => ({ data: null, error: { code: "08006" } });
    const { PATCH } = await import("@/app/api/konto/highlights/route");
    expect((await PATCH(anfrage("PATCH", { ansicht: "uebersicht" }), ctx())).status).toBe(503);
  });

  it("Schalter aus: GET und PATCH 404, nichts gespeichert", async () => {
    schalter.highlights = false;
    const { GET, PATCH } = await import("@/app/api/konto/highlights/route");
    expect((await GET(anfrage("GET"), ctx())).status).toBe(404);
    expect((await PATCH(anfrage("PATCH", { ansicht: "galerie" }), ctx())).status).toBe(404);
    expect(zustand.aufrufe.some((a) => a.op === "update" && JSON.stringify(a.args).includes("highlights_ansicht"))).toBe(false);
  });
});
