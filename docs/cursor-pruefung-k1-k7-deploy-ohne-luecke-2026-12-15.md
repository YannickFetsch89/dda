# Cursor-Prüfung: Claudes Gesamtprüfung K1–K7 im Plan (15.12.2026)

Grundlage: `docs/plan-deploy-ohne-luecke-2026-12-12.md` (Historie „Eigene Gesamtprüfung (Claude)“
15.12.2026; geändert E6, E7, E9, F1, V0, V1, V3, Abnahme 2, Risiken),
`.github/workflows/deploy.yml`, `web/deploy/website.sh`, `web/app/api/admin/technik/route.ts`,
Next 16.4.6: `lib/typescript/runTypeCheck.js`, `type-paths.js`, `verify-typescript-setup.js`,
`build/load-jsconfig.js`, `build/type-check.js`, `build/turbopack-build/impl.js`,
`build/define-env.js`, `build/next-config-ts/transpile-config.js`. Kein Code geändert außer diesem
Bericht.

Maßstab: „Plan freigabefähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

---

## Kurz zu den Prüffragen

### 1. K1 / E6 – Typprüfung und `tsconfigPath`

**Filter:** Stimmt. `runTypeCheck.js` Z. 31–40 filtert nur den **eigenen**
`getDevTypesPath(baseDir, distDir)` = `{baseDir}/{distDir}/dev/types` (`type-paths.js` Z. 41–48).
Andere in der tsconfig eingeschlossene Ordner (z. B. veraltete `validator.ts` unter `.next-a`)
bleiben in `fileNames` und werden mitgeprüft. Claudes lokale TS2307-Nachstellung ist plausibel;
ohne getrennte tsconfig wäre A/B nach Seiten-Löschung/Rename kaputt.

**Lösung `typescript.tsconfigPath` + `tsconfig.next-a/b.json` (`extends` + eigenes `include`):**
Trägt für:
- **Typprüfung:** `type-check.js` übergibt `config.typescript.tsconfigPath` →
  `verify-typescript-setup.js` Z. 108 (`tsConfigFileName = tsconfigPath || 'tsconfig.json'`).
- **Nachtragen fehlender Includes:** dieselbe Datei über `writeConfigurationDefaults` (Plan:
  Einträge stehen schon → kein Schreiben → `git status` sauber).
- **Pfad-Aliase `@/*`:** `load-jsconfig.js` Z. 106 liest `config.typescript.tsconfigPath`; die
  Kind-tsconfigs erben `compilerOptions.paths` per `extends` von `tsconfig.json`. Webpack nutzt
  das über `JsConfigPathsPlugin`; SWC über `jsConfig.compilerOptions.paths`
  (`build/swc/options.js` Z. 74).
- **Turbopack-Build:** `turbopack-build/impl.js` Z. 66–67 / 111 übergibt `nextConfig: config`
  (inkl. `typescript`) an `bindings.turbo.createProject`. Zusätzlich stehen `@/*` bereits in der
  Basis-`tsconfig.json` – selbst wenn die Native-Seite nur die Default-Datei für Aliase läse,
  blieben die Aliase erhalten. Die **kritische** Trennung (kein fremdes `include`) leistet die
  Typprüfung über `tsconfigPath`, nicht der Bundler.

**Hinweis (kein Befund gegen K1):** Beim Transpilieren von `next.config.ts` selbst ignoriert
Next `typescript.tsconfigPath` bewusst (`transpile-config.js` Z. 51–56, Chicken-Egg). Betrifft
nur die Config-Datei, nicht App-Build/Typprüfung.

**`next-env.d.ts`:** Next schreibt sie je Build neu auf den aktuellen `distDir`
(`writeAppTypeDeclarations`); gitignored. V1 Schritt 8 (zurück auf `.next` bauen) ist nötig und
richtig.

**`git status`:** Mit vorgefülltem `include` in `tsconfig.next-a/b.json` und gitignored
`next-env.d.ts` / `*.tsbuildinfo` im Cache – ja, sauber erwartbar (Abnahme 3).

### 2. K2 / E7 – Technik-Route und `DDA_NEXT_ORDNER`

Heute fest `path.join(web, ".next")` (`technik/route.ts` Z. 60). Plan: Allowlist aus
`process.env.DDA_NEXT_ORDNER`.

**Laufzeit:** `website.sh` soll laut Checkliste Abschnitt 3 vor `next start` exportieren – dann
liegt die Variable im Node-Prozess. `DDA_NEXT_ORDNER` steht **nicht** in Next’s
`getDefineEnv`/`createDefineEnv`-Inlining-Liste (`define-env.js`; dort u. a.
`__NEXT_DIST_DIR`, nicht `DDA_*`) – Server-Route-Handler lesen sie zur Laufzeit aus der
Prozessumgebung. K2 trägt, sofern `website.sh` wirklich exportiert (Umsetzung/Anhang C).

### 3. K3 / E7 – `set -e`

`grep -c` ohne Treffer → Exit 1: korrekt erkannt; `|| true` / `if` nötig.

**Lücke:** Unter `set -e` (`deploy.yml` Z. 96) bricht nacktes `cat …/next-ordner` ab, wenn die
Datei **fehlt** (erster Umstell-Deploy, V3: „`next-ordner` fehlt“). Das ist im geplanten
Website-Block noch nicht abgesichert → Befund 1 (mittel).

Weitere typische Stolperer: `kill` auf tote PID, `grep` ohne Treffer, letztes `[ … ] && …` –
im **heutigen** Skript nach Z. 96 meist mit `|| true` / `if` entschärft (z. B. Z. 149, 300, 335).
Geplanter Block: Plan nennt `grep -c`, Hash, E4 – unvollständig ohne sicheres Lesen von
`next-ordner` (und ggf. `du` auf noch nicht existierende A/B-Pfade, falls nach `set -e`).

### 4. K4 – Wegfall V0

Vertretbar: F1 beantwortet (37 G frei), Maßzahl in jedem Deploy-Log vor `set -e`
(`deploy.yml` Z. 73, `du -sh logs web/.next`; 14.12. → 1023 MB). Spart einen Lücken-Deploy.
Home-/Teilgrößen aus dem alten V0 fehlen dann als Extra-Zeilen – unkritisch für F1; E7 holt A/B-
Größen nach. F1-Text spricht stellenweise noch von „V0“ → Befund 2 (niedrig).

### 5. Widersprüche / offene Fragen

Außer **F2** (Zeitpunkt) keine neue Auftraggeber-Frage. F1 ist erfüllt. Widerspruch nur kosmetisch
(F1/V0-Formulierung). K5–K7 (Abnahme 2, Git Bash/`next-env.d.ts`, Browser-Tabs/nginx) gegen den
Code unauffällig.

---

## Befunde

### 1. mittel · Plan Checkliste Deploy Z. 66–79 / E7 `set -e` · Lesen von `next-ordner` unter `set -e`

Beim ersten Deploy nach der Umstellung fehlt
`/home/dies_das_duesseldorfadmin/bin/next-ordner` (V3 Z. 132). Ein `cat`/`$(<…)` darauf endet
mit Code ≠ 0 → Abbruch durch `set -e` (`deploy.yml` Z. 96) **vor** dem Build. E7 nennt
`grep -c`, Hash und E4, nicht diesen Fall.

**Ersatz** (in E7 „Regeln für den Deploy-Code“ ergänzen und in der Deploy-Checkliste Schritt 3):

```text
Aktiven Ordner lesen nur so: z. B.
`AKTIV=$(cat /home/dies_das_duesseldorfadmin/bin/next-ordner 2>/dev/null || true)` –
leer/ungültig → wie E3 „unbekannt“ behandeln (bauen nach `.next-a`). Nie nacktes `cat` auf die
Datei unter `set -e`. Gleiches für optionales `du` auf noch fehlende `.next-a`/`.next-b`
(`du … 2>/dev/null || true`), falls die Diagnose/Größenzeilen nach `set -e` liegen.
```

### 2. niedrig · Plan F1 Z. 85 / V0 Z. 94 · „V0“ in F1 trotz Wegfall

F1-Antwort und E9 verweisen noch auf V0 („bis V0“, „V0 zeigt zusätzlich Home“), während V0
entfällt (Z. 94).

**Ersatz** (F1-Antwort, letzter Satz):

```text
… Die 91 % Belegung betreffen den ganzen Server und sind nicht Teil dieses Plans; Home-Größe
kann bei Bedarf per Diagnose/`du` nachgezogen werden (kein eigener V0-Deploy mehr).
```

In E9 „die Maßzahl steht in jedem Deploy-Log“ belassen; V0-Bezug streichen.

### 3. niedrig · Plan E7 / Technik · Quelle der Wahrheit optional härten

`process.env.DDA_NEXT_ORDNER` reicht zur Laufzeit (siehe oben). Robuster und konsistent mit
E2: dieselbe Datei lesen wie `website.sh`.

**Ersatz** (optionaler Satz in E7 Admin-Technik):

```text
Technik-Route: Allowlist wie E2; Wert bevorzugt aus
`/home/dies_das_duesseldorfadmin/bin/next-ordner`, Fallback `process.env.DDA_NEXT_ORDNER`,
sonst `.next`. So bleibt die Anzeige auch richtig, falls die Env einmal fehlt.
```

### 4. niedrig · Plan E6 · Turbopack-Satz schärfen

Die Aussage zu Aliasen unter Turbopack ist im Kern richtig, aber der Beleg „load-jsconfig Z. 106“
gilt direkt für Webpack/SWC-Pfadladen; Turbopack bekommt `nextConfig` in `createProject`
(`turbopack-build/impl.js` Z. 66–67, 111).

**Ersatz** (einen Satz in E6):

```text
Turbopack-Production-Build: `nextConfig` (inkl. `typescript.tsconfigPath`) geht an
`createProject` (`turbopack-build/impl.js` Z. 66–67, 111). `@/*` liegt zusätzlich in der
Basis-`tsconfig.json` und bleibt über `extends` in den A/B-tsconfigs. Die Typprüfung nutzt
ausdrücklich `tsconfigPath` (`verify-typescript-setup.js` Z. 108).
```

---

## Nicht beanstandet

- K1-Kern (getrennter `include` / `tsconfigPath`) – hoch richtiger Fund, Lösung trägt.
- K2 – Env zur Laufzeit verfügbar, wenn `website.sh` exportiert.
- K3 – `grep -c` und POSIX-sh-Hinweis richtig; nur Lesen von `next-ordner` nachziehen.
- K4 – V0-Wegfall vertretbar.
- K5–K7 – sinnvoll, kein Widerspruch zum Code.
- Absolute Pfade, Checklisten, `command_timeout: 20m`, Abnahme 2 – stimmig.

---

## Plan freigabefähig: nein

Offen: **Befund 1 (mittel)** – sicheres Lesen von `next-ordner` (und ggf. `du`) unter `set -e`.
Nach Einarbeiten dieses einen Punktes (plus optional Befunde 2–4): freigabefähig; offen dann nur
noch **F2** (Zeitpunkt) vor dem Push.
