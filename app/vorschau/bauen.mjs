// Baut aus <name>.vorlage.html die eigenständige Vorschau <name>.html (Standard: startanimation; auch konto-hinweis):
// Die Schriften aus dem Repo werden als data:-Adressen eingebettet, weil Browser bei per Doppelklick geöffneten
// Dateien (file://) Schriften aus anderen Ordnern oft sperren. Keine Abhängigkeiten, nur Node.
// Aufruf (im Projektordner): node app/vorschau/bauen.mjs [name]
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ordner = dirname(fileURLToPath(import.meta.url));
const name = process.argv[2] ?? "startanimation";
const vorlage = readFileSync(resolve(ordner, `${name}.vorlage.html`), "utf8");
const typen = { woff2: "font/woff2", ttf: "font/ttf" };
let anzahl = 0;
const html = vorlage.replace(/url\("(\.\.\/\.\.\/[^"]+\.(woff2|ttf))"\)/g, (_, pfad, endung) => {
  anzahl++;
  const daten = readFileSync(resolve(ordner, pfad)).toString("base64");
  return `url("data:${typen[endung]};base64,${daten}")`;
});
if (anzahl === 0) throw new Error("Keine Schriften in der Vorlage gefunden");
const ziel = resolve(ordner, `${name}.html`);
writeFileSync(ziel, html.replace("<!--\n", `<!--\n  ERZEUGT von app/vorschau/bauen.mjs aus ${name}.vorlage.html – Änderungen in der Vorlage machen.\n`));
console.log(`${anzahl} Schriften eingebettet → ${ziel} (${(html.length / 1e6).toFixed(1)} MB)`);
