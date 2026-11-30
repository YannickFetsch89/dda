// Redaktionelles Merkmal Biergarten (extras.biergarten, 30.11.2026): wird beim Laden zum Tag „Biergarten“ (vorn)
// und ist im Restaurant-Hub als Filter-Chip wählbar.
import { describe, expect, it } from "vitest";
import { FILTER_TAGS, filtern, filterLesen } from "@/lib/guide-filter";
import { normalisieren } from "@/lib/orte";

const zeile = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, name: `Ort ${id}`, slug: `ort-${id}`, typ: "restaurant", aktiv: true, qualitaets_score: 8, tags: ["Terrasse", "Gruppen"], ...extra });

describe("Biergarten", () => {
  it("wird aus extras zum ersten Tag, ohne doppelt zu erscheinen", () => {
    expect(normalisieren(zeile("1", { x_biergarten: true })).tags).toEqual(["Biergarten", "Terrasse", "Gruppen"]);
    expect(normalisieren(zeile("2", { x_biergarten: true, tags: ["Biergarten"] })).tags).toEqual(["Biergarten"]);
    expect(normalisieren(zeile("3")).tags).toEqual(["Terrasse", "Gruppen"]);
  });
  it("ist als Filter-Chip im Restaurant-Hub wählbar", () => {
    expect(FILTER_TAGS).toContain("Biergarten");
    const orte = [normalisieren(zeile("1", { x_biergarten: true })), normalisieren(zeile("3"))];
    expect(filtern(orte, filterLesen({ typ: "restaurant", tags: "biergarten" })).map((o) => o.id)).toEqual(["1"]);
  });
});
