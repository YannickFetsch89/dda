"use client";
// Konto-Hinweis als Blatt von unten (Plan docs/plan-app-erlebnis-2026-12-14.md, E9–E11; Text freigegeben 15.12.2026).
// Erscheint nur in der App direkt nach der Startanimation (components/startanimation.tsx entscheidet, ob er fällig ist).
// Schließen: „Später“, Tippen daneben, nach unten Wischen oder Escape. Der Punkt „Erinnerung an deine Events“ kommt erst
// mit Push (Schritt 5).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent as ZeigerEreignis } from "react";
import { Icon } from "./karten";
import { kontoHinweisZiel } from "@/lib/konto-hinweis";

const VORTEILE = [
  { icon: "bookmark", text: "Merkliste auf all deinen Geräten" },
  { icon: "auto_awesome", text: "Tipps nach deinen Interessen" },
];
const WISCH_SCHWELLE = 80;
const SCHLIESSEN_MS = 220;

export default function KontoHinweis({ onEnde }: { onEnde: () => void }) {
  const pfad = usePathname() ?? "/";
  const [offen, setOffen] = useState(false);
  const [zug, setZug] = useState(0);
  const start = useRef<number | null>(null);
  const zu = useRef(false);
  const erster = useRef<HTMLAnchorElement>(null);

  // Einblenden im nächsten Bild (Übergang), Fokus auf den Hauptknopf
  useEffect(() => {
    const r = requestAnimationFrame(() => {
      setOffen(true);
      erster.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(r);
  }, []);

  function schliessen() {
    if (zu.current) return;
    zu.current = true;
    setOffen(false);
    setZug(0);
    setTimeout(onEnde, SCHLIESSEN_MS);
  }

  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") schliessen();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  });

  function runter(e: ZeigerEreignis<HTMLDivElement>) {
    start.current = e.clientY;
  }
  function ziehen(e: ZeigerEreignis<HTMLDivElement>) {
    if (start.current !== null) setZug(Math.max(0, e.clientY - start.current));
  }
  function los() {
    if (start.current === null) return;
    start.current = null;
    if (zug > WISCH_SCHWELLE) schliessen();
    else setZug(0);
  }

  return (
    <div className={offen ? "konto-blatt is-offen" : "konto-blatt"}>
      <div className="konto-blatt__hinter" onClick={schliessen} aria-hidden />
      <div
        className="konto-blatt__blatt"
        role="dialog"
        aria-modal="true"
        aria-labelledby="konto-blatt-titel"
        style={zug ? { transform: `translateY(${zug}px)`, transition: "none" } : undefined}
        onPointerDown={runter}
        onPointerMove={ziehen}
        onPointerUp={los}
        onPointerCancel={los}
      >
        <div className="konto-blatt__griff" aria-hidden />
        <h2 id="konto-blatt-titel" className="konto-blatt__titel">Düsseldorf noch persönlicher</h2>
        <p className="konto-blatt__unter">mit deinem eigenen Account – kostenlos</p>
        <ul className="konto-blatt__vorteile">
          {VORTEILE.map((v) => (
            <li key={v.icon}>
              <span className="konto-blatt__symbol"><Icon name={v.icon} /></span>
              {v.text}
            </li>
          ))}
        </ul>
        <div className="konto-blatt__knoepfe">
          <Link ref={erster} href={kontoHinweisZiel(true, pfad)} className="btn btn--gold" onClick={schliessen}>
            Account erstellen
          </Link>
          <Link href={kontoHinweisZiel(false, pfad)} className="btn btn--outline" onClick={schliessen}>
            Ich habe schon einen
          </Link>
          <button type="button" className="konto-blatt__spaeter" onClick={schliessen}>Später</button>
        </div>
      </div>
    </div>
  );
}
