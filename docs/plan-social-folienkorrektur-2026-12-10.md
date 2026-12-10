# Plan Social: Folien einzeln korrigieren (Stufe A: Bildausschnitt und Bildtausch · Stufe B: KI-Befehlsfeld)

**Stand:** 10.12.2026, zweite Fassung · **FREIGEGEBEN vom Auftraggeber am 10.12.2026** · Q1–Q6 wie vorgeschlagen, Q7: Monatsdeckel **15 $** (Abschnitt 8)
**Grundlage:** Wunsch des Auftraggebers vom 10.12.2026 während der Abnahme-Woche von Stufe 2a; Plan Stufe 1
`docs/plan-social-2026-11-25.md`, Plan Stufe 2a `docs/plan-social-stufe2a-2026-12-02.md` (F4, F8, F10, F12, F14, F20).
**Regel:** Gebaut wird erst nach Freigabe, Schritt für Schritt. SQL führt der Auftraggeber aus. Push nur mit OK.
Vor dem Livegang prüft Cursor (Prompt in Anhang A).

---

## 0. Kurzfassung

Heute kann der Auftraggeber im Admin an einem Vorschlag nur Texte ändern, Event-Folien entfernen oder umsortieren – oder
mit „Neu erzeugen“ alles verwerfen. Gefällt **eine** Folie nicht (Beispiel 10.12.: Reel 11.12., Collage-Titel schneidet
das Foto von „AI Friday“ ab), bleibt nur Neu erzeugen. Der Plan bringt zwei Stufen:

- **Stufe A – Knöpfe, ohne KI, ohne neuen Dienst:** je Bild ein **Bildausschnitt** (automatisch, oben, Mitte, unten,
  links, rechts, ganz zeigen) und in der Collage **Bild tauschen** gegen ein anderes Event desselben Posts. Mit
  Live-Vorschau der geänderten Folie, gespeichert wird wie heute über „Speichern“. Kosten: keine.
- **Stufe B – Befehlsfeld mit KI:** ein Textfeld je Post („erstes Collagebild gegen Gospel Night tauschen und ganz
  zeigen“). Claude übersetzt den Satz in **genau die Bearbeitungen aus Stufe A** (plus die heutigen Textfelder) und
  zeigt das Ergebnis als ungespeicherte Änderung. Gespeichert und freigegeben wird weiter nur von Hand.
  Kosten: etwa 0,01–0,03 $ je Befehl (Q4), Monatsdeckel 15 $ (Q7).

Stufe B baut auf A auf: Die KI kann nichts, was die Knöpfe nicht auch können.

## 1. Ausgangslage

- **Ursache des Befunds:** `bildZuschneiden` (`web/lib/social/folien.tsx`) schneidet jedes Foto mit sharp
  `fit: "cover", position: "attention"` auf die Kachelgröße. Die Collage im Story-Format (Reel) hat Kacheln von
  640 × 1140 bzw. 410 × 565 px – ein Querformat-Foto verliert dort über die Hälfte seiner Breite, „attention“ wählt
  die auffälligste Fläche, nicht die Schrift.
- **Bearbeiten heute:** `aenderungenPruefen` (`web/lib/admin/social.ts`) lässt nur Entfernen/Umsortieren von
  Event-Folien und einige Textfelder zu (F8, F12, F34); neue Bilder sind ausgeschlossen, weil die Bildregeln (S5, S8,
  ≥ 800 × 800, Sperrliste) nur die Auswahl-Route prüft.
- **Vorschau heute:** Die Vorschau zeigt nach einer ungespeicherten Änderung die **gespeicherte** Folie
  (`/api/admin/social/[id]/folie/[n]` liest `social_posts.folien`). Für Ausschnitte braucht es eine Vorschau der
  ungespeicherten Folie.
- **Schnappschuss und Takt:** rendern aus den gespeicherten Folien über `bildBedarf` → `bildZuschneiden`. Was in den
  Folien steht, landet also ohne weitere Änderung im Post.
- **Job (`pipeline/social.py`):** schreibt bearbeitete Posts nicht neu (`bearbeitet_am` gesetzt, Z. 969/1141). Eine
  Korrektur bleibt also erhalten.

## 2. Stufe A: Bildausschnitt und Bildtausch

### 2.1 Bildausschnitt je Bild (E1)

- Neues optionales Feld `ausschnitt` im Bild-Objekt einer Folienposition (`FolienBild`, `web/lib/social/bildpruefung.ts`):
  `"auto" | "oben" | "mitte" | "unten" | "links" | "rechts" | "ganz"`; fehlt = `auto` (heutiges Verhalten).
- Gilt **je Position**, nicht je Event: dasselbe Foto kann auf der Event-Folie `auto` und in der Collage `ganz` sein
  (andere Kachelgröße).
- Wirkt bei: Event-Folie (L1 Vollbild und Standard), Collage-Kacheln, Kopfbild der Zeitleiste. Nicht bei den runden
  Vorschaubildern der Liste (L4, 116–190 px; Q3).
- Umsetzung in `bildZuschneiden(bytes, b, h, ausschnitt)`:
  - `auto` → `position: "attention"` (wie heute); `oben/unten/links/rechts/mitte` → sharp-Position
    `top/bottom/left/right/centre`.
  - `ganz` → Foto mit `fit: "contain"` vollständig in die Kachel, dahinter dasselbe Foto als Füllung
    (`cover`, stark weichgezeichnet und abgedunkelt). Keine Fremdfarbe, kein Rand.
- `bildBedarf` gibt `ausschnitt` mit; Schnappschuss, Admin-Vorschau und Muster-Route reichen es durch.
- **Admin:** unter jeder Folie mit Foto eine kleine Auswahl „Ausschnitt“ (bei der Collage je Kachel). Die Vorschau
  zeigt sofort die geänderte Folie (2.3).

### 2.2 Collage-Bild tauschen (E2)

- Bei der Collage (L2) je Kachel eine Auswahl „Bild: <Event>“ mit allen **Event-Folien desselben Posts**, die noch
  nicht in der Collage stehen.
- Das Bild kommt aus der Event-Folie (dort schon durch die Auswahl geprüft); `aenderungenPruefen` akzeptiert in
  `collage.bilder` nur Events, die als Event-Folie im Post stehen, ohne Doppelte, gleiche Anzahl wie vorher (2 oder 3).
  Die Stand-Felder (Datum, Uhrzeit, Ort) werden aus der Event-Folie übernommen, nicht aus der Anfrage.
- `event_ids` bleiben `postEvents(folien)` (F14); da die Collage nur Events der Event-Folien zeigt, ändern sie sich
  durch einen Tausch nicht. Die Reel-Sperre (`reel_events_anders`) ist nicht betroffen.
- Zeitleiste (L6): kein Bildtausch – die Schritte tragen keine eigenen Bilder (nur Ausschnitt, Q3).

### 2.3 Vorschau der ungespeicherten Folie (E3)

- Neue Admin-Route `POST /api/admin/social/[id]/folie/[n]` (gleiche Datei wie GET) mit `{ folie, format? }`.
- Sie prüft die Folie gegen den gespeicherten Post wie beim Speichern (dieselbe Whitelist; jedes `bild.original` muss
  im gespeicherten Post vorkommen) und rendert sie wie GET. Nichts wird gespeichert oder hochgeladen.
- Der Admin ruft sie nur für geänderte Folien auf (Bild als Blob-URL), mit kurzer Verzögerung nach der letzten
  Änderung; sonst wie heute GET bzw. Schnappschuss.
- Die Galerie (seit 10.12.) zeigt dieselben Vorschaubilder.

### 2.4 Speichern

- Unverändert über „Speichern“ (`aktion: bearbeiten`, `admin_social_bearbeiten`). Bei freigegebenen Posts setzt
  Speichern die Freigabe zurück (wie heute); beim nächsten Freigeben entsteht ein neuer Schnappschuss.
- `aenderungenPruefen` übernimmt `ausschnitt` aus der Anfrage nur als einen der sieben Werte, alles andere am Bild
  bleibt aus dem gespeicherten Stand (kein neues `original`, keine anderen Maße).
- Kein SQL nötig: `folien` ist JSON, die Funktionen prüfen den Inhalt nicht.

## 3. Stufe B: KI-Befehlsfeld

### 3.1 Ablauf (E4)

1. Im Post ein einzeiliges Feld „Ändern per Befehl“ mit Knopf „Vorschlagen“ (nur bei bearbeitbaren Posts).
2. Route `POST /api/admin/social/[id]/befehl` mit `{ befehl, folien }` (der aktuelle, evtl. ungespeicherte Stand).
3. Die Route baut eine knappe Beschreibung des Posts: je Folie Nummer, Art, Event-Titel, aktueller Ausschnitt,
   Textfelder; dazu die Events des Posts, die für einen Collage-Tausch infrage kommen. **Keine Bilder** werden an das
   Modell geschickt (Q5).
4. Claude antwortet mit **strukturierter Ausgabe** (`output_config.format`, festes JSON-Schema):
   `{ operationen: Operation[], erklaerung: string, rueckfrage: string | null }`.
5. Die Route wendet die Operationen mit **denselben reinen Funktionen wie Stufe A** auf eine Kopie an und lässt das
   Ergebnis durch `aenderungenPruefen`. Unbekannte oder ungültige Operationen werden verworfen und in der Antwort
   genannt.
6. Der Admin übernimmt das Ergebnis als **ungespeicherte Änderung** (Vorschau nach 2.3) und zeigt die Erklärung.
   Speichern, Verwerfen, Freigeben bleiben Knöpfe des Auftraggebers. Die KI speichert nie und gibt nie frei.

### 3.2 Erlaubte Operationen (Whitelist)

| Operation | Felder | entspricht |
|---|---|---|
| `ausschnitt` | folie, kachel (Collage), wert | 2.1 |
| `collage_tauschen` | kachel, event_id | 2.2 |
| `folie_entfernen` | folie | heute „entfernen“ (nicht Folie 1, F4) |
| `folie_verschieben` | folie, nach | heute ← / → |
| `text` | folie, feld (`aufhaenger`, `warum`, Collage-`titel`, `unter`), wert | heutige Textfelder mit denselben Grenzen (60 bzw. 120 Zeichen, keine Links, „gratis“ nur nach F9) |

Nicht erlaubt: neue Events oder Bilder, Captions (Q6), Postzeit, Kanäle, Status. Folien werden immer über ihre Nummer
im aktuellen Stand angesprochen.

### 3.3 Modell, Kosten, Deckel

- Modell nach Q4; die Captions nutzen bereits Claude Sonnet 5.5 (`pipeline/social.py`, `MODELL`).
- Grobe Kosten je Befehl (etwa 4.000 Token Eingabe, 500 Ausgabe): Claude Sonnet 5.5 ($2 / $10 je 1 Mio.) ≈ 0,013 $;
  Claude Haiku 5.5 ($0,10 / $0,50) ≈ 0,001 $. Mit Denken je nach Aufwand etwas mehr; gemessen wird je Aufruf.
- **Protokoll und Deckel:** neue Tabelle `social_befehle` (Zeitpunkt, Post, Befehl, Operationen, Modell, Token,
  Kosten, Admin). Vor jedem Aufruf Summe des laufenden Monats; ab **15 $/Monat** (Q7) lehnt die Route ab. SQL-Datei
  `database/social_befehle_2026-12-xx.sql` (führt der Auftraggeber aus, mit Kontrollblock).
- **Schalter:** `SOCIAL_BEFEHL_AKTIV` (Umgebungsvariable der Website, Standard aus). Ohne Schalter, ohne Schlüssel
  oder über dem Deckel ist das Feld ausgegraut mit Hinweis.

### 3.4 Schlüssel und Paket

- Die Website hat bisher **keinen** Anthropic-Schlüssel. `deploy.yml` schreibt künftig `ANTHROPIC_API_KEY` aus dem
  vorhandenen GitHub-Secret in `web/.env.local` (wie `GOOGLE_PLACES_API_KEY`), nur wenn gesetzt.
- Aufruf über das offizielle Paket `@anthropic-ai/sdk` (Q2 – neues Paket, daher Rückfrage nach den Projektregeln).
- Ein Aufruf je Befehl, Zeitlimit 30 s, keine Wiederholungsschleife außer der des Pakets; Fehler als deutsche
  Meldung im Admin.

### 3.5 Sicherheit

- Event-Titel und -Texte stammen aus fremden Quellen. Das Modell sieht sie nur als Daten; sein Ergebnis kann ohnehin
  nur Whitelist-Operationen auf diesem einen Post auslösen, und nichts wird ohne Klick des Auftraggebers gespeichert.
- Nur Admins (wie alle `/api/admin/*`), höchstens 10 Befehle je Minute und Admin, Befehl höchstens 300 Zeichen.

## 4. Was bleibt

- Bildregeln (S5, S8, S9), Auswahl-Route, Zustandsautomat, Takt, Schnappschuss-Ablauf, Freigabe-Signatur (F24),
  Vorab-Prüfung, Job: unverändert. Der Job fasst bearbeitete Posts nicht an.
- Reel und Karussell bleiben getrennte Posts: eine Korrektur am Karussell wirkt nicht auf das Reel (Q1).
- Gemeinsame Regeln mit `pipeline/social.py` (F20): `ausschnitt` ist ein reines Darstellungsfeld; der Vergleich
  „Bild geändert“ im Job und in der Vorab-Prüfung schaut weiter nur auf `bild.original`.

## 5. Datenmodell

- Stufe A: kein SQL.
- Stufe B: Tabelle `social_befehle` (nur `service_role`, RLS an), Index auf `zeitpunkt`; Kontrollblock „ok“.

## 6. Tests

- **A:** `bildZuschneiden` je Ausschnitt (Maße stimmen, `ganz` zeigt das ganze Bild: Seitenverhältnis des Inhalts);
  `bildBedarf` reicht `ausschnitt` durch; `aenderungenPruefen`: gültige Werte übernommen, ungültige abgelehnt,
  `original`/Maße aus der Anfrage ignoriert; Collage-Tausch nur gegen Event-Folien des Posts, keine Doppelten, gleiche
  Anzahl, Stand-Felder aus der Event-Folie; `event_ids` unverändert; POST-Vorschau lehnt fremde Bilder ab.
- **B:** Operationen einzeln und gemischt (reine Funktion); ungültige Operationen werden verworfen und gemeldet;
  Deckel greift; Schalter aus → 403; Antwort mit `rueckfrage` ändert nichts. Der Modellaufruf wird im Test ersetzt.
- Bestehende Tests (970 Web, 1.085 Python) bleiben grün.

## 7. Schritte

| Schritt | Wer | Inhalt | Ergebnis |
|---|---|---|---|
| 1 | Claude | A: `ausschnitt` in Typen, `bildZuschneiden`, `bildBedarf`, `aenderungenPruefen`; Tests | Tests grün |
| 2 | Claude | A: POST-Vorschau, Admin-Auswahl Ausschnitt und Collage-Tausch | lokal geprüft (Vorschau mit Muster-Folien) |
| 3 | Cursor, dann Claude | Prüfung A (Anhang A) | abnahmefähig |
| 4 | Auftraggeber + Claude | Deploy A mit OK; am echten Fall (Collage „AI Friday“) ausprobieren | Korrektur ohne Neu erzeugen möglich |
| 5 | Claude, Auftraggeber führt aus | B: SQL `social_befehle` | Kontrollabfrage ok |
| 6 | Claude | B: Route, Prompt, Schema, Deckel, Admin-Feld, `deploy.yml`; Tests | Tests grün |
| 7 | Cursor, dann Claude | Prüfung B (Anhang A) | abnahmefähig |
| 8 | Auftraggeber + Claude | Deploy B mit OK, Schalter an; 10 Probebefehle, Kosten ansehen | Befehle treffen, Kosten wie erwartet |

Stufe A kann unabhängig von B live gehen. Die laufende Abnahme-Woche von Stufe 2a wird durch A nicht gestört (nur
Admin und Darstellung, kein Einfluss auf Auswahl und Takt).

## 8. Fragen an den Auftraggeber (entschieden 10.12.2026: Q1–Q6 wie vorgeschlagen, Q7 mit 15 $)

- **Q1 – Reel:** Korrekturen am Karussell auch ins Reel übernehmen? Vorschlag: **nein**, getrennt wie heute (das Reel
  hat Story-Format und andere Kachelgrößen); ein Knopf „auch im Reel“ kann später kommen.
- **Q2 – Paket:** `@anthropic-ai/sdk` in `web/` aufnehmen (gepinnt)? Vorschlag: **ja** (offizielles Paket, sonst
  eigener HTTP-Aufruf mit mehr eigener Fehlerbehandlung).
- **Q3 – Umfang Ausschnitt:** Event-Folie, Collage, Zeitleisten-Kopf ja; Liste (runde Bildchen) nein. Vorschlag: so.
- **Q4 – Modell:** Claude Sonnet 5.5 (wie die Captions, ≈ 0,013 $/Befehl) oder Claude Haiku 5.5 (≈ 0,001 $/Befehl,
  für das Übersetzen in Operationen voraussichtlich ausreichend)? Vorschlag: **Sonnet 5.5**, die Kosten sind bei
  wenigen Befehlen je Woche vernachlässigbar, und Missverständnisse kosten mehr Zeit.
- **Q5 – Bilder ans Modell:** Das Modell sieht die Folien nicht, nur ihre Beschreibung. Bilder mitzuschicken (z. B.
  „welche Kachel ist abgeschnitten?“) wäre teurer (≈ 0,05–0,10 $/Befehl) und schickt Veranstalterfotos an einen
  weiteren Dienst. Vorschlag: **nein**.
- **Q6 – Captions per Befehl:** „Instagram-Text kürzer“ wäre neuer KI-Text; die Prüfungen der Captions (Daten,
  Uhrzeiten, Preise, Clickbait, `pipeline/social.py`) gibt es nur im Job. Vorschlag: **nicht in B**; dafür bleibt
  „Neu erzeugen“ bzw. Bearbeiten von Hand.
- **Q7 – Monatsdeckel:** 5 $ für Befehle (eigener Posten, unabhängig von Magazin und Captions). Vorschlag: so.
  **Entschieden: 15 $/Monat.**

## 9. Risiken

- `ganz` zeigt kleine Bilder mit großer Weichzeichner-Fläche – das kann unruhig wirken. Abhilfe: Vorschau vor dem
  Speichern; bei Bedarf Abdunklung anpassen.
- Die POST-Vorschau rendert auf dem Server (sharp + Satori, ~0,5–1 s je Folie). Nur geänderte Folien, mit Verzögerung,
  und wie die GET-Vorschau über `mitBildPlatz` begrenzt.
- KI versteht einen Befehl falsch → Ergebnis ist nur eine ungespeicherte Änderung mit Erklärung; Verwerfen kostet
  einen Klick.

## Historie

- 10.12.2026 – erste Fassung (Wunsch des Auftraggebers aus der Abnahme-Woche: Filter und Galerie sind gebaut,
  Commit 5d243a3; Einzelkorrektur als „A und B planen“ beauftragt).
- 10.12.2026 – zweite Fassung: vom Auftraggeber freigegeben, Q1–Q6 wie vorgeschlagen, Monatsdeckel 15 $ statt 5 $.
- 10.12.2026 – **Schritte 1 und 2 gebaut** (Commit fbe0e2e): `lib/social/ausschnitt.ts`, `bildZuschneiden(…, ausschnitt)`
  („ganz“: Foto mit `fit: inside` über einer verkleinerten, weichgezeichneten und abgedunkelten Kopie), `bildBedarf`
  reicht den Ausschnitt durch (Schnappschuss, Admin-Vorschau, Muster), `aenderungenPruefen` mit Ausschnitt und
  Collage-Tausch, gemeinsame Bearbeitungen in `lib/admin/social-operationen.ts` (Knöpfe und Befehlsfeld),
  POST-Vorschau in `app/api/admin/social/[id]/folie/[n]/route.ts`, Auswahlfelder im Admin. Lokal geprüft: Muster-Collage
  im Story-Format mit auto/ganz/links gerendert; die Admin-Seite selbst nicht (braucht Anmeldung).
- 10.12.2026 – **Schritte 5 (SQL-Datei) und 6 gebaut:** `database/social_befehle_2026-12-10.sql` (führt der
  Auftraggeber aus), `lib/admin/social-befehl.ts` (Schema, Beschreibung, Antwort lesen, Kosten, Rate-Grenze im Speicher
  des Website-Prozesses), `lib/social/befehl-ki.ts` (`@anthropic-ai/sdk` 1.19.0 gepinnt, Claude Sonnet 5.5, Aufwand
  `low`, strukturierte Ausgabe, Ausweich `fallbacks: "default"` wie `pipeline/social.py`, 30 s Zeitlimit),
  Route `app/api/admin/social/[id]/befehl/route.ts`, Feld „Ändern per Befehl“ im Admin, `deploy.yml` schreibt
  `ANTHROPIC_API_KEY` (Secret) und `SOCIAL_BEFEHL_AKTIV` (GitHub-Variable) nach `web/.env.local`. Tests mit ersetztem
  Modellaufruf. **Vor dem Einschalten:** SQL ausführen, GitHub-Variable `SOCIAL_BEFEHL_AKTIV = 1` setzen, Deploy.
  Nächster Schritt: Cursor-Prüfung (Anhang A) für A und B.
- 10.12.2026 – **Cursor-Prüfung** (`docs/cursor-pruefung-social-folienkorrektur-2026-12-10.md`): abnahmefähig für
  Deploy: ja; keine schweren Befunde. Eingearbeitet:
  1 (mittel) Collage-Tausch verlangt jetzt die gleiche Kachelzahl wie gespeichert (`f.bilder.length !==`), Wegfall
  einer Kachel nur noch über eine entfernte Event-Folie (F12).
  2 (mittel) Monatsdeckel atomar: SQL-Funktion `social_befehl_beginnen` (in derselben SQL-Datei) prüft unter
  `pg_advisory_xact_lock` die Monatssumme und legt die Protokollzeile mit dem Höchstbetrag als Vorbehalt an
  (Eingabe ~2 Zeichen je Token, Ausgabe volle 4000 Token, rund 0,05 $); nach der Antwort trägt die Route die echten
  Kosten ein, bei einem Modellfehler bleibt der Vorbehalt stehen (lieber zu hoch gezählt).
  3 (gering) Blob-URLs der Vorschau werden freigegeben, sobald sie zu keiner aktuellen Folie gehören, und beim Schließen.
  5 (gering) F9 auch am geänderten Collage-Titel („gratis“ nur, wenn alle Events der Collage kostenlos sind); Titel des
  Jobs bleiben unberührt.
  6 (gering) eigener Test für die POST-Vorschau-Route (`web/tests/social-folie-vorschau.test.ts`).
  Bewusst belassen: 4 (Rate-Grenze im Speicher des Prozesses) – die Website läuft als ein `next start`-Prozess, Deckel,
  Admin-Anmeldung und Whitelist greifen ohnehin.
- 10.12.2026 – **live:** SQL vom Auftraggeber ausgeführt (alle Zeilen „ok“), `SOCIAL_BEFEHL_AKTIV = 1`, Push 6afd5fb auf
  den Hauptbranch, Deploy-Lauf 48527222782 erfolgreich (Schlüssel und Schalter auf dem Server).

---

## Anhang A: Cursor-Prüf-Prompt (Umsetzung, je Stufe)

> Du prüfst die Umsetzung von `docs/plan-social-folienkorrektur-2026-12-10.md`, Stufe <A|B>, im Repo
> YannickFetsch89/dda (Branch `claude/fork-social-c49f76`). Lies den Plan, dann `web/lib/social/folien.tsx`,
> `web/lib/admin/social.ts`, `web/app/admin/social/liste.tsx`, `web/app/api/admin/social/**` und die neuen Tests
> <bei B zusätzlich: die neue Befehls-Route, `database/social_befehle_*.sql`, `.github/workflows/deploy.yml`>.
> Prüfe kritisch:
> 1. Kann über das Bearbeiten, die POST-Vorschau oder (B) den Befehl ein Bild in einen Post gelangen, das die
>    Auswahl-Route nicht geprüft hat (fremdes `original`, andere Maße, gesperrter Host)?
> 2. Bleiben `event_ids` (F14), die Titelfolie (F4), die Mindestzahlen (F12) und die Gratis-Regel (F9) gewahrt?
> 3. Stimmen Schnappschuss, Admin-Vorschau und Muster-Route im Ausschnitt überein (gleiches Bild wie später gepostet)?
> 4. (B) Kann das Modell etwas speichern, freigeben oder außerhalb der Whitelist ändern? Greifen Deckel, Schalter,
>    Rate-Grenze? Wird der Schlüssel nur serverseitig genutzt und nie ausgegeben?
> 5. Fehlerbehandlung bei jeder externen Anfrage, deutsche Meldungen, Tests ausreichend?
> Ergebnis als `docs/cursor-pruefung-social-folienkorrektur-<A|B>-<datum>.md` mit Befunden (schwer/mittel/gering) und
> der Zeile „abnahmefähig: ja/nein“.
