// Social-Posts: Auswahl je Slot (Plan docs/plan-social-2026-11-25.md, 5.1, E7, S5) – Logik ohne Netz
import { describe, expect, it } from "vitest";
import { ausschlussGrund, KANDIDATEN_MAX, rangliste, waehlen, type RegelKontext } from "@/lib/social/auswahl";
import { handleAus, kurzBeschreibung } from "@/lib/social/konfig";
import type { EventPool } from "@/lib/typen";
import { ev } from "./hilfen";

const K: RegelKontext = { sensibel: new Set(), kuerzlichImFeed: new Set(), typ: "karussell" };
const mitBild = async () => ({ ok: true });

describe("ausschlussGrund", () => {
  it("abgesagt, nicht empfehlen, sensibel, ohne Ort", () => {
    expect(ausschlussGrund(ev({ id: "a", abgesagt: true }), K)).toBe("abgesagt");
    expect(ausschlussGrund(ev({ id: "b", nicht_empfehlen: true }), K)).toBe("nicht_empfehlen");
    expect(ausschlussGrund(ev({ id: "c" }), { ...K, sensibel: new Set(["c"]) })).toBe("sensibel");
    expect(ausschlussGrund(ev({ id: "d", ort: " " }), K)).toBe("ohne_ort");
    expect(ausschlussGrund(ev({ id: "e" }), K)).toBeNull();
  });
  it("14-Tage-Sperre gilt für Feed-Posts, nicht für Stories", () => {
    const kontext = { ...K, kuerzlichImFeed: new Set(["x"]) };
    expect(ausschlussGrund(ev({ id: "x" }), kontext)).toBe("kuerzlich_gepostet");
    expect(ausschlussGrund(ev({ id: "x" }), { ...kontext, typ: "story" })).toBeNull();
  });
});

describe("waehlen", () => {
  it("überspringt Events ohne zulässiges Bild (S5) und nimmt die nächsten", async () => {
    const kandidaten = ["1", "2", "3", "4"].map((id) => ev({ id, kategorie: id === "1" ? "musik" : "kultur" }));
    const r = await waehlen("story-heute", kandidaten, { ...K, typ: "story" }, async (e) => (e.id === "2" ? null : { ok: true }));
    expect(r.gewaehlt.map((g) => g.event.id)).toEqual(["1", "3", "4"]);
    expect(r.entfaellt).toBe(false);
  });

  it("höchstens 2 je Kategorie im Karussell, Rest als Ersatz", async () => {
    const kandidaten = ["a", "b", "c", "d"].map((id) => ev({ id, kategorie: id === "d" ? "kultur" : "musik" }));
    const r = await waehlen("wochenende", kandidaten, K, mitBild);
    expect(r.gewaehlt.map((g) => g.event.id)).toEqual(["a", "b", "d"]);
    expect(r.ersatz.map((g) => g.event.id)).toEqual(["c"]);
  });

  it("mindestens ein kostenloses Event im Karussell, wenn eins mit Bild da ist", async () => {
    const kandidaten = [
      ev({ id: "a", kategorie: "musik", preis: "20 €" }),
      ev({ id: "b", kategorie: "kultur", preis: "15 €" }),
      ev({ id: "c", kategorie: "musik", preis: "kostenlos" }),
      ev({ id: "d", kategorie: "musik", preis: "kostenlos" }),
    ];
    const r = await waehlen("wochenende", kandidaten, { ...K }, mitBild);
    // a, b, c gewählt (c kostenlos) – keine Ersetzung nötig
    expect(r.gewaehlt.some((g) => g.event.preis === "kostenlos")).toBe(true);
  });

  it("ersetzt das letzte bezahlte Event durch ein kostenloses, wenn sonst keins drin wäre", async () => {
    const kandidaten = [
      ...Array.from({ length: 8 }, (_, i) => ev({ id: `p${i}`, kategorie: (["musik", "kultur", "sport", "food"] as const)[i % 4], preis: "10 €" })),
      ev({ id: "frei", kategorie: "familie", preis: "kostenlos" }),
    ];
    const r = await waehlen("wochenende", kandidaten, K, mitBild);
    expect(r.gewaehlt).toHaveLength(8);
    expect(r.gewaehlt.some((g) => g.event.id === "frei")).toBe(true);
    expect(r.ersatz.some((g) => g.event.id === "p7")).toBe(true);
  });

  it("Gratis-Event aus einer vollen Kategorie ersetzt ein Event derselben Kategorie – nie 3 gleiche (Cursor 7/3)", async () => {
    const kandidaten = [
      ...Array.from({ length: 8 }, (_, i) => ev({ id: `p${i}`, kategorie: (["musik", "kultur", "sport", "food"] as const)[i % 4], preis: "10 €" })),
      ev({ id: "frei", kategorie: "musik", preis: "kostenlos" }),
    ];
    const r = await waehlen("wochenende", kandidaten, K, mitBild);
    const je = new Map<string, number>();
    for (const g of r.gewaehlt) je.set(g.event.kategorie, (je.get(g.event.kategorie) ?? 0) + 1);
    expect(Math.max(...je.values())).toBeLessThanOrEqual(2);
    expect(r.gewaehlt.some((g) => g.event.id === "frei")).toBe(true);
    expect(r.ersatz.map((g) => g.event.id)).toContain("p4"); // das letzte Musik-Event, nicht p7 (food)
    expect(r.ersatz.map((g) => g.event.id)).not.toContain("frei");
  });

  it("Gratis-Reserve bei voller Ersatzliste: Ersatzliste bleibt unverändert", async () => {
    const kandidaten = [
      ...Array.from({ length: 18 }, (_, i) => ev({ id: `p${i}`, kategorie: (["musik", "kultur", "sport", "food"] as const)[i % 4], preis: "10 €" })),
      ev({ id: "frei", kategorie: "familie", preis: "kostenlos" }),
    ];
    const r = await waehlen("wochenende", kandidaten, K, mitBild);
    expect(r.gewaehlt.some((g) => g.event.id === "frei")).toBe(true);
    expect(r.ersatz).toHaveLength(10);
    expect(r.ersatz.map((g) => g.event.id)).toEqual(["p8", "p9", "p10", "p11", "p12", "p13", "p14", "p15", "p16", "p17"]);
  });

  it("Karussell unter 2 Events entfällt (E7)", async () => {
    const r = await waehlen("wochenende", [ev({ id: "a" })], K, mitBild);
    expect(r.entfaellt).toBe(true);
    expect(r.gewaehlt).toEqual([]);
  });

  it("prüft höchstens KANDIDATEN_MAX Bilder", async () => {
    const kandidaten = Array.from({ length: 60 }, (_, i) => ev({ id: `x${i}` }));
    let n = 0;
    const r = await waehlen("story-heute", kandidaten, { ...K, typ: "story" }, async () => {
      n++;
      return null;
    });
    expect(n).toBe(KANDIDATEN_MAX);
    expect(r.entfaellt).toBe(true);
  });
});

describe("rangliste", () => {
  const pool = (events: ReturnType<typeof ev>[], heute: string): EventPool => ({ heute, jetzt: `${heute}T08:00:00Z`, events, alle: events, quelle: "supabase", fehler: null });

  it("Magazin-Slots übernehmen die Reihenfolge des Beitrags, ohne fehlende IDs", () => {
    const p = pool([ev({ id: "a", datum: "2026-12-07" }), ev({ id: "b", datum: "2026-12-08" })], "2026-12-07");
    expect(rangliste("wochenvorschau", p, ["b", "fehlt", "a"]).map((e) => e.id)).toEqual(["b", "a"]);
  });

  it("abgesagte Events fallen schon in der Rangliste raus", () => {
    const p = pool([ev({ id: "a", datum: "2026-12-07", abgesagt: true })], "2026-12-07");
    expect(rangliste("wochenvorschau", p, ["a"])).toEqual([]);
  });

  it("Story „Heute“: alle Tipp-Markierungen des Tages vor den Picks, Bild vor ohne Bild", () => {
    const tag = "2026-12-19";
    const p = pool(
      [
        ev({ id: "pick", datum: tag, uhrzeit: "20:00", bild_url: "https://x.de/a.jpg" }),
        ev({ id: "tipp-ohne-bild", datum: tag, uhrzeit: "19:00", tipp_des_tages: true, bild_url: null }),
        ev({ id: "tipp-mit-bild", datum: tag, uhrzeit: "21:00", tipp_des_tages: true, bild_url: "https://x.de/b.jpg" }),
        ev({ id: "tipp-anderer-tag", datum: "2026-12-20", uhrzeit: "21:00", tipp_des_tages: true }),
        ev({ id: "tipp-nicht-empfehlen", datum: tag, uhrzeit: "21:00", tipp_des_tages: true, nicht_empfehlen: true }),
      ],
      tag,
    );
    const ids = rangliste("story-heute", p).map((e) => e.id);
    expect(ids.slice(0, 2)).toEqual(["tipp-mit-bild", "tipp-ohne-bild"]);
    expect(ids).not.toContain("tipp-anderer-tag");
    expect(ids).not.toContain("tipp-nicht-empfehlen");
  });

  it("Reel hat keine eigene Auswahl", () => {
    expect(rangliste("reel-wochenende", pool([], "2026-12-04"))).toEqual([]);
  });
});

describe("Hilfen", () => {
  it("kurzBeschreibung kürzt an einer Satzgrenze", () => {
    const text = "Erster Satz. ".repeat(50);
    const k = kurzBeschreibung(text)!;
    expect(k.length).toBeLessThanOrEqual(400);
    expect(k.endsWith(".")).toBe(true);
    expect(kurzBeschreibung("  ")).toBeNull();
  });
  it("handleAus nimmt nur gültige Instagram-Namen", () => {
    expect(handleAus("@zakk_duesseldorf")).toBe("zakk_duesseldorf");
    expect(handleAus("https://www.instagram.com/tonhalle_duesseldorf/")).toBe("tonhalle_duesseldorf");
    expect(handleAus("kein handle mit leerzeichen")).toBeNull();
    expect(handleAus(null)).toBeNull();
  });
});
