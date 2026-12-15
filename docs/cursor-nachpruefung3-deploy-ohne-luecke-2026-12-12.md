# Cursor-Nachprüfung 3: Prüfung-3-Befunde im Plan (14.12.2026)

Grundlage: `docs/plan-deploy-ohne-luecke-2026-12-12.md` (Stand nach Einarbeitung Prüfung 3),
`docs/cursor-pruefung3-deploy-ohne-luecke-2026-12-12.md`, `.github/workflows/deploy.yml`
(Z. 96 `set -e`, Z. 308–328 Website-Block). Kein Code geändert außer diesem Bericht.

Maßstab: „Plan umsetzungsreif: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

## 1. Einarbeitung der Prüfungs-3-Befunde 1–6

| Nr. | Schwere damals | Stelle | Eingearbeitet | Sinngleich mit Ersatztext? |
|---|---|---|---|---|
| 1 | mittel | E2 Z. 42; V1 Schritt 5 Z. 78–81; Rückweg Z. 129; Historie Z. 163–170 | ja | ja (A/B → `.next` nur mit `BUILD_ID`; 60 s warten; `next-ordner` nur Deploy). Zusätzlich Claude: `next-baut` (siehe Abschnitt 2). |
| 2 | mittel | E9 Z. 49 | ja | ja (Cache erst nach E4 HTTP ok; nie Ordner aus `next-ordner`). |
| 3 | niedrig | E3 Z. 43 | ja | ja (`BUILD_ID` allein reicht nicht, Exit 0 beendet). |
| 4 | niedrig | E4 Z. 44 | ja | ja (5 s Initial, 6× `curl -sf -m 10`, dazwischen `sleep 5`). |
| 5 | niedrig | Historie Z. 152–153 | ja | ja (`vitest.config.mts`). |
| 6 | niedrig | Status Z. 3 | ja | ja (Prüfung 3 eingearbeitet, Nachprüfung Anhang E offen, F1/Freigabe). |

## 2. Ergänzung `~/bin/next-baut`

**Lücke halb gebaut + `BUILD_ID`:** Ja, die Markierung schließt den Fall, in dem `website.sh` beim
Ausweichen den **inaktiven** Bau-Ordner wählt, obwohl dort schon eine mittige `BUILD_ID` liegt
(E3 / `build/index.js` Z. 1720). Sinnvoll.

**`trap … EXIT` und `set -e`:** `deploy.yml` Z. 96 setzt `set -e` im SSH-Skript. Bei Abbruch
durch fehlgeschlagenes `npm run build` beendet die Shell den Block → EXIT-Trap läuft, sofern der
Remote-Prozess normal beendet (nicht `kill -9` / abgerissene SSH-Session). Das passt grundsätzlich.

**Lücke in der Formulierung (Befund 1 unten):** Steht nur `trap … EXIT`, wird `next-baut` erst
beim **Ende** der SSH-Session gelöscht. Dazwischen liegen Umschalten, `neustart` und curl-Prüfung
(E3/E4, heute Z. 326–328). Solange `next-baut` noch den **neuen** Ordner nennt und E2 ihn
pauschal „überspringt“, kann `website.sh` genau den Ordner meiden, den `next-ordner` gerade
aktiviert hat, und eine ältere Version starten – während der Deploy-curl ggf. trotzdem 200 sieht.

**Veraltete `next-baut`:** Nicht immer „unschädlich“ (Plan E2 Z. 42): blockiert sie den einzigen
noch guten A/B-Rückfall, bleibt die Website länger aus (60-s-Schleife), obwohl ein Ordner mit
`BUILD_ID` da wäre. Wettlauf Lesen/Schreiben: unkritisch, wenn Schreiben wie bei `next-ordner`
atomar ist (Hilfsdatei + `mv`) und `website.sh` den Namen einmal in eine Variable liest.

## 3. Ausweich-Reihenfolge vs. E3 / E4 / E8 / Variante S

Mit geklärtem `next-baut` (nur Ausweichen, vor Umschalten weg): widerspruchsfrei. E4 setzt
`next-ordner` zurück – Primärwahl folgt dem Deploy. E8 löscht `.next` – Ausweichen dorthin nur mit
`BUILD_ID`. Variante S löscht den inaktiven Bau-Ordner; der steht in `next-baut` und entfällt fürs
Ausweichen.

**Ältere Version unbemerkt?** Absichtlich möglich, wenn der genannte Ordner keine `BUILD_ID` hat.
Die Startzeile nennt den **tatsächlichen** Ordner (E2). Abnahme 4 (Z. 103–104) verlangt aber
`next-ordner` = Startzeile – das gilt für den Erfolgs-Deploy, nicht für Not-Ausweichen. Diagnose
(E7) listet `next-baut` noch nicht → Abweichung kann in der Diagnose untergehen, wenn man nur
`next-ordner` liest (Befund 2, niedrig).

## 4. Befunde

### 1. mittel · Plan E2 Z. 42 · `next-baut`: Löschzeitpunkt und „überspringt“ schärfen

Nur `trap … EXIT` löscht zu spät für die Phase nach erfolgreichem Build (Umschalten/`neustart`/
Prüfung). „`website.sh` überspringt diesen Ordner“ klingt nach **immer**, auch wenn
`next-ordner` genau diesen Ordner fordert. Veraltete Datei als durchweg „unschädlich“ ist zu
optimistisch (`deploy.yml` Z. 96 `set -e` hilft nur bei normalem Shell-Exit).

**Ersatz** (den `next-baut`-Absatz in E2 ersetzen):

```text
**Bau-Markierung `~/bin/next-baut`:** Der Deploy setzt vor dem Build
`trap 'rm -f /home/dies_das_duesseldorfadmin/bin/next-baut' EXIT`, schreibt den Zielordner
**atomar** (Hilfsdatei + `mv`) und löscht `next-baut` **zusätzlich sofort nach Ende von
`npm run build`** (Erfolg oder – bei `set -e` – ohnehin per EXIT), **bevor** `next-ordner`
umgeschrieben und `website.sh neustart` aufgerufen wird. `website.sh` schließt den in
`next-baut` genannten Ordner **nur beim Ausweichen** aus (nicht, wenn er der von
`next-ordner` geforderte Primärordner mit `BUILD_ID` ist). Begründung: Next schreibt
`BUILD_ID` mitten im Build (E3). Liegt eine veraltete `next-baut` (abgestürzte SSH-Session):
`website.sh` ignoriert Einträge älter als 45 Minuten (Build-Budget; Meldung ins Log); der
nächste Deploy überschreibt oder löscht sie. Diagnose zeigt `next-baut` mit Inhalt und Alter.
```

### 2. niedrig · Plan E7 Z. 47 / Abnahme 4 Z. 103–104 · Ausweichen sichtbar machen

Wenn ausweichen wird, weichen `next-ordner` und Startzeile auseinander – Absicht, aber leicht
übersehen.

**Ersatz** (E7 ergänzen): `Diagnose und Deploy-Diagnosezeile zeigen außerdem
`~/bin/next-baut` (Inhalt oder „fehlt“) und warnen, wenn die letzte Startzeile einen anderen
Ordner nennt als `next-ordner`.`

**Ersatz** (Abnahme 4, klarstellen): `Im Normalbetrieb (kein Not-Ausweichen): next-ordner =
Startzeile. Weicht die Startzeile ab: im Log als Ausweichen erkennbar; Diagnose-Warnung – kein
Abnahme-Grün ohne Klärung.`

### 3. niedrig · Plan Z. 3 · Stand-Datum

Status spricht von Prüfung 3 / Anhang E (14.12.), Kopfzeile **Stand:** weiter 12.12.2026.

**Ersatz:** `**Stand:** 14.12.2026 · **Status:** …`

## 5. Neue Widersprüche / offene Fragen

Keine weiteren Widersprüche zwischen V0–V4, Abnahme, Risiken und Historie jenseits Befund 1.
Offene Auftraggeber-Fragen unverändert nur **F1** und **F2**. Keine neue F-Frage nötig, wenn
Befund 1 eingearbeitet ist.

## Plan umsetzungsreif: nein

Offen: Befund 1 (mittel) zu `next-baut` (Löschen vor Umschalten; „überspringt“ nur beim
Ausweichen; veraltete Datei zeitlich begrenzen). Danach bei F1-OK freigabefähig.
