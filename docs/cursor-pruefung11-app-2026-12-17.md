# Cursor-Prüfung 11: Öffentliche Lösch-URL `/konto-loeschen` (17.12.2026)

Grundlage: `docs/store-auftritt-2026-12-16.md` Abschnitt 8 (Google Play Data safety / Lösch-URL);
Google-Anforderungen (App-/Anbietername, Schritte, gelöschte vs. behaltene Daten, ohne Anmeldung/App).  
Branch `claude/fork-app-885097` (Tip `bb08d92`), Diff
`git diff 5cade5e origin/claude/fork-app-885097 -- web` (relevant: `web/app/konto-loeschen/page.tsx` neu,
Link in `web/app/datenschutz/konto-abschnitt.tsx`). Kein Code geändert.

Selbst nachvollzogen: Seite und Datenschutz-Link gegen `konto-bereich.tsx` / `api/konto/loeschen/route.ts`,
Fremdschlüssel in `database/auth_rollen.sql`, `konten_2026-11-16.sql`, `push_2026-12-15.sql`, Fristen in
`datenschutz/page.tsx` §3, `konto-abschnitt.tsx`, `app-abschnitt.tsx`; Erreichbarkeit über `proxy.ts`,
`ROBOTS_GESPERRT`, Layout-`ROBOTS_INDEX`, Konto-Hinweis, App-Brücke, Tab-`PROFIL_PFADE`; Restbestände
Newsletter / Event melden / Push ohne Konto / Admin-Protokoll.

## 1. Aussagen vs. Code und Datenschutzerklärung

| Aussage der Seite | Befund |
|---|---|
| App/Anbieter „dies.das.düsseldorf“, Rocktician e. K., Yannick Fetsch | Stimmt mit Impressum überein |
| Weg: anmelden → Profil → „Konto und Sicherheit“ → „Konto löschen“, Passwort + „LÖSCHEN“ | Stimmt: `mein-bereich.tsx` / `konto-nav.tsx` Label, `EinstellungenSeite` unten `KontoLoeschen`, API prüft `bestaetigung === "LÖSCHEN"` und Passwort (`loeschen/route.ts:20–26`) |
| Sofort gelöscht: Mail, Passwort, Anmeldeprotokoll | Stimmt: zuerst `konto_protokoll_loeschen`, dann `auth.admin.deleteUser` |
| Profil/Merkliste/Interessen/Einwilligungen | Stimmt: `profiles` → `auth.users` ON DELETE CASCADE; `merkliste`, `einwilligungen`, `praeferenzen` CASCADE |
| Geräte mit Konto (`push_geraete.nutzer_id`) | Stimmt: `ON DELETE CASCADE` in `push_2026-12-15.sql:27` – ganze Gerätezeile weg |
| Sicherungen 7 Tage, Server-Logs 30 Tage, Firebase 180 Tage | Fristen wie in `konto-abschnitt` / §3 / `app-abschnitt`; Firebase-Formulierung etwas unscharf (Befund 3) |
| Newsletter bleibt, Abmeldelink | Stimmt; nicht an `profiles` gebunden |

**Lücke gelöschte Daten:** Seite nennt „Vornamen“, nicht den **Nachnamen** (Pflichtfeld laut `konto-abschnitt` Tabelle
„Name und Geburtsdatum“, Store §8 „Name“). → Befund 1.

## 2. Was beim Löschen bleibt und genannt werden müsste

- **Newsletter:** korrekt unter „Was bleibt“.
- **Event melden** (`event_meldungen`, nur Kontakt-Mail, kein `nutzer_id`): bleibt bis zu sechs Monate nach dem
  Event-Tag (`datenschutz/page.tsx` §12) – auf der Lösch-Seite **nicht** genannt. → Befund 2.
- **Geräte nur für Wochenend-Tipps ohne Konto** (`push_geraete` mit `nutzer_id IS NULL`): bleiben nach Kontolöschung
  unberührt; nur konto-gebundene Zeilen CASCADE. Nicht genannt. → Befund 2.
- **Admin-Protokoll** (`admin_protokoll.admin_id`): Admin-Akteure, keine Endnutzer-Kontodaten – Nennung nicht nötig.
- **Lokale Merkliste/Einstellungen:** korrekt genannt.

## 3. Erreichbarkeit ohne Anmeldung, Indexierung, `/konto…`-Regeln

- Eigene Route `web/app/konto-loeschen/page.tsx`, kein `KontoHuelle`, keine API-Auth – öffentlich.
- `proxy.ts`: keine Auth-Sperre für `/konto…` (nur Admin-Zweig); Pfad läuft durch.
- `ROBOTS_GESPERRT`: kein Eintrag zu `/konto-loeschen`; Layout setzt `ROBOTS_INDEX`; Seite setzt Canonical, kein
  `noindex` → crawl- und indexierbar. Nicht in der Sitemap nötig (Link aus Datenschutz reicht).
- Tab-Leiste: `/konto-loeschen` weder in `PROFIL_PFADE` noch unter `/konto/` → Profil-Tab nicht fälschlich aktiv.
- App-Brücke: eigene Origin bleibt in der WebView; kein Ausschluss dieses Pfads.
- Konto-Hinweis: `kontoHinweisZiel` behandelt alles mit Präfix `/konto` (ohne Slash) wie Konto-Bereich →
  `/konto-loeschen` fällt auf `weiter=/konto` zurück (Befund 4, nur UX).

## 4. Zusage „spätestens innerhalb eines Monats“

Art. 12 Abs. 3 DSGVO: unverzüglich, längstens ein Monat (Verlängerung um zwei Monate mit Mitteilung möglich).
Die Formulierung für die **Mail-Anfrage** („in der Regel innerhalb weniger Tage, spätestens innerhalb eines Monats“)
ist sachlich und nutzerfreundlich; keine Beanstandung.

## 5. Sonstiges gegen Deploy

Keine kritischen Code-/Sicherheitsfehler. Zwei mittel-Befunde betreffen die von Google verlangte Vollständigkeit
der Lösch-/Aufbewahrungsangaben – vor Eintrag der URL in der Play Console und vor Deploy der Seite als
offizielle Lösch-URL sollten sie im Text nachgezogen werden. Firebase-Wording und Konto-Hinweis-Präfix sind gering.

---

## Befunde

### 1. mittel · `web/app/konto-loeschen/page.tsx:48` · Nachname fehlt in „Was gelöscht wird“

Ursache: Bullet nennt „deinen Vornamen, dein Geburtsdatum …“; Pflichtangaben laut Datenschutz sind Vor- und
Nachname. Store §8 spricht von „Name“.

Vorschlag: Formulieren z. B. „deinen Vor- und Nachnamen, dein Geburtsdatum und deine Angaben zu Interessen“.

### 2. mittel · `web/app/konto-loeschen/page.tsx:54–76` · Restbestände Event melden / Tipps ohne Konto

Ursache: Google verlangt, was behalten wird. Newsletter ist genannt; „Event melden“ (Kontakt bis ~6 Monate nach
Event-Tag, §12) und Gerätezeilen nur für Wochenend-Tipps ohne Konto fehlen.

Vorschlag: Zwei kurze Bullets unter „Was bleibt“, an Datenschutz angelehnt (Event melden: Frist + Hinweis auf
Löschung per Mail; Tipps ohne Konto: Abschalten in der App unter Mitteilungen).

### 3. gering · `web/app/konto-loeschen/page.tsx:72–74` · Firebase „abgemeldet“

Ursache: Kontolöschung löscht die DB-Zeile per CASCADE, ruft aber nicht `deleteToken` auf (das macht die App beim
Alles-aus). `app-abschnitt.tsx` spricht präziser von „nach einer Löschanforderung“ / 180 Tagen.

Vorschlag: Wording an den App-Abschnitt anlehnen („nach einer Löschanforderung … innerhalb von 180 Tagen“).

### 4. gering · `web/lib/konto-hinweis.ts:29` · Präfix `/konto` trifft `/konto-loeschen`

Ursache: `pfad.startsWith("/konto")` ohne Trailing-Slash; Rückkehr nach dem Hinweis geht auf `/konto` statt zur
Lösch-Seite.

Vorschlag: Prüfung auf `/konto` bzw. `/konto/` (exakt oder mit Slash), analog zur Tab-Logik.

---

## Fazit

**deploybereit: nein** – erst Befunde 1 und 2 im Seitentext (Nachname; Event melden + Tipps ohne Konto) nachziehen.
Dann erneut kurz prüfen; 3 und 4 optional mitziehen. Weg, API, CASCADE und Fristen 7/30/180 Tage stimmen;
Seite ist ohne Anmeldung erreichbar und indexierbar; Art.-12-Monatsfrist ist in Ordnung.

## Einarbeitung (Claude, 17.12.2026)

| Nr. | Schwere | Entscheidung |
|---|---|---|
| 1 | mittel | Angenommen: „deinen Vor- und Nachnamen, dein Geburtsdatum …“ (`web/app/konto-loeschen/page.tsx`). |
| 2 | mittel | Angenommen: zwei Punkte unter „Was bleibt“ – Event melden (sechs Monate nach dem letzten Event-Tag, frühere Löschung per Mail, wie Datenschutz §12) und Wochenend-Tipps ohne Konto (Abschalten unter „Mitteilungen“, sonst nach 90 Tagen ohne Öffnen, wie Abschnitt „App“). |
| 3 | gering | Angenommen: Firebase wie im Abschnitt „App“ – App bittet beim Abschalten aller Mitteilungen um Löschung, Google entfernt nach einer Löschanforderung innerhalb von 180 Tagen. |
| 4 | gering | Angenommen: `kontoHinweisZiel` erkennt nur `/konto`, `/konto/…`, `/konto?…` als Konto-Bereich; Test für `/konto-loeschen` ergänzt (`web/tests/konto-hinweis.test.ts`). |

**Nachprüfung (Prompt):** Prüfe `git diff bb08d92 origin/claude/fork-app-885097 -- web` gegen die Befunde 1–4 dieses
Berichts. Sind alle vier sauber umgesetzt und stimmen die neuen Aussagen mit `web/app/datenschutz/page.tsx` (Event melden)
und `web/app/datenschutz/app-abschnitt.tsx` (Speicherdauer, Firebase) überein? Ergebnis als Abschnitt „Nachprüfung“ in
diesem Bericht, am Ende „deploybereit: ja/nein“.

## Nachprüfung (Cursor, 17.12.2026)

Diff: `git diff bb08d92 origin/claude/fork-app-885097 -- web` (Commit `dea176c`). Geprüft: `konto-loeschen/page.tsx`,
`konto-hinweis.ts`, `konto-hinweis.test.ts` gegen Datenschutz §12 und App-Abschnitt Speicherdauer/Firebase;
`AUFRAEUMEN_TAGE = 90` in `pipeline/push_versand.py`.

| Befund | Umsetzung | Stimmt mit Datenschutz/Code? |
|---|---|---|
| 1 Nachname | „deinen Vor- und Nachnamen, dein Geburtsdatum …“ | ja |
| 2 Event melden | sechs Monate nach dem (letzten) Event-Tag; veröffentlichtes Event ohne Kontaktdaten; frühere Löschung per Mail | ja, wie `page.tsx` §12 (ohne den Betriebszusatz „läuft alle paar Tage“ – unerheblich) |
| 2 Tipps ohne Konto | Abschalten unter „Mitteilungen“; sonst spätestens nach 90 Tagen ohne App-Öffnung | ja, wie `app-abschnitt` / `AUFRAEUMEN_TAGE` |
| 3 Firebase | App bittet beim Alles-aus um Löschung; Google nach Löschanforderung innerhalb 180 Tagen | ja, wie `app-abschnitt` |
| 4 Konto-Hinweis | `imKonto` nur `/konto`, `/konto/…`, `/konto?…`; Test deckt `/konto-loeschen` → `weiter=/konto-loeschen` | ja |

Keine neuen Befunde. Diff enthält neben der Lösch-Seite keine weiteren web-Änderungen, die gegen den Deploy sprechen.

**deploybereit: ja**

