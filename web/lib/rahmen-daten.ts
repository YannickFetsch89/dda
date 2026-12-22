// Daten des Seitenrahmens (Kopf, Kategorie-Leiste, Fuß, Daten-Hinweis) aus EINER gespeicherten Funktion (Plan
// docs/plan-crawl-geschwindigkeit-2026-12-21.md, E4 „Rahmen im Root-Layout“). Der Rahmen steht auf jeder Seite; liest er
// die Lader direkt, melden deren kurze Lebensdauern (Pool 1 h, Guide-Zahlen nach Fehler 2 min) an jede gespeicherte
// Detailseite und verkürzen sie. rahmenDaten() meldet ausdrücklich das Profil „seite“ und liefert nur ein kleines Objekt.
import { cacheLife, cacheTag } from "next/cache";
import { EVENTS_CACHE_TAG, eventPoolLaden } from "./daten";
import { filtern, istKostenlos, kategorieZaehlen, stadtteileZaehlen } from "./ableitungen";
import { plusTage } from "./datum";
import { guideZahlenLaden, type GuideZahlen } from "./guide-zahlen";
import { ORTE_CACHE_TAG } from "./orte";
import { poolLadbar } from "./seiten-speicher";
import type { EventPool, KategorieSlug } from "./typen";

export interface RahmenDaten {
  /** Events der kommenden 7 Tage je Kategorie – leer, wenn der Pool nicht ladbar ist */
  zaehler: Partial<Record<KategorieSlug, number>>;
  /** Kostenlose Events der kommenden 7 Tage (0 → Eintrag „Kostenlos“ entfällt) */
  gratis: number;
  /** Die fünf Stadtteile mit den meisten Events (Fuß) */
  topStadtteile: string[];
  guideZahlen: GuideZahlen;
  /** Hinweis „Vorschau mit Beispieldaten“ – nur außerhalb der Produktion */
  beispielHinweis: boolean;
}

/**
 * Reine Ableitung (testbar). Pool-Regel (E4, Cursor AB1): Ist der Pool nicht ladbar (Beispieldaten oder `fehler`),
 * wird KEIN Wert aus ihm gerechnet – der gespeicherte Rahmen zeigt nie erfundene Wochenzahlen.
 */
export function rahmenAusPool(pool: EventPool, guideZahlen: GuideZahlen, produktion: boolean): RahmenDaten {
  const beispielHinweis = !produktion && pool.quelle === "beispiel";
  if (!poolLadbar(pool)) return { zaehler: {}, gratis: 0, topStadtteile: [], guideZahlen, beispielHinweis };
  const woche = filtern(pool.events, { von: pool.heute, bis: plusTage(pool.heute, 6) });
  return {
    zaehler: kategorieZaehlen(woche),
    gratis: woche.filter(istKostenlos).length,
    topStadtteile: stadtteileZaehlen(pool.events).slice(0, 5).map((s) => s.name),
    guideZahlen,
    beispielHinweis,
  };
}

/** Wirft nicht (der Rahmen steht auch auf den dynamischen Seiten); auch der Fehlerweg meldet das Profil „seite“. */
export async function rahmenDaten(): Promise<RahmenDaten> {
  "use cache";
  cacheLife("seite");
  cacheTag(EVENTS_CACHE_TAG, ORTE_CACHE_TAG);
  const [pool, guideZahlen] = await Promise.all([eventPoolLaden(), guideZahlenLaden()]);
  return rahmenAusPool(pool, guideZahlen, process.env.NODE_ENV === "production");
}
