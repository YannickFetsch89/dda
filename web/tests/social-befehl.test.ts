// Social-Admin: KI-Befehlsfeld, Stufe B (docs/plan-social-folienkorrektur-2026-12-10.md, 3.1–3.5).
// Der Modellaufruf wird ersetzt (vi.mock) – kein Netz, keine Kosten.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BEFEHL_SCHEMA, befehlAntwortLesen, befehlBeschreibung, befehlErlaubt, befehlKosten } from "@/lib/admin/social-befehl";
import type { Folie } from "@/lib/social/folien";
import { MUSTER } from "@/lib/social/muster";

type EventF = Extract<Folie, { art: "event" }>;
type CollageF = Extract<Folie, { art: "collage" }>;
const muster = (name: string) => structuredClone(MUSTER.find((m) => m.name === name)!.folie);
const eventZu = (x: { event_id: string; datum: string; uhrzeit: string | null; ort: string }): EventF => ({
  art: "event", event_id: x.event_id, kategorie: "musik", titel: `Titel ${x.event_id}`, datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort, warum: null, gratis: true, preis: null,
  bild: { quelle: "eigen", original: `/ort-bilder/${x.event_id}.webp`, host: null, nennung: null, breite: 1200, hoehe: 900 },
});
function r2(): Folie[] {
  const c = muster("l2-collage") as CollageF;
  return [c, ...c.bilder.map(eventZu), eventZu({ event_id: "z", datum: "2026-12-12", uhrzeit: "20:00", ort: "Zakk" }), { art: "schluss", zeile1: "", zeile2: "" }];
}

describe("reine Teile", () => {
  it("Schema: alle Felder Pflicht, keine Zusatzfelder (strukturierte Ausgabe)", () => {
    const op = BEFEHL_SCHEMA.properties.operationen.items;
    expect([...op.required].sort()).toEqual(Object.keys(op.properties).sort());
    expect(op.additionalProperties).toBe(false);
    expect([...BEFEHL_SCHEMA.required].sort()).toEqual(Object.keys(BEFEHL_SCHEMA.properties).sort());
  });

  it("Beschreibung: Folien ab 1, Kacheln mit Titel und Ausschnitt, tauschbare Events; keine Bild-URLs", () => {
    const d = JSON.parse(befehlBeschreibung({ slot_text: "Reel zum Wochenende", typ: "reel", serie_text: "R2" }, r2()));
    expect(d.format).toBe("9:16");
    expect(d.folien[0]).toMatchObject({ folie: 1, art: "collage", kacheln: [{ kachel: 1, event_id: "m2", titel: "Titel m2", ausschnitt: "auto" }, {}, {}], tauschbar: [{ event_id: "z" }] });
    expect(JSON.stringify(d)).not.toContain("/ort-bilder/");
  });

  it("Antwort lesen: gültige Operationen übernommen, unvollständige gemeldet", () => {
    const r = befehlAntwortLesen({
      operationen: [
        { op: "ausschnitt", folie: 1, kachel: 1, nach: null, wert: "ganz", event_id: null, feld: null },
        { op: "collage_tauschen", folie: 1, kachel: null, nach: null, wert: null, event_id: "z", feld: null },
        { op: "text", folie: 2, kachel: null, nach: null, wert: "Kurz", event_id: null, feld: "warum" },
        { op: "loeschen_alles", folie: 1 },
      ],
      erklaerung: "Ich zeige das erste Bild ganz.",
      rueckfrage: "",
    });
    expect(r.operationen).toEqual([{ op: "ausschnitt", folie: 1, kachel: 1, wert: "ganz" }, { op: "text", folie: 2, feld: "warum", wert: "Kurz" }]);
    expect(r.ungueltig).toHaveLength(2);
    expect(r.rueckfrage).toBeNull();
  });

  it("Kosten: Sonnet 5.5 und Haiku 5.5; unbekanntes Modell wie Sonnet", () => {
    expect(befehlKosten("claude-sonnet-5-5", 4000, 500)).toBe(0.013);
    expect(befehlKosten("claude-haiku-5-5", 4000, 500)).toBe(0.0007);
    expect(befehlKosten("anderes", 4000, 500)).toBe(0.013);
  });

  it("Rate-Grenze: höchstens 10 je Minute und Nutzer", () => {
    const t = 1_000_000;
    for (let i = 0; i < 10; i++) expect(befehlErlaubt("rate-test", t + i)).toBe(true);
    expect(befehlErlaubt("rate-test", t + 20)).toBe(false);
    expect(befehlErlaubt("anderer", t + 20)).toBe(true);
    expect(befehlErlaubt("rate-test", t + 61_000)).toBe(true);
  });
});

// ── Route mit ersetztem Admin-Rahmen, Datenbank und Modell ─────────────────────────────────────────────
const stand = vi.hoisted(() => ({
  post: null as Record<string, unknown> | null,
  deckelErreicht: false,
  rpc: [] as Record<string, unknown>[],
  protokoll: [] as Record<string, unknown>[],
  ki: null as unknown,
  kiFehler: null as Error | null,
  bereit: true,
}));

vi.mock("@/lib/admin/route", async (orig) => {
  const echt = await orig<typeof import("@/lib/admin/route")>();
  return {
    ...echt,
    adminRoute: async (request: Request, _o: unknown, handler: (ctx: unknown) => Promise<Response>) =>
      handler({
        request, ip: "1.2.3.4", lokal: false, setCookies: [], body: await request.json(),
        admin: {
          sitzung: { nutzerId: "admin-1" },
          db: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: stand.post, error: null }) }) }) }) },
        },
      }),
  };
});
vi.mock("@/lib/supabase-server", () => ({
  dienstClient: () => ({
    rpc: async (_name: string, args: Record<string, unknown>) => {
      stand.rpc.push(args);
      return { data: stand.deckelErreicht ? null : "zeile-1", error: null };
    },
    from: () => ({
      update: (z: Record<string, unknown>) => ({
        eq: async (_s: string, id: string) => {
          stand.protokoll.push({ ...z, id });
          return { error: null };
        },
      }),
    }),
  }),
}));
vi.mock("@/lib/social/befehl-ki", () => ({
  befehlBereit: () => (stand.bereit ? { ok: true } : { ok: false, grund: "aus" }),
  befehlAufrufen: async () => {
    if (stand.kiFehler) throw stand.kiFehler;
    return { roh: stand.ki, modell: "claude-sonnet-5-5", tokensEin: 4000, tokensAus: 500 };
  },
  befehlFehlerText: (e: Error) => e.message,
}));

const ID = "11111111-2222-3333-4444-555555555555";
async function rufe(body: Record<string, unknown>) {
  const { POST } = await import("@/app/api/admin/social/[id]/befehl/route");
  const r = await POST(new Request(`https://admin.diesdas.events/api/admin/social/${ID}/befehl`, { method: "POST", body: JSON.stringify(body) }), {
    params: Promise.resolve({ id: ID }),
  } as never);
  return { status: r.status, j: (await r.json()) as Record<string, unknown> };
}
const op = (o: Record<string, unknown>) => ({ kachel: null, nach: null, wert: null, event_id: null, feld: null, ...o });

describe("Route /api/admin/social/[id]/befehl", () => {
  beforeEach(() => {
    stand.post = { id: ID, slot: "reel-wochenende", typ: "reel", serie: "gratis", status: "vorschlag", folien: r2() };
    stand.deckelErreicht = false;
    stand.rpc = [];
    stand.protokoll = [];
    stand.ki = null;
    stand.kiFehler = null;
    stand.bereit = true;
  });

  it("wendet die Bearbeitungen an, speichert nichts am Post, schreibt das Protokoll mit Kosten", async () => {
    stand.ki = { operationen: [op({ op: "collage_tauschen", folie: 1, kachel: 1, event_id: "z" }), op({ op: "ausschnitt", folie: 1, kachel: 1, wert: "ganz" })], erklaerung: "Getauscht.", rueckfrage: null };
    const { status, j } = await rufe({ befehl: "erstes Bild gegen Zakk tauschen und ganz zeigen" });
    expect(status).toBe(200);
    expect(j.geaendert).toBe(true);
    expect((j.folien as Folie[])[0]).toMatchObject({ art: "collage", bilder: [{ event_id: "z", bild: { ausschnitt: "ganz" } }, { event_id: "m3" }, { event_id: "m4" }] });
    expect(stand.protokoll).toHaveLength(1);
    // Vorbehalt unter Sperre (SQL-Funktion), danach echte Kosten in dieselbe Zeile
    expect(stand.rpc[0]).toMatchObject({ p_post_id: ID, p_nutzer_id: "admin-1", p_deckel: 15 });
    expect(stand.rpc[0].p_vorbehalt as number).toBeGreaterThan(0.04);
    expect(stand.protokoll[0]).toMatchObject({ id: "zeile-1", kosten_usd: 0.013, modell: "claude-sonnet-5-5" });
  });

  it("ungültige Bearbeitungen werden gemeldet, der Rest bleibt", async () => {
    stand.ki = { operationen: [op({ op: "folie_entfernen", folie: 1 }), op({ op: "ausschnitt", folie: 2, wert: "oben" })], erklaerung: "", rueckfrage: null };
    const { j } = await rufe({ befehl: "Titel weg und Folie 2 oben" });
    expect((j.verworfen as string[]).length).toBe(1);
    expect((j.folien as Folie[])[1]).toMatchObject({ bild: { ausschnitt: "oben" } });
  });

  it("fremde Bilder im mitgeschickten Stand werden abgelehnt, bevor das Modell läuft", async () => {
    const boese = r2();
    (boese[1] as EventF).event_id = "fremd";
    const { status } = await rufe({ befehl: "egal", folien: boese });
    expect(status).toBe(400);
    expect(stand.protokoll).toHaveLength(0);
  });

  it("Schalter aus → 403; Deckel erreicht → 429; Post nicht bearbeitbar → 409; Befehl zu lang → 400", async () => {
    stand.bereit = false;
    expect((await rufe({ befehl: "x" })).status).toBe(403);
    stand.bereit = true;
    stand.deckelErreicht = true;
    expect((await rufe({ befehl: "x" })).status).toBe(429);
    stand.deckelErreicht = false;
    stand.post = { ...stand.post!, status: "gepostet" };
    expect((await rufe({ befehl: "x" })).status).toBe(409);
    expect((await rufe({ befehl: "x".repeat(301) })).status).toBe(400);
    expect(stand.protokoll).toHaveLength(0);
  });

  it("Modellfehler → 502, Protokoll mit Fehler, Vorbehalt bleibt stehen", async () => {
    stand.kiFehler = new Error("Modell nicht erreichbar.");
    const { status, j } = await rufe({ befehl: "x" });
    expect([status, j.fehler]).toEqual([502, "Modell nicht erreichbar."]);
    expect(stand.protokoll[0]).toMatchObject({ id: "zeile-1", fehler: "Modell nicht erreichbar." });
    expect(stand.protokoll[0].kosten_usd).toBeUndefined();
  });
});
