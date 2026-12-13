// Schrift mittig (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Abschnitt 12) – Kurztext im Admin
import { describe, expect, it } from "vitest";
import { mitteText } from "@/lib/magazin-aufmacher-mitte";

describe("mitteText", () => {
  it("alte Varianten ohne Messung zeigen nichts", () => {
    expect(mitteText(undefined)).toBeNull();
    expect(mitteText(null)).toBeNull();
  });
  it("nicht sicher gemessen → Warnung", () => {
    expect(mitteText({ sicher: false })).toEqual({ text: "Mitte nicht gemessen", warn: true });
  });
  it("korrigiert mit deutschem Dezimalkomma und Vorzeichen", () => {
    expect(mitteText({ sicher: true, gemessen: 2.3, korrigiert: true, danach: -0.1 })).toEqual({
      text: "Mitte +2,3 % → −0,1 % (korrigiert)",
      warn: false,
    });
    expect(mitteText({ sicher: true, gemessen: 0, korrigiert: true, danach: null })?.text).toBe("Mitte ±0,0 % → ? (korrigiert)");
  });
  it("innerhalb der Toleranz ungeschnitten", () => {
    expect(mitteText({ sicher: true, gemessen: 0.4, korrigiert: false })).toEqual({ text: "Mitte +0,4 % ✓", warn: false });
  });
});
