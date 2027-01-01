// Abdruck und name_datum eines Google-Foto-Eintrags sind intern (Plan Fingerabdruck N9): Sie gehen nie in Seiten-Daten,
// ins Magazin oder an den Admin-Browser. Die Website braucht nur name, kennung, Maße und Urheber.
// Eigenes Modul ohne sharp, damit es auch dort importiert werden kann, wo kein Bild verarbeitet wird.

/** Kopie eines Google-Foto-Eintrags ohne abdruck und name_datum (andere Werte unverändert). */
export function fotoIntern<T>(foto: T): T {
  if (!foto || typeof foto !== "object" || Array.isArray(foto)) return foto;
  const kopie = { ...(foto as Record<string, unknown>) };
  delete kopie.abdruck;
  delete kopie.name_datum;
  return kopie as T;
}

/** Bild-Eintrag (bild_zweit, bilder_weitere[n]) mit bereinigtem google_foto. */
export function bildIntern<T>(bild: T): T {
  if (!bild || typeof bild !== "object" || Array.isArray(bild)) return bild;
  const b = bild as Record<string, unknown>;
  return ("google_foto" in b ? { ...b, google_foto: fotoIntern(b.google_foto) } : bild) as T;
}

/** extras eines Ortes: google_foto, bild_zweit und bilder_weitere bereinigen. */
export function extrasIntern(extras: Record<string, unknown>): Record<string, unknown> {
  const aus = { ...extras };
  if ("google_foto" in aus) aus.google_foto = fotoIntern(aus.google_foto);
  if ("bild_zweit" in aus) aus.bild_zweit = bildIntern(aus.bild_zweit);
  if (Array.isArray(aus.bilder_weitere)) aus.bilder_weitere = aus.bilder_weitere.map((b) => bildIntern(b));
  return aus;
}

/**
 * Beliebiger JSON-Wert (z. B. vorher/nachher im Admin-Protokoll): jedes Objekt unter einem Schlüssel google_foto wird
 * bereinigt, egal wie tief (admin_ort_bild_setzen legt das ganze google_foto bzw. p_bild ab; Cursor S2-1).
 */
export function tiefIntern(wert: unknown): unknown {
  if (Array.isArray(wert)) return wert.map((w) => tiefIntern(w));
  if (!wert || typeof wert !== "object") return wert;
  return Object.fromEntries(
    Object.entries(wert as Record<string, unknown>).map(([k, v]) => [k, k === "google_foto" ? fotoIntern(tiefIntern(v)) : tiefIntern(v)]),
  );
}
