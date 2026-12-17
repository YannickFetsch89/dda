// Ladebalken beim Seitenwechsel (Plan App-Erlebnis U7): wann ein Klick ihn startet
import { describe, expect, it } from "vitest";
import { knopfImLink, linkWechseltSeite, seitenStand } from "@/components/ladebalken";

const HIER = "https://diesdas.events/kategorie/musik?datum=morgen";
const KLICK = { button: 0, ctrl: false, meta: false, shift: false, alt: false };
const link = (href: string, extra: Partial<{ target: string; download: boolean }> = {}) => ({ href, target: "", download: false, ...extra });

describe("linkWechseltSeite", () => {
  it("eigene andere Seite oder andere Suchparameter → ja", () => {
    expect(linkWechseltSeite(link("/guides"), HIER, KLICK)).toBe(true);
    expect(linkWechseltSeite(link("/kategorie/musik?datum=wochenende"), HIER, KLICK)).toBe(true);
    expect(linkWechseltSeite(link("https://diesdas.events/"), HIER, KLICK)).toBe(true);
  });
  it("gleiche Seite, Sprungmarke, fremde Adresse, neuer Tab, Download, Zusatztaste → nein", () => {
    expect(linkWechseltSeite(link(HIER), HIER, KLICK)).toBe(false);
    expect(linkWechseltSeite(link("/kategorie/musik?datum=morgen#liste"), HIER, KLICK)).toBe(false);
    expect(linkWechseltSeite(link("https://www.instagram.com/dies.das.duesseldorf"), HIER, KLICK)).toBe(false);
    expect(linkWechseltSeite(link("mailto:hallo@diesdas.events"), HIER, KLICK)).toBe(false);
    expect(linkWechseltSeite(link("/guides", { target: "_blank" }), HIER, KLICK)).toBe(false);
    expect(linkWechseltSeite(link("/api/konto/export", { download: true }), HIER, KLICK)).toBe(false);
    expect(linkWechseltSeite(link("/guides"), HIER, { ...KLICK, meta: true })).toBe(false);
    expect(linkWechseltSeite(link("/guides"), HIER, { ...KLICK, button: 1 })).toBe(false);
  });
});

describe("seitenStand (Zurück/Vor)", () => {
  it("nur eine andere Sprungmarke → gleicher Stand, der Balken startet nicht (Cursor-Prüfung 4, Befund 1)", () => {
    // location.search enthält keine Sprungmarke; Pfad und Suche bestimmen den Stand
    expect(seitenStand("/magazin/beitrag", "")).toBe(seitenStand("/magazin/beitrag", ""));
    expect(seitenStand("/", "?datum=morgen")).toBe(seitenStand("/", "datum=morgen"));
  });
  it("anderer Pfad oder andere Suche → anderer Stand", () => {
    expect(seitenStand("/guides", "")).not.toBe(seitenStand("/", ""));
    expect(seitenStand("/", "?datum=morgen")).not.toBe(seitenStand("/", "?datum=wochenende"));
  });
});

describe("knopfImLink", () => {
  const link = (drin: unknown[]) => ({ contains: (x: never) => drin.includes(x) });
  it("Knopf innerhalb der Kachel → kein Seitenwechsel", () => {
    const herz = { name: "herz" };
    expect(knopfImLink({ closest: () => herz }, link([herz]))).toBe(true);
  });
  it("Klick auf Text der Kachel oder Kachel in einem Knopf → Seitenwechsel möglich", () => {
    expect(knopfImLink({ closest: () => null }, link([]))).toBe(false);
    expect(knopfImLink({ closest: () => ({ name: "aussen" }) }, link([]))).toBe(false);
    expect(knopfImLink(null, link([]))).toBe(false);
  });
});
