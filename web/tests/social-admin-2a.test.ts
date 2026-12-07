// Admin Social Stufe 2a: Bearbeiten je Folienart (F12, F8, F8a, F34), event_ids über postEvents (F14), Hinweise
// (F4a, F16, F19, F21/F29, F32, F35) – docs/plan-social-stufe2a-2026-12-02.md
import { describe, expect, it } from "vitest";
import { aenderungenPruefen, hinweiseFuer, titelLayout, type HinweisPost } from "@/lib/admin/social";
import type { Folie } from "@/lib/social/folien";
import { MUSTER } from "@/lib/social/muster";

const muster = (name: string) => structuredClone(MUSTER.find((m) => m.name === name)!.folie);
type EventF = Extract<Folie, { art: "event" }>;
const eventZu = (x: { event_id: string; datum: string; uhrzeit: string | null; ort: string }, gratis = false): EventF => ({
  art: "event", event_id: x.event_id, kategorie: "musik", titel: x.event_id, datum: x.datum, uhrzeit: x.uhrzeit, ort: x.ort, warum: null, gratis, preis: null,
  bild: { quelle: "eigen", original: `/ort-bilder/${x.event_id}.webp`, host: null, nennung: null, breite: 1200, hoehe: 900 },
});
const schluss: Folie = { art: "schluss", zeile1: "", zeile2: "" };

describe("Bearbeiten je Folienart", () => {
  const liste = muster("l4-liste-fuenf") as Extract<Folie, { art: "liste" }>;
  const r4: Folie[] = [liste, ...liste.punkte.map((p) => eventZu(p, p.gratis)), schluss];

  it("R4: Event-Folie entfernen nimmt auch den Listenpunkt; event_ids folgen (F12, F14)", () => {
    const r = aenderungenPruefen({ folien: [r4[0], r4[2], r4[1], r4[4], r4[5], r4[6]] }, r4);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const l = r.werte.folien![0] as Extract<Folie, { art: "liste" }>;
    expect(l.punkte.map((p) => p.event_id)).toEqual(["m6", "m5", "m8", "m9"]);
    expect(r.werte.event_ids).toEqual(["m6", "m5", "m8", "m9"]);
  });

  it("R4: unter 3 Punkten abgelehnt; Titel fest, Unterzeile änderbar; „gratis“ nur bei lauter Gratis-Events (F34, F9)", () => {
    expect(aenderungenPruefen({ folien: [r4[0], r4[1], r4[2], r4[6]] }, r4)).toMatchObject({ ok: false });
    const neu = aenderungenPruefen({ folien: [{ ...r4[0], titel: "Anders", unter: "Fünf Tipps für kleines Geld!" }, ...r4.slice(1)] }, r4);
    expect(neu.ok && (neu.werte.folien![0] as Extract<Folie, { art: "liste" }>)).toMatchObject({ titel: "Unter 10 €", unter: "Fünf Tipps für kleines Geld!" });
    expect(aenderungenPruefen({ folien: [{ ...r4[0], unter: "Alles gratis am Wochenende" }, ...r4.slice(1)] }, r4)).toMatchObject({ ok: false });
    expect(aenderungenPruefen({ folien: [{ ...r4[0], unter: "x".repeat(61) }, ...r4.slice(1)] }, r4)).toMatchObject({ ok: false });
  });

  it("Erste Folie bleibt fest (F4)", () => {
    expect(aenderungenPruefen({ folien: [r4[1], r4[0], ...r4.slice(2)] }, r4)).toMatchObject({ ok: false });
    expect(aenderungenPruefen({ folien: r4.slice(1) }, r4)).toMatchObject({ ok: false });
  });

  it("R2: Collage folgt den Event-Folien, mindestens 2 Bilder (F12)", () => {
    const c = muster("l2-collage") as Extract<Folie, { art: "collage" }>;
    const r2: Folie[] = [c, ...c.bilder.map((x) => eventZu(x, true)), eventZu({ event_id: "z", datum: "2026-12-12", uhrzeit: null, ort: "Z" }, true), schluss];
    const eins = aenderungenPruefen({ folien: [r2[0], r2[2], r2[3], r2[4], r2[5]] }, r2);
    expect(eins.ok && (eins.werte.folien![0] as Extract<Folie, { art: "collage" }>).bilder.map((x) => x.event_id)).toEqual(["m3", "m4"]);
    expect(aenderungenPruefen({ folien: [r2[0], r2[3], r2[4], r2[5]] }, r2)).toMatchObject({ ok: false });
  });

  it("R5: Zeitleiste nur über „Neu erzeugen“ (F12)", () => {
    const z = muster("l6-zeitleiste") as Extract<Folie, { art: "zeitleiste" }>;
    const r5: Folie[] = [z, ...z.schritte.map((x) => eventZu(x)), schluss];
    expect(aenderungenPruefen({ folien: [r5[0], r5[1], r5[2], r5[4]] }, r5)).toMatchObject({ ok: false });
    expect(aenderungenPruefen({ folien: [r5[0], r5[2], r5[1], r5[3], r5[4]] }, r5)).toMatchObject({ ok: false });
    expect(aenderungenPruefen({ caption_ig: "neu" }, r5)).toMatchObject({ ok: true });
  });

  it("R6: nur die Zahl-Folie ist gültig, Unterzeile änderbar (F12)", () => {
    const z = muster("l5-zahl");
    const r = aenderungenPruefen({ folien: [{ ...z, unter: "Events zwischen Freitag und Sonntag", zahl: 999 }] }, [z]);
    expect(r.ok && r.werte.folien![0]).toMatchObject({ zahl: 247, unter: "Events zwischen Freitag und Sonntag" });
  });

  it("R1: Aufhänger änderbar, höchstens 60 Zeichen, Titel bleibt (F8a)", () => {
    const e = muster("l1-geheimtipp") as EventF;
    const r = aenderungenPruefen({ folien: [{ ...e, aufhaenger: "Markt mit Industrie-Charme?", titel: "Fremd" }] }, [e]);
    expect(r.ok && r.werte.folien![0]).toMatchObject({ aufhaenger: "Markt mit Industrie-Charme?", titel: e.titel });
    expect(aenderungenPruefen({ folien: [{ ...e, aufhaenger: "y".repeat(61) }] }, [e])).toMatchObject({ ok: false });
  });
});

describe("Hinweise auf der Karte", () => {
  const post = (id: string, teil: Partial<HinweisPost>): HinweisPost => ({
    id, slot: "tipp-woche", typ: "feed", serie: "klassisch", tag: "2026-12-15", geplant_fuer: "2026-12-15T17:00:00Z", status: "vorschlag",
    folien: [{ art: "titel", kicker: "", titel: "", unter: "", hinweis: "" }], event_ids: [], ...teil,
  });
  it("Titel-Layout = Folienart + Farbwelt (F32)", () => {
    expect(titelLayout(post("a", { serie: "klassisch" }))).not.toBe(titelLayout(post("b", { serie: "magazin" })));
  });
  it("gleiches Layout, gleiche Zeit, Zahlen, doppelte Events", () => {
    const h = hinweiseFuer([
      post("do", { slot: "wochenende", typ: "karussell", tag: "2026-12-10", geplant_fuer: "2026-12-10T16:00:00Z", event_ids: ["x"] }),
      post("mo", { slot: "wochenvorschau", typ: "karussell", tag: "2026-12-14", geplant_fuer: "2026-12-14T16:00:00Z", event_ids: ["x"] }),
      post("mo2", { slot: "monats-tipps", typ: "karussell", serie: "magazin", tag: "2026-12-14", geplant_fuer: "2026-12-14T17:00:00Z" }),
      post("di", { slot: "tipp-woche", serie: "geheimtipp", tag: "2026-12-14", geplant_fuer: "2026-12-14T17:00:00Z" }),
      post("mi", { slot: "mitte-woche", serie: "zahlen", tag: "2026-12-16", geplant_fuer: "2026-12-16T17:00:00Z", folien: [muster("l5-zahl")] }),
      post("mi2", { slot: "mitte-woche", serie: "zahlen", tag: "2026-12-23", geplant_fuer: "2026-12-23T17:00:00Z", folien: [muster("l5-zahl")] }),
      post("story", { slot: "story-heute", typ: "story", tag: "2026-12-14", geplant_fuer: "2026-12-14T07:30:00Z", event_ids: ["x"] }),
    ]);
    expect(h.mo).toEqual(expect.arrayContaining(["Gleiches Layout wie der vorige Post.", "Event auch in „Karussell „Wochenende““ (10.12.)."]));
    expect(h.mo).not.toContain("Zwei Posts zur selben Zeit.");
    expect(h.mo2).toContain("Zwei Posts zur selben Zeit.");
    expect(h.di).toContain("Zwei Posts zur selben Zeit.");
    expect(h.mo2 ?? []).not.toContain("Gleiches Layout wie der vorige Post.");
    expect(h.mi).toEqual(expect.arrayContaining([expect.stringContaining("kurz vor dem Posttag"), "Zweimal „Wochenende in Zahlen“ hintereinander."]));
    expect(h.story).toBeUndefined();
  });
});
