"use client";
// Instagram-Spalte der Orte-Liste (Wunsch des Auftraggebers 18.12.2026: bestätigen ohne jede Ortsseite zu öffnen).
// Freitextfeld mit dem aktuellen Handle – ist keins gesetzt, steht der beste Vorschlag drin (Bewertung daneben).
// Darunter alle Vorschläge zum Ansehen (Profil im neuen Tab) und Einsetzen. Speichern:
//   Handle → admin_ort_instagram „uebernehmen“ (setzt orte.instagram, räumt die Vorschläge; gleiche Handle-Regel)
//   leer bei gesetztem Handle → Stammdaten instagram = NULL;  „kein Instagram“ → „alle_verwerfen“
import { useState, type FormEvent } from "react";
import { instagramHandle, type InstagramKandidat } from "@/lib/admin/orte";

const KOPF = { "Content-Type": "application/json" };

async function senden(id: string, body: unknown): Promise<string | null> {
  try {
    const r = await fetch(`/api/admin/orte/${id}`, { method: "POST", headers: KOPF, body: JSON.stringify(body) });
    if (r.ok) return null;
    const d = (await r.json().catch(() => ({}))) as { fehler?: string };
    return d.fehler ?? `Fehler ${r.status}`;
  } catch {
    return "Keine Verbindung.";
  }
}

export function InstagramZelle({ id, instagram, kandidaten }: { id: string; instagram: string | null; kandidaten: InstagramKandidat[] }) {
  const [gesetzt, setGesetzt] = useState<string | null>(instagram?.trim() || null);
  const [vorschlaege, setVorschlaege] = useState(kandidaten);
  const [wert, setWert] = useState(gesetzt ?? vorschlaege[0]?.handle ?? "");
  const [laeuft, setLaeuft] = useState(false);
  const [meldung, setMeldung] = useState<{ ok: boolean; text: string } | null>(null);

  const handle = instagramHandle(wert);
  const vorschlag = !gesetzt ? vorschlaege.find((k) => k.handle === handle) : undefined;
  const unveraendert = (handle ?? "") === (gesetzt ?? "") && !(wert.trim() && !handle);

  async function speichern(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!wert.trim()) {
      if (!gesetzt) return;
      setLaeuft(true);
      const f = await senden(id, { felder: { instagram: "" } });
      setLaeuft(false);
      if (f) return setMeldung({ ok: false, text: f });
      setGesetzt(null);
      return setMeldung({ ok: true, text: "Handle entfernt." });
    }
    if (!handle) return setMeldung({ ok: false, text: "Kein gültiges Handle (Buchstaben, Ziffern, . und _ oder Profil-Link)." });
    setLaeuft(true);
    const f = await senden(id, { aktion: "instagram", instagram: "uebernehmen", handle });
    setLaeuft(false);
    if (f) return setMeldung({ ok: false, text: f });
    setGesetzt(handle);
    setWert(handle);
    setVorschlaege([]);
    setMeldung({ ok: true, text: "Gespeichert." });
  }

  async function keinInstagram() {
    if (!window.confirm("Alle Vorschläge verwerfen? Sie kommen bei späteren Läufen nicht wieder.")) return;
    setLaeuft(true);
    const f = await senden(id, { aktion: "instagram", instagram: "alle_verwerfen" });
    setLaeuft(false);
    if (f) return setMeldung({ ok: false, text: f });
    setVorschlaege([]);
    setWert(gesetzt ?? "");
    setMeldung({ ok: true, text: "Vorschläge verworfen." });
  }

  return (
    <form className="admin-ig-zelle" onSubmit={speichern}>
      <div className="admin-ig-zelle__zeile">
        <input
          aria-label="Instagram-Handle"
          value={wert}
          placeholder="Handle oder Profil-Link"
          onChange={(e) => {
            setWert(e.target.value);
            setMeldung(null);
          }}
          className={gesetzt ? undefined : wert ? "admin-ig-zelle__vorschlag" : undefined}
        />
        <button className="admin-knopf admin-knopf--klein" type="submit" disabled={laeuft || unveraendert} title={gesetzt ? "Speichern" : "Übernehmen"}>
          {laeuft ? "…" : "✓"}
        </button>
      </div>
      <small>
        {gesetzt ? (
          <>
            gesetzt:{" "}
            <a href={`https://www.instagram.com/${encodeURIComponent(gesetzt)}/`} target="_blank" rel="noreferrer noopener">
              @{gesetzt}
            </a>
          </>
        ) : vorschlag ? (
          <>
            Vorschlag · {vorschlag.bewertung}
            {!vorschlag.name_passt && " · ⚠ Name passt nicht"}
          </>
        ) : wert && !handle ? (
          "kein gültiges Handle"
        ) : (
          "noch nicht gesetzt"
        )}
      </small>
      {vorschlaege.length > 0 && (
        <ul className="admin-ig-zelle__liste">
          {vorschlaege.map((k) => (
            <li key={k.handle}>
              <a href={`https://www.instagram.com/${encodeURIComponent(k.handle)}/`} target="_blank" rel="noreferrer noopener" title={[k.name, k.grund].filter(Boolean).join(" – ") || undefined}>
                @{k.handle}
              </a>{" "}
              <small>
                {k.bewertung}
                {!k.name_passt && " ⚠"}
                {k.follower !== null && ` · ${k.follower.toLocaleString("de-DE")}`}
                {k.gruppe_orte && ` · bei ${k.gruppe_orte} Orten`}
              </small>{" "}
              {k.handle !== handle && (
                <button type="button" className="admin-link-knopf" onClick={() => setWert(k.handle)}>
                  einsetzen
                </button>
              )}
            </li>
          ))}
          <li>
            <button type="button" className="admin-link-knopf" disabled={laeuft} onClick={keinInstagram}>
              kein Instagram (alle verwerfen)
            </button>
          </li>
        </ul>
      )}
      {meldung && (
        <small className={meldung.ok ? undefined : "admin-ig-zelle__fehler"} role="status">
          {meldung.text}
        </small>
      )}
    </form>
  );
}
