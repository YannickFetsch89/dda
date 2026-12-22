// /ausblick ohne doppelte Liste (Plan docs/plan-sitemap-indexierung-2026-12-11.md, Schritt 6a, E12): jede Karte genau
// einmal, Filter im Browser (Logik rein geprüft), ohne JavaScript volle Liste.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  AUSBLICK_FILTER_EREIGNIS, auswahlAusSuche, auswahlHref, bereinigen, filterWaehlen, kategorieZahlen, klickAbfangen, monatChipText, monatZahlen,
  sichtbar, umschalten, type FilterMonat,
} from "@/lib/ausblick-filter";
import type { AusblickEintrag } from "@/lib/ausblick";
import { ev } from "./hilfen";

const eintraege: AusblickEintrag[] = [
  { e: ev({ id: "a", titel: "Konzert A", datum: "2027-03-01", kategorie: "musik", slug: "konzert-a" }), termine: 1, bis: "2027-03-01" },
  { e: ev({ id: "b", titel: "Theater B", datum: "2027-03-05", kategorie: "kultur", slug: "theater-b" }), termine: 3, bis: "2027-03-07" },
  { e: ev({ id: "c", titel: "Spiel C", datum: "2027-04-02", kategorie: "sport", slug: "spiel-c" }), termine: 1, bis: "2027-04-02" },
];
vi.mock("@/lib/ausblick", async (original) => ({
  ...(await original<object>()),
  ausblickLaden: async () => ({ heute: "2026-12-12", eintraege, letzter: "2027-04-02" }),
}));
// Highlights (Plan Ausblick-Highlights E16): Schalter je Test, Ladefunktionen ohne Datenbank
const schalter = vi.hoisted(() => ({ highlights: false }));
vi.mock("@/lib/schalter", async (original) => {
  const echt = await original<object>();
  return Object.defineProperty({ ...echt }, "HIGHLIGHTS_AKTIV", { get: () => schalter.highlights, enumerable: true });
});
vi.mock("@/lib/spielstaetten-daten", async (original) => ({ ...(await original<object>()), ortKlassenLaden: async () => [] }));
vi.mock("@/lib/stadtereignisse", async (original) => ({
  ...(await original<object>()),
  stadtereignisseLaden: async () => [
    { id: "s1", name: "Japan-Tag", kategorie: "kultur", monat: "2027-05", datum_von: "2027-05-22", datum_bis: null, termin_belegt: true, ort: "Rheinufer", beschreibung: null, website: "https://www.japantag-duesseldorf-nrw.de", link_intern: null },
  ],
}));
// Sensibel-Menge (event_sensibel) ohne Datenbank; null = nicht lesbar
const sensibel = vi.hoisted(() => ({ menge: new Set<string>() as Set<string> | null }));
vi.mock("@/lib/highlights-sensibel", () => ({ sensibleIdsLaden: async () => (sensibel.menge ? [...sensibel.menge] : null) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

const MONATE: FilterMonat[] = [
  { schluessel: "2026-12", kategorien: { musik: 2 } },
  { schluessel: "2027-01", kategorien: { musik: 1, kultur: 3 } },
  { schluessel: "2027-02", kategorien: { sport: 1 } },
];

describe("Filter-Logik (Mehrfachauswahl, 7b U10)", () => {
  it("liest nur angebotene Kategorien und Monate aus der Adresse, alte Adressen gelten weiter", () => {
    expect(auswahlAusSuche("?kategorie=musik", ["musik", "kultur"], [])).toEqual({ kategorien: ["musik"], monate: [] });
    expect(auswahlAusSuche("?kategorie=kultur,quatsch,musik&monat=2027-01,1999-01", ["musik", "kultur"], ["2027-01"]))
      .toEqual({ kategorien: ["musik", "kultur"], monate: ["2027-01"] });
    expect(auswahlAusSuche("", ["musik"], ["2027-01"])).toEqual({ kategorien: [], monate: [] });
  });
  it("Chip-Adressen und Monatsnamen", () => {
    expect(auswahlHref("/ausblick", { kategorien: [], monate: [] })).toBe("/ausblick");
    expect(auswahlHref("/ausblick", { kategorien: ["musik"], monate: [] })).toBe("/ausblick?kategorie=musik");
    expect(auswahlHref("/ausblick", { kategorien: ["musik", "kultur"], monate: ["2027-01", "2027-02"] }))
      .toBe("/ausblick?kategorie=musik,kultur&monat=2027-01,2027-02");
    expect(monatChipText("2026-12")).toBe("Dez 26");
    expect(monatChipText("2027-03")).toBe("Mär 27");
  });
  it("an- und abwählen in angebotener Reihenfolge", () => {
    expect(umschalten(["kultur"], "musik", ["musik", "kultur"])).toEqual(["musik", "kultur"]);
    expect(umschalten(["musik", "kultur"], "musik", ["musik", "kultur"])).toEqual(["kultur"]);
  });
  it("Zahlen: Monate je gewählter Kategorie, Kategorien je gewähltem Monat", () => {
    expect([...monatZahlen(MONATE, [])]).toEqual([["2026-12", 2], ["2027-01", 4], ["2027-02", 1]]);
    expect([...monatZahlen(MONATE, ["kultur", "sport"])]).toEqual([["2026-12", 0], ["2027-01", 3], ["2027-02", 1]]);
    expect(Object.fromEntries(kategorieZahlen(MONATE, []))).toEqual({ musik: 3, kultur: 3, sport: 1 });
    expect(Object.fromEntries(kategorieZahlen(MONATE, ["2026-12", "2027-02"]))).toEqual({ musik: 2, sport: 1 });
  });
  it("bereinigen: gewählte Monate ohne Karte in den gewählten Kategorien fallen weg", () => {
    expect(bereinigen({ kategorien: ["sport"], monate: ["2026-12", "2027-02"] }, MONATE)).toEqual({ kategorien: ["sport"], monate: ["2027-02"] });
    expect(bereinigen({ kategorien: [], monate: ["2026-12"] }, MONATE)).toEqual({ kategorien: [], monate: ["2026-12"] });
  });
  it("sichtbar: innerhalb einer Zeile oder, zwischen den Zeilen und", () => {
    const a = { kategorien: ["musik", "kultur"], monate: ["2027-01"] };
    expect(sichtbar(a, "kultur", "2027-01")).toBe(true);
    expect(sichtbar(a, "kultur", "2026-12")).toBe(false);
    expect(sichtbar(a, "sport", "2027-01")).toBe(false);
    expect(sichtbar({ kategorien: [], monate: [] }, "sport", "2027-02")).toBe(true);
  });
  it("fängt nur einfache Linksklicks ab (Modifier und Mittelklick bleiben Links, Cursor C3)", () => {
    const k = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
    expect(klickAbfangen(k)).toBe(true);
    for (const t of ["metaKey", "ctrlKey", "shiftKey", "altKey"] as const) expect(klickAbfangen({ ...k, [t]: true }), t).toBe(false);
    expect(klickAbfangen({ ...k, button: 1 })).toBe(false);
  });
  it("Filter setzen: replaceState mit Chip-Adresse, dann Ereignis", () => {
    const aufrufe: string[] = [];
    const w = {
      history: { state: { x: 1 }, replaceState: (s: unknown, _t: string, url?: string | URL | null) => { aufrufe.push(`replace ${JSON.stringify(s)} ${url}`); } },
      dispatchEvent: (e: Event) => { aufrufe.push(`ereignis ${e.type}`); return true; },
    };
    filterWaehlen(w, "/ausblick", { kategorien: ["musik"], monate: ["2027-01"] });
    filterWaehlen(w, "/ausblick", { kategorien: [], monate: [] });
    expect(aufrufe).toEqual([
      'replace {"x":1} /ausblick?kategorie=musik&monat=2027-01', `ereignis ${AUSBLICK_FILTER_EREIGNIS}`,
      'replace {"x":1} /ausblick', `ereignis ${AUSBLICK_FILTER_EREIGNIS}`,
    ]);
  });
});

describe("Seite /ausblick", () => {
  it("rendert jede Karte genau einmal, mit data-kategorie, Monaten und Chips als echte Links", async () => {
    const { default: Ausblick } = await import("@/app/ausblick/page");
    const html = renderToStaticMarkup(await Ausblick());
    for (const slug of ["konzert-a", "theater-b", "spiel-c"]) {
      expect(html.match(new RegExp(`href="/event/[a-z]+/${slug}"`, "g")), slug).toHaveLength(1);
    }
    expect(html.match(/<article/g)).toHaveLength(3);
    expect(html).toContain('data-kategorie="musik"');
    expect(html).toContain('data-monat="2027-03"');
    expect(html).toContain('href="/ausblick?kategorie=kultur"');
    // Monats-Zeile (7b U10): „Mär 27“ mit 2, „Apr 27“ mit 1 Karte, als echte Links
    expect(html).toContain('<a href="/ausblick?monat=2027-03" class="chip">Mär 27<small>2</small></a>');
    expect(html).toContain('<a href="/ausblick?monat=2027-04" class="chip">Apr 27<small>1</small></a>');
    // Ohne JavaScript (Server-HTML): kein Filter aktiv, „Alle“ und „Alle Monate“ markiert, keine Ausblende-Regeln
    expect(html).toMatch(/<a href="\/ausblick" class="chip" aria-current="true">Alle<small>3<\/small>/);
    expect(html).toMatch(/<a href="\/ausblick" class="chip" aria-current="true">Alle Monate<small>3<\/small>/);
    expect(html).not.toContain("display:none");
  });

  it("mit HIGHLIGHTS_AKTIV: zweigeteilt – Sprungleiste, offene Highlights oben, Liste mit Filter unten (7b)", async () => {
    schalter.highlights = true;
    try {
      const { default: Ausblick } = await import("@/app/ausblick/page");
      const html = renderToStaticMarkup(await Ausblick());
      // Seitenüberschrift (U7) und Sprungleiste (U4) statt Chip in der Filterreihe
      expect(html).toContain("Ausblick &amp; Highlights: Große Events in Düsseldorf bis April 2027");
      expect(html).toMatch(/<nav class="ab-sprung"[^>]*>.*href="#highlights".*href="#alle-events"/);
      expect(html).toContain('<section class="wk-hero ab-hero">'); // Kopf hellgrau (U9)
      expect(html).not.toContain("chip--hl");
      // Highlights immer offen (U2): Abschnitt statt Klappe, 12 Monate, Band
      expect(html).not.toContain("<details");
      expect(html).toMatch(/<section class="hl" id="highlights" aria-labelledby="hl-titel">/);
      expect(html).toContain("Highlight-Events in Düsseldorf");
      expect(html.match(/class="hl-sp"/g)).toHaveLength(12);
      expect(html).toContain("Japan-Tag");
      // Reihenfolge: Sprungleiste, Bühne, Kopf der Liste, Filter, Liste (U1, U5, U6)
      const stellen = ['class="ab-sprung"', 'class="hl-buehne"', 'id="alle-events"', "Alle großen Events, Monat für Monat", 'class="chip-wolke ausblick-filter"', 'class="ausblick-liste"'].map((t) => html.indexOf(t));
      expect(stellen.every((x) => x >= 0)).toBe(true);
      expect([...stellen].sort((a, b) => a - b)).toEqual(stellen);
      // Monate der Liste sind h3 unter der Abschnittsüberschrift; jede Karte genau einmal als <article>
      expect(html).toMatch(/<h3 class="d" id="ab-2027-03">/);
      expect(html.match(/<article/g)).toHaveLength(3);
    } finally {
      schalter.highlights = false;
    }
  });

  it("sensible Events sind keine Stadt-Highlights, stehen aber weiter in der Liste (Cursor-Prüfung Befund 1)", async () => {
    schalter.highlights = true;
    sensibel.menge = new Set(["a"]);
    try {
      const { default: Ausblick } = await import("@/app/ausblick/page");
      const html = renderToStaticMarkup(await Ausblick());
      const abschnitt = html.slice(html.indexOf('id="highlights"'), html.indexOf('class="ausblick-liste"'));
      expect(abschnitt).not.toContain("Konzert A");
      expect(abschnitt).toContain("Theater B");
      expect(html.match(/<article/g)).toHaveLength(3);
    } finally {
      schalter.highlights = false;
      sensibel.menge = new Set();
    }
  });

  it("Sensibel-Menge nicht lesbar: kein Highlights-Abschnitt, Liste wie bisher", async () => {
    schalter.highlights = true;
    sensibel.menge = null;
    try {
      const { default: Ausblick } = await import("@/app/ausblick/page");
      const html = renderToStaticMarkup(await Ausblick());
      expect(html).not.toContain('id="highlights"');
      expect(html.match(/<article/g)).toHaveLength(3);
      // Titel in Seite und Metadaten gleich (Cursor-Prüfung Umbau, Befund 1): beide ohne „& Highlights“
      expect(html).toContain("Ausblick: Große Events in Düsseldorf bis April 2027");
      expect(html).not.toContain("ab-sprung");
      const { generateMetadata } = await import("@/app/ausblick/page");
      expect(String((await generateMetadata()).title)).not.toContain("Highlights");
    } finally {
      schalter.highlights = false;
      sensibel.menge = new Set();
    }
  });

  it("ohne HIGHLIGHTS_AKTIV: kein Chip, kein Abschnitt (E16, Abnahme 14)", async () => {
    const { default: Ausblick } = await import("@/app/ausblick/page");
    const html = renderToStaticMarkup(await Ausblick());
    expect(html).not.toContain('id="highlights"');
    // wie vor den Highlights (U8): alter Titel, keine Sprungleiste, Monate h2
    expect(html).toContain("Ausblick: Große Events in Düsseldorf bis April 2027");
    expect(html).not.toContain("ab-sprung");
    expect(html).not.toContain("Alle großen Events, Monat für Monat");
    expect(html).toContain('<section class="wk-hero">'); // Kopf wie vorher (U8)
    expect(html).toMatch(/<h2 class="d" id="ab-2027-03">/);
  });

  it("Metadaten-Titel folgt der Seite: mit Highlights „Ausblick & Highlights“, Schalter aus „Ausblick“ (7b U7/U8)", async () => {
    const { generateMetadata } = await import("@/app/ausblick/page");
    expect(String((await generateMetadata()).title)).toMatch(/^Ausblick: Große Events in Düsseldorf bis April 2027/);
    schalter.highlights = true;
    try {
      expect(String((await generateMetadata()).title)).toMatch(/^Ausblick & Highlights: Große Events in Düsseldorf bis April 2027/);
    } finally {
      schalter.highlights = false;
    }
  });

  it("Metadaten ohne searchParams: Canonical /ausblick, indexierbar", async () => {
    const { generateMetadata } = await import("@/app/ausblick/page");
    const m = await generateMetadata();
    expect(m.alternates?.canonical).toContain("/ausblick");
    expect(JSON.stringify(m.robots ?? {})).not.toContain('"index":false');
  });
});
