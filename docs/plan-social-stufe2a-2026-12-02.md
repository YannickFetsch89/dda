# Bauplan Social Stufe 2a: Serien R1–R6 und Layouts L1–L6

**Stand:** 07.12.2026, elfte Fassung · **FREIGEGEBEN vom Auftraggeber am 07.12.2026** · Q1–Q5 wie empfohlen entschieden · Cursor-Planprüfung 1 eingearbeitet · Nachprüfungen 2 und 3 eingearbeitet · eigene Gesamtprüfung (Claude) eingearbeitet (10.3, F15–F20) · Cursor-Planprüfungen 4 und 5 eingearbeitet (10.4 F21–F26, 10.5 F27–F30) · Cursor-Planprüfung 6: **freigabefähig: ja**, Restbefund eingearbeitet (10.6, F31) · eigene Schlussprüfung (Claude) eingearbeitet (10.7, F32–F37) · Cursor-Kurzprüfung 7: **freigabefähig: ja**, Restbefunde eingearbeitet (10.8, F38) · drei Klarstellungen des Auftraggebers (10.9, F39) · **Die Abschnitte 2–8 sind an F1–F39 angeglichen**; Abschnitt 10 bleibt als Begründung und Verlauf. Bleibt trotzdem ein Widerspruch, gilt Abschnitt 10 und darin die spätere Festlegung (10.9 vor 10.8 vor 10.7 vor 10.6 vor 10.5 vor 10.4 vor 10.3 vor 10.2 vor 10.1 vor 10)
**Grundlage:** Konzept `docs/konzept-social-stufe2-2026-12-02.md` (Entscheidungen E1–E12, Abschnitt 10.1), Plan Stufe 1
`docs/plan-social-2026-11-25.md` (live im Modus `vorschau`), Entwürfe `docs/social-stufe2-entwuerfe/`.
**Regel:** Gebaut wird erst nach Freigabe. SQL führt der Auftraggeber aus. Push nur mit OK.
**Nachtrag 08.12.2026 (Schritt 6):** Aufräum-SQL `database/social_stufe2a_aufraeumen_2026-12-07.sql` vom Auftraggeber
ausgeführt; alle offenen Test-Posts (vorschlag/freigegeben/bereit) gelöscht; `story_auto` bleibt aus (Stories einzeln
freigeben). Noch offen: Neuaufbau-Lauf (`social.yml`, `neu_aufbauen=true`) und eine Woche Abnahme im Admin.
Anwalt: keine Bedenken zum Vorhaben (Auftraggeber 08.12.) – damit ist Stufe 1, Schritt 9 nicht mehr blockiert.

---

## 0. Kurzfassung

Stufe 2a macht die Posts abwechslungsreich, **ohne neue Dienste** (keine neue KI, kein Remotion, keine Musik):

- **6 Serien** mit eigenem Aufhänger und eigener Auswahl: R1 Geheimtipp, R2 Gratis-Wochenende, R3 Last Minute,
  R4 Unter 10 €, R5 Ein Abend in …, R6 Wochenende in Zahlen.
- **6 Layouts** wie in den Entwürfen (L1 Hook-Vollbild, L2 Collage, L3 Typo-Plakat, L4 Liste, L5 Zahl, L6 Zeitleiste),
  dazu das **Papierschnitt-Motiv** als Titelfolie für Monats-Auftakt und Wochenend-Story (Konzept 4.1).
- **Farbwelt je Serie**, Rotationsregel gegen gleiche Bilder hintereinander.
- **Aufhänger** auf der ersten Folie, geschrieben von Claude Sonnet 5.5 (wie die Captions, mit Prüfungen).
- **Mehr Posts:** 6 Feed-Posts und 10 Stories je Woche statt 4 und 7, alle **7 Tage vorher** im Admin (seit
  02.12.2026 live, `VORSCHLAG_TAGE = 7`).

Alles Weitere aus dem Konzept (Remotion, KI-Bilder, Familien-Monat, Party-Reels, Moderation, Musik) folgt in 2b–2h.

## 1. Was bleibt

- Zustandsautomat, Takt, Freigabe, Schnappschuss, Meta-Client, Bildregeln S5/S8/S9, Vorab-Prüfung, `/links`: unverändert.
- Event-Folien zeigen weiter nur Events mit eigenem, zulässigem Bild ≥ 800 × 800 (S5). Folien ohne Event-Foto
  (L3 Typo-Plakat, L5 Zahl, Papierschnitt-Titel) sind Grafik und brauchen kein Event-Bild.
- Das Reel bleibt in 2a das ffmpeg-Video aus den Karussell-Folien.

## 2. Sendeplan (Vorschlag, im Admin als `wochenplan` änderbar)

| Tag | Zeit | Slot (neu = *) | Typ | Serie(n) | Titel-Layout |
|---|---|---|---|---|---|
| täglich | 08:30 | `story-heute` | Story | Heute in Düsseldorf | Mo `titel`, Di `plakat`, Mi `titel`, Do `plakat`, So `titel` (klassisch in Farbwelt bzw. L3); Fr und Sa `papier` (F18, F39) |
| Mo | 18:00 | `wochenvorschau` | Karussell | Aus dem Magazin (R10, wie heute) | `titel` klassisch (F18) |
| Di | 18:00 | `tipp-woche` | Feed | **R1 Geheimtipp** | `event` als Vollbild (L1) mit Aufhänger |
| Mi | 18:00 | `mitte-woche`* | Karussell (R4) bzw. Feed (R6) – Typ `auto`, entscheidet die Route (F2) | **R4 Unter 10 €** / **R6 Wochenende in Zahlen** im Wochenwechsel nach F7 | `liste` (L4) / `zahl` (L5) |
| Do | 17:00 | `wochenende` | Karussell | **R2 Gratis-Wochenende**, wenn ≥ 4 Gratis-Events mit Bild, sonst klassisch | `collage` (L2) bzw. `titel` |
| Fr | 12:00 | `reel-wochenende` | Reel | wie Karussell (ffmpeg wie heute) | – |
| Fr, Sa | 17:00 | `story-abend`* | Story (mit Freigabe, F5) | **R3 Last Minute** | `plakat` (L3) |
| Sa | 10:00 | `story-stadtteil`* | Story (mit Freigabe, F5) | **R5 Ein Abend in …** | `zeitleiste` (L6) |
| 1.–3. | 20:00 (F35) | `monats-tipps` | Karussell | Aus dem Magazin (R10) | `papier` |

Feed: Mo, Di, Mi, Do, Fr + Monats-Tipps = 5–6 je Woche. Stories: 7 + 2 + 1 = 10 je Woche.
Ein neuer Slot heißt nur „Sendeplatz“; die Serie steht als eigenes Feld am Post (Abschnitt 4). Folgen der Folien je
Serie: F1-Tabelle. Freigabe nötig für alle Feed-Posts und für `story-abend`/`story-stadtteil` (F5): etwa 8–9
Freigaben je Woche statt 4.

## 3. Serien: Auswahl und Inhalt

Die Auswahl rechnet weiter die Website-Route `POST /api/intern/social-auswahl` (5.1 Stufe 1), mit denselben
Grundregeln (Sensibel-Menge, abgesagt, ohne Ort, 14-Tage-Sperre im Feed, höchstens 40 Bildprüfungen, höchstens 2 je
Kategorie im Karussell). Die Feed-Sperre zählt jetzt auch Vorschläge (F15), aber nur `feed`/`karussell` und ohne Magazin-Slots (F21).
Uhrzeit-Grenzen („ab 17 Uhr“, „ab 18 Uhr“) erfüllt nur ein Event mit Uhrzeit (F25). Neu ist je Serie die Rangliste:

| Serie | Rangliste (Pool mit Stichtag) | Ziel / Mindest | Leer, wenn … |
|---|---|---|---|
| R1 Geheimtipp | Highlight der kommenden 7 Tage wie heute; bei gleichem Rang zuerst Events an Orten mit eigenem Text im Orte-Guide (`ort_id`) | 1 / 1 | kein Highlight mit Bild |
| R2 Gratis-Wochenende | Kandidatenliste wie das klassische Wochenende (erst die Wochenend-Tipps, dann alle Events Fr–So nach Rang, F33), gefiltert auf `istKostenlos` | 8 / 4 (sonst klassisches Wochenende) | < 4 Gratis-Events mit Bild → Rückfall auf klassisch |
| R3 Last Minute | heute, Beginn ≥ 18:00 (bzw. ≥ Postzeit + 1 h), Stufe ≥ 1, nach Empfehlung | 4 / 2 | < 2 |
| R4 Unter 10 € | Kandidatenliste wie das klassische Wochenende (F33), gefiltert auf `istKostenlos` oder `preisBetrag(preis) ≤ 10` (`lib/json-ld.ts`) | 3–5 / 3 | < 3 → Slot nimmt R6 |
| R5 Ein Abend in … | Stadtteil mit den meisten Abend-Events (Sa, ab 17 Uhr) und mindestens 3 Events mit Bild; Events ohne Stadtteil (`stadtteil` leer) zählen nicht (F39); Zeitleiste aus 3 Events nach Uhrzeit | 3 / 3 | kein Stadtteil mit 3 → entfällt |
| R6 Wochenende in Zahlen | Gesamtzahl und Balken je Kategorie aus allen Events Fr–So wie der Satz auf `/wochenende` (F27), ohne Sensibel-Menge; Beispiele aus den Wochenend-Tipps; täglich neu gezählt, solange unbearbeitet (F16, F22) | Grafik + bis zu 3 Beispiele | Gesamtzahl unter 20 → entfällt (F25, F27) |

R6 ist eine reine Grafik: keine Event-Fotos, die Zahlen kommen aus der Datenbank (nicht vom Modell). Die Caption
nennt bis zu 3 Beispiele mit Link (FB) bzw. „Link in Bio“.

## 4. Datenmodell (SQL, führt der Auftraggeber aus)

`database/social_stufe2a_2026-12-xx.sql`:
1. CHECK von `social_posts.slot` um `mitte-woche`, `story-abend`, `story-stadtteil` erweitern.
2. Neue Spalte `serie TEXT` mit CHECK (`klassisch`, `geheimtipp`, `gratis`, `lastminute`, `unter10`, `stadtteil`,
   `zahlen`, `magazin`), Standard `klassisch`. Dazu `farbwelt` nicht als Spalte – sie folgt aus der Serie.
3. `social_vorschlag_setzen` übernimmt `serie` (Einfügen und Auffrischen).
4. `social_einstellungen.wochenplan` **ergänzen** (F36, `UPDATE … WHERE id = 1`; der Spalten-Standard bleibt
   unberührt): fehlende Einträge für `mitte-woche`, `story-abend`,
   `story-stadtteil` anhängen, `monats-tipps` von 18:00 auf 20:00 nur, wenn dort noch 18:00 steht; alle übrigen
   Einträge bleiben, wie sie sind.
5. Kontrollabfrage am Ende (zeigt den Wochenplan danach).

Folien bleiben JSON. Folienarten und Felder nach **F1/F1a** (`collage`, `liste`, `zeitleiste`, `plakat`, `zahl`,
`papier` neben `titel`, `event`, `schluss`). Die `event`-Folie bekommt optional `layout` (`vollbild` = L1 | `standard`)
und `aufhaenger` (F8a); `titel` bleibt immer der Event-Titel. Im `wochenplan` steht für `mitte-woche` der Typ `auto`
(F2, F19). Eine eigene Spalte für das Layout gibt es nicht; die Rotation liest es aus der ersten Folie.

## 5. Website

- **`lib/social/folien.tsx`:** neue Bausteine L1–L6 und Papierschnitt-Titel nach den Entwürfen
  (`docs/social-stufe2-entwuerfe/entwuerfe.mjs`, `papierschnitt.mjs`), Farbwelten je Serie (Tabelle `WELT`), Formate
  4:5 und 9:16. Papierschnitt-Motiv als Datei `web/public/social/papierschnitt-duesseldorf.jpg` (eigenes Bild, S6).
  Die Kursive `DMSerifDisplay-Italic.ttf` liegt schon in `lib/social/schriften/`.
- **`lib/social/auswahl.ts` + Route:** Ranglisten aus Abschnitt 3, neue Slots, Feld `serie` in der Antwort, für R6
  die Zählung.
- **`lib/social/schnappschuss.ts`:** Mehrbild-Folien laden ihre Bilder nacheinander, jedes über `bildHolenGeprueft`
  und einzeln in `mitBildPlatz` (F10); `plakat`, `zahl`, `papier` ohne Event-Bild.
- **`lib/social/pruefen.ts` (Vorab-Prüfung):** gilt für alle Event-Bezüge, auch in L2/L4/L6 (jedes genannte Event wird
  geprüft); R6-Zahlen werden nicht neu geprüft.
- **Admin:** Serie und Layout auf der Karte; Bearbeiten nach **F12** (Titelfolie fest, Aufhänger änderbar, Liste ↔
  Event-Folie gekoppelt, Collage mindestens 2 Bilder, Zeitleiste nur über „Neu erzeugen“, Zahl nur Text); `event_ids`
  nach jeder Bearbeitung über `postEvents` (F14). Hinweise auf der Karte: „gleiches Layout wie der vorige Post“ (F4a),
  „Zahlen möglichst kurz vor dem Posttag freigeben“ (F16), „zweimal Zahlen hintereinander“ (F19), „Event auch in …“ (F21/F29).
- **Auswahl-Route:** entscheidet Serie, Typ und Rückfall (F2); Feed-Sperre nach F15/F21; R6 nach F3/F25.
- **Freigabe-Route:** übergibt zusätzlich das gelesene `geaendert_am`; bei Abweichung bricht die Freigabe ab (F24).
- **Cockpit:** unverändert.

## 6. Job (`pipeline/social.py`)

- **Serie und Typ kommen aus der Route** (F2); der Job ruft die Route deshalb **vor** jeder typabhängigen Entscheidung
  (F19). Story-Titel nach F18.
- **Reihenfolge:** Die 7 Tage werden in zeitlicher Reihenfolge angelegt (F4, F15).
- **Rotationsregel nach F4/F4a/F32:** nie dasselbe Titel-Layout (Folienart + Farbwelt) wie der unmittelbar vorige
  andere Feed-Post; Ersatz-Layouts laut F4; Posts ohne Ersatz-Layout behalten ihres; gleiche Postzeit nach F35.
- **Einmaliger Neuaufbau nach dem Deploy** (F17), vor der ersten Freigabe (F24).
- **Vergleich bei gleichen Events** über alle Folienarten nach F22 (nicht nur `event`-Folien).
- **Aufhänger** (Ablage nach F8/F8a): zusätzliches Feld `aufhaenger` in der strukturierten Ausgabe (höchstens 60 Zeichen, Frage oder
  Versprechen, keine Zählungen, keine Superlative ohne Grundlage); dieselben Prüfungen wie die Captions (Daten,
  Uhrzeiten, Preise, Clickbait, Zählungen). Stories bekommen weiterhin keinen KI-Text: ihre Titel sind feste Vorlagen
  („Heute in Düsseldorf“, „Heute Abend noch was vor?“, „Ein Abend in Pempelfort“).
- **Captions je Serie:** eigene Vorlage pro Serie (Ton, Länge), gleiche Regeln (Links und Hashtags setzt der Code).
- **R6:** Zahlen aus der Auswahl-Route, kein Modelltext auf der Folie; Caption mit Claude (bis zu 3 Beispiele); tägliche
  Neuzählung nach F16/F22.
- Vorlauf 7 Tage (live), Prüfungen 5.3, „gleiche Events → kein neuer Text“, Folien neu bei geändertem Bild – wie heute.

## 7. Tests

- Website: jede Serie liefert die erwartete Auswahl aus einem Test-Pool (Gratis-Filter, ≤ 10 €, ab 18 Uhr, Stadtteil
  mit ≥ 3 Abend-Events, Zählung); Rückfälle (R2 → klassisch, R4 → R6, R5 entfällt); jedes Layout rendert in 4:5 und
  9:16 ohne Fehler und mit 1080 × 1350 bzw. 1080 × 1920; Schnappschuss mit mehreren Bildern alles-oder-nichts;
  Vorab-Prüfung für Events in L2/L4/L6; Admin-Freigabeliste je Layout.
- Job: Serienwahl je Wochentag, Rotationsregel, Aufhänger-Prüfung (Länge, Zählung, Datum), Wochenplan mit neuen Slots,
  Magazin-Slots unverändert.
- SQL: Selbsttest (neue Slots, `serie`, Auffrischen behält bearbeitete Posts), PGlite-Probe wie Schritt 3.
- Dazu die Tests aus F1–F14 (Abschnitt 10), F20 (10.3), F26 (10.4), F27/F30/F31 (10.5, 10.6) und F37 (10.7).

## 8. Schritte

| Schritt | Wer | Inhalt | Ergebnis |
|---|---|---|---|
| 1 | Claude, Auftraggeber führt aus | SQL (Abschnitt 4) | Kontrollabfrage ok |
| 2 | Claude | Layouts L1–L6 + Papierschnitt in `folien.tsx`, Vorschau im Admin | Entwürfe als echte Folien |
| 3 | Claude | Auswahl-Route mit Serien, Schnappschuss, Vorab-Prüfung, Admin | Tests grün |
| 4 | Claude | Job: Serienwahl, Rotation, Aufhänger, Captions je Serie | Tests grün, Dry-Run gegen Live-Daten |
| 5 | Cursor, dann Claude | Prüfung der Umsetzung (Prompt Anhang A) | abnahmefähig |
| 6 | Auftraggeber + Claude | Deploy mit OK im Modus `vorschau`, danach einmal `social.yml` mit `neu_aufbauen` (F17) **vor der ersten Freigabe** (F24); danach Aufräum-SQL (alte Freigabe-Signatur entfernen, F28), 1 Woche Abnahme im Admin | Serien stimmen |

## 9. Fragen (entschieden 02.12.2026: alle wie vorgeschlagen)

| Nr. | Frage | Entscheidung |
|---|---|---|
| Q1 | Sendeplan aus Abschnitt 2 so? (Mi im Wechsel R4/R6, Last Minute Fr+Sa 17:00, Stadtteil Sa 10:00) | ja |
| Q2 | R1 Geheimtipp in 2a nur aus Events (Orte-basierte Geheimtipps kommen mit den Ort-Reels in 2d)? | ja |
| Q3 | Darf die KI den Aufhänger als Frage formulieren („Weihnachtsmarkt zwischen alten Industriehallen?“)? | ja |
| Q4 | Papierschnitt in 2a: Monats-Tipps-Titel und Story Fr/Sa – reicht das für den Start (E12 testen)? | ja |
| Q5 | Zweite Display-Schrift für Plakate (L3)? Inter Bold reicht laut Entwurf. | Inter Bold |

---

## 10. Festlegungen nach der Cursor-Planprüfung 1 (02.12.2026)

Bericht: `docs/cursor-pruefung-social-stufe2a-plan-2026-12-02.md` („freigabefähig: nein“, 6 mittlere, 5 geringe
Befunde). Vorrang: siehe Kopf (Abschnitt 10, spätere Festlegung vor früherer).

**F1 – Folienmodell für Mehrbild-Folien (mittel 1).** Neben `titel`, `event`, `schluss` gibt es diese Folienarten,
jede mit **expliziten** Event-Bezügen:

| Art | Felder | Events auf der Folie |
|---|---|---|
| `collage` (L2) | `titel`, `unter`, `bilder[]` mit je `event_id` + `bild` (FolienBild) | alle `bilder[].event_id` |
| `liste` (L4) | `titel` (fest, F34), `unter` (Aufhänger, F34), `punkte[]` mit je `event_id`, `titel`, `ort`, `preis`, `bild` | alle `punkte[].event_id` |
| `zeitleiste` (L6) | `titel`, `ort_name` (Stadtteil), `bild` (Kopfbild eines der Events), `schritte[]` mit je `event_id`, `uhrzeit`, `text` | alle `schritte[].event_id` und das Event des Kopfbilds |
| `plakat` (L3) | `zeilen[]`, `unter` | keine (reine Grafik) |
| `zahl` (L5) | `zahl`, `unter`, `balken[]` (Kategorie, Anzahl), `beispiele[]` (`event_id`) | `beispiele[]` (nur für Vorab-Prüfung und `/links`) |
| `papier` (Papierschnitt-Titel) | `kicker`, `titel`, `unter` | keine |

Eine Hilfsfunktion `folienEvents(folie)` liefert für jede Art die Event-IDs; **Vorab-Prüfung und Schnappschuss
(Bildprüfung S5/S8/S9 je Bild) nutzen nur diese Funktion**. `event_ids` des Posts (und damit `/links`) kommen aus
`postEvents` (F14). Regel bei Fehlern:
- Einzel-Event-Folie (`event`) in einer **Story**: Folie fällt weg (Marke „-“ wie heute).
- Jedes Event auf einer **Mehrbild-Folie** (`collage`, `liste`, `zeitleiste`, `zahl.beispiele`), egal ob Story oder Feed:
  **der ganze Post wird `fehler`** („Event auf Folie n nicht mehr gültig“) – ein gezeichnetes JPEG lässt sich nicht
  teilweise ändern.
- Die Story-Regel „mindestens eine gültige Event-Folie“ wird zu „mindestens eine gültige **Inhaltsfolie**“ (`event`,
  `collage`, `liste`, `zeitleiste`). Reine Grafik-Folien (`plakat`, `zahl`, `papier`, `titel`, `schluss`) zählen nicht.
- Jede Serie hat damit eine feste Folge:

| Serie | Folge |
|---|---|
| R1 Geheimtipp (Feed) | 1 `event`-Folie im Layout L1 (Aufhänger im Feld `aufhaenger`, F8a) |
| R2 Gratis (Karussell) | `collage` (Titel) + 4–8 `event` + `schluss` |
| R3 Last Minute (Story) | `plakat` (Titel) + 2–4 `event` + `schluss` |
| R4 Unter 10 € (Karussell) | `liste` (3–5 Punkte, zugleich Titel) + je Punkt eine `event`-Folie + `schluss` |
| R5 Ein Abend in … (Story) | `zeitleiste` (3 Schritte) + 3 `event` + `schluss` |
| R6 Zahlen (Feed) | 1 `zahl`-Folie |
| Story „Heute“ Fr/Sa, Monats-Tipps | `papier` statt `titel`, Rest wie heute |

**F2 – Nur die Route entscheidet Serie und Typ (mittel 2).** Die Auswahl-Route bekommt `{slot, datum}` und gibt
`serie`, `typ` und `folienplan` zurück (inklusive Rückfall: R2 → klassisch, R4 → R6, R5 → entfällt). Der Job übernimmt
Serie und Typ **aus der Antwort**, nicht aus einer festen Slot-Tabelle. `mitte-woche` ist damit je nach Serie
`karussell` (R4) oder `feed` (R6). Die SQL-Spalte `typ` gibt es schon; `social_vorschlag_setzen` schreibt Typ und Serie
beim Auffrischen neu (ein unbearbeiteter Vorschlag darf von R4 auf R6 wechseln).

**F3 – R6 zählt wie die Wochenendseite (mittel 3).** **(Mengen korrigiert in F27.)** Gezählt wird die Menge hinter dem Satz auf
`/wochenende` („… stehen n Events an“): alle Events Fr–So mit Langläufern wie `filtern(…, mitLanglaeufern: true)` im
Zeitraum `zeitraumAuflösen("wochenende", Stichtag)`, ohne Abgesagte, zusätzlich ohne die Sensibel-Menge. Die Beispiele
kommen aus `wochenendProgramm(pool)` (den Wochenend-Tipps der Seite). Die bis zu 3 Beispiele der Caption: je Tag der erste nicht
sensible Tipp des Programms (F27, F31); sie stehen als `event_ids` am Post (dann auch auf `/links`) und in `zahl.beispiele`.

**F4 – Rotationsregel (mittel 4).** Ein Feed-Post (`feed`, `karussell`, ohne Reel) bekommt **nie dasselbe Titel-Layout
wie der unmittelbar vorige Feed-Post** nach `geplant_fuer`. Gezählt werden Posts in `vorschlag`, `freigegeben`,
`bereit`, `wird_gepostet`, `container_wartet`, `teilweise`, `gepostet`, `unklar` – nicht `verworfen`, `verfallen`,
`fehler`. Der Job legt die 7 Tage **in zeitlicher Reihenfolge** an und berücksichtigt dabei die im selben Lauf schon
angelegten Vorschläge. Jede Serie hat ein Ersatz-Layout **innerhalb derselben Folienart oder als reine Grafik**, nie ein Bild ohne
`event_id` (Nachprüfung 2): R1 `event` L1 (Vollbild) → `event` Standard (Foto oben, Daten unten, Serienfarbe);
R2 `collage` → `titel` klassisch in Serienfarbe; R4 `liste` → `titel` klassisch, die Liste folgt als zweite Folie;
R6 `zahl` → `plakat` mit der Zahl als Text („247 Events am Wochenende“). Was „gleiches Layout“ heißt und was
ohne Ersatz-Layout gilt: F32. Die erste Folie (Titel) lässt sich im Admin **nicht** umsortieren oder entfernen.

**F5 – `story_auto` nur für `story-heute` (mittel 5).** Last Minute (`story-abend`) und „Ein Abend in …“
(`story-stadtteil`) entstehen immer als `vorschlag`, brauchen eine Freigabe und stehen in der Erinnerungsmail.
Im Job: Status `freigegeben` nur, wenn `slot == "story-heute"` und `story_auto` an.

**F6 – Alle Slot-Listen im selben Schritt (mittel 6).** Die neuen Slots kommen gleichzeitig in: SQL-CHECK, Wochenplan,
`web/lib/social/auswahl.ts` (`SLOTS`, Ziel/Mindest je Serie statt je Slot), `web/lib/admin/social.ts` (`SLOT_TEXT`),
`pipeline/social.py` (`SLOTS`, `SLOT_TEXT`, `SLOT_REIHE`), `.github/workflows/social.yml` (Prüfliste der Eingabe
`slot`). Ein Test liest alle sechs Stellen und vergleicht die Listen. Der SQL-Selbsttest prüft den Wechsel R4 → R6 auf
demselben Tag (Auffrischen ändert `typ` und `serie`).

**F7 – Wechsel R4/R6 ohne Kalenderwoche (gering, korrigiert nach Nachprüfung 2).** n = Anzahl ganzer Wochen vom
**Montag, 30. November 2026** bis zum Montag der Post-Woche; Index = ((n mod 2) + 2) mod 2, also nie negativ
(0 = R4, 1 = R6). Damit wechselt es streng ab, auch über KW 53/2026 → KW 1/2027. Tests: 2.12.2026, 30.12.2026,
6.1.2027 und der Wechsel 2027/2028; in TypeScript und Python dieselbe Formel.

**F8 – Aufhänger-Feld (gering).** Der Aufhänger steht in der ersten Folie: bei R1 im Feld `aufhaenger` der `event`-Folie
(F8a, `titel` bleibt der Event-Titel), sonst in `collage.titel`, bei R4 in `liste.unter` (F34) bzw. `plakat.zeilen`; im Post zusätzlich `aufhaenger` in
`pruefung` für die Anzeige. Im Admin ist nur dieser Text änderbar (höchstens 60 Zeichen), über eine Freigabe-Liste in
`aenderungenPruefen`.

**F9 – Gratis-Aussagen bei R4 (gering).** Die Prüfung „kostenlos ohne Gratis-Event“ wird erweitert um „nichts kosten“,
„ohne Eintritt“, „0 €“, „umsonst“. Bei R4 gilt zusätzlich: Eine solche Aussage ist nur erlaubt, wenn **alle** Events
des Posts kostenlos sind; sonst lautet der feste Titel „Unter 10 €“ bzw. „Für unter 10 €“ (Titel und Aufhänger bei R4: F34).

**F10 – Mehrere Bilder ohne Verschachtelung (gering).** Collage, Liste und Zeitleiste laden ihre Bilder **nacheinander**,
jedes in einem eigenen `mitBildPlatz`-Aufruf (`bildFuerFolie`); erst danach rendert `folieRendern` die Folie in einem
weiteren Aufruf. Kein `mitBildPlatz` innerhalb eines anderen.

**F11 – Papierschnitt-Datei (gering).** In Schritt 2 wird das Motiv nach `web/public/social/papierschnitt-duesseldorf.jpg`
kopiert (eigenes Bild, S6) und über die Positivliste eigener Pfade zugelassen; der Renderer liest es von der Platte.

Weitere Folgen: Tests für F1–F11 kommen zu Abschnitt 7 hinzu (Vorab-Prüfung je Folienart, Rückfälle aus der Route,
Rotation über im selben Lauf angelegte Vorschläge, `story_auto` nur für `story-heute`, Slot-Listen-Abgleich,
Wochenwechsel 2027/2028, Gratis-Aussage bei R4, kein verschachteltes `mitBildPlatz`).


### 10.1 Nachträge nach der Cursor-Planprüfung 2 (02.12.2026)

Bericht: `docs/cursor-pruefung-social-stufe2a-plan-2-2026-12-02.md` („freigabefähig: nein“; F2, F3, F5, F6, F8–F11
gelöst; F1 und F4 teilweise; F7 fehlerhaft – oben korrigiert).

**F1a – Stand-Daten für jedes eingebettete Event.** Jeder Eintrag in `collage.bilder[]`, `liste.punkte[]`,
`zeitleiste.schritte[]` und `zahl.beispiele[]` trägt wie eine `event`-Folie `event_id`, `datum`, `uhrzeit`, `ort` und
(wo ein Bild gezeigt wird) `bild` als FolienBild. Das **Kopfbild der Zeitleiste** bekommt ein eigenes `event_id` und
muss eines der Schritt-Events sein. `folienEvents(folie)` liefert für jede Art Einträge `{event_id, datum, uhrzeit,
ort, bild?}`; `vorabPruefen` vergleicht diese genauso wie heute bei `event`-Folien (abgesagt, abgelehnt, vorbei, Datum,
Ort, Uhrzeit; bei Stories zusätzlich das Bild). Ein Bild ohne `event_id` gibt es nur bei eigenen Grafiken
(`papier`-Motiv) – nie bei Fotos.

**F1b – Fehlerregel nur vor der ersten Veröffentlichung.** Die Regel „Mehrbild-Folie ungültig → ganzer Post
`fehler`“ gilt wie die ganze Vorab-Prüfung nur, solange noch nichts veröffentlicht ist (Takt: vor dem ersten Kanal;
automatische Story: vor dem Schnappschuss). Ist ein Post schon `teilweise`, wird er wie heute mit dem freigegebenen
Stand zu Ende gepostet; eine angefangene Story fällt nicht mehr auf `fehler`.

**F4a – Rotation bei „Neu erzeugen“ und geänderter Postzeit.** Vorgänger ist der jüngste **andere** Feed-Post mit
`geplant_fuer` vor dem eigenen (der Post zählt sich nie selbst). Die Regel wirkt beim Anlegen und beim Auffrischen.
Ändert der Auftraggeber im Admin die Postzeit, bleibt das Layout (bearbeitete Posts werden nicht aufgefrischt); der
Admin zeigt dann den Hinweis „gleiches Layout wie der vorige Post“ – keine automatische Änderung.

**F12 – Admin-Bearbeitung je Folienart** (`web/lib/admin/social.ts`, `aenderungenPruefen`):
- Gültig ist ein Post mit **mindestens einer Inhaltsfolie** (`event`, `collage`, `liste`, `zeitleiste`) oder – nur bei R6 –
  genau einer `zahl`- bzw. `plakat`-Folie. Die heutige Pflicht „mindestens eine `event`-Folie“ entfällt dafür.
- Titelfolie (erste Folie) bleibt fest (F4).
- **Liste (R4):** Entfernt der Admin einen Listenpunkt, entfällt auch die zugehörige `event`-Folie – und umgekehrt.
  Mindestens 3 Punkte, sonst lehnt die Prüfung ab („Neu erzeugen“).
- **Collage (R2):** Entfernt der Admin eine `event`-Folie, deren Event in der Collage steckt, wird es aus der Collage
  genommen; mindestens 2 Bilder bleiben, sonst Ablehnung.
- **Zeitleiste (R5):** nicht bearbeitbar außer Aufhänger; Änderungen nur über „Neu erzeugen“.
- **Zahl (R6):** nur Aufhänger bzw. Untertitel änderbar.
- `event_ids` des Posts werden nach jeder Bearbeitung mit `postEvents` (F14) neu berechnet.

**F13 – Tests zu den Nachträgen:** Stand-Prüfung je eingebettetem Event (Ort geändert in einer Listen- oder
Zeitleisten-Zeile → Feed `fehler`, Story `fehler` vor dem Schnappschuss, `teilweise` bleibt `teilweise`); Kopfbild der
Zeitleiste mit `event_id`; Admin: R6 nur mit `zahl` speicherbar, Liste ↔ Event-Folie gekoppelt, Collage-Mindestmenge;
Rotation zählt den Post nicht selbst; F7-Termine aus 2026, 2027 und 2028.


### 10.2 Nachtrag nach der Cursor-Planprüfung 3 (04.12.2026)

Bericht: `docs/cursor-pruefung-social-stufe2a-plan-3-2026-12-02.md` – alle fünf Befunde aus Bericht 2 gelöst, F7 für
alle Daten ab 30.11.2026 eindeutig, F12 hinterlässt keinen ungültigen Post. Offen war nur die Reel-Freigabe.

**F14 – Eine Event-Liste für Post und Reel.** Eine einzige Funktion `postEvents(folien)` (TypeScript und Python
gleich) bestimmt `event_ids` eines Posts:
1. zuerst die `event_id` aller `event`-Folien in ihrer Reihenfolge;
2. danach Events, die nur auf Mehrbild-Folien stehen (z. B. `zahl.beispiele` bei R6), in Folienreihenfolge;
3. ohne Doppelte.

Regeln dazu:
- Bilder in `collage` und Punkte in `liste` sind immer eine **Teilmenge** der `event`-Folien desselben Posts (beim
  Anlegen erzwungen, im Admin über F12 gekoppelt). Die Zeitleiste (R5) hat ebenfalls eine `event`-Folie je Schritt.
- `event_ids` wird beim Anlegen, beim Auffrischen und nach jeder Admin-Bearbeitung mit `postEvents` gesetzt.
- `freigabeSperre` (Reel) vergleicht die **gespeicherten `event_ids`** von Reel und freigegebenem Karussell statt die
  `event`-Folien neu zu zählen; die SQL-Freigabe kopiert ohnehin `event_ids` und Folien des Karussells. Eine Collage
  am Donnerstag führt damit nicht mehr zu `reel_events_anders`.
- Test: R2 mit Collage → Reel-Freigabe geht; Reihenfolge der `event`-Folien geändert → Sperre greift wie heute;
  R6 → `event_ids` = Beispiele.


### 10.3 Nachträge nach der eigenen Gesamtprüfung (Claude, 04.12.2026)

Prüfung des Plans gegen Code und SQL (`social-auswahl`-Route, `pipeline/social.py`, `admin_social_bearbeiten`,
`social_vorschlag_setzen`). Gefunden: vier Lücken, mehrere Widersprüche zwischen alten Abschnitten und F1–F14 (jetzt
in den Abschnitten 2–8 bereinigt), kleinere Punkte.

**F15 – Feed-Sperre zählt Vorschläge (mittel).** Heute zählt die Sperre „ein Event höchstens einmal in 14 Tagen im
Feed“ nur Posts ab `freigegeben`. Mit 7 Tagen Vorlauf sähe das Donnerstags-Karussell die Events des
Mittwoch-Vorschlags („Unter 10 €“, beide aus Fr–So) und den Dienstags-Geheimtipp nicht – dieselben Events kämen
zweimal in einer Woche. Neu: Die Sperre zählt **alle Feed-Posts außer `verworfen`, `verfallen`, `fehler`**, auch
`vorschlag`, im Fenster [Posttag − 14 Tage, Posttag + 7 Tage], und **nicht den eigenen Post** (sonst sperrt sich ein
Vorschlag beim Auffrischen selbst). Die Route bekommt dafür die eigene Post-ID (falls vorhanden). Zusammen mit der
zeitlichen Reihenfolge (F4) sieht der Donnerstag den Mittwoch. Wird ein Vorschlag verworfen, sind seine Events beim
nächsten Lauf wieder frei. Stories bleiben ausgenommen (dürfen wiederholen).

**F16 – „Wochenende in Zahlen“ aktuell halten (mittel).** Bei 7 Tagen Vorlauf fehlen beim Anlegen noch viele Events
(die Scraper finden täglich neue). Der tägliche Lauf zählt deshalb bei **unbearbeiteten** R6-Vorschlägen neu; ändern
sich Zahl oder Balken, baut er nur die Folie neu (kein Modellaufruf), ändern sich die 3 Beispiele, auch die Caption.
Mit der Freigabe wird der Stand eingefroren (Schnappschuss). Der Admin zeigt auf R6-Karten „möglichst kurz vor dem
Posttag freigeben“.

**F17 – Einmaliger Neuaufbau nach dem Deploy (mittel).** Der Job schreibt einen unbearbeiteten Vorschlag nur neu, wenn
sich die Events ändern – die schon angelegten Vorschläge der nächsten 7 Tage blieben sonst im alten Stil (ohne Serie,
ohne Aufhänger). Neu: Option `--neu-aufbauen` bzw. Workflow-Eingabe `neu_aufbauen` (boolean, Standard `false`; der Job
läuft damit nur, wenn die Eingabe ausdrücklich `true` ist, wie beim bestehenden Probelauf `dry_run`, F39) erzeugt **alle unbearbeiteten
Vorschläge** im Vorlauf neu (wie „Neu erzeugen“ je Post). Bearbeitete und freigegebene Posts bleiben. Einmal direkt
nach dem Deploy (Schritt 6), danach nur bei Bedarf. Kosten: einmal etwa 6 Modellaufrufe.

**F18 – Titel der täglichen Story und der Wochenvorschau (mittel).** Der alte Abschnitt 2 sah für „Heute“ L1/L3/L6
vor; L1 braucht aber ein Event-Foto auf der Titelfolie und L6 ist die Zeitleiste des Stadtteil-Abends. Festgelegt:
- `story-heute`: feste Folge nach Wochentag (F39): **Mo `titel`, Di `plakat`, Mi `titel`, Do `plakat`, So `titel`**
  (`titel` klassisch in der Farbwelt der Story, `plakat` = L3 mit festem Text „Heute in Düsseldorf“ + Datum); Fr und Sa
  `papier`. Kein KI-Text (wie bisher).
- `wochenvorschau` (R10): erste Folie `titel` klassisch mit dem Beitragstitel; Rest wie heute.
- `monats-tipps` (R10): `papier`.

**F8a – Aufhänger bei R1 (gering).** Die `event`-Folie behält in `titel` immer den Event-Titel (davon hängt der
Admin-Hinweis „Titel seit Freigabe geändert“ ab). Der Aufhänger steht im neuen Feld `aufhaenger` der `event`-Folie
(nur bei `layout = vollbild`); der Event-Titel erscheint darunter klein. Bei den anderen Serien gilt F8 unverändert.

**F19 – Kleinere Festlegungen.**
- Der Job ruft für einen Termin **zuerst** die Route und entscheidet danach alles, was vom Typ abhängt (Story-Regeln,
  Kanäle, Auffrischen). Bei `mitte-woche` ist der Typ erst nach der Route bekannt.
- `wochenplan`: Typ `auto` für `mitte-woche` (Selbsttest und Job kennen den Wert).
- Fällt R4 in einer R4-Woche auf R6 zurück, kann R6 zweimal hintereinander kommen; das wird hingenommen, der Admin zeigt
  einen Hinweis.
- Freigabeaufwand: etwa 8–9 Freigaben je Woche (6 Feed + 3 Stories) statt 4; die Erinnerungsmail bündelt sie.

**F20 – Tests zu F15–F19.** Sperre: Mittwoch-Vorschlag sperrt Events für den Donnerstag im selben Lauf, verworfener
Vorschlag gibt sie frei, eigener Post sperrt sich nicht; R6: neue Zählung ohne Modellaufruf, neue Beispiele mit neuer
Caption, freigegebener Post bleibt; `--neu-aufbauen` erzeugt nur unbearbeitete Vorschläge neu; Story-Titel je Wochentag;
R1 mit `aufhaenger` und unverändertem `titel`; **Gleichheit von TypeScript und Python** für `postEvents` (F14) und den
Wochenzähler (F7) über gemeinsame Testfälle (JSON-Datei, die beide Testsuiten lesen).


### 10.4 Nachträge nach der Cursor-Planprüfung 4 (04.12.2026)

Bericht: `docs/cursor-pruefung-social-stufe2a-plan-4-2026-12-04.md` („freigabefähig: nein“; F14, F17, F18/F8a passen;
2 mittlere, 3 geringe Befunde). Alle fünf Befunde gegen den Code bestätigt.

**F21 – Feed-Sperre nur für Feed und Karussell, ohne Magazin-Slots (mittel 1).** Ergänzt F15:
- **Zählen** (sperrt Events für andere): nur Posts mit `typ` `feed` oder `karussell`, Status wie F15, Fenster wie F15,
  ohne den eigenen Post. **Reels zählen nicht** – sie tragen dieselben `event_ids` wie ihr Karussell (F14), sonst
  sähe der Donnerstag seine eigenen Events am Freitags-Reel und wiche beim Auffrischen aus. Stories zählen nicht.
- **Gesperrt werden** nur Vorschläge der Serien-Slots. `wochenvorschau` und `monats-tipps` werden **nicht** gefiltert:
  Ihre Events kommen aus dem Magazin-Beitrag, Beitrag und Karussell müssen gleich bleiben. Als Zählende sperren sie
  wie bisher Events für die anderen Slots.
- `auswahl.ts`: `kuerzlichImFeed` wird mit `typ in (feed, karussell)` und ohne eigene Post-ID geladen; `waehlen`
  überspringt die Sperre für die beiden Magazin-Slots.
- **Hingenommen (F29):** Ist ein Serien-Post (z. B. Dienstag oder Donnerstag) schon freigegeben und wird danach eine
  Wochenvorschau angelegt, die dasselbe Event enthält, steht es in dieser Woche zweimal im Feed. Der freigegebene Post
  wird nicht neu gerechnet, das Magazin-Karussell nicht gefiltert. Der Admin zeigt auf beiden Karten „Event auch in …“.

**F22 – Vergleich bei gleichen Events über alle Folienarten (mittel 2).** Heute vergleicht `folien_aenderung`
(`pipeline/social.py`) nur `event`-Folien; R6 hat keine, die Neuzählung (F16) bliebe liegen. Neu:
- `folien_aenderung` vergleicht **jedes Event aus `folienEvents` aller Folien** (Titel, Datum, Uhrzeit, Ort → `text`;
  Bild → `bild`) und zusätzlich die **Grafikfelder ohne Modelltext**: bei `zahl` `zahl`, `unter`, `balken`; bei
  `plakat` die festen `zeilen`; bei `zeitleiste` Uhrzeiten und Reihenfolge der Schritte; bei `liste` `titel` (F38); außerdem die Folge der Folienarten
  und `layout` der `event`-Folien (Titel-Layout aus der Rotation, F4/F4a, F30). Eine Änderung dort zählt wie `bild`.
- `bild` → Folien neu, Caption bleibt; dabei werden alle Modelltexte übernommen (`warum` je Event-Folie wie heute,
  dazu `aufhaenger` und der Aufhänger in `collage.titel`/`liste.unter`).
- `text` → Caption und Aufhänger neu (Modellaufruf).
- Bei R6: neue Zahl oder neue Balken bei gleichen Beispielen → `bild`; neue Beispiele (andere `event_ids`) oder
  geänderter Stand eines Beispiels → `text`. Damit setzt der Takt einen R6-Post nicht mehr wegen einer veralteten
  Uhrzeit in der Caption auf `fehler`, solange er unbearbeitet ist.

**F23 – Altsätze bereinigt (gering 3).** F1 (`event_ids` über `postEvents`), F8 (R1-Aufhänger im Feld `aufhaenger`)
und F12 (`postEvents` nach Bearbeitung) sind angeglichen; Vorrang steht einheitlich im Kopf.

**F24 – Freigabe gegen gleichzeitiges Neu-Erzeugen (gering 4).** `admin_social_freigeben` bekommt einen weiteren
Parameter `p_erwartet_geaendert` (das `geaendert_am`, das die Freigabe-Route vor dem Schnappschuss gelesen hat). Weicht
es ab, gibt die Funktion `inzwischen_neu_erzeugt` zurück; die Route löscht die Version wie bei den anderen
Ablehnungen, der Admin zeigt „Vorschlag wurde gerade neu erzeugt – bitte neu laden“. Gilt für den täglichen Lauf, für
„Neu erzeugen“ und für `--neu-aufbauen`. Kommt in das SQL von Schritt 1 als **zusätzliche** Funktion mit fünf
Parametern (eigene `GRANT`-Zeile); die alte mit vier bleibt, bis die Website sie nicht mehr aufruft (F28). Zusätzlich: Der einmalige Neuaufbau läuft direkt nach dem Deploy und **vor der ersten Freigabe** im
neuen Stand (Abschnitt 8).

**F25 – Randfälle Uhrzeit und R6 (gering 5).**
- Ein Event ohne Uhrzeit erfüllt keine Uhrzeit-Grenze („ab 17 Uhr“ bei R5, „ab 18 Uhr“ bei R3); ganztägige Events
  fallen damit heraus.
- R6 nennt so viele Beispiele, wie es gibt (0–3); `zahl.beispiele`, `event_ids` und Caption folgen dieser Zahl.
- Schutz gegen Datenausfall (z. B. Scraper-Lauf gescheitert): Ist die **Gesamtzahl** (F27) unter 20, entfällt der
  Mittwoch-Post (keine falsche Zahl öffentlich). Kein Rückfall auf R4. Für die Beispiele gilt keine Grenze.
- Feiertage, Monatswechsel, Sommerzeit, Meta-Limit und Laufzeit brauchen keine eigene Regel (Bericht 4).

**F26 – Tests zu F21–F25.** Sperre: Freitags-Reel sperrt den Donnerstag nicht; Wochenvorschau behält alle
Beitrags-Events, auch wenn ein späterer Vorschlag sie hat; Wochenvorschau sperrt weiter für den Donnerstag. Vergleich:
R6 mit neuer Zahl → Folie neu ohne Modellaufruf, Caption gleich; R6 mit geänderter Uhrzeit eines Beispiels → neue
Caption; `aufhaenger` bleibt bei `bild`. Freigabe: `geaendert_am` geändert → `inzwischen_neu_erzeugt`, Version
gelöscht. Randfälle: Event ohne Uhrzeit nicht in R3/R5; R6 mit 2 Beispielen; R6 mit 19 Events → entfällt.


### 10.5 Nachträge nach der Cursor-Planprüfung 5 (04.12.2026)

Bericht: `docs/cursor-pruefung-social-stufe2a-plan-5-2026-12-04.md` („freigabefähig: nein“; Befunde 1 und 2 aus
Bericht 4 gelöst, 3–5 teilweise; 2 mittlere, 2 geringe neue Befunde). Gegen den Code bestätigt
(`web/app/wochenende/page.tsx`, `web/lib/ableitungen.ts`, `database/social_2026-11-30.sql`).

**F27 – Zwei Mengen für „Wochenende in Zahlen“ (mittel 1).** `wochenendProgramm` liefert nur die zehn
Wochenend-Tipps (Fr 3, Sa 4, So 3); damit wäre jede Zahl ≤ 10 und die Grenze aus F25 träfe jede R6-Woche. Neu:
- **Gesamtzahl und Balken** aus derselben Menge wie der Satz auf `/wochenende` („… stehen n Events an“): `filtern(
  pool.events, { von, bis, mitLanglaeufern: true })` mit `zeitraumAuflösen("wochenende", Stichtag)`, ohne Abgesagte,
  ohne Sensibel-Menge. Stichtag ist der Posttag (Mittwoch), damit Fr–So vollständig im Zeitraum liegen. Die Zahl auf
  der Folie stimmt so mit der Seite überein, die man über „Link in Bio“ erreicht (bis auf Neuzugänge, F16).
- Die Zählung läuft über eine gemeinsame Funktion `wochenendZahlen(pool, stichtag, sensibel)` in
  `lib/ableitungen.ts`, die auch die Seite für ihren Satz nutzt (eine Quelle für beide; Signatur nach F31).
- **Beispiele** (0–3) aus `wochenendProgramm` (die Tipps der Seite), je Tag das erste, in der Reihenfolge Fr, Sa, So.
- **Grenze 20** (F25) gilt für die Gesamtzahl, nicht für die Beispiele.
- Test: Pool mit 250 Events → Zahl 250 (ohne Sensible), nicht 10; Seite und Folie zeigen dieselbe Zahl; 19 Events →
  entfällt; 25 Events, aber nur 2 Tipps → 2 Beispiele.

**F28 – Freigabe-Signatur ohne Bruch (mittel 2).** `CREATE OR REPLACE` mit einem fünften Parameter legt eine
**zweite** Funktion an; das Löschen der alten in Schritt 1 würde den laufenden Admin brechen (er ruft bis zum Deploy
in Schritt 6 die Vier-Parameter-Fassung).
- **Schritt 1:** neue Funktion `admin_social_freigeben(uuid, integer, text[], timestamptz, timestamptz)` zusätzlich,
  eigene Zeile in der Rechte-Schleife (`OWNER`, `REVOKE … PUBLIC, anon, authenticated`, `GRANT` an `authenticated`
  mit `admin_pflicht` wie die alte). Kein Standardwert für den fünften Parameter (sonst wären Aufrufe mit vier
  Argumenten mehrdeutig). Die alte Funktion bleibt unverändert.
- **Schritt 6:** Die Website ruft nur noch die neue Fassung. Nach dem Deploy führt der Auftraggeber ein kleines
  Aufräum-SQL aus (`DROP FUNCTION public.admin_social_freigeben(uuid, integer, text[], timestamptz)`), mit
  Selbsttest, dass die neue Fassung bleibt und die Rechte stimmen.
- SQL-Selbsttest in Schritt 1: beide Fassungen vorhanden, beide nur für `authenticated` mit Admin-Pflicht.

**F29 – Doppeltes Event nach Freigabe + Wochenvorschau (gering 3).** Wird hingenommen (siehe F21); der Admin zeigt
den Hinweis „Event auch in …“ auf beiden Karten.

**F30 – Layout-Wechsel bei gleichen Events (gering 4).** Ein neues Titel-Layout aus der Rotation (z. B. weil der
Vorgänger inzwischen dasselbe Layout hat) zählt in `folien_aenderung` als `bild`: Folien neu, Captions und Aufhänger
bleiben. Test: gleiche Events, Vorgänger wechselt auf L1 → Vorschlag bekommt das Ersatz-Layout ohne Modellaufruf.


### 10.6 Nachtrag nach der Cursor-Planprüfung 6 (04.12.2026)

Bericht: `docs/cursor-pruefung-social-stufe2a-plan-6-2026-12-04.md` – **„freigabefähig: ja“**; alle Befunde aus den
Berichten 4 und 5 gelöst, ein geringer neuer Befund, zwei Hinweise (F3 „die obersten“, Abschnitt 5 ohne „Event auch
in …“), beide oben bereinigt.

**F31 – Sensibel-Menge als Argument (gering 1).** `lib/ableitungen.ts` kennt `event_sensibel` nicht. Deshalb:
- `wochenendZahlen(pool, stichtag, sensibel: ReadonlySet<string>)` – die Menge wird übergeben, von der Seite
  `/wochenende` und von der Auswahl-Route, beide laden sie wie heute die übrigen Social-/Seiten-Filter.
- Die **Beispiele** überspringen Events aus derselben Menge: je Tag der erste Tipp aus `wochenendProgramm`, der nicht
  in `sensibel` steht; gibt es keinen, fehlt das Beispiel dieses Tages (0–3, F25).
- Die Seite zieht damit künftig Abgesagte und Sensible von ihrer Zahl ab (Bericht 6: heute nicht) – Seite und Folie
  zeigen danach dieselbe Zahl. Sichtbare Änderung auf `/wochenende`: die Zahl wird etwas kleiner.
- Test: sensibler erster Tipp am Samstag → Samstags-Beispiel ist der zweite Tipp; Zahl ohne Sensible auf Seite und
  Folie gleich.


### 10.7 Nachträge nach der eigenen Schlussprüfung (Claude, 04.12.2026)

Prüfung der achten Fassung gegen den Wochenablauf, den Code (`web/lib/social/auswahl.ts`, `pipeline/social.py`
`termine`/`magazin_termin`, `web/app/admin/social/liste.tsx`) und das SQL (`social_einstellungen.wochenplan`).
2 mittlere, 3 geringe Befunde; geprüft ohne Befund: Stadtteil und `ort_id` am Event vorhanden, `preisBetrag` und
`istKostenlos` vorhanden, Story-Freigabe im Admin und in der Erinnerungsmail, Papierschnitt-Motiv als Band in voller
Breite (Entwürfe 8/9, kein Hochskalieren), KI-Kennzeichnung nach S6/Konzept 4.1.

**F32 – Rotation: Definition und Posts ohne Ersatz-Layout (mittel).** Ohne R2 bekommt der Donnerstag den klassischen
Titel; nächster Feed-Post ist die Wochenvorschau am Montag, ebenfalls `titel` – das Reel zählt nicht (F4). Für
klassisch und Magazin gibt es kein Ersatz-Layout. Festgelegt:
- **„Titel-Layout“ = Folienart der ersten Folie + Farbwelt**, bei `event` zusätzlich `layout` (vollbild/standard).
- Jede Serie hat eine eigene Farbwelt in der Tabelle `WELT`, **auch `klassisch` und `magazin`** (verschieden
  voneinander und von den Serien R1–R6). Damit sind Donnerstag klassisch → Montag Wochenvorschau keine Wiederholung.
- Hat ein Post kein Ersatz-Layout (klassisch, Magazin-Slots, `papier`), behält er sein Layout; der Admin zeigt dann
  den Hinweis „gleiches Layout wie der vorige Post“ (F4a). Keine weitere Automatik.

**F33 – Kandidatenliste für R2 und R4 (mittel).** „Wochenendprogramm gefiltert auf kostenlos“ hätte wie bei F27 nur
die zehn Wochenend-Tipps gemeint; darunter sind selten 4 Gratis-Events mit Bild. Festgelegt: R2 und R4 nehmen
**dieselbe Kandidatenliste wie das klassische Donnerstags-Karussell** heute (`auswahl.ts`, Fall `wochenende`:
zuerst `wochenendProgramm`, dann `tagesRang` Fr–So, ohne Doppelte) und filtern erst danach (`istKostenlos` bzw.
`istKostenlos` oder `preisBetrag ≤ 10`). Die übrigen Regeln (Bild ≥ 800 × 800, höchstens 2 je Kategorie, Sperre,
40 Bildprüfungen) bleiben. Test: Pool mit 6 Gratis-Events mit Bild, davon keins unter den Tipps → R2 greift.

**F34 – Titel und Aufhänger bei R4 (gering).** F8 (Aufhänger in `liste.titel`) und F9 (fester Titel) widersprachen
sich. Festgelegt: `liste.titel` ist **fest** („Unter 10 €“, nur wenn alle Events kostenlos sind „Gratis am
Wochenende“); der Aufhänger von Claude steht im neuen Feld `liste.unter` als Unterzeile (höchstens 60 Zeichen, gleiche
Prüfungen wie F8, im Admin änderbar). Die Gratis-Regel aus F9 gilt auch für `liste.unter`.

**F35 – Gleiche Postzeit (gering).** Die Monats-Tipps lagen am 1.–3. um 18:00 und konnten mit Mo/Di/Mi 18:00 auf
dieselbe Minute fallen. Festgelegt: Standardzeit der Monats-Tipps **20:00** (F36). Haben zwei Feed-Posts trotzdem
dieselbe `geplant_fuer` (z. B. nach einer Änderung im Admin), gilt für Rotation und Takt die feste Reihenfolge
`SLOT_REIHE`; der Admin zeigt „zwei Posts zur selben Zeit“.

**F36 – Wochenplan ergänzen statt ersetzen (gering).** Der Abgleich „nur wenn noch Standard“ wäre bei jeder eigenen
Änderung still ausgefallen – dann gäbe es die neuen Slots nicht. Festgelegt (Abschnitt 4, Punkt 4): fehlende Einträge
anhängen, Monats-Tipps nur von 18:00 auf 20:00, alles andere unverändert; die Kontrollabfrage zeigt den Plan danach.
SQL-Selbsttest: Standard-Plan → neuer Plan; geänderter Plan (andere Uhrzeit bei `tipp-woche`) → Uhrzeit bleibt, neue
Slots da; zweimal ausgeführt → keine Doppelten.

**F37 – Tests zu F32–F36.** Rotation: Do klassisch → Mo Wochenvorschau ohne Hinweis (andere Farbwelt); zweimal
Magazin-`titel` hintereinander → Hinweis, Layout bleibt; gleiche Postzeit → Reihenfolge nach `SLOT_REIHE`. Auswahl:
R2/R4 aus der vollen Kandidatenliste (siehe F33). R4: `liste.titel` fest, `liste.unter` geprüft, „gratis“ in
`liste.unter` nur bei lauter Gratis-Events. Wochenplan wie F36.

**Vor dem Deploy (Schritt 6) zu klären, nicht vor dem Bau:** (a) `story_auto` steht in der Datenbank auf **aus**.
Bleibt das so, brauchen auch die sieben täglichen „Heute“-Stories eine Freigabe (dann etwa 15 statt 8–9 Freigaben je
Woche); einschalten kann der Auftraggeber es im Admin. (b) Die
Abnahme-Woche von Stufe 1 sollte vor dem Deploy von 2a (Schritt 6) abgeschlossen und die Test-Freigaben verworfen
sein; der Bau (Schritte 1–5) hängt nicht davon ab.


### 10.8 Nachtrag nach der Cursor-Kurzprüfung 7 (05.12.2026)

Bericht: `docs/cursor-pruefung-social-stufe2a-plan-7-2026-12-04.md` – **„freigabefähig: ja“**; F32–F36 gegen den Code
bestätigt, zwei geringe Befunde und ein Hinweis zu F36 (Ergänzen per `UPDATE … WHERE id = 1`, nicht über den
Spalten-Standard; in Abschnitt 4 übernommen).

**F38 – Preisänderung bei R4 (gering 1) und Testdaten (gering 2).**
- Bei R4 vergleicht `folien_aenderung` zusätzlich den **Preis** jedes Listenpunkts (`liste.punkte[].preis` gegen den
  aktuellen Stand) und den festen `liste.titel` (F34). Ändert sich ein Preis, ist das `text`: Titel nach F34 neu
  („Gratis am Wochenende“ nur, wenn weiter alle kostenlos sind), Caption und `liste.unter` neu (sie können Preise oder
  „gratis“ nennen). Ändert sich nur `liste.titel` ohne Preisänderung (kommt nicht vor, aber abgesichert), ist das `bild`.
- Fällt ein Event durch die neue Preisangabe über 10 €, wählt der Lauf die Liste ohnehin neu (andere `event_ids`).
- Test zu F33 mit Gratis-Events aus **mindestens drei Kategorien** (sonst greift die Grenze „höchstens 2 je Kategorie“
  und R2 fällt zu Recht zurück); dazu ein Test 0 € → 9 € bei gleichen Events → neuer Titel und neue Caption.


### 10.9 Klarstellungen des Auftraggebers bei der Freigabe (07.12.2026)

**F39 – Drei Kleinigkeiten.**
- **Story-Titel mit fester Phase:** Mo `titel`, Di `plakat`, Mi `titel`, Do `plakat`, So `titel`; Fr und Sa `papier`
  (Abschnitt 2, F18). Test: je Wochentag die erwartete Titelfolie.
- **R5 ohne leeren Stadtteil:** „Ein Abend in …“ braucht einen Namen. Events mit leerem `stadtteil` zählen bei der Wahl
  des Stadtteils nicht mit; bleibt danach kein Stadtteil mit drei Events (mit Bild, ab 17 Uhr), entfällt der Samstag.
  Test: 5 Abend-Events ohne Stadtteil + 2 in Flingern → entfällt.
- **Neuaufbau nur auf ausdrücklichen Wunsch:** Die Workflow-Eingabe `neu_aufbauen` ist ein boolean mit Standard
  `false`; der Neuaufbau läuft nur bei `true` (Muster wie `dry_run` in `.github/workflows/social.yml`), nie im
  täglichen Lauf.
- Die beiden Punkte zu `story_auto` und zur Abnahme-Woche von Stufe 1 gelten vor dem Deploy (Schritt 6), nicht vor dem
  Bau (siehe 10.7).

---

## Anhang A: Cursor-Prüf-Prompt (Umsetzung Stufe 2a)

> Prüfe die Umsetzung von **Social Stufe 2a** nach `docs/plan-social-stufe2a-2026-12-02.md` im Worktree
> `C:\Claude_DDD\DD-social` gegen den Plan, das neue SQL (`database/social_stufe2a_*.sql`), Stufe 1
> (`docs/plan-social-2026-11-25.md`) und die Entwürfe in `docs/social-stufe2-entwuerfe/`. Ändere keinen Code.
> Prüfe besonders: (1) Gelten S5/S8/S9 und die Vorab-Prüfung für **jedes** Event auf **jeder** Folie (auch Collage,
> Liste, Zeitleiste)? (2) Ranglisten und Rückfälle je Serie (R2→klassisch, R4→R6, R5 entfällt) – Randfälle mit wenigen
> Events, Mehrtages-Events, Uhrzeit fehlt, Preis als Text. (3) Rotationsregel und Serienwahl je Wochentag, auch über
> Monats- und Jahreswechsel. (4) Aufhänger: Prüfungen wie 5.3, Länge, keine Zählungen, Admin-Bearbeitung. (5) SQL:
> neue Slots, Spalte `serie`, `social_vorschlag_setzen` frischt nur unbearbeitete Vorschläge auf, Wochenplan-Update
> überschreibt keine eigenen Änderungen. (6) Rendern: Speicher (Warteschlange `mitBildPlatz`), mehrere Bilder je Folie,
> Formate. (7) Testlücken.
> Ausgabe je Befund: Schweregrad · Fundstelle · Befund · Vorschlag; am Ende „abnahmefähig für Deploy im Modus vorschau:
> ja/nein“. Speichere als `docs/cursor-pruefung-social-stufe2a-<datum>.md`.


## Anhang B: Cursor-Prüf-Prompt (Planprüfung vor dem Bau)

> Prüfe den **Bauplan** `docs/plan-social-stufe2a-2026-12-02.md` (Social Stufe 2a: Serien R1–R6, Layouts L1–L6,
> Papierschnitt-Titel, neue Sendeplätze) im Worktree `C:\Claude_DDD\DD-social` **vor dem Bau**. Es gibt noch keinen Code
> dafür; ändere nichts, liefere nur Befunde. Grundlagen: Konzept `docs/konzept-social-stufe2-2026-12-02.md`
> (Entscheidungen 10.1), Plan Stufe 1 `docs/plan-social-2026-11-25.md` (live im Modus `vorschau`), das ausgeführte SQL
> `database/social_2026-11-30.sql` und `database/social_2026-11-30_2.sql`, der bestehende Code (`web/lib/social/*`,
> `web/app/api/intern/social-auswahl`, `web/app/api/admin/social`, `web/lib/admin/social.ts`, `pipeline/social.py`)
> und die Entwürfe `docs/social-stufe2-entwuerfe/` (`entwuerfe.mjs`, `papierschnitt.mjs`).
>
> Prüfe bitte besonders:
> 1. **Passt der Plan zum bestehenden System?** Slots stehen im CHECK von `social_posts.slot` und im `wochenplan`;
>    `UNIQUE (slot, tag)`; Reel-Kopplung an `wochenende` (tag + 1); Magazin-Slots; Erinnerungsmail; `/links`;
>    Takt und Zustandsautomat. Was bricht, wenn neue Slots (`mitte-woche`, `story-abend`, `story-stadtteil`) und die
>    Spalte `serie` dazukommen? Was fehlt im SQL-Abschnitt (Funktionen, die Slots oder Felder fest kennen, z. B.
>    `social_vorschlag_setzen`, `admin_social_bearbeiten`, Selbsttests, Admin-Texte `SLOT_TEXT`)?
> 2. **Bildregeln S5/S8/S9 und Vorab-Prüfung:** Ist sichergestellt, dass jedes Event auf jeder Folie (auch Collage L2,
>    Liste L4, Zeitleiste L6) dieselbe Bild- und Vorab-Prüfung durchläuft wie heute die Event-Folien? Wie verhalten sich
>    Grafik-Folien ohne Event-Bild (L3, L5, Papierschnitt) in `vorabPruefen`, `schnappschussErstellen`,
>    `aenderungenPruefen` und im Story-Schnappschuss mit Marke „-“?
> 3. **Serien und Rückfälle:** Sind Ranglisten und Mindestmengen eindeutig und mit den vorhandenen Daten machbar
>    (`istKostenlos`, `preisBetrag`, `stadtteil`, `uhrzeit`, Mehrtages-Events, fehlende Uhrzeit, Preis als Text)? Ist
>    der Wechsel R4/R6 nach Kalenderwoche über den Jahreswechsel eindeutig? R2 → klassisch, R4 → R6, R5 entfällt: Wer
>    entscheidet das (Route oder Job), und bleibt `social_vorschlag_setzen` dabei konsistent (gleicher Slot, andere
>    Serie)?
> 4. **R6 Zahlen:** Zählung „alle Events Fr–So je Kategorie“ – aus welchem Pool, mit welchen Filtern (abgelehnt,
>    abgesagt, Sensibel-Menge, Neuss/Ratingen), und ist das konsistent mit dem, was die Website zeigt?
> 5. **Rotationsregel und Aufhänger:** Ist die Regel „nie dasselbe Titel-Layout wie die beiden letzten Feed-Posts“
>    eindeutig, auch wenn Posts verworfen, bearbeitet oder neu erzeugt werden? Reichen die Prüfungen für den
>    Aufhänger (Länge 60, Fragen erlaubt, Zählungen, Daten, Preise)? Wo wird er gespeichert, und ist er im Admin sicher
>    bearbeitbar (`aenderungenPruefen`)?
> 6. **Mehr Posts:** 5–6 Feed-Posts und 10 Stories je Woche, 7 Tage Vorlauf: Folgen für Meta-Limits (Veröffentlichungen
>    in 24 h), Takt-Budget (3 Posts je 5 Minuten, 45 s), Freigabeaufwand, Erinnerungsmail, Speicher im Bucket,
>    Claude-Kosten, Dauer der Auswahl-Route (bis zu 40 Bildprüfungen je Slot, jetzt mehr Slots je Lauf).
> 7. **Rendern:** mehrere Bilder je Folie (Collage, Liste, Zeitleiste) in Satori – Speicher, Warteschlange
>    `mitBildPlatz`, Zeit je Schnappschuss, Papierschnitt-Datei im Repo (Größe, Pfad, Rechte nach S6).
> 8. **Lücken und Widersprüche** zwischen Plan, Konzept (Abschnitte 3, 4, 4.1, 5, 10.1) und Stufe 1, fehlende Tests,
>    fehlende Entscheidungen.
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle (Plan-Abschnitt bzw. Datei:Zeile) · Befund ·
> Vorschlag. Nach Schweregrad sortiert. Am Ende: Gesamturteil (**freigabefähig: ja/nein**). Speichere das Ergebnis als
> `docs/cursor-pruefung-social-stufe2a-plan-2026-12-02.md`.


## Anhang D: Cursor-Prüf-Prompt (Nachprüfung der zweiten Fassung)

> Prüfe die **zweite Fassung** des Bauplans `docs/plan-social-stufe2a-2026-12-02.md` im Worktree
> `C:\Claude_DDD\DD-social`, insbesondere den neuen **Abschnitt 10 (F1–F11)**, gegen deinen ersten Bericht
> `docs/cursor-pruefung-social-stufe2a-plan-2026-12-02.md`, den bestehenden Code und das ausgeführte SQL. Ändere nichts.
> 1. Ist jeder Befund aus Bericht 1 vollständig gelöst? Je Befund: gelöst / teilweise / offen, mit Begründung.
> 2. Ist das Folienmodell (F1) lückenlos: Erfasst `folienEvents` jede Art, auch Kopfbild der Zeitleiste und
>    `zahl.beispiele`? Passt die Fehlerregel (Mehrbild → ganzer Post `fehler`) zum Zustandsautomaten (z. B. Story schon
>    teilweise gepostet, `teilweise`)?
> 3. F2: Kann ein Auffrischen den Typ eines Posts ändern, der schon einen Schnappschuss hat oder dessen Reel daran hängt?
> 4. F4: Ist die Rotation bei „Neu erzeugen“ einzelner Posts und bei Änderungen der Postzeit im Admin noch eindeutig?
> 5. Neue Widersprüche zwischen Abschnitt 10 und den Abschnitten 2–9 oder dem Konzept?
> Ausgabe wie zuvor (Schweregrad · Fundstelle · Befund · Vorschlag), am Ende „freigabefähig: ja/nein“. Speichere als
> `docs/cursor-pruefung-social-stufe2a-plan-2-2026-12-02.md`.


## Anhang E: Cursor-Prüf-Prompt (dritte Fassung)

> Prüfe die **dritte Fassung** von `docs/plan-social-stufe2a-2026-12-02.md` im Worktree `C:\Claude_DDD\DD-social`:
> die korrigierten F4 (Ersatz-Layouts) und F7 (Wochenzähler) sowie den neuen Abschnitt **10.1 (F1a, F1b, F4a, F12,
> F13)**, gegen deinen Bericht `docs/cursor-pruefung-social-stufe2a-plan-2-2026-12-02.md`, den Code
> (`web/lib/social/pruefen.ts`, `takt.ts`, `schnappschuss.ts`, `web/lib/admin/social.ts`, `pipeline/social.py`) und das
> SQL. Ändere nichts.
> 1. Sind die drei mittleren und zwei geringen Befunde aus Bericht 2 gelöst? Je Befund: gelöst / teilweise / offen.
> 2. F7: Ist die Formel in TypeScript und Python für alle Daten ab 30.11.2026 eindeutig und nie negativ?
> 3. F12: Gibt es eine Bearbeitung im Admin, die einen Post ohne gültige Inhaltsfolie, mit `event_ids`, die nicht zu
>    den Folien passen, oder mit einem Bild ohne `event_id` hinterlässt?
> 4. Neue Widersprüche zu den Abschnitten 2–10 oder zum Konzept?
> Ausgabe wie zuvor, am Ende „freigabefähig: ja/nein“. Speichere als
> `docs/cursor-pruefung-social-stufe2a-plan-3-2026-12-02.md`.


## Anhang F: Cursor-Prüf-Prompt (fünfte Fassung, nach eigener Gesamtprüfung)

> Prüfe die **fünfte Fassung** von `docs/plan-social-stufe2a-2026-12-02.md` im Worktree `C:\Claude_DDD\DD-social`
> **vollständig und kritisch**. Ändere nichts. Seit deinem Bericht 3 (`docs/cursor-pruefung-social-stufe2a-plan-3-2026-12-02.md`)
> hat Claude den Plan selbst gegen Code und SQL geprüft und geändert:
> - **Neu:** Abschnitt 10.2 (F14 – eine Event-Liste `postEvents` für Post und Reel) und Abschnitt 10.3 (F15 Feed-Sperre
>   zählt Vorschläge, F16 tägliche Neuzählung für „Wochenende in Zahlen“, F17 einmaliger Neuaufbau nach dem Deploy,
>   F18 Titel der täglichen Story und der Wochenvorschau, F8a Aufhänger-Feld bei R1, F19 kleinere Festlegungen,
>   F20 Tests inkl. TypeScript/Python-Gleichheit).
> - **Bereinigt:** Die Abschnitte 2–8 sind jetzt an F1–F20 angeglichen (vorher standen dort veraltete Aussagen zu
>   Rotation, Story-Titeln, R6-Zählung, Admin-Bearbeitung und Folienfeldern).
>
> Prüfe bitte:
> 1. **Ist der Plan jetzt in sich widerspruchsfrei?** Lies die Abschnitte 2–8 gegen Abschnitt 10 (F1–F20). Gibt es noch
>    Stellen, die etwas anderes sagen als die Festlegungen?
> 2. **F14:** Passt `postEvents` zu `admin_social_freigeben` (kopiert `event_ids` und Folien des Karussells ins Reel),
>    zu `freigabeSperre` (`web/lib/admin/social.ts`) und zu F12 (Liste ↔ Event-Folie)?
> 3. **F15:** Sperrt die neue Feed-Sperre nichts, was sie nicht soll (eigener Post beim Auffrischen, „Neu erzeugen“,
>    Magazin-Slots, deren Events aus dem Beitrag kommen, das Reel mit denselben Events wie das Karussell)? Reicht die
>    Übergabe der eigenen Post-ID an die Route?
> 4. **F16:** Verträgt sich die tägliche Neuzählung mit „gleiche Events → kein neuer Text“, mit dem Auffrischen über
>    `social_vorschlag_setzen` (nur unbearbeitete Vorschläge) und mit einer Freigabe, die zeitgleich zum Lauf passiert?
> 5. **F17:** Kann `--neu-aufbauen` einen Post treffen, der gerade freigegeben wird oder dessen Reel hängt? Was kostet es?
> 6. **F18/F8a:** Sind die Story-Titel und das Aufhänger-Feld mit Vorab-Prüfung („Titel seit Freigabe geändert“),
>    Schnappschuss und Admin vereinbar?
> 7. **Gesamtblick:** Was würde bei der Umsetzung trotz allem schiefgehen? Datenfehler, Randfälle (Feiertage,
>    Monatswechsel, Sommerzeit, leere Wochenenden, Events ohne Uhrzeit), Last auf dem Server, Meta-Limits, Kosten,
>    Bedienbarkeit im Admin. Fehlt eine Entscheidung des Auftraggebers?
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle · Befund · Vorschlag. Nach Schweregrad
> sortiert. Am Ende: **freigabefähig: ja/nein**. Speichere als `docs/cursor-pruefung-social-stufe2a-plan-4-2026-12-04.md`.


## Anhang G: Cursor-Prüf-Prompt (sechste Fassung)

> Prüfe die **sechste Fassung** von `docs/plan-social-stufe2a-2026-12-02.md` im Worktree `C:\Claude_DDD\DD-social`
> gegen deinen Bericht 4 (`docs/cursor-pruefung-social-stufe2a-plan-4-2026-12-04.md`), den Code und das ausgeführte SQL.
> Ändere nichts. Claude hat alle fünf Befunde übernommen:
> - **F21** (Befund 1): Sperre zählt nur `feed`/`karussell` (keine Reels, keine Stories), ohne eigenen Post;
>   `wochenvorschau` und `monats-tipps` werden nicht gefiltert, sperren aber weiter für andere Slots.
> - **F22** (Befund 2): `folien_aenderung` vergleicht alle Events aus `folienEvents` und die Grafikfelder ohne
>   Modelltext (`zahl`, `balken`, `plakat.zeilen`, Zeitleiste); `bild` übernimmt alle Modelltexte inkl. `aufhaenger`.
> - **F23** (Befund 3): F1, F8, F12 auf `postEvents` und F8a umgestellt; Vorrang einheitlich im Kopf.
> - **F24** (Befund 4): `admin_social_freigeben` mit `p_erwartet_geaendert`, Ablehnung `inzwischen_neu_erzeugt`;
>   Neuaufbau vor der ersten Freigabe.
> - **F25** (Befund 5): ohne Uhrzeit keine Uhrzeit-Grenze erfüllt; R6 mit 0–3 Beispielen; **neu von Claude:** unter
>   20 gezählten Events entfällt R6 (Schutz gegen Datenausfall).
> - **F26:** Tests dazu. Die Abschnitte 3, 5, 6 und 8 verweisen auf F21–F25.
>
> Prüfe bitte:
> 1. Ist jeder Befund aus Bericht 4 gelöst? Je Befund: gelöst / teilweise / offen, mit Begründung.
> 2. F21: Gibt es noch einen Slot, der sich selbst oder sein eigenes Reel sperrt, oder einen Weg, auf dem dasselbe Event
>    zweimal in einer Woche im Feed landet (z. B. Wochenvorschau Montag + Donnerstag, R1 Dienstag + R4 Mittwoch)?
> 3. F22: Gibt es eine Folienart oder ein Feld, bei dem eine Änderung weder `bild` noch `text` auslöst, aber
>    `vorabPruefen` den Post später ablehnt? Wird bei `bild` irgendein Modelltext verloren?
> 4. F24: Passt `p_erwartet_geaendert` zu allen Stellen, die `geaendert_am` setzen, solange der Post `vorschlag` ist
>    (Gefahr unnötiger Ablehnungen)? Ist die Signaturänderung mit der laufenden Website verträglich (Deploy-Reihenfolge
>    SQL ↔ Website)?
> 5. F25: Ist die Grenze „unter 20 Events → entfällt“ sinnvoll, oder trifft sie echte ruhige Wochenenden?
> 6. Neue Widersprüche oder Lücken im Gesamtplan?
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle · Befund · Vorschlag. Am Ende:
> **freigabefähig: ja/nein**. Speichere als `docs/cursor-pruefung-social-stufe2a-plan-5-2026-12-04.md`.


## Anhang H: Cursor-Prüf-Prompt (siebte Fassung)

> Prüfe die **siebte Fassung** von `docs/plan-social-stufe2a-2026-12-02.md` im Worktree `C:\Claude_DDD\DD-social`
> gegen deinen Bericht 5 (`docs/cursor-pruefung-social-stufe2a-plan-5-2026-12-04.md`), den Code und das ausgeführte SQL.
> Ändere nichts. Claude hat alle vier Befunde übernommen (Abschnitt 10.5):
> - **F27** (Befund 1): R6 zählt Gesamtzahl und Balken aus derselben Menge wie der Satz auf `/wochenende`
>   (`filtern` mit Langläufern im Zeitraum `wochenende`, ohne Sensible), über eine gemeinsame Funktion
>   `wochenendZahlen`; Beispiele aus `wochenendProgramm`; Grenze 20 nur für die Gesamtzahl. F3, F25 und Abschnitt 3
>   angepasst.
> - **F28** (Befund 2): neue Freigabe-Funktion mit fünf Parametern zusätzlich (ohne Standardwert, eigene Rechte); die
>   alte bleibt bis nach dem Deploy und wird dann per Aufräum-SQL entfernt (Abschnitt 8).
> - **F29** (Befund 3): doppeltes Event nach Freigabe + Wochenvorschau hingenommen, Admin-Hinweis.
> - **F30** (Befund 4): F1-Tabelle auf `aufhaenger`; Layout-Wechsel zählt in `folien_aenderung` als `bild`.
>
> Prüfe bitte:
> 1. Sind die vier Befunde aus Bericht 5 und die Reste aus Bericht 4 (3–5) gelöst? Je Befund: gelöst / teilweise / offen.
> 2. F27: Stimmt die Menge mit dem Satz auf `/wochenende` überein (auch `wochenendSatz`, Langläufer, Stichtag
>    Mittwoch statt Samstag)? Passt die Sensibel-Menge dazu? Ist die Grenze 20 jetzt sinnvoll?
> 3. F28: Kann PostgREST die beiden Fassungen eindeutig auflösen (benannte Parameter über `rpc`)? Stimmen Rechte und
>    Reihenfolge SQL → Deploy → Aufräum-SQL?
> 4. Gibt es noch Stellen in den Abschnitten 2–10, die einer späteren Festlegung widersprechen?
> 5. Ist der Plan aus deiner Sicht jetzt baufähig, oder fehlt etwas, das beim Bau sicher auffällt?
>
> Ausgabe je Befund: Schweregrad (kritisch / mittel / gering) · Fundstelle · Befund · Vorschlag. Am Ende:
> **freigabefähig: ja/nein**. Speichere als `docs/cursor-pruefung-social-stufe2a-plan-6-2026-12-04.md`.


## Anhang I: Cursor-Prüf-Prompt (Kurz-Nachprüfung der neunten Fassung)

> Prüfe in der **neunten Fassung** von `docs/plan-social-stufe2a-2026-12-02.md` im Worktree `C:\Claude_DDD\DD-social`
> nur die Änderungen seit deinem Bericht 6 (`docs/cursor-pruefung-social-stufe2a-plan-6-2026-12-04.md`). Ändere nichts.
> Claude hat in einer eigenen Schlussprüfung Abschnitt **10.7 (F32–F37)** ergänzt und die Abschnitte 2, 3, 4, 6, 7
> sowie F1, F4, F8, F9 und F22 angepasst:
> - **F32:** Titel-Layout = Folienart + Farbwelt (bei `event` zusätzlich `layout`); eigene Farbwelten für `klassisch`
>   und `magazin`; Posts ohne Ersatz-Layout behalten ihres, nur Admin-Hinweis.
> - **F33:** R2 und R4 nehmen die Kandidatenliste des klassischen Donnerstags-Karussells (`wochenendProgramm`, dann
>   `tagesRang` Fr–So) und filtern erst danach.
> - **F34:** R4 mit festem `liste.titel`, Aufhänger im neuen Feld `liste.unter`.
> - **F35:** Monats-Tipps standardmäßig 20:00; bei gleicher Postzeit gilt `SLOT_REIHE`.
> - **F36:** Wochenplan wird ergänzt statt ersetzt (fehlende Slots anhängen, Monats-Tipps nur 18:00 → 20:00).
> - **F37:** Tests dazu.
>
> Prüfe bitte:
> 1. Sind F32–F36 gegen den Code richtig (`web/lib/social/auswahl.ts`, `pipeline/social.py` `termine`,
>    `magazin_termin`, `SLOT_REIHE`, `database/social_2026-11-30.sql` Wochenplan und `admin_social_einstellungen`)?
> 2. F32: Bleibt die Rotation für jede Woche eindeutig (mit und ohne R2, R4/R6-Wechsel, Monats-Tipps dazwischen)?
> 3. F34: Passen `liste.unter`, F8, F9, F12 (Admin) und F22 (`bild` übernimmt Modelltexte) zusammen?
> 4. F36: Ist das Ergänzen im SQL eindeutig und wiederholbar (kein Doppel, eigene Änderungen bleiben)?
> 5. Neue Widersprüche durch die Änderungen?
>
> Ausgabe je Befund: Schweregrad · Fundstelle · Befund · Vorschlag. Am Ende: **freigabefähig: ja/nein**. Speichere
> als `docs/cursor-pruefung-social-stufe2a-plan-7-2026-12-04.md`.
