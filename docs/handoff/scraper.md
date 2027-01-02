# Handoff: Scraper (Event-Quellen, täglicher Lauf) und Partnerlinks

**Stand:** 22.12.2026 · Bereichs-Sitzung „Scraper“ · Regeln: `CLAUDE.md` (Push = Deploy, SQL führt der Auftraggeber aus)

## Ziel
Ein Lauf alle 3 Tage holt Events aus 82 Quellen (Häuser, Ticketing, Portale, Aggregatoren; Rausgegangen als letzte Quelle),
mit eigenem Zeitfenster je Quelle (60/120/365 Tage), Ticket- und Partnerlinks. Plan: möglichst viele Häuser direkt.

## Wichtige Dateien
- `main.py` – `QUELLEN` (Reihenfolge, Tier), Pipeline-Schritte, `KATEGORIEN_LIMIT` (600, seit 08.12.)
- `docs/plan-quellen-ausbau-2026-11-23.md` – Plan (Umsetzungsnotizen Anhang C ab etwa Z. 694, Warnungen der Läufe ab etwa Z. 1148)
- `scraper/tier1/`, `scraper/tier2/`, `scraper/tier3/`, `scraper/utils/`
- `pipeline/lauf_report.py` (zweiter Versuch bei leerer Quelle), `pipeline/lauf_warnungen.py` (W1–W7, Warn-Mail)
- `.github/workflows/scrape.yml` (täglich 05:00 UTC, nur jeder 3. Tag, Timeout 240 min), `quelle-testen.yml`
- `web/lib/tickets.ts` – Partnerlinks; `docs/partner-anmeldung-anleitung-2026-11-25.md`, `docs/partner-links-texte-2026-11-24.md`

## Aktueller Stand
- **02.01.2027: Serien aus Rausgegangen** (Fall Atlantis, 14.–31.01., nur 2 von 24 Vorstellungen gefunden): DDD Main hat
  die 22 fehlenden Vorstellungen von Hand als „Eventim“ angelegt. Der Entwurf `docs/plan-serien-rausgegangen-2027-01-02.md`
  (Erkennung, „Weitere Termine anlegen“ im Admin, Rang 2 für Ticketverkäufe, Text für die ganze Reihe, eventim.de
  gesperrt) wartet auf Freigabe und Cursor. Sofortmaßnahme F0 erledigt: `beschreibung_gesucht_am` für die 22
  Zeilen gesetzt (DDD Main, lesend geprüft), der Lauf am 03.01. überspringt sie.
  Cursor Fassungen 1 und 2 „freigabefähig: nein“, Fassung 3 „freigabefähig: ja“; **Fassung 3** (Sitzung fork-serien, Branch `claude/fork-serien-4c87b8`):
  Erkennung über die Nummernlücke der Rausgegangen-Adressen (Schwelle 2, Auftraggeber), E4 nur für bestätigte Serien
  und erst nach E5, Rang 2 für Eventim bestätigt; wartet auf Freigabe durch den Auftraggeber. Atlantis hat inzwischen
  Text und Reihe (Highlights-Sitzung).
  Sofortmaßnahme F0b am 02.01. ausgeführt (`database/atlantis_schutz_2027-01-02.sql`: `beschreibung = ''`, Unterkategorie
  geschützt – sonst hätten Kategorisierung und `vereinheitlichen` die Familienshows umgestellt). E5 (eventim.de in
  `GESPERRT`) vor dem Bauen mit fork-scraper abstimmen.
- Plan-Schritte R1, R2, Z1, T1, V0, V1, P1, N1, W1, W2, P2 (Schalter aus), V2 (Welle B) und Welle C live.
- Laufzeit zuletzt 171–179 min, am 09.12. 185 min (Grenze 240) – beobachten. Alle Läufe der letzten 14 Tage erfolgreich.
- Warnungen der Läufe 30.11. und 06.12. bearbeitet (`06414cc`, `2b7c195`); Lauf 09.12.: Sport im Park (Winterpause,
  Timeout) und StartupDorf (keine kommenden Termine) lösen keinen Fehlalarm mehr aus (Plan Anhang C, 09.12.).
- Admin-Meldungen: eigenes Bild hochladen/ersetzen (`162f9e5`, live 09.12.; kein Scraper-Thema, in dieser Sitzung gebaut).
- Kategorisierung: Rückstand abgebaut (Läufe 03./06.12.: 370/404 Events); seit 08.12. dauerhaft 600 je Lauf (`3e03613`).
- **Reisefilter** (15.12., Plan `docs/plan-reise-filter-2026-12-15.md`, Hauptsitzung): Reisen mit Düsseldorfer
  Firmenadresse (Uniflucht über AllEvents.in) aussortieren – Stufe 1 Regel 6 „Reiseangebot“ in `pipeline/gebiet.py`
  (nur Sammelquellen), Stufe 2 Frage „REISE“ in `pipeline/categorizer.py` (blendet aus, Warnzeile im Log). Notaus
  `REISE_FILTER_AUS` / `REISE_KI_AUS`. 19 Reisen im Bestand von Hand ausgeblendet. Neue Reiseanbieter → `REISE_ANBIETER`.
- **Titelvergleich ohne reine Ortsteile** (22.12., Anlass: 8 Adress-Vorschläge „Rather Kreuzweg 106“ für Schatzsuchen,
  Lesung, KD-Anleger – vom Auftraggeber abgelehnt): VisitDüsseldorf-Titel „Titanic: … | Düsseldorf | …“ (Story Hall)
  hatten den Teil „Düsseldorf“, der als einzelnes langes Wort zu jedem Titel mit „Düsseldorf“ passte
  (`_teile_passen`). Jetzt fallen Titelteile nur aus Stadt-/Stadtteilnamen weg (`_ORTS_WOERTER` in
  `pipeline/deduplication.py`); ob Teile verglichen werden, zählt weiter vor dem Wegfall. Bestand ab 01.12.: 825
  Titelpaare passen nicht mehr (alle falsch, Stichprobe der 10 mit gemeinsamen Wörtern: verschiedene Events), keine neuen.
  Wirkt auf Adress-Ergänzung und Dubletten. Tests `tests/test_titel_ortsangabe.py`. Cursor
  (`docs/cursor-pruefung-titelvergleich-ortsangabe-2026-12-22.md`) „pushfähig: ja“, Befund 1 (Stockum, Niederkassel,
  Reisholz fehlten in `PLZ_STADTTEIL`) behoben: vollständige Liste `ALLE_STADTTEILE` in `stadtteil_mapper.py`, Test
  gleicht sie mit `web/lib/stadtteile.ts` ab. Nicht gepusht.

## Befund aus der Bestandsaufnahme (Auftraggeber beantwortet das in dieser Sitzung)
- **Kunstpalast und Meetup:** am 10.12. vom Auftraggeber im Admin abgeschaltet (stehen weiter in `QUELLEN`, laufen als
  „übersprungen“). Für Kunstpalast ggf. später um Freigabe/Feed bitten.
- **Tiqets zugesagt** (Auftraggeber 10.12.). Bildnutzung freigeschaltet; die Bedingungen hat der Auftraggeber gegenüber
  Tiqets bestätigt (Affiliate-AGB 9.1): Bilder, Texte und Videos nur, wenn Tiqets sie über die API ausdrücklich für Partner
  freigibt; jedes Bild direkt auf das Tiqets-Angebot verlinkt; Vorgaben der API einhalten, insbesondere die Bildnachweise
  (Credits) aus der API anzeigen. Gilt für T3 (Plan 5.5.4): `bild_url` nur mit Credit und Link zum Angebot, nichts
  unter `web/public` kopieren.
- **Partnerlinks:** Auf GitHub gesetzt (geprüft 08.12.): `AWIN_PUBLISHER_ID` und `PARTNERLINKS_AKTIV=1` (07.12.),
  `TIQETS_PARTNER_ID` (07.12.), `GYG_PARTNER_ID` (25.11.), Secret `TIQETS_API_TOKEN`; es fehlen `TICKETMASTER_PARTNER_OK`
  und `GYG_API_TOKEN`. Laut `a3ecc97` hat Awin eventim und Reservix zugesagt, ADticket nicht. Offen beim Auftraggeber:
  Ist Tiqets zugesagt? Ist GetYourGuide bestätigt? Hat der Anwalt Kennzeichnung und Datenschutz freigegeben (Bedingung
  für P2)? **T2/T3 (Reservix-API, Eventim-Feed, Tiqets- und GetYourGuide-API, Tabelle
  `partner_angebote`) sind noch nicht gebaut** – warten auf Zugänge. Secret `TIQETS_API_TOKEN` existiert auf GitHub (07.12.),
  wird aber noch von keinem Code genutzt.
- Kleinere Punkte: Monatsseiten `/ausblick/…` (Q18, später); Rausgegangen-Abschaltung (Q5, eigener späterer Plan).
- **Laufende Ausstellungen fehlen fast überall** (Befund 10.12. zur Frage W7/K21): Kunstsammlung speichert sie nur
  am Tag des Laufs, das Kulturportal und die JSON-LD-Häuser verwerfen sie, die Pipeline-Schritte sehen nur Beginn ab
  heute. Auftraggeber wählt Plan statt Direktreparatur: **`docs/plan-ausstellungen-2026-12-10.md`** (Entwurf, wartet auf
  Cursor-Prüfung, dann Q1–Q6). Die W7-Ausnahme für Ausstellungen entfällt damit (W7 wird spannenbewusst, Plan 4.3).

## Nächste Schritte

- **Bilder d-live und Preis Schauspielhaus (19.12., Auftrag der Hauptsitzung) – live seit 19.12. (Deploy 50483638252 ok),
  beide SQL ausgeführt; d-live 202/202 auf .webp, Stichprobe 12/12 Bilder über /bild/event 200.** Nach dem Lauf am 20.12.
  prüfen: Schauspielhaus „kostenlos“ nur bei Frei-Terminen (Klima Café, Move it!, Theaterbar …).
  d-live liefert Bilder jetzt als `.webp` statt `.jpg`/`.png` (gleicher Hash); alle 202 kommenden Zeilen hatten tote
  Adressen, weil die Anreicherung ein vorhandenes Bild nie ersetzte. Neu: Bildadresse der Hauptquelle wird erneuert
  (`_gleiche_hauptquelle` in `database/client.py`, gleicher `quelle_name` und `quelle_url`, Feldschutz gilt). Bestand:
  `database/dlive_bilder_webp_2026-12-19.sql` (sofort ausführbar). Schauspielhaus: nacktes „frei“ im Text des ganzen
  Spieltags machte 57 Termine „kostenlos“ (Hobbit wegen „Freies Training“); jetzt zählt `.performance__priceinfotext`
  der Vorstellung, Textregel nur noch eindeutig (`_KOSTENLOS`). Bestand: `database/schauspielhaus_preis_kostenlos_2026-12-19.sql`
  (am 19.12. ausgeführt, vor dem Deploy). Tests `tests/test_bild_und_preis_2026_12_19.py`. Cursor „pushfähig: ja“,
  Befund 39 (Kontrolle nur direkt nach Teil 2) im SQL-Kopf vermerkt (`docs/cursor-pruefung-dlive-bilder-schauspielhaus-preis-2026-12-19.md`). Müllzeilen Schauspielhaus (19.12., live seit 19.12., Deploy 50491671545):
  Container nur noch `.performance` (vorher `[class*='performance']`, 812 statt 32 Container → „0211. 36 99 11“ aus dem
  Touchtour-Hinweis), quelle_url nur Termin-Seiten des Spielplans (`_ist_terminseite`), ohne eigene Seite die
  Monatsseite (HALBZEIT!, VOM RAUM ZUM SPIEL); „Die Tür“ 28.01. wird nicht mehr verschluckt. Bestand:
  `database/schauspielhaus_muellzeilen_2026-12-19.sql` (Müllzeile 410, zwei Links gerichtet); am 19.12. ausgeführt, Kontrolle ok).
  Cursor `docs/cursor-pruefung-schauspielhaus-muellzeilen-2026-12-19.md`: „pushfähig: nein“, Befund 40 (Monatslauf verwarf
  den zweiten Termin mit derselben Monatsseite) behoben – Monatslauf nutzt `_deduplizieren`; Nachprüfung „pushfähig: ja“.
00. Scraper-Takt repariert (17.12., live 61a8236): Der Anstoß für den 15.12. kam erst am 16.12. 00:56 UTC, die alte
   Regel „Unix-Tag durch 3 teilbar“ übersprang ihn (W5, letzter Lauf 12.12.). `scrape.yml`, Job `rhythmus`: läuft jetzt,
   wenn der letzte Pipeline-Lauf (Erfolg/Fehler/Zeitüberschreitung, über die GitHub-API) ≥ 3 Kalendertage (UTC)
   zurückliegt; API nicht erreichbar → alte Regel. Cron 04:17 statt 05:00 UTC. Lauf am 17.12. von Hand gestartet
   (Run 50072464070), erfolgreich. Warnungen des Laufs 17.12. bearbeitet (live 80e5713): Fortuna lädt ohne
   networkidle-Abbruch (`_seite_laden`), W4 nicht mehr nach erkannter Pause (StartupDorf; Python + Admin, gemeinsame
   Fixture). Weltkunstzimmer (einmal HTTP 500), Tor 3 und Philara (Programm zu Ende) ohne Fehler. **Nach dem Lauf am
   20.12. prüfen:** W1 Fortuna und W4 StartupDorf weg?
0. Plan Ausstellungen (`docs/plan-ausstellungen-2026-12-10.md`): **freigegeben 18.12.**, Cursor-Runden 1–6 geprüft,
   Q1–Q7, Nr. 16, 24, 29–31 entschieden. Schritt 0 erledigt (Anhang C). **Schritt 1 + 2 gebaut, nicht gepusht;
   Cursor-Prüfung der Umsetzung erledigt (`docs/cursor-pruefung-ausstellungen-umsetzung-1-2-2026-12-18.md`), Nr. 32–38
   behoben, zweite Nachprüfung „pushfähig: ja“; am 18.12. auf den Hauptbranch gepusht (Deploy).** „Quelle testen“
   Kunstsammlung 18.12. (Run 50304836655): 4 Ausstellungen mit echtem Beginn und Haus (Marc, Playground K20; Schütte,
   Phillips K21), „K21 Sammlung“ übersprungen, keine Detailseite fehlte; dazu 132 Kalendertermine. **Nach dem Lauf am
   20.12. prüfen:** 4 neue Zeilen mit datum_bis, ein weiterer Lauf legt keine zweite an. **Schritt 3 live** (Stadtbüchereien: 11 Ausstellungen mit Spanne; JSON-LD-Regel für Kunsthalle/Filmmuseum/Büchereien;
   D12: Eintageszeile des Hauses wird Laufzeit, gleiche Quell-Seite trennt nicht, keine Tageszeilen-Uhrzeit auf
   Ausstellungen) – Cursor-Prüfung „pushfähig: ja“ ohne Befunde; am 18.12. auf den Hauptbranch gepusht (Deploy ok). Nach dem Lauf
   am 20.12. prüfen: 11 Bücherei-Ausstellungen mit datum_bis, die drei Zeilen mit fremder Uhrzeit ohne Uhrzeit. **Schritt 4 (Kulturportal) gebaut, nicht gepusht** (laufende Ausstellungen mit Ende bleiben; derzeit 0 betroffen).
   **Schritt 5 gebaut, nicht gepusht** (D14–D18 im Plan-Anhang D): VisitDüsseldorf fasst Ausstellungen zu einer Zeile
   mit Öffnungszeiten (`uhrzeit_hinweis`) zusammen (18 von 25 Seiten, Vernissagen bleiben Termine), Rausgegangen-Kopien
   gehen im Lauf und beim Speichern in die Ausstellung des Hauses, Ausstellung und Termin mit Uhrzeit werden nie
   zusammengeführt. **Achtung D15:** visitduesseldorf.de hat am 18.12. nachmittags das Seitenformat geändert (Attribut
   `data-tb-detail-event` ohne `datesCache`, volles JSON im Vue-Element `tb-w-event-detail`). Der Live-Code liest nur
   das Attribut → neu geladene Seiten ohne Termine; der Branch liest beide Formate und lädt so gelesene Seiten nach.
   Cursor-Prüfung Schritt 4+5 „pushfähig: ja“, keine Befunde (`docs/cursor-pruefung-ausstellungen-schritt-4-5-2026-12-18.md`).
   **Schritt 4+5 am 18.12. auf den Hauptbranch gepusht (Deploy 50367745637 ok, Website 200).** Nach dem Lauf am 20.12.:
   Bierbrauer als eine Zeile mit Öffnungszeiten, Log „Seiten nachgeladen“ ansehen; dann nach dem ersten Lauf
   `database/ausstellungen_visit_tageszeilen_2026-12-18.sql` (Auftraggeber, Teil 1 ansehen, dann Teil 2 + Kontrolle). Danach Schritt 6, Schritt 7
   (Altzeilen der Kunstsammlung). **Lauf 20.12. geprüft (21.12.):** Kunstsammlung 4 Zeilen mit Spanne, Bücherei 10,
   Schauspielhaus „kostenlos“ nur bei Frei-Terminen, „Die Tür“ 28.01. da, keine Zeile ohne Terminseite. VisitDüsseldorf:
   „0 von 19 Seiten nachgeladen“ – 204 geänderte Seiten füllten das Kontingent 200; Bierbrauer steht noch als 11
   Tageszeilen. **Die Tageszeilen-SQL erst, wenn Bierbrauer als eine Zeile mit datum_bis da ist.** „Thomas Schütte“ und
   „Julia Phillips“ (K21) stehen als Unterkategorie „Lesungen“ (falsch; im Admin oder mit Schritt 7 korrigieren).
   **Schritt 6 gebaut, nicht gepusht (21.12.):** `/ausstellungen`, „ganztägig“ (Spalte `events.ganztaegig`, SQL
   `database/ganztaegig_2026-12-21.sql` **vor dem Deploy**), Wochenend-Tipps (ein ganztägiger Langläufer auf freiem Platz),
   Social/„Wochenende in Zahlen“ ohne ihn, Admin-Auswahl automatisch/ja/nein, Meldungs-Mail und Folien mit dem Wort.
   Notizen D19–D23 und Cursor-Prüfauftrag im Plan-Anhang D „Schritt 6“. Cursor 21.12. „pushfähig: nein“ (Nr. 41 vergangene Wochenendtage, Nr. 42 Rückgängig) – beide behoben, Nachprüfung „pushfähig: ja“. **Live seit 21.12.** (SQL ganztaegig ausgeführt, Push f471270, Deploy 50776219719 ok; `/ausstellungen` 200 mit Franz Marc, Sitemap-Eintrag). **Tageszeilen-SQL am 21.12. ausgeführt:** traf nur die 3 Bücherei-Ausstellungen mit VisitDüsseldorf in `quellen` (92 Tageszeilen → 301, Vernissage 02.03. bleibt). Bierbrauer hat noch keine Spanne und blieb unberührt (11 Tageszeilen) – die SQL nach einem Lauf, der ihn als Spanne speichert, noch einmal ausführen (wiederholbar). **Schritt 7 gebaut (21.12.):** `database/ausstellungen_aufraeumen_2026-12-21.sql` – 104 vergangene Altzeilen der vier Kunstsammlung-Ausstellungen (72 eigene, 32 von Rausgegangen/VisitDüsseldorf/Kulturportal mit gleichem Titel) → ausgeblendet + 301, Unterkategorie Schütte/Phillips → „ausstellungen“ (D24/D25). **Am 21.12. ausgeführt** (Kontrolle 4× ok, 104 Weiterleitungen, live 301 geprüft); Cursor nachträglich „pushfähig: nein“ (Nr. 43 Titelregel ohne Ort, Nr. 44 Kontrolle unvollständig) – in der SQL-Datei behoben; Nachprüfung und Gesamtprüfung „pushfähig: ja“, Nr. 45 (Hausregel) und Nr. 46 („läuft bis“ am Eröffnungstag) behoben und gepusht. Teil 2 muss nicht erneut laufen. **Plan Ausstellungen damit umgesetzt**; offen nur: Tageszeilen-SQL erneut, sobald Bierbrauer als Spanne da ist; Unterkategorie-Prompt mit Laufzeit (D26), „ganztägig“ aus den Scrapern (D27: Hombroich, OSLM, Craft Studio, RSH) und ISO-Uhrzeit (D28) am 21.12. live. Vorgerendert (echte Daten): 10 laufende,
   3 kommende Ausstellungen, Franz Marc bis 24.01. **Prüfung 21.12. (Selbstprüfung + Cursor-Gesamtprüfung,
   Befunde 49–55, D29–D32 im Plan):** Schritt 5 wirkte live nicht – das Visit-Nachladen kam bei 200+ geänderten Seiten
   nie dran (≈ 14 Ausstellungen als Tageszeilen: Substantial Changes, Gregor Schneider, Porzellan van Meeteren, GYM …).
   Behoben (D29: bis 30 Seiten Vorrang), dazu „ganztägig“ nicht mehr automatisch bei Konzertreihen/Bühne (D30),
   D26-Hinweis nur bei Kultur (D31), Kunstpalast wie die JSON-LD-Häuser (D32). **Gebaut, nicht gepusht;** Cursor „pushfähig:
   nein“ (Nr. 56 Anzeige ohne Unterkategorie) – behoben; Nachprüfung 22.12. „pushfähig: ja“; **live seit 22.12.** (Deploy 51008785518). Nach dem ersten Lauf mit D29: Log „x von 19 Seiten nachgeladen“, Visit-Ausstellungen mit
   datum_bis prüfen, dann **`ausstellungen_visit_tageszeilen_2026-12-18.sql` erneut** (alle Visit-Ausstellungen, nicht nur
   Bierbrauer). Folgethemen: Dubletten Apollo/Visit/PRINZ und Tonhalle-Reihen; Visit-Kontingent (≈ 200 Seiten warten je
   Lauf); zweiter Häuser-Schritt Q1 (Goethe-Museum, Hombroich, OSLM). **22.12.:** Selbstprüfung (Nr. 57–60), D33
   (Rausgegangen-Kopien auch in Visit-Laufzeiten) umgesetzt; Handstart des Scrapers geplant (der Lauf am 23.12. fällt
   dann aus, nächster 25.12.). **Lauf 22.12. erfolgreich** (Run 51033055789): 19/19 Seiten nachgeladen, 21
   Visit-Ausstellungen mit Laufzeit. Beide SQL (Tageszeilen, Kopien/Unterkategorie) am 22.12. ausgeführt, live geprüft.
   Offen: nach dem Lauf am 25.12. prüfen, dass Unterkategorie „ausstellungen“ bleibt und keine neuen Visit-Tageszeilen
   in den Laufzeiten auftauchen.
   **22.12. Titelvergleich Genitiv-s** (`_genitiv_angleichen`): „Gregor Schneiders Haus“ (Kunsthalle) und „Gregor
   Schneider. Haus“ (Rausgegangen) blieben jeden Samstag doppelt (Jaccard 5/7). Bestand ab 01.12.: nur diese Paare
   ändern sich. Dubletten-SQL `database/dubletten_2026-12-22.sql` (26.12.). Cursor `docs/cursor-pruefung-titel-genitiv-
   2026-12-22.md` „pushfähig: ja“; Befund 2 (Angleichen auch bei Teilmenge/Titelteilen) umgesetzt, Befund 1 (Plural-s)
   bewusst so, per Test dokumentiert. Live seit 22.12.
   **Nächstes Vorhaben:** `docs/plan-scraper-nachlauf-2026-12-22.md` (FFT-Folgemonate, Tonhalle-Reihen ohne datum_bis,
   Apollo-Spielzeit, Laufzeit-Wiedererkennung, VisitDüsseldorf 400, Ortsname im Titelvergleich, Titanic, Q1 Schritt 0).
   F1–F3 angenommen, F4 = A (eine Spielzeit-Zeile); Plan nach drei Cursor-Nachprüfungen baufertig.
   **22.12. Schritte 1–4 live** (Push e89c462, Deploy 51106273976 success; Cursor `docs/cursor-pruefung-scraper-nachlauf-
   schritte-1-4-2026-12-22.md` „pushfähig: ja“, Befunde 1–2 behoben; Plan Anhang D, D1–D4): FFT lädt Folgemonate
   (Probe 58 Termine statt 0); Tonhalle-Reihen ohne datum_bis; Apollo echter Beginn + `laufzeit_derselben_seite` in
   `database/client.py` (Schritt 4b); VisitDüsseldorf 400 Seiten. SQL `tonhalle_reihen_2026-12-22.sql` und
   `apollo_spielzeiten_2026-12-22.sql` **ausgeführt (alle ok)**, live geprüft (Tonhalle 0 Zeilen mit datum_bis, Schmäh
   eine Zeile ab 30.11., 301 der Kopien, Wein am Rhein unberührt). **Nach dem Lauf 25.12.:** FFT > 0, „Seiten warten“
   ≤ 50, keine neue Apollo-Spielzeit-Zeile, keine Tonhalle-Zeile mit datum_bis. Danach Schritte 5 (Ortsname im
   Titelvergleich), 6 (Apollo-Vorstellungen), 7 (Titanic), 8 (Q1 Schritt 0).
   **01.01.2027 /entdecken sortiert nach Datum** (Auftraggeber, vorher fest „Beliebt“): `nachZeitAb` in
   `web/lib/ableitungen.ts` (laufende ab Zeitraumbeginn, Dauerangebote am Ende), Cursor „pushfähig: ja“, live abe5fc7
   (Deploy 53138602176), live geprüft. Nebenbefund: Dublette „Flingern kulinarisch – Die Food Tour“
   (VisitDüsseldorf) / „XFood Tour – Flingern kulinarisch | Adventure World Tours“ (PRINZ), täglich 15:00 – Ursache
   „Food“ ≠ „XFood“. Fix gebaut, nicht live: `deduplication._wort_enthalten` (Wort als Ende eines Kompositums, ≥ 4
   Zeichen, nur in `_titel_ohne_ort_passt`); im Bestand (5.108 Events ab 01.01.) nur diese 5 Paare neu (02.–06.01.).
   SQL `database/dubletten_flingern_2027-01-01.sql` (Generator `pipeline.dubletten_sql`, PRINZ-Zeilen → 301 auf Visit)
   am 01.01. ausgeführt, 301 live geprüft, im Bestand keine sichtbare PRINZ-Zeile mehr. Cursor
   (`docs/cursor-pruefung-dubletten-kompositum-2027-01-01.md`) „pushfähig: nein“ wegen Reihenfolge bei gleich vielen
   Kernwörtern → behoben (beide Richtungen, Test), Docstring angepasst; Nachprüfung „pushfähig: ja“, live 01.01. (Deploy 53148747772).
- **01.01.2027: Plan Beschreibungen** (`docs/plan-beschreibungen-2027-01-01.md`, Entwurf, wartet auf Freigabe): 41 %
  der sichtbaren Termine ohne Text; Ursachen U1–U7 (duesseldorf.de fälschlich gesperrt, Namenslisten als Übernahme,
  Vorjahrestexte, Sammelseiten, nie wiederholte Suche, 60-Tage-Fenster, Reihen nur je Quelle), dazu Fettschrift.
  F1 a, F2 ja, F3 ja entschieden; Cursor „freigabefähig: nein“ (8 Befunde) → Fassung 2; Nachprüfung „nein“ (Befunde 9–13) → Fassung 3; zweite Nachprüfung „nein“ (Befunde 14–17) → Fassung 4, dritte Nachprüfung „freigabefähig: ja“; Plan freigegeben 01.01.; Schritt 0 gebaut (SQL database/beschreibung_zahlen_2027-01-01.sql, Kachel, Filter ohne_beschreibung), Cursor „pushfähig: ja“, SQL ausgeführt, **live 01.01. (Deploy 53185759762)**; Sichtprüfung der Kachel durch den Auftraggeber offen; Schritt 1 gebaut (duesseldorf.de frei + robots-*-Prüfung, Namenslisten, TT-MM-JJJJ/cHash im Seitenpfad, Vorjahrestexte; Probelauf 26/30, Nachprobe Kö 4/4). Cursor „nein“, drei Befunde am 02.01. nachgebessert (Plan D4), Nachprüfung „ja“, Restrisiko geschlossen (D5), zweite Nachprüfung „nein“, nachgebessert (D6), dritte Nachprüfung „ja“. **Live 02.01.2027** (97db059, Deploy success); beim Lauf am 03.01. Beschreibungs-Zeilen ansehen (Stadtbüchereien, Besetzungslisten, „nachgebessert“). Restpunkte 6/7 → Schritt 2. Ergänzung: Cockpit-Kachel „Events ohne Beschreibung“ (E10, Schritt 0).
   **01.01.2027 Dauerangebote Schritte 1–3 live** (Plan `docs/plan-dauerangebote-2027-01-01.md`, aa28357, Cursor
   „pushfähig: ja“): Rausgegangen „00:00“ = keine Uhrzeit (außer Musik/Nightlife), jederzeit machbare Touren als eine
   Dauerzeile („jederzeit“, Ende offen, +14 Tage je Sichtung; `pipeline/dauerangebote.py`, `database/client._dauerangebot_speichern`),
   nicht in Tageslisten/Empfehlungen, aber auf Kategorieseiten, in der Suche, Orts- und Eventseite. Schritt 5 SQL
   `database/dauerangebote_aufraeumen_2027-01-01.sql` (16 Touren, 365 Kopien → 301, KIT „Geschlossen“ gone, einmalige
   00:00 → null) ausgeführt 01.01. (5× ok), live geprüft. D7 (Block „Jederzeit machbar“ auf Kategorieseiten, vorher
   von max 80 abgeschnitten, Cursor „pushfähig: ja“) live 01.01. (1e3bd80, Deploy 53134304615), Website abgenommen 01.01. Offen: Schritt 6 Logzeilen „Dauerangebot erkannt/verlängert“ im Lauf ansehen
   (Oberkassel, Gerresheim, „Immer der Düssel nach“ sollten erkannt werden); Schritt 7 Abnahme.
   **29.12. Häuser-Plan 2 Schritte 1–3 + Reihen-Bereinigung live** (Push d7eeb91, Deploy 52545251954 success).
   Lauf 31.12. ausgewertet (Plan D9): alle 8 Hausausstellungen da; Schritt 5 SQL
   `database/ausstellungen_haeuser_aufraeumen_2027-01-01.sql` (Taras-Kopien, Wachhaus #24 musik→kultur) ausgeführt
   (Cursor „ausführbar: ja“, Kontrolle 4× ok, live geprüft 01.01.). D10 (Kategorie-Schutz Haus-Ausstellungen,
   `pipeline/categorizer.ist_haus_ausstellung`) und D11 (Ortsseite: „Läuft gerade“ nur begonnene Laufzeiten,
   „Eröffnet bald“ bis Tag 60, `web/lib/spielstaetten.programmTeilen`) live 01.01.2027 (df23acf, mit D12: Apollo-Spielzeiten
   ausgenommen). D13 (Ortsseite: oben „Ausstellungen“ mit Pille „Läuft gerade“/„Eröffnet bald“, darunter „Nächste
   Events“) live 01.01.2027 (aa28357, Deploy 53127032921 success; Cursor „pushfähig: ja“, Orange #b45309, schmale Pillen
   unter 360 px). Schritt 6 abgenommen 01.01. Offen: im nächsten Scraper-Lauf Logzeile „Kategorie bleibt kultur (Ausstellung
   eines Hauses)“ ansehen. Schritt 4:
   `database/ausstellungen_von_hand_2026-12-23.sql` (OSLM 4, LVR Entgrenzungen) ausgeführt 29.12. (5× ok), live geprüft.
   Wiedervorlage LVR „Entgrenzungen“ (Ende offen, datum_bis 31.12.2027): Ende Juni 2027.
   **29.12. Häuser-Plan 2 Bau gestartet:** Schritt 1 GHH auf dem Branch (Ausstellungsliste, Eröffnungen als Termine),
   Cursor „pushfähig: ja“; E3 Taras Polataiko (Visit-Laufzeit ab 19.11.) → Aufräum-SQL in Schritt 5. Schritt 2 Goethe
   gebaut (2 Ausstellungen, Bild aus og:image; Ruth Weber übernimmt die Visit-Zeile ohne SQL), Cursor „pushfähig: ja“.
   Schritt 3 Hombroich gebaut (3 Ausstellungen der Raketenstation, Kategorie 20 ab heute − 180 Tage, 11 Seiten, nur
   vollständige Abfragen), Cursor „pushfähig: ja“ (Befund Wiederauflage behoben). Gesamtprüfung 1–3 + Reihen
   „pushfähig: ja“. Schritt 5: Ruth-Weber-Tageszeile (Rausgegangen 30.12.) hat anderen titel_norm → Paare in Teil 1 zeigen. Danach: Push 1–3 nach OK, Schritt 4 (SQL von Hand), Schritt 5 nach dem Lauf.
   **29.12. Search-Console-Plan Schritt 1 (unsichtbare Zeichen) live** (Cursor-Nachprüfung „pushfähig: ja“; offene
   niedrige Lücke bewusst gelassen: zwei redaktionell geänderte Zeilen derselben Vorstellung vor der SQL – Schritt 0
   nimmt die mit bereinigtem abgleich_titel, nach der SQL keine, Dublette bleibt für Nachlauf/Admin)
   (Plan `docs/plan-search-console-befunde-2026-12-29.md`, liegt bei der Reihen-JSON-LD-Sitzung): gemeinsame Hilfe
   `pipeline/unsichtbare_zeichen.ohne_unsichtbare` (U+00AD, U+200B, U+FEFF) am Einstieg von `events_speichern` (Titel,
   Beschreibung), in `beschreibung_quellen` beim Schreiben und in den Normalisierern (`deduplication._woerter`/`titel_norm`,
   `client._titel_norm`, `beschreibung_quellen._woerter`, `ortsnamen.schluessel`, `ort_zuordnung.woerter`; nicht
   `clubs_profil`), in `_url_woerter` und `quellen_nachziehen`; Schritt 0 sucht zusätzlich mit dem alten Titel
   (`abgleich_titel` mit Zeichen). Cursor 29.12. „pushfähig: nein“ (Befunde 1–4,
   `docs/cursor-pruefung-unsichtbare-zeichen-2026-12-29.md`), alle behoben. SQL am 29.12. ausgeführt (4× ok, live 0
   Zeilen mit Zeichen); Neujahrs-SQL `visit_sonderoeffnung_2026-12-29.sql` ebenfalls (3× ok, 301 geprüft). Nachlauf
   `database/dubletten_unsichtbare_zeichen_2026-12-29.sql`: 21 Paare Schauspielhaus ← VisitDüsseldorf (NEINhorn,
   Stereophonic, Verbrennungen, Blindekuh; getrennt wegen des Visit-Ortsnamens „D'haus im Central“) – am 29.12.
   ausgeführt, 301 live geprüft. Nach dem Lauf 31.12.: keine neuen Titel mit U+00AD, keine neuen Schauspielhaus/Visit-Paare.
   Nachtrag (Hinweis der Search-Console-Sitzung): `/reihe/…` nimmt den Titel aus `reihen.titel` – 15 Reihen trugen
   U+00AD. `database/unsichtbare_zeichen_reihen_2026-12-29.sql` am 29.12. ausgeführt (3× ok); Seitentitel
   `/reihe/das-neinhorn-central-1` live sauber (übrig nur „Weihnachts\u00admärkte“ in der Navigation, Absicht).
   `reihen_zuordnen` bereinigt beim Anlegen (Commit 041f949, Branch, nicht live – Cursor-Prüfung mit dem nächsten Push).
   **29.12. Titanic-SQL ausgeführt** (Kontrolle ok: eine Zeile 02.12.–04.04., „ausstellungen“). Nachtrag D12–D14 **live
   seit 29.12.** (Cursor-Nachprüfung „pushfähig: ja“, Deploy 52498892306): (a) Schritt 1 nimmt Treffer derselben Art zuerst (23505 behoben),
   (b) Visit-Sonderöffnungstage (≥ 4 Stunden bis Schluss) gehören zur Laufzeit + SQL `visit_sonderoeffnung_2026-12-29.sql`
   (**Auftraggeber führt aus**),
   (c) Titanic-Kopien anderer Quellen gehen über die Spielzeit-Regel in die Laufzeit (Hinweis „Zeitfenster-Tickets“) –
   nach dem nächsten Lauf sichtbare Titanic-Tageszeilen zählen. Häuser-Plan
   `plan-ausstellungen-haeuser-2-2026-12-22.md`: Cursor „baufertig: ja“, Bau auf Zuruf.
   **29.12. Läufe 25.12. und 28.12. ausgewertet** (Runs 51779069314, 52303700106; 24./26./27.12. übersprungen): FFT 59/61
   Termine (Jan–Apr); Tonhalle 0 Zeilen mit datum_bis; Apollo je Show eine Spielzeit, Schmäh-Beginn 23.10. laut
   Apollo-Seite, 4 bzw. 3 Vorstellungen gemischt, keine Apollo-Vorstellungen anderer Quellen sichtbar; keine meet+talk-
   Paare; Visit-Wartestand bei 400 erledigt. Titanic: Laufzeit-Zeile db9ed142 (26.12.–04.04., ohne Uhrzeit,
   Unterkategorie noch „keine“) → `titanic_2026-12-22.sql` (Fassung ohne Hilfstabelle, 9d67cb5) jetzt ausführen.
   Offen: (a) Fehler 23505 „Schepp und Scheiern“ (Maxhaus, 29.01.) in jedem Lauf – Laufzeit und Vernissage 19:00 am
   selben Tag, Schritt 1 findet die Laufzeit nicht; (b) Visit legt Sonderöffnungstage als Termin an (Immendorff,
   Gaul 01.01. 13:00 neben der Laufzeit); (c) nach der Titanic-SQL prüfen, ob Kulturportal/PRINZ neue Tageszeilen
   anlegen (28.12.: 1 neue Kulturportal-Zeile).
   **23.12. Schritte 5–7 live** (Deploy 51334409203, Commit d732ca5; Cursor `docs/cursor-pruefung-scraper-nachlauf-
   schritte-5-7-2026-12-22.md` „pushfähig: ja“, Befunde U2/U3 und D9/D10 im Plan): Titanic merkt sich das Gedächtnis
   `data/visitduesseldorf/zeitfenster.json` (bleibt bis zum letzten Termin eine Zeile); Ortsnamen-SQL auf 5 Paare
   gekürzt. **Offen für den Auftraggeber:** `dubletten_ortsname_2026-12-22.sql` und `apollo_vorstellungen_2026-12-22.sql`
   (Reihenfolge egal); `titanic_2026-12-22.sql` erst nach dem Lauf 25.12. Danach Lauf auswerten.
   **22.12. Schritte 5–8 gebaut** (Plan Anhang D, D5–D8):
   `_titel_ohne_ort_passt` (9 Paare, SQL `dubletten_ortsname_2026-12-22.sql`); Spielzeiten (`SPIELZEIT_HAEUSER`,
   `spielzeit_treffer`, zweiter Durchgang in `deduplizieren`, Rückfall 4c in `client.py`; SQL
   `apollo_vorstellungen_2026-12-22.sql`, 98 Zeilen); Titanic als Zeitfenster-Ausstellung (`ist_zeitfenster_ausstellung`;
   SQL `titanic_2026-12-22.sql` **erst nach dem Lauf 25.12.**); Q1 Schritt 0 → `docs/plan-ausstellungen-haeuser-2-
   2026-12-22.md` (F1–F3 an den Auftraggeber). Titanic bleibt Tageszeilen (Zeitfenster). `scraper/weihnachtsmaerkte/toubiz_lesen.py` liest auch nur das Attribut (lokal, nicht geändert). Schritt 1:
   `scraper/utils/laufzeit.py` (spanne_parsen, laeuft_noch, rollierendes_ende, laufzeit_felder, laeuft_noch_filter),
   `database/client.py` (`_ENDE_SPALTE`, Spaltenprobe, `datum_bis,ende_offen` im Abgleich, `_laufzeit_update`),
   Pipeline-Abfragen „läuft noch“ (4.2; Kategorisierung erst ab heute, dann laufende), W7 mit Laufzeiten (4.3), Tests
   `tests/test_laufzeit.py`. SQL `database/ausstellungen_ende_offen_2026-12-18.sql` **ausgeführt (18.12.)**.
   Schritt 2: `scraper/tier2/kunstsammlung.py` liest Haus und Laufzeit von den Detailseiten (eine Zeile je Ausstellung,
   Beginn = echter Beginn), Website zeigt „Ende offen“ (Pool, Meta-Zeile, Eventseite, JSON-LD), Admin-Schalter
   `ende_offen`, Social-Eingabe ohne vorläufiges Ende; Tests `tests/test_kunstsammlung_ausstellungen.py`,
   `web/tests/ende-offen.test.ts`. Lokal fehlt `@anthropic-ai/sdk` in `web/node_modules` (5 Social-Tests rot, nicht
   von dieser Änderung). Nach dem Push: „Quelle testen“ Kunstsammlung, Abnahme Abschnitt 5.
0a. Sensible Events: Bierbrauer-Ausstellung (Maxhaus, VisitDüsseldorf-Tageszeilen) als Ausnahme –
   `database/sensibel_ausnahme_bierbrauer_2026-12-18.sql` – vom Auftraggeber ausgeführt (18.12.).
0b. Fix „geänderte Uhrzeit wird zweiter Termin“ (10.12., **live 0a82f0a**, Cursor-geprüft): Ändert eine
   Quelle die Uhrzeit eines Termins, legte `events_speichern` eine zweite Zeile an (Website: „div. Zeiten“; d.live:
   Promi-Tischtennis-WM, Manifest Girls, Broilers). Jetzt in `database/client.py` Schritt 1b: Liefert die Quelle für ihre
   eigene Event-Seite an einem Tag genau eine Uhrzeit und ist dieselbe Seite mit genau einer Zeile gleichen Titels und
   anderer Uhrzeit gespeichert, wird diese umgestellt (Feldschutz der Redaktion gilt). Altzeilen blendet der Lauf nicht
   aus (Cursor Befund 1). Tests `tests/test_uhrzeit_verlegt_2026_12_10.py`, Bericht
   `docs/cursor-pruefung-uhrzeit-verlegt-2026-12-10.md`. SQL `database/uhrzeit_verlegt_2026-12-10.sql`: Teil 1
   Verdachtsfälle ansehen, Teil 2 blendet die drei d.live-Fälle aus (+301) – **am 10.12. ausgeführt, 3× ok, 301 live
   geprüft**. Offen: Log des
   nächsten Laufs („Geänderte Uhrzeiten: …“) prüfen; Frieren 10.7.2027 (ohne Uhrzeit) ggf. im Admin ausblenden.
1. Offen beim Auftraggeber: GetYourGuide bestätigt / API-Token? Anwalt-Freigabe für Partnerlinks (P2)?
2. T3 (Tiqets-Angebote) kann starten – Tiqets ist zugesagt, Token vorhanden; GetYourGuide kommt dazu, sobald ein Token da ist.
3. Nach dem nächsten Lauf (alle 3 Tage) Warnungen prüfen.
