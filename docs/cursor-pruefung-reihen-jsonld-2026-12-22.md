# Cursor-Prüfung: Reihen-JSON-LD (`EventSeries` mit `startDate` und `location`)

Geprüft am 22.12.2026, nur gelesen. Commit `5b098e7` („Reihen-Seiten: EventSeries mit startDate, endDate und location“) auf `claude/reihen-jsonld`. Elterncommit `fe602a4`. Aktueller Hauptbranch `claude/setup-project-structure-5QNOf` steht auf `47f0fa1` (`origin` und der Checkout `claude/highlights`); der lokale Ref dieses Branchnamens zeigt noch auf `8366b8a` und ist damit veraltet. Merge-Basis von `47f0fa1` und `5b098e7` ist `fe602a4`. Der Commit liegt einen Schritt vor und sechs Commits hinter dem aktuellen Hauptbranch. Die sechs späteren Hauptbranch-Commits betreffen Ausblick, Doku und CSS; `web/lib/json-ld.ts`, `web/lib/listen-json-ld.ts`, `web/app/reihe/[slug]/page.tsx`, `web/lib/reihen.ts`, `web/lib/termine.ts` und `web/lib/ableitungen.ts` sind dort unverändert. Diff `47f0fa1..5b098e7` auf den vier Commit-Dateien: 94 Einfügungen, 24 Löschungen, dieselben vier Dateien wie `5b098e7^..5b098e7`. Diese Prüfung gilt nur für `5b098e7`. Den Branch als Ganzes auf den Hauptbranch zu bringen, wäre kein Fast-Forward.

Kein Code geändert, nichts committet, nichts gepusht. Arbeitskopie der Prüfung: Worktree auf `5b098e7`.

Anlass: Search Console, Verbesserungen, Ereignisse, 369 ungültige Elemente („Feld location fehlt“, „Feld startDate fehlt“). Live liefert `/reihe/<slug>` weiter `EventSeries` nur mit `name`, `url` und `subEvent`. Stichproben vom 22.12.2026: `/reihe/1984-dystopie-2-0-central-1`, `/reihe/musikstudio-erste-schritte-mit-logic-pro-stadtbuechereien-duesseldorf`, `/reihe/egal-das-rheinische-landestheater-neuss-das-rheinische-landestheater-g`, `/reihe/ki-manager-in-ihk-live-online-zertifikatslehrgang-online-ihk-duesseldorf`. Google wertet `EventSeries` als `Event`.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde hoch oder mittel.

Live-Datenbank am 22.12.2026, nur gelesen, Filter wie `reiheLaden` (`abgelehnt = false`, `datum >= heute` oder `datum_bis >= heute`): 1.408 Reihen, 778 mit kommenden oder laufenden Terminen, 630 ohne, 3.663 Termine vor `buendeln()`. Längste Reihe 171 Termine, keine Reihe am Abfragelimit 500. Teil-Sitemap `/sitemaps/reihen.xml`: 297 Reihen-URLs (`REIHE_MIN_TERMINE` = 3). Die 369 Meldungen liegen über der Sitemap-Zahl und unter den 778 Reihen mit Terminen; sie passen zu gecrawlten Reihenseiten. Eventseiten mit verschachteltem `superEvent` würden die Zahl deutlich höher treiben.

## Tests

| Lauf | Ergebnis |
|---|---|
| `cd web; npm ci` im Worktree auf `5b098e7` | 425 Pakete, ohne Abbruch |
| `npx vitest run tests/seo-a2.test.ts tests/json-ld.test.ts tests/ende-offen.test.ts` | 3 Dateien, 39 Tests, grün |
| `npx eslint lib/json-ld.ts lib/listen-json-ld.ts "app/reihe/[slug]/page.tsx" tests/seo-a2.test.ts` | ohne Befund |
| `npm run lint` | Exit 1, 3 Errors und 1.131 Warnings. Die Errors liegen in `components/cookie-banner.tsx` und `deploy/jail-shim.cjs`, außerhalb dieses Commits. Die vier geänderten Dateien sind sauber. |

`npm run build` war nicht verlangt und wurde nicht ausgeführt.

## Befunde

### 1. Abgesagter erster Termin wird Serienbeginn ohne `eventStatus` — mittel

`reiheJsonLd` nimmt `startDate` und `location` aus `kommende[0]` (`web/lib/listen-json-ld.ts:45–53`). `reiheLaden` lädt auch abgesagte Termine; die Abfrage filtert nur `abgelehnt` (`web/lib/reihen.ts:41–46`). `buendeln()` setzt `abgesagt` erst, wenn jede Uhrzeit des Tages abgesagt ist (`web/lib/termine.ts:121`). Das JSON-LD der Reihe setzt kein `eventStatus`. Google liest ein fehlendes `eventStatus` als `EventScheduled` und verlangt bei einer Absage, `startDate` stehen zu lassen und den Status auf `EventCancelled` zu setzen.

Live am 22.12.2026:

- `/reihe/musikstudio-erste-schritte-mit-logic-pro-stadtbuechereien-duesseldorf` steht in der Sitemap. Der erste kommende Termin ist heute, 22.12.2026, abgesagt; sechs spätere Termine ab 12.01.2027 sind nicht abgesagt. Nach dem Commit wäre `startDate` der abgesagte Tag, ohne Absagestatus. Die Seite zeigt denselben Termin bereits als „Nächster Termin“; die Eventseite selbst setzt `EventCancelled`.
- `/reihe/egal-das-rheinische-landestheater-neuss-das-rheinische-landestheater-g` hat nur den heutigen Termin, abgesagt, 19:29, Adresse in Neuss. Die Reihe steht nicht in der Sitemap (nur ein Termin, dazu abgesagt), die Seite antwortet aber mit HTTP 200 und gäbe nach dem Commit diesen Termin als geplanten Serienbeginn aus.

Vorschlag: `startDate` und `location` vom ersten nicht abgesagten kommenden Termin nehmen. Sind alle kommenden Termine abgesagt, entweder keine `EventSeries` ausgeben oder denselben Termin mit `eventStatus: EventCancelled` behalten. `subEvent` darf die abgesagten Verweise weiter enthalten; das ist der bisherige Stand und nicht der neue Fehler.

### 2. Online-Ort ist `VirtualLocation`, Google verlangt `Place` — niedrig

`ortJsonLd` gibt bei `istOnline` `{ "@type": "VirtualLocation", url }` aus (`web/lib/json-ld.ts:78–80`). Die Google-Doku zu Event verlangt `location` als `Place` mit `address` und nennt rein virtuelle Erlebnisse als nicht unterstützt. Die Eventseite macht das schon so; der Commit übernimmt dieselbe Funktion, und der Test „Ort gleich wie auf der Eventseite“ hält das fest.

Live trifft das eine echte Online-Reihe: „KI-Manager/in (IHK) – Live-Online-Zertifikatslehrgang“, Ort „Online (IHK Düsseldorf)“, ein Termin am 11.01.2027. Nach dem Commit ist `location` gesetzt, aber kein `Place`. Ob die Search Console das weiter als ungültig zählt, ist ohne den Bericht selbst nicht entschieden. Für die gemeldeten 369 fehlenden Felder ist es kein neuer Auslöser auf den übrigen Reihen.

Dazu ein Fehlalarm derselben Heuristik: `istOnline` prüft Titel und Ort auf `digital` (`web/lib/ableitungen.ts:19–22`). „Digital – nicht egal“ findet in der Zentralbibliothek KAP1 statt, mit Adresse Konrad-Adenauer-Platz 1, und steht in der Sitemap. Die Reihenseite bekäme `VirtualLocation` statt des physischen Orts. Das liegt an `istOnline`, nicht an einer neuen Regel in diesem Commit; für diese Seite kann die Korrektur der Pflichtfelder trotzdem danebengehen.

Vorschlag für die Reihe: bei erkanntem Online-Termin trotzdem einen `Place` ausgeben, wenn ein physischer Ort und eine Adresse da sind; echte Online-Reihen ohne Saal bleiben für das Event-Rich-Result ungeeignet.

### 3. Empfohlene Felder fehlen — niedrig

Pflicht für das Event-Ergebnis sind `name`, `startDate` und `location`. Die Reihe liefert `name` schon, der Commit ergänzt `startDate` und `location`. Empfohlen, seit Mai 2021 in der Search Console als Warnung und nicht als Fehler: `description`, `endDate`, `eventStatus`, `image`, `location.name`, `offers`, `organizer`, `performer`.

`endDate` setzt der Commit, solange kein kommender Termin `ende_offen` hat. `location.name` kommt bei physischen Orten aus `e.ort`. `eventStatus` fehlt; ohne Absage ist das der Google-Standard `EventScheduled`, mit Absage ist es Befund 1. `description`, `image`, `offers`, `organizer` und `performer` fehlen auf der Reihe. Das kann neue Warnungen erzeugen. Die 369 gemeldeten Fehler zu fehlendem `location` und `startDate` räumt es nicht wieder ein. Die Eventseiten tragen diese Felder bereits, soweit die Daten da sind.

### 4. Verschachteltes `superEvent` ohne Datum und Ort — niedrig

Unverändert in diesem Commit: die Eventseite setzt `superEvent` auf `{ "@type": "EventSeries", name, url }` (`web/lib/json-ld.ts:118–119`). Live bestätigt an `/event/kultur/1984-dystopie-2-0-central-1-2027-01-14`. Seit dem 10.05.2021 erkennt die Search Console Event-Entitäten auf allen Ebenen, nicht nur an der Wurzel.

Die heutigen 369 Meldungen passen zu den Reihenseiten, nicht zu den vielen Eventseiten mit `superEvent`. Google zählt dieses verschachtelte Objekt derzeit offenbar nicht als eigenes ungültiges Element. Sicher ist das nur für den aktuellen Bericht. Sobald die Auswertung das Objekt als `Event` ohne `startDate` und `location` liest, wären die Eventseiten betroffen, nicht nur die 297 Sitemap-Reihen.

Vorschlag: `superEvent` nur als Verweis ohne eigenen Typ, etwa `{ "@id": "https://diesdas.events/reihe/<slug>" }`, oder das verschachtelte Objekt um `startDate` und `location` der Reihe ergänzen. Der reine `@id`-Verweis erzeugt keine zweite `EventSeries`. Das gehört in einen eigenen Schritt; dieser Commit ändert die Eventseite an dieser Stelle zu Recht nicht.

### 5. `addressLocality` bleibt immer Düsseldorf — niedrig

`ortJsonLd` setzt `addressLocality: "Düsseldorf"` fest (`web/lib/json-ld.ts:87`), auch wenn die Adresse Neuss oder Ratingen nennt. Live haben 57 Reihen mit kommenden Terminen „Neuss“ oder „Ratingen“ in Adresse oder Ort des ersten Termins, darunter die abgesagte Reihe „Egal“ mit Adresse „Das Rheinische Landestheater – Kleine Bühne, Neuss“. Dieselbe Regel gilt schon auf der Eventseite und ist dort kein Teil der 369 Meldungen. Für die Reihenseite wird der falsche Ort jetzt erstmals als Serienort ausgegeben.

Vorschlag: die Ortschaft aus der Adresse lesen, sonst Düsseldorf. Das sollte Eventseite und Reihe gemeinsam tun, weil beide `ortJsonLd` nutzen.

### 6. Ein Termin mit offenem Ende streicht das Serienende — niedrig

`endDate` entfällt, sobald irgendein kommender Termin `ende_offen` hat (`web/lib/listen-json-ld.ts:55–57`). Die Regel der Eventseite gilt dort nur für dieses eine Event. Auf der Reihe kann ein einzelnes offenes Ende das Ende aller übrigen Termine mitlöschen. Live hat heute keine Reihe mit kommenden Terminen ein `ende_offen`. 24 Reihen beginnen vor heute und laufen noch; alle 24 haben ein `datum_bis` in der Zukunft, keine ohne Ende. Für diese 24 ist ein vergangenes `startDate` zusammen mit künftigem `endDate` die richtige Auszeichnung eines laufenden mehrtägigen Termins.

Vorschlag: `endDate` aus den Terminen bilden, die ein Ende haben, und nur weglassen, wenn gar kein Ende feststeht. Solange kein offenes Ende in den kommenden Reihenterminen vorkommt, ändert das die Live-Ausgabe nicht.

### 7. Tests lassen die Randfälle aus — niedrig

Die neuen Tests in `web/tests/seo-a2.test.ts` prüfen Beginn, Ende, gleichen Ort wie die Eventseite, offenes Ende, leere Liste und die Kappung von `subEvent` auf 30 bei einem `endDate` hinter dieser Kappe. Nicht geprüft: abgesagter erster Termin, alle Termine abgesagt, Online-Ort, fehlende Adresse, `uhrzeit` null, laufender Termin mit vergangenem Start, Sortierung. Die 40er-Liste im letzten Test ist nicht nach Datum sortiert und prüft `startDate` nicht. `reiheJsonLd` verlässt sich auf die Reihenfolge von außen (`web/lib/listen-json-ld.ts:42`); der Test hält diese Annahme nicht fest.

## Antworten auf die Prüffragen

### 1. Eventseiten-Ausgabe

`eventJsonLd` bleibt in der Ausgabe gleich. Der bisherige Ortsblock ist unverändert nach `ortJsonLd` gewandert: online `VirtualLocation` mit optionaler `url`, sonst `Place` mit `name`, optionaler `streetAddress`, `addressLocality: "Düsseldorf"`, `addressCountry: "DE"`. `eventJsonLd` berechnet `online` weiter für `eventAttendanceMode` und ruft für den Ort `ortJsonLd` auf, das `istOnline` erneut auswertet; das Ergebnis ist dasselbe. Die Endregel steht in `endTag`: `datum_bis` nur, wenn es nach `datum` liegt, sonst `datum`. Bei `ende_offen` fehlt `endDate` weiterhin. `tests/json-ld.test.ts` und `tests/ende-offen.test.ts` decken Ort, Absage, Mehrtägig, Online und offenes Ende ab und sind grün. `superEvent` ist unverändert (Befund 4).

### 2. Sortierung und vergangenes `startDate`

`reiheLaden` sortiert `datum` aufsteigend, dann `uhrzeit` aufsteigend, Limit 500, und gibt das Ergebnis durch `buendeln()` (`web/lib/reihen.ts:41–49`). Laufende mehrtägige Termine bleiben drin, weil die Abfrage `datum_bis >= heute` zulässt. `buendeln()` gruppiert über `Map` in Ladereihenfolge und sortiert das Ergebnis nach dem Index in der geladenen Liste (`web/lib/termine.ts:131–133`). Wird in einer Gruppe ein späterer, nicht abgesagter Slot zum Vertreter, liegt dessen Index weiter vor dem nächsten Tag. Die Datumsreihenfolge bleibt. In den Live-Daten vom 22.12.2026 war kein Paar der 3.663 Termine nach `datum` absteigend. `normalisieren` kürzt `uhrzeit` auf `HH:MM` (`web/lib/daten.ts:80`); `startDatum` baut daraus Datum plus Berliner Versatz, ohne Uhrzeit nur das Datum.

`kommende[0]` ist damit der früheste geladene Termin, auch wenn dessen Start vor heute liegt. 24 Reihen sind so laufende Ausstellungen oder Langläufer, alle mit Ende in der Zukunft. Ein vergangenes `startDate` mit künftigem `endDate` ist für Google die übliche mehrtägige Angabe und kein Fehler. Problematisch wäre ein vergangenes `startDate` ohne `endDate`; das entstünde bei `ende_offen` (Befund 6), live heute nicht.

### 3. Einzelfälle

- Alle kommenden Termine abgesagt: eine Reihe, „Egal“, nur heute. `reiheJsonLd` gäbe trotzdem `startDate` und `location` aus, ohne `EventCancelled` (Befund 1).
- Online: eine echte Reihe, IHK, `VirtualLocation` (Befund 2). Keine Reihe mischt Online- und Saaltermine; der Ort des ersten Termins reicht für die übrigen 777 Reihen mit Terminen als einheitlicher Ort.
- Verschiedene Orte: zwei Reihen, jeweils dasselbe Haus mit zwei Schreibweisen („Tonhalle Düsseldorf – Rotunde“ / „Tonhalle Düsseldorf“, „Kom(m)ödchen“ / „Kom(m)ödchen Düsseldorf“). Der Ort des ersten Termins ist dafür ausreichend.
- Ohne Adresse: 48 Reihen, deren erster Termin keine Adresse hat und nicht online ist. `location` und `address` sind trotzdem gesetzt, mit Name, Ortschaft und Land. Google verlangt `location.address`; die Straßenangabe ist die empfohlene Form. Die Eventseiten lassen `streetAddress` bei fehlender Adresse schon weg. Ein neues Fehlen von `location` entsteht dadurch nicht; eine Warnung zur unvollständigen Adresse bleibt möglich.
- `uhrzeit` null: 117 Reihen, erster Termin ohne Uhrzeit. `startDate` ist dann nur das Datum. Die Google-Doku erlaubt das, wenn die Stunde unbekannt ist.
- Viele Termine: 13 Reihen haben mehr als 30 Termine, längste 171. `subEvent` bleibt bei 30 Verweisen, `endDate` kommt aus allen geladenen Terminen. Das Limit 500 greift bei keiner Reihe. Läge eine Reihe darüber, könnte `endDate` zu früh sein; das ist heute nicht der Fall. Die Abfrage selbst filtert abgesagte Termine nicht, das Limit zählt sie mit.

Ohne kommende Termine liefert `reiheJsonLd` null, und die Seite setzt kein Script (`web/app/reihe/[slug]/page.tsx:46–51`). 630 Reihen fallen darunter. Die Seite bleibt HTTP 200. Kein Markup ist für die Search Console besser als eine `EventSeries` ohne Datum und Ort.

### 4. Pflichtfelder und neue Warnungen

`name`, `startDate` und `location` sind nach dem Commit auf jeder Reihe mit kommendem Termin gesetzt. Das schließt die beiden gemeldeten Fehler „Feld location fehlt“ und „Feld startDate fehlt“, mit den Einschränkungen aus Befund 1 (falscher, abgesagter Beginn) und Befund 2 (`VirtualLocation` statt `Place`). Empfohlene Felder fehlen teilweise und können Warnungen erzeugen (Befund 3). Warnungen machen ein Element in der Search Console nicht ungültig. `subEvent` bleibt ein Verweis per `@id` ohne `@type: Event`; der bisherige Kommentar, unvollständige Event-Objekte zu vermeiden, gilt weiter.

### 5. Verschachteltes `superEvent`

Ja, Google kann verschachtelte Event-Entitäten seit Mai 2021 melden. Der aktuelle Stand der 369 Meldungen und die Live-Eventseite mit `superEvent` ohne Datum und Ort sprechen dafür, dass das verschachtelte Objekt derzeit nicht als eigenes ungültiges Element gezählt wird. Das kann sich ändern. Vorschlag in Befund 4: `@id`-Verweis ohne `@type`, oder Datum und Ort am verschachtelten Objekt ergänzen.

### 6. Import und Bundle

`web/lib/listen-json-ld.ts` importiert `endTag`, `ortJsonLd` und `startDatum` aus `./json-ld`. `web/lib/json-ld.ts` importiert `listen-json-ld` nicht; seine Importe sind `ableitungen`, `bilder`, `symbolbild`, `termine`, `typen` und `beschreibung`. Kein Zyklus. Die Reihenseite importierte `json-ld` schon vorher wegen `jsonLdText`. `components/tagesplaner.tsx` hat kein `"use client"` und importierte `json-ld` ebenfalls schon. Die übrigen Nutzer von `listen-json-ld` sind Server-Seiten. Neu zieht `listen-json-ld` die Abhängigkeiten von `json-ld` mit, darunter Bild- und Symbolbild-Hilfen. Das bleibt serverseitig. Ein Bundle-Bruch ist aus den Importen nicht erkennbar; ein Produktionsbuild wurde dafür nicht gelaufen.

## Fazit

Der Commit setzt die fehlenden Pflichtfelder und lässt die Eventseiten-Ausgabe gleich. Die Annahme zur Sortierung von `kommende` stimmt, auch nach `buendeln()` und bei laufenden mehrtägigen Terminen. Ein vergangenes `startDate` mit künftigem Ende ist für diese laufenden Termine in Ordnung. Offen bleibt ein mittlerer Fehler: der erste kommende Termin kann abgesagt sein, und die Reihe gibt ihn dann als geplanten Beginn aus. Eine der beiden Live-Reihen steht in der Sitemap.

pushfähig: nein

## Umsetzung der Befunde (Claude, 22.12.2026)

| Befund | Umsetzung |
|---|---|
| 1 mittel – abgesagter erster Termin | Beginn, Ort und Ende nur aus nicht abgesagten Terminen; nur Absagen → keine EventSeries. `subEvent` verweist weiter auf alle kommenden Termine. Live geprüft: „Musikstudio – Logic Pro“ beginnt am 12.01.2027, „Egal“ ohne EventSeries |
| 2 niedrig – VirtualLocation | Reihe: schlägt `istOnline` nur wegen des Titels an und gibt es eine Adresse, gilt der Saal (`Place`); Ortsname „Online …“ bleibt `VirtualLocation` (Google lässt `VirtualLocation` für Online-Events zu). Neue Hilfe `ortIstOnline`. „Digital – nicht egal“ → Place KAP1. Eventseiten unverändert (eigener Schritt, siehe unten) |
| 3 niedrig – empfohlene Felder | nicht umgesetzt: nur Warnungen, kein Teil der 369 Fehler |
| 4 niedrig – `superEvent` ohne Datum/Ort | nicht umgesetzt: eigener Schritt (Eventseiten), Vorschlag `@id`-Verweis |
| 5 niedrig – Ortschaft immer Düsseldorf | `ortschaft()`: PLZ + Ort aus der Adresse (Stadtteil-Zusatz fällt weg), sonst genannte Nachbarstadt, sonst Düsseldorf. Wirkt auf Eventseite und Reihe |
| 6 niedrig – offenes Ende streicht Serienende | `endDate` aus den Terminen mit bekanntem Ende; fehlt nur, wenn keiner eins hat |
| 7 niedrig – Randfälle ungetestet | Tests: Absage am Anfang, nur Absagen, Online-Ort, Online-Titel mit Saal, ohne Adresse, ohne Uhrzeit, laufender Termin, sortierte 40er-Liste mit startDate, Ortschaft (PLZ, Stadtteil, Nachbarstadt, Rückfall) |

## Nachprüfung

Geprüft am 22.12.2026, nur gelesen. Commit `0941f36` („Reihen-JSON-LD: Cursor-Befunde“) auf `claude/reihen-jsonld`, Elterncommit `5b098e7`. Diff `5b098e7..0941f36` ohne den Bericht: `web/lib/json-ld.ts`, `web/lib/listen-json-ld.ts`, `web/lib/ableitungen.ts`, `web/tests/seo-a2.test.ts`, `web/tests/json-ld.test.ts`. `web/app/reihe/[slug]/page.tsx` ist unverändert; `reiheJsonLd` liefert bei nur abgesagten Terminen weiter `null`, und die Seite setzt dann kein Script. Der Branch liegt zwei Commits vor und sechs Commits hinter `origin/claude/setup-project-structure-5QNOf` (`47f0fa1`). Diese Nachprüfung gilt nur für `0941f36`.

Kein Code geändert, nichts committet, nichts gepusht. Arbeitskopie: Worktree auf `0941f36`.

Maßstab unverändert: „pushfähig: ja“ nur ohne offene Befunde hoch oder mittel. Das erste Fazit `pushfähig: nein` bleibt der Stand von `5b098e7`.

Live-Datenbank am 22.12.2026 erneut nur gelesen: 13.079 nicht abgelehnte Events, davon 12.943 mit Place-Ausgabe auf der Eventseite (`istOnline` falsch) und 136 online. 778 Reihen mit kommenden oder laufenden Terminen. `eventLaden` lädt nicht abgelehnte Events auch per Slug, wenn sie nicht mehr im Pool stehen; die Zählung der Ortschaft gilt deshalb für diese gespeicherten Eventseiten, nicht nur für kommende Termine.

### Tests

| Lauf | Ergebnis |
|---|---|
| `cd web; npm ci` im Worktree auf `0941f36` | 425 Pakete, ohne Abbruch |
| `npx next typegen` | Routentypen erzeugt |
| `npx tsc --noEmit` | ohne Fehler |
| `npx vitest run tests/seo-a2.test.ts tests/json-ld.test.ts tests/ende-offen.test.ts` | 3 Dateien, 46 Tests, grün |

### Stand der Befunde 1–7

**Befund 1 ist gelöst.** `reiheJsonLd` bildet Beginn, Ort und Ende nur aus Terminen mit `abgesagt` falsch (`web/lib/listen-json-ld.ts:47–59`). `subEvent` bleibt bei allen kommenden Terminen, höchstens 30. Sind alle kommenden Termine abgesagt, ist das Ergebnis `null`. Live: „Musikstudio – Erste Schritte mit Logic Pro“ hat heute den abgesagten Termin 22.12.2026 und sechs spätere Termine ab 12.01.2027; Beginn, Ort und Ende kommen vom 12.01.2027. „Egal – Das Rheinische Landestheater Neuss“ hat nur den heutigen abgesagten Termin und bekommt keine EventSeries. Der Test mit abgesagtem ersten Termin und längerem `datum_bis` hält fest, dass dieses Ende nicht zählt.

**Befund 6 ist gelöst.** `endDate` kommt aus den stattfindenden Terminen ohne `ende_offen`. Ein offenes Ende streicht das Ende der übrigen Termine nicht mehr. Fehlt jedes bekannte Ende, entfällt `endDate`. Live hat weiter keine Reihe mit kommenden Terminen ein `ende_offen`.

**Befund 2 ist für die Reihe weitgehend gelöst.** `ortJsonLd(e, true)` gibt einen `Place` aus, wenn `istOnline` nur wegen des Titels anschlägt, eine Adresse da ist und der Ortsname selbst nicht online klingt. „Digital – nicht egal“ in der Zentralbibliothek KAP1 ist der einzige solche nächste Reihentermin und bekommt den Saal. Die Reihe „KI-Manager/in“ mit Ort „Online (IHK Düsseldorf)“ bleibt `VirtualLocation`. Die Eventseite ruft `ortJsonLd(e)` ohne zweites Argument auf und bleibt bei `VirtualLocation`, sobald Titel oder Ort online klingen. Die Begründung in der Umsetzungstabelle, Google lasse `VirtualLocation` für Online-Events zu, trifft die Event-Doku nicht: dort ist `location` ein `Place`, und rein virtuelle Erlebnisse sind für das Event-Ergebnis nicht unterstützt. Das bleibt der schon bewertete niedrige Rest für echte Online-Reihen, kein neuer Fehler der Pflichtfelder.

**Befund 5 ist für Neuss und Ratingen gelöst**, mit dem neuen Befund N1 zur Schreibweise. `ortschaft()` liest die Stadt nach der Postleitzahl, schneidet einen Stadtteil nach dem Bindestrich ab und sucht sonst eine Stadt aus `NACHBARSTAEDTE` in Adresse oder Ort.

**Befund 7 ist erledigt.** Die genannten Randfälle stehen in den Tests. Die 40er-Liste ist nach Datum sortiert und prüft `startDate`.

**Befund 3 und 4** sind unverändert und bewusst verschoben.

### Neue Befunde

#### N1. `ortschaft()` übernimmt „Dusseldorf“ ohne Umlaut — niedrig

Trifft die Postleitzahl eine Stadt, die weder `Düsseldorf` noch eine Stadt aus `NACHBARSTAEDTE` ist, gibt `ortschaft()` den gelesenen Text unverändert zurück (`web/lib/json-ld.ts:84–87`). Live betrifft das zwei nicht abgelehnte Events am 07.11. und 14.11.2026 in Fatty’s Irish Pub, Adresse „Hunsrückenstraße 13 40213 Dusseldorf“. Bisher stand dort `addressLocality: "Düsseldorf"`, danach stünde `"Dusseldorf"`. Der Ort ist derselbe, die Schreibweise ist schlechter als der bisherige feste Wert. Unter den kommenden Terminen kommt diese Schreibweise nach der Postleitzahl nicht vor. Andere ASCII-Schreibweisen ohne Postleitzahl fallen weiter auf Düsseldorf zurück, etwa Ort „Me and All Hotel Dusseldorf“ oder Adresse „Josef-Beuys-Ufer 33 Dusseldorf“.

Vorschlag: `Dusseldorf` und `Duesseldorf` auf `Düsseldorf` abbilden, bevor der gelesene Text zurückgegeben wird.

### Antworten auf die Nachprüffragen

#### 1. Befund 1 und 6, dazu die zwei Sonderfälle

Beide Befunde sind gelöst, siehe oben.

Termin abgesagt und einziger mit bekanntem Ende: `enden` filtert zuerst `abgesagt` und dann `ende_offen`. Ein abgesagter Termin mit bekanntem Ende verlängert `endDate` nicht. Sind die übrigen stattfindenden Termine alle `ende_offen`, fehlt `endDate`. Der Absage-Test legt den abgesagten Termin mit `datum_bis` 31.12.2027 an und erwartet `endDate` 09.02.2027 vom letzten stattfindenden Termin. Live gibt es diesen Mischfall heute nicht.

Laufender abgesagter Termin: `reiheLaden` lädt ihn weiter, weil `datum_bis >= heute` gilt. `reiheJsonLd` nimmt ihn nicht für Beginn, Ort oder Ende. Ist er der einzige kommende Termin und abgesagt, entfällt die EventSeries. Ist er abgesagt und ein späterer Termin findet statt, beginnt die Reihe dort. Live ist heute kein laufender Reihentermin (`datum < heute <= datum_bis`) abgesagt.

#### 2. `ortschaft()` an den Live-Adressen

Fünfstellige Zahlen: Die Regel verlangt nach der Zahl ein Leerzeichen und ein Wort mit großem Anfangsbuchstaben. Eine Postleitzahl ohne folgenden Ortsnamen trifft nicht, etwa „147 Oststrasse 40210“, „DE-40474, Behind Aquazoo Düsseldorf“ und „40210 , Düsseldorf“. Diese Adressen fallen auf Düsseldorf zurück; die geprüften Fälle liegen in Düsseldorf. Keine Live-Adresse hat eine fünfstellige Zahl, die keine Postleitzahl ist, und danach ein Ortswort, das die Ortschaft verfälscht.

„Düsseldorf-Stadtteil“: Nach der Postleitzahl bleibt nur der Teil vor dem Bindestrich. „40221 Düsseldorf-Hafen“ und „40211 Düsseldorf-Stadtbezirk 1“ ergeben Düsseldorf. „40883 Ratingen-Hösel“ ergibt Ratingen. 40 Place-Events haben einen solchen Zusatz in der Adresse; die gelesene Stadt passt.

Orte außerhalb von `NACHBARSTAEDTE`: Mit Postleitzahl würde die gelesene Stadt übernommen. Ohne Postleitzahl bleibt der Rückfall Düsseldorf. Live gibt es dafür ein vergangenes Event, „Frischeparadies Essen“, Ort und Adresse ohne Postleitzahl, Datum 06.11.2026. Die Ortschaft bleibt Düsseldorf, wie heute. Unter den kommenden Terminen ändert keine Ortschaft auf eine Stadt außerhalb von Düsseldorf, Neuss und Ratingen. Die zwei Fatty-Termine aus Befund N1 liegen in der Vergangenheit.

Ortsname mit „Neuss“, Adresse in Düsseldorf: kein Live-Fall, weder mit noch ohne Postleitzahl. Steht eine Düsseldorfer Postleitzahl in der Adresse, gewinnt sie vor dem Ortsnamen.

Änderung gegenüber heute: 556 der 12.943 Place-Eventseiten bekommen eine andere `addressLocality` als Düsseldorf. 384 werden Neuss, 170 Ratingen, 2 werden „Dusseldorf“. Von den 556 sind 333 kommende oder laufende Termine: 234 Neuss und 99 Ratingen, alle mit passender Adresse oder passendem Ortsnamen. Die 16 kommenden Treffer ohne Postleitzahl nennen Neuss oder Ratingen im Ort oder in der Adresse, etwa „Neuss Kirmesplatz“ und „Stadtarchiv Ratingen“. Online-Eventseiten haben keine `addressLocality` und ändern sich hier nicht. 54 Reihen mit stattfindendem Termin bekommen als Serienort Neuss (41) oder Ratingen (13); die übrigen 722 Place-Reihen bleiben Düsseldorf. Die Online-Reihe KI-Manager zählt dort nicht mit.

#### 3. `ortJsonLd(e, true)` und echte Online-Termine

Die Reihe nimmt einen `Place`, wenn der Titel online klingt, der Ortsname das nicht tut und eine Adresse gesetzt ist. Unter den Reihen ist der nächste solche Termin nur „Digital – nicht egal“ in der Zentralbibliothek. Das ist ein Saaltermin, der `Place` ist richtig.

Ein echter Online-Termin mit Ortsname ohne „online“ und mit Adresse bekäme auf einer Reihenseite denselben `Place`. Live gibt es diesen Zuschnitt als Einzeltermin: „Online-Marketing-Berater/in (IHK) – Live-Online-Zertifikatslehrgang“ am 11.01.2027, Ort „IHK Düsseldorf“, Adresse „40210 Düsseldorf“, ohne `reihe_id`. Er hat keine Reihenseite. Die Eventseite bleibt `VirtualLocation`, weil der Titel „Online“ enthält. Sobald ein solcher Termin in einer Reihe der nächste stattfindende Termin wäre, zeigte die Reihe den Saal der IHK statt `VirtualLocation`. Heute tritt das auf keiner Reihenseite ein.

#### 4. Eventseiten außer `addressLocality`

`eventJsonLd` ist sonst unverändert. `location` kommt weiter aus `ortJsonLd(e)` ohne `saalVorTitel`. Online bleibt `VirtualLocation`, Absage bleibt `EventCancelled`, `endDate` und `ende_offen` bleiben, `superEvent` bleibt `{ "@type": "EventSeries", name, url }`. Geändert ist nur `addressLocality` über `ortschaft()`. Die bestehenden Tests zu Ort, Online, Absage, Mehrtägig und offenem Ende sind grün.

#### 5. Befund 3 und 4 verschieben

Kein Einwand gegen das Verschieben. Befund 3 betrifft empfohlene Felder. Seit Mai 2021 meldet die Search Console fehlende Empfehlungen als Warnung, nicht als Fehler. Die 369 Meldungen waren fehlendes `location` und fehlendes `startDate`. Befund 4 betrifft das verschachtelte `superEvent` auf den Eventseiten. Die heutige Zahl passt zu den Reihenseiten, nicht zu den Eventseiten. Eine Änderung von `superEvent` gehört auf die Eventseite und war nicht Teil dieses Commits. Beides bleibt niedrig und offen für einen eigenen Schritt.

### Fazit der Nachprüfung

`0941f36` behebt den mittleren Befund 1 und den niedrigen Befund 6. Abgesagte Termine bestimmen weder Beginn noch Ende der Reihe; ohne stattfindenden Termin entfällt die EventSeries. Die Ortschaft der Live-Adressen stimmt für Neuss und Ratingen. Offen bleibt ein neuer niedriger Befund: zwei vergangene Eventseiten bekämen `addressLocality` „Dusseldorf“. Befund 3 und 4 dürfen in einen eigenen Schritt.

pushfähig: ja

## Umsetzung der Nachprüfung (Claude, 22.12.2026)

- N1: `ortschaft()` bildet „Dusseldorf“/„Duesseldorf“ (auch mit Stadtteil-Zusatz) auf „Düsseldorf“ ab; Test mit der
  Fatty's-Adresse.
- Befund 2: Die Begründung in der Umsetzungstabelle („Google lässt VirtualLocation für Online-Events zu“) ist laut
  Nachprüfung zu weit gefasst; für das Event-Ergebnis verlangt Google einen Place. Betrifft nur echte Online-Reihen
  (heute eine: KI-Manager/in IHK) und bleibt niedriger Rest.
- Befund 3 und 4: eigener Schritt (Eventseiten).

## Befund 4 umgesetzt (Claude, 22.12.2026, nach dem Deploy von ac9582c)

- Eventseite: `superEvent` ist nur noch `{ "@id": "<URL der Reihenseite>" }` statt eines eigenen EventSeries-Objekts
  ohne Datum und Ort (`web/lib/json-ld.ts`, neue Hilfe `reiheUrl`).
- Reihenseite: die EventSeries trägt dieselbe `@id` (`web/lib/listen-json-ld.ts`).
- Tests: superEvent-Erwartung angepasst, Test „gleiche @id auf Eventseite und Reihe“. Lokal geprüft an
  `/event/kultur/1984-dystopie-2-0-central-1-2027-01-14` und `/reihe/1984-dystopie-2-0-central-1`.
- Befund 3 (empfohlene Felder) bleibt offen.

## Prüfung Befund 4 (23.12.2026)

Geprüft am 23.12.2026, nur gelesen. Commit `a9d199c` („Eventseiten: superEvent nur als @id-Verweis auf die Reihe“) auf `claude/reihen-jsonld`. Elterncommit `80f8d91` ändert nur `CLAUDE.md` (5 Zeilen). Aktueller Hauptbranch `claude/setup-project-structure-5QNOf` steht auf `e89c462` (`origin`). Merge-Basis von `e89c462` und `a9d199c` ist `e89c462`. Der lokale Ref dieses Branchnamens zeigt noch auf `8366b8a`. Diff `e89c462..a9d199c`: 6 Dateien, 34 Einfügungen, 4 Löschungen. Davon betrifft `a9d199c` selbst 5 Dateien, 29 Einfügungen, 4 Löschungen: dieser Bericht (Abschnitt „Befund 4 umgesetzt“), `web/lib/json-ld.ts`, `web/lib/listen-json-ld.ts`, `web/tests/json-ld.test.ts`, `web/tests/seo-a2.test.ts`. Diese Prüfung gilt für `a9d199c`.

Kein Code geändert, nichts committet, nichts gepusht. Arbeitskopie der Prüfung: Worktree auf `a9d199c`. Der Checkout `claude/highlights` blieb unverändert. Der Rich-Results-Test von Google lief nicht gegen eine Live-URL; der Commit ist nicht deployed.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde hoch oder mittel.

### Tests

| Lauf | Ergebnis |
|---|---|
| `npm ci` in `web/` | Exit 0, 425 Pakete |
| `npx next typegen` | Exit 0, Routentypen erzeugt |
| `npx tsc --noEmit` | Exit 0 |
| `npx vitest run tests/seo-a2.test.ts tests/json-ld.test.ts` | 2 Dateien, 34 Tests, alle grün |

### 1. Reiner `@id`-Verweis als `superEvent`

Ja, der Verweis ist gültig und legt kein neues Event-Element an.

JSON-LD 1.1: ein Knotenobjekt, das nur `@id` trägt, ist ein Knotenverweis. Es beschreibt die Eigenschaften der Zielentität nicht und setzt keinen Typ. schema.org erwartet für `superEvent` den Typ `Event` (`EventSeries` ist ein `Event`). Das Beispiel auf `https://schema.org/EventSeries` setzt `superEvent` sogar als bloße URL-Zeichenkette auf die `@id` der Reihe, ohne eigenes Objekt.

Die Google-Dokumentation zu Event-Rich-Results verlangt `name`, `startDate` und `location` am Event der Seite. `superEvent` steht dort nicht unter den Pflichtfeldern und kommt in den Beispielen nicht vor. Seit dem 10.05.2021 wertet die Search Console Event-Entitäten auf allen Ebenen. Die gemeldeten Fälle entstehen, wenn ein Knoten `@type` `Event` oder `EventSeries` trägt und Datum oder Ort fehlen. Genau diese Form hatte der bisherige `superEvent`: `{ "@type": "EventSeries", name, url }`.

`eventJsonLd` setzt jetzt nur `{ "@id": reiheUrl(...) }` (`web/lib/json-ld.ts:149–153`). Das Event der Seite behält `@type`, `name`, `startDate` und `location`. Ohne `@type` liest die Auswertung den Verweis nicht als zweites Event mit fehlenden Feldern. Ein `@type` am Verweis wäre nur nötig, wenn Google die Eigenschaft selbst als unvollständiges Event prüfte; die bisherige Live-Zahl der 369 Meldungen passte zu den Reihenseiten, und das schema.org-Beispiel kommt ohne Typ aus. Der reine `@id`-Verweis ist die Form, die Befund 4 vorgeschlagen hat.

### 2. Verweis ohne EventSeries auf der Reihenseite

Kein Problem für die Gültigkeit der Eventseite.

`reiheJsonLd` liefert `null`, wenn kein kommender Termin stattfindet (`web/lib/listen-json-ld.ts:47–49`). Die Reihenseite setzt dann kein JSON-LD-Skript (`web/app/reihe/[slug]/page.tsx:50–51`) und bleibt HTTP 200. Die Eventseite setzt `superEvent`, sobald `e.reihe` gesetzt ist, unabhängig davon, ob die Reihe gerade eine EventSeries ausgibt.

`superEvent` ist für das Event-Ergebnis optional. Die Pflichtfelder stehen am Event der Seite. Google holt fehlende Eigenschaften nicht über die `@id` von der anderen Seite nach; ein Verweis ohne Zielentität ergänzt das Event also nicht und macht es nicht ungültig. Die Ziel-URL existiert weiter. Dasselbe gilt für vergangene Termine einer Reihe ohne kommenden Termin und für Reihen, deren kommende Termine alle abgesagt sind.

Optional für einen späteren Schritt: `superEvent` nur ausgeben, wenn die Reihe eine EventSeries hat. Dafür müsste die Eventseite wissen, ob ein stattfindender kommender Termin existiert. Das ist kein Befund dieses Commits.

### 3. Dieselbe `@id` auf Reihe und Eventseite

Ja, in allen Fällen, die der Code erzeugt.

Beide Seiten bauen die Adresse mit `reiheUrl` (`web/lib/json-ld.ts:119–122`): `` `${siteUrl}/reihe/${encodeURIComponent(slug)}` ``. Die Eventseite setzt `superEvent["@id"]` darüber (`web/lib/json-ld.ts:153`). Die EventSeries setzt `@id` und `url` darüber (`web/lib/listen-json-ld.ts:54–56`). Vorher stand dieselbe Kodierung schon in beiden URL-Zeichenketten; der Commit zieht sie in eine Hilfe. Eventseite und Reihenseite lesen dieselbe `SITE_URL` mit Rückfall `https://diesdas.events`.

`encodeURIComponent` kodiert Umlaute und reservierte Zeichen. Beide Seiten kodieren denselben gespeicherten Slug, deshalb bleiben die `@id` gleich. Die Reihenseite lädt den Slug nach `decodeURIComponent` (`web/app/reihe/[slug]/page.tsx:19` und `41`). Neue Reihen-Slugs kommen aus `_slugify` und `slug_mit_suffix` (`pipeline/slug_generator.py`, `pipeline/reihen_zuordnen.py:97–100`) und enthalten nur `a-z`, `0-9` und Bindestrich. Für diese Zeichen ist `encodeURIComponent` die Identität. Canonical der Reihenseite ist `/reihe/<slug>` ohne Extra-Kodierung (`web/app/reihe/[slug]/page.tsx:27`); bei diesem Zeichenvorrat ist das dieselbe öffentliche URL wie die `@id`. Sitemap und sichtbarer Link der Eventseite kodieren ebenfalls (`web/lib/sitemap-gruppen.ts:233`, `web/app/event/[kategorie]/[slug]/page.tsx:244`).

Die `@id` der Eventseite ist `` `${SITE_URL}${eventPfad(e)}` `` (`web/app/event/[kategorie]/[slug]/page.tsx:102` und `109`, `web/lib/json-ld.ts:136`). `subEvent["@id"]` ist `` `${siteUrl}${eventPfad(e)}` `` (`web/lib/listen-json-ld.ts:66`). `eventPfad` kodiert Kategorie und Slug (`web/lib/pfade.ts:5–7`). Der Test in `seo-a2.test.ts` prüft die Gleichheit für den ASCII-Slug `comedy-zakk`.

### 4. `subEvent` mit `@id`, `url` und `name`

Dieselbe Frage wie unter 1: ohne `@type` entsteht kein Event-Knoten. `subEvent` bleibt `{ "@id", url, name }` (`web/lib/listen-json-ld.ts:62–66`). Der Kommentar dort hält fest, dass Teilobjekte mit `@type: Event` ohne Ort als unvollständige Events gemeldet würden. `name` und `url` ohne Typ machen daraus kein Event. Das schema.org-Beispiel setzt `subEvent` als URL-Zeichenketten. Die 369 Meldungen betrafen die EventSeries der Reihenseite, nicht diese Verweise.

Eine Reduktion auf `{ "@id" }` wäre zur Eventseite symmetrisch und näher am schema.org-Beispiel. Sie ist für diesen Schritt nicht nötig. Die bisherige Form bleibt gültig, und die `@id` trifft die `@id` der Eventseite.

### 5. Andere Stellen

Die alte Form `{ "@type": "EventSeries", name, url }` steht im geprüften Stand in keiner TypeScript- oder Python-Datei mehr. `superEvent` erzeugen nur `eventJsonLd` und die beiden angepassten Tests. `eventJsonLd` ruft nur die Eventseite auf. Social importiert aus `json-ld` nur `preisBetrag`. Sitemap, Admin-SEO und die sichtbaren Reihen-Links bauen Pfade `/reihe/<slug>`, lesen `superEvent` aber nicht. Der Python-Baustein `scraper/utils/jsonld_events.py` liest `subEvent` fremder Quellseiten, nicht das eigene `superEvent`.

### Fazit der Prüfung Befund 4

`a9d199c` setzt Befund 4 so um, wie die erste Prüfung ihn vorgeschlagen hat. Die Eventseite verweist per `@id` auf die Reihenseite, die EventSeries trägt dieselbe `@id`, und das verschachtelte EventSeries-Objekt ohne Datum und Ort entfällt. Die fünf Prüffragen ergeben keinen Befund hoch oder mittel. `subEvent` darf in der bisherigen Form bleiben. Ein Verweis auf eine Reihenseite ohne EventSeries macht das Event der Seite nicht ungültig. Befund 3 (empfohlene Felder) bleibt der offene niedrige Rest aus der Nachprüfung.

pushfähig: ja

## Nachtrag 23.12.2026: Validierung in der Search Console abgelehnt, Ursache `subEvent`/`superEvent` ohne `@type`

**Anlass:** Nach dem Deploy von 5943124 startete der Auftraggeber „Fehlerbehebung überprüfen“. Die Search Console brach
bei beiden Problemen ab („location“ und „startDate“ fehlen). Sie zeigte dreimal dieselbe Seite
`/reihe/camden-chaos-roncalli-s-apollo-variete`, jeweils mit Element „Camden Chaos“.

**Befund mit Googles Rich-Results-Test (live und im Code-Modus):**

| Getesteter Inhalt | Ergebnis |
|---|---|
| Live-Reihenseite Camden Chaos (EventSeries vollständig, 30 `subEvent` `{ @id, url, name }`) | 30 ungültige Ereignisse |
| EventSeries mit `subEvent` nur `{ "@id" }` (2 Stück) | 2 ungültige Ereignisse |
| EventSeries ohne `subEvent` | keine Elemente, keine Fehler |
| Live-Eventseite mit `superEvent: { "@id" }` (Stand Befund 4) | 2 Ereignisse, eines ungültig |
| Event mit `superEvent: { "@type": "EventSeries", name, url }` (alte Form) | 1 gültiges Ereignis |
| Event mit `superEvent: { "@type": "EventSeries", "@id", name, url }` | 1 gültiges Ereignis |

**Folgerung:** Google leitet für einen Knoten **ohne** `@type` unter `subEvent` oder `superEvent` den Typ Event ab. Das gilt
auch für reine `@id`-Verweise. Google prüft diesen Knoten dann als eigenes Event mit Pflichtfeldern. Eine EventSeries
**mit** `@type` prüft Google nicht als Event. Die Annahmen aus Prüfung und Umsetzung waren daher falsch:

- Prüfung Befund 4, Abschnitte 1 und 4: „ohne `@type` entsteht kein Event-Knoten“.
- Docstring der Umsetzung: „Google wertet EventSeries als Event“.

Die 369 Meldungen vom 21.12. kamen damit von den `subEvent`-Knoten, die es schon vor diesem Plan gab. Die EventSeries
selbst war nicht die Ursache. Befund 4 hat zusätzlich je Termin-Eventseite einer Reihe ein ungültiges Element erzeugt.

**Umsetzung:**

- `web/lib/json-ld.ts`: `superEvent` ist wieder `{ "@type": "EventSeries", "@id", name, url }`, die `@id` bleibt gleich der Reihenseite.
- `web/lib/listen-json-ld.ts`: `subEvent` entfällt. Die Termine sind auf der Seite sichtbar verlinkt und verweisen über `superEvent` auf die Reihe. Beginn, Ende und Ort der EventSeries bleiben, weil sie die Reihe korrekt beschreiben.
- Tests angepasst (`json-ld.test.ts`, `seo-a2.test.ts`).
- Abnahme lokal: `next dev` gegen Live-Daten. Den JSON-LD-Inhalt von Event- und Reihenseite Camden Chaos habe ich im Code-Modus des Rich-Results-Tests geprüft: 1 gültiges Ereignis, 1 gültiger Navigationspfad, keine ungültigen Elemente.
- Vitest 1.348 grün, tsc und ESLint ohne Befund.

### Prüfung des Nachtrags (23.12.2026)

Cursor hat Commit `29cc8c5` geprüft, gegen die Basis `eb869bf`. Die fünf Prüffragen haben keinen Befund hoch, mittel oder niedrig ergeben:

1. Keine andere Stelle erzeugt noch Knoten ohne `@type` unter Event-Eigenschaften. Es gibt auch keine Event-Knoten ohne `startDate`/`location`. Die Magazin-`mentions` hängen am `Article`.
2. Die `@id` ist auf beiden Seiten gleich (`reiheUrl`).
3. `reihe.titel` ist immer gesetzt (Typ, `reiheAus`, Spalte `NOT NULL`).
4. Durch den Wegfall von `subEvent` gehen keine Informationen verloren.
5. Die Kommentare passen zum Code und zum Nachtrag.

pushfähig: ja
