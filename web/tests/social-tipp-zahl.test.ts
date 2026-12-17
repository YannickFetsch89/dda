// Zahl der Tipps passt sich an, wenn im Admin eine Event-Folie wegfällt (Auftraggeber 16.12.2026)
import { describe, expect, it } from "vitest";
import { aenderungenPruefen, tippZahlAnpassen } from "@/lib/admin/social";
import type { Folie } from "@/lib/social/folien";

type EventF = Extract<Folie, { art: "event" }>;
const ev = (id: string): EventF => ({
  art: "event", event_id: id, kategorie: "musik", titel: id, datum: "2026-12-19", uhrzeit: "20:00", ort: "Ort", warum: null, gratis: false, preis: null,
  bild: { quelle: "eigen", original: `/ort-bilder/${id}.webp`, host: null, nennung: null, breite: 1200, hoehe: 900 },
});
const titel: Folie = { art: "titel", kicker: "Wochenende", titel: "Wochenende in Düsseldorf", unter: "18.–20. Dezember · 7 Tipps", hinweis: "Wischen →" };
const schluss: Folie = { art: "schluss", zeile1: "Alle Tipps fürs Wochenende", zeile2: "Link in Bio" };
const post: Folie[] = [titel, ...["a", "b", "c", "d", "e", "f", "g"].map(ev), schluss];

describe("Tipp-Zahl", () => {
  it("Event-Folie entfernt → „6 Tipps“ auf der Titelfolie", () => {
    const r = aenderungenPruefen({ folien: post.filter((f) => !(f.art === "event" && f.event_id === "c")) }, post);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.werte.folien![0]).toMatchObject({ unter: "18.–20. Dezember · 6 Tipps" });
    expect(r.werte.folien!.at(-1)).toMatchObject({ zeile1: "Alle Tipps fürs Wochenende" });
  });

  it("nur umsortiert → Text bleibt", () => {
    const r = aenderungenPruefen({ folien: [post[0], post[2], post[1], ...post.slice(3)] }, post);
    expect(r.ok && r.werte.folien![0]).toMatchObject({ unter: "18.–20. Dezember · 7 Tipps" });
  });

  it("nur genau die alte Zahl; Einzahl bei 1; andere Zahlen bleiben", () => {
    const f = { art: "collage", pille: "x", titel: "17 Tipps? Nein", unter: "8 Tipps ohne Eintritt · 11.–13. Dezember", bilder: [] } as unknown as Folie;
    tippZahlAnpassen(f, 8, 1);
    expect(f).toMatchObject({ unter: "1 Tipp ohne Eintritt · 11.–13. Dezember", titel: "17 Tipps? Nein" });
  });
});
