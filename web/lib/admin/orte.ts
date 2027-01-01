// Admin-Bereich – Orte (Plan Admin-Dashboard 4.7, Stufe 3a): Filter, Stammdaten-Eingaben, Texte, Seitenpfad.
// Reine Funktionen, getestet in web/tests/admin-orte.test.ts. Schreiben: Stammdaten per UPDATE (Policy
// orte_admin_aendern), alles mit Weiterleitung oder extras über die Funktionen in database/admin_orte_2026-11-23.sql.
import { LAEDT_NICHT_MEHR, markierungGilt, sichtbarBisCa, type MarkierungArt } from "@/lib/foto-markierung";
import { guideZiel, type OrtKopf } from "../pfad-pruefung";
import { BEZIRKE } from "../stadtteile";
import type { OrtTyp } from "../typen";

export const ORT_TYPEN: { wert: OrtTyp; text: string }[] = [
  { wert: "spielstaette", text: "Spielstätte" },
  { wert: "club", text: "Club" },
  { wert: "kneipe", text: "Kneipe/Bar" },
  { wert: "restaurant", text: "Restaurant" },
  { wert: "cafe", text: "Café" },
  { wert: "imbiss", text: "Imbiss" },
  { wert: "baeckerei", text: "Bäckerei (nicht auf der Website)" },
  { wert: "spielplatz", text: "Spielplatz" },
  { wert: "weihnachtsmarkt", text: "Weihnachtsmarkt" },
  { wert: "ausflug", text: "Ausflug" },
  { wert: "wochenendtipp", text: "Wochenendtipp" },
];

export function istOrtTyp(w: unknown): w is OrtTyp {
  return typeof w === "string" && ORT_TYPEN.some((t) => t.wert === w);
}

export const ORT_FILTER = ["inaktiv", "ohne_text", "ohne_bild", "ohne_geo", "ohne_adresse", "text_entwurf", "foto_neu", "instagram_pruefen", "ohne_instagram"] as const;
export type OrtFilter = (typeof ORT_FILTER)[number];

/** Alle Stadtteile der Bezirke (Vorschlagsliste im Formular; Neuss/Ratingen u. a. bleiben als freier Text möglich) */
export const STADTTEILE = BEZIRKE.flatMap((b) => b.stadtteile).sort((a, b) => a.localeCompare(b, "de"));

/** Spalten, die das Stammdaten-Formular ändern darf (UPDATE mit dem Admin-Token) */
export const STAMMDATEN_FELDER = [
  "name",
  "untertitel",
  "beschreibung",
  "highlight",
  "adresse",
  "stadtteil",
  "latitude",
  "longitude",
  "webseite",
  "telefon",
  "instagram",
  "oeffnungszeiten",
  "preis_niveau",
  "sortierung",
  "aktiv",
  // Ortsgröße für die Highlights im Ausblick (Plan docs/plan-ausblick-highlights-2026-12-18.md, E10, Schritt 7)
  "kapazitaet",
  "kapazitaet_klasse",
  "kapazitaet_quelle",
  "kapazitaet_quelle_url",
] as const;

/** Spalten aus database/ausblick_highlights_2026-12-18.sql – fehlen sie noch, lädt der Admin ohne sie */
export const KAPAZITAET_FELDER = ["kapazitaet", "kapazitaet_klasse", "kapazitaet_quelle", "kapazitaet_quelle_url"] as const;
export const OHNE_KAPAZITAET = STAMMDATEN_FELDER.filter((f) => !(KAPAZITAET_FELDER as readonly string[]).includes(f));

const LAENGEN: Record<string, number> = {
  name: 120,
  untertitel: 200,
  beschreibung: 4000,
  highlight: 300,
  adresse: 200,
  stadtteil: 60,
  webseite: 300,
  telefon: 40,
  instagram: 100,
  oeffnungszeiten: 1500,
};

// Grober Rahmen um Düsseldorf mit Neuss und Ratingen (E3 des Orte-Plans) – fängt vertauschte Koordinaten ab
const BREITE: [number, number] = [51.05, 51.45];
const LAENGE: [number, number] = [6.55, 7.05];

export type Eingabe = { ok: true; felder: Record<string, unknown> } | { ok: false; fehler: string };

/**
 * Spalten, die ein Import bei jedem Lauf aus seiner CSV neu schreibt – im Dashboard geändert, wären sie beim nächsten
 * Lauf wieder weg (Stufe 3b, Q6). Weihnachtsmärkte: scraper/weihnachtsmaerkte/import_maerkte.py (maerkte.csv);
 * Spielplätze: scraper/spielplaetze/stadt_import.py und abenteuer_import.py (Stadtdaten, korrekturen.csv, abenteuer.csv).
 */
export const CSV_FELDER: Record<string, { felder: string[]; quelle: string }> = {
  weihnachtsmarkt: {
    felder: ["name", "stadtteil", "adresse", "latitude", "longitude", "webseite", "beschreibung"],
    quelle: "data/weihnachtsmaerkte/maerkte.csv",
  },
  spielplatz: {
    felder: ["name", "stadtteil", "adresse", "latitude", "longitude", "oeffnungszeiten"],
    quelle: "data/spielplaetze/korrekturen.csv bzw. abenteuer.csv",
  },
};

/**
 * Prüft die Stammdaten aus dem Formular. Leere Texte werden NULL. `aktiv` nur true (Abschalten läuft über
 * „Schließen“ mit Weiterleitung). Bei Spielstätten ist die Beschreibung gesperrt: Sie ändert sich nur über die
 * Text-Freigabe (mit Quellen).
 */
export function stammdatenPruefen(eingabe: Record<string, unknown>, typ: string): Eingabe {
  const felder: Record<string, unknown> = {};
  for (const [k, w] of Object.entries(eingabe)) {
    if (!(STAMMDATEN_FELDER as readonly string[]).includes(k)) return { ok: false, fehler: `Feld „${k}“ ist hier nicht bearbeitbar.` };
    const csv = CSV_FELDER[typ];
    if (csv?.felder.includes(k)) return { ok: false, fehler: `„${k}“ kommt aus ${csv.quelle} – der Import würde die Änderung überschreiben.` };
    if (k === "aktiv") {
      if (w !== true) return { ok: false, fehler: "Abschalten bitte über „Schließen“ (mit Weiterleitung)." };
      // Spielplätze und Weihnachtsmärkte brauchen beim Freischalten freigeschaltet_am, sonst endet die Guide-URL nach
      // einem späteren Schließen als 404 (Cursor-Prüfung 3a, Befund 2). Das pflegt erst die Guide-Pflege (3b).
      if (typ === "spielplatz" || typ === "weihnachtsmarkt") return { ok: false, fehler: "Spielplätze und Weihnachtsmärkte werden mit der Guide-Pflege freigeschaltet (Stufe 3b)." };
      felder.aktiv = true;
    } else if (k === "latitude" || k === "longitude") {
      if (w === null || w === "") {
        felder[k] = null;
        continue;
      }
      const z = typeof w === "number" ? w : Number(String(w).replace(",", "."));
      const [min, max] = k === "latitude" ? BREITE : LAENGE;
      if (!Number.isFinite(z) || z < min || z > max) return { ok: false, fehler: `${k === "latitude" ? "Breite" : "Länge"} muss zwischen ${min} und ${max} liegen.` };
      felder[k] = Math.round(z * 1e6) / 1e6;
    } else if (k === "sortierung") {
      const z = Number(w);
      if (!Number.isInteger(z) || z < -1000 || z > 1000) return { ok: false, fehler: "Sortierung: ganze Zahl von -1000 bis 1000." };
      felder[k] = z;
    } else if (k === "kapazitaet") {
      // Eigene Zweige statt des allgemeinen Text-Zweigs (Cursor 30); leer = unbekannt
      const roh = typeof w === "string" ? w.trim().replace(/[.\s]/g, "") : w;
      if (roh === null || roh === "" || roh === undefined) {
        felder[k] = null;
        continue;
      }
      const z = Number(roh);
      if (!Number.isInteger(z) || z < 1 || z > 200000) return { ok: false, fehler: "Kapazität: ganze Zahl über 0 (Personen) oder leer." };
      felder[k] = z;
    } else if (k === "kapazitaet_klasse") {
      const s = typeof w === "string" ? w.trim().toUpperCase() : "";
      // Kinos und Museen bleiben ohne Klasse (E10)
      if (s && !["S", "M", "L", "XL"].includes(s)) return { ok: false, fehler: "Größenklasse: S, M, L, XL oder leer." };
      felder[k] = s || null;
    } else if (k === "kapazitaet_quelle") {
      const s = typeof w === "string" ? w.trim().toLowerCase().replace("geschaetzt", "geschätzt") : "";
      if (s && s !== "belegt" && s !== "geschätzt") return { ok: false, fehler: "Quelle der Kapazität: belegt, geschätzt oder leer." };
      felder[k] = s || null;
    } else if (k === "kapazitaet_quelle_url") {
      const s = typeof w === "string" ? w.trim() : "";
      if (s && (s.length > 500 || !/^https:\/\/[^\s]+$/.test(s))) return { ok: false, fehler: "Beleg der Kapazität: https-Adresse oder leer." };
      felder[k] = s || null;
    } else if (k === "preis_niveau") {
      const s = typeof w === "string" ? w.trim() : "";
      if (s && !["€", "€€", "€€€"].includes(s)) return { ok: false, fehler: "Preisniveau: €, €€ oder €€€." };
      felder[k] = s || null;
    } else {
      if (k === "beschreibung" && typ === "spielstaette") return { ok: false, fehler: "Den Text einer Spielstätte bitte über „Text“ ändern und freigeben." };
      const s = typeof w === "string" ? w.trim() : "";
      if (k === "name" && !s) return { ok: false, fehler: "Name darf nicht leer sein." };
      if (s.length > LAENGEN[k]) return { ok: false, fehler: `${k}: höchstens ${LAENGEN[k]} Zeichen.` };
      if (k === "webseite" && s && !/^https?:\/\/[^\s]+$/.test(s)) return { ok: false, fehler: "Website muss mit http(s):// beginnen." };
      if (k === "instagram" && s) {
        // Gleiche Regel wie admin_ort_instagram (database/orte_instagram_2026-12-17.sql): nur ein Handle wird gespeichert
        const h = instagramHandle(s);
        if (!h) return { ok: false, fehler: "Instagram: Handle (z. B. zakk_duesseldorf) oder Profil-Link – nur Buchstaben, Ziffern, Punkt und Unterstrich." };
        felder[k] = h;
        continue;
      }
      felder[k] = s || null;
    }
  }
  if (("latitude" in felder) !== ("longitude" in felder)) return { ok: false, fehler: "Breite und Länge nur zusammen ändern." };
  if ((felder.latitude === null) !== (felder.longitude === null)) return { ok: false, fehler: "Breite und Länge beide setzen oder beide leeren." };
  return { ok: true, felder };
}

/** Nur die Felder, die sich wirklich ändern (für Update und Protokoll) */
export function aenderungen(bisher: Record<string, unknown>, felder: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(felder).filter(([k, w]) => (bisher[k] ?? null) !== (w ?? null)));
}

/** Eingaben für Text-Entwurf und -Freigabe (gleiche Grenzen wie admin_ort_text_speichern) */
export function textPruefen(text: unknown, quellen: unknown, freigeben: boolean): { ok: true; text: string; quellen: string[] } | { ok: false; fehler: string } {
  const t = typeof text === "string" ? text.trim() : "";
  if (t.length < 200 || t.length > 4000) return { ok: false, fehler: `Text: 200 bis 4000 Zeichen (jetzt ${t.length}).` };
  const liste = (Array.isArray(quellen) ? quellen : typeof quellen === "string" ? quellen.split(/\r?\n/) : [])
    .map((q) => String(q).trim())
    .filter(Boolean);
  const falsch = liste.find((q) => !/^https:\/\/\S+$/.test(q));
  if (falsch) return { ok: false, fehler: `Quelle muss mit https:// beginnen: ${falsch}` };
  if (freigeben && !liste.length) return { ok: false, fehler: "Zur Freigabe mindestens eine Quelle angeben." };
  return { ok: true, text: t, quellen: liste };
}

/** Kopf-Felder für guideZiel aus einer Admin-Zeile (extras-Teile wie in pfad-pruefung.ts) */
export function ortKopf(z: { typ: string; aktiv: boolean | null; qualitaets_score: number | null; stadtteil?: string | null; extras_kopf?: Record<string, unknown> | null }): OrtKopf {
  const x = z.extras_kopf ?? {};
  return {
    typ: z.typ,
    aktiv: !!z.aktiv,
    qualitaets_score: z.qualitaets_score,
    club: x.club ?? null,
    club_score: x.club_score ?? null,
    club_freigegeben: x.club_freigegeben ?? null,
    auch_club: x.auch_club ?? null,
    kein_club: x.kein_club ?? null,
    stadtteil: z.stadtteil ?? null,
  };
}

/** Öffentliche Seite eines Ortes oder null (nicht sichtbar) – dieselben Regeln wie der Proxy */
export function oeffentlicherPfad(slug: string, kopf: OrtKopf): string | null {
  if (kopf.typ === "spielstaette") return kopf.aktiv ? `/orte/${encodeURIComponent(slug)}` : null;
  return guideZiel(kopf, slug);
}

// ── Liste: Wert und Text je Ortsart wie auf der Website (02.12.2026) ─────────────────────────────
// Die Liste zeigte pauschal qualitaets_score (ganzzahlig, intern) und „kein Text“ nach `beschreibung`. Die Website
// nimmt aber je Art andere Felder: die dies.das-Wertung (extras.ddd_wertung, z. B. 7,5; lib/guide-filter.ts), bei
// Clubs den Club-Score (extras.club_score.gesamt, lib/clubs.ts), bei Spielplätzen Score und Text aus
// extras.spielplatz (lib/spielplaetze.ts).

export type OrtWertQuelle = "wertung" | "club" | "spielplatz" | "score";

const zahl = (w: unknown): number | null => (typeof w === "number" && Number.isFinite(w) ? w : typeof w === "string" && w.trim() !== "" && Number.isFinite(Number(w)) ? Number(w) : null);

/** Komma, eine Nachkommastelle; ganze Zahlen beim internen Score ohne Nachkommastelle */
export function wertText(w: number, quelle: OrtWertQuelle): string {
  return quelle === "score" && Number.isInteger(w) ? String(w) : w.toFixed(1).replace(".", ",");
}

/** Wert, den die Website für diesen Ort nutzt (Reihenfolge: Wertung, Club-Score, Spielplatz-Score, interner Score). */
export function ortWert(z: { typ: string; qualitaets_score?: unknown; ddd_wertung?: unknown; club_gesamt?: unknown; sp_score?: unknown }): {
  wert: number | null;
  quelle: OrtWertQuelle;
  text: string;
} {
  const kandidaten: [number | null, OrtWertQuelle][] = [
    [zahl(z.ddd_wertung), "wertung"],
    [z.typ === "club" ? zahl(z.club_gesamt) : null, "club"],
    [z.typ === "spielplatz" ? zahl(z.sp_score) : null, "spielplatz"],
    [zahl(z.qualitaets_score), "score"],
  ];
  for (const [w, quelle] of kandidaten) if (w !== null) return { wert: w, quelle, text: wertText(w, quelle) };
  return { wert: null, quelle: "score", text: "–" };
}

/** Hat der Ort einen Text, den die Website zeigt? Spielplätze: extras.spielplatz.beschreibung, sonst `beschreibung`. */
export function ortHatText(typ: string, beschreibung: unknown, spielplatzText: unknown): boolean {
  const t = typ === "spielplatz" ? spielplatzText : beschreibung;
  return typeof t === "string" && t.trim().length > 0;
}

/** PostgREST-Filter „ohne Text“ mit derselben Regel wie ortHatText (live geprüft 02.12.2026) */
export const OHNE_TEXT_FILTER =
  "and(typ.neq.spielplatz,or(beschreibung.is.null,beschreibung.eq.)),and(typ.eq.spielplatz,or(extras->spielplatz->>beschreibung.is.null,extras->spielplatz->>beschreibung.eq.))";


/**
 * Markierungen des Foto-Erneuerungs-Jobs (scraper/orte/google_fotos_erneuern.py, extras.foto_neu_waehlen): Er setzt sie,
 * wenn er ein gewähltes Google-Foto in Googles heutiger Liste nicht sicher wiederfindet – das Bild bleibt dann, bis sein
 * Name abläuft. Eine Markierung gilt nur, solange das markierte Foto noch das gespeicherte ist (Feld `name`); nach einer
 * Neuwahl ist sie erledigt, und der nächste Lauf entfernt sie. Art des Grunds nach der festen Tabelle
 * (lib/foto-markierung.ts, Plan Fingerabdruck Abschnitt 3): bei „lädt nicht mehr“ ist das Bild auf der Website weg (S5).
 */
export type FotoRolle = "titel" | "zweit" | `weitere:${number}`;
export interface FotoMarkierung {
  rolle: FotoRolle;
  datum: string | null;
  grund: string;
  art: MarkierungArt;
  /** „noch sichtbar bis ca.“ (Schätzung), null bei „lädt nicht mehr“ oder ohne Datum */
  sichtbar_bis: string | null;
}

/** Anzeigetext einer Rolle: Titelbild, Essens-/Getränkebild, Zusatzbild n (Spielplätze, extras.bilder_weitere[n-1]). */
export function fotoRolleText(rolle: FotoRolle): string {
  if (rolle === "titel") return "Titelbild";
  if (rolle === "zweit") return "Essens-/Getränkebild";
  return `Zusatzbild ${Number(rolle.split(":")[1]) + 1}`;
}

/** Foto-Namen der Zusatzbilder (extras.bilder_weitere) je Index; null, wo kein Google-Foto steht. */
export function weitereNamen(bilderWeitere: unknown): (string | null)[] {
  if (!Array.isArray(bilderWeitere)) return [];
  return bilderWeitere.map((b) => {
    const e = b && typeof b === "object" ? (b as { art?: unknown; google_foto?: { name?: unknown } | null }) : null;
    return e?.art === "google" && typeof e.google_foto?.name === "string" ? e.google_foto.name : null;
  });
}

export function fotoMarkierungen(z: {
  markierung: unknown;
  titel_name: unknown;
  zweit_name: unknown;
  bild_url: unknown;
  /** Namen aus weitereNamen(extras.bilder_weitere) – Markierungen weitere:n des täglichen Jobs (Plan S4, N8) */
  weitere_namen?: (string | null)[];
}): { offen: FotoMarkierung[]; erledigt: number } {
  const m = z.markierung && typeof z.markierung === "object" && !Array.isArray(z.markierung) ? (z.markierung as Record<string, unknown>) : {};
  // Titel: ein eigenes Bild (bild_url ohne „key=“) geht auf der Website vor – dann zählt das Google-Foto nicht
  const eigenesTitelbild = typeof z.bild_url === "string" && z.bild_url !== "" && !z.bild_url.includes("key=");
  const aktuell: Record<string, string | null> = {
    titel: !eigenesTitelbild && typeof z.titel_name === "string" ? z.titel_name : null,
    zweit: typeof z.zweit_name === "string" ? z.zweit_name : null,
  };
  (z.weitere_namen ?? []).forEach((name, i) => (aktuell[`weitere:${i}`] = name));
  const weitere = Object.keys(m)
    .filter((r): r is `weitere:${number}` => /^weitere:\d{1,2}$/.test(r))
    .sort((a, b) => Number(a.split(":")[1]) - Number(b.split(":")[1]));
  const offen: FotoMarkierung[] = [];
  let erledigt = 0;
  for (const rolle of ["titel", "zweit", ...weitere] as FotoRolle[]) {
    const e = m[rolle];
    if (!e || typeof e !== "object") continue;
    const g = markierungGilt(m, rolle, aktuell[rolle] ?? null);
    if (!g) {
      erledigt++;
      continue;
    }
    offen.push({ rolle, datum: g.datum, grund: g.grund, art: g.art, sichtbar_bis: sichtbarBisCa(g.art, g.datum) });
  }
  return { offen, erledigt };
}

/**
 * Cockpit-Kachel „Foto neu wählen“ (Plan Fingerabdruck S5, Cursor S5-2): Orte mit geltender Markierung, davon wie viele
 * Bilder schon ausgeblendet sind („lädt nicht mehr“), und das früheste „sichtbar bis ca.“ der übrigen.
 */
export function fotoCockpit(zeilen: Parameters<typeof fotoMarkierungen>[0][]): { orte: number; ausgeblendet: number; sichtbar_bis: string | null } {
  let orte = 0;
  let ausgeblendet = 0;
  let sichtbarBis: string | null = null;
  for (const z of zeilen) {
    const offen = fotoMarkierungen(z).offen;
    if (!offen.length) continue;
    orte++;
    for (const m of offen) {
      if (m.art === LAEDT_NICHT_MEHR) ausgeblendet++;
      else if (m.sichtbar_bis && (!sichtbarBis || m.sichtbar_bis < sichtbarBis)) sichtbarBis = m.sichtbar_bis;
    }
  }
  return { orte, ausgeblendet, sichtbar_bis: sichtbarBis };
}

/** Hinweis der Kachel „Foto neu wählen“: ausgeblendete Bilder und frühestes Ende der Übergangsfrist. */
export function fotoCockpitHinweis(f: { ausgeblendet: number; sichtbar_bis: string | null }): string {
  const teile = [
    f.ausgeblendet ? `${f.ausgeblendet} ${f.ausgeblendet === 1 ? "Bild" : "Bilder"} ausgeblendet (lädt nicht mehr)` : "",
    f.sichtbar_bis ? `übrige sichtbar bis ca. ${f.sichtbar_bis.split("-").reverse().join(".")}` : "",
  ].filter(Boolean);
  return teile.length ? teile.join(" · ") : "Foto-Job fand das gewählte Bild nicht sicher wieder";
}

// ── Instagram-Handles (Plan docs/plan-orte-instagram-2026-12-16.md, 4.4) ─────────────────────────────────────────────
// Kandidaten schreibt der Lauf scraper/orte/instagram_handles.py nach extras.instagram_kandidaten; im Admin werden sie
// übernommen oder verworfen (admin_ort_instagram in database/orte_instagram_2026-12-17.sql).

/** Pfade von instagram.com, die kein Konto sind, und das eigene Konto – gleiche Liste in SQL und Python (Tests). */
export const INSTAGRAM_RESERVIERT = [
  "p", "reel", "reels", "explore", "stories", "tv", "accounts", "direct", "about", "legal",
  "developer", "web", "share", "s", "_n", "_u", "oauth", "challenge", "emails", "privacy", "terms",
  "press", "api", "static", "embed", "instagram", "dies.das.duesseldorf",
];

/**
 * Handle oder Profil-Link → Handle (klein, ohne @), sonst null. Wie instagram_handle_normal in SQL: Profil-Link auch mit
 * m./www./_u/ und Query; Beiträge (/p/…), Weiterleitungen (l.instagram.com) und fremde Links werden abgelehnt.
 */
export function instagramHandle(roh: unknown): string | null {
  let h = typeof roh === "string" ? roh.trim() : "";
  if (!h) return null;
  const m = /^(?:https?:)?(?:\/\/)?(?:www\.|m\.)?instagram\.com\/(?:_u\/)?([^/?#]+)/i.exec(h);
  if (m) h = m[1];
  else if (/instagram\.com/i.test(h) || /[/:?#\s]/.test(h)) return null;
  h = h.replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(h) || INSTAGRAM_RESERVIERT.includes(h)) return null;
  return h;
}

export type InstagramBewertung = "sicher" | "wahrscheinlich" | "prüfen";
export interface InstagramKandidat {
  handle: string;
  bewertung: InstagramBewertung;
  grund: string | null;
  quelle: string | null;
  name: string | null;
  website: string | null;
  follower: number | null;
  name_passt: boolean;
  gruppe_orte: number | null;
  gruppe_empfehlung: string | null;
  datum: string | null;
}

const BEWERTUNGEN: InstagramBewertung[] = ["sicher", "wahrscheinlich", "prüfen"];
// Wie ort_instagram_kandidaten_setzen in SQL (Cursor-Prüfung Schritte 2+3, Befund 3)
const GRUPPEN_EMPFEHLUNGEN = ["eigene Konten", "übergeordnetes Konto"];
const kurzText = (w: unknown, max: number): string | null => (typeof w === "string" && w.trim() ? w.trim().slice(0, max) : null);

/** Bei Instagram eingetragene Website: nur http(s) oder eine Adresse ohne Schema (Cursor-Prüfung Schritte 2+3, Befund 1) */
function instagramWebsite(w: unknown): string | null {
  const s = kurzText(w, 300);
  return s && /^(?:https?:\/\/)?[a-z0-9.-]+\.[a-z]{2,}(?:[/?#]\S*)?$/i.test(s) ? s : null;
}

/** extras.instagram_kandidaten sicher lesen (nur gültige Handles, Felder geprüft, höchstens 5) */
export function instagramKandidaten(roh: unknown): InstagramKandidat[] {
  if (!Array.isArray(roh)) return [];
  const aus: InstagramKandidat[] = [];
  for (const k of roh) {
    if (!k || typeof k !== "object" || Array.isArray(k)) continue;
    const x = k as Record<string, unknown>;
    const handle = instagramHandle(x.handle);
    if (!handle || aus.some((a) => a.handle === handle)) continue;
    const quelle = kurzText(x.quelle, 300);
    aus.push({
      handle,
      bewertung: BEWERTUNGEN.includes(x.bewertung as InstagramBewertung) ? (x.bewertung as InstagramBewertung) : "prüfen",
      grund: kurzText(x.grund, 200),
      quelle: quelle && /^https?:\/\/\S+$/.test(quelle) ? quelle : null,
      name: kurzText(x.name, 120),
      website: instagramWebsite(x.website),
      follower: typeof x.follower === "number" && Number.isFinite(x.follower) && x.follower >= 0 ? Math.round(x.follower) : null,
      name_passt: x.name_passt !== false,
      gruppe_orte: typeof x.gruppe_orte === "number" && Number.isInteger(x.gruppe_orte) && x.gruppe_orte > 1 ? x.gruppe_orte : null,
      gruppe_empfehlung: GRUPPEN_EMPFEHLUNGEN.includes(x.gruppe_empfehlung as string) ? (x.gruppe_empfehlung as string) : null,
      datum: typeof x.datum === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x.datum) ? x.datum : null,
    });
    if (aus.length === 5) break;
  }
  return aus;
}

/** Offene Instagram-Prüfung: Kandidaten da und noch kein Handle gesetzt (Filter „Instagram prüfen“, Cockpit) */
export function instagramOffen(instagram: unknown, kandidaten: unknown): number {
  return typeof instagram === "string" && instagram.trim() ? 0 : instagramKandidaten(kandidaten).length;
}
