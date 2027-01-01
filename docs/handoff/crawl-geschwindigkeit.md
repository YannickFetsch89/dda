# Handoff: Crawl-Geschwindigkeit (gespeicherte Detailseiten)

Plan: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entscheidungen E1–E16, Schritte, Abnahme Abschnitt 7, Historie).
Branch der Sitzung: `claude/sitemap-indexierung-5db25a`.

## Stand 29.12.2026

- **Live seit 23.12.2026 (Etappe A, 43de76d):** Event-Seiten `/event/<kategorie>/<slug>` werden gespeichert
  (`ensureStatic = "navigation"`, Profil `seite`: 10 min / 14 Tage). Startmenge: 50 Seiten beim Build. Eigener
  Seiten-Speicher `web/cache-speicher.cjs` (E15, behebt einen Next-16.4.6-Fehler mit `.rsc`, hält verworfene Tags über
  Neustarts). Admin-Routen verwerfen nur betroffene Seiten (`web/lib/admin/seiten-verwerfen.ts`, E5). Pool nach
  Lesefehler nur 30/60/120 s (E16). Beispieldaten-Hinweis entfernt.
- **Live seit 29.12.2026 (Etappe A2, 5f33c01, Plan Abschnitt 9):** Der Seiten-Speicher räumt sich selbst auf
  (15 min nach jedem Start, dann alle 6 h; noindex-Seiten, 7 Tage nicht erneuerte, abgelaufene; vorgerenderte Seiten
  mit Datei unter `server/app` bleiben). Logzeile „Seiten-Speicher aufgeräumt: …“ im Website-Log. `deploy.yml` löscht
  nach erfolgreichem Umschalten `server/route-cache` des inaktiven Ordners. Schalter `AUFRAEUMEN_AKTIV` in
  `web/cache-speicher.cjs` (Rückweg: `false` + Deploy); für den Deploy-Schritt Rückweg = Schritt entfernen + Deploy.
- **Kein Schalter** für Etappe A. Rückweg: Commit zurücknehmen und deployen. Nach einem Next-Update schlägt
  `web/tests/cache-speicher.test.ts` fehl, wenn sich die Annahmen des Seiten-Speichers ändern. Dann vor dem Deploy prüfen.
- **Prüfungen:** Cursor `docs/cursor-pruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md` und Nachprüfungen 1–3
  („pushfähig: ja“). Live-Nachprüfung durch Claude in der Historie vom 23./24.12.

## Offen (Stand 29.12.2026, nach Etappe A2)

1. **Abnahme Gruppe 1, Admin-Teil** (Plan Abschnitt 7): am 01.01.2027 bestanden (Bearbeiten, Kategorie-Wechsel,
   Ablehnen/Wiederherstellen, `zuordnung_loesen`; Historie). Offen nur die Magazin-Probe: bei der nächsten echten
   Korrektur eines veröffentlichten Beitrags eine andere Event-Seite auf `HIT`/`STALE` und den Verweis prüfen.
2. **Neustart ohne Deploy** (LV8): vorher eine Seite `HIT`, nach „Website wird gestartet“ erneut abrufen; Website-Log
   auf „`.rsc` … nicht geschrieben“ und „Seiten-Speicher: … übernommen“ (LV6) prüfen.
3. **Aufräumen beobachten** (Etappe A2): läuft 15 min nach jedem Start (Diagnose 01.01.: 0 gelöscht, 49 bleiben); gelöscht
   hat es wegen der häufigen Deploys noch nie. Erster Lauf am 29.12. ≈ 13:24 im Log (0 gelöscht, 37 bleiben). Die
   Diagnose (`diagnose.yml`) zeigt die letzten zehn „Seiten-Speicher“-Zeilen. Nach einer Woche ohne Deploy Größe des
   aktiven Ordners im Deploy-Log ansehen (Ziel unter 2 GB).
3a. **Pool-Zeitüberschreitungen der Datenbank** (29.12.): gelegentlich „statement timeout“ beim Laden des Event-Pools
   (1.708 Zeilen im ganzen Log, drei Lade-Warnungen zwischen 13:09 und 14:05). E16 fängt es ab. Untersucht 29.12.: erste
   Pool-Abfrage nach einer Pause ≈ 2 s (Zeitgrenze `anon` 3 s), warm 0,2–0,3 s; Last von außen reißt die Grenze.
   **Etappe A3 live seit 29.12. 20:31** (Plan Abschnitt 10, Cursor „pushfähig: ja“): höchstens ein zweiter Versuch je
   Pool-Abfrage nach 1 s (Schalter `POOL_ZWEITER_VERSUCH` in `web/lib/daten.ts`), Uhrzeit und Lader-Name in den
   Pool-Zeilen, Diagnose zählt je Start. Offen: nach einigen Tagen Diagnose lesen (Abnahme A3); Supabase-CLI-Token
   (Q-A3-2) – dann `inspect db outliers` für die langsamste Abfrage.
   **Ursache gefunden (01.01.2027, Plan Abschnitt 11/12):** Das ODER „datum ≥ heute oder datum_bis ≥ heute“ lässt dem
   Datumsindex keine untere Grenze – jede Pool-Seite liest die ganze Vergangenheit (live im generischen Plan 10.466
   Zeilen für 1.000). **A4 Stufe 1:** Index `events_datum_bis_idx` am 01.01. angelegt (bleibt, Teil L braucht ihn), allein
   nicht wirksam. **A4 Stufe 2 live seit 01.01.2027 15:07:** Pool und `kommendeJeOrt` geteilt in laufend (L) und kommend (K),
   Schalter `POOL_GETEILT` in `web/lib/daten.ts`; Prüfskript `database/pool_teilung_pruefung_2027-01-01.sql` bestanden,
   live dieselbe Liste, ≈ 55 ms je Seite statt bis 1,1 s (Cursor-Code-Prüfung „pushfähig: ja“, Deploy 53149355229
   ohne Fehler). Rückweg: Schalter aus + Deploy. Offen: Messung kalt nach ≥ 20 min Pause, Diagnose nach einigen Tagen
   (Zeitüberschreitungen je Start gegen 39 am 29.12.), danach Abnahme; Vorschlag A5 (Listen-/Kategorieseiten werfen
   statt Beispieldaten) und `quelle_name`-Index für den Scraper weiter offen.
   Erledigt: Probe „nach einem weiteren Deploy“ (LV2) am 29.12., zweimal bestanden.
4. **Seltener Abruf** (LV1): Server ≈ 20–260 ms ohne Laufzeit (Median ≈ 100 ms), von außen mit Verbindungsaufbau
   nie ≤ 150 ms erreichbar (auch `robots.txt` nicht). Entscheidung des Auftraggebers zum Ziel steht aus.
5. **Search Console:** URL-Prüfung „Live-Test“ einer Guide-Seite (Karte gesperrt, Seite trotzdem vollständig).
6. **Platz auf dem Server:** freien Platz nur in der Timme-Oberfläche (laut Auftraggeber ≈ 20 GB am 29.12.); `df` und
   `stat -f` liefern auf dem Server nichts. Aufräumen ist seit Etappe A2 live.
7. **Etappe C, Vorwärmen** (E11): nach jedem Deploy vorwärmen braucht eine neue Entscheidung gegen F4 (LV5).
8. **Etappe B:** Gruppen 2–4 (Orte, Guides, Reihen), Fehlerbehandlung `reiheLaden`, Einzel-Lader Clubs, Spielplätze,
   Weihnachtsmärkte.
9. Später: längerer Proxy-Merker für gefundene Events (würde den seltenen Abruf verkürzen); Scraper-Änderungen
   leeren ihn nicht.
10. Datenfund für den Scraper: IHK-Testveranstaltung („bitte nicht anmelden“, testxd01) in der Sitemap `events`.

## Termine aus der Sitemap-Arbeit

- Alter Sitemap-Code und Schalter `SITEMAP_AUFGETEILT` am 01.01.2027 entfernt (Plan Sitemap Historie, Cursor Anhang G).
- 10.01.2027: Indexierung je Teil-Sitemap in der Search Console notieren, `EVENTS_NAH_TAGE` (60) prüfen.
