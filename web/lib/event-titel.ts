// Seitentitel der Eventseiten (Plan docs/plan-search-console-befunde-2026-12-29.md, Schritt 2, E3/E4):
// „<Titel> · <Datum> · <Ort>“, dahinter die Marke aus dem Rahmen in app/layout.tsx („%s · dies.das.düsseldorf“).
// Nur für <title>. H1, Open Graph, Twitter, JSON-LD und Datenbank behalten den Titel aus anzeigeTitel.
import { ortIstOnline } from "./ableitungen";
import { anzeigeTitel } from "./termine";
import type { DddEvent } from "./typen";

/** Höchstlänge des Seitentitels ohne Marke (E3). */
export const TITEL_MAX = 60;

const TRENNER = " · ";

// ---------- Datum (E3) ----------

const tagMonat = (d: string) => `${Number(d.slice(8, 10))}.${Number(d.slice(5, 7))}.`;
const jahr = (d: string) => d.slice(0, 4);

/**
 * Datum für den Titel:
 * - ein Tag: `4.12.`, in einem anderen Jahr als `heute`: `4.1.2027`;
 * - Zeitraum im selben Jahr: `4.12.–11.12.`, in einem anderen Jahr als `heute`: `4.1.–11.4.2027`;
 * - Zeitraum über den Jahreswechsel: `28.12.2026–3.1.2027`;
 * - Ende offen: `ab 4.12.` (nie das vorläufige datum_bis).
 */
export function titelDatum(e: Pick<DddEvent, "datum" | "datum_bis" | "ende_offen">, heute: string): string {
  const mitJahr = (d: string) => (jahr(d) === jahr(heute) ? tagMonat(d) : `${tagMonat(d)}${jahr(d)}`);
  if (e.ende_offen) return `ab ${mitJahr(e.datum)}`;
  const bis = e.datum_bis && e.datum_bis > e.datum ? e.datum_bis : null;
  if (!bis) return mitJahr(e.datum);
  if (jahr(bis) !== jahr(e.datum)) return `${tagMonat(e.datum)}${jahr(e.datum)}–${tagMonat(bis)}${jahr(bis)}`;
  return `${tagMonat(e.datum)}–${mitJahr(bis)}`;
}

// ---------- Ort (E3) ----------

// Nur das ganze Wort „Düsseldorf“ (auch „Duesseldorf“, „Dusseldorf“) – „Düsseldorfer“ bleibt
const DUESSELDORF_WORT = /(?<![\p{L}\p{N}])d(?:ü|ue|u)sseldorf(?![\p{L}\p{N}])/giu;
const RAND = /^[\s\-–—|•·/:,()]+|[\s\-–—|•·/:,()]+$/g;

/** Ortsname für den Titel: ohne das Wort „Düsseldorf“, ohne Randtrenner; „Online“ bei Online-Orten; sonst null. */
export function titelOrt(ort: string | null | undefined): string | null {
  if (!ort) return null;
  if (ortIstOnline(ort)) return "Online";
  const rest = ort.replace(DUESSELDORF_WORT, " ").replace(/\s{2,}/g, " ").replace(RAND, "").trim();
  return rest || null;
}

const UMLAUTE: Record<string, string> = { ä: "ae", ö: "oe", ü: "ue", ß: "ss" };

/** Wörter für den Vergleich: klein, Umlaute ausgeschrieben, jedes Satzzeichen (auch Bindestrich) als Leerzeichen. */
export function vergleichsWoerter(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[äöüß]/g, (z) => UMLAUTE[z])
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
}

/** Steht die Wortfolge des Orts zusammenhängend im Titel? („Hof“ steckt nicht in „Bahnhof“.) */
export function ortImTitel(titel: string, ort: string): boolean {
  const t = vergleichsWoerter(titel);
  const o = vergleichsWoerter(ort);
  if (!o.length || o.length > t.length) return false;
  for (let i = 0; i + o.length <= t.length; i++) {
    if (o.every((w, j) => t[i + j] === w)) return true;
  }
  return false;
}

// ---------- Versalien (E4) ----------

/** Bleiben im umgeschriebenen Titel groß. Bei Bedarf ergänzen. */
export const VERSALIEN_BLEIBEN = new Set([
  "DJ", "DJS", "MC", "DEG", "NRW", "ZDF", "WDR", "ARD", "USA", "UK", "EU", "KI", "XL", "XXL", "TV", "VIP", "FFT", "KIT", "LGBTQ",
]);
// Römische Zahlen aus I, V, X bis XX
const ROEMISCH = /^(?:XX|X?(?:IX|IV|V?I{0,3}))$/;

/** Titel ohne Kleinbuchstaben mit mindestens fünf Buchstaben (E4). */
export function istVersalien(titel: string): boolean {
  if (/\p{Ll}/u.test(titel)) return false;
  return (titel.match(/\p{L}/gu) ?? []).length >= 5;
}

function wortUmschreiben(w: string): string {
  const buchstaben = w.replace(/[^\p{L}\p{N}]/gu, "");
  if (!buchstaben) return w;
  if (/\p{N}/u.test(buchstaben)) return w; // „K20“, „3D“
  if (ROEMISCH.test(buchstaben)) return w; // „II“
  if (VERSALIEN_BLEIBEN.has(buchstaben)) return w; // „DJ“
  const klein = w.toLowerCase().replace(/\p{L}/u, (z) => z.toUpperCase());
  // „O'BRIEN“ → „O'Brien“, „D'ANGELO“ → „D'Angelo“ (ein Buchstabe vor dem Apostroph); „SKI'S“ → „Ski's“ bleibt
  return klein.replace(/^([^\p{L}]*\p{L})(['’])(\p{L})/u, (_, a: string, ap: string, b: string) => `${a}${ap}${b.toUpperCase()}`);
}

/**
 * Großbuchstaben-Titel in normale Schreibweise (E4): zuerst nur an Leerzeichen zerlegen; Stücke mit innerem Punkt oder
 * Schrägstrich („K.I.Z“, „AC/DC“) bleiben ganz; den Rest an –, -, :, & und Klammern weiter zerlegen, Trenner behalten.
 */
export function versalienUmschreiben(titel: string): string {
  if (!istVersalien(titel)) return titel;
  return titel
    .split(/(\s+)/)
    .map((stueck) => {
      if (/^\s*$/.test(stueck)) return stueck;
      if (/[\p{L}\p{N}][./][\p{L}\p{N}]/u.test(stueck)) return stueck;
      return stueck
        .split(/([–—\-:&()[\]]+)/)
        .map((teil) => (/^[–—\-:&()[\]]+$/.test(teil) || !teil ? teil : wortUmschreiben(teil)))
        .join("");
    })
    .join("");
}

// ---------- Zusammensetzen ----------

const ABGESAGT_VORN = /^\s*abgesagt\b/i;
const UNSICHTBAR = /[\u00ad\u200b\ufeff]/g;

/** Kürzt an einer Wortgrenze und hängt „…“ an. */
function kuerzen(t: string, max: number): string {
  if (t.length <= max) return t;
  const schnitt = t.slice(0, Math.max(1, max - 1));
  const wortgrenze = schnitt.lastIndexOf(" ");
  const basis = wortgrenze >= max / 2 ? schnitt.slice(0, wortgrenze) : schnitt;
  return `${basis.replace(/[\s\-–—|•·/:,]+$/, "")}…`;
}

/**
 * Seitentitel einer Eventseite ohne Marke (E3/E4): „Bulle Wintermarkt · 4.12. · Bulle Bistro“.
 * Abgesagt: „Abgesagt: …“ vorn. Über TITEL_MAX fällt zuerst der Ort weg, dann wird der Eventtitel gekürzt;
 * Datum und „Abgesagt:“ fallen nie weg.
 */
export function seitenTitelEvent(e: Pick<DddEvent, "titel" | "ort" | "datum" | "datum_bis" | "ende_offen" | "abgesagt">, heute: string): string {
  // Unsichtbare Zeichen (weicher Trennstrich u. a.) bis zur Bereinigung im Scraper (Plan Schritt 1) hier entfernen
  const basis = versalienUmschreiben(anzeigeTitel(e.titel.replace(UNSICHTBAR, ""), e.ort));
  const vorn = e.abgesagt && !ABGESAGT_VORN.test(basis) ? "Abgesagt: " : "";
  const datum = titelDatum(e, heute);
  const ort = titelOrt(e.ort);
  const mitOrt = ort && !ortImTitel(basis, ort) ? ort : null;

  const voll = [vorn + basis, datum, mitOrt].filter(Boolean).join(TRENNER);
  if (voll.length <= TITEL_MAX) return voll;
  const ohneOrt = `${vorn}${basis}${TRENNER}${datum}`;
  if (ohneOrt.length <= TITEL_MAX) return ohneOrt;
  const platz = TITEL_MAX - vorn.length - TRENNER.length - datum.length;
  return `${vorn}${kuerzen(basis, platz)}${TRENNER}${datum}`;
}
