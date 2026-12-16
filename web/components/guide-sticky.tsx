"use client";
// Kompakte Filterleiste (Design-Ansicht 15): erscheint oben fixiert, sobald die große Filterleiste
// aus dem Bild gescrollt ist. Zeigt Typ-Tabs, aktive Filter als Chips mit ×, "Filter"-Button
// (springt zurück zur vollständigen Leiste) und die Sortierung.
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

export interface StickyLink {
  label: string;
  href: string;
  aktiv?: boolean;
  icon?: string;
}

/**
 * Soll die kompakte Leiste zu sehen sein? Ja, sobald die Unterkante der großen Filterleiste die Unterkante der klebenden
 * Leisten (`oben`) erreicht. null = nicht entscheidbar (große Leiste ohne Layout, z. B. in einer von Next versteckt
 * gehaltenen Seite mit display: none) – dann bleibt der Zustand, wie er ist (Cursor-Prüfung 2, Befund 2). Für Tests.
 */
export function kompaktZeigen(ziel: { bottom: number; height: number }, oben: number): boolean | null {
  if (ziel.height <= 0) return null;
  return ziel.bottom <= oben;
}

/** Scrollziel des Knopfs „Filter“: große Leiste 8 px unter den klebenden Leisten (`oben`). Für Tests. */
export function filterSprungZiel(zielOben: number, scrollY: number, oben: number): number {
  return Math.max(0, zielOben + scrollY - oben - 8);
}

export function GuideSticky({
  zielId,
  typen,
  chips,
  sortLabel,
  sortOptionen,
  ansichten = [],
}: {
  zielId: string;
  typen: StickyLink[];
  chips: StickyLink[];
  sortLabel: string;
  sortOptionen: StickyLink[];
  ansichten?: StickyLink[];
}) {
  const [sichtbar, setSichtbar] = useState(false);
  const leiste = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ziel = document.getElementById(zielId);
    if (!ziel) return;
    // Erscheinen, sobald die große Leiste hinter den klebenden Leisten verschwindet, nicht erst am oberen Rand.
    // Deren Unterkante ist die eigene top-Kante (--kleben-oben …); sie wird bei jedem Prüfen neu gelesen, weil der
    // obere Rand der App (env(safe-area-inset-top)) auf iOS erst nach dem Laden kommt.
    let bild = 0;
    const pruefen = () => {
      bild = 0;
      const oben = leiste.current ? parseFloat(getComputedStyle(leiste.current).top) || 0 : 0;
      const zeigen = kompaktZeigen(ziel.getBoundingClientRect(), oben);
      if (zeigen !== null) setSichtbar(zeigen);
    };
    const planen = () => {
      if (!bild) bild = requestAnimationFrame(pruefen);
    };
    window.addEventListener("scroll", planen, { passive: true });
    window.addEventListener("resize", planen);
    pruefen();
    return () => {
      window.removeEventListener("scroll", planen);
      window.removeEventListener("resize", planen);
      if (bild) cancelAnimationFrame(bild);
    };
  }, [zielId]);

  const zurFilterleiste = () => {
    const ziel = document.getElementById(zielId);
    if (!ziel) return;
    // Die große Leiste soll unter den klebenden Leisten (Kopf/EVENTS-GUIDES, Empfehlungsleiste) stehen: deren Unterkante
    // ist genau die obere Kante dieser Leiste (top: --kleben-oben …, Plan App-Erlebnis 2b)
    const oben = leiste.current ? parseFloat(getComputedStyle(leiste.current).top) || 0 : 0;
    window.scrollTo({ top: filterSprungZiel(ziel.getBoundingClientRect().top, window.scrollY, oben), behavior: "smooth" });
    // Der Knopf wird gleich inert (Leiste verschwindet) – Fokus in die große Filterleiste mitnehmen
    ziel.focus({ preventScroll: true });
  };

  return (
    <div ref={leiste} className={`gd-sticky ${sichtbar ? "gd-sticky--an" : ""}`} aria-hidden={!sichtbar} inert={!sichtbar}>
      <div className="gd-sticky__innen container">
        <div className="gd-sticky__typen">
          {typen.map((t) => (
            <Link key={t.label} href={t.href} scroll={false} className={`gd-chip ${t.aktiv ? "gd-chip--an" : ""}`} aria-current={t.aktiv || undefined}>
              {t.icon && <span className="icon" aria-hidden data-icon={t.icon} />}
              {t.label}
            </Link>
          ))}
        </div>
        {chips.length > 0 && <span className="gd-trenner gd-trenner--hoch" aria-hidden />}
        <div className="gd-sticky__chips">
          {chips.map((c) => (
            <Link key={c.label} href={c.href} scroll={false} className="gd-chip gd-chip--an gd-chip--entfernen" aria-label={`Filter ${c.label} entfernen`}>
              {c.label}
              <span className="icon" aria-hidden data-icon="close" />
            </Link>
          ))}
        </div>
        <button type="button" className="gd-filterknopf" onClick={zurFilterleiste}>
          <span className="icon" aria-hidden data-icon="tune" />
          Filter
          {chips.length > 0 && <span className="gd-filterknopf__zahl">{chips.length}</span>}
        </button>
        <details className="gd-sort gd-sticky__sort">
          <summary>
            <span className="icon muted" aria-hidden data-icon="sort" />
            <span className="gd-sort__label muted">Sortieren:</span>
            <b>{sortLabel}</b>
            <span className="icon" aria-hidden data-icon="expand_more" />
          </summary>
          <div className="gd-menue gd-menue--rechts">
            {sortOptionen.map((s) => (
              <Link key={s.label} href={s.href} scroll={false} className={s.aktiv ? "is-aktiv" : ""}>{s.label}</Link>
            ))}
          </div>
        </details>
        {ansichten.length > 0 && (
          <div className="gd-umschalter gd-sticky__ansicht" role="group" aria-label="Ansicht">
            {ansichten.map((a) => (
              <Link key={a.label} href={a.href} scroll={false} className={a.aktiv ? "is-aktiv" : ""} aria-current={a.aktiv || undefined}>
                {a.icon && <span className="icon" aria-hidden data-icon={a.icon} />}
                <span className="gd-umschalter__label">{a.label}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
