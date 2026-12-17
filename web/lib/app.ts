// Brücke zur App-Hülle (Plan docs/plan-app-2026-11-25.md, A3, A7, Abschnitt 3 und 5).
// Die Hülle (app/, Capacitor) setzt window.Capacitor mit den Plugins in jede geladene Seite. Die Website spricht diese
// Brücke direkt an und braucht dafür keine eigenen Pakete (Plan A16). Im Browser tut diese Datei nichts:
// html[data-app] fehlt (Kopf-Skript lib/app-kopf-skript.ts) und window.Capacitor gibt es nicht.

type Rueckgabe = Promise<unknown>;
interface AppPlugin {
  addListener?: (ereignis: string, rueckruf: (daten: Record<string, unknown>) => void) => unknown;
  [methode: string]: unknown;
}
declare global {
  interface Window {
    Capacitor?: { Plugins?: Record<string, AppPlugin | undefined> };
  }
}

/** Eigene Adresse der App (server.url). Alles andere öffnet im Systembrowser (Plan A1, A3). */
export const APP_HOST = "diesdas.events";
/** Merker gegen wiederholtes Springen zur Start-Adresse eines App-Links (Plan Abschnitt 3 Punkt 2). */
const START_MERKER = "ddd-app-startlink";

export function istApp(): boolean {
  return typeof document !== "undefined" && !!document.documentElement.dataset.app;
}

function plugin(name: string): AppPlugin | null {
  if (!istApp() || typeof window === "undefined") return null;
  return window.Capacitor?.Plugins?.[name] ?? null;
}

function aufrufen(name: string, methode: string, optionen?: Record<string, unknown>): Rueckgabe {
  const f = plugin(name)?.[methode];
  if (typeof f !== "function") return Promise.reject(new Error(`${name}.${methode} fehlt`));
  return (f as (o?: Record<string, unknown>) => Rueckgabe)(optionen);
}

function hoeren(name: string, ereignis: string, rueckruf: (daten: Record<string, unknown>) => void): void {
  const p = plugin(name);
  if (typeof p?.addListener === "function") p.addListener(ereignis, rueckruf);
}

/** Gehört die Adresse zur Website in der App (http oder https auf genau diesem Host)? */
export function eigeneAdresse(url: URL): boolean {
  return (url.protocol === "https:" || url.protocol === "http:") && url.hostname === APP_HOST;
}

/**
 * Was soll mit einem Klick auf diese Adresse in der App passieren? Reine Funktion für Tests.
 * system = mailto/tel und Ähnliches dem System lassen; extern = Systembrowser; webview = in der App neu laden;
 * normal = nichts tun (Next.js bzw. die WebView machen weiter).
 */
export function linkZiel(
  href: string,
  basis: string,
  opt: { target?: string | null; extern?: boolean } = {},
): "system" | "extern" | "webview" | "normal" {
  let url: URL;
  try {
    url = new URL(href, basis);
  } catch {
    return "normal";
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return "system";
  if (opt.extern || !eigeneAdresse(url)) return "extern";
  if (opt.target && opt.target !== "_self") return "webview";
  return "normal";
}

/**
 * Fremde Adresse im Systembrowser öffnen (AppLauncher, Plan Abschnitt 5). Rückfall: die WebView übergibt fremde Hosts selbst.
 * Eigene Seiten nie direkt übergeben: Sie sind App-Links und kämen in der App zurück. Dafür /im-browser?ziel=… nutzen.
 */
export async function externOeffnen(adresse: string): Promise<void> {
  try {
    await aufrufen("AppLauncher", "openUrl", { url: adresse });
  } catch {
    window.location.href = adresse;
  }
}

/** Natives Teilen-Menü. true = erledigt (auch abgebrochen), false = keine App, der Aufrufer macht weiter wie bisher. */
export async function appTeilen(titel: string, adresse: string): Promise<boolean> {
  if (typeof plugin("Share")?.share !== "function") return false;
  try {
    await aufrufen("Share", "share", { title: titel, url: adresse, dialogTitle: "Teilen" });
  } catch {
    // abgebrochen oder nicht möglich: nichts weiter tun
  }
  return true;
}

/**
 * Ist der Start-Link (getLaunchUrl) eine eigene Adresse? Dann kam man über einen Link, und die Startanimation entfällt
 * (Plan App-Erlebnis E3) – auch wenn der Link genau auf die gerade offene Seite zeigt (Cursor-Prüfung 15.12.2026,
 * Befund 3). Beim Start über das App-Symbol gibt es keinen Start-Link. Reine Funktion für Tests.
 */
export function startUeberLink(roh: unknown): boolean {
  if (typeof roh !== "string") return false;
  try {
    return eigeneAdresse(new URL(roh));
  } catch {
    return false;
  }
}

/** Wurde die App über einen App-Link gestartet? Höchstens `warten` ms, sonst nein. */
export async function appUeberLinkGestartet(warten = 400): Promise<boolean> {
  if (!istApp()) return false;
  const frist = new Promise<undefined>((ok) => setTimeout(() => ok(undefined), warten));
  try {
    const r = (await Promise.race([aufrufen("App", "getLaunchUrl"), frist])) as { url?: unknown } | undefined;
    return startUeberLink(r?.url);
  } catch {
    return false;
  }
}

/** Version und Build der App-Hülle (App-Plugin getInfo), z. B. „1.0.0 (4)“; außerhalb der App oder bei Fehler null. */
export async function appVersion(): Promise<string | null> {
  try {
    const r = (await aufrufen("App", "getInfo")) as { version?: unknown; build?: unknown } | undefined;
    if (typeof r?.version !== "string") return null;
    return typeof r.build === "string" && r.build ? `${r.version} (${r.build})` : r.version;
  } catch {
    return null;
  }
}

/** Nativen Startbildschirm sofort ausblenden (SplashScreen-Plugin der Hülle); ohne Plugin ohne Wirkung. */
export function startbildAusblenden(): void {
  void aufrufen("SplashScreen", "hide", { fadeOutDuration: 150 }).catch(() => {});
}

/** App-Link: zur Adresse springen, wenn sie zur Website gehört und nicht schon offen ist. */
function zuAppLink(roh: unknown): void {
  if (typeof roh !== "string") return;
  let url: URL;
  try {
    url = new URL(roh);
  } catch {
    return;
  }
  if (!eigeneAdresse(url)) return;
  const ziel = url.pathname + url.search + url.hash;
  if (ziel !== window.location.pathname + window.location.search + window.location.hash) window.location.assign(ziel);
}

function klickAbfangen(e: MouseEvent): void {
  if (e.defaultPrevented || e.button !== 0) return;
  const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a) return;
  const ziel = linkZiel(a.getAttribute("href") ?? "", window.location.href, {
    target: a.getAttribute("target"),
    extern: a.hasAttribute("data-app-extern"),
  });
  if (ziel === "extern") {
    e.preventDefault();
    void externOeffnen(new URL(a.href, window.location.href).toString());
  } else if (ziel === "webview") {
    // iOS öffnet target="_blank" sonst im Systembrowser, auch auf der eigenen Adresse (Plan Abschnitt 5)
    e.preventDefault();
    window.location.assign(new URL(a.href, window.location.href).toString());
  }
}

// ── Push (Plan Abschnitt 4, Schritt 5; nur mit dem Schalter APP_PUSH) ───────────────────────────────────────────
// Plugin @capacitor-firebase/messaging der Hülle, über die Brücke als „FirebaseMessaging“. Keine Abfrage beim Start,
// nie ungefragt: Die System-Erlaubnis fragt erst ein Schalter (Seite „Mitteilungen“, Kasten).

/** Zuletzt gemeldetes Token dieses Geräts (Token-Wechsel mit `vorher`, A6) */
export const PUSH_TOKEN_MERKER = "ddd-push-token";
/** Tag (Europe/Berlin) des letzten Lebenszeichens, gesetzt erst nach einer 2xx-Antwort */
const PUSH_GESEHEN_MERKER = "ddd-push-gesehen";
/** Kasten „Wochenend-Tipps aufs Handy?“ weggeklickt */
export const PUSH_KASTEN_MERKER = "ddd-push-kasten-weg";
/** Fenster-Ereignis: Die App wurde über eine Mitteilung geöffnet (Startanimation entfällt) */
export const MITTEILUNG_START_EVENT = "ddd-mitteilung-start";

export type PushErlaubnis = "granted" | "denied" | "prompt";
export interface PushZustand {
  wochenende: boolean;
  erinnerungen: boolean;
  mit_konto: boolean;
}

const berlinHeute = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());

function merker(name: string): string | null {
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}
function vergessen(...namen: string[]): void {
  try {
    for (const n of namen) localStorage.removeItem(n);
  } catch {
    // localStorage gesperrt: nichts zu tun
  }
}
/**
 * Merker nach einer Antwort der Push-Route: Gerät gespeichert (ein Schalter an) → merken; beide aus (Zeile gelöscht
 * oder nie angelegt) → vergessen, damit Lebenszeichen und tokenReceived danach nichts mehr melden (P5, Cursor Befund 1).
 */
/** Ist nach der Antwort des Servers keine Mitteilung mehr an? Dann braucht das Gerät keine Push-Kennung mehr. */
export function keineMitteilungMehr(daten: Record<string, unknown>): boolean {
  return daten.wochenende !== true && daten.erinnerungen !== true;
}

function merkerNachAntwort(token: string, daten: Record<string, unknown>): void {
  if (!keineMitteilungMehr(daten)) {
    merken(PUSH_TOKEN_MERKER, token);
    merken(PUSH_GESEHEN_MERKER, berlinHeute());
  } else {
    vergessen(PUSH_TOKEN_MERKER, PUSH_GESEHEN_MERKER);
    kennungLoeschen();
  }
}

/**
 * Alle Mitteilungen aus: auch die Kennung bei Firebase löschen, nicht nur unseren Eintrag (Rechtliche Prüfung
 * 17.12.2026, F3 d). Der automatische Start ist im Manifest/Info.plist aus, deshalb entsteht danach erst beim nächsten
 * Einschalten (pushToken) wieder eine Kennung. Fehler sind still: Firebase löscht ungenutzte Kennungen ohnehin.
 */
function kennungLoeschen(): void {
  aufrufen("FirebaseMessaging", "deleteToken").catch(() => {});
}
function merken(name: string, wert: string): void {
  try {
    localStorage.setItem(name, wert);
  } catch {
    // localStorage gesperrt: dann ohne Merker
  }
}

/** Plattform der Hülle aus html[data-app] (Kopf-Skript): ios oder android */
export function appPlattform(): "ios" | "android" | null {
  const a = typeof document === "undefined" ? undefined : document.documentElement.dataset.app;
  return a === "ios" || a === "android" ? a : null;
}

/** Gibt es das Push-Plugin in dieser Hülle? */
export function pushVerfuegbar(): boolean {
  return typeof plugin("FirebaseMessaging")?.getToken === "function";
}

function erlaubnisAus(r: unknown): PushErlaubnis | null {
  const w = (r as { receive?: unknown } | undefined)?.receive;
  if (w === "granted" || w === "denied") return w;
  return w === "prompt" || w === "prompt-with-rationale" ? "prompt" : null;
}

/** System-Erlaubnis lesen, ohne zu fragen. Android unter 13 meldet immer „granted“ (Plan Abschnitt 4 Punkt 3). */
export async function pushErlaubnis(): Promise<PushErlaubnis | null> {
  try {
    return erlaubnisAus(await aufrufen("FirebaseMessaging", "checkPermissions"));
  } catch {
    return null;
  }
}

async function pushErlaubnisAnfragen(): Promise<PushErlaubnis | null> {
  try {
    return erlaubnisAus(await aufrufen("FirebaseMessaging", "requestPermissions"));
  } catch {
    return null;
  }
}

async function pushToken(): Promise<string | null> {
  try {
    const r = (await aufrufen("FirebaseMessaging", "getToken")) as { token?: unknown } | undefined;
    return typeof r?.token === "string" && r.token ? r.token : null;
  } catch {
    return null;
  }
}

/** An die Konto-Route (angemeldet, html[data-konto="1"]) oder die anonyme; bei 401 der Konto-Route an die anonyme. */
async function pushMelden(body: Record<string, unknown>): Promise<{ status: number; daten: Record<string, unknown> }> {
  const senden = async (pfad: string) => {
    try {
      const r = await fetch(pfad, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: "same-origin",
        cache: "no-store",
      });
      const daten = (await r.json().catch(() => ({}))) as Record<string, unknown>;
      return { status: r.status, daten };
    } catch {
      return { status: 0, daten: {} };
    }
  };
  if (document.documentElement.dataset.konto === "1") {
    const r = await senden("/api/konto/push-geraet");
    if (r.status !== 401) return r;
  }
  return senden("/api/app/push-geraet");
}

/** Token melden (Lebenszeichen, tokenReceived): nur {token, plattform}, bei neuem Token mit `vorher`. */
async function tokenMelden(token: string): Promise<boolean> {
  const plattform = appPlattform();
  if (!plattform) return false;
  const alt = merker(PUSH_TOKEN_MERKER);
  const r = await pushMelden(alt && alt !== token ? { token, plattform, vorher: alt } : { token, plattform });
  if (r.status < 200 || r.status >= 300) return false; // z. B. 429: Merker bleibt, nächster Start versucht es wieder
  merkerNachAntwort(token, r.daten);
  return true;
}

/**
 * Lebenszeichen (Abschnitt 4 Punkt 5): höchstens einmal am Tag, nur mit erteilter System-Erlaubnis und nur für ein
 * Gerät, das schon gemeldet ist (Merker ddd-push-token, Entscheidung P5: kein Eintrag ohne Schalter-Klick).
 */
async function lebenszeichen(): Promise<void> {
  if (!merker(PUSH_TOKEN_MERKER) || merker(PUSH_GESEHEN_MERKER) === berlinHeute()) return;
  if ((await pushErlaubnis()) !== "granted") return;
  const token = await pushToken();
  if (token) await tokenMelden(token);
}

/**
 * Zustand dieses Geräts für die Seite „Mitteilungen“ und den Kasten (schreibt nichts). Ohne Merker (noch nie oder nicht
 * mehr eingeschaltet) alles aus, ohne bei Firebase eine Kennung anzulegen: die entsteht erst beim Einschalten
 * (Rechtliche Prüfung 17.12.2026, F3 d).
 */
export async function pushStatus(): Promise<{ erlaubnis: PushErlaubnis | null; zustand: PushZustand | null }> {
  const erlaubnis = await pushErlaubnis();
  if (erlaubnis !== "granted") return { erlaubnis, zustand: null };
  if (!merker(PUSH_TOKEN_MERKER)) return { erlaubnis, zustand: { wochenende: false, erinnerungen: false, mit_konto: false } };
  const token = await pushToken();
  if (!token) return { erlaubnis, zustand: null };
  try {
    const r = await fetch("/api/app/push-geraet/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      cache: "no-store",
    });
    if (!r.ok) return { erlaubnis, zustand: null };
    const d = (await r.json()) as Record<string, unknown>;
    return { erlaubnis, zustand: { wochenende: d.wochenende === true, erinnerungen: d.erinnerungen === true, mit_konto: d.mit_konto === true } };
  } catch {
    return { erlaubnis, zustand: null };
  }
}

/**
 * Schalter „Wochenend-Tipps“ oder „Erinnerungen“ umlegen. Fragt beim Einschalten die System-Erlaubnis (erst jetzt,
 * nach dem Tippen). Ergebnis: neuer Zustand oder ein Fehlertext.
 */
export async function pushSchalten(art: "wochenende" | "erinnerungen", an: boolean): Promise<{ zustand?: PushZustand; fehler?: string }> {
  const plattform = appPlattform();
  if (!plattform || !pushVerfuegbar()) return { fehler: "Mitteilungen gibt es nur in der aktuellen App." };
  let erlaubnis = await pushErlaubnis();
  if (an && erlaubnis === "prompt") erlaubnis = await pushErlaubnisAnfragen();
  if (an && erlaubnis !== "granted") {
    return { fehler: "Mitteilungen sind für dies.das in den Einstellungen deines Handys ausgeschaltet. Schalte sie dort ein und versuch es dann noch einmal." };
  }
  const token = await pushToken();
  if (!token) return { fehler: "Dein Handy hat gerade keine Kennung für Mitteilungen geliefert. Bitte versuch es später noch einmal." };
  const r = await pushMelden({ token, plattform, [art]: an });
  if (r.status < 200 || r.status >= 300) {
    return { fehler: typeof r.daten.fehler === "string" ? r.daten.fehler : "Das hat leider nicht geklappt. Bitte versuch es später noch einmal." };
  }
  merkerNachAntwort(token, r.daten);
  return { zustand: { wochenende: r.daten.wochenende === true, erinnerungen: r.daten.erinnerungen === true, mit_konto: r.daten.mit_konto === true } };
}

/** Token dieses Geräts für „Abmelden“ (die Route nimmt die Geräte-Regel nur für dieses Token vor) */
export function pushTokenFuerAbmelden(): string | null {
  return istApp() ? merker(PUSH_TOKEN_MERKER) : null;
}

/** Ziel einer Mitteilung (data.pfad): nur relative Pfade dieser Seite. Reine Funktion für Tests. */
export function mitteilungsZiel(daten: unknown): string | null {
  const n = (daten as { notification?: { data?: Record<string, unknown> } } | undefined)?.notification;
  const pfad = n?.data?.pfad;
  if (typeof pfad !== "string" || !pfad.startsWith("/") || pfad.startsWith("//") || pfad.includes("\\")) return null;
  return pfad;
}

function pushStarten(): void {
  // Tipp auf eine Mitteilung (auch bei beendeter App: das Plugin hält das Ereignis, bis ein Hörer es abholt)
  hoeren("FirebaseMessaging", "notificationActionPerformed", (d) => {
    window.dispatchEvent(new Event(MITTEILUNG_START_EVENT));
    const ziel = mitteilungsZiel(d);
    if (ziel && ziel !== window.location.pathname + window.location.search) window.location.assign(ziel);
  });
  // Neues Token (Android bei Wechsel, iOS bei jedem Start): nur für schon gemeldete Geräte, sonst nichts speichern
  hoeren("FirebaseMessaging", "tokenReceived", (d) => {
    const token = typeof d.token === "string" ? d.token : null;
    const alt = merker(PUSH_TOKEN_MERKER);
    if (!token || !alt) return;
    if (token === alt && merker(PUSH_GESEHEN_MERKER) === berlinHeute()) return;
    void tokenMelden(token);
  });
  void lebenszeichen();
}

let gestartet = false;

/**
 * Einmal je Seitenaufruf in der App: Link-Abfang, window.open, App-Links, Zurück-Taste (Plan Abschnitt 3 und 5),
 * mit `push` auch die Push-Hörer und das Lebenszeichen (Schritt 5, Schalter APP_PUSH).
 */
export function appBrueckeStarten(push = false): void {
  if (gestartet || !istApp()) return;
  gestartet = true;
  if (push && pushVerfuegbar()) pushStarten();

  document.addEventListener("click", klickAbfangen, true);

  const original = window.open.bind(window);
  window.open = (adresse?: string | URL, ziel?: string, eigenschaften?: string) => {
    if (adresse === undefined || adresse === "") return original(adresse, ziel, eigenschaften);
    const art = linkZiel(String(adresse), window.location.href, { target: "_blank" });
    const voll = new URL(String(adresse), window.location.href).toString();
    if (art === "extern") void externOeffnen(voll);
    else if (art === "webview") window.location.assign(voll);
    else return original(adresse, ziel, eigenschaften);
    return null;
  };

  // App-Links (Plan Abschnitt 3 Punkt 2): warm über appUrlOpen, kalt über getLaunchUrl, nur einmal je App-Start
  hoeren("App", "appUrlOpen", (d) => zuAppLink(d.url));
  try {
    if (!sessionStorage.getItem(START_MERKER)) {
      sessionStorage.setItem(START_MERKER, "1");
      aufrufen("App", "getLaunchUrl")
        .then((r) => zuAppLink((r as { url?: unknown } | undefined)?.url))
        .catch(() => {});
    }
  } catch {
    // sessionStorage gesperrt: dann kein Kaltstart-Sprung
  }

  // Android-Zurück (Plan Abschnitt 5): zurück, sonst Startseite, auf der Startseite App schließen
  if (document.documentElement.dataset.app === "android") {
    hoeren("App", "backButton", (d) => {
      if (d.canGoBack) window.history.back();
      else if (window.location.pathname !== "/") window.location.assign("/");
      else void aufrufen("App", "exitApp").catch(() => {});
    });
  }
}
