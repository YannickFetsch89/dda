// Admin-Cockpit – Kachel „Events ohne Beschreibung“ (Plan docs/plan-beschreibungen-2027-01-01.md, E10, Schritt 0).
// Die Zahlen kommen aus der SQL-Funktion public.admin_beschreibung_zahlen() (database/beschreibung_zahlen_2027-01-01.sql),
// nicht aus dem Event-Pool: Der Pool reicht nur 60 Tage und bündelt Termine. Die Funktion liefert auch die Grenzdaten
// (heute, heute + 2 Jahre, heute + 6). Die Links zur Eventliste werden daraus gebaut, damit Kachel und Liste
// dieselben Zeilen zählen, auch am 29.02.
import type { Farbe } from "./ampeln";

export interface BeschreibungZahlen {
  heute: string;
  bis: string;
  bis7: string;
  gesamt: number;
  ohne: number;
  ohne60: number;
  ohne7: number;
  kurz: number;
}

/** ok: Zahlen da · sql_fehlt: Funktion noch nicht angelegt · fehler: Abfrage fehlgeschlagen oder Antwort unlesbar */
export type BeschreibungStand = { art: "ok"; zahlen: BeschreibungZahlen } | { art: "sql_fehlt" } | { art: "fehler" };

const DATUM = /^\d{4}-\d{2}-\d{2}$/;

function anzahl(w: unknown): number | null {
  const n = typeof w === "string" && /^\d+$/.test(w) ? Number(w) : w;
  return typeof n === "number" && Number.isInteger(n) && n >= 0 ? n : null;
}

/** Prüft die Antwort der Funktion; bei fehlendem oder falschem Feld null. */
export function beschreibungZahlenLesen(data: unknown): BeschreibungZahlen | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const heute = d.heute, bis = d.bis, bis7 = d.bis_7;
  if (typeof heute !== "string" || typeof bis !== "string" || typeof bis7 !== "string") return null;
  if (!DATUM.test(heute) || !DATUM.test(bis) || !DATUM.test(bis7)) return null;
  const gesamt = anzahl(d.gesamt), ohne = anzahl(d.ohne), ohne60 = anzahl(d.ohne_60), ohne7 = anzahl(d.ohne_7), kurz = anzahl(d.kurz);
  if (gesamt === null || ohne === null || ohne60 === null || ohne7 === null || kurz === null) return null;
  return { heute, bis, bis7, gesamt, ohne, ohne60, ohne7, kurz };
}

/**
 * Ergebnis des RPC-Aufrufs deuten. PostgREST meldet eine fehlende Funktion mit PGRST202 (nicht im Schema-Cache),
 * PostgreSQL selbst mit 42883 (undefined_function). Dann steht die SQL noch aus, das Cockpit bleibt heil.
 */
export function beschreibungStand(data: unknown, error: { code?: string | null } | null): BeschreibungStand {
  if (error) return error.code === "PGRST202" || error.code === "42883" ? { art: "sql_fehlt" } : { art: "fehler" };
  const zahlen = beschreibungZahlenLesen(data);
  return zahlen ? { art: "ok", zahlen } : { art: "fehler" };
}

/** Eventliste mit Filter ohne_beschreibung für denselben Zeitraum, den die Funktion zählt. */
export function beschreibungLink(z: BeschreibungZahlen, spanne: "alle" | "woche"): string {
  const bis = spanne === "alle" ? z.bis : z.bis7;
  return `/admin/events?filter=ohne_beschreibung&von=${z.heute}&bis=${bis}`;
}

/** Anteil in ganzen Prozent; bei 0 Terminen 0. */
export function beschreibungAnteil(z: BeschreibungZahlen): number {
  return z.gesamt ? Math.round((z.ohne / z.gesamt) * 100) : 0;
}

/** Eintrag unter „Zu erledigen“ (wie „Events ohne Bild (7 Tage)“), gelb ab 1. */
export function beschreibungAufgabe(stand: BeschreibungStand): {
  schluessel: string;
  titel: string;
  anzahl: number | null;
  farbe: Farbe;
  link: string | null;
  hinweis?: string;
} {
  const basis = { schluessel: "ohne_beschreibung", titel: "Events ohne Beschreibung (7 Tage)" };
  if (stand.art !== "ok") {
    return { ...basis, anzahl: null, farbe: "grau", link: null, hinweis: stand.art === "sql_fehlt" ? "SQL ausstehend" : undefined };
  }
  const z = stand.zahlen;
  return { ...basis, anzahl: z.ohne7, farbe: z.ohne7 ? "gelb" : "gruen", link: beschreibungLink(z, "woche") };
}
