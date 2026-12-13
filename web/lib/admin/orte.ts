// Admin-Bereich – Orte (Plan Admin-Dashboard 4.7, Stufe 3a): Filter, Stammdaten-Eingaben, Texte, Seitenpfad.
// Reine Funktionen, getestet in web/tests/admin-orte.test.ts. Schreiben: Stammdaten per UPDATE (Policy
// orte_admin_aendern), alles mit Weiterleitung oder extras über die Funktionen in database/admin_orte_2026-11-23.sql.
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

export const ORT_FILTER = ["inaktiv", "ohne_text", "ohne_bild", "ohne_geo", "ohne_adresse", "text_entwurf", "foto_neu"] as const;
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
] as const;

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
 * Neuwahl ist sie erledigt, und der nächste Lauf entfernt sie.
 */
export type FotoRolle = "titel" | "zweit";
export interface FotoMarkierung {
  rolle: FotoRolle;
  datum: string | null;
  grund: string;
}

export const FOTO_ROLLE_TEXT: Record<FotoRolle, string> = { titel: "Titelbild", zweit: "Essens-/Getränkebild" };

export function fotoMarkierungen(z: {
  markierung: unknown;
  titel_name: unknown;
  zweit_name: unknown;
  bild_url: unknown;
}): { offen: FotoMarkierung[]; erledigt: number } {
  const m = z.markierung && typeof z.markierung === "object" && !Array.isArray(z.markierung) ? (z.markierung as Record<string, unknown>) : {};
  // Titel: ein eigenes Bild (bild_url ohne „key=“) geht auf der Website vor – dann zählt das Google-Foto nicht
  const eigenesTitelbild = typeof z.bild_url === "string" && z.bild_url !== "" && !z.bild_url.includes("key=");
  const aktuell: Record<FotoRolle, string | null> = {
    titel: !eigenesTitelbild && typeof z.titel_name === "string" ? z.titel_name : null,
    zweit: typeof z.zweit_name === "string" ? z.zweit_name : null,
  };
  const offen: FotoMarkierung[] = [];
  let erledigt = 0;
  for (const rolle of ["titel", "zweit"] as const) {
    const e = m[rolle];
    if (!e || typeof e !== "object") continue;
    const { name, datum, grund } = e as Record<string, unknown>;
    const gilt = aktuell[rolle] !== null && (typeof name !== "string" || name === aktuell[rolle]);
    if (!gilt) {
      erledigt++;
      continue;
    }
    offen.push({
      rolle,
      datum: typeof datum === "string" && /^\d{4}-\d{2}-\d{2}$/.test(datum) ? datum : null,
      grund: typeof grund === "string" && grund.trim() ? grund.trim().slice(0, 200) : "ohne Angabe",
    });
  }
  return { offen, erledigt };
}
