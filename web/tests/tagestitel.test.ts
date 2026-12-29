// Seitentitel /heute, /morgen, /wochenende und Höhepunkte (Plan docs/plan-search-console-befunde-2026-12-29.md, Schritt 3, E6)
import { describe, expect, it } from "vitest";
import { hoehepunktName, hoehepunkte, tagKurzMitPunkt, tagSeitenTitel, wochenendSeitenTitel } from "@/lib/tagestext";
import { ev } from "./hilfen";

describe("Seitentitel mit Datum (E6)", () => {
  it("Wochentag kurz mit Punkt, Datum ohne führende Null", () => {
    expect(tagKurzMitPunkt("2026-12-30")).toBe("Mi., 30.12.");
    expect(tagKurzMitPunkt("2027-01-04")).toBe("Mo., 4.1.");
  });
  it("/heute und /morgen", () => {
    expect(tagSeitenTitel("heute", "2026-12-30")).toBe("Veranstaltungen heute in Düsseldorf – Mi., 30.12.");
    expect(tagSeitenTitel("morgen", "2026-12-31")).toBe("Veranstaltungen morgen in Düsseldorf – Do., 31.12.");
  });
  it("/wochenende im selben Monat, über Monats- und Jahreswechsel", () => {
    expect(wochenendSeitenTitel("2027-01-08", "2027-01-10")).toBe("Wochenende in Düsseldorf – Tipps für 8.–10.1.");
    expect(wochenendSeitenTitel("2027-01-29", "2027-01-31")).toBe("Wochenende in Düsseldorf – Tipps für 29.–31.1.");
    expect(wochenendSeitenTitel("2027-04-30", "2027-05-02")).toBe("Wochenende in Düsseldorf – Tipps für 30.4.–2.5.");
    expect(wochenendSeitenTitel("2027-12-31", "2028-01-02")).toBe("Wochenende in Düsseldorf – Tipps für 31.12.–2.1.");
  });
});

describe("hoehepunkte (E6)", () => {
  it("höchstens drei, ohne Abgesagte, Events mit Bild zuerst", () => {
    const liste = [
      ev({ id: "a", titel: "Ohne Bild" }),
      ev({ id: "b", titel: "Mit Bild", bild_url: "https://x/b.jpg" }),
      ev({ id: "c", titel: "Abgesagt mit Bild", bild_url: "https://x/c.jpg", abgesagt: true }),
      ev({ id: "d", titel: "Auch mit Bild", bild_url: "https://x/d.jpg" }),
      ev({ id: "e", titel: "Noch eins" }),
    ];
    const h = hoehepunkte(liste);
    expect(h).toHaveLength(3);
    expect(h.map((e) => e.id)).not.toContain("c");
    expect(h.slice(0, 2).map((e) => e.id).sort()).toEqual(["b", "d"]);
  });
  it("leere Liste → keine Höhepunkte", () => {
    expect(hoehepunkte([])).toEqual([]);
  });
});

describe("hoehepunktName (Auftraggeber 29.12.)", () => {
  it("Großbuchstaben-Titel in normaler Schreibweise, gemischte bleiben", () => {
    expect(hoehepunktName({ titel: "BERNARDA ALBAS HAUS", ort: "Schauspielhaus" })).toBe("Bernarda Albas Haus");
    expect(hoehepunktName({ titel: "Fiesta Salsa", ort: "zakk" })).toBe("Fiesta Salsa");
    expect(hoehepunktName({ titel: "AC/DC TRIBUTE", ort: "zakk" })).toBe("AC/DC Tribute");
  });
});
