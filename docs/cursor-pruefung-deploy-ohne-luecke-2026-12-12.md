# Cursor-Prüfung: Plan Deploy ohne Lücke (12.12.2026)

Grundlage: `docs/plan-deploy-ohne-luecke-2026-12-12.md`, `CLAUDE.md`, `.github/workflows/deploy.yml`,
`.github/workflows/diagnose.yml`, `.github/workflows/waechter.yml`, `web/deploy/website.sh`,
`web/next.config.ts`, `web/tsconfig.json`, `web/.gitignore`, `web/eslint.config.mjs`, `web/package.json`,
Next 16.4.6 unter `web/node_modules/next` (`start-server.js`, `writeConfigurationDefaults.js`,
`type-paths.js`, `writeAppTypeDeclarations.js`, `server/config.js`, `build/index.js`),
offizielle Doku [distDir](https://nextjs.org/docs/app/api-reference/config/next-config-js/distDir)
(Abruf 12.12.2026). Kein Code geändert außer diesem Bericht.

Maßstab: „Plan umsetzungsreif: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

## Kurz zu den Prüffragen (ohne Befund)

1. **E1–E3:** `next start` lädt die Config zur Laufzeit und nimmt `distDir` daraus
   (`web/node_modules/next/dist/server/lib/start-server.js` Z. 381–422; Next lädt
   `PHASE_PRODUCTION_SERVER` und liest danach `<distDir>/required-server-files.json` – bestätigt in
   Next-Quelltext und Doku distDir, Abruf 12.12.2026). Build und Start passen zusammen, wenn dieselbe
   erlaubte `DDA_NEXT_ORDNER` gesetzt ist. Asset-URLs bleiben `/_next/…` (nicht der Ordnername) –
   Umschalten per Zeiger ist unproblematisch; **Umbenennen** eines fertigen Build-Ordners wäre riskant
   (Manifeste/`required-server-files` kennen den `distDir`-Namen) – der Plan benennt nicht um. Cache
   Components, Partial Prefetching, Bild-Cache, ISR/Prerender und Route-Handler liegen unter
   `distDir` bzw. `distDir/cache` (`getCacheDir` in `build/index.js` Z. 223–224); jeder A/B-Slot hat
   seinen eigenen Cache. `proxy.ts`/Middleware und OG/`sharp` nutzen den aktiven Build bzw.
   `node_modules` – kein Sonderverhalten gegen eigenen `distDir`.
4. **E6:** Lesart von `writeConfigurationDefaults.js` stimmt im Kern (fehlende Includes werden
   ergänzt, Z. 302–317 mit Globs aus `type-paths.js` Z. 29–39). Zusätzlich schreibt Next
   `next-env.d.ts` mit Importen auf `<distDir>/types/…` (`writeAppTypeDeclarations.js` Z. 52–56) –
   die Datei ist bereits in `web/.gitignore` Z. 41; keine weitere getrackte Datei gefunden, die
   `next build` auf dem Server ändern und `git pull` brechen würde.
5. **Wechselwirkungen:** `takt_abwarten` vor `neustart` bleibt (`website.sh` Z. 143–146). Concurrency
   `website-server` (Deploy + Wächter) verhindert paralleles Neustarten. `public/karte/region.pmtiles`
   liegt außerhalb von `distDir` (`deploy.yml` Z. 330–336) – unberührt. Social-Takt wartet nur beim
   Neustart, nicht während des Builds in den inaktiven Ordner.
7. **Rückweg:** Revert + Push baut wieder nach `.next`; Aufräumen von `.next-a`/`.next-b` und
   `next-ordner` ist im Plan vorgesehen und nötig für Platz – stört den Betrieb nach Revert nicht,
   solange die alte `website.sh`/`next.config` wieder ohne `DDA_NEXT_ORDNER` laufen.

## Befunde

### 1. mittel · Plan Z. 60–62 · V0 „Push = Deploy (ändert nur die Diagnose)“ ist falsch

Jeder Push auf `claude/setup-project-structure-5QNOf` startet den **vollen** Website-Deploy
(`.github/workflows/deploy.yml` Z. 3–6, 324–328: `npm ci`, `npm run build`, `neustart`).
`diagnose.yml` ist ein separates `workflow_dispatch`-Workflow; eine Änderung an `diagnose.yml` löst
dennoch denselben Deploy-Job aus wie jede andere Repo-Änderung. Der Satz suggeriert einen
risikolosen Diagnose-only-Push – in Wahrheit läuft noch der heutige Lücken-Deploy (Build in `.next`
unter laufender Website).

**Ersatz** für den V0-Absatz (Plan Z. 60–62):

```text
- **V0 (Claude):** `diagnose.yml` um Größen ergänzen: `du -sh` von `web/.next/cache`,
  `web/.next/server`, `web/.next/static`, `web/node_modules` und des ganzen Home-Ordners
  (zusätzlich die bestehenden Diagnose-Zeilen). Push auf den Hauptbranch = **voller Deploy**
  (wie jeder andere Push: `npm ci`/`build`/`neustart` mit der heutigen Lücke) – das ist bewusst
  und wird in der Historie als solcher vermerkt. Danach Diagnose-Lauf (`workflow_dispatch`) und
  Werte in die Historie. Der Auftraggeber liest den Speicher im Kundenbereich ab (F1).
  Ohne F1-OK kein V3.
```

### 2. mittel · Plan E4 / Z. 44 · Rückfall unvollständig, wenn der vorige Ordner nicht mehr startet

E4 beschreibt: neuer Start scheitert → vorigen Namen zurückschreiben → neu starten → erneut prüfen →
bei Fehler abbrechen. Offen bleibt der Fall „zweiter `curl` scheitert“ (voriger Build kaputt, Disk,
Node). Dann hängt die Website, `next-ordner` zeigt auf den vorigen Namen, Exit 1 – der Wächter
startet denselben kaputten Ordner erneut. Das muss benannt und mit Abbruchbedingung versehen sein.

**Ersatz** für E4 (Plan Z. 44):

```text
| E4 | Was, wenn die neue Version nicht startet? | Die Prüfung nach dem Neustart
(`curl` auf `/`, deploy.yml Z. 328) bekommt einen **Rückfall**: antwortet die neue Version nicht,
schreibt der Deploy den **vorigen** Ordnernamen atomar zurück, startet neu, prüft erneut.
Antwortet der Rückfall: Log „Rückfall auf &lt;voriger&gt; ok“, Deploy endet mit **Fehler**
(Exit 1, GitHub-Mail), damit klar ist, dass der neue Build unbrauchbar war. Antwortet auch der
Rückfall nicht: `next-ordner` bleibt auf dem vorigen Namen, Log mit beiden Fehlern, Exit 1;
kein weiteres Umschalten. Der Wächter/Anstoß versucht weiter den vorigen Ordner – manuelles
Eingreifen (Diagnose, ggf. Not-Deploy). Der vorige Ordner ist durch A/B noch vollständig da;
ein dritter Notfall-Pfad (z. B. `.next`) ist nicht nötig und nach E8 ohnehin weg. |
```

Zusätzlich in Abnahme (nach Punkt 7):

```text
8. Im Deploy-Log ist der E4-Pfad als Code erkennbar (Rückschreiben, zweiter curl, klare
   Meldung bei doppeltem Fehlschlag) – Live-Auslösen auf dem Server bleibt verboten (nur V1
   Trockenlauf).
```

### 3. mittel · Plan E5 / Z. 45 · `.dda-stand` darf erst nach erfolgreichem `npm ci` geschrieben werden

Prüfwert aus `package-lock.json` + `node -v` reicht für Lockfile und Node-ABI (`sharp` liefert
vorgebaute `@img/sharp-*`-Binaries; Node-Wechsel triggert neu). `prebuild` (`package.json` Z. 13)
hängt an `npm run build`, nicht an `npm ci` – Überspringen von `npm ci` lässt `prebuild` unberührt.
Lücke: Wenn `.dda-stand` **vor** oder trotz fehlgeschlagenem `npm ci` geschrieben wird (oder ein
abgebrochener Lauf eine passende Stand-Datei hinterlässt, während `node_modules` unvollständig ist),
überspringt der nächste Deploy die Installation, obwohl `.bin/next` ggf. noch existiert und der
Rest veraltet/kaputt ist. Plan nennt nur „fehlt `.bin/next` oder die Datei → npm ci“, nicht den
Schreibzeitpunkt und nicht den Hash-Inhalt.

**Ersatz** für E5 (Plan Z. 45):

```text
| E5 | `npm ci` ersetzt `node_modules` unter der laufenden Website | `npm ci` läuft nur, wenn
sich etwas geändert hat. Prüfwert = SHA-256 des Inhalts von `web/package-lock.json` plus Ausgabe
von `node -v`, eine Zeile, Datei `web/node_modules/.dda-stand`. **Schreiben nur nach
erfolgreichem** `npm ci` (Exit 0). Gleicher Wert und `node_modules/.bin/next` ausführbar →
`npm ci` überspringen; sonst `npm ci`, danach Stand-Datei neu schreiben. Fehlt die Stand-Datei
oder `.bin/next` → immer `npm ci`. Bei geänderten Paketen bleibt die Lücke für diesen einen
Deploy bestehen (selten; in der Historie zählen). `prebuild` (Karte-Worker) läuft weiter vor
jedem `npm run build`. Ein zweiter `node_modules`-Ordner lohnt den Platz nicht. |
```

### 4. niedrig · Plan E6 / Z. 46 · Zeilenangabe zu `writeConfigurationDefaults.js` leicht ungenau

Der Plan verweist auf Z. 286–305; das Nachziehen fehlender Includes steht bei Next 16.4.6 in
Z. 302–317 (`getTypeDefinitionGlobPatterns` in `type-paths.js` Z. 29–39). Inhaltlich richtig,
Zeile nur knapp daneben.

**Ersatz** (Teil von E6): `…writeConfigurationDefaults.js`, Z. 302–317 und `type-paths.js`
Z. 29–39…

### 5. niedrig · Plan E2 / `website.sh` Z. 114–127 · „vor jedem Start“ in der Schleife festschreiben

`schleife()` startet Next in einer `while true`-Schleife ohne bisher Env aus Datei. E2 sagt „vor
jedem Start“ – das muss **innerhalb** der Schleife vor Z. 121 passieren (nicht nur einmal beim
Start von `_schleife`), sonst hält eine lange laufende Schleife nach Deploy-Schreiben von
`next-ordner` ohne `neustart` noch den alten Wert (Randfall; Deploy macht immer `neustart`).

**Ersatz** in E2 ergänzen: `website.sh` liest `~/bin/next-ordner` in `schleife()` **in jeder
Iteration** vor `./node_modules/.bin/next start` und exportiert `DDA_NEXT_ORDNER` (Allowlist wie
in `next.config.ts`).

### 6. niedrig · Plan Z. 79–83 · V3 ohne ausdrückliche F1-Sperre

V0/F1 klären den Platz; V3 setzt das implizit voraus. Ein Satz verhindert, dass nach „nur V1
lokal grün“ gepusht wird, obwohl F1 noch fehlt.

**Ersatz** am Anfang von V3: `Nur nach F1-OK (freier Platz ≥ 3× größter V0-Wert + 1 GB, oder
Freigabe der abgespeckten Variante ohne cache).`

### 7. niedrig · Plan Z. 104–107 · Rückweg: `next-ordner` und A/B-Ordner nach Revert

Rückweg ist brauchbar. Nach Revert zeigt eine alte Diagnose noch `next-ordner`; die alte
`website.sh` ignoriert die Datei. Liegenlassen kostet nur Platz – der Plan sagt Aufräumen. Optional
in Abnahme/Rückweg: Diagnose nach Revert-Deploy prüft, dass wieder `.next` gebaut wurde.

**Ersatz** (Rückweg, ein Satz): `Nach dem Revert-Deploy: Diagnose – aktiver Build ist wieder
web/.next; danach .next-a/.next-b und ~/bin/next-ordner löschen (Platz).`

## Nicht als Befund (bewusst akzeptiert)

- **E5 Restlücke bei `npm ci`:** Wenn Pakete sich ändern, löscht `npm ci` weiterhin `node_modules`
  unter der laufenden Website. Der Plan benennt das (Z. 45). Kein Planfehler.
- **Absolute Pfade in Build-Manifesten:** Solange nur der Zeiger `next-ordner` wechselt und Ordner
  nicht umbenannt werden, unkritisch (V1 Schritt 3–4 sichert das).

## Plan umsetzungsreif: nein

Offen: Befunde 1–3 (mittel). Nach Einarbeiten der Ersatztexte und erneuter Kurzprüfung (oder
Vermerk in der Plan-Historie) erneut vorlegen.
