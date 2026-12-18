# Plan: App-Erlebnis (Icon, Startanimation, App statt Website-Optik, Konto-Hinweis)

**Stand:** Entwurf 14.12.2026, wartet auf Freigabe. Ergänzt `docs/plan-app-2026-11-25.md` (Hülle, Schritte 0–7) und
ändert ihn nicht. Bezug dort: A3 (native Teile), Abschnitt 5 (Startbildschirm, sichere Ränder), Abschnitt 7 (wann ein
App-Release nötig ist), A15 (Banner/Store-Links).

Wünsche des Auftraggebers (14.12.2026):
1. Icon leicht ändern.
2. Kurze Animation beim Start der App: Logo „dies.das.düsseldorf“, darunter „Dein persönlicher Stadtguide“, dann
   nacheinander mit kurz animiertem Symbol: Konzerte · Kultur · Food · Nightlife · Family. Vielleicht auch für die Website
   beim ersten Laden.
3. In der App keine Fußzeile wie auf der Website. Was sollte die App sonst anders machen? (Best Practices)
4. Beim ersten Öffnen und danach alle 4 Wochen ein Hinweis „Düsseldorf noch persönlicher: dein eigener Account“, wenn man
   nicht angemeldet ist.

---

## 1. Entscheidungen (zur Freigabe)

| Nr. | Frage | Vorschlag | Warum |
|---|---|---|---|
| **E1** | Wie ändern wir das Icon? | Der Auftraggeber schickt die Änderung (Skizze, Bild oder Beschreibung). Claude ändert die Vorlage (`tools/logo_svg.py` → `web/public/logo/app-icon.svg`) und erzeugt alle Größen mit `app/werkzeuge/bilder_erzeugen.py`. | Eine Quelle für alle Größen (iOS, Android adaptiv, Store). Icon ist Teil der Hülle → **App-Release nötig** (Abschnitt 7 des App-Plans). |
| **E2** | Womit bauen wir die Startanimation? | **Mit CSS und SVG auf der Website**, angezeigt nur in der App (`html[data-app]`), nicht als GIF oder Video. | GIF: nur 256 Farben, unscharf, groß. Video: 0,3–1 MB, schwarzer erster Frame, nicht an helles/dunkles Design anpassbar. CSS/SVG: gestochen scharf, wenige KB, Logo und Kategorie-Symbole der Website gibt es schon, Änderungen kommen per Website-Deploy **ohne App-Release**. Werkzeuge braucht der Auftraggeber keine. (Alternative für aufwendige Animationen später: Lottie, braucht eine zusätzliche Bibliothek, also Rückfrage.) |
| **E3** | Wann läuft die Animation? | Bei jedem **Kaltstart** der App (App war ganz geschlossen), nicht beim Zurückholen aus dem Hintergrund. Nicht, wenn die App über einen Link oder eine Mitteilung startet (dann will man sofort die Seite sehen). Antippen überspringt. Bei „Bewegung reduzieren“ im System nur kurz das Logo ohne Bewegung. | Kaltstart erkennt die Seite über `sessionStorage` (ist nach dem Beenden der App leer). |
| **E4** | Wie lange? | **Freigegeben 14.12.2026 nach der Vorschau: 5,5 Sekunden** (Logo 0–1,15 s · Claim 1,0–2,45 s · Kategorien ab 2,25 s im Abstand von 0,5 s · Ausblenden 5,0–5,5 s), Kategorien nebeneinander, Symbole Gold. Ursprünglicher Vorschlag: etwa **2,2 Sekunden**: Logo (0–0,4 s) → „Dein persönlicher Stadtguide“ (bis 0,9 s) → fünf Kategorien nacheinander mit kleinem Hüpfer des Symbols (bis 2,0 s) → Ausblenden (0,2 s). | Kürzer wirkt hektisch, länger nervt beim täglichen Öffnen. Die Animation deckt nebenbei das bekannte Nachrutschen der Kopfzeile (~1,5 s auf iOS) ab. |
| **E5** | Und der native Startbildschirm? | Mit dem nächsten App-Release (zusammen mit dem Icon) **kürzer** (etwa 0,5 statt 1,5 s) und mit genau dem Logo-Bild, mit dem die Animation beginnt → nahtloser Übergang. Bis dahin: Animation startet erst, wenn der Startbildschirm weg ist. | Sonst laufen 1,5 s Standbild + 2,2 s Animation hintereinander. Die feste Dauer (statt Ausblenden durch die Website) bleibt, wegen der Fehlerseite (App-Plan Nr. 76). |
| **E6** | Auch auf der Website? | **Nein**, jedenfalls nicht als Vorspann vor dem Inhalt. Höchstens später eine kleine Animation im Kopfbereich, die nichts verdeckt. | Wer über Google kommt, will sofort das Event sehen. Ein Vorspann verschlechtert die Ladezeit-Werte (Core Web Vitals: LCP), die Google bewertet, und nervt wiederkehrende Besucher. In der App ist ein Start-Moment dagegen üblich. |
| **E7** | Fußzeile in der App? | **Ausblenden.** Die Pflichtlinks (Impressum, Datenschutz, Kontakt, Über uns) und Instagram/Facebook kommen in der App auf die Profil-Seite in einen Abschnitt „Über dies.das“, dazu die App-Version. | Apps haben keine Fußzeile; Navigation läuft über die Tab-Leiste. Datenschutzerklärung und Impressum müssen in der App erreichbar bleiben (Apple 5.1.1, Impressumspflicht). |
| **E8** | Weitere Unterschiede App ↔ Website (alles nur unter `html[data-app]`, Website unverändert) | Siehe Abschnitt 2, je Punkt **ja/nein** durch den Auftraggeber. | Apple prüft bei Web-Apps besonders, ob sie sich wie eine App anfühlen (Richtlinie 4.2 „Minimum Functionality“) – jeder Punkt hilft auch bei der Prüfung. |
| **E9** | Konto-Hinweis: Form | Ein **Hinweis-Blatt von unten** (kein Vollbild-Popup), mit „Account erstellen“, „Ich habe schon einen“ (Anmelden) und „Später“. Schließen per Wischen oder Tippen daneben. | Blockiert nichts, wirkt wie in nativen Apps. Apple erlaubt Hinweise auf ein Konto, solange man die App ohne Konto nutzen kann (5.1.1). |
| **E10** | Konto-Hinweis: wann | Nur in der App, nur wenn **nicht angemeldet** und Konten aktiv. Zum ersten Mal beim ersten Start **direkt nach der Startanimation**, danach frühestens **28 Tage** nach dem letzten Mal. Nicht beim Start über einen Link oder eine Mitteilung, nie zweimal in einer Sitzung, nie gleichzeitig mit einem anderen Hinweis (z. B. später der Push-Frage). | Merker in `localStorage` (Datum der letzten Anzeige), kein Server nötig. |
| **E11** | Konto-Hinweis: Text (**freigegeben 15.12.2026**, Punkt „Erinnerung“ erst mit Push; dritter Vorteil „Tickets noch einfacher kaufen“ und Gestaltung Variante G vom Auftraggeber am 15.12.2026 ergänzt) | Überschrift „Düsseldorf noch persönlicher“, Unterzeile „mit deinem eigenen Account – kostenlos“, drei Vorteile mit Symbol: Merkliste auf all deinen Geräten · Tipps nach deinen Interessen · Erinnerung an deine Events (sobald Push live ist). Endgültiger Text durch den Auftraggeber. | Vorteile statt Aufforderung, passend zur Tonalität (du, locker, kein Clickbait). |

## 2. Vorschläge: Was die App anders macht als die Website (E8)

Spalte **Wo**: *App* = nur unter `html[data-app]`, der Browser sieht nichts; *beide* = sinnvoll auch für die mobile
Website im Browser (dann ein normaler Website-Deploy für alle). Alles ohne App-Release, außer wo „Release“ steht.

| Nr. | Vorschlag | Nutzen | Wo | Empfehlung |
|---|---|---|---|---|
| U1 | Fußzeile weg, Pflichtlinks auf die Profil-Seite (E7) | App-typisch, weniger Scrollen | App | **ja** |
| U2 | Brotkrumen-Navigation („Start / Musik / …“) ausblenden | Website-/SEO-Element; die App hat Zurück-Pfeil und Tab-Leiste | App | **ja** |
| U3 | Kein Markieren und kein Lang-Drücken-Menü auf Bedienelementen (Tab-Leiste, Knöpfe, Kacheln, Bilder); Beschreibungstexte bleiben markierbar | fühlt sich nicht mehr wie eine Webseite an | App | **ja** |
| U4 | Keine graue/blaue Tipp-Hervorhebung, dafür kurzes Eindrücken der Knöpfe | sichtbare Rückmeldung beim Antippen | beide | **ja** |
| U5 | Kein heller Rand beim Überscrollen (Hintergrund passend zum Design) | im dunklen Design sonst ein weißer Blitz, auch in Safari | beide | **ja** |
| U6 | Eingabefelder mindestens 16 px Schrift | iOS zoomt sonst beim Antippen hinein – in Safari genauso | beide | **ja** |
| U7 | Dünner Ladebalken oben beim Seitenwechsel | zeigt, dass etwas passiert; im Handy-Browser bei schwachem Netz ebenso hilfreich | beide | **ja** |
| U8 | Hinweise „Newsletter“/„App herunterladen“ in der App ausblenden bzw. durch Push ersetzen (ab Schritt 5) | in der App überflüssig | App | ja für Store-Hinweis (A15); **Newsletter-Box bleibt in der App (Auftraggeber 15.12.2026)** · **Merkregel (Auftraggeber 15.12.2026):** Jeder künftige Hinweis „App herunterladen“/Store-Abzeichen auf der Website bekommt die Klasse `nur-browser` und erscheint in der App nie. |
| U9 | Kopfzeile in der App schlanker | mehr Platz für Inhalt | App | **prüfen** nach dem iPhone-Test |
| U10 | Ziehen zum Aktualisieren | Standard in Apps | App | **später** (Release) |
| U11 | Leichtes Vibrieren beim Merken | wertig | App | **später** (Release) |
| U12 | Bewertungsabfrage im Store nach einigen Wochen | mehr Bewertungen | App | **später** (Release) |

Startanimation (E2–E6) und Konto-Hinweis (E9–E11): **nur App**. Für die Website empfiehlt Claude beides nicht als
Vorspann bzw. Popup (Ladezeit, Google-Bewertung, wiederkehrende Besucher); ein Konto-Hinweis im Browser wäre ein eigenes
Thema (z. B. nach dem dritten Merken).

## 2a. Befunde der Geräteprüfung (Xiaomi, 14.12.2026)

Nummern wie im Prüfprotokoll (`docs/app-pruefprotokoll-schritt4-2026-12-14.md`). Ursachen von Claude im Code bzw. in einer
nachgestellten Android-Ansicht (Chrome, 400 px, `data-app`, Rand 38 px) bestätigt.

| Nr. | Befund | Ursache | Korrektur | Wo | Release? | Bereich |
|---|---|---|---|---|---|---|
| 6 | Kopfzeile springt nicht | Auf Android kommt der Rand sofort an; das Nachrutschen war ein iOS-Effekt (seit 14.12. behoben, Rest ~1,5 s nur iOS) | keine; die Startanimation deckt den iOS-Rest ab | – | – | App |
| 7a | Guides (und Seiten danach): Lücke zwischen Kopfzeile und Leiste EVENTS/GUIDES, Leiste deckt den Anfang des Inhalts ab | Auf Guide-Seiten ist die Leiste nicht klebend (`position: relative`); die App-Regel `top: Rand` verschiebt sie dann um die Höhe der Statusleiste nach unten | App-Regel nur für klebende Leisten (auf Guide-Seiten `top: 0`) | App | nein | App |
| 7b | Nach einem Guide klebt die Leiste EVENTS/GUIDES auf anderen Seiten (z. B. Musik) nicht mehr | Next hält die zuletzt besuchte Seite unsichtbar im Speicher; die Regel `body:has(.gd-seite)` greift dadurch auch auf der nächsten Seite | Regel nur für die sichtbare Guide-Seite | **beide** (auch Browser betroffen) | nein | Website/Guides |
| 12 | Passwort-Reset öffnet den Browser | **so gewollt** (Token-Links immer im Browser, App-Plan 3.2) – Punkt erfüllt | – | – | – | – |
| 15/16 | Fehlerseite zeigt „dies.das.düsseldorf“ als Text | Fehlerseite liegt in der App selbst (`app/www/fehler.html`), ohne Logo | Wortmarke als eingebettetes SVG (keine externe Datei, wirkt offline) | App | **ja** (mit Schritt 2) | App |
| 17a | WhatsApp öffnet das Teilen-Menü statt WhatsApp | In der App nutzt jeder Teilen-Knopf das Teilen-Menü | In der App `wa.me`-Link über das System öffnen → WhatsApp direkt (im Browser ist es schon so) | App | nein | App |
| 17b | Instagram öffnet das Teilen-Menü | Instagram bietet keinen Weg, einen Link direkt zu teilen (kein Web-Link wie `wa.me`); Teilen in die Story geht nur mit Meta-SDK in der App und einer Meta-App-ID | bleibt beim Teilen-Menü (dort Instagram → Direct oder Story); Story-Teilen mit Bild **später** (Release, Social-Plan) | beide | später | App/Social |
| 17c | „Link kopieren“ → „Kopiert!“ ändert die Knopfbreite | Breite hängt am Text | Knopf behält die Breite von „Link kopieren“ (beide Texte übereinander, einer unsichtbar) | **beide** | nein | Website |
| 19 | Android-Navigationstasten liegen über den Tab-Symbolen; oben in der Tab-Leiste zu knapp | Tab-Leiste ist fest 76 px hoch, der untere Rand (Gestenleiste/Tasten, iOS Home-Balken) wird *innerhalb* dieser 76 px abgezogen | Höhe = 76 px **plus** unterer Rand; Punkt unter dem aktiven Tab weg (aktiver Tab bleibt fett + gefülltes Symbol); 5 px mehr Luft oben | **beide** (im Browser ist der Rand 0, also keine Änderung der Höhe; Punkt/Abstand gleich auf allen Handys) | nein | Website |
| 22 | „Daten herunterladen“ springt in den Browser und zurück in die App | `/im-browser` leitet auf `/konto/datenschutz` um; das ist ein App-Link, Android holt deshalb die App zurück | eigener Browser-Pfad (z. B. `/datenauskunft`, zeigt dieselbe Seite, ist kein App-Link; in der iOS-Liste ausgeschlossen) | App | nein | App |
| G1 | Spielplätze (und andere Guides): nach „Zurück“ steht man oben in der Liste aller 347 Einträge | Die Liste lädt immer alle Einträge (Seite ≈ 52.000 px hoch, ~700 Links); die Scroll-Position geht beim Zurück verloren | zuerst ~24 Einträge, weitere beim Scrollen bzw. „Mehr anzeigen“; beim Zurück an dieselbe Stelle | **beide** | nein | **Guide-Sitzungen** (Spielplatz/Orte) |
| G2 | Karte: Infos eines Pins weit oben werden abgeschnitten, man kann nicht weiter nach oben | Das Info-Fenster steht immer über dem Pin und wird am Kartenrand abgeschnitten | Karte so verschieben, dass das Fenster ganz sichtbar ist (bzw. unter dem Pin anzeigen, wenn oben kein Platz) | **beide** | nein | **Guide-Sitzungen** |

## 2b. Navigation: klebende Leisten (Website und App, freigegeben 15.12.2026)

Wunsch des Auftraggebers: am Desktop immer Zugang zu Events **und** Guides, am Handy immer die Zeile EVENTS/GUIDES.
Claudes Einwände (Kategorien am Desktop, Höhe auf Guide-Seiten am Handy) sind in N2 und N4 gelöst; freigegeben „wie
empfohlen“.

| Nr. | Entscheidung |
|---|---|
| **N1** | **Desktop (ab 1200 px):** Die Kopfzeile (Logo, Events ▾, Guides ▾, Magazin, Suche, Konto; 72 px) klebt oben. Die Chip-Leiste der Kategorien rollt mit weg. |
| **N2** | Das Menü **Events ▾** der Kopfzeile bekommt eine zweite Spalte mit allen Kategorien, damit sie auch weit unten einen Klick entfernt sind. |
| **N3** | Desktop: Die klebenden Guide-Leisten (goldene Empfehlungsleiste, Filterleiste) und seitliche Spalten (Detail, Konto-Navigation) setzen sich unter die Kopfzeile; Sprungmarken landen nicht darunter. |
| **N4** | **Handy (unter 1200 px):** Die Leiste EVENTS/GUIDES klebt überall, auch auf Guide-Seiten (beim Scrollen eingeklappt auf die zwei Wörter). Die Guide-Filterleiste setzt sich darunter. Die goldene Empfehlungsleiste rollt am Handy mit weg (sonst drei Leisten, rund 240 px in der App). |
| **N5** | App: gleiche Regeln, dazu der obere Rand (Statusleiste); die Sonderregel für Guide-Seiten aus Befund 7a entfällt. |

## 2c. Kleine Website-Wünsche (Auftraggeber 15.12.2026, hier gebaut)

| Nr. | Wunsch | Umsetzung |
|---|---|---|
| W1 | Spielplätze: kompakte Filterleiste beim Scrollen wie bei Restaurants/Kneipen (Website und App) | `GuideSticky` in `app/guides/spielplaetze/page.tsx`: Alter als Tabs, aktive Art/Ausstattung/Extras/Stadtteile als Chips mit ×, Sortierung |
| W2 | `/guides`: „33 Clubs“ statt „33 Tipps“ | `lib/guide-hubs.ts`, Einheit „Clubs“ |
| W3 | Startseite: In Safari (iPhone eines Kollegen) rotiert das goldene Wort nicht | Nicht nachstellbar (keine WebKit-Engine hier). Mögliche Ursachen: „Bewegung reduzieren“ an (dann bleibt es absichtlich bei „heute“) oder iOS älter als 16.4 (Next.js 16 unterstützt ältere Safari nicht, dann läuft kein Skript der Seite). Klärung über das Gerät; schlimmster Fall laut Auftraggeber: „heute“ steht fest. |
| W4 | Gewählter Tag steht fest im Claim | `claimZeitraum()` in `lib/datum.ts`, schon im Server-HTML: morgen → „morgen“, bis 6 Tage → Wochentag, danach „am 22.12.“; Wochenende „am Wochenende“, Woche „diese Woche“, eigener Zeitraum „vom … bis …“. Heute: Rotation wie bisher, ab „heute“. |

## 2d. Navigation in den Guides (Website und App, freigegeben 15.12.2026)

| Nr. | Entscheidung |
|---|---|
| **G1** | „Guides“ = alle Seiten unter `/guides/…` (Übersicht, Guide-Listen, Detailseiten). Veranstaltungsorte und Stadtteile bleiben Events. |
| **G2** | **Handy:** Die Leiste EVENTS/GUIDES behält ihre Reihenfolge, steht in den Guides aber beim Öffnen auf dem Guides-Teil (Events per Wisch nach links). Beim ersten Laden setzt ein kleines Skript direkt nach der Leiste die Position vor dem Zeichnen (kein Sprung); beim Wechsel zwischen Events und Guides gleitet sie dorthin. |
| **G3** | **Desktop:** Auf Guide-Seiten zeigt die zweite Zeile die Guide-Kacheln mit Anzahl statt der Kategorien, schon im Server-HTML (Marker im Segment-Layout `app/guides/layout.tsx`, CSS `:has`). Events bleiben über „Events ▾“ in der klebenden Kopfzeile erreichbar. |

## 2e. Schwebende Tab-Leiste (Auftraggeber 16.12.2026, Variante C – live seit 16.12.2026)

Anlass: Auf dem iPhone sitzt die Tab-Leiste zu hoch (76 px Leiste **plus** 34 px Rand für den Home-Balken, Befund 19
hatte den Rand für die Android-Tasten nach außen gelegt). Wunsch: eine schwebende Leiste wie bei Instagram, mit Luft zu
den Seiten, halbtransparent mit Weichzeichner. Mockups: `docs/mockups/tabbar-schwebend-2026-12-16.html` (erster Entwurf)
und `docs/mockups/tabbar-varianten-2026-12-16.html` (Varianten A–F, gewählt **C**).

| Nr. | Entscheidung |
|---|---|
| **T1** | **Wo:** App **und** mobile Website (unter 768 px) gleich, nur die Lage unten unterscheidet sich (T4). Entschieden vom Auftraggeber am 16.12.2026. |
| **T2** | **Form (Variante C):** Pille, links/rechts 12 px Abstand, 58 px hoch, Radius 29 px, Innenabstand 4 px/6 px, fünf gleich breite Tabs, Beschriftung bleibt (10,5 px). Kein Hintergrund hinter dem aktiven Tab. |
| **T3** | **Farben und Glas:** Hell: Hintergrund `rgba(255,255,255,.74)`, Rand `rgba(27,37,64,.08)`, Schatten `0 8px 28px rgba(27,37,64,.18)`; inaktiv `#6b7488`, aktiv `#1b2540` fett mit gefülltem Symbol und goldenem Strich (28 × 3 px, `--ddd-gold`) an der Oberkante. Dunkel: Hintergrund Navy `rgba(27,37,64,.78)` (wie Variante B), sonst wie C: Rand `rgba(255,255,255,.09)`, inaktiv `#a0aec0`, aktiv `#f7f8fa`, Strich Gold. Weichzeichner `backdrop-filter: blur(20px) saturate(180%)` (mit `-webkit-`), die Seite scheint durch. Ohne Unterstützung von `backdrop-filter` oder mit `prefers-reduced-transparency: reduce`: deckender Hintergrund (Hell `--ddd-surface`, Dunkel `#1b2540`). |
| **T4** | **Lage unten:** iOS-App (`html[data-app="ios"]`): fest **20 px** über der Unterkante, der Home-Balken liegt frei darunter (kein Sicherheitsbereich mehr). Android-App und Browser: **10 px über dem unteren Rand** (`calc(env(safe-area-inset-bottom, 0px) + 10px)`), also über den Android-Tasten oder der Gestenleiste; im Browser ist der Rand meist 0. |
| **T5** | **Abhängige Abstände über eine Variable:** neue CSS-Variablen `--leiste-platz` (Höhe der Leiste + Abstand unten + Luft) statt der festen 76 px in `main` (Abstand unten), `.fuss` (Fußzeile) und `.merk-hinweis` (Hinweis nach dem Merken, heute `88px`); dazu prüfen, was sonst unten fest sitzt (Filter-Blätter `.filter-dd .popover`, `.bottom-sheet`, Cookie-Banner, Startanimation, Konto-Blatt). |
| **T6** | **Unverändert:** Tabs, Ziele, `aria-current`, Gast/Konto-Leiste, Wischgeste und Kurz-Druck-Animation, Ausblenden ab 768 px. Tippflächen bleiben ≥ 44 px (je Tab etwa 70 × 50 px). |
| **T7** | **Kein App-Build nötig:** reine Website-Änderung, wirkt in der installierten App nach dem Deploy. |

**Abnahme 2e:** Mockup-Werte im Browser (Pixel-Maße, hell/dunkel); im iOS-Simulator (`app-simulator.yml`) Leiste 20 px
über der Unterkante, Home-Balken frei, nichts Wichtiges verdeckt; auf dem Xiaomi über den Tasten; auf dem iPhone durch den
Auftraggeber; Fußzeile, Merken-Hinweis und Filter-Blätter nicht verdeckt; Safari/Chrome mobil (je nach T1).

**Rückweg:** normaler Website-Deploy. Der Schalter `TABLEISTE_SCHWEBEND` ist seit 16.12.2026 entfernt (Historie);
die alte Leiste gibt es nur noch über einen Revert von `277dc11` in Git (Cursor-Prüfung 10, Befund 3).

## 2f. Rundgang durch die App (Auftraggeber 16.12.2026, nach Entwurf freigegeben)

Wunsch: eine interaktive Ersteinführung („was kann die App, wo finde ich was“), nur einmal beim ersten Öffnen, am Ende der
Konto-Hinweis wie bisher; außerdem aus dem Profil startbar, als erster Punkt unter „Über dies.das“. Entwurf zum
Durchklicken: `docs/mockups/app-rundgang-2026-12-16.html` (Auftraggeber: „danach kann das so in die App gepusht werden.
Vor dem Publish bitte einmal Check durch Cursor“).

| Nr. | Entscheidung |
|---|---|
| **R1** | **Wann:** nur in der App, nur beim Kaltstart **nach der Startanimation**, nur auf der Startseite `/` und unter 1200 px. Einmal je Gerät: Merker `ddd_rundgang` in `localStorage` wird beim Start des Rundgangs gesetzt (ein Abbruch zeigt ihn nicht erneut). Gilt auch für schon installierte Apps: Sie sehen ihn einmal beim nächsten Kaltstart. Kein Rundgang beim Start über einen Link oder eine Mitteilung (dann gibt es auch keine Animation). Gesperrter `localStorage`: kein Rundgang. |
| **R2** | **Ablauf erster Start:** Startanimation → Willkommen (Navy, schwebende Kreise, „Schön, dass du da bist!“, „Rundgang starten“ / „Überspringen“) → sechs Stationen → Konto-Hinweis nach den bisherigen Regeln (E9–E11; nicht angemeldet, Konten aktiv, 28 Tage). Auch nach „Überspringen“ kommt der Konto-Hinweis. |
| **R3** | **Stationen** (Texte wie im Entwurf, Station 6 mit dem Satz des Auftraggebers): 1 Tage (`.datumsleiste-rahmen`), 2 Kategorien mit Wischen zu den Guides (`#katleiste .katleiste__inner`), 3 Herz der ersten sichtbaren Event-Karte (`main .herz`, nicht in `[inert]`), 4 Lupe im Kopf (`.kopf a[aria-label="Suche"]`), 5 Tab-Leiste Start bis Merkliste, 6 Profil-Tab. Fehlt ein Ziel auf der Seite (z. B. keine Karte mit Herz), wird die Station übersprungen. |
| **R4** | **Darstellung:** Abdunklung als SVG-Maske mit Loch (75 % `#05080e`), goldener Rahmen mit Puls um das Ziel, Blase (Fläche `--ddd-surface`, hell und dunkel) mit „n von 6“, Punkten, „Überspringen“, „Zurück“, „Weiter“ (letzte Station: „Los geht's“ bzw. „Fertig“). Die Blase sitzt unter dem Ziel, wenn es in der oberen Hälfte liegt, sonst darüber; Pfeil zeigt auf das Ziel. Ziele außerhalb des Blicks werden ins Bild gescrollt, Lage folgt Scrollen und Drehen. `prefers-reduced-motion`: ohne Gleiten und Puls. |
| **R5** | **Bedienen:** Nur Station 2 (Leiste wischen) und 3 (Herz) sind im Loch bedienbar; Tippen aufs Herz geht nach kurzer Pause von selbst weiter; in der Leiste darf man beliebig hin und her wischen, weiter nur mit „Weiter“ (geändert 16.12. nach der Geräteabnahme, siehe Historie). Das Herz merkt das Event wirklich. Bei allen anderen Stationen und außerhalb des Lochs sperrt eine Fläche jedes Tippen (kein Seitenwechsel mitten im Rundgang). Escape = Überspringen, Fokus liegt auf „Weiter“, die Blase ist `role="dialog"` mit `aria-modal`. |
| **R6** | **Aus dem Profil:** In „Über dies.das“ (`components/app-ueber.tsx`, nur App) als **erster** Punkt „Rundgang durch die App“. Tippen merkt den Wunsch in `sessionStorage` und wechselt auf `/`; dort startet der Rundgang mit Willkommen, aber **ohne** Konto-Hinweis. Am Ende zurück nach `/konto` mit kurzem Hinweis „Das war's! Den Rundgang findest du jederzeit hier im Profil.“ (4 s). |
| **R7** | **Schalter** `APP_RUNDGANG` in `web/lib/schalter.ts` (an zum Deploy). Aus: kein Rundgang, kein Punkt im Profil, Konto-Hinweis wie bisher direkt nach der Animation. |
| **R8** | **Kein App-Build nötig:** reine Website-Änderung, wirkt in der installierten App nach dem Deploy. |

**Abnahme 2f:** Lokal mit App-Kennung im User-Agent: erster Kaltstart zeigt Animation → Willkommen → 6 Stationen → Konto-Hinweis;
zweiter Kaltstart nur Animation (und Konto-Hinweis nur nach 28 Tagen); Profil → „Rundgang durch die App“ → Rundgang ohne
Konto-Hinweis → zurück im Profil mit Hinweis; Überspringen an jeder Stelle; hell/dunkel; im Browser nichts davon (kein Punkt,
kein Rundgang). Danach auf Xiaomi und iPhone durch den Auftraggeber.

## 3. Schritte

| Schritt | Inhalt | Release? | Ergebnis |
|---|---|---|---|
| **0** | Befunde 7a, 7b, 17a, 17c, 19, 22 aus Abschnitt 2a (klein, unabhängig von den Wünschen) | nein, Website-Deploy mit OK | Leisten, Tab-Leiste, Teilen, Datenauskunft auf dem Xiaomi wieder geprüft |
| **1** | Startanimation (E2–E4), App-Unterschiede U1–U8 nach Auswahl, Konto-Hinweis (E9–E11). Tests (Kaltstart-Erkennung, 28-Tage-Regel, nicht bei Link-Start, nicht angemeldet). Prüfung im iOS-Simulator (`app-simulator.yml`, Bildschirmfotos und kurzes Video der Animation), Xiaomi durch den Auftraggeber | nein, Website-Deploy mit OK | App startet mit Animation, ohne Fußzeile, Hinweis beim ersten Start |
| **2** | Neues Icon (E1), kürzerer, passender nativer Startbildschirm (E5) und Logo auf der Fehlerseite (Befund 15/16), Lauf `app.yml` „beide“ → Build 4, interner Test/TestFlight | **ja** | neues Icon auf beiden Geräten, nahtloser Übergang Startbildschirm → Animation |

Reihenfolge: Schritt 1 kann sofort nach Freigabe gebaut werden, unabhängig vom iPhone. Schritt 2, sobald das neue Icon
feststeht; das iPhone ist dafür nicht nötig (der Simulator zeigt Icon und Übergang).

**Abnahme 1:** Im Simulator und auf dem Xiaomi: Animation beim Kaltstart, nicht nach Zurückholen aus dem Hintergrund,
nicht beim Start über einen Link; Antippen überspringt; keine Fußzeile, Pflichtlinks auf der Profil-Seite; Konto-Hinweis
beim ersten Start als Gast, nicht angemeldet, nicht ein zweites Mal am selben Tag; im Browser (Safari/Chrome) keine
Änderung. **Abnahme 2:** neues Icon auf Homescreen und in den Store-Testversionen; kein sichtbarer Sprung zwischen
Startbildschirm und Animation.

**Rückweg:** Schritt 1 ist ein normaler Website-Deploy und lässt sich mit dem nächsten Deploy zurücknehmen. Schritt 2:
alter Build bleibt im Store verfügbar, bis Build 4 freigegeben ist.

## 4. Historie
- 14.12.2026: Entwurf nach Wünschen des Auftraggebers (Claude).
- 14.12.2026: Befunde der Geräteprüfung auf dem Xiaomi (Abschnitt 2a), Spalte „Wo“ (nur App oder auch mobile Website), Schritt 0. G1/G2 gehören zu den Guide-Sitzungen.
- 14.12.2026: Startanimation als **Vorschau zur Abstimmung** (Branch `claude/app-startanimation-104d1d`, noch nicht eingebaut):
  `app/vorschau/startanimation.vorlage.html` (CSS/SVG, Logo aus den Pfaden der Wortmarke, Symbole aus der Icon-Schrift
  der Website), daraus erzeugt `node app/vorschau/bauen.mjs` die eigenständige `app/vorschau/startanimation.html` mit
  eingebetteten Schriften (≈ 2,8 MB, nicht eingecheckt). Drei Varianten (nebeneinander, untereinander, durchlaufend),
  Gold oder Kategoriefarben, hell/dunkel, iPhone/Android, Bewegung reduzieren, Tempo, natives Startbild davor. Einbau in
  `web/` erst nach Freigabe der Vorschau.
- 14.12.2026: Auftraggeber gibt die Vorschau frei: **Nebeneinander, Gold, 5,5 s** (E4 angepasst; Antippen überspringt).
  Vorlage steht auf diese Werte (`--f: 2.5`). Einbau, Tests und Simulator-Prüfung übernimmt die App-Sitzung.
- 14.12.2026: Startanimation in `web/` eingebaut (Branch `claude/fork-app-885097`, noch nicht live): Kopf-Skript setzt
  beim Kaltstart `html[data-start="warten"]` (Logo auf Navy als Abdeckung, nach 4 s spätestens weg),
  `components/startanimation.tsx` lädt nur dann die Animation (`startanimation-ebene.tsx` + CSS-Modul, Browser laden
  nichts nach), blendet beim Start den nativen Startbildschirm aus (SplashScreen.hide, kein Release nötig) und lässt die
  Animation bei einem App-Link-Start weg. Tests `web/tests/startanimation.test.tsx`. Offen: Simulator-Prüfung, Deploy.
- 14.12.2026: Schritt 0 gebaut (Auftraggeber: „Schritt 0 und neues Icon & Logo, alles gemeinsam deployen“): 7a/7b
  (Guide-Regel nur für die sichtbare Guide-Seite, App-Regel `top: 0` auf Guide-Seiten), 17a (WhatsApp in der App direkt
  über `wa.me`), 17c (Kopier-Knopf mit fester Breite), 19 (Tab-Leiste 76 px plus unterer Rand, ohne Punkt, 5 px Luft
  oben – gilt auch im Browser), 22 (`/datenauskunft` als Ziel von `/im-browser`, kein App-Link, in der iOS-Liste
  ausgeschlossen). Schritt 2 vorgezogen: neues Icon in alle App-Bilder (`app/werkzeuge/bilder_erzeugen.py`, auch
  Startbilder), Wortmarke als SVG auf der Fehlerseite. Kürzerer nativer Startbildschirm (E5) entfällt vorerst: Die
  Website blendet ihn beim Start der Animation selbst aus. Offen: Deploy, App-Build (Build 4), Prüfung auf den Geräten.
- 14.12.2026: Live (Deploy 49340405193, 2b2a1b8): Startanimation, Schritt 0, `/datenauskunft`, neue iOS-Link-Liste.
  App-Build `beide` 49340772623: Build 4 mit neuem Icon und Fehlerseiten-Logo, iOS nach App Store Connect, Android als
  Entwurf im internen Play-Test. Offen: Entwurf einführen, Prüfung auf den Geräten.
- 15.12.2026: Navigation (Abschnitt 2b, N1–N5) nach Rückfrage gebaut, Auftraggeber „Ja, wie empfohlen“: `--kleben-oben`
  in `globals.css` (unter 1200 px Leiste EVENTS/GUIDES 45 px, darüber Kopfzeile 72 px, jeweils plus `--app-oben`),
  Kopfzeile klebt am Desktop, Chip-Leiste rollt weg, Events-Menü mit zweiter Spalte „Kategorien“, am Handy klebt die
  Leiste auch auf Guide-Seiten, Empfehlungsleiste rollt am Handy weg; Sonderregel aus Befund 7a entfällt. Geprüft im
  Dev-Server (1400 px, 400 px, App-Ansicht mit Rand 38 px). Live seit 15.12. (Deploy 49503874891, live geprüft).
- 15.12.2026: Nachträgliche Cursor-Prüfung (`docs/cursor-pruefung-app-erlebnis-2026-12-15.md`): freigabefähig, keine
  hohen Befunde. Mittlere Befunde 1–3 eingearbeitet (Sticky-Spalten an `--kleben-oben`, globales `scroll-padding-top`,
  Filter-Sprung und kompakte Filterleiste der Guides unter den klebenden Leisten, jeder App-Link-Start ohne Animation).
- 15.12.2026: Cursor-Prüfung 2 der Nacharbeit (`docs/cursor-pruefung2-app-erlebnis-2026-12-15.md`): deploybereit,
  nur niedrige Befunde; 2 und 3 eingearbeitet (versteckte Seiten in der Guide-Filterleiste, Tests), 1 begründet offen.
- 15.12.2026: Nacharbeit beider Cursor-Prüfungen live (252108f, Deploy 49518005467); live geprüft: Filter-Sprung und
  kompakte Leiste unter EVENTS/GUIDES, `scroll-padding-top` 57 px am Handy.
- 15.12.2026: Website-Wünsche W1, W2, W4 (Abschnitt 2c) gebaut; Cursor-Prüfung 3 (`docs/cursor-pruefung3-app-erlebnis-2026-12-15.md`)
  deploybereit, Befunde 1–3 eingearbeitet (Wochenende am Sonntag, Tests, Alter-Tab abwählbar). W3 zurückgestellt bis zum
  Test auf dem iPhone des Auftraggebers.
- 15.12.2026: W1, W2, W4 live (3980da5, Deploy 49532235560); live geprüft: Claim „morgen“/„am Wochenende“/„heute“
  im Server-HTML, „33 Clubs“, kompakte Filterleiste auf den Spielplätzen.
- 15.12.2026: U1–U7 gebaut (Auftraggeber: „mit U1–U8 weitermachen“): U1 Fußzeile in der App aus, „Über dies.das“ mit
  Pflichtlinks, Social-Profilen und App-Version auf `/konto` (`components/app-ueber.tsx`, auch ohne Konten sichtbar);
  U2 Brotkrumen in der App aus (im HTML bleiben sie); U3 Bedienelemente/Bilder nicht markierbar, kein Lang-Drücken-Menü;
  U4 keine Tipp-Hervorhebung, Knöpfe drücken sich ein (Touch, beide); U5 Überscroll-Hintergrund = Seitenhintergrund
  (beide); U6 Eingabefelder ≥ 16 px auf Touch-Geräten (beide); U7 Ladebalken beim Seitenwechsel
  (`components/ladebalken.tsx`, beide). U8: Einen Store-Hinweis gibt es auf der Website noch nicht (kommt mit A15, dann
  mit `nur-browser`); Newsletter-Box in der App: Entscheidung des Auftraggebers offen. Noch nicht live.
- 15.12.2026: Cursor-Prüfung 4 (`docs/cursor-pruefung4-app-erlebnis-2026-12-15.md`) deploybereit; Befunde 1–2 behoben
  (Ladebalken bei Zurück nur bei Seitenwechsel, Tests), 3 bewusst belassen (U3). Merkregel Store-Hinweis → `nur-browser`
  in U8 eingetragen.
- 15.12.2026: U1–U7 live (5d28e1e, Deploy 49535481975, zusammen mit dem Hauptbranch-Stand „Deploy ohne Fehlerlücke“);
  live geprüft: „Über dies.das“ auf /konto, App-Regeln für Fußzeile/Brotkrumen/Cookie-Banner, Ladebalken- und Tipp-CSS.
- 15.12.2026: U8 entschieden: Newsletter-Box bleibt auch in der App (Auftraggeber „Nein, bleibt“). U1–U8 damit erledigt.
- 15.12.2026: **Guides-Navigation (2d, G1–G3) und Konto-Hinweis (E9–E11) gebaut** (a70b1d1, nicht deployt). Leiste am
  Handy startet in den Guides auf dem Guides-Teil (Skript `lib/leiste-skript.ts` direkt nach der Leiste, `GuideBereich`
  beim Wechsel), am Desktop Guide-Kacheln statt Kategorien (Marker in `app/guides/layout.tsx`, CSS `:has`). Konto-Hinweis:
  `components/konto-hinweis.tsx` (Blatt), Regeln in `lib/konto-hinweis.ts`, ausgelöst am Ende der Startanimation; Text wie
  freigegeben, ohne den Punkt „Erinnerung“ (kommt mit Push). Lokal geprüft (400 px und 1400 px, hell/dunkel, Wischen,
  Tippen daneben); 1.128 Tests grün. Cursor-Prüfung: Anhang E.
- 15.12.2026: Cursor-Prüfung 5 (`docs/cursor-pruefung5-app-erlebnis-2026-12-15.md`, deploybereit ja mit Nacharbeit)
  eingearbeitet: Leiste folgt dem sichtbaren Pfad (`LeisteBereich` statt `GuideBereich`), Fokusfalle im Konto-Blatt
  (Portal + `inert`), Escape-Hörer einmal gebunden. 1.135 Tests grün.
- 15.12.2026: **Guides-Navigation und Konto-Hinweis live** (1743e81, Deploy 49551735417). Live geprüft: Marker und
  Leisten-Skript auf `/guides/clubs`, kein Marker auf `/heute`, CSS für G3 und `.konto-blatt` ausgeliefert. Offen:
  Gerätecheck (Kaltstart als Gast: Blatt nach der Animation; Leiste in den Guides am Handy).
- 15.12.2026: Nachanpassung G3 (Auftraggeber): Guide-Pillen am Desktop nur so breit wie ihr Inhalt, Rest der Zeile frei;
  live mit 6c21846 (Deploy 49553281427).
- 15.12.2026: Konto-Hinweis wirkt dem Auftraggeber zu schlicht: Vorschau mit dem heutigen Stand (A) und vier Alternativen
  (B Navy & Gold, C Kategorie-Wolke, D Merkliste überall, E Goldband), gleicher freigegebener Text:
  `app/vorschau/konto-hinweis.vorlage.html` (`node app/vorschau/bauen.mjs konto-hinweis`). Auswahl durch den Auftraggeber offen.
- 15.12.2026: Auftraggeber wünscht einen Mix aus B und C → **Variante F** in der Vorschau: Gestaltung von B (Markenblau,
  Serifenschrift, „persönlicher“ in Gold), schwebende Kategorie-Kreise und Knöpfe von C („Ich habe schon einen –
  Anmelden“ als Textlink), dritter Vorteil **„Tickets noch einfacher kaufen“** (Textänderung zu E11 durch den
  Auftraggeber), als mittiges Popup mit 16 px Rand statt Blatt über die volle Breite. Einbau nach Freigabe von F.
- 15.12.2026: F nachgeschärft (Goldverläufe von oben rechts und unten links weit in die Fläche); **Variante G** zum
  Vergleich: Inhalt und Gestaltung wie F, aber als Blatt unten über die volle Breite (mit Griff). Wahl F oder G offen.
- 15.12.2026: **Auftraggeber wählt Variante G** → eingebaut in `components/konto-hinweis.tsx` und `globals.css`
  (`.konto-blatt…`): Markenblau mit Goldverläufen, schwebende Kategorie-Kreise (Farben aus `lib/kategorien.ts`) um ein
  goldenes Herz, Überschrift in DM Serif mit „persönlicher“ in Gold, drei Vorteile, „Account erstellen“ in Gold,
  „Ich habe schon einen – Anmelden“ als Textlink, „Später“. Bei „Bewegung reduzieren“ schweben die Kreise nicht.
- 15.12.2026: Cursor-Prüfung 6 (`docs/cursor-pruefung6-app-erlebnis-2026-12-15.md`, deploybereit ja mit Nacharbeit)
  eingearbeitet: Schließen wartet die Gleit-Animation ab (450 ms), niedrige Bildschirme gestaucht, Tippflächen 44 px.
- 15.12.2026: **Konto-Hinweis in Variante G live** (74d53da, Deploy 49569281054); CSS live bestätigt. Offen: Blick auf dem Gerät
  (Kaltstart als Gast).
- 16.12.2026: Abschnitt 2e (schwebende Tab-Leiste) nach Mockups, Variante C gewählt (Auftraggeber), dunkel mit Navy-Hintergrund aus B; T1 offen.
- 16.12.2026: T1 entschieden (App und Website), 2e gebaut (`bf5eab8`): `body[data-tableiste="schwebend"]` aus dem Schalter
  `TABLEISTE_SCHWEBEND` (`web/lib/schalter.ts`, `app/layout.tsx`), CSS in `app/globals.css` (Abschnitt „Schwebende Tab-Leiste“)
  mit `--leiste-hoehe`/`--leiste-unten`/`--leiste-platz`; `main`, `.fuss`, `.merk-hinweis` richten sich danach (Desktop
  unverändert). Lokal geprüft (375 × 812): Browser 12/12/10 px, 58 px hoch; iOS-App (`data-app="ios"`) 20 px über der
  Unterkante; dunkel Navy-Glas, inaktiv `#a0aec0`, aktiv `#f7f8fa`, Goldstrich 28 px; letzter Inhalt 24 px über der Leiste.
  Web-Tests 1.161 grün. Wartet auf Cursor (Anhang G).
- 16.12.2026: Cursor-Prüfung 7 (`docs/cursor-pruefung7-app-erlebnis-2026-12-16.md`): deploybereit ja, zwei geringe
  Befunde eingearbeitet (`072f850`: dunkler Schatten wie Mockup; Sheets/Cookie-Banner bewusst über der Leiste,
  kommentiert). **Live seit 16.12.** (Lauf 49769178219, Auftraggeber: „bitte einarbeiten, dann deploy“); live gemessen
  (375 × 812): 12/12/10 px, 58 px, Milchglas. Offen: Abnahme auf iPhone, Xiaomi und im Simulator (Abschnitt 2e).
- 16.12.2026: Auftraggeber (iPhone): „Verlauf“ unter der Leiste entfernen. Ursache war der weiche Schlagschatten aus T3
  (`0 8px 28px`, dunkel mit 45 % Schwarz), der in der iOS-App bis zur Unterkante reichte. Abweichung von T3/Variante C:
  hell nur noch eine feine Kante `0 1px 3px rgba(27,37,64,.08)`, dunkel kein Schatten (Rand genügt). Gilt für App und
  Browser. **Live seit 16.12.** (`c2d3837`, Lauf 49773099484, Auftraggeber: „Ja, deployen“), live nachgemessen.
- 16.12.2026: Auftraggeber (Xiaomi): auf `/kategorie/food` fehlt die Leiste beim Öffnen, kommt erst beim Scrollen und ist zu
  breit. Ursache (nicht die Leiste selbst): die Seite war 512 statt 375 px breit, weil ein langer Preistext in der
  Terminzeile (`.zeile .preis`, `white-space: nowrap`) nicht schrumpfte; Android vergrößert dann den Layout-Bereich, die
  feste Leiste wird mitverbreitert und sitzt 287 px unter dem sichtbaren Bereich. Probe über 32 Seiten (375 px): betroffen
  nur `/kategorie/food` und `/stadtteile` (726 px, auf dem Tablet 1.276 px; Grid-Spalten ohne `minmax(0, …)` wuchsen mit
  langen Terminzeilen). Behoben in `globals.css`: Preis kürzt mit „…“ (höchstens 30 % der Zeile), Stadtteil-Raster und
  Bezirke mit `minmax(0, 1fr)`. Bestand schon vor der neuen Leiste (alte Leiste: Profil-Tab abgeschnitten).
- 16.12.2026: **G2 (Karte, Info-Fenster oben abgeschnitten) hier behoben**, Auftraggeber: „immer noch nicht wirklich gelöst“
  (Android und iOS). Live nachgestellt (Restaurants & Cafés, 375 px, Karte 406 px, Fenster 222 px): Pin in der Mitte
  10 px, oberster Pin 177 px abgeschnitten. Ursachen: Fenster fest über dem Pin; auf der Stadt-Übersicht stößt die Karte
  an `maxBounds` und lässt sich nicht verschieben; klebende Leisten können den oberen Kartenteil verdecken. Lösung in
  `components/guide-karte.tsx` (gilt für alle Guide-Karten): Tippen auf einen Pin zoomt auf mindestens Stufe 13; MapLibre
  wählt die Seite des Fensters selbst (über/unter/neben dem Pin, Abstände je Seite); nach der Bewegung und nach dem
  Bildladen schiebt `popupInSicht` die Karte um den Rest, oben gerechnet ab der Unterkante klebender Leisten. Spitze in
  allen Richtungen in Flächenfarbe (`globals.css`). Lokal mit Live-Daten geprüft (Pin oben/Mitte/unten/links/rechts,
  Fenster bis 348 px, Karte halb unter den Leisten): Fenster immer ganz sichtbar, mindestens 8 px Rand.
- 16.12.2026: Cursor-Prüfung 8 (`docs/cursor-pruefung8-app-erlebnis-2026-12-16.md`, Anhang H): deploybereit ja, drei
  geringe Befunde; Befund 1 umgesetzt (zweite Sichtprüfung nach `panBy`), 2 und 3 ohne Änderung (begründet im Bericht).
  **Live seit 16.12.** (`ed4f866`, Lauf 49784988296, Auftraggeber: „bitte einarbeiten dann deploy“). Live gemessen (375 px):
  `/kategorie/food` und `/stadtteile` 375 px breit (Tablet 800 px: 800), oberster Pin auf Restaurants & Cafés: Fenster
  222 px ganz sichtbar, 8 px unter den klebenden Leisten (vorher 177 px abgeschnitten). Offen: Abnahme auf Xiaomi und
  iPhone (auch Fenster unter/neben dem Pin und Spitze im dunklen Modus).
- 16.12.2026: **Abnahme auf Xiaomi und iPhone durch den Auftraggeber:** schwebende Tab-Leiste, Seitenbreite und G2 „schaut
  super aus“. Abschnitt 2e und G2 erledigt.
- 16.12.2026: **E5 neu entschieden** (Auftraggeber: „nur navy ohne logo … sowohl im browser als auch in der app“; iPhone
  zeigte ~1,5 s ein kleines Logo, dann die Animation): Bis die Animation startet, nur Navy. Website: Abdeckung
  `html[data-app][data-start="warten"]::after` ohne Wortmarke (`globals.css`). App: native Startbilder iOS
  (`Splash.imageset`) und Android (`drawable*/splash.png`) reines Navy, ab Android 12 leeres Symbol
  (`drawable/startbild_leer.xml`, `windowSplashScreenAnimatedIcon`), Werkzeug `app/werkzeuge/bilder_erzeugen.py` erzeugt
  es künftig so. Website-Teil per Deploy, App-Teil braucht Build 5 (`app.yml` „beide“).
- 16.12.2026: **Kacheln geben beim Antippen nach** (Auftraggeber: „bitte das verkleinern auf 98 % der Kacheln einbauen …
  in der Praxis testen“, Browser und App): in `@media (hover: none)` zu U4 `.karte, .kompakt, .kachel, .gd-karte,
  .cl-karte, .wm-startkarte, .mz-karte, .mzf-karte, .mzt-kachel` mit `scale(0.98)`, nicht bei Druck auf einen Knopf in
  der Kachel (`:not(:has(button:active))`, Merken-Herz). iPhone-Prüfliste sonst vollständig abgehakt (Auftraggeber).
- 16.12.2026: Website-Teil von E5 und Kachel-Druck **live** (`7a55669`, Lauf 49792924728; live im CSS `scale(.98)`, keine
  Wortmarke mehr in der Abdeckung). App-Build 5 (`app.yml` „beide“, Lauf 49793137048) **erfolgreich**: TestFlight und interner Play-Test (Entwurf).
- 16.12.2026: **Rundgang durch die App gebaut** (Abschnitt 2f, R1–R8; Auftraggeber nach dem Entwurf: „danach kann das so in
  die App gepusht werden. Vor dem Publish bitte einmal Check durch Cursor“; Station 6 mit seinem Satz „Wenn du ein
  persönliches Profil hast …“, Station 2 nach seiner Rückfrage auf Wischen korrigiert). Neu: `web/lib/rundgang.ts`,
  `web/components/rundgang.tsx`, `web/components/rundgang-link.tsx`, Anbindung in `startanimation.tsx` und
  `app-ueber.tsx`, Stile in `globals.css`, Schalter `APP_RUNDGANG`, Tests `web/tests/rundgang.test.ts`. Lokal mit
  App-Kennung (Playwright) geprüft: erster Kaltstart Animation → Willkommen → 6 Stationen (Wischen und Herz wirken, Tippen
  daneben ohne Wirkung) → Konto-Hinweis; zweiter Kaltstart ohne Rundgang; Profil → Rundgang ohne Konto-Hinweis → zurück ins
  Profil mit Hinweis; Browser ohne App-Kennung ohne Rundgang; Dunkelmodus. Befunde dabei behoben: In der App scrollt der
  Kopf mit, Station 4 scrollt deshalb nach oben; der Wechsel Profil → Start lädt die Seite neu, der Wunsch steht deshalb in
  `sessionStorage`. Web 1.171 Tests grün, tsc sauber. Cursor-Prüfung: Anhang I.
- 16.12.2026: **Cursor-Prüfung 9** (`docs/cursor-pruefung9-app-erlebnis-2026-12-16.md`, „deploybereit: nein“, ein mittlerer
  Befund): In Station 2 konnte ein Tipp auf eine Kategorie/einen Guide die Seite wechseln (R5) – jetzt abgefangen, nur
  Wischen bleibt. Dazu Tab-Fokus im Rundgang gehalten und der „Das war's!“-Hinweis nur noch im Profil; „Gemerkt!“ unter
  der Abdunklung bewusst gelassen (Begründung im Bericht, Abschnitt Einarbeitung). Auftraggeber: erst Cursor nachprüfen → Prompt Anhang I.2.
- 16.12.2026: **Cursor-Nachprüfung 9: „deploybereit: ja“** (keine neuen Befunde). **Rundgang live** (Deploy-Lauf
  49824727876, Commit 4348f50, erfolgreich). Live mit App-Kennung geprüft: Willkommen → 6 Stationen (Station 6 mit dem
  Satz des Auftraggebers) → Konto-Hinweis, Profil-Punkt „Rundgang durch die App“ an erster Stelle; im Browser weder
  Rundgang noch Profil-Punkt. Offen: Abnahme 2f auf iPhone und Xiaomi (vorher in der App-Datenspeicherung den Merker
  zurücksetzen bzw. den Rundgang aus dem Profil starten).
- 16.12.2026: **Geräteabnahme 2f** (Auftraggeber, iPhone und Xiaomi): „Rundgang klappt“, zwei Befunde: (1) Wischen in der
  Leiste sprang von selbst zur nächsten Station – gewünscht: beliebig hin und her, weiter nur mit „Weiter“; (2) Rahmen
  saß falsch – nach „Zurück“ zu Station 2 (beide Geräte) und beim Herz auf dem iPhone. Ursache (2): Die Kategorie-Leiste
  klappt beim Scrollen per Übergang auf/zu und verschiebt die Seite ohne Scroll-Ereignis; gemessen wurde nur bei
  Scrollen/Drehen. Behoben in `f5f9872`: Wisch-Weiter entfernt (R5 angepasst), Lage wird Bild für Bild nachgeführt (setzt nur
  bei Änderung). Lokal geprüft: dreimal hin und her gewischt → bleibt Station 2; Abweichung Rahmen–Ziel beim Herz und
  nach „Zurück“ 0 px (Gegenprobe live mit alter Fassung: Weitersprung und bis 354 px daneben). Cursor: Anhang I.3.
- 16.12.2026: **Cursor-Prüfung der Korrektur: „deploybereit: ja“** (ein geringer Hinweis: Übergang 0,4 s hinkt beim
  Auf-/Zuklappen der Leiste kurz hinterher – bewusst gelassen, beim Gerätetest ansehen). **Korrektur live** (Deploy-Lauf
  49834899097, Commit 48acc57). Live geprüft: dreimal gewischt → bleibt Station 2; Rahmen beim Herz und nach „Zurück“
  0 px daneben; Browser ohne Rundgang und ohne Profil-Punkt.
- 16.12.2026: **Abnahmen des Auftraggebers:** Rundgang auf iPhone und Xiaomi „getestet, alles sauber“ (Abnahme 2f
  erledigt); **W3** (Laufschrift der Startseite in Safari/iOS) „ebenfalls sauber“ – erledigt.
- 16.12.2026: **Schalter `TABLEISTE_SCHWEBEND` aufgeräumt** (Auftraggeber: „tabbleiste schwebend bitte aufräumen“): Die
  schwebende Leiste steht jetzt fest in den Grundregeln von `globals.css` (`.tabbar`, `main`, `.fuss`, `.merk-hinweis`,
  Variablen `--leiste-*` an `:root`), `body[data-tableiste]` und der Schalter sind weg. Vergleich der berechneten Werte
  lokal gegen live (iOS-App hell, Android-App dunkel, Browser): Lage, Farben, Glas, aktiver Strich, Abstände von Seite
  und Fußzeile identisch. Rückweg zur alten vollen Leiste nur noch über Git.

## Anhang A. Prompt für die Cursor-Prüfung (nachträglich, Stand live 15.12.2026)

Prüfe bitte die bereits live geschaltete Umsetzung im Repo `YannickFetsch89/dda`, Hauptbranch
`claude/setup-project-structure-5QNOf` (Stand `e9c25fc`). Grundlage ist `docs/plan-app-erlebnis-2026-12-14.md`
(Abschnitte 2a, 2b und Historie) und `CLAUDE.md`. Die Änderungen sind ohne Cursor-Prüfung deployt worden. Prüfe sie
deshalb gegen den Plan und auf Fehler. Ändere keinen Code, sondern schreibe einen Bericht nach
`docs/cursor-pruefung-app-erlebnis-2026-12-15.md` mit Befunden (Schwere hoch/mittel/niedrig, Datei:Zeile, Ursache,
Vorschlag) und am Ende einem Fazit „freigabefähig ja/nein“.

**Teil 1 – Navigation (Commit `e9c25fc`, Plan 2b, N1–N5):**
Dateien `web/app/globals.css`, `web/components/client.tsx` (`KopfMenue`, `KopfNav`, `LeisteVerhalten`),
`web/components/rahmen.tsx`.
1. Stimmt die Umsetzung mit N1–N5 überein? Ab 1200 px klebt `.kopf`, `.katleiste` rollt weg; unter 1200 px klebt
   `.katleiste` überall (auch auf Guide-Seiten), `.fb-leiste` rollt am Handy weg.
2. Ist `--kleben-oben` (45 px bzw. 72 px plus `--app-oben`) überall richtig eingesetzt: `.gd-sticky`,
   `.fb-leiste`, `.gd-seite--leiste .gd-sticky`, `.gd-detail__seite`, `.konto-nav`? Stimmen die angenommenen Höhen
   (eingeklappte Leiste 45 px, Kopf 72 px ab 1200 px, auch zwischen 1200 und 1379 px)? Was ist, wenn die Leiste am
   Handy oben noch **aufgeklappt** ist (höher als 45 px) und die Filterleiste schon erscheint?
3. Gibt es weitere klebende Elemente oder Sprungmarken (`scroll-margin-top`, `top:` in `position: sticky`, z. B.
   `.detail-seite` 96 px, `.stadtteil-raster` 90 px, `.mz-text h2`, `.bezirk`, `.sp-naehe`, `.os-gruppe`), die jetzt
   unter der klebenden Kopfzeile bzw. Leiste verschwinden? Fehlt ein globales `scroll-padding-top`?
4. z-index-Reihenfolge: `.kopf` 50, `.katleiste` 30 (aufgeklappt 45), `.gd-sticky` 40, `.fb-leiste` 41, Popover und
   Kopf-Menüs 60, Suchklappe 70, Dialoge, Cookie-Banner, Tab-Leiste der App. Überdeckt etwas etwas Falsches?
5. Klebende Kopfzeile am Desktop: bleiben die Suchklappe (`.kopf__suchklappe`, 1200–1599 px) und die Menüs
   Events/Guides nutzbar? Passt das zweispaltige Events-Menü in 1200 px Breite?
6. App (`html[data-app]`, `--app-oben`): Wurden durch das Entfernen der Regeln aus Befund 7a/7b und der App-Regel
   `html[data-app] .gd-seite--leiste .gd-sticky` Fälle verloren? Next.js hält zuletzt besuchte Seiten versteckt im DOM
   (`style="display: none"`): Gibt es noch Selektoren, die dadurch falsch greifen?
7. `LeisteVerhalten`: Einklappen setzt `position: sticky` voraus – stimmt das jetzt auf allen Seiten unter 1200 px?
8. Dark Mode, Barrierefreiheit (Menü per Tastatur, `aria`), kein Kategorie-Code im Browser-Bundle.

**Teil 2 – Startanimation und Schritt 0 (Commits `3a62c00`, `2b2a1b8`, Plan 2a und E4):**
Dateien `web/lib/app-kopf-skript.ts`, `web/lib/app.ts`, `web/components/startanimation*.{tsx,css}`,
`web/app/layout.tsx`, `web/app/globals.css` (Abdeckung `html[data-app][data-start="warten"]`, Tab-Leiste, Teilen),
`web/app/datenauskunft/page.tsx`, `web/components/konto-bereich.tsx`,
`web/public/.well-known/apple-app-site-association`, `app/www/fehler.html`.
1. Kann die Abdeckung (`data-start="warten"`) je hängen bleiben und die Seite verdecken (Skriptfehler, langsames
   Laden, Start über einen App-Link, Zurück-Navigation, `sessionStorage` gesperrt)? Greift der 4-s-Notausgang immer?
2. Erscheint die Animation wirklich nur in der App und nur beim Kaltstart, nie im Browser? Wird ihr Code im
   Browser geladen?
3. `/datenauskunft`: Ist sie weder Android-App-Link noch iOS-Universal-Link, und hat sie die gleichen robots-Regeln
   wie `/konto/datenschutz`?
4. Tab-Leiste (Höhe, Abstände `main`/`.fuss`), WhatsApp-Teilen in der App, Knopf „Link kopieren“ ohne
   Breitensprung.

Beachte: Tests (`cd web; npm test`) und Lint laufen grün; lokal fehlt die Supabase-Verbindung, `npm run build`
scheitert deshalb beim Vorrendern von `/ausblick` (bekannt, nicht Teil der Prüfung).

## Anhang B. Prompt für die Cursor-Prüfung der Nacharbeit (vor dem Deploy, 15.12.2026)

Prüfe bitte vor dem Deploy die Nacharbeit zur Cursor-Prüfung vom 15.12. im Repo `YannickFetsch89/dda`, Branch
`claude/fork-app-885097` (Stand `7d33cc6`; hole ihn mit `git fetch origin claude/fork-app-885097`). Zu prüfen ist der
Unterschied zum Live-Stand: `git diff e9c25fc..7d33cc6 -- web`. Grundlage: `docs/cursor-pruefung-app-erlebnis-2026-12-15.md`
(dein Bericht, unten Abschnitt „Einarbeitung“), `docs/plan-app-erlebnis-2026-12-14.md` (2b, E3) und `CLAUDE.md`.
Ändere keinen Code, sondern schreibe einen Bericht nach `docs/cursor-pruefung2-app-erlebnis-2026-12-15.md` mit Befunden
(Schwere hoch/mittel/niedrig, Datei:Zeile, Ursache, Vorschlag) und einem Fazit „deploybereit ja/nein“.

1. **Befund 1** (`web/app/globals.css`): `.detail-seite` und `.stadtteil-raster > :first-child` kleben jetzt unter
   `calc(var(--kleben-oben) + 24px)` bzw. `+ 18px`. Gleiche Werte wie vorher am Browser-Desktop (96/90 px)? Gelten die
   Regeln nur ab 1200 px, wo `--kleben-oben` 72 px ist?
2. **Befund 2** (`web/app/globals.css`): `html { scroll-padding-top: calc(var(--kleben-oben) + 12px) }`, die festen
   `scroll-margin-top` sind entfernt. Wirkt sich das ungewollt aus – auf Next.js-Navigation (Sprung nach oben),
   `scrollIntoView` in `datum-waehler.tsx`, `event-melden-form.tsx`, `guide-karte.tsx` (eigener Scroll-Container),
   Sprünge auf `/stadtteile#…`, Inhaltsverzeichnis im Magazin, Spielplatz „In der Nähe“, Ortsseiten-Gruppen? Fehlt auf
   Seiten mit klebender Guide-Filterleiste oder Empfehlungsleiste deren Höhe im Abstand?
3. **Guide-Filterleiste** (`web/components/guide-sticky.tsx`): Statt IntersectionObserver ein Scroll-Listener mit
   `requestAnimationFrame`; sichtbar, sobald die Unterkante der großen Filterleiste (`zielId`) die eigene `top`-Kante
   (aus `getComputedStyle`) erreicht. Der Knopf „Filter“ scrollt die große Leiste auf diese Kante minus 8 px.
   Prüfe: Aufräumen der Listener, Kosten beim Scrollen, `setState` bei jedem Frame (nur bei Wechsel?), versteckte
   Seiten im Next-Activity-Speicher (`display: none` → Rechteck 0), Größenwechsel über 1200 px, Seiten mit und ohne
   Empfehlungsleiste, späte `env(safe-area-inset-top)` in der App, Fokus und `inert`.
4. **Befund 3** (`web/lib/app.ts`, `web/components/startanimation.tsx`): `startUeberLink(roh)` ersetzt
   `startLinkFuehrtWeg` – jeder Start-Link auf die eigene Adresse überspringt die Animation. Liefert
   `App.getLaunchUrl` beim Start über das App-Symbol auf Android und iOS wirklich nichts, auch nach einem früheren
   Link-Start oder beim Zurückholen? Wird `startLinkFuehrtWeg` noch irgendwo gebraucht?
5. Tests (`web/tests/startanimation.test.tsx`) passend angepasst? Fehlt ein Test für die neue Logik der Filterleiste?

Beachte: `cd web; npm test` (1090 grün) und Lint laufen; lokal fehlt Supabase, `npm run build` scheitert beim
Vorrendern von `/ausblick` (bekannt, nicht Teil der Prüfung).

## Anhang C. Prompt für die Cursor-Prüfung der Website-Wünsche W1, W2, W4 (vor dem Deploy, 15.12.2026)

Prüfe bitte vor dem Deploy die Website-Wünsche W1, W2 und W4 aus `docs/plan-app-erlebnis-2026-12-14.md`, Abschnitt 2c,
im Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097` (Stand `d44062c`; holen mit
`git fetch origin claude/fork-app-885097`). Unterschied zum Live-Stand: `git diff 252108f..d44062c -- web`. W3
(Safari-Rotation) ist zurückgestellt und nicht Teil der Prüfung. Grundlage außerdem `CLAUDE.md`. Ändere keinen Code,
sondern schreibe einen Bericht nach `docs/cursor-pruefung3-app-erlebnis-2026-12-15.md` mit Befunden (Schwere
hoch/mittel/niedrig, Datei:Zeile, Ursache, Vorschlag) und einem Fazit „deploybereit ja/nein“.

1. **W1 Spielplätze** (`web/app/guides/spielplaetze/page.tsx`, `web/components/guide-sticky.tsx`): Die kompakte
   Filterleiste soll sich wie bei Restaurants/Kneipen verhalten. Stimmen die Links der Alter-Tabs und der Chips mit ×
   (Filter entfernen, übrige Filter und Sortierung bleiben erhalten; `filterHref`, `umschalten`)? Stimmt die Sortierung?
   Passt die Leiste zur Seite ohne goldene Empfehlungsleiste (Desktop `top`) und in der App? Bleiben Server-HTML,
   Suspense-Grenze und Canonical/robots der Seite unverändert? Leere Daten (0 Spielplätze)?
2. **W2** (`web/lib/guide-hubs.ts`): Einheit „Clubs“ – passt das überall, wo `einheit` verwendet wird (auch Einzahl
   bei 1, Texte in Metadaten, JSON-LD)?
3. **W4 Claim** (`web/lib/datum.ts` `claimZeitraum`, `web/components/client.tsx` `ClaimWort`, `web/app/page.tsx`):
   Regeln: heute → `null` (Rotation wie bisher, ab „heute“), morgen → „morgen“, 2–6 Tage → Wochentag, ab 7 Tagen
   „am TT.MM.“, Wochenende „am Wochenende“, Woche „diese Woche“, eigener Zeitraum „vom … bis …“. Prüfe Grenzfälle:
   Tageswechsel um Mitternacht (Berlin-Zeit, `heute` aus dem Pool), Tage in der Vergangenheit in der URL,
   Wochenende, das heute beginnt oder an einem Sonntag liegt, Zeitraum über den Jahreswechsel, ungültige `datum`.
   Steht das Wort im Server-HTML (ohne JavaScript)? Hydration-Abweichung zwischen Server und Browser? Setzt der
   `key` am `ClaimWort` die Rotation beim Zurückwechseln auf heute sauber zurück? Passen `<title>`/Metadaten der
   Startseite noch (bleiben unverändert, gefilterte URLs noindex)? Umbruch am Handy bei langen Wendungen
   („vom 20.12. bis 23.12.“, „Donnerstag“) mit den `claim-umbruch`-Spans?
4. Tests (`web/tests/claim-zeitraum.test.ts`) ausreichend? Fehlt etwas?

Beachte: `cd web; npm test` (1099 grün) und Lint laufen; lokal fehlt Supabase, `npm run build` scheitert beim
Vorrendern von `/ausblick` (bekannt, nicht Teil der Prüfung).

## Anhang D. Prompt für die Cursor-Prüfung von U1–U7 (vor dem Deploy, 15.12.2026)

Prüfe bitte vor dem Deploy die App-Unterschiede U1–U7 aus `docs/plan-app-erlebnis-2026-12-14.md` (Abschnitt 2, E7,
Historie vom 15.12.) im Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097` (holen mit
`git fetch origin claude/fork-app-885097`, Stand `5c86939`). Unterschied zum Live-Stand:
`git diff 3980da5..5c86939 -- web`. Grundlage außerdem `CLAUDE.md`. Ändere keinen Code, sondern
schreibe einen Bericht nach `docs/cursor-pruefung4-app-erlebnis-2026-12-15.md` mit Befunden (Schwere hoch/mittel/niedrig,
Datei:Zeile, Ursache, Vorschlag) und einem Fazit „deploybereit ja/nein“.

1. **Nur App** (`html[data-app]`, im Browser unverändert): U1 Fußzeile aus, U2 Brotkrumen aus, U3 kein Markieren/
   Lang-Drücken auf Bedienelementen, Kacheln und Bildern (Texte bleiben markierbar). Sind alle Brotkrumen erfasst
   (`nav[aria-label="Brotkrumen"]`)? Entstehen Lücken oder falsche Abstände, wo Brotkrumen/Fußzeile fehlen (Abstand
   über der Tab-Leiste, Hero-Bereiche der Guides)? Verhindert U3 etwas Nötiges (Eingabefelder, Kopieren von Adressen,
   Text in Kacheln, Barrierefreiheit)? Wirkt `-webkit-touch-callout: none` auf Links wie gewünscht?
2. **„Über dies.das“** (`web/components/app-ueber.tsx`, `app-version.tsx`, `web/app/konto/page.tsx`, `rahmen.tsx`
   `nachher`): Sind Impressum, Datenschutz, Kontakt in der App immer erreichbar, auch abgemeldet und wenn Konten aus
   sind? Externe Links (Instagram, Facebook, mailto) in der App korrekt (App-Brücke)? `appVersion()` (App-Plugin
   `getInfo`) robust, keine Hydration-Abweichung? Server-Komponente importiert `KONTAKT_MAIL` aus `rahmen.tsx` – unbedenklich?
3. **Beide (App und Website):** U4 `-webkit-tap-highlight-color` und `:active`-Eindrücken nur bei `hover: none` –
   Konflikte mit bestehenden `transform`/`transition` dieser Klassen? U5 `html { background }` im hellen und dunklen
   Design. U6 `font-size: max(16px, 1em) !important` für Eingaben bei `pointer: coarse` – bricht das Layouts (Suchfeld
   im Kopf, Newsletter, Konto-Formulare, Datumswähler)? U7 Ladebalken (`web/components/ladebalken.tsx`, Layout):
   Start in der Capture-Phase, Ende bei Pfad-/Suchparameter-Wechsel, Notausgang 10 s. Bleibt er je hängen (Link mit
   eigenem `preventDefault`, Klick auf Knopf in einer Link-Kachel, gleiche Seite, `router.push`, Zurück/Vor, Fehlerseite,
   App-Brücke mit `webview`-Neuladen)? Suspense um `useSearchParams` korrekt, keine Auswirkung auf das Vorrendern?
4. Tests (`web/tests/ladebalken.test.ts`) ausreichend?

Beachte: `cd web; npm test` und Lint laufen grün; lokal fehlt Supabase, `npm run build` scheitert beim Vorrendern von
`/ausblick` (bekannt, nicht Teil der Prüfung).

## Anhang E. Prompt für die Cursor-Prüfung von Guides-Navigation und Konto-Hinweis (vor dem Deploy, 15.12.2026)

Prüfe bitte vor dem Deploy zwei Änderungen aus `docs/plan-app-erlebnis-2026-12-14.md` im Repo `YannickFetsch89/dda`,
Branch `claude/fork-app-885097` (holen mit `git fetch origin claude/fork-app-885097`, Stand `a70b1d1`). Unterschied zum
Live-Stand: `git diff 5d28e1e..a70b1d1 -- web`. Grundlage außerdem `CLAUDE.md`. Ändere keinen Code, sondern schreibe einen
Bericht nach `docs/cursor-pruefung5-app-erlebnis-2026-12-15.md` mit Befunden (Schwere hoch/mittel/niedrig, Datei:Zeile,
Ursache, Vorschlag) und einem Fazit „deploybereit ja/nein“.

1. **Guides-Navigation (Abschnitt 2d, G1–G3), Website und App:**
   - Am Handy (< 1200 px) steht die Leiste EVENTS/GUIDES auf allen Seiten unter `/guides` beim Laden auf dem Guides-Teil.
     Läuft `LEISTE_GUIDES_SKRIPT` (`lib/leiste-skript.ts`, eingebunden in `components/rahmen.tsx` direkt nach der Leiste)
     sicher vor dem ersten Zeichnen? Rechnet es gleich wie `leisteGuidesStart` in `components/client.tsx`? Stört es das
     Hydrieren (React-Warnung wegen geändertem `scrollLeft`)?
   - Beim Wechsel ohne Neuladen gleitet die Leiste per `GuideBereich` (`components/guide-bereich.tsx`, im Segment-Layout
     `app/guides/layout.tsx`) hin und zurück. Next hält verlassene Seiten versteckt im DOM (Activity): Läuft der
     Aufräum-Effekt zuverlässig, auch beim Zurückgehen und bei Wechseln innerhalb von `/guides`? Verträgt es sich mit
     `LeisteVerhalten` (Einklappen beim Scrollen, Knöpfe Events/Guides)?
   - Am Desktop (≥ 1200 px) zeigt die zweite Kopfzeile auf Guide-Seiten nur die Guide-Kacheln, sonst nur die Kategorien
     (`globals.css`, Regeln mit `.bereich-marke` und `:has`). Greift das schon im Server-HTML (kein Flackern)? Wirkt eine
     versteckt gehaltene Guide-Seite (`style="display: none"`) fälschlich weiter? Ist die Leiste in den Guides am Desktop
     sinnvoll bedienbar (Abstände, Trennstrich, senkrechtes „GUIDES“)?
2. **Konto-Hinweis (E9–E11), nur App:**
   - Erscheint nur in der App, nur mit aktiven Konten, nur ohne Anmeldung, nur direkt nach der Startanimation (also nie
     beim Start über einen Link), höchstens einmal je App-Start und frühestens 28 Tage nach dem letzten Mal
     (`lib/konto-hinweis.ts`, `components/startanimation.tsx`). Stimmt die Erkennung „angemeldet“ (`html[data-konto]`)
     auch, wenn der Cookie fehlt oder veraltet ist? Was passiert bei gesperrtem `localStorage`?
   - Blatt (`components/konto-hinweis.tsx`, CSS `.konto-blatt…`): Schließen per „Später“, Tippen daneben, Wischen nach
     unten, Escape. Barrierefreiheit (Dialog-Rolle, Fokus, Fokusfalle, Vorlesen), sichere Ränder unten (iPhone),
     dunkles Design, „Bewegung reduzieren“. Stört das Blatt die Tab-Leiste, den Ladebalken oder die Startanimation?
   - Ziele: „Account erstellen“ → `/konto/anmelden?neu=1&weiter=…`, „Ich habe schon einen“ → `/konto/anmelden?weiter=…`.
     Passt das zu `weiterPruefen` und zum Modus „neu“ in `components/konto-zugang.tsx`?
   - Text wie freigegeben (E11), ohne den Punkt „Erinnerung an deine Events“ (kommt erst mit Push).
3. Tests: `web/tests/konto-hinweis.test.ts`. Fehlen wichtige Fälle?

## Anhang F. Prompt für die Cursor-Prüfung des Konto-Hinweises in Variante G (vor dem Deploy, 15.12.2026)

Prüfe bitte vor dem Deploy die neue Gestaltung des Konto-Hinweises aus `docs/plan-app-erlebnis-2026-12-14.md` (E9–E11,
Historie vom 15.12.: Varianten A–G, Wahl G) im Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097` (holen mit
`git fetch origin claude/fork-app-885097`, Stand `fa1d3fc`). Unterschied zum Live-Stand: `git diff 6c21846..fa1d3fc -- web`.
Vorlage der Gestaltung: `app/vorschau/konto-hinweis.vorlage.html` (Variante G). Grundlage außerdem `CLAUDE.md`. Ändere
keinen Code, sondern schreibe einen Bericht nach `docs/cursor-pruefung6-app-erlebnis-2026-12-15.md` mit Befunden (Schwere
hoch/mittel/niedrig, Datei:Zeile, Ursache, Vorschlag) und einem Fazit „deploybereit ja/nein“.

1. Entspricht `components/konto-hinweis.tsx` mit dem CSS `.konto-blatt…` in `web/app/globals.css` der Variante G
   (Markenblau mit Goldverläufen oben rechts und unten links, schwebende Kategorie-Kreise um ein goldenes Herz,
   Überschrift DM Serif mit „persönlicher“ in Gold, drei Vorteile inkl. „Tickets noch einfacher kaufen“, Gold-Knopf,
   Textlink „Ich habe schon einen – Anmelden“, „Später“)?
2. Darstellung auf schmalen (360 px) und breiten (430 px) Handys, kleinen Höhen (z. B. 640 px: passt das Blatt, ohne
   oben anzustoßen?), sichere Ränder unten, dunkles Design, „Bewegung reduzieren“ (keine Schwebe-Bewegung, kein Gleiten).
3. Kontraste (Text auf Navy und auf den Goldverläufen, Textlink, „Später“), Tippflächen (Textlink, „Später“ ≥ 44 px?),
   Vorlesen (Kreise und Herz `aria-hidden`, Dialog-Titel ohne Zerreißen durch `<em>`).
4. Bleiben Verhalten und Regeln aus Cursor-Prüfung 5 unverändert (Fokusfalle mit `inert`, Escape, Wischen, Tippen
   daneben, Ziele der Links, wann der Hinweis erscheint)?
5. Leistung: Schwebe-Animation von sechs Kreisen nur, solange das Blatt offen ist; keine Last danach.

## Anhang G. Prompt für die Cursor-Prüfung der schwebenden Tab-Leiste (vor dem Deploy, 16.12.2026)

Prüfe bitte vor dem Deploy die schwebende Tab-Leiste aus `docs/plan-app-erlebnis-2026-12-14.md`, Abschnitt 2e (T1–T7), im
Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097` (Stand `bf5eab8`; holen mit
`git fetch origin claude/fork-app-885097`). Unterschied: `git show bf5eab8`. Mockup zum Vergleich:
`docs/mockups/tabbar-varianten-2026-12-16.html`, Variante C. Ändere keinen Code, sondern schreibe einen Bericht nach
`docs/cursor-pruefung7-app-erlebnis-2026-12-16.md` mit Befunden (Schwere kritisch/mittel/gering, Datei:Zeile, Ursache,
Vorschlag) und einem Fazit „deploybereit ja/nein“.

1. Stimmen Maße, Farben und Glas mit T2–T4 und Variante C überein (hell und dunkel, Navy-Glas im dunklen Modus)? Greift
   der deckende Rückfall ohne `backdrop-filter` und bei `prefers-reduced-transparency`?
2. Lage unten: iOS-App 20 px fest (`html[data-app="ios"]`), Android-App und Browser 10 px über
   `env(safe-area-inset-bottom)`. Gibt es Fälle (iOS-Safari mit eingeklappter Leiste, Android mit Gestenleiste, quer), in
   denen die Leiste mit System-Elementen kollidiert?
3. Abhängige Abstände (T5): Verdeckt die Leiste irgendwo Inhalt oder Bedienelemente? Prüfe alle unten festen oder
   klebenden Elemente (`.merk-hinweis`, Filter-Blätter `.filter-dd .popover`, `.bottom-sheet`, Cookie-Banner,
   Konto-Blatt, Startanimation, Kalender, `.gd-sticky`, Spielplatz-/Guide-Karten) und die Fußzeile im Browser. Bleibt der
   Desktop (ab 768 px) unverändert, auch durch die höhere Spezifität der neuen Regeln?
4. Bleiben Verhalten, Barrierefreiheit und Tippflächen wie bisher (T6): `aria-current`, Gast/Konto-Leiste mit `hidden`,
   Kurz-Druck-Animation, Fokus sichtbar, Kontrast der Beschriftungen (hell `#6b7488`/`#1b2540` auf Milchglas, dunkel
   `#a0aec0`/`#f7f8fa` auf Navy-Glas)?
5. Rückweg: Mit `TABLEISTE_SCHWEBEND = false` exakt die bisherige Leiste und die bisherigen Abstände?

## Anhang H. Prompt für die Cursor-Prüfung: Seitenbreite und Guide-Karte G2 (vor dem Deploy, 16.12.2026)

Prüfe bitte vor dem Deploy zwei Korrekturen im Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097`
(holen mit `git fetch origin claude/fork-app-885097`). Grundlage: `docs/plan-app-erlebnis-2026-12-14.md`, Abschnitt 4
(Historie, Einträge vom 16.12.2026 zu `/kategorie/food` und zu G2). Unterschiede: `git show 0bbdcaa` (Seitenbreite) und
`git show db8cdc7` (Guide-Karte). Ändere keinen Code, sondern schreibe einen Bericht nach
`docs/cursor-pruefung8-app-erlebnis-2026-12-16.md` mit Befunden (Schwere kritisch/mittel/gering, Datei:Zeile, Ursache,
Vorschlag) und einem Fazit „deploybereit ja/nein“.

**A. Seitenbreite (0bbdcaa, `web/app/globals.css`)**
1. `.zeile .preis` kürzt lange Preise mit „…“ (höchstens 30 %). Wirkt das überall, wo `ListenZeile` bzw. `.zeile`
   vorkommt (Startseite, Wochenende, Kategorie-Seiten, Stadtteile, Band-Bereiche `.band`), ohne kurze Preise wie
   „kostenlos“ oder „ab 12 €“ unnötig abzuschneiden? Bleibt der Titel ausreichend breit?
2. `.stadtteil-raster` und `.bezirke` mit `minmax(0, 1fr)` (Handy, Tablet 768–1199 px, Desktop ab 1200 px mit
   `minmax(0, 1fr) minmax(0, 1.2fr)` und klebender Karte): gleiche Optik wie vorher, nur ohne Überbreite?
3. Gibt es weitere Stellen mit `white-space: nowrap` in Flex- oder Grid-Elementen ohne `min-width: 0`/`minmax(0, …)`,
   die bei langen Daten (Titel, Orte, Preise) die Seite auf dem Handy verbreitern können? Bitte als Liste.

**B. Guide-Karte G2 (db8cdc7, `web/components/guide-karte.tsx`, Popup-Spitze in `globals.css`)**
4. Popup ohne festen Anker mit `POPUP_VERSATZ` je Seite: Stimmen die Abstände zum Pin (Tropfen ~40 px, Spitze auf dem
   Ort) für alle acht Anker, ohne dass das Fenster den Pin verdeckt?
5. `easeTo` mit `zoom: Math.max(map.getZoom(), 13)` beim Tippen auf einen Pin: Nebenwirkungen auf „In diesem Bereich
   suchen“ (`bewegt`, `bereich`), Standort-Ansicht, Spielplatz-/Weihnachtsmarkt-/Club-Karten?
6. `popupInSicht`: Rechenweg (Vorzeichen von `panBy`, `oben` aus klebenden Leisten `.kopf`, `.katleiste`,
   `.gd-sticky`, Rückfall auf den Kartenrand bei zu wenig Platz, Nachprüfung nach dem Bildladen). Gibt es Fälle mit
   Endlosschleife oder Springen (Anker wechselt nach `panBy`), oder ein `moveend` eines alten Flugs, der zu früh prüft?
7. Desktop ab 1200 px (Liste neben der Karte, eigener Scrollbereich): unverändertes Verhalten außer dem Mindest-Zoom?
8. Dunkler Modus: Spitze des Fensters in allen Richtungen in `--ddd-surface`?

## Anhang I. Prompt für die Cursor-Prüfung des Rundgangs durch die App (vor dem Deploy, 16.12.2026)

Prüfe bitte vor dem Deploy den Rundgang durch die App aus `docs/plan-app-erlebnis-2026-12-14.md`, Abschnitt 2f (R1–R8), im
Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097` (holen mit `git fetch origin claude/fork-app-885097`;
Unterschied: `git show 5f3c23a`). Entwurf zum Vergleich: `docs/mockups/app-rundgang-2026-12-16.html`. Ändere keinen Code,
sondern schreibe einen Bericht nach `docs/cursor-pruefung9-app-erlebnis-2026-12-16.md` mit Befunden (Schwere
kritisch/mittel/gering, Datei:Zeile, Ursache, Vorschlag) und einem Fazit „deploybereit ja/nein“.

1. **Ablauf und Merker (R1, R2, R6):** Startet der Rundgang wirklich nur einmal je Gerät, nur in der App, nur nach der
   Startanimation auf `/` unter 1200 px – und nie beim Start über einen App-Link oder eine Mitteilung? Kommt danach der
   Konto-Hinweis nach den bisherigen Regeln (auch nach „Überspringen“), beim Start aus dem Profil aber nicht? Sind die
   Merker in `sessionStorage` (`ddd_rundgang_wunsch`, `ddd_rundgang_fertig`) robust gegen Neuladen, doppeltes Einhängen
   (React StrictMode) und gesperrten Speicher, und können sie hängen bleiben (Rundgang startet später ungewollt erneut)?
2. **Bedienen und Sperre (R5):** Ist außerhalb des Lochs und bei den nicht bedienbaren Stationen jedes Tippen gesperrt
   (auch Wischen/Scrollen auf iOS und Android, `touch-action`)? Kann man mitten im Rundgang die Seite wechseln? Funktioniert
   das Weitergehen nach Wischen (Guides-Anker) und Herz zuverlässig, auch bei „Zurück“ und erneutem Besuch der Station? Ist
   es vertretbar, dass das Herz das Event wirklich merkt (inkl. „Gemerkt!“-Hinweis und Konto-Sync)?
3. **Darstellung (R4):** Lage von Loch, Rahmen und Blase bei Scrollen, Drehen, kleiner Höhe (iPhone SE), großer Schrift,
   sicherem Bereich oben (`--app-oben`) und der schwebenden Tab-Leiste; Ziele, die fehlen oder versteckt sind (Next hält
   verlassene Seiten im DOM). SVG-Maske mit CSS-Übergang der Maße (`x`, `y`, `width`, `height`, `rx`) in WebKit/iOS – bleibt
   es ohne Übergang korrekt? Hell und dunkel, `prefers-reduced-motion`.
4. **Barrierefreiheit:** `role="dialog"`/`aria-modal`, Fokus auf „Weiter“ bzw. „Rundgang starten“, Escape, Vorlesen der
   Texte, Tippflächen ≥ 44 px, Kontraste der Blase und der Willkommensseite.
5. **Seiteneffekte:** Stört der Rundgang Startanimation, Konto-Hinweis, Push-Start, Ladebalken oder die Leisten-Logik
   (`LeisteEinklappen`, Leiste wird am Ende auf den Anfang zurückgeschoben)? Bleibt im Browser ohne App-Kennung alles wie
   bisher (kein Punkt im Profil, kein Rundgang, keine zusätzlichen Kosten beim Laden – Komponente nur per `dynamic`)?
6. **Rückweg (R7):** Mit `APP_RUNDGANG = false` exakt das bisherige Verhalten?

### Anhang I.2 Prompt für die Nachprüfung (nach Einarbeitung der Cursor-Prüfung 9, 16.12.2026)

Prüfe bitte nach, ob die Befunde aus `docs/cursor-pruefung9-app-erlebnis-2026-12-16.md` richtig eingearbeitet sind.
Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097` (`git fetch origin claude/fork-app-885097`), Unterschied zur
geprüften Fassung: `git diff 5f3c23a af5360b -- web`. Die Einarbeitung steht am Ende des Berichts. Ändere keinen Code,
sondern hänge an den Bericht einen Abschnitt „Nachprüfung“ an (Befunde mit Schwere, Datei:Zeile, Vorschlag) und ein Fazit
„deploybereit ja/nein“.

1. **Befund 1 (mittel):** Verhindert der Hörer `tippSperren` in `web/components/rundgang.tsx` in Station 2 zuverlässig
   jeden Seitenwechsel über Kategorie- und Guide-Links (Tippen auf iOS-WebView und Android-WebView, Klick, Tastatur
   Enter auf einem fokussierten Link)? Läuft er vor Next-`Link`, `components/ladebalken.tsx` (Einfangphase auf
   `document`) und dem Link-Abfang in `web/lib/app.ts`? Bleibt Wischen in der Leiste möglich (kein `click` beim Wischen,
   auch nicht bei kurzem Wischen auf iOS)? Wird der Hörer beim Wechsel der Station, bei „Zurück“, „Überspringen“, Escape
   und beim Aushängen sicher entfernt, sodass Links danach wieder gehen?
2. **Befund 3:** Tab/Umschalt+Tab im Kreis über die Knöpfe des Rundgangs – auch auf der Willkommensseite und während
   „warten“ (keine Knöpfe) ohne Fehler? Stört das Abfangen von Tab andere Eingaben, solange der Rundgang nicht offen ist?
3. **Befund 4:** Hinweis „Das war's!“ aus dem Merker nur auf `/konto`, sonst Merker verworfen – keine Lücke, in der der
   Hinweis nach dem Rundgang aus dem Profil gar nicht erscheint (Wechsel ohne Neuladen über den Zustand, mit Neuladen
   über den Merker)?
4. **Befund 2:** Ist die Begründung, „Gemerkt!“ unter der Abdunklung zu lassen, vertretbar?
5. Neue Nebenwirkungen der Änderungen gegenüber 5f3c23a?

### Anhang I.3 Prompt für die Cursor-Prüfung der Korrektur nach der Geräteabnahme (16.12.2026)

Prüfe bitte vor dem Deploy die Korrektur des Rundgangs nach der Geräteabnahme (Plan `docs/plan-app-erlebnis-2026-12-14.md`,
Historie 16.12. „Geräteabnahme 2f“, R5). Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097`
(`git fetch origin claude/fork-app-885097`), Unterschied zur live geprüften Fassung: `git diff 4348f50 f5f9872 -- web`
(nur `web/components/rundgang.tsx`). Ändere keinen Code, sondern hänge an `docs/cursor-pruefung9-app-erlebnis-2026-12-16.md`
einen Abschnitt „Prüfung Korrektur Geräteabnahme“ an (Befunde mit Schwere, Datei:Zeile, Vorschlag) und ein Fazit
„deploybereit ja/nein“.

1. **Kein Weiter nach Wischen:** Station 2 geht nur noch mit „Weiter“ weiter; bleiben Tipp-Sperre (`tippSperren`) und
   das Herz in Station 3 (Tippen → nach 600 ms weiter) unverändert wirksam?
2. **Laufendes Nachführen:** `requestAnimationFrame`-Schleife je Station misst das Ziel und setzt `rect` nur bei
   Änderung (halbe Pixel gerundet). Wird sie bei Stationswechsel, „Zurück“, Überspringen, Escape und Aushängen sicher
   beendet (kein Leck, keine zweite Schleife)? Rendert React im Ruhezustand nicht ständig neu? Akkubelastung für die
   Dauer des Rundgangs vertretbar? Folgt der Rahmen beim Auf-/Zuklappen der Kategorie-Leiste (Übergang, kein
   Scroll-Ereignis), beim iOS-Nachschwingen und bei nachladenden Bildern?
3. **Ersatz der Scroll-/Resize-Hörer:** Fehlt durch ihren Wegfall etwas (Drehen, Tastatur, Ändern von `--app-oben`)?
   Wirkt der CSS-Übergang des Lochs (`x`, `y`, `width`, `height`) mit den vielen kleinen Änderungen weiterhin sauber?
4. Neue Nebenwirkungen gegenüber 4348f50?

## Anhang J. Prompt für die Cursor-Prüfung: Tab-Leiste fest und Workflows auf Node-24-Actions (17.12.2026)

**Ersetzt (17.12.2026)** durch Anhang C im Plan `docs/plan-app-2026-11-25.md`, der diese Punkte mit den rechtlichen Nacharbeiten zusammen prüft.

Prüfe bitte kurz vor dem Deploy zwei Aufräumarbeiten im Repo `YannickFetsch89/dda`, Branch `claude/fork-app-885097`
(`git fetch origin claude/fork-app-885097`). Unterschied: `git diff 5501ebc 277dc11 -- web .github` (Historie 16.12.
„Schalter `TABLEISTE_SCHWEBEND` aufgeräumt“ in diesem Plan und 16.12. „Build-Workflows auf Node-24-Actions“ in
`docs/plan-app-2026-11-25.md` §12). Ändere keinen Code, sondern schreibe einen kurzen Bericht nach
`docs/cursor-pruefung10-app-2026-12-17.md` (Befunde mit Schwere, Datei:Zeile, Vorschlag) mit Fazit „deploybereit ja/nein“.

1. **Tab-Leiste (`web/app/globals.css`, `web/app/layout.tsx`, `web/lib/schalter.ts`):** Die Regeln unter
   `body[data-tableiste="schwebend"]` sind in die Grundregeln (`.tabbar`, `main`, `.fuss`, `.merk-hinweis`) gewandert, die
   Variablen `--leiste-hoehe/-unten/-platz` an `:root` (iOS-App: `html[data-app="ios"]`). Ändert sich durch die geringere
   Spezifität (vorher `body[…] .tabbar` = 0,2,1, jetzt `.tabbar` = 0,1,0) irgendwo das Ergebnis – z. B. gegen
   `html[data-app] …`, `html[data-konto] .tabbar--gast`, `admin.css`, CSS-Module, Medienabfragen ab 768/1200 px, Dunkel,
   `@supports`/`prefers-reduced-transparency`? Bleibt `--leiste-platz` überall definiert, wo es genutzt wird
   (`.rundgang-hinweis` hat keinen Ersatzwert mehr)? Ein Vergleich der berechneten Werte lokal gegen live (iOS-App hell,
   Android-App dunkel, Browser) war identisch.
2. **Workflows (`.github/workflows/app.yml`, `app-simulator.yml`, `push.yml`):** `checkout@v7`, `setup-node@v7`,
   `setup-java@v6`, `upload-artifact@v7`, `setup-python@v7`. Gibt es in diesen Hauptversionen Änderungen, die unsere
   Aufrufe brechen (Eingaben, Caching – `setup-node` ab v6 cacht automatisch nur npm, `setup-python` mit `cache: pip`,
   Zugangsdaten-Ablage von `checkout` ab v6 für spätere `git`-Befehle im Job, Artefakt-Namen/Pfade)? Läuft `push.yml`
   (geplanter Job) unverändert weiter?
3. Sonst etwas, das gegen den Deploy spricht?
