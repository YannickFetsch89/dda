// Tests zur App-Hülle (Plan docs/plan-app-2026-11-25.md, Schritt 2): Kopf-Skript, Link-Abfang, App-Link-Dateien.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { APP_ERKENNUNG, APP_SCRIPT } from "@/lib/app-kopf-skript";
import { linkZiel } from "@/lib/app";
import { zielPfad } from "@/lib/im-browser";
import { GET as imBrowser } from "@/app/im-browser/route";
import nextConfig from "@/next.config";

const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const CHROME = "Mozilla/5.0 (Linux; Android 16) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36";

/** Viewport-Tag wie im Browser (content-Attribut über setAttribute). */
function viewportTag() {
  return {
    content: "width=device-width, initial-scale=1",
    setAttribute(_: string, wert: string) {
      this.content = wert;
    },
  };
}

/**
 * Kopf-Skript in einer nachgebauten Seite ausführen; liefert data-app und die Viewport-Inhalte. Danach fügt die
 * nachgebaute Seite wie Next/React beim Hydrieren ein zweites Viewport-Tag ohne viewport-fit ein.
 */
function skriptAusfuehren(userAgent: string) {
  const dataset: Record<string, string> = {};
  const tags = [viewportTag()];
  const ereignisse: Record<string, () => void> = {};
  const beobachter: (() => void)[] = [];
  runInNewContext(APP_SCRIPT, {
    navigator: { userAgent },
    MutationObserver: class {
      constructor(private f: () => void) {}
      observe() {
        beobachter.push(this.f);
      }
    },
    document: {
      documentElement: { dataset },
      head: {},
      querySelectorAll: () => tags,
      addEventListener: (name: string, f: () => void) => (ereignisse[name] = f),
    },
  });
  ereignisse.DOMContentLoaded?.();
  tags.push(viewportTag());
  beobachter.forEach((f) => f());
  return { app: dataset.app, viewport: tags[0].content, viewportNachHydrieren: tags[1].content };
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

  it("ergänzt auch das Viewport-Tag, das Next/React beim Hydrieren nachträglich einfügt (iOS, 13.12.2026)", () => {
    expect(skriptAusfuehren(`${SAFARI} DiesDasApp/1.0.0 (ios)`).viewportNachHydrieren).toBe(
      "width=device-width, initial-scale=1, viewport-fit=cover",
    );
    expect(skriptAusfuehren(SAFARI).viewportNachHydrieren).toBe("width=device-width, initial-scale=1");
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
    for (const pfad of ["/admin*", "/api/*", "/_next/*", "/konto/bestaetigen*", "/konto/passwort-neu*", "/konto/passwort-vergessen*", "/konto/geburtstag-abmelden*", "/newsletter*", "/im-browser*", "/datenauskunft*"]) {
      expect(ausgeschlossen).toContain(pfad);
    }
    const letzter = detail.components.at(-1);
    expect(letzter["/"]).toBe("*");
    expect(letzter.exclude).toBeUndefined();
  });

  it("assetlinks.json gibt nur events.diesdas.app frei, mit App-Signatur- und Upload-Schlüssel (Plan A10)", () => {
    const liste = JSON.parse(readFileSync(new URL("../public/.well-known/assetlinks.json", import.meta.url), "utf-8"));
    expect(liste).toHaveLength(1);
    const [eintrag] = liste;
    expect(eintrag.relation).toEqual(["delegate_permission/common.handle_all_urls"]);
    expect(eintrag.target.namespace).toBe("android_app");
    expect(eintrag.target.package_name).toBe("events.diesdas.app");
    // Zwei Fingerabdrücke: App-Signaturschlüssel (Play Console) und Upload-Schlüssel, je SHA-256 in Großbuchstaben.
    expect(eintrag.target.sha256_cert_fingerprints).toHaveLength(2);
    for (const fp of eintrag.target.sha256_cert_fingerprints) {
      expect(fp).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    }
    // Keine dynamischen Pfadregeln: sonst öffnet Android 15 auch Token-Pfade (Plan Abschnitt 3 Punkt 4).
    expect(eintrag.relation_extensions).toBeUndefined();
  });

  it("beide Dateien werden als JSON ausgeliefert", async () => {
    const koepfe = await nextConfig.headers!();
    for (const quelle of ["/.well-known/apple-app-site-association", "/.well-known/assetlinks.json"]) {
      const eintrag = koepfe.find((k) => k.source === quelle);
      expect(eintrag?.headers).toContainEqual({ key: "Content-Type", value: "application/json" });
    }
  });
});

describe("Weg in den Systembrowser (Cursor-Prüfung Schritt 2, Befund 1)", () => {
  it("/im-browser leitet nur auf Pfade dieser Website weiter", () => {
    expect(zielPfad("/konto/datenschutz")).toBe("/konto/datenschutz");
    expect(zielPfad("/")).toBe("/");
    expect(zielPfad(null)).toBe("/");
    expect(zielPfad("https://boese.example")).toBe("/");
    expect(zielPfad("//boese.example")).toBe("/");
    expect(zielPfad("/\boese.example")).toBe("/");
  });

  it("antwortet mit 307, no-store und noindex", () => {
    const antwort = imBrowser(new Request("https://diesdas.events/im-browser?ziel=/konto/datenschutz"));
    expect(antwort.status).toBe(307);
    expect(antwort.headers.get("Location")).toBe("/konto/datenschutz");
    expect(antwort.headers.get("Cache-Control")).toBe("no-store");
    expect(antwort.headers.get("X-Robots-Tag")).toContain("noindex");
  });

  it("Ziele von /im-browser sind keine App-Links, sonst holt Android die App zurück (Xiaomi 14.12.2026, Befund 22)", () => {
    const manifest = readFileSync(new URL("../../app/android/app/src/main/AndroidManifest.xml", import.meta.url), "utf-8");
    const genau = [...manifest.matchAll(/android:path="([^"]+)"/g)].map((m) => m[1]);
    const praefixe = [...manifest.matchAll(/android:pathPrefix="([^"]+)"/g)].map((m) => m[1]);
    const quelle = readFileSync(new URL("../components/konto-bereich.tsx", import.meta.url), "utf-8");
    const ziele = [...quelle.matchAll(/im-browser\?ziel=([^"&]+)/g)].map((m) => m[1].split(/[?#]/)[0]);
    expect(ziele).toContain("/datenauskunft");
    for (const ziel of ziele.filter((z) => z !== "/")) {
      expect(genau, ziel).not.toContain(ziel);
      expect(praefixe.some((p) => ziel.startsWith(p)), ziel).toBe(false);
    }
  });

  it("/im-browser ist kein App-Link auf Android, /links schon", () => {
    const manifest = readFileSync(new URL("../../app/android/app/src/main/AndroidManifest.xml", import.meta.url), "utf-8");
    const pfade = [...manifest.matchAll(/android:path(?:Prefix)?="([^"]+)"/g)].map((m) => m[1]);
    expect(pfade.some((p) => "/im-browser".startsWith(p) && p !== "/")).toBe(false);
    expect(pfade).toContain("/links");
  });

  it("Buttons in den Systembrowser zeigen auf /im-browser, nie direkt auf eine eigene Seite", () => {
    for (const datei of ["../components/konto-bereich.tsx", "../components/app-bruecke.tsx"]) {
      const quelle = readFileSync(new URL(datei, import.meta.url), "utf-8");
      for (const m of quelle.matchAll(/href="([^"]+)"[^>]*data-app-extern/g)) expect(m[1]).toMatch(/^https:\/\/diesdas\.events\/im-browser\?ziel=\//);
    }
  });
});

describe("Gecachte Seite für Browser und App gleich (Plan A7)", () => {
  it("das Layout liest weder Kopfzeilen noch den User-Agent", () => {
    const layout = readFileSync(new URL("../app/layout.tsx", import.meta.url), "utf-8");
    expect(layout).not.toMatch(/next\/headers|userAgent|user-agent/i);
  });
});
