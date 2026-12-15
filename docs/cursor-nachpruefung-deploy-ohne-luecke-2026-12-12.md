# Cursor-Nachprüfung: Plan Deploy ohne Lücke (12.12.2026)

Grundlage: `docs/plan-deploy-ohne-luecke-2026-12-12.md` (Stand nach Einarbeitung),
`docs/cursor-pruefung-deploy-ohne-luecke-2026-12-12.md`, Abgleich mit
`.github/workflows/deploy.yml` Z. 258–259 (Python-SHA-256) und Diagnose B0
(`diagnose.yml` Z. 37: `sha256sum` wird geprüft). Kein Code geändert außer diesem Bericht.

Maßstab: „Plan umsetzungsreif: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

## 1. Einarbeitung der Erstbefunde 1–7

| Erstbefund | Stelle im Plan | Bewertung |
|---|---|---|
| 1 V0 voller Deploy | Z. 60–66 | Ersatztext sinngemäß vollständig; „Ohne F1-OK kein V3“ übernommen. Nicht verfälscht. |
| 2 E4 doppelter Fehlschlag | Z. 44; Abnahme Z. 101–103 | Ersatztext vollständig; Abnahme Punkt 8 vorhanden. Stimmig zu Ziel Z. 30 (Rückfall) und Exit 1 nach erfolgreichem Rückfall (neuer Build war unbrauchbar). |
| 3 E5 Stand-Datei / SHA-256 | Z. 45 | Ersatztext vollständig inkl. Schreiben nur nach Exit 0, `.bin/next`, `prebuild`. |
| 4 E6 Zeilen | Z. 46 | Z. 302–317 / `type-paths.js` Z. 29–39; `next-env.d.ts` gitignored erwähnt. |
| 5 E2 Schleifen-Iteration | Z. 42 | Ergänzung „in jeder Iteration“; neben „vor jedem Start“ redundant, aber nicht widersprüchlich. |
| 6 V3 F1-Sperre | Z. 83–86 | Satz am Anfang von V3; deckungsgleich mit V0 Z. 66. |
| 7 Rückweg Diagnose | Z. 112–116 | Satz übernommen; Aufräumen steht dadurch zweimal (niedrig, siehe unten). |

Nichts aus den Ersatztexten fehlt, nichts ist inhaltlich verdreht. Historie Z. 123–131 spiegelt das korrekt wider.

## 2. E5 SHA-256 per Python

Stimmig. `sha256sum` fehlt auf dem Server (Diagnose B0; `diagnose.yml` Z. 37). Derselbe Ausweg steht bereits in `deploy.yml` Z. 258–259:

```bash
NODE_IST=$(/home/dies_das_duesseldorfadmin/dda/venv/bin/python -c "import hashlib,sys; print(hashlib.sha256(open(sys.argv[1],'rb').read()).hexdigest())" "$NODE_TMP/$NODE_DATEI")
```

Die Plan-Formulierung „wie bei Node 22 die Python-Umgebung des Servers“ verweist darauf korrekt. Kein Widerspruch zu E5 (Inhaltshash von `package-lock.json` + `node -v`).

## 3. Befunde (Nachprüfung)

### 1. mittel · Plan F1 Z. 55 / V0 Z. 60–66 / V3 Z. 83–84 · „größter Wert aus V0“ ist mehrdeutig

V0 misst u. a. `web/.next/cache`, `server`, `static`, `web/node_modules` **und den ganzen Home-Ordner**.
F1 und V3 verlangen freien Platz ≥ **3× größter Wert aus V0** + 1 GB. Der größte Wert ist praktisch
immer das Home – dann wäre die Regel unerfüllbar bzw. sinnlos. E9 meint klar das **Dreifache von
`web/.next`** (~944 MB) im Übergang. Ohne Klarstellung droht eine falsche F1-Entscheidung (zu streng
oder, bei Auswahl nur eines kleinen `.next`-Teilordners, zu locker).

**Ersatz** für F1 (Z. 55):

```text
| F1 | Platz | Bitte im Timme-Kundenbereich ablesen, wie viel Speicher das Paket hat und wie viel
belegt ist. **Regel:** Maßzahl ist die Größe von `web/.next` aus dem Diagnose-Lauf
(`du -sh web/.next`; hilfsweise Summe von cache+server+static aus V0 – **nicht** Home,
**nicht** `node_modules`). Reicht der freie Platz für das **Dreifache dieser Maßzahl** plus
1 GB Puffer, bauen wir E1 so. Reicht er nicht, nimmt jeder Ordner vor dem Build nur noch den
Teil, der für den Betrieb nötig ist (ohne `cache`) – das klärt V0. Reicht auch das nicht,
ruht der Plan, und Claude legt die Lage vor. Home- und `node_modules`-Größen aus V0 dienen
nur der Lagebeschreibung. |
```

**Ersatz** für den F1-Satz in V3 (Z. 83–84):

```text
Nur nach F1-OK (freier Platz ≥ 3 × Größe von `web/.next` laut V0/Diagnose + 1 GB, oder
Freigabe der abgespeckten Variante ohne `cache`).
```

### 2. niedrig · Plan Z. 112–116 · Rückweg sagt das Aufräumen doppelt

Nach Einarbeitung von Befund 7 stehen zwei fast gleiche Sätze hintereinander („Danach `.next-a`…
löschen“ und „Nach dem Revert-Deploy: Diagnose… danach … löschen“). Inhaltlich richtig, nur
unnötig doppelt.

**Ersatz** für den Rückweg-Absatz (Z. 112–116):

```text
- **Rückweg:** Commit zurücknehmen und pushen. Der alte Deploy baut dann wieder nach `.next`
  und startet `website.sh` ohne `next-ordner`-Logik – `.next` muss dafür nicht mehr existieren,
  der Build legt ihn an. Nach dem Revert-Deploy: Diagnose – aktiver Build ist wieder
  `web/.next`; danach `.next-a`/`.next-b` und `~/bin/next-ordner` löschen (Platz) – oder denselben
  Aufräum-Schritt in den Rückweg-Commit legen.
```

### 3. niedrig · Plan E5 Z. 45 · Python-Aufruf ohne konkreten Pfad

„Python-Umgebung des Servers“ ist durch Node 22 belegt, nennt aber nicht
`/home/dies_das_duesseldorfadmin/dda/venv/bin/python`. Für die Umsetzung unkritisch (Vorbild
`deploy.yml` Z. 259), aber ein Verweis spart Suchen.

**Ersatz** (Satzende von E5 ergänzen): `… (`sha256sum` fehlt, Diagnose B0); Aufruf wie
`deploy.yml` Z. 259 über `dda/venv/bin/python` und `hashlib`. Schlägt die Hash-Berechnung fehl
→ wie bei abweichendem Stand: `npm ci` ausführen (kein Überspringen).`

## 4. Gesamtlektüre – weitere Widersprüche?

Nein. Entscheidungen E1–E9, V0–V4, Abnahme, Risiken und Historie passen zusammen, sobald F1/V3 die
Maßzahl auf `web/.next` festnageln. E4 (Rückfall + Exit 1) widerspricht weder Ziel noch Abnahme 8;
E5 (Restlücke bei geändertem Lockfile) bleibt bewusst akzeptiert; V0 als voller Deploy ist
ehrlich und mit „Push = Deploy“ in `CLAUDE.md` vereinbar.

## Plan umsetzungsreif: nein

Offen: Befund 1 (mittel, F1/V3-Maßzahl). Nach der Klarstellung zu `web/.next` (und optional den
beiden niedrigen Formulierungen) ist der Plan freigabefähig.
