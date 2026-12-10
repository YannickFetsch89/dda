// Eigenes Bild an Event-Meldungen im Admin-Bereich (lib/meldung-bild.ts): Prüfung des Base64-Uploads und Neukodierung
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { bildAusBase64, bildNeuKodieren, bildTyp, MELDUNG_BILD_MAX_BYTES } from "@/lib/meldung-bild";

async function testbild(format: "jpeg" | "png" | "webp", breite = 40, hoehe = 30): Promise<Buffer> {
  return sharp({ create: { width: breite, height: hoehe, channels: 3, background: "#3366cc" } })[format]().toBuffer();
}

describe("bildTyp", () => {
  it("erkennt JPEG, PNG und WebP an den ersten Bytes", async () => {
    expect(bildTyp(await testbild("jpeg"))).toBe("image/jpeg");
    expect(bildTyp(await testbild("png"))).toBe("image/png");
    expect(bildTyp(await testbild("webp"))).toBe("image/webp");
    expect(bildTyp(new TextEncoder().encode("<svg></svg>"))).toBeNull();
  });
});

describe("bildAusBase64", () => {
  it("nimmt Daten-URL und reines Base64", async () => {
    const b64 = (await testbild("jpeg")).toString("base64");
    expect(bildAusBase64(`data:image/jpeg;base64,${b64}`).ok).toBe(true);
    expect(bildAusBase64(b64).ok).toBe(true);
  });
  it("lehnt Leeres, Fremdformate und zu Großes ab", () => {
    expect(bildAusBase64(undefined).ok).toBe(false);
    expect(bildAusBase64("").ok).toBe(false);
    expect(bildAusBase64(Buffer.from("<svg onload=alert(1)>").toString("base64")).ok).toBe(false);
    const gross = Buffer.alloc(MELDUNG_BILD_MAX_BYTES + 1);
    gross.set([0xff, 0xd8, 0xff]);
    expect(bildAusBase64(gross.toString("base64"))).toEqual({ ok: false, fehler: expect.stringContaining("zu groß") });
  });
});

describe("bildNeuKodieren", () => {
  it("macht aus PNG ein JPEG und verkleinert auf 1600 px", async () => {
    const jpeg = await bildNeuKodieren(await testbild("png", 2400, 1200));
    expect(jpeg).not.toBeNull();
    const meta = await sharp(jpeg!).metadata();
    expect(meta.format).toBe("jpeg");
    expect(meta.width).toBe(1600);
    expect(meta.height).toBe(800);
  });
  it("gibt bei kaputten Daten null zurück", async () => {
    expect(await bildNeuKodieren(new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0x01]), "Test")).toBeNull();
  });
});
