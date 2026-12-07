// Ziel der Route /im-browser (Plan App, Abschnitt 5): nur ein Pfad dieser Website, keine offene Weiterleitung.

/** Erlaubtes Ziel: ein Pfad dieser Website, sonst die Startseite. */
export function zielPfad(roh: string | null): string {
  if (!roh || !roh.startsWith("/") || roh.startsWith("//") || roh.includes("\\")) return "/";
  if (/[\u0000-\u001f\u007f]/.test(roh)) return "/";
  return roh;
}
