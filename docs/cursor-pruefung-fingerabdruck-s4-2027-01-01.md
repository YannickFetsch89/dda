# Cursor-Prüfung: Fingerabdruck S4 (01.01.2027)

Grundlage: Plan `docs/plan-google-fotos-fingerabdruck-2026-12-29.md` Abschnitt 3 (Regeln 1–4), S4,
S5b und Historie 01.01.2027 „S4 gebaut“ mit sechs Abweichungen. Branch `claude/fork-orte-guide-935048`,
Commit `49d8eba` gegenüber `2bcc9cb`. Worktree `fork-orte-guide-935048`. `CLAUDE.md`. Kein
Anwendungscode geändert. S4 selbst nicht geschrieben. Die SQL war zum Zeitpunkt von `49d8eba`
noch offen; laut Historie `bad600f` ist sie am 01.01. ausgeführt (4× „ok“). Das ändert den Code
nicht.

Tests: `python -m unittest discover -s tests` → **1661 ok**.
`cd web; npx vitest run` → **120 Dateien, 1623 ok**.
`tests/test_google_fotos_erneuern.py` 47 Fälle.

Maßstab: „pushfähig: ja“ nur ohne offene Befunde **hoch** oder **mittel**. Push = Deploy (Job,
Workflow, Website).

Die Probe habe ich am 01.01.2027 mit `49d8eba` erneut laufen lassen (nur Fotolisten, kein `/media`,
nichts geschrieben). Gegenüber der Historie: 905 statt 906 frische Namen, **1** neu fehlende Kennung
statt 0. Die übrigen Zahlen stimmen.

---

## Kurz zu den Prüffragen

### 1. Job: Regeln, Massen-Schutz, Notbremse, Alarme, Mail

**Regel 1.** Kennung in der heutigen Liste, Name ab 7 Tagen (`faellig`: ohne gültiges `name_datum`
sofort, sonst `(heute − datum).days >= 7`): `google_foto_namenswechsel`, Abdruck bleibt, kein
`/media`. Frischer Name bleibt. Markierung „Kennung wieder da“ fällt weg; der neue Name kommt, wenn
er sich geändert hat oder fällig ist. Test ohne Bildabruf, Bedingung auf den alten Namen, ein
Schreibschritt.

**Regel 2.** Fehlende Kennung: kein Eintragen über Bildvergleich. Beim ersten Fehlen nur Hinweis
unter den Fotos desselben Fotografen. Danach Regel 4. Test: ein `/media` für den gespeicherten Namen,
Name bleibt.

**Massen-Schutz.** `neu_fehlend >= 20` und `> 5 %` der Bilder mit Kennung. Gezählt werden nur Bilder
mit Abdruck und Kennung ohne geltende Markierung. 19 fehlende markieren normal. 20 von 20 lösen den
Schutz aus: keine Markierung, Suche über den Abdruck, Alarm, Exit 0. Genau 5 % (20 von 400) greift
nicht, 21 von 400 greift. Schon markierte Bilder heben die Schwelle nicht (Abweichung 3).

**Regel 4.** `laden` → `bild_laden_status`. Endgültig 400/403/404/410 → „lädt nicht mehr“.
Vorübergehend (503 im Test): kein Patch. Schon „lädt nicht mehr“ kostet kein `/media`.

**Notbremse.** `laden` bricht ab, sobald schon `grenze` Abrufe gezählt sind, also vor dem nächsten
`/media`. Der laufende Ort wird nicht geschrieben. Exit 1, Alarm „Notbremse“. Test mit Grenze 5:
fünf Orte geschrieben, der sechste nicht. Dieselbe Bedingung gilt für 3.000.

**Name zu alt.** Nur unmarkierte Bilder, nur im Schreiblauf, Stand nach dem Schreiben. Markierte
zählen nicht. Ausgefallene Fotoliste und Name vom 20.12. lösen den Alarm aus.

**Wochenmail.** Montags; ausgefallener Montag wird nachgeholt, sobald der Herzschlag die letzte Mail
kennt. Ohne Tabelle nur montags. Fehlendes SMTP: Warnung, Lauf geht weiter. `mail_senden` fängt
jeden Fehler.

### 2. Schreibweg

`Job` erbt `schreiben_ort` / `schreiben_versuchen`. Frisches Lesen. Bedingung je geänderter Rolle
auf den Namen, der gerade stehen muss; Schritt 2 prüft den Namen aus Schritt 1. Zwei Schritte bei
Titel/Essensbild ohne bisherige Kennung (`zwischeneintrag`, `name_datum` leer). `ende == ex` → kein
PATCH. `weg` entfernt eine veraltete Markierung nur, wenn sie im frischen Stand nicht mehr zum
Namen passt.

`tests/test_foto_schreibstellen.py`: Job in keiner Ausnahme, kein `.patch(` in
`google_fotos_erneuern.py`, Einträge über `google_foto_namenswechsel` / `google_foto_eintrag`,
`namen_erneuern_ort` fehlt in `pflege.py`. `PY_NAMEN_MUTATION` ist leer.

Parallele Admin-Wahl während eines Namenswechsels: Bedingung greift, Admin-Name bleibt (Test und
Nachstellen). Paralleles Speichern der Pflegeseite trifft dieselbe Lücke wie der Admin, sobald der
Job nur eine Markierung entfernt (S4-1).

### 3. Probe und Schalter

`Job.laden` wirft in der Probe `ProbeAbruf`, bevor `super().laden` Google fragt. `ort_bearbeiten`
schreibt nur mit `schreiben`. Mails und Herzschlag nur im Schreiblauf. Test: `media`, `patches`,
Mails und Herzschlag leer. `--schreiben` ohne `GOOGLE_FOTOS_ERNEUERN=1` bleibt Probe. Live-Probe:
0 `/media`, nichts geschrieben.

### 4. Workflow

Cron `30 4 * * *`. Job-`if`: Zeitplan nur mit Variable `1`, `workflow_dispatch` immer. Eingabe
`probe` / `schreiben`, Standard `probe`. SMTP-Secrets wie `scrape.yml`. `concurrency: google-fotos`,
`cancel-in-progress: false`. `timeout-minutes: 60`.

### 5. SQL

`database/job_herzschlag_2027-01-01.sql`: `BEGIN`/`COMMIT`, `CREATE TABLE IF NOT EXISTS`, RLS an,
`REVOKE` für `anon`/`authenticated`, `GRANT SELECT, INSERT, UPDATE` für `service_role`. Kontrolle:
4 Zeilen `ok`. Wiederholbar. Kein pg_cron (Abweichung 5). Der Job läuft ohne Tabelle weiter.

### 6. Website

`FEHLSCHLAG_PROFIL = { stale: 60, revalidate: 300, expire: 3600 }` in `web/lib/ort-foto-quelle.ts`,
genutzt in `bildQuelle`. Next 16.4.6: `expire` muss länger sein als `revalidate`; `stale` 60 liegt
über der Untergrenze 30. Gültig. `/ort-foto` antwortet bei „lädt nicht mehr“ weiter ohne Google.
Bis zur Markierung fragt ein totes Bild Google höchstens einmal je Stunde und Rolle (Plan F1:
höchstens etwa 24 Abrufe je Rolle und Tag). Nach der Markierung 404 ohne Abruf. Ein neuer Name
derselben Kennung erscheint spätestens nach einer Stunde. Lauf-Test prüft das Profil.

Admin: `fotoMarkierungen` nimmt `weitere:n` über `weitereNamen`. `fotoRolleText` für Liste und
Ortsseite. Liste und Cockpit laden `bilder_weitere` nur für die Namen und geben das Feld nicht
weiter. GET `[id]` setzt `weitere_namen` und löscht `bilder_weitere_roh`; `google_foto` geht durch
`fotoIntern`. `zweit` kommt nur als Name. Kein `abdruck` aus `bilder_weitere` an den Browser (N9).

### 7. Pflegeseite

`--namen-erneuern` und die genannten Hilfen sind aus `pflege.py` und der argparse-Liste weg. Im
Python-Code kein Aufruf mehr. `bild_abgelaufen` liest `foto_neu_waehlen.titel` (gleicher Name oder
Markierung ohne Namen). Test: ohne lokale Fotos, nach Erneuerung, nach Neuwahl, nur `weitere:0`,
eigenes Bild, inaktiv.

`docs/handoff/spielplatz-guide.md` beschreibt `--namen-erneuern` noch als laufenden Weg (S4-3).

### 8. Tests und Grenzfälle

Abgedeckt: 7 Tage, 12 Tage, Massen-Schutz 19/20 und genau 5 %, Notbremse an einer kleinen Grenze
mit derselben Abbruchbedingung, `weitere:0` als Index 0 der Zusatzbilder (Kennung an Stelle 0 der
Liste, Bedingung `bilder_weitere->0`), Regel 4 vorübergehend, Probe, Schalter, parallele Neu-Wahl
beim Namenswechsel. Es fehlt der Fall „nur veraltete Markierung entfernen, parallel neu gewählt“
(S4-1).

### 9. Abweichungen 1–6

1. Markierte Bilder ohne Kennung nur nach Regel 4 prüfen: spart die täglichen Vergleiche, die
   Übergangsfrist bleibt geprüft. Vertretbar.
2. Hinweis nur beim ersten Fehlen und nur beim selben Fotografen: Plan verlangt den Hinweis, nicht
   den täglichen Vollvergleich. Vertretbar.
3. Massen-Schutz nur neu fehlende Kennungen: sonst hielten die 39 Übergangsfristen die Schwelle
   dauerhaft hoch. Vertretbar.
4. Wochenmail montags, Nachholen über den Herzschlag: deckt ausgefallene Läufe. Vertretbar.
5. pg_cron-Anstoß nicht gebaut: im Plan optional. Der Alarm „Name zu alt“ bleibt. Vertretbar.
6. Sicherheitsnetz ohne Abdruck und ohne Kennung braucht das ladende alte Foto: anders entsteht
   kein Abdruck. Vertretbar.

---

## Befunde

### S4-1 · mittel · `schreiben_ort` Z. 381–384, `ort_bearbeiten` Z. 456–457 · PATCH ohne Namensbedingung beim Entfernen veralteter Markierungen

Wenn der Job einen Ort nur schreibt, weil eine Markierung nicht mehr zum Foto passt, ist
`aenderungen` leer. Die PATCH-Bedingung enthält dann nur `id`. `schreiben_ort` liest `extras` frisch,
danach kann Admin oder Pflegeseite speichern. Der PATCH schreibt den gelesenen Stand zurück.

Nachgestellt: Titelname noch frisch, veraltete Markierung. Zwischen Lesen und PATCH neues Foto
`admin`. Danach steht wieder der alte Name, die Markierung ist weg, der Lauf zählt „Orte
geschrieben“. Derselbe Wettlauf beim Namenswechsel lässt das Admin-Foto stehen, weil die Bedingung
auf den alten Namen greift.

Die Pflegeseite schreibt `extras` per `update` ohne Namensbedingung (`pflege.py` Z. 775). Trifft
ihr Speichern dasselbe Fenster, gilt dasselbe.

Vorschlag: auch bei nur `weg` die aktuellen Namen der betroffenen Rollen als Bedingung setzen, oder
den PATCH nur ausführen, wenn die gelesenen Foto-Namen noch stehen. Test: parallele Neu-Wahl in
diesem Fenster, Admin-Name bleibt.

### S4-2 · niedrig · `hinweis_suchen` Z. 357, `rolle_bearbeiten` Z. 464–466 · Probe bricht vor der Markierung ab

Fehlt die Kennung zum ersten Mal und gibt es Fotos desselben Fotografen, lädt die Probe den Hinweis
und wirft `ProbeAbruf`. `uebergang` läuft nicht. Die Probe zählt den Hinweis, die Markierung und den
Abruf der Übergangsfrist für dieses Bild aber nicht.

Heute: 1 neu fehlende Kennung, 1 Hinweis-Abruf, 39 Übergangsfristen. Der Schreiblauf würde Hinweis,
Namensprüfung und ggf. die Markierung machen. Die Probe schreibt nichts.

Vorschlag: `ProbeAbruf` im Hinweis fangen und danach die Regel-4-Probe trotzdem zählen; die
Markierung in der Probe mitzählen, ohne zu schreiben.

### S4-3 · niedrig · `docs/handoff/spielplatz-guide.md` Z. 50–57 · `--namen-erneuern` noch als Pflege-Weg

Der Handoff der Spielplatz-Sitzung beschreibt `--namen-erneuern` weiter als zuständigen Weg für
abgelaufene Spielplatz-Namen. `pflege.py` kennt den Schalter nicht mehr. Wer die alte Anleitung
nimmt, startet einen unbekannten Schalter.

Vorschlag: den Absatz auf den täglichen Job und den Reiter über `foto_neu_waehlen.titel` umstellen
(Spielplatz-Sitzung, F4).

---

## Was trägt

- Regeln 1–4, Namenswechsel ohne `/media`, Regel 2 ohne Eintragen eines Vergleichs, Regel 4 nur bei
  endgültiger Ablehnung.
- Massen-Schutz 20 und mehr als 5 %, nur neu fehlende Kennungen; Notbremse vor dem nächsten
  `/media`, Exit 1, Alarm.
- „Name zu alt“ nur unmarkiert; Wochenmail montags mit Nachholen; Mailfehler kippen den Lauf nicht.
- Zwei-Schritt-Schreiben, Bedingung je geänderter Rolle, kein PATCH ohne Änderung, Job nicht mehr
  in der Ausnahmeliste.
- Probe ohne `/media` und ohne Schreiben; `--schreiben` nur mit Variable `1`.
- Workflow täglich, Dispatch probe/schreiben, SMTP, Concurrency, 60 Minuten.
- SQL wiederholbar, RLS, nur `service_role`, 4 Kontrollzeilen.
- Fehlschlag-Profil gültig; Admin `weitere:n`; N9 in Liste, Orts-GET und Cockpit.
- `pflege.py` ohne toten Aufruf; `bild_abgelaufen` über die Titel-Markierung.
- Abweichungen 1–6 vertretbar.

Live-Probe 01.01.2027, wiederholt: 974 Orte, 764 Fotolisten, 0 `/media`, nichts geschrieben.
905 Namen noch frisch, 159 „lädt nicht mehr“, 13 ohne Place-ID, **1** Kennung neu fehlend,
39 Übergangsfristen, 1 Hinweis. Die eine fehlende Kennung ist der Stand der heutigen Google-Liste,
kein Widerspruch zum Code.

S4-1 ist mittel. Deshalb so nicht pushen.

`database/job_herzschlag_2027-01-01.sql` ist laut `bad600f` ausgeführt (4× „ok“). Push vor dem
11.01., sonst liefe der alte Zwei-Wochen-Job. Nach einem späteren Push den ersten Schreiblauf von
Hand starten und den Bericht prüfen.

pushfähig: **nein**

---

## Nachprüfung

Grundlage: dieser Bericht (S4-1–S4-3), Plan-Historie 01.01.2027 „Cursor-Prüfung S4 … eingearbeitet“,
Commit `4ead3de` auf `claude/fork-orte-guide-935048` (Eltern `49d8eba`). Diff: `foto_bedingung` und
`schreiben_ort` in `google_fotos_abdruck_nachtrag.py`, Probe-Zähler und `hinweis_suchen` in
`google_fotos_erneuern.py`, Tests, Plan, Handoff Spielplatz, dazu dieser Bericht und der Prüf-Prompt.
Kein Anwendungscode geändert. S4 selbst nicht geschrieben.

Tests: `python -m unittest discover -s tests` → **1664 ok** (vorher 1661). Website in diesem Commit
unverändert.

Die Probe habe ich am 01.01.2027 mit `4ead3de` erneut laufen lassen (nur Fotolisten, kein `/media`,
nichts geschrieben). Zusätzlich nur lesend gegen die Live-Datenbank: PostgREST-GET mit denselben
`is.null`- und `eq.`-Filtern wie `foto_bedingung`.

### S4-1 bis S4-3

**S4-1 · mittel · eingearbeitet.** `foto_bedingung` (`google_fotos_abdruck_nachtrag.py` Z. 153–163)
setzt bei jedem Schritt `id` plus den Namen jeder Rolle: Titel, Essensbild, jedes Zusatzbild und die
Stelle nach dem letzten. Fehlt ein Google-Name, steht `is.null`. `schreiben_ort` ruft das für jeden
PATCH (Z. 391–394), auch wenn nur eine veraltete Markierung wegfällt. Schritt 2 prüft den Stand nach
Schritt 1; bei unverändertem Namen sind beide Bedingungen gleich (`test_ohne_kennung_fotograf_und_masse_zwei_schritte`).
Nach dem gemischten Lauf stehen in Schritt 2 die schon neuen Namen von Essens- und Zusatzbild
(`test_zwei_schritte_mit_umbenanntem_zweitbild`).

Live trägt PostgREST `is.null` auf den verschachtelten Pfaden `extras->google_foto->>name`,
`extras->bild_zweit->google_foto->>name` und `extras->bilder_weitere->n->google_foto->>name`.
Die volle Bedingung traf je eine Zeile ohne Essensbild und ohne Zusatzbilder (395 solche Orte),
mit Essensbild (527), einen Spielplatz mit vier Zusatzbildern und einen Ort ohne `google_foto`
(255 aktive). `is.null` auf einem vorhandenen Namen traf 0 Zeilen. `bilder_nachwahl.py` nutzt
denselben Filter schon im Betrieb. PATCH und GET werten dieselben Filter aus.

Tests: `test_nur_markierung_entfernen_ueberschreibt_keine_parallele_neuwahl` (Haken `nach_lesen`:
Admin-Name bleibt, kein Patch, Zähler „Orte nicht geschrieben“). `test_namenswechsel_ueberschreibt_kein_parallel_gewaehltes_essensbild`
(Essensbild bleibt, Titel bleibt der alte). Die Mock-Welt wertet `is.null` wie fehlenden Namen.

Schritt 2 bleibt erreichbar. Nachgestellt mit dem Job: eigenes Titelbild (nur Essensbild ohne Kennung)
→ zwei Patches, Titel `is.null`, neuer Name am Essensbild. Leeres `bilder_weitere` → zwei Patches,
Stelle 0 `is.null`, beide Bedingungen gleich. Live gibt es kein leeres Array; fehlendes
`bilder_weitere` trifft `is.null` auf Stelle 0.

**S4-2 · niedrig · eingearbeitet.** `hinweis_suchen` fängt `ProbeAbruf` (Z. 360). Bei erstem Fehlen
zählt die Probe „Probe: würde markieren (Kennung fehlt)“ (Z. 328–329) und ruft danach `uebergang`.
Dessen `ProbeAbruf` zählt die Übergangsfrist. Test
`test_probe_zaehlt_nach_hinweis_auch_markierung_und_uebergang`: kein `/media`, kein Patch, Hinweis 1,
Markierungszähler 1, Übergangsfrist 1.

Live-Probe: dieselben 974 Orte, 764 Fotolisten, 905 frische Namen, 159 „lädt nicht mehr“, 13 ohne
Place-ID, 1 neu fehlende Kennung, 1 Hinweis. Neu: **40** Übergangsfristen (vorher 39) und der
Markierungszähler **1**. Die eine Kennung, die heute zum ersten Mal fehlt, zählt die Probe jetzt
vollständig mit.

**S4-3 · niedrig · teilweise.** Der Absatz beginnt mit „`--namen-erneuern` gibt es nicht mehr“ und
nennt den täglichen Job. Der Reiter „Bild abgelaufen“ liest `foto_neu_waehlen.titel`. Rest siehe
N4-2.

### Neue Befunde

### N4-1 · niedrig · `foto_bedingung` Z. 157–162, `schreiben_ort` Z. 395 · Angeheftetes eigenes Zusatzbild fällt im PATCH-Fenster nicht auf

Die Stelle nach dem letzten Zusatzbild prüft nur den Google-Namen. Ein eigenes Bild hat keinen.
Nachgestellt: zwischen frischem Lesen und PATCH ein eigenes Bild anhängen → ein Patch, das neue
eigene Bild ist weg. Ein angehängtes Google-Bild fällt auf (0 Patches, Liste bleibt bei 2).

Das Fenster sind Millisekunden, dieselbe Klasse wie die in der Historie genannten Textfelder in
`extras`. Die Pflegeseite speichert eigene Zusatzbilder; ein Treffer in diesem Fenster wäre ein
verlorener Klick.

Vorschlag: die nächste Stelle zusätzlich auf fehlendes Element prüfen, etwa `bilder_weitere->n`
`is.null`, oder nur die geänderten Foto-Felder schreiben. Test: eigenes Bild im Fenster bleibt.

### N4-2 · niedrig · `docs/handoff/spielplatz-guide.md` Z. 58–60 · alter Pflege-Weg steht noch als Anweisung

Nach dem historischen Block steht weiter, der Zwei-Wochen-Job nehme Spielplätze aus, für
Spielplätze bleibe dieses Skript zuständig, und man solle `--namen-erneuern` wiederholen. Wer den
Absatz bis zum Ende liest, findet die entfallene Anweisung.

Vorschlag: die drei Sätze streichen oder als Stand vor S4 kennzeichnen.

### Was trägt

- Jeder PATCH von S3 und S4 prüft die Namen aller Foto-Rollen; nur Markierung entfernen schreibt
  ohne diese Namen nicht mehr.
- Live-`is.null` auf den verschachtelten JSON-Pfaden; Schritt 2 bei eigenem Titelbild und ohne
  Zusatzbilder.
- Die beiden neuen Wettlauf-Tests und der Probe-Test zu S4-2.
- Probe ohne `/media` und ohne Schreiben; nach dem Hinweis zählt sie Markierung und Übergangsfrist.

N4-1 und N4-2 sowie der Rest von S4-3 sind niedrig. Offene Punkte hoch oder mittel: keine.

`database/job_herzschlag_2027-01-01.sql` bleibt ausgeführt (4× „ok“). Push vor dem 11.01., sonst
liefe der alte Zwei-Wochen-Job. Nach dem Push den ersten Schreiblauf von Hand starten und den
Bericht prüfen.

pushfähig: **ja**
