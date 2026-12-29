#!/bin/bash
# Trockenlauf des Website-Blocks aus .github/workflows/deploy.yml (Plan docs/plan-deploy-ohne-luecke-2026-12-12.md,
# V1 Schritt 7). Schneidet den Block „Bauen neben der laufenden Website“ aus dem Workflow, biegt die Server-Pfade auf
# einen Testordner um und spielt mit Attrappen für npm, curl, node, sleep und website.sh alle Wege durch. Läuft mit dash
# (POSIX-sh wie auf dem Server, unter set -e). Nichts davon berührt den Server oder die echte Website.
#
# Aufruf aus dem Projektordner (Git Bash):  bash web/deploy/deploy-trockenlauf.sh
set -u
WURZEL=$(cd "$(dirname "$0")/../.." && pwd)
SH=$(command -v dash || command -v sh)
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/stubs" "$T/home/bin" "$T/home/dda/logs" "$T/home/dda/venv/bin" "$T/web"

# Block ausschneiden (Workflow-Skript über js-yaml aus web/node_modules)
node -e '
const fs = require("fs");
const yaml = require(process.argv[1] + "/web/node_modules/js-yaml");
const s = yaml.load(fs.readFileSync(process.argv[1] + "/.github/workflows/deploy.yml", "utf8")).jobs.deploy.steps[0].with.script;
const a = s.indexOf("# --- Bauen neben der laufenden Website"), e = s.indexOf("# Kartendaten");
if (a < 0 || e < a) { console.error("Block nicht gefunden"); process.exit(1); }
const block = s.slice(a, e).split("/home/dies_das_duesseldorfadmin").join(process.argv[2] + "/home");
fs.writeFileSync(process.argv[2] + "/block.sh", "set -e\ncd \"$TESTWEB\"\n" + block + "echo DEPLOY-ENDE-OK\n");
' "$WURZEL" "$T" || exit 1

# Attrappen
cat > "$T/stubs/npm" <<'EOF'
#!/bin/sh
case "$1" in
  ci) mkdir -p node_modules/.bin; printf '#!/bin/sh\n' > node_modules/.bin/next; chmod +x node_modules/.bin/next ;;
  run)
    [ -n "${LOG_ANHANG:-}" ] && printf "$LOG_ANHANG" >> "$TESTLOG"
    [ -n "${LOG_KUERZEN:-}" ] && : > "$TESTLOG"
    [ -f "$BIN_T/next-baut" ] && echo "[next-baut während Build: $(cut -d' ' -f1 "$BIN_T/next-baut")]"
    # Abbruch ohne EXIT-Trap (z. B. command_timeout/SSH weg): die Shell des Deploys hart beenden
    if [ "$BUILD_SOLL" = abbruch ]; then mkdir -p "$DDA_NEXT_ORDNER"; echo halb > "$DDA_NEXT_ORDNER/BUILD_ID"; kill -9 "$PPID"; sleep 1; exit 1; fi
    if [ "$BUILD_SOLL" = fehler ]; then mkdir -p "$DDA_NEXT_ORDNER"; echo halb > "$DDA_NEXT_ORDNER/BUILD_ID"; exit 1; fi
    rm -rf "$DDA_NEXT_ORDNER"; mkdir -p "$DDA_NEXT_ORDNER"; echo neu > "$DDA_NEXT_ORDNER/BUILD_ID" ;;
esac
EOF
cat > "$T/stubs/curl" <<'EOF'
#!/bin/sh
case " $CURL_KAPUTT " in *" $(cat "$BIN_T/next-ordner") "*) exit 22 ;; esac
exit 0
EOF
printf '#!/bin/sh\nexit 0\n' > "$T/stubs/sleep"
printf '#!/bin/sh\necho v22.24.0\n' > "$T/stubs/node"
printf '#!/bin/sh\nexec python "$@"\n' > "$T/home/dda/venv/bin/python"
cat > "$T/home/bin/website.sh" <<EOF
#!/bin/sh
[ -f "$T/home/bin/next-baut" ] && echo "[FEHLER: next-baut beim Neustart vorhanden]"
echo "[neustart mit \$(cat "$T/home/bin/next-ordner")]"
EOF
chmod +x "$T/stubs/"* "$T/home/bin/website.sh" "$T/home/dda/venv/bin/python"
mkdir -p "$T/web/.next"; echo alt > "$T/web/.next/BUILD_ID"; echo '{"lock":1}' > "$T/web/package-lock.json"
printf 'a\nb\n' > "$T/home/dda/logs/website.log"

FEHLER=0
# lauf <Name> <erwarteter Exit> <erwartetes next-ordner> <Text, der in der Ausgabe stehen muss> [BUILD_SOLL] [CURL_KAPUTT] [LOG_ANHANG] [LOG_KUERZEN]
lauf() {
  local aus code ist
  aus=$(PATH="$T/stubs:$PATH" TESTWEB="$T/web" BIN_T="$T/home/bin" TESTLOG="$T/home/dda/logs/website.log" \
        BUILD_SOLL="${5:-ok}" CURL_KAPUTT="${6:-}" LOG_ANHANG="${7:-}" LOG_KUERZEN="${8:-}" "$SH" "$T/block.sh" 2>&1)
  code=$?
  ist=$(cat "$T/home/bin/next-ordner" 2>/dev/null || echo fehlt)
  if [ "$code" = "$2" ] && [ "$ist" = "$3" ] && [[ "$aus" == *"$4"* ]] && [ ! -f "$T/home/bin/next-baut" ] \
     && [[ "$aus" != *"FEHLER: next-baut"* ]]; then
    echo "ok     $1"
  else
    echo "FEHLER $1 (Exit $code, next-ordner $ist)"; echo "$aus" | sed 's/^/       /'; FEHLER=1
  fi
}
lauf "A erster Deploy: baut .next-a, npm ci (keine Stand-Datei)" 0 .next-a "npm ci ausgeführt (keine Stand-Datei)"
lauf "B zweiter Deploy: baut .next-b, npm ci übersprungen" 0 .next-b "npm ci übersprungen"
[ -d "$T/web/.next" ] && { echo "FEHLER B: .next nicht gelöscht (E8)"; FEHLER=1; } || echo "ok     B .next gelöscht (E8)"
lauf "C Build scheitert: nichts umgeschaltet" 1 .next-b "Build fehlgeschlagen" fehler
lauf "D neue Version kaputt: Rückfall ok" 1 .next-b "Rückfall auf .next-b ok" ok ".next-a"
lauf "E beide kaputt: next-ordner bleibt beim vorigen" 1 .next-b "Auch der Rückfall auf .next-b antwortet nicht" ok ".next-a .next-b"
lauf "F zwei Fehlerzeilen werden gezählt" 0 .next-a "während npm ci/Build: 2" ok "" "x Error: manifest\nok\n ⨯ ENOENT\n"
lauf "G gekürztes Log wird erkannt" 0 .next-b "gekürzt (log_rotieren)" ok "" "" 1
echo '{"lock":2}' > "$T/web/package-lock.json"
lauf "H Paketwechsel: npm ci ausgeführt" 0 .next-a "npm ci ausgeführt (package-lock.json oder Node geändert)"
echo '{"lock":3}' > "$T/web/package-lock.json"
lauf "I Paketwechsel, neue Version kaputt: Rückfall unsicher" 1 .next-a "Rückfall nach Paketwechsel – unsicher" ok ".next-b"

# J: Deploy wird mitten im Build hart abgebrochen (kein EXIT-Trap) → next-baut bleibt stehen, next-ordner unverändert.
#    Die Ordnerwahl von website.sh muss den halb gebauten Zielordner dann meiden (echte website.sh, nur Funktionen).
VOR=$(cat "$T/home/bin/next-ordner")
{ ( PATH="$T/stubs:$PATH" TESTWEB="$T/web" BIN_T="$T/home/bin" TESTLOG="$T/home/dda/logs/website.log" BUILD_SOLL=abbruch \
  "$SH" "$T/block.sh" ) > /dev/null 2>&1; } 2>/dev/null
BAUT=$(cut -d' ' -f1 "$T/home/bin/next-baut" 2>/dev/null)
if [ "$(cat "$T/home/bin/next-ordner")" = "$VOR" ] && [ -n "$BAUT" ] && [ "$BAUT" != "$VOR" ] && [ -f "$T/web/$BAUT/BUILD_ID" ]; then
  echo "ok     J harter Abbruch im Build: next-ordner bleibt $VOR, next-baut nennt $BAUT (mit halber BUILD_ID)"
else
  echo "FEHLER J harter Abbruch (next-ordner $(cat "$T/home/bin/next-ordner"), next-baut ${BAUT:-fehlt})"; FEHLER=1
fi
# Primärordner ohne BUILD_ID → website.sh muss ausweichen, aber nicht in den halb gebauten $BAUT
mv "$T/web/$VOR/BUILD_ID" "$T/web/$VOR/BUILD_ID.weg"
WAHL=$(WEBSITE_BIN="$T/home/bin" WEBSITE_DIR="$T/web" WEBSITE_LOGDIR="$T/home/dda/logs" WEBSITE_NUR_LADEN=1 \
  bash -c 'source "$1"; ordner_waehlen && echo "$WAHL" || echo KEINER' _ "$WURZEL/web/deploy/website.sh" 2>/dev/null | tail -1)
mv "$T/web/$VOR/BUILD_ID.weg" "$T/web/$VOR/BUILD_ID"
if [ "$WAHL" != "$BAUT" ]; then echo "ok     J website.sh meidet den halb gebauten $BAUT (wählt $WAHL)"; else echo "FEHLER J website.sh wählt den halb gebauten $BAUT"; FEHLER=1; fi
# K: nächster Deploy nach dem Abbruch überschreibt die stehengebliebene Markierung und läuft normal durch
lauf "K Deploy nach hartem Abbruch läuft normal" 0 "$BAUT" "Website antwortet"
# L: von Hand bearbeitetes next-ordner mit Leerzeichen/Zeilenumbruch wird wie in website.sh gelesen
printf ' %s \n\n' "$BAUT" > "$T/home/bin/next-ordner"
lauf "L next-ordner mit Leerzeichen: baut nicht in den laufenden Ordner" 0 "$VOR" "Aktiver Build-Ordner: $BAUT"

# M: E20 (Etappe A2) – nach erfolgreichem Deploy ist route-cache des jetzt inaktiven Ordners weg, Build-Dateien und
#    cache/ bleiben; im Rückfall wird nichts gelöscht.
seiten() { mkdir -p "$T/web/$1/server/route-cache/APP_PAGE/h/\$/event" "$T/web/$1/server/app" "$T/web/$1/cache"
  echo s > "$T/web/$1/server/route-cache/APP_PAGE/h/\$/event/x.html"; echo b > "$T/web/$1/server/app/index.html"
  echo '{}' > "$T/web/$1/cache/ddd-verworfene-tags.json"; [ -f "$T/web/$1/BUILD_ID" ] || echo alt > "$T/web/$1/BUILD_ID"; }
VOR=$(cat "$T/home/bin/next-ordner"); seiten "$VOR"
lauf "M Deploy: gespeicherte Seiten im inaktiven Ordner gelöscht" 0 "$([ "$VOR" = .next-a ] && echo .next-b || echo .next-a)" "Gespeicherte Seiten im inaktiven Ordner $VOR gelöscht"
if [ ! -e "$T/web/$VOR/server/route-cache" ] && [ -f "$T/web/$VOR/BUILD_ID" ] && [ -f "$T/web/$VOR/server/app/index.html" ] \
   && [ -f "$T/web/$VOR/cache/ddd-verworfene-tags.json" ]; then echo "ok     M BUILD_ID, server/app und cache/ in $VOR bleiben"
else echo "FEHLER M Rückfall-Ordner $VOR beschädigt"; FEHLER=1; fi
VOR=$(cat "$T/home/bin/next-ordner"); NEU=$([ "$VOR" = .next-a ] && echo .next-b || echo .next-a); seiten "$VOR"
lauf "N Rückfall: nichts gelöscht" 1 "$VOR" "Rückfall auf $VOR ok" ok "$NEU"
if [ -f "$T/web/$VOR/server/route-cache/APP_PAGE/h/\$/event/x.html" ]; then echo "ok     N gespeicherte Seiten in $VOR bleiben"
else echo "FEHLER N im Rückfall gelöscht"; FEHLER=1; fi

echo; [ "$FEHLER" = 0 ] && echo "Alle Fälle wie im Plan." || echo "Mindestens ein Fall weicht ab."
exit "$FEHLER"
