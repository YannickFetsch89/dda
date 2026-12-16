// Kompakte Filterleiste der Guides: Schwelle und Sprungziel unter den klebenden Leisten
// (Plan App-Erlebnis 2b, Cursor-Prüfung 2 vom 15.12.2026, Befund 3)
import { describe, expect, it } from "vitest";
import { filterSprungZiel, kompaktZeigen } from "@/components/guide-sticky";

describe("kompaktZeigen", () => {
  it("erscheint erst, wenn die große Leiste hinter den klebenden Leisten verschwunden ist", () => {
    // Handy: EVENTS/GUIDES 45 px; Desktop mit Empfehlungsleiste: 72 + 56 = 128 px; App: + Statusleiste
    expect(kompaktZeigen({ bottom: 46, height: 120 }, 45)).toBe(false);
    expect(kompaktZeigen({ bottom: 45, height: 120 }, 45)).toBe(true);
    expect(kompaktZeigen({ bottom: 130, height: 120 }, 128)).toBe(false);
    expect(kompaktZeigen({ bottom: -500, height: 120 }, 128)).toBe(true);
  });
  it("versteckte Seite (display: none, kein Layout) ändert nichts", () => {
    expect(kompaktZeigen({ bottom: 0, height: 0 }, 45)).toBeNull();
  });
});

describe("filterSprungZiel", () => {
  it("setzt die große Leiste 8 px unter die klebenden Leisten", () => {
    expect(filterSprungZiel(-1200, 2000, 128)).toBe(2000 - 1200 - 128 - 8);
    expect(filterSprungZiel(-300, 900, 83)).toBe(900 - 300 - 83 - 8);
  });
  it("nie über den Seitenanfang hinaus", () => {
    expect(filterSprungZiel(10, 0, 45)).toBe(0);
  });
});
