// Kategorie-Filter von /ausblick im Browser (Plan docs/plan-sitemap-indexierung-2026-12-11.md, Schritt 6a, E12): Die
// Seite rendert die Liste nur einmal; der Filter blendet Karten und leere Monate per CSS aus. Ohne JavaScript führen die
// Chips auf /ausblick?kategorie=…, der Server ignoriert den Parameter und zeigt die volle Liste (Cursor F-S8).

/** Ereignis, mit dem die Filter-Komponente nach history.replaceState ihren Zustand neu liest. */
export const AUSBLICK_FILTER_EREIGNIS = "ddd-ausblick-filter";

/** Nur einfache Slugs (Kategorien) – Schutz für die CSS-Regeln. */
const SLUG = /^[a-z0-9-]+$/;

/** Aktiver Filter aus location.search, nur wenn er eine der angebotenen Kategorien ist. */
export function filterAusSuche(suche: string, erlaubt: readonly string[]): string | undefined {
  const k = new URLSearchParams(suche).get("kategorie") ?? undefined;
  return k && erlaubt.includes(k) ? k : undefined;
}

/** Adresse eines Chips (ohne Kategorie: die Seite selbst). */
export function filterHref(pfad: string, kategorie?: string): string {
  return kategorie ? `${pfad}?kategorie=${encodeURIComponent(kategorie)}` : pfad;
}

/**
 * CSS-Regeln: Bei data-filter="<k>" am Container werden Karten anderer Kategorien (data-kategorie) und Monate ohne
 * Karte dieser Kategorie (data-kategorien, Leerzeichen-Liste) ausgeblendet.
 */
export function filterRegeln(kategorien: readonly string[]): string {
  return kategorien
    .filter((k) => SLUG.test(k))
    .map((k) => {
      const c = `.ausblick-liste[data-filter="${k}"]`;
      return `${c} [data-kategorie]:not([data-kategorie="${k}"]),${c} [data-kategorien]:not([data-kategorien~="${k}"]){display:none}`;
    })
    .join("\n");
}
