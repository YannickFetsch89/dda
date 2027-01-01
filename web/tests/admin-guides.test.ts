// Tests zu Stufe 3b (Plan docs/plan-admin-dashboard-2026-11-23.md, 4.7): Bilder, Spielplätze, Weihnachtsmärkte, Clubs
import { describe, expect, it } from "vitest";
import {
  clubStand,
  codeBestaetigbar,
  eigenesBildErlaubt,
  fokusAusKlick,
  fotoKennung,
  googleKandidaten,
  placeIdVon,
  spielplatzFreischaltbar,
  spielplatzSperren,
  wmFreischaltbar,
} from "@/lib/admin/guides";
import { stammdatenPruefen } from "@/lib/admin/orte";

const NAME = "places/ChIJp5utnSG2uEcRiEASre9sJes/photos/AV-0GLces6_xqch0t";

describe("Bilder", () => {
  it("Google-Kandidaten: nur gültige Namen, Urheber nur mit https, höchstens 10", () => {
    const fotos = [
      { name: NAME, widthPx: 1440, heightPx: 961, authorAttributions: [{ displayName: "Nataliia Vitiuk", uri: "https://maps.google.com/x" }] },
      { name: "places/x/photos/../böse" },
      { name: `${NAME}b`, authorAttributions: [{ displayName: "X", uri: "javascript:alert(1)" }] },
      ...Array.from({ length: 12 }, (_, i) => ({ name: `${NAME}${i}` })),
    ];
    const k = googleKandidaten({ photos: fotos });
    expect(k).toHaveLength(10);
    expect(k[0]).toEqual({ name: NAME, kennung: null, breite: 1440, hoehe: 961, autor: "Nataliia Vitiuk", autor_url: "https://maps.google.com/x" });
    expect(k[1].autor_url).toBeNull();
    expect(googleKandidaten({})).toEqual([]);
  });

  it("Google-Kandidaten: feste Foto-Kennung aus googleMapsUri (15.12.2026)", () => {
    const uri = "https://www.google.com/maps/place//data=!3m4!1e2!3m2!1sCIHM0ogKEICAgIC6lJGFPQ!2e10!4m2!3m1!1s0x47b8ca19f3281d19:0x1fdef3b10cb619ad";
    expect(googleKandidaten({ photos: [{ name: NAME, googleMapsUri: uri }] })[0].kennung).toBe("CIHM0ogKEICAgIC6lJGFPQ");
    expect(fotoKennung("https://www.google.com/maps/place//data=!3m4!1e2!3m2!1s<b>!2e10")).toBeNull();
    expect(fotoKennung(42)).toBeNull();
  });

  it("eigene Bilder nur unter /ort-bilder", () => {
    expect(eigenesBildErlaubt("/ort-bilder/weihnachtsmaerkte/neusser-weihnachtsmarkt.webp")).toBe(true);
    expect(eigenesBildErlaubt("/ort-bilder/../geheim.webp")).toBe(false);
    expect(eigenesBildErlaubt("/fallback/theater-3.webp")).toBe(false);
    expect(eigenesBildErlaubt("/ort-bilder/orte/x.svg")).toBe(false);
  });

  it("Klick ins Bild → Prozent in 5er-Schritten", () => {
    expect(fokusAusKlick(0, 200)).toBe("0%");
    expect(fokusAusKlick(71, 200)).toBe("35%");
    expect(fokusAusKlick(250, 200)).toBe("100%");
    expect(fokusAusKlick(10, 0)).toBe("50%");
  });
});

describe("Spielplätze (wie score.py freischaltbar)", () => {
  it("sperrende Codes und Bestätigungen", () => {
    expect(spielplatzSperren({ pruefung: ["name_unklar", "access_private", "bezirk_abweichend"], bestaetigt: [] })).toEqual(["name_unklar", "access_private"]);
    expect(spielplatzSperren({ pruefung: ["access_private"], bestaetigt: ["access_private"] })).toEqual([]);
    expect(spielplatzFreischaltbar(false, { pruefung: ["gruppe_gemischt"], bestaetigt: ["gruppe_gemischt"] })).toBe(true);
    expect(spielplatzFreischaltbar(false, { ausgeschlossen: "Schulhof" })).toBe(false);
    expect(spielplatzFreischaltbar(true, {})).toBe(false);
    expect(codeBestaetigbar("kein_stadtteil")).toBe(false);
    expect(codeBestaetigbar("bezirk_abweichend")).toBe(true);
  });
});

describe("Weihnachtsmärkte (wie weihnachtsmaerkte_freischalten.sql)", () => {
  it("Freischalten nur mit Saison (von, bis, Zeiten) und ohne Ausschluss", () => {
    const saisons = { "2026": { von: "2026-11-19", bis: "2026-12-30", zeiten: [{ tage: "mo-so" }] } };
    expect(wmFreischaltbar(false, { saisons })).toBe(true);
    expect(wmFreischaltbar(false, { saisons: { "2026": { von: "2026-11-19", bis: "2026-12-30", zeiten: [] } } })).toBe(false);
    expect(wmFreischaltbar(false, { saisons, ausgeschlossen: "fällt aus" })).toBe(false);
    expect(wmFreischaltbar(true, { saisons })).toBe(false);
  });
});

describe("Clubs", () => {
  it("Stand: im Hub, Profil, Score, Freigabe", () => {
    expect(clubStand({ typ: "club", club: { passt: true }, club_score: { gesamt: 8 }, club_freigegeben: "2026-11-12", auch_club: null, kein_club: null })).toEqual({
      imHub: true,
      profil: true,
      score: 8,
      freigegeben: true,
    });
    expect(clubStand({ typ: "kneipe", club: null, club_score: null, club_freigegeben: null, auch_club: true, kein_club: "Bar" }).imHub).toBe(false);
  });
});

describe("Stammdaten aus CSV-Importen gesperrt (Q6)", () => {
  it("Weihnachtsmarkt und Spielplatz: Name, Adresse, Geo kommen aus der CSV", () => {
    expect(stammdatenPruefen({ name: "Neu" }, "weihnachtsmarkt").ok).toBe(false);
    expect(stammdatenPruefen({ latitude: "51.2", longitude: "6.7" }, "spielplatz").ok).toBe(false);
    expect(stammdatenPruefen({ name: "Neu" }, "kneipe").ok).toBe(true);
  });
});

describe("Nachträge Cursor-Prüfung Stufe 3b", () => {
  it("Bildadresse bekommt die Version ab 1 (erste Bildwahl im Admin, Befund 2)", async () => {
    const { ortBildUrl } = await import("@/lib/orte");
    const ort = (v: unknown) => ({ slug: "x", bild_url: "/ort-bilder/orte/x.webp", extras: { foto_version: v } }) as unknown as import("@/lib/typen").DddOrt;
    expect(ortBildUrl(ort(1))).toBe("/ort-bilder/orte/x.webp?v=1");
    expect(ortBildUrl(ort(undefined))).toBe("/ort-bilder/orte/x.webp");
  });
});

describe("placeIdVon (Plan Fingerabdruck N12/M6)", () => {
  it("Spalte geht vor, sonst extras.spielplatz.google.place_id", () => {
    expect(placeIdVon({ google_place_id: "ChIJspalte123", spielplatz: { google: { place_id: "ChIJextras123" } } })).toBe("ChIJspalte123");
    expect(placeIdVon({ google_place_id: null, spielplatz: { google: { place_id: "ChIJextras123" } } })).toBe("ChIJextras123");
    expect(placeIdVon({ google_place_id: "", extras: { spielplatz: { google: { place_id: "ChIJextras123" } } } })).toBe("ChIJextras123");
  });
  it("ohne oder mit ungültiger Place-ID → null", () => {
    expect(placeIdVon({})).toBeNull();
    expect(placeIdVon({ google_place_id: "kurz" })).toBeNull();
    expect(placeIdVon({ spielplatz: { google: { place_id: "a/b" } } })).toBeNull();
  });
});
