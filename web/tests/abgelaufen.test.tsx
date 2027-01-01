import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { gleicherOrt, istAbgelaufen, kommendeEmpfehlungen, MAX_EMPFEHLUNGEN, ortSchluessel } from "@/lib/abgelaufen";
import { AbgelaufenHinweis } from "@/components/abgelaufen-hinweis";
import { ev } from "./hilfen";

const HEUTE = "2026-11-05";

describe("istAbgelaufen", () => {
  it("eintägiges Event von gestern ist abgelaufen", () => {
    expect(istAbgelaufen({ datum: "2026-11-04", datum_bis: null }, HEUTE)).toBe(true);
  });
  it("Event von heute gilt bis Tagesende als laufend (auch wenn die Uhrzeit vorbei ist)", () => {
    expect(istAbgelaufen({ datum: HEUTE, datum_bis: null }, HEUTE)).toBe(false);
  });
  it("zukünftiges Event ist nicht abgelaufen", () => {
    expect(istAbgelaufen({ datum: "2026-12-01", datum_bis: null }, HEUTE)).toBe(false);
  });
  it("mehrtägiges Event zählt ab dem Enddatum", () => {
    expect(istAbgelaufen({ datum: "2026-10-01", datum_bis: HEUTE }, HEUTE)).toBe(false);
    expect(istAbgelaufen({ datum: "2026-10-01", datum_bis: "2026-12-31" }, HEUTE)).toBe(false);
    expect(istAbgelaufen({ datum: "2026-10-01", datum_bis: "2026-11-04" }, HEUTE)).toBe(true);
  });
  it("Jahreswechsel und Monatsgrenzen", () => {
    expect(istAbgelaufen({ datum: "2026-12-31", datum_bis: null }, "2027-01-01")).toBe(true);
    expect(istAbgelaufen({ datum: "2026-10-31", datum_bis: null }, "2026-11-01")).toBe(true);
  });
});

describe("Hinweis auf der Eventseite", () => {
  it("erscheint bei abgelaufenen Events mit Text und Link", () => {
    const html = renderToStaticMarkup(<AbgelaufenHinweis abgelaufen />);
    expect(html).toContain("Dieses Event hat bereits stattgefunden.");
    expect(html).toContain('href="/entdecken"');
    expect(html).toContain("Aktuelle Events in Düsseldorf entdecken");
  });
  it("erscheint nicht bei kommenden Events", () => {
    expect(renderToStaticMarkup(<AbgelaufenHinweis abgelaufen={false} />)).toBe("");
  });
});

describe("ortSchluessel", () => {
  it("vereinheitlicht Schreibweisen", () => {
    expect(ortSchluessel("ZAKK")).toBe(ortSchluessel("zakk"));
    expect(ortSchluessel("Tonhalle  Düsseldorf!")).toBe("tonhalle");
    expect(ortSchluessel("Düsseldorfer Schauspielhaus")).toBe("düsseldorfer schauspielhaus");
  });
  it("ignoriert zu allgemeine Orte", () => {
    expect(ortSchluessel("Düsseldorf")).toBeNull();
    expect(ortSchluessel("Online")).toBeNull();
  });
});

describe("gleicherOrt", () => {
  it("erkennt Schreibvarianten desselben Orts", () => {
    expect(gleicherOrt("Zentrum für Aktion, Kultur und Kommunikation", "zakk - Zentrum für Aktion, Kultur und Kommunikation")).toBe(true);
    expect(gleicherOrt("zakk – Halle", "zakk – Club")).toBe(true);
    expect(gleicherOrt("Tonhalle (Mendelssohn-Saal)", "Tonhalle")).toBe(true);
  });
  it("verknüpft nicht über allgemeine Teile oder Bindestriche im Namen", () => {
    expect(gleicherOrt("Düsseldorf – Altstadt", "Düsseldorf – Flingern")).toBe(false);
    expect(gleicherOrt("Mendelssohn-Saal", "Robert-Schumann-Saal")).toBe(false);
  });
  it("Raum- oder Viertelangaben allein machen keinen gleichen Ort", () => {
    expect(gleicherOrt("Brauhaus (Altstadt)", "Kneipe – Altstadt")).toBe(false);
    expect(gleicherOrt("FFT – Halle", "zakk – Halle")).toBe(false);
  });
  it("Bindestrich im Ortsnamen und Gegenden als erstes Segment", () => {
    expect(gleicherOrt("NRW-Forum", "NRW Forum")).toBe(true);
    expect(gleicherOrt("Rheinufer – Tonhallenufer", "Rheinufer – Paradiesstrand")).toBe(false);
    expect(gleicherOrt("Medienhafen – Hyatt", "Hyatt Regency")).toBe(false);
    expect(gleicherOrt("Altstadt", "Altstadt")).toBe(true);
  });
  it("Zusatz „Düsseldorf“ und Häuser desselben Theaters", () => {
    expect(gleicherOrt("ZAKK Düsseldorf", "zakk")).toBe(true);
    expect(gleicherOrt("Düsseldorfer Schauspielhaus - D’haus", "Düsseldorfer Schauspielhaus – Großes Haus")).toBe(true);
    expect(gleicherOrt("K20 Grabbeplatz / Kunstsammlung NRW", "Kunstsammlung NRW")).toBe(true);
  });
});

describe("kommendeEmpfehlungen", () => {
  const alt = ev({ id: "alt", titel: "Comedy Night", ort: "zakk", kategorie: "kultur", datum: "2026-11-01" });

  it("priorisiert Reihe > Ort > Kategorie und nimmt nur kommende Events", () => {
    const kandidaten = [
      ev({ id: "kat", titel: "Lesung", ort: "Stadtbücherei", kategorie: "kultur", datum: "2026-11-06" }),
      ev({ id: "ort", titel: "Konzert", ort: "ZAKK", kategorie: "musik", datum: "2026-11-20" }),
      ev({ id: "reihe", titel: "Comedy Night", ort: "zakk", kategorie: "kultur", datum: "2026-12-01" }),
      ev({ id: "vergangen", titel: "Comedy Night", ort: "zakk", kategorie: "kultur", datum: "2026-11-02" }),
    ];
    const ids = kommendeEmpfehlungen(alt, kandidaten, HEUTE).map((e) => e.id);
    expect(ids.slice(0, 3)).toEqual(["reihe", "ort", "kat"]);
    expect(ids).not.toContain("vergangen");
  });

  it("echte Reihen-Zuordnung zählt auch bei abweichendem Titel/Ort als Reihe", () => {
    const reihe = { slug: "comedy-night-zakk", titel: "Comedy Night" };
    const mitReihe = { ...alt, reihe };
    const kandidaten = [
      ev({ id: "ort", titel: "Konzert", ort: "zakk", datum: "2026-11-06" }),
      ev({ id: "reihe", titel: "Comedy Night – Special", ort: "zakk – Halle", datum: "2026-12-01", reihe }),
    ];
    expect(kommendeEmpfehlungen(mitReihe, kandidaten, HEUTE).map((e) => e.id)).toEqual(["reihe", "ort"]);
  });

  it("echte Reihe steht vor Events mit gleichem Titel am gleichen Ort", () => {
    const reihe = { slug: "comedy-night-zakk", titel: "Comedy Night" };
    const gleicherTitel = Array.from({ length: 6 }, (_, i) =>
      ev({ id: `t${i}`, titel: "Comedy Night", ort: "zakk", datum: "2026-11-06" }));
    const spaeter = ev({ id: "reihe", titel: "Comedy Night – Special", ort: "zakk", datum: "2027-01-10", reihe });
    const ids = kommendeEmpfehlungen({ ...alt, reihe }, [...gleicherTitel, spaeter], HEUTE).map((e) => e.id);
    expect(ids[0]).toBe("reihe");
  });

  it("lässt abgesagte Events und das Event selbst weg", () => {
    const kandidaten = [
      ev({ id: "abgesagt", titel: "Comedy Night", ort: "zakk", datum: "2026-12-01", abgesagt: true }),
      { ...alt, datum: "2026-12-05" }, // gleiche ID
    ];
    expect(kommendeEmpfehlungen(alt, kandidaten, HEUTE)).toEqual([]);
  });

  it(`liefert höchstens ${MAX_EMPFEHLUNGEN} Events`, () => {
    const viele = Array.from({ length: 12 }, (_, i) => ev({ id: `k${i}`, kategorie: "kultur", ort: `Ort ${i}`, datum: "2026-11-10" }));
    expect(kommendeEmpfehlungen(alt, viele, HEUTE)).toHaveLength(MAX_EMPFEHLUNGEN);
  });

  it("füllt mit anderen kommenden Events auf, wenn nichts Verwandtes da ist", () => {
    const fremd = [ev({ id: "x", titel: "Yoga", ort: "Rheinpark", kategorie: "sport", datum: "2026-11-08" })];
    expect(kommendeEmpfehlungen(alt, fremd, HEUTE).map((e) => e.id)).toEqual(["x"]);
  });

  it("laufende mehrtägige Events zählen als kommend", () => {
    const laufend = [ev({ id: "ausstellung", kategorie: "kultur", ort: "K20", datum: "2026-10-01", datum_bis: "2027-01-10" })];
    expect(kommendeEmpfehlungen(alt, laufend, HEUTE).map((e) => e.id)).toEqual(["ausstellung"]);
  });
});

// ---------- Nächster Termin (Plan Search-Console-Befunde, Schritt 4, E7) ----------
import { gleicherOrtFuerHinweis, naechsterTermin, terminZeit } from "@/lib/abgelaufen";
import { ev as evN } from "./hilfen";

describe("naechsterTermin (E7)", () => {
  const H = "2027-01-10";
  const alt = evN({ id: "alt", titel: "Jazz Brunch", ort: "zakk", datum: "2027-01-03", reihe: { slug: "jazz-brunch-zakk", titel: "Jazz Brunch" } });
  it("zuerst derselbe Reihen-Slug, frühester Termin", () => {
    const k = [
      evN({ id: "r2", titel: "Jazz Brunch", ort: "zakk", datum: "2027-01-24", reihe: { slug: "jazz-brunch-zakk", titel: "Jazz Brunch" } }),
      evN({ id: "r1", titel: "Jazz Brunch", ort: "zakk", datum: "2027-01-17", reihe: { slug: "jazz-brunch-zakk", titel: "Jazz Brunch" } }),
      evN({ id: "o1", titel: "Anderes", ort: "zakk", datum: "2027-01-11" }),
    ];
    expect(naechsterTermin(alt, k, H)).toEqual({ art: "reihe", e: k[1] });
  });
  it("Reihentermin abgesagt oder nicht im Pool (hinter Tag 60) → gleicher Ort", () => {
    const k = [
      evN({ id: "r1", titel: "Jazz Brunch", ort: "zakk", datum: "2027-01-17", abgesagt: true, reihe: { slug: "jazz-brunch-zakk", titel: "Jazz Brunch" } }),
      evN({ id: "o2", titel: "Konzert", ort: "ZAKK Düsseldorf", datum: "2027-01-12", uhrzeit: "20:00" }),
      evN({ id: "o1", titel: "Lesung", ort: "zakk", datum: "2027-01-12", uhrzeit: "19:00" }),
      evN({ id: "x", titel: "Woanders", ort: "Tonhalle", datum: "2027-01-10" }),
    ];
    const n = naechsterTermin(alt, k, H);
    expect(n?.art).toBe("ort");
    expect(n?.e.id).toBe("o1");
  });
  it("keins von beiden → null (Hinweis zeigt /entdecken)", () => {
    expect(naechsterTermin(alt, [evN({ id: "x", ort: "Tonhalle", datum: "2027-01-12" })], H)).toBeNull();
  });
  it("allgemeiner Ort („Düsseldorf“) verknüpft nicht", () => {
    const e = evN({ id: "a", ort: "Düsseldorf", datum: "2027-01-03" });
    expect(naechsterTermin(e, [evN({ id: "b", ort: "Düsseldorf", datum: "2027-01-12" })], H)).toBeNull();
  });
  it("abgelaufene Kandidaten zählen nicht, laufende mehrtägige schon", () => {
    const e = evN({ id: "a", ort: "K20", datum: "2026-12-01" });
    const k = [
      evN({ id: "vorbei", ort: "K20", datum: "2027-01-05" }),
      evN({ id: "laeuft", ort: "K20", datum: "2026-11-01", datum_bis: "2027-04-11" }),
      evN({ id: "spaeter", ort: "K20", datum: "2027-01-20" }),
    ];
    expect(naechsterTermin(e, k, H)?.e.id).toBe("laeuft");
  });
});

describe("terminZeit", () => {
  const H = "2027-01-10";
  it("eintägig mit und ohne Uhrzeit, mehrtägig, laufend", () => {
    expect(terminZeit({ datum: "2027-01-16", datum_bis: null, uhrzeit: "20:00" }, H)).toBe("Sa 16.01., 20:00 Uhr");
    expect(terminZeit({ datum: "2027-01-16", datum_bis: null, uhrzeit: null }, H)).toBe("Sa 16.01.");
    expect(terminZeit({ datum: "2027-01-16", datum_bis: "2027-02-01", uhrzeit: null }, H)).toBe("ab Sa 16.01.");
    expect(terminZeit({ datum: "2026-11-01", datum_bis: "2027-04-11", uhrzeit: null }, H)).toBe("läuft bis 11.04.");
    expect(terminZeit({ datum: "2026-11-01", datum_bis: "2027-04-11", uhrzeit: null, ende_offen: true }, H)).toBe("läuft, Ende offen");
  });
  it("mehrere Uhrzeiten am Tag wie auf der Karte (Befund 3)", () => {
    expect(terminZeit({ datum: "2027-01-16", datum_bis: null, uhrzeit: "15:00", uhrzeiten: ["15:00", "19:00"] }, H)).toBe(
      "Sa 16.01., diverse Uhrzeiten",
    );
  });
});

describe("Hinweis mit nächstem Termin (E7)", () => {
  const H = "2027-01-10";
  it("Reihe: „Nächster Termin“ mit Link auf den Termin", () => {
    const x = evN({ id: "r1", titel: "Jazz Brunch", kategorie: "musik", slug: "jazz-brunch-2027-01-17", datum: "2027-01-17", uhrzeit: "11:00" });
    const html = renderToStaticMarkup(<AbgelaufenHinweis abgelaufen naechster={{ art: "reihe", e: x }} heute={H} />);
    expect(html).toContain("Nächster Termin:");
    expect(html).toContain('href="/event/musik/jazz-brunch-2027-01-17"');
    expect(html).toContain("So 17.01., 11:00 Uhr");
    expect(html).not.toContain('href="/entdecken"');
  });
  it("Ort: Titel des nächsten Events und Datum", () => {
    const x = evN({ id: "o1", titel: "Lesung im zakk", ort: "zakk", kategorie: "kultur", slug: "lesung", datum: "2027-01-12" });
    const html = renderToStaticMarkup(<AbgelaufenHinweis abgelaufen naechster={{ art: "ort", e: x }} heute={H} />);
    expect(html).toContain("Als Nächstes am selben Ort:");
    expect(html).toContain("Lesung im zakk");
    expect(html).toContain("(Di 12.01.)");
  });
});

describe("gleicherOrtFuerHinweis (Cursor-Prüfung Schritt 4, Befund 1)", () => {
  it("verschiedene Treffpunkte desselben Veranstalters sind nicht derselbe Ort", () => {
    expect(gleicherOrtFuerHinweis("Auf ins Viertel – Treffpunkt Burgpl. 30", "Auf ins Viertel – Treffpunkt Bolkerstraße 56")).toBe(false);
    expect(gleicherOrtFuerHinweis("Auf ins Viertel – Treffpunkt Burgpl. 30", "Auf ins Viertel – Treffpunkt Burgpl. 30")).toBe(true);
  });
  it("Ausweichort „nicht im zakk“ ist nicht das zakk", () => {
    expect(gleicherOrtFuerHinweis("zakk – nicht im zakk", "zakk – Halle")).toBe(false);
    expect(gleicherOrtFuerHinweis("zakk – Halle", "zakk – nicht im zakk")).toBe(false);
    expect(gleicherOrtFuerHinweis("zakk – nicht im zakk", "zakk – nicht im zakk")).toBe(false);
  });
  it("Säle desselben Hauses bleiben derselbe Ort", () => {
    expect(gleicherOrtFuerHinweis("zakk – Halle", "zakk – Club")).toBe(true);
    expect(gleicherOrtFuerHinweis("Düsseldorfer Schauspielhaus – Kleines Haus", "Düsseldorfer Schauspielhaus – Großes Haus")).toBe(true);
    expect(gleicherOrtFuerHinweis("ZAKK Düsseldorf", "zakk")).toBe(true);
  });
  it("naechsterTermin nutzt die strenge Fassung", () => {
    const e = evN({ id: "a", ort: "Auf ins Viertel – Treffpunkt Burgpl. 30", datum: "2026-12-11" });
    const k = [evN({ id: "b", ort: "Auf ins Viertel – Treffpunkt Bolkerstraße 56", datum: "2027-01-09" })];
    expect(naechsterTermin(e, k, "2027-01-01")).toBeNull();
  });
});
