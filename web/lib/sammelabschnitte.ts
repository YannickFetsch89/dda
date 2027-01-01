// Sammelabschnitte für wiederkehrende Touren auf /kategorie/stadtfuehrung (Teilplan
// docs/plan-sammelabschnitte-2027-01-01.md, Schritt 6 des Search-Console-Plans, E8/F4 Variante A).
// Reine Funktionen: Zuordnung über den Titel, Faktenzeile (R1–R3), Terminzeilen (R4), Links auf die Reihen (R5).
// Grundlage ist immer der 60-Tage-Pool (pool.events, gebündelt wie die Liste), nie der Fernpool.
import { istKostenlos } from "./ableitungen";
import { istDauerangebot } from "./datum";
import type { DddEvent, EventPool } from "./typen";

export interface SammelFormat {
  /** Anker auf der Kategorieseite (#…) */
  anker: string;
  /** Kurzname für Sprunglink und Chip */
  name: string;
  /** Überschrift (h2), bewusst mit „in Düsseldorf“ (Teilplan 3.1) */
  ueberschrift: string;
  /** Redaktioneller Text, nur belegte Aussagen (Teilplan Abschnitt 4) */
  text: string;
  /** Linktext des Rückverweises auf der Eventseite (Teilplan 3.2) */
  rueckverweis: string;
  muster: RegExp;
  ausnahme?: RegExp;
}

/** Nur diese Kategorie bekommt Sammelabschnitte */
export const SAMMEL_KATEGORIE = "stadtfuehrung";
/** Unter so vielen Einträgen im Pool fällt ein Abschnitt samt Sprunglink und Rückverweis weg */
export const SAMMEL_MIN_EINTRAEGE = 3;
const MAX_ZEILEN = 4;
const MAX_LINKS = 3;

// Reihenfolge zählt: ein Termin gehört zum ersten passenden Format (Teilplan Abschnitt 2)
export const SAMMEL_FORMATE: readonly SammelFormat[] = [
  {
    anker: "nachtwaechter",
    name: "Nachtwächter-Führung",
    ueberschrift: "Nachtwächter-Führung in Düsseldorf",
    text: "Mit Laterne durch die Altstadt: Bei der Nachtwächter-Führung gehst du an der Seite des Nachtwächters durch Düsseldorfs historisches Zentrum, vorbei an Lambertuskirche, Burgplatz und Schlossturm. Eine eigene Nachtwächter-Führung gibt es in Kaiserswerth, durch die Gassen von Düsseldorfs ältestem Stadtteil bis zur Ruine der Kaiserpfalz.",
    rueckverweis: "Mehr über Nachtwächter-Führungen in Düsseldorf",
    muster: /nachtw(ä|a|ae)chter/i,
  },
  {
    anker: "krimitour",
    name: "Krimitour",
    ueberschrift: "Krimitour in Düsseldorf",
    text: "Rätseln statt nur zuhören: Bei der Krimitour Düsseldorf erschüttert ein mysteriöser Fall die Altstadt. Ein Schauspieler führt dich zu den entscheidenden Orten, und du befragst Zeugen und Verdächtige – oder schaust einfach zu. Wer echte Fälle mag, findet True-Crime-Touren, etwa zu wahren Kriminalfällen auf der Kö oder zu Peter Kürten.",
    rueckverweis: "Mehr über Krimitouren in Düsseldorf",
    muster: /krimi|true crime/i,
  },
  {
    anker: "altbier-touren",
    name: "Altbier- und Brauhaus-Touren",
    ueberschrift: "Altbier- und Brauhaus-Touren in Düsseldorf",
    text: "Die längste Theke der Welt hat ihre eigenen Führungen: Die Altbier-Safari führt zu den fünf Hausbrauereien der Altstadt und lässt dich fünf Altbiere probieren. Die Altstadt-und-Altbier-Tour verbindet Anekdoten und ein paar Brocken Düsseldorfer Platt mit einer Einkehr ins Brauhaus, die Kneipen-Kult-Tour erzählt, wie aus dem Dorf das heutige Kneipenviertel wurde.",
    rueckverweis: "Mehr über Altbier- und Brauhaus-Touren in Düsseldorf",
    muster: /altbier|brauhaus|kneipen-?kult|kneipentour|pub ?crawl/i,
  },
  {
    anker: "kulinarische-touren",
    name: "Kulinarische Touren",
    ueberschrift: "Kulinarische Touren in Düsseldorf",
    text: "Probieren statt nur anschauen: Bei „Flingern kulinarisch“ kehrst du in bis zu fünf internationalen Lokalen ein, mit je einer Kostprobe. Andere Touren führen rund um den Carlsplatz in der Carlstadt oder zu Brauhaus, Bäckerei und Senfladen in der Altstadt.",
    rueckverweis: "Mehr über kulinarische Touren in Düsseldorf",
    muster: /kulinar|food[ -]?(tour|hopping)|genuss/i,
    // Japanviertel kommt später als eigenes Format (Teilplan S2)
    ausnahme: /little tokyo|klein-tokio|japan|mochi/i,
  },
];

/** Format eines Termins nach Titel und Kategorie, sonst null. */
export function sammelFormat(e: Pick<DddEvent, "titel" | "kategorie">): SammelFormat | null {
  if (e.kategorie !== SAMMEL_KATEGORIE) return null;
  return SAMMEL_FORMATE.find((f) => f.muster.test(e.titel) && !f.ausnahme?.test(e.titel)) ?? null;
}

/** Tour eines Eintrags: Slug der Reihe, ohne Reihe der Titel (klein, ohne Rand-Leerzeichen). */
export function tourSchluessel(e: Pick<DddEvent, "titel" | "reihe">): string {
  return e.reihe?.slug ?? e.titel.trim().toLowerCase();
}

/** Alle Beträge vor „€“ in einem Preistext, Spannen eingeschlossen („12,00 €“ → 12, „12–20 €“ → 12 und 20). */
export function betraege(preis: string | null): number[] {
  if (!preis) return [];
  const zahl = (x: string) => Number(x.replace(",", "."));
  return [...preis.matchAll(/(\d+(?:[,.]\d{1,2})?)(?:\s*[–-]\s*(\d+(?:[,.]\d{1,2})?))?\s*€/g)].flatMap((m) =>
    m[2] ? [zahl(m[1]), zahl(m[2])] : [zahl(m[1])],
  );
}

/** Betrag ohne „,00“: 15 → „15 €“, 36.5 → „36,50 €“. */
export function euro(x: number): string {
  return Number.isInteger(x) ? `${x} €` : `${x.toFixed(2).replace(".", ",")} €`;
}

export interface SammelPreis {
  /** Kleinster Betrag, null = kein verwertbarer Betrag */
  ab: number | null;
  /** Mindestens ein Eintrag ist kostenlos (istKostenlos) */
  kostenlos: boolean;
}

/** R1: kleinster Betrag; kostenlose Einträge zählen nicht als Betrag, sondern als „auch kostenlos“. */
export function sammelPreis(events: Pick<DddEvent, "preis">[]): SammelPreis {
  let ab: number | null = null;
  let kostenlos = false;
  for (const e of events) {
    if (istKostenlos(e as DddEvent)) {
      kostenlos = true;
      continue;
    }
    for (const b of betraege(e.preis)) if (ab === null || b < ab) ab = b;
  }
  return { ab, kostenlos };
}

/** Text der Preisangabe in der Faktenzeile, null = keine Angabe. */
export function preisText(p: SammelPreis): string | null {
  if (p.ab !== null) return `ab ${euro(p.ab)}${p.kostenlos ? ", auch kostenlos" : ""}`;
  return p.kostenlos ? "kostenlos" : null;
}

// Termine nach Datum, Uhrzeit, Titel; Dauerangebote („jederzeit“, Plan Dauerangebote) dahinter wie auf der
// Kategorieseite und untereinander nach Titel – ihr Beginn liegt in der Vergangenheit und sagt nichts über den Termin
function zeitVergleich(a: DddEvent, b: DddEvent): number {
  const dauer = Number(istDauerangebot(a)) - Number(istDauerangebot(b));
  if (dauer) return dauer;
  if (istDauerangebot(a)) return a.titel.localeCompare(b.titel);
  return a.datum.localeCompare(b.datum) || (a.uhrzeit ?? "99").localeCompare(b.uhrzeit ?? "99") || a.titel.localeCompare(b.titel);
}

export interface SammelLink {
  slug: string;
  name: string;
}

export interface SammelAbschnitt {
  format: SammelFormat;
  /** Einträge des Formats im 60-Tage-Pool (R3) */
  anzahl: number;
  /** Zahl der Touren (R2) */
  touren: number;
  preis: string | null;
  /** Bis zu vier Einträge, je Tour einer, nach Datum und Uhrzeit (R4) */
  zeilen: DddEvent[];
  /** Bis zu drei Reihen der größten Touren (R5) */
  links: SammelLink[];
}

/** Einträge, die für die Abschnitte zählen: Kategorie, nicht vorbei (wie istAbgelaufen, SC1), nicht abgesagt. */
function kommendeEintraege(pool: Pick<EventPool, "events" | "heute">): DddEvent[] {
  return pool.events.filter((e) => e.kategorie === SAMMEL_KATEGORIE && !e.abgesagt && (e.datum_bis ?? e.datum) >= pool.heute);
}

/** Einen Abschnitt aus den Einträgen eines Formats berechnen. */
export function abschnittBauen(format: SammelFormat, eintraege: DddEvent[]): SammelAbschnitt {
  const sortiert = [...eintraege].sort(zeitVergleich);
  const zahl = new Map<string, number>();
  const naechster = new Map<string, DddEvent>();
  for (const e of sortiert) {
    const t = tourSchluessel(e);
    zahl.set(t, (zahl.get(t) ?? 0) + 1);
    if (!naechster.has(t)) naechster.set(t, e);
  }
  // R4: Touren nach Zahl der Einträge, bei Gleichstand früherer nächster Eintrag (Datum, Uhrzeit), dann Titel
  const reihenfolge = [...naechster.keys()].sort(
    (a, b) => zahl.get(b)! - zahl.get(a)! || zeitVergleich(naechster.get(a)!, naechster.get(b)!),
  );
  const zeilen = reihenfolge.slice(0, MAX_ZEILEN).map((t) => naechster.get(t)!).sort(zeitVergleich);
  // R5: Touren mit Reihe und mindestens zwei Einträgen, Reihenfolge wie R4, Name bis zum ersten „ | “
  const links: SammelLink[] = [];
  for (const t of reihenfolge) {
    const r = naechster.get(t)!.reihe;
    if (!r || zahl.get(t)! < 2) continue;
    links.push({ slug: r.slug, name: r.titel.split(" | ")[0].trim() });
    if (links.length === MAX_LINKS) break;
  }
  return {
    format,
    anzahl: sortiert.length,
    touren: naechster.size,
    preis: preisText(sammelPreis(sortiert)),
    zeilen,
    links,
  };
}

/** Alle Abschnitte mit mindestens SAMMEL_MIN_EINTRAEGE Einträgen, in der Reihenfolge von SAMMEL_FORMATE. */
export function sammelAbschnitte(pool: Pick<EventPool, "events" | "heute">): SammelAbschnitt[] {
  const je = new Map<string, DddEvent[]>();
  for (const e of kommendeEintraege(pool)) {
    const f = sammelFormat(e);
    if (!f) continue;
    const liste = je.get(f.anker) ?? [];
    liste.push(e);
    je.set(f.anker, liste);
  }
  return SAMMEL_FORMATE.filter((f) => (je.get(f.anker)?.length ?? 0) >= SAMMEL_MIN_EINTRAEGE).map((f) =>
    abschnittBauen(f, je.get(f.anker)!),
  );
}

/**
 * Rückverweis der Eventseite (Teilplan 3.2): nur wenn der Termin einem Format gehört und das Format im 60-Tage-Pool
 * gerade einen Abschnitt hat. Der Fernpool entscheidet nie.
 */
export function sammelRueckverweis(
  e: Pick<DddEvent, "titel" | "kategorie">,
  pool: Pick<EventPool, "events" | "heute">,
): { pfad: string; text: string } | null {
  const f = sammelFormat(e);
  if (!f) return null;
  let n = 0;
  for (const x of kommendeEintraege(pool)) {
    if (sammelFormat(x) === f && ++n >= SAMMEL_MIN_EINTRAEGE) return { pfad: `/kategorie/${SAMMEL_KATEGORIE}#${f.anker}`, text: f.rueckverweis };
  }
  return null;
}
