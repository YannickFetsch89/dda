// Saison- und Freigabe-Schalter der Guides für Links aus freiem Inhalt (Magazin-Markdown, Guide-Kasten, Stadtereignis-Band).
// Eigene Datei, damit Tests den Schalter in @/lib/schalter ersetzen können. Cursor WM-1/WM-2 (Saisonende 02.01.2027):
// Die Seiten bleiben nach Plan E10 erreichbar; nur die Verweise darauf entfallen, solange der Schalter aus ist.
import { SPIELPLAETZE_VERLINKT, WEIHNACHTSMAERKTE_VERLINKT } from "@/lib/schalter";

/** Zeigt ein interner Pfad auf einen Guide, der gerade nicht verlinkt wird? (Weihnachtsmärkte: Hub, Details, Altpfad) */
export function guideGesperrt(pfad: string): boolean {
  const p = pfad.split(/[?#]/)[0];
  const unter = (wurzel: string) => p === wurzel || p.startsWith(`${wurzel}/`);
  if (!WEIHNACHTSMAERKTE_VERLINKT && (unter("/guides/weihnachtsmaerkte") || unter("/weihnachtsmaerkte"))) return true;
  if (!SPIELPLAETZE_VERLINKT && unter("/guides/spielplaetze")) return true;
  return false;
}
