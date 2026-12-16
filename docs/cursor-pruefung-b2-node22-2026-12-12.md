# Cursor-Prüfung: Umsetzung B2 Node 22 (`deploy.yml`)

Grundlage: Commit `6c1937c` / `git diff HEAD~2 HEAD~1 -- .github/workflows/deploy.yml`,
`docs/plan-server-ausfallsicherheit-2026-12-11.md` (F2/F3, B0–B3, Historie Z. 278–294),
`.github/workflows/deploy.yml`, `web/deploy/website.sh`, `web/deploy/jail-shim.cjs`,
`https://nodejs.org/dist/v22.24.0/SHASUMS256.txt` und Release-Notes (Abruf 12.12.2026).
Kein Code geändert außer diesem Bericht.

Maßstab: „B2 pushbereit: ja“ nur ohne offene Befunde **hoch** oder **mittel**.

## Befunde

### 1. mittel · `deploy.yml` Z. 251–274 · Kaputter Installationsordner blockiert alle weiteren Deploys

Bedingung Z. 251: Installation nur wenn `! -x "$NODE_ZIEL/bin/node"`. Danach Z. 271–274: `node -v` muss `v22.*`
sein. Scheitert `node` nach erfolgreichem `mv` (fehlende Lib, kaputte Datei) oder liegt ein ausführbares, aber
nicht startbares/`nicht-v22`-Binary im Zielordner, bricht der Deploy mit `set -e` bzw. `exit 1` **vor** `git pull`
ab – richtig für die laufende Website. Der Ordner `$NODE_ZIEL` bleibt aber stehen. Der nächste Deploy überspringt
den Download erneut und scheitert wieder, bis jemand den Ordner per SSH löscht.

**Ersatz** (nach `export PATH=…`, statt des bisherigen `case "$(node -v)"`):

```bash
            if ! NODE_VER=$(node -v 2>/dev/null); then
              echo "Node unter $NODE_ZIEL startet nicht – Ordner wird entfernt, nächster Deploy installiert neu"
              rm -rf "$NODE_ZIEL"
              exit 1
            fi
            case "$NODE_VER" in
              v22.*) ;;
              *)
                echo "Falsche Node-Version: $NODE_VER ($(command -v node)) – Ordner wird entfernt"
                rm -rf "$NODE_ZIEL"
                exit 1
                ;;
            esac
```

(Checksum-/Arch-Abbruch vorher unverändert; bei Architektur-/Download-Fehlern vor dem `mv` ist `$NODE_ZIEL` ohnehin
noch nicht gesetzt bzw. wird Z. 264 vor dem `mv` geleert.)

### 2. niedrig · Plan F3 Z. 48 / Historie Z. 291 · Update-Regel und Releasedatum

F3 nennt nur „Versionsnummer ändern + Push“; mit fester `NODE_SHA256` müssen **beide** Werte gemeinsam geändert
werden (Historie Z. 289). Releasedatum in der Historie „07.12.2026“ – laut nodejs.org Release-Blog **09.12.2026**
(Abruf 12.12.2026).

**Ersatz F3:** `Update = NODE_VERSION und NODE_SHA256 in deploy.yml ändern + Push.`

### 3. niedrig · B3 Z. 176 · Zeitfenster vs. geplanter Push

B3: werktags 10–12 Uhr. Heute Samstag; Push außerhalb des Fensters erhöht nur die Kollisionsgefahr mit Jobs, ändert
nichts an der Korrektheit von B2. Bei Push jetzt: Diagnose und Checks aus B3 trotzdem durchführen.

---

## Kurzantworten zu den Prüffragen

### 1. Plantreue

Umgesetzt: Arch-Mapping (Z. 243–250), Download `tar.gz` (Z. 257), Zwischenordner `.tmp-v…` (Z. 253–255, 266),
innerer Ordner → `$NODE_ZIEL` (Z. 265), `PATH` mit Absolutfad vor `git pull` (Z. 269–281), `v22.*` + npm im selben
`bin` (Z. 271–277).

Abweichungen laut Historie Z. 286–293, begründet so sicher bzw. strenger:

| Plan | Umsetzung | Bewertung |
|---|---|---|
| `SHASUMS256.txt` + `sha256sum -c` | feste `NODE_SHA256` im Workflow | strenger (Prüfsumme nicht von derselben CDN-Antwort); Wert stimmt mit offizieller Datei überein |
| `sha256sum` | Python `hashlib` aus `dda/venv` (B0: `sha256sum` fehlt) | gleichwertig, begründet |
| `npm` ausführen / gleicher Ordner wie `node` | nur Pfadgleichheit mit `$NODE_ZIEL/bin` | erfüllt die Anforderung; kein früher npm-Aufruf vor `jail-shim` |

### 2. `set -e` (Z. 96)

- `curl -fsSL`, `tar`, `mv`, `mkdir`, Python-Zuweisung `NODE_IST=$(…)` (einfache Assignment, kein `local`): Fehler → Abbruch.
- `case "$(uname -m)"` / Prüfungen mit `exit 1`: klar.
- Zwischenordner: `rm -rf "$NODE_TMP"` zu Beginn; bei Abbruch vor `mv` bleibt `$NODE_ZIEL` unangetastet bzw. wird vor
  `mv` gelöscht (Z. 264) – nächster Lauf räumt `.tmp` und installiert neu.
- Wiederholbar: vorhandenes `$NODE_ZIEL/bin/node` → kein Download (Z. 251).
- Lücke: Befund 1 (hängender Zielordner nach Fehlstart).

### 3. Prüfsumme und Version

- `NODE_SHA256=041b90ba23e6cdf953295aa9eb437e4eba1e161eb492d52b63c1860ae428a463` = Zeile
  `node-v22.24.0-linux-x64.tar.gz` in `https://nodejs.org/dist/v22.24.0/SHASUMS256.txt` (Abruf 12.12.2026).
- **22.24.0** ist die aktuelle 22er-LTS (`latest-v22.x`, Sicherheitsrelease 09.12.2026).

### 4. Wechselwirkungen

- **`LD_LIBRARY_PATH` (~/.local/lib):** steht schon vor dem bisherigen Node-20-`npm ci` (Z. 232–233); kein neues
  Risiko spezifisch für B2. Offizielle Node-Binaries nutzen typisch eigene/systemnahe Libs; B0: glibc 2.36 ≥ 2.28.
- **`node-pfad` (Z. 300):** nach erfolgreichem Block `dirname "$(command -v node)"` → `…/node/v22.24.0/bin`;
  `website.sh` Z. 31–34 hängt das vorne an den PATH – Wächter/Schleife/Hoster-Neustart nutzen Node 22.
- **`jail-shim.cjs`:** nur `memoryUsage` / `cpus` / `availableParallelism` – in Node 22 vorhanden.
- **`sharp` 0.35.5:** wird bei `npm ci`/`build` für Node 22 neu gebaut (Plan B2).
- **Concurrency `website-server`:** unverändert; Anstoß während Deploy wartet harmlos (Plan Zusammenspiel).

### 5. Rückweg

Revert von `6c1937c` + Push: Block weg → `command -v node` wieder `/usr/bin` → `node-pfad` auf Node 20,
`npm ci`/Build/Neustart. Home-Kopie `…/node/v22.24.0` bleibt liegen, stört nicht. **Ausreichend.**

### 6. Abnahme B3

Nach dem Deploy prüfen:

1. Deploy-Log: „Node … v22.24.0“, kein Abbruch vor `git pull`, `npm ci`/`build` ohne EBADENGINE.
2. Diagnose: `node -v` = v22.x (über `node-pfad`/Umgebung).
3. Website HTTP 200, `/admin`, `/api/events`.
4. Website-Log: keine Supabase-Node-Warnung.
5. Social-Takt danach ohne Fehler; optional Magazin/Newsletter-Jobs beobachten (Abnahme B, Woche).

Nichts Wesentliches fehlt in B3; Zeitfenster siehe Befund 3.

## Fazit

**B2 pushbereit: nein**

Vor dem Push Befund 1 einarbeiten (bei fehlgeschlagenem/falschem `node -v` `$NODE_ZIEL` löschen und `exit 1`).
Danach ist B2 pushbereit; Befunde 2–3 sind nur Doku/Prozess.
