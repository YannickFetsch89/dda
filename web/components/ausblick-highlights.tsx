"use client";
// Highlights im Ausblick (Plan docs/plan-ausblick-highlights-2026-12-18.md, E2–E6, E12, E14, E15, E20; seit 22.12.
// immer offen auf der dunklen Bühne, Abschnitt 7b). Die Höhe der klebenden Kategorie-Leiste misst components/ausblick-sprung.tsx.
// Der Server rendert die Stadt-Highlights (für alle gleich, gecacht). Eingeloggt holt der Browser die persönliche
// Auswahl und die gespeicherte Ansicht über /api/konto/highlights nach (E14). Die Ansicht steht in localStorage und
// bei Konten zusätzlich im Profil (E15). Der Kalender-Export (E19, E21) kommt mit den Kalender-Bausteinen (Schritt 5b).
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { BildImg, useKontoZustand } from "./client";
import { EventKarte, Icon } from "./karten";
import { konto } from "./konto";
import { eventBildFokus, eventBildUrl } from "@/lib/bilder";
import { metaZeile } from "@/lib/datum";
import { ANSICHT_SCHLUESSEL, ANSICHT_STANDARD, istAnsicht, type HighlightsAnsicht } from "@/lib/highlights-ansicht";
import type { HighlightKarte, HighlightMonatKarten } from "@/lib/highlights";
import { kategorie } from "@/lib/kategorien";
import { eventPfad } from "@/lib/pfade";
import type { BandEintrag } from "@/lib/stadtereignisse";
import { symbolbild } from "@/lib/symbolbild";
import { anzeigeTitel } from "@/lib/termine";

const MONATE_KURZ = ["Jan", "Feb", "Mär", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
const MONATE_LANG = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const monatKurz = (m: string) => MONATE_KURZ[Number(m.slice(5, 7)) - 1];
const monatLang = (m: string) => `${MONATE_LANG[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
const ABSCHNITT_ID = "highlights";
const ANSICHT_EREIGNIS = "ddd-highlights-ansicht";

// ── Ansicht (E15): localStorage als kleiner Store, Server und erstes Rendern mit dem Standard ──────────────────────

function ansichtAbo(neu: () => void): () => void {
  window.addEventListener(ANSICHT_EREIGNIS, neu);
  window.addEventListener("storage", neu);
  return () => {
    window.removeEventListener(ANSICHT_EREIGNIS, neu);
    window.removeEventListener("storage", neu);
  };
}
function ansichtGespeichert(): HighlightsAnsicht {
  try {
    const w = window.localStorage.getItem(ANSICHT_SCHLUESSEL);
    return istAnsicht(w) ? w : ANSICHT_STANDARD;
  } catch {
    return ANSICHT_STANDARD;
  }
}
function ansichtMerken(a: HighlightsAnsicht) {
  try {
    window.localStorage.setItem(ANSICHT_SCHLUESSEL, a);
  } catch {
    // privater Modus o. Ä.: gilt dann nur bis zum Neuladen nicht
  }
  window.dispatchEvent(new Event(ANSICHT_EREIGNIS));
}

// ── Persönliche Daten (E14) ──────────────────────────────────────────────────────────────────────────────────────

type Persoenlich =
  | { art: "aus" } // nicht eingeloggt oder Abruf gescheitert: Stadt-Highlights
  | { art: "ohne-einwilligung" }
  | { art: "da"; monate: HighlightMonatKarten[] };

function usePersoenlich(): Persoenlich {
  const zustand = useKontoZustand();
  const [p, setP] = useState<Persoenlich>({ art: "aus" });
  useEffect(() => {
    if (zustand !== "1") return;
    let abgebrochen = false;
    void konto("highlights").then((a) => {
      if (abgebrochen || a.status !== 200) return;
      const d = a.daten as { ansicht?: unknown; personalisierung?: boolean; monate?: HighlightMonatKarten[] };
      // Beim Anmelden gewinnt der Wert aus dem Konto (E15)
      if (istAnsicht(d.ansicht) && d.ansicht !== ansichtGespeichert()) ansichtMerken(d.ansicht);
      setP(d.personalisierung && Array.isArray(d.monate) ? { art: "da", monate: d.monate } : { art: "ohne-einwilligung" });
    });
    return () => {
      abgebrochen = true;
    };
  }, [zustand]);
  return zustand === "1" ? p : { art: "aus" };
}

// ── Bausteine ─────────────────────────────────────────────────────────────────────────────────────────────────────

function Band({ eintraege, kompakt = false }: { eintraege: BandEintrag[] | undefined; kompakt?: boolean }) {
  if (!eintraege?.length) return null;
  return (
    <ul className={kompakt ? "hl-band hl-band--kompakt" : "hl-band"} aria-label="Stadtereignisse">
      {eintraege.map((b) => {
        const inhalt = (
          <>
            <b>{b.name}</b>
            <span>
              {b.wann}
              {b.ort ? ` · ${b.ort}` : ""}
            </span>
            {!kompakt && <i>Stadtereignis</i>}
          </>
        );
        return (
          <li key={b.id} className="hl-band__e">
            {b.href ? (
              b.extern ? (
                <a href={b.href} target="_blank" rel="noopener noreferrer">{inhalt}</a>
              ) : (
                <Link href={b.href}>{inhalt}</Link>
              )
            ) : (
              <div>{inhalt}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function grundText(k: HighlightKarte, mitGruenden: boolean): string | undefined {
  if (!mitGruenden) return undefined;
  return k.art === "persoenlich" ? `♥ ${k.grund ?? "Passt zu dir"}` : "★ Stadt-Highlight";
}

/** Kleine Zeile der Übersicht (Variante B) */
function PlanerZeile({ k, heute, mitGruenden }: { k: HighlightKarte; heute: string; mitGruenden: boolean }) {
  const grund = grundText(k, mitGruenden);
  return (
    <li className="hl-pk" data-art={mitGruenden ? k.art : undefined}>
      <Link href={eventPfad(k)}>
        <span className="hl-pk__bild">
          <BildImg src={eventBildUrl(k)} ersatz={symbolbild(k)} alt="" icon={kategorie(k.kategorie).icon} fokus={eventBildFokus(k)} />
        </span>
        <span className="hl-pk__t">
          <small>{metaZeile(k, heute)}</small>
          {anzeigeTitel(k.titel, k.ort)}
          <span className="hl-pk__ort">{k.ort}</span>
          {grund && <span className="hl-pk__grund">{grund}</span>}
        </span>
      </Link>
    </li>
  );
}

function LeerHinweis() {
  return <p className="hl-leer">Für diesen Monat stehen noch keine großen Events fest.</p>;
}

// ── Ansichten ─────────────────────────────────────────────────────────────────────────────────────────────────────

function Uebersicht({ monate, karten, band, heute, mitGruenden, planerRef }: {
  monate: string[];
  karten: Map<string, HighlightKarte[]>;
  band: Record<string, BandEintrag[]>;
  heute: string;
  mitGruenden: boolean;
  planerRef: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="hl-planer" ref={planerRef}>
      {monate.map((m) => {
        const liste = karten.get(m) ?? [];
        return (
          <section key={m} className="hl-sp" id={`hl-${m}`} data-monat={m} aria-label={monatLang(m)}>
            <h3>
              {monatKurz(m)} <small>{m.slice(0, 4)}</small>
            </h3>
            <Band eintraege={band[m]} kompakt />
            {liste.length ? (
              <ul className="hl-pk-liste">
                {liste.map((k) => <PlanerZeile key={k.id} k={k} heute={heute} mitGruenden={mitGruenden} />)}
              </ul>
            ) : (
              !band[m]?.length && <LeerHinweis />
            )}
          </section>
        );
      })}
    </div>
  );
}

function Galerie({ monate, karten, band, heute, mitGruenden }: {
  monate: string[];
  karten: Map<string, HighlightKarte[]>;
  band: Record<string, BandEintrag[]>;
  heute: string;
  mitGruenden: boolean;
}) {
  const [gewaehlt, setGewaehlt] = useState(monate[0]);
  const liste = karten.get(gewaehlt) ?? [];
  const tasten = (ev: React.KeyboardEvent<HTMLDivElement>) => {
    const i = monate.indexOf(gewaehlt);
    const neu = ev.key === "ArrowRight" ? i + 1 : ev.key === "ArrowLeft" ? i - 1 : -1;
    if (neu < 0 || neu >= monate.length) return;
    ev.preventDefault();
    setGewaehlt(monate[neu]);
    document.getElementById(`hl-tab-${monate[neu]}`)?.focus();
  };
  return (
    <>
      <div className="hl-mtabs" role="tablist" aria-label="Monat" onKeyDown={tasten}>
        {monate.map((m) => (
          <button
            key={m}
            id={`hl-tab-${m}`}
            type="button"
            role="tab"
            aria-selected={m === gewaehlt}
            aria-controls="hl-galerie-panel"
            tabIndex={m === gewaehlt ? 0 : -1}
            className="hl-mtab"
            onClick={() => setGewaehlt(m)}
          >
            {monatKurz(m)}
            <small>{(karten.get(m) ?? []).length}</small>
          </button>
        ))}
      </div>
      <div id="hl-galerie-panel" role="tabpanel" aria-labelledby={`hl-tab-${gewaehlt}`}>
        <Band eintraege={band[gewaehlt]} />
        {liste.length ? (
          <div className="raster hl-raster" role="list">
            {liste.map((k) => (
              <EventKarte key={k.id} e={k} heute={heute} variante="grid" grund={grundText(k, mitGruenden)} />
            ))}
          </div>
        ) : (
          <LeerHinweis />
        )}
      </div>
    </>
  );
}

// ── Abschnitt ─────────────────────────────────────────────────────────────────────────────────────────────────────

export function AusblickHighlights({ heute, monate, stadt, band, kontenAktiv }: {
  heute: string;
  /** 12 Monate ab dem aktuellen (YYYY-MM) */
  monate: string[];
  stadt: HighlightMonatKarten[];
  band: Record<string, BandEintrag[]>;
  kontenAktiv: boolean;
}) {
  const ansicht = useSyncExternalStore(ansichtAbo, ansichtGespeichert, () => ANSICHT_STANDARD);
  const persoenlich = usePersoenlich();
  const planerRef = useRef<HTMLDivElement>(null);
  const [sichtbar, setSichtbar] = useState(monate[0]);

  const mitGruenden = persoenlich.art === "da";
  const quelle = persoenlich.art === "da" ? persoenlich.monate : stadt;
  const karten = new Map(quelle.map((m) => [m.monat, m.liste]));

  // Sichtbarer Monat der Übersicht (Monatsnavigation hervorheben): der linke der sichtbaren Monate. Der Beobachter meldet
  // nur Spalten, deren Sichtbarkeit sich ändert – deshalb die sichtbaren Monate merken, sonst gewinnt beim Sprung die
  // gerade hereinrollende Spalte ganz rechts. Nach einem Klick auf einen Monat bleibt der geklickte hervorgehoben (der
  // letzte lässt sich nicht ganz nach links scrollen), bis man selbst scrollt oder er aus dem Bild ist.
  const sichtbareRef = useRef(new Set<string>());
  const klickRef = useRef<{ ziel: string | null; erreicht: boolean }>({ ziel: null, erreicht: false });
  useEffect(() => {
    const planer = planerRef.current;
    if (ansicht !== "uebersicht" || !planer) return;
    const sichtbare = sichtbareRef.current;
    const klick = klickRef.current;
    sichtbare.clear();
    const spalten = [...planer.querySelectorAll<HTMLElement>(".hl-sp")];
    const io = new IntersectionObserver(
      (eintraege) => {
        for (const e of eintraege) {
          const m = (e.target as HTMLElement).dataset.monat;
          if (!m) continue;
          if (e.isIntersecting) sichtbare.add(m);
          else sichtbare.delete(m);
        }
        if (klick.ziel) {
          if (sichtbare.has(klick.ziel)) klick.erreicht = true;
          if (!klick.erreicht || sichtbare.has(klick.ziel)) return;
          klick.ziel = null;
        }
        const links = spalten.find((el) => sichtbare.has(el.dataset.monat ?? ""))?.dataset.monat;
        if (links) setSichtbar(links);
      },
      { root: planer, threshold: 0.6 },
    );
    spalten.forEach((el) => io.observe(el));
    // Eigenes Scrollen (Maus, Finger, Tastatur, Leiste) beendet die Hervorhebung des geklickten Monats
    const selbst = () => (klick.ziel = null);
    const arten = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    arten.forEach((a) => planer.addEventListener(a, selbst, { passive: true }));
    return () => {
      io.disconnect();
      arten.forEach((a) => planer.removeEventListener(a, selbst));
    };
  }, [ansicht]);

  const ansichtWaehlen = (a: HighlightsAnsicht) => {
    if (a === ansicht) return;
    ansichtMerken(a);
    if (persoenlich.art !== "aus") void konto("highlights", "PATCH", { ansicht: a }); // Fehler: bleibt lokal gespeichert
  };

  const zuMonat = (m: string) => {
    Object.assign(klickRef.current, { ziel: m, erreicht: false });
    setSichtbar(m);
    const spalte = document.getElementById(`hl-${m}`);
    const planer = planerRef.current;
    if (spalte && planer) planer.scrollTo({ left: spalte.offsetLeft - planer.offsetLeft, behavior: "smooth" });
  };

  // Seit dem Umbau 22.12. (Plan 7b, U2/U3) immer offen, auf der dunklen Bühne über die volle Breite
  const titel = mitGruenden ? "Deine persönlichen Highlights" : "Highlight-Events in Düsseldorf";
  const unter = mitGruenden ? "Große Events der kommenden Monate in Düsseldorf" : "Große Events der kommenden Monate";

  return (
    <section className="hl" id={ABSCHNITT_ID} aria-labelledby="hl-titel">
      <div className="hl__kopf">
        <span className="hl__stern" aria-hidden>★</span>
        <div className="hl__text">
          <h2 className="d" id="hl-titel">{titel}</h2>
          <span>{unter}</span>
        </div>
      </div>
      <div className="hl__inhalt">
        <p className="hl-hinweis">
          {mitGruenden ? (
            <>
              <span className="hl-grund hl-grund--du">♥ passt zu dir</span>
              <span className="hl-grund hl-grund--stadt">★ Stadt-Highlight</span>
            </>
          ) : persoenlich.art === "ohne-einwilligung" ? (
            <>
              Die größten Events jedes Monats. <Link href="/konto/interessen">Mit deinen Interessen</Link> siehst du
              hier Highlights, die zu dir passen.
            </>
          ) : (
            <>
              Die größten Events jedes Monats.
              {kontenAktiv && (
                <>
                  {" "}
                  <Link href="/konto/anmelden?weiter=/ausblick%23highlights">Mit Konto</Link> siehst du Highlights passend
                  zu deinen Interessen.
                </>
              )}
            </>
          )}
        </p>
        <div className="hl-leiste">
          <div className="hl-leiste__zeile">
            <span className="hl-ansicht" role="group" aria-label="Darstellung">
              <button type="button" aria-pressed={ansicht === "uebersicht"} onClick={() => ansichtWaehlen("uebersicht")}>
                <Icon name="view_week" />
                Übersicht
              </button>
              <button type="button" aria-pressed={ansicht === "galerie"} onClick={() => ansichtWaehlen("galerie")}>
                <Icon name="grid_view" />
                Galerie
              </button>
            </span>
          </div>
          {ansicht === "uebersicht" && (
            <nav className="hl-monatsnav" aria-label="Monate">
              {monate.map((m) => (
                <button key={m} type="button" aria-current={m === sichtbar ? "true" : undefined} onClick={() => zuMonat(m)}>
                  {monatKurz(m)}
                </button>
              ))}
            </nav>
          )}
        </div>
        {ansicht === "uebersicht" ? (
          <Uebersicht monate={monate} karten={karten} band={band} heute={heute} mitGruenden={mitGruenden} planerRef={planerRef} />
        ) : (
          <Galerie monate={monate} karten={karten} band={band} heute={heute} mitGruenden={mitGruenden} />
        )}
      </div>
    </section>
  );
}
