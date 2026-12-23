# Cursor-Nachprüfung: Plan Crawl-Geschwindigkeit (21.12.2026, Runde 4)

Grundlage: `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Entwurf Runde 4), Bericht `docs/cursor-nachpruefung3-crawl-geschwindigkeit-plan-2026-12-21.md`, `CLAUDE.md`, Code im Worktree, Next.js 16.4.6, Doku unter `web/node_modules/next/dist/docs/` und Quelltext unter `web/node_modules/next/dist/server/`. Code und Plan unverändert. Nicht committet.

Maßstab: **umsetzungsreif: ja** nur ohne offene Befunde hoch oder mittel.

## 1. R1–R9

| Befund | Stand | Was noch fehlt |
|---|---|---|
| R1 Rahmen im Root-Layout | teilweise | `rahmenDaten()` mit Profil `seite` ist der richtige Schnitt für `eventPoolLaden` und `guideZahlenLaden`. Der Test sucht nur in Route, Layout und `rahmen.tsx`. Bausteine, die die Seite selbst rendert, laden weiter direkt (S1). |
| R2 Einzel-Lader der Detailseiten | weitgehend | Die Tabelle nennt Event, Ortsseite, Restaurant, Kneipe, Club, Spielplatz und Weihnachtsmarkt. Die heutigen Lader stimmen. Offen bleibt die Reihe in Gruppe 3 (S4) und die Fehlerregel der Listen-Lader in Kind-Bausteinen. |
| R3 nicht gefunden / nicht ladbar | teilweise | E4 verlangt das für die Einzel-Lader. `reiheLaden` gibt bei fehlendem Client und bei Lesefehler weiter `null` zurück (S4). |
| R4 ID-Herkunft der Admin-Routen | teilweise | Die sieben Routen stimmen, Seiten-Tags nach ID lösen das Slug-Problem. Die Tabelle ist an drei Stellen falsch oder unvollständig, und die Grenze 200 IDs greift schon bei der erlaubten Sammelgröße (S3). |
| R5 Spike Punkt 9 | erledigt | Punkt 9 gehört zur Bestätigung, läuft nur lokal, prüft Inhalt, Fehlerstatus und fehlende Ablage. |
| R6 verkürzter Erneuerungstakt | erledigt | E4 und Spike Punkt 9 nennen 3–30 Sekunden als erwartet. |
| R7 Frühjahrsnacht | erledigt | E11 nennt 03:30 Uhr am 28.03.2027 und die Tagesmarke am 31.10.2027. |
| R8 Frist nach dem anstoßenden Abruf | erledigt | Abschnitt 3, E5 und die Abnahme zählen die etwa 10 Minuten ab dem Abruf, der die Erneuerung anstößt. F5 (b) ist mitgeteilt, Bestätigung mit der Freigabe. |
| R9 Ablagepfad | erledigt | Spike Punkt 4 erwartet `server/app` und lässt `route-cache` zu. |

## Befunde

### S1 · hoch · Plan E4, Spike Schritt 2 · Bausteine unter der Seite, `web/components/magazin-verweise.tsx`

`rahmenDaten()` reicht für den Rahmen. `konto.tsx`, `push.tsx`, `app-bruecke.tsx` und `cookie-banner.tsx` sind Client-Bausteine und rufen keinen `"use cache"`-Lader auf. `generateViewport` gibt es in `web/app` nicht. `app/guides/layout.tsx` lädt keine Daten. Das Root-Layout hat kein `generateMetadata` mit Daten.

Die Event-Seite rendert aber `ErwaehntImMagazin` (`page.tsx` Zeilen 3 und 367). Der Baustein ruft `beitraegeLaden()` auf, und der zugrunde liegende Lader setzt `cacheLife` mit `expire: 600` (`magazin-daten.ts` Zeilen 15, 81–84). `MAGAZIN_VERLINKT` ist an (`schalter.ts` Zeile 29). Diese Grenze läuft direkt unter der Seite, nicht in `eventSeiteDaten`. Der Seiteneintrag bekommt das Minimum und damit `expire` 600 statt 14 Tage. Nach 10 Minuten ohne Abruf ist die Seite weg. Spike-Punkt 5 (Abruf nach über einer Stunde) würde das zeigen; der Plan nennt die Ursache nicht.

Dasselbe Muster haben die Guide-Details und die Ortsseite: `EventsInDerNaehe`, `Aehnliche`, `OrtProgramm`, `Cafes` und `InDerNaehe` rufen `eventPoolLaden`, `orteLaden`, `spielstaettenLaden`, `programmLaden` und `naheCafesLaden` in eigenen Server-Bausteinen auf, nicht in der Seitendatei. Deren `expire` 3600 hält den Eintrag bei einer Stunde, auch wenn `…SeiteDaten` 14 Tage meldet. Der Test in E4 durchsucht diese Bausteine nicht.

`naheCafesLaden` setzt bei Fehler `cacheLife(KURZ)` mit `expire` 120 und gibt `null` zurück (`orte.ts` Zeilen 343–349). Unter `'navigation'` ist `expire` unter 300 Sekunden (`MIN_PRERENDERABLE_EXPIRE` in `use-cache/constants.js` Zeile 28) ein dynamisches Loch; `'navigation'` verbietet ein Teilergebnis.

Vorschlag: In E4: Jede `"use cache"`-Grenze, die die Seite über einen Baustein erreicht, zählt wie ein direkter Lader-Aufruf. `eventSeiteDaten` und die äußeren Funktionen der Guide-Details liefern auch Magazin-Verweise, Nähe, Programm und ähnliche Orte. Der Test gegen direkte Lader-Aufrufe schließt die Bausteine ein, die die umgestellten Seiten rendern (`magazin-verweise.tsx`, `ort-programm.tsx` und die Abschnitte in den Seitendateien). Der Spike baut das für die Event-Seite mit ein, sonst kann Punkt 3 oder 5 nicht stimmen.

### S2 · mittel · Plan E4 · `rahmenDaten()` wirft nicht

Auf dem Erfolgspfad ist „wirft nicht“ mit `'navigation'` vereinbar: Die inneren Lader haben dann `expire` 3600, die äußere Grenze meldet ihre 14 Tage. `eventPoolLaden` liefert bei Fehler Beispieldaten und behält den normalen Takt (`daten.ts` Zeilen 271–276).

`guideZahlenLaden` setzt bei Fehler `cacheLife` mit `expire` 120 (`guide-zahlen.ts` Zeilen 19–21). Dieser `cacheLife`-Aufruf ist ausdrücklich. Die Prüfung auf verschachtelte kurze Laufzeit greift nur, wenn `expire` nicht ausdrücklich gesetzt ist (`use-cache-wrapper.js` Zeilen 1788–1789). Ein ausdrückliches `expire` 120 wird trotzdem aus dem statischen Teil genommen (Zeilen 1755–1758) und zur Laufzeit nachgereicht. `ensureStatic = 'navigation'` lässt kein Teilergebnis zu (`app-render.js` Zeile 5934). Scheitert das Zählen der Guide-Zahlen beim Build oder bei der Erneuerung, bleibt der Rahmen ohne Wurf nicht statisch.

Vorschlag: `rahmenDaten` fängt den Fehler und liefert die Leiste ohne Zahlen, ruft aber keinen Lader auf, der dabei `expire` unter 5 Minuten setzt. `guideZahlenLaden` braucht dafür einen Pfad ohne `KURZ`, oder `rahmenDaten` zählt selbst und setzt bei Fehler dasselbe Profil `seite`. Der Satz „wirft nicht“ bleibt für die dynamischen Seiten richtig, muss aber diesen kurzen Takt ausschließen.

### S3 · mittel · Plan E5 · Tabelle der Admin-IDs und Grenze 200

Die Einzel-Lader-Tabelle trifft den Code: Event `eventLaden`, Ortsseite `spielstaetteLaden`, Restaurant und Kneipe `ortLaden`, Club `clubLaden` aus `clubOrteLaden`, Spielplatz `spielplatzLaden` aus der Liste, Weihnachtsmarkt `weihnachtsmarktLaden` aus der Liste. Tags nach ID passen, weil `protokoll` nur `ziel_id` kennt.

Die ID-Tabelle weicht vom Code ab:

- `events/[id]` nennt nur „das Event | Pfad“. Die Aktion `dublette` ändert auch das behaltene Event (`body.behalten`); heute leert die Route den Cache für `behalten` (`events/[id]/route.ts` Zeilen 78–93). Beide IDs brauchen `{ expire: 0 }`.
- `meldungen` nennt `ziel.id` aus der vorhandenen Zeile. Das gilt für die Aktion `vorhanden` (`meldungen/route.ts` Zeile 303). `freigeben` legt ein neues Event an und kennt dessen ID als Rückgabe von `freigeben` (Zeile 271), nicht als `ziel.id`.
- `orte/[id]` listet Bearbeiten, Bild, `zuordnung_loesen`, `schliessen` und `zusammenlegen`. `cacheLeeren` steht auch nach `score`, freigegebenem `text`, `instagram` mit Übernehmen sowie `club`, `wm` und `spielplatz` (Zeilen 130–140, 201, 225). Die Orts-ID steht im Pfad; die Tabelle sollte diese Aktionen nennen, sonst fehlen sie in den Tests.
- `vorschlaege/[id]` und `sammel`: Die IDs stehen in `vorschlag`. Dublette: `behalten` und `dublette`. Gebiet und Adresse und `ort_id`: `event`, bei `ort_id` zusätzlich `ort_id`. Ortsname: das Array `events` (`admin_vorschlaege_orte_2026-11-23.sql` Zeilen 46 und 95–122). `sammel` liest heute `id, art, status`, nicht `vorschlag`. Ein Ortsname-Vorschlag kann viele Events ändern.
- `empfehlungen`: `flaggenUpdate` setzt nur das eine Event (`empfehlungen.ts` Zeilen 123–134). Einen zweiten Träger, dessen Kennzeichen die Route löscht, gibt es im Code nicht. Die Pfad-ID reicht.

Die Sammel-Route nimmt schon heute höchstens 200 Vorschläge (`sammel/route.ts` Zeile 18). Ein `ort_id`-Vorschlag ändert ein Event und einen Ort, also zwei IDs. Schon 101 solche Vorschläge liegen über 200 IDs. Dann würde die Route den Sammel-Tag mit `{ expire: 0 }` leeren und alle Seiten kalt machen, obwohl die Einzel-Tags der Zweck von E5 sind. Die Grenze 200 ist deshalb zu niedrig.

Vorschlag: Die Tabelle gegen die Aktionen oben korrigieren, einschließlich `vorschlag.events` beim Ortsnamen und beider Event-IDs bei der Dublette. Die Grenze an die Sammel-Route koppeln: Einzel-Tags für alle IDs eines Aufrufs, solange die Route die IDs lesen kann. `{ expire: 0 }` auf dem Sammel-Tag nur, wenn die IDs nicht ermittelbar sind, nicht schon ab 201 IDs.

### S4 · mittel · Plan E4/E5, Gruppe 3 · `web/lib/reihen.ts`

E5 sagt, Gruppe 3 und 4 seien Listenseiten ohne eigenen Datensatz. `/reihe/[slug]` lädt `reiheLaden(slug)` (`reihe/[slug]/page.tsx` Zeilen 19 und 41). Der Lader liest eine Reihe und ihre Termine. Fehlt der Client oder scheitert die Abfrage, gibt er `null` zurück (`reihen.ts` Zeilen 32–35). Die Seite ruft dann `notFound()` auf. Ein Datenbankfehler kann so eine gespeicherte 404-Seite erzeugen, dieselbe Lücke wie R3 bei `ortLaden`.

`reiheLaden` trägt keinen `cacheTag`. Nach `'max'` auf `events` wird die Reihenseite nur über ihren eigenen `revalidate` 600 neu, nicht über den Seiten-Tag. Das passt zu „andere Seiten“, sofern die Seite überhaupt einen Seiten-Tag bekommt. Ohne Tag hängt sie nur am Zeitablauf.

Vorschlag: `reiheLaden` unterscheidet „nicht gefunden“ (`null`) und „nicht ladbar“ (wirft), wie die Einzel-Lader. Die Reihen-Seite bekommt eine äußere Funktion mit Profil `seite` und dem Sammel-Tag `events`. Die Abnahme der Gruppe 3 prüft, dass ein Lesefehler keine 404 speichert.

### S5 · niedrig · Plan Schritt 2 · Test nach dem Spike

Schritt 2 endet mit dem Test gegen direkte Lader-Aufrufe „in Seite und `generateMetadata`“. E4 verlangt denselben Test auch für Layout und `rahmen.tsx`. Nach S1 gehören die Bausteine der Seite dazu. Der Spike der Event-Seite rendert `ErwaehntImMagazin`.

Vorschlag: Den Satz in Schritt 2 an den Test aus E4 angleichen, einschließlich der Bausteine.

### S6 · niedrig · Plan E5 · Sichtbarkeit der Club-Seite

`clubLaden` filtert `istSichtbarerClub` nach `clubOrteLaden`, und die Abfrage nimmt `typ = club` oder `extras.auch_club` (`orte.ts` Zeilen 438–439, `clubs-daten.ts` Zeilen 7–13). `ortEinzelnLaden(slug, "club")` muss beide Bedingungen und `istSichtbarerClub` übernehmen. Der Vergleichstest Liste gegen Einzel-Lader deckt das, wenn er einen `auch_club`-Ort und einen unsichtbaren Club enthält.

Vorschlag: Im Vergleichstest diese zwei Fälle nennen.

## Zu den Prüffragen

1. R5–R9 sind eingearbeitet. R1–R4 stehen im Text, tragen aber wegen S1–S4 noch nicht vollständig.
2. `rahmenDaten()` mit `cacheLife("seite")` reicht für die zwei Lader des Rahmens. Konto, Push, App-Brücke und Cookie-Banner melden kein `expire`. Weitere direkte Grenzen sitzen in Bausteinen der Seiten, vor allem Magazin mit `expire` 600 (S1). „Wirft nicht“ ist mit `'navigation'` nur vereinbar, wenn dabei kein `expire` unter 5 Minuten entsteht (S2).
3. Die Tabelle der Einzel-Lader stimmt für die Gruppen 1 und 2. Die Reihe fehlt als eigener Datensatz (S4). Die ID-Tabelle stimmt für `protokoll` und für die Pfad-ID, nicht für Dublette, Meldungs-Freigabe und die übrigen Orts-Aktionen (S3). Die Grenze 200 IDs ist nicht sinnvoll neben einer Sammel-Route mit bis zu 200 Vorschlägen.
4. Die geplanten Einzel-Lader sollen „nicht gefunden“ und „nicht ladbar“ trennen. Wenn die Umsetzung das einhält, entsteht durch einen Datenbankfehler kein gespeicherter 404 auf diesen Seiten. `reiheLaden` tut das heute nicht (S4). `naheCafesLaden` gibt bei Fehler `null` zurück und setzt `KURZ`; die äußere Funktion muss diesen Fall als Fehler werten, nicht als „keine Cafés“ (S1).
5. Punkt 9 ist eindeutig und auf den lokalen `next start` beschränkt. Der Spike baut `rahmenDaten()` ein. Er bleibt unvollständig, solange `ErwaehntImMagazin` den Magazin-Lader direkt aufruft: Punkt 3 oder 5 kann dann nicht den Kopf mit 14 Tagen zeigen (S1).
6. Es fehlen der Einbezug der Seiten-Bausteine in E4 und in den Test, der kurze Fehler-Takt von `guideZahlenLaden` innerhalb von `rahmenDaten`, die Korrektur der Admin-Tabelle samt Grenze 200 und die Fehlerunterscheidung von `reiheLaden`.

## Gesamteinschätzung

Runde 4 schließt die Lücken der dritten Prüfung im Rahmen und bei den Einzel-Ladern der Orts- und Guide-Seiten. Der Quelltext trägt weiter: Nur die äußerste `"use cache"`-Grenze meldet ihre Lebensdauer an den Seiteneintrag.

Freigeben lässt sich der Plan so nicht. Die Event-Seite lädt über `ErwaehntImMagazin` das Magazin mit `expire` 600, und die Guide-Bausteine laden mit `expire` 3600. Beides läuft neben der äußeren Seitenfunktion und setzt die Speicherdauer wieder herunter. Die Admin-Tabelle und die Grenze von 200 IDs würden bei einer normalen Sammel-Annahme die Seiten wieder kalt machen.

umsetzungsreif: nein
