# Plan: Erwähnungen, Markierungen und Collabs in Social-Posts

Stand 18.12.2026 · Social-Sitzung · **freigegeben 18.12.2026 (M1–M9), gebaut, SQL ausgeführt, Cursor-Prüfung „pushfähig: ja“, live**

Ergänzt `docs/plan-social-2026-11-25.md` (E15 und Zeile „später“ in Abschnitt 7). Dort bleibt alles gültig, was hier
nicht geändert wird.

## 1. Ausgangslage

- **Erlaubt ist heute (E15):** @-Erwähnungen in der Instagram-Caption, nur Handles aus `orte.instagram`, höchstens 3 je
  Post. Facebook ohne Erwähnungen. Die Prüfung steht in `pipeline/social.py` (`HANDLE`, Prüfung „@-Erwähnung nicht aus
  den Orten“), die Regel für Claude in `REGELN`.
- **Warum es trotzdem kaum Erwähnungen gibt:** `orte.instagram` ist fast leer. Die Handles sammelt die Orte-Sitzung
  (Briefing vom 16.12., eigener Plan). Ohne Handles helfen neue Regeln nichts.
- **Noch nicht gebaut:** Markierungen im Bild (`user_tags`), Mitwirkende (`collaborators`), Standort (`location_id`).
- **Links:** Instagram macht Links in Captions nicht klickbar, das bleibt „Link in Bio“ (E14). Facebook verlinkt schon
  heute auf unsere Event-Seiten (E8).

## 2. Was Meta über die Schnittstelle erlaubt (Meta-Doku, vor dem Bau gegen die aktuelle Version prüfen)

| Funktion | Feed-Einzelbild | Karussell | Reel | Story |
|---|---|---|---|---|
| @-Erwähnung in der Caption | ja | ja | ja | – (keine Caption) |
| `user_tags` (Markierung im Bild) | ja, mit x/y | ja, je Folie mit x/y | ja, nur Namen | ja, seit 09.07.2025, x/y optional |
| `collaborators` (Einladung als Mitwirkende) | ja | ja | ja | nein |
| `location_id` (Standort) | ja | ja, nur am Karussell selbst | ja | nein (Sticker gehen nicht) |

- Mitwirkende: höchstens 3 laut Referenz (eine andere Doku-Seite nennt 5). Die Eingeladenen müssen in der App annehmen,
  erst dann erscheint der Post auch in deren Profil.
- Standort: braucht die ID einer Facebook-Seite mit Ortsangaben (Pages-Suche, eventuell eigene Freischaltung nötig).
- Facebook-Seiten-Beiträge: Erwähnungen anderer Seiten im Text sind über die Schnittstelle nicht verlässlich möglich.

Quellen: [IG User Media](https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media/),
[Content Publishing](https://developers.facebook.com/docs/instagram-platform/content-publishing/),
[Collaborators](https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-media/collaborators).

## 3. Entscheidungen (Vorschlag, zur Freigabe)

| Nr. | Frage | Vorschlag |
|---|---|---|
| M1 | Woher dürfen Handles kommen? | (a) `orte.instagram` wie bisher; (b) **neu:** ein Handle, den der Auftraggeber im Admin beim Post von Hand ergänzt (z. B. Veranstalter-Kollektiv, Künstler, Partner). Nie aus Texten der Quellen oder von Claude erfunden. |
| M2 | Prüfung jedes Handles | Vor dem Posten fragt der Takt über Business Discovery, ob das Profil existiert. Unbekannte oder private Profile fallen still heraus; der Admin zeigt einen Hinweis. Das Muster `^[A-Za-z0-9._]{1,30}$` bleibt. |
| M3 | Erwähnungen in der Caption | Höchstens **3** bei Einzeltipp, höchstens **5** bei Karussell und Reel (bis zu 8 Events). Kein Erwähnungsblock am Ende, nur dort, wo das Haus im Text vorkommt. Facebook weiter ohne Erwähnungen. |
| M4 | Markierung im Bild (`user_tags`) | **Automatisch:** Jede Event-Folie markiert das Haus des Events (Position unten Mitte, wo die Ortszeile steht). Titel- und Schlussfolie ohne. Gilt für Feed, Karussell, Reel und **auch für die automatischen Stories**: Häuser sehen die Markierung und teilen Stories oft. |
| M5 | Collabs (`collaborators`) | **Nur von Hand:** Im Admin bei der Freigabe ein Häkchen je Handle, höchstens 3. Kein Automatismus, weil eine Einladung eine Anfrage an Dritte ist. Vorschlag im Admin: die Häuser der Events, Häkchen standardmäßig aus. |
| M6 | Standort (`location_id`) | **Später.** Braucht Seiten-IDs je Ort und eventuell eine Meta-Freischaltung. Eigener kleiner Schritt nach M1–M5. |
| M7 | Grenzen gegen Spam-Eindruck | Je Post höchstens 5 Erwähnungen + Markierungen verschiedener Profile in der Caption; Markierungen je Folie höchstens 1. Kein Profil öfter als zweimal in 7 Tagen als Mitwirkende eingeladen. |
| M8 | Werbung | Erwähnen, Markieren und Einladen ohne Bezahlung braucht keine Werbekennzeichnung (wie A6). Zahlt ein Haus, gilt das nicht, dann eigene Kennzeichnung (Instagram-„Bezahlte Partnerschaft“ geht nur in der App). |
| M9 | Hashtags | Feste Liste bleibt. **Neu in die Liste:** `#visitduesseldorf` (Visit Düsseldorf teilt Beiträge mit diesem Tag). |

## 4. Schritte (nach Freigabe)

Stand 18.12.: Schritte 1–6 gebaut (Branch `claude/fork-social-c49f76`), Schritt 7 offen. Abweichungen beim Bau siehe
Abschnitt 6 (Historie).

1. **Plan anpassen:** E15 im Hauptplan auf diesen Plan verweisen, Regel in `CLAUDE.md` („@-Erwähnungen nur aus
   `orte.instagram`“) anpassen, Prompt für die Cursor-Prüfung anhängen.
2. **Datenbank:** `social_posts.erwaehnungen` (Handles von Hand, M1) und `social_posts.collabs` (angehakte Handles, M5);
   SQL-Datei mit Kontrollblock, führt der Auftraggeber aus.
3. **Caption:** `pipeline/social.py` – Quellen (a)+(b), Grenzen M3/M7, Regeltext für Claude, Tests.
4. **Takt:** `web/lib/social/takt.ts` – `user_tags` je Folie (M4), `collaborators` (M5), Business-Discovery-Prüfung (M2)
   mit Zwischenspeicher; ein Fehler bei Markierungen darf den Post nicht verhindern (dann ohne Markierung posten und im
   Admin vermerken). Tests.
5. **Admin:** Feld „Weitere Erwähnungen“ und Collab-Häkchen beim Post; Anzeige, welche Handles geprüft und welche
   herausgefallen sind.
6. **Hashtag** `#visitduesseldorf` in `pipeline/social_hashtags.py` (M9).
7. **Cursor-Prüfung**, Befunde einarbeiten, dann Merge nach OK.
8. **Abnahme:** ein Karussell mit mindestens 2 markierten Häusern und 1 Collab-Einladung; prüfen, dass Markierungen und
   Einladung in der App ankommen.

## 5. Abhängigkeit

Ohne Handles in `orte.instagram` greifen nur M1(b) und M9. Die Orte-Sitzung liefert die Handles (eigener Plan). Schritte
1–7 können parallel laufen; sichtbar wird der Nutzen, sobald die ersten Handles bestätigt sind.

## 6. Historie

- 18.12.2026: Entwurf (Social-Sitzung), Anlass: Wunsch des Auftraggebers nach mehr Verlinkungen, Mentions und Collabs.
- 18.12.2026: M1–M9 vom Auftraggeber freigegeben. Gebaut:
  - `database/social_erwaehnungen_2026-12-18.sql`: Spalte `social_posts.collabs` (höchstens 3) und
    `admin_social_collabs` mit der 7-Tage-Grenze aus M7 (ein Profil höchstens zweimal). Führt der Auftraggeber aus.
  - `pipeline/social.py`: `handles_max` (Einzeltipp 3, sonst 5), `max_erwaehnungen` in der Eingabe für Claude, neue
    Regel „im Text erwähnen, kein Block am Ende“. `pipeline/social_hashtags.py`: `#visitduesseldorf` immer als erster
    Zusatz (Gesamtzahl bleibt 8).
  - `web/lib/social/takt.ts` + `meta.ts` + `takt-db.ts`: Markierungen je Folie (unten Mitte), Reel mit Namen, Stories
    mit Markierung, Mitwirkende an Feed-Bild, Karussell und Reel. Die Handles liest der Takt beim Posten frisch aus
    `orte.instagram`.
  - Admin: „Markiert im Bild“ und Collab-Häkchen je Post (Speichern ohne Rücksetzen der Freigabe), höchstens 5
    Erwähnungen in von Hand bearbeiteten Instagram-Texten. Tests: `web/tests/social-markierungen.test.ts`,
    `tests/test_social.py`.
- **Abweichungen beim Bau (zur Bestätigung):**
  - **M1(b) ohne eigene Spalte:** Weitere Erwähnungen schreibt der Auftraggeber direkt in den Instagram-Text; die
    Admin-Prüfung lässt sie zu (höchstens 5). Eine Spalte `erwaehnungen` (Schritt 2) braucht es deshalb nicht.
    Weitere Profile für Collabs trägt das Feld „weiteres Profil“ ein.
  - **M2 ohne Vorab-Abfrage über Business Discovery:** Business Discovery kennt nur Business- und Creator-Konten.
    Private Konten von Künstlern oder Kollektiven würden fälschlich herausfallen. Stattdessen: Lehnt Meta einen
    Container wegen Markierungen oder Mitwirkenden ab (klare Fehlerantwort, kein Token-, Limit- oder Netzfehler), legt
    der Takt denselben Container einmal ohne Zusatz an. Der Post geht raus, der Admin zeigt „Ohne Markierungen/Collabs
    gepostet: …“. Container anlegen veröffentlicht nichts, ein doppelter Post ist so ausgeschlossen. Lehnt Meta erst
    beim Verarbeiten ab (Status ERROR), wird der Post wie bisher „fehler“; dann den Handle prüfen.
  - **M3 im Admin:** Von Hand bearbeitete Texte prüft der Admin mit höchstens 5 Erwähnungen, unabhängig vom Format
    (die Route kennt beim Speichern das Format nicht); der Job prüft den Einzeltipp weiter mit 3.

- 18.12.2026: SQL vom Auftraggeber ausgeführt (alle Kontrollzeilen „ok“). Cursor-Prüfung
  `docs/cursor-pruefung-social-erwaehnungen-2026-12-18.md`: pushfähig ja. Befunde:
  - 1 (Facebook-@ nur per Prompt): behoben. Job-Prüfung und Admin lehnen fremde @-Erwähnungen im Facebook-Text ab.
  - 2 (Admin ohne SQL): erledigt, SQL ist ausgeführt. `select("*")` bricht ohne die Spalte auch nicht.
  - 3 (Ablehnung verwirft Markierungen und Collabs zusammen): bewusst belassen (Abweichung M2).
  - 4 (Einzeltipp im Admin bis 5): behoben. Der Admin prüft jetzt je Format: Einzeltipp 3, sonst 5. Damit entfällt die
    Abweichung M3.
  - 5 (viele Story-Markierungen): beobachten; bei Bedarf Story-Markierungen hinter einen Schalter.
- 18.12.2026: Abweichungen M1(b) und M2 vom Auftraggeber mit dem Push-Auftrag angenommen.

---

## Anhang A: Prompt für die Cursor-Prüfung

> Prüfe im Repo `YannickFetsch89/dda`, Branch `claude/fork-social-c49f76`, die Umsetzung von
> `docs/plan-social-erwaehnungen-2026-12-18.md` (Erwähnungen, Markierungen, Collabs). Lies zuerst den Plan
> (Abschnitte 2–4 und die Abweichungen in Abschnitt 6) und E10/E15 in `docs/plan-social-2026-11-25.md`.
> Geänderte Dateien: `database/social_erwaehnungen_2026-12-18.sql`, `pipeline/social.py`, `pipeline/social_hashtags.py`,
> `web/lib/social/takt.ts`, `web/lib/social/meta.ts`, `web/lib/social/takt-db.ts`, `web/lib/admin/social.ts`,
> `web/app/api/admin/social/route.ts`, `web/app/admin/social/liste.tsx`, Tests `web/tests/social-markierungen.test.ts`
> und `tests/test_social.py`.
>
> Bitte prüfe besonders:
> 1. **Kein Doppelpost:** Kann der Ausweich „Container ohne Markierungen/Mitwirkende neu anlegen“ (`mitZusatz` in
>    `takt.ts`) jemals nach einem Veröffentlichen-Aufruf greifen oder bei einer Antwort ohne Ergebnis (Zeitüberschreitung)?
>    Bleiben die Regeln aus E10 (gespeicherte Container-/Media-IDs, `unklar`, Abgleich) unverändert?
> 2. **Meta-Schnittstelle:** Stimmen Feldnamen und Format von `user_tags` (Bild mit x/y, Karussell-Teil, Story,
>    Reel nur Namen) und `collaborators` (Einzelbild, Karussell-Eltern, Reel; nicht Story, nicht Karussell-Teil) mit
>    der aktuellen Graph-API-Doku (v27.0) überein? Ist JSON im Formularfeld richtig?
> 3. **Zuordnung Folie → Bild:** Gehören `p.bilder[n]` und `p.folien[n]` bei Karussell und Story immer zusammen (auch
>    bei ausgelassenen Story-Folien und beim Reel, dessen Folien vom Karussell stammen)?
> 4. **SQL:** Ist `admin_social_collabs` sicher (admin_pflicht, search_path, Rechte nur authenticated), wiederholbar,
>    und hält die 7-Tage-Grenze (M7)? Passt die CHECK-Regel zu den Werten, die die Route schickt?
> 5. **Admin:** Lädt die Seite auch, wenn `orte`/`events` nicht lesbar sind oder das SQL noch fehlt? Kann die
>    Collab-Speicherung einen Post in `wird_gepostet` verändern?
> 6. **Captions:** Passen Regeltext, `max_erwaehnungen` und Prüfung (Einzeltipp 3, sonst 5) zusammen? Bleibt Facebook
>    ohne Erwähnungen?
> 7. **Plattformregeln:** Wirkt etwas davon wie Spam (Anzahl Markierungen, Einladungen) im Sinne der Meta-Richtlinien?
>
> Antworte mit Befunden (Schwere hoch/mittel/niedrig, Datei:Zeile, Vorschlag) und am Ende „pushfähig: ja/nein“.
> Lege den Bericht als `docs/cursor-pruefung-social-erwaehnungen-2026-12-18.md` ab.
