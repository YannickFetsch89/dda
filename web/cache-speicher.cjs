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
//  3. Aufräumen (Etappe A2, Plan Abschnitt 9, E17–E21): Next löscht gespeicherte Seiten nie. Im laufenden
//     Website-Prozess (nie im Build) geht ein Zeitgeber alle 6 Stunden durch <distDir>/server/route-cache und löscht
//     noindex-Seiten (R1), länger als 7 Tage nicht erneuerte (R2) und abgelaufene (R3). Vorgerenderte Seiten mit Datei
//     unter server/app bleiben immer stehen. Ein gelöschter Eintrag entsteht beim nächsten Abruf neu.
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

// ---------------------------------------------------------------------------------------------------------------------
// Aufräumen des Seitenordners (Etappe A2)
// ---------------------------------------------------------------------------------------------------------------------

/** Schalter (E21). Rückweg: false + Deploy. */
const AUFRAEUMEN_AKTIV = true;
const MINUTE = 60 * 1000;
const TAG = 24 * 60 * MINUTE;
const AUFRAEUMEN_ERSTER_MS = 15 * MINUTE;
const AUFRAEUMEN_TAKT_MS = 6 * 60 * MINUTE;
/** R1: noindex-Seiten löschen, sobald die letzte Erneuerung so lange her ist (keine laufende Erneuerung stören). */
const NOINDEX_FRIST_MS = 15 * MINUTE;
/** R2: länger nicht erneuert (Q-A2-1). */
const NICHT_ERNEUERT_MS = 7 * TAG;
/** R3: abgelaufen (expire des Profils „seite“, 1209600 s). */
const ABGELAUFEN_MS = 14 * TAG;
/** noindex steht live bei Byte ≈ 1.400; 8 KB lassen reichlich Luft. */
const KOPF_BYTES = 8192;
const NOINDEX_MUSTER = 'name="robots" content="noindex';
const PAUSE_ALLE = 200;
const PAUSE_MS = 50;
const ROUTE_CACHE = "route-cache";
/** Höchstens so viele Warnzeilen je Lauf, der Rest wird nur gezählt. */
const WARNUNGEN_MAX = 5;

const schlafen = (ms) => new Promise((r) => setTimeout(r, ms));
const freigeben = () => new Promise((r) => setImmediate(r));

/** Darf dieser Prozess aufräumen? Nur der laufende Website-Prozess, nie der Build (AP4). Gibt den Grund zurück. */
function aufraeumenErlaubt(ctx, env = process.env) {
  if (!AUFRAEUMEN_AKTIV) return "Schalter aus";
  if (env.NEXT_PHASE === "phase-production-build") return "Build";
  if (!ctx || ctx.dev) return "Entwicklung";
  if (ctx.flushToDisk === false) return "ohne Platte";
  if (!ctx.serverDistDir) return "ohne Ordner";
  if (!fs.existsSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ ctx.serverDistDir, "..", "BUILD_ID"))) return "ohne BUILD_ID";
  return null;
}

/** Alle `.html` unter route-cache mit dem Pfad nach `/$/` (ohne die Ordner `.segments`). */
async function* htmlEintraege(ordner, rel = null) {
  let liste;
  try {
    liste = await fs.promises.readdir(/*turbopackIgnore: true*/ ordner, { withFileTypes: true });
  } catch (e) {
    if (e && e.code === "ENOENT") return;
    throw e;
  }
  for (const d of liste) {
    const voll = path.join(/*turbopackIgnore: true*/ ordner, d.name);
    if (d.isDirectory()) {
      if (d.name.endsWith(".segments")) continue;
      // Pfad der Seite beginnt nach dem Ordner „$“ (route-cache/APP_PAGE/<Hash>/$/…)
      const weiter = rel === null ? (d.name === "$" ? "" : null) : path.join(/*turbopackIgnore: true*/ rel, d.name);
      yield* htmlEintraege(voll, weiter);
    } else if (d.isFile() && rel !== null && d.name.endsWith(".html")) {
      yield { datei: voll, pfad: path.join(/*turbopackIgnore: true*/ rel, d.name) };
    }
  }
}

async function ordnerGroesse(ordner) {
  let summe = 0;
  let liste;
  try {
    liste = await fs.promises.readdir(/*turbopackIgnore: true*/ ordner, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const d of liste) {
    const voll = path.join(/*turbopackIgnore: true*/ ordner, d.name);
    if (d.isDirectory()) summe += await ordnerGroesse(voll);
    else summe += (await fs.promises.stat(/*turbopackIgnore: true*/ voll).catch(() => ({ size: 0 }))).size;
  }
  return summe;
}

async function enthaeltNoindex(datei) {
  const fh = await fs.promises.open(/*turbopackIgnore: true*/ datei, "r");
  try {
    const puffer = Buffer.alloc(KOPF_BYTES);
    const { bytesRead } = await fh.read(puffer, 0, KOPF_BYTES, 0);
    return puffer.toString("utf8", 0, bytesRead).includes(NOINDEX_MUSTER);
  } finally {
    await fh.close();
  }
}

/** Welche Regel trifft? null = bleibt. */
async function regelFuer(datei, mtimeMs, jetzt) {
  const alter = jetzt - mtimeMs;
  // noindex zuerst, damit auch alte noindex-Seiten im Log als „noindex“ zählen (Cursor AC2)
  if (alter > NOINDEX_FRIST_MS && (await enthaeltNoindex(datei))) return "noindex";
  if (alter > ABGELAUFEN_MS) return "abgelaufen";
  if (alter > NICHT_ERNEUERT_MS) return "nichtErneuert";
  return null;
}

/**
 * Einen Eintrag löschen (E19): `.html` zuerst – danach sieht get() auf der Platte keinen Eintrag mehr –, dann die übrigen
 * Dateien. Gibt die freigegebenen Bytes zurück, oder null, wenn der Eintrag stehen blieb.
 * Die Größen werden VOR der letzten Prüfung gemessen; Prüfung (Datei-Zeit unverändert) und Löschen der `.html` folgen
 * synchron aufeinander, ohne dass dazwischen anderer Code dieses Prozesses läuft (Cursor AC1). Übrig bleibt nur ein
 * Schreiben der `.html` (Next nutzt writeFile), das der Thread-Pool genau in diesem Augenblick abschließt – dann fehlt dem neuen Eintrag die `.html`, und
 * der nächste Abruf erzeugt ihn neu. Danach wird vor dem Rest noch einmal geprüft, dass keine neue `.html` entstand.
 */
async function eintragLoeschen(html, mtimeMs) {
  const basis = html.slice(0, -".html".length);
  const dateien = [`${basis}.meta`, `${basis}${RSC_SUFFIX}`];
  let bytes = 0;
  for (const d of dateien) bytes += (await fs.promises.stat(/*turbopackIgnore: true*/ d).catch(() => ({ size: 0 }))).size;
  bytes += await ordnerGroesse(`${basis}.segments`);
  // Ab hier synchron: letzte Prüfung und Löschen der .html ohne Unterbrechung
  let vorher;
  try {
    vorher = fs.statSync(/*turbopackIgnore: true*/ html);
  } catch {
    return null; // schon weg
  }
  if (vorher.mtimeMs !== mtimeMs) return null; // inzwischen erneuert
  fs.unlinkSync(/*turbopackIgnore: true*/ html);
  bytes += vorher.size;
  // Hat eine gleichzeitige Erneuerung schon eine neue .html geschrieben, gehören die übrigen Dateien ihr
  if (fs.existsSync(/*turbopackIgnore: true*/ html)) return null;
  for (const d of dateien) await fs.promises.rm(/*turbopackIgnore: true*/ d, { force: true });
  await fs.promises.rm(/*turbopackIgnore: true*/ `${basis}.segments`, { recursive: true, force: true });
  return bytes;
}

let laeuft = false;

/** Ein Aufräum-Lauf über <serverDistDir>/route-cache. Wirft nie; gibt die Zählung zurück (auch für Tests). */
async function aufraeumen(serverDistDir, jetzt = Date.now(), { pauseMs = PAUSE_MS } = {}) {
  const z = { geloescht: 0, noindex: 0, nichtErneuert: 0, abgelaufen: 0, bytes: 0, bleiben: 0, geschuetzt: 0, fehler: 0 };
  if (laeuft) return null;
  laeuft = true;
  const start = Date.now();
  let n = 0;
  try {
    for await (const { datei, pfad } of htmlEintraege(path.join(/*turbopackIgnore: true*/ serverDistDir, ROUTE_CACHE))) {
      if (++n % PAUSE_ALLE === 0) await schlafen(pauseMs);
      else await freigeben();
      try {
        // Vorgerenderte Seite (Build-Datei unter server/app): nie löschen, sonst liefert Next den alten Build-Stand (AP2)
        if (fs.existsSync(/*turbopackIgnore: true*/ path.join(/*turbopackIgnore: true*/ serverDistDir, "app", pfad))) {
          z.geschuetzt++;
          continue;
        }
        const st = await fs.promises.stat(/*turbopackIgnore: true*/ datei).catch(() => null);
        if (!st) continue;
        const regel = await regelFuer(datei, st.mtimeMs, jetzt);
        const bytes = regel ? await eintragLoeschen(datei, st.mtimeMs) : null;
        if (bytes === null) {
          z.bleiben++;
          continue;
        }
        z[regel]++;
        z.geloescht++;
        z.bytes += bytes;
      } catch (e) {
        z.fehler++;
        if (z.fehler <= WARNUNGEN_MAX) console.warn(`Seiten-Speicher: Aufräumen von ${pfad} fehlgeschlagen (${e.message})`);
      }
    }
  } catch (e) {
    z.fehler++;
    console.warn(`Seiten-Speicher: Aufräumen abgebrochen (${e.message})`);
  } finally {
    laeuft = false;
  }
  const mb = (z.bytes / 1024 / 1024).toFixed(1);
  console.log(
    `Seiten-Speicher aufgeräumt: ${z.geloescht} Einträge (noindex ${z.noindex}, 7 Tage ${z.nichtErneuert}, ` +
      `abgelaufen ${z.abgelaufen}), ${mb} MB frei, ${z.bleiben} bleiben, geschützt ${z.geschuetzt}` +
      `${z.fehler ? `, Fehler ${z.fehler}` : ""}, ${((Date.now() - start) / 1000).toFixed(1)} s`,
  );
  return z;
}

let geplant = false;

/** Einmal je Prozess den Zeitgeber setzen (E17). unref: hält den Prozess nicht am Leben. */
function aufraeumenPlanen(ctx) {
  if (geplant || aufraeumenErlaubt(ctx) !== null) return false;
  geplant = true;
  const dir = ctx.serverDistDir;
  const t = setTimeout(() => {
    aufraeumen(dir);
    setInterval(() => aufraeumen(dir), AUFRAEUMEN_TAKT_MS).unref();
  }, AUFRAEUMEN_ERSTER_MS);
  t.unref();
  return true;
}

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
    aufraeumenPlanen(ctx);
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
module.exports.aufraeumen = aufraeumen;
module.exports.aufraeumenErlaubt = aufraeumenErlaubt;
