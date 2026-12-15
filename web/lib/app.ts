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

let gestartet = false;

/** Einmal je Seitenaufruf in der App: Link-Abfang, window.open, App-Links, Zurück-Taste (Plan Abschnitt 3 und 5). */
export function appBrueckeStarten(): void {
  if (gestartet || !istApp()) return;
  gestartet = true;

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
