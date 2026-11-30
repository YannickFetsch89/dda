// Admin-Bereich – Social (Plan docs/plan-social-2026-11-25.md, Abschnitt 8, E7, E10). Reine Hilfen, getestet.
import type { Folie } from "@/lib/social/folien";

export const SOCIAL_STATUS_TEXT: Record<string, string> = {
  vorschlag: "Vorschlag",
  freigegeben: "freigegeben",
  bereit: "bereit",
  wird_gepostet: "wird gepostet",
  container_wartet: "Reel wird verarbeitet",
  gepostet: "gepostet",
  teilweise: "teilweise online",
  fehler: "Fehler",
  unklar: "unklar – bitte in der App prüfen",
  verworfen: "verworfen",
  verfallen: "verfallen",
};

export const SLOT_TEXT: Record<string, string> = {
  "story-heute": "Story „Heute in Düsseldorf“",
  "tipp-woche": "Tipp der Woche",
  wochenende: "Karussell „Wochenende“",
  "reel-wochenende": "Reel zum Wochenende",
  wochenvorschau: "Karussell „Deine Woche“",
  "monats-tipps": "Karussell „Top-Events im Monat“",
};

/** Status, in denen ein Post bearbeitet, freigegeben oder verworfen werden darf (E7) */
export const BEARBEITBAR = new Set(["vorschlag", "freigegeben", "bereit"]);

export type Aenderungen = Partial<{ caption_ig: string; caption_fb: string; folien: Folie[]; event_ids: string[]; geplant_fuer: string; kanaele: string[] }>;

/**
 * Prüft Änderungen aus dem Admin (Whitelist). Folien dürfen nur entfernt, umsortiert oder im Text „warum“ geändert
 * werden – nie neue Bilder (die Bildregeln prüft die Auswahl). event_ids folgen den Event-Folien.
 */
export function aenderungenPruefen(roh: unknown, folienAlt: Folie[]): { ok: true; werte: Aenderungen } | { ok: false; fehler: string } {
  if (!roh || typeof roh !== "object") return { ok: false, fehler: "Keine Änderungen." };
  const a = roh as Record<string, unknown>;
  const werte: Aenderungen = {};
  if ("caption_ig" in a) {
    if (typeof a.caption_ig !== "string" || a.caption_ig.length > 2200) return { ok: false, fehler: "Instagram-Text: höchstens 2200 Zeichen." };
    if (/https?:\/\//i.test(a.caption_ig)) return { ok: false, fehler: "Instagram-Text ohne Links („Link in Bio“)." };
    werte.caption_ig = a.caption_ig;
  }
  if ("caption_fb" in a) {
    if (typeof a.caption_fb !== "string" || a.caption_fb.length > 5000) return { ok: false, fehler: "Facebook-Text: höchstens 5000 Zeichen." };
    werte.caption_fb = a.caption_fb;
  }
  if ("geplant_fuer" in a) {
    if (typeof a.geplant_fuer !== "string" || Number.isNaN(Date.parse(a.geplant_fuer))) return { ok: false, fehler: "Ungültige Postzeit." };
    werte.geplant_fuer = new Date(a.geplant_fuer).toISOString();
  }
  if ("kanaele" in a) {
    const k = Array.isArray(a.kanaele) ? a.kanaele.filter((x): x is string => x === "instagram" || x === "facebook") : [];
    if (!k.includes("instagram")) return { ok: false, fehler: "Instagram muss dabei sein." };
    werte.kanaele = [...new Set(k)];
  }
  if ("folien" in a) {
    if (!Array.isArray(a.folien) || !a.folien.length) return { ok: false, fehler: "Mindestens eine Folie." };
    const alt = new Map(folienAlt.filter((f) => f.art === "event").map((f) => [(f as Extract<Folie, { art: "event" }>).event_id, f]));
    const neu: Folie[] = [];
    for (const f of a.folien as Record<string, unknown>[]) {
      if (f?.art === "event") {
        const vorher = alt.get(String(f.event_id));
        if (!vorher || vorher.art !== "event") return { ok: false, fehler: "Folien können nur entfernt oder umsortiert werden." };
        const warum = typeof f.warum === "string" ? f.warum.trim().slice(0, 120) : vorher.warum;
        neu.push({ ...vorher, warum: warum || null });
      } else {
        const gleich = folienAlt.find((x) => x.art === f?.art);
        if (!gleich) return { ok: false, fehler: "Unbekannte Folie." };
        neu.push(gleich);
      }
    }
    if (!neu.some((f) => f.art === "event")) return { ok: false, fehler: "Mindestens eine Event-Folie." };
    werte.folien = neu;
    werte.event_ids = neu.filter((f): f is Extract<Folie, { art: "event" }> => f.art === "event").map((f) => f.event_id);
  }
  return { ok: true, werte };
}

/**
 * Sperren vor der Freigabe (Cursor-Prüfung 8, Befunde 1 und 2). null = Freigabe erlaubt.
 * - Prüfung rot und seither nicht bearbeitet → „pruefung_rot“ (eine gespeicherte Bearbeitung hebt die Sperre auf).
 * - Reel: Caption und Events stammen aus dem Karussell-Vorschlag; passen sie nicht mehr zu den Events des
 *   freigegebenen Karussells (Reihenfolge eingeschlossen), wäre der Text falsch → „reel_events_anders“ (Neu erzeugen).
 */
export function freigabeSperre(
  p: { typ: string; pruefung?: { ergebnis?: string } | null; bearbeitet_am?: string | null; event_ids?: string[] | null },
  karussellFolien?: Folie[] | null,
): string | null {
  if (p.pruefung?.ergebnis === "rot" && !p.bearbeitet_am) return "pruefung_rot";
  if (p.typ === "reel" && karussellFolien) {
    const k = karussellFolien.filter((f): f is Extract<Folie, { art: "event" }> => f.art === "event").map((f) => f.event_id);
    const r = p.event_ids ?? [];
    if (k.length !== r.length || k.some((id, i) => id !== r[i])) return "reel_events_anders";
  }
  return null;
}
