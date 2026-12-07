# Cursor-Prüfung 7 – Bauplan Social Stufe 2a, neunte Fassung, 05.12.2026

Geprüft: nur die Änderungen seit Bericht 6, also Abschnitt 10.7 (F32–F37) und die dazu geänderten Stellen in den Abschnitten 2, 3, 4, 6, 7 sowie F1, F4, F8, F9 und F22. Gegen `web/lib/social/auswahl.ts`, `pipeline/social.py` (`termine`, `magazin_termin`, `SLOT_REIHE`) und `database/social_2026-11-30.sql` (Wochenplan-Default, `admin_social_einstellungen`). Kein Code geändert.

## F32–F36

**F32.** Das Titel-Layout ist Folienart der ersten Folie plus Farbwelt, bei `event` zusätzlich `layout`. Damit ist jede Standardwoche eindeutig, auch ohne R2 und mit dem Wechsel R4/R6:

| Folge | Layouts | Kollision |
|---|---|---|
| Mo Wochenvorschau → Di R1 | `titel`+Magazin → `event`+Vollbild | keine |
| Di → Mi R4 oder R6 | `event` → `liste` oder `zahl` | keine |
| Mi → Do R2 oder klassisch | `liste`/`zahl` → `collage` oder `titel`+klassisch | keine |
| Do klassisch → Mo | `titel`+klassisch → `titel`+Magazin | keine, die Farbwelten sind verschieden |
| Monats-Tipps 20:00 dazwischen | `papier`+Magazin | andere Folienart als der Nachbar |

Klassisch, Magazin und `papier` haben kein Ersatz-Layout. Treffen zwei trotzdem auf dasselbe Layout, bleibt es und der Admin zeigt den Hinweis. Das Reel zählt nicht. Gleiche `geplant_fuer` löst `SLOT_REIHE`, nicht die Uhrzeit. Im Standardplan gibt es nach F35 keine zwei Feed-Posts auf derselben Minute; die Reihenfolge ist dann die Uhrzeit.

**F33.** Der Fall `wochenende` in `auswahl.ts` ist `wochenendProgramm`, danach `tagesRang` von Freitag bis Sonntag, ohne Doppelte. R2 und R4 filtern diese Liste erst danach. Sechs Gratis-Events außerhalb der zehn Tipps bleiben Kandidaten. Bildregel, höchstens zwei je Kategorie, Sperre und 40 Prüfungen bleiben. Der Test in F37 nennt die Kategorie-Grenze nicht: sechs Gratis-Events einer Kategorie liefern höchstens zwei Folien, R2 fällt dann auf klassisch zurück.

**F34.** `liste.titel` ist fest („Unter 10 €“, bei lauter Gratis-Events „Gratis am Wochenende“). Der Aufhänger steht in `liste.unter`, höchstens 60 Zeichen, im Admin änderbar, Gratis-Formulierungen nur wenn alle Events kostenlos sind. F8 nennt dasselbe Feld. F9 verweist auf F34; „Für unter 10 €“ gilt daneben nicht. F12 lässt die Titelfolie stehen und koppelt Punkte an die Event-Folien; der änderbare Text ist `liste.unter`, nicht `liste.titel`. F22 übernimmt bei `bild` den Aufhänger in `liste.unter` und schreibt die Caption nicht neu.

**F35.** `magazin_termin` nimmt die Uhrzeit aus dem Wochenplan. 20:00 liegt neben 18:00, der Vorlauf von 12 Stunden wird dadurch nicht knapper: ein Beitrag, der um 8 Uhr erscheint, erreicht um 20 Uhr denselben Tag eher als um 18 Uhr. `social_faellige` sortiert heute nur nach `geplant_fuer`. Der Plan verlangt bei Gleichstand `SLOT_REIHE`. Das ist eine Ergänzung der Sortierung, kein Widerspruch zum bestehenden Takt.

**F36.** Eindeutig und wiederholbar. Schlüssel ist `slot`: fehlt er, wird der Eintrag angehängt; ein zweiter Lauf findet ihn und hängt nichts an. `tipp-woche` und jede andere Uhrzeit bleiben. `monats-tipps` wechselt nur von 18:00 auf 20:00. 19:00 oder ein schon gesetztes 20:00 bleiben. Die lebende Zeile ändert ein `UPDATE` auf `id = 1`. Der Spalten-Default und `INSERT … ON CONFLICT DO NOTHING` im ausgeführten SQL lassen sie unverändert. `admin_social_einstellungen` ersetzt den Plan nur, wenn der Admin einen neuen schickt; die Ergänzung läuft nicht durch diese Funktion.

Ein späteres Zurückstellen der Monats-Tipps auf 18:00 gilt beim nächsten Lauf wieder als „noch nicht umgestellt“ und wird auf 20:00 gesetzt. Das steht so in F36.

## Befunde

### 1 · gering · Plan F22 und F34

**Befund.** `liste.titel` hängt davon ab, ob alle Events kostenlos sind. F22 vergleicht bei gleichen Events Titel, Datum, Uhrzeit, Ort und Bild, nicht den Preis und nicht `liste.titel`. Steigt ein Preis von 0 € auf 9 €, bleiben die `event_ids`, der Kurzschluss schreibt nichts. Die Folie sagt weiter „Gratis am Wochenende“, `liste.unter` kann die Gratis-Formulierung behalten. Umgekehrt, alles wird kostenlos, bleibt „Unter 10 €“ stehen; das ist noch wahr.

**Vorschlag.** `liste.titel` als Grafikfeld ohne Modelltext führen, Änderung zählt als `bild`. Die Caption bleibt, `liste.unter` wird mit übernommen. Enthält `liste.unter` danach eine Gratis-Formulierung, obwohl nicht mehr alle Events kostenlos sind, ist das `text` und die Caption neu.

### 2 · gering · Plan F37, Test zu F33; `auswahl.ts` `JE_KATEGORIE_MAX`

**Befund.** Der Test „sechs Gratis-Events mit Bild, keins unter den Tipps → R2“ gilt nur, wenn die Kategorie-Grenze sie nicht auf unter vier Folien drückt. Höchstens zwei Events je Kategorie sind weiter in Kraft. Sechs Events einer Kategorie ergeben zwei Folien, R2 entfällt.

**Vorschlag.** Im Test mindestens drei Kategorien, damit die sechs Events auch vier Folien ergeben.

## Gesamturteil

**Freigabefähig: ja.**

F32 macht die Rotation jeder Standardwoche eindeutig, mit und ohne R2, mit R4 oder R6 und mit den Monats-Tipps dazwischen. F33 trifft die Kandidatenliste des Donnerstags. F34 passt zu F8, F9, F12 und zur Übernahme der Modelltexte in F22. F36 ergänzt den gespeicherten Plan ohne Doppel und ohne die übrigen eigenen Zeiten anzufassen. Die zwei Punkte ändern die Regeln nicht, sie machen den Vergleich und den Test vollständig.
