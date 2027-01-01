// Tests zu Stufe 3a (Plan docs/plan-admin-dashboard-2026-11-23.md, 4.7): Stammdaten, Texte, öffentlicher Pfad
import { describe, expect, it, vi } from "vitest";
import { aenderungen, fotoCockpit, fotoMarkierungen, fotoRolleText, oeffentlicherPfad, weitereNamen, ortHatText, ortKopf, ortWert, stammdatenPruefen, STADTTEILE, textPruefen, wertText } from "@/lib/admin/orte";

const QUELLE = "https://de.wikipedia.org/wiki/Capitol_Theater_(Düsseldorf)";
const TEXT = "Das **Capitol Theater** ist eine Bühne für Musicals und Shows. ".repeat(5);

describe("Stammdaten", () => {
  it("Whitelist, leere Texte werden NULL, Namen nie leer", () => {
    expect(stammdatenPruefen({ adresse: "  ", name: " Zakk " }, "club")).toEqual({ ok: true, felder: { adresse: null, name: "Zakk" } });
    expect(stammdatenPruefen({ name: "" }, "club").ok).toBe(false);
    expect(stammdatenPruefen({ slug: "neu" }, "club").ok).toBe(false);
    expect(stammdatenPruefen({ typ: "kneipe" }, "club").ok).toBe(false);
    expect(stammdatenPruefen({ qualitaets_score: 9 }, "club").ok).toBe(false);
  });

  it("aktiv nur einschalten, Abschalten läuft über Schließen", () => {
    expect(stammdatenPruefen({ aktiv: true }, "club")).toEqual({ ok: true, felder: { aktiv: true } });
    expect(stammdatenPruefen({ aktiv: false }, "club").ok).toBe(false);
  });

  it("Geo im Rahmen, mit Komma, nur zusammen", () => {
    expect(stammdatenPruefen({ latitude: "51,2277", longitude: "6.7735" }, "club")).toEqual({ ok: true, felder: { latitude: 51.2277, longitude: 6.7735 } });
    expect(stammdatenPruefen({ latitude: "6.77", longitude: "51.22" }, "club").ok).toBe(false); // vertauscht
    expect(stammdatenPruefen({ latitude: "51.2" }, "club").ok).toBe(false);
    expect(stammdatenPruefen({ latitude: "", longitude: "6.77" }, "club").ok).toBe(false);
    expect(stammdatenPruefen({ latitude: "", longitude: "" }, "club")).toEqual({ ok: true, felder: { latitude: null, longitude: null } });
  });

  it("Beschreibung einer Spielstätte nur über die Text-Freigabe", () => {
    expect(stammdatenPruefen({ beschreibung: "neu" }, "spielstaette").ok).toBe(false);
    expect(stammdatenPruefen({ beschreibung: "neu" }, "restaurant").ok).toBe(true);
  });

  it("Website, Preisniveau, Sortierung", () => {
    expect(stammdatenPruefen({ webseite: "zakk.de" }, "club").ok).toBe(false);
    expect(stammdatenPruefen({ preis_niveau: "€€€€" }, "restaurant").ok).toBe(false);
    expect(stammdatenPruefen({ preis_niveau: "" }, "restaurant")).toEqual({ ok: true, felder: { preis_niveau: null } });
    expect(stammdatenPruefen({ sortierung: "2.5" }, "club").ok).toBe(false);
  });

  it("nur echte Änderungen", () => {
    expect(aenderungen({ name: "A", adresse: null, latitude: 51.2 }, { name: "A", adresse: null, latitude: 51.3 })).toEqual({ latitude: 51.3 });
  });

  it("Stadtteil-Vorschläge enthalten die Bezirke", () => {
    expect(STADTTEILE).toContain("Flingern-Nord");
    expect(STADTTEILE).toContain("Hafen");
  });
});

describe("Text der Ortsseite", () => {
  it("Länge und Quellen wie admin_ort_text_speichern", () => {
    expect(textPruefen("kurz", [], false).ok).toBe(false);
    expect(textPruefen(TEXT, "", false)).toEqual({ ok: true, text: TEXT.trim(), quellen: [] });
    expect(textPruefen(TEXT, "", true).ok).toBe(false); // Freigabe braucht eine Quelle
    expect(textPruefen(TEXT, `${QUELLE}\n\n  http://unsicher.de `, true)).toEqual({ ok: false, fehler: "Quelle muss mit https:// beginnen: http://unsicher.de" });
    expect(textPruefen(TEXT, `${QUELLE}\r\n`, true)).toEqual({ ok: true, text: TEXT.trim(), quellen: [QUELLE] });
  });
});

describe("Öffentlicher Pfad (wie der Proxy)", () => {
  const kopf = (typ: string, aktiv: boolean, score: number | null, extras: Record<string, unknown> = {}) =>
    ortKopf({ typ, aktiv, qualitaets_score: score, extras_kopf: extras });

  it("Spielstätte unter /orte, nur aktiv", () => {
    expect(oeffentlicherPfad("capitol-theater", kopf("spielstaette", true, null))).toBe("/orte/capitol-theater");
    expect(oeffentlicherPfad("capitol-theater", kopf("spielstaette", false, null))).toBeNull();
  });

  it("Guides: Score-Schwelle, Spielplatz und Weihnachtsmarkt", () => {
    expect(oeffentlicherPfad("x", kopf("restaurant", true, 8))).toBe("/guides/restaurants-cafes/x");
    expect(oeffentlicherPfad("x", kopf("restaurant", true, 5))).toBeNull();
    expect(oeffentlicherPfad("x", kopf("spielplatz", true, null))).toBe("/guides/spielplaetze/x");
    expect(oeffentlicherPfad("x", kopf("weihnachtsmarkt", false, null))).toBeNull();
    expect(oeffentlicherPfad("x", kopf("ausflug", true, 9))).toBeNull();
  });
});

describe("Nachträge Cursor-Prüfung Stufe 3a", () => {
  it("Spielplatz und Weihnachtsmarkt nicht über das Aktiv-Häkchen freischalten (Befund 2)", () => {
    expect(stammdatenPruefen({ aktiv: true }, "spielplatz").ok).toBe(false);
    expect(stammdatenPruefen({ aktiv: true }, "weihnachtsmarkt").ok).toBe(false);
    expect(stammdatenPruefen({ telefon: "0211 1234" }, "weihnachtsmarkt").ok).toBe(true);
  });

  it("Proxy vergisst gemerkte Orte nach einer Änderung im Admin-Bereich (Befund 1)", async () => {
    const { pfadPruefen, speicherLeeren, orteZwischenspeicherVerwerfen } = await import("@/lib/pfad-pruefung");
    speicherLeeren();
    const alt = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_KEY };
    process.env.SUPABASE_URL = "https://test.supabase.co";
    process.env.SUPABASE_KEY = "test";
    let aktiv = true;
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("/orte?") && url.includes("slug=eq.capitol-theater")) {
        // anon sieht nur aktive Zeilen
        return new Response(aktiv ? '[{"typ":"spielstaette","aktiv":true,"qualitaets_score":null}]' : "[]", { status: 200 });
      }
      if (url.includes("/ort_weiterleitungen?")) return new Response('[{"ziel_ort_id":null}]', { status: 200 });
      return new Response("[]", { status: 200 });
    });
    try {
      expect(await pfadPruefen("/orte/capitol-theater")).toEqual({ art: "weiter" });
      aktiv = false; // im Admin geschlossen
      expect(await pfadPruefen("/orte/capitol-theater")).toEqual({ art: "weiter" }); // noch gemerkt
      await new Promise((r) => setTimeout(r, 2));
      orteZwischenspeicherVerwerfen();
      await new Promise((r) => setTimeout(r, 2));
      expect(await pfadPruefen("/orte/capitol-theater")).toEqual({ art: "umleiten", ziel: "/orte" });
    } finally {
      vi.unstubAllGlobals();
      for (const [k, v] of [["SUPABASE_URL", alt.url], ["SUPABASE_KEY", alt.key]] as const) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      speicherLeeren();
    }
  });
});

describe("Orte-Liste: Wert und Text wie auf der Website (02.12.2026)", () => {
  it("dies.das-Wertung vor dem internen Score, mit Komma", () => {
    expect(ortWert({ typ: "restaurant", qualitaets_score: 10, ddd_wertung: 7.5 })).toEqual({ wert: 7.5, quelle: "wertung", text: "7,5" });
    expect(ortWert({ typ: "kneipe", qualitaets_score: 8, ddd_wertung: 8 })).toEqual({ wert: 8, quelle: "wertung", text: "8,0" });
    expect(ortWert({ typ: "cafe", qualitaets_score: 7, ddd_wertung: "6.7" }).text).toBe("6,7");
  });
  it("Club- und Spielplatz-Score je Art, sonst der interne Score", () => {
    expect(ortWert({ typ: "club", qualitaets_score: 4, club_gesamt: 7.83 })).toMatchObject({ quelle: "club", text: "7,8" });
    expect(ortWert({ typ: "spielplatz", qualitaets_score: null, sp_score: 6.4 })).toMatchObject({ quelle: "spielplatz", text: "6,4" });
    expect(ortWert({ typ: "restaurant", qualitaets_score: 9, club_gesamt: 5, sp_score: 3 })).toMatchObject({ quelle: "score", text: "9" });
    expect(ortWert({ typ: "spielstaette", qualitaets_score: null })).toEqual({ wert: null, quelle: "score", text: "–" });
    expect(wertText(7, "score")).toBe("7");
  });
  it("Text: Spielplätze im Spielplatz-Profil, sonst beschreibung", () => {
    expect(ortHatText("spielplatz", null, "Großer Abenteuerspielplatz mit Wasserlauf.")).toBe(true);
    expect(ortHatText("spielplatz", "irgendwas", "  ")).toBe(false);
    expect(ortHatText("restaurant", "Gemütlich in Heerdt.", null)).toBe(true);
    expect(ortHatText("restaurant", "", "Text")).toBe(false);
  });
});

describe("Foto-Markierungen des Erneuerungs-Jobs (09.12.2026)", () => {
  const m = (rolle: string, name?: string) => ({ [rolle]: { datum: "2026-12-14", grund: "kein ähnliches Bild (bester Abstand 110)", ...(name ? { name } : {}) } });

  it("gilt, solange das markierte Foto noch gespeichert ist", () => {
    const r = fotoMarkierungen({ markierung: m("titel", "places/a/photos/1"), titel_name: "places/a/photos/1", zweit_name: null, bild_url: null });
    expect(r.offen).toEqual([{ rolle: "titel", datum: "2026-12-14", grund: "kein ähnliches Bild (bester Abstand 110)", art: "nicht mehr unter den 10", sichtbar_bis: "2026-12-28" }]);
    expect(r.erledigt).toBe(0);
  });

  it("ist nach einer Neuwahl erledigt (anderer Name oder eigenes Bild)", () => {
    expect(fotoMarkierungen({ markierung: m("titel", "places/a/photos/1"), titel_name: "places/a/photos/2", zweit_name: null, bild_url: null })).toEqual({ offen: [], erledigt: 1 });
    expect(fotoMarkierungen({ markierung: m("titel", "places/a/photos/1"), titel_name: "places/a/photos/1", zweit_name: null, bild_url: "https://x.de/a.jpg" })).toEqual({ offen: [], erledigt: 1 });
    expect(fotoMarkierungen({ markierung: m("zweit", "places/a/photos/9"), titel_name: null, zweit_name: null, bild_url: null })).toEqual({ offen: [], erledigt: 1 });
  });

  it("Bildadresse mit key= zählt nicht als eigenes Bild", () => {
    const r = fotoMarkierungen({ markierung: m("titel", "n"), titel_name: "n", zweit_name: null, bild_url: "https://maps.googleapis.com/x?key=abc" });
    expect(r.offen).toHaveLength(1);
  });

  it("beide Rollen, fehlerhafte Werte und leere Markierung", () => {
    const r = fotoMarkierungen({
      markierung: { titel: { name: "t", datum: "kaputt", grund: "" }, zweit: { name: "z", datum: "2026-12-14", grund: "x".repeat(300) } },
      titel_name: "t",
      zweit_name: "z",
      bild_url: null,
    });
    expect(r.offen.map((o) => o.rolle)).toEqual(["titel", "zweit"]);
    expect(r.offen[0]).toMatchObject({ datum: null, grund: "ohne Angabe" });
    expect(r.offen[1].grund).toHaveLength(200);
    expect(fotoMarkierungen({ markierung: null, titel_name: "t", zweit_name: null, bild_url: null })).toEqual({ offen: [], erledigt: 0 });
    expect(fotoMarkierungen({ markierung: ["titel"], titel_name: "t", zweit_name: null, bild_url: null })).toEqual({ offen: [], erledigt: 0 });
  });

  it("„lädt nicht mehr“: Art aus der Grund-Tabelle, ohne „sichtbar bis“ (Plan Fingerabdruck S5)", () => {
    const r = fotoMarkierungen({
      markierung: { titel: { name: "t", datum: "2026-12-14", grund: "altes Foto lädt nicht mehr – Bildvergleich unmöglich" } },
      titel_name: "t", zweit_name: null, bild_url: null,
    });
    expect(r.offen).toEqual([{ rolle: "titel", datum: "2026-12-14", grund: "altes Foto lädt nicht mehr – Bildvergleich unmöglich", art: "lädt nicht mehr", sichtbar_bis: null }]);
  });

  it("Zusatzbilder weitere:n (Plan S4, N8): gelten über die Namen aus bilder_weitere", () => {
    const weitere = [
      { art: "eigen", bild_url: "/ort-bilder/x.webp" },
      { art: "google", google_foto: { name: "places/a/photos/w1", abdruck: { v: 2, hex: "0".repeat(64) } } },
      { art: "google", google_foto: { name: "places/a/photos/w2" } },
    ];
    expect(weitereNamen(weitere)).toEqual([null, "places/a/photos/w1", "places/a/photos/w2"]);
    expect(weitereNamen(null)).toEqual([]);
    const markierung = {
      "weitere:2": { name: "places/a/photos/w2", datum: "2027-01-01", grund: "lädt nicht mehr" },
      "weitere:1": { name: "places/a/photos/w1", datum: "2027-01-01", grund: "nicht mehr unter den 10" },
      "weitere:0": { name: "places/a/photos/alt", grund: "lädt nicht mehr" },   // Bild inzwischen eigenes → erledigt
      "weitere:x": { name: "y" },                                                  // unbekannte Rolle: ignoriert
    };
    const r = fotoMarkierungen({ markierung, titel_name: null, zweit_name: null, bild_url: null, weitere_namen: weitereNamen(weitere) });
    expect(r.offen.map((o) => [o.rolle, o.art])).toEqual([["weitere:1", "nicht mehr unter den 10"], ["weitere:2", "lädt nicht mehr"]]);
    expect(r.erledigt).toBe(1);
    // ohne Namen (alte Aufrufer) zählen Zusatz-Markierungen nicht als offen
    expect(fotoMarkierungen({ markierung, titel_name: null, zweit_name: null, bild_url: null }).offen).toEqual([]);
    expect(fotoCockpit([{ markierung, titel_name: null, zweit_name: null, bild_url: null, weitere_namen: weitereNamen(weitere) }]))
      .toEqual({ orte: 1, ausgeblendet: 1, sichtbar_bis: "2027-01-15" });
    expect(["titel", "zweit", "weitere:0", "weitere:3"].map((r) => fotoRolleText(r as never))).toEqual(["Titelbild", "Essens-/Getränkebild", "Zusatzbild 1", "Zusatzbild 4"]);
  });
});
