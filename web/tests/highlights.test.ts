// Highlights im Ausblick, Schritt 3 (Plan docs/plan-ausblick-highlights-2026-12-18.md, Abschnitt 4, E3, E8, E9, E13)
import { describe, expect, it } from "vitest";
import type { AusblickEintrag } from "@/lib/ausblick";
import {
  highlightMonat, highlightsJeMonat, highlightWert, PERSOENLICH_SCHWELLE, persoenlichePunkte, stadtHighlightEintraege,
  type PersoenlicheEingabe,
} from "@/lib/highlights";
import type { OrtKlasse } from "@/lib/spielstaetten-daten";
import type { DddEvent } from "@/lib/typen";

const HEUTE = "2026-12-18";

function ev(teil: Partial<DddEvent>): DddEvent {
  return {
    id: teil.id ?? "x", titel: teil.id ?? "Konzert", datum: "2027-03-10", datum_bis: null, uhrzeit: "20:00", ort: "Haus",
    adresse: null, kategorie: "musik", beschreibung: null, preis: null, quelle_name: "Haus", quelle_url: "https://haus.de/e",
    bild_url: "https://bild/x.jpg", stadtteil: null, erstellt_am: null, tipp_des_tages: false, highlight_der_woche: false,
    top_event_des_monats: false, slug: "x", abgesagt: false, reihe: null, uhrzeiten: null, ort_id: "haus", ...teil,
  } as DddEvent;
}
const x = (teil: Partial<DddEvent>, termine = 1): AusblickEintrag => ({ e: ev(teil), termine, bis: teil.datum ?? "2027-03-10" });
const klassen = new Map<string, OrtKlasse>([["dome", "XL"], ["halle", "L"], ["club", "M"], ["kneipe", "S"]]);

describe("Highlight-Wert (Abschnitt 4)", () => {
  it("Ortsklasse XL 40 · L 25 · M 10 · S 0 · unbekannt 5", () => {
    expect(highlightWert(x({ ort_id: "dome" }), klassen)).toBe(40);
    expect(highlightWert(x({ ort_id: "halle" }), klassen)).toBe(25);
    expect(highlightWert(x({ ort_id: "club" }), klassen)).toBe(10);
    expect(highlightWert(x({ ort_id: "kneipe" }), klassen)).toBe(0);
    expect(highlightWert(x({ ort_id: "unbekannt" }), klassen)).toBe(5);
  });

  it("Bekanntheit (Stufe − 1) × 8, Quellen +5 bis 15, mehrtägig oder Serie +5", () => {
    expect(highlightWert(x({ ort_id: "dome", bekanntheit: 5 }), klassen)).toBe(72);
    expect(highlightWert(x({ ort_id: "dome", bekanntheit: 1 }), klassen)).toBe(40);
    expect(highlightWert(x({ ort_id: "dome", quellen_anzahl: 3 }), klassen)).toBe(50);
    expect(highlightWert(x({ ort_id: "dome", quellen_anzahl: 9 }), klassen)).toBe(55);
    expect(highlightWert(x({ ort_id: "dome", datum_bis: "2027-03-12" }), klassen)).toBe(45);
    expect(highlightWert(x({ ort_id: "dome" }, 3), klassen)).toBe(45);
  });

  it("laufende Events zählen im aktuellen Monat", () => {
    expect(highlightMonat({ datum: "2026-11-20" }, HEUTE)).toBe("2026-12");
    expect(highlightMonat({ datum: "2027-02-01" }, HEUTE)).toBe("2027-02");
  });
});

describe("Auswahl je Monat (E3, E8, E9)", () => {
  it("höchstens 12 je Monat, beste zuerst gewählt, nach Datum ausgegeben", () => {
    const viele = Array.from({ length: 20 }, (_, i) =>
      x({ id: `e${i}`, ort_id: `ort${i}`, kategorie: (["musik", "kultur", "sport", "familie"] as const)[i % 4], bekanntheit: (i % 5) + 1, datum: `2027-03-${String(10 + (i % 15)).padStart(2, "0")}` }));
    const [m] = highlightsJeMonat(viele, klassen, HEUTE);
    expect(m.monat).toBe("2027-03");
    expect(m.liste).toHaveLength(12);
    expect(m.liste.every((h) => h.art === "stadt" && h.grund === null)).toBe(true);
    const daten = m.liste.map((h) => h.eintrag.e.datum);
    expect(daten).toEqual([...daten].sort());
    expect(Math.min(...m.liste.map((h) => h.wert))).toBeGreaterThanOrEqual(Math.max(...viele.filter((v) => !m.liste.some((h) => h.eintrag === v)).map((v) => highlightWert(v, klassen))));
  });

  it("höchstens 4 je Haus, 6 je Kategorie, 1 Heimspiel je Verein", () => {
    const haus = Array.from({ length: 6 }, (_, i) => x({ id: `dome${i}`, ort_id: "dome", kategorie: "kultur" }));
    const kat = Array.from({ length: 8 }, (_, i) => x({ id: `musik${i}`, ort_id: `m${i}` }));
    const heim = [
      x({ id: "f1", titel: "Fortuna Düsseldorf - Schalke", kategorie: "sport", ort: "Merkur Spiel-Arena", ort_id: "arena" }),
      x({ id: "f2", titel: "Fortuna Düsseldorf - Köln", kategorie: "sport", ort: "Merkur Spiel-Arena", ort_id: "arena" }),
      x({ id: "d1", titel: "Düsseldorfer EG - Kölner Haie", kategorie: "sport", ort: "PSD Bank Dome", ort_id: "dome2" }),
    ];
    const [m] = highlightsJeMonat([...haus, ...kat, ...heim], klassen, HEUTE);
    const ids = m.liste.map((h) => h.eintrag.e.id);
    expect(ids.filter((id) => id.startsWith("dome"))).toHaveLength(4);
    expect(ids.filter((id) => id.startsWith("musik"))).toHaveLength(6);
    expect(ids.filter((id) => id === "f1" || id === "f2")).toHaveLength(1);
    expect(ids).toContain("d1");
  });

  it("Redaktion: „nein“ nie, „ja“ zuerst und auch in den Grenzen (fünf „ja“ aus einem Haus → 4)", () => {
    const ja = Array.from({ length: 5 }, (_, i) => x({ id: `ja${i}`, ort_id: "kneipe", kategorie: "kultur", ausblick_highlight: "ja" }));
    const stark = Array.from({ length: 12 }, (_, i) => x({ id: `s${i}`, ort_id: `dome-${i}`, kategorie: i < 6 ? "sport" : "familie", bekanntheit: 5 }));
    const nein = x({ id: "nein", ort_id: "dome", bekanntheit: 5, ausblick_highlight: "nein" });
    const [m] = highlightsJeMonat([...ja, ...stark, nein], klassen, HEUTE);
    const ids = m.liste.map((h) => h.eintrag.e.id);
    expect(ids).not.toContain("nein");
    expect(ids.filter((id) => id.startsWith("ja"))).toHaveLength(4);
    expect(m.liste).toHaveLength(12);
  });

  it("Monate getrennt; leere Monate fehlen", () => {
    const r = highlightsJeMonat([x({ id: "a", datum: "2027-01-05" }), x({ id: "b", datum: "2027-03-05" })], klassen, HEUTE);
    expect(r.map((m) => m.monat)).toEqual(["2027-01", "2027-03"]);
  });

  it("Stadt-Highlights für die Startseiten-Box: je Monat nach Wert", () => {
    const r = highlightsJeMonat([x({ id: "klein", ort_id: "kneipe", datum: "2027-01-02" }), x({ id: "gross", ort_id: "dome", datum: "2027-01-20" })], klassen, HEUTE);
    expect(stadtHighlightEintraege(r).map((y) => y.e.id)).toEqual(["gross", "klein"]);
  });
});

describe("Persönliche Highlights (E3, E13)", () => {
  const p = (teil: Partial<PersoenlicheEingabe> = {}): PersoenlicheEingabe => ({ interessen: null, gemerkt: [], sensibel: new Set(), ...teil });

  it("Punkte: Unterkategorie 15, Kategorie 10, Stadtteil 5, ein Merkmal 5; Grund vom stärksten", () => {
    const e = ev({ unterkategorie: "klassik", kategorie: "musik", stadtteil: "Flingern", uhrzeit: "20:00", datum: "2027-03-13" });
    const r = persoenlichePunkte(e, p({ interessen: { kategorien: ["musik"], unterkategorien: ["musik/klassik"], stadtteile: ["flingern"], merkmale: ["abends", "wochenende"] } }));
    expect(r.punkte).toBe(15 + 10 + 5 + 5);
    expect(r.grund).toMatch(/^Weil du .* magst$/);
  });

  it("gemerktes ähnliches Event: Titelkern 30 vor Haus 15 vor Unterkategorie 10, nur das stärkste", () => {
    const gemerkt = [ev({ id: "g1", titel: "Fortuna Düsseldorf - Köln", ort_id: "arena" }), ev({ id: "g2", titel: "Anderes", ort_id: "arena" })];
    expect(persoenlichePunkte(ev({ id: "n", titel: "Fortuna Düsseldorf - Köln", ort_id: "arena2" }), p({ gemerkt })).punkte).toBe(30);
    expect(persoenlichePunkte(ev({ id: "n", titel: "Neu", ort_id: "arena" }), p({ gemerkt })).punkte).toBe(15);
    expect(persoenlichePunkte(ev({ id: "n", titel: "Neu", ort_id: "x" }), p({ gemerkt })).punkte).toBe(0);
  });

  it("sensible Events sind weder Eingabe noch Vorschlag", () => {
    const sensibel = new Set(["s"]);
    const gemerkt = [ev({ id: "s", titel: "Gleich", ort_id: "a" })];
    expect(persoenlichePunkte(ev({ id: "n", titel: "Gleich", ort_id: "b" }), p({ gemerkt, sensibel })).punkte).toBe(0);
    const r = highlightsJeMonat([x({ id: "s", ort_id: "dome" })], klassen, HEUTE, p({ sensibel }));
    expect(r).toEqual([]);
  });

  it("8 persönliche + Stadt-Auffüllung auf 12, kein Event doppelt, Schwelle beachtet", () => {
    const passend = Array.from({ length: 10 }, (_, i) => x({ id: `p${i}`, ort_id: `l${i}`, kategorie: i < 5 ? "musik" : "kultur", datum: "2027-03-0" + ((i % 9) + 1) }));
    const klassenL = new Map<string, OrtKlasse>([...klassen, ...passend.map((y) => [y.e.ort_id!, "L"] as [string, OrtKlasse])]);
    const stadt = Array.from({ length: 6 }, (_, i) => x({ id: `s${i}`, ort_id: `dome${i}`, kategorie: i < 3 ? "sport" : "familie", bekanntheit: 5 }));
    const unterSchwelle = x({ id: "klein", ort_id: "kneipe", kategorie: "musik" });
    expect(highlightWert(unterSchwelle, klassenL)).toBeLessThan(PERSOENLICH_SCHWELLE);
    const [m] = highlightsJeMonat([...passend, ...stadt, unterSchwelle], klassenL, HEUTE, p({ interessen: { kategorien: ["musik", "kultur"] } }));
    expect(m.liste).toHaveLength(12);
    expect(m.liste.filter((h) => h.art === "persoenlich")).toHaveLength(8);
    expect(m.liste.filter((h) => h.art === "stadt")).toHaveLength(4);
    expect(new Set(m.liste.map((h) => h.eintrag.e.id)).size).toBe(12);
    expect(m.liste.some((h) => h.eintrag.e.id === "klein")).toBe(false);
    expect(m.liste.filter((h) => h.art === "persoenlich").every((h) => !!h.grund)).toBe(true);
  });

  it("selbst gemerktes Event: Grund „Gemerkt“ und belegt einen persönlichen Platz", () => {
    const e = x({ id: "mein", ort_id: "kneipe" });
    const [m] = highlightsJeMonat([e, x({ id: "andere", ort_id: "dome" })], klassen, HEUTE, p({ gemerkt: [e.e] }));
    const h = m.liste.find((y) => y.eintrag.e.id === "mein")!;
    expect(h.art).toBe("persoenlich");
    expect(h.grund).toBe("Gemerkt");
  });

  it("weniger persönliche Treffer → mit Stadt-Highlights aufgefüllt", () => {
    const stadt = Array.from({ length: 14 }, (_, i) => x({ id: `s${i}`, ort_id: `o${i}`, kategorie: (["sport", "familie", "kultur"] as const)[i % 3] }));
    const [m] = highlightsJeMonat([...stadt, x({ id: "musik", ort_id: "dome" })], klassen, HEUTE, p({ interessen: { kategorien: ["musik"] } }));
    expect(m.liste).toHaveLength(12);
    expect(m.liste.filter((h) => h.art === "persoenlich").map((h) => h.eintrag.e.id)).toEqual(["musik"]);
  });
});
