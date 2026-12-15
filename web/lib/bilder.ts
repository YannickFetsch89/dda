// Bildadressen über den eigenen Server (Bild-Proxy) – nutzbar in Server- und Client-Komponenten.
import type { DddEvent } from "./typen";

/**
 * Bild, das auf unserem eigenen Server liegt (web/public/ort-bilder/<hub>/…), z. B. vom Veranstalter geliefert
 * (Auftraggeber 17.11.2026). Nur dieses enge Muster – alles andere läuft weiter über den Bild-Proxy.
 */
// Nicht unter /guides/<hub>/: dort prüft proxy.ts jeden Pfad als Detailseite (Bilder wären live 404, 18.11.2026)
const LOKALES_BILD = /^\/ort-bilder\/[a-z0-9-]+\/[a-z0-9-]+\.(webp|jpg|png)$/;

export function lokalesBild(bildUrl: string | null | undefined): string | null {
  return typeof bildUrl === "string" && LOKALES_BILD.test(bildUrl) ? bildUrl : null;
}


/**
 * Bildadresse eines Events über den eigenen Server (/bild/event/<id>) statt direkt beim Veranstalter –
 * so gehen keine Besucherdaten an fremde Server. Beispieldaten (ohne echte ID) haben keine Bilder.
 */
export function eventBildUrl(e: DddEvent): string | null {
  // Eigenes Foto aus web/public (z. B. Rennbahn-Weihnacht, 19.11.2026): direkt, ohne Umweg über den Proxy
  const lokal = lokalesBild(e.bild_url);
  if (lokal) return lokal;
  if (!e.bild_url || !/^[0-9a-f-]{36}$/i.test(e.id)) return null;
  return `/bild/event/${e.id}`;
}

/** Gepflegte Bildausschnitte eines Event-Bilds (Spalte events.bild_fokus) als CSS object-position */
export const EVENT_BILD_FOKUS: Record<string, string> = {
  links: "left center",
  rechts: "right center",
  oben: "center top",
  unten: "center bottom",
};

/**
 * Welcher Teil eines Event-Bilds in beschnittenen Karten (4:3, 1:1) sichtbar bleibt – z. B. „rechts“, wenn Titel und
 * Personen eines Veranstalter-Plakats rechts stehen (Capitol Theater, 15.12.2026). Unbekannte Werte → Mitte.
 */
export function eventBildFokus(e: Pick<DddEvent, "bild_fokus">): string | undefined {
  // Nur eigene Schlüssel der Liste (Cursor-Prüfung Event-Bild-Fokus, Befund 3)
  const k = e.bild_fokus;
  if (!k || !Object.hasOwn(EVENT_BILD_FOKUS, k)) return undefined;
  return EVENT_BILD_FOKUS[k];
}
