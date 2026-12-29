// Eigener Seiten-Speicher (Plan docs/plan-crawl-geschwindigkeit-2026-12-21.md, Spike Schritt 2, Entscheidung E15).
//
// Warum: Next 16.4.6 legt zur Laufzeit erzeugte, vollständig statische Seiten (ISR mit Cache Components) unter
// <distDir>/server/route-cache/… ab, schreibt dabei aber die Datei `.rsc` nicht (file-system-cache.js, set():
// `!ctx.isRoutePPREnabled`), verlangt sie beim Lesen jedoch (get(): `!ctx.isRoutePPREnabled || postponed == null`).
// Folge: Nach einem Neustart oder sobald eine Seite aus dem Arbeitsspeicher (50 MB) verdrängt ist, rendert Next neu.
//
// Diese Klasse ist der eingebaute Datei-Speicher von Next mit genau zwei Ergänzungen:
//  1. set(): schreibt die fehlende `.rsc`-Datei – unter genau der Bedingung, unter der get() sie liest – und zwar VOR
//     den übrigen Dateien (get() liest zuerst `.html`; so ist ein Eintrag mit `.html` immer vollständig). Geschrieben
//     wird in eine temporäre Datei, die dann in einem Schritt umbenannt wird: Bei einer Erneuerung liest ein Abruf so
//     nie eine halb geschriebene `.rsc` (Cursor CA1), sondern die alte oder die neue ganz.
//  2. revalidateTag(): hält die Liste verworfener Tags zusätzlich in <distDir>/cache/ddd-verworfene-tags.json fest und
//     lädt sie beim Start. Sonst vergäße ein Neustart zwischen Admin-Änderung und Abruf die gezielte Verwerfung (G2).
// Alles andere (Arbeitsspeicher, Lebensdauer, Tag-Prüfung, Pfade) bleibt Next überlassen.
//
// Hängt an internen Modulen von Next. tests/cache-speicher.test.ts prüft deshalb die Annahmen gegen den installierten
// Quelltext – nach einem Next-Update schlägt er fehl, bevor sich etwas still ändert. Reines CommonJS (kein Build-Schritt).
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const FileSystemCache = require("next/dist/server/lib/incremental-cache/file-system-cache").default;
const { tagsManifest } = require("next/dist/server/lib/incremental-cache/tags-manifest.external");

const APP_PAGE = "APP_PAGE";
const RSC_SUFFIX = ".rsc";
/** Verworfene Tags länger als die Lebensdauer einer Seite (14 Tage) zu merken, bringt nichts. */
const TAG_AUFBEWAHRUNG_MS = 15 * 24 * 60 * 60 * 1000;
const TAG_DATEI = "ddd-verworfene-tags.json";
/** Zähler für eindeutige Namen temporärer Dateien (gleichzeitige Erneuerungen derselben Seite). */
let tmpZaehler = 0;

/** Datei atomar ersetzen: temporäre Datei daneben, dann umbenennen (ersetzt eine vorhandene Datei in einem Schritt). */
async function atomarSchreiben(ziel, inhalt) {
  await fs.promises.mkdir(/*turbopackIgnore: true*/ path.dirname(ziel), { recursive: true });
  const tmp = `${ziel}.${process.pid}.${++tmpZaehler}.tmp`;
  try {
    await fs.promises.writeFile(/*turbopackIgnore: true*/ tmp, inhalt);
    await fs.promises.rename(/*turbopackIgnore: true*/ tmp, ziel);
  } catch (e) {
    await fs.promises.rm(/*turbopackIgnore: true*/ tmp, { force: true }).catch(() => {});
    throw e;
  }
}

/** Muss `.rsc` geschrieben werden? Spiegel der Lesebedingung in FileSystemCache.get() (Next 16.4.6). */
function rscNoetig(data, ctx) {
  return (
    !!data &&
    data.kind === APP_PAGE &&
    !ctx.fetchCache &&
    !ctx.isFallback &&
    !!ctx.isRoutePPREnabled &&
    data.postponed == null &&
    data.rscData != null
  );
}

/** Einträge, die noch etwas bewirken können (verworfen oder veraltet innerhalb der Aufbewahrung). */
function behalten(eintrag, jetzt) {
  const zeiten = [eintrag.stale, eintrag.expired].filter((z) => typeof z === "number" && z <= jetzt);
  return zeiten.length > 0 && Math.max(...zeiten) > jetzt - TAG_AUFBEWAHRUNG_MS;
}

let geladen = false;

/** Einmal je Prozess: gespeicherte Tags in die Tag-Liste von Next übernehmen (vorhandene Werte gehen vor). */
function tagsLaden(datei) {
  if (geladen || !datei) return;
  geladen = true;
  try {
    const daten = JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ datei, "utf8"));
    const jetzt = Date.now();
    let n = 0;
    for (const [tag, eintrag] of Object.entries(daten)) {
      if (!eintrag || typeof eintrag !== "object" || tagsManifest.has(tag) || !behalten(eintrag, jetzt)) continue;
      tagsManifest.set(tag, eintrag);
      n++;
    }
    if (n) console.log(`Seiten-Speicher: ${n} verworfene Tags aus ${TAG_DATEI} übernommen`);
  } catch (e) {
    if (e && e.code !== "ENOENT") console.warn(`Seiten-Speicher: ${TAG_DATEI} nicht lesbar (${e.message})`);
  }
}

/** Tag-Liste atomar schreiben (temporäre Datei + Umbenennen). Fehler → Warnung, Next arbeitet normal weiter. */
function tagsSpeichern(datei) {
  if (!datei) return;
  const jetzt = Date.now();
  const daten = {};
  for (const [tag, eintrag] of tagsManifest) if (behalten(eintrag, jetzt)) daten[tag] = eintrag;
  try {
    fs.mkdirSync(/*turbopackIgnore: true*/ path.dirname(datei), { recursive: true });
    const tmp = `${datei}.${process.pid}.tmp`;
    fs.writeFileSync(/*turbopackIgnore: true*/ tmp, JSON.stringify(daten));
    fs.renameSync(/*turbopackIgnore: true*/ tmp, datei);
  } catch (e) {
    console.warn(`Seiten-Speicher: ${TAG_DATEI} nicht schreibbar (${e.message})`);
  }
}

class DddCacheSpeicher extends FileSystemCache {
  constructor(ctx) {
    super(ctx);
    // <distDir>/cache bleibt beim Build erhalten (next build leert den Ordner bis auf cache)
    this.tagDatei = ctx.serverDistDir ? path.join(ctx.serverDistDir, "..", "cache", TAG_DATEI) : null;
    tagsLaden(this.tagDatei);
  }

  async set(key, data, ctx) {
    if (this.flushToDisk && rscNoetig(data, ctx)) {
      try {
        await atomarSchreiben(this.getFilePath(`${key}${RSC_SUFFIX}`, APP_PAGE), data.rscData);
      } catch (e) {
        // Ohne `.rsc` verhält sich der Eintrag wie bisher (neu rendern nach Neustart/Verdrängung)
        console.warn(`Seiten-Speicher: .rsc für ${key} nicht geschrieben (${e.message})`);
      }
    }
    return super.set(key, data, ctx);
  }

  async revalidateTag(tags, durations) {
    await super.revalidateTag(tags, durations);
    tagsSpeichern(this.tagDatei);
  }
}

module.exports = DddCacheSpeicher;
module.exports.default = DddCacheSpeicher;
module.exports.rscNoetig = rscNoetig;
module.exports.behalten = behalten;
module.exports.atomarSchreiben = atomarSchreiben;
