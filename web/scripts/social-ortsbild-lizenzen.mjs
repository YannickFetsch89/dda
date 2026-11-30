// Erzeugt web/lib/social/ortsbild-lizenzen.json aus data/spielstaetten/bilder.csv (Plan docs/plan-social-2026-11-25.md, E6).
// Aufruf (in web/): node scripts/social-ortsbild-lizenzen.mjs
// Ein Test (tests/social-bildquellen.test.ts) prüft, dass die JSON-Datei zur CSV passt.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HIER = dirname(fileURLToPath(import.meta.url));
export const CSV = join(HIER, "..", "..", "data", "spielstaetten", "bilder.csv");
export const ZIEL = join(HIER, "..", "lib", "social", "ortsbild-lizenzen.json");

/** Slug → Lizenz aus der CSV (Semikolon, erste Zeile Kopf). */
export function lizenzenLesen(text) {
  const zeilen = text.replace(/^﻿/, "").split(/\r?\n/).filter((z) => z.trim());
  const kopf = zeilen[0].split(";");
  const iSlug = kopf.indexOf("slug");
  const iLizenz = kopf.indexOf("lizenz");
  const aus = {};
  for (const z of zeilen.slice(1)) {
    const teile = z.split(";");
    if (teile[iSlug]) aus[teile[iSlug].trim()] = (teile[iLizenz] ?? "").trim();
  }
  return Object.fromEntries(Object.entries(aus).sort(([a], [b]) => a.localeCompare(b)));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const daten = lizenzenLesen(readFileSync(CSV, "utf8"));
  writeFileSync(ZIEL, JSON.stringify(daten, null, 1) + "\n");
  console.log(`${Object.keys(daten).length} Ortsbilder → ${ZIEL}`);
}
