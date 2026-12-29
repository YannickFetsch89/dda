# Cursor-Prüfung: Vergangene Eventseiten führen weiter (Plan Search-Console-Befunde, Schritt 4)

**Stand:** 29.12.2026, Branch `claude/reihen-jsonld` (nur lokal), Worktree `wizardly-panini-3df358`. Die Schritte 1–3
sind live.

## Was gebaut wurde (E7)

- `web/lib/abgelaufen.ts`:
  - `naechsterTermin(e, kandidaten, heute)` sucht in dieser Reihenfolge:
    1. den frühesten kommenden Termin mit demselben `reihe.slug`;
    2. sonst den frühesten am selben Ort (`gleicherOrt`, nur wenn `ortSchluessel(e.ort)` aussagekräftig ist);
    3. sonst `null`.
  - Abgesagte und abgelaufene Kandidaten zählen nicht.
  - „Frühester“ bedeutet: zuerst der Tag ab heute (laufende mehrtägige Termine zählen als heute), dann eintägige vor
    mehrtägigen Terminen, dann die Uhrzeit.
  - `terminZeit` liefert „Sa 16.1., 20:00 Uhr“, „ab Sa 16.1.“, „läuft bis 11.4.“ oder „läuft gerade“ (bei Ende offen).
- `web/components/abgelaufen-hinweis.tsx` zeigt je nach Ergebnis:
  - Reihe: „Dieses Event hat bereits stattgefunden. Nächster Termin: <Link>Mi 30.12., 20:00 Uhr</Link>“;
  - Ort: „… Als Nächstes am selben Ort: <Link>Titel</Link> (Di 29.12., 12:00 Uhr)“;
  - sonst wie bisher den Link auf /entdecken.
- `web/app/event/[kategorie]/[slug]/page.tsx`: `naechsterTermin(e, pool.events, heute)`. Gesucht wird nur im schon
  geladenen 60-Tage-Pool der Seite, es gibt keine neue Abfrage (Plan E7). Die Seite liegt wie bisher unter
  `cacheLife("seite")` mit den vorhandenen Tags.
- Tests in `web/tests/abgelaufen.test.tsx`:
  - Reihe; Reihe abgesagt bzw. nicht im Pool → Ort; keins von beiden; allgemeiner Ort „Düsseldorf“; abgelaufene und
    laufende Kandidaten;
  - `terminZeit`;
  - Darstellung beider Varianten und der bisherigen Variante.
- **Prüfungen:** vitest 1.500 grün, tsc und eslint sauber, `npm run build` fehlerfrei.
- **Lokal gegen Live-Daten** (`next dev`), vergangene Seiten vom 20.12.:
  - Theater an der Kö („Erbe Gut – Alles Gut“, Reihe) → „Nächster Termin: Mi 30.12., 20:00 Uhr“;
  - Areal Böhler (keine Reihe) → „Als Nächstes am selben Ort: Workshop: Baue deinen eigenen Hocker (Di 29.12., 12:00 Uhr)“;
  - Stephanuskirche und Ort „Düsseldorf“ → /entdecken.
- **Rückweg:** Revert des Commits.

## Prüfauftrag für Cursor

```
Prüfe im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal) die
Umsetzung von Schritt 4 aus docs/plan-search-console-befunde-2026-12-29.md (E7) gegen den Plan. Geänderte Dateien:
web/lib/abgelaufen.ts, web/components/abgelaufen-hinweis.tsx, web/app/event/[kategorie]/[slug]/page.tsx,
web/tests/abgelaufen.test.tsx. Bericht: docs/cursor-pruefung-abgelaufen-naechster-2026-12-29.md. Antworte auf Deutsch,
Befunde nach Schwere (hoch/mittel/niedrig), am Ende „pushfähig: ja/nein“.

Prüffragen:
1. Entspricht naechsterTermin E7 (Reihe vor Ort vor /entdecken, nur geladener Pool, keine neue Abfrage, nicht abgesagt,
   frühester Termin)? Ist pool.events (gebündelte Termine) die richtige Menge, oder fehlen dadurch Termine (z. B.
   mehrere Uhrzeiten am selben Tag)?
2. Cache: Die Eventseite liegt bis zu 14 Tage im Seitenspeicher. Kann der Hinweis auf einen Termin zeigen, der
   inzwischen vorbei oder abgesagt ist? Wird die Seite bei Änderungen am verlinkten Event neu erzeugt, oder ist das
   hinnehmbar (die Seite wird ohnehin nach 10 min im Hintergrund neu erzeugt)?
3. gleicherOrt: Gibt es Fehlgriffe (Ortsgruppen, „Rheinufer“, Kirchen mit gleichem Namen in verschiedenen Stadtteilen)?
4. terminZeit: Sind „läuft bis“, „ab“ und „läuft gerade“ richtig und konsistent mit der übrigen Website?
5. Darstellung: Lesbarkeit auf dem Handy, Linktext, role="status" und Barrierefreiheit unverändert?
```
