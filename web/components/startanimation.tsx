"use client";
// Startanimation der App (Plan docs/plan-app-erlebnis-2026-12-14.md, E2–E6). Klein und in jeder Seite: Er prüft nur, ob
// das Kopf-Skript einen Kaltstart gemeldet hat (html[data-start="warten"], lib/app-kopf-skript.ts), und lädt erst dann
// die eigentliche Animation (startanimation-ebene.tsx mit CSS-Modul). Im Browser lädt er nichts nach.
// Kein Start bei: App-Link-Start (die Brücke springt gleich zur Zielseite), Zurückholen aus dem Hintergrund (Seite wird
// nicht neu geladen), Seitenwechseln (Merker in sessionStorage). Start über eine Mitteilung: mit Schritt 5 (Push) ergänzen.
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { appUeberLinkGestartet } from "@/lib/app";

const Ebene = dynamic(() => import("./startanimation-ebene"), { ssr: false });

/** Abdeckung aus dem Kopf-Skript wegnehmen, die Seite ist dann sofort sichtbar. */
function abdeckungWeg(): void {
  if (document.documentElement.dataset.start === "warten") delete document.documentElement.dataset.start;
}

export function Startanimation() {
  const [an, setAn] = useState(false);

  useEffect(() => {
    if (document.documentElement.dataset.start !== "warten") return;
    let abgebrochen = false;
    void appUeberLinkGestartet().then((link) => {
      if (abgebrochen) return;
      // Inzwischen hat das Kopf-Skript die Abdeckung selbst entfernt (zu langsam): dann keine Animation mehr
      if (link || document.documentElement.dataset.start !== "warten") abdeckungWeg();
      else setAn(true);
    });
    return () => {
      abgebrochen = true;
    };
  }, []);

  return an ? <Ebene onEnde={() => setAn(false)} /> : null;
}
