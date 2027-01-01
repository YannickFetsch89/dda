import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  abschnittBauen,
  betraege,
  euro,
  preisText,
  sammelAbschnitte,
  sammelFormat,
  sammelPreis,
  sammelRueckverweis,
  SAMMEL_FORMATE,
} from "@/lib/sammelabschnitte";
import { SammelAbschnitte } from "@/components/sammelabschnitte";
import type { DddEvent } from "@/lib/typen";
import { ev } from "./hilfen";

const HEUTE = "2027-01-01";
let n = 0;
function tour(titel: string, datum: string, teil: Partial<DddEvent> = {}): DddEvent {
  return ev({ id: `e${++n}`, titel, datum, kategorie: "stadtfuehrung", slug: `s${n}`, ...teil });
}
const reihe = (slug: string, titel = slug) => ({ reihe: { slug, titel } });
const f = (anker: string) => SAMMEL_FORMATE.find((x) => x.anker === anker)!;

describe("Zuordnung über den Titel (Teilplan Abschnitt 2)", () => {
  const faelle: [string, string | null][] = [
    ["Nachtwächter-Führung", "nachtwaechter"],
    ["Nachtwächter-Führung durch Düsseldorf-Kaiserswerth", "nachtwaechter"],
    ["Nachtwaechter Tour", "nachtwaechter"],
    ["Die Krimitour Düsseldorf", "krimitour"],
    ["True Crime Tour: Peter Kürten, der „Vampir von Düsseldorf“", "krimitour"],
    ["Medienhafen Stadtführung mal anders: Krimi-Rallye um die geklauten Flossis", "krimitour"],
    ["Altbier-Safari", "altbier-touren"],
    ["Düsseldorf Altstadt und Altbier Tour", "altbier-touren"],
    ["Die Kneipen-Kult-Tour durch die ursprüngliche Altstadt", "altbier-touren"],
    ["Einmalige Brauhaustour durch Altstadt | Das Rundum-Sorglos-Paket", "altbier-touren"],
    ["Düsseldorf Night Pub Crawl: 4 Locations", "altbier-touren"],
    ["PubCrawl Düsseldorf – Weekend Pass", "altbier-touren"],
    ["Altstadt Kneipentour: Biergeschichten an der längsten Theke der Welt", "altbier-touren"],
    ["Flingern kulinarisch – Die Food Tour", "kulinarische-touren"],
    ["XFood Tour – Flingern kulinarisch | Adventure World Tours", "kulinarische-touren"],
    ["Carlstadt - Genuss rund um den Carlsplatz", "kulinarische-touren"],
    ["Moveat 💛 Food-Hopping durch Düsseldorf", "kulinarische-touren"],
    ["Kulturklüngels Kulinarische Asienreise", "kulinarische-touren"],
    // Japanviertel später (S2)
    ["Manga, Mochi & mehr – Düsseldorfs Little Tokyo kulturell & kulinarisch", null],
    ["Japanviertel - Ein Streifzug durch Little Tokyo", null],
    ["Altstadt-Führung", null],
    ["Kuriose Fakten & unnützes Wissen: Stadtführung vom Hofgarten bis zur Kö", null],
  ];
  it.each(faelle)("%s → %s", (titel, anker) => {
    expect(sammelFormat({ titel, kategorie: "stadtfuehrung" })?.anker ?? null).toBe(anker);
  });
  it("nur in der Kategorie Stadtführung", () => {
    expect(sammelFormat({ titel: "Krimi-Lesung mit Musik", kategorie: "kultur" })).toBeNull();
  });
  it("erstes passendes Format gewinnt", () => {
    expect(sammelFormat({ titel: "Krimi-Kneipentour", kategorie: "stadtfuehrung" })?.anker).toBe("krimitour");
  });
});

describe("R1 – Preis", () => {
  it("liest Beträge vor „€“", () => {
    expect(betraege("12,00 €")).toEqual([12]);
    expect(betraege("36,50 €")).toEqual([36.5]);
    expect(betraege("12–20 €")).toEqual([12, 20]);
    expect(betraege("ab 12 €")).toEqual([12]);
    expect(betraege("12 € – 20 €")).toEqual([12, 20]);
    expect(betraege("keine Preisangabe")).toEqual([]);
    expect(betraege(null)).toEqual([]);
  });
  it("zeigt Beträge ohne „,00“", () => {
    expect(euro(15)).toBe("15 €");
    expect(euro(36.5)).toBe("36,50 €");
    expect(euro(29.95)).toBe("29,95 €");
  });
  it("„5,00 €“ und „15,00 €“ bleiben Beträge (SB1)", () => {
    const p = sammelPreis([{ preis: "5,00 €" }, { preis: "15,00 €" }, { preis: "20 €" }, { preis: null }]);
    expect(p).toEqual({ ab: 5, kostenlos: false });
    expect(preisText(p)).toBe("ab 5 €");
  });
  it("kostenlos nur nach istKostenlos", () => {
    expect(preisText(sammelPreis([{ preis: "kostenlos" }, { preis: "22 €" }]))).toBe("ab 22 €, auch kostenlos");
    expect(preisText(sammelPreis([{ preis: "0 €" }]))).toBe("kostenlos");
    expect(preisText(sammelPreis([{ preis: "keine Preisangabe" }, { preis: null }]))).toBeNull();
  });
});

describe("R2–R5 – Abschnitt", () => {
  it("R4: Haupttour steht dabei, auch wenn Nebentouren früher liegen; je Tour eine Zeile", () => {
    const haupt = reihe("krimitour", "Die Krimitour Düsseldorf");
    const e = [
      tour("Die Krimitour Düsseldorf", "2027-01-01", { uhrzeit: "11:00", preis: "24 €", ...haupt }),
      tour("Die Krimitour Düsseldorf", "2027-01-02", { uhrzeit: "11:00", preis: "24 €", ...haupt }),
      tour("Krimi-Rallye", "2027-01-01", { uhrzeit: "00:00", preis: "12,00 €" }),
      tour("KI Krimitour", "2027-01-01", { uhrzeit: "00:00", preis: "29,95 €" }),
      tour("True Crime Kö", "2027-01-01", { uhrzeit: "00:00", preis: "12,00 €" }),
      tour("True Crime Kürten", "2027-01-01", { uhrzeit: "00:00", preis: "5,00 €" }),
      tour("Krimi Flingern", "2027-01-05", { preis: "20 €" }),
    ];
    const a = abschnittBauen(f("krimitour"), e);
    expect(a.anzahl).toBe(7);
    expect(a.touren).toBe(6);
    expect(a.preis).toBe("ab 5 €");
    expect(a.zeilen.map((z) => z.titel)).toEqual(["KI Krimitour", "Krimi-Rallye", "True Crime Kö", "Die Krimitour Düsseldorf"]);
    expect(a.links).toEqual([{ slug: "krimitour", name: "Die Krimitour Düsseldorf" }]);
  });
  it("R4: Dauerangebote („jederzeit“) stehen hinter den Terminen und zählen als ein Eintrag", () => {
    const dauer = { uhrzeit: null, uhrzeit_hinweis: "jederzeit", datum_bis: "2027-01-20" };
    const e = [
      tour("True Crime Kö", "2026-12-20", dauer),
      tour("KI Krimitour", "2026-12-28", dauer),
      tour("Krimi Flingern", "2027-01-09"),
      tour("Die Krimitour Düsseldorf", "2027-01-05", reihe("krimitour")),
      tour("Die Krimitour Düsseldorf", "2027-01-06", reihe("krimitour")),
    ];
    const a = abschnittBauen(f("krimitour"), e);
    expect(a.anzahl).toBe(5);
    expect(a.zeilen.map((z) => z.titel)).toEqual(["Die Krimitour Düsseldorf", "Krimi Flingern", "KI Krimitour", "True Crime Kö"]);
    const html = renderToStaticMarkup(<SammelAbschnitte abschnitte={[a]} />);
    expect(html).toContain('<span class="zeile__zeit">jederzeit</span>');
    expect(html).not.toContain("20.12.");
  });
  it("R4: Gleichstand nach Datum, dann Uhrzeit, dann Titel", () => {
    const e = [
      tour("B-Tour", "2027-01-03", { uhrzeit: "19:00" }),
      tour("A-Tour", "2027-01-03", { uhrzeit: "19:00" }),
      tour("C-Tour", "2027-01-03", { uhrzeit: "18:00" }),
      tour("D-Tour", "2027-01-02"),
      tour("E-Tour", "2027-01-04"),
    ];
    const a = abschnittBauen(f("nachtwaechter"), e);
    expect(a.zeilen.map((z) => z.titel)).toEqual(["D-Tour", "C-Tour", "A-Tour", "B-Tour"]);
  });
  it("R5: bis zu drei Reihen mit mindestens zwei Einträgen, Name bis „ | “", () => {
    const e = [
      ...["01", "02", "03"].map((d) => tour("Flingern", `2027-01-${d}`, reihe("flingern", "Flingern kulinarisch – Die Food Tour"))),
      ...["04", "05"].map((d) => tour("XFood", `2027-01-${d}`, reihe("xfood", "XFood Tour – Flingern kulinarisch | Adventure World Tours"))),
      ...["06", "07"].map((d) => tour("Carlstadt", `2027-01-${d}`, reihe("carlstadt", "Carlstadt - Genuss rund um den Carlsplatz"))),
      ...["08", "09"].map((d) => tour("Seele", `2027-01-${d}`, reihe("seele"))),
      tour("Moveat", "2027-01-02", reihe("moveat")),
    ];
    const a = abschnittBauen(f("kulinarische-touren"), e);
    expect(a.links.map((l) => l.name)).toEqual([
      "Flingern kulinarisch – Die Food Tour",
      "XFood Tour – Flingern kulinarisch",
      "Carlstadt - Genuss rund um den Carlsplatz",
    ]);
  });
  it("ohne Reihe gibt es keinen Link, Tour ist dann der Titel", () => {
    const a = abschnittBauen(f("altbier-touren"), [tour("Brauhaustour", "2027-01-02"), tour(" brauhaustour ", "2027-01-03")]);
    expect(a.touren).toBe(1);
    expect(a.links).toEqual([]);
  });
});

describe("sammelAbschnitte und Rückverweis (nur 60-Tage-Pool)", () => {
  const nacht = ["02", "03", "04"].map((d) => tour("Nachtwächter-Führung", `2027-01-${d}`));
  const krimi = [tour("Die Krimitour Düsseldorf", "2027-01-02"), tour("Die Krimitour Düsseldorf", "2027-01-03")];
  const abgesagt = tour("Die Krimitour Düsseldorf", "2027-01-04", { abgesagt: true });
  const vorbei = tour("Die Krimitour Düsseldorf", "2026-12-31");
  const fremd = ev({ id: "x", titel: "Krimi-Lesung", datum: "2027-01-05", kategorie: "kultur" });
  const pool = { heute: HEUTE, events: [...nacht, ...krimi, abgesagt, vorbei, fremd] };

  it("Abschnitte erst ab drei Einträgen; abgesagte, vergangene und fremde zählen nicht", () => {
    expect(sammelAbschnitte(pool).map((a) => a.format.anker)).toEqual(["nachtwaechter"]);
  });
  it("noch laufende Einträge zählen mit (SC1)", () => {
    const laufend = tour("Die Krimitour Düsseldorf", "2026-12-30", { datum_bis: "2027-01-02" });
    const p = { heute: HEUTE, events: [...pool.events, laufend] };
    expect(sammelAbschnitte(p).map((a) => a.format.anker)).toEqual(["nachtwaechter", "krimitour"]);
    expect(sammelRueckverweis(krimi[0], p)?.pfad).toBe("/kategorie/stadtfuehrung#krimitour");
  });
  it("Rückverweis nur, wenn das Format gerade einen Abschnitt hat", () => {
    expect(sammelRueckverweis(nacht[0], pool)).toEqual({
      pfad: "/kategorie/stadtfuehrung#nachtwaechter",
      text: "Mehr über Nachtwächter-Führungen in Düsseldorf",
    });
    expect(sammelRueckverweis(krimi[0], pool)).toBeNull();
    expect(sammelRueckverweis({ titel: "Altstadt-Führung", kategorie: "stadtfuehrung" }, pool)).toBeNull();
  });
});

describe("Komponente", () => {
  const e = ["02", "03", "04"].map((d) =>
    tour("Nachtwächter-Führung", `2027-01-${d}`, { preis: "22 €", ort: "Eingang Kunstakademie", ...reihe("nw", "Nachtwächter-Führung") }),
  );
  const html = renderToStaticMarkup(<SammelAbschnitte abschnitte={sammelAbschnitte({ heute: HEUTE, events: e })} />);
  it("Sprungleiste, Anker, h2, Faktenzeile, Zeilen und Link", () => {
    expect(html).toContain('href="#nachtwaechter"');
    expect(html).toContain('id="nachtwaechter"');
    expect(html).toMatch(/<h2[^>]*>Nachtwächter-Führung in Düsseldorf<\/h2>/);
    expect(html).toContain("ab 22 €");
    expect(html).toContain("3 Termine in den nächsten 60 Tagen");
    expect(html).not.toContain("Touren</span>"); // nur eine Tour
    expect(html.match(/class="zeile"/g)).toHaveLength(1);
    expect(html).toContain('href="/reihe/nw"');
  });
  it("ohne Abschnitte nichts", () => {
    expect(renderToStaticMarkup(<SammelAbschnitte abschnitte={[]} />)).toBe("");
  });
});
