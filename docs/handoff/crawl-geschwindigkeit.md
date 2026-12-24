# Handoff: Crawl-Geschwindigkeit (gespeicherte Detailseiten)

Plan: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entscheidungen E1–E16, Schritte, Abnahme Abschnitt 7, Historie).
Branch der Sitzung: `claude/sitemap-indexierung-5db25a`.

## Stand 24.12.2026

- **Live seit 23.12.2026 (Etappe A, 43de76d):** Event-Seiten `/event/<kategorie>/<slug>` werden gespeichert
  (`ensureStatic = "navigation"`, Profil `seite`: 10 min / 14 Tage). Startmenge: 50 Seiten beim Build. Eigener
  Seiten-Speicher `web/cache-speicher.cjs` (E15, behebt einen Next-16.4.6-Fehler mit `.rsc`, hält verworfene Tags über
  Neustarts). Admin-Routen verwerfen nur betroffene Seiten (`web/lib/admin/seiten-verwerfen.ts`, E5). Pool nach
  Lesefehler nur 30/60/120 s (E16). Beispieldaten-Hinweis entfernt.
- **Kein Schalter.** Rückweg: Commit zurücknehmen und deployen. Nach einem Next-Update schlägt
  `web/tests/cache-speicher.test.ts` fehl, wenn sich die Annahmen des Seiten-Speichers ändern. Dann vor dem Deploy prüfen.
- **Prüfungen:** Cursor `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md` und Nachprüfungen 1–3
  („pushfähig: ja“). Live-Nachprüfung durch Claude in der Historie vom 23./24.12.

## Offen

1. **Abnahme Gruppe 1, Admin-Teil** (Plan Abschnitt 7): Admin-Änderung an einem Event, Kategorie-Wechsel, Ablehnen und
   Wiederherstellen, `zuordnung_loesen`, Magazin-Korrektur, Neustart ohne Deploy. Braucht den Auftraggeber.
2. **Seltener Abruf live:** einmal 144 ms, einmal 300 ms (Ziel ≤ 150 ms), dem Auftraggeber vorgelegt.
3. **Befund L1:** Jeder Deploy macht die zur Laufzeit erzeugten Seiten kalt. Vorwärmen nach jedem Deploy prüfen (Etappe C).
4. **Etappe B:** Gruppen 2–4 (Orte, Guides, Reihen u. a.), Fehlerbehandlung in `reiheLaden`, Einzel-Lader für Clubs,
   Spielplätze, Weihnachtsmärkte, CA5-Slug ist schon drin.
5. **Etappe C:** Vorwärmen (E11).
7. **Befund L2:** Platz auf dem Server. Build-Ordner je 450–550 MB, gespeicherte Seiten bringen je Ordner bis ≈ 450 MB
   (Etappe B ≈ 300 MB mehr). Vor Etappe B freien Platz klären, ggf. inaktiven Seitenordner beim Deploy leeren.
6. Später: längerer Proxy-Merker für gefundene Events, erst nach Live-Werten. Scraper-Änderungen leeren ihn nicht.

## Termine aus der Sitemap-Arbeit

- ab 27.12.2026: bei zwei Wochen ohne Befund `web/lib/sitemap-alt.ts` und Schalter `SITEMAP_AUFGETEILT` entfernen.
- 10.01.2027: Indexierung je Teil-Sitemap in der Search Console notieren, `EVENTS_NAH_TAGE` (60) prüfen.
