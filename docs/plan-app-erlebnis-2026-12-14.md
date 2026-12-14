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
| **E4** | Wie lange? | Etwa **2,2 Sekunden**: Logo (0–0,4 s) → „Dein persönlicher Stadtguide“ (bis 0,9 s) → fünf Kategorien nacheinander mit kleinem Hüpfer des Symbols (bis 2,0 s) → Ausblenden (0,2 s). | Kürzer wirkt hektisch, länger nervt beim täglichen Öffnen. Die Animation deckt nebenbei das bekannte Nachrutschen der Kopfzeile (~1,5 s auf iOS) ab. |
| **E5** | Und der native Startbildschirm? | Mit dem nächsten App-Release (zusammen mit dem Icon) **kürzer** (etwa 0,5 statt 1,5 s) und mit genau dem Logo-Bild, mit dem die Animation beginnt → nahtloser Übergang. Bis dahin: Animation startet erst, wenn der Startbildschirm weg ist. | Sonst laufen 1,5 s Standbild + 2,2 s Animation hintereinander. Die feste Dauer (statt Ausblenden durch die Website) bleibt, wegen der Fehlerseite (App-Plan Nr. 76). |
| **E6** | Auch auf der Website? | **Nein**, jedenfalls nicht als Vorspann vor dem Inhalt. Höchstens später eine kleine Animation im Kopfbereich, die nichts verdeckt. | Wer über Google kommt, will sofort das Event sehen. Ein Vorspann verschlechtert die Ladezeit-Werte (Core Web Vitals: LCP), die Google bewertet, und nervt wiederkehrende Besucher. In der App ist ein Start-Moment dagegen üblich. |
| **E7** | Fußzeile in der App? | **Ausblenden.** Die Pflichtlinks (Impressum, Datenschutz, Kontakt, Über uns) und Instagram/Facebook kommen in der App auf die Profil-Seite in einen Abschnitt „Über dies.das“, dazu die App-Version. | Apps haben keine Fußzeile; Navigation läuft über die Tab-Leiste. Datenschutzerklärung und Impressum müssen in der App erreichbar bleiben (Apple 5.1.1, Impressumspflicht). |
| **E8** | Weitere Unterschiede App ↔ Website (alles nur unter `html[data-app]`, Website unverändert) | Siehe Abschnitt 2, je Punkt **ja/nein** durch den Auftraggeber. | Apple prüft bei Web-Apps besonders, ob sie sich wie eine App anfühlen (Richtlinie 4.2 „Minimum Functionality“) – jeder Punkt hilft auch bei der Prüfung. |
| **E9** | Konto-Hinweis: Form | Ein **Hinweis-Blatt von unten** (kein Vollbild-Popup), mit „Account erstellen“, „Ich habe schon einen“ (Anmelden) und „Später“. Schließen per Wischen oder Tippen daneben. | Blockiert nichts, wirkt wie in nativen Apps. Apple erlaubt Hinweise auf ein Konto, solange man die App ohne Konto nutzen kann (5.1.1). |
| **E10** | Konto-Hinweis: wann | Nur in der App, nur wenn **nicht angemeldet** und Konten aktiv. Zum ersten Mal beim ersten Start **direkt nach der Startanimation**, danach frühestens **28 Tage** nach dem letzten Mal. Nicht beim Start über einen Link oder eine Mitteilung, nie zweimal in einer Sitzung, nie gleichzeitig mit einem anderen Hinweis (z. B. später der Push-Frage). | Merker in `localStorage` (Datum der letzten Anzeige), kein Server nötig. |
| **E11** | Konto-Hinweis: Text | Überschrift „Düsseldorf noch persönlicher“, Unterzeile „mit deinem eigenen Account – kostenlos“, drei Vorteile mit Symbol: Merkliste auf all deinen Geräten · Tipps nach deinen Interessen · Erinnerung an deine Events (sobald Push live ist). Endgültiger Text durch den Auftraggeber. | Vorteile statt Aufforderung, passend zur Tonalität (du, locker, kein Clickbait). |

## 2. Vorschläge: Was die App anders macht als die Website (E8)

Alles per CSS/Website-Deploy unter `html[data-app]`, **kein App-Release**, der Browser sieht nichts davon.

| Nr. | Vorschlag | Nutzen | Empfehlung |
|---|---|---|---|
| U1 | Fußzeile weg, Pflichtlinks auf die Profil-Seite (E7) | App-typisch, weniger Scrollen | **ja** |
| U2 | Brotkrumen-Navigation („Start / Musik / …“) ausblenden | ist ein Website-/SEO-Element; die App hat Zurück-Pfeil und Tab-Leiste | **ja** |
| U3 | Kein Markieren von Text und kein Lang-Drücken-Menü auf Bedienelementen (Tab-Leiste, Knöpfe, Kacheln, Bilder); Text in Beschreibungen bleibt markierbar | fühlt sich nicht mehr wie eine Webseite an | **ja** |
| U4 | Keine graue/blaue Tipp-Hervorhebung, dafür kurzes Eindrücken der Knöpfe beim Antippen | native Rückmeldung statt Browser-Effekt | **ja** |
| U5 | Kein weißes „Nachschwingen“ am oberen/unteren Rand beim Überscrollen (Hintergrund passend zum Design) | sieht im dunklen Design sonst kaputt aus | **ja** |
| U6 | Eingabefelder mindestens 16 px Schrift | iOS zoomt sonst beim Antippen eines Feldes hinein | **ja** (prüfen, wo kleiner) |
| U7 | Dünner Ladebalken oben unter der Statusleiste beim Seitenwechsel | man sieht, dass etwas passiert (in der App fehlt die Lade-Anzeige des Browsers) | **ja** |
| U8 | Hinweise „Newsletter“/„App herunterladen“ in der App ausblenden bzw. durch Push ersetzen (sobald Schritt 5 live ist) | in der App überflüssig | ja, Store-Hinweis ohnehin (A15); Newsletter-Kasten: Auftraggeber entscheidet |
| U9 | Kopfzeile in der App schlanker (nur Logo + Suche, Menü-Knopf bleibt für Magazin, Orte, Stadtteile) | mehr Platz für Inhalt | **prüfen** – erst nach Gerätetest entscheiden |
| U10 | Ziehen zum Aktualisieren (Pull-to-Refresh) | Standard in Apps | **später** (nativ → App-Release) |
| U11 | Leichtes Vibrieren beim Merken (Haptik) | wertig | **später** (Plugin → App-Release) |
| U12 | Bewertungsabfrage im Store nach einigen Wochen Nutzung | mehr Bewertungen | **später** (steht im App-Plan A3 unter „später“) |

## 3. Schritte

| Schritt | Inhalt | Release? | Ergebnis |
|---|---|---|---|
| **1** | Startanimation (E2–E4), App-Unterschiede U1–U8 nach Auswahl, Konto-Hinweis (E9–E11). Tests (Kaltstart-Erkennung, 28-Tage-Regel, nicht bei Link-Start, nicht angemeldet). Prüfung im iOS-Simulator (`app-simulator.yml`, Bildschirmfotos und kurzes Video der Animation), Xiaomi durch den Auftraggeber | nein, Website-Deploy mit OK | App startet mit Animation, ohne Fußzeile, Hinweis beim ersten Start |
| **2** | Neues Icon (E1) und kürzerer, passender nativer Startbildschirm (E5), Lauf `app.yml` „beide“ → Build 4, interner Test/TestFlight | **ja** | neues Icon auf beiden Geräten, nahtloser Übergang Startbildschirm → Animation |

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
