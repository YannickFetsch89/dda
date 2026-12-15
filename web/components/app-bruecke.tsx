"use client";
import { useEffect } from "react";
import { appBrueckeStarten } from "@/lib/app";
import { APP_PUSH } from "@/lib/schalter";

/** Startet die Brücke zur App-Hülle (lib/app.ts). Im Browser ohne Wirkung. Rendert nichts. */
export function AppBruecke() {
  useEffect(() => {
    appBrueckeStarten(APP_PUSH);
  }, []);
  return null;
}

/**
 * Pausenseite der App (Plan App, Abschnitt 6 „App abschalten“): nur bei APP_PAUSE=1 im Build gerendert und per CSS nur
 * unter html[data-app] sichtbar. Der Link öffnet die Website im Systembrowser
 * (data-app-extern über /im-browser, das kein App-Link ist; sonst käme die App selbst zurück).
 */
export function AppPause() {
  return (
    <div className="app-pause" role="dialog" aria-label="Pause">
      <p className="app-pause__marke">dies.das.düsseldorf</p>
      <p>Die App macht gerade eine Pause – die Website ist weiter erreichbar.</p>
      <a className="btn btn--gold btn--gross" href="https://diesdas.events/im-browser?ziel=/" data-app-extern="">
        Zur Website
      </a>
    </div>
  );
}
