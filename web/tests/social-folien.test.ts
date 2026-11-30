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
