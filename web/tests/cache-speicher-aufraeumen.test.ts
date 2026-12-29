// Aufräumen des Seiten-Speichers (Plan Crawl-Geschwindigkeit, Abschnitt 9, Etappe A2, E17–E21; web/cache-speicher.cjs).
// 1. Annahmen gegen den installierten Quelltext von Next (Ablage, Lesereihenfolge, Build-Phase).
// 2. Verhalten mit echtem Datei-Speicher von Next in einem Temp-Ordner: Regeln R1–R3, Schutz vorgerenderter Seiten,
//    Reihenfolge beim Löschen, Fehler, kein Lauf im Build.
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const require = createRequire(import.meta.url);
const NEXT = path.dirname(require.resolve("next/package.json"));
const nextDatei = (datei: string) => fs.readFileSync(path.join(NEXT, "dist", datei), "utf8");

type Zaehlung = {
  geloescht: number;
  noindex: number;
  nichtErneuert: number;
  abgelaufen: number;
  bytes: number;
  bleiben: number;
  geschuetzt: number;
  fehler: number;
};
type Speicher = {
  set(key: string, data: unknown, ctx: Record<string, unknown>): Promise<void>;
  get(key: string, ctx: Record<string, unknown>): Promise<{ value: Record<string, unknown> } | null>;
};
type Modul = (new (ctx: Record<string, unknown>) => Speicher) & {
  aufraeumen(serverDistDir: string, jetzt?: number, opt?: { pauseMs?: number }): Promise<Zaehlung | null>;
  aufraeumenErlaubt(ctx: Record<string, unknown>, env?: Record<string, string | undefined>): string | null;
};

const MIN = 60 * 1000;
const TAG = 24 * 60 * MIN;
const PPR_CTX = { kind: "APP_PAGE", isRoutePPREnabled: true, isFallback: false };
const CC = { cacheControl: { revalidate: 600, expire: 1209600 } };
const PRAEFIX = "/route-cache/APP_PAGE/abc123/$";
const NOINDEX = '<html><head><meta name="robots" content="noindex, follow"/></head><body>alt</body></html>';
const INDEX = '<html><head><meta name="robots" content="index, follow"/></head><body>neu</body></html>';

function seite(html: string) {
  return {
    kind: "APP_PAGE",
    html,
    rscData: Buffer.from("RSC"),
    postponed: undefined,
    headers: { "x-next-cache-tags": "events" },
    status: 200,
    segmentData: new Map([["/_full", Buffer.from("SEG")]]),
  };
}

describe("Annahmen über Next (Aufräumen)", () => {
  it("Ablage unter server/route-cache, .html zuerst gelesen, Lesefehler → kein Eintrag", () => {
    expect(nextDatei("server/lib/route-cache-key.js")).toContain("const ROUTE_CACHE_DIRECTORY = 'route-cache';");
    const fsc = nextDatei("server/lib/incremental-cache/file-system-cache.js");
    // get(): erst die .html, dann .meta; ein Lesefehler endet im catch mit null
    const html = fsc.indexOf("`${readKey}.html`, kind);");
    const meta = fsc.indexOf("filePath.replace(/\\.html$/, _constants.NEXT_META_SUFFIX)");
    expect(html).toBeGreaterThan(0);
    expect(meta).toBeGreaterThan(html);
    expect(fsc).toMatch(/\} catch \s*\{\s*if \(seedRead\) \{[\s\S]{0,120}return null;/);
    // Build-Stand vorgerenderter Seiten: Frische aus routeCacheLastModified, nicht aus der Datei-Zeit (AP5)
    expect(fsc).toContain("meta.routeCacheLastModified = data.lastModified;");
    expect(fsc).toContain("lastModified: meta.routeCacheLastModified ?? mtime.getTime(),");
  });

  it("Build setzt NEXT_PHASE vor den Build-Workern (AP4)", () => {
    const build = nextDatei("build/index.js");
    const phase = build.indexOf("process.env.NEXT_PHASE = _constants1.PHASE_PRODUCTION_BUILD;");
    const worker = build.indexOf("staticWorker = createStaticWorker(");
    expect(phase).toBeGreaterThan(0);
    expect(worker).toBeGreaterThan(phase);
    expect(nextDatei("shared/lib/constants.js")).toContain("PHASE_PRODUCTION_BUILD = 'phase-production-build'");
  });
});

describe("Aufräumen des Seiten-Speichers", () => {
  let ordner: string;
  let server: string;
  let M: Modul;
  let log: ReturnType<typeof vi.spyOn>;
  let warn: ReturnType<typeof vi.spyOn>;

  const ctx = (extra: Record<string, unknown> = {}) => ({
    fs: require("next/dist/server/lib/node-fs-methods").nodeFs,
    flushToDisk: true,
    serverDistDir: server,
    revalidatedTags: [],
    maxMemoryCacheSize: 0, // ohne Arbeitsspeicher: get() liest die Platte
    dev: false,
    ...extra,
  });
  const speicher = () => new M(ctx());
  const htmlDatei = (pfad: string) => path.join(server, "route-cache", "APP_PAGE", "abc123", "$", `${pfad}.html`);

  /** Echten Eintrag über Next schreiben und die letzte Erneuerung zurückdatieren. */
  async function eintrag(pfad: string, html: string, alterMs: number) {
    await speicher().set(`${PRAEFIX}/${pfad}`, seite(html), { ...PPR_CTX, ...CC });
    const t = new Date(Date.now() - alterMs);
    fs.utimesSync(htmlDatei(pfad), t, t);
  }
  const da = async (pfad: string) => (await speicher().get(`${PRAEFIX}/${pfad}`, PPR_CTX)) !== null;
  const reste = (pfad: string) => {
    const basis = htmlDatei(pfad).slice(0, -5);
    return [".html", ".meta", ".rsc", ".segments"].filter((e) => fs.existsSync(basis + e));
  };
  const lauf = () => M.aufraeumen(server, Date.now(), { pauseMs: 0 }) as Promise<Zaehlung>;

  beforeEach(() => {
    ordner = fs.mkdtempSync(path.join(os.tmpdir(), "ddd-aufraeumen-"));
    server = path.join(ordner, "server");
    delete require.cache[require.resolve("../cache-speicher.cjs")];
    M = require("../cache-speicher.cjs");
    log = vi.spyOn(console, "log").mockImplementation(() => {});
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(ordner, { recursive: true, force: true });
  });

  it("R1: noindex-Seite wird gelöscht, auch wenn sie erst vor 1 Stunde erneuert wurde – ganz, ohne Reste", async () => {
    await eintrag("event/musik/vorbei-2026-11-15", NOINDEX, 60 * MIN);
    expect(await da("event/musik/vorbei-2026-11-15")).toBe(true);
    const z = await lauf();
    expect(z).toMatchObject({ geloescht: 1, noindex: 1, bleiben: 0, fehler: 0 });
    expect(z.bytes).toBeGreaterThan(0);
    expect(reste("event/musik/vorbei-2026-11-15")).toEqual([]);
    expect(await da("event/musik/vorbei-2026-11-15")).toBe(false);
  });

  it("R1: noindex-Seite, die vor weniger als 15 Minuten erneuert wurde, bleibt", async () => {
    await eintrag("event/musik/vorbei-2026-11-16", NOINDEX, 5 * MIN);
    expect(await lauf()).toMatchObject({ geloescht: 0, bleiben: 1 });
    expect(await da("event/musik/vorbei-2026-11-16")).toBe(true);
  });

  it("R2/R3: indexierbare Seite bleibt bis 7 Tage, danach weg; abgelaufene getrennt gezählt", async () => {
    await eintrag("event/kultur/sechs-tage", INDEX, 6 * TAG);
    await eintrag("event/kultur/acht-tage", INDEX, 8 * TAG);
    await eintrag("event/kultur/fuenfzehn-tage", INDEX, 15 * TAG);
    const z = await lauf();
    expect(z).toMatchObject({ geloescht: 2, nichtErneuert: 1, abgelaufen: 1, noindex: 0, bleiben: 1 });
    expect(await da("event/kultur/sechs-tage")).toBe(true);
    expect(await da("event/kultur/acht-tage")).toBe(false);
    expect(await da("event/kultur/fuenfzehn-tage")).toBe(false);
  });

  it("geschützt: Seite mit Build-Datei unter server/app bleibt, auch noindex und 20 Tage alt (AP2), auch „/“", async () => {
    await eintrag("rss", NOINDEX, 20 * TAG);
    await eintrag("index", INDEX, 20 * TAG);
    fs.mkdirSync(path.join(server, "app"), { recursive: true });
    fs.writeFileSync(path.join(server, "app", "rss.html"), "build");
    fs.writeFileSync(path.join(server, "app", "index.html"), "build");
    expect(await lauf()).toMatchObject({ geloescht: 0, geschuetzt: 2 });
    expect(reste("rss")).toEqual([".html", ".meta", ".rsc", ".segments"]);
  });

  it("nur route-cache: Tag-Datei, Build-Dateien und BUILD_ID bleiben", async () => {
    await eintrag("event/musik/vorbei-2026-11-17", NOINDEX, 60 * MIN);
    const tagDatei = path.join(ordner, "cache", "ddd-verworfene-tags.json");
    fs.mkdirSync(path.dirname(tagDatei), { recursive: true });
    fs.writeFileSync(tagDatei, "{}");
    fs.writeFileSync(path.join(ordner, "BUILD_ID"), "x");
    fs.mkdirSync(path.join(server, "app", "event"), { recursive: true });
    fs.writeFileSync(path.join(server, "app", "event", "[kategorie].html"), NOINDEX);
    const alt = new Date(Date.now() - 30 * TAG);
    fs.utimesSync(path.join(server, "app", "event", "[kategorie].html"), alt, alt);
    await lauf();
    expect(fs.existsSync(tagDatei)).toBe(true);
    expect(fs.existsSync(path.join(ordner, "BUILD_ID"))).toBe(true);
    expect(fs.existsSync(path.join(server, "app", "event", "[kategorie].html"))).toBe(true);
  });

  it("E19: neue .html zwischen Löschen und Rest – die übrigen Dateien bleiben der Erneuerung", async () => {
    const pfad = "event/musik/vorbei-2026-11-18";
    await eintrag(pfad, NOINDEX, 60 * MIN);
    const echt = fs.promises.unlink.bind(fs.promises);
    vi.spyOn(fs.promises, "unlink").mockImplementation(async (p) => {
      await echt(p);
      fs.writeFileSync(String(p), INDEX); // gleichzeitige Erneuerung schreibt die Seite neu
    });
    expect(await lauf()).toMatchObject({ geloescht: 0, bleiben: 1 });
    expect(reste(pfad)).toEqual([".html", ".meta", ".rsc", ".segments"]);
    expect(await da(pfad)).toBe(true);
  });

  it("E19: inzwischen erneuert (andere Datei-Zeit) – Eintrag bleibt", async () => {
    const pfad = "event/musik/vorbei-2026-11-19";
    await eintrag(pfad, NOINDEX, 60 * MIN);
    const echt = fs.promises.open.bind(fs.promises);
    vi.spyOn(fs.promises, "open").mockImplementation(async (...a: Parameters<typeof fs.promises.open>) => {
      const fh = await echt(...a);
      fs.utimesSync(htmlDatei(pfad), new Date(), new Date()); // Erneuerung während der noindex-Prüfung
      return fh;
    });
    expect(await lauf()).toMatchObject({ geloescht: 0, bleiben: 1 });
    expect(await da(pfad)).toBe(true);
  });

  it("Fehler beim Löschen: Warnung, der Lauf geht weiter", async () => {
    await eintrag("event/musik/a-2026-11-20", NOINDEX, 60 * MIN);
    await eintrag("event/musik/b-2026-11-20", NOINDEX, 60 * MIN);
    const echt = fs.promises.unlink.bind(fs.promises);
    let erster = true;
    vi.spyOn(fs.promises, "unlink").mockImplementation(async (p) => {
      if (erster) {
        erster = false;
        throw new Error("EPERM test");
      }
      return echt(p);
    });
    const z = await lauf();
    expect(z).toMatchObject({ geloescht: 1, fehler: 1 });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("Logzeile je Lauf; fehlender Ordner ist kein Fehler", async () => {
    expect(await lauf()).toMatchObject({ geloescht: 0, fehler: 0 });
    expect(String(log.mock.calls.at(-1)?.[0])).toMatch(/^Seiten-Speicher aufgeräumt: 0 Einträge \(noindex 0, 7 Tage 0/);
  });

  it("nie zwei Läufe gleichzeitig", async () => {
    await eintrag("event/musik/c-2026-11-21", NOINDEX, 60 * MIN);
    const [a, b] = await Promise.all([lauf(), lauf()]);
    expect([a, b].filter((x) => x === null)).toHaveLength(1);
  });

  it("aufraeumenErlaubt: nie im Build, nicht in der Entwicklung, nur mit BUILD_ID (AP4)", () => {
    expect(M.aufraeumenErlaubt(ctx(), {})).toBe("ohne BUILD_ID");
    fs.mkdirSync(ordner, { recursive: true });
    fs.writeFileSync(path.join(ordner, "BUILD_ID"), "x");
    expect(M.aufraeumenErlaubt(ctx(), {})).toBeNull();
    expect(M.aufraeumenErlaubt(ctx(), { NEXT_PHASE: "phase-production-build" })).toBe("Build");
    expect(M.aufraeumenErlaubt(ctx({ dev: true }), {})).toBe("Entwicklung");
    expect(M.aufraeumenErlaubt(ctx({ flushToDisk: false }), {})).toBe("ohne Platte");
  });

  it("Zeitgeber: im Build keiner, im Website-Prozess genau einer (unref, 15 Minuten)", () => {
    fs.writeFileSync(path.join(ordner, "BUILD_ID"), "x");
    const timeout = vi.spyOn(globalThis, "setTimeout");
    const vorher = process.env.NEXT_PHASE;
    try {
      process.env.NEXT_PHASE = "phase-production-build";
      new M(ctx());
      expect(timeout.mock.calls.filter((c) => c[1] === 15 * MIN)).toHaveLength(0);
      delete process.env.NEXT_PHASE;
      new M(ctx());
      new M(ctx()); // zweiter Speicher im selben Prozess: kein zweiter Zeitgeber
      const zeitgeber = timeout.mock.calls.filter((c) => c[1] === 15 * MIN);
      expect(zeitgeber).toHaveLength(1);
    } finally {
      if (vorher === undefined) delete process.env.NEXT_PHASE;
      else process.env.NEXT_PHASE = vorher;
      for (const r of timeout.mock.results) clearTimeout(r.value as NodeJS.Timeout);
    }
  });
});
