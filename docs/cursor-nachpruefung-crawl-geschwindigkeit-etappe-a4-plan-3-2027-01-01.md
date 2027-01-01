# Cursor-Nachprüfung: Plan Etappe A4 nach CE1–CE3 (01.01.2027)

Grundlage: Bericht `docs/cursor-nachpruefung-crawl-geschwindigkeit-etappe-a4-plan-2-2027-01-01.md`, Plan `docs/plan-crawl-geschwindigkeit-2026-12-21.md` Abschnitt 11 (Schritt 2 und Abnahme überarbeitet) und Historie „01.01.2027 – Zweite Cursor-Nachprüfung Plan A4“. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`, Stand `0dd2d74`. Code und Plan unverändert. Nicht committet.

Es lief kein Explain und keine Messung an der Live-Datenbank. Die SQL-Dateien aus Schritt 1 und 2 gibt es noch nicht; geprüft ist der Ablauf, den Abschnitt 11 für das Prüfskript festlegt. PostgreSQL 17.6 steht so im Plan. Maßgeblich für den Editor: Supabase führt die Abfrage als `postgres` aus, und `postgres` ist dort kein Superuser (Supabase-Doku „Postgres Roles“, Stand 22.12.2026).

Zu den Sitzungseinstellungen: PostgreSQL-17-Dokumentation „Customized Options“ (zweiteiliger Name, Platzhalter), „SET“ (Sitzungswert bleibt nach dem Commit bis Sitzungsende, `SET LOCAL` nur bis Transaktionsende), `set_config` / `current_setting` (Abschnitt 9.28.1) sowie der Quelltext `guc.c` zu REL_17_6 (`valid_custom_variable_name`, `add_placeholder_variable` mit `PGC_USERSET`, `set_config_with_handle`: `PGC_USERSET` ist ohne weitere Prüfung setzbar; `GetConfigOption` liest ohne Superuser-Schranke, sofern das Kennzeichen nicht `GUC_SUPERUSER_ONLY` ist).

Maßstab wie bei den Planprüfungen dieses Projekts: **Plan baubar: ja** nur ohne offenen Befund hoch oder mittel.

## Prüffragen

### 1. CE1–CE3

CE1 ist im Ablauf angekommen: keine Temp-Tabelle, Pläne in einer Textvariable, Ablage nach `reset role` per `set_config('a4.plan', …, false)`, letzte Anweisung liest `current_setting('a4.plan')`. Damit entfallen die Tabellenrechte, an denen der vorige Ablauf scheitern konnte. CE2 steht in der Historie: 2.979 und 5.163 sind mit `abgelehnt = false` und dem ODER gezählt wie auf der Website; 1.224 sind die abgelehnten. CE3 bindet die Abnahme von `kommendeJeOrt` an den Scan, die gelesenen Zeilen und die Zeit, nicht an den Indexnamen.

### 2. Prüfskript ohne Temp-Tabelle im SQL-Editor, PostgreSQL 17.6

Der `do`-Block trägt den Rollenwechsel weiter. `set_config('role', 'anon', true)` entspricht `SET LOCAL ROLE` und braucht die Transaktion der `DO`-Anweisung. Die Kontrollzeile `current_user` / `public.ist_admin()` bleibt die richtige Prüfung des Website-Wegs. `reset role` vor dem Ablegen bleibt nötig, falls der Editor das ganze Skript in einer äußeren Transaktion ausführt; sonst liefe die letzte Anweisung noch als `anon`.

`a4.plan` ist ein gültiger zweiteiliger Einstellungsname: beide Teile beginnen mit einem Buchstaben, die Ziffer in `a4` steht nicht am Anfang, der Punkt trennt die Teile. PostgreSQL legt dafür einen Platzhalter an, solange kein Modul den Namen definiert. Dieser Platzhalter hat den Kontext `PGC_USERSET`. Session-`SET` und `set_config` prüfen bei `PGC_USERSET` keine Superuser-Eigenschaft und kein `GRANT SET ON PARAMETER`. Die Rolle `postgres` darf `a4.plan` deshalb setzen, auch ohne Superuser. Lesen darf sie den Wert ebenfalls: `current_setting` ohne `missing_ok` wirft nur, wenn die Einstellung noch nicht existiert, und schränkt Platzhalter nicht auf Superuser ein. `GRANT SET ON PARAMETER` und der Superuser-Vorbehalt betreffen `ALTER ROLE` / `ALTER DATABASE` für noch unbekannte Namen, nicht das Setzen in der laufenden Sitzung.

`set_config(..., false)` ist der Sitzungswert. Er bleibt nach dem Commit des `DO` sichtbar und kann von der folgenden Anweisung gelesen werden. `true` wäre falsch: der Wert fiele mit dem Ende der `DO`-Transaktion weg, und `current_setting` fände nichts. Weil die Ablage nach `reset role` steht, setzt und liest `postgres` dieselbe Einstellung.

Ein `DO` gibt dem Editor keine Zeilen. Die letzte Anweisung zeigt nur, was in `a4.plan` steht. Schritt 2 verlangt die Kontrollzeile als erste Ausgabezeile; die Abnahme verlangt dieselbe erste Zeile. Damit die Ausgabe das erfüllt, muss die Kontrollzeile die erste Zeile des abgelegten Texts sein. Schritt 2 sagt das Anhängen nur für die Pläne und nennt den Zeilenumbruch nicht, auf den die letzte Anweisung teilt. Das ist DE1.

An der Datenbank bleibt nach einem erfolgreichen Lauf nichts verändert: nur `explain` und eine Einstellung der Verbindung. `SET SESSION` schreibt weder Katalog noch Tabelle. Auf der Verbindung bleibt `a4.plan` bis zum Sitzungsende stehen, sofern der Editor dieselbe Verbindung weiterverwendet. Die Rolle ist nach `reset role` wieder die Sitzungsrolle; endet die Transaktion, fällt `SET LOCAL ROLE` ohnehin weg. Bricht die Transaktion ab, verschwindet auch der Sitzungswert von `a4.plan`. Ein wiederholter Lauf überschreibt `a4.plan`.

### 3. Neue Widersprüche und Lücken

Ziel und Abnahme der Pool-Abfrage widersprechen sich nicht. Die Abnahme von `kommendeJeOrt` verlangt nicht mehr den neuen Indexnamen. Neu ist nur die unvollständige Festlegung der Ausgabe (DE1). Schritt 0 nennt den Filter `abgelehnt = false` weiter nicht im eigenen Satz; die Zahlen, die die Abnahme verwendet, sind in der Historie so festgehalten. Das bleibt geschlossen (CE2).

## Stand der Befunde

### CE1 · erledigt · Schritt 2

Das Prüfskript legt keine Temp-Tabelle mehr an. Die Pläne liegen in einer Textvariable und werden nach `reset role` mit `set_config('a4.plan', text, false)` abgelegt. Weder `anon` braucht ein Schreibrecht noch `postgres` nach `reset role` ein Leserecht auf eine Tabelle. `postgres` darf den Platzhalter `a4.plan` setzen und lesen. Dass die Kontrollzeile in derselben Ablage stehen muss, steht unter DE1; der Wechsel weg von der Temp-Tabelle trägt.

### CE2 · erledigt · Historie „Zweite Cursor-Nachprüfung Plan A4“

Die Historie hält fest, dass 2.979 und 5.163 mit `abgelehnt = false` und dem ODER gezählt sind wie auf der Website, und dass 1.224 die abgelehnten Zeilen sind. Die Abnahme übernimmt diese Zahlen. Ein Nachzählen vor der Abnahme ist nicht nötig.

### CE3 · erledigt · Abnahme

Für Plan (c) zählt der Indexname nicht. Verlangt sind: kein Scan über die Vergangenheit, gelesene Zeilen höchstens dieselbe Grenze wie in (a), Ausführung unter 300 ms. Den Namen `events_datum_bis_idx` verlangt die Abnahme nur für (a) und (b).

## Neue Befunde

### DE1 · niedrig

**Fundstelle:** Plan Abschnitt 11, Schritt 2. Editor zeigt nur die letzte Anweisung. Ein `DO` gibt keine Zeilen.

**Begründung:** Die Abnahme verlangt als erste Ausgabezeile „anon“ / „false“. Die einzige sichtbare Ausgabe ist `unnest(string_to_array(current_setting('a4.plan'), E'\n'))`. Schritt 2 verlangt, die Kontrollzeile festzuhalten, und hängt danach „die Pläne“ an die Textvariable. „Den Text“ abzulegen meint diese Variable. Fehlt die Kontrollzeile darin oder fehlen die Zeilenumbrüche, kann die Abnahme die erste Zeile nicht prüfen oder die Pläne erscheinen als ein Block. Der Lauf zählt dann nicht; ein falsches Durchwinken entsteht daraus nicht, weil die Abnahme die erste Zeile verlangt.

**Vorschlag:** In Schritt 2 festhalten: die Kontrollzeile ist die erste Zeile der Textvariable, danach jede Planzeile mit Zeilenumbruch; genau dieser Text geht nach `reset role` in `a4.plan`.

## Urteil

CE1, CE2 und CE3 sind geschlossen. Das Skript ohne Temp-Tabelle trägt unter PostgreSQL 17.6 im Editor: `do`-Block, lokaler Rollenwechsel, Kontrolle, Explain per `execute`, `reset role`, Sitzungsablage in `a4.plan`, letzte Anweisung teilt den Text. `postgres` darf die Einstellung setzen und lesen. An der Datenbank bleibt nichts verändert; auf der Verbindung kann `a4.plan` bis zum Sitzungsende stehen. DE1 ist eine Lücke in der Ausgabefestlegung, kein offener Befund mittel.

Plan baubar: ja
