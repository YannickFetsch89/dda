# Plan: Erwähnungen, Markierungen und Collabs in Social-Posts

Stand 18.12.2026 · Social-Sitzung · **Entwurf, wartet auf Freigabe durch den Auftraggeber**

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
