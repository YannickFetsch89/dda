// Admin Social: Prüfung der Änderungen (Plan docs/plan-social-2026-11-25.md, Abschnitt 8, E7)
import { describe, expect, it } from "vitest";
import { aenderungenPruefen } from "@/lib/admin/social";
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
