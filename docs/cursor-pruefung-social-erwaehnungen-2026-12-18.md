# Cursor-Prüfung: Social Erwähnungen, Markierungen, Collabs (18.12.2026)

Grundlage: freigegebener Plan `docs/plan-social-erwaehnungen-2026-12-18.md` (Abschnitte 2–4,
Abweichungen Abschnitt 6) sowie E10/E15 in `docs/plan-social-2026-11-25.md`. Branch
`claude/fork-social-c49f76`. Kein Code geändert.

Selbst nachvollzogen: die im Auftrag genannten Dateien; Meta Graph-API-Referenz IG User Media /
Content Publishing (v27.0). Tests im Worktree: `web/tests/social-markierungen.test.ts` 11/11 grün,
`tests.test_social` 53/53 grün.

## Befunde

### 1. mittel · `pipeline/social.py` (~Z. 679, 859–867) · Facebook-@ nur per Prompt, nicht erzwungen

Regeltext und M3 verlangen `caption_fb` ohne @-Erwähnungen. `pruefen` prüft Facebook-Texte aber
dieselbe Allowlist und Höchstzahl wie Instagram: gültige Handles aus `ort_instagram` in
`caption_fb` sind grün. Admin (`aenderungenPruefen`) begrenzt @ nur in `caption_ig`, nicht in
`caption_fb`.

Vorschlag: in `pruefen` bei `text_fb` jede fremde @-Erwähnung (oder alle außer dem eigenen Profil)
als Meldung werten; optional im Admin beim Speichern von `caption_fb` dieselben @ ablehnen.

### 2. mittel · `web/app/api/admin/social/route.ts` (~Z. 82) · Admin-GET ohne SQL bricht

`select("*")` auf `social_posts` erwartet die Spalte `collabs`. Fehlt sie (SQL noch nicht
ausgeführt), liefert GET 500 – die Seite lädt nicht. `haeuserJePost` fällt bei fehlenden
`events`/`orte`-Rechten weich auf `{}` zurück (gut); der Collabs-POST erklärt fehlendes SQL
explizit (~Z. 200), der GET nicht.

Vorschlag: vor dem Merge SQL ausführen (wie geplant). Optional: Spaltenliste ohne Abhängigkeit
von `collabs`, oder GET-Fehlertext analog zum POST („SQL … ausführen“).

### 3. niedrig · `web/lib/social/takt.ts` (`mitZusatz`, ~Z. 211–219) · Ablehnung verwirft Tags und Collabs gemeinsam

Lehnt Meta einen Container mit Zusatz klar ab, legt der Takt denselben Aufruf einmal ganz ohne
`user_tags`/`collaborators` an. Eine Ablehnung nur der Mitwirkenden entfernt damit auch gültige
Markierungen (und umgekehrt). Entspricht der Plan-Abweichung M2; kein Doppelpost-Risiko.

Vorschlag: belassen, oder später gestaffelt nachversuchen (erst ohne Collabs, dann ohne Tags).

### 4. niedrig · Admin-Abweichung M3 · Einzeltipp von Hand bis 5 Erwähnungen

Job: `handles_max` → Feed 3, sonst 5 (`pipeline/social.py` ~Z. 789–791). Admin speichert
Instagram-Texte immer mit `ERWAEHNUNGEN_MAX = 5` (`web/lib/admin/social.ts` ~Z. 85, 162),
unabhängig vom Format – bewusst in Abschnitt 6. Ein von Hand gelockerter Tipp-der-Woche kann
also 4–5 @ behalten.

Vorschlag: belassen (Abnahme der Abweichung) oder beim Speichern `typ`/`slot` mitgeben und Feed
auf 3 begrenzen.

### 5. niedrig · Stories mit Auto-Markierungen · Spam-Eindruck bei vielen Folien

M4 markiert jedes Event-Haus in Feed, Karussell, Reel und Story (1 Tag/Folie, Position 0.5/0.85).
Meta erlaubt deutlich mehr; Collabs ≤ 3 und 7-Tage-Grenze (M7) sind eingehalten. Eine Story mit
bis zu ~4 Event-Folien plus täglicher Takt bleibt im Rahmen der Plattform, wirkt aber bei vielen
ähnlichen Tags über Tage hinweg „markier-freudig“.

Vorschlag: Abnahme beobachten; bei Beschwerden Story-Markierungen hinter Schalter oder nur für
Tipp-des-Tages.

## Geprüft, ohne Befund

### 1. Kein Doppelpost / E10 (`mitZusatz`)

- `mitZusatz` umschließt nur Container-Anlage (`igBild` / `igKarussell` / `igStory` / `igReel`),
  nie `igVeroeffentlichen` / Facebook-Publish (~Z. 211–287 vs. 181–196, 297–337).
- `zusatzAbgelehnt`: nur `MetaFehler` ohne Token, ohne `ohneAntwort`, ohne `wiederholbar`
  (~Z. 142–145). Zeitüberschreitung/`ohneAntwort` → kein Ausweich, Fehler läuft in `unklar`/
  Wiederholung wie E10.
- Gespeicherte `ig_container_ids` / `ig_media_ids` werden weiterverwendet; Abgleich bei
  Feed/Karussell/Reel unverändert; Story-Publish ohne Abgleich → `unklar`.
- Tests: Ablehnung → zweiter Container-Aufruf ohne Zusatz, Hinweis in `fehler`; Token 190 wird
  nicht umgangen.

### 2. Meta-Schnittstelle v27.0

- `user_tags`: JSON-Array `[{username, x?, y?}]` im Formularfeld (`zusatzFelder` →
  `URLSearchParams`); Bild/Karussell-Teil/Story mit x/y (0.5/0.85); Reel nur `username` – passt
  zur Doku (x/y Pflicht bei Bildern, optional Story, nicht bei Reel-Video).
- `collaborators`: JSON-Array von Usernames, max. 3; an Einzelbild, Karussell-Eltern, Reel; nicht
  an Story und nicht an Karussell-Kind (`igBild` streicht Mitwirkende bei `karussellTeil`) – passt.
- Form-urlencoded mit JSON-String ist der übliche Weg (Content-Publishing: Array-Parameter
  URL-kodiert).

### 3. Zuordnung Folie → Bild

- `schnappschussErstellen` schreibt `bilder[n]` in Folienreihenfolge; ausgelassene Story-Folien
  bekommen `"-"` am Index `n` (kein Zusammenschieben).
- Takt: `markierung(n)` ↔ `p.folien[n]` ↔ `p.bilder[n]`; bei `bilder[n] === "-"` kein Container,
  Index bleibt.
- Reel: Markierungen als Namensliste aus allen Folien (nicht positionsbezogen); Cover =
  `bilder[0]` zur ersten Folie – konsistent mit M4/Doku.

### 4. SQL

- `admin_social_collabs`: `admin_pflicht()`, `search_path = public, pg_temp`, EXECUTE nur
  `authenticated` (nicht `anon`/`PUBLIC`), `SECURITY DEFINER`, wiederholbar (`IF NOT EXISTS` /
  `DROP CONSTRAINT IF EXISTS` / `CREATE OR REPLACE`).
- Status nur `vorschlag|freigegeben|bereit` → kein Schreiben bei `wird_gepostet`.
- M7: Handle höchstens zweimal in `tag ± 7`, Status nicht in verworfen/verfallen/fehler.
- CHECK `cardinality ≤ 3` + Handle-Muster; Route/`collabsPruefen` normalisiert auf dieselben
  Kleinbuchstaben-Handles ohne `@`.

### 5. Admin-Verhalten (Collabs / Häuser)

- `haeuserJePost`: Fehler → `{}`, Seite bleibt nutzbar.
- Collab-Speicherung ändert keinen Post in `wird_gepostet` (SQL `gesperrt`).
- UI zeigt Markierungs-Hinweis und Collab-Häkchen; Speichern ohne Freigabe-Rücksetzen (Plan).

### 6. Captions / Hashtags (soweit IG)

- Regeltext, `max_erwaehnungen` in der Modelleingabe und `handles_max` (Feed 3 / sonst 5) passen
  zusammen; Tests in `test_social.py`.
- `#visitduesseldorf` immer erster Zusatz, Gesamtgrenze 8 (`social_hashtags.py`).

### 7. Plattformregeln / Spam

- Innerhalb Meta-Limits (≤ 3 Collabs, Caption-@ weit unter 20, 1 Tag/Folie). 7-Tage-Collab-Deckel
  und manuelle Collabs (kein Automatismus) mindern Spam-Risiko. Kein Befund jenseits Hinweis 5.

## pushfähig: ja

Vor Live/Merge: `database/social_erwaehnungen_2026-12-18.sql` im DDA-Projekt ausführen (sonst
Admin-GET rot). Befund 1 (Facebook-@) vor oder kurz nach dem Merge nachziehen; kein
Doppelpost-/E10-Blocker.
