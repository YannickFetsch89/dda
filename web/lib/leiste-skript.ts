// Skript direkt nach der Leiste EVENTS/GUIDES (components/rahmen.tsx), Plan App-Erlebnis G2. Eigene Datei, weil eine
// Server-Komponente aus einer "use client"-Datei nur Komponenten-Verweise bekommt, keine Texte.
/**
 * Läuft direkt nach der Leiste im HTML, bevor die Seite gezeichnet wird: Auf Guide-Seiten steht die Leiste am Handy
 * sofort auf dem Guides-Teil (kein Sprung nach dem Laden). Gleiche Rechnung wie leisteGuidesStart.
 */
export const LEISTE_GUIDES_SKRIPT = `(function(){try{var p=location.pathname;if(!(p==="/guides"||p.indexOf("/guides/")===0))return;if(!matchMedia("(max-width: 1199px)").matches)return;var n=document.getElementById("katleiste"),r=n&&n.querySelector(".katleiste__inner"),a=n&&n.querySelector('[data-anker="guides"]');if(!r||!a)return;r.scrollLeft=Math.max(0,a.getBoundingClientRect().left-r.getBoundingClientRect().left+r.scrollLeft-12)}catch(e){}})()`;

