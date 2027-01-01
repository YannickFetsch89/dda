// Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md, S5 + S5b + S5d: Grund-Tabelle (Abschnitt 3, K5), Anzeige bei
// Markierung „lädt nicht mehr“, Cache-Schlüssel je Kennung, Link zum Original.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fotoLaedtNichtMehr, markierungArt, markierungGilt, sichtbarBisCa } from "@/lib/foto-markierung";
import { magazinOrtFoto } from "@/lib/magazin-daten";
import { cacheSchluessel, FEHLSCHLAG_PROFIL, rollenQuelle } from "@/lib/ort-foto-quelle";
import { EXTRAS_FELDER, googleFotoLink, ortBildUrl, ortGoogleFotoLink, ortZweitBildUrl, ortZweitNachweis, titelGoogleFotoWeg, zweitGoogleWeg } from "@/lib/orte";
import type { DddOrt } from "@/lib/typen";

const NAME = "places/ChIJv4tvUTa0uEcR9GZmA2GGQ9M/photos/AV-0GLces6_xqch0t";
const NAME2 = "places/ChIJv4tvUTa0uEcR9GZmA2GGQ9M/photos/NEU-zweiter-Name";
const KENNUNG = "CIHM0ogKEICAgIC6lJGFPQ";
const LAEDT = "altes Foto lädt nicht mehr – Bildvergleich unmöglich";

function ort(extras: Record<string, unknown>, bild_url: string | null = null): DddOrt {
  return { id: "1", slug: "the-eight", name: "The Eight", typ: "club", bild_url, bild_attribution: "Anna", extras } as unknown as DddOrt;
}

describe("Grund-Tabelle (Abschnitt 3, je ein Beispiel je Zeile, K5)", () => {
  const zeilen: [unknown, string][] = [
    ["Foto nicht mehr bei Google (Kennung fehlt in der Liste)", "nicht mehr unter den 10"],
    ["kein ähnliches Bild (bester Abstand 110)", "nicht mehr unter den 10"],
    ["keine Kandidaten", "nicht mehr unter den 10"],
    ["mehrere ähnliche Bilder (Abstände 12/15)", "nicht mehr unter den 10"],
    ["Bild nicht lesbar: cannot identify image file", "nicht mehr unter den 10"],
    [undefined, "nicht mehr unter den 10"],
    ["", "nicht mehr unter den 10"],
    [LAEDT, "lädt nicht mehr"],
    ["Grenze für Bildvergleiche erreicht", "nicht mehr unter den 10"],
    ["ganz neuer Text", "nicht mehr unter den 10"],
    // die drei festen Texte ab S4, auch mit Zusätzen
    ["nicht mehr unter den 10", "nicht mehr unter den 10"],
    ["lädt nicht mehr (HTTP 404)", "lädt nicht mehr"],
    ["keine Place-ID", "keine Place-ID"],
  ];
  it.each(zeilen)("%s → %s", (grund, art) => expect(markierungArt(grund)).toBe(art));

  it("gleiche Tabelle wie in Python (scraper/orte/foto_markierung.py)", () => {
    const py = readFileSync(join(__dirname, "..", "..", "scraper", "orte", "foto_markierung.py"), "utf8");
    for (const t of ["nicht mehr unter den 10", "lädt nicht mehr", "keine Place-ID", "altes Foto lädt nicht mehr"]) expect(py).toContain(`"${t}"`);
  });

  it("gilt nur für den markierten Namen; ohne name gilt sie", () => {
    const m = { titel: { name: NAME, datum: "2026-12-20", grund: LAEDT } };
    expect(markierungGilt(m, "titel", NAME)).toMatchObject({ art: "lädt nicht mehr", datum: "2026-12-20" });
    expect(markierungGilt(m, "titel", NAME2)).toBeNull();
    expect(markierungGilt(m, "zweit", NAME)).toBeNull();
    expect(markierungGilt(m, "titel", null)).toBeNull();
    expect(fotoLaedtNichtMehr({ titel: { grund: LAEDT } }, "titel", NAME)).toBe(true);
    expect(fotoLaedtNichtMehr(["titel"], "titel", NAME)).toBe(false);
  });

  it("„noch sichtbar bis ca.“: Datum + 14 Tage, nicht bei „lädt nicht mehr“", () => {
    expect(sichtbarBisCa("nicht mehr unter den 10", "2026-12-20")).toBe("2027-01-03");
    expect(sichtbarBisCa("keine Place-ID", "2026-12-20")).toBe("2027-01-03");
    expect(sichtbarBisCa("lädt nicht mehr", "2026-12-20")).toBeNull();
    expect(sichtbarBisCa("nicht mehr unter den 10", null)).toBeNull();
  });
});

describe("S5: Anzeige bei Markierung", () => {
  const google = { google_foto: { name: NAME, kennung: KENNUNG, autor: "Anna" } };

  it("foto_neu_waehlen wird geladen (EXTRAS_FELDER)", () => {
    expect(EXTRAS_FELDER).toContain("foto_neu_waehlen");
  });

  it("„nicht mehr unter den 10“: normale /ort-foto-Adresse (Übergangsfrist, N2)", () => {
    const o = ort({ ...google, foto_neu_waehlen: { titel: { name: NAME, datum: "2026-12-20", grund: "Foto nicht mehr bei Google (Kennung fehlt in der Liste)" } } });
    expect(ortBildUrl(o)).toBe("/ort-foto/the-eight");
    expect(titelGoogleFotoWeg(o)).toBe(false);
  });

  it("„lädt nicht mehr“: kein Bild, kein Link, Route antwortet vorher 404", () => {
    const o = ort({ ...google, foto_neu_waehlen: { titel: { name: NAME, datum: "2026-12-20", grund: LAEDT } } });
    expect(ortBildUrl(o)).toBeNull();
    expect(ortGoogleFotoLink(o)).toBeNull();
    expect(titelGoogleFotoWeg(o)).toBe(true);
    // Magazin-Ortskarte ebenso ohne Foto
    expect(magazinOrtFoto(o)).toEqual({ bild: null, nachweis: null });
  });

  it("nach einer Neuwahl (anderer Name) wieder sichtbar; eigenes Bild bleibt unberührt", () => {
    const neu = ort({ google_foto: { name: NAME2, kennung: KENNUNG }, foto_neu_waehlen: { titel: { name: NAME, grund: LAEDT } } });
    expect(ortBildUrl(neu)).toBe("/ort-foto/the-eight");
    const eigen = ort({ ...google, foto_neu_waehlen: { titel: { name: NAME, grund: LAEDT } } }, "https://example.com/a.jpg");
    expect(ortBildUrl(eigen)).toBe("/ort-foto/the-eight");
    expect(titelGoogleFotoWeg(eigen)).toBe(false);
  });

  it("zweites Bild: nur die Rolle zweit zählt", () => {
    const zweit = { bild_zweit: { art: "google", google_foto: { name: NAME2, kennung: "KENNUNGzweit1" }, nachweis: "Bert" } };
    const weg = ort({ ...google, ...zweit, foto_neu_waehlen: { zweit: { name: NAME2, grund: LAEDT } } });
    expect(ortZweitBildUrl(weg)).toBeNull();
    expect(zweitGoogleWeg(weg)).toBe(true);
    expect(ortBildUrl(weg)).toBe("/ort-foto/the-eight");
    const da = ort({ ...google, ...zweit, foto_neu_waehlen: { titel: { name: NAME, grund: "keine Kandidaten" } } });
    expect(ortZweitBildUrl(da)).toBe("/ort-foto/the-eight?bild=zweit");
    expect(zweitGoogleWeg(da)).toBe(false);
  });

  it("Route prüft die Markierung vor dem Cache (Textprüfung, K1)", () => {
    const route = readFileSync(join(__dirname, "..", "app", "ort-foto", "[slug]", "route.ts"), "utf8");
    const get = route.slice(route.indexOf("export async function GET"));
    expect(get.indexOf("titelGoogleFotoWeg(ort)")).toBeGreaterThan(0);
    expect(get.indexOf("titelGoogleFotoWeg(ort)")).toBeLessThan(get.indexOf("await bildQuelle("));
    // Schalter steckt in titelGoogleWeg/zweitGoogleWeg (lib/orte.ts)
    const orte = readFileSync(join(__dirname, "..", "lib", "orte.ts"), "utf8");
    expect(orte.match(/FOTO_MARKIERUNG_AUSBLENDEN && /g)).toHaveLength(2);
  });
});

describe("S5b: Cache-Schlüssel je Kennung", () => {
  it("gleiche Kennung bei neuem Namen → gleicher Schlüssel; andere Kennung → neuer", () => {
    const a = rollenQuelle(ort({ google_foto: { name: NAME, kennung: KENNUNG } }), "titel");
    const b = rollenQuelle(ort({ google_foto: { name: NAME2, kennung: KENNUNG } }), "titel");
    const c = rollenQuelle(ort({ google_foto: { name: NAME, kennung: "andereKennung1" } }), "titel");
    expect(cacheSchluessel(a)).toBe(`kennung:${KENNUNG}`);
    expect(cacheSchluessel(b)).toBe(cacheSchluessel(a));
    expect(cacheSchluessel(c)).not.toBe(cacheSchluessel(a));
  });

  it("ohne Kennung: Name; eigenes Bild: Adresse; ungültiger Name: nichts", () => {
    expect(cacheSchluessel(rollenQuelle(ort({ google_foto: { name: NAME } }), "titel"))).toBe(`name:${NAME}`);
    expect(cacheSchluessel(rollenQuelle(ort({ google_foto: { name: NAME, kennung: "a b" } }), "titel"))).toBe(`name:${NAME}`);
    expect(cacheSchluessel(rollenQuelle(ort({}, "https://example.com/a.jpg"), "titel"))).toBe("eigen:https://example.com/a.jpg");
    expect(cacheSchluessel(rollenQuelle(ort({ google_foto: { name: "places/x/photos/../böse", kennung: KENNUNG } }), "titel"))).toBeNull();
    expect(cacheSchluessel(rollenQuelle(null, "titel"))).toBeNull();
  });

  it("?bild=zweit geht denselben Weg (zweitBildQuelle liefert die Kennung)", () => {
    const o = ort({ google_foto: { name: NAME, kennung: KENNUNG }, bild_zweit: { art: "google", google_foto: { name: NAME2, kennung: "KENNUNGzweit1" } } });
    expect(cacheSchluessel(rollenQuelle(o, "zweit"))).toBe("kennung:KENNUNGzweit1");
    expect(cacheSchluessel(rollenQuelle(o, "titel"))).toBe(`kennung:${KENNUNG}`);
  });

  it("bildQuelle hat genau drei Argumente (K4) und liest den Stand ohne gecachten Lader", () => {
    const route = readFileSync(join(__dirname, "..", "app", "ort-foto", "[slug]", "route.ts"), "utf8");
    expect(route).toMatch(/async function bildQuelle\(slug: string, rolle: Rolle, schluessel: string\)/);
    expect(route).toMatch(/await bildQuelle\(slug, rolle, schluessel\)/);
    const rumpf = route.slice(route.indexOf("async function bildQuelle("), route.indexOf("export async function GET"));
    expect(rumpf).toContain("await fotoStand(slug)");
    expect(rumpf).not.toMatch(/ortLaden|clubLaden|spielplatzLaden|weihnachtsmarktLaden|fotoOrt\(/);
    // Fehlschlag-Profil ab S4: höchstens 1 Stunde (K2, K3, L2; Lauf-Test in ort-foto-route.test.ts)
    expect(rumpf).toContain("cacheLife(FEHLSCHLAG_PROFIL)");
    expect(FEHLSCHLAG_PROFIL).toEqual({ stale: 60, revalidate: 300, expire: 3600 });
  });
});

describe("S5d: Link zum Original", () => {
  it("aus der Kennung gebaut, ohne Kennung kein Link", () => {
    expect(googleFotoLink(KENNUNG)).toBe(`https://www.google.com/maps/place//data=!3m4!1e2!3m2!1s${KENNUNG}!2e10`);
    expect(googleFotoLink(null)).toBeNull();
    expect(googleFotoLink("böse/../x")).toBeNull();
    expect(ortGoogleFotoLink(ort({ google_foto: { name: NAME, kennung: KENNUNG } }))).toBe(googleFotoLink(KENNUNG));
    expect(ortGoogleFotoLink(ort({ google_foto: { name: NAME } }))).toBeNull();
    // eigenes Bild: kein Google-Link
    expect(ortGoogleFotoLink(ort({ google_foto: { name: NAME, kennung: KENNUNG } }, "https://example.com/a.jpg"))).toBeNull();
  });

  it("zweites Bild: Link nur beim Google-Foto", () => {
    const g = ort({ bild_zweit: { art: "google", google_foto: { name: NAME2, kennung: "KENNUNGzweit1" }, nachweis: "Bert" } });
    expect(ortZweitNachweis(g)?.original).toBe(googleFotoLink("KENNUNGzweit1"));
    const e = ort({ bild_zweit: { art: "eigen", bild_url: "https://example.com/b.jpg", nachweis: "example.com" } });
    expect(ortZweitNachweis(e)?.original).toBeNull();
  });

  it("steht in den Nachweisen der Detailseiten (Textprüfung)", () => {
    const lies = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");
    for (const p of ["app/guides/clubs/[slug]/page.tsx", "app/guides/spielplaetze/[slug]/page.tsx", "app/guides/weihnachtsmaerkte/[slug]/page.tsx"]) {
      expect(lies(p)).toContain("<GoogleOriginal link={ortGoogleFotoLink(ort)} />");
    }
    expect(lies("components/ort-hero.tsx")).toContain("ortGoogleFotoLink(ort)");
  });
});

describe("Cockpit-Kachel „Foto neu wählen“ (Cursor S5-2)", () => {
  it("zählt Orte, ausgeblendete Bilder und das früheste „sichtbar bis ca.“", async () => {
    const { fotoCockpit, fotoCockpitHinweis } = await import("@/lib/admin/orte");
    const zeile = (grund: string, datum: string, name = "n") => ({ markierung: { titel: { name, datum, grund } }, titel_name: "n", zweit_name: null, bild_url: null });
    const f = fotoCockpit([zeile(LAEDT, "2026-12-20"), zeile("keine Kandidaten", "2026-12-22"), zeile("keine Kandidaten", "2026-12-30"), zeile("keine Kandidaten", "2026-12-01", "alt")]);
    expect(f).toEqual({ orte: 3, ausgeblendet: 1, sichtbar_bis: "2027-01-05" });
    expect(fotoCockpitHinweis(f)).toBe("1 Bild ausgeblendet (lädt nicht mehr) · übrige sichtbar bis ca. 05.01.2027");
    expect(fotoCockpitHinweis({ ausgeblendet: 0, sichtbar_bis: null })).toBe("Foto-Job fand das gewählte Bild nicht sicher wieder");
  });
});
