"use client";
// Kasten „Aufmacher“ (Plan docs/plan-magazin-aufmacher-2026-12-02.md, Abschnitt 5): Vorschau in allen Formaten,
// Varianten mit Prüfergebnis, Auswahl per Klick, „Schrift selbst setzen“, eigenes Bild hochladen, neues Bild erzeugen.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { mitteText, type AufmacherMitte } from "@/lib/magazin-aufmacher-mitte";

export interface AufmacherVariante {
  id: string;
  art: "ki" | "foto";
  pfad: string;
  stil?: string;
  alt?: string;
  nachweis?: string;
  text_im_bild?: boolean;
  im_text?: boolean;
  bildzeile?: string;
  unterzeile?: string;
  fotorealistisch?: boolean;
  kosten_usd?: number;
  hinweis?: string | null;
  durch?: string;
  pruefung?: { gelesene_bildzeile?: string; gelesene_unterzeile?: string; anmerkung?: string };
  /** Schrift mittig (Plan Aufmacher Abschnitt 12): vom Job gemessen und ggf. korrigiert */
  mitte?: AufmacherMitte | null;
}
export interface AufmacherDaten {
  gewaehlt?: string | null;
  bildzeile?: string;
  unterzeile?: string;
  briefing?: { bildzeile?: string; unterzeile?: string; szene?: string };
  varianten?: AufmacherVariante[];
}

const KOPF = { "Content-Type": "application/json" };
const STIL: Record<string, string> = {
  aquarell: "Aquarell", gouache: "Gouache", papierschnitt: "Papierschnitt", knete: "Knete", buntstift: "Buntstift",
  siebdruck: "Siebdruck", litho: "Lithografie", linol: "Linolschnitt",
};
const usd = (n: number) => `${n.toFixed(2).replace(".", ",")} $`;
const zuschnitt = (pfad: string, z: "16x9" | "4x3" | "1x1") => `/magazin-bild/${z}${pfad}`;

/** Bild im Browser prüfen und auf höchstens 1920 px Breite als WebP (sonst JPEG) verkleinern. */
async function bildVorbereiten(datei: File): Promise<{ ok: true; daten: string } | { ok: false; fehler: string }> {
  const url = URL.createObjectURL(datei);
  try {
    const img = await new Promise<HTMLImageElement>((ok, nein) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => nein(new Error("Bild lässt sich nicht lesen."));
      i.src = url;
    });
    if (img.naturalWidth < 1200) return { ok: false, fehler: "Mindestens 1200 px breit." };
    if (img.naturalWidth / img.naturalHeight < 1.3) return { ok: false, fehler: "Bitte ein Querformat (mindestens etwa 4:3)." };
    const breite = Math.min(1920, img.naturalWidth);
    const hoehe = Math.round((img.naturalHeight * breite) / img.naturalWidth);
    const c = document.createElement("canvas");
    c.width = breite;
    c.height = hoehe;
    c.getContext("2d")!.drawImage(img, 0, 0, breite, hoehe);
    let daten = c.toDataURL("image/webp", 0.86);
    if (!daten.startsWith("data:image/webp")) daten = c.toDataURL("image/jpeg", 0.86);
    return { ok: true, daten };
  } catch (e) {
    return { ok: false, fehler: e instanceof Error ? e.message : "Bild lässt sich nicht lesen." };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function AufmacherKasten({
  beitragId,
  heroBild,
  aufmacher,
  veroeffentlicht,
  onGeaendert,
}: {
  beitragId: string;
  heroBild: string | null;
  aufmacher: AufmacherDaten | null;
  veroeffentlicht: boolean;
  onGeaendert: () => void;
}) {
  const [kosten, setKosten] = useState<{ bild_usd_monat: number; deckel_usd: number; preis_je_bild_usd: number } | null>(null);
  const [meldung, setMeldung] = useState<{ art: "ok" | "fehler"; text: string } | null>(null);
  const [laeuft, setLaeuft] = useState(false);
  const [schriftFuer, setSchriftFuer] = useState<string | null>(null);
  const varianten = [...(aufmacher?.varianten ?? [])].reverse();
  const bildzeile = aufmacher?.bildzeile ?? aufmacher?.briefing?.bildzeile ?? "";
  const unterzeile = aufmacher?.unterzeile ?? aufmacher?.briefing?.unterzeile ?? "";

  const kostenLaden = useCallback(async () => {
    const r = await fetch(`/api/admin/magazin/${beitragId}/aufmacher`, { cache: "no-store" });
    if (r.ok) setKosten(await r.json());
  }, [beitragId]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- einmaliges Laden beim Öffnen
    kostenLaden();
  }, [kostenLaden]);

  async function senden(body: Record<string, unknown>, erfolg: string) {
    setLaeuft(true);
    setMeldung(null);
    const r = await fetch(`/api/admin/magazin/${beitragId}/aufmacher`, { method: "POST", headers: KOPF, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as { fehler?: string };
    setLaeuft(false);
    if (!r.ok) {
      setMeldung({ art: "fehler", text: r.status === 413 ? "Bild zu groß für den Server – bitte kleiner exportieren." : (d.fehler ?? "Hat nicht geklappt.") });
      return false;
    }
    setMeldung({ art: "ok", text: erfolg });
    onGeaendert();
    return true;
  }

  function erzeugen(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const n = Number(f.get("varianten") ?? 1);
    const ohne = f.get("ohne_schrift") === "on";
    const preis = kosten?.preis_je_bild_usd ?? 0.1;
    if (!window.confirm(`${n} neue Variante${n > 1 ? "n" : ""} erzeugen? Kosten etwa ${usd(n * preis)} (bei Schriftfehlern bis ${usd(n * preis * 3)}).`)) return;
    senden(
      {
        aktion: "erzeugen",
        varianten: n,
        hinweis: String(f.get("hinweis") ?? ""),
        bildzeile: String(f.get("bildzeile") ?? ""),
        unterzeile: String(f.get("unterzeile") ?? ""),
        ohne_schrift: ohne,
      },
      "Job gestartet – die Bilder erscheinen in etwa 3–5 Minuten. Dann „Neu laden“.",
    );
  }

  async function hochladen(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const datei = f.get("datei");
    if (!(datei instanceof File) || !datei.size) return setMeldung({ art: "fehler", text: "Bitte ein Bild wählen." });
    const fremd = f.get("herkunft") === "fremd";
    if (fremd && String(f.get("nachweis") ?? "").trim().length < 3) return setMeldung({ art: "fehler", text: "Bei fremden Bildern ist der Bildnachweis Pflicht." });
    const waehlen = f.get("waehlen") === "on";
    if (waehlen && veroeffentlicht && !window.confirm("Der Beitrag ist veröffentlicht – das hochgeladene Bild erscheint sofort auf der Seite. Hochladen und wählen?")) return;
    const vorbereitet = await bildVorbereiten(datei);
    if (!vorbereitet.ok) return setMeldung({ art: "fehler", text: vorbereitet.fehler });
    const ok = await senden(
      {
        aktion: "hochladen",
        bild: vorbereitet.daten,
        alt: String(f.get("alt") ?? ""),
        fremd,
        nachweis: fremd ? String(f.get("nachweis") ?? "") : "",
        waehlen,
      },
      "Bild hochgeladen.",
    );
    if (ok) form.reset();
  }

  function schriftSetzen(e: FormEvent<HTMLFormElement>, variante: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    senden({ aktion: "schrift", variante, bildzeile: String(f.get("bildzeile") ?? ""), unterzeile: String(f.get("unterzeile") ?? "") }, "Neue Variante mit eigener Schrift angelegt.").then(
      (ok) => ok && setSchriftFuer(null),
    );
  }

  return (
    <section className="admin-karte am-kasten">
      <h2>Aufmacher</h2>
      {meldung && <p className={meldung.art === "ok" ? "admin-unterzeile" : "admin-fehler"} role="status">{meldung.text}</p>}

      {heroBild ? (
        <div className="am-vorschau">
          <figure className="am-gross">
            {/* eslint-disable-next-line @next/next/no-img-element -- Vorschau der Zuschnitt-Route */}
            <img src={zuschnitt(heroBild, "16x9")} alt="Aufmacher 16:9" />
            <figcaption>Beitragsseite (16:9){heroBild.startsWith("/fallback/") ? " · Rubrik-Ersatzbild" : ""}</figcaption>
          </figure>
          <div className="am-klein">
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={zuschnitt(heroBild, "16x9")} alt="" className="am-karte" />
              <figcaption>Karte</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={zuschnitt(heroBild, "16x9")} alt="" className="am-messenger" />
              <figcaption>Messenger (1,91:1)</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={zuschnitt(heroBild, "4x3")} alt="" className="am-43" />
              <figcaption>4:3</figcaption>
            </figure>
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={zuschnitt(heroBild, "1x1")} alt="" className="am-11" />
              <figcaption>1:1 (Google)</figcaption>
            </figure>
          </div>
        </div>
      ) : (
        <p className="admin-unterzeile">Noch kein Aufmacher – ohne Bild kann der Beitrag nicht veröffentlicht werden.</p>
      )}

      <h3>Varianten {varianten.length ? `(${varianten.length})` : ""}</h3>
      {!varianten.length && <p className="admin-unterzeile">Noch keine eigenen Bilder. Unten erzeugen oder hochladen.</p>}
      <ul className="am-varianten">
        {varianten.map((v) => {
          const gewaehlt = aufmacher?.gewaehlt === v.id || heroBild === v.pfad;
          return (
            <li key={v.id} className={gewaehlt ? "am-variante am-variante--gewaehlt" : "am-variante"}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={zuschnitt(v.pfad, "16x9")} alt={v.alt ?? ""} loading="lazy" />
              <p className="am-marken">
                <span>{v.art === "foto" ? "Foto" : `KI · ${STIL[v.stil ?? ""] ?? v.stil ?? ""}`}</span>
                {v.art === "ki" && (v.text_im_bild ? <span className="am-ok">Schrift geprüft ✓</span> : <span>Schrift vom Renderer{v.bildzeile ? ` („${v.bildzeile}“)` : ""}</span>)}
                {v.art === "ki" && v.text_im_bild && (() => {
                  const m = mitteText(v.mitte);
                  return m && <span className={m.warn ? "am-warn" : "am-ok"}>{m.text}</span>;
                })()}
                {v.fotorealistisch && <span className="am-warn">fotorealistisch → „Symbolbild (KI)“</span>}
                {v.art === "foto" && v.nachweis && <span>Nachweis: {v.nachweis}</span>}
                {v.im_text && <span className="am-warn">Zwischenbild im Text – nicht als Aufmacher gedacht</span>}
                {typeof v.kosten_usd === "number" && v.kosten_usd > 0 && <span>{usd(v.kosten_usd)}</span>}
                {gewaehlt && <span className="am-ok">gewählt</span>}
              </p>
              {v.pruefung?.gelesene_bildzeile && <p className="admin-unterzeile">Gelesen: „{v.pruefung.gelesene_bildzeile}“ / „{v.pruefung.gelesene_unterzeile}“</p>}
              {v.hinweis && <p className="admin-unterzeile">Hinweis: {v.hinweis}</p>}
              <div className="admin-aktionen">
                {!gewaehlt && (
                  <button
                    type="button"
                    className="admin-knopf"
                    disabled={laeuft}
                    onClick={() =>
                      (!veroeffentlicht || window.confirm("Der Beitrag ist veröffentlicht – das neue Bild erscheint sofort auf der Seite. Wählen?")) &&
                      senden({ aktion: "waehlen", variante: v.id }, "Aufmacher gewählt.")
                    }
                  >
                    Als Aufmacher wählen
                  </button>
                )}
                {v.art === "ki" && v.text_im_bild === false && (
                  <button type="button" className="admin-knopf admin-knopf--leise" disabled={laeuft} onClick={() => setSchriftFuer(schriftFuer === v.id ? null : v.id)}>
                    Schrift selbst setzen
                  </button>
                )}
              </div>
              {schriftFuer === v.id && (
                <form className="admin-formular" onSubmit={(e) => schriftSetzen(e, v.id)}>
                  <label className="admin-feld">
                    Bildzeile (höchstens 32 Zeichen)
                    <input name="bildzeile" defaultValue={v.bildzeile ?? bildzeile} maxLength={32} required />
                  </label>
                  <label className="admin-feld">
                    Unterzeile (höchstens 40 Zeichen, Stichworte mit „ · “)
                    <input name="unterzeile" defaultValue={v.unterzeile ?? unterzeile} maxLength={40} required />
                  </label>
                  <div className="admin-feld--breit">
                    <button className="admin-knopf" type="submit" disabled={laeuft}>
                      Als neue Variante anlegen (kostenlos)
                    </button>
                  </div>
                </form>
              )}
            </li>
          );
        })}
      </ul>
      <p className="admin-aktionen">
        <button type="button" className="admin-knopf admin-knopf--leise" onClick={() => { onGeaendert(); kostenLaden(); }}>
          Neu laden
        </button>
      </p>

      <details className="am-bereich">
        <summary>Neues Bild erzeugen (KI)</summary>
        <form className="admin-formular" onSubmit={erzeugen}>
          <label className="admin-feld">
            Anzahl Varianten
            <select name="varianten" defaultValue="1">
              <option value="1">1</option>
              <option value="2">2</option>
            </select>
          </label>
          <label className="admin-feld">
            Hinweis (optional, z. B. „mehr Winter“, „ohne Menschen“)
            <input name="hinweis" maxLength={200} />
          </label>
          <label className="admin-feld">
            Bildzeile (leer = bisherige: „{bildzeile || "aus dem Beitrag"}“)
            <input name="bildzeile" maxLength={32} placeholder={bildzeile} />
          </label>
          <label className="admin-feld">
            Unterzeile (leer = bisherige)
            <input name="unterzeile" maxLength={40} placeholder={unterzeile} />
          </label>
          <label className="admin-feld admin-feld--breit">
            <span>
              <input type="checkbox" name="ohne_schrift" /> Motiv ohne Schrift (danach „Schrift selbst setzen“)
            </span>
          </label>
          <p className="admin-feld--breit admin-unterzeile">
            Etwa {usd(kosten?.preis_je_bild_usd ?? 0.1)} je Bild inkl. Schriftprüfung; bei Schriftfehlern bis zu drei Versuche.
            {kosten && ` Diesen Monat: ${usd(kosten.bild_usd_monat)} von ${usd(kosten.deckel_usd)}.`}
          </p>
          <div className="admin-feld--breit">
            <button className="admin-knopf" type="submit" disabled={laeuft}>
              Erzeugen
            </button>
          </div>
        </form>
      </details>

      <details className="am-bereich">
        <summary>Eigenes Bild hochladen</summary>
        <form className="admin-formular" onSubmit={hochladen}>
          <label className="admin-feld">
            Bild (Querformat, mindestens 1200 px breit)
            <input type="file" name="datei" accept="image/jpeg,image/png,image/webp" required />
          </label>
          <label className="admin-feld">
            Alt-Text (Bildbeschreibung)
            <input name="alt" required minLength={5} maxLength={200} />
          </label>
          <fieldset className="admin-feld">
            <legend>Herkunft</legend>
            <label>
              <input type="radio" name="herkunft" value="eigen" defaultChecked /> eigenes Foto (kein Nachweis)
            </label>
            <label>
              <input type="radio" name="herkunft" value="fremd" /> fremdes Bild (mit Erlaubnis, Nachweis Pflicht)
            </label>
          </fieldset>
          <label className="admin-feld">
            Bildnachweis – nur bei fremden Bildern
            <input name="nachweis" maxLength={200} placeholder="z. B. Foto: Name / Quelle" />
          </label>
          <label className="admin-feld">
            <span>
              <input type="checkbox" name="waehlen" defaultChecked={!veroeffentlicht} /> sofort als Aufmacher wählen
            </span>
          </label>
          <div className="admin-feld--breit">
            <button className="admin-knopf" type="submit" disabled={laeuft}>
              Hochladen
            </button>
          </div>
        </form>
      </details>
    </section>
  );
}
