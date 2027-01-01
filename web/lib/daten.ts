// Datenzugriff: lädt alle relevanten Events einmal aus Supabase und cached sie 10 Minuten.
// Alle Ansichten leiten ihre Listen aus diesem Pool ab (siehe lib/ableitungen.ts).
import { cacheLife, cacheTag } from "next/cache";
import { dienstClient, leseClient } from "./supabase-server";
import beispiel from "./beispiel-events.json";
import { kategorieAusDb } from "./kategorien";
import { heuteBerlin, plusTage, tageZwischen, wochenende } from "./datum";
import { buendeln } from "./termine";
import { eventTag, slugTag } from "./seiten-speicher";
import type { DddEvent, EventPool } from "./typen";

/** Cache-Tag aller Event-Loader (Plan Admin-Dashboard 4.4) */
export const EVENTS_CACHE_TAG = "events";

const SPALTEN_OHNE_ORT =
  "id, titel, datum, datum_bis, uhrzeit, ort, adresse, kategorie, beschreibung, preis, quelle_name, quelle_url, bild_url, stadtteil, slug, erstellt_am, tipp_des_tages, highlight_der_woche, top_event_des_monats";
// ort_id (Ausblick nur an Orten mit Ortsseite, Plan Quellen-Ausbau W2); fehlt sie, lädt die letzte Variante ohne sie
const SPALTEN_BASIS = `${SPALTEN_OHNE_ORT}, ort_id`;
// Neuere Spalten zuerst; fehlen sie in der DB noch, wird mit der nächsten Variante geladen (siehe spaltenFehlt)
const SPALTEN_VARIANTEN = [
  // Ganztägig: Redaktions-Schalter (Plan Ausstellungen 4.7, database/ganztaegig_2026-12-21.sql)
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, highlight_gesetzt_am, top_gesetzt_am, nicht_empfehlen, ticket_url, uhrzeit_hinweis, inhalt_geaendert_am, bild_fokus, ende_offen, ausblick_highlight, bekanntheit, quellen, ganztaegig, reihe:reihen(slug, titel)`,
  // Highlights im Ausblick: Redaktion, KI-Bekanntheit, Quellenliste (database/ausblick_highlights_2026-12-18.sql)
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, highlight_gesetzt_am, top_gesetzt_am, nicht_empfehlen, ticket_url, uhrzeit_hinweis, inhalt_geaendert_am, bild_fokus, ende_offen, ausblick_highlight, bekanntheit, quellen, reihe:reihen(slug, titel)`,
  // Ende offen: datum_bis ist vorläufig (Plan Ausstellungen 4.8, database/ausstellungen_ende_offen_2026-12-18.sql)
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, highlight_gesetzt_am, top_gesetzt_am, nicht_empfehlen, ticket_url, uhrzeit_hinweis, inhalt_geaendert_am, bild_fokus, ende_offen, reihe:reihen(slug, titel)`,
  // Bildausschnitt des Event-Bilds (database/event_bild_fokus_2026-12-15.sql)
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, highlight_gesetzt_am, top_gesetzt_am, nicht_empfehlen, ticket_url, uhrzeit_hinweis, inhalt_geaendert_am, bild_fokus, reihe:reihen(slug, titel)`,
  // Sitemap-lastmod: Änderung sichtbarer Felder (database/sitemap_lastmod_2026-12-12.sql, Plan Sitemap-Indexierung E8)
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, highlight_gesetzt_am, top_gesetzt_am, nicht_empfehlen, ticket_url, uhrzeit_hinweis, inhalt_geaendert_am, reihe:reihen(slug, titel)`,
  // Zeitfenster statt fester Uhrzeit (database/uhrzeit_hinweis_2026-11-26.sql)
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, highlight_gesetzt_am, top_gesetzt_am, nicht_empfehlen, ticket_url, uhrzeit_hinweis, reihe:reihen(slug, titel)`,
  // Ticket-Link des Hauses (database/ticket_url_2026-11-24.sql, Plan Quellen-Ausbau 5.5.2, P1; Button erst mit W2)
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, highlight_gesetzt_am, top_gesetzt_am, nicht_empfehlen, ticket_url, reihe:reihen(slug, titel)`,
  // Redaktions-Schalter „nicht empfehlen“ (database/nicht_empfehlen_2026-11-23.sql)
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, highlight_gesetzt_am, top_gesetzt_am, nicht_empfehlen, reihe:reihen(slug, titel)`,
  // Zeitpunkte der Highlight-/Top-Flaggen (database/flaggen_zeitpunkt_2026-11-13.sql); ohne sie gelten die Flaggen nicht
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, highlight_gesetzt_am, top_gesetzt_am, reihe:reihen(slug, titel)`,
  `${SPALTEN_BASIS}, abgesagt, unterkategorie, reihe:reihen(slug, titel)`,
  `${SPALTEN_BASIS}, abgesagt, reihe:reihen(slug, titel)`,
  `${SPALTEN_BASIS}, abgesagt`,
  SPALTEN_BASIS,
  SPALTEN_OHNE_ORT,
];

// Absage im Text erkennen (auch für Altdaten, z.B. PRINZ-Ort "© EventimAbgesagt")
const ABSAGE = /abgesagt|entfällt|fällt aus|cancell?ed/i;
// Bildnachweise, die ein Scraper fälschlich als Ort gespeichert hat
const KEIN_ORT = /^(©|quelle:)/i;

// Wie weit in die Zukunft geladen wird
const TAGE_VORAUS = 60;
const SEITENGROESSE = 1000;

export type Zeile = Record<string, unknown>;

function text(wert: unknown): string | null {
  if (typeof wert !== "string") return null;
  const t = wert.trim();
  return t.length ? t : null;
}

// Einheitliche Schreibweise für freien Eintritt (wie preis_normalisieren in pipeline/deduplication.py):
// nur exakte Varianten – „kostenlos oder auf Anfrage“ bleibt, wie es ist
const FREI_GENAU = /^(?:eintritt[: ]*frei|freier eintritt|kostenlos|kostenfrei|gratis|umsonst|frei|free|0(?:[,.]0{1,2})? ?€|€ ?0)$/i;

export function preisText(wert: unknown): string | null {
  const t = text(wert);
  return t && FREI_GENAU.test(t) ? "kostenlos" : t;
}

export function normalisieren(z: Zeile): DddEvent {
  const titel = text(z.titel) ?? "Ohne Titel";
  const ortRoh = text(z.ort);
  const ortUngueltig = !!ortRoh && KEIN_ORT.test(ortRoh);
  return {
    id: String(z.id),
    titel,
    datum: String(z.datum).slice(0, 10),
    datum_bis: text(z.datum_bis)?.slice(0, 10) ?? null,
    uhrzeit: text(z.uhrzeit)?.slice(0, 5) ?? null,
    uhrzeit_hinweis: text(z.uhrzeit_hinweis)?.slice(0, 60) ?? null,
    ort: (!ortUngueltig && ortRoh) || "Düsseldorf",
    adresse: text(z.adresse),
    kategorie: kategorieAusDb(text(z.kategorie)),
    beschreibung: text(z.beschreibung),
    preis: preisText(z.preis),
    quelle_name: text(z.quelle_name),
    quelle_url: text(z.quelle_url),
    ticket_url: text(z.ticket_url),
    ort_id: text(z.ort_id),
    bild_url: text(z.bild_url),
    bild_fokus: text(z.bild_fokus),
    ende_offen: z.ende_offen === true,
    ganztaegig: typeof z.ganztaegig === "boolean" ? z.ganztaegig : null,
    ausblick_highlight: z.ausblick_highlight === "ja" || z.ausblick_highlight === "nein" ? z.ausblick_highlight : null,
    bekanntheit: typeof z.bekanntheit === "number" && z.bekanntheit >= 1 && z.bekanntheit <= 5 ? z.bekanntheit : null,
    quellen_anzahl: Array.isArray(z.quellen) ? z.quellen.length : null,
    stadtteil: text(z.stadtteil),
    slug: text(z.slug),
    erstellt_am: text(z.erstellt_am),
    inhalt_geaendert_am: text(z.inhalt_geaendert_am),
    tipp_des_tages: z.tipp_des_tages === true,
    highlight_der_woche: z.highlight_der_woche === true,
    top_event_des_monats: z.top_event_des_monats === true,
    highlight_gesetzt_am: text(z.highlight_gesetzt_am),
    top_gesetzt_am: text(z.top_gesetzt_am),
    nicht_empfehlen: z.nicht_empfehlen === true,
    abgesagt: z.abgesagt === true || ABSAGE.test(titel) || (ortUngueltig && ABSAGE.test(ortRoh ?? "")),
    reihe: reiheAus(z.reihe),
    unterkategorie: typeof z.unterkategorie === "string" ? z.unterkategorie : null,
    uhrzeiten: null,
  };
}

function reiheAus(wert: unknown): DddEvent["reihe"] {
  const r = (Array.isArray(wert) ? wert[0] : wert) as { slug?: unknown; titel?: unknown } | null | undefined;
  return r && typeof r.slug === "string" && typeof r.titel === "string" ? { slug: r.slug, titel: r.titel } : null;
}

/** Supabase meldet eine unbekannte Spalte/Beziehung (Migration noch nicht ausgeführt). */
function spaltenFehlt(meldung: string | undefined): boolean {
  return !!meldung && /abgesagt|reihe|unterkategorie|gesetzt_am|nicht_empfehlen|ticket_url|ort_id|uhrzeit_hinweis|inhalt_geaendert_am|bild_fokus|ende_offen|ausblick_highlight|bekanntheit|quellen|ganztaegig/.test(meldung);
}

/** Events laden mit der neuesten Spaltenvariante, die die DB schon kennt. */
export async function mitSpalten<T>(
  laden: (spalten: string) => PromiseLike<{ data: T | null; error: { message: string } | null }>,
): Promise<{ data: T | null; error: { message: string } | null }> {
  let ergebnis = await laden(SPALTEN_VARIANTEN[0]);
  for (let i = 1; i < SPALTEN_VARIANTEN.length && ergebnis.error && spaltenFehlt(ergebnis.error.message); i++) {
    ergebnis = await laden(SPALTEN_VARIANTEN[i]);
  }
  return ergebnis;
}

/**
 * Zweiter Versuch bei Zeitüberschreitung der Datenbank (Plan Crawl-Geschwindigkeit, Etappe A3, E22–E26): Die erste
 * Pool-Seite braucht nach einer Pause ≈ 2 s, die Rolle anon bricht jede Anweisung nach 3 s ab. Der zweite Versuch
 * trifft warme Daten (≈ 0,3 s). Je Aufruf von ausSupabaseLaden höchstens einer (schlechtester Fall ≈ 16 s statt 12 s
 * für den ganzen Pool, unter Magazin-Job 30 s und Cache-Füllung 54 s). Aus = Verhalten wie vor A3.
 */
export const POOL_ZWEITER_VERSUCH = true;
/** Pause vor dem zweiten Versuch (E22). */
export const POOL_WARTEN_MS = 1000;

/**
 * Pool-Abfrage geteilt (Plan Crawl-Geschwindigkeit, Etappe A4 Stufe 2, E30–E34): Statt „datum ≥ heute ODER
 * datum_bis ≥ heute“ zwei Abfragen – Teil L „laufend“ (datum < heute, datum_bis ≥ heute, über events_datum_bis_idx)
 * und Teil K „kommend“ (heute ≤ datum ≤ bis, Datumsindex mit beiden Grenzen). Das ODER ließ dem Datumsindex keine
 * untere Grenze, jede Seite las die ganze Vergangenheit (01.01.2027: 10.466 Zeilen für 1.000). Gilt für den Pool
 * (ohne Fernpool, der hat schon eine untere Grenze) und kommendeJeOrt. Aus = ODER-Abfrage wie vor Stufe 2.
 */
export const POOL_GETEILT = true;
/** Höchstens so viele Seiten je Pool-Aufruf: 20 wie bisher, geteilt eine mehr (Teil L, Plan E31/AG10). */
const MAX_SEITEN = 20;

type PoolName = "Event-Pool" | "Fernpool" | "Magazin-Pool";
type SeitenAntwort = { data: unknown; error: { message: string; code?: string } | null };

/**
 * Zeitgrenze der Rolle erreicht? PostgREST meldet `statement_timeout` mit Code 57014 (query_canceled) und der
 * Postgres-Meldung „canceling statement due to statement timeout“. Geprüft am Fehlerobjekt der Antwort.
 */
export function istZeitgrenze(error: { message?: string; code?: string } | null | undefined): boolean {
  return !!error && (error.code === "57014" || /statement timeout/i.test(error.message ?? ""));
}

/** Datum und Uhrzeit für Logzeilen, Europe/Berlin „JJJJ-MM-TT HH:MM:SS“ wie die Startzeile von website.sh (E24). */
export function logZeit(jetzt: Date = new Date()): string {
  return jetzt.toLocaleString("sv-SE", { timeZone: "Europe/Berlin", hour12: false });
}

/**
 * Eine Seite laden, bei Zeitüberschreitung einmal nach POOL_WARTEN_MS wiederholen (E22). `budget.frei` gilt für den
 * ganzen Pool-Aufruf: nach dem ersten zweiten Versuch nicht mehr. `abfrage` baut die Abfrage jedes Mal neu. Andere
 * Fehler kommen unverändert zurück (Spalten-Rückfallregel und Werfen wie bisher beim Aufrufer).
 */
export async function seiteMitZweitemVersuch(
  abfrage: () => PromiseLike<SeitenAntwort>,
  name: PoolName,
  seite: number,
  budget: { frei: boolean },
  zweiterVersuch: boolean = POOL_ZWEITER_VERSUCH,
): Promise<SeitenAntwort> {
  const erste = await abfrage();
  if (!zweiterVersuch || !budget.frei || !istZeitgrenze(erste.error)) return erste;
  budget.frei = false;
  console.warn(`${logZeit()} ${name}: Zeitüberschreitung bei Seite ${seite + 1}, zweiter Versuch`);
  await new Promise((fertig) => setTimeout(fertig, POOL_WARTEN_MS));
  const zweite = await abfrage();
  if (!zweite.error) console.warn(`${logZeit()} ${name}: zweiter Versuch erfolgreich (Seite ${seite + 1})`);
  return zweite;
}

/** Gemeinsamer Lese-Client (einer pro Prozess, siehe lib/supabase-server.ts). */
export function supabaseClient() {
  return leseClient();
}

/**
 * Zeitraum der Pool-Abfrage: ab `von` (laufende Events mit datum_bis ≥ von eingeschlossen) bis `ende`, Standard
 * `von` + TAGE_VORAUS. eventPoolLaden() ruft ohne Ende (Startseite unverändert), magazinPoolLaden() mit
 * max(bis, von + 60 Tage) (Plan Redaktion 4.2, Cursor-Prüfung 5 Befund 2).
 */
export function poolGrenzen(von: string, ende?: string): { von: string; bis: string } {
  const standard = plusTage(von, TAGE_VORAUS);
  return { von, bis: ende && ende > standard ? ende : standard };
}

/** Teile einer Pool-Abfrage (E30): alle (ODER, Schalter aus), laufend (L), kommend (K), fern (Fernpool). */
type PoolTeil = "alle" | "laufend" | "kommend" | "fern";

/**
 * Pool aus Supabase laden, seitenweise nach `datum, id`. Geteilt (E31): erst Teil L, dann Teil K, aneinandergehängt –
 * alle laufenden haben datum < heute, alle kommenden datum ≥ heute, also dieselbe Reihenfolge wie die ODER-Abfrage.
 * Der Versatz (`range`) beginnt in jedem Teil bei 0; die Seitennummer in den Logzeilen zählt über beide Teile fort
 * (AG1). Spaltenwahl und Budget für den zweiten Versuch gelten für den ganzen Aufruf; Spalten-Rückfall und zweiter
 * Versuch holen dieselbe Seite erneut und zählen nicht als weitere Seite (AH5). Exportiert für die Tests.
 */
export async function ausSupabaseLaden(
  name: PoolName,
  heute: string,
  ende?: string,
  fern = false,
  geteilt: boolean = POOL_GETEILT,
): Promise<DddEvent[]> {
  const client = supabaseClient();
  if (!client) throw new Error("SUPABASE_URL / SUPABASE_KEY fehlen in .env.local");

  const { bis } = fern ? { bis: ende ?? heute } : poolGrenzen(heute, ende);
  const teile: PoolTeil[] = fern ? ["fern"] : geteilt ? ["laufend", "kommend"] : ["alle"];
  const maxSeiten = teile.length > 1 ? MAX_SEITEN + 1 : MAX_SEITEN;
  const events: DddEvent[] = [];
  let variante = 0;
  let nummer = 0; // geladene Seiten über alle Teile (Logzeilen, Obergrenze)
  const budget = { frei: true }; // höchstens ein zweiter Versuch je Pool-Aufruf (E22)
  for (const teil of teile) {
    for (let seite = 0; nummer < maxSeiten; seite++) {
      const spalten = SPALTEN_VARIANTEN[variante];
      const von = seite * SEITENGROESSE;
      // Abfrage je Versuch neu bauen (die Supabase-Kette führt beim Warten aus)
      const seitenAbfrage = () => {
        const basis = client.from("events").select(spalten).eq("abgelehnt", false);
        const abfrage =
          // Fernpool: nur Termine, die an `heute` (= erster Ferntag) beginnen, und nur fertig kategorisierte (Plan 6.1, 5.3)
          teil === "fern" ? basis.gte("datum", heute).not("kategorie", "is", null).lte("datum", bis)
          // Teil L: vor heute begonnen, läuft noch (datum ≤ bis gilt dann immer, weil bis ≥ heute)
          : teil === "laufend" ? basis.lt("datum", heute).gte("datum_bis", heute)
          // Teil K: beginnt zwischen heute und bis
          : teil === "kommend" ? basis.gte("datum", heute).lte("datum", bis)
          : basis.or(`datum.gte.${heute},datum_bis.gte.${heute}`).lte("datum", bis);
        return abfrage
          .order("datum", { ascending: true })
          .order("id", { ascending: true })
          .range(von, von + SEITENGROESSE - 1);
      };
      const { data, error } = await seiteMitZweitemVersuch(seitenAbfrage, name, nummer, budget);
      if (error && variante < SPALTEN_VARIANTEN.length - 1 && spaltenFehlt(error.message)) {
        console.warn(`Neue Spalte fehlt in Supabase (${error.message}) – lade ohne sie (SQL in database/ ausführen)`);
        variante += 1;
        seite -= 1;
        continue;
      }
      if (error) throw new Error(`Supabase-Fehler: ${error.message}`);
      nummer += 1;
      events.push(...(data as unknown as Zeile[]).map(normalisieren));
      if (!data || (data as unknown[]).length < SEITENGROESSE) break;
    }
  }
  return events;
}

/**
 * Events der schon vergangenen Tage des laufenden Wochenendes (Fr/Sa, Stand Sa oder So), nur für die Wochenend-Box
 * der Startseite: Sie zeigt bis einschließlich Sonntag alle drei Tage (Auftraggeber 16.11.2026). Der Pool selbst
 * beginnt bei heute und bleibt so. An Mo–Fr leer. Fehler → leer (die Box zeigt dann „Noch keine Tipps“ wie bisher).
 * Mit den Events, die vor heute begonnen haben und den Freitag noch erreichen (datum_bis ≥ Freitag): Ein ganztägiger
 * Langläufer, der am Freitag einen Tipp-Platz hatte, bleibt so für Samstag und Sonntag gesperrt (Plan Ausstellungen
 * 4.7, Cursor-Befund 41).
 */
export async function vergangeneWochenendEvents(heute: string): Promise<DddEvent[]> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  // Admin-Bereich leert diesen Tag nach jeder Event-Änderung (Plan Admin-Dashboard 4.4, revalidateTag mit expire: 0)
  cacheTag(EVENTS_CACHE_TAG);

  const { fr } = wochenende(heute);
  if (fr >= heute) return [];
  const client = supabaseClient();
  if (!client) return [];
  const events: DddEvent[] = [];
  let variante = 0;
  try {
    for (let seite = 0; seite < 5; seite++) {
      const { data, error } = await client
        .from("events")
        .select(SPALTEN_VARIANTEN[variante])
        .eq("abgelehnt", false)
        .or(`datum.gte.${fr},datum_bis.gte.${fr}`)
        .lt("datum", heute)
        .order("datum", { ascending: true })
        .order("id", { ascending: true })
        .range(seite * SEITENGROESSE, (seite + 1) * SEITENGROESSE - 1);
      if (error && variante < SPALTEN_VARIANTEN.length - 1 && spaltenFehlt(error.message)) {
        variante += 1;
        seite -= 1;
        continue;
      }
      if (error) throw new Error(`Supabase-Fehler: ${error.message}`);
      events.push(...(data as unknown as Zeile[]).map(normalisieren));
      if (!data || data.length < SEITENGROESSE) break;
    }
  } catch (err) {
    console.warn(`Vergangene Wochenendtage konnten nicht geladen werden: ${err instanceof Error ? err.message : err}`);
    return [];
  }
  return buendeln(events);
}

// Ort → Stadtteil für die Beispiel-Events aus dem Design-Handoff
const BEISPIEL_STADTTEIL: Record<string, string> = {
  Medienhafen: "Hafen",
  Immermannstraße: "Stadtmitte",
  Rheinuferpromenade: "Altstadt",
  Rheinkniebrücke: "Unterbilk",
  Hofgarten: "Pempelfort",
  "Aachener Platz": "Bilk",
  "Kö-Bogen": "Stadtmitte",
  Carlsplatz: "Carlstadt",
};
const FRISCH = new Set(["e24", "e25", "e27", "e28", "e29", "e30", "e17", "e19"]);

/** Beispiel-Events aus dem Handoff, relativ zu heute verschoben. */
function beispielEvents(heute: string, jetzt: Date): DddEvent[] {
  const versatz = tageZwischen("2026-10-27", heute);
  return (beispiel as Zeile[]).map((z) => {
    const e = normalisieren(z);
    const id = e.id;
    const datum = plusTage(e.datum, versatz);
    return {
      ...e,
      id: `beispiel-${id}`,
      datum,
      slug: `beispiel-${id}-${datum}`,
      stadtteil: BEISPIEL_STADTTEIL[e.ort] ?? e.ort,
      quelle_name: "Beispieldaten",
      erstellt_am: new Date(jetzt.getTime() - (FRISCH.has(id) ? 10 : 72) * 3_600_000).toISOString(),
      tipp_des_tages: id === "e1",
      highlight_der_woche: id === "e5",
      highlight_gesetzt_am: id === "e5" ? jetzt.toISOString() : null,
      top_event_des_monats: id === "e13",
      top_gesetzt_am: id === "e13" ? jetzt.toISOString() : null,
    };
  });
}

/** Takt eines Pools nach einem Lesefehler (Plan Crawl-Geschwindigkeit, E16): nur kurz speichern. */
export const POOL_FEHLER_TAKT = { stale: 30, revalidate: 60, expire: 120 } as const;

/**
 * Takt nach einem Pool-Fehler: kurz, wenn die Datenbank eingerichtet ist (vorübergehender Fehler, z. B. die
 * Zeitgrenze von Supabase beim kalten Start); normal ohne Zugangsdaten (lokal ist das eine Einstellung – mit dem
 * kurzen Takt bräche `next build` ab, vgl. sensibelIdsLaden).
 */
function poolFehlerTakt(normal: { stale: number; revalidate: number; expire: number }): void {
  cacheLife(supabaseClient() ? POOL_FEHLER_TAKT : normal);
}

export async function eventPoolLaden(): Promise<EventPool> {
  "use cache";
  // Admin-Bereich leert diesen Tag nach jeder Event-Änderung (Plan Admin-Dashboard 4.4, revalidateTag mit expire: 0)
  cacheTag(EVENTS_CACHE_TAG);
  const normal = { stale: 300, revalidate: 600, expire: 3600 };

  const jetzt = new Date();
  const heute = heuteBerlin(jetzt);
  try {
    const alle = await ausSupabaseLaden("Event-Pool", heute);
    cacheLife(normal);
    return { heute, jetzt: jetzt.toISOString(), events: buendeln(alle), alle, quelle: "supabase", fehler: null };
  } catch (err) {
    const fehler = err instanceof Error ? err.message : String(err);
    console.warn(`${logZeit()} Events konnten nicht geladen werden, nutze Beispieldaten: ${fehler}`);
    // Beispieldaten nur kurz speichern (E16): sonst lieferten neue Event-Seiten bis zu 10 Minuten 500 (Pool-Regel)
    // und die übrigen Seiten zeigten so lange Beispieldaten
    poolFehlerTakt(normal);
    const alle = beispielEvents(heute, jetzt);
    return { heute, jetzt: jetzt.toISOString(), events: buendeln(alle), alle, quelle: "beispiel", fehler };
  }
}

/** Erster und letzter Tag des Fernpools (Plan Quellen-Ausbau 6.1): Tag 61 bis 365 ab heute. */
export const FERN_AB_TAG = TAGE_VORAUS + 1;
export const FERN_BIS_TAG = 365;

/** Liegt ein Tag hinter dem 60-Tage-Pool (also im Fernpool)? */
export function istFern(datum: string, heute: string): boolean {
  return datum >= plusTage(heute, FERN_AB_TAG);
}

/**
 * Zweiter, schlanker Pool für Tag 61–365 (Plan docs/plan-quellen-ausbau-2026-11-23.md, 6.1, Schritt W1): Suche und
 * eigener Zeitraum auf /entdecken, ferne Tagesseiten, Nachbarn ferner Eventseiten, Sitemap. Gleiche Spalten und
 * normalisieren() wie eventPoolLaden(), nur kategorisierte Events. Hängt am selben Cache-Tag (der Admin-Bereich leert
 * beide). Bei einem Fehler: leere Liste – nie Beispieldaten (Ausblick und Sitemap dürfen sie nicht zeigen).
 */
export async function fernPoolLaden(): Promise<EventPool> {
  "use cache";
  cacheTag(EVENTS_CACHE_TAG);
  const normal = { stale: 300, revalidate: 900, expire: 3600 };

  const jetzt = new Date();
  const heute = heuteBerlin(jetzt);
  try {
    const alle = await ausSupabaseLaden("Fernpool", plusTage(heute, FERN_AB_TAG), plusTage(heute, FERN_BIS_TAG), true);
    cacheLife(normal);
    return { heute, jetzt: jetzt.toISOString(), events: buendeln(alle), alle, quelle: "supabase", fehler: null };
  } catch (err) {
    const fehler = err instanceof Error ? err.message : String(err);
    console.warn(`${logZeit()} Fernpool konnte nicht geladen werden (leer): ${fehler}`);
    poolFehlerTakt(normal); // E16, wie eventPoolLaden
    return { heute, jetzt: jetzt.toISOString(), events: [], alle: [], quelle: "supabase", fehler };
  }
}

/**
 * Event-Pool für einen Magazin-Zeitraum (Plan Redaktion 4.2, Cursor-Prüfungen 5 und 6): dieselbe Abfrage, Schleife,
 * Spaltenvarianten, normalisieren und buendeln wie eventPoolLaden(), aber ab `von` statt heute und bis
 * max(bis, von + 60 Tage). So sieht der Pool aus wie der der Startseite am `von`. Kein "use cache" (seltene Läufe,
 * Route no-store). Fehler → WIRFT: Beispieldaten dürfen nie in einen Entwurf gelangen.
 */
export async function magazinPoolLaden(von: string, bis: string): Promise<EventPool> {
  const alle = await ausSupabaseLaden("Magazin-Pool", von, bis);
  return { heute: von, jetzt: new Date().toISOString(), events: buendeln(alle), alle, quelle: "supabase", fehler: null };
}

/** Einzelnes Event per Slug laden (Fallback: UUID für Altlinks). */
export async function eventLaden(kennung: string): Promise<DddEvent | null> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  // Admin-Bereich leert diesen Tag nach jeder Event-Änderung (Plan Admin-Dashboard 4.4, revalidateTag mit expire: 0)
  cacheTag(EVENTS_CACHE_TAG);

  const pool = await eventPoolLaden();
  const istUuid = /^[0-9a-f-]{36}$/i.test(kennung);
  const treffer = pool.alle.find((e) => istUuid ? e.id === kennung : e.slug === kennung);
  if (treffer || pool.quelle === "beispiel") return treffer ?? null;

  const client = supabaseClient();
  if (!client) return null;
  try {
    const laden = (spalten: string) => {
      const query = client.from("events").select(spalten).eq("abgelehnt", false);
      return istUuid ? query.eq("id", kennung).maybeSingle() : query.eq("slug", kennung).maybeSingle();
    };
    const { data, error } = await mitSpalten(laden);
    if (error || !data) return null;
    return normalisieren(data as unknown as Zeile);
  } catch (err) {
    console.error(`Event ${kennung} konnte nicht geladen werden: ${err instanceof Error ? err.message : err}`);
    return null;
  }
}

/**
 * Einzel-Lader der gespeicherten Event-Seite (Plan Crawl-Geschwindigkeit E5): genau die Einzelabfrage aus eventLaden
 * (gleiche Spalten über mitSpalten, normalisieren, `abgelehnt = false`, Slug bzw. UUID für Altlinks), ohne den Umweg
 * über den Pool. Unterscheidet „nicht gefunden“ (null) von „nicht ladbar“ (wirft: kein Client, Abfragefehler) – sonst
 * entstünde bei einem Datenbankfehler eine gespeicherte 404-Seite (E4).
 * Tags: Slug-Tag als erste Anweisung (auch ein gespeichertes null trägt ihn, Wiederherstellen im Admin), nach dem
 * Laden `event-<id>` (Admin-Änderung an genau diesem Event).
 */
export async function eventEinzelnLaden(kennung: string): Promise<DddEvent | null> {
  "use cache";
  cacheTag(slugTag("event", kennung));
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  cacheTag(EVENTS_CACHE_TAG);

  const client = supabaseClient();
  if (!client) throw new Error("Event nicht ladbar: SUPABASE_URL / SUPABASE_KEY fehlen");
  const istUuid = /^[0-9a-f-]{36}$/i.test(kennung);
  const laden = (spalten: string) => {
    const query = client.from("events").select(spalten).eq("abgelehnt", false);
    return istUuid ? query.eq("id", kennung).maybeSingle() : query.eq("slug", kennung).maybeSingle();
  };
  const { data, error } = await mitSpalten(laden);
  if (error) throw new Error(`Event ${kennung} nicht ladbar: ${error.message}`);
  if (!data) return null;
  const e = normalisieren(data as unknown as Zeile);
  cacheTag(eventTag(e.id));
  return e;
}

/**
 * IDs der Sensibel-Menge (event_sensibel) für Seiten, die sie abziehen (Wochenend-Satz, Plan Social 2a F31).
 * Zwischengespeichert wie der Pool. Nicht lesbar → null, nur kurz gespeichert (Cursor-Prüfung 2a): die Seite lässt
 * den Satz dann weg, statt eine zu hohe Zahl zu zeigen.
 */
export async function sensibelIdsLaden(): Promise<string[] | null> {
  "use cache";
  cacheTag(EVENTS_CACHE_TAG);
  const kurz = () => {
    cacheLife({ stale: 30, revalidate: 60, expire: 120 });
    return null;
  };
  const db = dienstClient();
  // Ohne Dienst-Schlüssel (lokal) ist das eine Einstellung, kein vorübergehender Fehler: normal lang speichern. Mit dem
  // kurzen Takt wertet `next build` /wochenende als ungespeicherte Daten und bricht ab (Plan Crawl-Geschwindigkeit, Schritt 0).
  if (!db) {
    cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
    return null;
  }
  const ids: string[] = [];
  for (let von = 0; ; von += 1000) {
    const { data, error } = await db.from("event_sensibel").select("event_id").range(von, von + 999);
    if (error) {
      console.warn(`Sensibel-Menge für Seiten nicht lesbar (${error.code ?? "fehler"})`);
      return kurz();
    }
    for (const z of data ?? []) ids.push(String(z.event_id));
    if (!data || data.length < 1000) break;
  }
  cacheLife({ stale: 300, revalidate: 600, expire: 3600 });
  return ids;
}
