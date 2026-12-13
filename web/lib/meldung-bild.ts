// Bilder der Event-Meldungen (privater Bucket „event-meldungen“): Typ an den ersten Bytes erkennen und mit sharp neu
// kodieren (entfernt EXIF/GPS, zerstört Polyglot-Dateien). Genutzt vom Formular „Event melden“ (app/api/event-melden)
// und vom Admin-Bereich, wenn dort ein eigenes Bild hochgeladen oder das eingereichte ersetzt wird (app/api/admin/meldungen).

/** Grenze des Buckets event-meldungen (database/meldungen_newsletter_2026-11-05.sql) */
export const MELDUNG_BILD_MAX_BYTES = 2 * 1024 * 1024;
const MAX_KANTE = 1600;

/** Dateityp an den ersten Bytes erkennen (nicht der Angabe des Browsers vertrauen). */
export function bildTyp(b: Uint8Array): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

/**
 * Bild aus dem Admin-Upload (Base64 im JSON, mit oder ohne „data:“-Vorspann) lesen und prüfen: höchstens
 * MELDUNG_BILD_MAX_BYTES, JPEG/PNG/WebP an den ersten Bytes erkannt.
 */
export function bildAusBase64(roh: unknown): { ok: true; bytes: Uint8Array } | { ok: false; fehler: string } {
  if (typeof roh !== "string" || !roh) return { ok: false, fehler: "Kein Bild." };
  const bytes = new Uint8Array(Buffer.from(roh.replace(/^data:image\/[a-z]+;base64,/, ""), "base64"));
  if (!bytes.length) return { ok: false, fehler: "Kein Bild." };
  if (bytes.length > MELDUNG_BILD_MAX_BYTES) return { ok: false, fehler: "Bild zu groß (höchstens 2 MB nach dem Verkleinern)." };
  if (!bildTyp(bytes)) return { ok: false, fehler: "Bitte ein JPG-, PNG- oder WebP-Bild." };
  return { ok: true, bytes };
}

/**
 * Bild neu kodieren: Ausrichtung übernehmen, auf max. 1600 px verkleinern, als JPEG ohne Metadaten
 * speichern. Gibt null zurück, wenn sharp fehlt oder das Bild kaputt ist.
 */
export async function bildNeuKodieren(bytes: Uint8Array, kontext = "Event-Meldung"): Promise<Buffer | null> {
  try {
    const { default: sharp } = await import("sharp");
    return await sharp(bytes, { limitInputPixels: 50_000_000, failOn: "error" })
      .rotate()
      .resize({ width: MAX_KANTE, height: MAX_KANTE, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
  } catch (err) {
    console.error(`${kontext}: Bild nicht verarbeitbar: ${err instanceof Error ? err.message : err}`);
    return null;
  }
}
