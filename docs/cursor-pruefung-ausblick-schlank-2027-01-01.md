# Cursor-Prüfung: /ausblick verschlanken (Plan Search-Console-Befunde, Schritt 7)

**Stand:** 01.01.2027, Branch `claude/reihen-jsonld` (nur lokal), Worktree `wizardly-panini-3df358`. Die Schritte 1–4
sind live.

## Messung vorher (live, 01.01.2027)

| Teil | Bytes |
|---|---|
| Ganze Seite `/ausblick` | 1.462.507 |
| Seitendaten (`self.__next_f`) | 908.469, davon ≈ 600 KB die 411 Karten der Liste als gerenderter Baum (≈ 1,4 KB je Karte) |
| Sichtbares HTML | ≈ 545 KB, davon 455 KB für 453 Karten (Liste und Highlights) |

Jede Karte kam also doppelt: als HTML und als React-Baum in den Seitendaten. Dazu trug jede Karte zwei gleiche
Inline-Stile mit den Kategoriefarben (Bild und Schild).

## Entscheidung des Auftraggebers (01.01.2027)

Weg 1 „nur kürzen“: Die Seite bleibt optisch gleich, alle Karten bleiben im HTML. Es werden keine Monate nachgeladen.
Das Ziel „unter 500 KB“ aus der Abnahme von Schritt 7 ist damit nicht erreichbar. Neuer Maßstab: etwa die Hälfte
weniger bei gleichem Aussehen.

## Was gebaut wurde

1. **Karten als Daten.**
   - `web/components/karten.tsx`: `EventKarte` ist aufgeteilt in `kartenDaten(e, heute)` und `KarteAnsicht`.
     - `kartenDaten` berechnet die angezeigten Texte, den Pfad und das Bild: Monatslabel, `metaZeile`, `anzeigeTitel`
       (nur wenn abweichend), Ort, Preis, `KartenBild` mit Quelle, Symbolbild, Fokus und den Kennzeichen abgesagt bzw.
       online sowie die Laufzeit für die Merkliste.
     - `KarteAnsicht` rendert daraus die Karte.
     - `Bild` nutzt ebenso `kartenBild` + `BildAnsicht`.
     - Leere optionale Felder fehlen ganz (kein `$undefined`).
   - Neue Client-Komponente `web/components/ausblick-liste.tsx`: rendert die Monate mit `KarteAnsicht`. In den
     Seitendaten stehen so etwa 440 Bytes je Karte statt etwa 1,4 KB.
   - `web/app/ausblick/page.tsx` übergibt die Daten. Der Filter (`ausblick-filter.tsx`) ist unverändert.
2. **Kategoriefarben als Klasse.**
   - `katKlasse(slug)` und `katKlassenCss()` in `web/lib/kategorien.ts`, aus denselben Farbwerten wie `katStil`.
   - Die Regeln stehen einmal je Seite als `<style>` in `app/layout.tsx`.
   - Bild und Kategorie-Schild der Karten tragen die Klasse statt des Inline-Stils. Alle anderen `katStil`-Stellen
     sind unverändert.

## Nachweise

- **Gleiches HTML:** Nach Teil 1 ist das sichtbare `<main>` im lokalen `next dev` gegen Live-Daten vorher und nachher
  Zeichen für Zeichen gleich (521.342 Bytes, ohne Skripte und Kommentare).
- **Gleiche Farben:** Teil 2 ändert das HTML, aber nicht das Aussehen. Im Produktions-Build ergeben die berechneten
  Stile (`--k`, `--k-on`, `--k-tint`, `--k-deep`, Hintergrund, Schrift) aller 906 `.bild`/`.badge`-Elemente vorher und
  nachher denselben Hash. Inline-Stile an Bild und Schild: 0. Der Screenshot vorher/nachher ist gleich.
- **Filter:** Kategorie „Musik“ zeigt 165 Karten, alle Musik. Keine Hydration-Fehler in der Konsole.
- **Größen** (Produktions-Build lokal, gleiche Daten):

  | Seite | live vorher | lokal nachher |
  |---|---|---|
  | `/ausblick` | 1.462.507 (gzip 139 KB) | 803.942 (gzip 120 KB), −45 % |
  | `/` | 438.658 | 405.103 |
  | `/heute` | 236.759 | 236.529 |

- **Prüfungen:** vitest 1.514 grün (neu `web/tests/karten-daten.test.tsx`: gleiches HTML von `EventKarte` und
  `KarteAnsicht(kartenDaten)` in drei Varianten und fünf Fällen, keine leeren Schlüssel, Liste, Klassen = `katStil`).
  tsc und eslint sauber, `npm run build` fehlerfrei.
- **Rückweg:** Revert des Commits.

## Prüfauftrag für Cursor

```
Prüfe im Repo YannickFetsch89/dda (Worktree wizardly-panini-3df358, Branch claude/reihen-jsonld, nur lokal) die
Umsetzung von Schritt 7 aus docs/plan-search-console-befunde-2026-12-29.md (E9, Weg 1 „nur kürzen“, Entscheidung
des Auftraggebers 01.01.2027: optisch nichts ändern). Geänderte Dateien: web/components/karten.tsx,
web/components/ausblick-liste.tsx (neu), web/app/ausblick/page.tsx, web/lib/kategorien.ts, web/app/layout.tsx,
web/tests/karten-daten.test.tsx (neu). Bericht: docs/cursor-pruefung-ausblick-schlank-2027-01-01.md. Antworte auf
Deutsch, Befunde nach Schwere (hoch/mittel/niedrig), am Ende „pushfähig: ja/nein“.

Prüffragen:
1. Ist das Aussehen überall gleich? EventKarte, Bild, KatBadge werden auf vielen Seiten genutzt (Start, Kategorie,
   Eventseite, Highlights, Merkliste, Konto). Gibt es Stellen, an denen die Klasse kat-<slug> anders wirkt als der
   frühere Inline-Stil (Spezifität, ein Elternelement mit anderem katStil, .badge mit eigener Variante, Dark Mode,
   Druck, App-Hülle)? Fehlt die <style>-Regel irgendwo (eigene Layouts, Admin, not-found, OG-Bilder)?
2. kartenDaten: Werden alle Werte genauso berechnet wie vorher (metaZeile, monatsLabel, anzeigeTitel, Symbolbild
   mit Beschreibung, Fokus, abgesagt vor online, Laufzeit der Merkliste)? Hydration: Kann die Client-Liste im
   Browser anders rendern als auf dem Server?
3. /ausblick: Filter, Sprungleiste, Highlights, JSON-LD und Verhalten ohne JavaScript unverändert?
4. Cache: Seite und Seiten-Speicher unverändert? Keine neue Abfrage?
5. Lohnt sich derselbe Umbau für die Highlights (Seitendaten ≈ 76 KB, schlanke DddEvent-Objekte), oder später?
```
