// Tests zur Startanimation der App (Plan docs/plan-app-erlebnis-2026-12-14.md, E2–E6): Kaltstart-Erkennung im
// Kopf-Skript, Sicherheits-Frist, App-Link-Start, Markup und CSS-Modul.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { APP_SCRIPT, KALTSTART_MERKER, START_HOECHSTENS } from "@/lib/app-kopf-skript";
import { startLinkFuehrtWeg } from "@/lib/app";
import StartanimationEbene from "@/components/startanimation-ebene";

const APP = "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 Chrome/142.0.0.0 Mobile Safari/537.36 DiesDasApp/1.0.0 (android)";
const BROWSER = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";

/** Kopf-Skript in einer nachgebauten Seite ausführen; `speicher` ist das sessionStorage der Sitzung (null = gesperrt). */
function seiteLaden(userAgent: string, speicher: Map<string, string> | null) {
  const dataset: Record<string, string> = {};
  const fristen: { f: () => void; ms: number }[] = [];
  runInNewContext(APP_SCRIPT, {
    navigator: { userAgent },
    setTimeout: (f: () => void, ms: number) => fristen.push({ f, ms }),
    sessionStorage: speicher
      ? { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => speicher.set(k, w) }
      : {
          getItem: () => {
            throw new Error("gesperrt");
          },
        },
    document: {
      documentElement: { dataset },
      head: {},
      querySelectorAll: () => [],
      addEventListener: () => {},
    },
  });
  return { dataset, fristen };
}

describe("Kopf-Skript: Kaltstart (Plan App-Erlebnis E3)", () => {
  it("meldet den ersten Aufruf einer App-Sitzung, danach nicht mehr", () => {
    const sitzung = new Map<string, string>();
    expect(seiteLaden(APP, sitzung).dataset.start).toBe("warten");
    expect(sitzung.get(KALTSTART_MERKER)).toBe("1");
    // nächste Seite in derselben Sitzung (Seitenwechsel, Reload, App-Link-Sprung)
    expect(seiteLaden(APP, sitzung).dataset.start).toBeUndefined();
  });

  it("im Browser nie", () => {
    const sitzung = new Map<string, string>();
    const { dataset, fristen } = seiteLaden(BROWSER, sitzung);
    expect(dataset.start).toBeUndefined();
    expect(sitzung.size).toBe(0);
    expect(fristen).toHaveLength(0);
  });

  it("ohne sessionStorage keine Animation, die App-Erkennung bleibt", () => {
    const { dataset } = seiteLaden(APP, null);
    expect(dataset.app).toBe("android");
    expect(dataset.start).toBeUndefined();
  });

  it("nimmt die Abdeckung nach der Frist selbst weg, wenn der Baustein nicht übernommen hat", () => {
    const { dataset, fristen } = seiteLaden(APP, new Map());
    expect(fristen).toHaveLength(1);
    expect(fristen[0].ms).toBe(START_HOECHSTENS);
    fristen[0].f();
    expect(dataset.start).toBeUndefined();
  });

  it("lässt eine laufende Animation nach der Frist in Ruhe", () => {
    const { dataset, fristen } = seiteLaden(APP, new Map());
    dataset.start = "laeuft";
    fristen[0].f();
    expect(dataset.start).toBe("laeuft");
  });
});

describe("Start über einen App-Link", () => {
  const start = "https://diesdas.events/";
  it("andere eigene Seite → keine Animation", () => {
    expect(startLinkFuehrtWeg("https://diesdas.events/event/abc", start)).toBe(true);
    expect(startLinkFuehrtWeg("https://diesdas.events/?a=1", start)).toBe(true);
  });
  it("kein Link, dieselbe Seite oder fremde Adresse → Animation", () => {
    expect(startLinkFuehrtWeg(undefined, start)).toBe(false);
    expect(startLinkFuehrtWeg("", start)).toBe(false);
    expect(startLinkFuehrtWeg("https://diesdas.events/", start)).toBe(false);
    expect(startLinkFuehrtWeg("https://example.org/event/abc", start)).toBe(false);
    expect(startLinkFuehrtWeg("kein link", start)).toBe(false);
  });
});

describe("Markup der Animation (freigegeben 14.12.2026)", () => {
  const html = renderToStaticMarkup(<StartanimationEbene onEnde={() => {}} />);
  it("Logo, Claim und fünf Kategorien in der gewünschten Reihenfolge", () => {
    expect(html).toContain("Stadtguide");
    expect(html).toContain("persönlicher");
    const namen = [...html.matchAll(/data-k="([a-z]+)"/g)].map((m) => m[1]);
    expect(namen).toEqual(["musik", "kultur", "food", "nightlife", "familie"]);
    for (const wort of ["Konzerte", "Kultur", "Food", "Nightlife", "Family"]) expect(html).toContain(wort);
    expect((html.match(/<circle/g) ?? []).length).toBe(2);
  });
  it("für Vorleser unsichtbar", () => {
    expect(html).toMatch(/^<div[^>]*aria-hidden="true"/);
  });
});

describe("CSS-Modul", () => {
  const css = readFileSync(new URL("../components/startanimation.module.css", import.meta.url), "utf-8");
  it("jede verwendete Animation ist definiert", () => {
    const definiert = new Set([...css.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]));
    const benutzt = new Set<string>();
    for (const m of css.matchAll(/animation(?:-name)?:\s*([^;]+);/g))
      for (const teil of m[1].split(",")) {
        const name = teil.trim().split(/\s+/)[0];
        if (name.startsWith("sa-")) benutzt.add(name);
      }
    expect(benutzt.size).toBeGreaterThan(10);
    for (const name of benutzt) expect(definiert, name).toContain(name);
  });
  it("keine Animationsnamen in CSS-Variablen (würden im Modul nicht umbenannt)", () => {
    expect(css).not.toMatch(/--[\w-]+:\s*sa-/);
  });
  it("Gesamtdauer 5,5 s (Tempo-Faktor 2,5)", () => {
    expect(css).toMatch(/--f: 2\.5;/);
  });
});
