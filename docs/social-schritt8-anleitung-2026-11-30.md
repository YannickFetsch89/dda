# Social-Posts – Schritt 8: Deploy im Modus „vorschau“ (Anleitung, 30.11.2026)

Plan: `docs/plan-social-2026-11-25.md`, Schritt 8. Ziel: Die Website-Teile (Admin „Social“, Auswahl- und Takt-Route,
`/links`) gehen live, der Job legt Vorschläge an, **gepostet wird noch nichts** (Modus `vorschau`). Eine Woche lang
prüfst du die Vorschläge im Admin. Erst danach (Schritt 9, nach den Anwaltsfragen A1–A4) geht der Modus auf `an`.

Reihenfolge: **A → B → Deploy (Claude, nur mit deinem OK) → C → D → E.**

Schlüssel und Token nie in den Chat, eine Mail oder eine Datei kopieren – nur direkt in GitHub bzw. Supabase einfügen.

---

## Teil A – Supabase prüfen (2 Minuten, falls noch nicht geschehen)

Im **Supabase-SQL-Editor** ausführen und mir das Ergebnis schicken:

```sql
SELECT name, default_version, installed_version
FROM pg_available_extensions
WHERE name IN ('pg_cron', 'pg_net', 'supabase_vault')
ORDER BY name;
```

Alle drei sollten eine `default_version` haben. Fehlt `pg_cron` oder `pg_net`, nehmen wir statt Teil C einen
`crontab`-Eintrag auf dem Server (Plan E9) – dann melde ich mich mit einer eigenen Anleitung.

## Teil B – GitHub (10 Minuten, VOR dem Deploy)

Repository → **Settings → Secrets and variables → Actions**.

**1. Zwei neue Schlüssel erzeugen.** In PowerShell (7) – der Befehl legt den Schlüssel direkt in die Zwischenablage,
er erscheint nirgends auf dem Bildschirm:

```powershell
[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLower() | Set-Clipboard
```

- Einmal ausführen → in GitHub als **Secret `SOCIAL_JOB_SCHLUESSEL`** einfügen (New repository secret).
- Noch einmal ausführen → als **Secret `SOCIAL_TAKT_SCHLUESSEL`** einfügen. **Diesen zweiten Schlüssel brauchst du in
  Teil C noch einmal** für den Vault. Am einfachsten machst du Teil C direkt nach dem Deploy mit derselben
  Zwischenablage; sonst erzeugst du in Teil C einen neuen und ersetzt das GitHub-Secret (dann ist ein zweiter Deploy
  nötig).

**2. Secret `META_TOKEN`** (falls noch nicht angelegt): derselbe Token wie in `C:\Claude_DDD\DD\secrets\meta.env`.
Öffne die Datei selbst, kopiere nur den Wert hinter `META_TOKEN=`.

**3. Variables** (Reiter „Variables“):
- `META_PAGE_ID` = `1046044835253638` (als Variable oder Secret, der Deploy nimmt beides)
- `META_IG_ID` = `17841446417599531`
- `SOCIAL_AKTIV` **noch nicht** anlegen (kommt in Teil D).

Die übrigen Secrets des Social-Jobs (`SUPABASE_URL`, `SUPABASE_SERVICE_KEY`, `ANTHROPIC_API_KEY`, `SMTP_HOST`,
`SMTP_PORT`, `SMTP_BENUTZER`, `SMTP_PASSWORT`) gibt es schon (Magazin und Geburtstagsmail).

Sag mir Bescheid, wenn A und B erledigt sind.

## Deploy (Claude, nur mit deinem OK)

Ich pushe aus einem temporären Worktree. Danach prüfe ich:
- Deploy grün; im Log je Social-Variable eine Länge (z. B. `Social-Variable META_TOKEN: 2xx Zeichen`, die beiden
  Schlüssel je 64 Zeichen), nie der Wert.
- Website antwortet, `/links` lädt (mit Impressum oben), `/admin/social` lädt.
- `POST /api/intern/social-takt` und `/api/intern/social-auswahl` ohne Schlüssel → 404.

Was mit dem Deploy live geht: Admin „Social“ (Modus steht auf `aus`), Linkseite `/links` (noch leer, `noindex`),
die beiden internen Routen, Workflow `social.yml` (läuft erst mit `SOCIAL_AKTIV = 1`). Die Datenschutzerklärung bleibt
unverändert, bis A1 beantwortet ist.

## Teil C – Takt aus Supabase (5 Minuten, NACH dem Deploy)

**1. Takt-Schlüssel in den Vault.** Im SQL-Editor – den Platzhalter durch den Takt-Schlüssel aus der Zwischenablage
ersetzen (derselbe Wert wie `SOCIAL_TAKT_SCHLUESSEL` in GitHub), ausführen, danach die Zeile wieder löschen (nicht
speichern):

```sql
SELECT vault.create_secret('HIER_DEN_TAKT_SCHLUESSEL_EINFUEGEN', 'social_takt_schluessel', 'Social-Takt (Plan Schritt 8)');
```

Musst du den Schlüssel später wechseln: `SELECT vault.update_secret((SELECT id FROM vault.secrets WHERE name = 'social_takt_schluessel'), 'NEUER_WERT');`
und dasselbe Secret in GitHub ändern, dann Deploy.

**2. `database/social_takt_2026-11-30.sql`** komplett ausführen. Am Ende stehen vier Zeilen, alle `ok`.

**3. Nach 10 Minuten** die Antworten prüfen (Abfrage steht unten in der SQL-Datei): Status **200** und im Inhalt
`"modus":"aus"`. Status 404 heißt: Vault-Schlüssel und GitHub-Secret sind nicht gleich.

## Teil D – Vorschläge einschalten (10 Minuten)

1. **Admin → Social → Schalter:** Modus `vorschau`, „Stories automatisch“ **aus**, „Facebook“ **aus**.
2. **GitHub → Variables:** `SOCIAL_AKTIV` = `1`.
3. **GitHub → Actions → „Social (…)“ → Run workflow:** `aktion = vorschlaege`, `dry_run` angehakt. Im Log stehen je
   Slot die Zahl der Events, keine Fehler. Danach dasselbe **ohne** `dry_run`: Das ist der erste echte Modellaufruf
   (je Feed-Post etwa 1–3 Cent).
4. **Admin → Social:** Die Vorschläge der nächsten 4 Tage stehen da (Stories, „Tipp der Woche“, Karussell, Reel).
   Folienvorschau, Texte, „Warum hin?“ und Prüfung ansehen.
5. **Test von Schnappschuss und Video** (postet nichts, solange der Modus `vorschau` ist): das Wochenend-Karussell
   **freigeben** (→ `bereit`), danach das Reel freigeben. Das stößt den Video-Bau an; nach einigen Minuten steht das
   Reel auf `bereit`, mit Video. Damit sind ffmpeg und der Upload im echten Job geprüft. Beides verfällt 6 Stunden nach
   der Postzeit von selbst (es wird nichts gepostet).
   **Wichtig:** Solche Test-Freigaben vor dem Umschalten auf `an` (Schritt 9) im Admin **verwerfen**, falls ihre
   Postzeit noch nicht vorbei ist – sonst würde der Takt sie posten.

## Teil E – Eine Woche nur Vorschläge (Abnahme)

- Der Job läuft täglich um 04:00 UTC (05:00 bzw. im Sommer 06:00 Uhr). Neue Vorschläge kommen bis zu 4 Tage im Voraus.
- Wartet ein Post der nächsten 36 Stunden auf Freigabe, kommt morgens eine Sammelmail an `hallo@diesdas.events`.
- Nach Veröffentlichung der Magazin-Wochenvorschau (So) entsteht „Deine Woche“ für Mo 18:00.
- Achte auf: Auswahl der Events, Bilder (nur echte, keine Rausgegangen-Bilder), Texte, Hashtags, rote Prüfungen.
  Was dir auffällt, schickst du mir; ich passe Regeln oder Texte an.

**Notaus jederzeit:** Admin → Social → Modus `aus` (wirkt sofort). Den Job stoppt das Leeren von `SOCIAL_AKTIV`, den
Takt `SELECT cron.unschedule('social-takt');`.

## Danach (Schritt 9, nicht jetzt)

Voraussetzung: Anwaltsfragen A1–A4 beantwortet und der neue Datenschutztext (Plan Anhang B) live. Dann: Instagram-Bio
mit `diesdas.events/links`, Facebook-Feld „Impressum“, Modus `an` mit zuerst nur „Stories automatisch“ (3 Tage
beobachten), dann die ersten Feed-Freigaben, dann Facebook an; zuletzt `sameAs` und Footer-Links.
