// Admin-Bereich – Stadtereignisse pflegen (Plan docs/plan-ausblick-highlights-2026-12-18.md, E12, Schritt 7).
// Reine Prüfung der Eingaben, gleiche Regeln wie die CHECKs in database/ausblick_highlights_2026-12-18.sql:
// Ein Termin gilt nur mit Beleg (termin_belegt braucht datum_von und quelle_url), sonst „Termin folgt“.

export const EREIGNIS_FELDER = [
  "name",
  "kategorie",
  "monat",
  "datum_von",
  "datum_bis",
  "termin_belegt",
  "ort",
  "beschreibung",
  "besucher_ca",
  "bedeutung",
  "website",
  "quelle_url",
  "link_intern",
  "aktiv",
] as const;
export type EreignisFeld = (typeof EREIGNIS_FELDER)[number];

const MONAT = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATUM = /^\d{4}-\d{2}-\d{2}$/;
const HTTPS = /^https:\/\/[^\s]+$/;
const INTERN = /^\/[a-z0-9/_-]*$/;
const LAENGEN: Partial<Record<EreignisFeld, number>> = { name: 120, kategorie: 40, ort: 200, beschreibung: 1000, besucher_ca: 60 };

type Ergebnis = { ok: true; felder: Record<string, unknown> } | { ok: false; fehler: string };

function textWert(w: unknown): string | null {
  if (w === null || w === undefined) return null;
  const s = String(w).trim();
  return s ? s : null;
}

/**
 * Prüft ein Formular. `neu`: Pflichtfelder (Name, Monat) müssen da sein. Beim Ändern zählen die bisherigen Werte für
 * die Regeln über mehrere Felder (Zeitraum, Beleg) mit.
 */
export function ereignisPruefen(eingabe: Record<string, unknown>, bisher: Record<string, unknown> | null): Ergebnis {
  const felder: Record<string, unknown> = {};
  for (const [k, w] of Object.entries(eingabe)) {
    if (!(EREIGNIS_FELDER as readonly string[]).includes(k)) return { ok: false, fehler: `Feld „${k}“ ist hier nicht bearbeitbar.` };
    const feld = k as EreignisFeld;
    switch (feld) {
      case "termin_belegt":
      case "aktiv":
        if (typeof w !== "boolean") return { ok: false, fehler: `${feld}: ja oder nein erwartet.` };
        felder[feld] = w;
        break;
      case "monat": {
        const s = textWert(w);
        if (!s || !MONAT.test(s)) return { ok: false, fehler: "Monat als JJJJ-MM." };
        felder[feld] = s;
        break;
      }
      case "datum_von":
      case "datum_bis": {
        const s = textWert(w);
        if (s !== null && !DATUM.test(s)) return { ok: false, fehler: `${feld === "datum_von" ? "Beginn" : "Ende"} als JJJJ-MM-TT.` };
        felder[feld] = s;
        break;
      }
      case "bedeutung": {
        const z = Number(w);
        if (!Number.isInteger(z) || z < 1 || z > 3) return { ok: false, fehler: "Bedeutung: 1 (sehr groß), 2 oder 3." };
        felder[feld] = z;
        break;
      }
      case "website":
      case "quelle_url": {
        const s = textWert(w);
        if (s !== null && (s.length > 500 || !HTTPS.test(s))) return { ok: false, fehler: `${feld === "website" ? "Website" : "Quelle"}: https-Adresse oder leer.` };
        felder[feld] = s;
        break;
      }
      case "link_intern": {
        const s = textWert(w);
        if (s !== null && (s.length > 200 || !INTERN.test(s))) return { ok: false, fehler: "Interner Link: Pfad wie /weihnachtsmaerkte (Kleinbuchstaben, Ziffern, /, _ und -)." };
        felder[feld] = s;
        break;
      }
      default: {
        const s = textWert(w);
        if (feld === "name" && !s) return { ok: false, fehler: "Name darf nicht leer sein." };
        const max = LAENGEN[feld] ?? 200;
        if (s && s.length > max) return { ok: false, fehler: `${feld}: höchstens ${max} Zeichen.` };
        felder[feld] = s;
      }
    }
  }
  const gesamt = { ...(bisher ?? {}), ...felder };
  if (!bisher && (!gesamt.name || !gesamt.monat)) return { ok: false, fehler: "Name und Monat sind Pflicht." };
  const von = gesamt.datum_von as string | null | undefined;
  const bis = gesamt.datum_bis as string | null | undefined;
  if (von && bis && bis < von) return { ok: false, fehler: "Das Ende liegt vor dem Beginn." };
  if (gesamt.termin_belegt === true && (!von || !gesamt.quelle_url)) {
    return { ok: false, fehler: "Ein belegter Termin braucht Beginn und Quelle – sonst „Termin belegt“ abwählen (dann „Termin folgt“)." };
  }
  // Monat folgt dem belegten Beginn, damit der Eintrag im richtigen Monat steht
  if (gesamt.termin_belegt === true && von && gesamt.monat !== von.slice(0, 7)) felder.monat = von.slice(0, 7);
  return { ok: true, felder };
}
