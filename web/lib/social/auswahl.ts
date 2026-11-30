// Social-Posts: Auswahl der Events je Slot (Plan docs/plan-social-2026-11-25.md, 5.1, E2, E7, S5, S8).
// Rechnet nur; Laden (Pool, Sensibel-Menge, schon gepostete Events) und die Bildprüfung mit Netz übernimmt
// die Route app/api/intern/social-auswahl. Dieselbe Logik wie Startseite und Magazin, damit Social nie etwas
// anderes empfiehlt als die Website.
import {
  amFokustag,
  breite,
  filtern,
  highlightsImZeitraum,
  istKostenlos,
  istStamm,
  nachEmpfehlung,
  stufenKontext,
  wochenendProgramm,
} from "../ableitungen";
import { plusTage, wochenende } from "../datum";
import { startseitenAuswahl } from "../startseite";
import type { DddEvent, EventPool } from "../typen";

export const SLOTS = ["story-heute", "tipp-woche", "wochenende", "reel-wochenende", "wochenvorschau", "monats-tipps"] as const;
export type Slot = (typeof SLOTS)[number];
export type PostTyp = "feed" | "karussell" | "story" | "reel";

export const SLOT_TYP: Record<Slot, PostTyp> = {
  "story-heute": "story",
  "tipp-woche": "feed",
  wochenende: "karussell",
  "reel-wochenende": "reel",
  wochenvorschau: "karussell",
  "monats-tipps": "karussell",
};

/** Ziel- und Mindestzahl der Event-Folien (Abschnitt 4, E7 „Leere Slots“) */
export const ZIEL: Record<Slot, number> = { "story-heute": 4, "tipp-woche": 1, wochenende: 8, "reel-wochenende": 8, wochenvorschau: 8, "monats-tipps": 8 };
export const MINDEST: Record<Slot, number> = { "story-heute": 1, "tipp-woche": 1, wochenende: 2, "reel-wochenende": 2, wochenvorschau: 2, "monats-tipps": 2 };
/** Höchstens so viele Kandidaten werden der Reihe nach auf ihr Bild geprüft (5.1) */
export const KANDIDATEN_MAX = 40;
/** Höchstens so viele Events derselben Kategorie in einem Karussell (5.1) */
export const JE_KATEGORIE_MAX = 2;
/** Ein Event erscheint höchstens einmal in so vielen Tagen in einem Feed-Post (Stories ausgenommen) */
export const FEED_SPERRE_TAGE = 14;

export function slotGueltig(s: unknown): s is Slot {
  return typeof s === "string" && (SLOTS as readonly string[]).includes(s);
}

function eindeutig(events: (DddEvent | null | undefined)[]): DddEvent[] {
  const gesehen = new Set<string>();
  const aus: DddEvent[] = [];
  for (const e of events) {
    if (!e || gesehen.has(e.id)) continue;
    gesehen.add(e.id);
    aus.push(e);
  }
  return aus;
}

/** Events mit Uhrzeit, Stufe ≥ 1, am Fokustag, ohne Stamm – sortiert nach Empfehlung (wie die Startseite) */
function tagesRang(pool: EventPool, von: string, bis: string): DddEvent[] {
  const k = stufenKontext(pool.events, pool.heute);
  const tage: string[] = [];
  for (let t = von; t <= bis; t = plusTage(t, 1)) tage.push(t);
  return filtern(pool.events, { von, bis, mitLanglaeufern: true })
    .filter((e) => e.uhrzeit && (breite(e, k) ?? 0) >= 1 && !istStamm(e) && tage.some((t) => amFokustag(e, t)))
    .sort(nachEmpfehlung(k));
}

/**
 * Rangliste der Kandidaten eines Slots. `pool.heute` ist der Stichtag (magazinPoolLaden(stichtag, …)).
 * Magazin-Slots: `beitragIds` in der Reihenfolge des Beitrags. Reel: keine eigene Auswahl (übernimmt das Karussell).
 */
export function rangliste(slot: Slot, pool: EventPool, beitragIds: string[] = []): DddEvent[] {
  const aktiv: EventPool = { ...pool, events: pool.events.filter((e) => !e.abgesagt) };
  const tag = aktiv.heute;
  switch (slot) {
    case "story-heute": {
      const a = startseitenAuswahl(aktiv, [], undefined);
      return eindeutig([a.tipp, ...a.picks, ...tagesRang(aktiv, tag, tag)]);
    }
    case "tipp-woche": {
      const bis = plusTage(tag, 6);
      return eindeutig([highlightsImZeitraum(aktiv, { von: tag, bis }, "highlight"), ...tagesRang(aktiv, tag, bis)]);
    }
    case "wochenende": {
      const w = wochenende(tag);
      return eindeutig([...wochenendProgramm(aktiv).flatMap((t) => t.events), ...tagesRang(aktiv, w.fr, w.so)]);
    }
    case "wochenvorschau":
    case "monats-tipps": {
      const je = new Map(aktiv.events.map((e) => [e.id, e]));
      return eindeutig(beitragIds.map((id) => je.get(id)));
    }
    case "reel-wochenende":
      return [];
  }
}

export interface RegelKontext {
  sensibel: ReadonlySet<string>;
  /** Event-IDs aus Feed-Posts der letzten FEED_SPERRE_TAGE (gepostet, bereit, freigegeben) */
  kuerzlichImFeed: ReadonlySet<string>;
  typ: PostTyp;
}

export type Ausschluss = "abgesagt" | "nicht_empfehlen" | "sensibel" | "ohne_ort" | "kuerzlich_gepostet";

/** Grundregeln ohne Bild (5.1). null = Event darf rein. */
export function ausschlussGrund(e: DddEvent, k: RegelKontext): Ausschluss | null {
  if (e.abgesagt) return "abgesagt";
  if (e.nicht_empfehlen) return "nicht_empfehlen";
  if (k.sensibel.has(e.id)) return "sensibel";
  if (!e.ort?.trim() || !e.datum) return "ohne_ort";
  if (k.typ !== "story" && k.kuerzlichImFeed.has(e.id)) return "kuerzlich_gepostet";
  return null;
}

export interface Gewaehlt<B> {
  event: DddEvent;
  bild: B;
}

/**
 * Wählt der Reihe nach bis zu ZIEL[slot] Events mit zulässigem Bild (bildPruefen liefert null = kein zulässiges Bild).
 * Höchstens KANDIDATEN_MAX Bildprüfungen. Karussell: höchstens JE_KATEGORIE_MAX je Kategorie, und wenn ein
 * kostenloses Event mit Bild verfügbar ist, mindestens eins. Ergebnis leer, wenn MINDEST[slot] nicht erreicht wird.
 */
export async function waehlen<B>(
  slot: Slot,
  kandidaten: DddEvent[],
  k: RegelKontext,
  bildPruefen: (e: DddEvent) => Promise<B | null>,
): Promise<{ gewaehlt: Gewaehlt<B>[]; ersatz: Gewaehlt<B>[]; geprueft: number; entfaellt: boolean }> {
  const ziel = ZIEL[slot];
  const karussell = SLOT_TYP[slot] === "karussell";
  const je = new Map<string, number>();
  const gewaehlt: Gewaehlt<B>[] = [];
  const ersatz: Gewaehlt<B>[] = [];
  let geprueft = 0;
  let gratisReserve: Gewaehlt<B> | null = null;

  for (const e of kandidaten) {
    if (geprueft >= KANDIDATEN_MAX) break;
    if (gewaehlt.length >= ziel && ersatz.length >= 10 && (!karussell || gratisReserve || gewaehlt.some((g) => istKostenlos(g.event)))) break;
    if (ausschlussGrund(e, k)) continue;
    geprueft++;
    const bild = await bildPruefen(e);
    if (bild === null) continue;
    const eintrag = { event: e, bild };
    const kat = e.kategorie;
    if (gewaehlt.length < ziel && (!karussell || (je.get(kat) ?? 0) < JE_KATEGORIE_MAX)) {
      gewaehlt.push(eintrag);
      je.set(kat, (je.get(kat) ?? 0) + 1);
    } else {
      if (karussell && !gratisReserve && istKostenlos(e)) gratisReserve = eintrag;
      if (ersatz.length < 10) ersatz.push(eintrag);
    }
  }

  // Mindestens ein kostenloses Event im Karussell, wenn eins mit Bild da ist: das letzte (nicht-kostenlose) ersetzen.
  // Ist die Kategorie des Gratis-Events schon voll, das letzte Event derselben Kategorie (Cursor-Prüfung 7: nie 3 gleiche).
  if (karussell && gratisReserve && gewaehlt.length >= 2 && !gewaehlt.some((g) => istKostenlos(g.event))) {
    const kat = gratisReserve.event.kategorie;
    const voll = (je.get(kat) ?? 0) >= JE_KATEGORIE_MAX;
    const i = voll ? gewaehlt.map((g) => g.event.kategorie).lastIndexOf(kat) : gewaehlt.length - 1;
    const raus = gewaehlt[i];
    gewaehlt[i] = gratisReserve;
    const r = ersatz.indexOf(gratisReserve);
    if (r >= 0) ersatz.splice(r, 1, raus);
    else if (ersatz.length < 10) ersatz.push(raus);
  }

  const entfaellt = gewaehlt.length < MINDEST[slot];
  return { gewaehlt: entfaellt ? [] : gewaehlt, ersatz, geprueft, entfaellt };
}
