// Rundgang durch die App (Plan docs/plan-app-erlebnis-2026-12-14.md, Abschnitt 2f, R1–R8; Entwurf
// docs/mockups/app-rundgang-2026-12-16.html). Stationen, Texte und reine Regeln für Tests; die Darstellung steht in
// components/rundgang.tsx, der Start in components/startanimation.tsx.

/** Merker in localStorage: Rundgang wurde auf diesem Gerät schon einmal gestartet (R1) */
export const RUNDGANG_MERKER = "ddd_rundgang";
/** Ereignis vom Profil-Punkt „Rundgang durch die App“ (R6), bei einem Wechsel ohne Neuladen */
export const RUNDGANG_WUNSCH_EVENT = "ddd-rundgang-wunsch";
/** Dasselbe in sessionStorage, falls der Wechsel die Seite neu lädt (das Ereignis ginge dann verloren) */
export const RUNDGANG_WUNSCH_MERKER = "ddd_rundgang_wunsch";
/** Hinweis „Das war's!“ nach dem Rundgang aus dem Profil, übersteht ebenfalls ein Neuladen */
export const RUNDGANG_FERTIG_MERKER = "ddd_rundgang_fertig";
/** Unter dieser Breite gibt es die Kategorie-Leiste mit Wischen und die Tab-Leiste (R1) */
export const RUNDGANG_MAX_BREITE = 1200;

export type Station = {
  id: string;
  /** CSS-Selektor des Ziels auf der Startseite */
  ziel: string;
  icon: string;
  titel: string;
  /** Text mit **fett** */
  text: string;
  tipp?: string;
  /** Im Loch bedienbar (R5): wischen bzw. tippen */
  bedienbar?: "wischen" | "tippen";
  /** Nur ein Teil des Ziels: Anteil der Breite von links (Tab-Leiste ohne Profil) */
  breite?: number;
  /** Ecken des Rahmens in px; "rund" = Kreis/Pille */
  ecken: number | "rund";
  /** Vor dem Zeigen ganz nach oben scrollen (Leiste offen, Tage sichtbar) */
  nachOben?: boolean;
};

export const STATIONEN: Station[] = [
  {
    id: "tage", ziel: ".datumsleiste-rahmen", icon: "today", titel: "Was geht heute?", ecken: 14, nachOben: true,
    text: "Oben siehst du, was **heute** los ist. Tipp auf einen anderen Tag – oder öffne den Kalender und plan dein Wochenende.",
    tipp: "Die Zahl unter dem Datum: so viele Events an dem Tag.",
  },
  {
    id: "kategorien", ziel: "#katleiste .katleiste__inner", icon: "category", titel: "Events & Guides", ecken: 0, nachOben: true,
    bedienbar: "wischen",
    text: "Hier findest du die **Kategorien** – Musik, Food, Familie und mehr. **Wisch nach links**: Danach kommen die **Guides** mit Restaurants, Cafés, Kneipen, Clubs und Spielplätzen.",
    tipp: "Beim Runterscrollen klappt die Leiste auf „EVENTS · GUIDES“ zusammen – ein Tipp öffnet sie wieder.",
  },
  {
    id: "herz", ziel: "main .herz", icon: "favorite", titel: "Merken mit einem Tipp", ecken: "rund", bedienbar: "tippen",
    text: "Gefällt dir ein Event? Tipp aufs **Herz** – dann landet es in deiner **Merkliste**.",
    tipp: "Probier's aus: Tipp aufs Herz.",
  },
  {
    id: "suche", ziel: '.kopf a[aria-label="Suche"]', icon: "search", titel: "Gezielt suchen", ecken: "rund", nachOben: true,
    text: "Du suchst etwas Bestimmtes? Über die **Lupe** findest du Events und Orte nach Name, Künstler oder Stichwort.",
  },
  {
    id: "tabs", ziel: ".tabbar:not([hidden])", icon: "space_dashboard", titel: "Unten kommst du überall hin", ecken: "rund",
    breite: 4 / 5,
    text: "**Events**: alles mit Filtern nach Tag und Kategorie. **Guides**: Restaurants & Cafés, Kneipen & Bars, Clubs, Spielplätze – mit Karte. **Merkliste**: alles, was du gemerkt hast.",
  },
  {
    id: "profil", ziel: '.tabbar:not([hidden]) a[href="/konto"]', icon: "person", titel: "Dein Profil", ecken: 18,
    text: "Wenn du ein persönliches Profil hast, kannst du hier alle **Einstellungen** managen, **Interessen** festlegen und vieles mehr. Und unter „Über dies.das“ findest du **diesen Rundgang** jederzeit wieder.",
  },
];

/** Rundgang beim Kaltstart fällig? Nur ohne Merker, nur auf der Startseite und schmal genug (R1). */
export function rundgangFaellig(merker: string | null, pfad: string, breite: number): boolean {
  return !merker && pfad === "/" && breite < RUNDGANG_MAX_BREITE;
}

/** Text mit **fett** in Teile zerlegen (ohne HTML aus Texten) */
export function fettTeile(text: string): { text: string; fett: boolean }[] {
  return text.split("**").map((t, i) => ({ text: t, fett: i % 2 === 1 })).filter((t) => t.text !== "");
}

export type Rechteck = { x: number; y: number; b: number; h: number };

/**
 * Lage der Blase: unter dem Ziel, wenn es in der oberen Hälfte liegt, sonst darüber; immer im Bild zwischen `oben` und
 * `hoehe - unten`. `pfeil` = Abstand der Pfeilspitze vom linken Rand der Blase.
 */
export function blaseLage(
  ziel: Rechteck, hoehe: number, breite: number, blaseHoehe: number,
  o: { rand: number; abstand: number; oben: number; unten: number; seite: number },
): { top: number; unter: boolean; pfeil: number } {
  const mitte = ziel.y + ziel.h / 2;
  const unter = mitte < hoehe / 2;
  const roh = unter ? ziel.y + ziel.h + o.rand + o.abstand : ziel.y - o.rand - o.abstand - blaseHoehe;
  const top = Math.max(o.oben, Math.min(roh, hoehe - o.unten - blaseHoehe));
  const blaseBreite = breite - 2 * o.seite;
  const pfeil = Math.max(20, Math.min(ziel.x + ziel.b / 2 - o.seite, blaseBreite - 20));
  return { top, unter, pfeil };
}
