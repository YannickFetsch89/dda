// Abgelaufene Events: Erkennung und Empfehlungen statt Sackgasse.
// Abgelaufene Eventseiten bleiben online (HTTP 200, indexierbar) – sie bekommen nur einen Hinweis
// und verweisen auf kommende Events.
import { nachBeliebtheit } from "./ableitungen";
import { basisTitel, norm } from "./termine";
import { kurzDatum, tagKurz } from "./datum";
import type { DddEvent } from "./typen";

/**
 * Abgelaufen = der letzte Event-Tag (datum_bis, sonst datum) liegt vor heute (Europe/Berlin).
 * Ein Event gilt also bis zum Ende seines letzten Tages (23:59 Uhr) als laufend.
 */
export function istAbgelaufen(e: Pick<DddEvent, "datum" | "datum_bis">, heute: string): boolean {
  return (e.datum_bis ?? e.datum) < heute;
}

// Ortsangaben ohne Aussagekraft – darüber werden keine Events als „gleicher Ort“ verknüpft
const ALLGEMEINE_ORTE = new Set(["düsseldorf", "duesseldorf", "online", "diverse orte", "verschiedene orte", "tba", "n/a"]);

/**
 * Vergleichsschlüssel für den Ort: normalisiert, „Düsseldorf“ als Wort entfernt (aus „ZAKK Düsseldorf“
 * wird „zakk“). null, wenn danach nichts Aussagekräftiges übrig bleibt.
 * Gleiche Regeln wie pipeline/reihen_zuordnen.py (_ort_schluessel).
 */
export function ortSchluessel(ort: string): string | null {
  const s = norm(ort.replace(/­/g, "").replace(/-/g, " "))
    .replace(/(^|\s)(düsseldorf|duesseldorf)(?=\s|$)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s.length < 3 || ALLGEMEINE_ORTE.has(s) ? null : s;
}

/** Teile einer Ortsangabe, getrennt an Gedankenstrichen, „ / “ und Klammern (Bindestriche im Namen bleiben). */
function ortSegmente(ort: string): string[] {
  return ort
    .split(/\s+[–—\-/]\s+|[()]/)
    .map((t) => ortSchluessel(t))
    .filter((t): t is string => !!t);
}

// Gegenden statt Orte: als erstes Segment („Rheinufer – Tonhallenufer“) taugen sie nicht als Basis
const GEGENDEN = new Set(["rheinufer", "rheinuferpromenade", "hafen", "medienhafen", "altstadt", "carlstadt", "innenstadt", "stadtmitte"]);

/**
 * Der eigentliche Ort = erstes aussagekräftiges Segment („zakk – Halle“ → „zakk“). Ist das eine Gegend
 * („Rheinufer – Tonhallenufer“), zählt das nächste Segment; besteht die Angabe nur aus einer Gegend, diese.
 */
export function ortBasis(ort: string): string | null {
  const segmente = ortSegmente(ort);
  return segmente.find((s) => !GEGENDEN.has(s)) ?? segmente[0] ?? null;
}

/**
 * Gleicher Ort, wenn
 *  - der eigentliche Ort übereinstimmt („zakk – Halle“ / „zakk – Club“, „ZAKK Düsseldorf“ / „ZAKK“), oder
 *  - der ganze Name der einen Angabe ein Segment der anderen ist
 *    („Zentrum für Aktion, Kultur und Kommunikation“ / „zakk - Zentrum für Aktion, …“).
 * Nur nachrangige Teile wie Raum oder Viertel („Brauhaus (Altstadt)“ / „Kneipe – Altstadt“) reichen nicht.
 */
export function gleicherOrt(a: string, b: string): boolean {
  const basisA = ortBasis(a);
  if (basisA && basisA === ortBasis(b)) return true;
  const vollA = ortSchluessel(a);
  const vollB = ortSchluessel(b);
  return (!!vollA && ortSegmente(b).includes(vollA)) || (!!vollB && ortSegmente(a).includes(vollB));
}

/** Titel für den Reihen-Vergleich: ohne Uhrzeit, Bindestriche wie Leerzeichen („Jazz-Schmiede“ = „Jazz Schmiede“). */
function titelSchluessel(titel: string): string {
  return norm(basisTitel(titel).replace(/­/g, "").replace(/-/g, " "));
}

/**
 * Wie eng ist ein Kandidat mit dem Event verwandt?
 * 4 = echte Reihe, 3 = gleicher Titel am gleichen Ort, 2 = gleicher Ort, 1 = gleiche Kategorie, 0 = nichts.
 */
export function verwandtschaft(e: DddEvent, x: DddEvent): number {
  if (e.reihe && e.reihe.slug === x.reihe?.slug) return 4;
  const ort = gleicherOrt(e.ort, x.ort);
  // Gleicher Titel am gleichen Ort – auch ohne (oder vor der) Reihen-Zuordnung durch die Pipeline
  if (ort && titelSchluessel(e.titel) === titelSchluessel(x.titel)) return 3;
  if (ort) return 2;
  if (e.kategorie === x.kategorie) return 1;
  return 0;
}

export const MAX_EMPFEHLUNGEN = 6;

/**
 * Kommende Events für die Seite eines abgelaufenen Events, priorisiert nach
 * gleiche Reihe > gleicher Ort > gleiche Kategorie (innerhalb: nächster Termin zuerst).
 * Reicht das nicht für MAX_EMPFEHLUNGEN, wird mit beliebten kommenden Events aufgefüllt.
 * Nur Events, die heute oder später stattfinden und nicht abgesagt sind.
 */
export function kommendeEmpfehlungen(e: DddEvent, kandidaten: DddEvent[], heute: string): DddEvent[] {
  const kommend = kandidaten.filter((x) => x.id !== e.id && !x.abgesagt && !istAbgelaufen(x, heute));
  const bewertet = kommend.map((x) => ({ x, wert: verwandtschaft(e, x) }));
  const passend = bewertet
    .filter((b) => b.wert > 0)
    .sort((a, b) => b.wert - a.wert || a.x.datum.localeCompare(b.x.datum) || nachBeliebtheit(a.x, b.x))
    .map((b) => b.x);
  const ergebnis = passend.slice(0, MAX_EMPFEHLUNGEN);
  if (ergebnis.length < MAX_EMPFEHLUNGEN) {
    const schon = new Set(ergebnis.map((x) => x.id));
    const auffuellen = kommend.filter((x) => !schon.has(x.id)).sort(nachBeliebtheit);
    ergebnis.push(...auffuellen.slice(0, MAX_EMPFEHLUNGEN - ergebnis.length));
  }
  return ergebnis;
}

// ---------- Nächster Termin (Plan Search-Console-Befunde, Schritt 4, E7) ----------

/** Wohin der Hinweis auf einer vergangenen Eventseite führt: derselbe Reihe, sonst derselbe Ort, sonst nichts. */
export type NaechsterTermin = { art: "reihe" | "ort"; e: DddEvent } | null;

/** Erster Tag, an dem das Event ab heute stattfindet (laufende mehrtägige Events: heute). */
const abHeute = (x: Pick<DddEvent, "datum">, heute: string) => (x.datum < heute ? heute : x.datum);

/** Frühester Termin: Tag ab heute, dann eintägige vor mehrtägigen, dann Uhrzeit (ohne Uhrzeit zuletzt). */
function nachFruehestem(heute: string) {
  return (a: DddEvent, b: DddEvent) =>
    abHeute(a, heute).localeCompare(abHeute(b, heute)) ||
    Number(!!a.datum_bis && a.datum_bis > a.datum) - Number(!!b.datum_bis && b.datum_bis > b.datum) ||
    (a.uhrzeit ?? "99").localeCompare(b.uhrzeit ?? "99");
}

/** Treffpunkte („Auf ins Viertel – Treffpunkt Burgpl. 30“): Der erste Abschnitt nennt den Veranstalter, nicht den Ort. */
const TREFFPUNKT = /(^|[\s–—(-])treffpunkt\b/i;
/** Ausweichorte („zakk – nicht im zakk“): Der tatsächliche Ort steht nicht in der Angabe. */
const AUSWEICHORT = /(^|[\s–—(-])nicht (im|in der|am)\b/i;

/**
 * Strengere Fassung von gleicherOrt für den Satz „Als Nächstes am selben Ort“ (Cursor-Prüfung Schritt 4, Befund 1):
 * Ein Ausweichort ist nie derselbe Ort (auch nicht derselbe Ausweichort). Sonst zählt der gleiche volle Ortsname; nennt
 * eine der Angaben einen Treffpunkt, nur dieser. Im Übrigen gilt gleicherOrt (Säle desselben Hauses wie „zakk – Halle“ / „zakk – Club“ bleiben derselbe Ort).
 */
export function gleicherOrtFuerHinweis(a: string, b: string): boolean {
  if (AUSWEICHORT.test(a) || AUSWEICHORT.test(b)) return false;
  const vollA = ortSchluessel(a);
  if (vollA && vollA === ortSchluessel(b)) return true;
  if (TREFFPUNKT.test(a) || TREFFPUNKT.test(b)) return false;
  return gleicherOrt(a, b);
}

/**
 * Nächster Termin für den Hinweis „hat bereits stattgefunden“ (E7): zuerst derselbe Reihen-Slug, dann derselbe Ort
 * (gleicherOrt, nur mit aussagekräftigem Ortsschlüssel), jeweils nicht abgesagt und nicht abgelaufen, frühester Termin.
 * Gesucht wird nur in den übergebenen Kandidaten (der Pool der Seite, 60 Tage) – keine eigene Abfrage. Liegt der nächste
 * Reihentermin dahinter, greift der Ort oder nichts.
 */
export function naechsterTermin(e: DddEvent, kandidaten: DddEvent[], heute: string): NaechsterTermin {
  const kommend = kandidaten.filter((x) => x.id !== e.id && !x.abgesagt && !istAbgelaufen(x, heute));
  const sortierung = nachFruehestem(heute);
  if (e.reihe) {
    const reihe = kommend.filter((x) => x.reihe?.slug === e.reihe!.slug).sort(sortierung);
    if (reihe.length) return { art: "reihe", e: reihe[0] };
  }
  if (ortSchluessel(e.ort)) {
    const ort = kommend.filter((x) => gleicherOrtFuerHinweis(e.ort, x.ort)).sort(sortierung);
    if (ort.length) return { art: "ort", e: ort[0] };
  }
  return null;
}

/**
 * Zeitangabe im Hinweis, Schreibweise wie auf den Karten (tagKurz, kurzDatum, Cursor-Prüfung Schritt 4, Befunde 2/3):
 * „Sa 16.01., 20:00 Uhr“, „Sa 16.01., diverse Uhrzeiten“, „ab Sa 16.01.“, „läuft bis 11.04.“, „läuft, Ende offen“.
 */
export function terminZeit(
  x: Pick<DddEvent, "datum" | "datum_bis" | "uhrzeit"> & Partial<Pick<DddEvent, "uhrzeiten" | "ende_offen">>,
  heute: string,
): string {
  const mehrtaegig = !!x.datum_bis && x.datum_bis > x.datum;
  if (mehrtaegig && x.datum <= heute) return x.ende_offen ? "läuft, Ende offen" : `läuft bis ${kurzDatum(x.datum_bis!)}`;
  if (mehrtaegig) return `ab ${tagKurz(x.datum)}`;
  if (x.uhrzeiten?.length) return `${tagKurz(x.datum)}, diverse Uhrzeiten`;
  return `${tagKurz(x.datum)}${x.uhrzeit ? `, ${x.uhrzeit} Uhr` : ""}`;
}
