// Saison- und Freigabe-Schalter der Guides für Links aus freiem Inhalt (Magazin-Markdown, Guide-Kasten, Stadtereignis-Band).
// Eigene Datei, damit Tests den Schalter in @/lib/schalter ersetzen können. Cursor WM-1/WM-2 (Saisonende 02.01.2027):
// Die Seiten bleiben nach Plan E10 erreichbar; nur die Verweise darauf entfallen, solange der Schalter aus ist.
import { SPIELPLAETZE_VERLINKT, WEIHNACHTSMAERKTE_VERLINKT } from "@/lib/schalter";

/**
 * Zeigt ein Link auf einen Guide, der gerade nicht verlinkt wird? (Weihnachtsmärkte: Hub, Details, Altpfad.) Nimmt
 * interne Pfade und absolute Adressen der eigenen Domain (https://diesdas.events/…, auch www; Cursor WM-5).
 */
export function guideGesperrt(adresse: string): boolean {
  const eigen = /^https:\/\/(www\.)?diesdas\.events(?=[/?#]|$)/i.exec(adresse);
  const pfad = eigen ? adresse.slice(eigen[0].length) || "/" : adresse;
  if (!pfad.startsWith("/")) return false;
  const p = pfad.split(/[?#]/)[0];
  const unter = (wurzel: string) => p === wurzel || p.startsWith(`${wurzel}/`);
  if (!WEIHNACHTSMAERKTE_VERLINKT && (unter("/guides/weihnachtsmaerkte") || unter("/weihnachtsmaerkte"))) return true;
  if (!SPIELPLAETZE_VERLINKT && unter("/guides/spielplaetze")) return true;
  return false;
}
