# Bauplan Social Stufe 2a: Serien R1–R6 und Layouts L1–L6

**Stand:** 02.12.2026 · Q1–Q5 vom Auftraggeber wie empfohlen entschieden; vor der Freigabe Cursor-Planprüfung (Anhang B)
**Grundlage:** Konzept `docs/konzept-social-stufe2-2026-12-02.md` (Entscheidungen E1–E12, Abschnitt 10.1), Plan Stufe 1
`docs/plan-social-2026-11-25.md` (live im Modus `vorschau`), Entwürfe `docs/social-stufe2-entwuerfe/`.
**Regel:** Gebaut wird erst nach Freigabe. SQL führt der Auftraggeber aus. Push nur mit OK.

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
| täglich | 08:30 | `story-heute` | Story | Heute in Düsseldorf | wechselt L1 / L3 / L6; Fr und Sa Papierschnitt |
| Mo | 18:00 | `wochenvorschau` | Karussell | Aus dem Magazin (R10, wie heute) | L1 |
| Di | 18:00 | `tipp-woche` | Feed | **R1 Geheimtipp** | L1 |
| Mi | 18:00 | `mitte-woche`* | Karussell | **R4 Unter 10 €** (gerade KW) / **R6 Wochenende in Zahlen** (ungerade KW, Feed-Einzelbild) | L4 / L5 |
| Do | 17:00 | `wochenende` | Karussell | **R2 Gratis-Wochenende**, wenn ≥ 4 Gratis-Events mit Bild, sonst klassisch | L2 |
| Fr | 12:00 | `reel-wochenende` | Reel | wie Karussell (ffmpeg wie heute) | – |
| Fr, Sa | 17:00 | `story-abend`* | Story | **R3 Last Minute** | L3 |
| Sa | 10:00 | `story-stadtteil`* | Story | **R5 Ein Abend in …** | L6 |
| 1.–3. | 18:00 | `monats-tipps` | Karussell | Aus dem Magazin (R10) | Papierschnitt |

Feed: Mo, Di, Mi, Do, Fr + Monats-Tipps = 5–6 je Woche. Stories: 7 + 2 + 1 = 10 je Woche.
Ein neuer Slot heißt nur „Sendeplatz“; die Serie steht als eigenes Feld am Post (Abschnitt 4).

## 3. Serien: Auswahl und Inhalt

Die Auswahl rechnet weiter die Website-Route `POST /api/intern/social-auswahl` (5.1 Stufe 1), mit denselben
Grundregeln (Sensibel-Menge, abgesagt, ohne Ort, 14-Tage-Sperre im Feed, höchstens 40 Bildprüfungen, höchstens 2 je
Kategorie im Karussell). Neu ist je Serie die Rangliste:

| Serie | Rangliste (Pool mit Stichtag) | Ziel / Mindest | Leer, wenn … |
|---|---|---|---|
| R1 Geheimtipp | Highlight der kommenden 7 Tage wie heute; bei gleichem Rang zuerst Events an Orten mit eigenem Text im Orte-Guide (`ort_id`) | 1 / 1 | kein Highlight mit Bild |
| R2 Gratis-Wochenende | Wochenendprogramm (Fr–So) gefiltert auf `istKostenlos` | 8 / 4 (sonst klassisches Wochenende) | < 4 Gratis-Events mit Bild → Rückfall auf klassisch |
| R3 Last Minute | heute, Beginn ≥ 18:00 (bzw. ≥ Postzeit + 1 h), Stufe ≥ 1, nach Empfehlung | 4 / 2 | < 2 |
| R4 Unter 10 € | Fr–So, `istKostenlos` oder `preisBetrag(preis) ≤ 10` (`lib/json-ld.ts`) | 3–5 / 3 | < 3 → Slot nimmt R6 |
| R5 Ein Abend in … | Stadtteil mit den meisten Abend-Events (Sa, ab 17 Uhr) und mindestens 3 Events mit Bild; Zeitleiste aus 3 Events nach Uhrzeit | 3 / 3 | kein Stadtteil mit 3 → entfällt |
| R6 Wochenende in Zahlen | Zählung Fr–So je Kategorie (alle Events, nicht nur mit Bild) | Grafik | nie leer |

R6 ist eine reine Grafik: keine Event-Fotos, die Zahlen kommen aus der Datenbank (nicht vom Modell). Die Caption
nennt 3 Beispiele mit Link (FB) bzw. „Link in Bio“.

## 4. Datenmodell (SQL, führt der Auftraggeber aus)

`database/social_stufe2a_2026-12-xx.sql`:
1. CHECK von `social_posts.slot` um `mitte-woche`, `story-abend`, `story-stadtteil` erweitern.
2. Neue Spalte `serie TEXT` mit CHECK (`klassisch`, `geheimtipp`, `gratis`, `lastminute`, `unter10`, `stadtteil`,
   `zahlen`, `magazin`), Standard `klassisch`. Dazu `farbwelt` nicht als Spalte – sie folgt aus der Serie.
3. `social_vorschlag_setzen` übernimmt `serie` (Einfügen und Auffrischen).
4. `social_einstellungen.wochenplan` auf den Sendeplan aus Abschnitt 2 setzen (UPDATE, nur wenn der Plan noch der
   Standard von Stufe 1 ist – eigene Änderungen bleiben).
5. Kontrollabfrage am Ende.

Folien bleiben JSON; neue Felder je Folie: `layout` (L1–L6, `papier`, `standard`), bei L2 `bilder[]`, bei L4
`punkte[]`, bei L5 `zahl` und `balken[]`, bei L6 `schritte[]`.

## 5. Website

- **`lib/social/folien.tsx`:** neue Bausteine L1–L6 und Papierschnitt-Titel nach den Entwürfen
  (`docs/social-stufe2-entwuerfe/entwuerfe.mjs`, `papierschnitt.mjs`), Farbwelten je Serie (Tabelle `WELT`), Formate
  4:5 und 9:16. Papierschnitt-Motiv als Datei `web/public/social/papierschnitt-duesseldorf.jpg` (eigenes Bild, S6).
  Die Kursive `DMSerifDisplay-Italic.ttf` liegt schon in `lib/social/schriften/`.
- **`lib/social/auswahl.ts` + Route:** Ranglisten aus Abschnitt 3, neue Slots, Feld `serie` in der Antwort, für R6
  die Zählung.
- **`lib/social/schnappschuss.ts`:** L2/L4/L6 laden mehrere Bilder (alle über `bildHolenGeprueft`, S5), L3/L5/Papier
  ohne Event-Bild.
- **`lib/social/pruefen.ts` (Vorab-Prüfung):** gilt für alle Event-Bezüge, auch in L2/L4/L6 (jedes genannte Event wird
  geprüft); R6-Zahlen werden nicht neu geprüft.
- **Admin:** Serie und Layout auf der Karte; der **Aufhänger** ist im Admin änderbar (wie die Captions); Liste,
  Collage und Zeitleiste lassen sich wie heute nur kürzen/umsortieren. `aenderungenPruefen` bekommt dafür eine
  Freigabe-Liste der Felder je Layout.
- **Cockpit:** unverändert.

## 6. Job (`pipeline/social.py`)

- **Serienwahl je Slot** (Abschnitt 2/3): Do R2 oder klassisch, Mi R4/R6 nach Kalenderwoche mit Rückfall, Story-Titel
  im Wechsel L1 → L3 → L6 (Fr/Sa Papierschnitt).
- **Rotationsregel:** Haben die beiden letzten Feed-Posts (nach `geplant_fuer`) dasselbe Titel-Layout wie der neue, nimmt
  der Job das Ersatz-Layout der Serie (z. B. R1: L1 → L3).
- **Aufhänger:** zusätzliches Feld `aufhaenger` in der strukturierten Ausgabe (höchstens 60 Zeichen, Frage oder
  Versprechen, keine Zählungen, keine Superlative ohne Grundlage); dieselben Prüfungen wie die Captions (Daten,
  Uhrzeiten, Preise, Clickbait, Zählungen). Stories bekommen weiterhin keinen KI-Text: ihre Titel sind feste Vorlagen
  („Heute in Düsseldorf“, „Heute Abend noch was vor?“, „Ein Abend in Pempelfort“).
- **Captions je Serie:** eigene Vorlage pro Serie (Ton, Länge), gleiche Regeln (Links und Hashtags setzt der Code).
- **R6:** Zahlen aus der Auswahl-Route, kein Modelltext auf der Folie; Caption mit Claude (3 Beispiele).
- Vorlauf 7 Tage (live), Prüfungen 5.3, „gleiche Events → kein neuer Text“, Folien neu bei geändertem Bild – wie heute.

## 7. Tests

- Website: jede Serie liefert die erwartete Auswahl aus einem Test-Pool (Gratis-Filter, ≤ 10 €, ab 18 Uhr, Stadtteil
  mit ≥ 3 Abend-Events, Zählung); Rückfälle (R2 → klassisch, R4 → R6, R5 entfällt); jedes Layout rendert in 4:5 und
  9:16 ohne Fehler und mit 1080 × 1350 bzw. 1080 × 1920; Schnappschuss mit mehreren Bildern alles-oder-nichts;
  Vorab-Prüfung für Events in L2/L4/L6; Admin-Freigabeliste je Layout.
- Job: Serienwahl je Wochentag, Rotationsregel, Aufhänger-Prüfung (Länge, Zählung, Datum), Wochenplan mit neuen Slots,
  Magazin-Slots unverändert.
- SQL: Selbsttest (neue Slots, `serie`, Auffrischen behält bearbeitete Posts), PGlite-Probe wie Schritt 3.

## 8. Schritte

| Schritt | Wer | Inhalt | Ergebnis |
|---|---|---|---|
| 1 | Claude, Auftraggeber führt aus | SQL (Abschnitt 4) | Kontrollabfrage ok |
| 2 | Claude | Layouts L1–L6 + Papierschnitt in `folien.tsx`, Vorschau im Admin | Entwürfe als echte Folien |
| 3 | Claude | Auswahl-Route mit Serien, Schnappschuss, Vorab-Prüfung, Admin | Tests grün |
| 4 | Claude | Job: Serienwahl, Rotation, Aufhänger, Captions je Serie | Tests grün, Dry-Run gegen Live-Daten |
| 5 | Cursor, dann Claude | Prüfung der Umsetzung (Prompt Anhang A) | abnahmefähig |
| 6 | Auftraggeber + Claude | Deploy mit OK im Modus `vorschau`, 1 Woche Abnahme im Admin | Serien stimmen |

## 9. Fragen (entschieden 02.12.2026: alle wie vorgeschlagen)

| Nr. | Frage | Entscheidung |
|---|---|---|
| Q1 | Sendeplan aus Abschnitt 2 so? (Mi im Wechsel R4/R6, Last Minute Fr+Sa 17:00, Stadtteil Sa 10:00) | ja |
| Q2 | R1 Geheimtipp in 2a nur aus Events (Orte-basierte Geheimtipps kommen mit den Ort-Reels in 2d)? | ja |
| Q3 | Darf die KI den Aufhänger als Frage formulieren („Weihnachtsmarkt zwischen alten Industriehallen?“)? | ja |
| Q4 | Papierschnitt in 2a: Monats-Tipps-Titel und Story Fr/Sa – reicht das für den Start (E12 testen)? | ja |
| Q5 | Zweite Display-Schrift für Plakate (L3)? Inter Bold reicht laut Entwurf. | Inter Bold |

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
