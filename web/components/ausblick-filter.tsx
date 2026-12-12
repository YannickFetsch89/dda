"use client";
// Kategorie-Filter für /ausblick im Browser (Plan Sitemap-Indexierung 6a): Chips bleiben echte Links (ohne JavaScript
// die volle Seite), mit JavaScript setzt ein Klick nur data-filter am Container und schreibt ?kategorie= per
// history.replaceState zurück. Die Liste selbst kommt als children vom Server und wird nur einmal ausgeliefert.
import { useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { AUSBLICK_FILTER_EREIGNIS, filterAusSuche, filterHref } from "@/lib/ausblick-filter";

function abonnieren(neu: () => void): () => void {
  window.addEventListener("popstate", neu);
  window.addEventListener(AUSBLICK_FILTER_EREIGNIS, neu);
  return () => {
    window.removeEventListener("popstate", neu);
    window.removeEventListener(AUSBLICK_FILTER_EREIGNIS, neu);
  };
}

export function AusblickFilter({ pfad, kategorien, gesamt, children }: {
  pfad: string;
  kategorien: { slug: string; name: string; anzahl: number }[];
  gesamt: number;
  children: ReactNode;
}) {
  // Server und erstes Rendern: ohne Filter (gleiches HTML); danach aus location.search
  const suche = useSyncExternalStore(abonnieren, () => window.location.search, () => "");
  const aktiv = filterAusSuche(suche, kategorien.map((k) => k.slug));

  const waehlen = (kategorie?: string) => (ev: MouseEvent<HTMLAnchorElement>) => {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button !== 0) return; // neuer Tab bleibt ein Link
    ev.preventDefault();
    window.history.replaceState(window.history.state, "", filterHref(pfad, kategorie));
    window.dispatchEvent(new Event(AUSBLICK_FILTER_EREIGNIS));
  };

  return (
    <>
      {kategorien.length > 1 && (
        <nav className="chip-wolke ausblick-filter" aria-label="Kategorie wählen">
          <a href={pfad} className="chip" aria-current={!aktiv ? "true" : undefined} onClick={waehlen()}>
            Alle <small>{gesamt}</small>
          </a>
          {kategorien.map((k) => (
            <a key={k.slug} href={filterHref(pfad, k.slug)} className="chip" aria-current={k.slug === aktiv ? "true" : undefined} onClick={waehlen(k.slug)}>
              {k.name} <small>{k.anzahl}</small>
            </a>
          ))}
        </nav>
      )}
      <div className="ausblick-liste" data-filter={aktiv ?? ""}>
        {children}
      </div>
    </>
  );
}
