"use client";
// Konto-Hinweis als Blatt von unten (Plan docs/plan-app-erlebnis-2026-12-14.md, E9–E11; Text freigegeben 15.12.2026,
// dritter Vorteil „Tickets“ und Gestaltung „Variante G“ vom Auftraggeber gewählt, Vorlage app/vorschau/konto-hinweis.vorlage.html).
// Erscheint nur in der App direkt nach der Startanimation (components/startanimation.tsx entscheidet, ob er fällig ist).
// Schließen: „Später“, Tippen daneben, nach unten Wischen oder Escape. Modal: Das Blatt hängt per Portal direkt in <body>,
// alles andere in <body> ist solange `inert` (Fokusfalle, Cursor-Prüfung 5 Befund 2). Der Punkt „Erinnerung an deine Events“ kommt erst
// mit Push (Schritt 5).
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type PointerEvent as ZeigerEreignis } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./karten";
import { kontoHinweisZiel } from "@/lib/konto-hinweis";
import { katStil } from "@/lib/kategorien";

const VORTEILE = [
  { icon: "bookmark", text: "Merkliste auf all deinen Geräten" },
  { icon: "auto_awesome", text: "Tipps nach deinen Interessen" },
  { icon: "confirmation_number", text: "Tickets noch einfacher kaufen" },
];

/** Schwebende Kategorie-Kreise um das goldene Herz: Lage in % der Breite, Größe in px, Versatz der Schwebe-Bewegung */
const WOLKE = [
  { k: "musik", icon: "music_note", links: 14.4, oben: 12, groesse: 44, verz: -0.4 },
  { k: "kultur", icon: "theater_comedy", links: 23, oben: 70, groesse: 38, verz: -1.6 },
  { k: "food", icon: "ramen_dining", links: 62.5, oben: 6, groesse: 40, verz: -2.1 },
  { k: "nightlife", icon: "nightlife", links: 67.2, oben: 64, groesse: 44, verz: -1 },
  { k: "familie", icon: "family_restroom", links: 3.6, oben: 56, groesse: 34, verz: -2.6 },
  { k: "outdoor", icon: "park", links: 79.5, oben: 22, groesse: 32, verz: -0.9 },
];
const WISCH_SCHWELLE = 80;
/** So lange gleitet das Blatt beim Schließen nach unten (CSS-Transition 0,45 s), erst dann aushängen (Cursor-Prüfung 6, Befund 1) */
const SCHLIESSEN_MS = 450;

export default function KontoHinweis({ onEnde }: { onEnde: () => void }) {
  const pfad = usePathname() ?? "/";
  const [offen, setOffen] = useState(false);
  const [zug, setZug] = useState(0);
  const start = useRef<number | null>(null);
  const zu = useRef(false);
  const erster = useRef<HTMLAnchorElement>(null);
  const wurzel = useRef<HTMLDivElement>(null);
  const schliessenRef = useRef<() => void>(() => {});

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
    const ruhig = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    setTimeout(onEnde, ruhig ? 0 : SCHLIESSEN_MS);
  }

  // Aktuelle Schließen-Funktion für den einmal gebundenen Escape-Hörer (nach dem Rendern setzen, nicht währenddessen)
  useEffect(() => {
    schliessenRef.current = schliessen;
  });

  // Escape schließt; einmal gebunden (Cursor-Prüfung 5 Befund 3)
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") schliessenRef.current();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, []);

  // Hintergrund unbedienbar, solange das Blatt offen ist; danach genau die Elemente wieder frei, die wir gesperrt haben
  useEffect(() => {
    const eigenes = wurzel.current;
    const gesperrt = Array.from(document.body.children).filter(
      (el): el is HTMLElement => el instanceof HTMLElement && el !== eigenes && !el.inert,
    );
    gesperrt.forEach((el) => (el.inert = true));
    return () => gesperrt.forEach((el) => (el.inert = false));
  }, []);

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

  // Wird nur im Browser geladen (next/dynamic ohne SSR); die Abfrage sichert trotzdem gegen Server-Rendern ab
  if (typeof document === "undefined") return null;
  return createPortal(
    <div ref={wurzel} className={offen ? "konto-blatt is-offen" : "konto-blatt"}>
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
        <div className="konto-blatt__wolke" aria-hidden>
          {WOLKE.map((w) => (
            <span
              key={w.k}
              className="konto-blatt__kreis"
              style={{ ...katStil(w.k), left: `${w.links}%`, top: w.oben, width: w.groesse, height: w.groesse, animationDelay: `${w.verz}s` }}
            >
              <Icon name={w.icon} />
            </span>
          ))}
          <span className="konto-blatt__herz"><Icon name="favorite" /></span>
        </div>
        <h2 id="konto-blatt-titel" className="konto-blatt__titel">Düsseldorf noch <em>persönlicher</em></h2>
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
          <Link href={kontoHinweisZiel(false, pfad)} className="konto-blatt__anmelden" onClick={schliessen}>
            Ich habe schon einen – <b>Anmelden</b>
          </Link>
          <button type="button" className="konto-blatt__spaeter" onClick={schliessen}>Später</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
