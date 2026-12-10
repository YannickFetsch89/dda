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
DIR=/home/dies_das_duesseldorfadmin/dda/web
LOGDIR=/home/dies_das_duesseldorfadmin/dda/logs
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
NODE_PFAD_DATEI=/home/dies_das_duesseldorfadmin/bin/node-pfad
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
    echo "$(date "+%F %T") Website wird gestartet" >> "$LOG"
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
