// Seitentitel der Eventseiten (Plan docs/plan-search-console-befunde-2026-12-29.md, Schritt 2, E3/E4)
import { describe, expect, it } from "vitest";
import { TITEL_MAX, ortImTitel, seitenTitelEvent, titelDatum, titelOrt, versalienUmschreiben } from "@/lib/event-titel";
import { ev } from "./hilfen";

const HEUTE = "2026-12-29";

describe("titelDatum (E3)", () => {
  const d = (datum: string, datum_bis: string | null = null, ende_offen = false) => titelDatum({ datum, datum_bis, ende_offen }, HEUTE);
  it("ein Tag im Jahr des Pool-Tags ohne Jahr, ohne führende Null", () => {
    expect(d("2026-12-04")).toBe("4.12.");
    expect(d("2026-12-30")).toBe("30.12.");
  });
  it("ein Tag in einem anderen Jahr mit Jahr", () => {
    expect(d("2027-01-04")).toBe("4.1.2027");
  });
  it("Zeitraum im selben Jahr", () => {
    expect(d("2026-12-04", "2026-12-11")).toBe("4.12.–11.12.");
    expect(d("2027-01-04", "2027-04-11")).toBe("4.1.–11.4.2027");
  });
  it("Zeitraum über den Jahreswechsel: beide Jahre", () => {
    expect(d("2026-12-28", "2027-01-03")).toBe("28.12.2026–3.1.2027");
  });
  it("Ende offen: nur der Beginn, nie das vorläufige Ende", () => {
    expect(d("2026-12-04", "2027-06-30", true)).toBe("ab 4.12.");
    expect(d("2027-02-01", "2027-06-30", true)).toBe("ab 1.2.2027");
  });
  it("datum_bis gleich oder vor datum zählt als ein Tag", () => {
    expect(d("2026-12-04", "2026-12-04")).toBe("4.12.");
  });
});

describe("titelOrt (E3)", () => {
  it("streicht nur das ganze Wort Düsseldorf", () => {
    expect(titelOrt("Tonhalle Düsseldorf")).toBe("Tonhalle");
    expect(titelOrt("Schauspielhaus Düsseldorf")).toBe("Schauspielhaus");
    expect(titelOrt("Düsseldorfer Schauspielhaus")).toBe("Düsseldorfer Schauspielhaus");
    expect(titelOrt("Stahlwerk Duesseldorf")).toBe("Stahlwerk");
    expect(titelOrt("Tonhalle – Düsseldorf")).toBe("Tonhalle");
    expect(titelOrt("Düsseldorf: Stadtmuseum")).toBe("Stadtmuseum");
  });
  it("nur „Düsseldorf“ → kein Ort", () => {
    expect(titelOrt("Düsseldorf")).toBeNull();
    expect(titelOrt("")).toBeNull();
  });
  it("Online-Ort → „Online“", () => {
    expect(titelOrt("Online")).toBe("Online");
    expect(titelOrt("Livestream")).toBe("Online");
  });
});

describe("ortImTitel (E3)", () => {
  it("wortweise, nicht als Teilstring", () => {
    expect(ortImTitel("Bahnhof-Party", "Hof")).toBe(false);
    expect(ortImTitel("Jazz im zakk", "zakk")).toBe(true);
    expect(ortImTitel("FFT-Nacht", "FFT")).toBe(true);
    expect(ortImTitel("Konzert in der Tonhalle", "Tonhalle")).toBe(true);
    expect(ortImTitel("Tonhallen-Fest", "Tonhalle")).toBe(false);
  });
  it("Wortfolge zusammenhängend und in Reihenfolge, Umlaute gleich behandelt", () => {
    expect(ortImTitel("Lesung im Heine Haus", "Heine Haus")).toBe(true);
    expect(ortImTitel("Haus der Heine-Freunde", "Heine Haus")).toBe(false);
    expect(ortImTitel("Abend im Kom(m)ödchen", "Kom(m)ödchen")).toBe(true);
  });
});

describe("versalienUmschreiben (E4)", () => {
  const faelle: [string, string][] = [
    ["BULLE WINTERMARKT", "Bulle Wintermarkt"],
    ["DAS NEINHORN", "Das Neinhorn"],
    ["AC/DC TRIBUTE", "AC/DC Tribute"],
    ["K.I.Z – LIVE", "K.I.Z – Live"],
    ["DJ SET MIT DJ KOZE", "DJ Set Mit DJ Koze"],
    ["LUDWIG II", "Ludwig II"],
    ["KISS", "KISS"],
    ["ABBA GOLD", "Abba Gold"],
    ["STEREOPHONIC – Live", "STEREOPHONIC – Live"],
    ["K20 FÜHRUNG", "K20 Führung"],
    ["MIX & MATCH", "Mix & Match"],
  ];
  it.each(faelle)("%s → %s", (ein, aus) => {
    expect(versalienUmschreiben(ein)).toBe(aus);
  });
  it("Bindestrich, Klammern, Anführungszeichen", () => {
    expect(versalienUmschreiben("ROCK-NACHT (AUSVERKAUFT)")).toBe("Rock-Nacht (Ausverkauft)");
    expect(versalienUmschreiben("„HAMLET“ IM GROSSEN HAUS")).toBe("„Hamlet“ Im Grossen Haus");
    expect(versalienUmschreiben("SILVESTER: XXL PARTY")).toBe("Silvester: XXL Party");
  });
  it("Apostroph: nach einem einzelnen Buchstaben groß, sonst klein", () => {
    expect(versalienUmschreiben("O'BRIEN LIVE")).toBe("O'Brien Live");
    expect(versalienUmschreiben("SKI'S COUNTRY TRASH")).toBe("Ski's Country Trash");
    expect(versalienUmschreiben("ROCK'N'ROLL NIGHT")).toBe("Rock'n'roll Night");
  });
});

describe("seitenTitelEvent (E3/E4)", () => {
  const t = (teil: Parameters<typeof ev>[0]) => seitenTitelEvent(ev({ datum: "2026-12-04", ...teil }), HEUTE);
  it("Grundform Titel · Datum · Ort", () => {
    expect(t({ id: "1", titel: "BULLE WINTERMARKT", ort: "Bulle Bistro" })).toBe("Bulle Wintermarkt · 4.12. · Bulle Bistro");
  });
  it("Ort-Testtabelle aus dem Plan", () => {
    const faelle: [string, string, string][] = [
      ["Bahnhof-Party", "Hof", "Bahnhof-Party · 4.12. · Hof"],
      ["Jazz im zakk", "zakk", "Jazz im zakk · 4.12."],
      ["FFT-Nacht", "FFT", "FFT-Nacht · 4.12."],
      ["Konzert in der Tonhalle", "Tonhalle Düsseldorf", "Konzert in der Tonhalle · 4.12."],
      ["Neujahrskonzert", "Tonhalle Düsseldorf", "Neujahrskonzert · 4.12. · Tonhalle"],
      ["Die Physiker", "Düsseldorfer Schauspielhaus", "Die Physiker · 4.12. · Düsseldorfer Schauspielhaus"],
      ["Die Physiker", "Schauspielhaus Düsseldorf", "Die Physiker · 4.12. · Schauspielhaus"],
      ["Stadtfest", "Düsseldorf", "Stadtfest · 4.12."],
    ];
    faelle.forEach(([titel, ort, erwartet], i) => expect(t({ id: `o${i}`, titel, ort })).toBe(erwartet));
  });
  it("kein „Düsseldorf“ im Titel, auch nicht über den Ort", () => {
    expect(t({ id: "2", titel: "Weihnachtskonzert", ort: "Tonhalle Düsseldorf" })).not.toMatch(/Düsseldorf/);
  });
  it("abgesagt: „Abgesagt:“ vorn, nicht doppelt", () => {
    expect(t({ id: "3", titel: "Jazz Brunch", ort: "zakk", abgesagt: true })).toBe("Abgesagt: Jazz Brunch · 4.12. · zakk");
    expect(t({ id: "4", titel: "ABGESAGT: Jazz Brunch", ort: "zakk", abgesagt: true })).toBe("ABGESAGT: Jazz Brunch · 4.12. · zakk");
  });
  it("Neuss/Ratingen: Ortsname bleibt, keine Stadt wird angehängt", () => {
    expect(t({ id: "14", titel: "Hamlet", ort: "Rheinisches Landestheater Neuss" })).toBe("Hamlet · 4.12. · Rheinisches Landestheater Neuss");
    expect(t({ id: "15", titel: "Weihnachtsmarkt", ort: "Marktplatz", adresse: "Markt 1, 40878 Ratingen" })).toBe("Weihnachtsmarkt · 4.12. · Marktplatz");
  });
  it("Online-Event", () => {
    expect(t({ id: "5", titel: "Webinar Steuern", ort: "Online" })).toBe("Webinar Steuern · 4.12. · Online");
    expect(t({ id: "6", titel: "Online-Lesung", ort: "Online" })).toBe("Online-Lesung · 4.12.");
  });
  it("mehrtägig, Ende offen, anderes Jahr", () => {
    expect(t({ id: "7", titel: "Kö on Ice", ort: "Kö-Bogen", datum: "2026-11-20", datum_bis: "2027-01-06" })).toBe("Kö on Ice · 20.11.2026–6.1.2027 · Kö-Bogen");
    expect(t({ id: "8", titel: "Sammlung", ort: "K20", datum: "2026-10-01", datum_bis: "2027-03-01", ende_offen: true })).toBe("Sammlung · ab 1.10. · K20");
    expect(t({ id: "9", titel: "Konzert", ort: "zakk", datum: "2027-02-14" })).toBe("Konzert · 14.2.2027 · zakk");
  });
  it("weicher Trennstrich verschwindet aus dem Seitentitel", () => {
    expect(t({ id: "13", titel: "Verbren\u00adnungen", ort: "Schauspielhaus" })).toBe("Verbrennungen · 4.12. · Schauspielhaus");
  });
  it("anzeigeTitel wird vorher angewandt (Ortsanhang, „in Düsseldorf“)", () => {
    expect(t({ id: "10", titel: "Weihnachtsmarkt in Düsseldorf", ort: "Altstadt" })).toBe("Weihnachtsmarkt · 4.12. · Altstadt");
  });
  it("zu lang: zuerst fällt der Ort, dann wird gekürzt; Datum bleibt", () => {
    const lang = "Ein langer Veranstaltungstitel mit vielen Wörtern";
    const mitOrt = t({ id: "11", titel: lang, ort: "Kulturzentrum zakk" });
    expect(mitOrt).toBe(`${lang} · 4.12.`);
    const sehrLang = t({ id: "12", titel: `${lang} und noch einigen weiteren Wörtern dazu`, ort: "zakk", abgesagt: true });
    expect(sehrLang.length).toBeLessThanOrEqual(TITEL_MAX);
    expect(sehrLang.startsWith("Abgesagt: Ein langer")).toBe(true);
    expect(sehrLang.endsWith("… · 4.12.")).toBe(true);
  });
});

describe("seitenMetadaten: getrennter Social-Titel (E3)", () => {
  it("<title> lang, Open Graph und Twitter kurz", async () => {
    const { seitenMetadaten } = await import("@/lib/seo");
    const m = seitenMetadaten({ pfad: "/event/x/y", titel: "Bulle Wintermarkt · 4.12. · Bulle Bistro", socialTitel: "Bulle Wintermarkt", bild: "/b.webp" });
    expect(m.title).toBe("Bulle Wintermarkt · 4.12. · Bulle Bistro");
    expect(m.openGraph).toMatchObject({ title: "Bulle Wintermarkt", images: [{ url: "/b.webp", alt: "Bulle Wintermarkt" }] });
    expect(m.twitter).toMatchObject({ title: "Bulle Wintermarkt" });
  });
  it("ohne socialTitel wie bisher", async () => {
    const { seitenMetadaten } = await import("@/lib/seo");
    const m = seitenMetadaten({ pfad: "/x", titel: "Markt" });
    expect(m.openGraph).toMatchObject({ title: "Markt" });
  });
});
