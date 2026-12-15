"use client";
// Startanimation der App (Plan docs/plan-app-erlebnis-2026-12-14.md, E2–E6). Klein und in jeder Seite: Er prüft nur, ob
// das Kopf-Skript einen Kaltstart gemeldet hat (html[data-start="warten"], lib/app-kopf-skript.ts), und lädt erst dann
// die eigentliche Animation (startanimation-ebene.tsx mit CSS-Modul). Im Browser lädt er nichts nach.
// Kein Start bei: App-Link-Start (die Brücke springt gleich zur Zielseite), Zurückholen aus dem Hintergrund (Seite wird
// nicht neu geladen), Seitenwechseln (Merker in sessionStorage), Start über eine Mitteilung (Push, Schritt 5: die Brücke
// meldet MITTEILUNG_START_EVENT und springt gleich zur Zielseite – die Animation bricht ab, ohne Konto-Hinweis).
// Danach, wenn fällig, der Konto-Hinweis (E9–E11): nur nach der Animation, also nie beim Start über einen Link und höchstens
// einmal je App-Start.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { appUeberLinkGestartet, istApp, MITTEILUNG_START_EVENT } from "@/lib/app";
import { KONTO_HINWEIS_MERKER, kontoHinweisErlaubt, kontoHinweisFaellig } from "@/lib/konto-hinweis";

const Ebene = dynamic(() => import("./startanimation-ebene"), { ssr: false });
const KontoHinweis = dynamic(() => import("./konto-hinweis"), { ssr: false });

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
  const [an, setAn] = useState(false);
  const [hinweis, setHinweis] = useState(false);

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
          setHinweis(kontoHinweisJetzt());
        }}
      />
    );
  return hinweis ? <KontoHinweis onEnde={() => setHinweis(false)} /> : null;
}
