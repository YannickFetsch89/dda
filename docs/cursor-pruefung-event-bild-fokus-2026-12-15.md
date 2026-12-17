# Cursor-Prüfung: Event-Bilder Bildausschnitt (`bild_fokus`) – Commit 8b9afa1 (15.12.2026)

Grundlage: lokaler Commit `8b9afa1` („Event-Bilder: Bildausschnitt“), `CLAUDE.md`. Nichts geändert außer
diesem Bericht. Nicht gepusht.

Tests: `cd web; npx vitest run` → **1118 passed** · `npx tsc --noEmit` → **Exit 0**.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

---

## Kurzprüfung

### SQL `database/event_bild_fokus_2026-12-15.sql`

Wiederholbar (`ADD COLUMN IF NOT EXISTS`, `DROP CONSTRAINT IF EXISTS` + neu). Prüfregel nur
`links|rechts|oben|unten` oder NULL. Kontrollblock: drei `CASE`-Zeilen (Spalte, Constraint, Friends-of-Floyd
inkl. `redaktion_felder`). Seed-UPDATE schützt `bild_fokus` in `redaktion_felder`.

### Rückfall ohne Spalte

- `web/lib/daten.ts`: neue Variante vorn mit `bild_fokus`; `spaltenFehlt` erkennt `bild_fokus` (Z. 111) → Fallback
  auf ältere Varianten, Anzeige Mitte.
- `web/app/api/admin/events/[id]/route.ts` Z. 24–29: bei Meldung mit `bild_fokus` erneuter Select ohne Spalte
  (gleiches Muster wie `uhrzeit_hinweis`).

### `eventBildFokus` / CSS

`web/lib/bilder.ts`: nur feste Werte aus `EVENT_BILD_FOKUS` → `left/right/center top/bottom`. Unbekannt/leer →
`undefined` (CSS-Default Mitte). Test deckt Einschleusungsversuch `right; background:red` ab. Aufrufe an Event-
Bildern nur über diese Hilfsfunktion.

### Anzeige

`Bild` in `karten.tsx` reicht `fokus={eventBildFokus(e)}` an `BildImg` (auch `vollstaendig` / Hero). Zeitleiste
ebenso. `BildImg` (`client.tsx` Z. 109): `objectPosition` nur wenn Fokus und kein Symbolbild. Alle Event-Karten-
Pfade (`EventKarte`, `KompaktKarte`, `ThumbZeile`, `GratisZeile`, Wochenende-Hero-Karten) laufen über `Bild`.

### Admin

`BEARBEITBAR` + Validierung (nur vier Werte / leer), Formularfeld, `updateBauen` ergänzt `redaktion_felder`.
Pipeline schreibt `bild_fokus` nicht; Seed und Admin-Schutz greifen trotzdem.

### Fehlende Beschnitt-Stellen (Website)

Kein weiterer Event-`object-fit: cover`-Pfad ohne Fokus gefunden. Social-Folien: eigenes `ausschnitt` (Plan
Folienkorrektur), liest `events.bild_fokus` nicht – anderer Bereich (Befund 2).

---

## Befunde

### 1. Hero-Unscharf-Hintergrund ohne `object-position`

- **Schwere:** niedrig
- **Beleg:** `web/components/client.tsx` Z. 100–109 – `bild__unscharf` bekommt kein `fokus`; nur das Vordergrund-
  Bild (`bild__ganz` / Cover). Bei `vollstaendig` ist das Hauptbild `contain` (ganz sichtbar); der unscharfe
  Füllrand bleibt zentriert beschnitten.
- **Ersatztext** (`BildImg`, Unscharf-`<img>`):

```tsx
      {vollstaendig && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${aktuell}-hg`}
          className="bild__unscharf"
          src={aktuell}
          alt=""
          aria-hidden
          referrerPolicy="no-referrer"
          style={fokus && !istSymbol ? { objectPosition: fokus } : undefined}
        />
      )}
```

(`istSymbol` steht erst darunter – Variable vor dem `return` wie bisher berechnen oder `aktuell === ersatz` inline.)

### 2. Social-Folien nutzen `bild_fokus` nicht

- **Schwere:** niedrig (Hinweis, kein Blocker für diesen Website-Commit)
- **Beleg:** `web/lib/social/folien.tsx` `bildZuschneiden` / `POSITION` – Ausschnitt aus Social-Admin
  (`ausschnitt`), nicht aus `events.bild_fokus`. Friends-of-Floyd-Plakat auf IG/FB kann weiter „auto“/Mitte
  schneiden, bis dort gepflegt.
- **Ersatztext:** keiner in diesem Commit; bei Bedarf später Mapping `bild_fokus` → Folien-`ausschnitt` oder
  Hinweis im Event-Admin („gilt nur Website-Karten“).

### 3. `eventBildFokus` ohne `Object.hasOwn`

- **Schwere:** niedrig
- **Beleg:** `web/lib/bilder.ts` Z. 40–41 – Lookup `EVENT_BILD_FOKUS[e.bild_fokus]`. Sonderkeys wie
  `__proto__` sind per DB-CHECK und Admin abgewiesen; `hasOwn` macht die Allowlist explizit.
- **Ersatztext:**

```ts
export function eventBildFokus(e: Pick<DddEvent, "bild_fokus">): string | undefined {
  const k = e.bild_fokus;
  if (!k || !Object.hasOwn(EVENT_BILD_FOKUS, k)) return undefined;
  return EVENT_BILD_FOKUS[k];
}
```

---

## Abgehakt ohne Befund

- SQL wiederholbar + Kontrollblock + Seed mit Feldschutz
- Öffentliche Website und Admin-GET ohne Spalte → Mitte / ohne Fehler
- Keine CSS-Einschleusung über gepflegte Werte
- Karten, Kompakt, Thumb, Gratis, Zeitleiste, Event-Hero (`vollstaendig`) mit Fokus-Prop
- Admin-Whitelist, Validierung, `redaktion_felder`
- vitest 1118, tsc sauber

---

## pushfähig: ja

Kein Befund **hoch** oder **mittel**. Vor Live: SQL im Supabase-Editor ausführen (sonst bleibt Fokus Mitte;
Admin-Speichern von `bild_fokus` scheitert erst mit Spalte), dann Push nur mit OK des Auftraggebers.
