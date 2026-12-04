# Cursor-Prüfung 6 – Bauplan Social Stufe 2a, siebte Fassung, 04.12.2026

Geprüft: `docs/plan-social-stufe2a-2026-12-02.md` (F27–F30, F3, F21, F22, F25, Abschnitte 3 und 8) gegen `docs/cursor-pruefung-social-stufe2a-plan-5-2026-12-04.md`, `web/app/wochenende/page.tsx`, `web/lib/datum.ts`, `web/lib/ableitungen.ts`, `web/lib/tagestext.ts`, `web/lib/daten.ts`, `web/lib/termine.ts` und `database/social_2026-11-30.sql`. Kein Code geändert. Der Kopf legt den Vorrang fest: Abschnitt 10, darin die spätere Festlegung.

## Stand der Befunde

| Befund | Stand | Begründung |
|---|---|---|
| Bericht 5, 1 Grenze 20 (mittel) | gelöst | F27 zählt Gesamtzahl und Balken aus `filtern` mit Langläufern im Zeitraum `wochenende`, nicht aus den zehn Tipps. Die 20 gilt nur für diese Gesamtzahl. |
| Bericht 5, 2 Signatur (mittel) | gelöst | F28 legt die Fünf-Parameter-Funktion zusätzlich an, ohne Standardwert, mit eigener Rechtezeile. Die alte bleibt. Abschnitt 8 löscht sie erst nach dem Deploy. |
| Bericht 5, 3 Doppeltes Event (gering) | gelöst | F29 und F21: hingenommen. Der Admin zeigt „Event auch in …“ auf beiden Karten. |
| Bericht 5, 4 Tabelle und Layout (gering) | gelöst | Die Folgentabelle von F1 sagt `aufhaenger`. F22 und F30: neues Titel-Layout oder andere Folienarten-Folge zählt als `bild`. |
| Bericht 4, 3 Altsätze | gelöst | Die Zelle „Aufhänger als Titel“ ist ersetzt. F8 und F12 bleiben bei `aufhaenger` und `postEvents`. |
| Bericht 4, 4 Freigabe-Rennen | gelöst | `p_erwartet_geaendert` bleibt. Der Bruch der laufenden Vier-Parameter-Funktion ist durch F28 zu. |
| Bericht 4, 5 Uhrzeit und leeres R6 | gelöst | Ohne Uhrzeit gilt keine Uhrzeit-Grenze. Beispiele 0–3. Die 20 sitzt auf der Gesamtzahl. |

## F27

Die Gesamtzahl ist dieselbe Rechnung wie `wochenendSatz`: die Länge der Liste aus `filtern(pool.events, { von, bis, mitLanglaeufern: true })`. `pool.events` ist die gebündelte Liste (`termine.ts`, `buendeln`), nicht jeder Einzeltermin. `zeitraumAuflösen("wochenende", Mittwoch)` setzt `von` auf den Freitag und `bis` auf den Sonntag (`datum.ts:184-186`), weil der Freitag noch nicht vorbei ist. Dieselbe Spanne hat die Seite an einem Mittwoch, Donnerstag oder Freitag. Langläufer zählen mit, wie auf der Seite.

Zwei Abzüge hat der Satz heute nicht. `filtern` lässt Abgesagte stehen, und die Seite kennt die Sensibel-Menge nicht. F27 zieht beides ab und stellt die Seite auf `wochenendZahlen` um. Danach zeigen Satz und Folie dieselbe Zahl. Die Funktion steht in `ableitungen.ts` und lädt die Sensibel-Menge nicht selbst; der Aufrufer gibt sie mit (siehe Befund 1).

Ab Samstag setzt der Satz `von` auf den heutigen Tag, der Freitag fällt heraus. Die Folie bleibt bei der Mittwochs-Zählung. Der Satz im Plan, die Zahl stimme mit der Seite überein, gilt für einen Besuch vor Samstag. Das ist die richtige Zählung für den Post; sie muss nicht auf den Samstag schrumpfen.

Die Grenze 20 ist auf dieser Menge sinnvoll. Sie liegt weit unter einer normalen Wochenend-Zahl und fängt einen leeren oder abgebrochenen Datenstand ab. Ein ruhiges Wochenende in Düsseldorf bleibt darüber. Die zehn Tipps sind nur noch die Beispiele.

Die Beispiele sind je Tag der erste Tipp aus `wochenendProgramm`, Freitag, Samstag, Sonntag. Das ist die spätere Festlegung. F3 sagt an einer Stelle noch „die obersten Events“; der Kopf gibt F27 den Vorrang.

## F28

PostgREST löst `rpc` über die Parameternamen auf. Die alte Funktion hat vier Pflichtargumente, die neue fünf, der fünfte ohne Standardwert. Ein Aufruf mit `p_id`, `p_version`, `p_bilder`, `p_erwartet` trifft nur die alte. Kommt `p_erwartet_geaendert` dazu, trifft er nur die neue. Vier Argumente sind damit nicht mehrdeutig.

Die Rechtezeile entspricht der bestehenden Schleife (`sql:591-599`): Eigentümer `postgres`, `REVOKE` von `PUBLIC`, `anon` und `authenticated`, `GRANT` an `authenticated`, `admin_pflicht` im Funktionskörper. Die alte Zeile bleibt, solange die alte Funktion bleibt.

Die Reihenfolge stimmt. Schritt 1 legt die neue Funktion dazu. Die laufende Website ruft weiter vier Parameter. Schritt 6 stellt die Website um. Das Aufräum-SQL löscht danach nur `admin_social_freigeben(uuid, integer, text[], timestamptz)`. Die neue Fassung und ihre Rechte prüft der Selbsttest.

## Befunde

### 1 · gering · Plan F27, Signatur `wochenendZahlen(pool, stichtag)`; `wochenendProgramm` in `ableitungen.ts:328`

**Befund.** Die Gesamtzahl soll die Sensibel-Menge abziehen. Die genannte Signatur hat dafür kein Argument, und `ableitungen.ts` kann die Tabelle `event_sensibel` nicht lesen. Die Beispiele kommen aus `wochenendProgramm`, das diese Menge nicht kennt. Der erste Freitags-Tipp kann damit ein sensibles Event sein und in Caption, `event_ids` und `/links` stehen, obwohl die Zahl es nicht mitzählt.

**Vorschlag.** Signatur `wochenendZahlen(pool, stichtag, ohne)`. Seite und Auswahl-Route übergeben die Sensibel-Menge. Dieselbe Menge überspringt die Beispiele; an dem Tag gilt der nächste Tipp.

## Gesamturteil

**Freigabefähig: ja.**

Die vier Befunde aus Bericht 5 und die Reste 3–5 aus Bericht 4 sind gelöst. Die Mittwochs-Zählung trifft den Satz der Seite vor dem Samstag, mit Langläufern und mit der gebündelten Liste. Die zwei Freigabe-Funktionen sind über die Parameternamen eindeutig, die Rechte und die Reihenfolge SQL, Deploy, Aufräum-SQL stimmen. In den Abschnitten 2–10 widerspricht nichts einer späteren Festlegung so, dass der Bau danebenläge; F3 „obersten“ und die Hinweis-Liste in Abschnitt 5 (ohne „Event auch in …“) gelten über den Kopf nach F27 und F21. Der eine offene Punkt ist das Argument für die Sensibel-Menge.
