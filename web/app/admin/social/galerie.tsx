"use client";
// Social-Admin: Folien groß ansehen wie in einer Bildergalerie (Wunsch des Auftraggebers 10.12.2026).
// Klick auf eine Folie öffnet sie groß; Pfeile (Knöpfe oder Tastatur ←/→) wechseln, Esc oder Klick daneben schließt.
import { useEffect, useRef, type CSSProperties } from "react";

export interface GalerieBild {
  src: string;
  titel: string;
}

const KNOPF: CSSProperties = {
  position: "absolute",
  top: "50%",
  transform: "translateY(-50%)",
  width: 52,
  height: 52,
  borderRadius: 999,
  border: "none",
  background: "rgba(255,255,255,0.9)",
  color: "#111",
  fontSize: 28,
  lineHeight: 1,
  cursor: "pointer",
};

export function Galerie({ bilder, index, setIndex }: { bilder: GalerieBild[]; index: number | null; setIndex: (i: number | null) => void }) {
  const rahmen = useRef<HTMLDivElement>(null);
  const offen = index !== null && index >= 0 && index < bilder.length;
  const anzahl = bilder.length;

  useEffect(() => {
    if (!offen) return;
    rahmen.current?.focus();
    // Seite dahinter nicht mitscrollen
    const alt = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = alt;
    };
  }, [offen]);

  if (!offen) return null;
  const i = index;
  const gehe = (r: -1 | 1) => setIndex((i + r + anzahl) % anzahl);
  const bild = bilder[i];

  return (
    <div
      ref={rahmen}
      role="dialog"
      aria-modal="true"
      aria-label={`Folie ${i + 1} von ${anzahl}`}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") setIndex(null);
        else if (e.key === "ArrowLeft" && anzahl > 1) gehe(-1);
        else if (e.key === "ArrowRight" && anzahl > 1) gehe(1);
        else return;
        e.preventDefault();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setIndex(null);
      }}
      style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.88)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, outline: "none" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- Vorschau aus der Admin-Route bzw. dem Schnappschuss */}
      <img src={bild.src} alt={bild.titel} style={{ maxWidth: "min(92vw, 1080px)", maxHeight: "84vh", objectFit: "contain", borderRadius: 8, background: "#222" }} />
      <div style={{ color: "#fff", fontSize: 14, textAlign: "center", maxWidth: "90vw" }}>
        {i + 1} / {anzahl} · {bild.titel}
      </div>
      {anzahl > 1 ? (
        <>
          <button type="button" aria-label="vorige Folie" onClick={() => gehe(-1)} style={{ ...KNOPF, left: 16 }}>
            ‹
          </button>
          <button type="button" aria-label="nächste Folie" onClick={() => gehe(1)} style={{ ...KNOPF, right: 16 }}>
            ›
          </button>
        </>
      ) : null}
      <button type="button" aria-label="schließen" onClick={() => setIndex(null)} style={{ ...KNOPF, top: 36, right: 16, transform: "none", width: 44, height: 44, fontSize: 22 }}>
        ×
      </button>
    </div>
  );
}
