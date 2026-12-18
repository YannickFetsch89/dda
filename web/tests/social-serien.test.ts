// Social Stufe 2a: Serien, Wochenwechsel, Folienpläne, Event-Listen und Zählung
// (docs/plan-social-stufe2a-2026-12-02.md, F1, F2, F7, F14, F20, F27, F31, F33, F39) – ohne Netz
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { wochenendZahlen } from "@/lib/ableitungen";
import {
  ausschlussGrund, ersteSerie, folienplan, rangliste, regelFuer, SERIEN_REGEL, typFuer, unterZehn, waehlen, wochenIndex, type RegelKontext,
} from "@/lib/social/auswahl";
import { folienEvents, postEvents } from "@/lib/social/folien-events";
import type { Folie } from "@/lib/social/folien";
import type { EventPool } from "@/lib/typen";
import { ev } from "./hilfen";

const gemeinsam = JSON.parse(readFileSync(join(__dirname, "fixtures", "social-gemeinsam.json"), "utf8")) as {
  wochenIndex: { datum: string; index: number }[];
  postEvents: { name: string; folien: Folie[]; erwartet: string[] }[];
};
const pool = (events: ReturnType<typeof ev>[], heute: string): EventPool => ({ heute, jetzt: `${heute}T08:00:00Z`, events, alle: events, quelle: "supabase", fehler: null });

describe("Wochenwechsel R4/R6 (F7, gemeinsame Fälle)", () => {
  for (const f of gemeinsam.wochenIndex) it(`${f.datum} → ${f.index}`, () => expect(wochenIndex(f.datum)).toBe(f.index));
  it("wechselt jede Woche, auch über den Jahreswechsel", () => {
    expect(wochenIndex("2026-12-28")).not.toBe(wochenIndex("2027-01-04"));
    expect(wochenIndex("2027-12-27")).not.toBe(wochenIndex("2028-01-03"));
  });
});

describe("postEvents (F14, gemeinsame Fälle)", () => {
  for (const f of gemeinsam.postEvents) it(f.name, () => expect(postEvents(f.folien)).toEqual(f.erwartet));
  it("Zeitleiste: Kopfbild außerhalb der Schritte gibt einen Eintrag, der nie passt (F1a)", () => {
    const z = gemeinsam.postEvents[3].folien[0] as Extract<Folie, { art: "zeitleiste" }>;
    const fremd = folienEvents({ ...z, kopf_event_id: "fremd" });
    expect(fremd.at(-1)).toMatchObject({ event_id: "fremd", datum: "" });
    expect(folienEvents(z).at(-1)).toMatchObject({ event_id: "s2", datum: "2026-12-12", uhrzeit: "19:30" });
  });
});

describe("Serie, Typ, Folienplan (F2, F18, F39)", () => {
  it("erste Serie je Slot", () => {
    expect(ersteSerie("tipp-woche", "2026-12-15")).toBe("geheimtipp");
    expect(ersteSerie("mitte-woche", "2026-12-16")).toBe("unter10");
    expect(ersteSerie("mitte-woche", "2026-12-09")).toBe("zahlen");
    expect(ersteSerie("wochenende", "2026-12-17")).toBe("gratis");
    expect(ersteSerie("story-abend", "2026-12-18")).toBe("lastminute");
    expect(ersteSerie("story-stadtteil", "2026-12-19")).toBe("stadtteil");
    expect(ersteSerie("wochenvorschau", "2026-12-14")).toBe("magazin");
    expect(ersteSerie("story-heute", "2026-12-14")).toBe("klassisch");
  });
  it("R6 ist ein Feed-Einzelbild, R4 ein Karussell", () => {
    expect(typFuer("mitte-woche", "zahlen")).toBe("feed");
    expect(typFuer("mitte-woche", "unter10")).toBe("karussell");
    expect(typFuer("story-abend", "lastminute")).toBe("story");
  });
  it("Story „Heute“: Mo titel, Di plakat, Mi titel, Do plakat, Fr/Sa papier, So titel (F39)", () => {
    const tage = ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"];
    expect(tage.map((t) => folienplan("story-heute", "klassisch", t)[0])).toEqual(["titel", "plakat", "titel", "plakat", "papier", "papier", "titel"]);
  });
  it("Folgen je Serie (F1)", () => {
    expect(folienplan("tipp-woche", "geheimtipp", "2026-12-15")).toEqual(["event:vollbild"]);
    expect(folienplan("wochenende", "gratis", "2026-12-17")).toEqual(["collage", "event*", "schluss"]);
    expect(folienplan("mitte-woche", "zahlen", "2026-12-09")).toEqual(["zahl"]);
    expect(folienplan("monats-tipps", "magazin", "2027-01-01")[0]).toBe("papier");
    expect(folienplan("wochenvorschau", "magazin", "2026-12-14")[0]).toBe("titel");
  });
  it("Regeln je Serie", () => {
    expect(regelFuer("wochenende", "gratis")).toEqual({ ziel: 8, mindest: 4, karussell: true });
    expect(regelFuer("wochenende", "klassisch")).toEqual({ ziel: 8, mindest: 2, karussell: true });
    expect(regelFuer("mitte-woche", "unter10")).toEqual(SERIEN_REGEL.unter10);
    // Story „Heute“: 5 Mo–Do, 8 Fr–So
    expect(regelFuer("story-heute", "klassisch", "2026-12-17").ziel).toBe(5);
    expect(regelFuer("story-heute", "klassisch", "2026-12-18").ziel).toBe(8);
    expect(regelFuer("story-heute", "klassisch", "2026-12-19").ziel).toBe(8);
    expect(regelFuer("story-heute", "klassisch", "2026-12-20").ziel).toBe(8);
    expect(regelFuer("story-heute", "klassisch", "2026-12-21").ziel).toBe(5);
  });
});

describe("Ranglisten Stufe 2a", () => {
  it("unter 10 €: gratis oder höchstens 10 €", () => {
    expect(unterZehn(ev({ id: "a", preis: "kostenlos" }))).toBe(true);
    expect(unterZehn(ev({ id: "b", preis: "9,50 €" }))).toBe(true);
    expect(unterZehn(ev({ id: "c", preis: "ab 12 €" }))).toBe(false);
    expect(unterZehn(ev({ id: "d", preis: null }))).toBe(false);
  });
  it("Magazin-Slots ohne Sperre, andere mit (F21)", () => {
    const k: RegelKontext = { sensibel: new Set(), kuerzlichImFeed: new Set(["x"]), typ: "karussell" };
    expect(ausschlussGrund(ev({ id: "x" }), k)).toBe("kuerzlich_gepostet");
    expect(ausschlussGrund(ev({ id: "x" }), { ...k, ohneSperre: true })).toBeNull();
  });
  it("R2 Gratis: Kandidaten aus allen Events Fr–So, nicht nur aus den Tipps (F33)", () => {
    const p = pool([ev({ id: "g", datum: "2026-12-19", preis: "kostenlos" }), ev({ id: "b", datum: "2026-12-19", preis: "20 €" })], "2026-12-17");
    const alle = rangliste("wochenende", p, [], "klassisch").map((e) => e.id);
    const gratis = rangliste("wochenende", p, [], "gratis").map((e) => e.id);
    expect(gratis.every((id) => alle.includes(id))).toBe(true);
    expect(gratis).not.toContain("b");
  });
  it("waehlen mit Serien-Regel: R2 entfällt unter 4 Gratis-Events", async () => {
    const k: RegelKontext = { sensibel: new Set(), kuerzlichImFeed: new Set(), typ: "karussell" };
    const kandidaten = ["a", "b", "c"].map((id, i) => ev({ id, kategorie: ["musik", "kultur", "food"][i] as "musik" }));
    const r = await waehlen(regelFuer("wochenende", "gratis"), kandidaten, k, async () => ({ ok: true }));
    expect(r.entfaellt).toBe(true);
    const vier = await waehlen(regelFuer("wochenende", "gratis"), [...kandidaten, ev({ id: "d", kategorie: "sport" })], k, async () => ({ ok: true }));
    expect(vier.entfaellt).toBe(false);
    expect(vier.gewaehlt).toHaveLength(4);
  });
  it("Bildprüfungs-Budget wird eingehalten", async () => {
    const k: RegelKontext = { sensibel: new Set(), kuerzlichImFeed: new Set(), typ: "story" };
    let n = 0;
    await waehlen(regelFuer("story-stadtteil", "stadtteil"), ["a", "b", "c", "d"].map((id) => ev({ id })), k, async () => (n++, null), 2);
    expect(n).toBe(2);
  });
});

describe("wochenendZahlen (F27, F31)", () => {
  it("zählt alle Events Fr–So ohne Abgesagte und Sensible; Balken je Kategorie", () => {
    const events = [
      ev({ id: "1", datum: "2026-12-18", kategorie: "musik" }),
      ev({ id: "2", datum: "2026-12-19", kategorie: "musik" }),
      ev({ id: "3", datum: "2026-12-20", kategorie: "kultur" }),
      ev({ id: "4", datum: "2026-12-19", kategorie: "kultur", abgesagt: true }),
      ev({ id: "5", datum: "2026-12-19", kategorie: "food" }),
      ev({ id: "6", datum: "2026-12-16", kategorie: "food" }),
    ];
    const z = wochenendZahlen(pool(events, "2026-12-16"), "2026-12-16", new Set(["5"]));
    expect([z.von, z.bis]).toEqual(["2026-12-18", "2026-12-20"]);
    expect(z.gesamt).toBe(3);
    expect(z.balken).toEqual([{ kategorie: "musik", anzahl: 2 }, { kategorie: "kultur", anzahl: 1 }]);
    expect(z.beispiele.every((e) => e.id !== "5" && e.id !== "4")).toBe(true);
    expect(z.beispiele.length).toBeLessThanOrEqual(3);
  });
});

describe("Slot-Listen stimmen überein (F6; Python und Workflow folgen in Schritt 4)", () => {
  it("auswahl.ts, Admin-Texte und SQL-CHECK", async () => {
    const { SLOTS } = await import("@/lib/social/auswahl");
    const { SLOT_TEXT } = await import("@/lib/admin/social");
    const sql = readFileSync(join(__dirname, "..", "..", "database", "social_stufe2a_2026-12-07.sql"), "utf8");
    const check = sql.match(/ADD CONSTRAINT social_posts_slot_check CHECK \(slot IN \(([^)]*)\)\)/)![1];
    const imSql = [...check.matchAll(/'([a-z-]+)'/g)].map((m) => m[1]).sort();
    expect([...SLOTS].sort()).toEqual(imSql);
    expect(Object.keys(SLOT_TEXT).sort()).toEqual(imSql);
  });
});

describe("Randfälle aus der Cursor-Prüfung 2a", () => {
  it("R5: leerer Stadtteil zählt nicht (F39); Preis nur als Wort ist nicht unter 10 €", async () => {
    const { stadtteilGruppen } = await import("@/lib/social/auswahl");
    const abend = (id: string, stadtteil: string | null) =>
      ev({ id, datum: "2026-12-12", uhrzeit: "19:00:00", stadtteil, tipp_des_tages: true, highlight_der_woche: true });
    const ohne = ["a", "b", "c", "d", "e"].map((id) => abend(id, null));
    const zwei = [abend("f1", "Flingern"), abend("f2", "Flingern")];
    expect(stadtteilGruppen(pool([...ohne, ...zwei], "2026-12-12"))).toEqual([]);
    // Gegenprobe: mit einem dritten Abend-Event in Flingern gibt es genau diese Gruppe
    const drei = stadtteilGruppen(pool([...ohne, ...zwei, abend("f3", "Flingern")], "2026-12-12"));
    expect(drei.map((g) => [g.stadtteil, g.events.length])).toEqual([["Flingern", 3]]);
    const leer = ["x", "y", "z"].map((id) => abend(id, "  "));
    expect(stadtteilGruppen(pool(leer, "2026-12-12"))).toEqual([]);
    expect(unterZehn(ev({ id: "w", preis: "zehn Euro" }))).toBe(false);
  });
});
