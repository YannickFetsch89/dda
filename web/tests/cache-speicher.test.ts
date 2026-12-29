// Eigener Seiten-Speicher (Plan Crawl-Geschwindigkeit E15, web/cache-speicher.cjs).
// 1. Annahmen gegen den installierten Quelltext von Next: schlägt nach einem Next-Update fehl, damit jemand prüft, ob
//    die Lücke noch besteht (dann Annahmen anpassen) oder behoben ist (dann Speicher entfernen).
// 2. Verhalten mit echtem Datei-Speicher von Next in einem Temp-Ordner: .rsc wird geschrieben, ein neuer Speicher
//    (= Neustart, ohne Arbeitsspeicher) liest die Seite vollständig; verworfene Tags überstehen den Neustart.
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const NEXT = path.dirname(require.resolve("next/package.json"));
const quelle = (datei: string) => fs.readFileSync(path.join(NEXT, "dist/server/lib/incremental-cache", datei), "utf8");

type Speicher = {
  set(key: string, data: unknown, ctx: Record<string, unknown>): Promise<void>;
  get(key: string, ctx: Record<string, unknown>): Promise<{ value: Record<string, unknown> } | null>;
  revalidateTag(tags: string | string[], durations?: { expire?: number }): Promise<void>;
};
type SpeicherKlasse = (new (ctx: Record<string, unknown>) => Speicher) & {
  rscNoetig(data: unknown, ctx: Record<string, unknown>): boolean;
  behalten(eintrag: { stale?: number; expired?: number }, jetzt: number): boolean;
};

const PPR_CTX = { kind: "APP_PAGE", isRoutePPREnabled: true, isFallback: false };
const KEY = "/route-cache/APP_PAGE/abc123/$/event/kultur/test-seite";

function seite(rsc = "RSC-DATEN") {
  return {
    kind: "APP_PAGE",
    html: "<html>Seite</html>",
    rscData: Buffer.from(rsc),
    postponed: undefined,
    headers: { "x-next-cache-tags": "events,event-slug-test-seite" },
    status: 200,
    segmentData: new Map([["/_full", Buffer.from("SEG")]]),
  };
}

describe("Annahmen über Next (file-system-cache.js)", () => {
  it("Next-Version ist die geprüfte", () => {
    expect(require("next/package.json").version).toBe("16.4.6");
  });

  it("set() schreibt .rsc unter PPR nicht, get() verlangt sie ohne postponed", () => {
    const fsc = quelle("file-system-cache.js");
    expect(fsc).toContain("if (!ctx.fetchCache && !ctx.isFallback && !ctx.isRoutePPREnabled) {");
    expect(fsc).toContain(
      "if (!ctx.isFallback && (!ctx.isRoutePPREnabled || (meta == null ? void 0 : meta.postponed) == null)) {",
    );
    expect(fsc).toContain("getFilePath(key, kind) {");
    expect(fsc).toContain("async revalidateTag(tags, durations) {");
  });

  it("'max' setzt ein endliches Ablaufdatum (JSON-fähig für die Tag-Datei)", () => {
    const konfig = fs.readFileSync(path.join(NEXT, "dist/server/config-shared.js"), "utf8");
    expect(konfig).toMatch(/max: \{\s*stale: 60 \* 5,\s*revalidate: 60 \* 60 \* 24 \* 30,\s*expire: 60 \* 60 \* 24 \* 365\s*\}/);
  });

  it("Tag-Liste ist eine Map im Modul tags-manifest.external", () => {
    expect(quelle("tags-manifest.external.js")).toContain("const tagsManifest = new Map();");
  });
});

describe("DddCacheSpeicher", () => {
  let ordner: string;
  let Klasse: SpeicherKlasse;
  let tagsManifest: Map<string, { stale?: number; expired?: number }>;

  const neu = () =>
    new Klasse({
      fs: require("next/dist/server/lib/node-fs-methods").nodeFs,
      flushToDisk: true,
      serverDistDir: path.join(ordner, "server"),
      revalidatedTags: [],
      maxMemoryCacheSize: 0, // ohne Arbeitsspeicher: jeder get() liest die Platte (wie nach einem Neustart)
      dev: false,
    });

  beforeEach(() => {
    ordner = fs.mkdtempSync(path.join(os.tmpdir(), "ddd-speicher-"));
    vi.resetModules();
    delete require.cache[require.resolve("../cache-speicher.cjs")];
    Klasse = require("../cache-speicher.cjs");
    tagsManifest = require("next/dist/server/lib/incremental-cache/tags-manifest.external").tagsManifest;
    tagsManifest.clear();
  });

  afterEach(() => {
    tagsManifest.clear();
    fs.rmSync(ordner, { recursive: true, force: true });
  });

  it("rscNoetig: nur vollständig statische App-Seiten unter PPR", () => {
    expect(Klasse.rscNoetig(seite(), PPR_CTX)).toBe(true);
    expect(Klasse.rscNoetig(seite(), { ...PPR_CTX, isRoutePPREnabled: false })).toBe(false); // schreibt Next selbst
    expect(Klasse.rscNoetig(seite(), { ...PPR_CTX, isFallback: true })).toBe(false);
    expect(Klasse.rscNoetig(seite(), { ...PPR_CTX, fetchCache: true })).toBe(false);
    expect(Klasse.rscNoetig({ ...seite(), postponed: "x" }, PPR_CTX)).toBe(false);
    expect(Klasse.rscNoetig({ ...seite(), rscData: undefined }, PPR_CTX)).toBe(false);
    expect(Klasse.rscNoetig({ kind: "APP_ROUTE", body: Buffer.from("") }, PPR_CTX)).toBe(false);
    expect(Klasse.rscNoetig(null, PPR_CTX)).toBe(false);
  });

  it("gespeicherte Seite übersteht den Neustart vollständig (HTML, Datenpaket, Segmente)", async () => {
    await neu().set(KEY, seite(), { ...PPR_CTX, cacheControl: { revalidate: 600, expire: 1209600 } });
    const gelesen = await neu().get(KEY, PPR_CTX);
    expect(gelesen).not.toBeNull();
    expect(String(gelesen!.value.html)).toBe("<html>Seite</html>");
    expect(String(gelesen!.value.rscData)).toBe("RSC-DATEN");
    expect((gelesen!.value.segmentData as Map<string, Buffer>).size).toBe(1);
  });

  it("Gegenprobe: der Datei-Speicher von Next allein liest die Seite nach Neustart nicht", async () => {
    const Next = require("next/dist/server/lib/incremental-cache/file-system-cache").default;
    const ctx = {
      fs: require("next/dist/server/lib/node-fs-methods").nodeFs,
      flushToDisk: true,
      serverDistDir: path.join(ordner, "server"),
      revalidatedTags: [],
      maxMemoryCacheSize: 0,
      dev: false,
    };
    await new Next(ctx).set(KEY, seite(), { ...PPR_CTX, cacheControl: { revalidate: 600, expire: 1209600 } });
    expect(await new Next(ctx).get(KEY, PPR_CTX)).toBeNull();
  });

  it("verworfene Tags werden gespeichert und beim Start übernommen", async () => {
    await neu().revalidateTag("event-slug-test-seite", { expire: 0 });
    const datei = path.join(ordner, "cache", "ddd-verworfene-tags.json");
    const gespeichert = JSON.parse(fs.readFileSync(datei, "utf8"));
    expect(gespeichert["event-slug-test-seite"].expired).toBeTypeOf("number");

    // Neustart: neuer Prozess = leere Tag-Liste, Modul neu geladen
    tagsManifest.clear();
    delete require.cache[require.resolve("../cache-speicher.cjs")];
    Klasse = require("../cache-speicher.cjs");
    neu();
    expect(tagsManifest.get("event-slug-test-seite")?.expired).toBe(gespeichert["event-slug-test-seite"].expired);
  });

  it("eine vor dem Neustart verworfene Seite gilt danach als abgelaufen", async () => {
    await neu().set(KEY, seite(), { ...PPR_CTX, cacheControl: { revalidate: 600, expire: 1209600 } });
    await new Promise((r) => setTimeout(r, 5));
    await neu().revalidateTag("event-slug-test-seite", { expire: 0 });
    tagsManifest.clear();
    delete require.cache[require.resolve("../cache-speicher.cjs")];
    Klasse = require("../cache-speicher.cjs");
    expect(await neu().get(KEY, PPR_CTX)).toBeNull();
  });

  it("Erneuerung: .rsc wird ersetzt, ganz neu gelesen, keine temporären Dateien bleiben (CA1)", async () => {
    const ctx = { ...PPR_CTX, cacheControl: { revalidate: 600, expire: 1209600 } };
    await neu().set(KEY, seite("ALT"), ctx);
    await neu().set(KEY, seite("NEU-UND-LAENGER"), ctx);
    const gelesen = await neu().get(KEY, PPR_CTX);
    expect(String(gelesen!.value.rscData)).toBe("NEU-UND-LAENGER");
    const dateien = fs.readdirSync(ordner, { recursive: true }).map(String);
    expect(dateien.filter((d) => d.endsWith(".tmp"))).toEqual([]);
    expect(dateien.filter((d) => d.endsWith("test-seite.rsc"))).toHaveLength(1);
  });

  it("atomarSchreiben: bei Fehler bleibt die alte Datei ganz, keine Reste", async () => {
    const ziel = path.join(ordner, "x.rsc");
    const { atomarSchreiben } = require("../cache-speicher.cjs") as { atomarSchreiben: (z: string, i: unknown) => Promise<void> };
    await atomarSchreiben(ziel, Buffer.from("ALT"));
    await expect(atomarSchreiben(ziel, 42 as unknown)).rejects.toThrow();
    expect(fs.readFileSync(ziel, "utf8")).toBe("ALT");
    expect(fs.readdirSync(ordner).filter((d) => d.endsWith(".tmp"))).toEqual([]);
  });

  it("'max' vor dem Neustart: Eintrag danach veraltet (stale), nicht abgelaufen", async () => {
    await neu().set(KEY, seite(), { ...PPR_CTX, cacheControl: { revalidate: 600, expire: 1209600 } });
    await new Promise((r) => setTimeout(r, 5));
    // 'max' kommt bei Next als durations mit der Lebensdauer des Profils „max“ an (revalidation-utils.js, 1 Jahr)
    await neu().revalidateTag("events", { expire: 60 * 60 * 24 * 365 });
    const vorher = tagsManifest.get("events");
    expect(vorher?.stale).toBeTypeOf("number");
    expect(vorher!.expired!).toBeGreaterThan(Date.now());
    tagsManifest.clear();
    delete require.cache[require.resolve("../cache-speicher.cjs")];
    Klasse = require("../cache-speicher.cjs");
    expect(await neu().get(KEY, PPR_CTX)).not.toBeNull(); // Seite bleibt lesbar (alte Fassung, Erneuerung im Hintergrund)
    expect(tagsManifest.get("events")?.stale).toBe(vorher?.stale);
  });

  it("behalten: nur gesetzte Zeitpunkte innerhalb von 15 Tagen", () => {
    const jetzt = Date.now();
    const tag = 24 * 60 * 60 * 1000;
    expect(Klasse.behalten({ expired: jetzt - tag }, jetzt)).toBe(true);
    expect(Klasse.behalten({ stale: jetzt - 16 * tag }, jetzt)).toBe(false);
    expect(Klasse.behalten({}, jetzt)).toBe(false);
    expect(Klasse.behalten({ expired: jetzt + tag }, jetzt)).toBe(false); // Zukunft: von uns nie gesetzt
  });

  it("kaputte Tag-Datei: Warnung, Start geht weiter", () => {
    fs.mkdirSync(path.join(ordner, "cache"), { recursive: true });
    fs.writeFileSync(path.join(ordner, "cache", "ddd-verworfene-tags.json"), "{kaputt");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(() => neu()).not.toThrow();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
