import { readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { ABRUF_BREITE, abdruckAbstand, abdruckAusRgb, abdruckGueltig, abdruckV2, abdruckVonGoogle, AbdruckFehler } from "@/lib/foto-abdruck";
import { extrasIntern, fotoIntern, tiefIntern } from "@/lib/foto-intern";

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

describe("abdruckVonGoogle (Admin-Bildwahl, S2)", () => {
  const bild = readFileSync(path.join(DATEN, "abdruck_v2", "13-julio-altstadt.jpg"));
  it("lädt mit 400 px und dem Schlüssel im Kopf, rechnet denselben Abdruck", async () => {
    let url = "";
    let kopf: HeadersInit | undefined;
    const laden = (async (u: string, init?: RequestInit) => {
      url = u;
      kopf = init?.headers;
      return new Response(bild, { status: 200 });
    }) as typeof fetch;
    const a = await abdruckVonGoogle("places/A/photos/B", "geheim", laden);
    expect(a.hex).toBe(erwartet.abdruecke["13-julio-altstadt.jpg"]);
    expect(url).toBe(`https://places.googleapis.com/v1/places/A/photos/B/media?maxWidthPx=${ABRUF_BREITE}`);
    expect(ABRUF_BREITE).toBe(400);
    expect(url).not.toContain("geheim");
    expect(kopf).toEqual({ "X-Goog-Api-Key": "geheim" });
  });
  it("HTTP-Fehler oder Netzfehler → AbdruckFehler", async () => {
    await expect(abdruckVonGoogle("places/A/photos/B", "k", (async () => new Response("", { status: 404 })) as typeof fetch)).rejects.toBeInstanceOf(AbdruckFehler);
    await expect(abdruckVonGoogle("places/A/photos/B", "k", (async () => { throw new Error("weg"); }) as typeof fetch)).rejects.toBeInstanceOf(AbdruckFehler);
  });
});

describe("fotoIntern / extrasIntern (N9)", () => {
  const g = { name: "places/A/photos/B", kennung: "K12345678", breite: 1, hoehe: 2, autor: "A", autor_url: null, name_datum: "2026-12-29", abdruck: { v: 2, hex: "0".repeat(64) } };
  it("entfernt abdruck und name_datum, sonst nichts", () => {
    expect(fotoIntern(g)).toEqual({ name: "places/A/photos/B", kennung: "K12345678", breite: 1, hoehe: 2, autor: "A", autor_url: null });
    expect(g.abdruck).toBeDefined();   // Original unverändert
    expect(fotoIntern(null)).toBeNull();
    expect(fotoIntern(undefined)).toBeUndefined();
  });
  it("bereinigt Titelbild, zweites Bild und weitere Bilder", () => {
    const x = extrasIntern({ google_foto: g, bild_zweit: { art: "google", google_foto: g, nachweis: "A" },
      bilder_weitere: [{ art: "google", google_foto: g }, { art: "eigen", bild_url: "/ort-bilder/x.webp" }], kueche: "x" });
    expect(JSON.stringify(x)).not.toContain("abdruck");
    expect(JSON.stringify(x)).not.toContain("name_datum");
    expect((x.bild_zweit as { nachweis: string }).nachweis).toBe("A");
    expect((x.bilder_weitere as unknown[])[1]).toEqual({ art: "eigen", bild_url: "/ort-bilder/x.webp" });
    expect(x.kueche).toBe("x");
  });
});

describe("tiefIntern (Admin-Protokoll, Cursor S2-1)", () => {
  it("bereinigt google_foto in jeder Tiefe, lässt Rest stehen", () => {
    const g = { name: "places/A/photos/B", abdruck: { v: 2, hex: "a".repeat(64) }, name_datum: "2026-12-29" };
    const x = tiefIntern({ vorher: { google_foto: g, bild_url: null }, p_bild: { art: "google", google_foto: g }, liste: [{ google_foto: g }], abdruck: "bleibt" }) as Record<string, unknown>;
    const text = JSON.stringify(x);
    expect(text).not.toContain("a".repeat(64));
    expect(text).not.toContain("name_datum");
    expect(text).toContain("places/A/photos/B");
    expect(x.abdruck).toBe("bleibt");   // nur unter google_foto
    expect(tiefIntern(null)).toBeNull();
    expect(tiefIntern("x")).toBe("x");
  });
});
