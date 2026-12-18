"use client";
// Social: Wochenansicht, Vorschau, Bearbeiten, Freigeben, Schalter und Bild-Hosts (Plan docs/plan-social-2026-11-25.md,
// Abschnitt 8, E7, E10, E12, S8). Statusänderungen nur über /api/admin/social (admin_social_*-Funktionen).
import { useCallback, useEffect, useRef, useState } from "react";
import { AUFHAENGER_MAX, BEARBEITBAR, COLLABS_MAX, postSichtbar, SERIE_TEXT, SLOT_TEXT, SOCIAL_STATUS_TEXT, STATUS_GRUPPEN, statusGruppe, TYP_TEXT } from "@/lib/admin/social";
import { operationAnwenden, tauschKandidaten, type Operation } from "@/lib/admin/social-operationen";
import { AUSSCHNITT_TEXT, AUSSCHNITTE, type Ausschnitt } from "@/lib/social/ausschnitt";
import type { Folie } from "@/lib/social/folien";
import { Galerie } from "./galerie";

interface Post {
  id: string;
  slot: string;
  typ: string;
  /** Serie (Stufe 2a) */
  serie?: string | null;
  /** Hinweise aus der Route (Stufe 2a: Layout-Folge, gleiche Zeit, Zahlen, doppelte Events) */
  hinweise?: string[];
  kanaele: string[];
  geplant_fuer: string;
  tag: string;
  folien: Folie[];
  caption_ig: string | null;
  caption_fb: string | null;
  pruefung: { ergebnis?: string; meldungen?: string[] } | null;
  status: string;
  bilder: string[];
  video_url: string | null;
  ig_permalink: string | null;
  fb_post_id?: string | null;
  /** Mitwirkende (Plan Erwähnungen M5); fehlt vor der Migration */
  collabs?: string[];
  /** Instagram-Handles der Häuser dieses Posts (aus der Route, M4) */
  haeuser?: string[];
  fehler: string | null;
  bearbeitet_am: string | null;
  verlauf: { am: string; von?: string; nach: string; grund?: string }[];
}
interface Einstellungen {
  modus: "aus" | "vorschau" | "an";
  story_auto: boolean;
  facebook: boolean;
}
interface BildHost {
  host: string;
  nennung: string | null;
  gesperrt: boolean;
  grund: string | null;
}

const KOPF = { "Content-Type": "application/json" };

async function senden(daten: Record<string, unknown>): Promise<{ ok: boolean; fehler?: string }> {
  const r = await fetch("/api/admin/social", { method: "POST", headers: KOPF, body: JSON.stringify(daten) });
  const j = (await r.json().catch(() => ({}))) as { fehler?: string };
  return r.ok ? { ok: true } : { ok: false, fehler: j.fehler ?? `Fehler ${r.status}` };
}

function zeit(iso: string): string {
  return new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** ISO → Wert für <input type="datetime-local"> in Berliner Zeit */
function lokal(iso: string): string {
  const d = new Date(iso);
  const teile = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
  return teile.replace(" ", "T");
}

/** Platzhalter, solange die Vorschau einer geänderten Folie lädt */
const LAEDT =
  "data:image/svg+xml;charset=utf-8," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="150" height="188"><rect width="100%" height="100%" fill="#ddd"/><text x="50%" y="50%" font-family="sans-serif" font-size="13" text-anchor="middle" fill="#555">Vorschau lädt …</text></svg>');

/** Auswahl des Bildausschnitts (Plan Folienkorrektur 2.1) */
function AusschnittWahl({ wert, setzen, label }: { wert: Ausschnitt | undefined; setzen: (w: Ausschnitt) => void; label: string }) {
  return (
    <select value={wert ?? "auto"} onChange={(e) => setzen(e.target.value as Ausschnitt)} aria-label={label} title={label} style={{ fontSize: 12, width: "100%" }}>
      {AUSSCHNITTE.map((a) => (
        <option key={a} value={a}>
          Ausschnitt: {AUSSCHNITT_TEXT[a]}
        </option>
      ))}
    </select>
  );
}

interface BefehlStand {
  aktiv: boolean;
  grund?: string;
}

/** KI-Befehlsfeld (Plan Folienkorrektur, Stufe B): Ergebnis wird nur als ungespeicherte Änderung übernommen */
function BefehlFeld({ postId, folien, uebernehmen, stand }: { postId: string; folien: Folie[]; uebernehmen: (f: Folie[]) => void; stand: BefehlStand }) {
  const [befehl, setBefehl] = useState("");
  const [laeuft, setLaeuft] = useState(false);
  const [rueck, setRueck] = useState<{ text: string; art: "ok" | "fehler" } | null>(null);
  const senden = async () => {
    setLaeuft(true);
    setRueck(null);
    try {
      const r = await fetch(`/api/admin/social/${postId}/befehl`, { method: "POST", headers: KOPF, body: JSON.stringify({ befehl, folien }) });
      const j = (await r.json().catch(() => ({}))) as { fehler?: string; folien?: Folie[]; geaendert?: boolean; erklaerung?: string; rueckfrage?: string | null; verworfen?: string[]; kosten_usd?: number };
      if (!r.ok) setRueck({ text: j.fehler ?? `Fehler ${r.status}`, art: "fehler" });
      else {
        if (j.geaendert && j.folien) uebernehmen(j.folien);
        const teile = [j.erklaerung, j.rueckfrage ? `Rückfrage: ${j.rueckfrage}` : null, j.verworfen?.length ? `Nicht umgesetzt: ${j.verworfen.join(" · ")}` : null];
        teile.push(j.geaendert ? "Noch nicht gespeichert – Vorschau prüfen, dann „Speichern“." : "Keine Änderung.");
        setRueck({ text: teile.filter(Boolean).join(" "), art: j.geaendert ? "ok" : "fehler" });
        if (j.geaendert) setBefehl("");
      }
    } catch {
      setRueck({ text: "Befehl nicht gesendet (Netz).", art: "fehler" });
    }
    setLaeuft(false);
  };
  return (
    <div style={{ margin: "0 0 12px" }}>
      <form
        style={{ display: "flex", gap: 8, alignItems: "center" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (befehl.trim() && !laeuft) void senden();
        }}
      >
        <input
          value={befehl}
          onChange={(e) => setBefehl(e.target.value)}
          maxLength={300}
          disabled={!stand.aktiv || laeuft}
          placeholder={stand.aktiv ? "Ändern per Befehl, z. B. „erstes Collagebild ganz zeigen“" : stand.grund ?? "Befehlsfeld aus"}
          aria-label="Ändern per Befehl"
          style={{ flex: 1 }}
        />
        <button type="submit" className="admin-knopf--leise" disabled={!stand.aktiv || laeuft || !befehl.trim()}>
          {laeuft ? "Denkt nach …" : "Vorschlagen"}
        </button>
      </form>
      {rueck ? (
        <div className={rueck.art === "fehler" ? "admin-fehler" : undefined} style={{ marginTop: 6, fontSize: 14, ...(rueck.art === "ok" ? { padding: "8px 12px", borderRadius: 6, background: "var(--ddd-subtle)" } : {}) }}>
          {rueck.text}
        </div>
      ) : null}
    </div>
  );
}

/** Bestätigung mit „Ja“ / „Nein“ (statt window.confirm mit OK/Abbrechen); Esc oder Klick daneben = Nein */
function Bestaetigung({ frage, ja, nein }: { frage: { text: string; jaText?: string }; ja: () => void; nein: () => void }) {
  useEffect(() => {
    const taste = (e: KeyboardEvent) => {
      if (e.key === "Escape") nein();
    };
    window.addEventListener("keydown", taste);
    return () => window.removeEventListener("keydown", taste);
  }, [nein]);
  return (
    <div role="presentation" onClick={nein} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <div role="alertdialog" aria-modal="true" aria-label="Bestätigung" onClick={(e) => e.stopPropagation()} style={{ background: "var(--ddd-bg, #fff)", color: "inherit", borderRadius: 10, padding: 24, maxWidth: 440, boxShadow: "0 10px 40px rgba(0,0,0,0.3)" }}>
        <p style={{ margin: "0 0 20px", whiteSpace: "pre-line" }}>{frage.text}</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button type="button" className="admin-knopf--leise" onClick={nein} autoFocus>
            Nein
          </button>
          <button type="button" className="admin-knopf" onClick={ja}>
            {frage.jaText ?? "Ja"}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Markierungen und Collabs (Plan docs/plan-social-erwaehnungen-2026-12-18.md, M4, M5): Die Häuser mit Instagram-Profil
 * markiert der Takt automatisch im Bild. Collabs lädt er nur ein, wenn hier ein Häkchen gesetzt ist (höchstens 3).
 * Speichern setzt die Freigabe nicht zurück (Bilder und Text bleiben gleich).
 */
function Markierungen({ p, aktion, laeuft }: { p: Post; aktion: (daten: Record<string, unknown>, erfolg: string) => void; laeuft: boolean }) {
  const gespeichert = p.collabs ?? [];
  const [gewaehlt, setGewaehlt] = useState<string[]>(gespeichert);
  const [weitere, setWeitere] = useState("");
  const haeuser = p.haeuser ?? [];
  const kandidaten = [...new Set([...haeuser, ...gespeichert, ...gewaehlt])];
  const aenderbar = BEARBEITBAR.has(p.status) && p.typ !== "story";
  const geaendert = JSON.stringify(gewaehlt) !== JSON.stringify(gespeichert);
  const umschalten = (h: string) => setGewaehlt((g) => (g.includes(h) ? g.filter((x) => x !== h) : [...g, h]));
  const dazu = () => {
    const h = weitere.trim().replace(/^@/, "").toLowerCase();
    if (h && !gewaehlt.includes(h)) setGewaehlt([...gewaehlt, h]);
    setWeitere("");
  };
  if (!haeuser.length && !gespeichert.length && !aenderbar) return null;
  return (
    <div style={{ margin: "10px 0", fontSize: 14 }}>
      <div>
        <strong>Markiert im Bild:</strong> {haeuser.length ? haeuser.map((h) => `@${h}`).join(", ") : "noch kein Haus mit Instagram-Profil"}
      </div>
      {p.typ !== "story" ? (
        <div style={{ marginTop: 6 }}>
          <strong>Collab einladen</strong> (höchstens {COLLABS_MAX}; das Profil muss in der App annehmen):{" "}
          {kandidaten.length ? (
            kandidaten.map((h) => (
              <label key={h} style={{ marginRight: 12, whiteSpace: "nowrap" }}>
                <input type="checkbox" checked={gewaehlt.includes(h)} disabled={!aenderbar || laeuft} onChange={() => umschalten(h)} /> @{h}
              </label>
            ))
          ) : (
            <span>keine Vorschläge</span>
          )}
          {aenderbar ? (
            <span style={{ display: "inline-flex", gap: 6, alignItems: "center", marginTop: 4 }}>
              <input
                type="text"
                value={weitere}
                placeholder="weiteres Profil, z. B. @kollektiv"
                onChange={(e) => setWeitere(e.target.value)}
                onKeyDown={(e) => (e.key === "Enter" ? (e.preventDefault(), dazu()) : undefined)}
                style={{ width: 220 }}
              />
              <button type="button" className="admin-knopf--leise" onClick={dazu} disabled={!weitere.trim()}>
                hinzufügen
              </button>
              {geaendert ? (
                <button type="button" className="admin-knopf" disabled={laeuft || gewaehlt.length > COLLABS_MAX} onClick={() => aktion({ aktion: "collabs", collabs: gewaehlt }, "Collabs gespeichert.")}>
                  Collabs speichern
                </button>
              ) : null}
            </span>
          ) : null}
          {gewaehlt.length > COLLABS_MAX ? <div className="admin-fehler">Höchstens {COLLABS_MAX} Collabs.</div> : null}
        </div>
      ) : null}
    </div>
  );
}

function PostKarte({ p, nachher, befehl, einst }: { p: Post; nachher: (text: string, art: "ok" | "fehler") => void; befehl: BefehlStand; einst: Einstellungen | null }) {
  const [captionIg, setCaptionIg] = useState(p.caption_ig ?? "");
  const [captionFb, setCaptionFb] = useState(p.caption_fb ?? "");
  const [folien, setFolien] = useState<Folie[]>(p.folien);
  const [geplant, setGeplant] = useState(lokal(p.geplant_fuer));
  const [laeuft, setLaeuft] = useState(false);
  const [frage, setFrage] = useState<{ text: string; jaText?: string; los: () => void } | null>(null);
  const [gross, setGross] = useState<number | null>(null);
  // Vorschau ungespeicherter Folien (Plan Folienkorrektur 2.3): JSON der Folie → Blob-URL
  const [neuBilder, setNeuBilder] = useState<Record<string, string>>({});
  const [vorschauFehler, setVorschauFehler] = useState<string | null>(null);
  const bearbeitbar = BEARBEITBAR.has(p.status);
  const geaendert =
    captionIg !== (p.caption_ig ?? "") || captionFb !== (p.caption_fb ?? "") || JSON.stringify(folien) !== JSON.stringify(p.folien) || geplant !== lokal(p.geplant_fuer);

  const ausfuehren = async (daten: Record<string, unknown>, erfolg: string) => {
    setLaeuft(true);
    const r = await senden({ id: p.id, ...daten });
    setLaeuft(false);
    nachher(r.ok ? erfolg : r.fehler ?? "Fehler", r.ok ? "ok" : "fehler");
  };
  const aktion = (daten: Record<string, unknown>, erfolg: string, rueckfrage?: string, jaText?: string) => {
    if (!rueckfrage) return void ausfuehren(daten, erfolg);
    setFrage({ text: rueckfrage, jaText, los: () => void ausfuehren(daten, erfolg) });
  };
  // „Jetzt posten“ (Auftraggeber 10.12.2026): nur im Modus „an“, immer mit Ja/Nein-Frage
  // Facebook nur, wenn eingeschaltet und kein Story-Post (wie lib/social/takt.ts)
  const kanaele = einst?.facebook && p.kanaele.includes("facebook") && p.typ !== "story" ? "Instagram und Facebook" : "Instagram";
  const jetztFrage = (freigeben: boolean) =>
    `Wirklich jetzt posten?\n\n${freigeben ? "Der Post wird freigegeben und geht" : "Der Post geht"} im nächsten Takt (höchstens 5 Minuten) öffentlich auf ${kanaele} raus. Das lässt sich nicht rückgängig machen.`;
  const jetztGesperrt = einst?.modus !== "an";
  const jetztTitel = jetztGesperrt ? "Erst möglich, wenn der Modus auf „an“ steht" : undefined;

  const speichern = () => {
    const aenderungen: Record<string, unknown> = {};
    if (captionIg !== (p.caption_ig ?? "")) aenderungen.caption_ig = captionIg;
    if (captionFb !== (p.caption_fb ?? "")) aenderungen.caption_fb = captionFb;
    if (JSON.stringify(folien) !== JSON.stringify(p.folien)) aenderungen.folien = folien;
    if (geplant !== lokal(p.geplant_fuer)) aenderungen.geplant_fuer = new Date(geplant).toISOString();
    const hinweis = p.status === "vorschlag" ? undefined : "Speichern setzt die Freigabe zurück. Weiter?";
    return aktion({ aktion: "bearbeiten", aenderungen, erwartet: p.bearbeitet_am }, "Gespeichert.", hinweis);
  };

  const schieben = (i: number, r: -1 | 1) => {
    const neu = [...folien];
    const j = i + r;
    // Die erste Folie (Titel) bleibt fest (Stufe 2a F4)
    if (i === 0 || j <= 0 || j >= neu.length) return;
    [neu[i], neu[j]] = [neu[j], neu[i]];
    setFolien(neu);
  };

  // Geänderte Folien (nicht mehr dasselbe Objekt wie gespeichert) rendert die POST-Vorschau, mit kurzer Verzögerung
  useEffect(() => {
    const offen = folien.map((f, i) => ({ f, i, schluessel: JSON.stringify(f) })).filter((x) => !p.folien.includes(x.f) && !neuBilder[x.schluessel]);
    if (!offen.length) return;
    const zeit = setTimeout(async () => {
      for (const x of offen) {
        try {
          const r = await fetch(`/api/admin/social/${p.id}/folie/${x.i}`, { method: "POST", headers: KOPF, body: JSON.stringify({ folien }) });
          if (r.ok) {
            const url = URL.createObjectURL(await r.blob());
            setNeuBilder((m) => ({ ...m, [x.schluessel]: url }));
            setVorschauFehler(null);
          } else {
            const j = (await r.json().catch(() => ({}))) as { fehler?: string };
            setVorschauFehler(j.fehler ?? `Vorschau fehlgeschlagen (${r.status})`);
          }
        } catch {
          setVorschauFehler("Vorschau nicht erreichbar.");
        }
      }
    }, 500);
    return () => clearTimeout(zeit);
  }, [folien, p.folien, p.id, neuBilder]);

  // Blob-URLs freigeben, die zu keiner aktuellen Folie mehr gehören, und alle beim Schließen der Karte (Cursor-Prüfung 3)
  const blobs = useRef<Record<string, string>>({});
  useEffect(() => {
    blobs.current = neuBilder;
    const aktuell = new Set(folien.map((f) => JSON.stringify(f)));
    const weg = Object.keys(neuBilder).filter((k) => !aktuell.has(k));
    if (!weg.length) return;
    const zeit = setTimeout(() => {
      for (const k of weg) URL.revokeObjectURL(neuBilder[k]);
      setNeuBilder((m) => Object.fromEntries(Object.entries(m).filter(([k]) => !weg.includes(k))));
    }, 0);
    return () => clearTimeout(zeit);
  }, [folien, neuBilder]);
  useEffect(() => () => Object.values(blobs.current).forEach((u) => URL.revokeObjectURL(u)), []);

  const vorschau = (i: number) => {
    const gespeichert = p.folien.indexOf(folien[i]);
    if (gespeichert < 0) return neuBilder[JSON.stringify(folien[i])] ?? LAEDT;
    return p.bilder[i] && !geaendert ? p.bilder[i] : `/api/admin/social/${p.id}/folie/${gespeichert}`;
  };
  /** Eine Bearbeitung aus den Knöpfen anwenden (dieselben Funktionen wie das Befehlsfeld) */
  const bearbeite = (o: Operation) => {
    const r = operationAnwenden(folien, o);
    if (r.ok) setFolien(r.folien);
    else setVorschauFehler(r.fehler);
  };
  /** Ergebnis des Befehlsfelds: unveränderte Folien behalten ihr Objekt (keine unnötige Neu-Vorschau) */
  const befehlUebernehmen = (neu: Folie[]) => {
    const bekannt = new Map([...folien, ...p.folien].map((x) => [JSON.stringify(x), x]));
    setFolien(neu.map((f) => bekannt.get(JSON.stringify(f)) ?? f));
  };
  const eventTitel = (id: string) => folien.find((x): x is Extract<Folie, { art: "event" }> => x.art === "event" && x.event_id === id)?.titel ?? id;
  const pruefRot = p.pruefung?.ergebnis === "rot";
  // Rot sperrt die Freigabe nur, bis jemand den Post bearbeitet und gespeichert hat (Cursor-Prüfung 8/1)
  const rotGesperrt = pruefRot && !p.bearbeitet_am;
  const folienTitel = (f: Folie, i: number) => (i === 0 ? "Titel" : f.art === "event" ? f.titel : f.art === "schluss" ? "Schluss" : f.art);

  return (
    <div className="admin-karte" style={{ marginBottom: 14 }}>
      <div className="admin-kopfzeile">
        <div>
          <h2 style={{ margin: 0 }}>{SLOT_TEXT[p.slot] ?? p.slot}</h2>
          <small>
            {zeit(p.geplant_fuer)} · {p.kanaele.join(" + ")} · <strong>{SOCIAL_STATUS_TEXT[p.status] ?? p.status}</strong>
            {p.serie ? ` · ${SERIE_TEXT[p.serie] ?? p.serie}` : ""}
            {p.folien[0] ? ` · Layout ${p.folien[0].art}${p.folien[0].art === "event" && p.folien[0].layout === "vollbild" ? " (Vollbild)" : ""}` : ""}
          </small>
        </div>
        {p.ig_permalink || p.fb_post_id ? (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 4 }}>
            {p.ig_permalink ? (
              <a href={p.ig_permalink} target="_blank" rel="noopener noreferrer">
                auf Instagram ansehen
              </a>
            ) : null}
            {/* Beitrags-ID „Seite_Beitrag“ (Feed) bzw. Video-ID (Reel) – facebook.com/<id> öffnet beides */}
            {p.fb_post_id ? (
              <a href={`https://www.facebook.com/${encodeURIComponent(p.fb_post_id)}`} target="_blank" rel="noopener noreferrer">
                auf Facebook ansehen
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
      {p.fehler ? <div className="admin-fehler" style={{ marginTop: 10 }}>{p.fehler}</div> : null}
      {p.hinweise?.length ? (
        <div style={{ marginTop: 10, fontSize: 14, padding: "8px 12px", borderRadius: 6, background: "var(--ddd-subtle)" }}>
          {p.hinweise.join(" · ")}
        </div>
      ) : null}
      {vorschauFehler ? <div className="admin-fehler" style={{ marginTop: 10 }}>{vorschauFehler}</div> : null}
      {pruefRot ? <div className="admin-fehler" style={{ marginTop: 10 }}>Prüfung: {(p.pruefung?.meldungen ?? []).join(" · ") || "auffällig"} {rotGesperrt ? "– vor der Freigabe bearbeiten." : "– bearbeitet, Freigabe möglich."}</div> : null}

      <div style={{ display: "flex", gap: 8, overflowX: "auto", margin: "12px 0" }}>
        {folien.map((f, i) => (
          <figure key={`${f.art}-${i}-${f.art === "event" ? f.event_id : ""}`} style={{ margin: 0, flex: "0 0 auto", width: 150 }}>
            <button type="button" onClick={() => setGross(i)} aria-label={`Folie ${i + 1} groß ansehen`} title="Groß ansehen" style={{ display: "block", padding: 0, border: "none", background: "none", cursor: "zoom-in" }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- Vorschau aus der Admin-Route bzw. dem Schnappschuss */}
              <img src={vorschau(i)} alt={`Folie ${i + 1}`} loading="lazy" style={{ display: "block", width: 150, borderRadius: 6, background: "var(--ddd-subtle)" }} />
            </button>
            {bearbeitbar ? (
              <figcaption style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12 }}>
                {f.art === "event" ? (
                  <>
                    <span>{f.titel}</span>
                    {f.layout === "vollbild" || f.aufhaenger !== undefined ? (
                      <input
                        value={f.aufhaenger ?? ""}
                        maxLength={AUFHAENGER_MAX}
                        onChange={(e) => setFolien(folien.map((x, j) => (j === i && x.art === "event" ? { ...x, aufhaenger: e.target.value } : x)))}
                        aria-label="Aufhänger"
                        placeholder="Aufhänger"
                      />
                    ) : null}
                    <textarea
                      rows={2}
                      value={f.warum ?? ""}
                      maxLength={120}
                      onChange={(e) => setFolien(folien.map((x, j) => (j === i && x.art === "event" ? { ...x, warum: e.target.value } : x)))}
                      aria-label="Warum hin?"
                    />
                    <AusschnittWahl wert={f.bild.ausschnitt} label="Bildausschnitt" setzen={(w) => bearbeite({ op: "ausschnitt", folie: i + 1, wert: w })} />
                  </>
                ) : null}
                {f.art === "collage" ? (
                  <>
                    <input
                      value={f.titel}
                      maxLength={AUFHAENGER_MAX}
                      onChange={(e) => setFolien(folien.map((x, j) => (j === i && x.art === "collage" ? { ...x, titel: e.target.value } : x)))}
                      aria-label="Titel der Collage"
                    />
                    {f.bilder.map((k, kNr) => (
                      <div key={`${k.event_id}-${kNr}`} style={{ display: "flex", flexDirection: "column", gap: 2, borderTop: "1px solid var(--ddd-border)", paddingTop: 4 }}>
                        <select
                          value={k.event_id}
                          onChange={(e) => bearbeite({ op: "collage_tauschen", folie: i + 1, kachel: kNr + 1, event_id: e.target.value })}
                          aria-label={`Bild ${kNr + 1} der Collage`}
                          title={`Bild ${kNr + 1}`}
                          style={{ fontSize: 12, width: "100%" }}
                        >
                          <option value={k.event_id}>Bild {kNr + 1}: {eventTitel(k.event_id)}</option>
                          {tauschKandidaten(folien, i, kNr + 1)
                            .filter((x) => x.event_id !== k.event_id)
                            .map((x) => (
                              <option key={x.event_id} value={x.event_id}>
                                → {x.titel}
                              </option>
                            ))}
                        </select>
                        <AusschnittWahl wert={k.bild.ausschnitt} label={`Ausschnitt Bild ${kNr + 1}`} setzen={(w) => bearbeite({ op: "ausschnitt", folie: i + 1, kachel: kNr + 1, wert: w })} />
                      </div>
                    ))}
                  </>
                ) : null}
                {f.art === "liste" || f.art === "zahl" ? (
                  <input
                    value={f.unter ?? ""}
                    maxLength={AUFHAENGER_MAX}
                    onChange={(e) => setFolien(folien.map((x, j) => (j === i && (x.art === "liste" || x.art === "zahl") ? { ...x, unter: e.target.value } : x)))}
                    aria-label="Unterzeile"
                    placeholder="Unterzeile"
                  />
                ) : null}
                {f.art === "zeitleiste" ? (
                  <>
                    <span>Events nur über „Neu erzeugen“</span>
                    <AusschnittWahl wert={f.bild.ausschnitt} label="Ausschnitt Kopfbild" setzen={(w) => bearbeite({ op: "ausschnitt", folie: i + 1, wert: w })} />
                  </>
                ) : null}
                <span>
                  {i > 0 ? (
                    <>
                      <button type="button" className="admin-knopf--leise" onClick={() => schieben(i, -1)} aria-label="nach links" disabled={i === 1}>←</button>{" "}
                      <button type="button" className="admin-knopf--leise" onClick={() => schieben(i, 1)} aria-label="nach rechts">→</button>{" "}
                    </>
                  ) : (
                    <small>Titel (fest)</small>
                  )}
                  {f.art === "event" && i > 0 ? (
                    <button type="button" className="admin-knopf--leise" onClick={() => setFolien(folien.filter((_, j) => j !== i))}>
                      entfernen
                    </button>
                  ) : null}
                </span>
              </figcaption>
            ) : null}
          </figure>
        ))}
      </div>
      <Galerie bilder={folien.map((f, i) => ({ src: vorschau(i), titel: folienTitel(f, i) }))} index={gross} setIndex={setGross} />
      {frage ? (
        <Bestaetigung
          frage={frage}
          nein={() => setFrage(null)}
          ja={() => {
            setFrage(null);
            frage.los();
          }}
        />
      ) : null}
      {bearbeitbar ? <BefehlFeld postId={p.id} folien={folien} uebernehmen={befehlUebernehmen} stand={befehl} /> : null}

      {p.typ === "reel" && p.video_url ? (
        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", margin: "0 0 12px" }}>
          {/* Fertiges Reel-Video aus dem Bucket „social“ (öffentlich, so holt es auch Meta) */}
          <video src={p.video_url} controls preload="metadata" playsInline style={{ width: 180, borderRadius: 6, background: "var(--ddd-subtle)" }} />
          <a href={p.video_url} target="_blank" rel="noopener noreferrer">
            Video in neuem Tab öffnen
          </a>
        </div>
      ) : p.typ === "reel" && p.status === "freigegeben" ? (
        <p style={{ margin: "0 0 12px", fontSize: 14 }}>Video wird gebaut – das dauert einige Minuten (GitHub-Job „Social“). Danach steht das Reel auf „bereit“ und das Video erscheint hier.</p>
      ) : null}

      {p.typ !== "story" ? (
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "1fr 1fr" }}>
          <label className="admin-feld">
            Instagram-Text ({captionIg.length}/2200)
            <textarea rows={8} value={captionIg} readOnly={!bearbeitbar} onChange={(e) => setCaptionIg(e.target.value)} />
          </label>
          <label className="admin-feld">
            Facebook-Text
            <textarea rows={8} value={captionFb} readOnly={!bearbeitbar} onChange={(e) => setCaptionFb(e.target.value)} />
          </label>
        </div>
      ) : null}

      <Markierungen p={p} aktion={aktion} laeuft={laeuft} />

      {bearbeitbar ? (
        <label className="admin-feld" style={{ maxWidth: 260 }}>
          Postzeit
          <input type="datetime-local" value={geplant} onChange={(e) => setGeplant(e.target.value)} />
        </label>
      ) : null}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {bearbeitbar && geaendert ? (
          <button type="button" className="admin-knopf" disabled={laeuft} onClick={speichern}>
            Speichern
          </button>
        ) : null}
        {p.status === "vorschlag" && !geaendert ? (
          <button type="button" className="admin-knopf" disabled={laeuft || rotGesperrt} onClick={() => aktion({ aktion: "freigeben" }, "Freigegeben.")}>
            {laeuft ? "Erzeuge Folien …" : "Freigeben"}
          </button>
        ) : null}
        {p.status === "vorschlag" && !geaendert && p.typ !== "reel" ? (
          <button
            type="button"
            className="admin-knopf--leise"
            disabled={laeuft || rotGesperrt || jetztGesperrt}
            title={jetztTitel}
            onClick={() => aktion({ aktion: "freigeben", jetzt: true }, "Freigegeben – wird im nächsten Takt gepostet (höchstens 5 Minuten).", jetztFrage(true), "Ja, jetzt posten")}
          >
            Jetzt posten
          </button>
        ) : null}
        {p.status === "bereit" ? (
          <button
            type="button"
            className="admin-knopf--leise"
            disabled={laeuft || jetztGesperrt}
            title={jetztTitel}
            onClick={() => aktion({ aktion: "jetzt" }, "Wird im nächsten Takt gepostet (höchstens 5 Minuten).", jetztFrage(false), "Ja, jetzt posten")}
          >
            Jetzt posten
          </button>
        ) : null}
        {p.status === "vorschlag" ? (
          <button type="button" className="admin-knopf--leise" disabled={laeuft} onClick={() => aktion({ aktion: "neu_erzeugen" }, "Neu erzeugen angestoßen – in einigen Minuten neu laden.")}>
            Neu erzeugen
          </button>
        ) : null}
        {bearbeitbar ? (
          <button type="button" className="admin-knopf--leise" disabled={laeuft} onClick={() => aktion({ aktion: "verwerfen" }, "Verworfen.", "Diesen Post verwerfen?")}>
            Verwerfen
          </button>
        ) : null}
        {p.status === "unklar" ? (
          <>
            <button type="button" className="admin-knopf" disabled={laeuft} onClick={() => aktion({ aktion: "unklar", ist_online: true }, "Als online markiert.")}>
              Ist online
            </button>
            <button
              type="button"
              className="admin-knopf--leise"
              disabled={laeuft}
              onClick={() => aktion({ aktion: "unklar", ist_online: false }, "Wird erneut gepostet (nur Fehlendes).", "Bitte zuerst in der Instagram-App prüfen. Erneut posten holt nur nach, was fehlt (z. B. Facebook) – was schon online ist, wird nicht noch einmal gepostet. Wirklich erneut posten?")}
            >
              Erneut posten
            </button>
          </>
        ) : null}
      </div>
    </div>
  );
}

export function SocialListe() {
  const [daten, setDaten] = useState<{ heute: string; posts: Post[]; einstellungen: Einstellungen | null; bild_hosts: BildHost[]; befehl?: BefehlStand } | null>(null);
  const [meldung, setMeldung] = useState<{ text: string; art: "ok" | "fehler" } | null>(null);
  const [neuHost, setNeuHost] = useState({ host: "", nennung: "", gesperrt: false, grund: "" });
  // Filter oben: alle Arten an; verworfen und verfallen beim Öffnen aus
  const [arten, setArten] = useState<Set<string>>(() => new Set(Object.keys(TYP_TEXT)));
  const [gruppen, setGruppen] = useState<Set<string>>(() => new Set(STATUS_GRUPPEN.filter((g) => g.standard).map((g) => g.wert)));
  const umschalten = (menge: Set<string>, setzen: (m: Set<string>) => void, wert: string) => {
    const neu = new Set(menge);
    if (neu.has(wert)) neu.delete(wert);
    else neu.add(wert);
    setzen(neu);
  };

  const laden = useCallback(async () => {
    const r = await fetch("/api/admin/social", { cache: "no-store" });
    if (r.ok) setDaten(await r.json());
    else setMeldung({ text: `Laden fehlgeschlagen (${r.status})`, art: "fehler" });
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- einmal laden beim Öffnen (wie die anderen Admin-Listen)
    void laden();
  }, [laden]);

  const nachher = (text: string, art: "ok" | "fehler") => {
    setMeldung({ text, art });
    void laden();
  };

  if (!daten) return <p>Lade …</p>;
  const e = daten.einstellungen;
  const sichtbar = daten.posts.filter((p) => postSichtbar(p, arten, gruppen));
  const tage = [...new Set(sichtbar.map((p) => p.tag))].sort();
  const anzahlArt = (t: string) => daten.posts.filter((p) => p.typ === t && gruppen.has(statusGruppe(p.status))).length;
  const anzahlGruppe = (g: string) => daten.posts.filter((p) => arten.has(p.typ) && statusGruppe(p.status) === g).length;
  const offen = daten.posts.filter((p) => p.status === "vorschlag" && p.tag >= daten.heute).length;

  const schalter = async (werte: Partial<Einstellungen>, rueckfrage?: string) => {
    if (rueckfrage && !window.confirm(rueckfrage)) return;
    const r = await senden({ aktion: "einstellungen", werte });
    nachher(r.ok ? "Einstellung gespeichert." : r.fehler ?? "Fehler", r.ok ? "ok" : "fehler");
  };

  return (
    <div>
      <h1>Social</h1>
      <p className="admin-unterzeile">
        Instagram @dies.das.duesseldorf und Facebook · {offen} Vorschläge warten auf Freigabe · Stories laufen {e?.story_auto ? "automatisch" : "nur mit Freigabe"}
      </p>
      {meldung ? (
        <div className={meldung.art === "fehler" ? "admin-fehler" : "admin-karte"} role="status">
          {meldung.text}
        </div>
      ) : null}

      <div className="admin-karte">
        <h2>Schalter</h2>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
          <label>
            Modus{" "}
            <select value={e?.modus ?? "aus"} onChange={(x) => schalter({ modus: x.target.value as Einstellungen["modus"] }, x.target.value === "an" ? "Posten einschalten? Ab dann veröffentlicht der Takt fällige, bereite Posts." : undefined)}>
              <option value="aus">aus (nichts)</option>
              <option value="vorschau">vorschau (Vorschläge, kein Posten)</option>
              <option value="an">an (posten)</option>
            </select>
          </label>
          <label>
            <input type="checkbox" checked={!!e?.story_auto} onChange={(x) => schalter({ story_auto: x.target.checked })} /> Stories automatisch
          </label>
          <label>
            <input type="checkbox" checked={!!e?.facebook} onChange={(x) => schalter({ facebook: x.target.checked })} /> Facebook
          </label>
        </div>
      </div>

      <div className="admin-karte" style={{ position: "sticky", top: 0, zIndex: 5 }}>
        <div className="admin-chips" role="group" aria-label="Filter Art" style={{ alignItems: "center", margin: "0 0 8px" }}>
          <strong style={{ fontSize: 13, minWidth: 52 }}>Art</strong>
          {Object.entries(TYP_TEXT).map(([wert, text]) => (
            <button key={wert} type="button" className="admin-chip" aria-pressed={arten.has(wert)} onClick={() => umschalten(arten, setArten, wert)}>
              {text} ({anzahlArt(wert)})
            </button>
          ))}
        </div>
        <div className="admin-chips" role="group" aria-label="Filter Status" style={{ alignItems: "center", margin: 0 }}>
          <strong style={{ fontSize: 13, minWidth: 52 }}>Status</strong>
          {STATUS_GRUPPEN.map((g) => (
            <button key={g.wert} type="button" className="admin-chip" aria-pressed={gruppen.has(g.wert)} onClick={() => umschalten(gruppen, setGruppen, g.wert)}>
              {g.text} ({anzahlGruppe(g.wert)})
            </button>
          ))}
        </div>
      </div>

      {daten.posts.length === 0 ? <p>Noch keine Posts. Der Social-Job legt Vorschläge für die nächsten Tage an.</p> : tage.length === 0 ? <p>Keine Posts für diesen Filter.</p> : null}
      {tage.map((t) => (
        <section key={t}>
          <h3 className="admin-abschnitt">
            {new Date(`${t}T12:00:00Z`).toLocaleDateString("de-DE", { weekday: "long", day: "numeric", month: "long" })}
            {t === daten.heute ? " · heute" : ""}
          </h3>
          {sichtbar
            .filter((p) => p.tag === t)
            .map((p) => (
              <PostKarte key={`${p.id}-${p.bearbeitet_am ?? ""}-${p.status}`} p={p} nachher={nachher} befehl={daten.befehl ?? { aktiv: false, grund: "Befehlsfeld aus" }} einst={daten.einstellungen} />
            ))}
        </section>
      ))}

      <h3 className="admin-abschnitt">Bild-Hosts</h3>
      <div className="admin-karte">
        <p style={{ marginTop: 0 }}>
          Veranstalterfotos sind ohne Eintrag erlaubt (S8). Hier nur Nennung („Foto: …“) setzen oder einen Host sperren, wenn ein Haus widerspricht. Rausgegangen, Ticketmaster, Google, Resident Advisor und die Plattformen sind fest gesperrt.
        </p>
        <table style={{ width: "100%", fontSize: 14 }}>
          <thead>
            <tr>
              <th align="left">Host</th>
              <th align="left">Nennung</th>
              <th align="left">Status</th>
            </tr>
          </thead>
          <tbody>
            {daten.bild_hosts.map((h) => (
              <tr key={h.host}>
                <td>{h.host}</td>
                <td>{h.nennung ?? "–"}</td>
                <td>{h.gesperrt ? `gesperrt${h.grund ? ` (${h.grund})` : ""}` : "erlaubt"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <form
          style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12, alignItems: "end" }}
          onSubmit={async (x) => {
            x.preventDefault();
            const r = await senden({ aktion: "bild_host", ...neuHost });
            nachher(r.ok ? "Bild-Host gespeichert." : r.fehler ?? "Fehler", r.ok ? "ok" : "fehler");
            if (r.ok) setNeuHost({ host: "", nennung: "", gesperrt: false, grund: "" });
          }}
        >
          <label className="admin-feld">
            Host
            <input value={neuHost.host} onChange={(x) => setNeuHost({ ...neuHost, host: x.target.value })} placeholder="www.tonhalle.de" required />
          </label>
          <label className="admin-feld">
            Nennung
            <input value={neuHost.nennung} onChange={(x) => setNeuHost({ ...neuHost, nennung: x.target.value })} placeholder="Tonhalle Düsseldorf" />
          </label>
          <label className="admin-feld">
            Grund (bei Sperre)
            <input value={neuHost.grund} onChange={(x) => setNeuHost({ ...neuHost, grund: x.target.value })} />
          </label>
          <label style={{ marginBottom: 14 }}>
            <input type="checkbox" checked={neuHost.gesperrt} onChange={(x) => setNeuHost({ ...neuHost, gesperrt: x.target.checked })} /> sperren
          </label>
          <button type="submit" className="admin-knopf" style={{ marginBottom: 14 }}>
            Speichern
          </button>
        </form>
      </div>
    </div>
  );
}
