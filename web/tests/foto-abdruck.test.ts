import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { abdruckAbstand, abdruckAusRgb, abdruckGueltig, abdruckV2, AbdruckFehler } from "@/lib/foto-abdruck";

// Tor-Test (Plan Fingerabdruck, S1): TypeScript gegen die von Python erzeugten Abdrücke derselben Testbilder.
const DATEN = path.resolve(__dirname, "../../tests/daten");
const erwartet = JSON.parse(readFileSync(path.join(DATEN, "abdruck_v2.json"), "utf-8")) as { v: number; abdruecke: Record<string, string> };

describe("Abdruck v2 – Tor-Test gegen Python", () => {
  const namen = Object.keys(erwartet.abdruecke);
  it("hat mindestens 20 Testbilder", () => expect(namen.length).toBeGreaterThanOrEqual(20));
  it.each(namen)("%s: höchstens 2 Bit Abweichung", async (name) => {
    const ist = await abdruckV2(readFileSync(path.join(DATEN, "abdruck_v2", name)));
    const d = abdruckAbstand(ist, { v: 2, hex: erwartet.abdruecke[name] });
    expect(d).toBeLessThanOrEqual(2);
  });
});

describe("Abdruck v2 – Verfahren", () => {
  it("packt Bit i als höchstes Bit des Hex-Zeichens", () => {
    // 17×16, nur Spalte 0 hell: in jeder Zeile ist nur Bit c = 0 gesetzt → je Zeile „8000“
    const w = 17, h = 16, roh = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) roh.fill(255, y * w * 3, y * w * 3 + 3);
    expect(abdruckAusRgb(roh, w, h).hex).toBe("8000".repeat(16));
  });
  it("Gleichstand ergibt 0", () => {
    expect(abdruckAusRgb(new Uint8Array(17 * 16 * 3).fill(77), 17, 16).hex).toBe("0".repeat(64));
  });
  it("zu kleines Bild hat keinen Abdruck", async () => {
    const klein = await sharp({ create: { width: 16, height: 16, channels: 3, background: "#888" } }).png().toBuffer();
    await expect(abdruckV2(klein)).rejects.toBeInstanceOf(AbdruckFehler);
  });
  it("kaputtes Bild hat keinen Abdruck", async () => {
    await expect(abdruckV2(Buffer.from("kein bild"))).rejects.toBeInstanceOf(AbdruckFehler);
  });
  it("prüft Gültigkeit", () => {
    expect(abdruckGueltig({ v: 2, hex: "0".repeat(64) })).toBe(true);
    expect(abdruckGueltig({ v: 1, hex: "0".repeat(64) })).toBe(false);
    expect(abdruckGueltig({ v: 2, hex: "G".repeat(64) })).toBe(false);
    expect(abdruckGueltig({ v: 2, hex: "0".repeat(63) })).toBe(false);
  });
  it("zählt verschiedene Bits", () => {
    expect(abdruckAbstand({ v: 2, hex: "f" + "0".repeat(63) }, { v: 2, hex: "1" + "0".repeat(63) })).toBe(3);
  });
});
