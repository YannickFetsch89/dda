// Markierung „Foto neu wählen“ (extras.foto_neu_waehlen[<rolle>] = {datum, grund, name}) – Plan
// docs/plan-google-fotos-fingerabdruck-2026-12-29.md, Abschnitt 3 (M5) und S5. Gleiche Grund-Tabelle wie
// scraper/orte/foto_markierung.py. Ohne Server-Abhängigkeiten, auch im Admin-Browser nutzbar.

export const NICHT_UNTER_DEN_10 = "nicht mehr unter den 10";
export const LAEDT_NICHT_MEHR = "lädt nicht mehr";
export const KEINE_PLACE_ID = "keine Place-ID";
export type MarkierungArt = typeof NICHT_UNTER_DEN_10 | typeof LAEDT_NICHT_MEHR | typeof KEINE_PLACE_ID;

// Textanfang alter bzw. fester Gründe → Art; alles andere gilt als „nicht mehr unter den 10“
const ANFAENGE: [string, MarkierungArt][] = [
  ["altes Foto lädt nicht mehr", LAEDT_NICHT_MEHR],
  [LAEDT_NICHT_MEHR, LAEDT_NICHT_MEHR],
  [KEINE_PLACE_ID, KEINE_PLACE_ID],
];

/** Art einer Markierung aus ihrem gespeicherten Grund (Textanfang, Groß-/Kleinschreibung egal). */
export function markierungArt(grund: unknown): MarkierungArt {
  const text = typeof grund === "string" ? grund.trim().toLowerCase() : "";
  for (const [anfang, art] of ANFAENGE) if (text.startsWith(anfang.toLowerCase())) return art;
  return NICHT_UNTER_DEN_10;
}

/**
 * Gilt die Markierung einer Rolle für das gerade gespeicherte Foto? Ja, wenn sie da ist und ihr `name` der aktuelle
 * Name ist (ohne `name`: ja). Nach einer Neuwahl ist sie erledigt (der nächste Lauf entfernt sie).
 */
export function markierungGilt(markierung: unknown, rolle: string, aktuellerName: string | null): { art: MarkierungArt; datum: string | null; grund: string } | null {
  if (!aktuellerName || !markierung || typeof markierung !== "object" || Array.isArray(markierung)) return null;
  const e = (markierung as Record<string, unknown>)[rolle];
  if (!e || typeof e !== "object" || Array.isArray(e)) return null;
  const { name, datum, grund } = e as Record<string, unknown>;
  if (typeof name === "string" && name !== aktuellerName) return null;
  return {
    art: markierungArt(grund),
    datum: typeof datum === "string" && /^\d{4}-\d{2}-\d{2}$/.test(datum) ? datum : null,
    grund: typeof grund === "string" && grund.trim() ? grund.trim().slice(0, 200) : "ohne Angabe",
  };
}

/** Lädt das gespeicherte Google-Foto dieser Rolle laut Job nicht mehr? (S5: dann kein Bild, kein Google-Abruf) */
export function fotoLaedtNichtMehr(markierung: unknown, rolle: string, aktuellerName: string | null): boolean {
  return markierungGilt(markierung, rolle, aktuellerName)?.art === LAEDT_NICHT_MEHR;
}

/**
 * Grobe Schätzung für die Admin-Übersicht, bis wann ein Bild „nicht mehr unter den 10“ noch sichtbar bleibt: Google
 * lässt Namen nach einigen Wochen ablaufen; nach der täglichen Erneuerung bleiben meist 1–2 Wochen (Plan Abschnitt 3,
 * Regel 2). Gerechnet ab dem Markierungsdatum + 14 Tage. Bei „lädt nicht mehr“: null (schon weg).
 */
export const SICHTBAR_TAGE = 14;
export function sichtbarBisCa(art: MarkierungArt, datum: string | null): string | null {
  if (art === LAEDT_NICHT_MEHR || !datum) return null;
  const d = new Date(`${datum}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  d.setUTCDate(d.getUTCDate() + SICHTBAR_TAGE);
  return d.toISOString().slice(0, 10);
}
