// Bildquelle und Cache-Schlüssel für die Route /ort-foto/[slug] (Plan docs/plan-google-fotos-fingerabdruck-2026-12-29.md,
// S5b). Eigene Datei, weil eine Route nur ihre Handler exportieren darf; getestet in web/tests/ort-foto-quelle.test.ts.
import { GOOGLE_FOTO_NAME as FOTO_NAME, zweitBildQuelle } from "@/lib/orte";
import { FOTO_CACHE_JE_KENNUNG } from "@/lib/schalter";
import type { DddOrt } from "@/lib/typen";

export type Rolle = "titel" | "zweit";

/**
 * Cache-Profil von /ort-foto, wenn Google für den gespeicherten Namen kein Bild liefert (Plan Fingerabdruck S5b, M1/K2/K3):
 * seit S4 höchstens 1 Stunde (vorher 1–2 Tage). Unter dem Kennungs-Schlüssel würde ein langer Fehlschlag sonst einen neuen,
 * gültigen Namen derselben Kennung verdecken; ein totes Bild fragt Google höchstens einmal je Stunde und Rolle, bis der
 * tägliche Job es als „lädt nicht mehr“ markiert (danach 404 ohne Google-Abruf). Next verlangt expire > revalidate.
 */
export const FEHLSCHLAG_PROFIL = { stale: 60, revalidate: 300, expire: 3600 } as const;
export type Quelle = { eigenes: string | null; google: string | null; kennung: string | null };
const KENNUNG = /^[A-Za-z0-9_-]{8,200}$/;

/** Welches Foto gilt gerade für die Rolle? Eigenes Bild, sonst gültiger Google-Fotoname (mit Kennung), sonst keins. */
export function rollenQuelle(ort: DddOrt | null | undefined, rolle: Rolle): Quelle {
  if (!ort) return { eigenes: null, google: null, kennung: null };
  if (rolle === "zweit") return zweitBildQuelle(ort);
  if (ort.bild_url && !ort.bild_url.includes("key=")) return { eigenes: ort.bild_url, google: null, kennung: null };
  const foto = ort.extras?.google_foto as { name?: unknown; kennung?: unknown } | undefined;
  const google = typeof foto?.name === "string" && FOTO_NAME.test(foto.name) ? foto.name : null;
  const kennung = google && typeof foto?.kennung === "string" && KENNUNG.test(foto.kennung) ? foto.kennung : null;
  return { eigenes: null, google, kennung };
}

/**
 * Cache-Schlüssel eines Fotos – nur aus Serverdaten, nie aus der URL (?v= zählt nicht; so kann niemand von außen neue
 * Einträge und damit Google-Abrufe erzwingen, Cursor-Prüfung 16.11.2026). Eigenes Bild: seine Adresse; Google-Foto:
 * die Kennung (S5b), ohne Kennung oder mit Schalter aus der Name. Ein getauschtes Foto hat eine andere Kennung und damit
 * sofort einen eigenen Eintrag.
 */
export function cacheSchluessel(q: Quelle): string | null {
  if (q.eigenes) return `eigen:${q.eigenes}`;
  if (!q.google) return null;
  return FOTO_CACHE_JE_KENNUNG && q.kennung ? `kennung:${q.kennung}` : `name:${q.google}`;
}

