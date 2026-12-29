# Plan: Scraper-Nachlauf nach dem Ausstellungs-Vorhaben (22.12.2026)

**Stand:** Cursor 22.12.2026 (Nachprüfung 3): „baufertig Schritte 1–5: ja“, „baufertig Schritt 6: ja“. Vorschläge F1–F3 vom Auftraggeber angenommen (22.12.2026: „alle punkte wie vorgeschlagen angenommen“).
Ausgearbeitet am 22.12.2026; F4 entschieden (22.12.: „A: eine Spielzeit-Zeile“). Gebaut wird nach Freigabe dieses Plans Schritt für Schritt, je Schritt
Tests mit Gegenprobe, Cursor-Prüfung, Push nur nach Rückfrage (Push = Deploy).

Anlass: Beim Abschluss von `docs/plan-ausstellungen-2026-12-10.md` (Handstart 22.12., Run 51033055789) blieben fünf
Punkte außerhalb des Plans. Bei der Ausarbeitung kamen zwei größere Ursachen dazu (Tonhalle-Reihen, Apollo-Spielzeit).

## 1. Befunde (untersucht am 22.12.2026, Belege)

| Nr. | Punkt | Befund |
|---|---|---|
| N1 | **Titanic: Eine Immersive Reise** (Story Hall, VisitDüsseldorf) | Toubiz-Kategorie „ausstellung“, aber keine Öffnungsregeln, nur Zeitfenster-Termine → nach Regel Nr. 24 Tageszeilen (91 Tage sichtbar; gespeichert mit 10:00, die Seite nennt am 22.12. „ab 16:00“ – die Zeiten wechseln, Cursor-Befund 4). Dazu PRINZ-Tageszeilen derselben Ausstellung. Zwei Titelfassungen auf derselben Seite. Toubiz setzt `firstDate` auf den **nächsten** Termin (am 22.12.: 22.12.), der Beginn wandert also mit jedem Laden der Seite. Unter allen VisitDüsseldorf-Seiten mit ≥ 20 Terminen über ≥ 30 Tage ist Titanic die einzige mit Kategorie „ausstellung“ (die übrigen: 7 Stadtführungen, die Apollo-Show „Camden Chaos“). |
| N2a | **Dubletten durch Ortsnamen im Titel** | PRINZ schreibt „Leise rieselt der Schmäh 2026 – Roncalli’s Apollo Varieté“, VisitDüsseldorf „Leise rieselt der Schmäh - Wiener Kaffeehaus …“ – gleicher Tag, gleiche Zeit, bleiben getrennt (Wortvergleich < 75 %). Probe im Bestand ab 01.12. (7.980 Zeilen): Werden die Wörter des **Ortsnamens** beider Zeilen aus dem Titelkern gestrichen (wenn je ≥ 2 Wörter bleiben), passen **37 Paare** zusätzlich – 31 Apollo (VisitDüsseldorf/PRINZ/Apollo), dazu „Comedy Open Mic Düsseldorf“/„Comedyflash – Open Mic“ (Comedy Club, 17:00), „Offene Medienwerkstatt“ (K21, 15:00), Silvester Schleuse Zwei, Silvestermenü Zweigleisig, London Symphony Orchestra (Tonhalle, 20:00). Kein Fehltreffer gefunden. |
| N2b | **Tonhalle: jeder Termin einer Reihe wird zur Laufzeit** | `scraper/tier2/tonhalle.py:199–202, 268`: Bei Reihen („15.01. – 18.01.“) bekommt **jeder** Termin `datum_bis` = letzter Termin. „Brahms“ steht so als 15.–18.01. **und** als 18.–18.01. da und läuft scheinbar auch am 16./17. 20 Reihen betroffen (u. a. Von Sternen zu Stars, To The Stars, #IGNITION, Na hör’n Sie mal, Frau Luna, Le sacre, Helge Schneider). Ursprung: Commit 6c7c76f (24.02.2026). |
| N2c | **Apollo: jede Spielzeit wird je Lauf neu angelegt** | `scraper/tier2/apollo_variete.py:187`: `datum = max(start, heute)` → jeder Lauf liefert einen neuen Beginn, die Zeile wird nicht wiedererkannt (Abgleich über Titel + **Tag** + Ort). „Leise rieselt der Schmäh“ steht dreimal da (Beginn 30.11., 20.12., 22.12., je bis 10.01.). Dasselbe Muster hatte die Kunstsammlung (Plan Ausstellungen 4.6). Sonst nutzt kein Scraper `max(…, heute)` für den Beginn. |
| N3 | **VisitDüsseldorf: höchstens 200 Seiten je Lauf** | Lauf 22.12.: 521 Seiten in der Sitemap, 200 neu geladen in ≈ 11 min (≈ 3,3 s je Seite), **183 warten**; Lauf nur alle 3 Tage. Gesamtlauf 142 min, Limit 240. |
| N4 | **Q1: zweiter Häuser-Schritt** | Ausgelassen (Plan Ausstellungen 1.2): Goethe-Museum (überspringt `date-display-range`, `goethe_museum.py:14`), Oberschlesisches Landesmuseum (iCal-Kategorie Ausstellung entfällt, `:17`), Insel Hombroich (Tribe, `_nur_ausstellung`, `:72`), Gerhart-Hauptmann-Haus (`_NICHT_TERMIN`, `:52`), LVR Cromford (`_KEIN_TERMIN`, `:54`), Bilker Bunker (nur Fließtext, `:12`), Stadt Ratingen (> 10 Öffnungstage = Dauerausstellung, `:54`). Einige kommen schon über VisitDüsseldorf (Ruth Weber, Goethe-Museum). |
| N5a | **FFT Düsseldorf: 0 Events** | Der Scraper liest den neuen Aufbau (`_events_aus_tagesbloecken`, `fft_duesseldorf.py:387`) richtig, lädt aber nur `/spielplan` = **laufender Monat**. Dezember endet am 18.12. (Winterpause) → 0 kommende Termine. Januar steht unter `/spielplan/?date=2027-01-01&kategorie=` (23 Spieltage ab 06.01.). Keine robots.txt (Seite liefert HTML statt Datei). |
| N5b | **Tor 3: seit 3 Läufen 0** | Seite erreichbar, nennt nur 08./09.10.2026 – keine kommenden Termine veröffentlicht. |
| N5c | **Sammlung Philara: seit 3 Läufen 0** | Seite erreichbar, 99 Einträge, letzte Termine bis 13.12.2026 (Cursor-Befund 4), kein kommendes Programm. |
| N5d | **Kleine Weihnachtsmärkte leer** | Saisonende. |

## 2. Entscheidungen

| Nr. | Frage | Entscheidung |
|---|---|---|
| F1 | Titanic als Ausstellung? | **Ja** (angenommen 22.12.): eine Zeile mit Laufzeit, Hinweis „Zeitfenster-Tickets“ (ohne Uhrzeit, siehe E1; Cursor-Befund 6). |
| F2 | VisitDüsseldorf 400 Seiten je Lauf? | **Ja** (angenommen 22.12.). |
| F3 | Leere Quellen ohne Fehler nur beobachten? | **Ja** (angenommen 22.12.): Tor 3, Philara, Kleine Weihnachtsmärkte. |
| F4 | **Apollo-Shows: Spielzeit-Zeile oder einzelne Vorstellungen?** Das Apollo nennt nur die Spielzeit (Ticketshop gesperrt per robots), VisitDüsseldorf und PRINZ nennen die Vorstellungen mit Uhrzeit. Heute stehen beide nebeneinander in den Tageslisten. | **A** (entschieden 22.12.2026). Vorschlag war **A:** Spielzeit-Zeile des Hauses bleibt die eine Zeile (wie Ausstellungen); Vorstellungen der Portale/Sammelquellen derselben Show am Apollo werden in sie gemischt (Regel 4.4 auf Varieté-Spielzeiten erweitert), ihre Uhrzeiten stehen als `uhrzeit_hinweis` („Vorstellungen u. a. 14, 18, 19.30 Uhr“). B: Vorstellungen bleiben einzeln, die Spielzeit-Zeile wird ausgeblendet, sobald Vorstellungen mit Uhrzeit da sind. C: beides wie heute (nur N2a/N2c). |
| E1 | Titanic-Regel | VisitDüsseldorf: Kategorie „ausstellung“, **keine** Öffnungsregeln, **≥ 20 Termine über ≥ 30 Tage**, alle Termine ohne Ende-Uhrzeit → eine Zeile bis zum letzten Termin, `uhrzeit_hinweis` „Zeitfenster-Tickets“ (ohne Uhrzeit, weil die Zeiten wechseln), ohne Uhrzeit. Nur für diese Kategorie (Führungen/Shows bleiben Termine). **Beginn** (Cursor-Befund 5): `firstDate` und der erste Cache-Tag sind nur der nächste Termin; bei neuer Zeile gilt er vorläufig, E2 schiebt ihn nie nach hinten, und die Aufräum-SQL (Schritt 7) setzt ihn auf den frühesten bekannten Tag aller Kopien (VisitDüsseldorf und PRINZ). |
| E2 | Laufzeit derselben Quellseite wiedererkennen (für N1 und N2c) | `database/client.py`: Liefert eine Quelle eine Laufzeit (ohne Uhrzeit), und es gibt eine sichtbare gespeicherte Laufzeit **derselben Quelle und derselben `quelle_url`**, deren Zeitraum sich mit der neuen überschneidet, wird **diese** Zeile aktualisiert (Ende nach den Regeln von `_laufzeit_update`) statt eine neue anzulegen. Der Beginn wandert **nie nach hinten** (der frühere bleibt). **Mehrere Treffer** (Cursor-Befund 2; live drei Apollo-Spannen 30.11., 20.12., 22.12.): es gilt die Zeile mit dem frühesten Beginn, bei Gleichstand die ältere (`erstellt_am`); die übrigen bleiben beim Speichern unberührt und werden per SQL (Schritt 3) ausgeblendet + 301. Gilt im Speicherpfad (Abgleich bestehender Zeilen) und für den Lauf-Index nicht (dort nur Einträge desselben Laufs). |
| E3 | Ortsname im Titelvergleich (N2a) | Präzisiert (Cursor-Befund 1): neue Funktion `_titel_ohne_ort_passt(a, b)` in `pipeline/deduplication.py`. Gestrichen werden `ort_kern` beider Ortsnamen **und** `_ORTS_WOERTER` (Städte/Stadtteile, damit „Düsseldorf“ fällt). Danach muss jeder Titel ≥ 2 Kernwörter behalten, und es gilt **nur** Gleichheit oder Teilmenge (der kleinere Kern ganz im größeren) – kein Jaccard, keine Titelteile. Aufgerufen **nur** in der Dubletten-Prüfung (`deduplication.py:275`, `_titel_passt(a, b) or _titel_ohne_ort_passt(a, b) or …`), also mit gleichem Tag, passendem Ort und den Uhrzeitregeln – **nicht** in `_titel_passt` und damit nicht in der Adress-Ergänzung (`adressen_ergaenzen.py:197`, ohne Ortsprüfung). Bestandsprobe 22.12. mit genau dieser Regel: 41 Paare, 31 Apollo, dazu u. a. Rea Garvey (Mitsubishi Electric Halle), Swiss & Die Andern (Stahlwerk), Tim Peters und Die Unfassbaren (Capitol), Comedy Open Mic, London Symphony Orchestra – kein Fehltreffer. |
| E4 | Tonhalle-Reihen (N2b) | Jeder Termin einer Reihe ist ein **Einzeltermin** (`datum_bis` None); `ist_wiederkehrend` bleibt. Aufräumen per SQL: `datum_bis = NULL` für sichtbare Tonhalle-Zeilen mit `datum_bis`. |
| E5 | Apollo-Spielzeit (N2c) | Beginn = echter Start (nicht `max(start, heute)`); laufende Laufzeiten nehmen die Pipeline-Filter seit Plan Ausstellungen 4.2 mit. Aufräumen per SQL: je Show-Seite bleibt die Zeile mit dem frühesten Beginn, die übrigen werden ausgeblendet + 301. |
| E6 | FFT (N5a) | `/spielplan` plus Folgemonate `?date=YYYY-MM-01&kategorie=` bis zum Ende des Fensters (120 Tage, `vorschau_ende`), ≥ 2 s Abstand, Dubletten über Termin-URL + Datum + Uhrzeit entfernen. |
| E7 | Q1 (N4) | **Eigener Plan** `docs/plan-ausstellungen-haeuser-2-<datum>.md`; hier nur dessen Schritt 0 (je Haus: Laufzeit maschinenlesbar? Format? robots?). |
| E8 | Beobachten (N5b–d) | Kein Code. Ende Januar Tor 3 und Philara neu prüfen; Kleine Weihnachtsmärkte in die Liste saisonaler Quellen der Warnregeln aufnehmen, falls es diese Liste gibt (sonst nur vermerken). |

## 3. Schritte

Reihenfolge nach Wirkung und Eile (der nächste reguläre Lauf ist am **25.12.**; Schritte 1–3 sollen vorher live sein).

1. **FFT (E6).** `scraper/tier2/fft_duesseldorf.py`: Monatsschleife. Tests mit gespeicherten Seiten (Dezember ohne
   künftige Termine + Januar), Gegenprobe. *Abnahme:* Probelauf lokal (nur lesen) liefert Januar-Termine.
2. **Tonhalle-Reihen (E4).** `scraper/tier2/tonhalle.py`: kein `datum_bis` je Termin. Test: Reihe 15./18.01. → zwei
   Zeilen ohne `datum_bis`. SQL `database/tonhalle_reihen_2026-12-22.sql` (Teil 1 ansehen, Teil 2, Kontrolle).
3. **Apollo-Spielzeit (E5) + Wiedererkennen (E2).** `apollo_variete.py` Beginn = Start; `database/client.py` E2 mit
   Tests (neue Laufzeit derselben Seite mit späterem Beginn → Update statt Insert, Beginn bleibt; andere Seite →
   neue Zeile; Laufzeit mit Uhrzeit oder fremder Quelle → unverändert). SQL `database/apollo_spielzeiten_2026-12-22.sql`.
4. **VisitDüsseldorf 400 (F2).** `MAX_NEU_JE_LAUF = 400`, Test der Grenze. *Abnahme:* Log „… Seiten warten“ deutlich
   kleiner.
5. **Ortsname im Titelvergleich (E3).** Tests (Apollo, Comedy Open Mic, LSO; Gegenfälle: verschiedene Events am selben
   Ort mit nur Ortswörtern gemeinsam, z. B. „Kunsthalle Nacht“/„Kunsthalle Tag“). Bestandsprobe als Beleg. Danach
   `python -m pipeline.dubletten_sql` für die vorhandenen Paare ab heute.
6. **Apollo-Shows nach F4 = A** (präzisiert, Cursor-Befund 3). `spannen_treffer` bleibt für Ausstellungen
   unverändert. Neu `spielzeit_treffer(bestand, event)` in `pipeline/deduplication.py`:
   - **Spielzeit:** sichtbare Laufzeit (`datum_bis > datum`) einer Quelle aus der festen Liste `SPIELZEIT_HAEUSER`
     (zunächst nur „Roncalli's Apollo Varieté“ – keine Unterkategorie-Regel, Theater mit Spielzeit-Zeilen bleiben
     außen vor). Die Uhrzeit der Spielzeit zählt nicht (die Zeile vom 20.12. trägt live 14:00 – fällt per SQL weg).
   - **Vorstellung:** Eintrag mit Uhrzeit, ohne Laufzeit, aus Rang Portal oder schlechter (VisitDüsseldorf, PRINZ,
     AllEvents, Rausgegangen), Tag in der Spanne, `_ort_passt`, Titel passt per `_titel_passt` **oder**
     `_titel_ohne_ort_passt` **oder** Kern der Spielzeit ganz im Kern der Vorstellung (die Live-Titel: „Leise rieselt
     der Schmäh“ ⊂ „Leise rieselt der Schmäh - Wiener Kaffeehaus …“ / „… 2026 – Roncalli’s Apollo Varieté“). Genau
     eine Spielzeit, sonst nichts.
   - **Wirkung:** Die Vorstellung fällt weg (im Lauf: nicht gespeichert, ihre Quelle kommt in `quellen` der Spielzeit;
     beim Speichern als Rückfall wie `database/client.py` Schritt 4, mit eigenem Bestand der Spielzeiten). Ihre
     Uhrzeit kommt **nie** in `uhrzeit`; der Lauf sammelt die Uhrzeiten je Spielzeit und schreibt `uhrzeit_hinweis`
     „Vorstellungen u. a. 14, 18 und 19.30 Uhr“ (höchstens vier Zeiten, sortiert), nur wenn der Hinweis leer ist oder
     von dieser Regel stammt.
   - **Aufrufer** (Cursor-Befund 6: VisitDüsseldorf, PRINZ und AllEvents laufen vor dem Apollo, ein Aufruf im
     Hauptdurchgang sähe die Spielzeit desselben Laufs noch nicht): in `deduplizieren` als **eigener zweiter Durchgang
     nach** dem Hauptdurchgang über das fertige Ergebnis (Spielzeiten und Vorstellungen sind dann alle da); dazu
     `database/client.py` Schritt 4 (eigener Zweig, nicht an Rausgegangen gebunden) für Spielzeiten aus früheren Läufen.
   - **Hinweis an allen drei Stellen** (Cursor-Befund 6): eine gemeinsame Funktion `vorstellungen_hinweis(alt, zeiten)`
     vereinigt die Uhrzeiten mit denen eines vorhandenen Regel-Hinweises (erkennbar am Anfang „Vorstellungen“),
     sortiert, höchstens vier; einen anderen Hinweis (Redaktion, Quelle) lässt sie stehen. Lauf: Zeiten aller
     gemischten Vorstellungen; Speicher-Rückfall: Zeit der einen Vorstellung in den gespeicherten Hinweis (Update nur,
     wenn er sich ändert); Aufräum-SQL: Hinweis aus den Uhrzeiten der ausgeblendeten Zeilen (gleiche Form, in SQL
     nachgebildet, Kontrollzeile prüft die Form).
   - **Ergebnis des zweiten Durchgangs** (Cursor-Befund 7): Jede gemischte Vorstellung fällt aus der Rückgabe von
     `deduplizieren`; die Spielzeit übernimmt die **bereits vereinigte** Quellenliste der Vorstellung
     (`quellen_vereinigen` über `QUELLEN_FELD`, wie im Hauptdurchgang – also auch Quellen, die schon in die Vorstellung
     gemischt waren) und den Hinweis aus `vorstellungen_hinweis`. `spannen_treffer` (Ausstellungen, gleicher normierter
     Titel) bleibt unverändert und wird hier nicht gebraucht.
   - **Speichern einer bestehenden Spielzeit** (Cursor-Befund 7): `uhrzeit_hinweis` steht in `_ANREICHERBARE_FELDER`
     („nur wenn leer“, `database/client.py:49`). Für Spielzeiten aus `SPIELZEIT_HAEUSER` gilt zusätzlich: Ist der
     gespeicherte Hinweis ein Regel-Hinweis (Anfang „Vorstellungen“), wird er mit dem neuen per
     `vorstellungen_hinweis` vereinigt und geschrieben, wenn sich etwas ändert; ein anderer Hinweis bleibt. Die Zeiten des
     neuen Hinweises liest `vorstellungen_zeiten(hinweis)` aus der festen Form zurück (Cursor-Befund 8). Test: zweiter
     Lauf mit neuer Vorstellungszeit ergänzt den gespeicherten Hinweis; Redaktions-Hinweis bleibt; Feldschutz
     (`redaktion_felder`) bleibt vorrangig.
   - **Tests:** Live-Titel aus VisitDüsseldorf und PRINZ, Uhrzeit bleibt None, Hinweis entsteht; Gegenfälle: Theater
     an der Kö (nicht in der Liste), Vorstellung außerhalb der Spanne, zwei Spielzeiten, anderer Ort.
   - **Aufräum-SQL** `database/apollo_vorstellungen_<datum>.sql` für vorhandene Vorstellungs-Zeilen (sichtbar, Tag in
     der Spanne, Titelkern der Spielzeit enthalten, Ort Apollo, Quelle VisitDüsseldorf/PRINZ/AllEvents/Rausgegangen)
     → ausblenden + 301, Spielzeit-Uhrzeit auf NULL. Erst nach Schritt 3 (eine Spielzeit je Show).
7. **Titanic (E1).** `scraper/tier1/visitduesseldorf.py`: zweite Regel neben `ist_ausstellung_mit_laufzeit`;
   Tests mit der echten Seite (gekürzt). Wirkt mit E2 (wanderndes `firstDate`). Nach dem nächsten Lauf eine eigene
   SQL `database/titanic_<datum>.sql` (Cursor-Befund 4/5): die Tageszeilen-SQL greift nicht (Hinweis ohne Uhrzeit,
   wechselnde Zeiten), deshalb hier **alle** sichtbaren Tageszeilen derselben VisitDüsseldorf-Seite in der Spanne
   **und** die PRINZ-Tageszeilen mit gleichem Titelkern am selben Ort ausblenden + 301; Beginn der Laufzeit = frühester
   Tag dieser Zeilen (auch vergangene); Unterkategorie „ausstellungen“. Kontrollblock wie gewohnt.
8. **Q1 Schritt 0 (E7).** Je Haus eine Abfrage (Crawl-delay beachten, Goethe-Museum 10 s), Ergebnis als Tabelle im
   neuen Plan; danach Freigabe durch den Auftraggeber, dann Bau nach jenem Plan.
9. **Beobachten (E8).** Vermerk im Handoff; Termin Ende Januar.

Pushen: Schritte 1–4 gebündelt nach einer Cursor-Prüfung (vor dem 25.12.), Schritt 5 (und 6) danach, Schritt 7 nach
dem Lauf am 25.12. Die SQL-Dateien führt der Auftraggeber nach dem jeweiligen Push aus.

## 4. Abnahme (gesamt)

- Lauf 25.12.: FFT > 0 Events (kein W2), VisitDüsseldorf „Seiten warten“ ≤ 50, keine neue Apollo-Spielzeit-Zeile,
  keine Tonhalle-Zeile mit `datum_bis`.
- Tageslisten 16./17.01.: kein „Brahms“; „Leise rieselt der Schmäh“ je Tag höchstens einmal (bzw. nach F4).
- Nach Schritt 7 und dem folgenden Lauf: Titanic eine Zeile auf `/ausstellungen`, Tagesadressen leiten weiter.
- Tests grün, Gegenproben rot.

## 5. Risiken und Rückwege

- E2 greift in den Speicherpfad: nur gleiche Quelle **und** gleiche `quelle_url`, nur Laufzeit ohne Uhrzeit; Rückweg
  Commit zurücknehmen.
- E3 kann verschiedene Events am selben Tag/Ort zusammenlegen, wenn nur Ortswörter sie unterschieden – deshalb ≥ 2
  verbleibende Kernwörter und die unveränderten Uhrzeitregeln; Bestandsprobe vor dem Push.
- Tonhalle-SQL ist umkehrbar nur aus dem Kontrollergebnis (Teil 1 listet die alten Werte – bitte aufheben).
- 400 Seiten: Lauf ≈ +11 min; Rückweg Konstante.

## Anhang A: Prüfauftrag Cursor (vor dem Bau, Plan)

```
Prüfe docs/plan-scraper-nachlauf-2026-12-22.md gegen den Code auf Branch claude/fork-scraper-6874a2. Kein Code ändern.
Sind die Befunde N1–N5 mit Datei:Zeile richtig? Lösen E1–E8 sie vollständig, ohne Nebenwirkungen (Speicherpfad
database/client.py, Dubletten pipeline/deduplication.py, Ausstellungen web/lib/landing-listen.ts, ganztägig
web/lib/datum.ts, Sitemap/301)? Fehlt ein Fall (andere Scraper mit Reihen-datum_bis wie die Tonhalle, andere Quellen
mit wanderndem Beginn, andere Monatsseiten)? Stimmt die Reihenfolge bis zum Lauf am 25.12.? F4 ist als A entschieden (eine Spielzeit-Zeile, Vorstellungen
hineingemischt, Uhrzeiten als Hinweis) – ist Schritt 6 dafür vollständig (Abgrenzung zu Theatern mit Spielzeit-Zeilen,
Rang, Uhrzeitschutz, Speicher-Rückfall wie database/client.py Schritt 4)?
Bericht nach docs/cursor-pruefung-plan-scraper-nachlauf-2026-12-22.md, Befunde mit Schwere, am Ende „baufertig: ja/nein“.
```

## Anhang B: Prüfrunden

| Runde | Wer | Nr. | Schwere | Stelle | Befund | Stand |
|---|---|---|---|---|---|---|
| P1 | Cursor | 1 | mittel | E3 | Vergleich nach dem Streichen unklar (Jaccard bleibt < 0,75), `ort_kern` streicht „Düsseldorf“ nicht, Adress-Ergänzung ohne Ortsprüfung | behoben: E3 präzisiert (eigene Funktion, nur Teilmenge/Gleichheit, `_ORTS_WOERTER`, nur Dubletten-Prüfung); Probe 41 Paare |
| P1 | Cursor | 2 | mittel | E2 | Welche Zeile bei mehreren überlappenden Spannen derselben Seite? | behoben: frühester Beginn, dann ältere; Rest per SQL |
| P1 | Cursor | 3 | mittel | Schritt 6 | F4 = A nicht umsetzbar beschrieben (Titel weichen ab, keine Unterkategorie Varieté, Spanne trägt 14:00, Aufrufer nur Rausgegangen) | behoben: `spielzeit_treffer` mit fester Hausliste, Titelregel, Uhrzeiten nur als Hinweis, eigene Aufrufer und SQL |
| P1 | Cursor | 4 | niedrig | N1, N5c | Live-Daten ungenau (Titanic „ab 16:00“, Philara bis 13.12.) | behoben |
| P1 | Cursor | 5 | niedrig | E1 | Beginn nicht aus `firstDate`/Cache; PRINZ-Tageszeilen außerhalb der Visit-SQL | behoben: E1 Beginn, Schritt 7 eigene SQL inkl. PRINZ |
| P2 | Cursor | 6 | mittel | Schritt 6, F1 | Spielzeit desselben Laufs kommt nach den Vorstellungen (Quellenreihenfolge); Hinweis nur im Lauf, nicht im Speicher-Rückfall/SQL; F1 nennt noch „ab 10 Uhr“ | behoben: zweiter Durchgang nach dem Hauptdurchgang, gemeinsame Hinweis-Funktion für Lauf, Rückfall und SQL; F1 angeglichen |
| P3 | Cursor | 7 | mittel | Schritt 6 | Hinweis bestehender Spielzeiten wird nie ergänzt (`uhrzeit_hinweis` nur wenn leer); gemischte Vorstellungen und vereinigte Quellen im zweiten Durchgang nicht festgelegt; `spannen_treffer` trifft die Titel nicht | behoben: Ergebnis des zweiten Durchgangs festgelegt (Vorstellung fällt weg, vereinigte Quellen, Hinweis), Regel-Hinweis wird beim Speichern vereinigt; `spannen_treffer` bleibt unbeteiligt |
| P4 | Cursor | 8 | niedrig | Schritt 6 | Beim Speichern liegt der neue Hinweis als Text vor, `vorstellungen_hinweis` erwartet Zeiten | behoben: `vorstellungen_zeiten(hinweis)` liest die Zeiten aus der festen Form |
| U1 | Cursor (Umsetzung 1–4) | 1 | niedrig | Schritt 1 | Ist die FFT-Startseite nicht abrufbar, lädt der Scraper keine Folgemonate | behoben: Folgemonate werden trotzdem geladen, Warnzeile; Test |
| U1 | Cursor (Umsetzung 1–4) | 2 | niedrig | Schritt 4 | Kein Test prüft die echte Grenze 400 | behoben: Test mit 405 geänderten Seiten lädt genau 400 |
| U2 | Cursor (Umsetzung 5–7) | 1 | mittel | Schritt 7 | Die Zeitfenster-Regel zählt nur künftige Termine; ab 06.03.2027 < 30 Tage, ab 17.03. < 20 Termine → wieder Tageszeilen | behoben: Gedächtnis `data/visitduesseldorf/zeitfenster.json` (im Job per actions/cache behalten): einmal erkannte Seiten bleiben bis zum letzten Termin eine Laufzeit (gleiche Art vorausgesetzt), Beginn = frühester je gesehener Termin; ohne Datei gilt die strenge Regel. Tests (D9) |
| U2 | Cursor (Umsetzung 5–7) | 2 | niedrig | Schritt 5/6 | Läuft die Ortsnamen-SQL nach der Apollo-SQL, zeigt die PRINZ-Weiterleitung wieder auf die Visit-Vorstellung | behoben: die 4 Apollo-Paare aus `dubletten_ortsname_2026-12-22.sql` genommen (die Apollo-SQL erfasst beide Zeilen); Reihenfolge egal (D10) |
| U2 | Cursor (Umsetzung 5–7) | 3 | niedrig | Schritt 5 | Plan-Fall Comedy Open Mic fehlt im Test | behoben: Test mit den Titeln der Bestandsprobe |
| U3 | Cursor (Nachprüfung 5–7) | 1 | niedrig | Schritt 7 | Gedächtnis-Datei mit gültigem JSON, aber kaputtem Eintrag (kein Objekt) → AttributeError, Scraper bricht ab | behoben: `gedaechtnis_laden` behält nur Einträge {url: {"beginn": "JJJJ-MM-TT"}}; Test |

## Anhang D: Umsetzungsnotizen

| Nr. | Schritt | Abweichung oder Ergänzung zum Plan | Grund |
|---|---|---|---|
| D1 | 1 | Das Datum eines Tagesblocks kommt bevorzugt aus der Anker-ID (`div.daydef id="d_2027-01-06"`), sonst wie bisher aus „Mi 06.01.“; Folgemonate ohne Doppelte (Seite, Tag, Uhrzeit) | Die ID trägt das Jahr – über den Jahreswechsel ohne Rateregel. Probe 22.12. gegen die Website: 58 Termine (Jan 34, Feb 19, Mär 3, Apr 2) statt 0 |
| D2 | 3 | `laufzeit_derselben_seite` verlangt zusätzlich einen passenden Titel (gleich oder `_titel_passt`) | Manche Scraper nennen die Programmseite als Rückfall-Adresse; dort stünden verschiedene Shows unter einer URL |
| D3 | 3 | Aufräum-SQL `apollo_spielzeiten_2026-12-22.sql` gruppiert je Quelle, Seite **und Titel** und blendet nur Zeilen aus, die sich mit der bleibenden **überschneiden**; Tonhalle ausgenommen (eigene SQL) | Probe 22.12. (anon, nur lesen): ohne Überschneidung wäre „Wein am Rhein“ (Event-Meldung, 18.–20.06. und 06.–08.08.2027, gleiche Adresse) zusammengelegt worden. Mit der Regel: genau die 2 Apollo-Zeilen (20.12. und 22.12.) |
| D4 | 4 | CLAUDE.md (Tabelle Datenquellen) auf 400 angepasst | – |
| D5 | 5 | Bestandsprobe ab 22.12. (5.112 Zeilen, anon): 9 Paare zusätzlich, kein Fehltreffer (4 × „Leise rieselt der Schmäh“ VisitDüsseldorf/PRINZ, Silvester Schleuse Zwei, Silvestermenü Zweigleisig, Tim Peters, Die Unfassbaren, LSO). SQL `database/dubletten_ortsname_2026-12-22.sql` mit `pipeline.dubletten_sql` erzeugt (9 Einträge) | Die Probe vom Plan (41 Paare) lief ab 01.12.; vergangene Tage räumt die SQL nicht auf |
| D6 | 6 | Speicher-Rückfall (Schritt 4c in `database/client.py`, nach 4b): von der Vorstellung kommen **nur** Quellen und Hinweis in die Spielzeit (kein Bild, keine Absage, kein Preis) – ebenso im Lauf (`_spielzeiten_mischen`). Hinweis: die vier **frühesten** Zeiten | Eine abgesagte Vorstellung sagt nicht die Spielzeit ab; „u. a.“ deckt die übrigen Zeiten |
| D7 | 6 | Aufräum-SQL `database/apollo_vorstellungen_2026-12-22.sql` mit **festen IDs**: die Paare hat `spielzeit_treffer` über den Live-Bestand ab 22.12. bestimmt (einmaliges Skript, nicht eingecheckt), statt die Titelregel in SQL nachzubilden. 98 Vorstellungen: Camden Chaos 75 (VisitDüsseldorf), Leise rieselt der Schmäh 23 (VisitDüsseldorf, PRINZ). Wächter: Titel unverändert, Spielzeit sichtbar. Zusätzlich: Weiterleitungen auf eine ausgeblendete Vorstellung (etwa aus D5) zeigen danach direkt auf die Spielzeit | Dieselbe Regel wie im Lauf; keine 301-Ketten, egal in welcher Reihenfolge die SQL laufen |
| D8 | 7 | `ist_zeitfenster_ausstellung` + `_zeitfenster_events` in `scraper/tier1/visitduesseldorf.py`; Fixture der echten Seite (Beschreibung gekürzt). Die zweite Titanic-Seite (…-bc41e9dd90) liefert am 22.12. kein Event-JSON mehr. SQL `database/titanic_2026-12-22.sql` schon jetzt geschrieben, **ausführen erst nach dem Lauf** (sie sucht die Laufzeit-Zeile und tut ohne sie nichts); sie nimmt auch die Kulturportal-Kopien mit (Plan: VisitDüsseldorf und PRINZ) und löst Weiterleitungsketten auf | Am 22.12. ab heute: 91 VisitDüsseldorf-Tageszeilen, 1 Kulturportal; PRINZ nur vergangene Tage (02.–19.12.) – sie zählen für den frühesten Beginn |
| D9 | 7 | Gedächtnis der Zeitfenster-Ausstellungen `data/visitduesseldorf/zeitfenster.json` ({url: {"beginn"}}), geladen/gespeichert in `visitduesseldorf.scrape`, Einträge ohne Seite im Zwischenspeicher fallen weg | Cursor-Befund U2/1; Beginn bleibt auch ohne SQL früh |
| D10 | 5 | `dubletten_ortsname_2026-12-22.sql` von Hand auf 5 Paare gekürzt (ohne „Leise rieselt der Schmäh“) | Cursor-Befund U2/2 |
| D11 | 6/7 | `apollo_vorstellungen_2026-12-22.sql` und `titanic_2026-12-22.sql` ohne temporäre Tabelle: jede Anweisung trägt ihre Daten per WITH selbst; Titanic blendet zuletzt aus | Supabase-Editor meldete „relation vorstellung_paar does not exist“; die Änderungen der Apollo-SQL waren trotzdem vollständig angekommen (geprüft) |
| D12 | Nachtrag 29.12. | `database/client.py` Schritt 1: Treffer derselben Art (Laufzeit/Termin) zuerst. Vorher nahm die Ausnahme D12d (Plan Ausstellungen) bei einer neuen Laufzeit die Vernissage-Zeile derselben Seite und schrieb sie zur zweiten Laufzeit um → 23505 „Schepp und Scheiern“ (Maxhaus) in den Läufen 25./28.12. Test `LaufzeitNebenVernissage` | Lauf-Auswertung 29.12. (a) |
| D13 | Nachtrag 29.12. | `scraper/tier1/visitduesseldorf._sonderoeffnung`: einmaliger Termin einer Ausstellung, der zur Schlusszeit einer Öffnungsregel endet und ≥ 4 Stunden dauert (Neujahr 13–18 Uhr), ist kein Termin; Vernissage 19–21 Uhr und eine Finissage/Führung unter 4 Stunden bleiben (Toubiz gibt dem Intervall keinen eigenen Titel; erst 3 Stunden, nach Cursor D12–D14 Befund 2 auf 4). Bestand: `database/visit_sonderoeffnung_2026-12-29.sql` (3 Kunstpalast-Zeilen 01.01.2027; Ausblenden mit demselben Wächter wie das Einfügen, Teil 1 zeigt „schon ausgeblendet“/„fehlt“, Kontrolle zählt alle drei – Befund 4). Test `tests/test_visit_sonderoeffnung.py` mit Immendorff, Gaul, GYM, Schepp (Befund 3) | Lauf-Auswertung 29.12. (b) |
| D14 | Nachtrag 29.12. | Titanic-Kopien anderer Quellen: `pipeline/deduplication.ist_spielzeit` zählt auch Laufzeiten mit dem Hinweis „Zeitfenster-Tickets“ (`HINWEIS_ZEITFENSTER`, gleich dem des Visit-Scrapers, Test). Tageskopien von Kulturportal, PRINZ, Rausgegangen (Rang ≥ Portal, Uhrzeit, Tag in der Laufzeit, Ort und Titelkern passen) gehen im Lauf (zweiter Durchgang) und beim Speichern (Schritt 4c) in die Laufzeit; der Hinweis „Zeitfenster-Tickets“ bleibt. Zuerst als „kein Code, ausgeblendete Tageszeilen fangen die Kopien“ geplant – trug nicht für Tage ohne ausgeblendete Zeile (Cursor D12–D14, Befund 1; die Angabe „28.12.: 6 Kopien den ausgeblendeten Zeilen zugeordnet“ war falsch: am 28.12. waren die Visit-Tageszeilen noch sichtbar, die SQL lief am 29.12.). Grenze: Kopien mit allgemeinem Ort („Düsseldorf“) treffen nicht – nach dem nächsten Lauf sichtbare Titanic-Tageszeilen zählen | Lauf-Auswertung 29.12. (c) |

## Historie
- 22.12.2026: Entwurf nach dem Handstart des Scrapers; F1–F3 angenommen; ausgearbeitet (Befunde N2b/N2c neu, E1–E8,
  Schritte, Abnahme, Cursor-Auftrag); F4 offen.
- 22.12.2026: F4 = A (Auftraggeber).
- 22.12.2026: Cursor-Prüfung „baufertig: nein“ (3 mittel, 2 niedrig, `docs/cursor-pruefung-plan-scraper-nachlauf-2026-12-22.md`); alle eingearbeitet (Anhang B).
- 22.12.2026: Nachprüfung „baufertig: nein“ (Befund 6 neu, mittel); eingearbeitet.
- 22.12.2026: Nachprüfung 2 „baufertig: nein“ (Befund 7 neu, mittel); eingearbeitet.
- 22.12.2026: Nachprüfung 3: baufertig (Schritte 1–5 und 6); Befund 8 (niedrig) eingearbeitet. Bau beginnt mit Schritten 1–4.
- 22.12.2026: Schritte 1–4 gebaut (Anhang D, D1–D4); Python 1.474 grün, Gegenprobe je Fix rot. Cursor-Prüfung der Umsetzung vor dem Push.
- 22.12.2026: Cursor-Prüfung der Umsetzung 1–4 „pushfähig: ja“ (`docs/cursor-pruefung-scraper-nachlauf-schritte-1-4-2026-12-22.md`), Befunde 1–2 (niedrig) behoben. Push wartet auf den Deploy der Sitzung „Sitemap aufteilen“.
- 22.12.2026: Schritte 5–7 gebaut (D5–D8), Schritt 8 (Q1 Schritt 0) in Arbeit. SQL: `dubletten_ortsname_2026-12-22.sql`, `apollo_vorstellungen_2026-12-22.sql` (nach dem Push), `titanic_2026-12-22.sql` (nach dem Lauf 25.12.).
- 22.12.2026: Schritt 8 erledigt: Schritt 0 von Q1 in `docs/plan-ausstellungen-haeuser-2-2026-12-22.md` (Vorschlag: Gerhart-Hauptmann-Haus, Goethe-Museum, Insel Hombroich bauen; OSLM und LVR von Hand; Bilker Bunker und Stadt Ratingen nicht). Weiter nach Freigabe jenes Plans.
- 23.12.2026: Cursor-Prüfung Umsetzung 5–7 „pushfähig: nein“ (`docs/cursor-pruefung-scraper-nachlauf-schritte-5-7-2026-12-22.md`, 1 mittel, 2 niedrig); alle behoben (D9, D10), Python 1.509 grün. Nachprüfung offen.
- 23.12.2026: Cursor-Nachprüfung Umsetzung 5–7 „pushfähig: ja“, neue Lücke U3/1 (niedrig) behoben; Python 1.509 grün.
- 23.12.2026: Schritte 5–7 live (Deploy 51334409203). Ortsnamen-SQL (5 Weiterleitungen) und Apollo-SQL ausgeführt; Apollo per Lesezugriff geprüft (98 ausgeblendet, 98 × 301 live, keine Ketten, Hinweise gesetzt). D11.
- 29.12.2026: Läufe 25./28.12. ausgewertet (Handoff); Titanic-SQL ausgeführt, Kontrolle ok. Nachtrag D12–D14 (Speicherfehler Laufzeit + Vernissage, Sonderöffnungstage, Titanic-Kopien); Cursor-Prüfung offen.
- 29.12.2026: Cursor-Prüfung D12–D14 „pushfähig: nein“ (`docs/cursor-pruefung-scraper-nachlauf-d12-d14-2026-12-29.md`, 1 mittel, 3 niedrig); alle eingearbeitet (D13, D14 neu gefasst). Nachprüfung offen.
- 29.12.2026: Cursor-Nachprüfung D12–D14 „pushfähig: ja“; neue Lücke (niedrig, Rausgegangen-Kopie ohne Test) mit `Zeitfenster.test_rausgegangen_kopie` geschlossen.
