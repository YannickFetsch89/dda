// Social-Admin: Bearbeitungen für Knöpfe und Befehlsfeld (docs/plan-social-folienkorrektur-2026-12-10.md, 2.1, 2.2, 3.2)
import { describe, expect, it } from "vitest";
import { aenderungenPruefen } from "@/lib/admin/social";
import { operationAnwenden, operationenAnwenden, tauschKandidaten } from "@/lib/admin/social-operationen";
import type { Folie } from "@/lib/social/folien";
import { MUSTER } from "@/lib/social/muster";

type EventF = Extract<Folie, { art: "event" }>;
type CollageF = Extract<Folie, { art: "collage" }>;
const muster = (name: string) => structuredClone(MUSTER.find((m) => m.name === name)!.folie);
const eventZu = (x: { event_id: string; datum: string; uhrzeit: string | null; ort: string }): EventF => ({
  art: "event", event_id: x.event_id, kategorie: "musik", titel: `Titel ${x.event_id}`, datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort, warum: null, gratis: true, preis: null,
  bild: { quelle: "eigen", original: `/ort-bilder/${x.event_id}.webp`, host: null, nennung: null, breite: 1200, hoehe: 900, ausschnitt: "oben" },
});
function r2(): Folie[] {
  const c = muster("l2-collage") as CollageF;
  return [c, ...c.bilder.map(eventZu), eventZu({ event_id: "z", datum: "2026-12-12", uhrzeit: "20:00", ort: "Zakk" }), { art: "schluss", zeile1: "", zeile2: "" }];
}

describe("operationAnwenden", () => {
  it("Ausschnitt an Collage-Kachel, Event-Folie; „auto“ entfernt; alte Liste bleibt unverändert", () => {
    const alt = r2();
    const r = operationAnwenden(alt, { op: "ausschnitt", folie: 1, kachel: 2, wert: "ganz" });
    expect(r.ok && (r.folien[0] as CollageF).bilder[1].bild.ausschnitt).toBe("ganz");
    expect((alt[0] as CollageF).bilder[1].bild.ausschnitt).toBeUndefined();
    const e = operationAnwenden(alt, { op: "ausschnitt", folie: 2, wert: "auto" });
    expect(e.ok && "ausschnitt" in (e.folien[1] as EventF).bild).toBe(false);
    expect(operationAnwenden(alt, { op: "ausschnitt", folie: 1, kachel: 9, wert: "ganz" })).toMatchObject({ ok: false });
    expect(operationAnwenden(alt, { op: "ausschnitt", folie: 6, wert: "ganz" })).toMatchObject({ ok: false });
  });

  it("Collage-Tausch nur gegen Event-Folien, die nicht schon in der Collage stehen; Ergebnis besteht die Speicher-Prüfung", () => {
    const alt = r2();
    expect(tauschKandidaten(alt, 0, 1).map((x) => x.event_id)).toEqual(["m2", "z"]);
    expect(operationAnwenden(alt, { op: "collage_tauschen", folie: 1, kachel: 1, event_id: "m3" })).toMatchObject({ ok: false });
    expect(operationAnwenden(alt, { op: "collage_tauschen", folie: 2, kachel: 1, event_id: "z" })).toMatchObject({ ok: false });
    const r = operationAnwenden(alt, { op: "collage_tauschen", folie: 1, kachel: 1, event_id: "z" });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const k = (r.folien[0] as CollageF).bilder[0];
    expect([k.event_id, k.ort, k.bild.ausschnitt]).toEqual(["z", "Zakk", undefined]);
    const g = aenderungenPruefen({ folien: r.folien }, alt);
    expect(g.ok && (g.werte.folien![0] as CollageF).bilder.map((x) => x.event_id)).toEqual(["z", "m3", "m4"]);
  });

  it("Entfernen und Verschieben: Titel fest, nur Event-Folien entfernbar", () => {
    const alt = r2();
    expect(operationAnwenden(alt, { op: "folie_entfernen", folie: 1 })).toMatchObject({ ok: false });
    expect(operationAnwenden(alt, { op: "folie_entfernen", folie: 6 })).toMatchObject({ ok: false });
    const weg = operationAnwenden(alt, { op: "folie_entfernen", folie: 3 });
    expect(weg.ok && weg.folien.length).toBe(5);
    const v = operationAnwenden(alt, { op: "folie_verschieben", folie: 5, nach: 2 });
    expect(v.ok && v.folien.map((f) => (f.art === "event" ? f.event_id : f.art))).toEqual(["collage", "z", "m2", "m3", "m4", "schluss"]);
    expect(operationAnwenden(alt, { op: "folie_verschieben", folie: 3, nach: 1 })).toMatchObject({ ok: false });
  });

  it("Texte mit Grenzen; nicht passende Felder abgelehnt", () => {
    const alt = r2();
    const t = operationAnwenden(alt, { op: "text", folie: 1, feld: "titel", wert: "Gratis durchs Wochenende" });
    expect(t.ok && (t.folien[0] as CollageF).titel).toBe("Gratis durchs Wochenende");
    expect(operationAnwenden(alt, { op: "text", folie: 2, feld: "warum", wert: "x".repeat(121) })).toMatchObject({ ok: false });
    expect(operationAnwenden(alt, { op: "text", folie: 2, feld: "warum", wert: "siehe https://x.de" })).toMatchObject({ ok: false });
    expect(operationAnwenden(alt, { op: "text", folie: 2, feld: "titel", wert: "neu" })).toMatchObject({ ok: false });
  });

  it("mehrere Bearbeitungen: ungültige werden übersprungen und gemeldet", () => {
    const r = operationenAnwenden(r2(), [
      { op: "collage_tauschen", folie: 1, kachel: 1, event_id: "z" },
      { op: "folie_entfernen", folie: 1 },
      { op: "ausschnitt", folie: 1, kachel: 1, wert: "ganz" },
    ]);
    expect(r.angewendet).toHaveLength(2);
    expect(r.fehler).toHaveLength(1);
    expect((r.folien[0] as CollageF).bilder[0]).toMatchObject({ event_id: "z", bild: { ausschnitt: "ganz" } });
  });
});
