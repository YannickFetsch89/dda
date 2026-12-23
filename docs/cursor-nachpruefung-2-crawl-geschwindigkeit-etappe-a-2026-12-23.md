# Cursor-Nachprüfung 2: Crawl-Geschwindigkeit Etappe A, Befund CB1 (23.12.2026)

Grundlage: `CLAUDE.md`, `docs/plan-crawl-geschwindigkeit-2026-12-21.md` (Schritt 2 Punkt 3, 5 und 10, Historie ab „23.12.2026 – Nachprüfung CB1“, Anhang S), erste Nachprüfung `docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a-2026-12-22.md`. Geprüft im Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, HEAD `d81eec1`. `git diff ec32d44 HEAD -- web/` ist leer. Die Commits danach ändern nur den Plan und den ersten Nachprüfbericht. Nichts geändert außer diesem Bericht. Nicht committet, nicht gepusht.

Maßstab wie in der Erstprüfung: `pushfähig: ja` nur ohne offenen Befund der Schwere hoch oder mittel.

Diese Nachprüfung wiederholt die Messläufe nicht. Sie prüft die in der Historie festgehaltenen Werte gegen Schritt 2 und den Code.

## Antworten

1. **Punkt 10.** Die Historie vom 23.12. hält beides fest, was Schritt 2 verlangt. Unter dem erzwungenen Guide-Zahlen-Fehler (`zaehlen()` → `null`, kurzer Takt 30/60/120) war `next build` mit `'navigation'` grün, der Fehler trat beim Build 8-mal auf, die Event-Route blieb bei 10m/2w. Zur Laufzeit trugen zwei neu erzeugte Seiten genau `s-maxage=600, stale-while-revalidate=1209000`, danach `HIT` in 11–18 ms. Der Fehler-Schalter ist im Stand `ec32d44` nicht enthalten; `zaehlen()` liefert bei Fehler weiter `null`, und `guideZahlenLaden` setzt dann den kurzen Takt (`web/lib/guide-zahlen.ts` Z. 18–21 und Z. 38–41). Punkt 10 ist belegt. CB1 ist in diesem Teil erledigt.

2. **Punkt 5, Speicher-Teil.** Die Historie hält fest: `next start` lief durch, Wanduhr und monotone Zeit je 3.900 s, kein Abruf in der Wartezeit, drei Seiten um 11:05 je einmal `STALE` mit Kopf genau 600/1209000, 15 s später `HIT` in 9–38 ms, keine Fehler im Server-Log. Das belegt `STALE`, den richtigen Kopf und eine gelungene Erneuerung, ohne Ruhezustand. Die Antwortzeit dieses Laufs ist 227–859 ms. Punkt 3 desselben Vormittags lag bei 7–15 ms. Die Vergleichsmessung nach 11 min ordnet einen Mehrbetrag der Proxy-Prüfung zu, die Zeiten des Punkt-5-Laufs aber nicht schlüssig (CC1). Die Entscheidung des Auftraggebers nimmt ≈ 50–150 ms in Kauf. 227–859 ms liegen darüber und sind von dieser Entscheidung nicht gedeckt. Schritt 2 lässt Punkt 5 deshalb noch nicht als erfüllt oder entschieden gelten.

3. **Pool-Ausfall vom 23.12.** Die Bewertung stimmt mit dem Code überein. Live (`claude/highlights`) setzt `eventPoolLaden` den Takt 300/600/3600 vor dem Laden und behält ihn auch bei Beispieldaten (`web/lib/daten.ts` Z. 266–281 auf dem Hauptbranch). `eventLaden` liefert bei `quelle === "beispiel"` für einen Slug außerhalb der Beispieldaten `null` (Z. 335–338); die Seite ruft `notFound()`. Passt zur beobachteten Antwort „Event nicht gefunden“. Die Deutung als Pool-Zeitüberschreitung nach dem Deploy bleibt in der Historie ausdrücklich unbestätigt am Server-Log. Im Stand von Etappe A speichert E16 den Fehlerpool mit 30/60/120 (`web/lib/daten.ts` Z. 268 und Z. 291–296). Die Event-Seite lädt das Event über `eventEinzelnLaden` und wirft über `poolPflicht`, wenn der Pool fehlt (`page.tsx` Z. 104–108); eine solche Seite wird nicht als „nicht gefunden“ gespeichert. `eventStartmenge` lädt den Pool über `poolLaden` und wirft bei Fehler oder Beispieldaten (`sitemap-gruppen.ts` Z. 55–58 und Z. 103–106), der Build scheitert. Die Teil-Sitemap antwortet bei demselben Fehler mit 503 (`app/sitemaps/[datei]/route.ts` Z. 15–19). „≈ 1 min“ entspricht dem Erneuerungstakt 60 s; der Fehlereintrag darf bis `expire` 120 s liegen bleiben.

4. Offen bleibt ein mittlerer Befund zu Punkt 5 (CC1). Punkt 10 und die Bewertung des Pool-Ausfalls ergeben keinen neuen Befund hoch oder mittel.

## Befunde

### CC1 · mittel · Plan Schritt 2 Z. 668–669, Z. 674–675 und Z. 720–722 · Historie Z. 1767–1784 · `web/lib/pfad-pruefung.ts` Z. 98 und Z. 196–203

Schritt 2 verlangt für Punkt 5 nach mehr als einer Stunde `HIT` oder `STALE` und TTFB wie Punkt 3. Punkt 3 ist der zweite Abruf mit `HIT`. Am 23.12. lag dieser Vergleich bei 7–15 ms. Der Punkt-5-Lauf um 11:05 lieferte `STALE` in 227–859 ms.

Die Vergleichsmessung nach 11 min Pause zeigt `/impressum` `STALE` in 37 ms und Event-Seiten `STALE` in 61–157 ms, gleich danach `HIT` in 5–10 ms. `/impressum` hat keine Route in `routeVon` (`pfad-pruefung.ts` Z. 58–75), der Proxy fragt dort keine Datenbank. Eine Event-Adresse fragt nach Ablauf von `TREFFER_MS` (10 min) erneut Supabase (`pfad-pruefung.ts` Z. 98, Z. 140 und Z. 196–203). Der Abstand 61–157 ms zu 37 ms passt zu einem solchen Mehrbetrag. Er passt nicht zu 227–859 ms. Die Historie erklärt 859 ms mit drei gleichzeitig laufenden Erneuerungen, weil die Abrufe direkt hintereinander kamen. Punkt 5 verlangt den Abruf ohne weiteren Abruf während der Stunde; drei Seiten nacheinander sind danach noch drei erste Abrufe. Für 227 ms nennt die Historie keine eigene Zeit.

Die Entscheidung nimmt die längere Antwortzeit des ersten Abrufs nach über 10 min in Kauf und nennt dafür die Proxy-Prüfung mit ≈ 50–150 ms. Der Punkt-5-Lauf liegt mit 227–859 ms außerhalb dieses Bandes. Damit ist die Abweichung durch die Entscheidung nicht gedeckt. CB1 bleibt für die Antwortzeit von Punkt 5 offen.

Vorschlag: die drei Seiten des Stundenlaufs einzeln und mit Abstand abrufen, je Seite TTFB, Cache-Zustand, Kopf und die Zeit der Proxy-Abfrage festhalten, und die Rückfrage mit diesen Werten wiederholen. Alternativ die Entscheidung ausdrücklich auf die gemessenen 227–859 ms beziehen. Erst dann Punkt 5 als entschieden führen.

## Gesamturteil

Punkt 10 ist mit Kopf und Build unter dem erzwungenen Fehler belegt. Der Speicher-Teil von Punkt 5 ist belegt: der Server lief durch, die Seiten kamen als `STALE` mit richtigem Kopf, die Erneuerung gelang. Die Antwortzeit 227–859 ms ist durch die Vergleichsmessung nicht schlüssig der Proxy-Prüfung zugeordnet, und die Entscheidung nennt ≈ 50–150 ms. Die Bewertung des Pool-Ausfalls stimmt mit dem Code von heute und mit Etappe A überein.

pushfähig: nein
