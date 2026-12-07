// Social Stufe 2a: Event-Bezüge der Folien (Plan docs/plan-social-stufe2a-2026-12-02.md, F1, F1a, F14).
// folienEvents liefert je Folie die genannten Events mit Stand-Daten (Vorab-Prüfung, Schnappschuss);
// postEvents bestimmt event_ids eines Posts (auch /links und Reel-Freigabe). Gleiche Regeln in pipeline/social.py,
// gemeinsame Testfälle in tests/fixtures/social-gemeinsam.json (F20).
import type { FolienBild } from "./bildpruefung";
import type { Folie } from "./folien";

export interface FolienEvent {
  event_id: string;
  datum: string;
  uhrzeit: string | null;
  ort: string;
  titel?: string;
  /** nur wo die Folie ein Foto des Events zeigt */
  bild?: FolienBild;
}

/** Folienarten mit mehreren Events auf einer gezeichneten Folie: ein ungültiges Event macht den ganzen Post ungültig (F1) */
export const MEHRBILD_ARTEN = new Set(["collage", "liste", "zeitleiste", "zahl"]);
/** Inhaltsfolien: eine Story braucht mindestens eine gültige davon (F1) */
export const INHALT_ARTEN = new Set(["event", "collage", "liste", "zeitleiste"]);

export function folienEvents(f: Folie): FolienEvent[] {
  switch (f.art) {
    case "event":
      return [{ event_id: f.event_id, datum: f.datum, uhrzeit: f.uhrzeit, ort: f.ort, titel: f.titel, bild: f.bild }];
    case "collage":
      return f.bilder.map((x) => ({ event_id: x.event_id, datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort, bild: x.bild }));
    case "liste":
      return f.punkte.map((x) => ({ event_id: x.event_id, datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort, titel: x.titel, bild: x.bild }));
    case "zeitleiste": {
      const aus: FolienEvent[] = f.schritte.map((x) => ({ event_id: x.event_id, datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort }));
      // Kopfbild: eigenes event_id, muss eines der Schritt-Events sein (F1a); sonst ein Eintrag, der nie passt
      const kopf = f.schritte.find((x) => x.event_id === f.kopf_event_id);
      aus.push(kopf ? { ...aus[f.schritte.indexOf(kopf)], bild: f.bild } : { event_id: f.kopf_event_id, datum: "", uhrzeit: null, ort: "", bild: f.bild });
      return aus;
    }
    case "zahl":
      return f.beispiele.map((x) => ({ event_id: x.event_id, datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort, titel: x.titel }));
    default:
      return [];
  }
}

/**
 * event_ids eines Posts (F14): zuerst die event_id aller event-Folien in ihrer Reihenfolge, danach Events, die nur auf
 * anderen Folien stehen (z. B. zahl.beispiele), in Folienreihenfolge; ohne Doppelte.
 */
export function postEvents(folien: Folie[]): string[] {
  const aus: string[] = [];
  const dazu = (id: string) => {
    if (id && !aus.includes(id)) aus.push(id);
  };
  for (const f of folien) if (f.art === "event") dazu(f.event_id);
  for (const f of folien) if (f.art !== "event") for (const x of folienEvents(f)) dazu(x.event_id);
  return aus;
}
