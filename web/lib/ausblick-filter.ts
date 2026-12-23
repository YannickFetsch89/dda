// Filter von /ausblick im Browser (Plan docs/plan-sitemap-indexierung-2026-12-11.md, Schritt 6a, E12; seit
// Plan Ausblick-Highlights 7b U10 mit Mehrfachauswahl für Kategorien und Monate). Die Seite rendert die Liste nur einmal;
// die Filter-Komponente blendet Karten und Monate per Skript aus. Ohne JavaScript führen die Chips auf
// /ausblick?kategorie=…&monat=…, der Server ignoriert die Parameter und zeigt die volle Liste (Cursor F-S8).
// Reine Funktionen, ohne Abhängigkeiten (Tests in tests/ausblick-filter.test.tsx).

/** Ereignis, mit dem die Filter-Komponente nach history.replaceState ihren Zustand neu liest. */
export const AUSBLICK_FILTER_EREIGNIS = "ddd-ausblick-filter";

/** Auswahl: innerhalb einer Liste „oder“, zwischen Kategorien und Monaten „und“. Leere Liste = alle. */
export type FilterAuswahl = { kategorien: string[]; monate: string[] };

/** Ein Monat der Liste mit der Anzahl seiner Karten je Kategorie (vom Server). */
export type FilterMonat = { schluessel: string; kategorien: Record<string, number> };

const MONATE_KURZ = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];

/** „2027-01“ → „Jan 27“ */
export function monatChipText(schluessel: string): string {
  return `${MONATE_KURZ[Number(schluessel.slice(5, 7)) - 1]} ${schluessel.slice(2, 4)}`;
}

function liste(wert: string | null, erlaubt: readonly string[]): string[] {
  if (!wert) return [];
  const teile = new Set(wert.split(",").map((t) => t.trim()));
  return erlaubt.filter((x) => teile.has(x)); // Reihenfolge wie angeboten, Unbekanntes fällt weg
}

/** Auswahl aus location.search, nur angebotene Werte (alte Adressen ?kategorie=musik gelten weiter). */
export function auswahlAusSuche(suche: string, kategorien: readonly string[], monate: readonly string[]): FilterAuswahl {
  const p = new URLSearchParams(suche);
  return { kategorien: liste(p.get("kategorie"), kategorien), monate: liste(p.get("monat"), monate) };
}

/** Klick im Browser abfangen? Nur einfacher Linksklick – Strg/Cmd/Umschalt/Alt und andere Tasten bleiben Links. */
export function klickAbfangen(ev: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): boolean {
  return ev.button === 0 && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey;
}

/** Adresse einer Auswahl (ohne Auswahl: die Seite selbst). Kommas bleiben lesbar. */
export function auswahlHref(pfad: string, a: FilterAuswahl): string {
  const teile: string[] = [];
  if (a.kategorien.length) teile.push(`kategorie=${a.kategorien.map(encodeURIComponent).join(",")}`);
  if (a.monate.length) teile.push(`monat=${a.monate.map(encodeURIComponent).join(",")}`);
  return teile.length ? `${pfad}?${teile.join("&")}` : pfad;
}

/** Wert in der Liste an- oder abwählen, Reihenfolge wie angeboten. */
export function umschalten(auswahl: readonly string[], wert: string, reihenfolge: readonly string[]): string[] {
  const neu = new Set(auswahl);
  if (neu.has(wert)) neu.delete(wert);
  else neu.add(wert);
  return reihenfolge.filter((x) => neu.has(x));
}

/** Karten je Monat unter den gewählten Kategorien (keine gewählt: alle). */
export function monatZahlen(monate: readonly FilterMonat[], kategorien: readonly string[]): Map<string, number> {
  return new Map(
    monate.map((m) => [
      m.schluessel,
      Object.entries(m.kategorien).reduce((s, [k, n]) => s + (!kategorien.length || kategorien.includes(k) ? n : 0), 0),
    ]),
  );
}

/** Karten je Kategorie in den gewählten Monaten (keiner gewählt: alle). */
export function kategorieZahlen(monate: readonly FilterMonat[], gewaehlt: readonly string[]): Map<string, number> {
  const z = new Map<string, number>();
  for (const m of monate) {
    if (gewaehlt.length && !gewaehlt.includes(m.schluessel)) continue;
    for (const [k, n] of Object.entries(m.kategorien)) z.set(k, (z.get(k) ?? 0) + n);
  }
  return z;
}

/**
 * Auswahl bereinigen: gewählte Monate ohne Karte in den gewählten Kategorien fallen weg (die Monats-Chips zeigen nur
 * Monate mit Events, U10). Kategorien bleiben gewählt – sie bestimmen, welche Monate es gibt.
 */
export function bereinigen(a: FilterAuswahl, monate: readonly FilterMonat[]): FilterAuswahl {
  const zahlen = monatZahlen(monate, a.kategorien);
  return { kategorien: a.kategorien, monate: a.monate.filter((m) => (zahlen.get(m) ?? 0) > 0) };
}

/** Ist eine Karte (Kategorie) in einem Monat bei dieser Auswahl sichtbar? */
export function sichtbar(a: FilterAuswahl, kategorie: string, monat: string): boolean {
  return (!a.kategorien.length || a.kategorien.includes(kategorie)) && (!a.monate.length || a.monate.includes(monat));
}

/** Auswahl setzen: Adresse per replaceState (kein neuer Verlaufseintrag), dann Ereignis für die Komponente. */
export function filterWaehlen(
  w: { history: Pick<History, "state" | "replaceState">; dispatchEvent: (e: Event) => boolean },
  pfad: string,
  a: FilterAuswahl,
): void {
  w.history.replaceState(w.history.state, "", auswahlHref(pfad, a));
  w.dispatchEvent(new Event(AUSBLICK_FILTER_EREIGNIS));
}
