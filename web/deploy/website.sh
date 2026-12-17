#!/bin/bash
# Website (Next.js) auf 127.0.0.1:3847 – mit Selbstheilung.
#
# Next.js läuft in einer Schleife (Wächter-Schleife): Stürzt der Prozess ab (z.B. Speicher voll), startet
# die Schleife ihn nach 3 Sekunden neu – unabhängig vom Cron. (Ausfälle 2026-11: Prozess war per
# „heap out of memory“ abgestürzt, der Cron-Wächter hat ihn nicht neu gestartet → stundenlang 502.)
#
# Aufrufe:
#   website.sh            Wächter (z.B. per Cron alle 5 Min): startet, falls nichts läuft; hängt die
#                         Website (antwortet nicht), wird der Next-Prozess beendet und von der Schleife neu gestartet
#   website.sh neustart   nach Deploy: Schleife und Next-Prozess beenden, neu starten
#   website.sh stopp      alles beenden
#   website.sh _schleife  intern: die Wächter-Schleife selbst (startet starten() im Hintergrund)
PORT=3847
# Feste Pfade (nie $HOME). Die WEBSITE_*-Variablen gibt es nur für den lokalen Trockenlauf (Plan Deploy ohne
# Fehlerlücke, V1 Schritt 5); Cron und Deploy setzen sie nicht.
BIN=${WEBSITE_BIN:-/home/dies_das_duesseldorfadmin/bin}
DIR=${WEBSITE_DIR:-/home/dies_das_duesseldorfadmin/dda/web}
LOGDIR=${WEBSITE_LOGDIR:-/home/dies_das_duesseldorfadmin/dda/logs}
LOG=$LOGDIR/website.log
PIDDATEI=$LOGDIR/website.pid          # PID des Next-Prozesses
SCHLEIFE_PID=$LOGDIR/website-schleife.pid
# Social-Takt läuft gerade (legt die Route /api/intern/social-takt an und löscht sie am Ende, lib/social/takt-marke.ts)
TAKT_MARKE=$LOGDIR/social-takt.lauf
# Speichergrenze für Node: lieber früh und sauber neu starten als den Server auszulasten
SPEICHER_MB=1536
LOG_MAX_BYTES=$((20 * 1024 * 1024))

export NODE_OPTIONS="--require /home/dies_das_duesseldorfadmin/bin/jail-shim.cjs --max-old-space-size=$SPEICHER_MB"
export NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production

# Cron hat einen sehr kargen PATH. Der Deploy legt in ~/bin/node-pfad das Verzeichnis ab, in dem
# „node“ liegt (wie in der SSH-Sitzung) – damit findet auch der Cron-Aufruf node und npm.
NODE_PFAD_DATEI=$BIN/node-pfad
if [ -s "$NODE_PFAD_DATEI" ]; then
  PATH="$(cat "$NODE_PFAD_DATEI"):$PATH"
fi
export PATH="$PATH:/usr/local/bin:/usr/bin:/bin"

mkdir -p "$LOGDIR"

# Herzschlag: jeder Aufruf hinterlässt Zeit, Modus, Benutzer und ob node gefunden wird – so ist
# sichtbar, ob (und als wer) der Cron das Skript wirklich ausführt. Letzte 30 Einträge.
# Fallback nach /tmp, falls das Log-Verzeichnis für den Cron-Benutzer nicht beschreibbar ist.
HERZ=$LOGDIR/waechter.txt
herzschlag() {
  local zeile
  zeile="$(date "+%F %T") modus=${1:-waechter} benutzer=$(whoami 2>/dev/null || echo "${USER:-?}") node=$(command -v node || echo FEHLT) curl=$(command -v curl || echo FEHLT) ergebnis=$2"
  if { echo "$zeile" >> "$HERZ"; } 2>/dev/null; then
    tail -n 30 "$HERZ" > "$HERZ.tmp" 2>/dev/null && mv -f "$HERZ.tmp" "$HERZ"
  else
    echo "$zeile PATH=$PATH" >> /tmp/dda-waechter.txt 2>/dev/null
  fi
}

# Bauen neben der laufenden Website (Plan docs/plan-deploy-ohne-luecke-2026-12-12.md, E2): Der Deploy baut abwechselnd
# nach .next-a und .next-b und schreibt den aktiven Ordner nach ~/bin/next-ordner. Während eines Builds steht in
# ~/bin/next-baut „<ordner> <sekunden seit 1970>“ – Next schreibt BUILD_ID schon mitten im Build, ein halb gebauter
# Ordner sähe also fertig aus. next-ordner schreibt nur der Deploy, nie dieses Skript.
NEXT_ORDNER_DATEI=$BIN/next-ordner
NEXT_BAUT_DATEI=$BIN/next-baut
NEXT_BAUT_MAX_SEK=$((45 * 60))   # älter → Markierung liegengeblieben (z. B. abgerissene SSH-Sitzung)

ordner_erlaubt() {
  case "$1" in
    .next | .next-a | .next-b) return 0 ;;
    *) return 1 ;;
  esac
}

# Wählt den Ordner für den nächsten Start und legt ihn in WAHL ab; Rückgabe 1, wenn kein Ordner gebaut ist.
# Reihenfolge: Ordner aus next-ordner (mit BUILD_ID, auch wenn er in next-baut steht) → der andere A/B-Ordner →
# .next; beim Ausweichen nur Ordner mit BUILD_ID und nie der gerade gebaute aus next-baut.
ordner_waehlen() {
  local gewuenscht zeile baut_ordner="" baut_zeit="" jetzt kandidaten kandidat
  gewuenscht=$(cat "$NEXT_ORDNER_DATEI" 2>/dev/null)
  gewuenscht=${gewuenscht//[[:space:]]/}
  ordner_erlaubt "$gewuenscht" || gewuenscht=.next

  if [ -f "$NEXT_BAUT_DATEI" ]; then
    zeile=$(cat "$NEXT_BAUT_DATEI" 2>/dev/null)
    read -r baut_ordner baut_zeit _ <<< "$zeile"
    printf -v jetzt '%(%s)T' -1
    if ! ordner_erlaubt "$baut_ordner" || ! [[ "$baut_zeit" =~ ^[0-9]+$ ]]; then
      echo "$(date "+%F %T") Bau-Markierung unlesbar – ignoriert" >> "$LOG"
      baut_ordner=""
    elif (( jetzt - baut_zeit > NEXT_BAUT_MAX_SEK )); then
      echo "$(date "+%F %T") Bau-Markierung veraltet ($baut_ordner) – ignoriert" >> "$LOG"
      baut_ordner=""
    fi
  fi

  if [ -f "$DIR/$gewuenscht/BUILD_ID" ]; then
    WAHL=$gewuenscht
    return 0
  fi
  echo "$(date "+%F %T") Warnung: $gewuenscht hat keine BUILD_ID – weiche aus" >> "$LOG"
  case "$gewuenscht" in
    .next-a) kandidaten=".next-b .next" ;;
    .next-b) kandidaten=".next-a .next" ;;
    *) kandidaten=".next-a .next-b" ;;
  esac
  for kandidat in $kandidaten; do
    [ "$kandidat" = "$baut_ordner" ] && continue
    if [ -f "$DIR/$kandidat/BUILD_ID" ]; then
      echo "$(date "+%F %T") Ausweichen auf $kandidat" >> "$LOG"
      WAHL=$kandidat
      return 0
    fi
  done
  return 1
}

# Antwortet die Website? Zweiter Versuch nach 5 s, damit eine kurz ausgelastete Website nicht neu startet
laeuft() {
  curl -s -o /dev/null -m 15 "http://127.0.0.1:$PORT/robots.txt" && return 0
  sleep 5
  curl -s -o /dev/null -m 15 "http://127.0.0.1:$PORT/robots.txt"
}
# nohup gibt es im Jail evtl. nicht – dann reicht disown (wie bisher)
NOHUP=$(command -v nohup || true)
lebt() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }

# Kopieren und KÜRZEN statt umbenennen: Next hält die Datei offen (>> = Anhängen). Nach einem mv würde
# Next unbegrenzt in website.log.1 weiterschreiben; nach dem Kürzen schreibt es in die geleerte Datei.
# Scheitert die Kopie (z.B. Quota voll), wird die halbe Kopie entfernt und trotzdem gekürzt –
# lieber den alten Verlauf verlieren als eine volle Platte.
log_rotieren() {
  if [ -f "$LOG" ] && [ "$(stat -c %s "$LOG" 2>/dev/null || echo 0)" -gt "$LOG_MAX_BYTES" ]; then
    if cp -f "$LOG" "$LOG.1" 2>/dev/null; then
      : > "$LOG"
    else
      rm -f "$LOG.1"
      : > "$LOG"
      echo "$(date "+%F %T") Log gekürzt ohne Kopie (Kopieren fehlgeschlagen – Platz voll?)" >> "$LOG"
    fi
  fi
}

# Vor dem Neustart nach einem Deploy: laufenden Social-Takt zu Ende kommen lassen (Fehlersuche 10.12.2026: ein
# Neustart mitten im Posten ließ Instagram online und Facebook offen). Höchstens 120 s; eine Markierung, die älter als
# 180 s ist, gilt als liegengeblieben (Takt-Budget 45 s, maxDuration 60 s).
takt_abwarten() {
  local i alter zeit
  for ((i = 1; i <= 60; i++)); do
    # Datei weg (auch zwischen Prüfung und stat gelöscht) → Takt fertig
    zeit=$(stat -c %Y "$TAKT_MARKE" 2>/dev/null) || return 0
    alter=$(( $(date +%s) - zeit ))
    if [ "$alter" -gt 180 ]; then
      echo "$(date "+%F %T") Social-Takt-Markierung liegengeblieben (${alter} s) – entfernt" >> "$LOG"
      rm -f "$TAKT_MARKE"
      return 0
    fi
    [ "$i" = 1 ] && echo "Social-Takt läuft – Neustart wartet (höchstens 120 s)"
    sleep 2
  done
  echo "$(date "+%F %T") Social-Takt nach 120 s noch nicht fertig – Neustart trotzdem" >> "$LOG"
}

stoppen() {
  lebt "$SCHLEIFE_PID" && kill "$(cat "$SCHLEIFE_PID")" 2>/dev/null
  lebt "$PIDDATEI" && kill "$(cat "$PIDDATEI")" 2>/dev/null
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    lebt "$PIDDATEI" || break
    sleep 1
  done
  lebt "$PIDDATEI" && kill -9 "$(cat "$PIDDATEI")" 2>/dev/null
  rm -f "$SCHLEIFE_PID"
}

# Die Wächter-Schleife selbst (Aufruf: website.sh _schleife – nur intern über starten()).
# Startet Next, wartet auf sein Ende, startet nach 3 s neu. Daneben prüft ein Hintergrundjob alle
# 5 Minuten die Loggröße – so gilt die Grenze auch ohne funktionierenden Cron. SIGTERM (stoppen)
# beendet den Hintergrundjob mit, damit kein Waisenprozess übrig bleibt.
schleife() {
  cd "$DIR" || exit 1
  ( while true; do sleep "${ROTATION_SEK:-300}"; log_rotieren; done ) &
  local rotpid=$!
  trap 'kill "$rotpid" 2>/dev/null; exit 0' TERM INT
  while true; do
    if ! ordner_waehlen; then
      # Kein gebauter Ordner: nicht alle 3 s ins Leere starten – reparieren muss ein Deploy
      echo "$(date "+%F %T") Kein gebauter Ordner gefunden – warte 60 s" >> "$LOG"
      sleep 60 &
      wait $!
      continue
    fi
    export DDA_NEXT_ORDNER="$WAHL"
    echo "$(date "+%F %T") Website wird gestartet (Ordner $WAHL)" >> "$LOG"
    ./node_modules/.bin/next start -H 127.0.0.1 -p "$PORT" >> "$LOG" 2>&1 < /dev/null &
    echo $! > "$PIDDATEI"
    wait $!
    local code=$?
    echo "$(date "+%F %T") Website beendet (Code $code) – Neustart in 3 s" >> "$LOG"
    sleep 3
  done
}

starten() {
  cd "$DIR" || exit 1
  log_rotieren
  # Schleife im Hintergrund (eigener Prozess dieses Skripts), von der Sitzung gelöst
  $NOHUP bash "$0" _schleife > /dev/null 2>&1 < /dev/null &
  echo $! > "$SCHLEIFE_PID"
  disown
}

# Nur Funktionen laden (lokaler Trockenlauf mit „source“), nichts ausführen
[ "${WEBSITE_NUR_LADEN:-}" = 1 ] && return 0 2>/dev/null

case "$1" in
  _schleife)
    schleife
    ;;
  neustart)
    takt_abwarten
    stoppen
    starten
    herzschlag neustart "gestartet"
    ;;
  stopp)
    stoppen
    herzschlag stopp "beendet"
    ;;
  *)
    # Wächter-Aufruf
    if ! command -v curl >/dev/null 2>&1; then
      # Ohne curl lässt sich nicht prüfen, ob die Website antwortet – dann nur sicherstellen, dass die
      # Schleife läuft (nie eine laufende Website „auf Verdacht“ neu starten)
      if lebt "$SCHLEIFE_PID"; then
        herzschlag waechter "curl-fehlt-schleife-lebt"
      else
        echo "$(date "+%F %T") Wächter: keine Schleife aktiv (curl fehlt) – starte" >> "$LOG"
        stoppen
        starten
        herzschlag waechter "curl-fehlt-gestartet"
      fi
      exit 0
    fi
    if laeuft; then
      log_rotieren
      herzschlag waechter "ok"
      exit 0
    fi
    if lebt "$SCHLEIFE_PID"; then
      # Schleife lebt, Website antwortet aber nicht: hängt → Next beenden, Schleife startet neu
      echo "$(date "+%F %T") Wächter: Website antwortet nicht – Next-Prozess wird neu gestartet" >> "$LOG"
      lebt "$PIDDATEI" && kill -9 "$(cat "$PIDDATEI")" 2>/dev/null
      herzschlag waechter "haengt-neustart"
    else
      echo "$(date "+%F %T") Wächter: keine Schleife aktiv – starte" >> "$LOG"
      stoppen
      starten
      herzschlag waechter "gestartet"
    fi
    ;;
esac
