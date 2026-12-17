import { describe, expect, it } from "vitest";
import { bereichGewechselt } from "@/components/client";

// Leiste EVENTS/GUIDES folgt dem sichtbaren Pfad (Plan App-Erlebnis G2, Cursor-Prüfung 5 Befund 1)
describe("bereichGewechselt", () => {
  it("erstes Laden: nichts bewegen (Skript in der Leiste hat schon gesetzt)", () => {
    expect(bereichGewechselt(null, "/guides/clubs")).toBeNull();
    expect(bereichGewechselt(null, "/")).toBeNull();
  });
  it("Events → Guides", () => expect(bereichGewechselt("/heute", "/guides")).toBe(true));
  it("Guides → Events", () => expect(bereichGewechselt("/guides/clubs", "/kategorie/musik")).toBe(false));
  it("Guides → Start", () => expect(bereichGewechselt("/guides", "/")).toBe(false));
  it("innerhalb der Guides: nichts bewegen", () => expect(bereichGewechselt("/guides", "/guides/spielplaetze")).toBeNull());
  it("innerhalb der Events: nichts bewegen", () => expect(bereichGewechselt("/heute", "/orte")).toBeNull());
  it("/guidesxyz zählt nicht als Guides", () => expect(bereichGewechselt("/heute", "/guidesxyz")).toBeNull());
});
