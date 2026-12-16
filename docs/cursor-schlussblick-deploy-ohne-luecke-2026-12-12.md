# Cursor-Schlussblick: Nachprüfung 3 eingearbeitet (15.12.2026)

Grundlage: `docs/plan-deploy-ohne-luecke-2026-12-12.md` (Stand 14.12.2026 nach zweitem Historie-Eintrag),
`docs/cursor-nachpruefung3-deploy-ohne-luecke-2026-12-12.md`, `.github/workflows/deploy.yml` Z. 96 (`set -e`),
Ausfallsicherheit-Historie (Server = Debian 12 / glibc 2.36,
`docs/plan-server-ausfallsicherheit-2026-12-11.md` Z. 282). Kein Code geändert außer diesem Bericht.

Maßstab: „Plan umsetzungsreif: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

## 1. Einarbeitung der Nachprüfungs-3-Befunde 1–3

| Nr. | Damals | Stelle jetzt | Eingearbeitet | Sinngleich? |
|---|---|---|---|---|
| 1 | mittel | E2 Z. 42 (Bau-Markierung); V1 Schritt 5 Z. 78–84; Historie Z. 178–186 | ja | ja: Trap + atomares Schreiben; Löschen **sofort nach** `npm run build` **vor** `next-ordner`/`neustart`; nur Ausweichen, nie Primärordner; 45 min veraltet. Abweichung Zeitstempel in Datei: siehe Abschnitt 2. |
| 2 | niedrig | E7 Z. 47; Abnahme 4 Z. 106–108 | ja | ja: Diagnose zeigt `next-baut`; Warnung bei Startzeile ≠ `next-ordner`; Abnahme ohne Klärung nicht grün. |
| 3 | niedrig | Stand Z. 3 | ja | ja: **Stand:** 14.12.2026; Status nennt Nachprüfung 3 und Schlussblick Anhang F. |

## 2. Zeitstempel in `next-baut` statt Dateialter

**Trägt das:** Ja. Inhalt `<zielordner> <epoch>` (`date +%s` beim Schreiben, Plan E2 Z. 42) und Vergleich mit
`printf '%(%s)T' -1` braucht weder `stat` noch `find` – passt zum knappen Jail (Historie Z. 183–184; Analogie
fehlendes `sha256sum`, Diagnose B0). `%(…)T` gibt es ab Bash 4.2; der Server ist Debian 12
(`plan-server-ausfallsicherheit-2026-12-11.md` Z. 282) → Bash 5.2. Kein Versionsrisiko für diesen Host.

**Kaputter Inhalt** (leer, nur Ordnername, zweite Spalte keine Zahl): Im Plan **nicht** geregelt. In der
Umsetzung kann eine ungeschützte Arithmetik (`$((ts + …))`) bei nicht-numerischem `ts` die Schleife stören.
Das muss kurz im Plan stehen (Befund 1, niedrig) – nicht freigabekritisch, aber umsetzungsrelevant.

## 3. Deploy-Reihenfolge

Aus E2 Z. 42, E3 Z. 43, E4 Z. 44, E9 Z. 49 (Variante S) zusammengesetzt eindeutig:

1. `trap 'rm -f "$HOME/bin/next-baut"' EXIT`
2. `next-baut` atomar schreiben (`<ziel> <epoch>`)
3. ggf. E8/S: inaktiven Ordner bzw. `.next` nach Schutzregeln löschen (vor dem Build)
4. `npm run build`
5. bei Erfolg: `next-baut` **löschen**
6. `BUILD_ID` prüfen (E3: Exit 0 **und** Datei liegt)
7. `next-ordner` atomar auf den neuen Ordner
8. `website.sh neustart`
9. E4-Prüfung (5 s, dann bis 6× curl)
10. nur bei HTTP ok und Variante S: `cache` des nun inaktiven Ordners löschen

Bei Build-Fehler: `set -e` + EXIT-Trap räumt `next-baut` auf; kein Umschalten (E3). Passt.

## 4. Befunde

### 1. niedrig · Plan E2 Z. 42 · Kaputter `next-baut`-Inhalt

Zeitstempel-Ansatz ist gut; fehlende Regel für leere/unparsebare Zeilen.

**Ersatz** (einen Satz in die Bau-Markierung E2):

```text
Ist die Datei leer, fehlt die Zahl oder ist die zweite Spalte nicht nur Ziffern: wie „veraltet“
behandeln (Logzeile „Bau-Markierung unlesbar – ignoriert“), Ordner nicht vom Ausweichen
ausschließen.
```

Optional in V1 Schritt 5 denselben Fall als Trockenlauf nennen.

### 2. niedrig · Plan E2/E3 · Reihenfolge nur verteilt lesbar

Die Schrittfolge ist sachlich klar, steht aber nicht als eine Liste. Für die Umsetzung von `deploy.yml`
hilft ein Satz.

**Ersatz** (am Ende von E2 Bau-Markierung oder Anfang E3):

```text
Deploy-Reihenfolge Website-Block: Trap → `next-baut` schreiben → Build → `next-baut` löschen →
`BUILD_ID` prüfen → `next-ordner` schreiben → `neustart` → E4; Variante S: Cache des Vorigen erst
nach E4 ok.
```

## 5. Neue Widersprüche / offene Fragen

Keine neuen Widersprüche. Offene Auftraggeber-Fragen unverändert nur **F1** (Platz) und **F2**
(Zeitpunkt). Keine weitere F-Frage.

## Plan umsetzungsreif: ja

Kein Befund hoch/mittel offen. Die beiden niedrigen Punkte können bei der Umsetzung (V1) mitlaufen;
sie blockieren die Freigabe nach F1 nicht.
