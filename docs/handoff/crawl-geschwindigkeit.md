# Handoff: Crawl-Geschwindigkeit (gespeicherte Detailseiten)

Plan: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entscheidungen E1–E16, Schritte, Abnahme Abschnitt 7, Historie).
Branch der Sitzung: `claude/sitemap-indexierung-5db25a`.

## Stand 29.12.2026

- **Live seit 23.12.2026 (Etappe A, 43de76d):** Event-Seiten `/event/<kategorie>/<slug>` werden gespeichert
  (`ensureStatic = "navigation"`, Profil `seite`: 10 min / 14 Tage). Startmenge: 50 Seiten beim Build. Eigener
  Seiten-Speicher `web/cache-speicher.cjs` (E15, behebt einen Next-16.4.6-Fehler mit `.rsc`, hält verworfene Tags über
  Neustarts). Admin-Routen verwerfen nur betroffene Seiten (`web/lib/admin/seiten-verwerfen.ts`, E5). Pool nach
  Lesefehler nur 30/60/120 s (E16). Beispieldaten-Hinweis entfernt.
- **Kein Schalter.** Rückweg: Commit zurücknehmen und deployen. Nach einem Next-Update schlägt
  `web/tests/cache-speicher.test.ts` fehl, wenn sich die Annahmen des Seiten-Speichers ändern. Dann vor dem Deploy prüfen.
- **Prüfungen:** Cursor `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md` und Nachprüfungen 1–3
  („pushfähig: ja“). Live-Nachprüfung durch Claude in der Historie vom 23./24.12.

## Offen (Stand 29.12.2026, Cursor-Live-Prüfung LV1–LV8)

1. **Abnahme Gruppe 1, Admin-Teil** (Plan Abschnitt 7): Admin-Änderung an einem Event, Kategorie-Wechsel, Ablehnen und
   Wiederherstellen, `zuordnung_loesen`, Magazin-Korrektur. Braucht den Auftraggeber.
2. **Neustart ohne Deploy** (LV8): vorher eine Seite `HIT`, nach „Website wird gestartet“ erneut abrufen; Website-Log
   auf „`.rsc` … nicht geschrieben“ und „Seiten-Speicher: … übernommen“ (LV6) prüfen.
3. **Nach dem nächsten Deploy** (LV2): Startmenge sofort `HIT`, eine benannte Laufzeit-Adresse erst voll, dann `HIT`.
4. **Seltener Abruf** (LV1): Server ≈ 20–260 ms ohne Laufzeit (Median ≈ 100 ms), von außen mit Verbindungsaufbau
   nie ≤ 150 ms erreichbar (auch `robots.txt` nicht). Entscheidung des Auftraggebers zum Ziel steht aus.
5. **Search Console:** URL-Prüfung „Live-Test“ einer Guide-Seite (Karte gesperrt, Seite trotzdem vollständig).
6. **Platz auf dem Server** (L2/LV4): freien Platz in der Timme-Oberfläche ablesen (`df` liefert nichts). Aufräumregel
   für den inaktiven Seitenordner unter den Bedingungen aus LV4 im Plan zu Etappe B.
7. **Etappe C, Vorwärmen** (E11): nach jedem Deploy vorwärmen braucht eine neue Entscheidung gegen F4 (LV5).
8. **Etappe B:** Gruppen 2–4 (Orte, Guides, Reihen), Fehlerbehandlung `reiheLaden`, Einzel-Lader Clubs, Spielplätze,
   Weihnachtsmärkte.
9. Später: längerer Proxy-Merker für gefundene Events (würde den seltenen Abruf verkürzen); Scraper-Änderungen
   leeren ihn nicht.
10. Datenfund für den Scraper: IHK-Testveranstaltung („bitte nicht anmelden“, testxd01) in der Sitemap `events`.

## Termine aus der Sitemap-Arbeit

- ab 27.12.2026: bei zwei Wochen ohne Befund `web/lib/sitemap-alt.ts` und Schalter `SITEMAP_AUFGETEILT` entfernen.
- 10.01.2027: Indexierung je Teil-Sitemap in der Search Console notieren, `EVENTS_NAH_TAGE` (60) prüfen.
