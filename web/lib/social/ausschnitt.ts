// Social: Bildausschnitt je Folienposition (Plan docs/plan-social-folienkorrektur-2026-12-10.md, 2.1).
// Ohne server-only, damit der Admin (Client) die Werte und Texte nutzen kann.

/** auto = heutiger Zuschnitt (sharp „attention“); ganz = ganzes Foto, dahinter dasselbe Foto weichgezeichnet */
export const AUSSCHNITTE = ["auto", "oben", "mitte", "unten", "links", "rechts", "ganz"] as const;
export type Ausschnitt = (typeof AUSSCHNITTE)[number];

export const AUSSCHNITT_TEXT: Record<Ausschnitt, string> = {
  auto: "automatisch",
  oben: "oben",
  mitte: "Mitte",
  unten: "unten",
  links: "links",
  rechts: "rechts",
  ganz: "ganz zeigen",
};

export function istAusschnitt(x: unknown): x is Ausschnitt {
  return typeof x === "string" && (AUSSCHNITTE as readonly string[]).includes(x);
}
