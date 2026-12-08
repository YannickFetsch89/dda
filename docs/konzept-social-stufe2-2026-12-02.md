# Konzept Social Stufe 2: Serien, Gestaltung, Bewegtbild und KI

**Stand:** Entwurf 02.12.2026, ergänzt am selben Tag um Familien-Monatstipps (R11) und Party-/Konzert-Videos (R12, R13) · Grundlage: Plan `docs/plan-social-2026-11-25.md` (Stufe 1, live im Modus `vorschau`)
**Status:** Zur Entscheidung durch den Auftraggeber. Gebaut wird erst nach Freigabe (wie bei allen Plänen).
**Nachtrag 08.12.2026:** E1–E12 am 02.12. entschieden (Commit `b779531`). Stufe 2a hat einen eigenen Bauplan
(`docs/plan-social-stufe2a-2026-12-02.md`, freigegeben und gebaut 07.12.2026, Abnahme läuft). Stufen 2b–2h sind weiter Konzept.
**Entwürfe:** `docs/social-stufe2-entwuerfe/` (6 Bilder, siehe README dort)

---

## 0. Kurzfassung

**Befund:** Stufe 1 ist inhaltlich korrekt, aber jeder Post ist dieselbe Kachel (Navy, Foto oben, Daten unten), jeden
Tag mit derselben Struktur. Das Reel ist eine Diashow mit Zoom. Es gibt keinen Aufhänger, keinen Grund zum Wischen,
Speichern oder Teilen.

**Vorschlag in vier Bausteinen:**
1. **Serien statt Einheitspost:** 10 wiederkehrende Formate mit eigenem Aufhänger (Geheimtipp, Gratis-Wochenende,
   Last Minute, Unter 10 €, Ein Abend in …, Wochenende in Zahlen …). Die Auswahl rechnen wir aus unseren Daten.
2. **Gestaltungssystem statt einer Vorlage:** 6 Layouts und eine Farbwelt je Serie. Eine Rotationsregel verhindert,
   dass zwei Posts hintereinander gleich aussehen. Technik bleibt (Satori auf der Website): billig, verlässlich.
3. **Bewegtbild:** Daten-Reels mit **Remotion** (animierte Schrift, Zahlen, Karten, Übergänge) statt ffmpeg-Diashow,
   automatisch. Dazu **echte Geheimtipp-Reels über Orte** im Stil von @mr_duesseldorf.
4. **KI gezielt:** für eigene Motive, Szenen und einen Moderator – nicht als Nachbau fremder Videos.

**Empfehlung KI (Abschnitt 7):**
- **Higgsfield ja – als Kreativ-Studio** (Web-App mit Abo) für die Reels, die du selbst baust oder auswählst: viele
  Video- und Bildmodelle unter einem Dach, Kamerafahrten, Avatare und Lip-Sync. Dafür ist es gemacht.
- **Für die Automatik** (Motive, Szenen im Job) entscheiden wir per **Probe**: Higgsfield-API gegen einen direkten
  Anbieter, mit denselben Prompts und Kostendeckel. Dieselbe Entscheidung braucht der Aufmacher-Plan des Magazins –
  **ein KI-Konto für beide**.
- **Nicht:** Videos anderer Accounts als Vorlage nehmen und „neu verfilmen“. Das ist rechtlich und für die Reichweite
  riskant (7.1). Das **Format** (Geheimtipp-Reel mit Hook-Frage, schnellen Schnitten, Ort-Pin) dürfen wir dagegen frei
  übernehmen – Ideen und Stile sind nicht geschützt. Die **Inhalte** erzeugen wir selbst.

---

## 1. Ausgangslage

- Stufe 1 läuft seit 30.11.2026 im Modus `vorschau`: Vorschläge täglich, Freigabe im Admin, Takt aus Supabase, Reel-Video
  im Job. Erster Lauf: 7 Vorschläge, Prüfungen grün, Kosten gut 3 Cent.
- Folien: `web/lib/social/folien.tsx` (Titel, Event, Schluss), ein Stil, Formate 4:5 und 9:16.
- Regeln bleiben: S5 (nur echte Bilder ≥ 800 × 800), S6 (eigene Infokacheln ohne KI-Hinweis), S8/S9 (Bildquellen,
  Sperrliste), Freigabe für Feed/Karussell/Reel, Stories automatisch mit Notaus.
- Vorbild laut Auftraggeber: @mr_duesseldorf, z. B. der Reel vom 1.12.2026 „VERSTECKTE ZAUBERWELT IN DÜSSELDORF?!“
  (als **Anzeige** gekennzeichnet): ein Ort in Golzheim, vor Ort gefilmt, Hook-Frage, Café, Adresse mit Pin.

## 2. Ziele

1. Kein Post sieht aus wie der vorige; jede Woche hat erkennbare Serien.
2. Jeder Post hat einen Aufhänger auf der ersten Folie bzw. in den ersten 2 Sekunden.
3. Mehr Bewegtbild, ohne dass jedes Video Handarbeit ist.
4. Echte, eigene Inhalte über Orte (Geheimtipps) als zweites Standbein neben den Event-Tipps.
5. Rechtlich sauber, ohne Abmahnrisiko gegenüber Häusern, Fotografen und Mitbewerbern.

## 3. Serien

Jede Serie hat: Aufhänger, Auswahlregel aus unseren Daten, Layout, Farbwelt, Kanal. Die Auswahl bleibt in der
Website-Route (wie 5.1) und nutzt die Felder, die wir schon haben (gratis, Preis, Kategorie, Stadtteil, Uhrzeit,
Neuheit, Orte-Guides, Magazin).

| Nr. | Serie | Aufhänger (Beispiel) | Auswahl (Daten) | Layout | Kanal |
|---|---|---|---|---|---|
| R1 | **Geheimtipp** | „Weihnachtsmarkt zwischen alten Industriehallen?“ | Orte mit Text aus den Guides (`/orte`), Events mit hoher Stufe an besonderen Orten | L1 | Feed, Reel |
| R2 | **Gratis-Wochenende** | „5 Weihnachtsmärkte ohne Eintritt“ | `gratis`, Fr–So | L2 | Karussell |
| R3 | **Last Minute** | „Heute Abend noch was vor?“ | heute, Beginn ≥ 18 Uhr, Stufe ≥ 1 | L3 + L1 | Story (17 Uhr) |
| R4 | **Unter 10 €** | „3 Dinge fürs Wochenende, die nichts kosten“ | Preis ≤ 10 € oder gratis | L4 | Karussell |
| R5 | **Ein Abend in …** | „So wird dein Freitag rund“ (Stadtteil) | Events + Orte eines Stadtteils, Zeitleiste | L6 | Story, Karussell |
| R6 | **Wochenende in Zahlen** | „247 Events von Fr bis So“ | Zählung je Kategorie (echte Zahlen) | L5 | Feed |
| R7 | **Date-Night** | „Zu zweit: 4 Ideen für Samstag“ | Kategorien Kultur/Musik/Food, Abend | L1/L2 | Karussell |
| R8 | **Familien-Sonntag** | „Raus mit den Kids“ | `familie`, Sonntag, Spielplätze aus dem Guide | L2/L4 | Story, Karussell |
| R9 | **Erstmals in Düsseldorf** | „Zum ersten Mal hier“ | Reihe/Event neu, Premiere (wo Daten es hergeben) | L1 | Feed |
| R10 | **Aus dem Magazin** | Titel des Beitrags | veröffentlichter Beitrag (wie heute) | L1/L4 | Karussell |
| R11 | **Familien-Monat** (neu, Wunsch 02.12.) | „Lichter im Schlosspark, Nikolaus am Rhein oder Zirkus?“ | `familie` im Folgemonat, **9–15 Tipps** (fest), Dauerangebote/Ausflugsziele als Auffüllung | L7 Illustration | Karussell am 1. des Monats |
| R12 | **Partys am Wochenende** (neu) | „Wo wird am Wochenende gefeiert?“ | `nightlife` Fr/Sa, Stufe hoch, Clubs aus dem Club-Guide | Reel (6.4) + Karussell L2 | Reel Fr |
| R13 | **Top-Konzerte** (neu) | „Diese Woche live“ | `musik` mit Konzert-Merkmal, Stufe hoch, große Häuser + Clubs | Reel (6.4) | Reel Di oder Mi |

Bestehende Slots werden zu „Serien-Slots“: Der Job wählt je Slot die Serie, die gerade die besten Daten hat (z. B.
Do: Gratis-Wochenende, wenn ≥ 4 Gratis-Events mit Bild, sonst Date-Night, sonst klassisches Wochenende), und hält eine
Rotationsregel ein (dieselbe Serie höchstens alle 2 Wochen im selben Slot).

**Aufhänger:** Die KI (Sonnet 5.5, wie heute) schreibt je Post eine Überschrift für die erste Folie, höchstens 60
Zeichen, Frage oder Versprechen, ohne Clickbait, nur aus den Daten. Die Prüfungen aus 5.3 gelten (Daten, Zählungen,
Preise, „ausverkauft“). Dazu kommt: keine Superlative ohne Grundlage („der schönste“) – die stehen nur, wenn sie in
unseren Daten stehen (z. B. Guide-Wertung).

## 4. Gestaltungssystem

Entwürfe in `docs/social-stufe2-entwuerfe/` (alle 1080 × 1350 bzw. 1080 × 1920, mit eigenen Bildern):

| Layout | Beschreibung | Entwurf |
|---|---|---|
| L1 Hook-Vollbild | Foto über die ganze Folie, Verlauf nach unten, große Frage in der Serif, Ort-Pin | `1-hook-vollbild-geheimtipp.jpg` |
| L2 Collage | 3 Fotos im Raster, Farbband mit Serien-Titel | `2-collage-gratis.jpg` |
| L3 Typo-Plakat | kein Foto, sehr große Grotesk, knallige Fläche | `3-typo-plakat-lastminute.jpg` |
| L4 Liste | nummeriert, runde Bilder, kurz | `4-liste-unter-10-euro.jpg` |
| L5 Zahl | eine große Zahl, kleine Balken | `5-zahl-wochenende.jpg` |
| L6 Zeitleiste (Story) | Foto oben, Ablauf eines Abends | `6-story-stadtteil-abend.jpg` |
| L7 Illustration (Familien-Monat) | heller Grund, großer Titel, runde Bilderbuch-Illustration des Ortes, Datum und Alter unten | noch kein Entwurf (braucht das Bildmodell, 7.2) |

- **Farbwelten je Serie** statt immer Navy. Die Marke bleibt über Wortmarke (DM Serif) und Schrift (Inter) erkennbar.
- **Rotationsregel:** Zwei aufeinanderfolgende Feed-Posts haben nie dasselbe Layout; die Story wechselt täglich
  zwischen L1, L3, L6.
- **Event-Folien** im Karussell bleiben (Daten müssen stimmen), bekommen aber die Farbwelt der Serie und eine Variante
  mit Vollbild-Foto.
- Optional eine zweite, kräftigere Display-Schrift (OFL-Lizenz) für Plakate.
- Technik: neue Bausteine in `web/lib/social/folien.tsx`; Folien-JSON bekommt `layout` und `serie`; Admin-Vorschau wie
  heute. Kein neues SQL nötig (Felder im JSON); eine Spalte `serie` kommt nur, wenn wir danach filtern wollen.

### 4.1 Markenmotiv „Papierschnitt-Düsseldorf“ (ab 02.12.2026)

Gemini-Bild nach Prompt B (`docs/facebook-titelbild/gemini-prompt.md`), vom Auftraggeber ausgewählt:
`docs/social-stufe2-entwuerfe/papierschnitt-duesseldorf.jpg` (1376 × 768). Papierschnitt-Diorama in Navy, Creme und Gold:
Rheinturm mit Lichtzeitpegel, Gehry-Bauten, Altstadt mit Lambertus, Riesenrad, Schlossturm, Rheinkniebrücke, Rhein mit
Ausflugsschiff, kleine Figuren (u. a. ein Radschläger), Lichterketten, viel ruhiger Himmel in der Mitte.

**Rolle:** kein Dauer-Hintergrund, sondern ein **wiedererkennbares Markenmotiv für besondere Momente** – so wird es
nicht abgenutzt und bleibt ein Signal („jetzt kommt etwas Besonderes von dies.das“):

| Einsatz | Wie | Häufigkeit |
|---|---|---|
| Auftaktfolie der Monats-Serien (Familien-Monat R11, Monats-Tipps R10) | Motiv unten, Titel im ruhigen Himmel darüber (Entwurf `8-papierschnitt-feed.jpg`) | 2× im Monat |
| Story-Titel am Wochenende und zu Feiertagen | Motiv mittig, Überschrift oben, Button unten (Entwurf `9-papierschnitt-story.jpg`) | 1× je Woche |
| Reel-Intro und -Outro (Signatur) | animiertes Motiv, 2–3 s am Anfang oder Ende der Daten-Reels (6.6) | jedes Reel |
| Saison-Varianten | dasselbe Diorama mit Schnee, Karnevalsluftschlangen, Rheinkirmes, Sommer am Rhein, Japan-Tag (Feuerwerk) | je Saison 1 Variante |
| Profil | Story-Highlight-Cover, Facebook-Titelbild in einer Variante mit Platz für das Logo | einmalig |

**Regeln:**
- Schrift setzt immer unser Renderer (DM Serif, Inter), nie die KI.
- Das Motiv ist eine nicht fotorealistische Illustration (S6): kein eigener KI-Hinweis; Metas „KI-Info“ wird hingenommen.
- Varianten entstehen **aus diesem Bild als Vorlage** (Bild + Prompt in Gemini bzw. im Modell aus der Probe), damit
  Stil, Farben und Aufbau gleich bleiben. Die Wahrzeichen prüft der Auftraggeber vor dem Einsatz (Modelle erfinden
  gern Details).
- Das Motiv kommt nie neben Event-Fotos auf dieselbe Folie (zwei Bildwelten), sondern auf eigene Titel- und Schlussfolien.
- Als Website-Hintergrund ist es nicht gedacht (Auftraggeber 02.12.: „als Hintergrund nicht optimal“).

## 5. Wochenplan (Vorschlag, im Admin änderbar wie heute)

| Tag | Feed / Karussell / Reel | Story |
|---|---|---|
| Mo | Aus dem Magazin („Deine Woche“) 18:00 | Heute (L1/L6) |
| Di | Geheimtipp (Ort oder Event, L1) 18:00 | Heute |
| Mi | Unter 10 € oder Wochenende in Zahlen 18:00 | Heute |
| Do | Wochenend-Karussell als Serie (Gratis / Date-Night / klassisch) 17:00 | Heute |
| Fr | Reel zum Wochenende (Remotion) 12:00 | Last Minute 17:00 |
| Sa | – | Ein Abend in … 10:00, Last Minute 17:00 |
| So | Geheimtipp-Reel (eigene Aufnahmen, sobald vorhanden) | Familien-Sonntag 9:00 |

Mehr Posts als heute (5–6 im Feed statt 4, 8–9 Stories statt 7). Die Freigabe bleibt; die Erinnerungsmail bündelt.

## 6. Bewegtbild

### 6.1 Daten-Reels mit Remotion (automatisch)

**Remotion** baut Videos aus React-Code. Wir rendern damit im GitHub-Job (wie heute ffmpeg) Reels aus unseren Daten:
Hook-Titel springt rein, Fotos mit Kamerafahrt, Zahlen zählen hoch, Karte zoomt auf den Stadtteil, Untertitel, Abspann.
Dieselben Farbwelten und Schriften wie die Folien.

- Vorteile: jedes Video anders (Daten), keine Handarbeit, kein KI-Risiko, Vorschau im Admin möglich.
- Ton: Die Musikbibliothek von Instagram ist über die API nicht nutzbar (O6). Möglich sind lizenzierte Musik
  (gekaufte Bibliothek, Lizenz für Social prüfen) oder eine KI-Stimme als Voiceover (6.3).
- Lizenz: Remotion ist für kleine Firmen kostenlos (Firmenlizenz ab mehr Mitarbeitenden). Vor dem Bau prüfen und als
  neue Bibliothek freigeben lassen (Regel in `CLAUDE.md`).

### 6.2 Echte Geheimtipp-Reels (Stil @mr_duesseldorf)

> **Stand 02.12.2026 (E5):** Eigene Aufnahmen (A) und Clips der Häuser (B) entfallen. Umsetzung vollautomatisch, siehe 6.7.

Was den Stil ausmacht: echter Ort, schnelle Schnitte, Hook-Frage in Großschrift, kurzer Text, Pin mit Adresse, eine
Person oder Stimme, die führt. Das ist ein **Format** – das dürfen wir übernehmen. Wege zu eigenen Inhalten, nach
Empfehlung geordnet:

| Weg | Wie | Aufwand | Wirkung | Risiko |
|---|---|---|---|---|
| **A Eigene Aufnahmen** | Smartphone-Drehtag: 8–12 Orte, je 20–40 s Clips; Schnitt, Untertitel, Hook und Voiceover baut der Job (Remotion + KI-Stimme), du gibst frei | ½ Tag / 2 Wochen | hoch (echt, wie Vorbild) | gering |
| **B Clips der Häuser** | Häuser schicken Clips (viele haben Reels), schriftliche Erlaubnis wie Anhang C | gering | mittel–hoch | gering mit Erlaubnis |
| **C KI-Szenen aus eigenen Fotos** | eigenes Foto eines Ortes → kurze Kamerafahrt (Image-to-Video), als Zwischenschnitt | gering | mittel | Kennzeichnung (7.3) |
| **D KI-Moderator** | eigene, erfundene Figur als „Gesicht“ von dies.das (Avatar + Stimme), spricht unsere Skripte | mittel (einmal) | mittel, Geschmackssache | Kennzeichnung, Glaubwürdigkeit |
| ~~E Fremde Videos neu verfilmen~~ | ~~Videos anderer Accounts als Vorlage für KI~~ | – | – | **hoch** (7.1) |

**Empfehlung:** A als Kern (ein Drehtag liefert Stoff für 2–3 Wochen), B als Ergänzung, C für Lücken und Übergänge,
D später ausprobieren. Der Schnitt läuft automatisch, sodass ein Drehtag reicht.

### 6.3 Stimme und Untertitel

KI-Stimme (Text-to-Speech, deutsch) für Voiceover aus unseren Skripten, Untertitel automatisch eingebrannt (viele
schauen ohne Ton). Skript schreibt Sonnet 5.5 aus den Daten (Prüfungen wie 5.3), Freigabe im Admin.

### 6.4 Party- und Konzert-Reels (R12, R13)

Ziel: Bewegtbild mit Energie – Strobo, bunte Lichter, tanzende Menge, Schlagzeug, Gitarre, Band auf der Bühne – über
dem die echten Top-Partys und Top-Konzerte des Wochenendes stehen (Titel, Ort, Tag, Uhrzeit).

**Aufbau:** Remotion-Reel (6.1). Hintergrund sind kurze Clips aus einer **eigenen Clip-Bibliothek**, darüber unsere Daten
in Schrift und Farbe der Serie, Schnitte im Takt.

**Entscheidung E10 (02.12.):** Clips der Häuser entfallen – die Bibliothek besteht aus **generischen** Aufnahmen:
KI-Clips (Punkt 2) und lizenziertem Stock-Video (Punkt 3, z. B. Pexels mit freier Lizenz oder ein Stock-Abo). Beide
tragen „Symbolvideo“ (KI-Clips: „Symbolvideo · KI“).

**Woher die Clips kommen (ursprünglicher Vorschlag):**
1. **Clips der Clubs und Konzerthäuser** mit Erlaubnis (Weg B): echte Stimmung aus genau diesem Haus, keine
   Kennzeichnung. Viele Clubs posten selbst Reels und geben Material gern her.
2. **KI-generierte Stimmungs-Clips** (Higgsfield bzw. das Modell aus der Probe): einmalig eine Bibliothek von 30–50
   Clips à 3–5 s erzeugen, z. B. Strobo über einer Menge, Hände in der Luft, Nebel und Laser, Drumsticks in
   Zeitlupe, Gitarrenhals im Gegenlicht, Konfetti, Bühne von hinten. Danach kostet jedes Reel nichts mehr extra.
   Regeln dafür:
   - keine erkennbaren echten Künstler, keine Bandnamen, Logos, Plakate oder Club-Innenräume, die man einem echten
     Haus zuordnen könnte;
   - Gesichter klein, unscharf oder im Gegenlicht; lieber Silhouetten, Hände, Lichter, Instrumente im Anschnitt;
   - weil das Video sonst so wirkt, als zeige es das beworbene Event: **sichtbarer Hinweis „Symbolvideo · KI“**
     im Reel und Metas KI-Label (7.3);
   - eine zweite Sorte ganz ohne Menschen (Lichtkegel, Laser, Nebel, Strobo, abstrakte Lichtmuster) ist am
     unproblematischsten und passt gut als Hintergrund für Text.
3. **Lizenziertes Stock-Video** (Abo-Plattform) als Ersatz, falls die KI-Clips nicht überzeugen.

Die Event-Daten bleiben unverändert echt (wie heute aus der Auswahl-Route), Bilder der Veranstalter können als
Standbilder dazwischen stehen (S8).

### 6.5 Familien-Monat mit Illustrationen (R11)

Vorbild laut Auftraggeber: @duessel.mom, Karussell vom 21.11.2026 – je Termin eine Folie mit großem Titel (z. B.
„Leuchtende Gärten“, Schlosspark Benrath), einer runden Bilderbuch-Illustration des Ortes mit Familie und den Daten
unten; das Profil trägt dort Instagrams Hinweis „KI-Inhalte“.

Unsere Umsetzung:
- Am 1. des Monats ein Karussell mit **mindestens 9 und höchstens 15 Tipps** (Entscheidung 02.12.2026), Titelfolie
  + je Tipp eine Folie (L7) + Schlussfolie – zusammen höchstens 17 Folien (Instagram erlaubt 20 je Karussell).
  Caption mit allen Tipps, Daten, Alter und Preisen aus unseren Feldern (Prüfungen 5.3).
- **Auswahl:** zuerst Familien-Termine des Monats (`familie`, nach Empfehlung, höchstens 3 je Ort, Termine über den
  Monat verteilt). Gibt es weniger als 9, füllen **Dauerangebote** auf, die im ganzen Monat gelten: Familien-Ausstellungen
  und -Programme der Museen, Eislaufbahnen, Weihnachts- bzw. Saisonmärkte, Ausflugsziele und Spielplatz-Tipps aus
  unseren Guides. Kommen auch so keine 9 zusammen, entfällt der Post (kein Auffüllen mit Unpassendem); der Admin
  zeigt „zu wenige Familien-Tipps“.
- Ein Event-Foto ist hier keine Bedingung (S5): Jede Folie bekommt ohnehin eine eigene Illustration.
- **Illustration je Termin:** KI-Bild im festen Stil (Aquarell/Bilderbuch, warme Farben, Familie von hinten, keine
  erkennbaren Gesichter), erzeugt aus einer Textbeschreibung des Ortes – oder aus einem **eigenen** Foto als Vorlage.
  Nie ein Foto der Veranstalter oder eines anderen Accounts als Vorlage (7.1).
- **Schrift setzt unser Renderer** (Satori), nicht die KI – so stimmen Titel, Daten und Umlaute immer.
- Freigabe im Admin wie immer; je Folie „Bild neu erzeugen“, falls eine Illustration nicht passt.
- Kosten: 9–15 Bilder im Monat (plus Titelbild), je nach Modell wenige Cent bis etwa 10 Cent je Bild.
- Kennzeichnung: Bilderbuch-Illustrationen sind nicht fotorealistisch und täuschen nicht (S6). Meta erkennt KI-Bilder
  aber oft an ihren Metadaten und setzt dann selbst „KI-Info“ – das nehmen wir hin (das Vorbild trägt es auch).
- **Stil-Rotation (Entscheidung 02.12.2026):** Alle fünf getesteten Stile gefallen (Vergleich
  `docs/social-stufe2-entwuerfe/familien-stilvergleich.jpg`, Prompts in `gemini-stilvergleich-familie.md`). Jeder
  Monat bekommt **einen** Stil, danach geht es von vorn los:

  | Monat (ab Jan 2027) | Stil |
  |---|---|
  | Jan, Jun, Nov | 1 Aquarell-Bilderbuch |
  | Feb, Jul, Dez | 2 Gouache im Stil der 60er |
  | Mär, Aug | 3 Papierschnitt (passt zum Markenmotiv, 4.1) |
  | Apr, Sep | 4 Weiches 3D / Knete |
  | Mai, Okt | 5 Buntstift und Wachsmalkreide |

  Regel im Code: Stil = (Monate seit Januar 2027) mod 5. Innerhalb eines Monats bleibt der Stil gleich; damit die
  9–15 Bilder zusammenpassen, dient das erste freigegebene Bild des Monats den übrigen als Stilvorlage. Die
  Stil-Bausteine stehen wörtlich in `gemini-stilvergleich-familie.md` und werden 1:1 übernommen.
  Beobachtungen aus dem Vergleich: Rheinturm und Lichterketten gelingen in allen Stilen; beim 3D-Stil sitzt der
  Turmkopf leicht falsch, beim Papierschnitt kommt ein ovaler Rahmen mit – der Renderer schneidet ohnehin rund aus.
- Dieselbe Technik passt später für weitere Monatsserien (z. B. „Draußen im Frühling“).

### 6.6 Papierschnitt animiert (Reel-Signatur)

Das Diorama eignet sich gut für Bewegung, weil es aus klaren Ebenen besteht:
- **Parallaxe:** Himmel, Skyline, Ufer und Rhein bewegen sich leicht gegeneinander (Kamera fährt langsam nach rechts).
- **Details:** Lichterketten und Lichtzeitpegel funkeln, das Riesenrad dreht sich, das Schiff fährt, die Wellen laufen,
  der Radschläger schlägt ein Rad, Sterne blinken.
- **Wege:** (a) Image-to-Video im Bildmodell (Higgsfield oder Modell aus der Probe, Kamera-Preset „slow dolly / parallax“,
  5 s) – schnell, aber jedes Ergebnis anders; (b) Ebenen einmal sauber freistellen (Himmel, Skyline, Ufer, Wasser,
  Schiff, Riesenrad) und in **Remotion** animieren – aufwendiger beim ersten Mal, danach exakt steuerbar, mit unseren
  Titeln dazwischen und in jeder Saison-Variante wiederverwendbar.
- **Empfehlung:** (a) für ein erstes Intro sofort; (b) als feste Signatur für alle Daten-Reels in Stufe 2b.
- Länge 2–3 s als Intro, 3–4 s als Outro mit „Alle Tipps: Link in Bio“. Ohne Ton bzw. mit leisem Klang aus der
  Musikbibliothek (E8).

### 6.7 Vollautomatische Ort-Reels (ersetzt Weg A, Entscheidung E5)

Der Auftraggeber dreht nicht selbst. Geheimtipp-Reels entstehen deshalb vollautomatisch – aber aus **eigenem**
Material:

1. **Thema:** Orte aus unseren Guides (Wertung, neu im Guide, Saison), besondere Events. Beiträge anderer Accounts
   dürfen ein Hinweis sein, *welcher* Ort gerade gefragt ist – mehr nicht.
2. **Fakten:** aus unserer Datenbank (Orte, Events, Öffnungszeiten), der Website des Hauses und unseren Guide-Texten.
   Fakten sind frei; fremde Formulierungen, Bilder und Videos werden nicht übernommen.
3. **Skript:** Claude schreibt Hook, 3–5 kurze Sätze und den Abschluss in eigenen Worten (Prüfungen wie 5.3, keine
   Erlebnis-Behauptungen wie „ich war gestern dort“).
4. **Bilder und Clips:**
   - Fotos des Hauses bzw. Veranstalters nach S8 (wie bei den Event-Folien) mit Kamerafahrt;
   - eigene Bilder unter `/ort-bilder/`;
   - KI-Szenen des Ortes **im Illustrationsstil** (Papierschnitt, Bilderbuch) – erkennbar gezeichnet, keine Täuschung;
   - generische KI-Stimmungsclips (Kaffeetasse, Kerzenlicht, Menschen von hinten) mit „Symbolvideo · KI“, nie als
     „so sieht es dort aus“.
5. **Moderation:** eine KI-Figur aus dem Ensemble (6.8) spricht das Skript (Stimme ElevenLabs), eingeblendet im
   Bild-in-Bild oder als Sprecherin aus dem Off.
6. **Musik** (6.9), **Untertitel**, Schnitt in **Remotion**, Papierschnitt-Signatur am Ende (6.6).
7. **Freigabe im Admin**, 7 Tage vorher (E3).

Was ausdrücklich **nicht** passiert (7.1): ein Video oder Foto eines anderen Accounts als Vorlage hochladen,
nachstellen oder „neu verfilmen“ lassen; Texte anderer Accounts umformulieren lassen.

### 6.8 KI-Moderatorinnen und -Moderatoren (Entscheidung E7)

- **Ensemble aus 4–6 erfundenen Figuren** mit unterschiedlichem Alter, Typ und Stil (z. B. eine Studentin für
  Nachtleben, ein Vater für Familien-Tipps, eine Kulturfrau für Bühne und Museen, ein Foodie). Jede Figur hat ein
  festes Referenzbild (damit sie in jedem Video gleich aussieht), eine eigene Stimme (ElevenLabs Voice Design) und
  einen Vornamen.
- **Zuordnung nach Serie:** Die Figur passt zum Thema; so wirkt der Kanal vielfältig, aber nicht beliebig.
- **Technik:** Sprechendes Video aus Referenzbild + Stimme (Lip-Sync). Kandidaten für die Probe: Higgsfield (Avatar/
  Lip-Sync), HeyGen-API, Hedra. Bewertet werden Natürlichkeit, deutsche Lippenbewegung, Kosten je Minute, API.
- **Regeln:** Die Figuren ähneln keinen echten Personen; sie sprechen als Moderation, nicht als Augenzeugen (keine
  erfundenen Erlebnisse, wie bei den Magazin-Pseudonymen); Kennzeichnung im Video („KI-Moderation“) und im Profil;
  Metas KI-Label. Anwaltsfrage A11.

### 6.9 Musik und Stimme (Entscheidung E8)

Die Musikbibliothek von Instagram (Trend-Sounds) lässt sich über die API nicht anhängen; Musik muss deshalb fertig
im Video stecken. Möglichkeiten:

| Weg | Was | Für uns |
|---|---|---|
| **ElevenLabs Music** | KI-Musik über dieselbe API wie die Stimme, laut Anbieter für kommerzielle Nutzung lizenziert | **Empfehlung** für die Automatik: ein Anbieter für Stimme und Musik, Stimmung je Serie per Prompt („energetic house for nightlife“, „warm acoustic for family“) |
| **Meta Sound Collection** | kostenlose Musik und Geräusche von Meta für Videos auf Facebook und Instagram | gute kostenlose Ergänzung: einmal 30–50 Titel nach Stimmung herunterladen und ablegen; Bedingungen prüfen (nur für Inhalte auf Meta-Plattformen) |
| **Lizenzbibliothek im Abo** (z. B. Epidemic Sound, Artlist) | große Auswahl echter Produktionen, Social-Lizenz | wenn die KI-Musik nicht überzeugt; prüfen, ob es eine API gibt |
| Suno / Udio | KI-Songs | nicht empfohlen: Rechtslage um Trainingsdaten unklar |
| Trend-Sound von Instagram | nur von Hand in der App | nicht automatisierbar; optional bei Top-Reels von Hand |

**Stimme:** ElevenLabs ist über die API einfach einzubinden (Text → Audio, deutsche Stimmen, eigene Stimmen per
„Voice Design“ für jede Figur aus 6.8). Kosten nach Zeichenmenge, für unsere Menge ein kleines Monats-Abo. Ein neues
Secret (`ELEVENLABS_API_KEY`) nur im GitHub-Job.

## 7. KI: Einschätzung und Empfehlung

### 7.1 „Fremde Videos als Grundlage neu verfilmen“ – Einschätzung

Dass einige digitale Influencer so arbeiten, macht es nicht sicher. Für dies.das spricht dagegen:

- **Urheberrecht:** Ein fremdes Video in ein KI-Werkzeug zu laden ist eine Vervielfältigung; ein Ergebnis, das
  Aufbau, Szenen oder Kamera des Vorbilds erkennbar übernimmt, ist eine Bearbeitung (§ 23 UrhG) und braucht die
  Zustimmung. Die Ausnahme für Text- und Data-Mining (§ 44b UrhG) deckt das Auswerten vieler Werke, nicht den
  gezielten Nachbau eines bestimmten Videos.
- **Wettbewerbsrecht:** @mr_duesseldorf ist ein direkter Mitbewerber in Düsseldorf (wie Rausgegangen bei den
  Bildern, S8). Die Übernahme fremder Leistungen kann unlautere Nachahmung bzw. gezielte Behinderung sein (UWG).
  Das Abmahnrisiko ist dasselbe, das wir bei Rausgegangen-Bildern bewusst ausgeschlossen haben.
- **KI-Kennzeichnung:** Seit 2. August 2026 müssen KI-erzeugte, täuschend echte Videos von Personen, **Orten** oder
  Ereignissen als künstlich gekennzeichnet werden (Art. 50 Abs. 4 KI-Verordnung). Ein KI-nachgebautes Café wäre
  kennzeichnungspflichtig – und verliert damit genau das, was am Vorbild wirkt: dass es echt ist.
- **Irreführung:** Die KI erfindet Details (Möbel, Deko, Menschen). Wer hingeht, findet etwas anderes vor; das Haus
  sieht sich falsch dargestellt. Bei einem Geheimtipp-Format ist das ein Glaubwürdigkeitsproblem.
- **Plattform:** Meta verlangt die Kennzeichnung realistischer KI-Inhalte und hat 2025 angekündigt, nicht originelle
  Inhalte (Kopien, Nachbauten) in der Verbreitung herabzustufen. Wiederholte Rechteverletzungen können zu
  Einschränkungen des Kontos führen.
- **Geschäftlich:** Der Beispiel-Reel ist eine bezahlte Anzeige. Ein Nachbau entwertet die Kooperation des Hauses mit
  dem Mitbewerber – kein guter Start, wenn wir Häuser um Fotos und Clips bitten (B).

**Was geht:** das Format (Hook-Frage, Schnitt-Rhythmus, Pin, Länge), Themen (versteckte Orte, Cafés, Fotospots) und
Recherche-Hinweise (wir sehen, dass es einen Ort gibt, und machen dort **eigene** Aufnahmen oder fragen das Haus).
Diese Einschätzung gehört als **A7** zum Anwalt.

### 7.2 Werkzeuge

| Zweck | Empfehlung | Begründung |
|---|---|---|
| Kreativ-Reels, die du selbst baust (Intros, Kamerafahrten, Moderator, Lip-Sync) | **Higgsfield Web-App (Abo)** | viele Modelle (u. a. Kling, Seedance, Wan) und Kamera-Presets unter einem Dach, ohne Technik; ideal zum Ausprobieren |
| Automatische Motive und Szenen im Job (Titelfolien, Zwischenschnitte, Aufmacher Magazin) | **Probe: Higgsfield-API vs. direkter Anbieter** (z. B. Google Veo/Imagen über die Gemini-API) | Higgsfield-API: ein Schlüssel, viele Modelle, Abrechnung nach Nutzung. Offen: Lizenz der Ergebnisse für kommerzielle Nutzung und die Bedingungen der Modelle dahinter. Direkte Anbieter: klarere Bedingungen, weniger Auswahl |
| Daten-Reels | **Remotion** (kein KI-Dienst) | deterministisch, billig, jedes Video aus Daten |
| Stimme | TTS-Dienst (Probe, deutsch) | Voiceover für A und D |
| Texte, Skripte, Aufhänger | **Claude Sonnet 5.5** (wie heute) | Prüfungen 5.3 vorhanden |

**Probe (vor dem Bau, Kostendeckel 20 $):** je Anbieter dieselben 6 Aufgaben – 2 Titelmotive (Plakatstil), 2
Image-to-Video aus eigenen Fotos (5 s Kamerafahrt), 2 Szenen aus Text. Bewertet werden Qualität, Treue zum
Ausgangsfoto (nichts dazuerfinden), Kosten je Ergebnis, Dauer, Bedingungen. Ergebnis gilt auch für den Aufmacher-Plan
(Entscheidung E1 dort).

### 7.3 Kennzeichnung

| Inhalt | Kennzeichnung |
|---|---|
| Eigene Fotos und Aufnahmen, Schnitt, Untertitel, Satori-Grafik | keine |
| Stilisierte, nicht fotorealistische KI-Motive (Plakat, Illustration, Miniatur) | keine (wie S6; A4 beim Anwalt) |
| Fotorealistische KI-Szene oder Kamerafahrt aus einem eigenen Foto eines echten Ortes | **ja**: Hinweis im Video („Szene KI-generiert“) und Metas KI-Label |
| KI-Stimmungs-Clips mit Menschen (Party, Konzert, R12/R13) | **ja**: „Symbolvideo · KI“ im Reel und Metas KI-Label |
| KI-Clips ohne Menschen (Licht, Laser, Nebel) | Hinweis empfohlen („Symbolvideo“), Metas Label je nach Erkennung |
| Bilderbuch-Illustrationen (Familien-Monat, R11) | keine eigene Pflicht (nicht fotorealistisch, S6); Metas „KI-Info“ wird hingenommen |
| KI-Moderator / KI-Stimme | **ja**: Profil und Video nennen, dass die Figur KI ist |

## 8. Technik (grob, Details im Bauplan nach Freigabe)

- Website: Layout-Bausteine L1–L6 in `folien.tsx`, Serien-Auswahl in der Auswahl-Route (neue Slot-Typen), Admin zeigt
  Serie und Layout, Tausch des Layouts im Admin (nur Darstellung, Daten bleiben).
- Job: Serienwahl + Rotationsregel, Aufhänger-Text, Skript für Reels; Remotion-Render im GitHub-Job (Node + Chromium);
  KI-Dienst nur mit eigenem Secret und Kostendeckel (wie Magazin, `ki_kosten_usd`).
- Speicher: Aufnahmen aus Weg A in einem eigenen Bucket `social-material` (privat), Upload im Admin.
- Neue Bibliotheken (Remotion, ggf. TTS-SDK) nur nach Rückfrage (Regel `CLAUDE.md`).

## 9. Stufen

| Stufe | Inhalt | Ergebnis |
|---|---|---|
| 2a | Serien R1–R6 + Layouts L1–L6 auf Satori, Aufhänger-Text, Rotationsregel | Feed und Stories abwechslungsreich, ohne neue Dienste |
| 2b | Remotion-Reels aus Daten (ersetzt ffmpeg-Diashow), Untertitel | Reel jeden Freitag automatisch |
| 2c | KI-Probe (7.2) und KI-Motive für Titelfolien/Aufmacher (gemeinsam mit dem Aufmacher-Plan) | ein KI-Konto, Kostendeckel |
| 2d | Geheimtipp-Reels: Upload eigener Aufnahmen im Admin, automatischer Schnitt, Voiceover | 1 echter Reel je Woche |
| 2e | optional KI-Moderator | Test mit 3 Videos |
| 2f | Familien-Monat mit Illustrationen (R11, Layout L7) | 1 Karussell je Monat, braucht 2c |
| 2g | Party- und Konzert-Reels (R12, R13) mit Clip-Bibliothek | 1–2 Reels je Woche, braucht 2b und 2c |
| 2h | Papierschnitt-Motiv: Titelfolien (sofort mit 2a), Intro per Image-to-Video, Ebenen-Animation in Remotion, Saison-Varianten | Signatur der Marke |

2a kann sofort beginnen und braucht keine Entscheidung zu KI. 2b und 2d sind die größten Hebel für Reichweite.

## 10. Offene Entscheidungen

| Nr. | Frage | Vorschlag |
|---|---|---|
| E1 | Welche Serien kommen in 2a? | R1–R6 (Daten vorhanden), R7–R9 später |
| E2 | Gefallen Layouts und Farbwelten der Entwürfe? Was ändern? | Entwürfe als Ausgangspunkt |
| E3 | Mehr Posts (5–6 Feed, 8–9 Stories je Woche)? | ja, Freigabe bleibt |
| E4 | Remotion für Reels (neue Bibliothek, Lizenz prüfen)? | ja |
| E5 | Weg A: Drehtage durch dich oder jemanden aus deinem Umfeld? Rhythmus? | ½ Tag alle 2 Wochen |
| E6 | KI-Probe mit Kostendeckel 20 $, Higgsfield-API vs. direkter Anbieter? | ja, zusammen mit Aufmacher-Plan |
| E7 | KI-Moderator ja/nein/später? | später (2e) |
| E8 | Musik: Bibliothek kaufen oder nur Stimme/ohne Musik? | erst ohne, Stimme in 2d; für Party-Reels (2g) lizenzierte Musik prüfen |
| E9 | Familien-Monat (R11): ab Januar 2027, Stil Bilderbuch/Aquarell? (Umfang entschieden: 9–15 Tipps, 02.12.) | ja |
| E10 | Party-/Konzert-Reels: zuerst Clips der Häuser anfragen, KI-Bibliothek als Ergänzung? | ja, beides; Hinweis „Symbolvideo · KI“ |
| E11 | Reihenfolge der Stufen | 2a → 2c (Probe) → 2f + 2b → 2g → 2d |
| E12 | Papierschnitt-Motiv: Einsatz wie in 4.1 (Monatsauftakt, Wochenend-Story, Reel-Signatur, Saison-Varianten)? | ja |

### 10.1 Entscheidungen des Auftraggebers (02.12.2026)

| Nr. | Entscheidung | Folge |
|---|---|---|
| E1 | R1–R6 zuerst | wie vorgeschlagen |
| E2 | Entwürfe sind okay | Ausgangspunkt für 2a |
| E3 | Mehr Posts – **und sie stehen 7 Tage vor der Postzeit im Admin** | Job-Vorlauf von 4 auf 7 Tage (in Stufe 1 schon umgesetzt, `VORSCHLAG_TAGE = 7`). Ausnahme: Magazin-Slots entstehen erst mit dem veröffentlichten Beitrag (E7 Plan Stufe 1). |
| E4 | Remotion ja, erst im echten Einsatz testen | erstes Remotion-Reel parallel zum heutigen ffmpeg-Reel im Modus `vorschau`, Vergleich im Admin |
| E5 | **Keine eigenen Drehs; alles vollautomatisch** | Weg A und B entfallen; dafür vollautomatische Ort-Reels (6.7). Inhalte anderer Seiten dienen nur als **Themen- und Fakten-Hinweis**, nie als Bild-, Video- oder Textvorlage (7.1) |
| E6 | KI-Probe ja | Probe mit Kostendeckel 20 $ (7.2), gemeinsam mit dem Aufmacher-Plan |
| E7 | KI-Moderation ja – **verschiedene Personen** | Ensemble aus 4–6 erfundenen KI-Figuren (6.8) |
| E8 | Musik ist wichtig; Stimme über ElevenLabs | Musik-Wege in 6.9; Stimme über die ElevenLabs-API |
| E9 | Alle 5 Stile gefallen – **monatlich rotieren** (5 Monate je ein Stil, dann von vorn) | Rotation in 6.5; Vergleichsbild `familien-stilvergleich.jpg` |
| E10 | **Keine Clips der Häuser, generische Aufnahmen** | Clip-Bibliothek nur aus KI-Clips und lizenziertem Stock-Video (6.4) |
| E11 | (Reihenfolge) | angepasst: 2a → 2c (Probe inkl. Musik, Stimme, Avatar) → 2b + 2f → 2g → 2h → 2d neu (Ort-Reels mit Moderation) |
| E12 | Papierschnitt so lassen, Häufigkeit testen | nach 4 Wochen prüfen, ob es zu oft vorkommt |

## 11. Fragen an den Anwalt (Ergänzung zu A1–A6)

- **A7:** Übernahme von Formaten anderer Accounts (Hook-Frage, Schnitt-Rhythmus, Themen) – Grenze zur unlauteren
  Nachahmung? Unser Verständnis: Format frei, konkrete Inhalte nicht.
- **A8:** Kennzeichnung von KI-Kamerafahrten aus eigenen Fotos echter Orte und von einem KI-Moderator (Art. 50
  KI-VO): Reicht ein Hinweis im Video plus Metas Label?
- **A9:** Nutzung von Clips der Häuser (Weg B): Reicht eine Mail-Zustimmung wie bei Fotos (Anhang C)?
- **A11:** KI-Moderationsfiguren (6.8): Kennzeichnung „KI-Moderation“ im Video und im Profil ausreichend?
  Grenzen bei Empfehlungen durch KI-Figuren (keine Erlebnis-Behauptungen)?
- **A10:** KI-Stimmungs-Clips (Party/Konzert) unter echten Event-Daten: Reicht „Symbolvideo · KI“ gegen Irreführung
  (Art. 50 KI-VO, § 5 UWG)? KI-Illustrationen realer Orte (Familien-Monat) ohne eigenen Hinweis vertretbar?

## 12. Kosten (grob)

- Claude: wie heute plus Aufhänger und Skripte, unter 2 $ im Monat.
- Remotion-Render: GitHub-Minuten, wenige Minuten je Reel.
- KI-Bild/Video: Probe 20 $; danach mit Deckel (z. B. 30 $/Monat), Kosten je Post im Admin wie heute.
- Clip-Bibliothek für Party/Konzert (einmalig): 30–50 Clips à 3–5 s, je nach Modell grob 10–40 $ (Probe zeigt den
  Preis je Sekunde); danach nur Remotion-Render.
- Familien-Monat: 10–16 Illustrationen im Monat, unter 2 $.
- Higgsfield-Abo für die Web-App: nach Tarif (selbst gewählt).
- TTS: wenige Cent je Minute (Probe).
