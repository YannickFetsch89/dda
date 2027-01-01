// Dauerangebote (Plan docs/plan-dauerangebote-2027-01-01.md, E7, Q1, Q2): jederzeit machbare Touren als eine Zeile
import { describe, expect, it } from "vitest";
import { filtern } from "@/lib/ableitungen";
import { findetStatt, istDauerangebot, metaZeile } from "@/lib/datum";
import { kategorieEvents } from "@/lib/landing-listen";
import type { DddEvent, EventPool } from "@/lib/typen";

const HEUTE = "2027-01-10";
const ev = (id: string, mehr: Partial<DddEvent> = {}): DddEvent =>
  ({ id, titel: id, ort: "Königsallee", kategorie: "stadtfuehrung", datum: HEUTE, datum_bis: null, uhrzeit: null, ...mehr }) as DddEvent;
const tour = (id: string, mehr: Partial<DddEvent> = {}) =>
  ev(id, { datum: "2027-01-01", datum_bis: "2027-01-24", ende_offen: true, uhrzeit_hinweis: "jederzeit", ...mehr });

describe("Dauerangebote", () => {
  it("Erkennung: Hinweis „jederzeit“, ohne Uhrzeit, mit Laufzeit", () => {
    expect(istDauerangebot(tour("a"))).toBe(true);
    expect(istDauerangebot(tour("b", { uhrzeit: "10:00" }))).toBe(false);
    expect(istDauerangebot(tour("c", { datum_bis: null }))).toBe(false);
    expect(istDauerangebot(tour("d", { uhrzeit_hinweis: "Mi–So 12–18 Uhr" }))).toBe(false);
  });

  it("nicht in Tageslisten und Empfehlungen, nur mit mitDauerangeboten", () => {
    const t = tour("kö");
    expect(findetStatt(t, HEUTE, HEUTE)).toBe(false);
    expect(findetStatt(t, HEUTE, HEUTE, true)).toBe(false); // Startseite, Empfehlungen, Social (mitLanglaeufern)
    expect(findetStatt(t, HEUTE, HEUTE, true, true)).toBe(true);
    expect(findetStatt(t, "2027-01-25", "2027-01-31", true, true)).toBe(false); // nach dem Ende
    expect(filtern([t, ev("termin")], { von: HEUTE, bis: HEUTE }).map((e) => e.id)).toEqual(["termin"]);
    expect(filtern([t, ev("termin")], { von: HEUTE, bis: HEUTE, mitLanglaeufern: true }).map((e) => e.id)).toEqual(["termin"]);
  });

  it("Kategorieseite: dabei, aber hinter den Terminen", () => {
    const pool = { heute: HEUTE, events: [tour("kö"), ev("führung", { datum: "2027-01-12", uhrzeit: "14:00" })] } as unknown as EventPool;
    expect(kategorieEvents(pool, "stadtfuehrung").map((e) => e.id)).toEqual(["führung", "kö"]);
  });

  it("Kachel: „jederzeit · Ende offen“ statt Tag und Uhrzeit", () => {
    expect(metaZeile(tour("kö"), HEUTE)).toBe("jederzeit · Ende offen");
    expect(metaZeile(tour("neu", { datum: "2027-01-11", datum_bis: "2027-01-25" }), HEUTE)).toBe("jederzeit · Ende offen");
  });
});
