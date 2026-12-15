// Push-Geräte: Datenbank-Teil der Routen /api/app/push-geraet, /api/app/push-geraet/status und
// /api/konto/push-geraet (Plan App A6, Abschnitt 4). Schreibt nur mit dem Dienst-Client (RLS ohne Policies).
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { zuGross, zuVieleAnfragen } from "./formulare";
import { erlaubteUrspruenge, istJson } from "./konto/pruefungen";
import {
  GERAET_SPALTEN, meldungPlanen, PUSH_BODY_MAX, PUSH_NEU_LIMIT, zustandNach, type GeraetZeile, type Meldung, type Zustand,
} from "./push-geraet";

export type Ergebnis =
  | { ok: true; zustand: Zustand }
  | { ok: false; status: number; fehler: string; code?: string };

const UNGUELTIG = "Ungültige Anfrage.";

/**
 * Ursprung, JSON und Größe für die Routen ohne Konto (A6): Origin muss die eigene Seite sein – immer, auch wenn ein
 * Bearer-Token mitkommt (die Bearer-Ausnahme von originErlaubt gilt hier nicht).
 */
export function anonymPruefen(request: Request): { status: number; fehler: string } | null {
  const origin = (request.headers.get("origin") ?? "").replace(/\/+$/, "");
  if (!origin || !erlaubteUrspruenge(request.headers).includes(origin)) return { status: 403, fehler: UNGUELTIG };
  if (!istJson(request.headers)) return { status: 415, fehler: UNGUELTIG };
  if (zuGross(request, PUSH_BODY_MAX)) return { status: 413, fehler: UNGUELTIG };
  return null;
}

async function zeileLesen(db: SupabaseClient, token: string): Promise<GeraetZeile | null | "fehler"> {
  const { data, error } = await db.from("push_geraete").select(GERAET_SPALTEN).eq("token", token).maybeSingle();
  if (error) {
    console.error(`Push-Gerät: Zeile nicht lesbar (${error.code ?? "fehler"})`);
    return "fehler";
  }
  return (data as GeraetZeile | null) ?? null;
}

/** Status einer Zeile lesen, ohne zu schreiben (Abschnitt 4 Punkt 3) */
export async function statusLesen(db: SupabaseClient, token: string) {
  return zeileLesen(db, token);
}

/**
 * Meldung ausführen. nutzerId nur aus einer geprüften Sitzung (Konto-Route), sonst null.
 * Neue Zeilen zählen zusätzlich gegen das Limit „push-neu“ derselben IP (A6).
 */
export async function meldungAusfuehren(db: SupabaseClient, m: Meldung, nutzerId: string | null, ip: string): Promise<Ergebnis> {
  const nichtVerfuegbar: Ergebnis = { ok: false, status: 503, fehler: "Gerade nicht möglich. Bitte versuch es später." };
  const zeile = await zeileLesen(db, m.token);
  if (zeile === "fehler") return nichtVerfuegbar;
  let alt: GeraetZeile | null = null;
  if (!zeile && m.vorher) {
    const r = await zeileLesen(db, m.vorher);
    if (r === "fehler") return nichtVerfuegbar;
    alt = r;
  }
  const plan = meldungPlanen(m, zeile, alt, nutzerId, new Date().toISOString());
  if (plan.aktion === "ungueltig") return { ok: false, status: 400, fehler: UNGUELTIG };

  if (plan.aktion === "einfuegen") {
    if (zuVieleAnfragen(PUSH_NEU_LIMIT.name, ip, PUSH_NEU_LIMIT.max, PUSH_NEU_LIMIT.fensterMs)) {
      return { ok: false, status: 429, fehler: "Zu viele Anfragen. Bitte versuch es später noch einmal.", code: "zu_viele" };
    }
    const { error } = await db.from("push_geraete").insert(plan.felder);
    // 23505: dasselbe Token kam gleichzeitig an – dann gilt die andere Meldung, für die App ist das ein Erfolg
    if (error && error.code !== "23505") {
      console.error(`Push-Gerät: Anlegen fehlgeschlagen (${error.code ?? "fehler"})`);
      return nichtVerfuegbar;
    }
  } else if (plan.aktion === "keine") {
    // nichts zu speichern: Gerät ohne Zeile und ohne Schalter (z. B. Lebenszeichen nach dem Abschalten)
  } else if (plan.aktion === "aendern") {
    const { error } = await db.from("push_geraete").update(plan.felder).eq("id", plan.id);
    if (error) {
      console.error(`Push-Gerät: Ändern fehlgeschlagen (${error.code ?? "fehler"})`);
      return nichtVerfuegbar;
    }
  } else {
    const { error } = await db.from("push_geraete").delete().eq("id", plan.id);
    if (error) {
      console.error(`Push-Gerät: Löschen fehlgeschlagen (${error.code ?? "fehler"})`);
      return nichtVerfuegbar;
    }
  }
  return { ok: true, zustand: zustandNach(plan, zeile ?? alt) };
}

/**
 * Abmelden (Plan App Abschnitt 3 Punkt 5): je Zeile des Kontos – mit Wochenend-Tipps bleibt sie ohne Konto und ohne
 * Erinnerungen, sonst wird sie gelöscht. token = nur dieses Gerät; null = alle Geräte des Kontos („Überall“).
 * Fehler werden nur geloggt: Das Abmelden selbst darf daran nicht scheitern.
 */
export async function geraeteAbmelden(db: SupabaseClient, nutzerId: string, token: string | null): Promise<void> {
  try {
    let loesen = db.from("push_geraete").update({ nutzer_id: null, erinnerungen: false }).eq("nutzer_id", nutzerId).eq("wochenende", true);
    let weg = db.from("push_geraete").delete().eq("nutzer_id", nutzerId).eq("wochenende", false);
    if (token) {
      loesen = loesen.eq("token", token);
      weg = weg.eq("token", token);
    }
    const [r1, r2] = [await loesen, await weg];
    const fehler = r1.error ?? r2.error;
    if (fehler) console.error(`Abmelden: Push-Geräte nicht angepasst (${fehler.code ?? "fehler"})`);
  } catch (e) {
    console.error(`Abmelden: Push-Geräte nicht angepasst (${e instanceof Error ? e.name : "fehler"})`);
  }
}
