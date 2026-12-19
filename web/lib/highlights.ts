// Highlights im Ausblick (Plan docs/plan-ausblick-highlights-2026-12-18.md, Abschnitt 4, Schritt 3).
// Rein und getestet (tests/highlights.test.ts): keine Datenbank, keine Uhr. Kandidaten sind genau die Ausblick-
// Einträge (istAusblickEvent mit E18 und E23, gebündelt); Ortsklassen, Interessen und Merkliste übergibt der Aufrufer.
//
// Grundsätze:
// - Wert aus mehreren Signalen (E7), kein Signal entscheidet allein; Gleichstand über nachBeliebtheit.
// - Je Monat höchstens 12; Vielfalt (E8) gilt für alles, auch Redaktion „ja“ (Cursor 25).
// - „nein“ nie, „ja“ zuerst (in den Grenzen); persönlich 8 + Stadt 4, aufgefüllt mit Stadt (E3).
// - Sensible Events sind weder Eingabe noch Vorschlag (E13); ein Event steht je Monat nur einmal (Cursor 24).
import { istHeimspiel, istKostenlos, istSammelort, nachBeliebtheit, uhrzeitenVon } from "./ableitungen";
import type { AusblickEintrag } from "./ausblick";
import { wochentag } from "./datum";
import type { Interessen } from "./fuer-dich";
import { KATEGORIEN } from "./kategorien";
import { stadtteilSlug } from "./landing";
import type { OrtKlasse } from "./spielstaetten-daten";
import { stadtteilName } from "./stadtteile";
import { basisTitel, norm } from "./termine";
import type { DddEvent } from "./typen";

// ── Konstanten (Startgewichte, Abschnitt 4; nach dem ersten Lauf anpassen, Abnahme 8) ─────────────────────────

export const HIGHLIGHTS_JE_MONAT = 12;
export const PERSOENLICH_MAX = 8;
export const JE_HAUS_MAX = 4;
export const JE_KATEGORIE_MAX = 6;
/** Mindestwert für persönliche Highlights (Abschnitt 4, Abnahme 15) */
export const PERSOENLICH_SCHWELLE = 25;

const KLASSE_PUNKTE: Record<OrtKlasse, number> = { XL: 40, L: 25, M: 10, S: 0 };
const KLASSE_UNBEKANNT = 5;
const BEKANNTHEIT_JE_STUFE = 8;
const QUELLE_PUNKTE = 5;
const QUELLEN_MAX = 15;
const MEHRTAEGIG_PUNKTE = 5;

const P_KATEGORIE = 10;
const P_UNTERKATEGORIE = 15;
const P_STADTTEIL = 5;
const P_MERKMAL = 5;
const P_GLEICHER_TITEL = 30;
const P_GLEICHES_HAUS = 15;
const P_GLEICHE_UNTERKATEGORIE = 10;

const MERKMAL_TEXT: Record<string, string> = {
  kostenlos: "kostenlos",
  "mit-kindern": "mit Kindern",
  abends: "abends",
  tagsueber: "tagsüber",
  wochenende: "am Wochenende",
};

const UNTER_NAME = new Map<string, string>(KATEGORIEN.flatMap((k) => k.unterkategorien.map((u) => [`${k.slug}/${u.slug}`, u.name] as [string, string])));
const KATEGORIE_NAME = new Map<string, string>(KATEGORIEN.map((k) => [k.slug as string, k.name] as [string, string]));

// Ansichten (E4, E15) in eigener kleiner Datei, damit die Client-Komponente nur diese lädt
export { ANSICHTEN, ANSICHT_SCHLUESSEL, type HighlightsAnsicht } from "./highlights-ansicht";

// ── Typen ─────────────────────────────────────────────────────────────────────────────────────────────────────

export type HighlightArt = "persoenlich" | "stadt";

export interface Highlight {
  eintrag: AusblickEintrag;
  art: HighlightArt;
  /** Highlight-Wert (Abschnitt 4) */
  wert: number;
  /** Grund für persönliche Karten („Weil du Konzerte magst“), sonst null */
  grund: string | null;
}

/** Highlights eines Monats (YYYY-MM), in Datumsreihenfolge. */
export interface HighlightMonat {
  monat: string;
  liste: Highlight[];
}

/** Persönliche Eingabe – nur mit Einwilligung (profiles.personalisierung) übergeben, sonst null. */
export interface PersoenlicheEingabe {
  interessen: Interessen | null;
  /** Gemerkte Events in Zukunft und Vergangenheit (E13), ohne sensible */
  gemerkt: DddEvent[];
  /** IDs aus event_sensibel: weder Eingabe noch Vorschlag */
  sensibel: ReadonlySet<string>;
}

// ── Wert ──────────────────────────────────────────────────────────────────────────────────────────────────────

/** Monat eines Eintrags im Ausblick: Monat des Termins, laufende Events (Beginn vor heute) im aktuellen Monat. */
export function highlightMonat(e: Pick<DddEvent, "datum">, heute: string): string {
  return (e.datum < heute ? heute : e.datum).slice(0, 7);
}

/** Highlight-Wert eines Eintrags (Abschnitt 4). `klassen`: Ortsklasse je ort_id. */
export function highlightWert(x: AusblickEintrag, klassen: ReadonlyMap<string, OrtKlasse>): number {
  const e = x.e;
  const klasse = e.ort_id ? klassen.get(e.ort_id) : undefined;
  let wert = klasse ? KLASSE_PUNKTE[klasse] : KLASSE_UNBEKANNT;
  if (e.bekanntheit && e.bekanntheit >= 1 && e.bekanntheit <= 5) wert += (e.bekanntheit - 1) * BEKANNTHEIT_JE_STUFE;
  if (e.quellen_anzahl && e.quellen_anzahl > 1) wert += Math.min((e.quellen_anzahl - 1) * QUELLE_PUNKTE, QUELLEN_MAX);
  if ((e.datum_bis && e.datum_bis > e.datum) || x.termine > 1) wert += MEHRTAEGIG_PUNKTE;
  return wert;
}

// ── Persönliche Punkte (Abschnitt 4, E13) ─────────────────────────────────────────────────────────────────────

interface Treffer {
  punkte: number;
  grund: string;
}

function hausSchluessel(e: DddEvent): string | null {
  if (e.ort_id) return e.ort_id;
  if (!e.ort || istSammelort(e.ort)) return null;
  return norm(e.ort) || null;
}

function titelKern(e: DddEvent): string {
  return norm(basisTitel(e.titel));
}

function kurz(text: string, max = 32): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

/** Ähnlichkeit zu gemerkten Events: je Signal nur das stärkste (Reihe/Titelkern 30, Haus 15, Unterkategorie 10). */
function merkTreffer(e: DddEvent, gemerkt: DddEvent[]): Treffer | null {
  let bester: Treffer | null = null;
  const kern = titelKern(e);
  const haus = hausSchluessel(e);
  for (const g of gemerkt) {
    if (g.id === e.id) continue;
    let punkte = 0;
    if ((e.reihe && g.reihe && e.reihe.slug === g.reihe.slug) || (kern && kern === titelKern(g))) punkte = P_GLEICHER_TITEL;
    else if (haus && haus === hausSchluessel(g)) punkte = P_GLEICHES_HAUS;
    else if (e.unterkategorie && e.unterkategorie !== "keine" && e.unterkategorie === g.unterkategorie && e.kategorie === g.kategorie) {
      punkte = P_GLEICHE_UNTERKATEGORIE;
    }
    if (punkte && (!bester || punkte > bester.punkte)) bester = { punkte, grund: `Du hast ‚${kurz(g.titel)}‘ gemerkt` };
  }
  return bester;
}

/**
 * Persönliche Punkte und Grund eines Events. 0 Punkte = passt nicht. Ein selbst gemerktes Event bekommt den Grund
 * „Gemerkt“ und Vorrang (E13: „belegt einen Platz“).
 */
export function persoenlichePunkte(e: DddEvent, p: PersoenlicheEingabe): { punkte: number; grund: string | null; gemerkt: boolean } {
  if (p.sensibel.has(e.id)) return { punkte: 0, grund: null, gemerkt: false };
  const gemerkt = p.gemerkt.filter((g) => !p.sensibel.has(g.id));
  if (gemerkt.some((g) => g.id === e.id)) return { punkte: 1000, grund: "Gemerkt", gemerkt: true };

  const i = p.interessen ?? {};
  const kategorien = new Set(i.kategorien ?? []);
  const vonAllem = KATEGORIEN.every((k) => kategorien.has(k.slug));
  const unter = new Set(i.unterkategorien ?? []);
  const stadtteile = new Set(i.stadtteile ?? []);
  const merkmale = new Set(i.merkmale ?? []);
  const treffer: Treffer[] = [];

  const unterSchluessel = e.unterkategorie && e.unterkategorie !== "keine" ? `${e.kategorie}/${e.unterkategorie}` : null;
  if (unterSchluessel && unter.has(unterSchluessel)) {
    treffer.push({ punkte: P_UNTERKATEGORIE, grund: `Weil du ${UNTER_NAME.get(unterSchluessel) ?? KATEGORIE_NAME.get(e.kategorie)} magst` });
  }
  if (!vonAllem && kategorien.has(e.kategorie)) treffer.push({ punkte: P_KATEGORIE, grund: `Weil du ${KATEGORIE_NAME.get(e.kategorie) ?? e.kategorie} magst` });
  if (e.stadtteil && stadtteile.has(stadtteilSlug(e.stadtteil))) treffer.push({ punkte: P_STADTTEIL, grund: `In ${stadtteilName(e.stadtteil)}` });

  const zeiten = uhrzeitenVon(e);
  const merkmalTrifft: Record<string, boolean> = {
    kostenlos: istKostenlos(e),
    "mit-kindern": e.kategorie === "familie",
    abends: zeiten.some((z) => z >= "17:00"),
    tagsueber: zeiten.some((z) => z < "17:00"),
    wochenende: [5, 6, 0].includes(wochentag(e.datum)),
  };
  const merkmal = Object.keys(MERKMAL_TEXT).find((m) => merkmale.has(m) && merkmalTrifft[m]);
  if (merkmal) treffer.push({ punkte: P_MERKMAL, grund: `Passt zu „${MERKMAL_TEXT[merkmal]}“` });

  const m = merkTreffer(e, gemerkt);
  if (m) treffer.push(m);

  const punkte = treffer.reduce((s, t) => s + t.punkte, 0);
  const grund = treffer.length ? [...treffer].sort((a, b) => b.punkte - a.punkte)[0].grund : null;
  return { punkte, grund, gemerkt: false };
}

// ── Vielfalt (E8) ─────────────────────────────────────────────────────────────────────────────────────────────

function verein(e: DddEvent): string | null {
  if (!istHeimspiel(e)) return null;
  const text = `${e.titel} ${e.ort}`.toLowerCase();
  if (/fortuna/.test(text)) return "fortuna";
  if (/\bdeg\b|düsseldorfer eg/.test(text)) return "deg";
  return norm(e.ort);
}

/** Zählt Haus, Kategorie und Heimspiel je Verein eines Monats; `passt` prüft die Grenzen vor dem Aufnehmen. */
class Vielfalt {
  private haus = new Map<string, number>();
  private kategorie = new Map<string, number>();
  private vereine = new Set<string>();

  passt(e: DddEvent): boolean {
    const h = hausSchluessel(e);
    if (h && (this.haus.get(h) ?? 0) >= JE_HAUS_MAX) return false;
    if ((this.kategorie.get(e.kategorie) ?? 0) >= JE_KATEGORIE_MAX) return false;
    const v = verein(e);
    return !(v && this.vereine.has(v));
  }

  nimm(e: DddEvent): void {
    const h = hausSchluessel(e);
    if (h) this.haus.set(h, (this.haus.get(h) ?? 0) + 1);
    this.kategorie.set(e.kategorie, (this.kategorie.get(e.kategorie) ?? 0) + 1);
    const v = verein(e);
    if (v) this.vereine.add(v);
  }
}

// ── Auswahl ───────────────────────────────────────────────────────────────────────────────────────────────────

interface Bewertet {
  x: AusblickEintrag;
  wert: number;
}

function nachWert(a: Bewertet, b: Bewertet): number {
  return b.wert - a.wert || nachBeliebtheit(a.x.e, b.x.e);
}

function nachDatum(a: Highlight, b: Highlight): number {
  const ea = a.eintrag.e;
  const eb = b.eintrag.e;
  return ea.datum.localeCompare(eb.datum) || (ea.uhrzeit ?? "").localeCompare(eb.uhrzeit ?? "") || ea.titel.localeCompare(eb.titel);
}

/**
 * Highlights je Monat (E3, E8, E9). Ohne `persoenlich` nur Stadt-Highlights (bis 12). Mit `persoenlich`: Redaktion
 * „ja“ zuerst, dann bis zu 8 persönliche, dann Stadt-Highlights bis 12 – alles in denselben Vielfaltsgrenzen; kein
 * Event doppelt. Monate ohne Kandidaten fehlen in der Rückgabe.
 */
export function highlightsJeMonat(
  eintraege: AusblickEintrag[],
  klassen: ReadonlyMap<string, OrtKlasse>,
  heute: string,
  persoenlich: PersoenlicheEingabe | null = null,
): HighlightMonat[] {
  const monate = new Map<string, Bewertet[]>();
  for (const x of eintraege) {
    if (x.e.ausblick_highlight === "nein") continue;
    if (persoenlich?.sensibel.has(x.e.id)) continue;
    const m = highlightMonat(x.e, heute);
    const liste = monate.get(m) ?? [];
    liste.push({ x, wert: highlightWert(x, klassen) });
    monate.set(m, liste);
  }

  const ergebnis: HighlightMonat[] = [];
  for (const monat of [...monate.keys()].sort()) {
    const alle = monate.get(monat)!.sort(nachWert);
    const vielfalt = new Vielfalt();
    const gewaehlt = new Set<string>();
    const liste: Highlight[] = [];
    const nimm = (b: Bewertet, art: HighlightArt, grund: string | null): void => {
      vielfalt.nimm(b.x.e);
      gewaehlt.add(b.x.e.id);
      liste.push({ eintrag: b.x, art, wert: b.wert, grund });
    };
    const frei = (b: Bewertet) => !gewaehlt.has(b.x.e.id) && vielfalt.passt(b.x.e);

    // persönliche Punkte vorab (nur mit Einwilligung), für „ja“ und die persönlichen Plätze
    const punkte = new Map<string, ReturnType<typeof persoenlichePunkte>>();
    if (persoenlich) for (const b of alle) punkte.set(b.x.e.id, persoenlichePunkte(b.x.e, persoenlich));
    const passtZuDir = (b: Bewertet) => {
      const p = punkte.get(b.x.e.id);
      return !!p && p.punkte > 0 && (p.gemerkt || b.wert >= PERSOENLICH_SCHWELLE);
    };

    // 1. Redaktion „ja“ (E9) – zuerst, in den Grenzen
    for (const b of alle) {
      if (liste.length >= HIGHLIGHTS_JE_MONAT) break;
      if (b.x.e.ausblick_highlight !== "ja" || !frei(b)) continue;
      const p = punkte.get(b.x.e.id);
      if (persoenlich && passtZuDir(b)) nimm(b, "persoenlich", p?.grund ?? null);
      else nimm(b, "stadt", null);
    }

    // 2. persönliche Plätze: nach Interessen-Punkten, dann Wert
    if (persoenlich) {
      const kandidaten = alle
        .filter((b) => passtZuDir(b))
        .sort((a, b) => punkte.get(b.x.e.id)!.punkte - punkte.get(a.x.e.id)!.punkte || nachWert(a, b));
      for (const b of kandidaten) {
        const schon = liste.filter((h) => h.art === "persoenlich").length;
        if (schon >= PERSOENLICH_MAX || liste.length >= HIGHLIGHTS_JE_MONAT) break;
        if (frei(b)) nimm(b, "persoenlich", punkte.get(b.x.e.id)!.grund);
      }
    }

    // 3. Stadt-Highlights bis 12
    for (const b of alle) {
      if (liste.length >= HIGHLIGHTS_JE_MONAT) break;
      if (frei(b)) nimm(b, "stadt", null);
    }

    if (liste.length) ergebnis.push({ monat, liste: liste.sort(nachDatum) });
  }
  return ergebnis;
}

/**
 * Sensible Events sind nie Highlight-Kandidaten (Plan Abschnitt 4, Cursor-Prüfung Umsetzung Befund 1) – auch nicht in
 * den öffentlichen Stadt-Highlights von Seite und Startseiten-Box. Die Menge (event_sensibel) verlässt den Server nie.
 */
export function ohneSensible(eintraege: AusblickEintrag[], sensibel: ReadonlySet<string>): AusblickEintrag[] {
  return eintraege.filter((x) => !sensibel.has(x.e.id));
}

/** Stadt-Highlights aller Monate in Wertreihenfolge je Monat – Eingabe der Startseiten-Box (E17). */
export function stadtHighlightEintraege(monate: HighlightMonat[]): AusblickEintrag[] {
  return monate.flatMap((m) => [...m.liste].sort((a, b) => b.wert - a.wert).map((h) => h.eintrag));
}

// ── Karten für die Darstellung ────────────────────────────────────────────────────────────────────────────────

/** Event-Felder einer Highlight-Karte (ohne Beschreibung, damit Seite und Route klein bleiben) plus Art und Grund. */
export type HighlightKarte = DddEvent & { art: HighlightArt; grund: string | null; termine: number };
export interface HighlightMonatKarten {
  monat: string;
  liste: HighlightKarte[];
}

/**
 * Nur, was Karte und Zeile zeigen (Titel, Termin, Ort, Bild, Preis, Kategorie, Pfad); Seitengröße, Plan Schritt 2b.
 * Die übrigen Felder von DddEvent fehlen ganz (nicht null), denn jeder Schlüssel steht in den Seitendaten je Karte
 * (124 Karten). Karte und Zeile lesen sie nicht oder nur als „falsy“ (stadtteil, beschreibung).
 */
function schlank(e: DddEvent): DddEvent {
  const karte: Partial<DddEvent> = {
    id: e.id, titel: e.titel, datum: e.datum, datum_bis: e.datum_bis, uhrzeit: e.uhrzeit, uhrzeiten: e.uhrzeiten,
    ende_offen: e.ende_offen, ort: e.ort, kategorie: e.kategorie, preis: e.preis, quelle_name: e.quelle_name,
    bild_url: e.bild_url, bild_fokus: e.bild_fokus, slug: e.slug, abgesagt: e.abgesagt,
  };
  return karte as DddEvent;
}

export function alsKarten(monate: HighlightMonat[]): HighlightMonatKarten[] {
  return monate.map((m) => ({
    monat: m.monat,
    liste: m.liste.map((h) => ({ ...schlank(h.eintrag.e), art: h.art, grund: h.grund, termine: h.eintrag.termine })),
  }));
}

/** Die 12 Monate ab dem aktuellen (E2), YYYY-MM. */
export function zwoelfMonate(heute: string): string[] {
  let [j, m] = heute.slice(0, 7).split("-").map(Number);
  const monate: string[] = [];
  for (let i = 0; i < 12; i++) {
    monate.push(`${j}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m > 12) { m = 1; j += 1; }
  }
  return monate;
}
