# Cursor-Prüfung: Dauerangebote D7, Block „Jederzeit machbar“ (01.01.2027)

Geprüft am 01.01.2027 auf `claude/fork-scraper-6874a2`, Commit `a33528e`. Grundlage: `docs/plan-dauerangebote-2027-01-01.md`, Anhang D D7. Kein Code geändert. `web/tests/dauerangebote.test.ts` lief grün (5 Tests). Öffentlich gelesen, Stand vor D7: `/kategorie/stadtfuehrung` (274 Events, Touren fehlen in der Liste), `/kategorie/stadtfuehrung/rundgaenge` (141 Termine, Touren fehlen), `/kategorie/familie` (108 Events), `/kategorie/outdoor` (4 Events, die zwei Touren stehen in der Liste), `/kategorie/outdoor/touren` und `/kategorie/outdoor/open-air` (je eine Tour), `/kostenlos` und `/stadtteil/altstadt`. Den Bestand der 16 Dauerzeilen habe ich nur gelesen.

**Ergebnis:** ein Befund, niedrig. pushfähig: ja.

## Was hält

### EventListe: eigener Block, nichts verloren, nichts doppelt

`EventListe` teilt die übergebene Liste mit `istDauerangebot` in Termine und Dauerangebote (`web/components/landing.tsx:56–57`, `web/lib/datum.ts:283–284`). Die beiden Filter sind komplementär: jede Zeile landet in genau einer Menge. Karten und Zeilen kommen nur aus den Terminen, `oben = termine.slice(0, karten)`, `rest = termine.slice(karten, max)` (`web/components/landing.tsx:58–59`). Die Dauerangebote zählen nicht gegen `max` 80 und stehen alle als Karten im Block darunter (`:84–92`). Auf `/kategorie/stadtfuehrung` (live 274 Events) und `/kategorie/stadtfuehrung/rundgaenge` (live 141 Termine) fielen die Touren bisher hinter Position 80 weg; danach bleiben sie sichtbar. Die Zeile `ListenZeile` mit `tagKurz(e.datum)` gilt nur für Termine (`:80`), eine Tour zeigt dort nicht ihren Beginn als Termin. Die Kachel bleibt „jederzeit · Ende offen“ (`web/lib/datum.ts:128–129`).

Der Leer-Hinweis erscheint nur bei `termine.length === 0` (`web/components/landing.tsx:62–69`). Gibt es Termine, bleibt er weg. Gibt es weder Termine noch Touren, bleibt nur der Hinweis, ohne Block. Gibt es nur Touren, stehen Hinweis und Block untereinander (D7: auch wenn es keine Termine gibt). Zum Wortlaut des Hinweises in diesem Fall siehe Befund 1.

### Überschriften und Barrierefreiheit

Die Kategorieseite hat eine `h1` (`web/app/kategorie/[slug]/page.tsx:97`), die Unterkategorie ebenso (`web/app/kategorie/[slug]/[unter]/page.tsx:77`). Der Block setzt die nächste Überschrift als `h2` „Jederzeit machbar“ (`web/components/landing.tsx:86`). Danach folgen die `h2` der Link-Chips (`:37`). Die Reihenfolge `h1` dann `h2` bleibt. Die `section` trägt `aria-label="Jederzeit machbar"` (`:85`), dasselbe wie die sichtbare Überschrift. Das Kartenraster hat `role="list"` (`:87`), `EventKarte` hat `role="listitem"` (`web/components/karten.tsx:182`). Dasselbe Muster gilt schon für die Terminkarten (`web/components/landing.tsx:71–73`). `id="jederzeit"` steht einmal je Seite.

### Nutzer von EventListe: Kategorie, Unterkategorie, Kostenlos, Stadtteil

`EventListe` nutzen `/kategorie/[slug]`, `/kategorie/[slug]/[unter]`, `/kostenlos` und `/stadtteil/[slug]`. Kategorie und Unterkategorie laden über `kategorieEvents` mit `mitDauerangeboten: true` und stellen die Touren hinter die Termine (`web/lib/landing-listen.ts:13–21`). Kostenlos lädt über `kostenlosEvents` ohne dieses Flag (`:24–26`). Die Stadtteilseite filtert ohne das Flag (`web/app/stadtteil/[slug]/page.tsx:30–32`). `findetStatt` lässt ein Dauerangebot nur mit `mitDauerangeboten` zu (`web/lib/datum.ts:292–293`, `web/lib/ableitungen.ts:181`). In Kostenlos und Stadtteil kommen deshalb keine Dauerangebote an; `EventListe` bildet dort keinen Block. Live zeigen `/kostenlos` und `/stadtteil/altstadt` keine Tour mit „jederzeit“. Die 16 Dauerzeilen haben alle einen Preis, keine ist kostenlos. D7 gilt für Kategorie- und Unterkategorieseiten.

Die vier Familientouren tragen die Unterkategorie `keine`. Die Familienseite hat keine Unterseite dafür (`web/lib/unterkategorien.json:54–59`); die Touren bleiben auf `/kategorie/familie`. Die Stadtführungs- und Outdoor-Touren haben echte Unterkategorien (`rundgaenge`, `kneipentouren`, `touren`, `open-air`) und erscheinen auf der jeweiligen Unterseite.

### Satz, JSON-LD und dünne Seite

D7 ändert die Zählung nicht. Kategorie- und Unterkategorieseite zählen weiter `events.length` einschließlich der Dauerangebote (`web/app/kategorie/[slug]/page.tsx:52`, `:73–77`, `web/app/kategorie/[slug]/[unter]/page.tsx:37`, `:57–61`). Live: Stadtführung 274, Familie 108, Outdoor 4, Rundgänge 141, Touren & Wandern 1, Open Air 1. Die Touren liegen im 30-Tage-Fenster (`datum_bis` 15.01.2027). Der Satz bleibt dieselbe Zahl wie die geladene Liste. `eventListeJsonLd` nimmt die ersten 30 Einträge derselben Liste (`web/lib/listen-json-ld.ts:11`, `:16–18`). `kategorieEvents` stellt Termine vor die Touren; auf langen Listen stehen in der ItemList weiter Termine. Auf `/kategorie/outdoor` (4 Einträge) und den beiden Outdoor-Unterseiten (je 1 Tour) stehen die Touren in der ItemList, mit kanonischer URL und Namen, ohne `startDate`. Die Grenze „dünne Seite“ bleibt `anzahl < MIN_EINTRAEGE` mit `MIN_EINTRAEGE = 5` (`web/lib/landing.ts:10`, `web/app/kategorie/[slug]/page.tsx:57–58`). Outdoor live 4 bleibt darunter, mit oder ohne die zwei Touren. Die Unterkategorie braucht zusätzlich einen freigegebenen Text (`web/lib/landing-listen.ts:33–36`); für `outdoor/touren` und `outdoor/open-air` fehlt er. Kostenlos und Stadtteil zählen ohne Dauerangebote, unverändert.

Die Teil-Sitemap der Kategorien zählt mit `findetStatt` ohne `mitDauerangeboten` (`web/lib/sitemap-gruppen.ts:120`, `:130–132`). Das ist derselbe Stand wie nach Schritt 3, D7 ändert ihn nicht. Outdoor bleibt in beiden Zählungen unter 5.

### Test

`web/tests/dauerangebote.test.ts:45–56` rendert `EventListe`. Mit 90 Terminen und einer Tour stehen Überschrift und Tour im HTML, die Tour nach der Überschrift. Nur die Tour: Leer-Hinweis und Tour. Drei Termine ohne Tour: keine Überschrift „Jederzeit machbar“. Der Lauf war grün. Dass die Tour nicht zusätzlich in der Terminliste steht, folgt daraus, dass ihr Titel erst nach der Überschrift vorkommt.

## Befunde

### 1. niedrig – Leer-Hinweis, wenn nur Touren da sind

D7 zeigt den Leer-Hinweis, sobald es keine Termine gibt, und den Block, sobald es Touren gibt (`web/components/landing.tsx:62–69`, `:84–92`). Der Test hält das fest (`web/tests/dauerangebote.test.ts:51–53`). Live haben `/kategorie/outdoor/touren` und `/kategorie/outdoor/open-air` je nur eine Dauerzeile und keinen Termin. Nach D7 steht dort der Satz „ein Termin“, darunter „Gerade keine Termine aus dem Bereich …“ (`web/app/kategorie/[slug]/[unter]/page.tsx:61`, `:83`) und darunter die Tour unter „Jederzeit machbar“. Die Tour bleibt sichtbar. Der Hinweis und der Satz widersprechen sich auf diesen beiden Seiten. Auf den Kategorieseiten mit Terminen tritt das nicht auf.

## pushfähig: ja
