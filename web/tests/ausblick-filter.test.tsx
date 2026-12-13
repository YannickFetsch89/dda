// /ausblick ohne doppelte Liste (Plan docs/plan-sitemap-indexierung-2026-12-11.md, Schritt 6a, E12): jede Karte genau
// einmal, Filter im Browser (Logik rein geprüft), ohne JavaScript volle Liste.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AUSBLICK_FILTER_EREIGNIS, filterAusSuche, filterHref, filterRegeln, filterWaehlen, klickAbfangen } from "@/lib/ausblick-filter";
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
vi.mock("next/link", () => ({ default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

describe("Filter-Logik", () => {
  it("liest nur angebotene Kategorien aus der Adresse", () => {
    expect(filterAusSuche("?kategorie=musik", ["musik", "kultur"])).toBe("musik");
    expect(filterAusSuche("?kategorie=quatsch", ["musik"])).toBeUndefined();
    expect(filterAusSuche("", ["musik"])).toBeUndefined();
  });
  it("Chip-Adressen", () => {
    expect(filterHref("/ausblick")).toBe("/ausblick");
    expect(filterHref("/ausblick", "musik")).toBe("/ausblick?kategorie=musik");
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
    filterWaehlen(w, "/ausblick", "musik");
    filterWaehlen(w, "/ausblick");
    expect(aufrufe).toEqual([
      'replace {"x":1} /ausblick?kategorie=musik', `ereignis ${AUSBLICK_FILTER_EREIGNIS}`,
      'replace {"x":1} /ausblick', `ereignis ${AUSBLICK_FILTER_EREIGNIS}`,
    ]);
  });
  it("CSS-Regeln blenden andere Karten und leere Monate aus, nur für einfache Slugs", () => {
    const css = filterRegeln(["musik", 'x"]{}']);
    expect(css).toContain('.ausblick-liste[data-filter="musik"] [data-kategorie]:not([data-kategorie="musik"])');
    expect(css).toContain('[data-kategorien]:not([data-kategorien~="musik"]){display:none}');
    expect(css).not.toContain('x"');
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
    expect(html).toContain('data-kategorien="musik kultur"');
    expect(html).toContain('href="/ausblick?kategorie=kultur"');
    // Ohne JavaScript (Server-HTML): kein Filter aktiv, „Alle“ markiert
    expect(html).toContain('data-filter=""');
    expect(html).toMatch(/<a href="\/ausblick" class="chip" aria-current="true">Alle/);
  });

  it("Metadaten ohne searchParams: Canonical /ausblick, indexierbar", async () => {
    const { generateMetadata } = await import("@/app/ausblick/page");
    const m = await generateMetadata();
    expect(m.alternates?.canonical).toContain("/ausblick");
    expect(JSON.stringify(m.robots ?? {})).not.toContain('"index":false');
  });
});
