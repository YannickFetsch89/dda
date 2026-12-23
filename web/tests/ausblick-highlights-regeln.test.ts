// Highlights im Ausblick, Schritte 1–2b (Plan docs/plan-ausblick-highlights-2026-12-18.md): Zugpferd-Titel und
// Open Air Park (E22), nur mit eigenem Bild (E18), große Häuser (E23), Ausblick ab heute (E2).
import { describe, expect, it } from "vitest";
import { grundstufe, istZugpferdOrt, ZUGPFERD_TITEL } from "@/lib/ableitungen";
import { ausblickPool, hatEigenesBild, istAusblickEvent } from "@/lib/ausblick";
import type { DddEvent } from "@/lib/typen";

function ev(teil: Partial<DddEvent>): DddEvent {
  return {
    id: teil.id ?? "x", titel: "Konzert", datum: "2027-03-01", datum_bis: null, uhrzeit: "20:00", ort: "Castello",
    adresse: null, kategorie: "musik", beschreibung: null, preis: null, quelle_name: "d-live",
    quelle_url: "https://www.d-live.de/e/1", bild_url: "https://bild/konzert.jpg", stadtteil: null, erstellt_am: null,
    tipp_des_tages: false, highlight_der_woche: false, top_event_des_monats: false, slug: "konzert", abgesagt: false,
    reihe: null, uhrzeiten: null, ort_id: "ort-castello", ...teil,
  } as DddEvent;
}

describe("Zugpferd-Titel der großen Stadtereignisse (E22 b, Cursor 34)", () => {
  const TREFFER = [
    "Frankreichfest 2027", "Rosenmontagszug Düsseldorf", "Düsseldorf-Marathon", "Düsseldorf Marathon 2027",
    "Schützenfest Neuss", "Neusser Bürger-Schützenfest", "Lichterfest Schloss Benrath", "Benrather Lichterfest", "Bücherbummel auf der Kö",
    "Henkel-Renntag", "Open Source Festival 2027", "Düsseldorf Festival: Eröffnung", "Rheinkirmes", "Japan-Tag",
  ];
  const KEIN_TREFFER = [
    "Weekly 5KM Run (+ marathon prep)", "Marathon-Lauftreff am Rhein", "Rosenmontag-Party im Kuhstall", "Prunksitzung zum Rosenmontag",
    "Rosenmontagsball", "Lichterfest im Nordpark", "Festival in Düsseldorf", "Electronic Festival Düsseldorf", "Open Source Meetup",
    "Schützenfest Gerresheim", "Bücherflohmarkt", "Renntag am Sonntag",
  ];
  for (const titel of TREFFER) it(`trifft: ${titel}`, () => expect(ZUGPFERD_TITEL.test(titel)).toBe(true));
  for (const titel of KEIN_TREFFER) it(`trifft nicht: ${titel}`, () => expect(ZUGPFERD_TITEL.test(titel)).toBe(false));

  it("Open Air Park in beiden Schreibweisen ist Zugpferd-Ort (E22 a)", () => {
    expect(istZugpferdOrt("Open Air Park")).toBe(true);
    expect(istZugpferdOrt("Open Air Park Düsseldorf")).toBe(true);
    expect(istZugpferdOrt("Messeparkplatz P1")).toBe(true);
    expect(istZugpferdOrt("Messeparkplatz P10")).toBe(false);
    expect(grundstufe(ev({ ort: "Open Air Park", titel: "System of a Down" }))).toBe(3);
  });
});

describe("Ausblick: eigenes Bild (E18)", () => {
  it("erkennt eigenes Bild, Symbolbild und fehlendes Bild", () => {
    expect(hatEigenesBild({ bild_url: "https://bild/x.jpg" })).toBe(true);
    expect(hatEigenesBild({ bild_url: "/ort-bilder/events/rennbahn.webp" })).toBe(true);
    expect(hatEigenesBild({ bild_url: "/fallback/konzert-1.webp" })).toBe(false);
    expect(hatEigenesBild({ bild_url: "https://diesdas.events/fallback/konzert-1.webp" })).toBe(false);
    expect(hatEigenesBild({ bild_url: null })).toBe(false);
    expect(hatEigenesBild({ bild_url: "  " })).toBe(false);
  });

  it("Zugpferd ohne Bild ist kein Ausblick-Event", () => {
    const orte = new Set(["ort-tonhalle"]);
    expect(istAusblickEvent(ev({ ort: "Tonhalle", ort_id: "ort-tonhalle" }), orte)).toBe(true);
    expect(istAusblickEvent(ev({ ort: "Tonhalle", ort_id: "ort-tonhalle", bild_url: null }), orte)).toBe(false);
  });
});

describe("Ausblick: große Häuser (E23)", () => {
  const orte = new Set(["ort-castello", "ort-rheinterrasse", "ort-klein"]);
  const gross = new Set(["ort-castello", "ort-rheinterrasse"]);

  it("Event an L/XL-Haus mit Grundstufe 2 ist Kandidat", () => {
    const e = ev({});
    expect(grundstufe(e)).toBe(2);
    expect(istAusblickEvent(e, orte, gross)).toBe(true);
  });

  it("ohne Liste der großen Häuser (Fehler, SQL fehlt) wie vor E23", () => {
    expect(istAusblickEvent(ev({}), orte)).toBe(false);
    expect(istAusblickEvent(ev({}), orte, new Set())).toBe(false);
  });

  it("Kleinformat, Mitmach-Kategorie, Szene-Format und Stammformat an großen Häusern nicht", () => {
    expect(istAusblickEvent(ev({ titel: "Workshop Bühnenlicht" }), orte, gross)).toBe(false);
    expect(istAusblickEvent(ev({ kategorie: "community", titel: "Karrieretag" }), orte, gross)).toBe(false);
    expect(istAusblickEvent(ev({ ort: "Castello Foyer" }), orte, gross)).toBe(false);
    expect(istAusblickEvent(ev({ titel: "Open Mic Night" }), orte, gross)).toBe(false);
    expect(istAusblickEvent(ev({ titel: "Yoga im Castello" }), orte, gross)).toBe(false);
  });

  it("Haus ohne Klasse nicht, ohne Bild nicht, ohne Ortsseite nicht", () => {
    expect(istAusblickEvent(ev({ ort: "Kleines Haus", ort_id: "ort-klein" }), orte, gross)).toBe(false);
    expect(istAusblickEvent(ev({ bild_url: null }), orte, gross)).toBe(false);
    expect(istAusblickEvent(ev({ ort_id: "ort-castello" }), new Set(), gross)).toBe(false);
  });

  it("Rheinterrasse-Event mit ort_id, Rang und Bild ist Ausblick-Event (Cursor 31)", () => {
    expect(istAusblickEvent(ev({ ort: "Rheinterrasse", ort_id: "ort-rheinterrasse", titel: "WDR 4-Hörfunksitzung" }), orte, gross)).toBe(true);
    // Rang 3 (Aggregator) bleibt draußen
    expect(istAusblickEvent(ev({ ort: "Rheinterrasse", ort_id: "ort-rheinterrasse", quelle_name: "Rausgegangen", quelle_url: "https://rausgegangen.de/e" }), orte, gross)).toBe(false);
  });
});

describe("Ausblick ab heute (E2, Schritt 2b)", () => {
  it("Nah- und Fernpool ohne Dubletten; Beispieldaten des Nahpools zählen nie", () => {
    const nah = [ev({ id: "a", datum: "2026-12-20" }), ev({ id: "b", datum: "2027-01-10" })];
    const fern = [ev({ id: "b", datum: "2027-01-10" }), ev({ id: "c", datum: "2027-03-01" })];
    expect(ausblickPool({ events: nah, quelle: "supabase" }, { events: fern }).map((e) => e.id)).toEqual(["a", "b", "c"]);
    expect(ausblickPool({ events: nah, quelle: "beispiel" }, { events: fern }).map((e) => e.id)).toEqual(["b", "c"]);
  });
});

describe("Rückfall auf ältere Spalten, solange das Highlights-SQL fehlt (Plan Schritt 3, Cursor 22)", () => {
  it("fehlende Spalten ausblick_highlight, bekanntheit oder quellen → nächste Variante statt Beispieldaten", async () => {
    const { mitSpalten } = await import("@/lib/daten");
    // Die DB meldet die fehlende Spalte, solange eine Variante sie enthält. Seit Plan Ausstellungen Schritt 6 steht
    // eine neuere Variante (mit ganztaegig) davor, die die Highlights-Spalten auch enthält: dann ein Versuch mehr.
    for (const spalte of ["ausblick_highlight", "bekanntheit", "quellen"]) {
      const versuche: string[] = [];
      const r = await mitSpalten(async (spalten: string) => {
        versuche.push(spalten);
        return spalten.includes(spalte)
          ? { data: null, error: { message: `column events.${spalte} does not exist` } }
          : { data: [] as unknown[], error: null };
      });
      expect(r.error).toBeNull();
      expect(versuche).toHaveLength(3);
      expect(versuche[2]).not.toContain("ausblick_highlight");
      expect(versuche[2]).toContain("ende_offen");
    }
  });
  it("fehlende Spalte ganztaegig (Plan Ausstellungen 4.7) → Variante mit den Highlights-Spalten", async () => {
    const { mitSpalten } = await import("@/lib/daten");
    const versuche: string[] = [];
    await mitSpalten(async (spalten: string) => {
      versuche.push(spalten);
      return spalten.includes("ganztaegig")
        ? { data: null, error: { message: "column events.ganztaegig does not exist" } }
        : { data: [] as unknown[], error: null };
    });
    expect(versuche).toHaveLength(2);
    expect(versuche[1]).toContain("ausblick_highlight");
    expect(versuche[1]).not.toContain("ganztaegig");
  });
});

describe("Startseiten-Box aus den Stadt-Highlights (E17)", () => {
  it("nachRang = false behält die Reihenfolge der Eingabe je Monat, je Haus einer, über die Monate verteilt", async () => {
    const { ausblickBox } = await import("@/lib/ausblick");
    const x = (id: string, datum: string, ort_id: string) => ({ e: ev({ id, datum, ort_id, ort: ort_id }), termine: 1, bis: datum });
    const eingabe = [x("a1", "2027-01-20", "h1"), x("a2", "2027-01-05", "h2"), x("a3", "2027-01-06", "h1"), x("b1", "2027-02-10", "h3")];
    const auswahl = ausblickBox(eingabe, 3, false).map((y) => y.e.id);
    expect(auswahl).toEqual(["a2", "a1", "b1"]); // a1 zuerst gewählt (Eingabe), a3 fällt weg (Haus h1), Ausgabe nach Datum
  });
});

describe("Startseiten-Box: laufende Termine im aktuellen Monat (Cursor-Prüfung Befund 2)", () => {
  it("mit heute zählt eine seit November laufende Ausstellung zum Dezember", async () => {
    const { ausblickBox } = await import("@/lib/ausblick");
    const x = (id: string, datum: string, ort_id: string) => ({ e: ev({ id, datum, ort_id, ort: ort_id }), termine: 1, bis: datum });
    // Dezember hat zwei Einträge (laufend + echt), Januar einen: mit anzahl 2 kommt je Monat einer
    const eingabe = [x("laufend", "2026-11-06", "h1"), x("dez", "2026-12-20", "h2"), x("jan", "2027-01-09", "h3")];
    expect(ausblickBox(eingabe, 2, false, "2026-12-19").map((y) => y.e.id)).toEqual(["laufend", "jan"]);
    // ohne heute (alt): November und Dezember getrennt, Januar fehlt
    expect(ausblickBox(eingabe, 2, false).map((y) => y.e.id)).toEqual(["laufend", "dez"]);
  });

  it("ohneSensible entfernt sensible Events aus den Kandidaten", async () => {
    const { ohneSensible } = await import("@/lib/highlights");
    const x = (id: string) => ({ e: ev({ id, datum: "2027-01-01" }), termine: 1, bis: "2027-01-01" });
    expect(ohneSensible([x("a"), x("b")], new Set(["b"])).map((y) => y.e.id)).toEqual(["a"]);
  });
});

describe("Ausblick-Seite: Monate ab heute", () => {
  it("laufende Termine stehen im aktuellen Monat, nicht unter ihrem Startmonat", async () => {
    const { ausblickMonate } = await import("@/lib/ausblick");
    const e = (id: string, datum: string, datum_bis: string | null = null) => ({ id, datum, datum_bis }) as DddEvent;
    const g = ausblickMonate([e("ausstellung", "2026-11-06", "2027-07-12"), e("heute", "2026-12-19"), e("januar", "2027-01-09")], "2026-12-19");
    expect(g.map((x) => [x.schluessel, x.termine.map((t) => t.id)])).toEqual([
      ["2026-12", ["ausstellung", "heute"]],
      ["2027-01", ["januar"]],
    ]);
    expect(g[0].monat).toBe("Dezember 2026");
  });
});
