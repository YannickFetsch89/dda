// Rundgang durch die App (Plan docs/plan-app-erlebnis-2026-12-14.md, 2f): Regeln, Texte und Lage der Blase
import { describe, expect, it } from "vitest";
import { blaseLage, fettTeile, RUNDGANG_MAX_BREITE, rundgangFaellig, STATIONEN } from "@/lib/rundgang";

describe("rundgangFaellig (R1)", () => {
  it("nur ohne Merker, auf der Startseite und schmal", () => {
    expect(rundgangFaellig(null, "/", 390)).toBe(true);
    expect(rundgangFaellig("1734300000000", "/", 390)).toBe(false);
    expect(rundgangFaellig(null, "/heute", 390)).toBe(false);
    expect(rundgangFaellig(null, "/", RUNDGANG_MAX_BREITE)).toBe(false);
  });
});

describe("STATIONEN (R3)", () => {
  it("sechs Stationen in der Reihenfolge des Entwurfs", () => {
    expect(STATIONEN.map((s) => s.id)).toEqual(["tage", "kategorien", "herz", "suche", "tabs", "profil"]);
  });
  it("nur Kategorien (wischen) und Herz (tippen) sind bedienbar (R5)", () => {
    expect(STATIONEN.filter((s) => s.bedienbar).map((s) => [s.id, s.bedienbar])).toEqual([["kategorien", "wischen"], ["herz", "tippen"]]);
  });
  it("Station 6 trägt den Satz des Auftraggebers", () => {
    const profil = STATIONEN.find((s) => s.id === "profil")!;
    expect(profil.text.replace(/\*\*/g, "")).toContain(
      "Wenn du ein persönliches Profil hast, kannst du hier alle Einstellungen managen, Interessen festlegen und vieles mehr.",
    );
    expect(profil.text).toContain("Und unter „Über dies.das“");
  });
  it("jeder Text hat geschlossene **fett**-Paare", () => {
    for (const s of STATIONEN) expect(s.text.split("**").length % 2).toBe(1);
  });
});

describe("fettTeile", () => {
  it("zerlegt **fett** ohne HTML", () => {
    expect(fettTeile("Tipp aufs **Herz** – <b>x</b>")).toEqual([
      { text: "Tipp aufs ", fett: false },
      { text: "Herz", fett: true },
      { text: " – <b>x</b>", fett: false },
    ]);
  });
});

describe("blaseLage (R4)", () => {
  const o = { rand: 6, abstand: 14, oben: 8, unten: 12, seite: 14 };
  it("Ziel oben: Blase darunter, Pfeil über der Zielmitte", () => {
    const l = blaseLage({ x: 300, y: 60, b: 40, h: 40 }, 800, 390, 200, o);
    expect(l.unter).toBe(true);
    expect(l.top).toBe(60 + 40 + 6 + 14);
    expect(l.pfeil).toBe(300 + 20 - 14);
  });
  it("Ziel unten: Blase darüber, nie über den oberen Rand hinaus", () => {
    const l = blaseLage({ x: 12, y: 740, b: 366, h: 58 }, 800, 390, 200, o);
    expect(l.unter).toBe(false);
    expect(l.top).toBe(740 - 6 - 14 - 200);
    const hoch = blaseLage({ x: 12, y: 500, b: 366, h: 58 }, 800, 390, 600, o);
    expect(hoch.top).toBe(8);
  });
  it("Pfeil bleibt in der Blase", () => {
    expect(blaseLage({ x: 0, y: 60, b: 4, h: 4 }, 800, 390, 200, o).pfeil).toBe(20);
    expect(blaseLage({ x: 386, y: 60, b: 4, h: 4 }, 800, 390, 200, o).pfeil).toBe(390 - 28 - 20);
  });
});
