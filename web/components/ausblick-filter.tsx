"use client";
// Filter für /ausblick im Browser (Plan Sitemap-Indexierung 6a; seit Plan Ausblick-Highlights 7b U10 mit
// Mehrfachauswahl): zwei Chip-Zeilen, Kategorien und Monate. Chips bleiben echte Links (ohne JavaScript die volle Seite),
// mit JavaScript schreibt ein Klick die Auswahl per history.replaceState in die Adresse, und die Komponente blendet
// Karten (data-kategorie) und Monate (data-monat) der vom Server gelieferten Liste aus. Die Liste kommt als children
// und wird nur einmal ausgeliefert.
import { Fragment, useEffect, useLayoutEffect, useRef, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import {
  AUSBLICK_FILTER_EREIGNIS,
  auswahlAusSuche,
  auswahlHref,
  bereinigen,
  filterWaehlen,
  kategorieZahlen,
  klickAbfangen,
  monatChipText,
  monatZahlen,
  sichtbar,
  umschalten,
  type FilterAuswahl,
  type FilterMonat,
} from "@/lib/ausblick-filter";

function abonnieren(neu: () => void): () => void {
  window.addEventListener("popstate", neu);
  window.addEventListener(AUSBLICK_FILTER_EREIGNIS, neu);
  return () => {
    window.removeEventListener("popstate", neu);
    window.removeEventListener(AUSBLICK_FILTER_EREIGNIS, neu);
  };
}

export function AusblickFilter({ pfad, kategorien, monate, children }: {
  pfad: string;
  /** Angebotene Kategorien in Anzeige-Reihenfolge */
  kategorien: { slug: string; name: string }[];
  /** Monate der Liste mit Karten je Kategorie (Monats-Chips und Zahlen, U10) */
  monate: FilterMonat[];
  children: ReactNode;
}) {
  const listeRef = useRef<HTMLDivElement>(null);
  const slugs = kategorien.map((k) => k.slug);
  const schluessel = monate.map((m) => m.schluessel);
  // Server und erstes Rendern: ohne Filter (gleiches HTML); danach aus location.search
  const suche = useSyncExternalStore(abonnieren, () => window.location.search, () => "");
  const auswahl = bereinigen(auswahlAusSuche(suche, slugs, schluessel), monate);
  const kZahlen = kategorieZahlen(monate, auswahl.monate);
  const mZahlen = monatZahlen(monate, auswahl.kategorien);
  const auswahlText = `${auswahl.kategorien.join(",")}|${auswahl.monate.join(",")}`;

  // Adresse an die bereinigte Auswahl angleichen, wenn eine geladene Adresse unbekannte oder unverträgliche Werte
  // enthält (Cursor-Prüfung Feinschliff, Befund 2); ohne Ereignis, die Auswahl selbst ändert sich dadurch nicht
  const soll = auswahlHref(pfad, auswahl);
  useEffect(() => {
    if (suche && `${pfad}${suche}` !== soll) window.history.replaceState(window.history.state, "", soll + window.location.hash);
  }, [suche, pfad, soll]);

  // Karten und Monate der Liste aus- und einblenden (nur im Browser; ohne Auswahl alles sichtbar). Layout-Effekt:
  // ausgeblendet vor dem Zeichnen, damit die volle Liste nach der Hydration nicht kurz aufblitzt (Cursor-Hinweis)
  useLayoutEffect(() => {
    const liste = listeRef.current;
    if (!liste) return;
    const [k, m] = auswahlText.split("|");
    const a: FilterAuswahl = { kategorien: k ? k.split(",") : [], monate: m ? m.split(",") : [] };
    liste.querySelectorAll<HTMLElement>("[data-monat]").forEach((sektion) => {
      const monat = sektion.dataset.monat ?? "";
      let eine = false;
      sektion.querySelectorAll<HTMLElement>("[data-kategorie]").forEach((karte) => {
        const an = sichtbar(a, karte.dataset.kategorie ?? "", monat);
        karte.style.display = an ? "" : "none";
        eine ||= an;
      });
      sektion.style.display = eine ? "" : "none";
    });
  }, [auswahlText]);

  const setzen = (neu: FilterAuswahl) => (ev: MouseEvent<HTMLAnchorElement>) => {
    if (!klickAbfangen(ev)) return; // neuer Tab bleibt ein Link
    ev.preventDefault();
    filterWaehlen(window, pfad, bereinigen(neu, monate));
  };
  const mitKategorie = (slug?: string): FilterAuswahl => ({ ...auswahl, kategorien: slug ? umschalten(auswahl.kategorien, slug, slugs) : [] });
  const mitMonat = (m?: string): FilterAuswahl => ({ ...auswahl, monate: m ? umschalten(auswahl.monate, m, schluessel) : [] });
  const chip = (text: ReactNode, an: boolean, ziel: FilterAuswahl, anzahl?: number) => (
    <a href={auswahlHref(pfad, ziel)} className="chip" aria-current={an ? "true" : undefined} onClick={setzen(ziel)}>
      {text}
      {anzahl !== undefined && <small>{anzahl}</small>}
    </a>
  );
  const summe = (z: Map<string, number>) => [...z.values()].reduce((s, n) => s + n, 0);

  return (
    <>
      <nav className="chip-wolke ausblick-filter" aria-label="Filter">
        {kategorien.length > 1 && (
          <div className="ausblick-filter__zeile" role="group" aria-label="Kategorien">
            {chip("Alle", !auswahl.kategorien.length, mitKategorie(), summe(kZahlen))}
            {kategorien
              .filter((k) => (kZahlen.get(k.slug) ?? 0) > 0 || auswahl.kategorien.includes(k.slug))
              .map((k) => (
                <Fragment key={k.slug}>
                  {chip(k.name, auswahl.kategorien.includes(k.slug), mitKategorie(k.slug), kZahlen.get(k.slug) ?? 0)}
                </Fragment>
              ))}
          </div>
        )}
        {monate.length > 1 && (
          <div className="ausblick-filter__zeile" role="group" aria-label="Monate">
            {chip("Alle Monate", !auswahl.monate.length, mitMonat(), summe(mZahlen))}
            {monate
              .filter((m) => (mZahlen.get(m.schluessel) ?? 0) > 0)
              .map((m) => (
                <Fragment key={m.schluessel}>
                  {chip(monatChipText(m.schluessel), auswahl.monate.includes(m.schluessel), mitMonat(m.schluessel), mZahlen.get(m.schluessel))}
                </Fragment>
              ))}
          </div>
        )}
      </nav>
      <div className="ausblick-liste" ref={listeRef}>
        {children}
      </div>
    </>
  );
}
