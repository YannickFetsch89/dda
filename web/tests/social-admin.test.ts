// Admin Social: Prüfung der Änderungen (Plan docs/plan-social-2026-11-25.md, Abschnitt 8, E7)
import { describe, expect, it } from "vitest";
import { aenderungenPruefen, freigabeSperre } from "@/lib/admin/social";
import type { Folie } from "@/lib/social/folien";

const bild = { quelle: "veranstalter" as const, original: "https://www.tonhalle.de/a.jpg", host: "www.tonhalle.de", nennung: "Tonhalle", breite: 1000, hoehe: 1000 };
const folien: Folie[] = [
  { art: "titel", kicker: "Wochenende", titel: "Wochenende in Düsseldorf", unter: "", hinweis: "" },
  { art: "event", event_id: "a", kategorie: "musik", titel: "A", datum: "2026-12-05", uhrzeit: "20:00", ort: "Tonhalle", warum: "alt", gratis: false, preis: null, bild },
  { art: "event", event_id: "b", kategorie: "kultur", titel: "B", datum: "2026-12-06", uhrzeit: "19:00", ort: "zakk", warum: null, gratis: true, preis: null, bild },
  { art: "schluss", zeile1: "x", zeile2: "y" },
];

describe("aenderungenPruefen", () => {
  it("Folien entfernen und umsortieren, warum ändern; event_ids folgen", () => {
    const r = aenderungenPruefen({ folien: [folien[0], { ...folien[2], warum: "neu" }, folien[3]] }, folien);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.werte.event_ids).toEqual(["b"]);
      expect((r.werte.folien![1] as Extract<Folie, { art: "event" }>).warum).toBe("neu");
    }
  });

  it("keine fremden Events oder Bilder über den Admin (Bildregeln bleiben bei der Auswahl)", () => {
    const fremd = { ...folien[1], event_id: "x", bild: { ...bild, original: "https://imageflow.rausgegangen.de/x.jpg" } };
    expect(aenderungenPruefen({ folien: [fremd] }, folien)).toMatchObject({ ok: false });
    // Ein geändertes Bild an einem bekannten Event wird ignoriert: das gespeicherte bleibt
    const r = aenderungenPruefen({ folien: [{ ...folien[1], bild: { ...bild, original: "https://x/y.jpg" } }] }, folien);
    expect(r.ok && (r.werte.folien![0] as Extract<Folie, { art: "event" }>).bild.original).toBe(bild.original);
  });

  it("Instagram-Text ohne Links, Kanäle mit Instagram, gültige Zeit", () => {
    expect(aenderungenPruefen({ caption_ig: "Mehr unter https://diesdas.events" }, folien)).toMatchObject({ ok: false });
    expect(aenderungenPruefen({ kanaele: ["facebook"] }, folien)).toMatchObject({ ok: false });
    expect(aenderungenPruefen({ geplant_fuer: "kein datum" }, folien)).toMatchObject({ ok: false });
    expect(aenderungenPruefen({ caption_ig: "Link in Bio", kanaele: ["instagram", "facebook", "tiktok"] }, folien)).toMatchObject({ ok: true, werte: { kanaele: ["instagram", "facebook"] } });
  });

  it("mindestens eine Event-Folie", () => {
    expect(aenderungenPruefen({ folien: [folien[0], folien[3]] }, folien)).toMatchObject({ ok: false });
  });
});

describe("freigabeSperre (Cursor-Prüfung 8)", () => {
  const ev = (id: string): Folie => ({
    art: "event", event_id: id, kategorie: "musik", titel: id, datum: "2026-12-05", uhrzeit: null, ort: "Ort", warum: null, gratis: false, preis: null,
    bild: { quelle: "veranstalter", original: `https://haus.de/${id}.jpg`, host: "haus.de", nennung: null, breite: 1000, hoehe: 1000 },
  });
  it("rote Prüfung sperrt bis zur Bearbeitung", () => {
    expect(freigabeSperre({ typ: "feed", pruefung: { ergebnis: "rot" }, bearbeitet_am: null })).toBe("pruefung_rot");
    expect(freigabeSperre({ typ: "feed", pruefung: { ergebnis: "rot" }, bearbeitet_am: "2026-12-01T10:00:00Z" })).toBeNull();
    expect(freigabeSperre({ typ: "feed", pruefung: { ergebnis: "gruen" }, bearbeitet_am: null })).toBeNull();
    expect(freigabeSperre({ typ: "feed", pruefung: null })).toBeNull();
  });
  it("Reel nur mit denselben Events (Reihenfolge) wie das freigegebene Karussell", () => {
    const k: Folie[] = [{ art: "titel", kicker: "", titel: "", unter: "", hinweis: "" }, ev("a"), ev("b"), { art: "schluss", zeile1: "", zeile2: "" }];
    expect(freigabeSperre({ typ: "reel", event_ids: ["a", "b"] }, k)).toBeNull();
    expect(freigabeSperre({ typ: "reel", event_ids: ["b", "a"] }, k)).toBe("reel_events_anders");
    expect(freigabeSperre({ typ: "reel", event_ids: ["a"] }, k)).toBe("reel_events_anders");
    expect(freigabeSperre({ typ: "reel", event_ids: ["a", "b"], pruefung: { ergebnis: "rot" } }, k)).toBe("pruefung_rot");
  });
});
