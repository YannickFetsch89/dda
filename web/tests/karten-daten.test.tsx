// Karten als Daten (Plan docs/plan-search-console-befunde-2026-12-29.md, Schritt 7, E9): EventKarte und
// KarteAnsicht(kartenDaten) liefern dasselbe HTML; die Kategorie-Klassen tragen dieselben Farben wie katStil.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EventKarte, KarteAnsicht, kartenDaten } from "@/components/karten";
import { AusblickListe } from "@/components/ausblick-liste";
import { KATEGORIEN, katKlassenCss, katStil } from "@/lib/kategorien";
import { ev } from "./hilfen";

const H = "2027-01-01";
const FAELLE = [
  ev({ id: "11111111-1111-4111-8111-111111111111", titel: "Neujahrskonzert", ort: "Tonhalle", kategorie: "musik", datum: "2027-01-01", uhrzeit: "15:00", preis: "ab 10 €", bild_url: "https://x.de/a.jpg", slug: "neujahrskonzert-2027-01-01" }),
  ev({ id: "22222222-2222-4222-8222-222222222222", titel: "ABGESAGT Show", ort: "Capitol Theater", kategorie: "kultur", datum: "2027-03-12", abgesagt: true }),
  ev({ id: "33333333-3333-4333-8333-333333333333", titel: "Ausstellung", ort: "K20", kategorie: "kultur", datum: "2026-11-01", datum_bis: "2027-04-11", ende_offen: true, bild_fokus: "rechts" }),
  ev({ id: "44444444-4444-4444-8444-444444444444", titel: "Webinar online", ort: "Online", kategorie: "community", datum: "2027-05-02", uhrzeiten: ["10:00", "14:00"] }),
  ev({ id: "55555555-5555-4555-8555-555555555555", titel: "Lauf", ort: "Rheinufer", kategorie: "sonstiges", datum: "2027-09-20", preis: null }),
];

describe("kartenDaten + KarteAnsicht = EventKarte", () => {
  it.each(FAELLE.map((e) => [e.titel, e] as const))("%s: gleiches HTML", (_, e) => {
    for (const variante of ["standard", "grid", "reihe"] as const) {
      const alt = renderToStaticMarkup(<EventKarte e={e} heute={H} variante={variante} mitKategorie grund="2 Termine an diesem Tag" />);
      const neu = renderToStaticMarkup(<KarteAnsicht d={kartenDaten(e, H)} variante={variante} mitKategorie grund="2 Termine an diesem Tag" />);
      expect(neu).toBe(alt);
    }
  });
  it("Daten ohne leere Schlüssel (kein undefined in den Seitendaten)", () => {
    for (const e of FAELLE) {
      const d = kartenDaten(e, H);
      const leer = Object.entries({ ...d, ...d.bild }).filter(([, v]) => v === undefined);
      expect(leer).toEqual([]);
    }
  });
  it("Ausblick-Liste rendert Monate und Karten mit data-monat und data-kategorie", () => {
    const html = renderToStaticMarkup(
      <AusblickListe ueberschrift="h3" monate={[{ schluessel: "2027-01", monat: "Januar 2027", karten: [{ ...kartenDaten(FAELLE[0], H), grund: "2 Termine an diesem Tag" }] }]} />,
    );
    expect(html).toContain('data-monat="2027-01"');
    expect(html).toContain('<h3 class="d" id="ab-2027-01">Januar 2027</h3>');
    expect(html).toContain('data-kategorie="musik"');
    expect(html).toContain("2 Termine an diesem Tag");
  });
});

describe("Kategorie-Klassen", () => {
  it("tragen dieselben Werte wie katStil", () => {
    const css = katKlassenCss();
    for (const k of [...KATEGORIEN.map((x) => x.slug), "sonstiges"]) {
      const s = katStil(k) as Record<string, string>;
      expect(css).toContain(`.kat-${k}{--k:${s["--k"]};--k-on:${s["--k-on"]};--k-tint:${s["--k-tint"]};--k-deep:${s["--k-deep"]}}`);
    }
  });
  it("Karten haben keinen Inline-Stil mehr an Bild und Schild", () => {
    const html = renderToStaticMarkup(<EventKarte e={FAELLE[0]} heute={H} variante="grid" />);
    expect(html).not.toContain("style=");
    expect(html).toContain("kat-musik");
  });
});
