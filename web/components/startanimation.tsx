"use client";
// Startanimation der App (Plan docs/plan-app-erlebnis-2026-12-14.md, E2–E6). Klein und in jeder Seite: Er prüft nur, ob
// das Kopf-Skript einen Kaltstart gemeldet hat (html[data-start="warten"], lib/app-kopf-skript.ts), und lädt erst dann
// die eigentliche Animation (startanimation-ebene.tsx mit CSS-Modul). Im Browser lädt er nichts nach.
// Kein Start bei: App-Link-Start (die Brücke springt gleich zur Zielseite), Zurückholen aus dem Hintergrund (Seite wird
// nicht neu geladen), Seitenwechseln (Merker in sessionStorage), Start über eine Mitteilung (Push, Schritt 5: die Brücke
// meldet MITTEILUNG_START_EVENT und springt gleich zur Zielseite – die Animation bricht ab, ohne Konto-Hinweis).
// Danach beim ersten Kaltstart der Rundgang durch die App (Plan 2f, R1–R2), dann, wenn fällig, der Konto-Hinweis (E9–E11):
// nur nach der Animation, also nie beim Start über einen Link und höchstens einmal je App-Start. Der Profil-Punkt
// „Rundgang durch die App“ startet den Rundgang über RUNDGANG_WUNSCH_EVENT, ohne Konto-Hinweis, und führt zurück ins Profil.

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./karten";
import { appUeberLinkGestartet, istApp, MITTEILUNG_START_EVENT } from "@/lib/app";
import { KONTO_HINWEIS_MERKER, kontoHinweisErlaubt, kontoHinweisFaellig } from "@/lib/konto-hinweis";
import { RUNDGANG_FERTIG_MERKER, RUNDGANG_MERKER, RUNDGANG_WUNSCH_EVENT, RUNDGANG_WUNSCH_MERKER, rundgangFaellig } from "@/lib/rundgang";
import { APP_RUNDGANG } from "@/lib/schalter";

const Ebene = dynamic(() => import("./startanimation-ebene"), { ssr: false });
const KontoHinweis = dynamic(() => import("./konto-hinweis"), { ssr: false });
const Rundgang = dynamic(() => import("./rundgang"), { ssr: false });
/** So lange steht der Hinweis nach dem Rundgang aus dem Profil */
const HINWEIS_MS = 4000;

/** Merker in sessionStorage nur lesen (gesperrter Speicher: false) */
function merkerDa(name: string): boolean {
  try {
    return sessionStorage.getItem(name) === "1";
  } catch {
    return false;
  }
}

/** Merker in sessionStorage lesen und entfernen (gesperrter Speicher: false) */
function merkerNehmen(name: string): boolean {
  try {
    const da = sessionStorage.getItem(name) === "1";
    if (da) sessionStorage.removeItem(name);
    return da;
  } catch {
    return false;
  }
}

function merkerSetzen(name: string): void {
  try {
    sessionStorage.setItem(name, "1");
  } catch {
    // ohne sessionStorage geht der Hinweis bei einem Neuladen verloren
  }
}

/** Rundgang jetzt zeigen (erster Kaltstart)? Merkt sich den Start gleich mit, ein Abbruch zeigt ihn nicht erneut (R1). */
function rundgangJetzt(): boolean {
  if (!APP_RUNDGANG || !istApp()) return false;
  try {
    if (!rundgangFaellig(localStorage.getItem(RUNDGANG_MERKER), window.location.pathname, window.innerWidth)) return false;
    localStorage.setItem(RUNDGANG_MERKER, String(Date.now()));
    return true;
  } catch {
    // localStorage gesperrt: lieber kein Rundgang als bei jedem Start einer
    return false;
  }
}

/** Konto-Hinweis jetzt zeigen? Merkt sich die Anzeige gleich mit (E10: 28 Tage Abstand). */
function kontoHinweisJetzt(): boolean {
  try {
    const html = document.documentElement;
    if (!kontoHinweisErlaubt(istApp(), document.body.dataset.konten === "1", html.dataset.konto)) return false;
    if (!kontoHinweisFaellig(localStorage.getItem(KONTO_HINWEIS_MERKER), Date.now())) return false;
    localStorage.setItem(KONTO_HINWEIS_MERKER, String(Date.now()));
    return true;
  } catch {
    // localStorage gesperrt: lieber kein Hinweis als bei jedem Start einer
    return false;
  }
}

/** Abdeckung aus dem Kopf-Skript wegnehmen, die Seite ist dann sofort sichtbar. */
function abdeckungWeg(): void {
  if (document.documentElement.dataset.start === "warten") delete document.documentElement.dataset.start;
}

export function Startanimation() {
  const router = useRouter();
  const [an, setAn] = useState(false);
  const [hinweis, setHinweis] = useState(false);
  const [rundgang, setRundgang] = useState<null | "erst" | "profil">(null);
  const [fertigHinweis, setFertigHinweis] = useState(false);
  const rundgangModus = useRef<null | "erst" | "profil">(null);
  useEffect(() => {
    rundgangModus.current = rundgang;
  }, [rundgang]);

  // Profil-Punkt „Rundgang durch die App“ (R6): Er wechselt selbst auf die Startseite und meldet sich hier – per Ereignis
  // (Wechsel ohne Neuladen) oder per Merker (Seite neu geladen; dann beim Einhängen auf der Startseite)
  useEffect(() => {
    if (!APP_RUNDGANG) return;
    const wunsch = () => {
      // Merker bleibt stehen, bis der Rundgang endet: Lädt der Wechsel die Seite neu, startet ihn der neue Einhängevorgang
      if (!istApp() || rundgangModus.current) return;
      setHinweis(false);
      setRundgang("profil");
    };
    window.addEventListener(RUNDGANG_WUNSCH_EVENT, wunsch);
    let t = 0;
    // Nur lesen: Entfernt werden die Merker erst am Ende (Rundgang bzw. Hinweis), so übersteht der Start auch ein
    // doppeltes Einhängen
    if (window.location.pathname === "/" && merkerDa(RUNDGANG_WUNSCH_MERKER) && istApp()) t = window.setTimeout(() => setRundgang("profil"), 0);
    // Hinweis „Das war's!“ nur im Profil, wo er hingehört (Cursor-Prüfung 9, Befund 4); anderswo verfällt der Merker
    else if (merkerDa(RUNDGANG_FERTIG_MERKER)) {
      if (window.location.pathname === "/konto") t = window.setTimeout(() => setFertigHinweis(true), 0);
      else merkerNehmen(RUNDGANG_FERTIG_MERKER);
    }
    return () => {
      window.removeEventListener(RUNDGANG_WUNSCH_EVENT, wunsch);
      window.clearTimeout(t);
    };
  }, []);

  useEffect(() => {
    if (!fertigHinweis) return;
    const t = window.setTimeout(() => {
      setFertigHinweis(false);
      merkerNehmen(RUNDGANG_FERTIG_MERKER);
    }, HINWEIS_MS);
    return () => window.clearTimeout(t);
  }, [fertigHinweis]);

  const rundgangEnde = useCallback(() => {
    const modus = rundgangModus.current;
    merkerNehmen(RUNDGANG_WUNSCH_MERKER);
    setRundgang(null);
    if (modus === "erst") setHinweis(kontoHinweisJetzt());
    if (modus === "profil") {
      // Merker für den Fall, dass der Wechsel ins Profil die Seite neu lädt; sonst zeigt der Zustand den Hinweis
      merkerSetzen(RUNDGANG_FERTIG_MERKER);
      router.push("/konto");
      setFertigHinweis(true);
    }
  }, [router]);

  useEffect(() => {
    if (document.documentElement.dataset.start !== "warten") return;
    let abgebrochen = false;
    const mitteilung = () => {
      abgebrochen = true;
      setAn(false);
      abdeckungWeg();
    };
    window.addEventListener(MITTEILUNG_START_EVENT, mitteilung);
    void appUeberLinkGestartet().then((link) => {
      if (abgebrochen) return;
      // Inzwischen hat das Kopf-Skript die Abdeckung selbst entfernt (zu langsam): dann keine Animation mehr
      if (link || document.documentElement.dataset.start !== "warten") abdeckungWeg();
      else setAn(true);
    });
    return () => {
      abgebrochen = true;
      window.removeEventListener(MITTEILUNG_START_EVENT, mitteilung);
    };
  }, []);

  if (an)
    return (
      <Ebene
        onEnde={() => {
          setAn(false);
          if (rundgangJetzt()) setRundgang("erst");
          else setHinweis(kontoHinweisJetzt());
        }}
      />
    );
  if (rundgang) return <Rundgang modus={rundgang} onEnde={rundgangEnde} />;
  if (hinweis) return <KontoHinweis onEnde={() => setHinweis(false)} />;
  return fertigHinweis ? (
    <div className="rundgang-hinweis" role="status">
      <Icon name="check_circle" />
      Das war&apos;s! Den Rundgang findest du jederzeit hier im Profil.
    </div>
  ) : null;
}
