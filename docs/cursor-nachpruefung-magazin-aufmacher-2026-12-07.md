# Nachprüfung: Magazin-Aufmacher (Commit d9f733b)

**07.12.2026.** Nur `git show d9f733b` gegen `docs/cursor-pruefung-magazin-aufmacher-2026-12-07.md`. Kein Code geändert.

## Befunde

**gering** · `web/app/api/admin/magazin/[id]/aufmacher/route.ts:105–109` · Die Fehlermeldung kommt nur, wenn `schalterLesen()` die Variablen wirklich liefert und `MAGAZIN_AKTIV` oder `MAGAZIN_BILD_AKTIV` nicht `1` ist. Bei `kein_token` oder `fehler` läuft der Dispatch weiter. GitHub antwortet dann mit 204, der Kasten sagt „Job gestartet“, und der Job überspringt sich trotzdem, wenn `MAGAZIN_AKTIV` nicht auf `1` steht (`magazin.yml:66`). Vorschlag: bei jedem anderen Ergebnis von `schalterLesen()` ebenfalls abbrechen und die Meldung zeigen.

## Geschlossen

1. **Upload.** Bei einem veröffentlichten Beitrag ist „sofort als Aufmacher wählen“ nicht vorausgewählt (`aufmacher.tsx:334`, `defaultChecked={!veroeffentlicht}`). Ist die Checkbox an, kommt die Rückfrage vor dem Hochladen (`:140`).
2. **Bremse.** Matcher enthält `/magazin-bilder/:path*` und `/magazin-bild/:path*` (`web/proxy.ts:170`). Der Zweig (`:104–116`) prüft nur `gebremst(bremsAdresse())`, sonst `NextResponse.next()`. Er steht nach dem Admin-Zweig (`:44`) und vor `/entdecken`, SEO und `pfadPruefen`.
3. **`datei`.** Angenommen wird nur `${beitragId}/` plus ein Dateiname `[a-z0-9-]+\.webp` (`web/lib/magazin-bild-speicher.ts:58–60`). Fremde UUID und `../` liefern `null`, ohne den Bucket zu lesen (Test `geteiltes Motiv nur aus demselben Beitrag`).
4. **„Object not found“.** Eine eingetragene Variante wirft `BildLesefehler` (`:64–66`). Die Route antwortet 503. Der Test erwartet dasselbe für Timeout, `fetch failed` und `Object not found`.
5. **Reservierung.** `XaiAbgelehnt` setzt gemessen 0 $ und bricht ab (`pipeline/magazin_bild.py:538–541`). Ein Fehler in der Schriftprüfung setzt den Bildpreis (`:542–546`). Zeitüberschreitung und Netzfehler bleiben `RuntimeError` und lassen die Reservierung stehen. Test `test_reservierung_aufgeloest_bei_ablehnung_und_pruefungsfehler`.
6. **`von`.** Steht nur in `env: VON` und wird vor der Verwendung mit `^[0-9]{4}-[0-9]{2}-[0-9]{2}$` geprüft; die Zuweisung ist `"$ARGS --von $VON"` (`magazin.yml:74`, `:92–94`). In einer `run`-Zeile stehen als `${{ inputs.* }}` nur noch `inputs.aufgabe` (Auswahl) und `inputs.dry_run` (boolean, `:76` und `:99`). Hinweis, Bildzeile, Unterzeile, Beitrag-ID und die übrigen Aufmacher-Felder sind Umgebungsvariablen (`:116–131`).
7. **Alter Trigger.** Warnkommentar direkt über `magazin_status_pruefen` in `database/magazin_2026-11-19.sql`. Die Funktion selbst ist unverändert.
8. **Nachweis.** Auswahl „eigenes Foto / fremdes Bild“ (`aufmacher.tsx:320–327`). Bei `fremd` prüft der Kasten und die API (`route.ts:81–83`, mindestens 3 Zeichen). Bei „eigen“ geht kein `nachweis` in die Variante (`route.ts:94`).
9. **sharp.** `limitInputPixels: 4_000_000` bei Metadaten und bei der Umrechnung (`web/lib/admin/aufmacher.ts:88` und `:93`). 4 Millionen liegt über 1920 × 1280 (2,46 Millionen) und unter dem sharp-Standard.
10. **„Job gestartet“.** Stehen beide Variablen auf etwas anderem als `1`, kommt die Fehlermeldung und kein Dispatch. `MAGAZIN_BILD_AKTIV` ist in `SCHALTER` (`web/lib/admin/github.ts:95`) und im Technik-Panel (`web/app/admin/technik/ansicht.tsx:22`). Der verbleibende Fall steht oben.
11. **Zuschnitt.** Test mit der Bildzeile „Die schönsten Weihnachtsmärkte!!“ (32 Zeichen) auf rotem Grund. Die vier Streifen, die 16:9 (oben und unten je 100 px) und 1:1 (links und rechts je 320 px) abschneiden, müssen die Grundfarbe behalten; die Mitte bei (960, 300) muss vom Kasten bedeckt sein (`web/tests/magazin-aufmacher.test.ts:73–91`).

## Bremse und neue Fehler

Die Übersicht lädt höchstens 30 Beiträge (`web/app/magazin/page.tsx:34`), je Karte ein Bild unter `hero.pfad`. Nur Pfade unter `/magazin-bilder/` zählen mit; Rubrik-Ersatzbilder liegen unter `/fallback/` und gehen nicht durch diesen Zweig. Der Admin-Kasten lädt drei Zuschnitte plus ein Bild je Variante (Obergrenze 40). Beides bleibt unter `BREMSE_MAX` 120. Der Zähler ist derselbe wie bei den Guides. Eine normale Magazin-Seite oder der Admin-Kasten allein erreicht 429 nicht. Wer in derselben Minute schon viele Guide-Seiten geladen hat, teilt sich das Fenster; das ist die bestehende Grenze, kein eigener Fehler dieser Änderung.

Darüber hinaus: die Bildzweige kehren vor SEO und `pfadPruefen` zurück, die Bildadressen werden also nicht zur 404 der übrigen Pfade. `XaiAbgelehnt` ist eine `RuntimeError` und läuft in denselben Abbruch wie bisher, nachdem die Zeile auf 0 $ gesetzt ist.

## Gesamturteil

**Livegang möglich: ja.**

Der geringe Punkt ändert nicht, ob der Job Kosten verursacht: ohne `MAGAZIN_AKTIV = 1` überspringt ihn der Workflow weiter. Er betrifft nur die Meldung, wenn die Variablen gerade nicht lesbar sind.
