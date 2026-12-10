// Schrift mittig (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Abschnitt 12): Der Bild-Job misst bei KI-Aufmachern
// mit Schrift, wie weit der Schriftblock neben der Mittelachse sitzt, und schneidet das Bild ggf. gerade
// (pipeline/magazin_bild.py, mitte_ausrichten). Hier nur der Kurztext für den Admin – ohne Server-Abhängigkeiten.

/** Eintrag `mitte` einer Variante: Versatz in % der Bildbreite (+ = rechts). */
export interface AufmacherMitte {
  sicher?: boolean;
  gemessen?: number;
  korrigiert?: boolean;
  danach?: number | null;
}

const prozent = (x: number) =>
  `${x > 0 ? "+" : x < 0 ? "−" : "±"}${Math.abs(x).toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;

/** Kurztext für die Variantenliste; null bei älteren Varianten ohne Messung. */
export function mitteText(m: AufmacherMitte | null | undefined): { text: string; warn: boolean } | null {
  if (!m) return null;
  if (!m.sicher || typeof m.gemessen !== "number") return { text: "Mitte nicht gemessen", warn: true };
  if (m.korrigiert) {
    return { text: `Mitte ${prozent(m.gemessen)} → ${typeof m.danach === "number" ? prozent(m.danach) : "?"} (korrigiert)`, warn: false };
  }
  return { text: `Mitte ${prozent(m.gemessen)} ✓`, warn: false };
}
