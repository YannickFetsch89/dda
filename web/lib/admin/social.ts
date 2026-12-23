// Admin-Bereich – Social (Plan docs/plan-social-2026-11-25.md, Abschnitt 8, E7, E10). Reine Hilfen, getestet.
// Stufe 2a (docs/plan-social-stufe2a-2026-12-02.md): Bearbeiten je Folienart (F12, F8, F8a, F34), event_ids über
// postEvents (F14), Reel-Sperre über gespeicherte event_ids, Hinweise auf der Karte (F4a, F16, F19, F21/F29, F32, F35).
// Folienkorrektur (docs/plan-social-folienkorrektur-2026-12-10.md, 2.1/2.2): Bildausschnitt je Position, Collage-Tausch.
import { istAusschnitt } from "@/lib/social/ausschnitt";
import type { FolienBild } from "@/lib/social/bildpruefung";
import { INHALT_ARTEN, postEvents } from "@/lib/social/folien-events";
import type { Folie } from "@/lib/social/folien";

export const SOCIAL_STATUS_TEXT: Record<string, string> = {
  vorschlag: "Vorschlag",
  freigegeben: "freigegeben",
  bereit: "bereit",
  wird_gepostet: "wird gepostet",
  container_wartet: "Reel wird verarbeitet",
  gepostet: "gepostet",
  teilweise: "teilweise online",
  fehler: "Fehler",
  unklar: "unklar – bitte in der App prüfen",
  verworfen: "verworfen",
  verfallen: "verfallen",
};

export const SLOT_TEXT: Record<string, string> = {
  "story-heute": "Story „Heute in Düsseldorf“",
  "tipp-woche": "Tipp der Woche",
  "mitte-woche": "Mitte der Woche",
  wochenende: "Karussell „Wochenende“",
  "reel-wochenende": "Reel zum Wochenende",
  wochenvorschau: "Karussell „Deine Woche“",
  "monats-tipps": "Karussell „Top-Events im Monat“",
  "story-abend": "Story „Last Minute“",
  "story-stadtteil": "Story „Ein Abend in …“",
};

/** Serien (Plan Stufe 2a) */
export const SERIE_TEXT: Record<string, string> = {
  klassisch: "klassisch",
  geheimtipp: "R1 Geheimtipp",
  gratis: "R2 Gratis-Wochenende",
  lastminute: "R3 Last Minute",
  unter10: "R4 Unter 10 €",
  stadtteil: "R5 Ein Abend in …",
  zahlen: "R6 Wochenende in Zahlen",
  magazin: "Magazin",
};

/** Post-Arten für den Filter oben in der Liste */
export const TYP_TEXT: Record<string, string> = {
  story: "Story",
  feed: "Einzelpost",
  karussell: "Karussell",
  reel: "Reel",
};

/**
 * Status-Gruppen für den Filter oben in der Liste. „verworfen“ und „verfallen“ sind beim Öffnen aus (Wunsch des
 * Auftraggebers 10.12.2026), alle anderen an.
 */
export const STATUS_GRUPPEN: { wert: string; text: string; status: string[]; standard: boolean }[] = [
  { wert: "pruefen", text: "zu prüfen", status: ["vorschlag"], standard: true },
  { wert: "freigegeben", text: "freigegeben", status: ["freigegeben", "bereit", "wird_gepostet", "container_wartet"], standard: true },
  { wert: "gepostet", text: "gepostet", status: ["gepostet", "teilweise"], standard: true },
  { wert: "problem", text: "Fehler / unklar", status: ["fehler", "unklar"], standard: true },
  { wert: "verworfen", text: "verworfen", status: ["verworfen"], standard: false },
  { wert: "verfallen", text: "verfallen", status: ["verfallen"], standard: false },
];

/** Gruppe eines Status; unbekannte Status zählen zu „Fehler / unklar“, damit nichts unsichtbar wird */
export function statusGruppe(status: string): string {
  return STATUS_GRUPPEN.find((g) => g.status.includes(status))?.wert ?? "problem";
}

/** Filter für die Liste: leere Mengen heißen „nichts anzeigen“ (wie abgewählte Chips) */
export function postSichtbar(p: { typ: string; status: string }, arten: ReadonlySet<string>, gruppen: ReadonlySet<string>): boolean {
  return arten.has(p.typ) && gruppen.has(statusGruppe(p.status));
}

/** Status, in denen ein Post bearbeitet, freigegeben oder verworfen werden darf (E7) */
export const BEARBEITBAR = new Set(["vorschlag", "freigegeben", "bereit"]);

// ── Erwähnungen und Collabs (Plan docs/plan-social-erwaehnungen-2026-12-18.md, M1, M3, M5) ──
/** Höchstzahl fremder @-Erwähnungen in einem von Hand bearbeiteten Instagram-Text bei Karussell und Reel
 * (Einzeltipp: 3, siehe erwaehnungenMax) */
export const ERWAEHNUNGEN_MAX = 5;
export const COLLABS_MAX = 3;
export const EIGENES_PROFIL = "dies.das.duesseldorf";
const ERWAEHNUNG = /(?<![\w.])@([A-Za-z0-9._]{1,30})/g;

/** Fremde @-Erwähnungen eines Textes, klein geschrieben, ohne Doppelte und ohne das eigene Profil */
export function erwaehnungen(text: string): string[] {
  const namen = [...text.matchAll(ERWAEHNUNG)].map((m) => m[1].toLowerCase().replace(/\.+$/, ""));
  return [...new Set(namen)].filter((h) => h && h !== EIGENES_PROFIL);
}

/** Collab-Liste aus dem Admin prüfen: gültige Handles, ohne „@“, ohne Doppelte, höchstens 3, nicht das eigene Profil */
export function collabsPruefen(roh: unknown): { ok: true; collabs: string[] } | { ok: false; fehler: string } {
  if (!Array.isArray(roh)) return { ok: false, fehler: "Ungültige Collab-Liste." };
  const liste: string[] = [];
  for (const x of roh) {
    if (typeof x !== "string") return { ok: false, fehler: "Ungültige Collab-Liste." };
    const h = x.trim().replace(/^@/, "").toLowerCase();
    if (!h) continue;
    if (!/^[a-z0-9._]{1,30}$/.test(h)) return { ok: false, fehler: `Ungültiger Instagram-Name: ${x.slice(0, 40)}` };
    if (h === EIGENES_PROFIL) return { ok: false, fehler: "Das eigene Profil kann nicht Mitwirkender sein." };
    if (!liste.includes(h)) liste.push(h);
  }
  if (liste.length > COLLABS_MAX) return { ok: false, fehler: `Höchstens ${COLLABS_MAX} Collabs je Post.` };
  return { ok: true, collabs: liste };
}

export type Aenderungen = Partial<{ caption_ig: string; caption_fb: string; folien: Folie[]; event_ids: string[]; geplant_fuer: string; kanaele: string[] }>;

/** Aufhänger und Unterzeilen höchstens so lang (F8) */
export const AUFHAENGER_MAX = 60;
const GRATIS_AUSSAGE = /\b(gratis|kostenlos|umsonst|ohne eintritt|eintritt frei|nichts kosten)|\b0\s?€/i;

function textFeld(wert: unknown, alt: string | null | undefined, name: string): { ok: true; wert: string | null } | { ok: false; fehler: string } {
  if (wert === undefined) return { ok: true, wert: alt ?? null };
  if (wert !== null && typeof wert !== "string") return { ok: false, fehler: `${name}: ungültig.` };
  const t = (wert ?? "").trim();
  if (t.length > AUFHAENGER_MAX) return { ok: false, fehler: `${name}: höchstens ${AUFHAENGER_MAX} Zeichen.` };
  if (/https?:\/\//i.test(t)) return { ok: false, fehler: `${name}: ohne Links.` };
  return { ok: true, wert: t || null };
}

/**
 * Bild einer Folienposition mit neuem Ausschnitt: alles außer `ausschnitt` bleibt aus dem gespeicherten Stand (nie ein
 * neues original, nie andere Maße). Kein Ausschnitt in der Anfrage = der bisherige bleibt; „auto“ entfernt das Feld.
 */
function bildMitAusschnitt(roh: unknown, vorher: FolienBild): { ok: true; bild: FolienBild } | { ok: false; fehler: string } {
  const wert = roh && typeof roh === "object" ? (roh as Record<string, unknown>).ausschnitt : undefined;
  if (wert === undefined) return { ok: true, bild: vorher };
  if (!istAusschnitt(wert)) return { ok: false, fehler: "Ungültiger Bildausschnitt." };
  return { ok: true, bild: wert === "auto" ? ohneAusschnitt(vorher) : { ...vorher, ausschnitt: wert } };
}

function ohneAusschnitt(bild: FolienBild): FolienBild {
  const kopie = { ...bild };
  delete kopie.ausschnitt;
  return kopie;
}

/**
 * Prüft Änderungen aus dem Admin (Whitelist). Folien dürfen nur entfernt oder umsortiert werden – nie neue Bilder (die
 * Bildregeln prüft die Auswahl). Die erste Folie (Titel) bleibt fest (F4). Änderbar: „warum“ und Aufhänger der
 * Event-Folien, Collage-Titel, Unterzeile von Liste und Zahl (F8, F12, F34). Liste und Collage folgen den Event-Folien;
 * die Zeitleiste lässt sich nur über „Neu erzeugen“ ändern. event_ids = postEvents (F14).
 * Folienkorrektur: Bildausschnitt bei Event-Folie, Collage-Kachel und Zeitleisten-Kopf; Collage-Kacheln lassen sich
 * gegen Events tauschen, die als Event-Folie im Post stehen (Bild und Stand-Felder kommen aus der Event-Folie).
 */
/** Höchstzahl der Erwähnungen je Format (M3): Einzeltipp 3, Karussell und Reel 5 (Cursor-Prüfung Erwähnungen, Befund 4) */
export const erwaehnungenMax = (typ: string | null | undefined) => (typ === "feed" ? 3 : ERWAEHNUNGEN_MAX);

export function aenderungenPruefen(roh: unknown, folienAlt: Folie[], typ?: string | null): { ok: true; werte: Aenderungen } | { ok: false; fehler: string } {
  if (!roh || typeof roh !== "object") return { ok: false, fehler: "Keine Änderungen." };
  const a = roh as Record<string, unknown>;
  const werte: Aenderungen = {};
  // Gewünschte Collage-Kacheln (event_id + Ausschnitt); aufgelöst wird erst, wenn die Event-Folien feststehen
  let collageWunsch: { event_id: string; roh: unknown }[] | null = null;
  let collageTitelNeu = false;
  if ("caption_ig" in a) {
    if (typeof a.caption_ig !== "string" || a.caption_ig.length > 2200) return { ok: false, fehler: "Instagram-Text: höchstens 2200 Zeichen." };
    if (/https?:\/\//i.test(a.caption_ig)) return { ok: false, fehler: "Instagram-Text ohne Links („Link in Bio“)." };
    const max = erwaehnungenMax(typ);
    if (erwaehnungen(a.caption_ig).length > max) return { ok: false, fehler: `Instagram-Text: höchstens ${max} @-Erwähnungen.` };
    werte.caption_ig = a.caption_ig;
  }
  if ("caption_fb" in a) {
    if (typeof a.caption_fb !== "string" || a.caption_fb.length > 5000) return { ok: false, fehler: "Facebook-Text: höchstens 5000 Zeichen." };
    // Facebook verlinkt keine Instagram-Profile (Cursor-Prüfung Erwähnungen, Befund 1)
    if (erwaehnungen(a.caption_fb).length) return { ok: false, fehler: "Facebook-Text ohne @-Erwähnungen (die gibt es nur auf Instagram)." };
    werte.caption_fb = a.caption_fb;
  }
  if ("geplant_fuer" in a) {
    if (typeof a.geplant_fuer !== "string" || Number.isNaN(Date.parse(a.geplant_fuer))) return { ok: false, fehler: "Ungültige Postzeit." };
    werte.geplant_fuer = new Date(a.geplant_fuer).toISOString();
  }
  if ("kanaele" in a) {
    const k = Array.isArray(a.kanaele) ? a.kanaele.filter((x): x is string => x === "instagram" || x === "facebook") : [];
    if (!k.includes("instagram")) return { ok: false, fehler: "Instagram muss dabei sein." };
    werte.kanaele = [...new Set(k)];
  }
  if ("folien" in a) {
    if (!Array.isArray(a.folien) || !a.folien.length) return { ok: false, fehler: "Mindestens eine Folie." };
    const roheFolien = a.folien as Record<string, unknown>[];
    const alt = new Map(folienAlt.filter((f): f is Extract<Folie, { art: "event" }> => f.art === "event").map((f) => [f.event_id, f]));
    const zwischen: Folie[] = [];
    for (const f of roheFolien) {
      if (f?.art === "event") {
        const vorher = alt.get(String(f.event_id));
        if (!vorher) return { ok: false, fehler: "Folien können nur entfernt oder umsortiert werden." };
        const warum = typeof f.warum === "string" ? f.warum.trim().slice(0, 120) : vorher.warum;
        const aufh = textFeld(f.aufhaenger, vorher.aufhaenger, "Aufhänger");
        if (!aufh.ok) return aufh;
        const bild = bildMitAusschnitt(f.bild, vorher.bild);
        if (!bild.ok) return bild;
        const neu: Extract<Folie, { art: "event" }> = { ...vorher, warum: warum || null, bild: bild.bild };
        if (vorher.layout === "vollbild" || vorher.aufhaenger !== undefined) neu.aufhaenger = aufh.wert;
        zwischen.push(neu);
      } else {
        const gleich = folienAlt.find((x) => x.art === f?.art);
        if (!gleich) return { ok: false, fehler: "Unbekannte Folie." };
        zwischen.push(structuredClone(gleich));
        const z = zwischen[zwischen.length - 1];
        if (z.art === "collage" && f.titel !== undefined) {
          const t = textFeld(f.titel, z.titel, "Collage-Titel");
          if (!t.ok) return t;
          collageTitelNeu = (t.wert ?? z.titel) !== z.titel;
          z.titel = t.wert ?? z.titel;
        }
        if (z.art === "collage" && f.bilder !== undefined) {
          // Gleiche Kachelzahl wie gespeichert (Plan Folienkorrektur 2.2, Cursor-Prüfung 1); Wegfall nur über F12 unten
          if (!Array.isArray(f.bilder) || f.bilder.length !== z.bilder.length) return { ok: false, fehler: "Ungültige Collage-Bilder." };
          collageWunsch = (f.bilder as Record<string, unknown>[]).map((x) => ({ event_id: String(x?.event_id ?? ""), roh: x?.bild }));
        }
        if (z.art === "zeitleiste" && f.bild !== undefined) {
          const bild = bildMitAusschnitt(f.bild, z.bild);
          if (!bild.ok) return bild;
          z.bild = bild.bild;
        }
        if ((z.art === "liste" || z.art === "zahl") && f.unter !== undefined) {
          const t = textFeld(f.unter, z.unter, "Unterzeile");
          if (!t.ok) return t;
          if (z.art === "liste") z.unter = t.wert;
          else z.unter = t.wert ?? z.unter;
        }
      }
    }
    // Titelfolie fest (F4): erste Folie bleibt dieselbe
    const erstAlt = folienAlt[0];
    const erstNeu = zwischen[0];
    if (erstAlt && (erstNeu?.art !== erstAlt.art || (erstAlt.art === "event" && erstNeu.art === "event" && erstNeu.event_id !== erstAlt.event_id))) {
      return { ok: false, fehler: "Die erste Folie (Titel) lässt sich nicht verschieben oder entfernen." };
    }
    // Kopplung an die Event-Folien (F12)
    const eventsNeu = zwischen.filter((f): f is Extract<Folie, { art: "event" }> => f.art === "event").map((f) => f.event_id);
    const eventsAlt = folienAlt.filter((f): f is Extract<Folie, { art: "event" }> => f.art === "event").map((f) => f.event_id);
    const neu: Folie[] = [];
    for (const f of zwischen) {
      if (f.art === "liste") {
        const punkte = eventsNeu.map((id) => f.punkte.find((x) => x.event_id === id)).filter((x): x is (typeof f.punkte)[number] => !!x);
        if (punkte.length < 3) return { ok: false, fehler: "Die Liste braucht mindestens 3 Punkte – sonst „Neu erzeugen“." };
        if (f.unter && GRATIS_AUSSAGE.test(f.unter) && !punkte.every((x) => x.gratis)) {
          return { ok: false, fehler: "„Gratis“ nur, wenn alle Events der Liste kostenlos sind (F9)." };
        }
        neu.push({ ...f, punkte });
      } else if (f.art === "collage") {
        let quelle = f.bilder;
        if (collageWunsch) {
          // Tausch und Ausschnitt: nur Events, die als Event-Folie im Post stehen; ohne Doppelte (Plan Folienkorrektur 2.2)
          const ids = collageWunsch.map((x) => x.event_id);
          if (new Set(ids).size !== ids.length) return { ok: false, fehler: "Ein Event steht doppelt in der Collage." };
          quelle = [];
          for (const w of collageWunsch) {
            const ev = alt.get(w.event_id);
            if (!ev) return { ok: false, fehler: "Die Collage kann nur Bilder der Event-Folien dieses Posts zeigen." };
            const bisher = f.bilder.find((x) => x.event_id === w.event_id);
            // Ohne Angabe behält eine Kachel ihren bisherigen Ausschnitt; ein getauschtes Bild startet mit „auto“
            const basis: FolienBild = bisher ? bisher.bild : ohneAusschnitt(ev.bild);
            const bild = bildMitAusschnitt(w.roh, basis);
            if (!bild.ok) return bild;
            quelle.push({ event_id: ev.event_id, datum: ev.datum, uhrzeit: ev.uhrzeit, ort: ev.ort, bild: bild.bild });
          }
        }
        const bilder = quelle.filter((x) => eventsNeu.includes(x.event_id));
        if (bilder.length < 2) return { ok: false, fehler: "Die Collage braucht mindestens 2 Bilder – sonst „Neu erzeugen“." };
        // F9 auch am geänderten Collage-Titel (Cursor-Prüfung 5); Titel des Jobs bleiben unberührt
        if (collageTitelNeu && GRATIS_AUSSAGE.test(f.titel) && !bilder.every((x) => alt.get(x.event_id)?.gratis === true)) {
          return { ok: false, fehler: "„Gratis“ nur, wenn alle Events der Collage kostenlos sind (F9)." };
        }
        neu.push({ ...f, bilder });
      } else if (f.art === "zeitleiste") {
        if (eventsNeu.join() !== eventsAlt.join()) return { ok: false, fehler: "Der Stadtteil-Abend lässt sich nur über „Neu erzeugen“ ändern." };
        neu.push(f);
      } else neu.push(f);
    }
    // Gültig: mindestens eine Inhaltsfolie, oder R6 mit genau einer Zahl- bzw. Plakat-Folie (F12)
    const r6 = neu.length === 1 && (neu[0].art === "zahl" || neu[0].art === "plakat");
    if (!neu.some((f) => INHALT_ARTEN.has(f.art)) && !r6) return { ok: false, fehler: "Mindestens eine Inhaltsfolie (Event, Collage, Liste oder Zeitleiste)." };
    // Zahl der Tipps (Titel-, Collage-, Plakat-Unterzeile, Auftraggeber 16.12.2026): Die Vorlagen des Jobs schreiben
    // „N Tipps“ mit N = Zahl der Events. Fällt eine Event-Folie weg, passt die Zahl sich an – nur genau dieser Ausdruck.
    if (eventsAlt.length && eventsNeu.length !== eventsAlt.length) {
      for (const f of neu) tippZahlAnpassen(f, eventsAlt.length, eventsNeu.length);
    }
    werte.folien = neu;
    werte.event_ids = postEvents(neu);
  }
  return { ok: true, werte };
}

const tippText = (n: number) => (n === 1 ? "1 Tipp" : `${n} Tipps`);

/** Ersetzt „<alt> Tipp(s)“ in den Textfeldern einer Folie durch die neue Zahl (nur ganze Wörter, sonst nichts). */
export function tippZahlAnpassen(f: Folie, alt: number, neu: number): void {
  const muster = new RegExp(`(?<![\\d.,])${alt} Tipps?\\b`, "g");
  const o = f as unknown as Record<string, unknown>;
  for (const feld of ["unter", "titel", "kicker"]) {
    if (typeof o[feld] === "string") o[feld] = (o[feld] as string).replace(muster, tippText(neu));
  }
}

/**
 * Sperren vor der Freigabe (Cursor-Prüfung 8, Befunde 1 und 2). null = Freigabe erlaubt.
 * - Prüfung rot und seither nicht bearbeitet → „pruefung_rot“ (eine gespeicherte Bearbeitung hebt die Sperre auf).
 * - Reel: Caption und Events stammen aus dem Karussell-Vorschlag; passen die gespeicherten event_ids nicht mehr zu
 *   denen des freigegebenen Karussells (Reihenfolge eingeschlossen, Stufe 2a F14), wäre der Text falsch
 *   → „reel_events_anders“ (Neu erzeugen).
 */
export function freigabeSperre(
  p: { typ: string; pruefung?: { ergebnis?: string } | null; bearbeitet_am?: string | null; event_ids?: string[] | null },
  karussellEventIds?: string[] | null,
): string | null {
  if (p.pruefung?.ergebnis === "rot" && !p.bearbeitet_am) return "pruefung_rot";
  if (p.typ === "reel" && karussellEventIds) {
    const r = p.event_ids ?? [];
    if (karussellEventIds.length !== r.length || karussellEventIds.some((id, i) => id !== r[i])) return "reel_events_anders";
  }
  return null;
}

// ── Hinweise auf der Karte (Stufe 2a) ─────────────────────────────────────────────────────────────────

export interface HinweisPost {
  id: string;
  slot: string;
  typ: string;
  serie?: string | null;
  tag: string;
  geplant_fuer: string;
  status: string;
  folien: Folie[];
  event_ids: string[];
}

const AUS_DEM_RENNEN = new Set(["verworfen", "verfallen", "fehler"]);

/** Titel-Layout = Folienart der ersten Folie + Farbwelt (Serie), bei event zusätzlich layout (F32) */
export function titelLayout(p: Pick<HinweisPost, "folien" | "serie">): string {
  const f = p.folien[0];
  if (!f) return "";
  return `${f.art}${f.art === "event" ? `:${f.layout ?? "standard"}` : ""}|${p.serie ?? "klassisch"}`;
}

/** Hinweise je Post-ID; berücksichtigt nur Feed- und Karussell-Posts im Rennen */
export function hinweiseFuer(posts: HinweisPost[]): Record<string, string[]> {
  const aus: Record<string, string[]> = {};
  const dazu = (id: string, text: string) => {
    const liste = (aus[id] ??= []);
    if (!liste.includes(text)) liste.push(text);
  };
  const feed = posts
    .filter((p) => (p.typ === "feed" || p.typ === "karussell") && !AUS_DEM_RENNEN.has(p.status))
    .sort((a, b) => a.geplant_fuer.localeCompare(b.geplant_fuer) || a.slot.localeCompare(b.slot));
  for (let i = 0; i < feed.length; i++) {
    const p = feed[i];
    const vorher = feed[i - 1];
    // F4a/F32: gleiches Titel-Layout wie der unmittelbar vorige andere Feed-Post
    if (vorher && titelLayout(vorher) === titelLayout(p)) dazu(p.id, "Gleiches Layout wie der vorige Post.");
    // F35: gleiche Postzeit
    if (feed.some((x) => x.id !== p.id && x.geplant_fuer === p.geplant_fuer)) dazu(p.id, "Zwei Posts zur selben Zeit.");
    // F16: Zahlen kurz vor dem Posttag freigeben
    if (p.serie === "zahlen" && p.status === "vorschlag") dazu(p.id, "Zahlen möglichst kurz vor dem Posttag freigeben – sie werden täglich neu gezählt.");
    // F19: zweimal Zahlen hintereinander (Rückfall R4 → R6)
    if (p.serie === "zahlen" && feed.some((x) => x.slot === "mitte-woche" && x.serie === "zahlen" && x.id !== p.id && Math.abs(Date.parse(x.tag) - Date.parse(p.tag)) <= 8 * 86_400_000)) {
      dazu(p.id, "Zweimal „Wochenende in Zahlen“ hintereinander.");
    }
    // F21/F29: dasselbe Event in einem anderen Feed-Post innerhalb von 7 Tagen
    for (const x of feed) {
      if (x.id === p.id || Math.abs(Date.parse(x.tag) - Date.parse(p.tag)) > 7 * 86_400_000) continue;
      if (p.event_ids.some((id) => x.event_ids.includes(id))) dazu(p.id, `Event auch in „${SLOT_TEXT[x.slot] ?? x.slot}“ (${x.tag.slice(8, 10)}.${x.tag.slice(5, 7)}.).`);
    }
  }
  return aus;
}
