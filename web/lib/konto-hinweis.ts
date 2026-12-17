// Konto-Hinweis in der App (Plan docs/plan-app-erlebnis-2026-12-14.md, E9–E11): Regeln, wann das Blatt erscheint.
// Reine Funktionen für Tests; der Merker liegt in localStorage (Zeitpunkt der letzten Anzeige), kein Server nötig.

export const KONTO_HINWEIS_MERKER = "ddd_konto_hinweis";
/** Frühestens so viele Tage nach der letzten Anzeige wieder (E10) */
export const KONTO_HINWEIS_ABSTAND_TAGE = 28;

/**
 * Ist der Hinweis fällig? Erstes Mal (kein Merker) immer, sonst frühestens 28 Tage nach der letzten Anzeige.
 * Ein unlesbarer Merker zählt wie keiner; ein Merker in der Zukunft (Uhr verstellt) zählt als „gerade gezeigt“.
 */
export function kontoHinweisFaellig(letzte: string | null, jetzt: number): boolean {
  if (!letzte) return true;
  const zeit = Number(letzte);
  if (!Number.isFinite(zeit) || zeit <= 0) return true;
  return jetzt - zeit >= KONTO_HINWEIS_ABSTAND_TAGE * 24 * 60 * 60 * 1000;
}

/**
 * Darf der Hinweis jetzt erscheinen? Nur in der App, nur mit aktiven Konten und nicht angemeldet (E10).
 * `konto` ist html[data-konto] aus dem Kopf-Skript („1“ = angemeldet).
 */
export function kontoHinweisErlaubt(app: boolean, kontenAktiv: boolean, konto: string | undefined): boolean {
  return app && kontenAktiv && konto !== "1";
}

/** Ziel der Knöpfe: Anmeldeseite, danach zurück auf die aktuelle Seite; `neu` öffnet gleich „Konto anlegen“. */
export function kontoHinweisZiel(neu: boolean, pfad: string): string {
  // Nur der Konto-Bereich selbst (/konto, /konto/…), nicht /konto-loeschen (Cursor-Prüfung 11, Befund 4)
  const imKonto = pfad === "/konto" || pfad.startsWith("/konto/") || pfad.startsWith("/konto?");
  const weiter = pfad.startsWith("/") && !pfad.startsWith("//") && !imKonto ? pfad : "/konto";
  return `/konto/anmelden?${neu ? "neu=1&" : ""}weiter=${encodeURIComponent(weiter)}`;
}
