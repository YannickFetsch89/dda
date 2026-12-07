// Magazin-Aufmacher aus dem privaten Bucket (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Schritt 3):
// /magazin-bilder/<beitrag-id>/<variante>.webp – dieselbe Adresse, die in hero_bild steht (<img>, Sitemap).
// Nur in magazin_beitraege.aufmacher eingetragene Varianten (sonst 404); Adressen sind unveränderlich.
import type { NextRequest } from "next/server";
import { BildLesefehler, bucketBildBase64 } from "@/lib/magazin-bild-speicher";

const antwort = (status: 404 | 503) =>
  new Response(status === 404 ? "Nicht gefunden" : "Vorübergehend nicht verfügbar", {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string; datei: string }> }) {
  const { id, datei } = await ctx.params;
  let bild: string | null;
  try {
    bild = await bucketBildBase64(`/magazin-bilder/${id}/${datei}`);
  } catch (e) {
    if (e instanceof BildLesefehler) {
      console.error(`[magazin-bilder] ${e.message}`);
      return antwort(503);
    }
    throw e;
  }
  if (!bild) return antwort(404);
  return new Response(Buffer.from(bild, "base64"), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
