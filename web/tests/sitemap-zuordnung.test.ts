// Plan docs/plan-sitemap-indexierung-2026-12-11.md: reine Bausteine der Sitemap – Reihen-Zählung (E5, Schritt 2),
// Zuordnung der Events (E3, E3a, E4, Schritt 3), XML (E6, E11) und die Feldliste des lastmod-Triggers (E8, Schritt 4).
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EXTRAS_FELDER } from "@/lib/orte";
import {
  eventKandidaten, eventsZuordnen, indexXml, inhaltsDatum, juengstesOrt, nachTermin, reihenTermine, urlsetXml,
  type SitemapEintrag,
} from "@/lib/sitemap";
import type { DddEvent } from "@/lib/typen";
import { ev } from "./hilfen";

const HEUTE = "2026-12-12";
const tag = (n: number) => {
  const d = new Date(`${HEUTE}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const reihe = (slug: string) => ({ slug, titel: slug });
/** Ausblick-Merkmal für die Tests: Titel beginnt mit „Groß“ */
const istAusblick = (e: DddEvent) => e.titel.startsWith("Groß");

/** Zuordnung wie in der Sitemap: Pool = Tag 0–60 (+ laufende), Fernpool = Tag 61–365. */
function zuordnen(alle: DddEvent[], nahTage?: number) {
  const nah = alle.filter((e) => e.datum <= tag(60));
  const fern = alle.filter((e) => e.datum > tag(60));
  const kandidaten = eventKandidaten(nah, fern);
  const reihenZahl = reihenTermine(kandidaten, HEUTE);
  const z = eventsZuordnen({ kandidaten, nahIds: new Set(nah.map((e) => e.id)), heute: HEUTE, istAusblick, reihenZahl, nahTage });
  return { events: z.events.map((e) => e.id), ausblick: z.ausblick.map((e) => e.id), reihenZahl };
}

describe("Reihen-Zählung (E5, Schritt 2)", () => {
  const termine = (n: number, slug = "r", extra: Partial<DddEvent> = {}) =>
    Array.from({ length: n }, (_, i) => ev({ id: `${slug}${i}`, titel: "Comedy", datum: tag(i + 1), reihe: reihe(slug), ...extra }));

  it("zählt kommende Termine; 2 bleiben unter, 3 erreichen die Schwelle", () => {
    expect(reihenTermine(termine(2), HEUTE).get("r")).toBe(2);
    expect(reihenTermine(termine(3), HEUTE).get("r")).toBe(3);
  });

  it("mehrere Uhrzeiten am selben Tag zählen einmal", () => {
    const tagA = [ev({ id: "a1", titel: "Comedy", datum: tag(1), uhrzeit: "18:00", reihe: reihe("r") }),
      ev({ id: "a2", titel: "Comedy", datum: tag(1), uhrzeit: "21:00", reihe: reihe("r") })];
    expect(reihenTermine([...tagA, ...termine(1, "r")], HEUTE).get("r")).toBe(1);
  });

  it("abgesagte und abgelaufene Termine zählen nicht", () => {
    const liste = [...termine(2), ev({ id: "x", titel: "Comedy", datum: tag(5), reihe: reihe("r"), abgesagt: true }),
      ev({ id: "alt", titel: "Comedy", datum: tag(-3), reihe: reihe("r") })];
    expect(reihenTermine(liste, HEUTE).get("r")).toBe(2);
  });

  it("Termin an Tag 400 zählt nicht (nicht im Pool ∪ Fernpool)", () => {
    const k = eventKandidaten(termine(2), []); // Tag 400 wird gar nicht geladen
    expect(reihenTermine(k, HEUTE).get("r")).toBe(2);
  });

  it("dieselbe Reihe kommt mit 3 Terminen hinein und fällt mit 2 heraus (kein gespeicherter Zustand)", () => {
    expect(zuordnen(termine(3)).events).toEqual(["r0"]);
    expect(zuordnen(termine(2)).events).toEqual(["r0", "r1"]);
  });
});

describe("Zuordnung der Events (E3, E3a, E4, Schritt 3)", () => {
  it("Ausblick-Event an Tag 90 in `ausblick`, normales Event an Tag 90 nirgends, normales an Tag 40 in `events`", () => {
    const z = zuordnen([
      ev({ id: "gross90", titel: "Groß 90", datum: tag(90) }),
      ev({ id: "normal90", datum: tag(90) }),
      ev({ id: "normal40", datum: tag(40) }),
    ]);
    expect(z.ausblick).toEqual(["gross90"]);
    expect(z.events).toEqual(["normal40"]);
  });

  it("Grenze Tag 60/61", () => {
    const z = zuordnen([ev({ id: "t60", datum: tag(60) }), ev({ id: "t61", datum: tag(61) }), ev({ id: "t0", datum: tag(0) })]);
    expect(z.events).toEqual(["t0", "t60"]);
  });

  it("laufende Ausstellung (gestern bis in 3 Wochen) in `events`", () => {
    expect(zuordnen([ev({ id: "lauf", datum: tag(-1), datum_bis: tag(21) })]).events).toEqual(["lauf"]);
  });

  it("Ausblick-Event an Tag 10 nur in `ausblick`, nicht in `events` (S4)", () => {
    const z = zuordnen([ev({ id: "gross10", titel: "Groß 10", datum: tag(10) })]);
    expect(z.ausblick).toEqual(["gross10"]);
    expect(z.events).toEqual([]);
  });

  it("Reihe mit 5 Terminen → nur der erste in `events`; Reihe mit 2 Terminen → beide", () => {
    const fuenf = Array.from({ length: 5 }, (_, i) => ev({ id: `f${i}`, titel: "Tour", datum: tag(i + 2), reihe: reihe("tour") }));
    const zwei = Array.from({ length: 2 }, (_, i) => ev({ id: `z${i}`, titel: "Lesung", datum: tag(i + 2), reihe: reihe("lesung") }));
    expect(zuordnen([...fuenf, ...zwei]).events).toEqual(["f0", "z0", "z1"]);
  });

  it("nächster Termintag mit mehreren Uhrzeiten: früheste Uhrzeit, ohne Uhrzeit zuletzt (F-S5)", () => {
    const liste = [
      ev({ id: "ohne", titel: "Tour", datum: tag(2), uhrzeit: null, reihe: reihe("tour") }),
      ev({ id: "spaet", titel: "Tour", datum: tag(2), uhrzeit: "18:00", reihe: reihe("tour") }),
      ev({ id: "frueh", titel: "Tour", datum: tag(2), uhrzeit: "10:00", reihe: reihe("tour") }),
      ev({ id: "t3", titel: "Tour", datum: tag(3), reihe: reihe("tour") }),
      ev({ id: "t4", titel: "Tour", datum: tag(4), reihe: reihe("tour") }),
    ];
    expect(zuordnen(liste).events).toEqual(["frueh"]);
    expect([...liste].sort(nachTermin).map((e) => e.id)).toEqual(["frueh", "spaet", "ohne", "t3", "t4"]);
  });

  it("Ausblick-Reihe mit 5 Terminen → alle in `ausblick`", () => {
    const liste = Array.from({ length: 5 }, (_, i) => ev({ id: `g${i}`, titel: "Groß Musical", datum: tag(70 + i), reihe: reihe("musical") }));
    const z = zuordnen(liste);
    expect(z.ausblick).toEqual(["g0", "g1", "g2", "g3", "g4"]);
    expect(z.events).toEqual([]);
  });

  it("Reihe mit 3 Terminen ab Tag 70 ohne Ausblick → kein Termin, nur die Reihe (S3)", () => {
    const liste = Array.from({ length: 3 }, (_, i) => ev({ id: `s${i}`, titel: "Saison", datum: tag(70 + i), reihe: reihe("saison") }));
    const z = zuordnen(liste);
    expect(z.events).toEqual([]);
    expect(z.ausblick).toEqual([]);
    expect(z.reihenZahl.get("saison")).toBe(3);
  });

  it("gemischte Reihe (2 Ausblick-, 3 andere Termine): 2 in `ausblick`, der nächste andere in `events`", () => {
    const liste = [
      ev({ id: "g1", titel: "Groß Gala", datum: tag(3), reihe: reihe("mix") }),
      ev({ id: "g2", titel: "Groß Gala", datum: tag(4), reihe: reihe("mix") }),
      ev({ id: "n1", titel: "Gala", datum: tag(5), reihe: reihe("mix") }),
      ev({ id: "n2", titel: "Gala", datum: tag(6), reihe: reihe("mix") }),
      ev({ id: "n3", titel: "Gala", datum: tag(7), reihe: reihe("mix") }),
    ];
    const z = zuordnen(liste);
    expect(z.ausblick).toEqual(["g1", "g2"]);
    expect(z.events).toEqual(["n1"]);
  });

  it("abgesagtes und abgelaufenes Event nirgends; Event ohne Slug nirgends", () => {
    const z = zuordnen([
      ev({ id: "abgesagt", datum: tag(3), abgesagt: true }),
      ev({ id: "abgesagt-gross", titel: "Groß", datum: tag(80), abgesagt: true }),
      ev({ id: "vorbei", datum: tag(-5), datum_bis: tag(-1) }),
      ev({ id: "ohne-slug", datum: tag(3), slug: null }),
    ]);
    expect(z.events).toEqual([]);
    expect(z.ausblick).toEqual([]);
  });

  it("jedes Event höchstens einmal, auch wenn es in Pool und Fernpool steht", () => {
    const e = ev({ id: "doppelt", datum: tag(5) });
    const k = eventKandidaten([e], [e]);
    const z = eventsZuordnen({ kandidaten: k, nahIds: new Set(["doppelt"]), heute: HEUTE, istAusblick, reihenZahl: reihenTermine(k, HEUTE) });
    expect(z.events.map((x) => x.id)).toEqual(["doppelt"]);
  });

  it("EVENTS_NAH_TAGE kleiner (28): Tag 40 fällt heraus, laufende bleiben", () => {
    const z = zuordnen([ev({ id: "t40", datum: tag(40) }), ev({ id: "lauf", datum: tag(-1), datum_bis: tag(50) })], 28);
    expect(z.events).toEqual(["lauf"]);
  });
});

describe("lastmod (E8, Schritt 4)", () => {
  it("Event: inhalt_geaendert_am, ohne die Spalte erstellt_am", () => {
    expect(inhaltsDatum({ inhalt_geaendert_am: "2026-12-10T10:00:00Z", erstellt_am: "2026-11-01T10:00:00Z" })).toBe("2026-12-10T10:00:00Z");
    expect(inhaltsDatum({ inhalt_geaendert_am: null, erstellt_am: "2026-11-01T10:00:00Z" })).toBe("2026-11-01T10:00:00Z");
  });

  it("Ort ohne inhalt_geaendert_am: kein lastmod, auch wenn aktualisiert_am gesetzt ist", () => {
    expect(juengstesOrt([{ inhalt_geaendert_am: null, aktualisiert_am: "2026-12-09T10:00:00Z" } as { inhalt_geaendert_am: null }])).toBeUndefined();
    expect(juengstesOrt([{ inhalt_geaendert_am: "2026-12-01T10:00:00Z" }, { inhalt_geaendert_am: "2026-12-05T10:00:00Z" }])?.toISOString())
      .toBe("2026-12-05T10:00:00.000Z");
  });

  it("Feldliste des Triggers deckt die sichtbaren Felder aus web/lib/orte.ts ab", () => {
    // Gültige Fassung der Trigger-Funktion: seit S7 des Fingerabdruck-Plans (01.01.2027) die Datei mit Foto-Vergleich
    const sql = readFileSync(path.resolve(__dirname, "../../database/sitemap_lastmod_fotos_2027-01-01.sql"), "utf8");
    const liste = (name: string) =>
      (sql.match(new RegExp(`${name} TEXT\\[\\] := ARRAY\\[([^\\]]*)\\]`))?.[1] ?? "").split(",").map((s) => s.trim().replace(/'/g, "")).filter(Boolean);
    const extras = liste("extras_felder");
    // Bewusst nicht im Trigger: Scores und Google-Typ (ändern sich ohne sichtbare Änderung); spielplatz und
    // weihnachtsmarkt vergleicht der Trigger eigens ohne ihren score (ohne_score); dauerhaft_geschlossen nimmt den Ort
    // ganz aus der Sitemap (lib/clubs.ts istGeschlossen), sein lastmod zählt dort nicht (23.12.2026)
    // google_foto und bild_zweit vergleicht er eigens über das sichtbare Foto (google_foto_gleich, bild_zweit_gleich)
    const ausgenommen = new Set(["vorab_score", "club_score", "google_primaertyp", "spielplatz", "weihnachtsmarkt", "dauerhaft_geschlossen", "google_foto", "bild_zweit", "foto_neu_waehlen"]);
    expect(EXTRAS_FELDER.filter((k) => !ausgenommen.has(k) && !extras.includes(k))).toEqual([]);
    expect(sql).toMatch(/ohne_score\(n -> 'extras' -> 'spielplatz'\)/);
    expect(sql).toMatch(/ohne_score\(n -> 'extras' -> 'weihnachtsmarkt'\)/);
    expect(sql).toContain("google_foto_gleich(n -> 'extras' -> 'google_foto', o -> 'extras' -> 'google_foto')");
    expect(sql).toContain("bild_zweit_gleich(n -> 'extras' -> 'bild_zweit', o -> 'extras' -> 'bild_zweit')");
  });
});

describe("XML (E6, E11)", () => {
  const eintraege: SitemapEintrag[] = [
    { url: "https://diesdas.events/event/musik/a&b", lastmod: new Date("2026-12-10T10:00:00Z"), bilder: ["https://diesdas.events/x.webp?v=1&w=2"] },
    { url: "https://diesdas.events/ohne" },
  ];

  it("ohne changefreq und priority, mit escapeten Adressen und ISO-lastmod in UTC", () => {
    const xml = urlsetXml(eintraege);
    expect(xml).not.toContain("<changefreq>");
    expect(xml).not.toContain("<priority>");
    expect(xml).toContain("<loc>https://diesdas.events/event/musik/a&amp;b</loc>");
    expect(xml).toContain("<image:loc>https://diesdas.events/x.webp?v=1&amp;w=2</image:loc>");
    expect(xml).toContain("<lastmod>2026-12-10T10:00:00.000Z</lastmod>");
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  });

  it("Index mit allen Teilen, lastmod nur wo vorhanden", () => {
    const xml = indexXml("https://diesdas.events", [{ gruppe: "guides", lastmod: new Date("2026-12-01T00:00:00Z") }, { gruppe: "events" }]);
    expect(xml).toContain("<sitemapindex");
    expect(xml).toContain("<loc>https://diesdas.events/sitemaps/guides.xml</loc>");
    expect(xml).toContain("<loc>https://diesdas.events/sitemaps/events.xml</loc>");
    expect(xml.match(/<lastmod>/g)).toHaveLength(1);
  });
});
