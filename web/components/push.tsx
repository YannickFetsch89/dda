"use client";
// Push-Mitteilungen in der App (Plan docs/plan-app-2026-11-25.md, Abschnitt 4, A19, Schritt 5; Schalter APP_PUSH):
// - MitteilungenSeite: /konto/mitteilungen mit den Schaltern „Erinnerungen“ (nur mit Konto) und „Wochenend-Tipps“
// - PushKasten: „Wochenend-Tipps aufs Handy?“ auf der Startseite und /wochenende (einmal, wegklickbar); auf
//   /wochenende bei eingeschalteten Tipps der Widerruf „Keine Wochenend-Tipps mehr“
// - WannWillstDuHin: Fenster nach dem Merken eines mehrtägigen Events (im Konto gespeichert), auch aus der Merkliste
// - GeplanteTage: gewählte Tage auf /merkliste (Browser: nur Text; App: ändern)
// Alles nur in der App sichtbar (istApp); im Browser rendern die Teile nichts bzw. einen Hinweis.
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  istApp, PUSH_KASTEN_MERKER, pushSchalten, pushStatus, pushVerfuegbar, type PushErlaubnis, type PushZustand,
} from "@/lib/app";
import { tagLang } from "@/lib/datum";
import { MERKEN_GESPEICHERT_EVENT } from "@/lib/konto/merk-store";
import { TEXT } from "@/lib/konto/texte";
import { APP_PUSH } from "@/lib/schalter";
import { WANN_OEFFNEN_EVENT, wannVorgemerkt, type WannEvent } from "@/lib/wann";
import type { DddEvent } from "@/lib/typen";
import { useHydriert } from "./client";
import { Meldung, useKontoZustand } from "./konto";

const ERINNERUNG_TEXT =
  "Am Abend vor einem Event auf deiner Merkliste erinnern wir dich daran. Bei Events über mehrere Tage am Abend vor " +
  "dem Tag, den du dir ausgesucht hast, sonst am Abend vor dem letzten Tag.";

/** Push in dieser Umgebung möglich? (Schalter, App, Plugin) – erst nach der Hydration aufrufen */
const pushMoeglich = () => APP_PUSH && istApp() && pushVerfuegbar();


// ── /konto/mitteilungen ──────────────────────────────────────────────────────
type Laden = { art: "laden" } | { art: "fertig"; erlaubnis: PushErlaubnis | null; zustand: PushZustand };

/**
 * Hinweis auf den Abschnitt „App“ der Datenschutzerklärung: erst an, wenn der Abschnitt live ist (Plan App Schritt 6,
 * Entwurf docs/entwurf-datenschutz-app-2026-12-15.md; Cursor-Prüfung Schritt 5 Befund 4). Bis dahin informiert der
 * Einwilligungstext selbst über Kennung und Firebase.
 */
const DATENSCHUTZ_APP_LIVE = true; // seit 17.12.2026 (Abschnitt „App“, rechtliche Prüfung)

export function MitteilungenSeite() {
  const hydriert = useHydriert();
  const angemeldet = useKontoZustand() === "1";
  const [z, setZ] = useState<Laden>({ art: "laden" });
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  const laden = useCallback(
    () =>
      pushStatus().then((s) =>
        setZ({ art: "fertig", erlaubnis: s.erlaubnis, zustand: s.zustand ?? { wochenende: false, erinnerungen: false, mit_konto: false } }),
      ),
    [],
  );
  useEffect(() => {
    if (hydriert && pushMoeglich()) void laden();
  }, [hydriert, laden]);

  if (!hydriert) return <div className="skeleton" style={{ height: 240 }} />;
  if (!pushMoeglich()) {
    return <Meldung>Mitteilungen gibt es in der App von dies.das. Hier im Browser kannst du nichts einschalten.</Meldung>;
  }
  if (z.art === "laden") return <div className="skeleton" style={{ height: 240 }} />;

  const schalten = async (art: "wochenende" | "erinnerungen", an: boolean) => {
    setSendet(true);
    setFehler(null);
    const r = await pushSchalten(art, an);
    setSendet(false);
    if (r.fehler) setFehler(r.fehler);
    if (r.zustand) setZ({ ...z, zustand: r.zustand });
    else await laden();
  };

  return (
    <div className="konto-bereich push-seite">
      {z.erlaubnis === "denied" && (
        <Meldung>
          Mitteilungen sind für dies.das in den Einstellungen deines Handys ausgeschaltet. Dort kannst du sie wieder
          einschalten; deine Auswahl hier bleibt bestehen.
        </Meldung>
      )}
      <section className="konto-abschnitt">
        <h2 className="d">Erinnerungen</h2>
        <div className="konto-einw">
          <label className="formular__check">
            <input
              type="checkbox"
              checked={angemeldet && z.zustand.erinnerungen}
              disabled={sendet || !angemeldet}
              onChange={(e) => void schalten("erinnerungen", e.target.checked)}
            />
            <span>
              <b>Erinnerungen an gemerkte Events. </b>
              {ERINNERUNG_TEXT}
            </span>
          </label>
          {!angemeldet && (
            <p className="push-hinweis">
              Für Erinnerungen an deine Merkliste <Link href="/konto/anmelden?weiter=/konto/mitteilungen">melde dich an</Link>.
            </p>
          )}
        </div>
      </section>
      <section className="konto-abschnitt">
        <h2 className="d">Wochenend-Tipps</h2>
        <div className="konto-einw">
          <label className="formular__check">
            <input
              type="checkbox"
              checked={z.zustand.wochenende}
              disabled={sendet}
              onChange={(e) => void schalten("wochenende", e.target.checked)}
            />
            <span>
              <b>Wochenend-Tipps donnerstags. </b>
              {TEXT.pushWochenende}
            </span>
          </label>
        </div>
      </section>
      {fehler && <Meldung art="fehler">{fehler}</Meldung>}
      {DATENSCHUTZ_APP_LIVE && (
        <p className="push-hinweis">
          Was wir dafür speichern, steht in der <Link href="/datenschutz#app">Datenschutzerklärung</Link>.
        </p>
      )}
    </div>
  );
}

// ── Kasten „Wochenend-Tipps aufs Handy?“ ─────────────────────────────────────
type KastenZustand = "aus" | "frage" | "an" | "erledigt";

export function PushKasten({ widerruf = false }: { widerruf?: boolean }) {
  const hydriert = useHydriert();
  const [k, setK] = useState<KastenZustand>("aus");
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    if (!hydriert || !pushMoeglich()) return;
    let ab = false;
    void pushStatus().then((s) => {
      if (ab) return;
      if (s.zustand?.wochenende) return setK(widerruf ? "an" : "aus");
      let weg = false;
      try {
        weg = !!localStorage.getItem(PUSH_KASTEN_MERKER);
      } catch {
        weg = true;
      }
      setK(weg ? "aus" : "frage");
    });
    return () => {
      ab = true;
    };
  }, [hydriert, widerruf]);

  const wegklicken = () => {
    try {
      localStorage.setItem(PUSH_KASTEN_MERKER, String(Date.now()));
    } catch {
      // ohne Merker: Kasten kommt beim nächsten Mal wieder
    }
    setK("aus");
  };
  const schalten = async (an: boolean) => {
    setSendet(true);
    setFehler(null);
    const r = await pushSchalten("wochenende", an);
    setSendet(false);
    if (r.fehler) return setFehler(r.fehler);
    if (an) {
      try {
        localStorage.setItem(PUSH_KASTEN_MERKER, String(Date.now()));
      } catch {
        // egal
      }
    }
    setK(an ? "erledigt" : "aus");
  };

  if (k === "aus") return null;
  if (k === "an") {
    return (
      <p className="push-widerruf">
        Du bekommst die Wochenend-Tipps donnerstags aufs Handy.{" "}
        <button type="button" className="link konto-textknopf" disabled={sendet} onClick={() => void schalten(false)}>
          Keine Wochenend-Tipps mehr
        </button>
        {fehler && <span role="alert"> {fehler}</span>}
      </p>
    );
  }
  return (
    <section className="push-kasten" aria-labelledby="push-kasten-titel">
      <span className="icon push-kasten__symbol" aria-hidden data-icon="notifications_active" />
      <div className="push-kasten__text">
        {k === "erledigt" ? (
          <p className="push-kasten__titel d" id="push-kasten-titel" role="status">Abgemacht – ab Donnerstag kommen die Tipps.</p>
        ) : (
          <>
            <h2 className="push-kasten__titel d" id="push-kasten-titel">Wochenend-Tipps aufs Handy?</h2>
            <p>{TEXT.pushWochenende}</p>
            <div className="push-kasten__knoepfe">
              <button type="button" className="btn btn--gold" disabled={sendet} onClick={() => void schalten(true)}>
                Ja, schick mir die Tipps
              </button>
              <button type="button" className="link konto-textknopf" onClick={wegklicken}>Nein, danke</button>
            </div>
            {fehler && <Meldung art="fehler">{fehler}</Meldung>}
          </>
        )}
      </div>
    </section>
  );
}

// ── Fenster „Wann willst du hin?“ (A19) ──────────────────────────────────────
const heuteBerlin = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());

/** Einmal im Rahmen: hört auf bestätigte Merkungen und auf „Tag ändern“ aus der Merkliste. */
export function WannWillstDuHin() {
  const [ev, setEv] = useState<WannEvent | null>(null);

  useEffect(() => {
    if (!APP_PUSH || !istApp()) return;
    const gespeichert = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; gespeichert?: string }>).detail;
      const vorgemerkt = wannVorgemerkt(d.id);
      if (vorgemerkt && d.gespeichert === "konto") setEv(vorgemerkt);
    };
    const oeffnen = (e: Event) => setEv((e as CustomEvent<WannEvent>).detail);
    window.addEventListener(MERKEN_GESPEICHERT_EVENT, gespeichert);
    window.addEventListener(WANN_OEFFNEN_EVENT, oeffnen);
    return () => {
      window.removeEventListener(MERKEN_GESPEICHERT_EVENT, gespeichert);
      window.removeEventListener(WANN_OEFFNEN_EVENT, oeffnen);
    };
  }, []);

  return ev ? <WannDialog key={ev.id} ev={ev} onEnde={() => setEv(null)} /> : null;
}

function WannDialog({ ev, onEnde }: { ev: WannEvent; onEnde: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const heute = heuteBerlin();
  const von = ev.datum > heute ? ev.datum : heute;
  const [tag, setTag] = useState(ev.geplant && ev.geplant >= von && ev.geplant <= ev.datumBis ? ev.geplant : von);
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const speichern = async (wert: string | null) => {
    setSendet(true);
    setFehler(null);
    try {
      const r = await fetch(`/api/konto/merkliste/${encodeURIComponent(ev.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ geplant_am: wert }),
        cache: "no-store",
      });
      const d = (await r.json().catch(() => ({}))) as { fehler?: string };
      if (!r.ok) throw new Error(d.fehler ?? "Das hat leider nicht geklappt.");
      window.dispatchEvent(new CustomEvent(WANN_GESPEICHERT_EVENT, { detail: { id: ev.id, geplant: wert } }));
      ref.current?.close();
    } catch (e) {
      setFehler(e instanceof Error ? e.message : "Das hat leider nicht geklappt.");
    } finally {
      setSendet(false);
    }
  };

  return (
    <dialog ref={ref} className="wann-dialog" aria-labelledby="wann-titel" onClose={onEnde}>
      <h2 className="d" id="wann-titel">Wann willst du hin?</h2>
      <p className="wann-dialog__event">{ev.titel}</p>
      {ev.endeOffen ? (
        // Ende offen (Plan Ausstellungen 4.8): das gespeicherte Ende ist vorläufig und wird nicht genannt
        <p>Ein Ende steht noch nicht fest. Wir erinnern dich am Abend vor deinem Tag.</p>
      ) : (
        <p>
          Läuft bis {tagLang(ev.datumBis, false)}. Wir erinnern dich am Abend vorher an deinen Tag; ohne Tag am Abend vor
          dem letzten Tag.
        </p>
      )}
      <label className="formular__label" htmlFor="wann-tag">Dein Tag</label>
      <input id="wann-tag" type="date" min={von} max={ev.datumBis} value={tag} onChange={(e) => setTag(e.target.value)} />
      {tag === heute && <p className="push-hinweis">Für heute gibt es keine Erinnerung mehr.</p>}
      {fehler && <Meldung art="fehler">{fehler}</Meldung>}
      <div className="wann-dialog__knoepfe">
        <button type="button" className="btn btn--gold" disabled={sendet || !tag} onClick={() => void speichern(tag)}>
          Tag speichern
        </button>
        <button type="button" className="btn btn--outline" disabled={sendet} onClick={() => void speichern(null)}>
          Weiß ich noch nicht
        </button>
      </div>
    </dialog>
  );
}

export const WANN_GESPEICHERT_EVENT = "ddd-wann-gespeichert";

// ── Gewählte Tage auf /merkliste ─────────────────────────────────────────────
export function GeplanteTage({ events, geplant, heute }: { events: DddEvent[]; geplant: Record<string, string | null>; heute: string }) {
  const hydriert = useHydriert();
  // Vom Server geladene Tage, darüber die eben im Fenster gespeicherten
  const [neu, setNeu] = useState<Record<string, string | null>>({});
  const tage = { ...geplant, ...neu };
  useEffect(() => {
    const gespeichert = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; geplant: string | null }>).detail;
      setNeu((t) => ({ ...t, [d.id]: d.geplant }));
    };
    window.addEventListener(WANN_GESPEICHERT_EVENT, gespeichert);
    return () => window.removeEventListener(WANN_GESPEICHERT_EVENT, gespeichert);
  }, []);
  if (!APP_PUSH || !hydriert) return null;

  const app = istApp();
  const mehrtaegig = events.filter((e) => e.datum_bis && e.datum_bis > e.datum && e.datum_bis >= heute);
  const zeilen = app ? mehrtaegig : mehrtaegig.filter((e) => tage[e.id]);
  if (!zeilen.length) return null;

  return (
    <section className="geplante-tage" aria-labelledby="geplante-tage-titel">
      <h2 className="geplante-tage__titel" id="geplante-tage-titel">Deine Tage bei längeren Events</h2>
      <ul>
        {zeilen.map((e) => {
          const t = tage[e.id] ?? null;
          const gueltig = t !== null && t >= e.datum && t <= e.datum_bis!;
          return (
            <li key={e.id}>
              <span className="geplante-tage__name">{e.titel}</span>
              <span className="geplante-tage__tag">
                {t === null ? "Noch kein Tag gewählt" : gueltig ? tagLang(t, false) : "Tag liegt nicht mehr in der Laufzeit, bitte neu wählen"}
              </span>
              {app && (
                <button
                  type="button"
                  className="link konto-textknopf"
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent<WannEvent>(WANN_OEFFNEN_EVENT, {
                        detail: { id: e.id, titel: e.titel, datum: e.datum, datumBis: e.datum_bis!, endeOffen: e.ende_offen, geplant: t },
                      }),
                    )
                  }
                >
                  {t === null ? "Tag wählen" : "Tag ändern"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
