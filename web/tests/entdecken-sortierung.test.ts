// /entdecken sortiert standardmäßig nach Datum und Uhrzeit (Auftraggeber 01.01.2027): nachZeitAb in lib/ableitungen.ts
import { describe, expect, it } from "vitest";
import { nachZeitAb } from "@/lib/ableitungen";
import type { DddEvent } from "@/lib/typen";

const VON = "2027-01-01";
const ev = (id: string, datum: string, mehr: Partial<DddEvent> = {}): DddEvent =>
  ({ id, titel: id, ort: "Ort", kategorie: "stadtfuehrung", datum, datum_bis: null, uhrzeit: null, ...mehr }) as DddEvent;

describe("nachZeitAb", () => {
  it("nächste Termine zuerst, am selben Tag nach Uhrzeit, ohne Uhrzeit dahinter", () => {
    const liste = [
      ev("übermorgen", "2027-01-03", { uhrzeit: "10:00" }),
      ev("heute-abend", VON, { uhrzeit: "19:00" }),
      ev("heute-ohne", VON),
      ev("heute-früh", VON, { uhrzeit: "11:00" }),
      ev("morgen", "2027-01-02", { uhrzeit: "09:00" }),
    ];
    expect(liste.sort(nachZeitAb(VON)).map((e) => e.id)).toEqual(["heute-früh", "heute-abend", "heute-ohne", "morgen", "übermorgen"]);
  });

  it("laufende Ausstellung zählt ab dem Zeitraum, nicht ab ihrem Beginn", () => {
    const liste = [
      ev("morgen", "2027-01-02", { uhrzeit: "09:00" }),
      ev("ausstellung", "2026-10-01", { datum_bis: "2027-03-01", kategorie: "kultur" }),
      ev("heute", VON, { uhrzeit: "12:00" }),
    ];
    expect(liste.sort(nachZeitAb(VON)).map((e) => e.id)).toEqual(["heute", "ausstellung", "morgen"]);
  });

  it("Dauerangebote („jederzeit“) ans Ende, untereinander nach Titel", () => {
    const dauer = (id: string) => ev(id, "2026-12-20", { datum_bis: "2027-01-15", uhrzeit_hinweis: "jederzeit", ende_offen: true });
    const liste = [dauer("Zeta-Tour"), ev("später", "2027-01-20", { uhrzeit: "10:00" }), dauer("Alpha-Tour"), ev("heute", VON)];
    expect(liste.sort(nachZeitAb(VON)).map((e) => e.id)).toEqual(["heute", "später", "Alpha-Tour", "Zeta-Tour"]);
  });
});
