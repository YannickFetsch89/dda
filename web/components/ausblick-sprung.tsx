"use client";
// Sprungleiste des zweigeteilten Ausblicks (Plan docs/plan-ausblick-highlights-2026-12-18.md, 7b U4): klebt unter dem
// Seitenkopf bzw. der klebenden Kategorie-Leiste, springt zu den Highlights oder zur Liste und hebt den Teil hervor,
// der gerade im Bild ist. Ohne JavaScript bleiben es Anker-Links.
import { useEffect, useRef, useState } from "react";

export type SprungZiel = { id: string; text: string };

/**
 * Setzt --hl-oben am Eltern-Element (der Seite): Unterkante der Kategorie-Leiste, wenn sie klebt (Handy), sonst
 * nichts (dann gilt --kleben-oben). Darunter kleben Sprungleiste und Highlights-Leiste.
 */
function useLeistenHoehe(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const ziel = ref.current?.parentElement;
    const nav = document.getElementById("katleiste");
    if (!ziel || !nav) return;
    const messen = () => {
      const stil = getComputedStyle(nav);
      if (stil.position !== "sticky" || nav.classList.contains("is-offen")) {
        if (stil.position !== "sticky") ziel.style.removeProperty("--hl-oben");
        return;
      }
      const oben = (parseFloat(stil.top) || 0) + nav.getBoundingClientRect().height;
      ziel.style.setProperty("--hl-oben", `${Math.round(oben)}px`);
    };
    messen();
    const ro = new ResizeObserver(messen);
    ro.observe(nav);
    window.addEventListener("resize", messen);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", messen);
    };
  }, [ref]);
}

export function AusblickSprung({ ziele }: { ziele: SprungZiel[] }) {
  const ref = useRef<HTMLElement>(null);
  const [aktiv, setAktiv] = useState(ziele[0]?.id);
  useLeistenHoehe(ref);

  // Aktiv ist der letzte Teil, dessen Anfang schon über der Bildmitte liegt (beim Laden: der erste)
  useEffect(() => {
    const teile = ziele.map((z) => document.getElementById(z.id)).filter((el): el is HTMLElement => !!el);
    if (!teile.length) return;
    let wartet = false;
    const pruefen = () => {
      wartet = false;
      const mitte = window.innerHeight * 0.45;
      let id = teile[0].id;
      for (const t of teile) if (t.getBoundingClientRect().top <= mitte) id = t.id;
      setAktiv(id);
    };
    const beimScrollen = () => {
      if (wartet) return;
      wartet = true;
      window.requestAnimationFrame(pruefen);
    };
    pruefen();
    window.addEventListener("scroll", beimScrollen, { passive: true });
    window.addEventListener("resize", beimScrollen);
    return () => {
      window.removeEventListener("scroll", beimScrollen);
      window.removeEventListener("resize", beimScrollen);
    };
  }, [ziele]);

  return (
    <nav className="ab-sprung" aria-label="Seitenbereiche" ref={ref}>
      <div className="container">
        {ziele.map((z) => (
          <a key={z.id} href={`#${z.id}`} aria-current={z.id === aktiv ? "true" : undefined}>
            {z.text}
          </a>
        ))}
      </div>
    </nav>
  );
}
