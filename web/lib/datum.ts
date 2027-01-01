// Datums-Hilfen. Alle Kalendertage sind Strings im Format YYYY-MM-DD in Europe/Berlin.
import type { DddEvent } from "./typen";

const TZ = "Europe/Berlin";

export const WT_KURZ = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
export const WT_LANG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
export const MONATE = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];

export function heuteBerlin(jetzt: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(jetzt);
}

/** Minuten seit Mitternacht in Berlin. */
export function minutenBerlin(jetzt: Date = new Date()): number {
  const teile = new Intl.DateTimeFormat("de-DE", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(jetzt);
  const h = Number(teile.find((t) => t.type === "hour")?.value ?? 0);
  const m = Number(teile.find((t) => t.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

function alsUtc(tag: string): Date {
  const [j, m, t] = tag.split("-").map(Number);
  return new Date(Date.UTC(j, m - 1, t));
}

export function plusTage(tag: string, n: number): string {
  const d = alsUtc(tag);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function tageZwischen(von: string, bis: string): number {
  return Math.round((alsUtc(bis).getTime() - alsUtc(von).getTime()) / 86_400_000);
}

/** Tagesleiste der Startseite: 60 Tage, bei einem ferneren Tag 14 Tage darüber hinaus, höchstens ein Jahr. */
export function tagesleistenLaenge(heute: string, von: string): number {
  return Math.min(366, Math.max(60, tageZwischen(heute, von) + 15));
}

export function wochentag(tag: string): number {
  return alsUtc(tag).getUTCDay();
}

/**
 * Echter Kalendertag im sinnvollen Bereich (2020–2100): „2099-99-99“ oder „2026-02-30“ rechnet Date.UTC sonst
 * einfach weiter. Gilt für die Tagesseite und für proxy.ts (lib/pfad-pruefung.ts) gleich.
 */
export function istGueltigerTag(wert: string | undefined | null): wert is string {
  if (!wert || !/^\d{4}-\d{2}-\d{2}$/.test(wert)) return false;
  const jahr = Number(wert.slice(0, 4));
  const d = alsUtc(wert);
  return jahr >= 2020 && jahr <= 2100 && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === wert;
}

/** "30.10." */
export function kurzDatum(tag: string): string {
  const [, m, t] = tag.split("-");
  return `${t}.${m}.`;
}

/** "Fr 30.10." */
export function tagKurz(tag: string): string {
  return `${WT_KURZ[wochentag(tag)]} ${kurzDatum(tag)}`;
}

/** "Dienstag, 27. Oktober 2026" */
export function tagLang(tag: string, mitJahr = true): string {
  const [j, m, t] = tag.split("-").map(Number);
  return `${WT_LANG[wochentag(tag)]}, ${t}. ${MONATE[m - 1]}${mitJahr ? ` ${j}` : ""}`;
}

/** "27. Oktober" */
export function tagMonat(tag: string): string {
  const [, m, t] = tag.split("-").map(Number);
  return `${t}. ${MONATE[m - 1]}`;
}

/** Party und Food laufen an jedem Tag der Spanne (Kasematten-Oktoberfest). Ausstellungen nicht: die würden jede Tagesliste füllen. */
const LAEUFT_JEDEN_TAG = new Set<DddEvent["kategorie"]>(["nightlife", "food"]);

/** Laufende Events länger als eine Woche, die in Tageslisten nur am Starttag zählen. */
export function istLanglaeufer(e: DddEvent): boolean {
  return !!e.datum_bis && tageZwischen(e.datum, e.datum_bis) > 7 && !LAEUFT_JEDEN_TAG.has(e.kategorie);
}

/** Unterkategorien für Spielzeiten (Bühne, Film): ein Kultur-Langläufer damit ist keine Ausstellung (Varieté-Show). */
export const BUEHNE_UNTERKATEGORIEN = new Set(["theater", "oper-tanz", "film", "comedy"]);

/**
 * Automatisch ganztägig: Langläufer, aber keine Konzertreihe (Musik) und keine Spielzeit (Kultur mit Bühnen-/Film-
 * Unterkategorie). Tonhalle-Reihen und Varieté-Shows ohne Uhrzeit hießen sonst „ganztägig“ (Prüfung 21.12., D29).
 */
export function ganztaegigAutomatisch(e: Pick<DddEvent, "datum" | "datum_bis" | "kategorie"> & Partial<Pick<DddEvent, "unterkategorie">>): boolean {
  if (e.kategorie === "musik") return false;
  if (e.kategorie === "kultur" && BUEHNE_UNTERKATEGORIEN.has(e.unterkategorie ?? "")) return false;
  return istLanglaeufer(e as DddEvent);
}

/**
 * Ganztägig (Plan Ausstellungen 4.7): den ganzen Tag offen, nicht „Uhrzeit unbekannt“. Eine Uhrzeit schlägt alles;
 * sonst gilt die gespeicherte Wahl (events.ganztaegig ja/nein: Redaktion, „ja“ auch aus der Quelle, D27), sonst
 * automatisch (ganztaegigAutomatisch: Langläufer > 7 Tage, nicht nightlife/food/musik, keine Spielzeit). Kurze Märkte
 * ohne Uhrzeit und Messen ohne datum_bis bleiben „ohne Uhrzeit“. Dieselbe Regel in Python: pipeline/ganztaegig.py.
 */
export function istGanztaegig(e: Pick<DddEvent, "datum" | "datum_bis" | "kategorie" | "uhrzeit"> & Partial<Pick<DddEvent, "ganztaegig" | "uhrzeiten" | "unterkategorie">>): boolean {
  if (e.uhrzeit || e.uhrzeiten) return false;
  if (typeof e.ganztaegig === "boolean") return e.ganztaegig;
  return ganztaegigAutomatisch(e);
}

/**
 * Das Wort „ganztägig“ anzeigen? Wie istGanztaegig, aber ein Zeitfenster (uhrzeit_hinweis) geht vor: dann zeigt die
 * Eventseite den Hinweis und Karten/Zeitspalte nennen kein Wort (Vorrang 4.7). Die Wochenend-Tipps fragen istGanztaegig.
 */
export function ganztaegigAnzeigen(e: Partial<DddEvent>): boolean {
  if (!e.datum || !e.kategorie || e.uhrzeit_hinweis) return false;
  return istGanztaegig({ datum: e.datum, datum_bis: e.datum_bis ?? null, kategorie: e.kategorie, uhrzeit: e.uhrzeit ?? null, ganztaegig: e.ganztaegig, uhrzeiten: e.uhrzeiten, unterkategorie: e.unterkategorie });
}

/**
 * Meta-Zeile der Cards, z.B. "Fr 30.10. · 20:00", "Fr 30.10. · ganztägig" oder bei laufenden Events "läuft bis 12.01."
 * bzw. "ganztägig · läuft bis 12.01." / "ganztägig · Ende offen" (Plan Ausstellungen 4.7, 4.8). Ohne Uhrzeit steht ein
 * Zeitfenster (uhrzeit_hinweis, z. B. Öffnungszeiten) an der Stelle von „ganztägig“ (Vorrang 4.7, Befund 26).
 */
export function metaZeile(e: DddEvent, heute: string): string {
  // Dauerangebot: kein Tag, keine Uhrzeit (Plan Dauerangebote E7)
  if (istDauerangebot(e)) return `${DAUER_HINWEIS} · Ende offen`;
  const zeit = e.uhrzeit || e.uhrzeiten ? null : e.uhrzeit_hinweis || (ganztaegigAnzeigen(e) ? "ganztägig" : null);
  // Ende offen: das gespeicherte Ende ist vorläufig und wird nicht gezeigt (Plan Ausstellungen 4.8)
  const ende = e.datum_bis && e.datum_bis > e.datum && e.datum <= heute
    ? e.ende_offen ? "Ende offen" : `läuft bis ${kurzDatum(e.datum_bis)}`
    : null;
  if (ende && e.datum < heute) return zeit ? `${zeit} · ${ende}` : ende;
  const tag = e.datum === heute ? "Heute" : e.datum === plusTage(heute, 1) ? "Morgen" : tagKurz(e.datum);
  const wann = e.uhrzeiten ? "Diverse Uhrzeiten" : e.uhrzeit || zeit;
  // Eröffnungstag: das Ende gehört auch hier auf die Karte (Plan Ausstellungen 4.5, Cursor-Befund 46)
  return [tag, wann, ende].filter(Boolean).join(" · ");
}

export function uhrzeitMinuten(e: DddEvent): number | null {
  if (!e.uhrzeit) return null;
  const [h, m] = e.uhrzeit.split(":").map(Number);
  return h * 60 + m;
}

export interface Zeitraum {
  key: string;
  label: string;
  von: string;
  bis: string;
}

export const ZEITRAUM_OPTIONEN = [
  { key: "heute", label: "Heute" },
  { key: "morgen", label: "Morgen" },
  { key: "wochenende", label: "Dieses Wochenende" },
  { key: "woche", label: "Diese Woche" },
  { key: "monat", label: "Nächste 30 Tage" },
  // „60 Tage“ (key „alle“) ersetzt durch „Eigener Zeitraum“ auf /entdecken (Auftraggeber 16.11.2026); alte Links gelten weiter
];

/** Nächstes (bzw. laufendes) Wochenende Fr–So. */
export function wochenende(heute: string): { fr: string; sa: string; so: string } {
  const wt = wochentag(heute);
  // Sa/So: laufendes Wochenende, sonst kommender Freitag
  const fr = wt === 6 ? plusTage(heute, -1) : wt === 0 ? plusTage(heute, -2) : plusTage(heute, (5 - wt + 7) % 7);
  return { fr, sa: plusTage(fr, 1), so: plusTage(fr, 2) };
}

/** Eigener Zeitraum aus dem Kalender: „2026-11-18_2026-11-22“ (Start und Ende, beide einschließlich). */
const EIGENER_ZEITRAUM = /^(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/;
/** Längster wählbarer Zeitraum: 12 Monate (Plan Quellen-Ausbau 6.1, W1) – hinter Tag 60 kommt der Fernpool dazu. */
export const MAX_ZEITRAUM_TAGE = 366;

const MONATE_GROSS = ["JANUAR", "FEBRUAR", "MÄRZ", "APRIL", "MAI", "JUNI", "JULI", "AUGUST", "SEPTEMBER", "OKTOBER", "NOVEMBER", "DEZEMBER"];


/** „März 2027“ aus einem ISO-Datum (Monatsüberschriften im Ausblick). */
export function monatName(datum: string): string {
  return `${MONATE[Number(datum.slice(5, 7)) - 1]} ${datum.slice(0, 4)}`;
}

/** Termine nach Monat gruppiert, in der gegebenen Reihenfolge („März 2027“ → Termine). */
export function nachMonat<T extends { datum: string }>(termine: T[]): { monat: string; termine: T[] }[] {
  const gruppen = new Map<string, T[]>();
  for (const t of termine) {
    const schluessel = t.datum.slice(0, 7);
    gruppen.set(schluessel, [...(gruppen.get(schluessel) ?? []), t]);
  }
  return [...gruppen.values()].map((liste) => ({ monat: monatName(liste[0].datum), termine: liste }));
}

/**
 * Label für Events hinter Tag 60 („MÄRZ 2027“, Plan Quellen-Ausbau 6.2), damit niemand sie für bald hält; sonst null.
 */
export function monatsLabel(datum: string, heute: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || tageZwischen(heute, datum) <= 60) return null;
  return `${MONATE_GROSS[Number(datum.slice(5, 7)) - 1]} ${datum.slice(0, 4)}`;
}

export const zeitraumKey = (von: string, bis: string) => (von === bis ? von : `${von}_${bis}`);

/** Ist der Key ein eigener Zeitraum (nicht „heute“, „woche“ …)? Dann bleibt das Label groß („Mi 18.11. – So 22.11.“). */
export const istEigenerZeitraum = (key: string) => EIGENER_ZEITRAUM.test(key);

/** Label klein beginnend für Sätze („diese Woche“), eigene Zeiträume unverändert („Mi 18.11. – So 22.11.“). */
export function zeitraumImSatz(z: Zeitraum): string {
  return istEigenerZeitraum(z.key) ? z.label : z.label.charAt(0).toLowerCase() + z.label.slice(1);
}

/**
 * Festes Wort in „Was geht … in Düsseldorf?“ für den gewählten Zeitraum (Auftraggeber 15.12.2026). null = heute,
 * dann rotiert das Wort wie bisher (ClaimWort). Morgen → „morgen“, bis 6 Tage → Wochentag, danach „am 22.12.“;
 * Wochenende/Woche/eigener Zeitraum als kurze Wendung.
 */
export function claimZeitraum(z: Zeitraum, heute: string): string | null {
  // Benannte Zeiträume zuerst: am Sonntag ist „Dieses Wochenende“ nur noch ein Tag (Cursor-Prüfung 3, Befund 1)
  if (z.key === "wochenende") return "am Wochenende";
  if (z.key === "woche") return "diese Woche";
  if (z.key === "monat") return "in den nächsten 30 Tagen";
  if (z.key === "alle") return "in den nächsten 60 Tagen";
  if (z.von === z.bis) {
    const n = tageZwischen(heute, z.von);
    if (n <= 0) return null;
    if (n === 1) return "morgen";
    if (n <= 6) return WT_LANG[wochentag(z.von)];
    return `am ${kurzDatum(z.von)}`;
  }
  return `vom ${kurzDatum(z.von)} bis ${kurzDatum(z.bis)}`;
}

export function zeitraumAuflösen(eingabe: string | undefined, heute: string): Zeitraum {
  const key: string = eingabe ?? "heute";
  // Vor istGueltigerTag lesen: der Typ-Guard verengt key danach
  const eigen = key.match(EIGENER_ZEITRAUM);
  if (istGueltigerTag(key)) return { key, label: tagKurz(key), von: key, bis: key };
  // Eigener Zeitraum aus dem Kalender: gültige Tage, Start ≤ Ende; Vergangenes beginnt heute, höchstens 60 Tage
  if (eigen && istGueltigerTag(eigen[1]) && istGueltigerTag(eigen[2]) && eigen[1] <= eigen[2] && eigen[2] >= heute) {
    const von = eigen[1] < heute ? heute : eigen[1];
    const grenze = plusTage(von, MAX_ZEITRAUM_TAGE - 1);
    const bis = eigen[2] > grenze ? grenze : eigen[2];
    if (von === bis) return { key: von, label: tagKurz(von), von, bis };
    const k = zeitraumKey(von, bis);
    return { key: k, label: `${tagKurz(von)} – ${tagKurz(bis)}`, von, bis };
  }
  switch (key) {
    case "morgen":
      return { key, label: "Morgen", von: plusTage(heute, 1), bis: plusTage(heute, 1) };
    case "wochenende": {
      const w = wochenende(heute);
      return { key, label: "Dieses Wochenende", von: w.fr < heute ? heute : w.fr, bis: w.so };
    }
    case "woche":
      return { key, label: "Diese Woche", von: heute, bis: plusTage(heute, 6) };
    case "monat":
      return { key, label: "Nächste 30 Tage", von: heute, bis: plusTage(heute, 29) };
    case "alle":
      return { key, label: "60 Tage", von: heute, bis: plusTage(heute, 59) };
    default:
      return { key: "heute", label: "Heute", von: heute, bis: heute };
  }
}

/** Kennzahl unter der Event-Zahl: „kostenlos heute“, „kostenlos Do 03.12.“, „kostenlos dieses Wochenende“. */
export function kostenlosKennzahl(z: Zeitraum, heute: string): string {
  if (z.von === heute && z.bis === heute) return "kostenlos heute";
  if (z.von === z.bis) return `kostenlos ${tagKurz(z.von)}`; // „kostenlos Sa 21.11.“ (ohne „am“, Auftraggeber 16.11.2026)
  if (z.key === "monat") return "kostenlos in den nächsten 30 Tagen";
  if (z.key === "alle") return "kostenlos in 60 Tagen";
  return `kostenlos ${zeitraumImSatz(z)}`;
}

/** Hinweis statt Uhrzeit bei jederzeit machbaren Touren (Plan Dauerangebote, Q1; pipeline/dauerangebote.HINWEIS) */
export const DAUER_HINWEIS = "jederzeit";

/**
 * Dauerangebot (Plan Dauerangebote 2027-01-01): jederzeit machbare Tour als eine Zeile mit Laufzeit, Hinweis
 * „jederzeit“ und ohne Uhrzeit. Steht nicht in Tageslisten und Empfehlungen (Q2), nur auf Kategorieseiten, in der
 * Suche, auf Orts- und Eventseite (findetStatt mit mitDauerangeboten).
 */
export function istDauerangebot(e: Pick<DddEvent, "uhrzeit" | "uhrzeit_hinweis" | "datum" | "datum_bis">): boolean {
  return (e.uhrzeit_hinweis ?? "").trim() === DAUER_HINWEIS && !e.uhrzeit && !!e.datum_bis && e.datum_bis > e.datum;
}

/**
 * Findet das Event im Zeitraum statt? Langläufer (> 7 Tage) zählen in Tagesansichten
 * nur am Starttag, sonst würden Ausstellungen jede Tagesliste füllen. Dauerangebote nur mit `mitDauerangeboten`
 * (dann an jedem Tag ihrer Laufzeit).
 */
export function findetStatt(e: DddEvent, von: string, bis: string, mitLanglaeufern = false, mitDauerangeboten = false): boolean {
  if (istDauerangebot(e)) return mitDauerangeboten && e.datum <= bis && e.datum_bis! >= von;
  if (istLanglaeufer(e) && !mitLanglaeufern) return e.datum >= von && e.datum <= bis;
  const ende = e.datum_bis ?? e.datum;
  return e.datum <= bis && ende >= von;
}
