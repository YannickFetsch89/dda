// Rein vegan / rein vegetarisch (extras.fleischlos, 30.11.2026): nur das redaktionelle Merkmal zählt, nicht Googles
// vegan_restaurant/vegetarian_restaurant; Google-Tag „Vegetarisch“ heißt jetzt „Vegetarische Optionen“.
import { describe, expect, it } from "vitest";
import { FILTER_TAGS, filtern, filterLesen, kueche } from "@/lib/guide-filter";
import { normalisieren } from "@/lib/orte";

const zeile = (id: string, extra: Record<string, unknown> = {}) =>
  ({ id, name: `Ort ${id}`, slug: `ort-${id}`, typ: "restaurant", aktiv: true, qualitaets_score: 8, tags: ["Vegetarisch", "Terrasse"], ...extra });

describe("Fleischlos", () => {
  it("Tag vorn, Google-Tag umbenannt", () => {
    expect(normalisieren(zeile("1", { x_fleischlos: "vegan", x_biergarten: true })).tags)
      .toEqual(["Rein vegan", "Biergarten", "Vegetarische Optionen", "Terrasse"]);
    expect(normalisieren(zeile("2", { x_fleischlos: "vegetarisch" })).tags[0]).toBe("Rein vegetarisch");
    expect(normalisieren(zeile("3")).tags).toEqual(["Vegetarische Optionen", "Terrasse"]);
  });
  it("Küche „Vegan & Vegetarisch“ nur mit Merkmal, Googles Einordnung zählt nicht", () => {
    expect(kueche(normalisieren(zeile("1", { x_fleischlos: "vegan", x_google_primaertyp: "vietnamese_restaurant" })))?.name)
      .toBe("Vegan & Vegetarisch");
    expect(kueche(normalisieren(zeile("2", { x_google_primaertyp: "vegetarian_restaurant" })))).toBeNull();
    expect(kueche(normalisieren(zeile("3", { x_google_primaertyp: "italian_restaurant" })))?.name).toBe("Italienisch");
  });
  it("Chip „Rein vegan/vegetarisch“ findet beide, „Vegetarische Optionen“ nur das Google-Tag", () => {
    expect(FILTER_TAGS).toContain("Rein vegan/vegetarisch");
    const orte = [normalisieren(zeile("v", { x_fleischlos: "vegan" })), normalisieren(zeile("g", { x_fleischlos: "vegetarisch" })),
      normalisieren(zeile("n"))];
    expect(filtern(orte, filterLesen({ typ: "restaurant", tags: "rein-vegan-vegetarisch" })).map((o) => o.id)).toEqual(["v", "g"]);
    expect(filtern(orte, filterLesen({ typ: "restaurant", tags: "vegetarische-optionen" })).map((o) => o.id)).toEqual(["v", "g", "n"]);
  });
});

describe("Empfehlungs-Grenzen je Art", () => {
  it("Imbisse ab 9,0, Restaurants/Cafés/Bars ab 8,9, Kindercafés ab 8,5", async () => {
    const { istEmpfehlung, dddWertung } = await import("@/lib/guide-filter");
    const o = (typ: string, w: number, extra: Record<string, unknown> = {}) =>
      normalisieren({ id: `${typ}${w}`, name: "x", slug: "x", typ, aktiv: true, qualitaets_score: 8, tags: [], x_ddd_wertung: w, ...extra });
    expect(dddWertung(o("imbiss", 8.2))).toBe(8.2);
    expect(istEmpfehlung(o("imbiss", 8.9))).toBe(false);
    expect(istEmpfehlung(o("imbiss", 9.0))).toBe(true);
    expect(istEmpfehlung(o("restaurant", 8.8))).toBe(false);
    expect(istEmpfehlung(o("cafe", 8.9))).toBe(true);
    expect(istEmpfehlung(o("cafe", 8.6, { x_kindercafe: true }))).toBe(true);
    expect(istEmpfehlung(o("kneipe", 8.8))).toBe(false);
    expect(istEmpfehlung(o("kneipe", 8.9))).toBe(true);
  });
});
