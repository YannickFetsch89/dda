// Claim der Startseite: festes Wort für den gewählten Tag (Auftraggeber 15.12.2026)
import { describe, expect, it } from "vitest";
import { claimZeitraum, zeitraumAuflösen } from "@/lib/datum";

const HEUTE = "2026-12-15"; // Dienstag
const wort = (eingabe?: string) => claimZeitraum(zeitraumAuflösen(eingabe, HEUTE), HEUTE);

describe("claimZeitraum", () => {
  it("heute → null (das Wort rotiert)", () => {
    expect(wort()).toBeNull();
    expect(wort("heute")).toBeNull();
    expect(wort(HEUTE)).toBeNull();
  });
  it("morgen, dann Wochentage bis 6 Tage", () => {
    expect(wort("morgen")).toBe("morgen");
    expect(wort("2026-12-16")).toBe("morgen");
    expect(wort("2026-12-17")).toBe("Donnerstag");
    expect(wort("2026-12-19")).toBe("Samstag");
    expect(wort("2026-12-21")).toBe("Montag");
  });
  it("ab 7 Tagen das Datum", () => {
    expect(wort("2026-12-22")).toBe("am 22.12.");
  });
  it("Zeiträume", () => {
    expect(wort("wochenende")).toBe("am Wochenende");
    expect(wort("woche")).toBe("diese Woche");
  });
});

describe("claimZeitraum – eigener Zeitraum", () => {
  it("von … bis …", () => {
    expect(wort("2026-12-20_2026-12-23")).toBe("vom 20.12. bis 23.12.");
  });
});
