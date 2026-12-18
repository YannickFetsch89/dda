"use client";
// Stadtereignisse (Plan Ausblick-Highlights E12): Liste nach Monat, Bearbeiten in einem Formular, neue Einträge.
// Ein Termin erscheint auf der Website nur mit Beleg (Häkchen „Termin belegt“ plus Quelle), sonst „Termin folgt“.
// Ausblenden statt Löschen (aktiv).
import { useCallback, useEffect, useState, type FormEvent } from "react";

interface Ereignis {
  id: string;
  name: string;
  kategorie: string | null;
  monat: string;
  datum_von: string | null;
  datum_bis: string | null;
  termin_belegt: boolean;
  ort: string | null;
  beschreibung: string | null;
  besucher_ca: string | null;
  bedeutung: number;
  website: string | null;
  quelle_url: string | null;
  link_intern: string | null;
  aktiv: boolean;
  geaendert_am: string;
}

const KOPF = { "Content-Type": "application/json" };
const TEXTFELDER: { feld: keyof Ereignis; text: string; typ?: string; lang?: boolean }[] = [
  { feld: "name", text: "Name" },
  { feld: "monat", text: "Monat (JJJJ-MM)" },
  { feld: "datum_von", text: "Beginn", typ: "date" },
  { feld: "datum_bis", text: "Ende (mehrtägig)", typ: "date" },
  { feld: "ort", text: "Ort" },
  { feld: "kategorie", text: "Kategorie (z. B. kultur, outdoor)" },
  { feld: "besucher_ca", text: "Besucher (ca.)" },
  { feld: "quelle_url", text: "Quelle des Termins (https)" },
  { feld: "website", text: "Website (https)" },
  { feld: "link_intern", text: "Interner Link (z. B. /weihnachtsmaerkte)" },
  { feld: "beschreibung", text: "Beschreibung", lang: true },
];

function wann(e: Ereignis): string {
  if (!e.termin_belegt || !e.datum_von) return "Termin folgt";
  const d = (iso: string) => iso.split("-").reverse().join(".");
  return e.datum_bis && e.datum_bis !== e.datum_von ? `${d(e.datum_von)}–${d(e.datum_bis)}` : d(e.datum_von);
}

function Formular({ e, onFertig }: { e: Ereignis | null; onFertig: (text: string) => void }) {
  const [fehler, setFehler] = useState<string | null>(null);
  const [laeuft, setLaeuft] = useState(false);

  async function speichern(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const felder: Record<string, unknown> = {};
    for (const t of TEXTFELDER) {
      const neu = String(f.get(t.feld) ?? "").trim();
      const alt = e ? String(e[t.feld] ?? "") : "";
      if (!e || neu !== alt) felder[t.feld] = neu;
    }
    const bedeutung = Number(f.get("bedeutung"));
    if (!e || bedeutung !== e.bedeutung) felder.bedeutung = bedeutung;
    for (const s of ["termin_belegt", "aktiv"] as const) {
      const an = f.get(s) === "on";
      if (!e || an !== e[s]) felder[s] = an;
    }
    if (e && !Object.keys(felder).length) return onFertig("Keine Änderung.");
    setLaeuft(true);
    const r = await fetch("/api/admin/stadtereignisse", {
      method: "POST",
      headers: KOPF,
      body: JSON.stringify(e ? { aktion: "aendern", id: e.id, felder } : { aktion: "anlegen", felder }),
    });
    const daten = (await r.json().catch(() => ({}))) as Record<string, unknown>;
    setLaeuft(false);
    if (!r.ok) return setFehler(String(daten.fehler ?? "Speichern hat nicht geklappt."));
    onFertig(e ? "Gespeichert." : "Angelegt.");
  }

  return (
    <form className="admin-karte admin-formular" onSubmit={speichern}>
      <h2 className="admin-feld--breit">{e ? `Bearbeiten: ${e.name}` : "Neues Stadtereignis"}</h2>
      {TEXTFELDER.map((t) => {
        const wert = e ? String(e[t.feld] ?? "") : "";
        return (
          <label key={t.feld} className={`admin-feld${t.lang ? " admin-feld--breit" : ""}`}>
            <span>{t.text}</span>
            {t.lang ? <textarea name={t.feld} defaultValue={wert} rows={3} /> : <input name={t.feld} type={t.typ ?? "text"} defaultValue={wert} />}
          </label>
        );
      })}
      <label className="admin-feld">
        <span>Bedeutung</span>
        <select name="bedeutung" defaultValue={String(e?.bedeutung ?? 2)}>
          <option value="1">1 – sehr groß</option>
          <option value="2">2 – groß</option>
          <option value="3">3 – mittel</option>
        </select>
      </label>
      <fieldset className="admin-feld admin-feld--breit admin-schalter">
        <label title="Nur ankreuzen, wenn die Quelle oben den Termin nennt. Sonst steht auf der Website „Termin folgt“.">
          <input type="checkbox" name="termin_belegt" defaultChecked={e?.termin_belegt ?? false} /> Termin belegt (Quelle nennt Beginn)
        </label>
        <label>
          <input type="checkbox" name="aktiv" defaultChecked={e?.aktiv ?? true} /> auf der Website zeigen
        </label>
      </fieldset>
      {fehler && <p className="admin-fehler admin-feld--breit" role="alert">{fehler}</p>}
      <div className="admin-feld--breit">
        <button className="admin-knopf" type="submit" disabled={laeuft}>
          {laeuft ? "Speichert …" : e ? "Speichern" : "Anlegen"}
        </button>{" "}
        <button className="admin-knopf admin-knopf--leise" type="button" onClick={() => onFertig("")}>
          Abbrechen
        </button>
      </div>
    </form>
  );
}

export function StadtereignisseListe() {
  const [liste, setListe] = useState<Ereignis[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [offen, setOffen] = useState<Ereignis | "neu" | null>(null);

  const laden = useCallback(async () => {
    const r = await fetch("/api/admin/stadtereignisse", { cache: "no-store" });
    if (r.status === 401) return window.location.assign("/admin/anmelden");
    const daten = (await r.json().catch(() => ({}))) as { eintraege?: Ereignis[]; fehler?: string };
    if (!r.ok) return setFehler(daten.fehler ?? "Laden hat nicht geklappt.");
    setFehler(null);
    setListe(daten.eintraege ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- einmal laden beim Öffnen (wie Newsletter)
    void laden();
  }, [laden]);

  const fertig = (text: string) => {
    setOffen(null);
    setMeldung(text || null);
    void laden();
  };

  return (
    <>
      <h1>Stadtereignisse</h1>
      <p className="admin-unterzeile">
        Band über den Highlights im Ausblick (Rheinkirmes, Japan-Tag, Karneval …). Ein Datum erscheint nur mit Häkchen „Termin
        belegt“ und Quelle, sonst „Termin folgt“ im Monat. Gibt es ein passendes Event im Kalender, verlinkt das Band darauf.
      </p>
      {meldung && <p className="admin-karte" role="status">{meldung}</p>}
      {fehler && <p className="admin-fehler" role="alert">{fehler}</p>}
      {offen ? (
        <Formular key={offen === "neu" ? "neu" : offen.id} e={offen === "neu" ? null : offen} onFertig={fertig} />
      ) : (
        <p>
          <button type="button" className="admin-knopf" onClick={() => setOffen("neu")}>
            Neues Stadtereignis
          </button>
        </p>
      )}
      {liste && (
        <div className="admin-tabelle-rahmen">
          <table className="admin-tabelle">
            <thead>
              <tr>
                <th>Monat</th>
                <th>Name</th>
                <th>Termin</th>
                <th>Ort</th>
                <th>Bedeutung</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {liste.length === 0 && (
                <tr>
                  <td colSpan={6}>Noch keine Einträge – SQL database/ausblick_highlights_daten_2026-12-18.sql ausgeführt?</td>
                </tr>
              )}
              {liste.map((e) => (
                <tr key={e.id} className={e.aktiv ? undefined : "admin-zeile--grau"}>
                  <td>{e.monat}</td>
                  <td>
                    {e.name}
                    {!e.aktiv && <small> · ausgeblendet</small>}
                  </td>
                  <td>
                    {wann(e)}
                    {e.termin_belegt && e.quelle_url && (
                      <>
                        {" "}
                        <a href={e.quelle_url} target="_blank" rel="noopener noreferrer">
                          <small>Quelle</small>
                        </a>
                      </>
                    )}
                  </td>
                  <td>{e.ort ?? "–"}</td>
                  <td>{e.bedeutung}</td>
                  <td>
                    <button type="button" className="admin-knopf admin-knopf--leise" onClick={() => setOffen(e)}>
                      Bearbeiten
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
