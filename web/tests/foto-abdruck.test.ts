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
  // Gemessen 0 Bit (29.12.2026). Plan erlaubt höchstens 2 Bit bei einem Dekoderwechsel – dann hier bewusst lockern.
  it.each(namen)("%s: gleicher Abdruck wie Python", async (name) => {
    const ist = await abdruckV2(readFileSync(path.join(DATEN, "abdruck_v2", name)));
    expect(ist.hex).toBe(erwartet.abdruecke[name]);
  });
  it("Profil-Testbild wäre mit angewendetem Profil anders (Test ist scharf)", async () => {
    const bild = readFileSync(path.join(DATEN, "abdruck_v2", "23-icc.jpg"));
    const mitProfil = await sharp(bild).raw().toBuffer();
    const ohneProfil = await sharp(bild, { ignoreIcc: true }).raw().toBuffer();
    expect(Buffer.compare(mitProfil, ohneProfil)).not.toBe(0);
  });
  it("EXIF-Testbild wäre gedreht anders (Test ist scharf)", async () => {
    const bild = readFileSync(path.join(DATEN, "abdruck_v2", "24-exif6.jpg"));
    const gedreht = await sharp(bild).rotate().raw().toBuffer({ resolveWithObject: true });
    const roh = await sharp(bild).raw().toBuffer({ resolveWithObject: true });
    expect([gedreht.info.width, gedreht.info.height]).toEqual([roh.info.height, roh.info.width]);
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
  it("17×15 ist zu klein, 17×16 nicht", async () => {
    const neu = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: "#888" } }).png().toBuffer();
    await expect(abdruckV2(await neu(17, 15))).rejects.toThrow("zu klein");
    await expect(abdruckV2(await neu(17, 16))).resolves.toEqual({ v: 2, hex: "0".repeat(64) });
  });
  it("Hochformat wird gestreckt", async () => {
    const hoch = await sharp({ create: { width: 17, height: 400, channels: 3, background: "#123456" } }).png().toBuffer();
    expect(abdruckGueltig(await abdruckV2(hoch))).toBe(true);
  });
  it("leere Bytes haben keinen Abdruck", async () => {
    await expect(abdruckV2(Buffer.alloc(0))).rejects.toBeInstanceOf(AbdruckFehler);
  });
  it("CMYK und 16 Bit werden abgelehnt", async () => {
    const basis = sharp({ create: { width: 40, height: 30, channels: 3, background: "#804020" } });
    const cmyk = await basis.clone().toColourspace("cmyk").jpeg().toBuffer();
    const tief = await basis.clone().toColourspace("rgb16").png().toBuffer();
    await expect(abdruckV2(cmyk)).rejects.toThrow("nicht unterstützt");
    await expect(abdruckV2(tief)).rejects.toThrow("nicht unterstützt");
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
