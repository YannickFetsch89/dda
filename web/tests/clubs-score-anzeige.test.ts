// Club-Score-Anzeige (Auftraggeber 23.12.2026): Teilwerte in halben Schritten, immer mit einer Nachkommastelle.
import { describe, expect, it } from "vitest";
import { clubScore, halberSchritt, scoreText } from "@/lib/clubs";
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
