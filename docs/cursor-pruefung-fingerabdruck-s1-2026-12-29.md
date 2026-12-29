# Cursor-Prüfung: Fingerabdruck S1 (29.12.2026)

Grundlage: Plan `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` Abschnitt 4 (Verfahren v2),
Schritt S1 und Historie (Fassung 6a, ganzzahlige Gewichte). Branch `claude/fork-orte-guide-935048`,
Commit `c5d88d9` („Fingerabdruck S1: Baustein foto_abdruck …“). Worktree
`fork-orte-guide-935048`. `CLAUDE.md`. Kein Anwendungscode geändert.

Geprüft: `scraper/orte/foto_abdruck.py`, `web/lib/foto-abdruck.ts`, `tests/test_foto_abdruck.py`,
`web/tests/foto-abdruck.test.ts`, `tests/daten/abdruck_v2_erzeugen.py`, `tests/daten/abdruck_v2.json`,
`tests/daten/abdruck_v2/`. sharp 0.35.5 (`web/node_modules/sharp`, libvips 8.18.7), Pillow 10.3.0.

Tests: `python -m unittest tests.test_foto_abdruck` → 12/12 ok.
`cd web; npm test -- tests/foto-abdruck.test.ts` → 29/29 ok.
Nachgemessen: alle 22 Tor-Bilder Python ↔ TypeScript **0 Bit**; Rohpixel der 22 Bilder nach
Pillow-`convert("RGB")` und sharp (`ignoreIcc`, `autoOrient: false`, `raw()`) **bytegleich**.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**. Gemeint ist S1 als
Baustein; der Push folgt erst mit S2.

---

## Kurz zu den Prüffragen

### 1. Verfahren Abschnitt 4, beide Sprachen

Beide Fassungen rechnen dasselbe Raster und dieselbe Packung.

| Schritt | Python | TypeScript |
|---|---|---|
| 400 px | Die Funktion skaliert nicht; die Testdateien sind 400 px breit, Höhe folgt dem Seitenverhältnis (4 Hochformate 667–822 px, 2 Panoramen 400×112). Der Abruf mit `maxWidthPx=400` gehört zu S2. | ebenso |
| RGB ohne EXIF-Drehung, ohne Farbprofil | `Image.open` + `convert("RGB")`, kein `exif_transpose`, kein ImageCms (Z. 50–51) | `sharp(..., { ignoreIcc: true, autoOrient: false }).raw()` (Z. 55–56) |
| Graustufe | ganzzahlig `299 R + 587 G + 114 B` (Z. 34, 72) | dieselben Faktoren (Z. 37) |
| Zellgrenzen | `i * laenge // teile` (Z. 41–42) | `Math.floor((i * laenge) / teile)` (Z. 18–19) |
| Mittel ohne Runden | `summen[c] / ((xs[c+1]-xs[c]) * hoehe)` (Z. 74) | dieselbe Division (Z. 40–41) |
| Bild zu klein | `w < 17` oder `h < 16` → `AbdruckFehler("Bild zu klein")` (Z. 55–56) | ebenso (Z. 24) |
| 256 Bit, Gleichstand = 0 | `>` , Bit `i = r·16 + c` (Z. 75) | ebenso (Z. 42) |
| Packung | je 4 Bit ein Hex-Zeichen, Bit i Wert 8, Kleinbuchstaben (Z. 76–77) | ebenso (Z. 44–45) |

Die Testdateien 01–21 sind JPEG ohne EXIF und ohne ICC, 22 ist PNG mit Alpha. Breite durchgängig 400.

**Ganzzahl 299/587/114 und die Fließkomma-Formel.** In IEEE-754 gilt hier
`0.299 == 299/1000`, `0.587 == 587/1000`, `0.114 == 114/1000`. Die ganzzahlige Pixelgewichtung
ist damit genau das Tausendfache der Planformel. Weil der Faktor in Zähler und Nenner des
Vergleichs `Mittel(c) > Mittel(c+1)` steht und bei Gleichstand 0 gilt, ist das Verfahren
gleichwertig zur exakten Formel. Auf allen 22 Tor-Bildern stimmt der Abdruck mit der
wörtlichen Fließkomma-Schleife überein (`test_gleich_wie_fliesskomma`, drei Dateien im Test;
die übrigen 19 hier nachgerechnet).

Die wörtliche Fließkomma-Summe kann bei echtem Gleichstand durch Rundungsfehler kippen:
in 400 Zufallsbildern 2 Fälle mit 1 Bit Abstand, beide Male ganzzahlig Gleichstand
(`228000.0 == 228000.0`), Fließkomma `228.0 > 227.99999999999997`. Die ganzzahlige Rechnung
trifft die Planregel „Gleichstand = 0“ in diesen Fällen genauer. Für Python gegen JavaScript
sind die ganzzahligen Summen die richtige Wahl (Historie 6a).

**JavaScript und 2^53.** Jede Zählung bleibt eine ganze Zahl unter `Number.MAX_SAFE_INTEGER`
(2^53−1). Obergrenze sharp in dieser Datei: 50·10^6 Pixel × höchstens 255000 je Pixel
= 1,275·10^13, klar unter 9,007·10^15. Ein sehr hohes Hochformat nach `/media` mit Breite 400
(Höhe z. B. 20 000) hat 8·10^6 Pixel. Selbst das sharp-Standardlimit 268 402 689 Pixel bliebe
unter 2^53. Die Addition in `foto-abdruck.ts` Z. 37 ist damit exakt wie in Python.

### 2. sharp, Pillow, Sonderformate

`ignoreIcc: true`, `autoOrient: false` und `.raw()` reichen für den Plansatz „weder drehen
noch Farben umrechnen noch skalieren“:

- `autoOrient` ist in sharp 0.35.5 schon standardmäßig `false` (`dist/input.mjs` Z. 55,
  `src/pipeline.cc` Z. 102 nur wenn gesetzt). Die Option in Z. 55 macht das fest. Gegenprobe:
  JPEG mit EXIF-Orientierung 6 behält 400×300; mit `autoOrient: true` würde sharp auf 300×400 drehen.
- `ignoreIcc` ist nötig. Standard ist `false` (`input.mjs` Z. 59). Ohne die Option wendet
  libvips ein eingebettetes RGB-Profil an (`pipeline.cc` Z. 375–387): Probe mit linearem
  Gamma-1-Profil, erstes Pixel 45 → 117, rund 356 000 Byte Abweichung. Mit `ignoreIcc: true`
  bleiben die Pixel wie bei Pillow `convert("RGB")` (Profil wird ignoriert).
- `.raw()` setzt die Standardtiefe `uchar` (8 Bit) und skaliert nicht, solange kein `resize`
  in der Kette steht. Die 22 Tor-Bilder kamen pixelgleich aus beiden Dekodern, einschließlich
  Graustufen-JPEG (sharp liefert hier 3 gleiche Kanäle) und PNG mit Alpha (4 Kanäle).

Der Plan nennt `.removeAlpha().raw()`. Der Code lässt Alpha in `raw()` stehen und verwirft
den vierten Kanal selbst (Z. 65–72). `removeAlpha()` in sharp schneidet den Kanal ab und
verrechnet ihn nicht (`common.cc` `RemoveAlpha`). Gegenprobe an einem RGBA-PNG: `removeAlpha().raw()`
und der Kanalabbau im Code liefern dieselben RGB-Bytes. Für Graustufe mit Alpha liefert sharp
nach der internen sRGB-Ausgabe 4 Kanäle; der Code nimmt die ersten drei und verwirft Alpha,
pixelgleich zu Pillow. `.removeAlpha()` wäre gleichwertig, die Abweichung vom Planwortlaut
ändert das Tor-Ergebnis nicht.

Verhalten der Sonderformate (Probe, gleiches Motiv wie Testbild 13):

| Format | Pillow `convert("RGB")` | sharp mit den Optionen aus `foto-abdruck.ts` | Folge für den Abdruck |
|---|---|---|---|
| JPEG RGB, auch mit ICC | Pixel unverändert, Profil ignoriert | mit `ignoreIcc` pixelgleich zu Pillow | Tor 0 Bit |
| JPEG mit EXIF-Orientierung 6 | Maße unverändert | Maße unverändert | beide ungedreht, wie Plan |
| Palette-PNG | Palette aufgelöst, pixelgleich zu sharp | 3 Kanäle sRGB | gleicher Abdruck |
| RGBA-PNG, Alpha 64 | Alpha verworfen | 4 Kanäle, Code verwirft Alpha | gleicher Abdruck wie Test 22 |
| Graustufe + Alpha (LA) | Grau verdreifacht, Alpha verworfen | 4 Kanäle nach sRGB, Code nimmt RGB | gleicher Abdruck |
| Graustufen-JPEG | `L` → RGB verdreifacht | 3 gleiche Kanäle | gleicher Abdruck |
| 16-Bit-RGB-PNG | Pillow liest hier 8-Bit-RGB (oberes Byte) | `raw()` liefert 8 Bit, pixelgleich zu dieser Pillow-Lesart | gleicher Abdruck in der Probe |
| 16-Bit-Graustufen-PNG (`I;16`) | `convert("RGB")` liefert Weiß (255, 255, 255) | skaliert auf 8 Bit, erstes Pixel 23 | Abdrücke laufen auseinander (S1-4) |
| CMYK-JPEG | einfache CMYK→RGB-Formel, erstes Pixel (46, 44, 45) | ICC-Wandlung mit Profil `cmyk` (`pipeline.cc` Z. 391–397), erstes Pixel (71, 52, 54) | 2 Bit Abstand (S1-3) |

Google `/media` liefert JPEG in RGB/YCbCr. Die 22 eigenen Test-JPEGs sind zwischen den
Dekodern bytegleich. CMYK und 16-Bit-Grau kommen auf diesem Weg nicht vor. Für den Baustein
S1 und den späteren Google-Abruf bleibt der Tor-Maßstab eingehalten. Die beiden Abweichungen
stehen als niedrige Befunde, damit S2 den Abruf auf JPEG festlegt und niemand den Baustein
ungeprüft auf andere Dateien setzt.

`limitInputPixels: 50_000_000` gilt nur in TypeScript. Python hat keine Pixelgrenze. Für
400-px-Google-JPEGs ohne Belang.

### 3. `google_foto_eintrag` zu S2 und S4

S1 verlangt den einzigen Bauer mit genau
`{name, name_datum, kennung, abdruck, breite, hoehe, autor, autor_url}`. Der Rückgabewert
in Z. 118–127 hat genau diese Schlüssel; der Test prüft die Menge.

- **Neubau statt Mischen:** Es entsteht ein neues Dict. Der Test hängt `nachweis` und einen
  alten Abdruck `v: 1` an die Kurzform; beides fehlt im Ergebnis, `abdruck.v` ist 2
  (`test_foto_abdruck.py` Z. 113–119). Das schließt B12 für den Baustein. Die heutigen
  Schreibstellen mischen noch (`foto_schreiben` in `google_fotos_pruefen.py` Z. 179);
  die Umstellung ist S2.
- **Kennung aus `googleMapsUri`:** Liegt eines von `widthPx`, `authorAttributions`,
  `googleMapsUri` vor, gilt die Places-Form und `foto_kennung(foto)` (Z. 110–112). Die
  Kurzform (`kennung`, `breite`, …) übernimmt die schon gelesene Kennung (Z. 114–115).
  S2-Schreiber haben heute oft schon die Kurzform aus `foto_info` / `google_places._foto_info`.
  Fehlt die Kennung, steht `null`, wie im Test `test_ohne_kennung`.
- **`autor_url` nur https:** `_autor_url` (Z. 96–97), gleiche Regel wie `foto_schreiben`
  Z. 176–177 und `googleKandidaten` in `web/lib/admin/guides.ts`. `http://unsicher` wird `null`.
- **Fehler ohne Abdruck:** `bild_bytes` fehlt oder ist unlesbar → `AbdruckFehler`, kein Eintrag
  (Z. 117, Test Z. 126–130). Passt zu S2 („lädt es nicht, wird kein Foto gesetzt“).
- **`name_datum`:** ISO-Datum, Standard heute, im Test mit `heute=` festgehalten (Z. 120).
  S2-Speichern und S4-Fälligkeit („älter als 7 Tage“, fehlendes Datum sofort) können das Feld
  so übernehmen. S4 verlangt zusätzlich: beim reinen Namenswechsel bleiben Kennung und Abdruck,
  ohne neuen Bildabruf (Plan Abschnitt 3 Punkt 1 und S4). `google_foto_eintrag` braucht immer
  Bildbytes und rechnet den Abdruck neu. Das ist für S1 richtig (jeder neue Eintrag hat einen
  frischen Abdruck). S4 braucht für den Namenswechsel einen eigenen Schreibweg, der `name` und
  `name_datum` setzt und `kennung`/`abdruck` stehen lässt. Das ist S4-Arbeit; S2 kann den Bauer
  überall dort nutzen, wo das 400-px-Bild ohnehin geladen wird.

`breite`/`hoehe` kommen aus der Places-Angabe (`widthPx`/`heightPx`) bzw. der Kurzform, nicht
aus dem 400-px-Download. So speichern die heutigen Schreiber die Maße schon.

Es gibt keinen TypeScript-Bauer `googleFotoEintrag`. S1 verlangt in TypeScript dieselbe
Abdruck-Rechnung; der Admin in S2 soll den Abdruck serverseitig mit `abdruckV2` rechnen und
an die RPC geben.

### 4. Tests

Aussagekräftig und grün:

- Tor: 22 Dateien, Python vergleicht den Hex-Wert exakt mit `abdruck_v2.json`, Vitest gegen
  dieselbe JSON. Bestand: 4 Hochformate, 2 Panoramen, Graustufen-JPEG, PNG mit Alpha. Plan
  verlangt 20 eigene Fotos, mindestens 3 Hochformate und 1 Panorama.
- Packung `8000` × 16, Gleichstand → 64 Nullen, zu klein 16×16 und 17×15 (Python), kaputte
  Bytes, Gültigkeit, Abstand 3 Bit.
- Eintrag: Places-Form mit Kennung aus dem Link, Neubau, `http` verworfen, ohne Bild kein Eintrag.

Lücken: S1-1 und S1-2, dazu fehlende TypeScript-Fälle 17×15, leere Bytes und Hochformat
`abdruckAusRgb`/`abdruckV2`. Die Laufzeit von 17×15 in TypeScript ist „Bild zu klein“
(hier nachgezogen). 08-maxhaus und 22-alpha haben denselben Soll-Abdruck, weil 22 dasselbe
Motiv mit verworfenem Alpha ist; das prüft das Verwerfen, ersetzt aber keinen eigenen Alpha-Fall
mit sichtbarer Wirkung.

---

## Befunde

### S1-1 · niedrig · `web/tests/foto-abdruck.test.ts` Z. 14–17 · Tor lässt 2 Bit zu

Plan Abschnitt 4: Ziel 0 Bit, höchstens 2 wegen JPEG-Dekoder. Commit und Handoff nennen 0 Bit
bei allen 22 Bildern. Nachgemessen: 0 Bit, Rohpixel der Tor-Bilder bytegleich. Der Vitest
nimmt `toBeLessThanOrEqual(2)`. Eine spätere Drift um 1–2 Bit bliebe grün, obwohl das Ziel
erreicht ist und die Dekoder hier gleich lesen.

Vorschlag: im Tor `toBe(0)` bzw. Gleichheit des Hex-Werts, analog zum Python-Test Z. 50.
Die Plan-Obergrenze 2 Bit bleibt die Abbruchregel, falls ein Dekoderwechsel das Ziel reißt.

### S1-2 · niedrig · Tests · Decode-Regeln und Randfälle fehlen

Weder Python noch Vitest legen ein JPEG mit EXIF-Orientierung oder eingebettetem ICC-Profil
an. Genau diese beiden Regeln entscheiden, ob Admin (sharp) und Job (Pillow) denselben
Abdruck speichern, sobald Google ein Profil oder eine Orientierung mitliefert. Die Probe
mit linearem Profil zeigt: ohne `ignoreIcc` verschiebt sharp die Pixel stark; mit der Option
bleiben Python und TypeScript gleich. Ebenso fehlen in Vitest 17×15, leere Bytes und ein
Hochformat über `abdruckV2`. Der Fließkomma-Vergleich läuft nur über drei der 22 Dateien
(`tests/test_foto_abdruck.py` Z. 52–56).

Vorschlag: ein EXIF-6-JPEG und ein JPEG mit farbänderndem RGB-Profil in den Tor-Satz oder
als eigene Fälle, Soll-Abdruck aus Python. Vitest um 17×15, leere Bytes und ein Hochformat
ergänzen. Den Fließkomma-Vergleich auf alle Tor-Dateien legen oder durch den dokumentierten
Ganzzahl-Satz ersetzen (siehe Frage 1: bei Gleichstand ist die ganzzahlige Fassung die
maßgebliche).

### S1-3 · niedrig · `web/lib/foto-abdruck.ts` Z. 55–56, `scraper/orte/foto_abdruck.py` Z. 51 · CMYK-JPEG

sharp wandelt CMYK über `icc_transform` mit Eingangsprofil `cmyk` nach sRGB, auch bei
`ignoreIcc: true` (`pipeline.cc` Z. 391–397). Pillow `convert("RGB")` nutzt die einfache
CMYK-Formel. In der Probe wichen fast alle Bytes ab (Maximum 39), die Abdrücke um 2 Bit
(`90e619f4…` gegen `90e618f4…`). Abschnitt 4 verlangt RGB-Rohpixel in beiden Sprachen;
bei CMYK sind die RGB-Werte verschieden.

Google `/media` liefert JPEG in RGB. Für S1 und den Google-Abruf entsteht daraus kein
falscher Bestand, solange S2 nur diese Bytes hasht.

Vorschlag: im Baustein oder in S2 festhalten, dass nur das `/media`-JPEG (RGB) eingeht.
Optional CMYK vor dem Abdruck ablehnen oder in beiden Sprachen gleich nach RGB wandeln,
falls der Baustein je andere Dateien sieht.

### S1-4 · niedrig · `scraper/orte/foto_abdruck.py` Z. 51 · 16-Bit-Graustufen-PNG

Pillow 10.3.0 `convert("RGB")` macht aus Modus `I;16` ein weißes RGB-Bild. sharp `raw()`
mit Standardtiefe `uchar` skaliert dieselbe Datei auf 8 Bit. In der Probe erstes Pixel
Pillow (255, 255, 255), sharp (23, 23, 23); die Abdrücke sind verschieden
(`00000000…` gegen `10a659f4…`). 16-Bit-RGB-PNG las Pillow in der Probe als 8-Bit und
blieb mit sharp pixelgleich; der Bruch sitzt bei `I;16`.

Google-Fotos sind 8-Bit-JPEG. Der Tor-Satz enthält kein 16-Bit-Bild.

Vorschlag: 16-Bit vor `convert("RGB")` auf 8 Bit bringen (skalieren wie sharp) oder solche
Bilder mit `AbdruckFehler` abweisen, falls der Baustein allgemeine Dateien hashen soll.
Für den Google-Weg reicht der Hinweis in S2, nur `/media`-JPEG zu verwenden.

---

## Was trägt

- Verfahren v2 in beiden Sprachen: 17×16, ganzzahlige Grenzen, Mittel ohne Runden,
  „Bild zu klein“, Packung, Gleichstand 0. Hochformat wird über die Zellgrenzen gestreckt.
- Ganzzahlige Gewichte halten Python und JavaScript bitgleich; Summen bleiben unter 2^53.
- sharp mit `ignoreIcc` und ohne Orientierungsdrehung liefert auf den Tor-JPEGs dieselben
  Rohpixel wie Pillow. EXIF 6 dreht nicht. Ein RGB-Profil bleibt unangewendet.
- `google_foto_eintrag` baut neu, setzt `name_datum`, liest die Kennung aus `googleMapsUri`,
  speichert `autor_url` nur mit `https`, bricht ohne Abdruck ab.
- Tor-Bilder erfüllen Abschnitt 4 (eigene Dateien, 400 px, ohne EXIF/ICC, Hochformat, Panorama).
  Gemessen 0 Bit, Plan-Höchstwert 2 Bit eingehalten.

S1-1 bis S1-4 sind niedrig. Offene Punkte hoch oder mittel: keine.

S1 ist als Baustein fertig. Push zusammen mit S2, nicht allein.

pushfähig: **ja**
