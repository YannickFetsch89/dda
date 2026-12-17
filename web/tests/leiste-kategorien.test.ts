// Kategorie-Leiste: Kategorien ohne Events ausblenden (Auftraggeber 17.12.2026)
import { describe, expect, it } from "vitest";
import { leisteKategorien } from "@/lib/ableitungen";
import { KATEGORIEN } from "@/lib/kategorien";

describe("leisteKategorien", () => {
  it("lässt Kategorien mit 0 Events weg und behält die Reihenfolge", () => {
    const zaehler = Object.fromEntries(KATEGORIEN.map((k, i) => [k.slug, i % 2 ? 0 : i + 1]));
    const erwartet = KATEGORIEN.filter((_, i) => i % 2 === 0).map((k) => k.slug);
    expect(leisteKategorien(zaehler).map((k) => k.slug)).toEqual(erwartet);
  });
  it("ohne ein einziges Event alle Kategorien (Leiste nie leer, Cursor-Befund 1)", () => {
    expect(leisteKategorien({})).toEqual(KATEGORIEN);
  });
  it("zeigt eine Kategorie wieder, sobald sie ein Event hat; fehlender Zähler gilt als 0", () => {
    const erste = KATEGORIEN[0].slug;
    expect(leisteKategorien({ [erste]: 0 }).map((k) => k.slug)).toEqual(KATEGORIEN.map((k) => k.slug));
    expect(leisteKategorien({ [erste]: 1 }).map((k) => k.slug)).toEqual([erste]);
  });
});
