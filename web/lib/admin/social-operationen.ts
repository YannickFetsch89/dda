// Social-Admin: einzelne Bearbeitungen an den Folien eines Posts (Plan docs/plan-social-folienkorrektur-2026-12-10.md,
// 2.1, 2.2, 3.2). Rein und ohne server-only: die Knöpfe im Admin (Stufe A) und das KI-Befehlsfeld (Stufe B) nutzen
// dieselben Funktionen. Folien und Kacheln zählen ab 1 (Folie 1 = Titel), wie der Auftraggeber sie sieht.
// Endgültig prüft beim Speichern aenderungenPruefen (lib/admin/social.ts) – hier nur die offensichtlichen Fehler.
import { AUSSCHNITTE, istAusschnitt, type Ausschnitt } from "@/lib/social/ausschnitt";
import type { FolienBild } from "@/lib/social/bildpruefung";
import type { Folie } from "@/lib/social/folien";

export type TextFeld = "aufhaenger" | "warum" | "titel" | "unter";

export type Operation =
  | { op: "ausschnitt"; folie: number; kachel?: number | null; wert: Ausschnitt }
  | { op: "collage_tauschen"; folie: number; kachel: number; event_id: string }
  | { op: "folie_entfernen"; folie: number }
  | { op: "folie_verschieben"; folie: number; nach: number }
  | { op: "text"; folie: number; feld: TextFeld; wert: string };

export type Ergebnis = { ok: true; folien: Folie[] } | { ok: false; fehler: string };

type EventF = Extract<Folie, { art: "event" }>;

/** Höchstlängen wie in aenderungenPruefen (F8, F34) */
const TEXT_MAX: Record<TextFeld, number> = { aufhaenger: 60, warum: 120, titel: 60, unter: 60 };

function ohneAusschnitt(bild: FolienBild): FolienBild {
  const kopie = { ...bild };
  delete kopie.ausschnitt;
  return kopie;
}

function setzeAusschnitt(bild: FolienBild, wert: Ausschnitt): FolienBild {
  return wert === "auto" ? ohneAusschnitt(bild) : { ...bild, ausschnitt: wert };
}

/** Event-Folien, die in Kachel `kachel` (ab 1) der Collage an Position `index` eingesetzt werden dürfen */
export function tauschKandidaten(folien: Folie[], index: number, kachel: number): EventF[] {
  const c = folien[index];
  if (!c || c.art !== "collage") return [];
  const belegt = new Set(c.bilder.filter((_, k) => k !== kachel - 1).map((x) => x.event_id));
  return folien.filter((f): f is EventF => f.art === "event" && !belegt.has(f.event_id));
}

/** Eine Bearbeitung anwenden; liefert eine neue Folienliste (die alte bleibt unverändert) */
export function operationAnwenden(folien: Folie[], o: Operation): Ergebnis {
  const i = o.folie - 1;
  const f = folien[i];
  if (!Number.isInteger(o.folie) || !f) return { ok: false, fehler: `Folie ${o.folie} gibt es nicht.` };
  const ersetzt = (neu: Folie): Ergebnis => ({ ok: true, folien: folien.map((x, j) => (j === i ? neu : x)) });

  switch (o.op) {
    case "ausschnitt": {
      if (!istAusschnitt(o.wert)) return { ok: false, fehler: `Ausschnitt „${String(o.wert)}“ gibt es nicht (${AUSSCHNITTE.join(", ")}).` };
      if (f.art === "event") return ersetzt({ ...f, bild: setzeAusschnitt(f.bild, o.wert) });
      if (f.art === "zeitleiste") return ersetzt({ ...f, bild: setzeAusschnitt(f.bild, o.wert) });
      if (f.art === "collage") {
        const k = (o.kachel ?? 0) - 1;
        if (!f.bilder[k]) return { ok: false, fehler: `Die Collage auf Folie ${o.folie} hat keine Kachel ${o.kachel ?? "?"}.` };
        return ersetzt({ ...f, bilder: f.bilder.map((x, j) => (j === k ? { ...x, bild: setzeAusschnitt(x.bild, o.wert) } : x)) });
      }
      return { ok: false, fehler: `Folie ${o.folie} hat kein Foto mit wählbarem Ausschnitt.` };
    }
    case "collage_tauschen": {
      if (f.art !== "collage") return { ok: false, fehler: `Folie ${o.folie} ist keine Collage.` };
      const k = o.kachel - 1;
      if (!f.bilder[k]) return { ok: false, fehler: `Die Collage hat keine Kachel ${o.kachel}.` };
      const ev = tauschKandidaten(folien, i, o.kachel).find((x) => x.event_id === o.event_id);
      if (!ev) return { ok: false, fehler: "Die Collage kann nur Events zeigen, die als eigene Folie im Post stehen und noch nicht in der Collage sind." };
      const neu = { event_id: ev.event_id, datum: ev.datum, uhrzeit: ev.uhrzeit, ort: ev.ort, bild: ohneAusschnitt(ev.bild) };
      return ersetzt({ ...f, bilder: f.bilder.map((x, j) => (j === k ? neu : x)) });
    }
    case "folie_entfernen": {
      if (i === 0) return { ok: false, fehler: "Die erste Folie (Titel) bleibt." };
      if (f.art !== "event") return { ok: false, fehler: "Entfernen lassen sich nur Event-Folien." };
      return { ok: true, folien: folien.filter((_, j) => j !== i) };
    }
    case "folie_verschieben": {
      const z = o.nach - 1;
      if (i === 0 || z <= 0 || z >= folien.length || !Number.isInteger(o.nach)) return { ok: false, fehler: "Die erste Folie bleibt fest; Ziel muss Folie 2 bis " + folien.length + " sein." };
      const neu = [...folien];
      const [weg] = neu.splice(i, 1);
      neu.splice(z, 0, weg);
      return { ok: true, folien: neu };
    }
    case "text": {
      const wert = typeof o.wert === "string" ? o.wert.trim() : "";
      const max = TEXT_MAX[o.feld];
      if (!max) return { ok: false, fehler: `Feld „${String(o.feld)}“ ist nicht änderbar.` };
      if (wert.length > max) return { ok: false, fehler: `Text zu lang (höchstens ${max} Zeichen).` };
      if (/https?:\/\//i.test(wert)) return { ok: false, fehler: "Texte ohne Links." };
      if (o.feld === "warum" && f.art === "event") return ersetzt({ ...f, warum: wert || null });
      if (o.feld === "aufhaenger" && f.art === "event" && (f.layout === "vollbild" || f.aufhaenger !== undefined)) return ersetzt({ ...f, aufhaenger: wert || null });
      if (o.feld === "titel" && f.art === "collage" && wert) return ersetzt({ ...f, titel: wert });
      if (o.feld === "unter" && f.art === "liste") return ersetzt({ ...f, unter: wert || null });
      if (o.feld === "unter" && f.art === "zahl" && wert) return ersetzt({ ...f, unter: wert });
      return { ok: false, fehler: `Folie ${o.folie} hat kein änderbares Feld „${o.feld}“.` };
    }
    default:
      return { ok: false, fehler: "Unbekannte Bearbeitung." };
  }
}

/** Mehrere Bearbeitungen nacheinander; ungültige werden übersprungen und gemeldet */
export function operationenAnwenden(folien: Folie[], ops: Operation[]): { folien: Folie[]; angewendet: Operation[]; fehler: string[] } {
  let stand = folien;
  const angewendet: Operation[] = [];
  const fehler: string[] = [];
  for (const o of ops) {
    const r = operationAnwenden(stand, o);
    if (r.ok) {
      stand = r.folien;
      angewendet.push(o);
    } else fehler.push(r.fehler);
  }
  return { folien: stand, angewendet, fehler };
}
