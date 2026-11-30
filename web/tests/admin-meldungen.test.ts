// Tests zu Stufe 5b (Plan docs/plan-admin-dashboard-2026-11-23.md, 4.10): Meldungen freigeben
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BESCHREIBUNG_MAX, duplikatKandidaten, eventKennung, freigabePruefen, kuerzen, slugErzeugen, slugMitSuffix, stadtteilAusAdresse, type DuplikatEvent } from "@/lib/admin/meldungen";

// Gemeinsame Prüfliste mit tests/test_admin_5b.py (pipeline/slug_generator.py)
const FIXTURE = JSON.parse(readFileSync(join(__dirname, "..", "..", "tests", "fixtures", "slugs.json"), "utf-8")) as {
  slugs: { titel: string; ort: string; datum: string; slug: string }[];
  suffix: { basis: string; vergeben: string[]; slug: string }[];
};

describe("Slug wie in Python", () => {
  it.each(FIXTURE.slugs)("$titel", (f) => {
    expect(slugErzeugen(f.titel, f.ort, f.datum)).toBe(f.slug);
  });
  it("Suffixe", () => {
    for (const f of FIXTURE.suffix) expect(slugMitSuffix(f.basis, new Set(f.vergeben))).toBe(f.slug);
  });
});

describe("Freigabe", () => {
  const gut = { titel: "Konzert im Park", kategorie: "musik", datum: "2026-12-01", ort: "Volksgarten", beschreibung: "Ein schönes Konzert unter freiem Himmel." };
  it("Pflichtfelder und Formate", () => {
    expect(freigabePruefen(gut).ok).toBe(true);
    expect(freigabePruefen({ ...gut, beschreibung: "kurz" }).ok).toBe(false);
    expect(freigabePruefen({ ...gut, kategorie: "quatsch" }).ok).toBe(false);
    expect(freigabePruefen({ ...gut, datum_bis: "2026-11-01" }).ok).toBe(false);
    expect(freigabePruefen({ ...gut, uhrzeit: "25:00" }).ok).toBe(false);
    expect(freigabePruefen({ ...gut, link: "javascript:alert(1)" }).ok).toBe(false);
  });
  it("Stadtteil aus der PLZ, Beschreibung gekürzt", () => {
    expect(stadtteilAusAdresse("Fichtenstraße 40, 40233 Düsseldorf")).toBeTruthy();
    expect(stadtteilAusAdresse("Hauptstraße 1, 41460 Neuss")).toBeNull();
    const lang = "Satz eins ist hier. ".repeat(30);
    expect(kuerzen(lang, 300).length).toBeLessThanOrEqual(300);
    expect(kuerzen(lang, 300).endsWith(".")).toBe(true);
  });
  it("Beschreibung: keine 300-Zeichen-Grenze mehr, Absätze bleiben (26.11.2026)", () => {
    const text = "Erster Absatz mit   doppelten Leerzeichen.\r\n\r\n\r\nZweiter Absatz.\n- Punkt eins\n- Punkt zwei";
    expect(kuerzen(text)).toBe("Erster Absatz mit doppelten Leerzeichen.\n\nZweiter Absatz.\n- Punkt eins\n- Punkt zwei");
    const mittel = "Ein ganz normaler Satz über das Event. ".repeat(30); // gut 1.100 Zeichen
    expect(kuerzen(mittel)).toBe(mittel.trim());
    expect(BESCHREIBUNG_MAX).toBe(2000);
    const zuLang = "Satz eins ist hier.\n".repeat(150); // 3.000 Zeichen
    const gekuerzt = kuerzen(zuLang);
    expect(gekuerzt.length).toBeLessThanOrEqual(BESCHREIBUNG_MAX);
    expect(gekuerzt.endsWith(".")).toBe(true);
    expect(gekuerzt).toContain("\n");
  });
});

describe("Mögliche Duplikate (30.11.2026)", () => {
  const ev = (o: Partial<DuplikatEvent>): DuplikatEvent => ({
    id: "e1", titel: "", datum: "2026-12-05", datum_bis: null, uhrzeit: null, ort: null, slug: "s", kategorie: "musik", ...o,
  });
  it("RAVEMANIA: gleicher Titel in anderer Schreibweise, gleicher Tag", () => {
    const bestand = [
      ev({ id: "rave", titel: "RAVEMANIA // Winter Wonderland Rave", ort: "Kulturschlachthof R25" }),
      ev({ id: "anders", titel: "Weihnachtskonzert", ort: "Tonhalle" }),
    ];
    const k = duplikatKandidaten({ titel: "RAVEMANIA // WINTER WONDERLAND RAVE", datum: "2026-12-05", ort: "Kulturschlachthof" }, bestand);
    expect(k.map((e) => e.id)).toEqual(["rave"]);
  });
  it("anderer Tag ist kein Duplikat, laufendes Event mit Zeitraum schon", () => {
    const m = { titel: "Weihnachtsschatzsuche Altstadt", datum: "2026-12-10", ort: "Marktplatz" };
    expect(duplikatKandidaten(m, [ev({ titel: "Weihnachtsschatzsuche Altstadt", datum: "2026-12-11" })])).toEqual([]);
    expect(duplikatKandidaten(m, [ev({ titel: "Deine Weihnachtsschatzsuche in der Altstadt", datum: "2026-11-25", datum_bis: "2027-01-12" })])).toHaveLength(1);
  });
  it("nur ein Allerweltswort gemeinsam reicht nicht, mit gleichem Ort schon", () => {
    const m = { titel: "Winter Party Spezial", datum: "2026-12-05", ort: "Zakk" };
    expect(duplikatKandidaten(m, [ev({ titel: "Jazz am Abend mit Party", ort: "Tonhalle" })])).toEqual([]);
    expect(duplikatKandidaten(m, [ev({ titel: "Winter Disco", ort: "zakk Düsseldorf" })])).toHaveLength(1);
  });
  it("Event-Adresse oder ID aus der Eingabe", () => {
    expect(eventKennung("https://diesdas.events/event/sonstiges/ravemania-winter-wonderland-rave-kulturschlachthof-r25-2026-12-05")).toEqual({
      slug: "ravemania-winter-wonderland-rave-kulturschlachthof-r25-2026-12-05",
    });
    expect(eventKennung(" 4781130E-E537-402B-8D6F-B980E6A3B766 ")).toEqual({ id: "4781130e-e537-402b-8d6f-b980e6a3b766" });
    expect(eventKennung("https://diesdas.events/event/4781130e-e537-402b-8d6f-b980e6a3b766?x=1")).toEqual({ id: "4781130e-e537-402b-8d6f-b980e6a3b766" });
    expect(eventKennung("<script>")).toBeNull();
  });
});
