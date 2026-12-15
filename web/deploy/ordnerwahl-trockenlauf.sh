#!/bin/bash
# Trockenlauf der Ordnerwahl in website.sh (Plan docs/plan-deploy-ohne-luecke-2026-12-12.md, E2, V1 Schritt 5).
# Lädt nur die Funktionen (WEBSITE_NUR_LADEN=1), biegt die Pfade auf einen Testordner um und prüft alle Fälle.
# Aufruf aus dem Projektordner (Git Bash):  bash web/deploy/ordnerwahl-trockenlauf.sh
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/web" "$T/logs"
export WEBSITE_BIN="$T/bin" WEBSITE_DIR="$T/web" WEBSITE_LOGDIR="$T/logs" WEBSITE_NUR_LADEN=1
# shellcheck source=website.sh
source "$(dirname "$0")/website.sh"
FEHLER=0
fall() {  # Name, erwartete Wahl oder KEINER
  local erg
  if ordner_waehlen; then erg=$WAHL; else erg=KEINER; fi
  if [ "$erg" = "$2" ]; then echo "ok     $1 → $erg"; else echo "FEHLER $1 → $erg (erwartet $2)"; FEHLER=1; fi
}
gebaut() { mkdir -p "$T/web/$1"; echo id > "$T/web/$1/BUILD_ID"; }
leer() { rm -rf "$T/web/$1"; }
jetzt=$(date +%s)
# 1 Datei fehlt, nur .next gebaut → .next
gebaut .next; fall "next-ordner fehlt" .next
echo "Unsinn" > "$T/bin/next-ordner"; fall "next-ordner Unsinn" .next
echo "" > "$T/bin/next-ordner"; fall "next-ordner leer" .next
gebaut .next-a; echo ".next-a" > "$T/bin/next-ordner"; fall "gültig .next-a" .next-a
# Primärordner ohne BUILD_ID → anderer A/B
gebaut .next-b; rm "$T/web/.next-a/BUILD_ID"; fall "a ohne BUILD_ID → b" .next-b
# b steht in next-baut (frisch) → .next
echo ".next-b $jetzt" > "$T/bin/next-baut"; fall "b wird gebaut → .next" .next
# next-baut 46 min alt → b wieder erlaubt
echo ".next-b $((jetzt - 46*60))" > "$T/bin/next-baut"; fall "next-baut veraltet → b" .next-b
# unlesbar → b erlaubt
echo "" > "$T/bin/next-baut"; fall "next-baut leer → b" .next-b
echo ".next-b abc" > "$T/bin/next-baut"; fall "next-baut ohne Zahl → b" .next-b
# next-baut nennt den Primärordner → startet trotzdem
gebaut .next-a; echo ".next-a $jetzt" > "$T/bin/next-baut"; fall "Primär in next-baut → a" .next-a
rm -f "$T/bin/next-baut"
# .next in next-ordner ohne BUILD_ID → erst a
echo ".next" > "$T/bin/next-ordner"; leer .next; fall ".next fehlt → a" .next-a
leer .next-a; fall ".next und a fehlen → b" .next-b
# nirgends BUILD_ID → keiner
leer .next-b; fall "nichts gebaut" KEINER
[ "$(cat "$T/bin/next-ordner")" = ".next" ] && echo "ok     next-ordner unverändert" || { echo "FEHLER next-ordner verändert"; FEHLER=1; }
echo "--- Log der Ordnerwahl:"; cat "$T/logs/website.log"
echo; [ "$FEHLER" = 0 ] && echo "Alle Fälle wie im Plan." || echo "Mindestens ein Fall weicht ab."
exit "$FEHLER"
