// Social-Posts: Bildprüfung mit Netz und Platte (Plan docs/plan-social-2026-11-25.md, 5.1, S5, S8).
// Rechte (bildquellen.ts) → Maße (Original-Bytes, ≥ 800 × 800) → Zwischenspeicher social_bildpruefung (7 Tage).
// Die Rechteprüfung läuft immer gegen den aktuellen Stand; gespeichert werden nur Maße und Abrufbarkeit.
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { bildHolenGeprueft, bildMasse } from "../bild-proxy";
import type { DddEvent } from "../typen";
import type { Ausschnitt } from "./ausschnitt";
import { bildEinordnen, grossGenug, zielErlaubt } from "./bildquellen";

export const PRUEFUNG_GUELTIG_TAGE = 7;

export interface FolienBild {
  quelle: "veranstalter" | "eigen";
  /** Gespeicherte bild_url bzw. eigener Pfad (Prüfung beim Schnappschuss und im Admin wiederholbar) */
  original: string;
  /** Host bei fremden Bildern, sonst null */
  host: string | null;
  /** „Foto: …“ – nur bei fremden Bildern */
  nennung: string | null;
  breite: number;
  hoehe: number;
  /** Bildausschnitt dieser Folienposition (Plan Folienkorrektur 2.1); fehlt = auto */
  ausschnitt?: Ausschnitt;
}

export interface BildHosts {
  gesperrt: Set<string>;
  nennung: Map<string, string>;
}

/** bild_hosts lesen (Dienst-Client). Fehler → wirft (keine Auswahl ohne Sperrliste). */
export async function bildHostsLaden(db: SupabaseClient): Promise<BildHosts> {
  const { data, error } = await db.from("bild_hosts").select("host, nennung, gesperrt");
  if (error) throw new Error(`bild_hosts nicht lesbar: ${error.message}`);
  const gesperrt = new Set<string>();
  const nennung = new Map<string, string>();
  for (const z of data ?? []) {
    if (z.gesperrt) gesperrt.add(String(z.host));
    if (z.nennung) nennung.set(String(z.host), String(z.nennung));
  }
  return { gesperrt, nennung };
}

/** Maße einer eigenen Datei unter web/public (Pfad ist durch bildquellen.ts auf /ort-bilder/<ordner>/<name>.<endung> geprüft) */
async function eigeneMasse(pfad: string): Promise<{ breite: number; hoehe: number } | null> {
  try {
    const datei = path.join(/* turbopackIgnore: true */ process.cwd(), "public", ...pfad.split("/").filter(Boolean));
    return await bildMasse(new Uint8Array(await readFile(datei)));
  } catch {
    return null;
  }
}

interface ZwischenZeile {
  bild_url: string;
  breite: number | null;
  hoehe: number | null;
  abrufbar: boolean;
  geprueft_am: string;
}

/**
 * Prüft das Bild eines Events. null = kein zulässiges Bild (Rechte, nicht abrufbar oder zu klein) → Event fällt raus.
 * `db` ist der Dienst-Client (social_bildpruefung nur für service_role).
 */
export async function eventBildPruefen(e: DddEvent, db: SupabaseClient, hosts: BildHosts, jetzt = Date.now()): Promise<FolienBild | null> {
  const einordnung = bildEinordnen(e.bild_url, hosts.gesperrt);
  if (!einordnung.zulaessig) return null;

  if (einordnung.art === "eigen") {
    const m = await eigeneMasse(einordnung.pfad);
    if (!m || !grossGenug(m.breite, m.hoehe)) return null;
    return { quelle: "eigen", original: einordnung.original, host: null, nennung: null, breite: m.breite, hoehe: m.hoehe };
  }

  const nennung = hosts.nennung.get(einordnung.host) ?? (e.ort?.trim() || "Veranstalter");
  const grenze = new Date(jetzt - PRUEFUNG_GUELTIG_TAGE * 86_400_000).toISOString();
  const alt = await db.from("social_bildpruefung").select("bild_url, breite, hoehe, abrufbar, geprueft_am").eq("bild_url", einordnung.original).maybeSingle();
  let zeile = (alt.data as ZwischenZeile | null) ?? null;
  if (!zeile || zeile.geprueft_am < grenze) {
    const geholt = await bildHolenGeprueft(einordnung.original, zielErlaubt(hosts.gesperrt));
    zeile = {
      bild_url: einordnung.original,
      breite: geholt.breite,
      hoehe: geholt.hoehe,
      abrufbar: !!geholt.bild,
      geprueft_am: new Date(jetzt).toISOString(),
    };
    const { error } = await db.from("social_bildpruefung").upsert(zeile, { onConflict: "bild_url" });
    if (error) console.warn(`social_bildpruefung nicht geschrieben: ${error.message}`);
  }
  if (!zeile.abrufbar || !grossGenug(zeile.breite, zeile.hoehe)) return null;
  return { quelle: "veranstalter", original: einordnung.original, host: einordnung.host, nennung, breite: zeile.breite!, hoehe: zeile.hoehe! };
}
