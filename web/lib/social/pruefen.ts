// Social-Posts: Vorab-Prüfung kurz vor dem ersten Kanal (Plan docs/plan-social-2026-11-25.md, E7, E10; Cursor 3/4).
// Rein und getestet. Events: abgelehnt, abgesagt, vorbei, Datum/Ort/Uhrzeit geändert. Bild-Hosts: inzwischen gesperrt.
// Story: zusätzlich ein geändertes Event-Bild (der Story-Schnappschuss entsteht erst im Takt; Cursor-Prüfung 8/3).
// Story: nur die betroffene Event-Folie fällt weg. Feed/Karussell/Reel: Post wird „fehler“, es wird nichts gepostet.
// Stufe 2a (F1, F1a, F1b): geprüft wird jedes Event jeder Folie (folienEvents). Ein ungültiges Event auf einer
// Mehrbild-Folie (Collage, Liste, Zeitleiste, Zahl-Beispiele) macht auch eine Story ungültig. Die Prüfung läuft nur,
// solange noch nichts veröffentlicht ist (Aufrufer: vor dem ersten Kanal bzw. vor dem Story-Schnappschuss).
import { adresseFestGesperrt } from "./bildquellen";
import { folienEvents, INHALT_ARTEN, MEHRBILD_ARTEN, type FolienEvent } from "./folien-events";
import type { Folie } from "./folien";

export interface EventStand {
  id: string;
  datum: string;
  datum_bis: string | null;
  ort: string | null;
  /** HH:MM oder HH:MM:SS; fehlt das Feld, wird die Uhrzeit nicht verglichen (alte Aufrufer) */
  uhrzeit?: string | null;
  /** aktuelle events.bild_url; fehlt das Feld, wird das Bild nicht verglichen */
  bild_url?: string | null;
  abgesagt: boolean;
  abgelehnt: boolean;
}

export type Vorab = { ok: true; ueberspringen: number[]; titelGeaendert: string[] } | { ok: false; grund: string };

function eintragPruefen(typ: string, x: FolienEvent, e: (EventStand & { titel?: string }) | undefined, gesperrteHosts: ReadonlySet<string>, heute: string): string | null {
  if (!e) return "Event nicht mehr vorhanden";
  if (e.abgelehnt) return "Event abgelehnt";
  if (e.abgesagt) return "Event abgesagt";
  if ((e.datum_bis ?? e.datum) < heute) return "Event vorbei";
  if (e.datum !== x.datum || (e.ort ?? "").trim() !== x.ort.trim()) return "Datum oder Ort geändert";
  if (e.uhrzeit !== undefined && (e.uhrzeit ?? "").slice(0, 5) !== (x.uhrzeit ?? "").slice(0, 5)) return "Uhrzeit geändert";
  if (x.bild && typ === "story" && e.bild_url !== undefined && (e.bild_url ?? "") !== x.bild.original) return "Bild geändert";
  if (x.bild?.host) {
    let gesperrt = gesperrteHosts.has(x.bild.host);
    try {
      gesperrt ||= adresseFestGesperrt(new URL(x.bild.original));
    } catch {
      gesperrt = true;
    }
    if (gesperrt) return "Bild-Host gesperrt";
  }
  return null;
}

export function vorabPruefen(
  typ: string,
  folien: Folie[],
  events: ReadonlyMap<string, EventStand & { titel?: string }>,
  gesperrteHosts: ReadonlySet<string>,
  heute: string,
  titelJetzt: ReadonlyMap<string, string> = new Map(),
): Vorab {
  const ueberspringen: number[] = [];
  const titelGeaendert: string[] = [];
  for (let n = 0; n < folien.length; n++) {
    const f = folien[n];
    const eintraege = folienEvents(f);
    if (!eintraege.length) continue;
    let grund: string | null = null;
    for (const x of eintraege) {
      grund = eintragPruefen(typ, x, events.get(x.event_id), gesperrteHosts, heute);
      if (grund) break;
    }
    if (grund) {
      // Feed/Karussell/Reel immer, Story bei Mehrbild-Folien: ganzer Post ungültig (F1)
      if (typ !== "story" || MEHRBILD_ARTEN.has(f.art)) return { ok: false, grund: `${grund} (Folie ${n + 1})` };
      ueberspringen.push(n);
      continue;
    }
    for (const x of eintraege) {
      const t = titelJetzt.get(x.event_id);
      if (t && x.titel && t !== x.titel && !titelGeaendert.includes(x.event_id)) titelGeaendert.push(x.event_id);
    }
  }
  // Story ohne verbleibende Inhaltsfolie: nichts posten (F1)
  if (typ === "story" && !folien.some((f, n) => INHALT_ARTEN.has(f.art) && !ueberspringen.includes(n))) {
    return { ok: false, grund: "Keine Inhaltsfolie mehr gültig" };
  }
  return { ok: true, ueberspringen, titelGeaendert };
}
