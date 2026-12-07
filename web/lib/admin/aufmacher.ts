// Admin-Bereich – Aufmacher-Kasten (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Abschnitt 5, Schritt 4):
// reine Prüf- und Bau-Hilfen für die Route /api/admin/magazin/[id]/aufmacher (getestet ohne Netz).
import "server-only";
import sharp from "sharp";

export const VARIANTE_ID = /^(ki|foto)-[0-9]{14}-[0-9a-f]{4}$/;
export const BILDZEILE_MAX = 32;
export const UNTERZEILE_MAX = 40;
export const HINWEIS_MAX = 200;
export const UPLOAD_MIN_BREITE = 1200;
export const UPLOAD_MIN_QUER = 1.3;
/** Upload als Base64 im JSON (der Browser verkleinert vorher auf 1920 px WebP) */
export const UPLOAD_MAX_BYTES = 3 * 1024 * 1024;
/** Pixelgrenze für sharp (Dekomprimierungsbombe): der Browser liefert höchstens 1920 × ~1480 */
export const UPLOAD_MAX_PIXEL = 4_000_000;
/** Je Bildaufruf inkl. Schriftprüfung (Probe 07.12.2026: 0,08 $ + ~0,02 $) – nur für die Anzeige */
export const PREIS_JE_BILD_USD = 0.1;
export const DECKEL_BILD_USD = 10;

export interface Variante {
  id: string;
  art: "ki" | "foto";
  pfad: string;
  datei?: string;
  alt?: string;
  nachweis?: string;
  stil?: string;
  text_im_bild?: boolean;
  bildzeile?: string;
  unterzeile?: string;
  fotorealistisch?: boolean;
}

/** Neue Varianten-ID wie im Job (pipeline/magazin_bild.py _variante_id): art-JJJJMMTTHHMMSS-xxxx */
export function varianteId(art: "ki" | "foto", jetzt = new Date(), zufall = Math.random): string {
  const z = jetzt.toISOString().replace(/[-:T]/g, "").slice(0, 14);
  const hex = Math.floor(zufall() * 0x10000).toString(16).padStart(4, "0");
  return `${art}-${z}-${hex}`;
}

/** Schrift für „Schrift selbst setzen“ / „Neues Bild“: Länge und Zeichen wie Briefing.pruefen() im Job. */
export function schriftPruefen(bildzeile: unknown, unterzeile: unknown, pflicht: boolean): { ok: true; bildzeile: string; unterzeile: string } | { ok: false; fehler: string } {
  const b = typeof bildzeile === "string" ? bildzeile.trim() : "";
  const u = typeof unterzeile === "string" ? unterzeile.trim() : "";
  if (pflicht && (!b || !u)) return { ok: false, fehler: "Bildzeile und Unterzeile ausfüllen." };
  if (b.length > BILDZEILE_MAX) return { ok: false, fehler: `Bildzeile höchstens ${BILDZEILE_MAX} Zeichen.` };
  if (u.length > UNTERZEILE_MAX) return { ok: false, fehler: `Unterzeile höchstens ${UNTERZEILE_MAX} Zeichen.` };
  if (/["\n\r{}<>]/.test(b + u)) return { ok: false, fehler: "Bitte keine Anführungszeichen oder spitzen Klammern." };
  return { ok: true, bildzeile: b, unterzeile: u };
}

/** Variante aus dem gespeicherten aufmacher (nur echte Einträge mit gültiger ID). */
export function varianteFinden(aufmacher: unknown, id: unknown): Variante | null {
  if (typeof id !== "string" || !VARIANTE_ID.test(id)) return null;
  const liste = (aufmacher as { varianten?: unknown } | null)?.varianten;
  if (!Array.isArray(liste)) return null;
  return (liste.find((v) => (v as Variante)?.id === id) as Variante | undefined) ?? null;
}

/** Bucket-Datei einer Variante (eigene Datei oder die geteilte Motiv-Datei). */
export function varianteDatei(beitragId: string, v: Variante): string {
  return v.datei ?? `${beitragId}/${v.id}.webp`;
}

/** „Schrift selbst setzen“: neue Variante auf dem Motiv einer Variante OHNE Schrift im Bild (kostenlos, neue Adresse). */
export function schriftVariante(beitragId: string, quelle: Variante, bildzeile: string, unterzeile: string, id = varianteId("ki")) {
  if (quelle.art !== "ki" || quelle.text_im_bild !== false) return null;
  return {
    id,
    art: "ki" as const,
    pfad: `/magazin-bilder/${beitragId}/${id}.webp`,
    datei: varianteDatei(beitragId, quelle),
    alt: quelle.alt ?? "",
    stil: quelle.stil ?? "",
    text_im_bild: false,
    bildzeile,
    unterzeile,
    fotorealistisch: false,
  };
}

/** Upload prüfen und als WebP (höchstens 1920 px breit) aufbereiten. */
export async function uploadAufbereiten(base64: unknown): Promise<{ ok: true; webp: Buffer } | { ok: false; fehler: string }> {
  if (typeof base64 !== "string" || !base64) return { ok: false, fehler: "Kein Bild." };
  const roh = Buffer.from(base64.replace(/^data:image\/[a-z]+;base64,/, ""), "base64");
  if (!roh.length || roh.length > UPLOAD_MAX_BYTES) return { ok: false, fehler: "Bild zu groß (höchstens 3 MB nach dem Verkleinern)." };
  try {
    const meta = await sharp(roh, { limitInputPixels: UPLOAD_MAX_PIXEL }).metadata();
    if (!meta.width || !meta.height || !["jpeg", "png", "webp"].includes(meta.format ?? "")) return { ok: false, fehler: "Nur JPEG, PNG oder WebP." };
    if (meta.width < UPLOAD_MIN_BREITE) return { ok: false, fehler: `Mindestens ${UPLOAD_MIN_BREITE} px breit.` };
    if (meta.width / meta.height < UPLOAD_MIN_QUER) return { ok: false, fehler: "Bitte ein Querformat (mindestens etwa 4:3)." };
    const webp = await sharp(roh, { limitInputPixels: UPLOAD_MAX_PIXEL }).rotate().resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
    return { ok: true, webp };
  } catch {
    return { ok: false, fehler: "Bild lässt sich nicht lesen." };
  }
}

/** Eingaben für den Job „Neues Bild erzeugen“ (workflow_dispatch magazin.yml, Freitext über Umgebungsvariablen). */
export function jobEingaben(beitragId: string, e: { varianten?: unknown; hinweis?: unknown; bildzeile?: string; unterzeile?: string; ohneSchrift?: boolean }) {
  const n = Math.max(1, Math.min(4, Math.trunc(Number(e.varianten) || 1)));
  const hinweis = typeof e.hinweis === "string" ? e.hinweis.trim().slice(0, HINWEIS_MAX) : "";
  return {
    aufgabe: e.ohneSchrift ? "aufmacher-ohne-schrift" : "aufmacher",
    beitrag_id: beitragId,
    varianten: String(n),
    hinweis,
    bildzeile: e.bildzeile ?? "",
    unterzeile: e.unterzeile ?? "",
    ki_erzwingen: "true",
    waehlen: "false",
    dry_run: "false",
  };
}
