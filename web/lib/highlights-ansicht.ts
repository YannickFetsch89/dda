// Ansichten des Highlights-Abschnitts (Plan docs/plan-ausblick-highlights-2026-12-18.md, E4, E15): Übersicht (Standard)
// und Galerie. Gespeichert in localStorage (Schlüssel unten, Datenschutzerklärung §7) und bei Konten zusätzlich in
// profiles.highlights_ansicht. Ohne Abhängigkeiten, damit die Client-Komponente nur diese Datei lädt.
export const ANSICHTEN = ["uebersicht", "galerie"] as const;
export type HighlightsAnsicht = (typeof ANSICHTEN)[number];
export const ANSICHT_SCHLUESSEL = "ddd-highlights-ansicht";
export const ANSICHT_STANDARD: HighlightsAnsicht = "uebersicht";

export function istAnsicht(wert: unknown): wert is HighlightsAnsicht {
  return typeof wert === "string" && (ANSICHTEN as readonly string[]).includes(wert);
}
