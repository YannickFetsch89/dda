// Highlights im Ausblick (Plan docs/plan-ausblick-highlights-2026-12-18.md, E14, E15, Schritt 5).
// GET   → { ansicht, personalisierung, monate?: [{ monat, liste: [Event + art + grund] }] }
//         Die persönliche Auswahl nur mit Einwilligung (profiles.personalisierung); ohne: nur die Ansicht.
// PATCH { ansicht: "uebersicht" | "galerie" | null } → speichert nur die eigene Ansicht (profiles.highlights_ansicht).
// Die Ansicht wird getrennt vom Profil gelesen: Fehlt die Spalte noch (SQL nicht ausgeführt), bleiben alle anderen
// Konto-Routen unberührt und die Ansicht ist einfach leer (Standard „Übersicht“).
// Nur mit Schalter HIGHLIGHTS_AKTIV (sonst 404): Die Datenschutzerklärung nennt die gespeicherte Ansicht erst mit dem
// Schalter, also wird vorher auch nichts gespeichert (Cursor-Prüfung Umsetzung, Befund 3).
import { ausblickLaden } from "@/lib/ausblick";
import { alsKarten, ANSICHTEN, highlightsJeMonat, type HighlightsAnsicht } from "@/lib/highlights";
import { MELDUNG } from "@/lib/konto/konfig";
import { gesperrtAbwehr, kontoMerklisteLaden, sensibelMenge } from "@/lib/konto/mein-bereich";
import { kontoAntwort, kontoRoute, ZEIT } from "@/lib/konto/route";
import type { Interessen } from "@/lib/fuer-dich";
import { HIGHLIGHTS_AKTIV } from "@/lib/schalter";
import { ortKlassenLaden } from "@/lib/spielstaetten-daten";
import type { SupabaseClient } from "@supabase/supabase-js";

async function ansichtLesen(db: SupabaseClient, nutzerId: string): Promise<HighlightsAnsicht | null> {
  const { data, error } = await db.from("profiles").select("highlights_ansicht").eq("id", nutzerId).maybeSingle();
  if (error) return null; // Spalte fehlt (SQL noch nicht ausgeführt) → Standard
  const wert = (data as { highlights_ansicht?: unknown } | null)?.highlights_ansicht;
  return ANSICHTEN.includes(wert as HighlightsAnsicht) ? (wert as HighlightsAnsicht) : null;
}

const AUS = () => kontoAntwort(404, { fehler: "Nicht gefunden." });

export const GET = kontoRoute(
  { anmeldung: true, limit: { name: "highlights", max: 60, fensterMs: ZEIT.STUNDE } },
  async (ctx) => {
    if (!HIGHLIGHTS_AKTIV) return AUS();
    const gesperrt = gesperrtAbwehr(ctx);
    if (gesperrt) return gesperrt;
    const ansicht = await ansichtLesen(ctx.db!, ctx.sitzung!.nutzerId);
    // Ohne Einwilligung: nicht rechnen, Merkliste nicht lesen (E6, E13)
    if (!ctx.profil!.personalisierung) return kontoAntwort(200, { ok: true, ansicht, personalisierung: false });

    const sensibel = await sensibelMenge();
    if (!sensibel) return kontoAntwort(503, { fehler: MELDUNG.nichtVerfuegbar });
    const merkliste = await kontoMerklisteLaden(ctx.db!);
    if (!merkliste) return kontoAntwort(503, { fehler: MELDUNG.nichtVerfuegbar });

    const [{ heute, eintraege }, klassen] = await Promise.all([ausblickLaden(), ortKlassenLaden()]);
    const monate = highlightsJeMonat(eintraege, new Map(klassen), heute, {
      interessen: (ctx.profil!.praeferenzen ?? {}) as Interessen,
      gemerkt: merkliste.events,
      sensibel,
    });
    // Öffentliche Event-Felder (ohne Beschreibung) plus Art und Grund; keine Punkte, keine Werte (wie Für dich, Plan Mein Bereich 6)
    return kontoAntwort(200, {
      ok: true,
      ansicht,
      personalisierung: true,
      heute,
      monate: alsKarten(monate),
    });
  },
);

export const PATCH = kontoRoute(
  { anmeldung: true, json: true, aendernd: true, limit: { name: "highlights-ansicht", max: 120, fensterMs: ZEIT.STUNDE } },
  async (ctx) => {
    if (!HIGHLIGHTS_AKTIV) return AUS();
    const gesperrt = gesperrtAbwehr(ctx);
    if (gesperrt) return gesperrt;
    const wert = ctx.body.ansicht;
    if (wert !== null && !ANSICHTEN.includes(wert as HighlightsAnsicht)) return kontoAntwort(400, { fehler: MELDUNG.ungueltig });
    // Nutzer-Client: RLS erlaubt nur die eigene Zeile, das Spaltenrecht nur highlights_ansicht (SQL Schritt 0)
    const { error } = await ctx.db!.from("profiles").update({ highlights_ansicht: wert }).eq("id", ctx.sitzung!.nutzerId);
    if (error) {
      console.error(`Highlights: Ansicht nicht gespeichert (${error.code})`);
      // Spalte fehlt (42703, SQL nicht ausgeführt): 409 statt 503 – nicht die ganze Konto-API ist weg (Befund 6).
      // Der Browser behält die Ansicht ohnehin in localStorage.
      if (error.code === "42703") return kontoAntwort(409, { fehler: "Die Ansicht lässt sich gerade nicht im Konto speichern." });
      return kontoAntwort(503, { fehler: MELDUNG.nichtVerfuegbar });
    }
    return kontoAntwort(200, { ok: true, ansicht: wert });
  },
);
