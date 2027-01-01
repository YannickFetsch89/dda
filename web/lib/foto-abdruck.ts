import sharp, { type OutputInfo } from "sharp";

/**
 * Fingerabdruck („Abdruck“) eines Google-Fotos, Verfahren v2 – dieselbe Rechnung wie scraper/orte/foto_abdruck.py
 * (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, Abschnitt 4). sharp dient nur zum Dekodieren: ohne
 * EXIF-Drehung, ohne Farbprofil, ohne eigene Skalierung. Tor-Test: web/tests/foto-abdruck.test.ts gegen
 * tests/daten/abdruck_v2.json (von Python erzeugt).
 */

export type Abdruck = { v: 2; hex: string };

const SPALTEN = 17;
const ZEILEN = 16;
const HEX = /^[0-9a-f]{64}$/;

export class AbdruckFehler extends Error {}

function zellgrenzen(laenge: number, teile: number): number[] {
  return Array.from({ length: teile + 1 }, (_, i) => Math.floor((i * laenge) / teile));
}

/** Abdruck aus RGB-Rohpixeln (3 Byte je Pixel, zeilenweise). */
export function abdruckAusRgb(roh: Uint8Array, w: number, h: number): Abdruck {
  if (w < SPALTEN || h < ZEILEN) throw new AbdruckFehler("Bild zu klein");
  const xs = zellgrenzen(w, SPALTEN);
  const ys = zellgrenzen(h, ZEILEN);
  const spalteVon = new Int32Array(w);
  for (let c = 0; c < SPALTEN; c++) for (let x = xs[c]; x < xs[c + 1]; x++) spalteVon[x] = c;
  const bits: number[] = [];
  for (let r = 0; r < ZEILEN; r++) {
    // Ganzzahlige Summen (Tausendstel-Gewichte 299/587/114) bleiben weit unter 2^53 → exakt wie in Python
    const summen = new Array<number>(SPALTEN).fill(0);
    for (let y = ys[r]; y < ys[r + 1]; y++) {
      const basis = y * w * 3;
      for (let x = 0; x < w; x++) {
        const p = basis + x * 3;
        summen[spalteVon[x]] += 299 * roh[p] + 587 * roh[p + 1] + 114 * roh[p + 2];
      }
    }
    const hoehe = ys[r + 1] - ys[r];
    const mittel = summen.map((s, c) => s / ((xs[c + 1] - xs[c]) * hoehe));
    for (let c = 0; c < SPALTEN - 1; c++) bits.push(mittel[c] > mittel[c + 1] ? 1 : 0);
  }
  let hex = "";
  for (let i = 0; i < bits.length; i += 4) hex += (bits[i] * 8 + bits[i + 1] * 4 + bits[i + 2] * 2 + bits[i + 3]).toString(16);
  return { v: 2, hex };
}

/** Abdruck eines Bildes (JPEG/PNG/WebP …); AbdruckFehler, wenn das nicht geht. */
export async function abdruckV2(bild: Uint8Array | Buffer): Promise<Abdruck> {
  if (!bild || bild.length === 0) throw new AbdruckFehler("kein Bild");
  let data: Buffer;
  let info: OutputInfo;
  const optionen = { ignoreIcc: true, autoOrient: false, limitInputPixels: 50_000_000 } as const;
  try {
    // CMYK und 16 Bit wandeln Pillow und sharp verschieden → in beiden Sprachen ablehnen (Cursor S1-3, S1-4)
    const meta = await sharp(bild, optionen).metadata();
    if (meta.space === "cmyk" || (meta.depth && meta.depth !== "uchar" && meta.depth !== "char")) {
      throw new AbdruckFehler(`Bild nicht lesbar: Farbmodell ${meta.space}/${meta.depth} nicht unterstützt`);
    }
    ({ data, info } = await sharp(bild, optionen).raw().toBuffer({ resolveWithObject: true }));
  } catch (e) {
    if (e instanceof AbdruckFehler) throw e;
    throw new AbdruckFehler(`Bild nicht lesbar: ${(e as Error).name}`);
  }
  const { width: w, height: h, channels: k } = info;
  // Auf 3 Kanäle bringen wie Pillow convert("RGB"): Grau verdreifachen, Alpha verwerfen (nicht verrechnen)
  let rgb: Uint8Array;
  if (k === 3) rgb = data;
  else if (k === 4 || k === 1 || k === 2) {
    rgb = new Uint8Array(w * h * 3);
    for (let i = 0, j = 0; i < w * h; i++, j += k) {
      const grau = k <= 2;
      rgb[i * 3] = data[j];
      rgb[i * 3 + 1] = grau ? data[j] : data[j + 1];
      rgb[i * 3 + 2] = grau ? data[j] : data[j + 2];
    }
  } else throw new AbdruckFehler(`Bild nicht lesbar: ${k} Kanäle`);
  return abdruckAusRgb(rgb, w, h);
}

export function abdruckGueltig(a: unknown): a is Abdruck {
  return !!a && typeof a === "object" && (a as Abdruck).v === 2 && typeof (a as Abdruck).hex === "string" && HEX.test((a as Abdruck).hex);
}

/** Anzahl verschiedener Bits zweier gültiger v2-Abdrücke. */
export function abdruckAbstand(a: Abdruck, b: Abdruck): number {
  if (!abdruckGueltig(a) || !abdruckGueltig(b)) throw new Error("ungültiger Abdruck");
  let n = 0;
  for (let i = 0; i < 64; i++) {
    let x = parseInt(a.hex[i], 16) ^ parseInt(b.hex[i], 16);
    while (x) { n += x & 1; x >>= 1; }
  }
  return n;
}

/** /media-Breite für den Abdruck – überall gleich (Plan Abschnitt 4), auch wenn der Admin größer anzeigt */
export const ABRUF_BREITE = 400;

/**
 * Google-Foto mit 400 px laden und den Abdruck rechnen (Admin-Bildwahl, Plan S2). Der Schlüssel bleibt auf dem Server;
 * dem Abdruck eines Browsers wird nie vertraut. AbdruckFehler, wenn das Foto nicht lädt.
 */
export async function abdruckVonGoogle(name: string, key: string, laden: typeof fetch = fetch): Promise<Abdruck> {
  let r: Response;
  try {
    r = await laden(`https://places.googleapis.com/v1/${name}/media?maxWidthPx=${ABRUF_BREITE}`, {
      headers: { "X-Goog-Api-Key": key },
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new AbdruckFehler("Foto lädt nicht");
  }
  if (!r.ok) throw new AbdruckFehler("Foto lädt nicht");
  return abdruckV2(Buffer.from(await r.arrayBuffer()));
}
