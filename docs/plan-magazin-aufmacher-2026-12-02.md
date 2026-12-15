# Plan: Eigene Aufmacherbilder für Magazin-Beiträge

**FREIGEGEBEN 07.12.2026** (zweite Fassung mit E3 = zwei Varianten; erste Fassung 02.12.2026). Auftrag: Jeder Beitrag bekommt ein eigenes, passendes
Aufmacherbild statt des Rubrik-Symbolbilds – automatisch für kommende Beiträge, mit Bildvorschau im Admin. Ein
vorhandenes passendes eigenes Foto geht vor (Beispiel: Weihnachtsmarkt-Beitrag). Stil: illustriertes Plakat oder
Collage mit Text und grafischen Elementen (Vorbild:
[Rennbahn-Weihnacht](https://diesdas.events/event/food/rennbahn-weihnacht-wetthalle-neuss-2026-12-05)), alternativ
Zeichnungen.

**Entscheidungen (Auftraggeber, 07.12.2026):** E1 xAI Grok (geändert 07.12., vorher OpenAI) · E2 Text zuerst direkt im Bild · E3 **zwei Varianten** je
Beitrag · E4 eigenes Foto geht vor, KI nur auf Knopfdruck · E5 Stile wie Abschnitt 3 · E6 Kennzeichnung nur bei
fotorealistischen Bildern · E7 Deckel 10 $/Monat. Schritt 0 (Probe) erledigt 07.12. – Ergebnis Abschnitt 11; nächster Schritt 1 (SQL).

---

## 1. Ausgangslage

- Ohne eigenes Bild bekommt ein Beitrag das **Rubrik-Ersatzbild** aus `web/public/fallback/` (`RUBRIK_ERSATZ`,
  `web/lib/magazin-bilder.ts`). Folge: drei Wochenvorschauen mit demselben Theater-Saal nebeneinander, das Motiv
  passt selten zum Inhalt.
- Im Admin (`/admin/magazin/[id]`) ist das Aufmacherbild nur ein Textfeld (`hero_bild`), ohne Vorschau und Auswahl.
- Vorhandene Bausteine:
  - **Satori über `next/og`** zeichnet die Social-Folien im Markenstil (`web/lib/social/folien.tsx`), `sharp` wandelt um.
  - **Supabase Storage** hält Social-Bilder und -Videos (Bucket `social`, `pipeline/social.py`).
  - **Claude** schreibt in der Pipeline die Entwürfe (strukturiertes JSON, `pipeline/magazin.py`) und kann Bilder lesen.
  - Der CHECK `magazin_hero_pfad` erlaubt schon `/magazin-bilder/<ordner>/<datei>.webp`.
  - Eigene Ortsfotos liegen unter `/ort-bilder/…` (Regel `magazinOrtBild`).
- **Social Stufe 2** (Konzept `docs/konzept-social-stufe2-2026-12-02.md`, im Worktree DD-social) hat schon:
  Markenmotiv **„Papierschnitt-Düsseldorf“** (Navy/Creme/Gold-Diorama, 4.1), **fünf getestete Illustrationsstile**
  mit wörtlichen Stil-Bausteinen (`docs/social-stufe2-entwuerfe/gemini-stilvergleich-familie.md`) und die Absprache
  **„ein KI-Konto für beide“** (Social 7.2, E6). Dieser Plan übernimmt Stile und Konto.

## 2. Grundidee

**Reihenfolge der Bildquelle:**
1. **Eigenes Foto** (E4): eingebettete Orte mit eigenem Bild (mind. 1200 px breit) oder ein vom Auftraggeber
   hochgeladenes Foto. Dann **keine** KI-Erzeugung – nur auf Knopfdruck im Admin.
2. **KI-Plakat mit Text im Bild** (E2): Grok Imagine (xAI) erzeugt das ganze Bild in einem Zug, also Motiv **und** Schrift – so wie
   beim Vorbild. Der Text ist kurz und kommt von Claude aus dem Beitrag:
   - **Bildzeile** (höchstens 4 Wörter, z. B. „Düsseldorf mit Kindern“),
   - **Unterzeile** (höchstens 6 Wörter, Stichworte mit „·“, z. B. „Musical · Kinderkino · Rodelbahn“).
3. **Sicherheitsnetz, wenn die Schrift misslingt:** Claude liest das fertige Bild und vergleicht Buchstabe für
   Buchstabe mit dem gewünschten Text (Umlaute, ß, Trennung). Weicht etwas ab, erzeugt der Job **einmal** neu. Klappt
   es dann immer noch nicht, nimmt er dasselbe Motiv **ohne Schrift** und setzt Bildzeile und Unterzeile mit unserem
   Renderer darüber (Satori, DM Serif + Inter – dieselbe Technik wie die Social-Folien). So steht nie ein Tippfehler
   online, und der Beitrag hat trotzdem immer ein Bild.

**Formate:** Das Bild entsteht quer im Seitenverhältnis 3:2 (xAI `aspect_ratio` „3:2“, Auflösung „2k“). Die Seite zeigt 16:9, Google und Messenger bekommen
4:3, 1:1 und 1200 × 630 über unsere vorhandene Zuschnitt-Route. Damit beim Zuschnitt keine Schrift abgeschnitten wird,
verlangt der Prompt eine **Schutzzone**: Schrift nur im mittleren Bereich (zwei Drittel der Breite). Die Prüfung in
Schritt 3 kontrolliert auch, dass der Text im 1:1-Zuschnitt vollständig ist; sonst gilt das Sicherheitsnetz.

**Erkennbare Orte:** Wahrzeichen (Rheinturm, Altstadt, Kö) gerne, aber nie ein vorgetäuschtes Foto eines bestimmten
Lokals oder Hauses. Keine erkennbaren echten Personen, keine Marken, keine Logos außer unserer kleinen Wortmarke
(die setzen wir selbst).

## 3. Stile je Rubrik (Vorschlag E5, abgestimmt auf Social)

Die Social-Session hat fünf Illustrationsstile getestet und freigegeben; der Familien-Monat auf Instagram wechselt sie
monatlich. Für das Magazin schlage ich **einen festen Stil je Rubrik** vor – so erkennt man die Rubrik schon am Bild,
und die Übersicht bleibt abwechslungsreich. Die Stil-Bausteine (englische Prompt-Sätze) werden aus der Social-Datei
**wörtlich** übernommen, damit beide Kanäle gleich aussehen.

| Rubrik | Stil | Bildidee |
|---|---|---|
| Wochenvorschau | **Papierschnitt** (Social-Stil 3, Markenmotiv) | Papierschnitt-Diorama von Düsseldorf mit 3–4 kleinen Szenen der Woche (Bühne, Konzert, Sport, Markt) – wöchentliches Erkennungszeichen |
| Monats-Tipps | **Gouache im Stil der 60er** (Stil 2) | Retro-Reiseplakat mit Stadtmotiv der Jahreszeit, Monatsname groß |
| Saison | **Vintage-Lithografie (50er-Reiseplakat)** (07.12. nach der Probe gewählt – das gemalte Stimmungsplakat wirkte zu sehr nach Standard-KI und fast fotorealistisch; Linolschnitt bleibt Reserve) | warme Lichter, Saisonmotiv (Weihnachtsmarkt, Karneval, Sommer am Rhein), Schriftband |
| Nachtleben | **Siebdruck-Konzertplakat** (neu, passt zu Clubs/Konzerten) | dunkler Grund, zwei, drei kräftige Farben, Bühnenlicht |
| Genuss | **Aquarell-Bilderbuch** (Stil 1) | Café-Tisch, Markt, Teller, Altbier – warm und leicht |
| Familie | **der Stil des Monats aus Social** (Rotation 1–5) | gleiche Bildwelt wie der Familien-Monat auf Instagram |
| Stadtleben | **Buntstift und Wachsmalkreide** (Stil 5) | Straßenszene, Stadtteil, Rhein – handgezeichnet |

Für alle: Farbwelt mit Navy, Creme und Gold als Akzent; nicht fotorealistisch. Das Weiche-3D/Knete-Motiv (Stil 4)
bleibt für Social und als Reserve. Die Stile prüfen wir in der Probe (Schritt 0) mit echten Beiträgen.

## 4. Ablauf (automatisch)

Für Pipeline-Beiträge (Wochenvorschau, Monats-Tipps) im selben Lauf, für Redaktionsbeiträge per Knopf im Admin
(der Knopf ruft dieselbe Aufgabe im GitHub-Job auf):

1. **Eigenes Foto suchen** (Regel E4). Gefunden → Aufmacher gesetzt, fertig.
2. **Bildbriefing:** Das JSON-Schema des Ressort-Agenten bekommt ein Feld
   `bild: { bildzeile, unterzeile, szene, stimmung, elemente[] }` – kein zusätzlicher Claude-Aufruf. Für
   Redaktionsbeiträge erzeugt der Admin-Knopf das Briefing mit einem kleinen Claude-Aufruf.
3. **Zwei Bilder erzeugen** (E3), jedes für sich geprüft: Prompt = Szene + Stil-Baustein der Rubrik + Schrift-Vorgaben (exakter Text, Schutzzone,
   Schriftcharakter passend zum Stil) + Verbote (keine weitere Schrift, keine Logos, keine echten Personen).
4. **Schrift prüfen** (Claude liest das Bild): Text exakt? Vollständig im 1:1-Zuschnitt? Fotorealistisch ja/nein?
   Unerwünschte Schrift oder Logos? → bestanden / einmal neu / Sicherheitsnetz (2.3).
5. **Ablegen:** Supabase-Bucket `magazin-bilder` (schreiben nur Job und Admin), `<beitrag-id>/<variante>.webp`.
   Metadaten in neuer Spalte `aufmacher jsonb`: Varianten (Art foto/ki, Stil, Prompt, Prüfergebnis, Kosten),
   gewählte Variante, Bildzeile, Unterzeile, Text im Bild ja/nein, fotorealistisch ja/nein.
6. **Ausliefern:** die vorhandene Zuschnitt-Route `/magazin-bild/<zuschnitt>/…` liest das Bild aus dem Bucket statt aus
   `public/` und cacht dauerhaft (neue Variante = neue Adresse). Kein direkter Supabase-Link im Browser.
   Seite, `og:image`, JSON-LD, Feed und Sitemap nutzen weiter `heroFuer()`.
7. Beitrag geht wie bisher auf „in_pruefung“; die Redaktion sieht das Bild in der Vorschau und im Admin.

**Kennzeichnung (E6):** Illustrationen und Plakate (alle Stile aus 3) bekommen **keinen** KI-Hinweis – sie täuschen
nicht und sind klar als Illustration erkennbar (gleiche Linie wie Social S6). Stuft die Prüfung ein Bild als
**fotorealistisch** ein, wird es verworfen und neu erzeugt; ein fotorealistisches Bild, das die Redaktion trotzdem
wählt, bekommt automatisch „Symbolbild (KI)“. Die alten Rubrik-Ersatzbilder (fotorealistisch) behalten ihre
Kennzeichnung. Eigene Fotos ohne Nachweis, fremde hochgeladene Bilder mit Nachweis (Regel 20.11.).

## 5. Admin: Bildvorschau und Auswahl

Neuer Kasten **„Aufmacher“** auf `/admin/magazin/[id]` (ersetzt das reine Textfeld `hero_bild`):

- **Große Vorschau** der gewählten Variante wie auf der Beitragsseite (16:9), daneben klein: Karte in „Frisch aus der
  Redaktion“, Titelgeschichte, Messenger-Vorschau (1200 × 630) und 1:1 – so sieht man sofort, ob Schrift
  abgeschnitten wird.
- **Prüfergebnis** je Variante: „Schrift geprüft ✓“ oder „Schrift vom Renderer“, fotorealistisch ja/nein.
- **Varianten nebeneinander** (eigene Fotos und KI-Bilder), Auswahl per Klick.
- **„Neues Bild erzeugen“** mit optionalem Hinweis („mehr Winter“, „ohne Menschen“, „anderer Stil: Aquarell“) und
  geänderter Bild-/Unterzeile; Preis davor, Monatsstand darunter.
- **„Schrift selbst setzen“**: Motiv ohne Schrift + Bildzeile/Unterzeile über den Renderer (kostenlos änderbar).
- **„Eigenes Bild hochladen“** (Pflichtfeld Nachweis bei fremden Bildern).
- Veröffentlichen geht wie bisher nur mit gewähltem Aufmacher (Pflichtfeld `hero_bild` im Trigger bleibt).

## 6. Technik im Überblick

| Teil | Ort | Neu/vorhanden |
|---|---|---|
| Bilderzeugung, Schriftprüfung, Upload | `pipeline/magazin_bild.py` (xAI-Bild-API per `httpx`, Prüfung mit Claude) | neu |
| Briefing | `pipeline/magazin.py`: Feld `bild` im Entwurfs-Schema | erweitern |
| Auslieferung + Cache | Route `web/app/magazin-bild/…` liest auch aus dem Bucket | erweitern |
| Schrift-Fallback | `web/lib/magazin/aufmacher.tsx` (Satori, Schriften wie Social) | neu |
| Daten | Spalte `aufmacher jsonb`, Bucket `magazin-bilder` mit Rechten, Kostenposten „bild“ in `magazin_ki_kosten` | SQL (Auftraggeber) |
| Admin | Kasten „Aufmacher“, API `/api/admin/magazin/[id]/aufmacher`, Anstoß des Jobs wie beim Social-Admin | neu |
| Bestand | vorhandene Beiträge einmal nachziehen (Knopf oder Skript) | neu |
| Gemeinsam mit Social | ein xAI-Konto, gemeinsame Stil-Bausteine (eine Datei für beide) | abstimmen |

Keine neuen Bibliotheken: xAI wird per HTTP angesprochen (`httpx` ist vorhanden, `POST https://api.x.ai/v1/images/generations`).
Ein neues GitHub-Secret `XAI_API_KEY` legt der Auftraggeber an (das schon angelegte `OPENAI_API_KEY` wird nicht
gebraucht und kann gelöscht werden). **Nachtrag 10.12.2026:** angelegt unter dem Namen **`X_API_KEY_MAGAZIN`** (nur
Grok Imagine 2.0: Bild, Video, Stimme); `magazin.yml` reicht es als `XAI_API_KEY` an den Job weiter. Das Secret
`X_API_KEY` ist ein Schlüssel mit vollen Rechten und wird vom Magazin nicht benutzt.

**Projektregel:** CLAUDE.md sagt „KI Bild: keine automatische Bildgenerierung“. Mit der Freigabe ändern wir das für
Magazin-Aufmacher (und, sobald Social es baut, für Social-Motive): Modell xAI Grok Imagine, Kostendeckel, Kennzeichnung nur bei
Fotorealismus, Schrift immer geprüft.

## 7. Kosten (vor der Probe gegen die aktuelle Preisliste prüfen)

- xAI-Preisliste (docs.grok.com, Stand 07.12.2026): `grok-imagine-image-2.0` **0,04 $ je Bild**, ältere
  `grok-imagine-image` 0,02 $. **In der Probe abgerechnet: 0,08 $ je Bild** bei Auflösung „2k“ (laut `usage`,
  `cost_in_usd_ticks` 800 000 000 je Bild). Abgerechnet wird über **vorausbezahltes
  API-Guthaben** in der xAI-Konsole (Billing → API spend management), getrennt vom Grok-Abo.
- Schriftprüfung mit Claude: Bruchteile eines Cents je Bild.
- Rechnung bei 2 Bildern je Beitrag (E3), ca. 8 Beiträge im Monat, einem Neuversuch je dritten Bild und
  gelegentlichem „Neues Bild“: **etwa 2 – 3 $ im Monat** (bei 0,08 $ je Bild). Monatsdeckel Vorschlag **10 $** (eigener Posten, Reservierung wie bei Texten).

## 8. Regeln und Recht

- Keine erkennbaren echten Personen, keine Marken oder fremden Logos, keine Nachahmung echter Plakate oder Fotos,
  keine vorgetäuschten Fotos bestimmter Orte.
- Kennzeichnung nur bei fotorealistischen Bildern (E6; Art. 50 Abs. 4 KI-VO betrifft realitätsnahe Inhalte).
- Collagen aus Veranstalterbildern nur mit Erlaubnis (A2 bleibt); automatisch nur eigene Fotos und KI-Bilder.
- Google-Fotos nie.

## 9. Entscheidungen

| | Frage | Stand |
|---|---|---|
| E1 | Bildmodell | **xAI Grok Imagine** (07.12., zuerst OpenAI, am selben Tag umgestellt). Modell `grok-imagine-image-2.0`, Qualität „medium“; endgültig nach der Probe (Schritt 0) |
| E2 | Text im Bild | **zuerst direkt im Bild** (07.12.), mit Schriftprüfung und Sicherheitsnetz Renderer |
| E3 | Varianten je Beitrag | **zwei automatisch** (07.12.), weitere per Knopf |
| E4 | Eigenes Foto vorhanden | **geht vor, KI nur auf Knopfdruck** (07.12.) |
| E5 | Stile | **wie Abschnitt 3** (07.12., abgestimmt auf Social) |
| E6 | Kennzeichnung | **nur bei fotorealistischen Bildern** (07.12.) |
| E7 | Monatsdeckel | **10 $** (07.12., mit dem Plan freigegeben) |

**Zu E3 – warum zwei Varianten?** In der ersten Fassung hatte ich zwei vorgeschlagen, weil Bildmodelle Zufall sind:
Mal stimmt der Bildaufbau nicht, mal ist die Stimmung daneben oder ein Wahrzeichen sieht falsch aus. Mit zwei
Varianten hat die Redaktion sofort eine Wahl, ohne nachzuerzeugen und zu warten. Der Preis: doppelte Kosten bei
jedem Beitrag, auch wenn die erste Variante schon gut ist. Mit der Schriftprüfung (automatischer Neuversuch bei
Fehlern) und dem Knopf „Neues Bild erzeugen“ würde auch eine Variante reichen. **Entscheidung 07.12.: zwei** – die
Wahl ist dem Auftraggeber die doppelten Kosten wert.

## 10. Schritte

0. **Probe** (vor dem Bau, Kosten vorher genannt, höchstens 10 Bilder ≈ 0,40 $): `grok-imagine-image-2.0`, je Stil aus Abschnitt 3 ein Bild
   mit Schrift zu einem echten Beitrag (7 Bilder) + Schriftprüfung; Auswertung als Bildtafel. Abgleich mit der
   Social-Session (ein Konto, gleiche Stil-Bausteine). Danach E3, E5, E7.
1. **SQL:** Spalte `aufmacher`, Bucket `magazin-bilder` (privat, nur service_role), Kostenposten `posten` text|bild – `database/magazin_aufmacher_2026-12-07.sql` (Auftraggeber führt aus).
2. **Pipeline:** Briefing im Entwurf, Erzeugung, Schriftprüfung, Sicherheitsnetz, Upload, Deckel (Bild-Deckel zählt nur `posten = bild`; der Textdeckel in `pipeline/magazin.py` muss dann auf `posten = text` filtern).
   **Gebaut 07.12.2026 (lokal):** `pipeline/magazin_bild.py`, Aufgabe `aufmacher` in `pipeline/magazin.py` und
   `.github/workflows/magazin.yml` (Beitrag-ID, Varianten, Hinweis, eigene Bild-/Unterzeile, KI erzwingen, sofort
   wählen – Freitext nur über Umgebungsvariablen), Briefing-Feld `bild` im Entwurfs-Schema, Textdeckel nur `posten =
   text`, Tests `tests/test_magazin_bild.py`. Schalter: GitHub-Variable `MAGAZIN_BILD_AKTIV = 1` (aus bis zum
   Livegang), Secret `XAI_API_KEY`. Familie: Stil nach Kalendermonat aus der Social-Tabelle (Dez = Gouache).
3. **Website:** Route liest aus dem Bucket, Renderer für das Sicherheitsnetz, Kennzeichnung nach E6, Tests.
   **Gebaut 07.12.2026 (lokal):** `app/magazin-bilder/[id]/[datei]/route.ts` liefert unter derselben Adresse wie
   `hero_bild` aus dem privaten Bucket (nur in `aufmacher.varianten` eingetragene Bilder, sonst 404; Lesefehler 503,
   nicht gecacht); die Zuschnitt-Route `/magazin-bild/…` nutzt denselben Lader (`lib/magazin-bild-speicher.ts`).
   Sicherheitsnetz `lib/magazin-aufmacher-schrift.tsx`: Creme-Kasten mit DM Serif/Inter in den mittleren 55 %,
   oben (übersteht 16:9 und 1:1). Variante kann mit `datei` ein vorhandenes Motiv nutzen und eigene
   `bildzeile`/`unterzeile` tragen („Schrift selbst setzen“ = neue Variante, neue Adresse). Kennzeichnung E6 bleibt
   über `hero_ki` (Job setzt false; fotorealistische Bilder verwirft er). Die Schriftprüfung im Job prüft zusätzlich
   den 16:9-Zuschnitt (so zeigt die Seite den Aufmacher).
4. **Admin:** Kasten „Aufmacher“ mit Vorschau, Prüfergebnis, Varianten, Neu erzeugen, Schrift selbst setzen, Upload.
   **Gebaut 07.12.2026 (lokal):** Kasten `app/admin/magazin/[id]/aufmacher.tsx` (Vorschau 16:9 + Karte, Messenger,
   4:3, 1:1; Varianten mit Prüfergebnis; Wählen; „Schrift selbst setzen“ nur auf Motiven ohne Schrift = neue Variante
   mit `datei`; Upload mit Verkleinern im Browser, Querformat ≥ 1200 px, Nachweis nur bei fremden Bildern; „Neues Bild
   erzeugen“ startet `magazin.yml` mit Kosten-Rückfrage und Monatsstand). API `/api/admin/magazin/[id]/aufmacher`,
   Hilfen `lib/admin/aufmacher.ts`, `adminRoute` mit `maxBytes`. SQL `database/magazin_aufmacher_admin_2026-12-07.sql`:
   `admin_magazin_aufmacher_waehlen`, `admin_magazin_aufmacher_variante`, Trigger lässt Maschinen bei veröffentlichten
   Beiträgen zusätzlich `aufmacher` schreiben (hero_* bleibt gesperrt). Job: Variante für veröffentlichte Beiträge
   (ohne hero), Aufgabe `aufmacher-ohne-schrift`.
5. **Bestand nachziehen**, Cursor-Prüfung, Livegang (Deploy nur mit OK), CLAUDE.md anpassen.

## 11. Ergebnis der Probe (07.12.2026)

Modell `grok-imagine-image-2.0`, `aspect_ratio` 3:2, `resolution` 2k (Bild 2496 × 1664, JPEG 5–8 MB), `quality`
medium, Antwort als `b64_json`, je Bild 70–125 s. Skript `docs/magazin-aufmacher-probe/probe.py`, Bilder und
Bildtafeln in `docs/magazin-aufmacher-probe/bilder*/` (nicht im Repo).

- **Schrift: 16 von 16 Bildern buchstabengenau** (Umlaute, ß-freie Wörter, é, „·“, „–“, Bindestriche), laut
  Claude-Prüfung und Sichtkontrolle. Keine fremde Schrift oder Logos, kein Bild fotorealistisch eingestuft.
- **Einziger Fehler in Runde 1:** einzeilige Bildzeilen waren zu breit für den 1:1-Zuschnitt (4 von 7). Behoben
  mit der Vorgabe „Bildzeile ab drei Wörtern zweizeilig, alle Schrift in den mittleren 55 % der Breite“: Runde 2
  4 von 4 beim ersten Versuch passend. Diese Vorgabe gehört fest in den Prompt.
- **Saison:** das gemalte Stimmungsplakat gefiel dem Auftraggeber nicht (wirkt wie Standard-KI, fast fotorealistisch);
  ersetzt durch Vintage-Lithografie (Wahl des Auftraggebers 07.12.; Linolschnitt als Reserve, beide Schrift beim ersten Versuch richtig).
- Alle anderen Stile vom Auftraggeber angenommen.
- Kosten der Probe: 16 Bilder ≈ 1,28 $ plus Claude-Prüfungen.

## 12. Nachtrag 10.12.2026: Schrift genau mittig (Schritt 6, freigegeben vom Auftraggeber 10.12.)

**Befund (Auftraggeber, 10.12.):** Bei allen KI-Aufmachern mit Schrift sitzt der Schriftblock nach rechts versetzt.
Nachgemessen an acht Bildern (Wochenvorschauen 23.11. und 30.11.): +0,7 bis +3,3 % der Bildbreite, im Mittel ≈ +2,3 %.
Die Website schneidet mittig zu (`sharp … position: "centre"`), der Versatz kommt aus dem Bildmodell; der Prompt verlangt
schon „centered block“. Bereits veröffentlichte Bilder werden nicht nachträglich korrigiert (Auftraggeber).

**Lösung (gilt für alle künftigen Bilder mit Schrift im Bild):**
1. **Prompt:** zusätzlich „Schriftblock genau auf der senkrechten Mittelachse, links und rechts gleich viel Rand“.
2. **Messen (ohne Modell, nur Pillow):** Schriftmaske = Pixel der Minderheitsfarbe im Mittelfeld (Otsu-Schwelle) minus
   „geöffnete“ Maske (große Flächen wie Papierwolken fallen heraus, dünne Buchstabenstriche bleiben). Überschriftzeilen =
   oberste große Zeilen in der oberen Bildhälfte. Je Zeile Ausdehnung von der Bildmitte nach außen; Türme (Formen, die
   über und unter der Zeile weiterlaufen) und einzelne Sterne zählen nicht. Weil Wortabstände und Abstände zu Wolken/Türmen
   ähnlich groß sein können, werden je Zeile mehrere Lückenweiten probiert und die Kombination gewählt, bei der die
   Zeilen dieselbe Mitte haben (das Modell setzt die Zeilen zueinander mittig, Störungen liegen immer einseitig).
   Ergebnis: Mitte des Schriftblocks und „sicher“ (Zeilenmitten weichen höchstens 1,5 % voneinander ab).
3. **Gerade schneiden:** Bei mehr als 0,5 % Versatz schneidet der Job auf der Gegenseite einen Streifen von 2 × Versatz ab
   und unten denselben Anteil der Höhe – das Bild bleibt 3:2 und hat bei 5 % Versatz noch ≈ 2 250 px Breite (abgelegt werden
   1 920 px). Oben wird nichts abgeschnitten, damit die Schrift im 16:9-Zuschnitt vollständig bleibt. Danach wird
   nachgemessen.
4. **Erst dann** liest Claude das (geschnittene) Bild wie bisher (Rechtschreibung, 1:1- und 16:9-Zuschnitt).
5. **Zu weit daneben** (über 5 % Versatz) → Bild verwerfen, Neuversuch wie bei Schriftfehlern.
   **Nicht sicher messbar** → Bild bleibt ungeschnitten, im Admin steht „Mitte nicht gemessen“ (kein Neuversuch, damit
   keine Zusatzkosten entstehen; der Auftraggeber kann eine andere Variante wählen).
6. **Admin:** im Prüfergebnis „Mitte: +2,3 % → korrigiert“ bzw. „Mitte nicht gemessen“. Gespeichert in der Variante
   unter `mitte` (gemessen, danach, korrigiert, sicher).

**Kosten:** keine zusätzlichen Bild- oder Modellkosten. **Test:** an den acht vorhandenen Bildern (alle Kästen sitzen auf
der Überschrift), Unit-Tests mit zwei verkleinerten echten Bildern und mit synthetischen Bildern; danach je zwei neue
Varianten für die Wochenvorschauen 23.11. und 30.11. (Auftraggeber, Kosten ≈ 0,45 $ freigegeben).

**Umsetzung 10.12.2026:** Commit `71e8b6a` (Branch `claude/fork-magazin-90fed4`); Test vom Branch aus mit je zwei neuen
Varianten für 23.11. und 30.11.: vorher +0,9 bis +3,0 %, danach ≤ 0,1 %. **Cursor-Prüfung vor dem Livegang**
(Auftraggeber 10.12.): Auftrag `docs/cursor-auftrag-magazin-mitte-2026-12-10.md`, Bericht
`docs/cursor-pruefung-magazin-mitte-2026-12-10.md`. Bis zum Merge laufen die automatischen Entwürfe noch ohne Korrektur.

**Cursor-Prüfung 10.12.2026** (`docs/cursor-pruefung-magazin-mitte-2026-12-10.md`): **Livegang möglich: ja**, keine
kritischen oder mittleren Befunde. Eingearbeitet:
- Befund 1 (gering, Testabdeckung): Tests für dunkle Schrift auf Creme und für Versatz nach links mit Turm links
  (`test_dunkle_schrift_auf_hellem_grund`, `test_versatz_links_mit_turm_links`).
- Befund 2 (gering, Einzeiler „sicher, aber falsch“): bleibt wie gebaut (Empfehlung der Prüfung); einzeilige, stark
  korrigierte Fälle im Admin stichprobenartig ansehen. Falls je eine Fehlkorrektur auftritt: Einzeiler nie als „sicher“
  werten (ungeschnitten + Hinweis).
- Befund 3 (gering, Prompt): kein Widerspruch – „obere Bildhälfte“ (senkrecht) und „mittlere 55 %“ (waagerecht) gelten
  bewusst nebeneinander.

**Livegang 10.12.2026** mit OK des Auftraggebers (Merge `92dd59a` auf den Hauptbranch, Deploy erfolgreich). Ab jetzt laufen
alle Aufmacher mit Schrift – auch die automatischen Entwürfe – mit der Mitte-Korrektur.

## Nachtrag vom 11.12.2026: Zwischenbilder im Text

**Auftrag des Auftraggebers:** Darts-Beitrag bekommt ein zweites KI-Bild im Text (Wurf aus der Ich-Perspektive),
Silvester-Beitrag zwei Pexels-Fotos (Aufmacher und Zwischenbild).

- **Baustein:** `{{bild:<variante> | Alt-Text | Nachweis}}` als eigene Zeile (`web/lib/magazin-markdown.ts`, Block „bild“).
  Variante im Format der Aufmacher-Varianten (`ki|foto-<14 Ziffern>-<4 hex>`), Alt-Text Pflicht (3–240 Zeichen, keine
  `<>{}|`), Nachweis optional (Bildunterschrift). Ausgeliefert über `/magazin-bilder/<beitrag-id>/<variante>.webp` –
  die Route liefert weiterhin nur in `aufmacher.varianten` eingetragene Varianten (kein neuer Weg in den Bucket).
- **Kennzeichen `im_text: true`** an der Variante: die Route setzt dort nie Bild-/Unterzeile auf (sonst bekäme ein
  KI-Motiv ohne Schrift die Aufmacher-Schrift); im Admin als „Zwischenbild im Text“ markiert.
- **KI-Zwischenbild:** Job `aufmacher-ohne-schrift` mit `ki_erzwingen`, ohne `waehlen` (Aufmacher bleibt); Szene für den
  Lauf vorübergehend im Briefing (`ki_entwurf.bild.szene`), danach zurückgesetzt. Kosten wie ein Aufmacher-Bild.
- **Fotos von Pexels:** Pexels-Lizenz (freie Nutzung, Nennung freiwillig); wir nennen „Pexels“ bzw. Fotograf/in aus den
  EXIF-Daten. EXIF wird beim Umwandeln in WebP entfernt. Als Aufmacher zulässig (E7 verbietet nur Google- und
  Veranstalterfotos).
- **Designvariante `{{bild-breit:…}}`** (Auftraggeber 11.12.2026, Nachtrag): Gleicher Baustein, aber als Band über die
  ganze Bildschirmbreite (Höhe 240–560 px, beschnitten, ohne Rundung; Seite mit `overflow-x: clip` gegen Querscrollen).
  Kein Standard, gelegentlich einsetzen, höchstens eins je Beitrag. Erstes Beispiel: Darts-Wurf vor „Selbst werfen“
  (`database/magazin_darts_bild_breit_2026-12-11.sql`). Selbst-Nachweise („dies.das“) blendet die Website aus.

