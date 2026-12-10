// Social: Folien einzeln korrigieren, Stufe A (docs/plan-social-folienkorrektur-2026-12-10.md, 2.1–2.4)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { aenderungenPruefen } from "@/lib/admin/social";
import { AUSSCHNITTE } from "@/lib/social/ausschnitt";
import { bildBedarf, bildZuschneiden, type Folie } from "@/lib/social/folien";
import { MUSTER } from "@/lib/social/muster";

const muster = (name: string) => structuredClone(MUSTER.find((m) => m.name === name)!.folie);
type EventF = Extract<Folie, { art: "event" }>;
type CollageF = Extract<Folie, { art: "collage" }>;
const eventZu = (x: { event_id: string; datum: string; uhrzeit: string | null; ort: string }, datei = `${x.event_id}.webp`): EventF => ({
  art: "event", event_id: x.event_id, kategorie: "musik", titel: x.event_id, datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort, warum: null, gratis: true, preis: null,
  bild: { quelle: "eigen", original: `/ort-bilder/${datei}`, host: null, nennung: null, breite: 1200, hoehe: 900 },
});
const schluss: Folie = { art: "schluss", zeile1: "", zeile2: "" };

/** R2: Collage aus m2, m3, m4; dazu Event-Folien m2, m3, m4 und z */
function r2(): Folie[] {
  const c = muster("l2-collage") as CollageF;
  return [c, ...c.bilder.map((x) => eventZu(x)), eventZu({ event_id: "z", datum: "2026-12-12", uhrzeit: "20:00", ort: "Zakk" }), schluss];
}

describe("Bildausschnitt (2.1)", () => {
  const foto = new Uint8Array(readFileSync(join(__dirname, "..", "public", "ort-bilder", "weihnachtsmaerkte", "schloss-benrath.webp")));

  it("jeder Ausschnitt liefert genau b × h", async () => {
    for (const a of AUSSCHNITTE) {
      const url = await bildZuschneiden(foto, 410, 565, a);
      const md = await sharp(Buffer.from(url.split(",")[1], "base64")).metadata();
      expect([a, md.width, md.height]).toEqual([a, 410, 565]);
    }
  }, 30_000);

  it("„ganz“ unterscheidet sich vom Zuschnitt, „mitte“ von „links“", async () => {
    const [ganz, auto, mitte, links] = await Promise.all((["ganz", "auto", "mitte", "links"] as const).map((a) => bildZuschneiden(foto, 410, 565, a)));
    expect(ganz).not.toBe(auto);
    expect(mitte).not.toBe(links);
  }, 30_000);

  it("bildBedarf reicht den Ausschnitt durch (Event, Collage, Zeitleiste), Liste ohne", () => {
    const c = muster("l2-collage") as CollageF;
    c.bilder[1].bild.ausschnitt = "ganz";
    expect(bildBedarf(c, "story").map((x) => x.ausschnitt)).toEqual([undefined, "ganz", undefined]);
    const e = eventZu({ event_id: "e", datum: "2026-12-12", uhrzeit: null, ort: "X" });
    e.bild.ausschnitt = "oben";
    expect(bildBedarf(e, "feed")[0].ausschnitt).toBe("oben");
    const z = muster("l6-zeitleiste") as Extract<Folie, { art: "zeitleiste" }>;
    z.bild.ausschnitt = "unten";
    expect(bildBedarf(z, "feed")[0].ausschnitt).toBe("unten");
    expect(bildBedarf(muster("l4-liste"), "feed").every((x) => x.ausschnitt === undefined)).toBe(true);
  });
});

describe("Speichern mit Ausschnitt und Collage-Tausch (2.2, 2.4)", () => {
  it("Event-Folie: Ausschnitt übernommen, original und Maße aus der Anfrage ignoriert; „auto“ entfernt das Feld", () => {
    const alt = r2();
    const e = alt[1] as EventF;
    const anfrage = [alt[0], { ...e, bild: { ...e.bild, ausschnitt: "ganz", original: "https://boese.example/x.jpg", breite: 9999 } }, ...alt.slice(2)];
    const r = aenderungenPruefen({ folien: anfrage }, alt);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const neu = r.werte.folien![1] as EventF;
    expect(neu.bild).toEqual({ ...e.bild, ausschnitt: "ganz" });
    const zurueck = aenderungenPruefen({ folien: [alt[0], { ...neu, bild: { ...neu.bild, ausschnitt: "auto" } }, ...alt.slice(2)] }, r.werte.folien!);
    expect(zurueck.ok && (zurueck.werte.folien![1] as EventF).bild).toEqual(e.bild);
  });

  it("ungültiger Ausschnitt wird abgelehnt", () => {
    const alt = r2();
    const e = alt[1] as EventF;
    expect(aenderungenPruefen({ folien: [alt[0], { ...e, bild: { ausschnitt: "schraeg" } }, ...alt.slice(2)] }, alt)).toMatchObject({ ok: false });
  });

  it("Collage: Kachel gegen Event-Folie tauschen – Bild und Stand aus der Event-Folie, event_ids unverändert", () => {
    const alt = r2();
    const c = alt[0] as CollageF;
    const anfrage = { ...c, bilder: [{ event_id: "z", bild: { ausschnitt: "ganz", original: "https://boese.example/x.jpg" } }, { event_id: "m3" }, { event_id: "m4" }] };
    const r = aenderungenPruefen({ folien: [anfrage, ...alt.slice(1)] }, alt);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const neu = r.werte.folien![0] as CollageF;
    expect(neu.bilder.map((x) => x.event_id)).toEqual(["z", "m3", "m4"]);
    expect(neu.bilder[0]).toEqual({ event_id: "z", datum: "2026-12-12", uhrzeit: "20:00", ort: "Zakk", bild: { ...(alt[4] as EventF).bild, ausschnitt: "ganz" } });
    expect(neu.bilder[1]).toEqual(c.bilder[1]);
    expect(r.werte.event_ids).toEqual(["m2", "m3", "m4", "z"]);
  });

  it("Collage: fremdes Event, Doppelte, mehr oder weniger Kacheln als vorher werden abgelehnt", () => {
    const alt = r2();
    const c = alt[0] as CollageF;
    const mit = (bilder: unknown[]) => aenderungenPruefen({ folien: [{ ...c, bilder }, ...alt.slice(1)] }, alt);
    expect(mit([{ event_id: "fremd" }, { event_id: "m3" }, { event_id: "m4" }])).toMatchObject({ ok: false });
    expect(mit([{ event_id: "m3" }, { event_id: "m3" }, { event_id: "m4" }])).toMatchObject({ ok: false });
    expect(mit([{ event_id: "m2" }, { event_id: "m3" }, { event_id: "m4" }, { event_id: "z" }])).toMatchObject({ ok: false });
    // gleiche Anzahl (Cursor-Prüfung 1): aus 3 Kacheln werden nicht 2
    expect(mit([{ event_id: "m2" }, { event_id: "m3" }])).toMatchObject({ ok: false });
  });

  it("F9 am Collage-Titel: „gratis“ nur, wenn alle Events der Collage kostenlos sind; unveränderter Titel bleibt", () => {
    const alt = r2();
    (alt[2] as EventF).gratis = false; // m3 kostet
    const c = alt[0] as CollageF;
    const mit = (titel: string) => aenderungenPruefen({ folien: [{ ...c, titel }, ...alt.slice(1)] }, alt);
    expect(mit("Alles gratis am Wochenende")).toMatchObject({ ok: false });
    expect(mit("Dein Wochenende").ok).toBe(true);
    // Titel des Jobs mit „gratis“ blockiert andere Bearbeitungen nicht
    const altGratis = structuredClone(alt);
    (altGratis[0] as CollageF).titel = "Gratis-Wochenende";
    expect(aenderungenPruefen({ folien: altGratis }, altGratis).ok).toBe(true);
    // getauscht gegen lauter kostenlose Events → erlaubt
    expect(aenderungenPruefen({ folien: [{ ...c, titel: "Gratis-Wochenende", bilder: [{ event_id: "m2" }, { event_id: "z" }, { event_id: "m4" }] }, ...alt.slice(1)] }, alt).ok).toBe(true);
  });

  it("Collage: Ausschnitt einer Kachel bleibt beim Tausch einer anderen erhalten; entfernte Event-Folie fällt weiter heraus (F12)", () => {
    const alt = r2();
    const c = alt[0] as CollageF;
    c.bilder[1].bild.ausschnitt = "oben";
    const r = aenderungenPruefen({ folien: [{ ...c, bilder: [{ event_id: "m2" }, { event_id: "m3" }, { event_id: "z" }] }, alt[1], alt[2], alt[4], alt[5]] }, alt);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const neu = r.werte.folien![0] as CollageF;
    expect(neu.bilder.map((x) => [x.event_id, x.bild.ausschnitt])).toEqual([["m2", undefined], ["m3", "oben"], ["z", undefined]]);
    // m4 als Event-Folie entfernt, aber noch in der gewünschten Collage → fällt heraus, 2 Bilder bleiben
    const ohneM4 = aenderungenPruefen({ folien: [{ ...c, bilder: [{ event_id: "m2" }, { event_id: "m3" }, { event_id: "m4" }] }, alt[1], alt[2], alt[4], alt[5]] }, alt);
    expect(ohneM4.ok && (ohneM4.werte.folien![0] as CollageF).bilder.map((x) => x.event_id)).toEqual(["m2", "m3"]);
  });

  it("Zeitleiste: Ausschnitt des Kopfbilds änderbar, Schritte weiter fest", () => {
    const z = muster("l6-zeitleiste") as Extract<Folie, { art: "zeitleiste" }>;
    const alt: Folie[] = [z, ...z.schritte.map((x) => eventZu(x)), schluss];
    const r = aenderungenPruefen({ folien: [{ ...z, bild: { ausschnitt: "links" } }, ...alt.slice(1)] }, alt);
    expect(r.ok && (r.werte.folien![0] as typeof z).bild).toEqual({ ...z.bild, ausschnitt: "links" });
  });
});
