# Plan: Scraper-Nachlauf nach dem Ausstellungs-Vorhaben (22.12.2026)

**Stand:** Vorschläge F1–F3 vom Auftraggeber angenommen (22.12.2026: „alle punkte wie vorgeschlagen angenommen“).
Ausgearbeitet am 22.12.2026; F4 entschieden (22.12.: „A: eine Spielzeit-Zeile“). Gebaut wird nach Freigabe dieses Plans Schritt für Schritt, je Schritt
Tests mit Gegenprobe, Cursor-Prüfung, Push nur nach Rückfrage (Push = Deploy).

Anlass: Beim Abschluss von `docs/plan-ausstellungen-2026-12-10.md` (Handstart 22.12., Run 51033055789) blieben fünf
Punkte außerhalb des Plans. Bei der Ausarbeitung kamen zwei größere Ursachen dazu (Tonhalle-Reihen, Apollo-Spielzeit).

## 1. Befunde (untersucht am 22.12.2026, Belege)

| Nr. | Punkt | Befund |
|---|---|---|
| N1 | **Titanic: Eine Immersive Reise** (Story Hall, VisitDüsseldorf) | Toubiz-Kategorie „ausstellung“, aber keine Öffnungsregeln, nur Zeitfenster-Termine (täglich 10:00) → nach Regel Nr. 24 Tageszeilen (91 Tage sichtbar). Zwei Titelfassungen auf derselben Seite. Toubiz setzt `firstDate` auf den **nächsten** Termin (am 22.12.: 22.12.), der Beginn wandert also mit jedem Laden der Seite. Unter allen VisitDüsseldorf-Seiten mit ≥ 20 Terminen über ≥ 30 Tage ist Titanic die einzige mit Kategorie „ausstellung“ (die übrigen: 7 Stadtführungen, die Apollo-Show „Camden Chaos“). |
| N2a | **Dubletten durch Ortsnamen im Titel** | PRINZ schreibt „Leise rieselt der Schmäh 2026 – Roncalli’s Apollo Varieté“, VisitDüsseldorf „Leise rieselt der Schmäh - Wiener Kaffeehaus …“ – gleicher Tag, gleiche Zeit, bleiben getrennt (Wortvergleich < 75 %). Probe im Bestand ab 01.12. (7.980 Zeilen): Werden die Wörter des **Ortsnamens** beider Zeilen aus dem Titelkern gestrichen (wenn je ≥ 2 Wörter bleiben), passen **37 Paare** zusätzlich – 31 Apollo (VisitDüsseldorf/PRINZ/Apollo), dazu „Comedy Open Mic Düsseldorf“/„Comedyflash – Open Mic“ (Comedy Club, 17:00), „Offene Medienwerkstatt“ (K21, 15:00), Silvester Schleuse Zwei, Silvestermenü Zweigleisig, London Symphony Orchestra (Tonhalle, 20:00). Kein Fehltreffer gefunden. |
| N2b | **Tonhalle: jeder Termin einer Reihe wird zur Laufzeit** | `scraper/tier2/tonhalle.py:199–202, 268`: Bei Reihen („15.01. – 18.01.“) bekommt **jeder** Termin `datum_bis` = letzter Termin. „Brahms“ steht so als 15.–18.01. **und** als 18.–18.01. da und läuft scheinbar auch am 16./17. 20 Reihen betroffen (u. a. Von Sternen zu Stars, To The Stars, #IGNITION, Na hör’n Sie mal, Frau Luna, Le sacre, Helge Schneider). Ursprung: Commit 6c7c76f (24.02.2026). |
| N2c | **Apollo: jede Spielzeit wird je Lauf neu angelegt** | `scraper/tier2/apollo_variete.py:187`: `datum = max(start, heute)` → jeder Lauf liefert einen neuen Beginn, die Zeile wird nicht wiedererkannt (Abgleich über Titel + **Tag** + Ort). „Leise rieselt der Schmäh“ steht dreimal da (Beginn 30.11., 20.12., 22.12., je bis 10.01.). Dasselbe Muster hatte die Kunstsammlung (Plan Ausstellungen 4.6). Sonst nutzt kein Scraper `max(…, heute)` für den Beginn. |
| N3 | **VisitDüsseldorf: höchstens 200 Seiten je Lauf** | Lauf 22.12.: 521 Seiten in der Sitemap, 200 neu geladen in ≈ 11 min (≈ 3,3 s je Seite), **183 warten**; Lauf nur alle 3 Tage. Gesamtlauf 142 min, Limit 240. |
| N4 | **Q1: zweiter Häuser-Schritt** | Ausgelassen (Plan Ausstellungen 1.2): Goethe-Museum (überspringt `date-display-range`, `goethe_museum.py:14`), Oberschlesisches Landesmuseum (iCal-Kategorie Ausstellung entfällt, `:17`), Insel Hombroich (Tribe, `_nur_ausstellung`, `:72`), Gerhart-Hauptmann-Haus (`_NICHT_TERMIN`, `:52`), LVR Cromford (`_KEIN_TERMIN`, `:54`), Bilker Bunker (nur Fließtext, `:12`), Stadt Ratingen (> 10 Öffnungstage = Dauerausstellung, `:54`). Einige kommen schon über VisitDüsseldorf (Ruth Weber, Goethe-Museum). |
| N5a | **FFT Düsseldorf: 0 Events** | Der Scraper liest den neuen Aufbau (`_events_aus_tagesbloecken`, `fft_duesseldorf.py:387`) richtig, lädt aber nur `/spielplan` = **laufender Monat**. Dezember endet am 18.12. (Winterpause) → 0 kommende Termine. Januar steht unter `/spielplan/?date=2027-01-01&kategorie=` (23 Spieltage ab 06.01.). Keine robots.txt (Seite liefert HTML statt Datei). |
| N5b | **Tor 3: seit 3 Läufen 0** | Seite erreichbar, nennt nur 08./09.10.2026 – keine kommenden Termine veröffentlicht. |
| N5c | **Sammlung Philara: seit 3 Läufen 0** | Seite erreichbar, 99 Einträge, jüngstes Datum März 2026 – kein kommendes Programm. |
| N5d | **Kleine Weihnachtsmärkte leer** | Saisonende. |

## 2. Entscheidungen

| Nr. | Frage | Entscheidung |
|---|---|---|
| F1 | Titanic als Ausstellung? | **Ja** (angenommen 22.12.): eine Zeile mit Laufzeit, Hinweis „Zeitfenster-Tickets, ab 10 Uhr“. |
| F2 | VisitDüsseldorf 400 Seiten je Lauf? | **Ja** (angenommen 22.12.). |
| F3 | Leere Quellen ohne Fehler nur beobachten? | **Ja** (angenommen 22.12.): Tor 3, Philara, Kleine Weihnachtsmärkte. |
| F4 | **Apollo-Shows: Spielzeit-Zeile oder einzelne Vorstellungen?** Das Apollo nennt nur die Spielzeit (Ticketshop gesperrt per robots), VisitDüsseldorf und PRINZ nennen die Vorstellungen mit Uhrzeit. Heute stehen beide nebeneinander in den Tageslisten. | **A** (entschieden 22.12.2026). Vorschlag war **A:** Spielzeit-Zeile des Hauses bleibt die eine Zeile (wie Ausstellungen); Vorstellungen der Portale/Sammelquellen derselben Show am Apollo werden in sie gemischt (Regel 4.4 auf Varieté-Spielzeiten erweitert), ihre Uhrzeiten stehen als `uhrzeit_hinweis` („Vorstellungen u. a. 14, 18, 19.30 Uhr“). B: Vorstellungen bleiben einzeln, die Spielzeit-Zeile wird ausgeblendet, sobald Vorstellungen mit Uhrzeit da sind. C: beides wie heute (nur N2a/N2c). |
| E1 | Titanic-Regel | VisitDüsseldorf: Kategorie „ausstellung“, **keine** Öffnungsregeln, **≥ 20 Termine über ≥ 30 Tage**, alle Termine ohne Ende-Uhrzeit → eine Zeile erster bis letzter Termin, `uhrzeit_hinweis` „Zeitfenster-Tickets, ab <frühester Beginn> Uhr“, ohne Uhrzeit. Nur für diese Kategorie (Führungen/Shows bleiben Termine). |
| E2 | Laufzeit derselben Quellseite wiedererkennen (für N1 und N2c) | `database/client.py`: Liefert eine Quelle eine Laufzeit (ohne Uhrzeit), und es gibt eine sichtbare gespeicherte Laufzeit **derselben Quelle und derselben `quelle_url`**, deren Zeitraum sich mit der neuen überschneidet, wird **diese** Zeile aktualisiert (Ende nach den Regeln von `_laufzeit_update`) statt eine neue anzulegen. Der Beginn wandert **nie nach hinten** (der frühere bleibt). |
| E3 | Ortsname im Titelvergleich (N2a) | `pipeline/deduplication.py _titel_passt`: zusätzlich ein Vergleich ohne die Wörter (> 2 Buchstaben) der Ortsnamen **beider** Zeilen, wenn danach jeder Titel ≥ 2 Kernwörter behält. Wirkt nur, wo `_titel_passt` gebraucht wird (gleicher Tag, Ort- und Uhrzeitregeln bleiben). Bestandsprobe wie oben als Test-Beleg. |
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
6. **Apollo-Shows nach F4 = A.** Erweiterung von `spannen_treffer` auf Spielzeiten des
   Hauses mit Unterkategorie Varieté/Theater am selben Ort, Uhrzeiten in den Hinweis; Tests; Aufräum-SQL.
7. **Titanic (E1).** `scraper/tier1/visitduesseldorf.py`: zweite Regel neben `ist_ausstellung_mit_laufzeit`;
   Tests mit der echten Seite (gekürzt). Wirkt mit E2 (wanderndes `firstDate`). Nach dem nächsten Lauf:
   `database/ausstellungen_visit_tageszeilen_2026-12-18.sql` erneut (greift über „ab 10 Uhr“), dazu SQL für den
   Beginn = frühester bekannter Tag der Tageszeilen (02.12.) und die Unterkategorie „ausstellungen“.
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

## Historie
- 22.12.2026: Entwurf nach dem Handstart des Scrapers; F1–F3 angenommen; ausgearbeitet (Befunde N2b/N2c neu, E1–E8,
  Schritte, Abnahme, Cursor-Auftrag); F4 offen.
- 22.12.2026: F4 = A (Auftraggeber).
