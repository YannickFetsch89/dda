# Cursor-Prüfung: Fingerabdruck S5 + S5b + S5d (01.01.2027)

Grundlage: Plan `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` Fassung 6a, Abschnitte 3, S5, S5b, 8, 9
und Historie 01.01.2027 mit den drei Abweichungen. Branch `claude/fork-orte-guide-935048`, Commit `41b4723`.
Worktree `fork-orte-guide-935048`. `CLAUDE.md`. Kein Anwendungscode geändert.

Tests: `python -m unittest discover -s tests` → **1610 ok**.
`cd web; npx vitest run` → **118 Dateien, 1602 ok**.
`npx eslint` auf den geänderten Dateien unter `web/` → **0 Fehler**, 3 Warnungen in `liste.tsx` und der
Club-Seite, die schon vor diesem Commit dort standen.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**. Kein SQL. S5 und S5b gehören
in einen Deploy (K1).

Die Oberfläche dieses Commits ist nicht lokal ausgeliefert (im Worktree fehlt `web/.env.local`). Die
Live-Seite ROBERT. zeigt den heutigen Nachweis mit zwei Bildern noch ohne den S5d-Link, wie vor dem Deploy
zu erwarten.

---

## Kurz zu den Prüffragen

### 1. Grund-Tabelle (K5)

`scraper/orte/foto_markierung.py` und `web/lib/foto-markierung.ts` haben dieselben drei Anfänge in
derselben Reihenfolge: „altes Foto lädt nicht mehr“, „lädt nicht mehr“, „keine Place-ID“. Alles andere,
auch fehlender Grund, gilt als „nicht mehr unter den 10“. Vergleich über den Textanfang, Großschreibung
egal, Leerzeichen am Rand weg.

Beide Tests haben je ein Beispiel für jede Zeile der Tabelle in Abschnitt 3, dazu die drei festen Texte
ab S4 und einen unbekannten Text. Python prüft zusätzlich „  Lädt nicht mehr“. Die Dateien enthalten
gegenseitig die vier Kerntexte.

`markierungGilt` lässt die Markierung nur gelten, wenn ihr `name` der aktuelle Name ist (ohne `name`:
ja). Nach einer Neuwahl ist sie erledigt.

### 2. Anzeige: `ortBildUrl`, `ortZweitBildUrl`, Magazin, Aufrufer

`foto_neu_waehlen` steht in `EXTRAS_FELDER`. `ortLaden`, `orteLaden`, `clubOrteLaden`,
`spielplaetzeLaden` und `weihnachtsmarktLaden` lesen `SPALTEN_MIT_EXTRAS` und laufen durch
`normalisieren`. Damit bekommen Karten, Detailseiten, JSON-LD (Clubs, Kneipen, Weihnachtsmärkte) und
die Sitemap-Bilder der Weihnachtsmärkte die Markierung. Gastro-, Club- und Spielplatz-Einträge der
Sitemap tragen kein Bild. Das Magazin lädt `foto_neu_waehlen` in der eigenen Abfrage und reicht es
an `magazinOrtFoto` → `ortBildUrl`.

`ortBildUrl` gibt null nur, wenn kein eigenes `bild_url` gilt, ein Google-Foto da ist und
`titelGoogleWeg` greift: Schalter an, Rolle `titel`, Art „lädt nicht mehr“, markierter Name ist der
aktuelle. „nicht mehr unter den 10“ und „keine Place-ID“ lassen die normale `/ort-foto`-Adresse.
`ortZweitBildUrl` ebenso über `zweitGoogleWeg` nur für die Rolle `zweit`. Ein eigenes `bild_url`
(ohne `key=`) bleibt unberührt, auch wenn das Google-Foto markiert ist. Lokale Dateien unter
`/ort-bilder/` ebenso.

Schalter `FOTO_MARKIERUNG_AUSBLENDEN` ist an. Aus = heutiges Verhalten.

Folgen wie im Plan: Club-Seite ohne Bild (`{bild && …}`), Spielplatz und Weihnachtsmarkt mit
Typ-Ersatzbild, OG der Restaurant-, Kneipen- und Club-Seite ohne Bild wenn `ortBildUrl` null,
JSON-LD der Kneipen und Clubs nur mit Bild wenn die Adresse da ist. Social-Folien nutzen `ortBildUrl`
nicht.

F5: Fehlt das Titelbild, liefert `OrtHero` null; das Essensbild rückt nicht nach.

### 3. `/ort-foto`, Cache, Abweichung 1

`GET` lädt den Ort über `fotoOrt` (Sichtbarkeit wie bisher: Score, Club-Sichtbarkeit, Spielplatz,
Weihnachtsmarkt). Danach: lokales 308, dann Markierung „lädt nicht mehr“ der Rolle → `bildAntwort(null)`
**vor** `bildQuelle`. Das gilt für Titel und `?bild=zweit` und damit für alle Zweige von `fotoOrt`.
Schalter aus: `titelGoogleFotoWeg` / `zweitGoogleWeg` sind falsch, kein vorzeitiges 404.

`bildQuelle(slug, rolle, schluessel)` hat genau drei Argumente (K4). Der Schlüssel kommt aus
`cacheSchluessel(rollenQuelle(ort, rolle))` in `web/lib/ort-foto-quelle.ts`: `eigen:`, `kennung:`
oder `name:`, nur aus Serverdaten. `?v=` und andere Query-Werte zählen nicht. Ohne Kennung oder mit
`FOTO_CACHE_JE_KENNUNG` aus: der Name. `zweitBildQuelle` liefert die Kennung mit.

**Abweichung 1** stimmt. In Next 16.4.6 übernimmt ein äußerer `"use cache"`-Eintrag Tags und die
kürzere Lebensdauer innerer Cache-Einträge (`propagateCacheLifeAndTagsToRevalidateStore` in
`use-cache-wrapper.js`, Zweig `outerWorkUnitStore.type === 'cache'`). `fotoOrt` ruft `ortLaden` & Co.
mit Tag `orte` und `expire` 3600. Läge dieser Weg in `bildQuelle`, hinge jeder Foto-Eintrag am
Sammel-Tag `orte` und wäre spätestens nach einer Stunde alt – jede Admin-Änderung an irgendeinem Ort
würde alle gemerkten Google-Adressen verwerfen. `fotoStand` liest deshalb ungecacht `typ`, `bild_url`,
`google_foto` und `bild_zweit` des aktiven Ortes.

`fotoStand` gegenüber `fotoOrt`: Die Sichtbarkeit (Club-Profil, Score, Club unter 7) bleibt in `GET`.
`bildQuelle` ist nicht exportiert und wird nur nach erfolgreichem `fotoOrt` und mit Schlüssel
aufgerufen. `fotoStand` filtert `aktiv = true`. Ein unsichtbarer Club oder ein Ort unter Score 7
kommt über `GET` nicht bis `bildQuelle`. Eine Sicherheitsregel der Auslieferung geht dabei nicht
verloren. `fotoStand` braucht die Markierung nicht: die prüft `GET` vorher.

Lesefehler oder `leseClient()` fehlt: `fotoStand` gibt null, der gelesene Schlüssel passt nicht,
5 Minuten kein Bild (`expire: 600`). Gerade getauschtes Foto: `GET` kann noch den alten Schlüssel
aus dem Orte-Cache bilden, `fotoStand` sieht die neue Kennung, wieder 5 Minuten kein Bild statt der
alten Adresse. Stimmt der Schlüssel (neue Name, gleiche Kennung), holt `bildQuelle` Google mit dem
**aktuellen** Namen aus `fotoStand`.

Lebensdauern: Treffer 30–45 Tage, Weihnachtsmärkte höchstens 30 Tage (`typ` aus `fotoStand`).
Vorübergehender Fehler 5 Minuten. Fehlschlag bis S4 unverändert
`{ stale: 3600, revalidate: TAG, expire: 2 * TAG }` (K3, L2).

### 4. S5d, Abweichung 2, OrtHero

`googleFotoLink` baut
`https://www.google.com/maps/place//data=!3m4!1e2!3m2!1s<Kennung>!2e10` und prüft
`^[A-Za-z0-9_-]{8,200}$`. Ohne gültige Kennung kein Link. Die Place-ID kommt nicht vor
(Abweichung 2). Die öffentliche Live-Seite liefert die Kennung nicht im HTML; die zwei Stichproben
vom 01.01.2027 habe ich nicht mit einer Kennung aus der Datenbank wiederholt. Der gebaute Link ist
genau die Vorlage aus `foto_kennung.py` ohne den Orts-Teil, den Google laut Abweichung mit der
Place-ID der Places API nicht als Foto-URI nimmt.

`ortGoogleFotoLink`: kein Link bei eigenem `bild_url` und bei ausgeblendetem Google-Foto.
`ortZweitNachweis.original` nur beim Google-Zweitbild, nicht beim eigenen. Karten und Magazin ohne
Link.

OrtHero: ein Bild → „· auf Google Maps“ neben dem Urheber. Zwei Bilder, gleicher Nachweis → eine
Zeile mit „Hauptfoto“ und „Foto rechts“, wenn beide Kennungen da sind; fehlt eine, ein Link mit
klarem Text. Zwei Bilder, verschiedener Nachweis → je Zeile der eigene Original-Link. Club,
Spielplatz und Weihnachtsmarkt setzen `GoogleOriginal` in den Nachweis, nur wenn ein Foto gezeigt
wird.

### 5. Admin, N9

Liste: Marke mit Rolle, Art und „sichtbar bis ca.“ bzw. „nicht mehr sichtbar“, Link
`/admin/orte/<id>#bild`. Ortsseite: `id="bild"` am Bildabschnitt, Art, Datum, bei Übergang
„ca. bis …“. „sichtbar bis ca.“ = Markierungsdatum + 14 Tage, nicht bei „lädt nicht mehr“.
Cockpit bleibt die Zahl mit Link auf den Filter `foto_neu`.

N9: `normalisieren` → `extrasIntern`; Magazin → `fotoIntern`; Admin-GET und Liste → `fotoIntern`.
`abdruck` und `name_datum` gehen nicht an den Browser. Tests dazu in `foto-abdruck.test.ts` und
`admin-ort-bild-abdruck.test.ts`. Magazin-Karten geben nur `bild` und `nachweis` weiter.

### 6. Tests, Schalter, Rückweg, Abweichung 3

Schalter: `FOTO_MARKIERUNG_AUSBLENDEN`, `FOTO_CACHE_JE_KENNUNG`, beide an, Rückweg aus + Deploy.
S5d ohne Schalter. Sitemap-Test: `foto_neu_waehlen` in `ausgenommen`.

Wochenmail fehlt in S5 (Abweichung 3): sie soll montags nach dem täglichen Lauf kommen, den es erst
mit S4 gibt. Die Admin-Übersicht ist da. Kein fehlender Rückweg.

Lücken in der Absicherung: S5-1. Fehlendes Beispiel „keine Place-ID“ in der **Anzeige** (nicht in
der Grund-Tabelle): `fotoLaedtNichtMehr` ist nur bei Art „lädt nicht mehr“ wahr, der Code blendet
dann nicht aus.

---

## Befunde

### S5-1 · niedrig · `web/tests/foto-markierung.test.ts` · Route und Schalter nur als Quelltext

Die Tests lesen `route.ts` und zählen `FOTO_MARKIERUNG_AUSBLENDEN &&`. Es gibt keinen Lauf von `GET`
mit Markierung, mit `?bild=zweit` und mit Schalter aus (K1), und keinen Lauf, der denselben
Cache-Eintrag bei neuem Namen belegt. Die Schlüsselgleichheit prüft `cacheSchluessel` direkt. Für den
heutigen Code reicht das; ein späterer Umbau der Reihenfolge in `GET` fiele nur auf, wenn der Text
noch passt.

Vorschlag: ein Routen-Test mit gemocktem `fotoOrt` / `bildQuelle`, einmal Schalter an und aus.

### S5-2 · niedrig · `web/lib/admin/cockpit.ts` Z. 200–207 · Cockpit ohne Art und „sichtbar bis“

Plan S5 nennt die Übersicht als Liste und Cockpit mit Rolle, Grund, Datum und „noch sichtbar bis ca.“.
Das Cockpit zeigt weiter nur die Anzahl und verlinkt auf `?filter=foto_neu`. Liste und Ortsseite haben
die Angaben. Ein Klick vom Cockpit landet auf der Liste.

Vorschlag: belassen, oder im Cockpit-Hinweis die Zahl der schon unsichtbaren Markierungen nennen.

---

## Was trägt

- Grund-Tabelle in Python und TypeScript gleich, je Zeile ein Beispiel.
- Null nur bei „lädt nicht mehr“ der jeweiligen Rolle und nur mit Schalter; eigenes Bild bleibt;
  Aufrufer über `EXTRAS_FELDER` bzw. die Magazin-Abfrage.
- `/ort-foto` 404 vor Cache und Google; `bildQuelle` mit drei Argumenten; Schlüssel nur aus Serverdaten.
- Abweichung 1 ist durch Next 16 gedeckt; `fotoStand` umgeht die Sichtbarkeitsprüfung nicht.
- S5d-Link nur aus geprüfter Kennung; OrtHero trennt die Links bei zwei Bildern.
- Admin zeigt Art, „sichtbar bis ca.“ und springt nach `#bild`; N9 hält den Abdruck intern.
- Schalter und Rückweg stehen; Wochenmail bewusst mit S4.

S5-1 und S5-2 sind niedrig. Offene Punkte hoch oder mittel: keine.

pushfähig: **ja**
