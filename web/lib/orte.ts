// Datenzugriff für Orte (Restaurants, Cafés etc.)
// Analog zu daten.ts – cached per "use cache" und cacheLife.
import { extrasIntern } from "@/lib/foto-intern";
import { fotoLaedtNichtMehr } from "@/lib/foto-markierung";
import { FOTO_MARKIERUNG_AUSBLENDEN } from "@/lib/schalter";
import { cacheLife, cacheTag } from "next/cache";
import { leseClient } from "./supabase-server";
import { lokalesBild } from "./bilder";
import type { DddOrt, OrtTyp } from "./typen";
import { slugTag } from "./seiten-speicher";

export { lokalesBild };

const SPALTEN = [
  "id", "name", "slug", "typ", "untertitel", "beschreibung", "highlight",
  "adresse", "stadtteil", "latitude", "longitude",
  "bild_url", "bild_attribution", "tags", "preis_niveau",
  "oeffnungszeiten", "webseite", "telefon", "instagram",
  "google_place_id", "google_rating", "google_bewertungen_anzahl",
  "qualitaets_score", "sortierung",
  "erstellt_am", "aktualisiert_am",
  // Sitemap-lastmod (Plan Sitemap-Indexierung E8): live seit 12.12.2026. Kein Spalten-Fallback – die Spalte wird nie
  // gelöscht, solange die Website sie liest (Rückweg nur DROP TRIGGER)
  "inhalt_geaendert_am",
].join(", ");

// Aus `extras` nur die Felder laden, die die Website braucht – dort liegen auch Google-Bewertungstexte
// (Material für KI-Beschreibungen), die sonst mehrere MB pro Abfrage ausmachen würden.
export const EXTRAS_FELDER = [
  "google_foto", "google_primaertyp", "google_maps_url", "vorab_score",
  "kueche", "highlight_gericht", "reservierung_url", "terrasse",
  // Kneipen & Bars (lib/kneipen.ts) und Hub-Überschneidungen (Brauhäuser in beiden Guides)
  "unterart", "spezialitaeten", "vibes", "happy_hour", "raucher", "auch_restaurant", "auch_kneipe",
  // Redaktionelles Merkmal Biergarten (30.11.2026, Bild-Auswahlseite) – als Tag „Biergarten“ bzw. Atmosphäre im Kneipen-Hub
  "biergarten",
  // Rein vegan / rein vegetarisch (30.11.2026, nur von Hand auf der Auswahlseite): Tag, Küche „Vegan & Vegetarisch“
  "fleischlos",
  // strukturierte Öffnungszeiten für schema.org (JSON-LD)
  "oeffnungszeiten_perioden",
  // Preis pro Person (scraper/orte/preisspanne.py)
  "preis_pp", "google_preisspanne",
  // Clubs (lib/clubs.ts, scraper/orte/clubs_profil.py) – auch für Orte anderer Hubs mit auch_club
  "club", "club_score", "auch_club", "club_unterart", "club_beschreibung", "club_highlight", "club_freigegeben",
  // umgetypte Orte (früher Restaurant/Kneipe) → alte URL leitet auf die Club-Seite um
  "vorher_typ",
  // Bildausschnitt („unten“/„oben“) und Bildversion (neue URL nach einem Bildtausch → kein alter Browser-Cache)
  "bild_fokus", "foto_version",
  // Link zum Bildnachweis eines eigenen Bildes (z. B. Seite des Veranstalters), siehe ortBildAutorUrl
  "bild_link",
  // Spielplätze (lib/spielplaetze.ts): Profil, Prüf-Codes, Score – bei allen anderen Orten leer
  "spielplatz",
  // Weihnachtsmärkte (lib/weihnachtsmaerkte.ts): Saisons, Merkmale, Rollen, Score (ohne Google-Rohwerte)
  "weihnachtsmarkt",
  // Kindercafé-Merkmal und dies.das-Wertung (Bild-Auswahlseite, 27.11.2026; lib/guide-filter.ts)
  "kindercafe", "ddd_wertung",
  // Zweites Bild (Essen & Getränke) aus der Bild-Auswahlseite – Kreis auf der Detailseite (27.11.2026)
  "bild_zweit",
  // Dauerhaft geschlossen (Datum): Club-Seite mit Hinweis, aus Listen und Sitemap raus (lib/clubs.ts istGeschlossen)
  "dauerhaft_geschlossen",
  // Markierung des Foto-Jobs (Plan Fingerabdruck S5): bei „lädt nicht mehr“ kein Google-Bild (ortBildUrl, /ort-foto)
  "foto_neu_waehlen",
];
export const SPALTEN_MIT_EXTRAS = `${SPALTEN}, ${EXTRAS_FELDER.map((k) => `x_${k}:extras->${k}`).join(", ")}`;

/** Cache-Markierung aller Orte-Lader (revalidateTag nach Änderungen im Admin-Bereich) */
export const ORTE_CACHE_TAG = "orte";

export type Zeile = Record<string, unknown>;

/**
 * Nur Orte ab diesem Qualitäts-Score (1–10) erscheinen auf der Website.
 * In der Datenbank liegen bewusst auch schwächere Kandidaten (für Kuration und spätere Auswertungen).
 */
export const MIN_QUALITAETS_SCORE = 7;
const SEITENGROESSE = 1000;

/** Gemeinsamer Lese-Client (einer pro Prozess, siehe lib/supabase-server.ts). */
function supabaseClient() {
  return leseClient();
}

function text(wert: unknown): string | null {
  if (typeof wert !== "string") return null;
  const t = wert.trim();
  return t.length ? t : null;
}

/** Redaktionelle Merkmale als Tags vorn (stehen so auf den Karten unter den ersten drei), Google-Tag „Vegetarisch“
 *  heißt „Vegetarische Optionen“ – es bedeutet nur „hat vegetarische Gerichte“, nicht „rein vegetarisch“ (30.11.2026). */
export function tagsAufbereiten(tags: string[], extras: Record<string, unknown>): string[] {
  const eigene = [
    ...(extras.fleischlos === "vegan" ? ["Rein vegan"] : extras.fleischlos === "vegetarisch" ? ["Rein vegetarisch"] : []),
    ...(extras.biergarten === true ? ["Biergarten"] : []),
  ];
  const google = tags.map((t) => (t === "Vegetarisch" ? "Vegetarische Optionen" : t)).filter((t) => !eigene.includes(t));
  return [...eigene, ...google];
}

export function normalisieren(z: Zeile): DddOrt {
  // Abdruck und name_datum der Google-Fotos bleiben intern (lib/foto-intern.ts, Plan Fingerabdruck N9)
  const extras: Record<string, unknown> = extrasIntern(Object.fromEntries(
    EXTRAS_FELDER.map((k) => [k, z[`x_${k}`]]).filter(([, v]) => v !== null && v !== undefined),
  ));
  const tags = Array.isArray(z.tags) ? z.tags.filter((t): t is string => typeof t === "string") : [];
  return {
    id: String(z.id),
    name: text(z.name) ?? "Ohne Name",
    slug: text(z.slug) ?? "",
    typ: (text(z.typ) ?? "restaurant") as OrtTyp,
    untertitel: text(z.untertitel),
    beschreibung: text(z.beschreibung),
    highlight: text(z.highlight),
    adresse: text(z.adresse),
    stadtteil: text(z.stadtteil),
    latitude: typeof z.latitude === "number" ? z.latitude : null,
    longitude: typeof z.longitude === "number" ? z.longitude : null,
    bild_url: text(z.bild_url),
    bild_attribution: text(z.bild_attribution),
    tags: tagsAufbereiten(tags, extras),
    preis_niveau: text(z.preis_niveau) as DddOrt["preis_niveau"],
    oeffnungszeiten: text(z.oeffnungszeiten),
    webseite: text(z.webseite),
    telefon: text(z.telefon),
    instagram: text(z.instagram),
    google_place_id: text(z.google_place_id),
    google_rating: typeof z.google_rating === "number" ? z.google_rating : null,
    google_bewertungen_anzahl: typeof z.google_bewertungen_anzahl === "number" ? z.google_bewertungen_anzahl : null,
    qualitaets_score: typeof z.qualitaets_score === "number" ? z.qualitaets_score : null,
    extras,
    sortierung: typeof z.sortierung === "number" ? z.sortierung : 0,
    erstellt_am: text(z.erstellt_am),
    aktualisiert_am: text(z.aktualisiert_am),
    inhalt_geaendert_am: text(z.inhalt_geaendert_am),
  };
}

/** Google-Foto-Infos aus extras (nur Name, Kennung und Urheber, nie eine URL mit API-Key). */
interface GoogleFoto {
  name?: string;
  kennung?: string | null;
  autor?: string | null;
  autor_url?: string | null;
}

const KENNUNG = /^[A-Za-z0-9_-]{8,200}$/;

/**
 * Link auf genau dieses Foto bei Google Maps (Places-Policy, Plan S5d): aus der festen Kennung gebaut, wie Google sie
 * im googleMapsUri liefert (scraper/orte/foto_kennung.py). Getestet 01.01.2027: Der Link nur mit Kennung öffnet das Foto
 * samt Ortsname; mit angehängter Place-ID zeigt Google „kein Nutzerfoto“. Ohne Kennung: null.
 */
export function googleFotoLink(kennung: unknown): string | null {
  return typeof kennung === "string" && KENNUNG.test(kennung)
    ? `https://www.google.com/maps/place//data=!3m4!1e2!3m2!1s${kennung}!2e10`
    : null;
}

/** Titelbild ist ein Google-Foto mit Markierung „lädt nicht mehr“ und der Schalter ist an (S5). */
function titelGoogleWeg(o: DddOrt): boolean {
  return FOTO_MARKIERUNG_AUSBLENDEN && fotoLaedtNichtMehr(o.extras?.foto_neu_waehlen, "titel", googleFoto(o)?.name ?? null);
}

function googleFoto(o: DddOrt): GoogleFoto | null {
  const foto = o.extras?.google_foto;
  return foto && typeof foto === "object" && typeof (foto as GoogleFoto).name === "string" ? (foto as GoogleFoto) : null;
}


/**
 * Bild-Adresse eines Ortes: eigenes Bild (bild_url) hat Vorrang,
 * sonst das Google-Foto über die eigene Route /ort-foto/[slug] (Key bleibt auf dem Server).
 * Ein Bild aus web/public wird direkt ausgeliefert (kein Umweg über den Proxy).
 */
export function ortBildUrl(o: DddOrt): string | null {
  const version = o.extras.foto_version;
  // Ab Version 1 (Cursor-Prüfung 3b): Die erste Bildwahl im Admin setzt 0 → 1, die Adresse muss sich dabei ändern
  const v = typeof version === "number" && version >= 1 ? `?v=${version}` : "";
  const lokal = lokalesBild(o.bild_url);
  if (lokal) return `${lokal}${v}`;
  // Sonst immer über den eigenen Server – auch ein eigenes bild_url kann auf einem fremden Server liegen
  const eigenesBild = !!o.bild_url && !o.bild_url.includes("key=");
  // Google-Foto, das laut Job nicht mehr lädt: kein Bild (Ersatz wie ohne Bild, S5); „nicht mehr unter den 10“ bleibt
  if (!(eigenesBild || (googleFoto(o) && !titelGoogleWeg(o))) || !o.slug) return null;
  return `/ort-foto/${encodeURIComponent(o.slug)}${v}`;
}

/** Link zum Original bei Google Maps für den Fotonachweis der Detailseiten (S5d) – nur beim angezeigten Google-Foto. */
export function ortGoogleFotoLink(o: DddOrt): string | null {
  if (o.bild_url && !o.bild_url.includes("key=")) return null;
  const foto = googleFoto(o);
  return foto && !titelGoogleWeg(o) ? googleFotoLink(foto.kennung) : null;
}

/**
 * Bildausschnitt eines Ortes für object-position: „unten“ → Unterkante bleibt sichtbar, „oben“ → Oberkante,
 * „35%“ → senkrechte Lage in Prozent (0 % oben, 100 % unten), z. B. für Hochformat-Fotos im Querformat-Rahmen
 * (Auftraggeber 16.11.2026, Spielplatz-Fotos). Andere Werte werden ignoriert.
 */
export function ortBildFokus(o: DddOrt): string | undefined {
  const f = o.extras.bild_fokus;
  if (f === "unten") return "center bottom";
  if (f === "oben") return "center top";
  if (typeof f === "string" && /^(100|[1-9]?\d)%$/.test(f)) return `center ${f}`;
  return undefined;
}

/**
 * Link im Bildnachweis: beim Google-Foto der Urheber (Google verlangt die Nennung beim Foto),
 * beim eigenen Bild der gepflegte Link aus extras.bild_link (z. B. Seite des Veranstalters).
 */
export function ortBildAutorUrl(o: DddOrt): string | null {
  if (o.bild_url && !o.bild_url.includes("key=")) {
    const link = sichereUrl(o.extras.bild_link);
    return link && link.startsWith("https://") ? link : null;
  }
  const url = googleFoto(o)?.autor_url;
  return typeof url === "string" && url.startsWith("https://") ? url : null;
}

/**
 * Slug aus der URL sicher dekodieren. Next.js liefert params meist schon dekodiert; ein kaputtes
 * Prozentzeichen ("%", "%ZZ") darf trotzdem keine 500 auslösen → null (= nicht gefunden).
 */
export function slugDekodieren(roh: string): string | null {
  try {
    return decodeURIComponent(roh);
  } catch {
    return null;
  }
}

// ── Zweites Bild (Essen & Getränke, extras.bild_zweit) ──────────────────────────────────────────────
// Gesetzt von scraper/orte/restaurant_bilder_auswahl.py (bild_daten/ort_speichern):
//   { art: "eigen", bild_url, nachweis, link }  – Website-Bild; nach --nach-deploy lokal unter /ort-bilder/restaurants/…
//   { art: "google", google_foto: { name, autor, autor_url, … }, nachweis }
interface ZweitBild {
  art?: unknown;
  bild_url?: unknown;
  nachweis?: unknown;
  link?: unknown;
  google_foto?: { name?: unknown; kennung?: unknown; autor_url?: unknown } | null;
}

/** Nur echte Google-Ressourcennamen („places/<id>/photos/<id>“) – wie in der Route /ort-foto. */
export const GOOGLE_FOTO_NAME = /^places\/[A-Za-z0-9_-]+\/photos\/[A-Za-z0-9_-]+$/;

function zweitBild(o: DddOrt): ZweitBild | null {
  const z = o.extras?.bild_zweit;
  return z && typeof z === "object" ? (z as ZweitBild) : null;
}

/**
 * Bildquelle des zweiten Bildes für die Route /ort-foto/[slug]?bild=zweit: eigene Adresse oder Google-Fotoname.
 * Eigene Adressen mit „key=“ und ungültige Google-Namen zählen nicht.
 */
export function zweitBildQuelle(o: DddOrt): { eigenes: string | null; google: string | null; kennung: string | null } {
  const z = zweitBild(o);
  if (typeof z?.bild_url === "string" && z.bild_url && !z.bild_url.includes("key=")) return { eigenes: z.bild_url, google: null, kennung: null };
  const name = z?.google_foto?.name;
  const kennung = z?.google_foto?.kennung;
  return {
    eigenes: null,
    google: typeof name === "string" && GOOGLE_FOTO_NAME.test(name) ? name : null,
    // Kennung für den Bild-Cache (S5b) und den Link zum Original (S5d)
    kennung: typeof kennung === "string" && KENNUNG.test(kennung) ? kennung : null,
  };
}

/** Zweites Bild ist ein Google-Foto mit Markierung „lädt nicht mehr“ und der Schalter ist an (S5). */
export function zweitGoogleWeg(o: DddOrt): boolean {
  const q = zweitBildQuelle(o);
  return FOTO_MARKIERUNG_AUSBLENDEN && !q.eigenes && fotoLaedtNichtMehr(o.extras?.foto_neu_waehlen, "zweit", q.google);
}

/** Titelbild: wie titelGoogleWeg, für die Route /ort-foto. */
export function titelGoogleFotoWeg(o: DddOrt): boolean {
  return !(o.bild_url && !o.bild_url.includes("key=")) && titelGoogleWeg(o);
}

/**
 * Adresse des zweiten Bildes, gebaut wie ortBildUrl: lokale Datei direkt (mit ?v= aus foto_version), alles andere
 * über den eigenen Server (/ort-foto/<slug>?bild=zweit) – fremde Bilder und Google-Fotos nie direkt im Browser.
 */
export function ortZweitBildUrl(o: DddOrt): string | null {
  const z = zweitBild(o);
  if (!z) return null;
  const version = o.extras.foto_version;
  const v = typeof version === "number" && version >= 1 ? `v=${version}` : "";
  const lokal = lokalesBild(typeof z.bild_url === "string" ? z.bild_url : null);
  if (lokal) return v ? `${lokal}?${v}` : lokal;
  const quelle = zweitBildQuelle(o);
  if (!(quelle.eigenes || (quelle.google && !zweitGoogleWeg(o))) || !o.slug) return null;
  return `/ort-foto/${encodeURIComponent(o.slug)}?bild=zweit${v ? `&${v}` : ""}`;
}

/** Bildnachweis des zweiten Bildes: Text und Link (eigen: link, Google: Urheber-Seite), Link nur https. */
export function ortZweitNachweis(o: DddOrt): { text: string; link: string | null; original: string | null } | null {
  const z = zweitBild(o);
  const text = typeof z?.nachweis === "string" ? z.nachweis.trim() : "";
  if (!z || !text) return null;
  const roh = z.art === "google" ? z.google_foto?.autor_url : z.link;
  const link = sichereUrl(roh);
  const q = zweitBildQuelle(o);
  // Link zum Original bei Google Maps (S5d) nur beim Google-Foto
  const original = !q.eigenes && q.google ? googleFotoLink(q.kennung) : null;
  return { text, link: link && link.startsWith("https://") ? link : null, original };
}

/** Nur http(s)-Links aus der Datenbank nach außen geben (keine data:-, javascript:- oder //-Adressen). */
export function sichereUrl(wert: unknown): string | null {
  if (typeof wert !== "string") return null;
  try {
    const url = new URL(wert);
    // Keine Adressen mit Benutzername/Passwort: „https://www.eventim.de@evil.com/“ führt zu evil.com (Cursor-Prüfung)
    if (url.username || url.password) return null;
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const KURZ = { stale: 30, revalidate: 60, expire: 120 }; // nach Fehlern: bald neu versuchen
const NORMAL = { stale: 300, revalidate: 600, expire: 3600 };

/** Liste plus Fehlerkennzeichen (Plan Sitemap-Indexierung E9): Die Sitemap unterscheidet „Fehler“ von „leer“. */
export interface MitStatus<T> {
  liste: T[];
  /** true: Laden fehlgeschlagen oder kein Supabase-Client – Liste leer oder unvollständig */
  fehler: boolean;
}

/** Alle aktiven Orte eines Typs laden (nur Score ≥ MIN_QUALITAETS_SCORE). */
export async function orteLaden(typ: OrtTyp | OrtTyp[]): Promise<DddOrt[]> {
  return (await orteLadenMitStatus(typ)).liste;
}

/** Wie orteLaden, mit Fehlerkennzeichen (Sitemap: 503 statt leerer Liste). */
export async function orteLadenMitStatus(typ: OrtTyp | OrtTyp[]): Promise<MitStatus<DddOrt>> {
  "use cache";
  cacheTag(ORTE_CACHE_TAG); // Admin-Bereich leert ihn nach Änderungen an Orten (Plan Admin-Dashboard 4.7)
  const client = supabaseClient();
  if (!client) {
    cacheLife(KURZ);
    return { liste: [], fehler: true };
  }

  const typen = Array.isArray(typ) ? typ : [typ];
  const orte: DddOrt[] = [];
  let fehler = false;

  try {
    // Seitenweise laden: Supabase liefert pro Abfrage höchstens 1.000 Zeilen
    for (let seite = 0; seite < 10; seite++) {
      const { data, error } = await client
        .from("orte")
        .select(SPALTEN_MIT_EXTRAS)
        .eq("aktiv", true)
        .gte("qualitaets_score", MIN_QUALITAETS_SCORE)
        .in("typ", typen)
        .order("sortierung", { ascending: false })
        .order("qualitaets_score", { ascending: false, nullsFirst: false })
        .order("name", { ascending: true })
        .order("id", { ascending: true })
        .range(seite * SEITENGROESSE, (seite + 1) * SEITENGROESSE - 1);

      if (error) {
        console.error(`Orte konnten nicht geladen werden (Seite ${seite + 1}): ${error.message}`);
        fehler = true;
        break;
      }
      orte.push(...((data ?? []) as unknown as Zeile[]).map(normalisieren));
      if (!data || data.length < SEITENGROESSE) break;
    }
  } catch (err) {
    console.error(`Fehler beim Laden der Orte: ${err instanceof Error ? err.message : err}`);
    fehler = true;
  }
  // Unvollständige Liste nach einem Fehler nur kurz cachen, damit der nächste Aufruf alles holt
  cacheLife(fehler ? KURZ : NORMAL);
  return { liste: orte, fehler };
}

/** Café für „Cafés in der Nähe“ auf Spielplatz-Seiten (Ansicht cafes_naehe, Score ≥ 5, ohne geschlossene). */
export interface NaheCafe {
  id: string;
  name: string;
  stadtteil: string | null;
  latitude: number;
  longitude: number;
  google_rating: number | null;
  google_bewertungen_anzahl: number | null;
  google_maps_url: string | null;
}

/**
 * Cafés ab Score 5 aus der Ansicht `cafes_naehe` (database/cafes_naehe_2026-11-25.sql). `null`, wenn die Ansicht
 * fehlt oder der Abruf scheitert – dann zeigt die Seite wie bisher nur Guide-Cafés.
 */
export async function naheCafesLaden(): Promise<NaheCafe[] | null> {
  "use cache";
  cacheTag(ORTE_CACHE_TAG);
  const client = supabaseClient();
  if (!client) {
    cacheLife(KURZ);
    return null;
  }
  try {
    const { data, error } = await client
      .from("cafes_naehe")
      .select("id, name, stadtteil, latitude, longitude, google_rating, google_bewertungen_anzahl, google_maps_url")
      .limit(2000);
    if (error) {
      console.error(`Cafés in der Nähe konnten nicht geladen werden: ${error.message}`);
      cacheLife(KURZ);
      return null;
    }
    cacheLife(NORMAL);
    return ((data ?? []) as Record<string, unknown>[])
      .filter((z) => typeof z.latitude === "number" && typeof z.longitude === "number" && typeof z.name === "string")
      .map((z) => ({
        id: String(z.id),
        name: z.name as string,
        stadtteil: typeof z.stadtteil === "string" ? z.stadtteil : null,
        latitude: z.latitude as number,
        longitude: z.longitude as number,
        google_rating: typeof z.google_rating === "number" ? z.google_rating : null,
        google_bewertungen_anzahl: typeof z.google_bewertungen_anzahl === "number" ? z.google_bewertungen_anzahl : null,
        google_maps_url: sichereUrl(z.google_maps_url),
      }));
  } catch (err) {
    console.error(`Fehler beim Laden der Cafés in der Nähe: ${err instanceof Error ? err.message : err}`);
    cacheLife(KURZ);
    return null;
  }
}

/** Einzelnen Ort per Slug laden (nur aktiv und Score ≥ MIN_QUALITAETS_SCORE). */
export async function ortLaden(slug: string): Promise<DddOrt | null> {
  "use cache";
  // Einzel-Tag-Regel (Plan Crawl-Geschwindigkeit E5): erste Anweisung, damit eine Admin-Änderung genau diesen Eintrag trifft
  cacheTag(slugTag("ort", slug));
  cacheTag(ORTE_CACHE_TAG); // Admin-Bereich leert ihn nach Änderungen an Orten (Plan Admin-Dashboard 4.7)
  const client = supabaseClient();
  if (!client) {
    cacheLife(KURZ);
    return null;
  }

  try {
    const { data, error } = await client
      .from("orte")
      .select(SPALTEN_MIT_EXTRAS)
      .eq("aktiv", true)
      .gte("qualitaets_score", MIN_QUALITAETS_SCORE)
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      console.error(`Ort '${slug}' konnte nicht geladen werden: ${error.message}`);
      cacheLife(KURZ);
      return null;
    }
    cacheLife(NORMAL);
    return data ? normalisieren(data as unknown as Zeile) : null;
  } catch (err) {
    console.error(`Ort '${slug}' konnte nicht geladen werden: ${err instanceof Error ? err.message : err}`);
    cacheLife(KURZ);
    return null;
  }
}

/**
 * Club-Hub: alle aktiven Orte mit typ = club oder extras.auch_club – OHNE die Score-Schwelle der anderen
 * Hubs. Ob ein Ort im Club-Hub erscheint, entscheidet der Club-Score (lib/clubs.ts, istSichtbarerClub).
 */
export async function clubOrteLaden(): Promise<DddOrt[]> {
  return (await clubOrteLadenMitStatus()).liste;
}

/** Wie clubOrteLaden, mit Fehlerkennzeichen (Sitemap: 503 statt leerer Liste). */
export async function clubOrteLadenMitStatus(): Promise<MitStatus<DddOrt>> {
  "use cache";
  cacheTag(ORTE_CACHE_TAG); // Admin-Bereich leert ihn nach Änderungen an Orten (Plan Admin-Dashboard 4.7)
  const client = supabaseClient();
  if (!client) {
    cacheLife(KURZ);
    return { liste: [], fehler: true };
  }
  try {
    // Seitenweise wie orteLaden – sonst bräche die Liste bei mehr als 1.000 Zeilen still ab
    const orte: DddOrt[] = [];
    for (let seite = 0; seite < 10; seite++) {
      const { data, error } = await client
        .from("orte")
        .select(SPALTEN_MIT_EXTRAS)
        .eq("aktiv", true)
        .or("typ.eq.club,extras->>auch_club.eq.true")
        .order("name", { ascending: true })
        .order("id", { ascending: true })
        .range(seite * SEITENGROESSE, (seite + 1) * SEITENGROESSE - 1);
      if (error) {
        console.error(`Club-Orte konnten nicht geladen werden (Seite ${seite + 1}): ${error.message}`);
        cacheLife(KURZ);
        return { liste: [], fehler: true };
      }
      orte.push(...((data ?? []) as unknown as Zeile[]).map(normalisieren));
      if (!data || data.length < SEITENGROESSE) break;
    }
    cacheLife(NORMAL);
    return { liste: orte, fehler: false };
  } catch (err) {
    console.error(`Fehler beim Laden der Club-Orte: ${err instanceof Error ? err.message : err}`);
    cacheLife(KURZ);
    return { liste: [], fehler: true };
  }
}
