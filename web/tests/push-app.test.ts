// App-Seite von Push (Plan docs/plan-app-2026-11-25.md, Abschnitt 4 „Mitteilung“, A19): Ziel eines Tipps auf eine
// Mitteilung und Vormerkung für „Wann willst du hin?“.
import { describe, expect, it } from "vitest";
import { keineMitteilungMehr, mitteilungsZiel } from "@/lib/app";
import { wannVorgemerkt, wannVormerken } from "@/lib/wann";

const tipp = (pfad: unknown) => ({ actionId: "tap", notification: { data: { pfad } } });

describe("Ziel einer Mitteilung", () => {
  it("folgt nur relativen Pfaden dieser Seite", () => {
    expect(mitteilungsZiel(tipp("/merkliste"))).toBe("/merkliste");
    expect(mitteilungsZiel(tipp("/event/musik/techno-abend"))).toBe("/event/musik/techno-abend");
    expect(mitteilungsZiel(tipp("https://boese.example/"))).toBeNull();
    expect(mitteilungsZiel(tipp("//boese.example/"))).toBeNull();
    expect(mitteilungsZiel(tipp("/\\boese.example"))).toBeNull();
    expect(mitteilungsZiel(tipp(42))).toBeNull();
    expect(mitteilungsZiel({})).toBeNull();
  });
});

describe("Wann willst du hin? – Vormerkung", () => {
  it("nur mehrtägige Events, die noch laufen; einmal abholbar", () => {
    wannVormerken({ id: "a", titel: "Markt", datum: "2026-12-01", datumBis: "2026-12-23" }, "2026-12-15");
    wannVormerken({ id: "b", titel: "Konzert", datum: "2026-12-20", datumBis: "2026-12-20" }, "2026-12-15");
    wannVormerken({ id: "c", titel: "Vorbei", datum: "2026-12-01", datumBis: "2026-12-10" }, "2026-12-15");
    expect(wannVorgemerkt("a")?.titel).toBe("Markt");
    expect(wannVorgemerkt("a")).toBeNull();
    expect(wannVorgemerkt("b")).toBeNull();
    expect(wannVorgemerkt("c")).toBeNull();
  });
});

describe("Kennung löschen, wenn alles aus ist", () => {
  it("nur wenn weder Wochenend-Tipps noch Erinnerungen an sind", () => {
    expect(keineMitteilungMehr({ wochenende: false, erinnerungen: false })).toBe(true);
    expect(keineMitteilungMehr({})).toBe(true);
    expect(keineMitteilungMehr({ wochenende: true, erinnerungen: false })).toBe(false);
    expect(keineMitteilungMehr({ wochenende: false, erinnerungen: true })).toBe(false);
  });
});
