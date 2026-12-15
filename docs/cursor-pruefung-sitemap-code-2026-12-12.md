# Cursor-Prüfung: Sitemap-Code (12.12.2026)

Worktree `sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a` (nicht gepusht).
Vergleich `git diff 548e08e..HEAD -- web/` (Commits `5f6733d`, `4238be9`). Gegen Plan
`docs/plan-sitemap-indexierung-2026-12-11.md` (E1–E12, Schritte 1–6a) und den genannten Code.
**Kein Code, kein Plan, kein Commit.**

## Befunde

### C1 · mittel · `web/lib/sitemap-gruppen.ts:57–71`, `207–215` · E9 vs. Gruppe `reihen`

`eventDaten()` lädt immer `spielstaettenLaden()` und wirft bei `stand.fehler`. Darüber laufen `events`,
`ausblick` **und** `reihen`. Die E9-Tabelle (nach N1) verlangt `stand.fehler` nur bei `events` und `ausblick`
(Spielstätten für `istAusblickEvent`); bei `reihen` nur Pool/Fernpool (`fern.fehler`, `pool.fehler` /
`quelle !== "supabase"`). Folge: Spielstätten-Ausfall → `reihen` liefert 503, obwohl die Reihen-Zählung die
Spielstätten nicht braucht. Der Test in `web/tests/sitemap.test.ts:219` zementiert die Abweichung
(`Spielstätten-Fehler` → u. a. `reihen`).

**Vorschlag:** Für `reihen` nur Pool + Fernpool laden und zählen; `spielstaettenLaden` / `pruefen(stand.fehler)`
nur in dem Pfad, den `events` und `ausblick` nutzen. Test-Zeile 219: `reihen` aus der Spielstätten-Liste streichen.

### C2 · niedrig · `web/lib/magazin-daten.ts:79–94`, `118–141` · Fehler-Cache

Plan E9: `…MitStatus` bei Fehler mit `KURZ` cachen. Magazin setzt immer `cacheLife(MAGAZIN_CACHE)` (auch bei
fehlendem Client / Abfragefehler). Verhalten der Hüllen `beitraegeLaden` / `autorenLaden` bleibt wie zuvor;
nur die Plan-Vorgabe für kurze Fehler-Caches fehlt.

**Vorschlag:** Bei `fehler: true` wie in `orte.ts` / `spielplaetze-daten.ts` auf die kurze Cache-Life umstellen.

### C3 · niedrig · `web/tests/ausblick-filter.test.tsx` · Client-Klicks

Schritt 6a verlangt Filter-Logik rein (ohne Browser) – das ist abgedeckt. Modifier-Klicks und
`history.replaceState` / `AUSBLICK_FILTER_EREIGNIS` sind nicht getestet; nur Abnahme live.

**Vorschlag:** Optional kleiner Test der Click-Handler-Logik (z. B. `preventDefault` nur ohne Modifier), kein
Blocker.

## Antworten auf die Prüffragen

### 1. Zuordnung (E3a, E4, E5, F-S5)

`eventsZuordnen` / `reihenTermine` / `nachTermin` entsprechen E3a Punkt 1–5, E4 und E5: zuerst
abgelaufen/abgesagt/ohne Slug raus; Ausblick exklusiv in `ausblick`; sonst nur mit `nahIds` und
`datum ≤ heute+EVENTS_NAH_TAGE`; Serien ab `REIHE_MIN_TERMINE` nur nächster Nicht-Ausblick-Termin
(`localeCompare`, ohne Uhrzeit zuletzt, Gleichstand `id`). Ein Event landet nicht in zwei Event-Gruppen;
Ausblick-Events fehlen nur ohne Seite oder wenn abgelaufen/abgesagt. Laufende Ausstellungen und S3/S4 sind
per Tests abgedeckt. Sortierung F-S5 stimmt.

### 2. Gruppen vs. `sitemap-alt`, E9, leere 200

Die zehn Gruppen liefern zusammen dieselben dauerhaften Adressen wie `alteSitemap()` (ohne `/event/` und
`/reihe/`) – so prüft `sitemap.test.ts`. Weihnachtsmarkt-Hub liegt in `weihnachtsmaerkte`, nicht in `guides`
(E2; Historie: unabhängig vom Restaurant-Lader). Keine doppelten Locs über die Gruppen. E9 weitgehend
umgesetzt; Ausnahme **C1** (`reihen` + `stand.fehler`). Korrekt leere WM-Gruppe und Magazin ohne Beiträge →
200 (getestet).

### 3. Lader `…MitStatus`

Alte Funktionen sind dünne Hüllen (`return (await …MitStatus()).liste`) – Signatur und Aufrufer unverändert.
`"use cache"`, `cacheTag` und bei Orten/Spielplätzen/WM `cacheLife(KURZ)` bei Fehler: ja; Magazin: C2.
`hubOrteMitStatus` spiegelt `hubOrte` (Restaurants: restaurant/imbiss/cafe; Kneipen: kneipe; Spielplätze;
Clubs: `clubOrteLaden` + `istSichtbarerClub`).

### 4. lastmod (E8)

`daten.ts`: neue erste `SPALTEN_VARIANTEN`-Zeile inkl. `inhalt_geaendert_am`, in `spaltenFehlt` und
`normalisieren`. `orte.ts`: Spalte in `SPALTEN` → `SPALTEN_MIT_EXTRAS` (Spielplätze, WM, Spielstätten). Live-Spalte
existiert (SQL 12.12.); Abfragen brechen damit nicht. Sitemap: Events `inhalt_geaendert_am ?? erstellt_am`;
Orte nur `inhalt_geaendert_am`, nie `aktualisiert_am` (`juengstesOrt`). `/orte`-Hub hat jetzt lastmod (Historie,
bewusst).

### 5. Routen (E11), Schalter, Proxy

Beide Handler: `connection()` zuerst, kein `"use cache"` im Rumpf. Header: 200 XML + `max-age=600`; 503
`no-store` + `Retry-After: 600`; 404 unbekannte Gruppe. Schalter aus → `alteSitemap` + `changefreq`/`priority`.
`web/app/sitemap.ts` entfernt. Proxy-Matcher ohne `/sitemap.xml` und `/sitemaps/…` – keine Bremse.

### 6. `/ausblick` (6a)

Keine Suspense-Doppelung; eine Liste im HTML (Test: je Karte ein `<article>` / ein Event-Link). Filter:
`useSyncExternalStore` (Server-Snapshot `""` → keine Hydration-Abweichung), `replaceState`, eigenes Ereignis,
Modifier-Klicks bleiben echte Navigation. CSS über `filterRegeln` + `data-kategorie` / `data-kategorien`. Ohne
JS volle Liste; Server ignoriert `?kategorie=` (keine `searchParams`). Metadaten/Canonical/JSON-LD und
`ausblickLaden` / Startseiten-Box unverändert in der Datenlogik; `/ausblick?` in `ROBOTS_GESPERRT`.

### 7. Tests

Abgedeckt: Schritte 1–5 (Routen, Exklusivität dauerhafter URLs, Serien/Ausblick, lastmod, 503/200/404/Index),
Zuordnung E3–E5, XML E6/E11, Trigger-Feldliste, 6a (einfache Karten, Filter-CSS/Href, Metadaten), robots.
Lücken: C1-Test weicht von E9 ab; C3 (Client-Klicks); `MAGAZIN_VERLINKT === false` → leere Gruppe nicht
explizit.

### 8. Build

Lokaler Build-Abbruch ohne gültige Supabase-Schlüssel war schon vor dem Umbau (548e08e, Historie). Mit
gültigen Schlüsseln auf dem Server kein neuer Bruchgrund: neue Orte-Spalte live, Event-Variante mit Fallback,
Routen dynamisch via `connection()`, Schalter aus.

## Urteil

Zuordnung, Gruppen (dauerhafte URLs), Routen, 6a und lastmod sind planfest. Offen bleibt die E9-Abweichung
bei `reihen` + Spielstätten-Fehler (C1, mittel).

deployreif: nein

## Nachprüfung 13.12.2026

Commit `ec20616` (nach `ceeec62`), Diff `git show HEAD -- web/`. Geprüft nur die Einarbeitung von C1–C3 und der
Testlücke `MAGAZIN_VERLINKT`. Tests: `sitemap.test.ts`, `ausblick-filter.test.tsx`, `sitemap-zuordnung.test.ts` (48 grün).

### C1–C3 und Testlücke

| Punkt | Status | Kurz |
|---|---|---|
| C1 | **erledigt** | `reihenDaten()` nur Pool+Fernpool; `eventDaten()` zusätzlich Spielstätten. Test: Spielstätten-Fehler → 503 für `orte`/`events`/`ausblick`, **nicht** `reihen` (`sitemap.test.ts:220`). |
| C2 | **erledigt** | `beitraegeLadenMitStatus` / `autorenLadenMitStatus`: bei fehlendem Client oder Abfragefehler `cacheLife(FEHLER_CACHE)` (30/60/120, wie `KURZ` in `orte.ts`). |
| C3 | **erledigt** | `klickAbfangen` / `filterWaehlen` in `ausblick-filter.ts`; Komponente nutzt sie; Tests für Modifier/Mittelklick und `replaceState`+Ereignis. |
| MAGAZIN_VERLINKT | **erledigt** | Schalter aus (+ sogar mit `magazinFehler`) → 200, leeres urlset (`sitemap.test.ts:252–258`); Früh-Return in `magazin()` vor den Ladern. |

### E9 und Zuordnung

- **Spielstätten-Fehler:** `events`/`ausblick` weiter 503 (`eventDaten` → `pruefen(stand.fehler)`), `reihen` 200 (`reihenDaten` ohne Spielstätten) – entspricht der E9-Tabelle.
- **Fernpool-/Pool-Fehler:** unverändert auch `reihen` betroffen (E9).
- **Zuordnung:** `eventsZuordnen` / `reihenTermine` / `nachTermin` unangetastet; `eventDaten` nutzt dieselben `kandidaten`/`reihenZahl`/`nahIds` wie zuvor, nur über `reihenDaten()` verdrahtet.

### Neue Befunde

Keine neuen Befunde.

deployreif: ja
