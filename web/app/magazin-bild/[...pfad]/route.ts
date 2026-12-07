// Zuschnitte der Magazin-Aufmacherbilder (Plan 5.11): 16:9, 4:3, 1:1 für JSON-LD, og:image und Feed.
// Dateien aus public/fallback und public/ort-bilder/weihnachtsmaerkte; Bilder unter magazin-bilder/ kommen seit dem
// Aufmacher-Plan (Schritt 3) aus dem privaten Bucket (lib/magazin-bild-speicher.ts, nur eingetragene Varianten).
// Jede andere Anfrage → 404. Liegt außerhalb des Proxy-matchers; der Route-Handler setzt den Status selbst (kein Soft-404).
import { readFile } from "node:fs/promises";
import { cacheLife } from "next/cache";
import type { NextRequest } from "next/server";
import sharp from "sharp";
import { imErlaubtenOrdner } from "@/lib/magazin-bild-pfad";
import { BildLesefehler, bucketBildBase64 } from "@/lib/magazin-bild-speicher";
import { ZUSCHNITT_MASSE, zuschnittPruefen, type Zuschnitt } from "@/lib/magazin-bilder";

/** Zuschnitt rechnen (gecacht: Quelle und Format sind der Schlüssel; neue Bilder bekommen neue Pfade). */
async function zuschnittRechnen(quelle: string, ausBucket: boolean, z: Zuschnitt): Promise<string | null> {
  "use cache";
  cacheLife({ stale: 86_400, revalidate: 7 * 86_400, expire: 30 * 86_400 });
  let roh: Buffer;
  if (ausBucket) {
    // Lesefehler fliegen weiter (nicht cachen), „nicht eingetragen“ → null
    const b64 = await bucketBildBase64(quelle);
    if (!b64) return null;
    roh = Buffer.from(b64, "base64");
  } else {
    try {
      roh = await readFile(quelle);
    } catch {
      return null;
    }
  }
  try {
    const { breite, hoehe } = ZUSCHNITT_MASSE[z];
    const daten = await sharp(roh).resize(breite, hoehe, { fit: "cover", position: "centre" }).webp({ quality: 82 }).toBuffer();
    return daten.toString("base64");
  } catch {
    return null;
  }
}

const antwort = (status: 404 | 503) =>
  new Response(status === 404 ? "Nicht gefunden" : "Vorübergehend nicht verfügbar", {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

export async function GET(_req: NextRequest, ctx: { params: Promise<{ pfad: string[] }> }) {
  const { pfad } = await ctx.params;
  const geprueft = zuschnittPruefen(pfad);
  if (!geprueft) return antwort(404);
  const ausBucket = geprueft.relativ.startsWith("magazin-bilder/");
  const quelle = ausBucket ? `/${geprueft.relativ}` : imErlaubtenOrdner(geprueft.relativ);
  if (!quelle) return antwort(404);
  let bild: string | null;
  try {
    bild = await zuschnittRechnen(quelle, ausBucket, geprueft.zuschnitt);
  } catch (e) {
    if (e instanceof BildLesefehler) {
      console.error(`[magazin-bild] ${e.message}`);
      return antwort(503);
    }
    throw e;
  }
  if (!bild) return antwort(404);
  return new Response(Buffer.from(bild, "base64"), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
