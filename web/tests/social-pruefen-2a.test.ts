// Social Stufe 2a: Vorab-Prüfung für alle Folienarten (docs/plan-social-stufe2a-2026-12-02.md, F1, F1a, F1b, F13)
import { describe, expect, it } from "vitest";
import type { Folie } from "@/lib/social/folien";
import { MUSTER } from "@/lib/social/muster";
import { vorabPruefen, type EventStand } from "@/lib/social/pruefen";

const folie = (name: string) => structuredClone(MUSTER.find((m) => m.name === name)!.folie);
const heute = "2026-12-10";
/** Stand aller Events so, wie sie auf den Folien stehen */
function stand(folien: Folie[]): Map<string, EventStand & { titel?: string }> {
  const m = new Map<string, EventStand & { titel?: string }>();
  const dazu = (x: { event_id: string; datum: string; uhrzeit: string | null; ort: string; bild?: { original: string } }) =>
    m.set(x.event_id, { id: x.event_id, datum: x.datum, datum_bis: null, ort: x.ort, uhrzeit: x.uhrzeit, bild_url: x.bild?.original ?? m.get(x.event_id)?.bild_url, abgesagt: false, abgelehnt: false });
  for (const f of folien) {
    if (f.art === "event") dazu(f);
    if (f.art === "collage") f.bilder.forEach(dazu);
    if (f.art === "liste") f.punkte.forEach(dazu);
    if (f.art === "zeitleiste") f.schritte.forEach((s) => dazu({ ...s, bild: s.event_id === f.kopf_event_id ? f.bild : undefined }));
    if (f.art === "zahl") f.beispiele.forEach(dazu);
  }
  return m;
}

describe("Vorab-Prüfung Stufe 2a", () => {
  it("unveränderte Liste ist gültig", () => {
    const folien = [folie("l4-liste")];
    expect(vorabPruefen("karussell", folien, stand(folien), new Set(), heute)).toMatchObject({ ok: true });
  });

  it("Ort in einer Listenzeile geändert → Feed fehler", () => {
    const folien = [folie("l4-liste")];
    const s = stand(folien);
    s.set("m6", { ...s.get("m6")!, ort: "Woanders" });
    expect(vorabPruefen("karussell", folien, s, new Set(), heute)).toEqual({ ok: false, grund: "Datum oder Ort geändert (Folie 1)" });
  });

  it("Story: Mehrbild-Folie ungültig → ganze Story fehler; Event-Folie ungültig → nur diese Folie fällt weg", () => {
    const zl = folie("l6-zeitleiste") as Extract<Folie, { art: "zeitleiste" }>;
    const events: Folie[] = zl.schritte.map((x) => ({
      art: "event", event_id: x.event_id, kategorie: "musik", titel: "T", datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort, warum: null, gratis: false, preis: null,
      bild: { quelle: "eigen", original: `/ort-bilder/${x.event_id}.webp`, host: null, nennung: null, breite: 1200, hoehe: 900 },
    }));
    const folien = [zl, ...events];
    const s = stand(folien);
    // Uhrzeit eines Schritts geändert: Zeitleiste ist Mehrbild → fehler
    const s1 = new Map(s);
    s1.set("m11", { ...s.get("m11")!, uhrzeit: "20:00" });
    expect(vorabPruefen("story", folien, s1, new Set(), heute)).toEqual({ ok: false, grund: "Uhrzeit geändert (Folie 1)" });
    // Kopfbild geändert (Story vergleicht Bilder): Zeitleiste → fehler
    const s2 = new Map(s);
    s2.set("m10", { ...s.get("m10")!, bild_url: "/anderes.webp" });
    expect(vorabPruefen("story", folien, s2, new Set(), heute)).toMatchObject({ ok: false, grund: "Bild geändert (Folie 1)" });
    // nur die Event-Folie ohne Zeitleiste: Folie fällt weg
    const ohneZl = [folie("l3-lastminute"), ...events];
    const s3 = stand(ohneZl);
    s3.set("m12", { ...s3.get("m12")!, abgesagt: true });
    expect(vorabPruefen("story", ohneZl, s3, new Set(), heute)).toEqual({ ok: true, ueberspringen: [3], titelGeaendert: [] });
  });

  it("Kopfbild der Zeitleiste muss ein Schritt-Event sein (F1a)", () => {
    const zl = folie("l6-zeitleiste") as Extract<Folie, { art: "zeitleiste" }>;
    const folien: Folie[] = [{ ...zl, kopf_event_id: "fremd" }];
    expect(vorabPruefen("story", folien, stand(folien), new Set(), heute)).toMatchObject({ ok: false });
  });

  it("Story ohne gültige Inhaltsfolie: nichts posten; reine Grafik zählt nicht", () => {
    const folien = [folie("l3-heute"), folie("papier")];
    expect(vorabPruefen("story", folien, new Map(), new Set(), heute)).toEqual({ ok: false, grund: "Keine Inhaltsfolie mehr gültig" });
  });

  it("R6: Beispiel abgesagt → Feed fehler; ohne Beispiele gültig", () => {
    const z = folie("l5-zahl") as Extract<Folie, { art: "zahl" }>;
    expect(vorabPruefen("feed", [z], new Map(), new Set(), heute)).toMatchObject({ ok: true });
    const mit: Folie[] = [{ ...z, beispiele: [{ event_id: "b1", datum: "2026-12-12", uhrzeit: "20:00", ort: "zakk", titel: "Konzert" }] }];
    const s = stand(mit);
    s.set("b1", { ...s.get("b1")!, abgesagt: true });
    expect(vorabPruefen("feed", mit, s, new Set(), heute)).toEqual({ ok: false, grund: "Event abgesagt (Folie 1)" });
  });

  it("gesperrter Bild-Host in der Collage → fehler", () => {
    const c = folie("l2-collage") as Extract<Folie, { art: "collage" }>;
    c.bilder[1].bild = { ...c.bilder[1].bild, quelle: "veranstalter", host: "bilder.example.org", original: "https://bilder.example.org/a.jpg" };
    const folien: Folie[] = [c];
    expect(vorabPruefen("karussell", folien, stand(folien), new Set(["bilder.example.org"]), heute)).toEqual({ ok: false, grund: "Bild-Host gesperrt (Folie 1)" });
  });
});
