// Magazin-Aufmacher aus dem privaten Supabase-Bucket „magazin-bilder“ (Plan docs/plan-magazin-aufmacher-2026-12-02.md,
// Abschnitt 4.6 und Schritt 3). Der Browser bekommt nie einen Supabase-Link: Die Website liest mit dem Service-Schlüssel
// und liefert unter /magazin-bilder/<beitrag-id>/<variante>.webp (und den Zuschnitten /magazin-bild/…) aus.
// Ausgeliefert wird nur, was in magazin_beitraege.aufmacher als Variante eingetragen ist (sonst 404).
// Jede Variante hat eine eigene, unveränderliche Adresse – geänderte Schrift = neue Variante (Admin, Schritt 4).
import "server-only";
import { cacheLife } from "next/cache";
import { aufmacherMitSchrift } from "./magazin-aufmacher-schrift";
import { dienstClient } from "./supabase-server";

export const BUCKET = "magazin-bilder";

/** Pfad eines Bucket-Bildes: /magazin-bilder/<uuid>/<variante>.webp */
const BUCKET_PFAD = /^\/magazin-bilder\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([a-z0-9-]+\.webp)$/;

export function bucketPfadTeilen(pfad: string): { beitragId: string; datei: string } | null {
  const m = BUCKET_PFAD.exec(pfad);
  return m ? { beitragId: m[1], datei: m[2] } : null;
}

export interface AufmacherVariante {
  id: string;
  art: "ki" | "foto";
  pfad: string;
  /** Andere Datei im Bucket (z. B. „Schrift selbst setzen“ auf ein vorhandenes Motiv) – sonst die Datei aus pfad */
  datei?: string;
  text_im_bild?: boolean;
  /** Zwischenbild im Text ({{bild:…}}): nie Bild-/Unterzeile aufsetzen (11.12.2026) */
  im_text?: boolean;
  /** Eigene Schrift dieser Variante (sonst die des Aufmachers) – nur ohne Schrift im Bild */
  bildzeile?: string;
  unterzeile?: string;
}

interface Aufmacher {
  bildzeile?: string;
  unterzeile?: string;
  varianten?: AufmacherVariante[];
}

/** Fehler beim Lesen (Netz, Speicher) – wird NICHT gecacht, die Route antwortet 503. */
export class BildLesefehler extends Error {}

/**
 * Bild als Base64 (gecacht: Pfad = Schlüssel, Adressen sind unveränderlich). null = nicht eingetragen → 404.
 * Motiv ohne Schrift bekommt hier Bild- und Unterzeile (Sicherheitsnetz).
 */
export async function bucketBildBase64(pfad: string): Promise<string | null> {
  "use cache";
  cacheLife({ stale: 86_400, revalidate: 30 * 86_400, expire: 365 * 86_400 });
  const teile = bucketPfadTeilen(pfad);
  if (!teile) return null;
  const db = dienstClient();
  if (!db) throw new BildLesefehler("SUPABASE_SERVICE_KEY fehlt");
  const { data, error } = await db.from("magazin_beitraege").select("aufmacher").eq("id", teile.beitragId).maybeSingle();
  if (error) throw new BildLesefehler(`Beitrag lesen: ${error.message}`);
  const aufmacher = (data?.aufmacher ?? null) as Aufmacher | null;
  const v = aufmacher?.varianten?.find((x) => x?.pfad === pfad);
  if (!v) return null;
  // „datei“ (geteiltes Motiv) nur aus demselben Beitrag – wie die SQL-Funktion admin_magazin_aufmacher_variante
  const eigene = (d: string) => d.startsWith(`${teile.beitragId}/`) && /^[a-z0-9-]+\.webp$/.test(d.slice(teile.beitragId.length + 1));
  if (v.datei && !eigene(v.datei)) return null;
  const datei = v.datei ?? `${teile.beitragId}/${teile.datei}`;
  const { data: blob, error: fehler } = await db.storage.from(BUCKET).download(datei);
  if (fehler || !blob) {
    // Auch „Object not found“ wirft (nicht gecacht): Die Variante ist eingetragen, die Datei kann gleich noch kommen
    // (Upload läuft) – ein gecachtes null würde das Bild bis zu einen Tag auf 404 setzen (Cursor-Prüfung 07.12.2026)
    throw new BildLesefehler(`Bucket lesen ${datei}: ${fehler?.message ?? "leer"}`);
  }
  let bild: Buffer = Buffer.from(await blob.arrayBuffer());
  const bildzeile = (v.bildzeile ?? aufmacher?.bildzeile ?? "").trim();
  const unterzeile = (v.unterzeile ?? aufmacher?.unterzeile ?? "").trim();
  if (v.art === "ki" && v.text_im_bild === false && !v.im_text && bildzeile) {
    bild = await aufmacherMitSchrift(bild, bildzeile, unterzeile);
  }
  return bild.toString("base64");
}
