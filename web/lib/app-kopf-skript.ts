// App-Erkennung vor dem ersten Paint (Plan App A7): Die App-Hülle hängt „DiesDasApp/<version> (ios|android)“ an den
// User-Agent (app/capacitor.config.json). Nur dann setzt das Skript html[data-app="ios|android"] und ergänzt im
// Viewport-Tag viewport-fit=cover (Plan Abschnitt 5, „Sichere Ränder“). Der Server verzweigt nicht: Die gecachte
// HTML-Seite ist für Browser und App gleich, es gibt kein Vary: User-Agent. Im Browser tut das Skript nichts.
// Das Viewport-Tag kann im <head> nach diesem Skript stehen, deshalb zusätzlich bei DOMContentLoaded. Next/React fügt
// beim Hydrieren ein zweites Viewport-Tag ohne viewport-fit ein, und das letzte Tag gilt (iOS-Simulator, 13.12.2026:
// Kopfzeile unter der Statusleiste). Deshalb ergänzt das Skript alle Viewport-Tags und beobachtet den <head>.
export const APP_ERKENNUNG = /DiesDasApp\/[^\s()]+ \((ios|android)\)/;

export const APP_SCRIPT = `try{var m=navigator.userAgent.match(${APP_ERKENNUNG.toString()});if(m){var d=document.documentElement;d.dataset.app=m[1];var f=function(){var l=document.querySelectorAll('meta[name="viewport"]');for(var i=0;i<l.length;i++){var v=l[i];if(v.content.indexOf('viewport-fit')<0)v.setAttribute('content',v.content+', viewport-fit=cover')}};f();document.addEventListener('DOMContentLoaded',f);if(typeof MutationObserver!='undefined')new MutationObserver(f).observe(document.head||d,{childList:true,subtree:true,attributes:true,attributeFilter:['content']})}}catch(e){}`;
