"use client";
// Event-Meldungen von der Website prüfen, bearbeiten, freigeben oder ablehnen (Plan Admin-Dashboard 4.10, Stufe 5b;
// Umzug aus dashboard/meldungen.py). Nutzerangaben werden nur als Text gezeigt.
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { BESCHREIBUNG_MAX, MELDUNG_KATEGORIEN } from "@/lib/admin/meldungen";
import { STADTTEILE } from "@/lib/admin/orte";

interface Meldung {
  id: string;
  erstellt_am: string;
  titel: string;
  kategorie: string;
  datum: string;
  datum_bis: string | null;
  uhrzeit: string | null;
  ort: string;
  adresse: string | null;
  preis: string | null;
  beschreibung: string;
  link: string | null;
  bild_pfad: string | null;
  bild_rechte: boolean;
  bild_link: string | null;
  kontakt_name: string | null;
  kontakt_email: string;
  kontakt_rolle: string;
  anmerkung: string | null;
  stadtteil_vorschlag: string | null;
  duplikate?: { id: string; titel: string; datum: string; datum_bis: string | null; uhrzeit: string | null; ort: string | null; pfad: string }[];
}

interface Erledigt {
  id: string;
  titel: string;
  datum: string;
  status: string;
  bearbeitet_am: string | null;
  ablehngrund: string | null;
  event_id: string | null;
  mail_status: "offen" | "gesendet" | "fehler" | "entfallen" | null;
  mail_gesendet_am: string | null;
  kontakt_name: string | null;
  kontakt_email: string | null;
  kontakt_rolle: string | null;
}

/** Stand der Bestätigungsmail an den Melder (pipeline/meldung_mail.py); ältere Freigaben haben keinen */
function mailText(e: Erledigt): string {
  if (e.mail_status === "gesendet") return ` · Mail gesendet ${zeit(e.mail_gesendet_am)}`;
  if (e.mail_status === "offen") return " · Mail ausstehend";
  if (e.mail_status === "fehler") return " · Mail fehlgeschlagen";
  if (e.mail_status === "entfallen") return " · keine Mail (Event vorbei oder ausgeblendet)";
  if (e.mail_status === null && e.status === "vorhanden") return "";
  return "";
}

function zeit(iso: string | null): string {
  return iso ? new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" }) : "–";
}

// Eigenes Bild: im Browser auf höchstens 1600 px verkleinern und als JPEG unter der Bucket-Grenze (2 MB) schicken;
// der Server prüft und kodiert es noch einmal neu (lib/meldung-bild.ts)
const BILD_MAX_KANTE = 1600;
const BILD_ZIEL_BYTES = 1.8 * 1024 * 1024;

async function bildFuerUpload(datei: File): Promise<string> {
  const bitmap = await createImageBitmap(datei).catch(() => {
    throw new Error("Bild lässt sich nicht lesen – bitte JPG, PNG oder WebP.");
  });
  const faktor = Math.min(1, BILD_MAX_KANTE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * faktor));
  canvas.height = Math.max(1, Math.round(bitmap.height * faktor));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Bild konnte nicht verarbeitet werden.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const qualitaet of [0.86, 0.75, 0.6]) {
    const daten = canvas.toDataURL("image/jpeg", qualitaet);
    if ((daten.length * 3) / 4 <= BILD_ZIEL_BYTES) return daten;
  }
  throw new Error("Bild ist auch verkleinert zu groß.");
}

function Karte({ m, nachher }: { m: Meldung; nachher: (text: string, art: "ok" | "fehler") => void }) {
  const [laeuft, setLaeuft] = useState(false);
  // Bild der Meldung (nach eigenem Upload ohne Neuladen der Liste, damit Änderungen im Formular bleiben)
  const [bild, setBild] = useState({ link: m.bild_link, rechte: m.bild_rechte, vorhanden: !!m.bild_pfad });
  const [bildMeldung, setBildMeldung] = useState<{ text: string; art: "ok" | "fehler" } | null>(null);

  async function bildHochladen(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const formular = ev.currentTarget;
    const f = new FormData(formular);
    const datei = f.get("datei");
    if (!(datei instanceof File) || !datei.size) return setBildMeldung({ text: "Bitte ein Bild wählen.", art: "fehler" });
    if (bild.vorhanden && !window.confirm("Das bisherige Bild der Meldung wird ersetzt und gelöscht. Weiter?")) return;
    setLaeuft(true);
    setBildMeldung(null);
    try {
      const daten = await bildFuerUpload(datei);
      const r = await fetch("/api/admin/meldungen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aktion: "bild", id: m.id, bild: daten, rechte: f.get("rechte") === "ja" }),
      });
      const d = (await r.json().catch(() => ({}))) as { fehler?: string; warnung?: string | null; bild_link?: string | null };
      if (!r.ok) return setBildMeldung({ text: d.fehler ?? "Hochladen hat nicht geklappt.", art: "fehler" });
      setBild({ link: d.bild_link ?? null, rechte: true, vorhanden: true });
      formular.reset();
      setBildMeldung(d.warnung ? { text: d.warnung, art: "fehler" } : { text: bild.vorhanden ? "Bild ersetzt." : "Bild hochgeladen.", art: "ok" });
    } catch (e) {
      setBildMeldung({ text: e instanceof Error ? e.message : "Hochladen hat nicht geklappt.", art: "fehler" });
    } finally {
      setLaeuft(false);
    }
  }

  async function senden(body: Record<string, unknown>) {
    setLaeuft(true);
    const r = await fetch("/api/admin/meldungen", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = (await r.json().catch(() => ({}))) as { fehler?: string; warnung?: string; event_id?: string; mail_job?: boolean; bild_uebernommen?: boolean; titel?: string };
    setLaeuft(false);
    if (!r.ok) return nachher(d.fehler ?? "Hat nicht geklappt.", "fehler");
    const mail = d.mail_job === false
      ? "die Mail an den Melder kommt mit dem nächsten stündlichen Lauf (sofortiger Start hat nicht geklappt)."
      : "die Mail an den Melder ist unterwegs (sofern der Versand eingeschaltet ist).";
    const text =
      body.aktion === "freigeben"
        ? `Freigegeben – Event angelegt, ${mail}`
        : body.aktion === "vorhanden"
          ? `Als schon vorhanden erledigt („${d.titel ?? "Event"}“)${d.bild_uebernommen ? ", Bild ins Event übernommen" : ""} – ${mail}`
          : "Meldung abgelehnt.";
    nachher(d.warnung ?? text, d.warnung ? "fehler" : "ok");
  }

  function freigeben(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const werte = Object.fromEntries(["titel", "kategorie", "datum", "datum_bis", "uhrzeit", "ort", "adresse", "stadtteil", "preis", "link", "beschreibung"].map((k) => [k, String(f.get(k) ?? "")]));
    if (window.confirm("Freigeben und veröffentlichen?")) senden({ aktion: "freigeben", id: m.id, werte });
  }

  function vorhanden(event: string, titel: string) {
    const bildText = bild.vorhanden && bild.rechte ? " Hat es noch kein Bild, wird das der Meldung übernommen." : "";
    if (window.confirm(`Meldung als „schon vorhanden“ erledigen und dem Einreicher den Link zu „${titel}“ schicken?${bildText}`)) {
      senden({ aktion: "vorhanden", id: m.id, event });
    }
  }

  function vorhandenPerAdresse() {
    const eingabe = window.prompt("Adresse oder ID des bestehenden Events (z. B. https://diesdas.events/event/…):");
    if (eingabe?.trim()) vorhanden(eingabe.trim(), "dieses Event");
  }

  function ablehnen() {
    const grund = window.prompt("Meldung ablehnen? Interner Grund (optional):");
    if (grund !== null) senden({ aktion: "ablehnen", id: m.id, grund });
  }

  return (
    <details className="admin-karte">
      <summary>
        <strong>{m.datum}</strong> · {m.titel} <small>– eingereicht {zeit(m.erstellt_am)}</small>
      </summary>
      {m.duplikate && m.duplikate.length > 0 && (
        <div className="admin-fehler" role="note">
          <strong>Mögliches Duplikat – dieses Event steht vielleicht schon im Kalender:</strong>
          <ul className="admin-liste">
            {m.duplikate.map((d) => (
              <li key={d.id} className="admin-liste__eintrag">
                <span>
                  <a href={`https://diesdas.events${d.pfad}`} target="_blank" rel="noreferrer">
                    {d.titel}
                  </a>{" "}
                  · {d.datum_bis && d.datum_bis !== d.datum ? `${d.datum} bis ${d.datum_bis}` : d.datum}
                  {d.uhrzeit ? `, ${d.uhrzeit}` : ""} · {d.ort ?? "–"}
                </span>
                <button className="admin-knopf admin-knopf--leise" type="button" disabled={laeuft} onClick={() => vorhanden(d.id, d.titel)}>
                  Schon vorhanden – Link schicken
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="admin-meldung">
        <form className="admin-formular" onSubmit={freigeben}>
          <label className="admin-feld admin-feld--breit">
            Titel
            <input name="titel" defaultValue={m.titel} maxLength={150} required />
          </label>
          <label className="admin-feld">
            Kategorie
            <select name="kategorie" defaultValue={m.kategorie}>
              {MELDUNG_KATEGORIEN.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-feld">
            Datum
            <input name="datum" type="date" defaultValue={m.datum} required />
          </label>
          <label className="admin-feld">
            bis (optional)
            <input name="datum_bis" type="date" defaultValue={m.datum_bis ?? ""} />
          </label>
          <label className="admin-feld">
            Uhrzeit (optional)
            <input name="uhrzeit" type="time" defaultValue={m.uhrzeit?.slice(0, 5) ?? ""} />
          </label>
          <label className="admin-feld">
            Ort
            <input name="ort" defaultValue={m.ort} maxLength={150} required />
          </label>
          <label className="admin-feld">
            Adresse
            <input name="adresse" defaultValue={m.adresse ?? ""} maxLength={200} />
          </label>
          <label className="admin-feld">
            Stadtteil {m.stadtteil_vorschlag && <small>(Vorschlag aus der PLZ)</small>}
            <input name="stadtteil" defaultValue={m.stadtteil_vorschlag ?? ""} list="admin-stadtteile-meldung" maxLength={60} />
          </label>
          <label className="admin-feld">
            Preis
            <input name="preis" defaultValue={m.preis ?? ""} maxLength={80} />
          </label>
          <label className="admin-feld admin-feld--breit">
            Link
            <input name="link" defaultValue={m.link ?? ""} maxLength={500} />
          </label>
          <label className="admin-feld admin-feld--breit">
            Beschreibung (Absätze bleiben erhalten, höchstens 2.000 Zeichen)
            <textarea name="beschreibung" defaultValue={m.beschreibung} rows={10} maxLength={BESCHREIBUNG_MAX} />
          </label>
          <div className="admin-feld--breit admin-knopfreihe">
            <button className="admin-knopf" type="submit" disabled={laeuft}>
              Freigeben & veröffentlichen
            </button>
            <button className="admin-knopf admin-knopf--leise" type="button" disabled={laeuft} onClick={vorhandenPerAdresse}>
              Schon vorhanden …
            </button>
            <button className="admin-knopf admin-knopf--leise" type="button" disabled={laeuft} onClick={ablehnen}>
              Ablehnen
            </button>
          </div>
        </form>
        <aside>
          {bild.link ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- signierter Link, nur Vorschau */}
              <img src={bild.link} alt="Bild der Meldung" className="admin-bild-vorschau" />
              <p className="admin-unterzeile">{bild.rechte ? "Bildrechte bestätigt" : "Bildrechte NICHT bestätigt – Bild wird nicht übernommen"}</p>
            </>
          ) : (
            <p className="admin-unterzeile">{bild.vorhanden ? "Bild vorhanden, Vorschau nicht ladbar." : "Kein Bild."}</p>
          )}
          <form className="admin-formular" onSubmit={bildHochladen}>
            <label className="admin-feld admin-feld--breit">
              {bild.vorhanden ? "Bild ersetzen" : "Eigenes Bild hochladen"} (JPG, PNG oder WebP)
              <input type="file" name="datei" accept="image/jpeg,image/png,image/webp" required />
            </label>
            <label className="admin-feld--breit">
              <input type="checkbox" name="rechte" value="ja" required /> Wir dürfen das Bild verwenden (eigenes Foto oder
              Erlaubnis des Veranstalters)
            </label>
            <div className="admin-feld--breit admin-knopfreihe">
              <button className="admin-knopf admin-knopf--leise" type="submit" disabled={laeuft}>
                {bild.vorhanden ? "Bild ersetzen" : "Bild hochladen"}
              </button>
            </div>
            {bildMeldung && (
              <p className={`admin-feld--breit ${bildMeldung.art === "ok" ? "admin-unterzeile" : "admin-fehler"}`} role="status">
                {bildMeldung.text}
              </p>
            )}
          </form>
          <p>
            Kontakt: {m.kontakt_name || "–"} · {m.kontakt_email} · {m.kontakt_rolle === "veranstalter" ? "Veranstalter" : "Tipp von Besucher"}
          </p>
          {m.anmerkung && <p>Anmerkung: {m.anmerkung}</p>}
        </aside>
      </div>
    </details>
  );
}

export function MeldungenListe() {
  const [offen, setOffen] = useState<Meldung[] | null>(null);
  const [erledigt, setErledigt] = useState<Erledigt[]>([]);
  const [meldung, setMeldung] = useState<{ text: string; art: "ok" | "fehler" } | null>(null);

  const laden = useCallback(async () => {
    const r = await fetch("/api/admin/meldungen", { cache: "no-store" });
    if (r.status === 401) return window.location.assign("/admin/anmelden");
    const d = (await r.json().catch(() => ({}))) as { offen?: Meldung[]; erledigt?: Erledigt[]; fehler?: string };
    if (!r.ok) return setMeldung({ text: d.fehler ?? "Meldungen nicht ladbar.", art: "fehler" });
    setOffen(d.offen ?? []);
    setErledigt(d.erledigt ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- einmaliges Laden
    laden();
  }, [laden]);

  return (
    <>
      <h1>Event-Meldungen</h1>
      <p className="admin-unterzeile">
        Über „Event melden“ eingereichte Events. Freigeben legt das Event an (Bild nur mit bestätigten Rechten) und schickt dem
        Einreicher den Link. Rechts in der Karte lässt sich ein eigenes Bild hochladen oder das eingereichte ersetzen. „Schon vorhanden“ verknüpft die Meldung mit dem bestehenden Event und schickt dessen Link. Ablehnen
        löscht das Bild, ohne Mail.
      </p>
      {meldung && <p className={meldung.art === "ok" ? "admin-karte" : "admin-fehler"} role="status">{meldung.text}</p>}
      <datalist id="admin-stadtteile-meldung">
        {STADTTEILE.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      {offen?.length === 0 && <p className="admin-karte">Keine offenen Meldungen.</p>}
      {offen?.map((m) => (
        <Karte
          key={m.id}
          m={m}
          nachher={(text, art) => {
            setMeldung({ text, art });
            laden();
          }}
        />
      ))}
      {erledigt.length > 0 && (
        <section className="admin-karte">
          <h2>Zuletzt bearbeitet</h2>
          <ul className="admin-liste">
            {erledigt.map((e) => (
              <li key={e.id} className="admin-liste__eintrag">
                <strong>{e.titel}</strong>
                <span>
                  {e.datum} · {e.status === "vorhanden" ? "schon vorhanden" : e.status} · {zeit(e.bearbeitet_am)}
                  {e.ablehngrund ? ` · ${e.ablehngrund}` : ""}
                  {mailText(e)}
                </span>
                {/* Einreicher auch nach der Bearbeitung sichtbar (Auftraggeber 10.12.2026), nur als Text bzw. mailto */}
                {e.kontakt_email && (
                  <span>
                    Eingereicht von {e.kontakt_name || "–"} · <a href={`mailto:${e.kontakt_email}`}>{e.kontakt_email}</a>
                    {" · "}
                    {e.kontakt_rolle === "veranstalter" ? "Veranstalter" : "Tipp von Besucher"}
                  </span>
                )}
                {e.event_id && <Link href={`/admin/events/${e.event_id}`}>Event</Link>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
