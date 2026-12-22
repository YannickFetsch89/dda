# Cursor-Prüfung: D29–D32 (Prüfung 21.12.2026)

Geprüft am 21.12.2026 auf `claude/fork-scraper-6874a2`, Commit `5395007`, Diff gegen `adb90f6`. Gegenstand sind die Umsetzungsnotizen D29–D32 in `docs/plan-ausstellungen-2026-12-10.md`, Anhang D, Abschnitt „Prüfung 21.12.2026“. Kein Code geändert.

**Ergebnis:** ein neuer Befund, Nr. 56 mittel. pushfähig: nein.

## 1. D29 Nachladen mit Vorrang

`seiten_laden` baut zuerst die Nachlade-Liste: Ausstellungen ohne `firstDate`, danach Seiten ohne Termine (`scraper/tier1/visitduesseldorf_fuehrungen.py:408–411`). Dann lädt `nachladen_bis` bis `NACHLADEN_VORRANG` (30), danach die geänderten Seiten mit neuestem `lastmod`, danach der Rest bis `MAX_NEU_JE_LAUF` (200) (`:432`, `:435–443`, `:467`).

`neu_geladen` steigt nur bei erfolgreichem Lesen (`:428`, `:460`). Die Grenze 200 gilt in beiden Nachlade-Aufrufen und in der Schleife der geänderten Seiten (`:417`, `:441`). Eine nachgeladene Seite übernimmt den `lastmod` der Sitemap (`:427`). Die Schleife der geänderten Seiten überspringt sie danach als unverändert (`:437–438`). Der Test lädt die Ausstellung mit neuem `lastmod` nur einmal (`tests/test_visit_ausstellungen.py:150–152`).

Scheitert das Lesen (`roh` ist `None`), bleibt der alte Stand, die URL steht in `erledigt` (`:423–425`). In derselben Runde kommt sie nicht noch einmal. Im nächsten Lauf steht sie wieder auf der Nachlade-Liste. Eine Endlosschleife in einem Lauf entsteht nicht. Anders als bei geänderten Seiten zählt das Nachladen keine `fehlversuche` (`:439–440`); eine dauerhaft unlesbare Seite wird also jeden Lauf erneut versucht. Das Kontingent 200 bleibt davon unberührt, weil ein Fehlschlag `neu_geladen` nicht erhöht.

Das Log zählt unter den in dieser Runde versuchten URLs diejenigen, deren `roh` weder `ausstellung_ohne_spanne` noch `ohne_termine_gelesen` erfüllt (`:468–472`). Fehlgeschlagene und noch nicht versuchte Seiten zählen nicht als nachgeladen. Die Tests prüfen die Reihenfolge und das volle Kontingent (`tests/test_visit_ausstellungen.py:110–154`), nicht den Log-Text.

Nach dem ersten Lauf mit Spannen muss `database/ausstellungen_visit_tageszeilen_2026-12-18.sql` erneut laufen, für alle Visit-Ausstellungen (D29).

## 2. D30 Automatisch ganztägig

`ganztaegigAutomatisch` schließt `musik` und Kultur mit theater/oper-tanz/film/comedy aus (`web/lib/datum.ts:95–98`). `istGanztaegig` nutzt diese Regel nach Uhrzeit und gespeicherter Wahl (`:107–110`). Python spiegelt dieselbe Regel (`pipeline/ganztaegig.py:37–52`). `/ausstellungen` nutzt dieselbe Bühnen-Menge (`web/lib/landing-listen.ts:39`, `:49`). Eine Ausstellung ohne Unterkategorie bleibt ganztägig (`web/tests/ganztaegig-ausstellungen.test.ts:259`).

Die Wochenend-Tipps rufen `istGanztaegig` mit dem ganzen Event (`web/lib/ableitungen.ts:360`). Der Event-Pool lädt `unterkategorie` (`web/lib/daten.ts:21`, `:110`).

Karten, Zeitspalte, Eventseite und Social-Auswahl rufen `ganztaegigAnzeigen` (`web/lib/datum.ts:128`, `web/lib/termine.ts:146`, `:152`, `web/app/event/[kategorie]/[slug]/page.tsx:216`, `web/app/api/intern/social-auswahl/route.ts:163`). `ganztaegigAnzeigen` reicht `unterkategorie` nicht an `istGanztaegig` weiter (`web/lib/datum.ts:119`). Das ist Befund Nr. 56.

Die Meldungs-Mail bekommt `kategorie`, aber keine Unterkategorie (`database/meldung_vorhanden_2026-11-30.sql:21`, `:62`). Der Ausschluss `musik` greift dort, der Ausschluss der Spielzeiten nicht. D30 hält das fest.

Nachgestellt mit einer Comedy-Laufzeit ohne Uhrzeit: `istGanztaegig` ist falsch, `ganztaegigAnzeigen` wahr, `metaZeile` „ganztägig · läuft bis 10.01.“, `zeitKurz` „ganztägig“. Dieselbe Reihe als `musik`: `metaZeile` „läuft bis 12.07.“.

## 3. D31 Hinweis nur bei Kultur

`prompt_bauen` setzt den Ausstellungs-Hinweis nur bei `kategorie == "kultur"` und nur, wenn ein Event im Bündel mindestens 7 Tage läuft (`pipeline/unterkategorien.py:87–90`). Die Laufzeit steht weiter in jeder Zeile (`:83`). Der Test für die Tonhalle-Reihe prüft beides (`tests/test_unterkategorien_laufzeit.py:30–34`).

## 4. D32 Kunstpalast

Der JSON-LD-Zweig liest Tag und Uhrzeit über `iso_tag`/`iso_uhrzeit` und behält eine laufende Ausstellung über `json_ld_zeitfelder` (`scraper/tier2/kunstpalast.py:155–165`, `:204`). Das entspricht der Kunsthalle (`scraper/tier2/kunsthalle.py:183–191`, `:232`). Die Fallbacks `__NEXT_DATA__` und HTML verwerfen weiter Beginn vor heute (`kunstpalast.py:280`, `:377`); die Kunsthalle tut das im HTML-Zweig ebenso (`kunsthalle.py:296`). Der Test behält eine laufende Ausstellung und rechnet Mitternacht mit Zone für alle vier Häuser (`tests/test_ganztaegig_quellen.py:139–161`). Das Haus bleibt im Admin aus.

## 5. Tests

Python `tests.test_visit_ausstellungen`, `tests.test_ganztaegig`, `tests.test_ganztaegig_quellen`, `tests.test_unterkategorien_laufzeit`: 45 Tests grün. Vitest `web/tests/ganztaegig-ausstellungen.test.ts`: 29 Tests grün.

Die neuen Fälle treffen D29 (Vorrang, kein zweiter Abruf), D31 (Hinweis nur bei Kultur), D32 (laufende Ausstellung, ISO) und D27 (Craft Studio, RSH). D30 prüfen die Tests nur über `istGanztaegig` (`web/tests/ganztaegig-ausstellungen.test.ts:252–255`, `tests/test_ganztaegig.py:41–47`). `ganztaegigAnzeigen` und `metaZeile` für eine Spielzeit fehlen; deshalb bleibt Nr. 56 in den Tests unsichtbar.

## Befunde

**Nr. 56, mittel, Anzeige ignoriert die Unterkategorie.** D30 nimmt Konzertreihen und Spielzeiten von der Automatik aus, damit Tonhalle-Reihen und Varieté-Shows ohne Uhrzeit nicht „ganztägig“ heißen (`docs/plan-ausstellungen-2026-12-10.md:1050`, `:299–301`). `istGanztaegig` setzt das um (`web/lib/datum.ts:107–110`). `ganztaegigAnzeigen` baut das Event ohne `unterkategorie` neu (`:119`). Für eine Kultur-Laufzeit mit Unterkategorie `comedy` ist `istGanztaegig` falsch, die Meta-Zeile schreibt trotzdem „ganztägig · läuft bis …“, die Zeitspalte „ganztägig“, die Eventseite „ganztägig“. Musik ist nicht betroffen, weil der Ausschluss nur die Kategorie braucht (`:96`). Vorschlag: `unterkategorie` in dem Objekt von `ganztaegigAnzeigen` mitgeben; Test mit `metaZeile` und `ganztaegigAnzeigen` für Comedy und Theater.

## pushfähig: nein

## Nachprüfung

Geprüft am 22.12.2026, Commit `162bfe7`, Diff gegen `5395007`. Kein Code geändert. Python `tests.test_visit_ausstellungen`, `tests.test_ganztaegig`, `tests.test_ganztaegig_quellen`, `tests.test_unterkategorien_laufzeit`: 45 Tests grün. Vitest `ganztaegig-ausstellungen.test.ts` und `ende-offen.test.ts`: 43 Tests grün.

**Befund 56: behoben.** Keine neuen Befunde.

Seit `5395007` ändern sich am Code nur `web/lib/datum.ts` und der neue Test. D29, D31 und D32 sind unverändert: Nachladen mit Vorrang (`scraper/tier1/visitduesseldorf_fuehrungen.py:408–432`, `:467`), Hinweis nur bei Kultur (`pipeline/unterkategorien.py:87–90`), Kunstpalast mit `iso_tag` und `json_ld_zeitfelder` (`scraper/tier2/kunstpalast.py:159–165`).

### Nr. 56

`ganztaegigAnzeigen` reicht `unterkategorie` an `istGanztaegig` weiter (`web/lib/datum.ts:119`). `metaZeile`, `zeitKurz` und `zeitLang` rufen weiter `ganztaegigAnzeigen` (`:128`, `web/lib/termine.ts:146`, `:152`). Die Eventseite ebenso (`web/app/event/[kategorie]/[slug]/page.tsx:216`). Die Social-Auswahl setzt `ganztaegig` über dieselbe Funktion (`web/app/api/intern/social-auswahl/route.ts:163`). Die Wochenend-Tipps rufen `istGanztaegig` mit dem ganzen Event (`web/lib/ableitungen.ts:360`).

Der Pool, `eventLaden` und `magazinPoolLaden` laden `unterkategorie` (`web/lib/daten.ts:21`, `:110`, `:323–325`, `:335–349`). Die Karten und Listen übergeben das ganze Event an `metaZeile` und `zeitKurz` (`web/components/karten.tsx:109`, `:154`, `web/app/page.tsx:343`).

Python `ganztaegig_anzeigen` liest das ganze Dict (`pipeline/ganztaegig.py:55–57`). Die Meldungs-Mail bekommt weiter keine Unterkategorie (`pipeline/meldung_mail.py:112`); D30 hält das fest. `pipeline/social.py` schreibt nur das Feld, das die Auswahl-Route liefert (`:341–342`).

Nachgestellt mit derselben Comedy-Laufzeit wie in der ersten Prüfung: `istGanztaegig` falsch, `ganztaegigAnzeigen` falsch, `metaZeile` „läuft bis 10.01.“, `zeitKurz` und `zeitLang` leer. Dieselbe Laufzeit als Ausstellung: „ganztägig · läuft bis 10.01.“ und „ganztägig“. Theater ebenso ohne das Wort. Ohne Unterkategorie bleibt die Kultur-Laufzeit ganztägig, wie D30 es für fehlende Unterkategorie vorsieht.

### Tests

„Anzeige folgt D30“ prüft für die Comedy-Laufzeit `ganztaegigAnzeigen`, `metaZeile`, `zeitKurz` und `zeitLang` (`web/tests/ganztaegig-ausstellungen.test.ts:268–272`). Die Gegenprobe mit Unterkategorie `ausstellungen` erwartet das Wort wieder (`:274–278`). Die Eventseite hängt an `ganztaegigAnzeigen`; ein eigener Seitentest fehlt, die Funktion ist dieselbe.

pushfähig: ja
