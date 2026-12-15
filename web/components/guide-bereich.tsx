"use client";
// Wechsel zwischen Events und Guides ohne Neuladen (Plan App-Erlebnis G2): Beim Betreten der Guides gleitet die Leiste
// EVENTS/GUIDES am Handy auf den Guides-Teil, beim Verlassen zurück an den Anfang. Beim ersten Laden hat das Skript in
// der Leiste (LEISTE_GUIDES_SKRIPT) die Position schon gesetzt; dann bewegt sich hier nichts mehr.
import { useEffect } from "react";
import { leisteBereich } from "./client";

export function GuideBereich() {
  useEffect(() => {
    leisteBereich(true);
    return () => leisteBereich(false);
  }, []);
  return null;
}
