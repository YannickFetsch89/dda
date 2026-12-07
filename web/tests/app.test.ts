// Tests zur App-Hülle (Plan docs/plan-app-2026-11-25.md, Schritt 2): Kopf-Skript, Link-Abfang, App-Link-Dateien.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { APP_ERKENNUNG, APP_SCRIPT } from "@/lib/app-kopf-skript";
import { linkZiel } from "@/lib/app";
import nextConfig from "@/next.config";

const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const CHROME = "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36";

/** Kopf-Skript in einer nachgebauten Seite ausführen; liefert data-app und den Viewport-Inhalt. */
function skriptAusfuehren(userAgent: string) {
  const dataset: Record<string, string> = {};
  const meta = {
    content: "width=device-width, initial-scale=1",
    setAttribute(_: string, wert: string) {
      this.content = wert;
    },
  };
  const ereignisse: Record<string, () => void> = {};
  runInNewContext(APP_SCRIPT, {
    navigator: { userAgent },
    document: {
      documentElement: { dataset },
      querySelector: () => meta,
      addEventListener: (name: string, f: () => void) => (ereignisse[name] = f),
    },
  });
  ereignisse.DOMContentLoaded?.();
  return { app: dataset.app, viewport: meta.content };
}

describe("Kopf-Skript App-Erkennung (Plan A7)", () => {
  it("setzt data-app nur mit dem User-Agent-Zusatz der Hülle", () => {
    expect(skriptAusfuehren(`${SAFARI} DiesDasApp/1.0.0 (ios)`).app).toBe("ios");
    expect(skriptAusfuehren(`${CHROME} DiesDasApp/1.2.3 (android)`).app).toBe("android");
    expect(skriptAusfuehren(SAFARI).app).toBeUndefined();
    expect(skriptAusfuehren(CHROME).app).toBeUndefined();
    expect(skriptAusfuehren(`${SAFARI} DiesDasApp/1.0.0 (windows)`).app).toBeUndefined();
  });

  it("ergänzt viewport-fit=cover nur in der App und nur einmal", () => {
    expect(skriptAusfuehren(`${SAFARI} DiesDasApp/1.0.0 (ios)`).viewport).toBe(
      "width=device-width, initial-scale=1, viewport-fit=cover",
    );
    expect(skriptAusfuehren(SAFARI).viewport).toBe("width=device-width, initial-scale=1");
  });

  it("Muster passt zum Zusatz aus app/capacitor.config.json", () => {
    const konfig = JSON.parse(readFileSync(new URL("../../app/capacitor.config.json", import.meta.url), "utf-8"));
    expect(konfig.ios.appendUserAgent).toMatch(APP_ERKENNUNG);
    expect(konfig.android.appendUserAgent).toMatch(APP_ERKENNUNG);
  });
});

describe("Link-Abfang in der App (Plan Abschnitt 5)", () => {
  const basis = "https://diesdas.events/event/musik/beispiel";
  it("fremde Adressen öffnen im Systembrowser", () => {
    expect(linkZiel("https://www.eventim.de/x", basis)).toBe("extern");
    expect(linkZiel("https://www.eventim.de/x", basis, { target: "_blank" })).toBe("extern");
    expect(linkZiel("https://www.diesdas.events/", basis)).toBe("extern");
  });
  it("eigene Adressen bleiben in der WebView, target=_blank wird dort neu geladen", () => {
    expect(linkZiel("/heute", basis)).toBe("normal");
    expect(linkZiel("https://diesdas.events/heute", basis)).toBe("normal");
    expect(linkZiel("/heute", basis, { target: "_blank" })).toBe("webview");
    expect(linkZiel("http://diesdas.events/heute", basis)).toBe("normal");
  });
  it("mailto und tel bleiben dem System, data-app-extern erzwingt den Systembrowser", () => {
    expect(linkZiel("mailto:hallo@diesdas.events", basis)).toBe("system");
    expect(linkZiel("tel:+49211", basis)).toBe("system");
    expect(linkZiel("https://diesdas.events/konto/datenschutz", basis, { extern: true })).toBe("extern");
  });
});

describe("App-Link-Dateien (Plan Abschnitt 3 Punkt 4)", () => {
  const aasa = JSON.parse(readFileSync(new URL("../public/.well-known/apple-app-site-association", import.meta.url), "utf-8"));
  const detail = aasa.applinks.details[0];

  it("AASA: App-ID aus Team-ID und Bundle-ID, auch für webcredentials", () => {
    expect(detail.appIDs).toEqual(["V6M28722LB.events.diesdas.app"]);
    expect(aasa.webcredentials.apps).toEqual(["V6M28722LB.events.diesdas.app"]);
  });

  it("AASA: Token-Pfade, Admin und API ausgeschlossen, danach alles andere", () => {
    const ausgeschlossen = detail.components.filter((c: { exclude?: boolean }) => c.exclude).map((c: { "/": string }) => c["/"]);
    for (const pfad of ["/admin*", "/api/*", "/_next/*", "/konto/bestaetigen*", "/konto/passwort-neu*", "/konto/passwort-vergessen*", "/konto/geburtstag-abmelden*", "/newsletter*"]) {
      expect(ausgeschlossen).toContain(pfad);
    }
    const letzter = detail.components.at(-1);
    expect(letzter["/"]).toBe("*");
    expect(letzter.exclude).toBeUndefined();
  });

  it("assetlinks.json ist bis Schritt 3 eine leere Liste", () => {
    expect(JSON.parse(readFileSync(new URL("../public/.well-known/assetlinks.json", import.meta.url), "utf-8"))).toEqual([]);
  });

  it("beide Dateien werden als JSON ausgeliefert", async () => {
    const koepfe = await nextConfig.headers!();
    for (const quelle of ["/.well-known/apple-app-site-association", "/.well-known/assetlinks.json"]) {
      const eintrag = koepfe.find((k) => k.source === quelle);
      expect(eintrag?.headers).toContainEqual({ key: "Content-Type", value: "application/json" });
    }
  });
});
