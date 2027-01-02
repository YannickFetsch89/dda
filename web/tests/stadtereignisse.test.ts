// Band der Stadtereignisse (Plan docs/plan-ausblick-highlights-2026-12-18.md, E12, E22 c): Termin nur mit Beleg,
// Monate, Ziel des Links, Reihenfolge.
import { describe, expect, it, vi } from "vitest";
import { bandJeMonat, bandZiel, ereignisMonate, kernName, wannText, type Stadtereignis } from "@/lib/stadtereignisse";
import { ev } from "./hilfen";

const schalter = vi.hoisted(() => ({ wm: true }));
vi.mock("@/lib/schalter", async (original) => ({
  ...(await original<object>()),
  get WEIHNACHTSMAERKTE_VERLINKT() { return schalter.wm; },
}));

function s(teil: Partial<Stadtereignis>): Stadtereignis {
  return {
    id: teil.id ?? "s", name: "Rheinkirmes", kategorie: "outdoor", monat: "2027-07", datum_von: null, datum_bis: null,
    termin_belegt: false, ort: "Oberkassel", beschreibung: null, website: null, link_intern: null, ...teil,
  };
}

describe("Stadtereignisse", () => {
  it("Termin nur mit Beleg, sonst „Termin folgt“", () => {
    expect(wannText(s({}))).toBe("Termin folgt");
    expect(wannText(s({ datum_von: "2027-07-09", datum_bis: "2027-07-18" }))).toBe("Termin folgt"); // nicht belegt
    expect(wannText(s({ termin_belegt: true, datum_von: "2027-05-22" }))).toBe("Sa 22.05.");
    expect(wannText(s({ termin_belegt: true, datum_von: "2027-07-09", datum_bis: "2027-07-18" }))).toBe("09.–18.07.");
    expect(wannText(s({ termin_belegt: true, datum_von: "2027-06-30", datum_bis: "2027-07-02" }))).toBe("30.06.–02.07.");
  });

  it("Monate: belegte Spanne über Monatsgrenzen, sonst der eingetragene Monat", () => {
    expect(ereignisMonate(s({}))).toEqual(["2027-07"]);
    expect(ereignisMonate(s({ termin_belegt: true, datum_von: "2026-11-19", datum_bis: "2027-01-03", monat: "2026-11" }))).toEqual(["2026-11", "2026-12", "2027-01"]);
  });

  it("Ziel: passendes Event im Zeitraum, sonst interner Link, sonst Website, sonst keins", () => {
    const japan = s({ name: "Japan-Tag", termin_belegt: true, datum_von: "2027-05-22", website: "https://www.japantag-duesseldorf-nrw.de" });
    const event = { e: ev({ id: "j", titel: "Japan-Tag Düsseldorf/NRW 2027", datum: "2027-05-22", kategorie: "kultur", slug: "japan-tag" }), termine: 1, bis: "2027-05-22" };
    const anderesJahr = { ...event, e: { ...event.e, datum: "2028-05-20" } };
    expect(bandZiel(japan, [event])).toEqual({ href: "/event/kultur/japan-tag", extern: false });
    expect(bandZiel(japan, [anderesJahr])).toEqual({ href: "https://www.japantag-duesseldorf-nrw.de", extern: true });
    expect(bandZiel(s({ link_intern: "/weihnachtsmaerkte" }), [])).toEqual({ href: "/weihnachtsmaerkte", extern: false });
    expect(bandZiel(s({ link_intern: "javascript:alert(1)", website: "http://unsicher.de" }), [])).toEqual({ href: null, extern: false });
  });

  it("Weihnachtsmarkt-Schalter aus: kein interner Link auf den Guide, auch nicht unter /guides/ (Cursor WM-1, WM-3)", () => {
    schalter.wm = false;
    try {
      const markt = s({ name: "Düsseldorfer Weihnachtsmarkt", link_intern: "/guides/weihnachtsmaerkte" });
      expect(bandZiel(markt, [])).toEqual({ href: null, extern: false });
      expect(bandZiel({ ...markt, website: "https://www.duesseldorf-tourismus.de" }, [])).toEqual({ href: "https://www.duesseldorf-tourismus.de", extern: true });
      expect(bandZiel(s({ link_intern: "/guides/weihnachtsmaerkte/altstadt" }), [])).toEqual({ href: null, extern: false });
      expect(bandZiel(s({ link_intern: "/weihnachtsmaerkte" }), [])).toEqual({ href: null, extern: false });
      expect(bandZiel(s({ link_intern: "/guides/restaurants-cafes" }), [])).toEqual({ href: "/guides/restaurants-cafes", extern: false });
    } finally {
      schalter.wm = true;
    }
    expect(bandZiel(s({ link_intern: "/guides/weihnachtsmaerkte" }), [])).toEqual({ href: "/guides/weihnachtsmaerkte", extern: false });
  });

  it("langer Name trifft über den Kern (Cursor-Prüfung Befund 4), kurze Kerne nie", () => {
    expect(kernName("Japan-Tag Düsseldorf/NRW")).toBe("japan tag");
    expect(kernName("25. Düsseldorfer Frankreichfest")).toBe("frankreichfest");
    expect(kernName("Tag der Deutschen Einheit – Bürgerfest")).toBe("tag der deutschen einheit");
    expect(kernName("Kirchentag 2027 (40. Deutscher Evangelischer Kirchentag)")).toBe("kirchentag 2027");
    expect(kernName("Art Düsseldorf")).toBeNull();
    expect(kernName("boot Düsseldorf")).toBeNull();
    expect(kernName("CSD Düsseldorf")).toBeNull();
    const japan = s({ name: "Japan-Tag Düsseldorf/NRW", termin_belegt: true, datum_von: "2027-05-22", website: "https://www.japantag-duesseldorf-nrw.de" });
    const event = { e: ev({ id: "j", titel: "Japan-Tag 2027", datum: "2027-05-22", kategorie: "kultur", slug: "japan-tag" }), termine: 1, bis: "2027-05-22" };
    expect(bandZiel(japan, [event])).toEqual({ href: "/event/kultur/japan-tag", extern: false });
    // Wortgrenzen bleiben: „Japan-Tagung“ trifft nicht
    const tagung = { ...event, e: { ...event.e, titel: "Japan-Tagung" } };
    expect(bandZiel(japan, [tagung]).extern).toBe(true);
  });

  it("Band je Monat ab heute: vergangene belegte fallen weg, belegte vor „Termin folgt“", () => {
    const band = bandJeMonat(
      [
        s({ id: "alt", name: "Martinszug", monat: "2026-11", termin_belegt: true, datum_von: "2026-11-11" }),
        s({ id: "folgt", name: "Altstadtfest", monat: "2027-07" }),
        s({ id: "kirmes", name: "Rheinkirmes", monat: "2027-07", termin_belegt: true, datum_von: "2027-07-09", datum_bis: "2027-07-18" }),
        s({ id: "wm", name: "Weihnachtsmärkte", monat: "2026-11", termin_belegt: true, datum_von: "2026-11-19", datum_bis: "2026-12-30" }),
      ],
      "2026-12-18",
    );
    expect(Object.keys(band).sort()).toEqual(["2026-12", "2027-07"]);
    expect(band["2026-12"].map((b) => b.id)).toEqual(["wm"]);
    expect(band["2027-07"].map((b) => [b.id, b.wann])).toEqual([["kirmes", "09.–18.07."], ["folgt", "Termin folgt"]]);
  });
});
