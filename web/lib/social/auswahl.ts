// Social-Posts: Auswahl der Events je Slot (Plan docs/plan-social-2026-11-25.md, 5.1, E2, E7, S5, S8).
// Stufe 2a (docs/plan-social-stufe2a-2026-12-02.md, Abschnitt 3, F2, F3, F7, F21, F25, F27, F33, F39): Serien je Slot,
// Ranglisten je Serie, Rückfälle; die Route entscheidet Serie und Typ.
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
  tippGilt,
  wochenendProgramm,
} from "../ableitungen";
import { plusTage, wochenende, wochentag } from "../datum";
import { preisBetrag } from "../json-ld";
import { startseitenAuswahl } from "../startseite";
import type { DddEvent, EventPool } from "../typen";

export const SLOTS = [
  "story-heute", "tipp-woche", "mitte-woche", "wochenende", "reel-wochenende", "wochenvorschau", "monats-tipps", "story-abend", "story-stadtteil",
] as const;
export type Slot = (typeof SLOTS)[number];
export type PostTyp = "feed" | "karussell" | "story" | "reel";

/** Grundtyp je Slot; bei mitte-woche entscheidet die Serie (R4 Karussell, R6 Feed, F2) */
export const SLOT_TYP: Record<Slot, PostTyp> = {
  "story-heute": "story",
  "tipp-woche": "feed",
  "mitte-woche": "karussell",
  wochenende: "karussell",
  "reel-wochenende": "reel",
  wochenvorschau: "karussell",
  "monats-tipps": "karussell",
  "story-abend": "story",
  "story-stadtteil": "story",
};

/** Ziel- und Mindestzahl der Event-Folien (Abschnitt 4, E7 „Leere Slots“) */
export const ZIEL: Record<Slot, number> = {
  "story-heute": 5, "tipp-woche": 1, "mitte-woche": 5, wochenende: 8, "reel-wochenende": 8, wochenvorschau: 8, "monats-tipps": 8, "story-abend": 4, "story-stadtteil": 3,
};
export const MINDEST: Record<Slot, number> = {
  "story-heute": 1, "tipp-woche": 1, "mitte-woche": 3, wochenende: 2, "reel-wochenende": 2, wochenvorschau: 2, "monats-tipps": 2, "story-abend": 2, "story-stadtteil": 3,
};

// ── Serien (Stufe 2a) ─────────────────────────────────────────────────────────────────────────────────

export type Serie = "klassisch" | "geheimtipp" | "gratis" | "lastminute" | "unter10" | "stadtteil" | "zahlen" | "magazin";

/** Regel für waehlen: Ziel, Mindestzahl, Karussell-Regeln (je Kategorie, Gratis-Reserve) */
export interface WahlRegel {
  ziel: number;
  mindest: number;
  karussell: boolean;
}
export const SERIEN_REGEL: Partial<Record<Serie, WahlRegel>> = {
  geheimtipp: { ziel: 1, mindest: 1, karussell: false },
  gratis: { ziel: 8, mindest: 4, karussell: true },
  unter10: { ziel: 5, mindest: 3, karussell: true },
  lastminute: { ziel: 4, mindest: 2, karussell: false },
  stadtteil: { ziel: 3, mindest: 3, karussell: false },
};
/** Story „Heute“: Ziel 5 Events Mo–Do, 8 Fr–So (Auftraggeber 18.12.2026; löschen geht im Admin) */
export const STORY_HEUTE_WOCHENENDE = 8;
export function regelFuer(slot: Slot, serie?: Serie, tag?: string): WahlRegel {
  const r = (serie && SERIEN_REGEL[serie]) || { ziel: ZIEL[slot], mindest: MINDEST[slot], karussell: SLOT_TYP[slot] === "karussell" };
  if (slot === "story-heute" && tag && [0, 5, 6].includes(wochentag(tag))) return { ...r, ziel: STORY_HEUTE_WOCHENENDE };
  return r;
}

/** Last Minute: Beginn ab 18 Uhr (Post 17 Uhr + 1 h); Ein Abend in …: ab 17 Uhr (Abschnitt 3) */
export const LASTMINUTE_AB = "18:00";
export const STADTTEIL_AB = "17:00";
/** R6 entfällt unter dieser Gesamtzahl (Schutz gegen Datenausfall, F25, F27) */
export const ZAHLEN_MINDEST = 20;
/** Bezugsmontag des Wochenwechsels R4/R6 (F7) */
export const WECHSEL_START = "2026-11-30";

/** Wochenwechsel R4/R6 (F7): ganze Wochen vom 30.11.2026 bis zum Montag der Post-Woche; 0 = R4, 1 = R6 */
export function wochenIndex(datum: string): 0 | 1 {
  const montag = plusTage(datum, -((wochentag(datum) + 6) % 7));
  const tage = Math.round((Date.parse(`${montag}T00:00:00Z`) - Date.parse(`${WECHSEL_START}T00:00:00Z`)) / 86_400_000);
  const n = Math.floor(tage / 7);
  return (((n % 2) + 2) % 2) as 0 | 1;
}

/** Erste Wahl der Serie je Slot und Tag (vor Rückfällen, F2) */
export function ersteSerie(slot: Slot, datum: string): Serie {
  switch (slot) {
    case "tipp-woche":
      return "geheimtipp";
    case "mitte-woche":
      return wochenIndex(datum) === 0 ? "unter10" : "zahlen";
    case "wochenende":
      return "gratis";
    case "story-abend":
      return "lastminute";
    case "story-stadtteil":
      return "stadtteil";
    case "wochenvorschau":
    case "monats-tipps":
      return "magazin";
    default:
      return "klassisch";
  }
}

/** Typ eines Posts aus Slot und Serie (F2): R6 ist ein Feed-Einzelbild */
export function typFuer(slot: Slot, serie: Serie): PostTyp {
  return serie === "zahlen" ? "feed" : SLOT_TYP[slot];
}

/**
 * Folge der Folienarten je Serie (F1-Tabelle, F18, F39); „event*“ = je gewähltem Event eine event-Folie.
 * Die erste Folie ist die Titelfolie; das Ersatz-Layout der Rotation (F4, F32) setzt der Job.
 */
export function folienplan(slot: Slot, serie: Serie, datum: string): string[] {
  switch (serie) {
    case "geheimtipp":
      return ["event:vollbild"];
    case "gratis":
      return ["collage", "event*", "schluss"];
    case "lastminute":
      return ["plakat", "event*", "schluss"];
    case "unter10":
      return ["liste", "event*", "schluss"];
    case "stadtteil":
      return ["zeitleiste", "event*", "schluss"];
    case "zahlen":
      return ["zahl"];
    case "magazin":
      return [slot === "monats-tipps" ? "papier" : "titel", "event*", "schluss"];
    default:
      if (slot === "story-heute") {
        // F39: Mo titel, Di plakat, Mi titel, Do plakat, So titel; Fr und Sa Papierschnitt
        const wt = wochentag(datum);
        const titel = wt === 5 || wt === 6 ? "papier" : wt === 2 || wt === 4 ? "plakat" : "titel";
        return [titel, "event*", "schluss"];
      }
      return ["titel", "event*", "schluss"];
  }
}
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

/** Kandidatenliste des Donnerstags-Karussells: erst die Wochenend-Tipps, dann alle Events Fr–So nach Rang (F33) */
export function wochenendKandidaten(pool: EventPool): DddEvent[] {
  const w = wochenende(pool.heute);
  // Nur Termine mit Uhrzeit: ganztägige Ausstellungen aus den Tipps nicht ins Karussell (Plan Ausstellungen 4.7)
  const tipps = wochenendProgramm(pool).flatMap((t) => t.events.filter((e) => e.uhrzeit));
  return eindeutig([...tipps, ...tagesRang(pool, w.fr, w.so)]);
}

/** Gratis oder höchstens 10 € (R4) */
export function unterZehn(e: DddEvent): boolean {
  if (istKostenlos(e)) return true;
  const b = preisBetrag(e.preis);
  return b !== null && b <= 10;
}

/** Stadtteile mit Abend-Events am Stichtag (R5): nur mit Namen (F39), meiste zuerst, je Gruppe nach Empfehlung */
export function stadtteilGruppen(pool: EventPool): { stadtteil: string; events: DddEvent[] }[] {
  const aktiv: EventPool = { ...pool, events: pool.events.filter((e) => !e.abgesagt) };
  const gruppen = new Map<string, DddEvent[]>();
  for (const e of tagesRang(aktiv, aktiv.heute, aktiv.heute)) {
    const name = (e.stadtteil ?? "").trim();
    if (!name || (e.uhrzeit ?? "").slice(0, 5) < STADTTEIL_AB) continue;
    gruppen.set(name, [...(gruppen.get(name) ?? []), e]);
  }
  return [...gruppen]
    .map(([stadtteil, events]) => ({ stadtteil, events }))
    .filter((g) => g.events.length >= 3)
    .sort((a, b) => b.events.length - a.events.length || a.stadtteil.localeCompare(b.stadtteil, "de"));
}

/**
 * Rangliste der Kandidaten eines Slots. `pool.heute` ist der Stichtag (magazinPoolLaden(stichtag, …)).
 * Magazin-Slots: `beitragIds` in der Reihenfolge des Beitrags. Reel: keine eigene Auswahl (übernimmt das Karussell).
 */
export function rangliste(slot: Slot, pool: EventPool, beitragIds: string[] = [], serie?: Serie): DddEvent[] {
  const aktiv: EventPool = { ...pool, events: pool.events.filter((e) => !e.abgesagt) };
  const tag = aktiv.heute;
  switch (slot) {
    case "story-heute": {
      // Zuerst alle Events mit Tipp-Markierung der Redaktion, die an dem Tag gelten (Auftraggeber 18.12.2026): Die
      // Startseite zeigt nur einen davon als Tipp; fällt dessen Bild durch, rückten sonst die Picks nach.
      const k = stufenKontext(aktiv.events, tag);
      const markiert = filtern(aktiv.events, { von: tag, bis: tag, mitLanglaeufern: true })
        .filter((e) => tippGilt(e, tag))
        .sort(nachEmpfehlung(k));
      const a = startseitenAuswahl(aktiv, [], undefined);
      return eindeutig([...markiert, a.tipp, ...a.picks, ...tagesRang(aktiv, tag, tag)]);
    }
    case "tipp-woche": {
      const bis = plusTage(tag, 6);
      // R1: bei gleichem Rang zuerst Events an Orten mit Ortsseite (Abschnitt 3); sort ist stabil
      const rang = tagesRang(aktiv, tag, bis);
      const platz = new Map(rang.map((e, i) => [e.id, i]));
      const k = stufenKontext(aktiv.events, tag);
      const vergleich = nachEmpfehlung(k);
      const sortiert = [...rang].sort((a, b) => vergleich(a, b) || (b.ort_id ? 1 : 0) - (a.ort_id ? 1 : 0) || platz.get(a.id)! - platz.get(b.id)!);
      return eindeutig([highlightsImZeitraum(aktiv, { von: tag, bis }, "highlight"), ...sortiert]);
    }
    case "wochenende": {
      const liste = wochenendKandidaten(aktiv);
      return serie === "gratis" ? liste.filter(istKostenlos) : liste;
    }
    case "mitte-woche":
      // R4 (R6 braucht keine Rangliste, sondern wochenendZahlen)
      return wochenendKandidaten(aktiv).filter(unterZehn);
    case "story-abend":
      return tagesRang(aktiv, tag, tag).filter((e) => (e.uhrzeit ?? "").slice(0, 5) >= LASTMINUTE_AB);
    case "story-stadtteil":
      return stadtteilGruppen(aktiv)[0]?.events ?? [];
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
  /** Event-IDs aus anderen Feed-/Karussell-Posts im Sperrfenster (F15, F21) */
  kuerzlichImFeed: ReadonlySet<string>;
  typ: PostTyp;
  /** Magazin-Slots werden nicht gefiltert (F21): Events kommen aus dem Beitrag */
  ohneSperre?: boolean;
}

export type Ausschluss = "abgesagt" | "nicht_empfehlen" | "sensibel" | "ohne_ort" | "kuerzlich_gepostet";

/** Grundregeln ohne Bild (5.1). null = Event darf rein. */
export function ausschlussGrund(e: DddEvent, k: RegelKontext): Ausschluss | null {
  if (e.abgesagt) return "abgesagt";
  if (e.nicht_empfehlen) return "nicht_empfehlen";
  if (k.sensibel.has(e.id)) return "sensibel";
  if (!e.ort?.trim() || !e.datum) return "ohne_ort";
  if (k.typ !== "story" && !k.ohneSperre && k.kuerzlichImFeed.has(e.id)) return "kuerzlich_gepostet";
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
  slotOderRegel: Slot | WahlRegel,
  kandidaten: DddEvent[],
  k: RegelKontext,
  bildPruefen: (e: DddEvent) => Promise<B | null>,
  /** höchstens so viele Bildprüfungen (Stadtteil-Abend teilt das Budget über mehrere Stadtteile) */
  budget: number = KANDIDATEN_MAX,
): Promise<{ gewaehlt: Gewaehlt<B>[]; ersatz: Gewaehlt<B>[]; geprueft: number; entfaellt: boolean }> {
  const regel = typeof slotOderRegel === "string" ? regelFuer(slotOderRegel) : slotOderRegel;
  const ziel = regel.ziel;
  const karussell = regel.karussell;
  const je = new Map<string, number>();
  const gewaehlt: Gewaehlt<B>[] = [];
  const ersatz: Gewaehlt<B>[] = [];
  let geprueft = 0;
  let gratisReserve: Gewaehlt<B> | null = null;

  for (const e of kandidaten) {
    if (geprueft >= Math.min(budget, KANDIDATEN_MAX)) break;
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

  const entfaellt = gewaehlt.length < regel.mindest;
  return { gewaehlt: entfaellt ? [] : gewaehlt, ersatz, geprueft, entfaellt };
}
