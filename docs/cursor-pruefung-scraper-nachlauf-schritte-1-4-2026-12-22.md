# Cursor-Prüfung: Scraper-Nachlauf Schritte 1–4 (22.12.2026)

Geprüft am 22.12.2026 auf `claude/fork-scraper-6874a2`, Commit `431ecbf`, Diff gegen `379691d`. Grundlage: `docs/plan-scraper-nachlauf-2026-12-22.md`, Schritte 1–4 und Anhang D. Kein Code geändert, keine Datenbank abgefragt, SQL nicht ausgeführt. Die Proben aus Anhang D (58 FFT-Termine, 2 Apollo-Zeilen) sind nicht nachgezählt. Die vier Testmodule `tests.test_fft_folgemonate`, `tests.test_tonhalle`, `tests.test_apollo_variete` und `tests.test_laufzeit_seite` liefen grün (27 Tests).

**Ergebnis:** zwei Befunde, beide niedrig. pushfähig: ja.

## Schritt 1 – FFT

`folgemonate` nimmt jeden Monat nach dem laufenden, dessen erster Tag noch im Fenster liegt (`scraper/tier2/fft_duesseldorf.py:579–591`). Am 22.12.2026 mit Fenster bis 21.04.2027 sind das Januar bis April. `monats_url` baut `?date=YYYY-MM-01&kategorie=` (`:594–596`). Die Folgemonate liest `_events_aus_html`; bei Tagesblöcken geht das an `_events_aus_tagesbloecken` (`:458–478`, `:653`). Das Datum kommt aus der Anker-ID `d_YYYY-MM-DD`, sonst aus dem Text (`:401–403`). Die Januar-Fixture trägt `id="d_2027-01-06"`.

Kein Monat des Fensters fehlt: der laufende Monat kommt von `/spielplan`, die weiteren aus der Schleife (`:628`, `:648–655`). Termine vor heute und nach dem Fenster fallen weg (`:421`, `:657`). Doppelte über Monatsgrenzen fallen über Seite, Tag und Uhrzeit (`:599–608`). Die Quell-URL ist die Produktionsseite, nicht die Monatsseite.

Jeder Abruf geht über `seite_abrufen` mit der Vorgabe 2 Sekunden (`scraper/utils/http_client.py:34`, `:47`; Aufruf `fft_duesseldorf.py:649`). Ein Folgemonat mit HTTP-Fehler, darunter 404, liefert `None` (`http_client.py:68–74`); der Scraper warnt und lädt den nächsten Monat (`fft_duesseldorf.py:650–652`). Ist die Startseite nicht abrufbar, endet der Scraper mit leerer Liste und lädt keine Folgemonate (`:629–630`). Das ist Befund 1.

## Schritt 2 – Tonhalle

Der Scraper setzt `datum_bis` nicht mehr (`scraper/tier2/tonhalle.py:199–202`). `ist_wiederkehrend` bleibt an der Reihe. Der Test „Brahms“ liefert den 15. und 18.01. ohne `datum_bis` (`tests/test_tonhalle.py:36–41`).

Die SQL ist wiederholbar: Teil 2 setzt nur Zeilen mit `datum_bis`, danach ist die Menge leer (`database/tonhalle_reihen_2026-12-22.sql:23–25`). Teil 1 liest die alten Werte (`:16–20`). Die Kontrolle prüft, dass keine ungeschützte Tonhalle-Zeile `datum_bis` behält, und dass „Brahms“ am 15. und 18.01. als zwei Einzeltermine dasteht (`:28–39`). Zeilen, deren `datum_bis` die Redaktion gesetzt hat, bleiben unberührt (`:19`, `:25`).

Nebenwirkung auf `ende_offen`: Teil 2 setzt `ende_offen = false` zusammen mit `datum_bis = NULL` (`:23`). Der Tonhalle-Scraper setzt `ende_offen` nicht. Ohne dieses Zurücksetzen bliebe eine Zeile mit `ende_offen` und ohne Ende in den Laufzeit-Filtern hängen. Geschützte Zeilen behalten beides.

## Schritt 3 – Apollo und E2

Der Scraper speichert den echten Beginn, auch wenn die Show schon läuft (`scraper/tier2/apollo_variete.py:184–189`). Eine Show, deren Ende vor heute liegt, fällt weiter weg (`:185–186`). Der Test hält den Beginn vor dem 22.12. und das Ende 10.01. (`tests/test_apollo_variete.py:52–58`).

`main.py` speichert die gesammelten Events ohne Datumsgrenze (`main.py:309–311`). Eine Laufzeit mit Beginn vor heute und Ende ab heute kommt damit bis `events_speichern`. Spätere Schritte lesen laufende Zeilen über `laeuft_noch_filter` (`scraper/utils/laufzeit.py:161–164`, `pipeline/unterkategorien.py:170`).

Schritt 4b läuft erst, wenn die Schritte 0 bis 4 keine Zeile gefunden haben (`database/client.py:848–855`). Ein neuer Beginn trifft Schritt 1 nicht, weil der Tag ein anderer ist (`:776–788`). `laufzeit_derselben_seite` nimmt nur eine neue Laufzeit ohne Uhrzeit, dieselbe Quelle, dieselbe `quelle_url`, überlappenden Zeitraum und gleichen oder passenden Titel (`:446–460`). Andere Shows unter derselben Adresse fallen am Titel. Ein Termin mit Uhrzeit und ein einzelner Tag sind keine Laufzeit ohne Uhrzeit (`:446–447`). Mehrere Treffer: frühester Beginn, dann ältere `erstellt_am` (`:460`). Der Bestand lädt `erstellt_am` (`:412`).

`_laufzeit_seite_update` schreibt den Beginn nur, wenn er früher ist, und lässt `datum` und `datum_bis` stehen, wenn die Redaktion sie geschützt hat (`:469–476`). Ein echtes Ende wird nur gesetzt, wenn weder die neue noch die gespeicherte Zeile `ende_offen` hat (`:474–476`). Das vorläufige Ende bleibt bei `_laufzeit_update` (`:152–190`), das `_anreicherungs_update_bauen` aufruft (`:357`), bevor Schritt 4b das Update ergänzt (`:874–883`). `_spannenbestand` nimmt weiter nur Laufzeiten ohne Uhrzeit (`:431–432`). `spannen_treffer` bleibt der Rückfall für Rausgegangen und läuft vor Schritt 4b (`:838–846`).

Die Aufräum-SQL gruppiert je Quelle, Seite und Titel ohne Satzzeichen, behält den frühesten Beginn und blendet nur überschneidende weitere Zeilen aus (`database/apollo_spielzeiten_2026-12-22.sql:20–34`, `:38–58`). Die Tonhalle ist ausgenommen (`:25`). Das 301-Ziel ist `/event/<kategorie>/<slug>` (`:32`) und erfüllt `event_seo_ziel_intern` (`database/event_seo_ziel_2026-11-05.sql:10–16`) und `zielErlaubt` (`web/lib/seo-entscheidungen.ts:26–32`). Teil 2 ist wiederholbar: nach dem Ausblenden ist die Treffermenge leer, `ON CONFLICT` schreibt die Weiterleitung fort (`:57–58`). Die Kontrolle prüft die Restmenge, genau eine sichtbare Spielzeit „Leise rieselt der Schmäh“ und dass „Wein am Rhein“ mit mindestens zwei Zeilen bleibt (`:76–89`). Die Probe „nur 2 Apollo-Zeilen“ habe ich nicht nachgezählt. D3 nennt die Zeilen vom 20.12. und 22.12.; die Zeile vom 30.11. bleibt dann die früheste.

## Schritt 4 – VisitDüsseldorf

`MAX_NEU_JE_LAUF` steht auf 400 (`scraper/tier1/visitduesseldorf_fuehrungen.py:373`). `CLAUDE.md` nennt dieselbe Grenze (`CLAUDE.md:77`). Die vorhandenen Tests setzen die Grenze im Test auf 3 und prüfen den Mechanismus, nicht die Zahl 400. Das ist Befund 2.

## Tests

Die vier Module decken Folgemonate bis zum Fensterende, die Monats-URL, das Datum aus der Anker-ID, den Lauf mit leerem Dezember und Januar, die Tonhalle-Reihe ohne `datum_bis`, den echten Apollo-Beginn, den späteren Beginn derselben Seite, mehrere Treffer, andere Seite, anderen Titel, fehlende Überschneidung, Termin mit Uhrzeit, Beginn nie nach hinten, Redaktionsschutz, vorläufiges Ende und das Speichern ohne neue Zeile. Nicht festgehalten sind der 404 eines Folgemonats, der Abbruch bei fehlender Startseite und die Konstante 400.

## Anhang D

D1 stimmt: Anker-ID mit Jahr, sonst Text; Doppelte über Seite, Tag und Uhrzeit. Die Zahl 58 habe ich nicht nachgezählt.

D2 stimmt: `laufzeit_derselben_seite` verlangt gleichen Titel oder `_titel_passt` (`database/client.py:456`).

D3 stimmt am SQL: Quelle, Seite und Titel, nur Überschneidung, Tonhalle ausgenommen. Die Probe selbst habe ich nicht wiederholt.

D4 stimmt: `CLAUDE.md:77` nennt 400.

## Befunde

**Nr. 1, niedrig, 404 der FFT-Startseite lädt keine Folgemonate.** `scrape()` gibt bei `seite_abrufen(PROGRAMM_URL) is None` sofort die leere Liste zurück (`scraper/tier2/fft_duesseldorf.py:629–630`). Ein 404 oder anderer Abruffehler eines Folgemonats überspringt nur diesen Monat (`:650–652`). Im Dezember stehen die kommenden Termine auf den Folgemonaten. Vorschlag: auch bei fehlender Startseite die Folgemonate laden, und einen Test, in dem ein Folgemonat `None` liefert und der nächste Monat trotzdem Termine bringt.

**Nr. 2, niedrig, die Grenze 400 ist nicht festgehalten.** Der Plan verlangt für Schritt 4 einen Test der Grenze (`docs/plan-scraper-nachlauf-2026-12-22.md:53–54`). Die Tests setzen `MAX_NEU_JE_LAUF` auf 3 (`tests/test_visit_ausstellungen.py:127`). Die Konstante selbst steht auf 400 (`scraper/tier1/visitduesseldorf_fuehrungen.py:373`). Vorschlag: ein Test, der `MAX_NEU_JE_LAUF == 400` prüft.

## Was trägt

FFT lädt die Folgemonate bis zum Fenster, mit 2 Sekunden Abstand, und überspringt einen nicht abrufbaren Folgemonat. Die Tonhalle liefert Reihen als Einzeltermine; die SQL ist wiederholbar, schützt die Redaktion und setzt `ende_offen` zurück. Apollo speichert den echten Beginn; E2 erkennt die Laufzeit derselben Seite nach den Schritten 0 bis 4, hält den früheren Beginn und lässt das vorläufige Ende bei `_laufzeit_update`. Die Pipeline speichert eine Laufzeit mit Beginn vor heute. Die Apollo-SQL blendet nur überschneidende Zeilen derselben Seite und desselben Titels aus und leitet per 301 weiter.

**pushfähig: ja**
