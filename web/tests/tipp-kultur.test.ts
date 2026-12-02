// Kultur-Regel für den Tipp des Tages (Auftraggeber 02.12.2026): am Wochenende nie Kultur, unter der Woche nur an
// zwei Tagen (KULTUR_TIPP_WOCHENTAGE: Dienstag und Donnerstag); es rückt das nächste Event nach. Die Tipp-Flagge der
// Redaktion gilt immer.
import { describe, expect, it } from "vitest";
import { breite, filtern, kulturTippErlaubt, startPlaetze, stufenKontext } from "@/lib/ableitungen";
import type { DddEvent } from "@/lib/typen";
import { ev } from "./hilfen";

const BILD = "https://x/bild.jpg";
const DI = "2026-12-01";
const MI = "2026-12-02";
const DO = "2026-12-03";
const FR = "2026-12-04";
const SA = "2026-12-05";
const SO = "2026-12-06";

/** Ein starkes Kultur-Event und ein schwächeres Musik-Event am selben Tag (beide mit Bild, Stufe ≥ 1). */
function tagMit(tag: string, teil: Partial<DddEvent> = {}): DddEvent[] {
  return [
    ev({ id: `k-${tag}`, datum: tag, bild_url: BILD, kategorie: "kultur", titel: "Premiere", ort: "Tonhalle", stadtteil: "Pempelfort", beschreibung: "Premiere im großen Saal", ...teil }),
    ev({ id: `m-${tag}`, datum: tag, bild_url: BILD, kategorie: "musik", titel: "Konzert", ort: "zakk", stadtteil: "Flingern" }),
  ];
}

function tipp(events: DddEvent[], tag: string, zeitraum?: { von: string; bis: string }) {
  const k = stufenKontext(events, tag);
  const von = zeitraum?.von ?? tag;
  const bis = zeitraum?.bis ?? tag;
  return startPlaetze(filtern(events, { von, bis, mitLanglaeufern: true }), k, zeitraum ? null : tag, zeitraum ?? undefined).tipp;
}

describe("kulturTippErlaubt", () => {
  it("nur Dienstag und Donnerstag, nie am Wochenende", () => {
    expect([DI, MI, DO, FR, SA, SO].map((t) => kulturTippErlaubt(t))).toEqual([true, false, true, false, false, false]);
  });
  it("Zeitraum nur, wenn jeder Tag erlaubt ist", () => {
    expect(kulturTippErlaubt(FR, SO)).toBe(false);
    expect(kulturTippErlaubt(DI, DO)).toBe(false);
    expect(kulturTippErlaubt(DO, DO)).toBe(true);
  });
});

describe("Tipp des Tages mit Kultur-Regel", () => {
  it("Voraussetzung: beide Events sind Kandidaten, Kultur ist ohne Regel vorne", () => {
    const events = tagMit(DI);
    const k = stufenKontext(events, DI);
    expect(events.every((e) => (breite(e, k) ?? 0) >= 1)).toBe(true);
    expect(tipp(events, DI)?.kategorie).toBe("kultur");
  });

  it("Samstag und Sonntag: kein Kultur-Tipp, das Musik-Event rückt nach", () => {
    expect(tipp(tagMit(SA), SA)?.kategorie).toBe("musik");
    expect(tipp(tagMit(SO), SO)?.kategorie).toBe("musik");
  });

  it("Mittwoch und Freitag gesperrt, Dienstag und Donnerstag erlaubt", () => {
    expect(tipp(tagMit(MI), MI)?.kategorie).toBe("musik");
    expect(tipp(tagMit(FR), FR)?.kategorie).toBe("musik");
    expect(tipp(tagMit(DO), DO)?.kategorie).toBe("kultur");
  });

  it("Zeitraum Wochenende: kein Kultur-Tipp", () => {
    const events = [...tagMit(SA), ...tagMit(SO)];
    expect(tipp(events, SA, { von: SA, bis: SO })?.kategorie).toBe("musik");
  });

  it("Tipp-Flagge der Redaktion gilt auch am Wochenende", () => {
    const events = tagMit(SA, { tipp_des_tages: true });
    expect(tipp(events, SA)?.kategorie).toBe("kultur");
  });

  it("Nur Kultur im Angebot: lieber ein Kultur-Tipp als keiner", () => {
    const nurKultur = tagMit(SA).filter((e) => e.kategorie === "kultur");
    expect(tipp(nurKultur, SA)?.kategorie).toBe("kultur");
  });
});
