"use client";
// Liste „Alle großen Events, Monat für Monat“ auf /ausblick (Plan docs/plan-search-console-befunde-2026-12-29.md,
// Schritt 7, E9). Der Server berechnet je Karte nur die angezeigten Texte und Pfade (kartenDaten), diese Komponente
// rendert daraus dieselben Karten wie EventKarte. So stehen in den Seitendaten rund 400 kleine Datensätze statt
// 400 gerenderter Karten-Bäume; das HTML ist unverändert (Server-Rendering wie bisher, Filter über data-monat und
// data-kategorie in components/ausblick-filter.tsx).
import { KarteAnsicht, type KartenDaten } from "./karten";

export type AusblickListenMonat = {
  schluessel: string;
  monat: string;
  karten: (KartenDaten & { grund?: string })[];
};

export function AusblickListe({ monate, ueberschrift }: { monate: AusblickListenMonat[]; ueberschrift: "h2" | "h3" }) {
  // Mit Abschnittsüberschrift darüber sind die Monate h3 (Plan Ausblick-Highlights 7b U6)
  const Ueberschrift = ueberschrift;
  return monate.map((g) => (
    <section key={g.schluessel} className="sektion" aria-labelledby={`ab-${g.schluessel}`} data-monat={g.schluessel}>
      <div className="sektionskopf">
        <Ueberschrift className="d" id={`ab-${g.schluessel}`}>{g.monat}</Ueberschrift>
      </div>
      <div className="raster" role="list">
        {g.karten.map(({ grund, ...d }) => (
          <KarteAnsicht key={d.id} d={d} variante="grid" mitKategorie grund={grund} />
        ))}
      </div>
    </section>
  ));
}
