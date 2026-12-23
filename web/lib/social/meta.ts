// Social-Posts: Graph-API-Client für Instagram und die Facebook-Seite (Plan docs/plan-social-2026-11-25.md, Abschnitt 8,
// E10, E13; Cursor-Prüfungen 1/5, 4/2, 5, 6). Alle Aufrufe mit dem SEITEN-Token (aus dem Systembenutzer-Token geholt).
// Token stehen nur im Kopf „Authorization: Bearer …“, nie in URLs oder Logs.
import "server-only";

export const GRAPH = "https://graph.facebook.com/v27.0"; // beim Bau geprüft (Schritt 0 lief mit v27.0)
const TIMEOUT_MS = 30_000;

/** Fehler eines Meta-Aufrufs. ohneAntwort = Zeitüberschreitung/Netzfehler: Ergebnis unbekannt. */
export class MetaFehler extends Error {
  constructor(
    message: string,
    readonly code: number | null,
    readonly subcode: number | null,
    readonly ohneAntwort: boolean,
  ) {
    super(message);
  }
  /** Token ungültig (E13): Modus auf „vorschau“ */
  get token(): boolean {
    return this.code === 190;
  }
  /** Limits und „Bild nicht abrufbar“: später erneut (E10) */
  get wiederholbar(): boolean {
    return this.ohneAntwort || [4, 17, 32, 613, 80001].includes(this.code ?? -1) || this.code === 9004 || this.subcode === 2207052;
  }
}

export type Abruf = (url: string, init: RequestInit) => Promise<Response>;

export interface MetaKonfig {
  systemToken: string;
  pageId: string;
  igId: string;
  abruf?: Abruf;
}

export interface MediaEintrag {
  id: string;
  zeit: string;
  text: string | null;
}

/** Markierung einer Person/Seite im Bild (user_tags); x/y 0–1, bei Reels ohne Position */
export interface Markierung {
  username: string;
  x?: number;
  y?: number;
}

/** Markierungen und Mitwirkende eines Containers (Plan docs/plan-social-erwaehnungen-2026-12-18.md, M4, M5) */
export interface Zusatz {
  markierungen?: Markierung[];
  mitwirkende?: string[];
}

/** Zusatzfelder als JSON in den Formularfeldern user_tags / collaborators; leere Listen werden nicht gesendet */
export function zusatzFelder(z: Zusatz | undefined): Record<string, string> {
  const f: Record<string, string> = {};
  if (z?.markierungen?.length) f.user_tags = JSON.stringify(z.markierungen);
  if (z?.mitwirkende?.length) f.collaborators = JSON.stringify(z.mitwirkende);
  return f;
}

export class MetaClient {
  private seitenToken: { wert: string; bis: number } | null = null;
  private readonly abruf: Abruf;
  constructor(private readonly k: MetaKonfig) {
    this.abruf = k.abruf ?? ((u, i) => fetch(u, i));
  }

  get igId() {
    return this.k.igId;
  }
  get pageId() {
    return this.k.pageId;
  }

  private async rufe(methode: "GET" | "POST", pfad: string, parameter: Record<string, string>, token: string, basis = GRAPH): Promise<Record<string, unknown>> {
    const url = new URL(pfad.startsWith("http") ? pfad : `${basis}/${pfad}`);
    const init: RequestInit = { method: methode, headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(TIMEOUT_MS) };
    if (methode === "GET") for (const [s, w] of Object.entries(parameter)) url.searchParams.set(s, w);
    else {
      init.body = new URLSearchParams(parameter);
      (init.headers as Record<string, string>)["Content-Type"] = "application/x-www-form-urlencoded";
    }
    let antwort: Response;
    try {
      antwort = await this.abruf(url.toString(), init);
    } catch (e) {
      throw new MetaFehler(`Keine Antwort von Meta (${e instanceof Error ? e.name : "Fehler"})`, null, null, true);
    }
    let daten: Record<string, unknown>;
    try {
      daten = (await antwort.json()) as Record<string, unknown>;
    } catch {
      throw new MetaFehler(`Meta-Antwort ohne JSON (HTTP ${antwort.status})`, null, null, antwort.status >= 500);
    }
    const f = daten.error as { message?: string; code?: number; error_subcode?: number } | undefined;
    if (f || !antwort.ok) throw new MetaFehler(String(f?.message ?? `HTTP ${antwort.status}`).slice(0, 300), f?.code ?? null, f?.error_subcode ?? null, false);
    return daten;
  }

  /** Seiten-Token (E13): im Speicher höchstens 1 Stunde */
  async token(jetzt = Date.now()): Promise<string> {
    if (this.seitenToken && this.seitenToken.bis > jetzt) return this.seitenToken.wert;
    const d = await this.rufe("GET", this.k.pageId, { fields: "access_token" }, this.k.systemToken);
    if (typeof d.access_token !== "string") throw new MetaFehler("Kein Seiten-Token", null, null, false);
    this.seitenToken = { wert: d.access_token, bis: jetzt + 3_600_000 };
    return d.access_token;
  }

  private async post(pfad: string, p: Record<string, string>) {
    return this.rufe("POST", pfad, p, await this.token());
  }
  private async get(pfad: string, p: Record<string, string>) {
    return this.rufe("GET", pfad, p, await this.token());
  }
  private static id(d: Record<string, unknown>): string {
    if (typeof d.id !== "string") throw new MetaFehler("Antwort ohne ID", null, null, false);
    return d.id;
  }

  // ── Instagram ───────────────────────────────────────────────────────────────
  /** Einzelbild oder Karussell-Teil; Mitwirkende nur am Einzelbild (beim Karussell am Eltern-Container) */
  async igBild(bildUrl: string, caption: string | null, karussellTeil = false, zusatz?: Zusatz): Promise<string> {
    const p: Record<string, string> = { image_url: bildUrl };
    if (karussellTeil) p.is_carousel_item = "true";
    else if (caption) p.caption = caption;
    Object.assign(p, zusatzFelder(karussellTeil ? { markierungen: zusatz?.markierungen } : zusatz));
    return MetaClient.id(await this.post(`${this.k.igId}/media`, p));
  }
  async igKarussell(kinder: string[], caption: string, mitwirkende?: string[]): Promise<string> {
    return MetaClient.id(await this.post(`${this.k.igId}/media`, { media_type: "CAROUSEL", children: kinder.join(","), caption, ...zusatzFelder({ mitwirkende }) }));
  }
  /** Story: Markierungen ja (seit 07/2025), Mitwirkende gibt es bei Stories nicht */
  async igStory(bildUrl: string, markierungen?: Markierung[]): Promise<string> {
    return MetaClient.id(await this.post(`${this.k.igId}/media`, { media_type: "STORIES", image_url: bildUrl, ...zusatzFelder({ markierungen }) }));
  }
  async igReel(videoUrl: string, coverUrl: string, caption: string, zusatz?: Zusatz): Promise<string> {
    return MetaClient.id(await this.post(`${this.k.igId}/media`, { media_type: "REELS", video_url: videoUrl, cover_url: coverUrl, caption, share_to_feed: "true", ...zusatzFelder(zusatz) }));
  }
  async igContainerStatus(containerId: string): Promise<string> {
    const d = await this.get(containerId, { fields: "status_code" });
    return String(d.status_code ?? "");
  }
  async igVeroeffentlichen(containerId: string): Promise<string> {
    return MetaClient.id(await this.post(`${this.k.igId}/media_publish`, { creation_id: containerId }));
  }
  async igPermalink(mediaId: string): Promise<string | null> {
    try {
      const d = await this.get(mediaId, { fields: "permalink" });
      return typeof d.permalink === "string" ? d.permalink : null;
    } catch {
      return null;
    }
  }
  /** Abgleich (E10): letzte Medien (Feed, Karussell, Reels – keine Stories) */
  async igMedien(): Promise<MediaEintrag[]> {
    const d = await this.get(`${this.k.igId}/media`, { fields: "id,timestamp,caption", limit: "10" });
    return ((d.data as { id: string; timestamp: string; caption?: string }[]) ?? []).map((m) => ({ id: m.id, zeit: m.timestamp, text: m.caption ?? null }));
  }

  // ── Facebook-Seite ──────────────────────────────────────────────────────────
  async fbFoto(bildUrl: string, nachricht: string | null, veroeffentlicht: boolean): Promise<string> {
    const p: Record<string, string> = { url: bildUrl, published: veroeffentlicht ? "true" : "false" };
    if (nachricht && veroeffentlicht) p.message = nachricht;
    const d = await this.post(`${this.k.pageId}/photos`, p);
    return typeof d.post_id === "string" && veroeffentlicht ? d.post_id : MetaClient.id(d);
  }
  async fbBeitrag(nachricht: string, fotoIds: string[]): Promise<string> {
    const p: Record<string, string> = { message: nachricht };
    fotoIds.forEach((id, i) => (p[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id })));
    return MetaClient.id(await this.post(`${this.k.pageId}/feed`, p));
  }
  /** Facebook-Reel in drei Schritten (Cursor-Prüfungen 1/5, 6/6): start → Upload an upload_url → finish */
  async fbReelStart(): Promise<{ videoId: string; uploadUrl: string }> {
    const d = await this.post(`${this.k.pageId}/video_reels`, { upload_phase: "start" });
    if (typeof d.video_id !== "string" || typeof d.upload_url !== "string") throw new MetaFehler("Reel-Start ohne video_id/upload_url", null, null, false);
    return { videoId: d.video_id, uploadUrl: d.upload_url };
  }
  async fbReelUpload(uploadUrl: string, videoUrl: string): Promise<void> {
    const token = await this.token();
    let antwort: Response;
    try {
      antwort = await this.abruf(uploadUrl, { method: "POST", headers: { Authorization: `OAuth ${token}`, file_url: videoUrl }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (e) {
      throw new MetaFehler(`Keine Antwort beim Reel-Upload (${e instanceof Error ? e.name : "Fehler"})`, null, null, true);
    }
    const d = (await antwort.json().catch(() => ({}))) as { success?: boolean; error?: { message?: string; code?: number } };
    if (!antwort.ok || d.success === false || d.error) throw new MetaFehler(String(d.error?.message ?? `HTTP ${antwort.status}`), d.error?.code ?? null, null, false);
  }
  async fbReelFertig(videoId: string, beschreibung: string): Promise<void> {
    await this.post(`${this.k.pageId}/video_reels`, { upload_phase: "finish", video_id: videoId, video_state: "PUBLISHED", description: beschreibung });
  }
  /** Abgleich (E10): letzte Beiträge (ohne Reels) */
  async fbBeitraege(): Promise<MediaEintrag[]> {
    const d = await this.get(`${this.k.pageId}/posts`, { fields: "id,created_time,message", limit: "10" });
    return ((d.data as { id: string; created_time: string; message?: string }[]) ?? []).map((m) => ({ id: m.id, zeit: m.created_time, text: m.message ?? null }));
  }
  /** Abgleich (E10, Cursor-Prüfung 4/2): Reels der Seite */
  async fbReels(): Promise<MediaEintrag[]> {
    const d = await this.get(`${this.k.pageId}/video_reels`, { fields: "id,description,updated_time", limit: "10" });
    return ((d.data as { id: string; updated_time: string; description?: string }[]) ?? []).map((m) => ({ id: m.id, zeit: m.updated_time, text: m.description ?? null }));
  }
}

/** Client aus den Umgebungsvariablen des Servers; null, wenn etwas fehlt */
export function metaAusUmgebung(): MetaClient | null {
  const systemToken = (process.env.META_TOKEN ?? "").replace(/[ \r\n\t]/g, "");
  const pageId = (process.env.META_PAGE_ID ?? "").trim();
  const igId = (process.env.META_IG_ID ?? "").trim();
  return systemToken && pageId && igId ? new MetaClient({ systemToken, pageId, igId }) : null;
}
