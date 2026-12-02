# Plan: Eigene Aufmacherbilder für Magazin-Beiträge

Entwurf 02.12.2026 · Auftrag: Jeder Beitrag bekommt ein eigenes, passendes Aufmacherbild statt des Rubrik-Symbolbilds –
automatisch für kommende Beiträge, mit Bildvorschau im Admin. Ein vorhandenes passendes eigenes Foto geht vor
(Beispiel: Weihnachtsmarkt-Beitrag). Stil: Collage oder Bildfläche mit Text und grafischen Elementen (Vorbild:
[Rennbahn-Weihnacht](https://diesdas.events/event/food/rennbahn-weihnacht-wetthalle-neuss-2026-12-05)), alternativ Zeichnungen.

Noch nichts gebaut. Entscheidungen offen: E1–E6 (Abschnitt 9).

---

## 1. Ausgangslage

- Ohne eigenes Bild bekommt ein Beitrag das **Rubrik-Ersatzbild** aus `web/public/fallback/` (`RUBRIK_ERSATZ`,
  `web/lib/magazin-bilder.ts`). Folge: drei Wochenvorschauen mit demselben Theater-Saal nebeneinander, Motiv passt
  selten zum Inhalt, gekennzeichnet als „Symbolbild (KI)“.
- Im Admin (`/admin/magazin/[id]`) ist das Aufmacherbild nur ein Textfeld (`hero_bild`), keine Vorschau, keine Auswahl.
- Vorhandene Bausteine, die wir nutzen:
  - **Satori über `next/og`** zeichnet schon die Social-Folien im Markenstil (`web/lib/social/folien.tsx`, Schriften
    DM Serif + Inter, `sharp` für JPEG/WebP).
  - **Supabase Storage** hält schon die Social-Bilder und -Videos (Bucket `social`, `pipeline/social.py`).
  - **Claude** schreibt in der Pipeline bereits die Entwürfe (strukturiertes JSON, `pipeline/magazin.py`).
  - Der CHECK `magazin_hero_pfad` erlaubt schon `/magazin-bilder/<ordner>/<datei>.webp`.
  - Eigene Ortsfotos liegen unter `/ort-bilder/…` (Weihnachtsmärkte, Ortsseiten), Regel `magazinOrtBild`.

## 2. Grundidee: Motiv und Gestaltung getrennt

Ein Aufmacher besteht aus zwei Ebenen:

1. **Motiv (Hintergrund)**
   - **a) Eigenes Foto – Vorrang.** Kandidaten: eigene Bilder der eingebetteten Orte (z. B. Weihnachtsmärkte,
     Ortsseiten), später hochgeladene Redaktionsfotos. Nie Google-Fotos, nie Veranstalterbilder ohne Erlaubnis.
   - **b) KI-Illustration ohne Schrift.** Ein Bildmodell malt das Motiv nach einem Bildbriefing, das Claude aus dem
     Beitrag schreibt (Inhalt, Stimmung, Jahreszeit, Düsseldorf-Bezug). Ausdrücklich **ohne** Text, Logos, Marken,
     erkennbare echte Personen.
2. **Gestaltung (Text und Grafik)** – zeichnen **wir** mit dem Satori-Renderer darüber:
   - Rubrik-Band oder Überzeile („Wochenvorschau“, „Familie“ …),
   - **Bildzeile**: kurzer Titel fürs Bild (2–6 Wörter, z. B. „Düsseldorf mit Kindern“),
   - Unterzeile (Zeitraum, Ort oder Stichworte wie im Vorbild: „Musical · Kinderkino · Rodelbahn“),
   - grafische Elemente der Stilfamilie (Goldlinien, Sterne, Schleifen, Rahmen, Kachelraster),
   - kleine Wortmarke „dies.das.düsseldorf“.

**Warum der Text nicht vom Bildmodell kommt:** Bildmodelle verschreiben sich gerade bei Umlauten und langen Wörtern,
treffen unsere Schriften nicht, und jede Textänderung kostet ein neues Bild. Mit eigenem Renderer ist der Text immer
richtig, in Markenschrift, sofort änderbar (kostenlos) und für jedes Format neu gesetzt (16:9 Seite, 4:3 und 1:1 für
Google, 1200 × 630 für Vorschaubilder in Messengern, 4:5 für Instagram).

Das Vorbild (Plakat komplett mit Schrift aus dem Modell) bleibt als manuelle Ausnahme möglich (Upload im Admin),
aber nicht als Automatik (E2).

## 3. Stilfamilien je Rubrik

Feste Vorlagen sorgen dafür, dass die Bilder zusammenpassen und trotzdem nicht gleich aussehen. Vorschlag (E5):

| Rubrik | Motivstil (KI) | Gestaltung (Renderer) |
|---|---|---|
| Wochenvorschau | Collage: 3–4 illustrierte Kacheln mit Motiven der Woche (Bühne, Konzert, Sport, Markt) | „Kalenderblatt“: Zeitraum groß, Kachelraster, Goldlinie |
| Monats-Tipps | stimmungsvolles Stadtmotiv der Jahreszeit | Plakat: Monatsname groß, Ornamente der Saison |
| Saison | Illustration der Saison (Winter, Karneval, Sommer am Rhein) | Schriftband wie im Vorbild, Lichterketten/Sterne |
| Nachtleben | dunkle Szene, Neon- und Bühnenlicht | große Typo, Leuchtkante |
| Genuss | Zeichnung: Kaffee, Teller, Markt – warm, Linienstil | Etikett/Stempel-Optik |
| Familie | verspielte Zeichnung, runde Formen, helle Farben | Wolken-/Sticker-Elemente |
| Stadtleben | Linienzeichnung Düsseldorf (Rheinturm, Altstadt, Kö) | ruhiger Rahmen, Wortmarke |

Für alle: Markenfarben Navy/Gold/Creme, keine fotorealistischen „Fake-Fotos“ echter Orte (bei einem Café-Beitrag
also eine gezeichnete Café-Szene, kein vorgetäuschtes Foto eines bestimmten Cafés).

## 4. Ablauf (automatisch)

Für Pipeline-Beiträge (Wochenvorschau, Monats-Tipps) im selben Lauf, für Redaktionsbeiträge per Knopf im Admin:

1. **Eigenes Foto suchen.** Eingebettete Orte mit eigenem Bild (Regel `magazinOrtBild`, mind. 1200 px breit). Gibt es
   eins, wird es Standard-Aufmacher (E4) – mit unserer Gestaltung darüber oder ganz ohne Text (E4).
2. **Bildbriefing.** Kommt aus dem Entwurf selbst: Das JSON-Schema des Ressort-Agenten bekommt ein Feld
   `bild: { bildzeile, unterzeile, motiv, stimmung, elemente[] }` – kein zusätzlicher Claude-Aufruf. Für
   Redaktionsbeiträge erzeugt der Admin-Knopf das Briefing mit einem kleinen Claude-Aufruf.
3. **Motive erzeugen.** Bildmodell (E1), 2 Varianten (E3) im Stil der Rubrik, quer 1536 × 1024, ohne Schrift.
   Kostendeckel je Monat wie beim Text (`magazin_ki_kosten`, eigener Posten „bild“).
4. **Ablegen.** Supabase-Bucket `magazin-bilder` (schreiben nur Pipeline/Admin), Pfad `<beitrag-id>/<variante>.webp`.
   Metadaten in neuer Spalte `aufmacher jsonb` (Varianten, Art foto/ki, Stil, Briefing, Kosten, gewählte Variante,
   Bildzeile, Unterzeile).
5. **Gestaltung beim Ausliefern.** Route `/magazin-bild/<zuschnitt>/aufmacher/<beitrag-id>/<version>` setzt Text und
   Grafik per Satori über das Motiv und cacht das Ergebnis dauerhaft (Version im Pfad → Änderung = neue Adresse).
   Die Seite, `og:image`, JSON-LD, Feed und Sitemap nutzen wie heute `heroFuer()` – nur liefert es jetzt diese Adresse.
6. **Prüfung (i)** wird erweitert: Aufmacher vorhanden, Kennzeichnung gesetzt.
7. Beitrag geht wie bisher auf „in_pruefung“ – die Redaktion wählt im Admin.

**Kennzeichnung:** KI-Motiv → „Illustration (KI)“ unter dem Bild und auf Karten (Regel E7 bleibt, Wortlaut E6).
Eigenes Foto → ohne Nachweis (Regel vom 20.11.). Hochgeladene fremde Bilder → Nachweis Pflicht.

## 5. Admin: Bildvorschau und Auswahl

Neuer Kasten **„Aufmacher“** auf `/admin/magazin/[id]` (ersetzt das reine Textfeld `hero_bild`):

- **Große Vorschau** der gewählten Variante so, wie sie auf der Beitragsseite erscheint (16:9), daneben klein:
  Karte in „Frisch aus der Redaktion“ (16:10), Titelgeschichte, Vorschaubild für Messenger (1200 × 630), Instagram (4:5).
- **Varianten nebeneinander:** Foto-Kandidaten und KI-Varianten, Auswahl per Klick.
- **Bildzeile und Unterzeile bearbeiten** → Vorschau zeichnet sofort neu (kostet nichts).
- **„Neue Variante erzeugen“** mit optionalem Hinweis („mehr Winter“, „als Zeichnung“, „ohne Menschen“) und
  Stilwahl (Plakat / Collage / Zeichnung); vor dem Klick steht der Preis, darunter der Monatsstand.
- **„Eigenes Bild hochladen“** (mit Pflichtfeld Nachweis bei fremden Bildern) → wird Motiv, Gestaltung darüber optional.
- **„Ohne Text“** als Schalter, falls ein Foto für sich stehen soll.
- Veröffentlichen geht wie bisher nur mit gewähltem Aufmacher (Pflichtfeld `hero_bild` im Trigger bleibt).

## 6. Technik im Überblick

| Teil | Ort | Neu/vorhanden |
|---|---|---|
| Renderer + Vorlagen je Stilfamilie | `web/lib/magazin/aufmacher.tsx` (Satori wie Social-Folien) | neu |
| Auslieferung + Cache | Route `web/app/magazin-bild/…` (vorhanden) um Zweig `aufmacher/…` erweitern | erweitern |
| Motiv-Speicher | Bucket `magazin-bilder`, Lesen nur über unsere Route (kein Supabase-Link im Browser) | neu |
| Daten | Spalte `aufmacher jsonb`, Kostenposten „bild“ in `magazin_ki_kosten`, Rechte wie bisher | SQL (Auftraggeber) |
| Erzeugung | `pipeline/magazin.py` (Briefing im Entwurf, Bildmodell per HTTP, Upload) | erweitern |
| Admin | Kasten „Aufmacher“, API `/api/admin/magazin/[id]/aufmacher` (erzeugen, wählen, hochladen) | neu |
| Bestand | einmal alle veröffentlichten Beiträge nachziehen (Knopf oder Skript) | neu |

**Projektregel:** CLAUDE.md sagt bisher „KI Bild: keine automatische Bildgenerierung“. Dieser Plan ändert das für
Magazin-Aufmacher; mit der Freigabe wird der Abschnitt „Tech Stack“ in CLAUDE.md angepasst (nur Magazin, nur ohne
Text im Bild, nur mit Kennzeichnung, Kostendeckel). Event-Bilder und Social-Folien bleiben unverändert.

Keine neuen Bibliotheken nötig: Satori/`next/og` und `sharp` sind da, das Bildmodell wird per HTTP angesprochen
(`httpx` ist vorhanden). Falls ein offizielles SDK sinnvoller ist, fragen wir vorher (CLAUDE.md).

## 7. Kosten (Größenordnung, vor dem Bau neu prüfen)

- Preise je Bild 1536 × 1024 laut Anbieterangaben grob **0,01 – 0,25 $** je nach Modell und Qualität
  (z. B. OpenAI GPT Image: low ≈ 0,02 $, medium ≈ 0,05–0,06 $, high ≈ 0,20–0,25 $). Modelle wechseln gerade
  (GPT Image 1 wurde laut OpenAI im Oktober 2026 abgelöst) → Modell und Preis in Schritt 0 festlegen.
- Annahme 2 Varianten × ca. 8 Beiträge im Monat + gelegentliches Neu-Erzeugen ≈ **1 – 5 $ im Monat**.
- Deckel: eigener Monatsdeckel (Vorschlag 10 $), Reservierung wie bei den Texten.
- Textänderungen und Formate kosten nichts (eigener Renderer).

## 8. Regeln und Recht

- Kennzeichnung KI-Motiv bleibt (E7, Art. 50 KI-VO). Keine erkennbaren realen Personen, keine Marken/Logos, keine
  Nachahmung echter Plakate oder Fotos, keine vorgetäuschten Fotos bestimmter Orte.
- Collagen aus Veranstalterbildern nur mit Erlaubnis (A2 bleibt) – automatisch werden nur eigene Fotos und
  KI-Motive verwendet.
- Eigene Fotos haben Vorrang; Google-Fotos nie.

## 9. Entscheidungen für den Auftraggeber

| | Frage | Vorschlag |
|---|---|---|
| E1 | Bildmodell | Schritt 0: Probe mit zwei Anbietern (OpenAI GPT Image, Google Gemini/Imagen), je Stilfamilie 2 Bilder, Kosten vorher nennen; danach Entscheidung. Neues API-Konto + GitHub-Secret beim Auftraggeber |
| E2 | Text im Bild | eigener Renderer (Empfehlung); Komplett-Plakate vom Modell nur als manueller Upload |
| E3 | Varianten je Beitrag | 2 automatisch, weitere per Knopf; Monatsdeckel 10 $ |
| E4 | Eigenes Foto vorhanden | wird automatisch Aufmacher, KI-Variante nur auf Knopfdruck (spart Kosten); Text darüber: ja, abschaltbar |
| E5 | Stilfamilien | Tabelle Abschnitt 3; Abnahme anhand gerenderter Muster in Schritt 2 |
| E6 | Kennzeichnung | „Illustration (KI)“ für KI-Motive (passend zu „Symbolbild (KI)“) |

## 10. Schritte

0. **Probe & Entscheidungen:** E1–E6, Probebilder je Stilfamilie (Kosten vorher), Muster der Gestaltung als Bild.
1. **SQL:** Spalte `aufmacher`, Bucket `magazin-bilder` mit Rechten, Kostenposten (Auftraggeber führt aus).
2. **Renderer + Vorlagen + Route** (Satori), Tests (Text, Umlaute, alle Zuschnitte, Cache, Kennzeichnung).
3. **Pipeline:** Briefing im Entwurfs-Schema, Erzeugung, Upload, Deckel, Prüfung (i).
4. **Admin:** Kasten „Aufmacher“ mit Vorschau, Varianten, Bildzeile, Neu erzeugen, Upload.
5. **Bestand nachziehen**, Cursor-Prüfung, Livegang (Deploy nur mit OK).

Jeder Schritt einzeln mit Freigabe; nach dem Plan eine Cursor-Prüfung wie bei den bisherigen Plänen.
