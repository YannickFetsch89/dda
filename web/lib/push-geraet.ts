// Push-Geräte der App (Plan docs/plan-app-2026-11-25.md, A6, Abschnitt 4, Schritt 5).
// Reine Regeln ohne Datenbank, damit die Tests sie direkt prüfen: Was passiert mit einer Meldung
// {token, plattform, vorher?, wochenende?, erinnerungen?} an /api/app/push-geraet (ohne Konto) oder
// /api/konto/push-geraet (mit Konto)? Die Routen lesen die Zeilen, rufen meldungPlanen und schreiben das Ergebnis.
import { TEXTVERSIONEN } from "./konto/konfig";

export type Plattform = "ios" | "android";

/** Spalten von push_geraete, die die Routen lesen */
export interface GeraetZeile {
  id: number;
  nutzer_id: string | null;
  token: string;
  plattform: Plattform;
  erinnerungen: boolean;
  wochenende: boolean;
  wochenende_einwilligung_am: string | null;
  wochenende_textversion: string | null;
}
export const GERAET_SPALTEN =
  "id, nutzer_id, token, plattform, erinnerungen, wochenende, wochenende_einwilligung_am, wochenende_textversion";

export interface Meldung {
  token: string;
  plattform: Plattform | null;
  vorher: string | null;
  wochenende: boolean | null;
  erinnerungen: boolean | null;
}

/** Fassung des Einwilligungstexts setzt immer der Code, nie der Body (A6) */
export const WOCHENENDE_TEXTVERSION = TEXTVERSIONEN.push_wochenende;

/** Bremslimits (A6): jede Anfrage der anonymen Route und der Status-Abfrage; zusätzlich neue Zeilen */
export const PUSH_LIMIT = { name: "push", max: 120, fensterMs: 60 * 60 * 1000 } as const;
export const PUSH_NEU_LIMIT = { name: "push-neu", max: 10, fensterMs: 60 * 60 * 1000 } as const;
export const PUSH_BODY_MAX = 4 * 1024;

/** FCM-Tokens: Buchstaben, Ziffern, „:“, „_“, „-“, „.“ (kein Leerzeichen, keine Steuerzeichen) */
export function tokenGueltig(t: unknown): t is string {
  return typeof t === "string" && t.length >= 20 && t.length <= 4096 && /^[A-Za-z0-9:_.-]+$/.test(t);
}

/** Body prüfen. null = ungültig. Unbekannte Felder (z. B. eine mitgeschickte Textversion) fallen weg. */
export function meldungLesen(body: Record<string, unknown>): Meldung | null {
  if (!tokenGueltig(body.token)) return null;
  const plattform = body.plattform === "ios" || body.plattform === "android" ? body.plattform : null;
  if (body.plattform !== undefined && plattform === null) return null;
  if (body.vorher !== undefined && !tokenGueltig(body.vorher)) return null;
  const vorher = typeof body.vorher === "string" && body.vorher !== body.token ? body.vorher : null;
  const bool = (w: unknown) => (typeof w === "boolean" ? w : null);
  return { token: body.token, plattform, vorher, wochenende: bool(body.wochenende), erinnerungen: bool(body.erinnerungen) };
}

export type Plan =
  | { aktion: "einfuegen"; felder: Record<string, unknown> }
  | { aktion: "aendern"; id: number; felder: Record<string, unknown> }
  | { aktion: "loeschen"; id: number }
  | { aktion: "keine" } // kein Gerät und kein Schalter an: nichts speichern (P5, Cursor-Prüfung Schritt 5 Befund 1)
  | { aktion: "ungueltig" };

export interface Zustand {
  wochenende: boolean;
  erinnerungen: boolean;
  mit_konto: boolean;
}

/**
 * Was soll mit der Meldung passieren?
 * - zeile: die Zeile mit genau diesem Token (oder null)
 * - alt: nur wenn zeile null ist und `vorher` mitkam: die Zeile mit token = vorher (oder null)
 * - nutzerId: gesetzt nur bei der Konto-Route (gültige Sitzung); null = anonyme Route
 * - jetzt: ISO-Zeitpunkt
 * Regeln (A6, Abschnitt 4 Punkt 2 und 5):
 * - Meldung ohne Schalter (Lebenszeichen, tokenReceived): nur Plattform und zuletzt_gesehen_am; Schalter bleiben.
 * - Mit `vorher` (Token-Wechsel) zählen Schalter im Body nie: ein Wechsel ist keine Einwilligung.
 * - Anonyme Route ändert nutzer_id nie und ignoriert erinnerungen.
 * - Konto-Route trägt die nutzer_id ein; wechselt sie, wird erinnerungen false (auch wenn der Body true sagt).
 * - wochenende true: Zeitpunkt und Fassung aus dem Code (bleiben, wenn schon an). false: Nachweis weg.
 * - Eine Zeile gibt es nur mit mindestens einem Schalter an (P5): Ohne Zeile legt nur ein Aufruf an, der einen
 *   Schalter einschaltet (sonst „keine“); sind nach einem Aufruf beide Schalter aus, wird die Zeile gelöscht – auch nach
 *   Lebenszeichen, Token-Wechsel oder Kontowechsel.
 */
export function meldungPlanen(m: Meldung, zeile: GeraetZeile | null, alt: GeraetZeile | null, nutzerId: string | null, jetzt: string): Plan {
  const schalterAufruf = !m.vorher && (m.wochenende !== null || (nutzerId !== null && m.erinnerungen !== null));
  const basis = zeile ?? alt;

  if (!basis) {
    if (!m.plattform) return { aktion: "ungueltig" };
    const schaltetEin = schalterAufruf && (m.wochenende === true || (nutzerId !== null && m.erinnerungen === true));
    if (!schaltetEin) return { aktion: "keine" };
    const felder: Record<string, unknown> = {
      token: m.token, plattform: m.plattform, nutzer_id: nutzerId, erinnerungen: false, wochenende: false,
      zuletzt_gesehen_am: jetzt,
    };
    if (m.wochenende === true) Object.assign(felder, wochenendeAn(jetzt));
    if (nutzerId && m.erinnerungen === true) felder.erinnerungen = true;
    return { aktion: "einfuegen", felder };
  }

  const felder: Record<string, unknown> = { zuletzt_gesehen_am: jetzt };
  if (!zeile) felder.token = m.token; // Token-Wechsel: neue Kennung in die alte Zeile, Schalter und Nachweis bleiben
  if (m.plattform && m.plattform !== basis.plattform) felder.plattform = m.plattform;

  let erinnerungen = basis.erinnerungen;
  let wochenende = basis.wochenende;
  if (nutzerId && basis.nutzer_id !== nutzerId) {
    felder.nutzer_id = nutzerId;
    erinnerungen = false;
    felder.erinnerungen = false;
  }
  const kontoGewechselt = "nutzer_id" in felder;

  if (schalterAufruf) {
    if (m.wochenende === true && !basis.wochenende) Object.assign(felder, wochenendeAn(jetzt));
    if (m.wochenende === true) wochenende = true;
    if (m.wochenende === false) {
      wochenende = false;
      Object.assign(felder, { wochenende: false, wochenende_einwilligung_am: null, wochenende_textversion: null });
    }
    if (nutzerId && m.erinnerungen !== null && !kontoGewechselt) {
      erinnerungen = m.erinnerungen;
      felder.erinnerungen = m.erinnerungen;
    }
  }
  if (!wochenende && !erinnerungen) return { aktion: "loeschen", id: basis.id };
  return { aktion: "aendern", id: basis.id, felder };
}

function wochenendeAn(jetzt: string) {
  return { wochenende: true, wochenende_einwilligung_am: jetzt, wochenende_textversion: WOCHENENDE_TEXTVERSION };
}

/** Zustand nach dem Plan (für die Antwort an die App) */
export function zustandNach(plan: Plan, basis: GeraetZeile | null): Zustand {
  if (plan.aktion === "loeschen" || plan.aktion === "keine" || plan.aktion === "ungueltig") return { wochenende: false, erinnerungen: false, mit_konto: false };
  const f = plan.felder;
  const wert = <T>(k: string, sonst: T): T => (k in f ? (f[k] as T) : sonst);
  return {
    wochenende: wert("wochenende", basis?.wochenende ?? false),
    erinnerungen: wert("erinnerungen", basis?.erinnerungen ?? false),
    mit_konto: wert<string | null>("nutzer_id", basis?.nutzer_id ?? null) !== null,
  };
}

/** Antwort der Status-Abfrage (Abschnitt 4 Punkt 3): nie die nutzer_id selbst */
export function statusAus(zeile: Pick<GeraetZeile, "wochenende" | "erinnerungen" | "nutzer_id"> | null) {
  if (!zeile) return { bekannt: false, wochenende: false, erinnerungen: false, mit_konto: false };
  return { bekannt: true, wochenende: zeile.wochenende, erinnerungen: zeile.erinnerungen, mit_konto: zeile.nutzer_id !== null };
}

/**
 * Tag für ein mehrtägiges Event (A19): erlaubt von max(heute, datum) bis datum_bis, nur bei datum_bis > datum.
 * null (Tag löschen) ist immer erlaubt.
 */
export function geplantErlaubt(tag: string | null, ev: { datum: string; datum_bis: string | null }, heute: string): boolean {
  if (tag === null) return true;
  if (!ev.datum_bis || ev.datum_bis <= ev.datum) return false;
  const von = ev.datum > heute ? ev.datum : heute;
  return tag >= von && tag <= ev.datum_bis;
}
