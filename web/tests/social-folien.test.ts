// Social-Posts: Folien rendern (Plan docs/plan-social-2026-11-25.md, E5, S7) – echtes Satori + sharp, ohne Netz
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { bildFuerFolie, folieRendern, wannText, type EventFolie } from "@/lib/social/folien";
import { formatFuer, pfadeAusUrls } from "@/lib/social/schnappschuss";

const foto = new Uint8Array(readFileSync(join(__dirname, "..", "public", "ort-bilder", "weihnachtsmaerkte", "schloss-benrath.webp")));
const folie: EventFolie = {
  art: "event",
  event_id: "e1",
  kategorie: "familie",
  titel: "Weihnachtsmarkt Schloss Benrath",
  datum: "2026-12-05",
  uhrzeit: "11:00",
  ort: "Schloss Benrath",
  warum: "Weihnachtsmarkt vor der Kulisse von Schloss Benrath.",
  gratis: true,
  preis: null,
  bild: { quelle: "eigen", original: "/ort-bilder/weihnachtsmaerkte/schloss-benrath.webp", host: null, nennung: null, breite: 1200, hoehe: 900 },
};

describe("Folien", () => {
  it("wannText", () => {
    expect(wannText("2026-12-05", "20:00:00")).toBe("SA 5.12. · 20:00");
    expect(wannText("2026-12-07", null)).toBe("MO 7.12.");
  });

  it("Feed-Folie 1080 × 1350 als JPEG 4:2:0", async () => {
    const jpeg = await folieRendern(folie, "feed", await bildFuerFolie(foto, "feed"));
    const m = await sharp(jpeg).metadata();
    expect([m.format, m.width, m.height, m.chromaSubsampling]).toEqual(["jpeg", 1080, 1350, "4:2:0"]);
  }, 30_000);

  it("Story-Titel 1080 × 1920; Event-Folie ohne Bild wird abgelehnt (S5)", async () => {
    const jpeg = await folieRendern({ art: "titel", kicker: "Heute", titel: "Heute in Düsseldorf", unter: "Samstag, 5. Dezember", hinweis: "Tippen →" }, "story");
    const m = await sharp(jpeg).metadata();
    expect([m.width, m.height]).toEqual([1080, 1920]);
    await expect(folieRendern(folie, "story", null)).rejects.toThrow(/ohne Bild/);
  }, 30_000);

  it("Format je Typ und Pfade aus öffentlichen URLs", () => {
    expect(formatFuer("story")).toBe("story");
    expect(formatFuer("reel")).toBe("story");
    expect(formatFuer("karussell")).toBe("feed");
    expect(pfadeAusUrls([
      "https://x.supabase.co/storage/v1/object/public/social/abc/1/01.jpg",
      "https://x.supabase.co/storage/v1/object/public/anderer/abc.jpg",
      null,
      "https://x.supabase.co/storage/v1/object/public/social/../geheim",
    ])).toEqual(["abc/1/01.jpg"]);
  });
});

// Stufe 2a (docs/plan-social-stufe2a-2026-12-02.md, Schritt 2): alle Folienarten in 4:5 und 9:16
import { bildBedarf, bildZuschneiden, welt, WELT, SERIEN, type CollageFolie } from "@/lib/social/folien";
import { MUSTER } from "@/lib/social/muster";

async function musterBilder(f: (typeof MUSTER)[number]["folie"], format: "feed" | "story") {
  const bilder: Record<string, string> = {};
  for (const x of bildBedarf(f, format)) {
    const bytes = new Uint8Array(readFileSync(join(__dirname, "..", "public", ...x.original.split("/").filter(Boolean))));
    bilder[x.schluessel] = await bildZuschneiden(bytes, x.b, x.h);
  }
  return bilder;
}

describe("Folien Stufe 2a", () => {
  for (const m of MUSTER) {
    it(`${m.name}: Feed 1080 × 1350 und Story 1080 × 1920`, async () => {
      for (const [format, hoehe] of [["feed", 1350], ["story", 1920]] as const) {
        const jpeg = await folieRendern(m.folie, format, await musterBilder(m.folie, format), { serie: m.serie });
        const md = await sharp(jpeg).metadata();
        expect([md.format, md.width, md.height, md.chromaSubsampling]).toEqual(["jpeg", 1080, hoehe, "4:2:0"]);
      }
    }, 60_000);
  }

  it("Bildbedarf je Folienart", () => {
    const art = (n: string) => MUSTER.find((m) => m.name === n)!.folie;
    expect(bildBedarf(art("l1-geheimtipp"), "feed")).toEqual([{ schluessel: "haupt", original: "/ort-bilder/weihnachtsmaerkte/areal-boehler.webp", b: 1080, h: 1350 }]);
    expect(bildBedarf(art("event-klassisch"), "story")[0]).toMatchObject({ b: 1080, h: 1060 });
    expect(bildBedarf(art("l2-collage"), "feed").map((x) => x.schluessel)).toEqual(["b0", "b1", "b2"]);
    expect(bildBedarf(art("l2-collage-zwei"), "feed").map((x) => [x.b, x.h])).toEqual([[525, 840], [525, 840]]);
    expect(bildBedarf(art("l4-liste-fuenf"), "feed")).toHaveLength(5);
    expect(bildBedarf(art("l6-zeitleiste"), "story")).toEqual([{ schluessel: "kopf", original: "/ort-bilder/weihnachtsmaerkte/nordstrasse.webp", b: 1080, h: 900 }]);
    for (const n of ["l3-lastminute", "l5-zahl", "papier", "titel-magazin", "schluss-gratis"]) expect(bildBedarf(art(n), "feed")).toEqual([]);
  });

  it("fehlendes Bild und zu kleine Collage werden abgelehnt", async () => {
    const collage = MUSTER.find((m) => m.name === "l2-collage")!.folie as CollageFolie;
    await expect(folieRendern(collage, "feed", {})).rejects.toThrow(/ohne Bild/);
    const eins: CollageFolie = { ...collage, bilder: collage.bilder.slice(0, 1) };
    await expect(folieRendern(eins, "feed", await musterBilder(eins, "feed"))).rejects.toThrow(/weniger als 2/);
  });

  it("Farbwelten: jede Serie eigene Fläche, unbekannte Serie = klassisch (F32)", () => {
    const flaechen = SERIEN.map((s) => WELT[s].bg);
    expect(new Set(flaechen).size).toBe(SERIEN.length);
    expect(welt("quatsch")).toBe(WELT.klassisch);
    expect(welt(null)).toBe(WELT.klassisch);
    expect(WELT.klassisch.bg).toBe("#1b2540");
  });
});
