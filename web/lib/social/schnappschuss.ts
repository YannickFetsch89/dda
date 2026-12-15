// Social-Posts: Schnappschuss – alle Folien rendern und in den Bucket „social“ hochladen
// (Plan docs/plan-social-2026-11-25.md, E5, E10: alles oder nichts; Cursor-Prüfungen 3 und 6).
// Bilder werden dafür NEU geholt und geprüft (Sperrliste, bild_hosts, Weiterleitungen, Größe) – gepostet wird nur,
// was jetzt noch zulässig ist. Folien nacheinander (Speicher, Ausfall 23.11.).
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { bildHolenGeprueft } from "../bild-proxy";
import type { BildHosts } from "./bildpruefung";
import { bildEinordnen, grossGenug, zielErlaubt } from "./bildquellen";
import { bildBedarf, bildZuschneiden, folieRendern, type Folie, type FolienFormat } from "./folien";

export const BUCKET = "social";

export type SchnappschussErgebnis = { ok: true; bilder: string[]; pfade: string[] } | { ok: false; grund: string; folie?: number };

/** Bytes eines Folienbildes neu holen und prüfen; null = nicht mehr zulässig oder nicht abrufbar */
export async function folienBildBytes(original: string, hosts: BildHosts): Promise<Uint8Array | null> {
  const e = bildEinordnen(original, hosts.gesperrt);
  if (!e.zulaessig) return null;
  if (e.art === "eigen") {
    try {
      return new Uint8Array(await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), "public", ...e.pfad.split("/").filter(Boolean))));
    } catch {
      return null;
    }
  }
  const g = await bildHolenGeprueft(original, zielErlaubt(hosts.gesperrt));
  if (!g.bild || !grossGenug(g.breite, g.hoehe)) return null;
  return g.bild.bytes;
}

export function formatFuer(typ: string): FolienFormat {
  return typ === "story" || typ === "reel" ? "story" : "feed";
}

/** Pfade einer Version löschen (Fehlerfall, verworfene Versionen) */
export async function pfadeLoeschen(db: SupabaseClient, pfade: string[]): Promise<void> {
  if (!pfade.length) return;
  const { error } = await db.storage.from(BUCKET).remove(pfade);
  if (error) console.warn(`Social-Schnappschuss nicht gelöscht: ${error.message}`);
}

/** Öffentliche URLs (aus social_posts.bilder/video_url) in Bucket-Pfade zurückrechnen */
export function pfadeAusUrls(urls: (string | null | undefined)[]): string[] {
  const marke = `/storage/v1/object/public/${BUCKET}/`;
  return urls
    .map((u) => (u && u.includes(marke) ? decodeURIComponent(u.slice(u.indexOf(marke) + marke.length).split("?")[0]) : null))
    .filter((p): p is string => !!p && !p.includes(".."));
}

/**
 * Rendert alle Folien und lädt sie unter social/<id>/<version>/<n>.jpg hoch. Scheitert eine Folie, werden alle schon
 * hochgeladenen Dateien dieser Version gelöscht (alles oder nichts). `db` = Dienst-Client (Bucket schreibt nur service_role).
 */
/** Marke für eine im Schnappschuss ausgelassene Story-Folie (wie die übersprungenen Folien im Takt) */
export const AUSGELASSEN = "-";

export async function schnappschussErstellen(
  db: SupabaseClient,
  postId: string,
  folien: Folie[],
  format: FolienFormat,
  version: number,
  hosts: BildHosts,
  /** Story im Takt: Folien, die die Vorab-Prüfung auslässt, bekommen kein Bild, sondern die Marke „-“ (Cursor-Prüfung 8/3) */
  auslassen: ReadonlySet<number> = new Set(),
  /** Serie des Posts (Farbwelt, Plan Stufe 2a F32) */
  serie: string | null = null,
): Promise<SchnappschussErgebnis> {
  const pfade: string[] = [];
  const bilder: string[] = [];
  try {
    for (let n = 0; n < folien.length; n++) {
      const f = folien[n];
      if (auslassen.has(n)) {
        bilder.push(AUSGELASSEN);
        continue;
      }
      // Jedes Bild der Folie einzeln holen, prüfen und zuschneiden (Plan Stufe 2a F10: nacheinander, nicht verschachtelt)
      const zugeschnitten: Record<string, string> = {};
      for (const bedarf of bildBedarf(f, format)) {
        const bytes = await folienBildBytes(bedarf.original, hosts);
        if (!bytes) {
          await pfadeLoeschen(db, pfade);
          return { ok: false, grund: "bild_nicht_mehr_zulaessig", folie: n };
        }
        zugeschnitten[bedarf.schluessel] = await bildZuschneiden(bytes, bedarf.b, bedarf.h, bedarf.ausschnitt);
      }
      const jpeg = await folieRendern(f, format, zugeschnitten, { serie });
      const pfad = `${postId}/${version}/${String(n + 1).padStart(2, "0")}.jpg`;
      const { error } = await db.storage.from(BUCKET).upload(pfad, jpeg, { contentType: "image/jpeg", upsert: false, cacheControl: "31536000" });
      if (error) {
        await pfadeLoeschen(db, pfade);
        return { ok: false, grund: `upload: ${error.message}`, folie: n };
      }
      pfade.push(pfad);
      bilder.push(db.storage.from(BUCKET).getPublicUrl(pfad).data.publicUrl);
    }
    return { ok: true, bilder, pfade };
  } catch (e) {
    await pfadeLoeschen(db, pfade);
    return { ok: false, grund: e instanceof Error ? e.message : String(e) };
  }
}
