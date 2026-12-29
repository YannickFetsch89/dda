// Club-Score-Anzeige (Auftraggeber 23.12.2026): Teilwerte in halben Schritten, immer mit einer Nachkommastelle.
import { describe, expect, it } from "vitest";
import { clubScore, clubScoreGenau, clubsSortieren, halberSchritt, scoreText } from "@/lib/clubs";
import type { DddOrt } from "@/lib/typen";

const ort = (club_score: unknown) => ({ extras: { club_score } }) as unknown as DddOrt;

describe("Club-Score-Anzeige", () => {
  it("rundet auf ,0 oder ,5 wie das Python-Skript", () => {
    expect([6.1, 6.24, 6.25, 6.74, 6.75, 9.4, 0].map(halberSchritt)).toEqual([6, 6, 6.5, 6.5, 7, 9.5, 0]);
  });

  it("zeigt immer eine Nachkommastelle mit Komma", () => {
    expect(scoreText(7)).toBe("7,0");
    expect(scoreText(8.5)).toBe("8,5");
    expect(scoreText(6.1)).toBe("6,0");
    expect(scoreText(10)).toBe("10,0");
  });

  it("clubScore liefert gerundete Teilwerte, Gesamt unverändert ganzzahlig", () => {
    expect(clubScore(ort({ gesamt: 8, programm: 10, szene: 6, profil: 9, beliebtheit: 6.1 }))).toEqual({
      gesamt: 8, programm: 10, szene: 6, profil: 9, beliebtheit: 6,
    });
    expect(clubScore(ort({ gesamt: 9, beliebtheit: 9.4 }))?.beliebtheit).toBe(9.5);
    expect(clubScore(ort({ programm: 5 }))).toBeNull();
  });
});

describe("Sortierung „Empfohlen“ nach genauem Wert (23.12.2026)", () => {
  const club = (name: string, s: Record<string, number>) =>
    ({ name, google_bewertungen_anzahl: 0, extras: { club_score: s } }) as unknown as DddOrt;
  it("genauer Wert schlägt Programm, Gleichstand entscheidet das Programm", () => {
    // beide Gesamt 9: Stahlwerk genau 9,07, Schleuse genau 8,55 trotz Programm 10
    const schleuse = club("Schleuse", { gesamt: 9, programm: 10, szene: 7, profil: 9, beliebtheit: 7 });
    const stahlwerk = club("Stahlwerk", { gesamt: 9, programm: 9.5, szene: 10, profil: 8.5, beliebtheit: 8.5 });
    expect(clubScoreGenau(stahlwerk)).toBe(9.07);
    expect(clubsSortieren([schleuse, stahlwerk], "empfohlen").map((o) => o.name)).toEqual(["Stahlwerk", "Schleuse"]);
    const a = club("A", { gesamt: 4, programm: 10, szene: 0, profil: 3, beliebtheit: 0 }); // 4,25
    const b = club("B", { gesamt: 4, programm: 5, szene: 0, profil: 10, beliebtheit: 0 }); // 4,25
    expect(clubScoreGenau(a)).toBe(clubScoreGenau(b));
    expect(clubsSortieren([b, a], "empfohlen").map((o) => o.name)).toEqual(["A", "B"]);
  });
});
