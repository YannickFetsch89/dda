// Social-Posts: Vorab-Prüfung kurz vor dem ersten Kanal (Plan docs/plan-social-2026-11-25.md, E7, E10; Cursor 3/4).
// Rein und getestet. Events: abgelehnt, abgesagt, vorbei, Datum/Ort/Uhrzeit geändert. Bild-Hosts: inzwischen gesperrt.
// Story: zusätzlich ein geändertes Event-Bild (der Story-Schnappschuss entsteht erst im Takt; Cursor-Prüfung 8/3).
// Story: nur die betroffene Folie fällt weg. Feed/Karussell/Reel: Post wird „fehler“, es wird nichts gepostet.
import { adresseFestGesperrt } from "./bildquellen";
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
    if (f.art !== "event") continue;
    let grund: string | null = null;
    const e = events.get(f.event_id);
    if (!e) grund = "Event nicht mehr vorhanden";
    else if (e.abgelehnt) grund = "Event abgelehnt";
    else if (e.abgesagt) grund = "Event abgesagt";
    else if ((e.datum_bis ?? e.datum) < heute) grund = "Event vorbei";
    else if (e.datum !== f.datum || (e.ort ?? "").trim() !== f.ort.trim()) grund = "Datum oder Ort geändert";
    else if (e.uhrzeit !== undefined && (e.uhrzeit ?? "").slice(0, 5) !== (f.uhrzeit ?? "").slice(0, 5)) grund = "Uhrzeit geändert";
    else if (typ === "story" && e.bild_url !== undefined && (e.bild_url ?? "") !== f.bild.original) grund = "Bild geändert";
    if (!grund && f.bild.host) {
      let gesperrt = gesperrteHosts.has(f.bild.host);
      try {
        gesperrt ||= adresseFestGesperrt(new URL(f.bild.original));
      } catch {
        gesperrt = true;
      }
      if (gesperrt) grund = "Bild-Host gesperrt";
    }
    if (grund) {
      if (typ !== "story") return { ok: false, grund: `${grund} (Folie ${n + 1})` };
      ueberspringen.push(n);
      continue;
    }
    const t = titelJetzt.get(f.event_id);
    if (t && t !== f.titel) titelGeaendert.push(f.event_id);
  }
  // Story ohne verbleibende Event-Folie: nichts posten
  if (typ === "story" && !folien.some((f, n) => f.art === "event" && !ueberspringen.includes(n))) {
    return { ok: false, grund: "Keine Event-Folie mehr gültig" };
  }
  return { ok: true, ueberspringen, titelGeaendert };
}
