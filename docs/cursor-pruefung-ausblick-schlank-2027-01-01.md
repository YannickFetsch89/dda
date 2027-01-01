# Cursor-Prüfung: /ausblick verschlanken (Plan Search-Console-Befunde, Schritt 7)

Geprüft am 01.01.2027, nur gelesen. Stand `309539f` („/ausblick verschlankt: Karten als Daten an eine Client-Liste, Kategoriefarben als Klasse“) auf `claude/reihen-jsonld`, Worktree `wizardly-panini-3df358`, nur lokal. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Kein Code geändert, nichts committet, nichts gepusht. Maßstab: E9 und Schritt 7, dazu die Entscheidung des Auftraggebers vom 01.01.2027, Weg 1 „nur kürzen“: optisch nichts ändern, alle Karten bleiben im HTML. „pushfähig: ja“ nur ohne offene Befunde hoch oder mittel.

## Umfang

Geänderte Dateien der Umsetzung: `web/components/karten.tsx`, `web/components/ausblick-liste.tsx`, `web/app/ausblick/page.tsx`, `web/lib/kategorien.ts`, `web/app/layout.tsx`, `web/tests/karten-daten.test.tsx`.

## Prüfungen

| Lauf | Ergebnis |
|---|---|
| `npm test` in `web/` | 115 Dateien, 1.514 Tests, grün |
| `npx tsc --noEmit` | ohne Fehler |
| `npx eslint` auf den geänderten Dateien | ohne Befund |
| Lokaler Produktions-Build auf Port 3866 | `/ausblick` 803.942 Bytes, live vorher 1.462.485 Bytes |

Der vorhandene Build im Worktree liefert die neuen Klassen und die Client-Liste aus. `npm run build` habe ich nicht erneut gestartet.

Gegen die Live-Seite `/ausblick`, gleicher Datenstand: 453 Kartentitel, 453 Meta-Zeilen, 453 Orts- und Preiszeilen, 65 Hinweiszeilen, 253 Monatslabels, 453 Bildquellen, ein Bildfokus, 162 Symbolbild-Pfade und beide JSON-LD-Blöcke sind gleich. Cache-Kopf lokal und live: `s-maxage=600, stale-while-revalidate=3000`.

Im Browser, hell und dunkel: die berechneten Farben (`--k`, `--k-on`, `--k-tint`, `--k-deep`, Hintergrund, Schrift, Bildstreifen) aller 453 Listen-Schilder und Listen-Bilder auf `/ausblick` haben lokal und live denselben Hash. Filter „Musik“ zeigt 165 Karten, alle Musik, Adresse `?kategorie=musik`.

## Prüffragen

### 1. Aussehen

`EventKarte`, `Bild` und `KatBadge` setzen die Kategorie jetzt als Klasse `kat-<slug>`. Die vier Farbwerte stehen einmal im Kopf, aus derselben Tabelle wie `katStil`. `.badge`, `.badge--hell`, `.bild` und der Dunkelmodus lesen nur diese Variablen. Keine Regel setzt `--k` auf Schild oder Kartenbild mit höherer Spezifität. Die zwei Regeln, die `--k` selbst setzen, betreffen die Kategorieleiste „Kostenlos“ und den Jetzt-Punkt der Zeitleiste. Die Zeitleiste behält ihren Inline-Stil.

Ein Elternelement mit `katStil` färbt weiter die Teile, die keine eigene Klasse tragen: Kategorie-Landing, Kategoriekopf der Startseite, Tipp-Sticker. Bild und Schild der Karte setzen `--k` am eigenen Element und gewinnen damit gegen den geerbten Wert, so wie früher der Inline-Stil am selben Element. Auf der Startseite trägt der Sticker Musik, das innere Bild ebenfalls Musik, das Tipp-Schild bleibt Gold. Auf `/kategorie/musik` bleiben Landing, Filterchips und Karten Musik. `badge--hell` auf `/entdecken` zeigt Fläche und dunkle Kategorieschrift.

Die Regel steht im Wurzel-Layout. Admin und Guides haben nur verschachtelte Layouts und bekommen denselben Kopf. `not-found` und die App-Hülle (`html[data-app]`) ändern die Schildfarbe nicht. Eine eigene Druckregel gibt es nicht. Die 404-Seite des Proxys und die Social- und Magazin-Bilder laufen ohne dieses Layout und ohne `KatBadge`. Ohne den Admin-Kopf antwortet `/admin` wie bisher mit der Proxy-404.

Stichproben im Browser: Startseite, Kategorie, Eventseite, Highlights-Galerie, Wochenende, Merkliste, `/entdecken`. `/konto` zeigt lokal den Hinweis, dass Konten aus sind; die Karten dort laufen über dasselbe `EventKarte`.

### 2. kartenDaten und Hydration

`kartenDaten` ruft dieselben Funktionen wie die frühere Karte: `monatsLabel`, `metaZeile` (mit Uhrzeit-Hinweis, ganztägig, „läuft bis“, „Ende offen“), `anzeigeTitel` nur bei Abweichung, `preisText`, `eventPfad`. `kartenBild` nimmt `eventBildUrl`, `symbolbild` (Titel und Beschreibung), `eventBildFokus`. Abgesagt geht vor online, wie zuvor. Die Laufzeit für das Herz steht nur bei `datum_bis` nach `datum`, mit `ende_offen`. Der Pool setzt `ende_offen` immer auf wahr oder falsch.

Die Liste auf `/ausblick` rechnet diese Werte auf dem Server. Die Client-Komponente zeigt nur die fertigen Felder und liest weder Uhr noch Adresse. Server-HTML und Browser zeigen dieselben 453 Karten. Der Filter greift erst nach dem Laden und blendet per `data-kategorie` und `data-monat` aus.

### 3. /ausblick

Sprungleiste, Highlights, JSON-LD, Monatstitel als `h3` und der Filter sind unverändert. Ohne JavaScript liefert das Server-HTML alle 453 Karten, `?kategorie=musik` blendet nichts aus, die Chips bleiben Links. Mit JavaScript setzt der Filter die Auswahl in die Adresse und zeigt 165 Musik-Karten.

### 4. Cache

Die Seite liest weiter keine `searchParams`. Sie lädt dieselben Funktionen wie zuvor: `ausblickLaden`, `sensibleIdsLaden`, `ortKlassenLaden`, `stadtereignisseLaden`. Es gibt keine neue Abfrage. Der Antwortkopf der Seite ist derselbe wie live.

### 5. Highlights

Derselbe Umbau lohnt sich später. Die Highlights schicken schon schlanke Event-Objekte. Die Übersicht braucht weiter Datum, Uhrzeit, Ort, Bild und Kategorie für `metaZeile`, `symbolbild` und `eventBildUrl`. Die persönlichen Highlights kommen über dieselbe Form aus `/api/konto/highlights`. Der große Block war die Monatsliste: die Seitendaten von `/ausblick` sind lokal rund 300 KB statt rund 890 KB live. Die Seite bleibt bei rund 804 KB, weil das sichtbare HTML bleibt. Das steht so in Weg 1.

## Befunde

Keine Befunde hoch, mittel oder niedrig.

Die geschriebene Abnahme von Schritt 7 nennt weiter „unter 500 KB“. Mit Weg 1 bleibt das sichtbare HTML, deshalb liegt die Seite darüber. Das ist die Entscheidung vom 01.01.2027, kein Fehler der Umsetzung.

## Ergebnis

Die Umsetzung kürzt den Datenblock, lässt Filter, Highlights, JSON-LD und das Aussehen der Karten gleich.

pushfähig: ja
