# Cursor-Prüfung: /heute, /morgen, /wochenende (Plan Search-Console-Befunde, Schritt 3)

**Stand:** 29.12.2026, Branch `claude/reihen-jsonld` (nur lokal), Worktree `wizardly-panini-3df358`. Schritt 2 ist seit
Deploy ef94e83 live.

## Was gebaut wurde

- **Seitentitel nach E6** über `generateMetadata` statt festem `metadata`:
  - `/heute` → „Veranstaltungen heute in Düsseldorf – Di., 29.12.“
  - `/morgen` → „Veranstaltungen morgen in Düsseldorf – Mi., 30.12.“
  - `/wochenende` → „Wochenende in Düsseldorf – Tipps für 1.–3.1.“

  „heute“ kommt aus demselben `eventPoolLaden()` wie die Liste. Es gibt kein eigenes `cacheLife` und keine Uhr beim
  Rendern. `/wochenende` nutzt `wochenende(pool.heute)` wie `wochenendProgramm`.
- **Social-Titel:** Open Graph und Twitter behalten die bisherigen kurzen Titel („Heute in Düsseldorf“, „Morgen in
  Düsseldorf“, „Unser Wochenend-Programm“). Dafür wird das Feld `socialTitel` aus Schritt 2 genutzt.
- **Sichtbar (Tagesplaner, gilt für /heute, /morgen und /tag/[datum]):**
  - Die H1 bleibt unverändert.
  - Die Unterzeile lautet jetzt „Dienstag, 29. Dezember · 70 Events in Düsseldorf“.
  - Neu: „Höhepunkte: A, B und C.“ Das sind bis zu drei nicht abgesagte Events der Tagesliste nach `nachBeliebtheit`,
    verlinkt auf die Eventseiten.
  - Neu: Links „Heute Abend“ und „Kostenlos heute“ (bzw. „Morgen …“, „Am Abend“, „Kostenlos an diesem Tag“) auf die
    vorhandenen Filter `/entdecken?datum=…&tageszeit=abends` und `…&preis=kostenlos`. Sie erscheinen nur, wenn der Tag
    passende Events hat. Höhepunkte und Links gibt es nur bei echten Daten (`pool.quelle === "supabase"`), wie beim Tagessatz.
- **Dateien:**
  - `web/lib/tagestext.ts`: `tagKurzMitPunkt`, `tagSeitenTitel`, `wochenendSeitenTitel`, `hoehepunkte`;
  - `web/app/heute/page.tsx`, `web/app/morgen/page.tsx`, `web/app/wochenende/page.tsx`;
  - `web/components/tagesplaner.tsx`;
  - `web/app/globals.css` (zwei Zeilen);
  - Tests in `web/tests/tagestitel.test.ts`.
- **Prüfungen:** vitest 1.475 grün, tsc und eslint sauber. Lokal mit `next dev` gegen Live-Daten zeigen alle drei Seiten
  die neuen Titel, `og:title` ist kurz, die Höhepunkte und Links sind sichtbar.
- **Produktions-Build** (`npm run build`) läuft fehlerfrei. In der Routenliste steht `/heute` und `/morgen` als statisch
  mit Revalidierung 10 min und Ablauf 1 h, also dem Takt des Pools. `/wochenende` ist teilweise vorgerendert, 5 min / 10 min.
- **Rückweg:** Revert des Commits.

## Prüfauftrag für Cursor

```
Prüfe im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal) die
Umsetzung von Schritt 3 aus docs/plan-search-console-befunde-2026-12-29.md (E6) gegen den Plan. Bericht:
docs/cursor-pruefung-tagesseiten-2026-12-29.md. Antworte auf Deutsch, Befunde nach Schwere (hoch/mittel/niedrig), am
Ende „pushfähig: ja/nein“.

Prüffragen:
1. Cache (E6): Lesen generateMetadata und Tagesplaner denselben eventPoolLaden()? Gibt es eine Stelle, an der die
   Metadaten länger gespeichert werden als die Liste (Profil, Route-Segment-Config, ensureStatic o. Ä.)? Bricht
   generateMetadata mit await eventPoolLaden() die statische Vorab-Erzeugung von /heute und /morgen unter
   cacheComponents (Build-Fehler „uncached data“ o. Ä.)?
2. /wochenende: Stimmt der Zeitraum im Titel immer mit dem Programm auf der Seite überein (wochenende(heute) vs.
   wochenendProgramm, Samstag und Sonntag)? Bleibt noindex bei Parametern erhalten?
3. Tagesplaner: Sind die Höhepunkte immer Events der gezeigten Liste? Sind die Filter-Links für /tag/[datum] mit einem
   Datum als datum-Parameter gültig (zeitraumAuflösen)? Leere Tage, Beispieldaten, vergangene Tage?
4. Bleiben Seiten, die seitenMetadaten ohne socialTitel nutzen, unverändert?
5. Gibt es Tests, Barrierefreiheit (Linktexte, Icon aria-hidden) oder Layout-Punkte (mobil), die fehlen?
```
