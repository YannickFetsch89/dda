# Cursor-Nachprüfung: Plan Etappe A4 Stufe 2 nach AH1–AH6 (01.01.2027)

Grundlage: Bericht `docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-stufe2-plan-2027-01-01.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 12 (E31, E32, E35 und Abnahme überarbeitet) und Historie „01.01.2027 – Cursor-Nachprüfung Plan Stufe 2“. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `3450bb5`. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`. Code und Plan unverändert. Nicht committet.

Es lief kein neuer Explain. Die Zählungen vom selben Tag bleiben maßgeblich: Z_K = 2.921, Z_bis = 98, Z_ab = 5.105, stärkster Tag im K-Fenster 102 Events. Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offenen Befund hoch oder mittel.

## Prüffragen

### 1. AH1–AH6

AH1 steht in der Abnahme: Zeilengrenzen nur für den zweiten Lauf der festen Abfragen, mit dem Satz, dass der generische Plan keine Ist-Zeilen hat. AH2 setzt die K-Grenze einheitlich auf Z_K + 10 % und nennt den geordneten Scan mit Nachlesen des letzten Tags und den Bitmap-Scan. AH3 bindet den Bau allein an Zugriffs- und Zeilenregeln; Zeiten stehen nur zur Info, über 300 ms nur als Befund. AH4 hält die Annäherung an die PostgREST-Parameter in E35 fest. AH5 schreibt in E31 „21 Seiten“ und nimmt Rückfall und zweiten Versuch von der Zählung aus. AH6 setzt in E35 (d) `$1::date` für L′ und K′.

### 2. Abnahme

Für alle Pläne, fest und generisch, gilt das Verbot, vergangene Zeilen außerhalb von Z_bis zu lesen. Je Teil stehen die Zugriffsregeln: L und L′ über `events_datum_bis_idx`; K über `idx_events_datum`, geordnet oder als Bitmap, mit beiden Grenzen im `Index Cond` oder `Recheck Cond`; K′ mit unterer Grenze `datum >= heute` bzw. `$1`. Am Text von `EXPLAIN` und `EXPLAIN (GENERIC_PLAN)` sind Indexname, `Index Cond` und die verbotenen Knoten (`Seq Scan`, `idx_events_datum` ohne untere Grenze, `events_pkey` mit Filter) ablesbar.

Die Zeilengrenzen gelten nur für den zweiten festen Lauf: L und L′ höchstens Z_bis + 10 %, K höchstens Z_K + 10 %, K′ höchstens Z_ab + 10 %. „Gelesene Zeilen“ bleibt die Summe aus ausgegebenen Zeilen, „Rows Removed by Filter“ und „Rows Removed by Index Recheck“. Z_K + 10 % liegt heute bei etwa 3.213. Der geordnete Scan der ersten K-Seite mit Nachlesen eines Tages von 102 Events und der Bitmap-Scan mit 2.921 Zeilen liegen darunter. Ein Scan ohne untere Grenze, der die Vergangenheit mitliest, bleibt über das Zugriffsverbot ausgeschlossen; für K läge er zusätzlich über Z_K + 10 %, weil vor dem Fenster schon 8.391 Zeilen mit `datum < heute` stehen.

Der Bau hängt allein an diesen Zugriffs- und Zeilenregeln. Die Zeiten des zweiten Laufs stehen nur zur Info. Über 300 ms kommt ein Befund in die Historie, der Bau bleibt davon unberührt. Die Zeitprüfung für den Betrieb ist die Messung von außen nach dem Deploy.

### 3. Neue Widersprüche und Lücken

E31 sagt „höchstens 21 Seiten“ und nimmt Rückfall und zweiten Versuch aus. Schritt 2 verlangt im Test noch die „Obergrenze 21 Anfragen“ (AI1). E32 sagt „50 Seiten“; dort fehlt nur der Zusatz, dass ein erneuter Abruf derselben Seite nicht mitzählt. `kommendeJeOrt` hat heute keinen zweiten Versuch. Die Abnahme selbst widerspricht E31, E32 und E35 nicht. Das Prüfskript ist noch nicht geschrieben; Schritt 1 lässt es danach von Cursor prüfen.

## Stand der Befunde

### AH1 · erledigt · Abnahme

Die Zeilengrenzen gelten nur für den zweiten Lauf der festen Abfragen. Der Text sagt, dass der generische Plan keine Ist-Zeilen hat. Für alle Pläne bleiben die Zugriffsregeln und das Verbot, die Vergangenheit zu lesen.

### AH2 · erledigt · Abnahme K

Für `offset 0` und `offset 2000` gilt gelesene Zeilen ≤ Z_K + 10 %. Der Text nennt den geordneten Scan, der den letzten Tag der Seite nachliest, und den Bitmap-Scan, der die Treffer von K liest und danach sortiert. Beide Wege bleiben unter der heutigen Grenze.

### AH3 · erledigt · Abnahme

Der Bau hängt allein an den Zugriffs- und Zeilenregeln. Zeiten stehen nur zur Info. Über 300 ms wird als Befund in die Historie geschrieben, ohne den Bau aufzuhalten.

### AH4 · erledigt · E35

E35 hält fest: PostgREST bereitet jeden Filterwert als eigenen Parameter vor; das Skript nimmt wie in Stufe 1 ein `$n` je Datumswert, `abgelehnt = false` und `ort_id is not null` als Text, `limit` und `offset` als Parameter.

### AH5 · erledigt · E31

E31 setzt höchstens 21 Seiten je Aufruf. Spalten-Rückfall und zweiter Versuch holen dieselbe Seite erneut und zählen nicht als weitere Seite. Die abweichende Testzeile steht unter AI1.

### AH6 · erledigt · E35 (d)

L′ und K′ stehen generisch mit `$1::date`, `limit $2` und `offset $3`.

## Neue Befunde

### AI1 – niedrig

**Fundstelle:** Plan Abschnitt 12, Schritt 2: „Obergrenze 21 Anfragen“. E31: „höchstens 21 Seiten“, Rückfall und zweiter Versuch zählen nicht.

**Begründung:** E31 zählt Seiten. Ein Test, der jede Antwort der Datenbank als Anfrage zählt, würde Rückfall und zweiten Versuch mitzählen und könnte eine richtige Umsetzung verfehlen. Der heutige Pool braucht 4 Seiten; die Grenze greift dort nicht.

**Vorschlag:** In Schritt 2 „Obergrenze 21 Seiten“ schreiben, mit dem Zusatz aus E31, dass Rückfall und zweiter Versuch nicht als weitere Seite zählen.

## Urteil

AH1–AH6 sind im überarbeiteten Abschnitt 12 angekommen. Die Abnahme ist eindeutig: Zugriffsregeln für alle Pläne, Zeilengrenzen nur im zweiten festen Lauf, Bau allein an diesen Regeln, Zeit nur zur Info. AI1 ist eine abweichende Testzeile, kein offener Befund mittel.

Plan baubar: ja
