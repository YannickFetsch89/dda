"use client";
// Rundgang durch die App (Plan docs/plan-app-erlebnis-2026-12-14.md, Abschnitt 2f, R1–R8; Entwurf
// docs/mockups/app-rundgang-2026-12-16.html). Willkommen, dann sechs Stationen direkt auf der Startseite: Abdunklung mit
// Loch über dem Ziel, goldener Rahmen, Blase mit Text. Gestartet von components/startanimation.tsx (erster Kaltstart oder
// Profil-Punkt). Hängt per Portal in <body>.
// Bedienen (R5): Nur Station „kategorien“ (wischen) und „herz“ (tippen) sind im Loch bedienbar, sonst sperren Flächen
// jedes Tippen – kein Seitenwechsel mitten im Rundgang. Bei „wischen“ fängt ein Hörer zusätzlich jedes Tippen auf Links
// und Knöpfe im Loch ab (Cursor-Prüfung 9, Befund 1), nur das Wischen bleibt. Escape = Überspringen, Tab bleibt im Dialog.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "./karten";
import { blaseLage, fettTeile, STATIONEN, type Rechteck, type Station } from "@/lib/rundgang";

/** Schwebende Kreise auf der Willkommensseite: Symbol, Hintergrund, Farbe, Lage in % , Größe in px, Versatz */
const KREISE = [
  { icon: "music_note", t: "#FDE6E8", d: "#A3202B", l: 8, o: 8, g: 58, v: -0.4 },
  { icon: "restaurant", t: "#FDEEE2", d: "#8A4A17", l: 72, o: 4, g: 54, v: -2.1 },
  { icon: "theater_comedy", t: "#EFE9F5", d: "#4E3369", l: 4, o: 62, g: 50, v: -1.6 },
  { icon: "toys", t: "#E4F4E5", d: "#2A6B2D", l: 80, o: 60, g: 46, v: -0.9 },
  { icon: "sports_bar", t: "#E3EDF3", d: "#2D5670", l: 24, o: 78, g: 40, v: -2.6 },
  { icon: "park", t: "#DFF2EF", d: "#17655C", l: 64, o: 80, g: 38, v: -1.2 },
];
/** Rand um das Ziel und Abstand der Blase */
const RAND = 6;
const ABSTAND = 14;
/** Pause nach Wischen bzw. Tippen, bevor es von selbst weitergeht */
const WISCH_PAUSE_MS = 900;
const TIPP_PAUSE_MS = 600;
/** So lange auf die Startseite warten (Start aus dem Profil) */
const WARTEN_MS = 5000;

/** Erstes sichtbares Ziel einer Station (Next hält verlassene Seiten versteckt im DOM) */
function zielFinden(s: Station): HTMLElement | null {
  const alle = Array.from(document.querySelectorAll<HTMLElement>(s.ziel));
  return alle.find((el) => !el.closest("[inert]") && el.getClientRects().length > 0) ?? null;
}

function appOben(): number {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--app-oben")) || 0;
}

function Fett({ text }: { text: string }) {
  return <>{fettTeile(text).map((t, i) => (t.fett ? <b key={i}>{t.text}</b> : <span key={i}>{t.text}</span>))}</>;
}

export default function Rundgang({ modus, onEnde }: { modus: "erst" | "profil"; onEnde: () => void }) {
  const [phase, setPhase] = useState<"willkommen" | "warten" | "stationen">("willkommen");
  const [liste, setListe] = useState<Station[]>([]);
  const [nr, setNr] = useState(0);
  const [rect, setRect] = useState<Rechteck | null>(null);
  const [lage, setLage] = useState({ top: -9999, unter: true, pfeil: 40 });
  const ziel = useRef<HTMLElement | null>(null);
  const blase = useRef<HTMLDivElement>(null);
  const loch = useRef<SVGRectElement>(null);
  const weiterKnopf = useRef<HTMLButtonElement>(null);
  const losKnopf = useRef<HTMLButtonElement>(null);
  const wurzel = useRef<HTMLDivElement>(null);
  const zu = useRef(false);
  const stand = useRef({ nr: 0, laenge: 0 });
  // Aktueller Stand für Zeitgeber und Hörer (vor allen anderen Effekten aktualisiert)
  useLayoutEffect(() => {
    stand.current = { nr, laenge: liste.length };
  }, [nr, liste]);

  const beenden = useCallback(() => {
    if (zu.current) return;
    zu.current = true;
    // Leiste wieder an den Anfang (Station 2 hat sie zu den Guides geschoben)
    document.querySelector<HTMLElement>("#katleiste .katleiste__inner")?.scrollTo({ left: 0 });
    onEnde();
  }, [onEnde]);

  const weiter = useCallback(() => {
    const { nr: n, laenge } = stand.current;
    if (n >= laenge - 1) beenden();
    else setNr(n + 1);
  }, [beenden]);

  // Stationen starten: auf die Startseite warten (Profil-Start wechselt erst dorthin), dann vorhandene Ziele sammeln
  const starten = useCallback(() => {
    setPhase("warten");
    const beginn = Date.now();
    const pruefen = () => {
      if (zu.current) return;
      const daDa = window.location.pathname === "/" && document.querySelector(STATIONEN[0].ziel);
      if (!daDa && Date.now() - beginn < WARTEN_MS) {
        window.setTimeout(pruefen, 100);
        return;
      }
      const vorhanden = STATIONEN.filter((s) => zielFinden(s));
      if (!vorhanden.length) {
        beenden();
        return;
      }
      setListe(vorhanden);
      setNr(0);
      setPhase("stationen");
    };
    pruefen();
  }, [beenden]);

  // Escape = Überspringen; Tab wandert nur zwischen den Knöpfen des Rundgangs (Cursor-Prüfung 9, Befund 3)
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        beenden();
        return;
      }
      if (e.key !== "Tab" || !wurzel.current) return;
      const knoepfe = Array.from(wurzel.current.querySelectorAll<HTMLButtonElement>("button"));
      if (!knoepfe.length) return;
      const i = knoepfe.indexOf(document.activeElement as HTMLButtonElement);
      const naechster = e.shiftKey ? (i <= 0 ? knoepfe.length - 1 : i - 1) : i === -1 || i === knoepfe.length - 1 ? 0 : i + 1;
      e.preventDefault();
      knoepfe[naechster].focus({ preventScroll: true });
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [beenden]);

  useEffect(() => {
    if (phase === "willkommen") losKnopf.current?.focus({ preventScroll: true });
  }, [phase]);

  // Station zeigen: Ziel suchen, ins Bild holen, messen; Lage folgt Scrollen und Drehen
  useLayoutEffect(() => {
    if (phase !== "stationen") return;
    const s = liste[nr];
    if (!s) return;
    const el = zielFinden(s);
    if (!el) {
      weiter();
      return;
    }
    ziel.current = el;
    if (s.nachOben) window.scrollTo({ top: 0, behavior: "instant" });
    else {
      const r = el.getBoundingClientRect();
      const fest = getComputedStyle(el).position === "fixed" || !!el.closest(".tabbar, .kopf");
      if (!fest && (r.top < appOben() + 120 || r.bottom > window.innerHeight - 220)) el.scrollIntoView({ block: "center", behavior: "instant" });
    }
    let bild = 0;
    const messen = () => {
      bild = 0;
      const r = el.getBoundingClientRect();
      setRect({ x: r.left, y: r.top, b: r.width * (s.breite ?? 1), h: r.height });
    };
    const spaeter = () => {
      if (!bild) bild = requestAnimationFrame(messen);
    };
    messen();
    window.addEventListener("scroll", spaeter, { passive: true, capture: true });
    window.addEventListener("resize", spaeter);
    weiterKnopf.current?.focus({ preventScroll: true });

    // Bedienbare Stationen: Wischen bis zu den Guides bzw. Tippen aufs Herz geht von selbst weiter
    let pause = 0;
    let fertig = false;
    const naechste = (ms: number) => {
      if (fertig) return;
      fertig = true;
      pause = window.setTimeout(weiter, ms);
    };
    const gewischt = () => {
      const anker = document.querySelector<HTMLElement>('#katleiste [data-anker="guides"]');
      if (anker && anker.getBoundingClientRect().left - el.getBoundingClientRect().left <= 52) naechste(WISCH_PAUSE_MS);
    };
    const getippt = () => naechste(TIPP_PAUSE_MS);
    // Station „wischen“: Ein Tipp auf eine Kategorie oder einen Guide würde die Seite wechseln. Abgefangen wird ganz vorn
    // (window, Einfangphase), also vor Next-Link, Ladebalken und App-Brücke; Wischen löst kein click aus.
    const tippSperren = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (!t || !el.contains(t) || !t.closest("a, button")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    if (s.bedienbar === "wischen") {
      el.addEventListener("scroll", gewischt, { passive: true });
      window.addEventListener("click", tippSperren, true);
    }
    if (s.bedienbar === "tippen") el.addEventListener("click", getippt);
    return () => {
      window.removeEventListener("click", tippSperren, true);
      window.removeEventListener("scroll", spaeter, { capture: true });
      window.removeEventListener("resize", spaeter);
      el.removeEventListener("scroll", gewischt);
      el.removeEventListener("click", getippt);
      if (bild) cancelAnimationFrame(bild);
      window.clearTimeout(pause);
    };
  }, [phase, liste, nr, weiter]);

  // Blase legen, sobald ihre Höhe feststeht; Loch der Abdunklung mitführen
  useLayoutEffect(() => {
    if (phase !== "stationen" || !rect) return;
    const s = liste[nr];
    const r = { x: rect.x - RAND, y: rect.y - RAND, b: rect.b + 2 * RAND, h: rect.h + 2 * RAND };
    const ecken = s?.ecken === "rund" ? r.h / 2 : (s?.ecken ?? 0) + RAND;
    const l = loch.current;
    if (l) {
      const werte: [string, number][] = [["x", r.x], ["y", r.y], ["width", r.b], ["height", r.h], ["rx", ecken], ["ry", ecken]];
      for (const [k, v] of werte) {
        l.setAttribute(k, String(v));
        l.style.setProperty(k, `${v}px`); // gleitet, wo der Browser SVG-Maße als CSS kennt
      }
    }
    const h = blase.current?.offsetHeight ?? 200;
    setLage(blaseLage(rect, window.innerHeight, window.innerWidth, h, { rand: RAND, abstand: ABSTAND, oben: appOben() + 8, unten: 12, seite: 14 }));
  }, [phase, rect, liste, nr]);

  const s = liste[nr];
  const letzte = nr === liste.length - 1;

  let inhalt: React.ReactNode = null;
  if (phase === "willkommen") {
    inhalt = (
      <div className="rundgang__willkommen" role="dialog" aria-modal="true" aria-labelledby="rundgang-w-titel">
        <div className="rundgang__marke">dies.das.<em>düsseldorf</em></div>
        <div className="rundgang__kreise" aria-hidden>
          {KREISE.map((k) => (
            <span
              key={k.icon}
              className="rundgang__kreis"
              style={{ "--t": k.t, "--d": k.d, left: `${k.l}%`, top: `${k.o}%`, width: k.g, height: k.g, animationDelay: `${k.v}s` } as React.CSSProperties}
            >
              <Icon name={k.icon} />
            </span>
          ))}
          <span className="rundgang__mitte"><Icon name="location_on" /></span>
        </div>
        <h2 id="rundgang-w-titel" className="rundgang__w-titel">Schön, dass du <em>da</em> bist!</h2>
        <p className="rundgang__w-text">
          Hier findest du jeden Tag, was in Düsseldorf los ist – und die besten Orte der Stadt. In 30 Sekunden zeigen wir
          dir, wo du was findest.
        </p>
        <div className="rundgang__w-knoepfe">
          <button ref={losKnopf} type="button" className="btn btn--gold" onClick={starten}>Rundgang starten</button>
          <button type="button" className="rundgang__leise" onClick={beenden}>Überspringen</button>
        </div>
      </div>
    );
  } else if (phase === "stationen" && s && rect) {
    const r = { x: rect.x - RAND, y: rect.y - RAND, b: rect.b + 2 * RAND, h: rect.h + 2 * RAND };
    const ecken = s.ecken === "rund" ? r.h / 2 : s.ecken + RAND;
    const sperren: React.CSSProperties[] = [
      { left: 0, top: 0, right: 0, height: Math.max(0, r.y) },
      { left: 0, top: r.y + r.h, right: 0, bottom: 0 },
      { left: 0, top: r.y, width: Math.max(0, r.x), height: r.h },
      { left: r.x + r.b, top: r.y, right: 0, height: r.h },
    ];
    if (!s.bedienbar) sperren.push({ left: r.x, top: r.y, width: r.b, height: r.h });
    inhalt = (
      <>
        <svg className="rundgang__dimm" aria-hidden width="100%" height="100%">
          <defs>
            <mask id="rundgang-maske">
              <rect width="100%" height="100%" fill="#fff" />
              <rect ref={loch} className="rundgang__loch" fill="#000" />
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="#05080e" fillOpacity={0.75} mask="url(#rundgang-maske)" />
        </svg>
        <div className="rundgang__rahmen" style={{ left: r.x, top: r.y, width: r.b, height: r.h, borderRadius: ecken }} aria-hidden />
        {sperren.map((st, i) => <div key={i} className="rundgang__sperre" style={st} aria-hidden />)}
        <div
          ref={blase}
          className={lage.unter ? "rundgang__blase is-unter" : "rundgang__blase is-ueber"}
          style={{ top: lage.top }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="rundgang-titel"
          aria-describedby="rundgang-text"
        >
          <span className="rundgang__pfeil" style={{ left: lage.pfeil - 8 }} aria-hidden />
          <div className="rundgang__kopf">
            <span className="rundgang__schritt"><Icon name={s.icon} />{nr + 1} von {liste.length}</span>
            <span className="rundgang__punkte" aria-hidden>
              {liste.map((x, i) => <i key={x.id} className={i === nr ? "is-an" : undefined} />)}
            </span>
          </div>
          <h2 id="rundgang-titel" className="rundgang__titel">{s.titel}</h2>
          <p id="rundgang-text" className="rundgang__text"><Fett text={s.text} /></p>
          {s.tipp && <p className="rundgang__tipp"><Icon name="touch_app" />{s.tipp}</p>}
          <div className="rundgang__fuss">
            <button type="button" className="rundgang__leise" onClick={beenden}>Überspringen</button>
            <span className="rundgang__luecke" />
            {nr > 0 && <button type="button" className="rundgang__leise" onClick={() => setNr(nr - 1)}>Zurück</button>}
            <button ref={weiterKnopf} type="button" className="btn btn--navy rundgang__weiter" onClick={weiter}>
              {letzte ? (modus === "erst" ? "Los geht's" : "Fertig") : "Weiter"}
            </button>
          </div>
        </div>
      </>
    );
  } else {
    // Warten auf die Startseite bzw. erstes Messen: nur abdunkeln, nichts bedienbar
    inhalt = <div className="rundgang__sperre rundgang__sperre--ganz" aria-hidden />;
  }

  return createPortal(<div ref={wurzel} className="rundgang">{inhalt}</div>, document.body);
}
