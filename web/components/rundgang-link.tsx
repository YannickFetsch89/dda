"use client";
// Profil-Punkt „Rundgang durch die App“ unter „Über dies.das“ (Plan App-Erlebnis 2f, R6): wechselt auf die Startseite und
// meldet den Wunsch an components/startanimation.tsx, die den Rundgang dort ohne Konto-Hinweis startet. Der Wunsch steht
// zusätzlich in sessionStorage, weil der Wechsel aus dem Profil die Seite neu laden kann.
import Link from "next/link";
import { RUNDGANG_WUNSCH_EVENT, RUNDGANG_WUNSCH_MERKER } from "@/lib/rundgang";

export function RundgangLink() {
  return (
    <Link
      href="/"
      onClick={() => {
        try {
          sessionStorage.setItem(RUNDGANG_WUNSCH_MERKER, "1");
        } catch {
          // ohne sessionStorage nur über das Ereignis
        }
        window.dispatchEvent(new Event(RUNDGANG_WUNSCH_EVENT));
      }}
    >
      Rundgang durch die App
    </Link>
  );
}
