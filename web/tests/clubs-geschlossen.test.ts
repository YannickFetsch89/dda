// Dauerhaft geschlossene Clubs (extras.dauerhaft_geschlossen, Auftraggeber 23.12.2026, QUEENZ Club):
// Detailseite bleibt erreichbar (noindex), aus Liste, Stadtteilseiten und Sitemap fällt der Club.
import { describe, expect, it, vi } from "vitest";
import type { DddOrt } from "@/lib/typen";

function ort(name: string, extras: Record<string, unknown>): DddOrt {
  return {
    id: name, name, slug: name.toLowerCase().replace(/\s+/g, "-"), typ: "club", untertitel: null, beschreibung: "Club-Text",
    highlight: null, adresse: null, stadtteil: "Stadtmitte", latitude: null, longitude: null, bild_url: null,
    bild_attribution: null, tags: [], preis_niveau: null, oeffnungszeiten: null, webseite: null, telefon: null, instagram: null,
    google_place_id: null, google_rating: 4.2, google_bewertungen_anzahl: 300, qualitaets_score: 8, extras, sortierung: 0,
    erstellt_am: null, aktualisiert_am: null,
  };
}
const profil = { passt: true, unterart: "club", genres: [{ wert: "Techno", anteil: "haupt" }], formate: [], zusatz_events: [], fakten: {} };
const grund = { club: profil, club_score: { gesamt: 8, programm: 8 }, club_freigegeben: "2026-11-11" };
const OFFEN = ort("Salon", grund);
const ZU = ort("Queenz", { ...grund, dauerhaft_geschlossen: "2026-12-23" });

vi.mock("@/lib/orte", () => ({
  clubOrteLaden: async () => [OFFEN, ZU],
  clubOrteLadenMitStatus: async () => ({ liste: [OFFEN, ZU], fehler: false }),
  orteLadenMitStatus: async () => ({ liste: [], fehler: false }),
}));
vi.mock("@/lib/spielplaetze-daten", () => ({ spielplaetzeLadenMitStatus: async () => ({ liste: [], fehler: false }) }));

describe("dauerhaft geschlossene Clubs", () => {
  it("das Feld wird aus der Datenbank mitgeladen (EXTRAS_FELDER)", async () => {
    // Fehler vom 23.12.2026: Feld fehlte in der Liste → live kam es nie an. Echte Liste, nicht die gemockte.
    const { EXTRAS_FELDER, SPALTEN_MIT_EXTRAS } = await vi.importActual<typeof import("@/lib/orte")>("@/lib/orte");
    expect(EXTRAS_FELDER).toContain("dauerhaft_geschlossen");
    expect(SPALTEN_MIT_EXTRAS).toContain("x_dauerhaft_geschlossen:extras->dauerhaft_geschlossen");
  });

  it("bleiben sichtbar (eigene Seite), sind aber nie indexierbar", async () => {
    const { clubIndexierbar, istGeschlossen, istSichtbarerClub } = await import("@/lib/clubs");
    expect(istGeschlossen(ZU)).toBe(true);
    expect(istGeschlossen(OFFEN)).toBe(false);
    expect(istSichtbarerClub(ZU)).toBe(true);
    expect(clubIndexierbar(ZU)).toBe(false);
    expect(clubIndexierbar(OFFEN)).toBe(true);
  });

  it("fehlen in Liste und Stadtteilseiten, die Detailseite findet sie", async () => {
    const { clubLaden, clubsLaden } = await import("@/lib/clubs-daten");
    const { hubOrteMitStatus } = await import("@/lib/guide-stadtteile");
    expect((await clubsLaden()).map((o) => o.name)).toEqual(["Salon"]);
    expect((await hubOrteMitStatus("clubs")).liste.map((o) => o.name)).toEqual(["Salon"]);
    expect((await clubLaden("queenz"))?.name).toBe("Queenz");
    expect(await clubLaden("gibt-es-nicht")).toBeNull();
  });

  it("nur ein Text als Datum zählt (kein true, keine Zahl)", async () => {
    const { istGeschlossen } = await import("@/lib/clubs");
    expect(istGeschlossen(ort("A", { ...grund, dauerhaft_geschlossen: true }))).toBe(false);
    expect(istGeschlossen(ort("B", { ...grund, dauerhaft_geschlossen: null }))).toBe(false);
  });
});
