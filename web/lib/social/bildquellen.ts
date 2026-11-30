// Social-Posts: Welche Bilder dürfen in eine Folie? (Plan docs/plan-social-2026-11-25.md, E6, S5, S8, S9)
// Rein (ohne Netz, ohne Datenbank) und getestet in tests/social-bildquellen.test.ts.
//
// - Veranstalterfotos (fremde Hosts) sind erlaubt, außer die Adresse steht auf der festen Sperrliste oder der Host
//   ist in bild_hosts gesperrt (S8). Die feste Liste muss mit social_host_fest_gesperrt() in
//   database/social_2026-11-30.sql übereinstimmen – plus die Pfadregel für Rausgegangen (Cursor-Prüfung 6, Befund 3).
// - Eigene Pfade (ohne Host) nur aus einer Positivliste; /bild/event/ und Symbolbilder nie.
import ortsbildLizenzen from "./ortsbild-lizenzen.json";

/** Feste Sperrliste am Host (S8, S9). Eventim ist erlaubt (Partnerschaft, S9). */
const HOST_GESPERRT = /(rausgegangen|ticketmaster|googleusercontent|gstatic|ggpht|reservix|prinz\.de|allevents|eventbrite|meetup|eventfinder|meinestadt|facebook|fbcdn|instagram)/;
/** Resident Advisor nur als ganzer Host oder Endung (nicht „myra.co“, nicht „ra.coach“). */
const HOST_RA = /(^|\.)ra\.co$/;
/** Mindestgröße des Originalbilds in Pixeln (S5) */
export const MINDEST_KANTE = 800;
/** Lizenzen, unter denen ein Ortsbild in Posts darf (E6) */
const ORTSBILD_LIZENZEN = new Set(["cc0", "public domain", "gemeinfrei (public domain)"]);
/** Fremdfoto im Weihnachtsmarkt-Ordner (wie FREMDFOTO in lib/magazin-bilder.ts) */
const FREMDFOTO = "/ort-bilder/weihnachtsmaerkte/koe-on-ice.webp";

export function hostFestGesperrt(host: string): boolean {
  const h = host.toLowerCase();
  return HOST_GESPERRT.test(h) || HOST_RA.test(h);
}

/** Ganze Adresse gesperrt: Host auf der Liste oder „rausgegangen“ irgendwo in der URL (z. B. Amazon-S3-Pfad). */
export function adresseFestGesperrt(url: URL): boolean {
  return hostFestGesperrt(url.hostname) || /rausgegangen/i.test(url.pathname) || /rausgegangen/i.test(url.search);
}

export type BildEinordnung =
  | { zulaessig: true; art: "veranstalter"; original: string; host: string }
  | { zulaessig: true; art: "eigen"; original: string; host: null; pfad: string }
  | { zulaessig: false; original: string | null; grund: "leer" | "sperrliste" | "host_gesperrt" | "pfad_nicht_erlaubt" | "ungueltig" };

const EIGENER_PFAD = /^\/ort-bilder\/([a-z0-9-]+)\/([a-z0-9-]+)\.(webp|jpg|jpeg|png)$/;

/** Eigener Pfad aus der Positivliste (E6)? */
export function eigenerPfadErlaubt(pfad: string): boolean {
  const m = EIGENER_PFAD.exec(pfad);
  if (!m) return false;
  const [, ordner, name] = m;
  if (ordner === "events") return true; // eigene Fotos und Infokacheln (S6)
  if (ordner === "weihnachtsmaerkte") return pfad !== FREMDFOTO;
  if (ordner === "orte") {
    const lizenz = (ortsbildLizenzen as Record<string, string>)[name];
    return typeof lizenz === "string" && ORTSBILD_LIZENZEN.has(lizenz.toLowerCase());
  }
  return false;
}

/**
 * Ordnet die gespeicherte bild_url eines Events ein. gesperrteHosts = Hosts mit bild_hosts.gesperrt = true.
 * Die Größe (≥ 800 × 800) prüft die Auswahl danach mit den echten Bytes (lib/social/bildgroesse.ts).
 */
export function bildEinordnen(bildUrl: string | null | undefined, gesperrteHosts: ReadonlySet<string> = new Set()): BildEinordnung {
  const roh = (bildUrl ?? "").trim();
  if (!roh) return { zulaessig: false, original: null, grund: "leer" };
  if (roh.startsWith("/")) {
    return eigenerPfadErlaubt(roh)
      ? { zulaessig: true, art: "eigen", original: roh, host: null, pfad: roh }
      : { zulaessig: false, original: roh, grund: "pfad_nicht_erlaubt" };
  }
  let url: URL;
  try {
    url = new URL(roh);
  } catch {
    return { zulaessig: false, original: roh, grund: "ungueltig" };
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return { zulaessig: false, original: roh, grund: "ungueltig" };
  if (adresseFestGesperrt(url)) return { zulaessig: false, original: roh, grund: "sperrliste" };
  const host = url.hostname.toLowerCase();
  if (gesperrteHosts.has(host)) return { zulaessig: false, original: roh, grund: "host_gesperrt" };
  return { zulaessig: true, art: "veranstalter", original: roh, host };
}

/**
 * Prüfung für jeden Sprung einer Weiterleitung (Abschnitt 6): Ziel darf weder fest gesperrt noch in bild_hosts
 * gesperrt sein. Für bildHolenGeprueft in lib/bild-proxy.ts.
 */
export function zielErlaubt(gesperrteHosts: ReadonlySet<string>): (url: URL) => boolean {
  return (url) => !adresseFestGesperrt(url) && !gesperrteHosts.has(url.hostname.toLowerCase());
}

/** Breite/Höhe nach EXIF-Orientierung (5–8 = gedreht) */
export function gedrehteMasse(breite: number, hoehe: number, orientierung: number | undefined): { breite: number; hoehe: number } {
  return orientierung && orientierung >= 5 && orientierung <= 8 ? { breite: hoehe, hoehe: breite } : { breite, hoehe };
}

export function grossGenug(breite: number | null | undefined, hoehe: number | null | undefined): boolean {
  return (breite ?? 0) >= MINDEST_KANTE && (hoehe ?? 0) >= MINDEST_KANTE;
}
