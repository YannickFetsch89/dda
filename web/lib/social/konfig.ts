// Social-Posts: gemeinsame Konstanten (Plan docs/plan-social-2026-11-25.md)
import { ohneFett } from "../beschreibung";
export const SITE = "https://diesdas.events";
/** Höchstlänge von beschreibung_kurz (5.1) */
export const BESCHREIBUNG_KURZ_MAX = 400;
/** Instagram-Handle aus orte.instagram nur bei diesem Muster (E15) */
export const HANDLE = /^[A-Za-z0-9._]{1,30}$/;

/** Ersten Satz-Block bis höchstens max Zeichen, an einer Satzgrenze gekürzt – ohne „**“ (Plan Beschreibungen E9) */
export function kurzBeschreibung(text: string | null | undefined, max = BESCHREIBUNG_KURZ_MAX): string | null {
  const t = ohneFett(text).replace(/\s+/g, " ").trim();
  if (!t) return null;
  if (t.length <= max) return t;
  const teil = t.slice(0, max);
  const ende = Math.max(teil.lastIndexOf(". "), teil.lastIndexOf("! "), teil.lastIndexOf("? "));
  return ende > max / 3 ? teil.slice(0, ende + 1) : `${teil.slice(0, teil.lastIndexOf(" "))} …`;
}

/** @handle aus orte.instagram (auch als URL gespeichert), nur gültige Namen */
export function handleAus(roh: string | null | undefined): string | null {
  let h = (roh ?? "").trim();
  if (!h) return null;
  const m = /instagram\.com\/([^/?#]+)/i.exec(h);
  if (m) h = m[1];
  h = h.replace(/^@/, "");
  return HANDLE.test(h) ? h : null;
}
