"use client";
// Dünner Ladebalken oben beim Seitenwechsel (Plan App-Erlebnis U7, App und Website). Next.js meldet keine
// Navigationsereignisse: Der Balken startet beim Klick auf einen eigenen Link bzw. bei Zurück/Vor und endet, sobald
// sich Pfad oder Suchparameter geändert haben. Notausgang nach 10 s. Sprünge innerhalb der Seite (#…), neue Tabs,
// Downloads und fremde Adressen starten ihn nicht.
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

/** Startet ein Klick auf diesen Link einen Seitenwechsel innerhalb der Website? Reine Funktion für Tests. */
export function linkWechseltSeite(
  link: { href: string; target: string; download: boolean },
  jetzt: string,
  taste: { button: number; ctrl: boolean; meta: boolean; shift: boolean; alt: boolean },
): boolean {
  if (taste.button !== 0 || taste.ctrl || taste.meta || taste.shift || taste.alt) return false;
  if (link.download || (link.target && link.target !== "_self")) return false;
  let ziel: URL;
  let hier: URL;
  try {
    hier = new URL(jetzt);
    ziel = new URL(link.href, hier);
  } catch {
    return false;
  }
  if (ziel.origin !== hier.origin) return false;
  return ziel.pathname + ziel.search !== hier.pathname + hier.search;
}

/** Vergleichswert für „andere Seite“: Pfad und Suchparameter ohne Sprungmarke. Reine Funktion für Tests. */
export function seitenStand(pfad: string, suche: string): string {
  return `${pfad}?${new URLSearchParams(suche).toString()}`;
}

/** Liegt der angeklickte Knopf (Herz, Teilen …) innerhalb des Links? Dann kein Seitenwechsel. Reine Funktion für Tests. */
export function knopfImLink(ziel: { closest(s: string): unknown } | null, link: { contains(x: never): boolean }): boolean {
  const knopf = ziel?.closest("button, input, select, textarea, summary, label");
  return !!knopf && link.contains(knopf as never);
}

function Balken() {
  const pfad = usePathname();
  const suche = useSearchParams();
  const [zustand, setZustand] = useState<"aus" | "laeuft" | "fertig">("aus");
  const frist = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stand = seitenStand(pfad, suche.toString());
  const letzterStand = useRef(stand);

  useEffect(() => {
    // Zurück/Vor: nur, wenn sich mehr als die Sprungmarke ändert (sonst lief der Balken bis zum Notausgang,
    // Cursor-Prüfung 4, Befund 1)
    const zurueck = () => {
      if (seitenStand(location.pathname, location.search) !== letzterStand.current) starten();
    };
    const starten = () => {
      setZustand("laeuft");
      clearTimeout(frist.current);
      frist.current = setTimeout(() => setZustand("aus"), 10_000);
    };
    const klick = (e: MouseEvent) => {
      const ziel = e.target as Element | null;
      const a = ziel?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      // Knopf in einer Link-Kachel (z. B. Herz zum Merken): kein Seitenwechsel
      if (knopfImLink(ziel, a)) return;
      const taste = { button: e.button, ctrl: e.ctrlKey, meta: e.metaKey, shift: e.shiftKey, alt: e.altKey };
      if (linkWechseltSeite({ href: a.href, target: a.target, download: a.hasAttribute("download") }, location.href, taste)) starten();
    };
    // Capture-Phase: Next.js' Link verhindert den Standard-Klick (Navigation im Browser), danach wäre er nicht mehr
    // vom Fall „kein Seitenwechsel“ zu unterscheiden. Fremde Adressen (App-Brücke) schließt linkWechseltSeite aus.
    document.addEventListener("click", klick, true);
    window.addEventListener("popstate", zurueck);
    return () => {
      document.removeEventListener("click", klick, true);
      window.removeEventListener("popstate", zurueck);
      clearTimeout(frist.current);
    };
  }, []);

  useEffect(() => {
    if (letzterStand.current === stand) return;
    letzterStand.current = stand;
    clearTimeout(frist.current);
    // Abschließen und kurz danach ausblenden
    frist.current = setTimeout(() => setZustand((z) => (z === "aus" ? z : "fertig")), 0);
    const weg = setTimeout(() => setZustand((z) => (z === "fertig" ? "aus" : z)), 400);
    return () => clearTimeout(weg);
  }, [stand]);

  return <div className={`ladebalken ladebalken--${zustand}`} aria-hidden />;
}

export function Ladebalken() {
  return (
    <Suspense fallback={null}>
      <Balken />
    </Suspense>
  );
}
