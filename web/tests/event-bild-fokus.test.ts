// Bildausschnitt eines Event-Bilds (database/event_bild_fokus_2026-12-15.sql): Anzeige und Admin-Eingabe
import { describe, expect, it } from "vitest";
import { eingabenPruefen } from "@/lib/admin/events";
import { eventBildFokus } from "@/lib/bilder";

describe("eventBildFokus", () => {
  it("übersetzt gepflegte Werte in object-position", () => {
    expect(eventBildFokus({ bild_fokus: "rechts" })).toBe("right center");
    expect(eventBildFokus({ bild_fokus: "links" })).toBe("left center");
    expect(eventBildFokus({ bild_fokus: "oben" })).toBe("center top");
    expect(eventBildFokus({ bild_fokus: "unten" })).toBe("center bottom");
  });
  it("leer, fehlend oder unbekannt → Mitte (undefined)", () => {
    for (const f of [null, undefined, "", "mitte", "right; background:red", "__proto__", "toString", "constructor"]) {
      expect(eventBildFokus({ bild_fokus: f })).toBeUndefined();
    }
  });
});

describe("Admin: bild_fokus", () => {
  it("nimmt die vier Werte an, auch großgeschrieben, und leer als Mitte", () => {
    expect(eingabenPruefen({ bild_fokus: "Rechts" })).toEqual({ ok: true, felder: { bild_fokus: "rechts" } });
    expect(eingabenPruefen({ bild_fokus: "" })).toEqual({ ok: true, felder: { bild_fokus: null } });
  });
  it("lehnt andere Werte ab", () => {
    expect(eingabenPruefen({ bild_fokus: "right center" }).ok).toBe(false);
    expect(eingabenPruefen({ bild_fokus: 3 }).ok).toBe(false);
  });
});
