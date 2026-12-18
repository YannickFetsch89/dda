# Plan: Instagram-Handles der Häuser in `orte.instagram` (16.12.2026)

Status: **freigegeben 16.12.2026** (F1–F6 beantwortet, Abschnitt 5); Cursor-Prüfung „freigabefähig: ja“, Befunde
eingearbeitet (Abschnitt 10); Nachprüfung des kompletten Plans „freigabefähig: ja“, Punkte A–D eingearbeitet.
Schritt 0 gebaut (16.12., nicht gepusht): `scraper/orte/instagram_abgleich.py --test`, Workflow
`.github/workflows/instagram-handles.yml`; Cursor-Prüfung vor dem Push: `docs/cursor-auftrag-instagram-schritt0-2026-12-16.md`.
Auftrag: Auftraggeber über die Social-Sitzung (Briefing im Notizordner, 16.12.2026): „Wir müssen viel mehr mit
Verlinkungen, Collabs und Mentions arbeiten. Dafür brauchen wir für jeden Veranstalter das Instagram-Handle …“
Nutzung der Handles (Erwähnungen, später Markierungen und Collabs): Social-Sitzung, `docs/handoff/social.md`,
Social-Plan E15.

## 1. Ziel

Für jedes Haus, das wir zeigen, steht das richtige Instagram-Handle in `orte.instagram`. Social nutzt es dann ohne
weitere Änderung: `web/app/api/intern/social-auswahl/route.ts` liest `orte.instagram` über `events.ort_id`
(`handleAus`, `web/lib/social/konfig.ts`, nimmt Handle oder Profil-Link), `pipeline/social.py` erlaubt in Captions nur
diese Handles, höchstens 3. Der Admin kann das Feld schon heute von Hand pflegen (Ortsseite → Bearbeiten → „Instagram“).

Grundsatz: Ein falsches Handle ist schlimmer als keins (wir würden fremde Konten erwähnen). Deshalb sammelt die Maschine
nur **Kandidaten**; übernommen wird nach Bestätigung im Admin (Ausnahme nur nach F3).

## 2. Bestand (gezählt 16.12.2026, nur gelesen)

- `orte`: 2.572 Zeilen, `instagram` **überall leer**.
- Kommende Events: 5.035, davon **2.115 ohne `ort_id`** (42 %).
- **135 Orte haben kommende Events** (113 Spielstätten, 12 Clubs, 7 Kneipen, 3 Restaurants/Cafés); 108 davon mit
  `webseite`. Die 61 Orte mit ≥ 10 Events tragen 2.702 der 2.920 zugeordneten Events (93 %), die 34 mit ≥ 20 noch 2.318.
  Spitze: Kunsthalle (196), Apollo Varieté (134), Kunstpalast (128), Theater an der Kö, KaBARett FLiN, Opernhaus,
  Schloss Benrath, Kom(m)ödchen, Savoy, Comedy Club …
- Ohne `webseite` u. a. das Schauspielhaus (Großes Haus) und das Theater an der Luegallee – dort lässt sich die Domain aus
  der Quelle unserer eigenen Haus-Scraper ableiten (`events.quelle_url`, z. B. dhaus.de).
- Guide-Orte (aktiv, ohne Spielplätze): 870, davon 728 mit `webseite` – Restaurants, Cafés, Kneipen, Clubs.
- Häufigste Orte **ohne** `ort_id`: Treffpunkte von Stadtführungen (Neanderkirche, Schlossturm, U-Bahnhöfe), aber auch
  echte Häuser: Rheinisches Landestheater (125), KAI 10 (112), Theater am Schlachthof (65). Lücken der Ortszuordnung –
  nicht Teil dieses Plans, aber wichtig für die Wirkung (siehe 7).

## 3. Machbarkeit (Stichprobe 16.12.2026)

**Website der Häuser:** 15 zufällige Häuser aus den Top 60, nur die Startseite (robots.txt geprüft, 2 s Pause):
**9 Treffer** (z. B. `tanzhausnrw`, `duesseldorfer.schauspielhaus`, `kommoedchen_duesseldorf`, `apollovariete`,
`aquazooduesseldorf`, `stadtbuechereien_duesseldorf`). Ohne Treffer u. a. Tonhalle, NRW-Forum, KIT, kleine
Stadtbüchereien (Link evtl. per JavaScript, im Impressum oder gar nicht). Schleuse Zwei lieferte **zwei** Handles
(`bilkerbunker`, `schleuse_zwei`) – mehrere Kandidaten sind normal. Erwartung mit Unterseiten (Kontakt/Impressum):
~70 % automatisch gefunden, Rest von Hand.

**Meta Business Discovery** (offizielle Graph-API: Name, Website, Follower eines Business-/Creator-Kontos per
Benutzername): **noch nicht getestet** – die lokale `secrets/meta.env` ist seit dem Neuaufsetzen leer, der Token steht
nur als GitHub-Secret (`META_TOKEN`, `META_IG_ID`). Laut Meta-Doku braucht der Abruf `instagram_basic`,
`pages_read_engagement` **und `instagram_manage_insights`** (bei Rolle über Business Manager zusätzlich `ads_read`). Die
ersten drei ohne Insights hat unser Systembenutzer-Token (`tools/meta_pruefen.py`, `PFLICHT_RECHTE`);
**`instagram_manage_insights` fehlt dort voraussichtlich** (Cursor-Befund 1). Schritt 0 liest deshalb zuerst die
Rechte des vorhandenen Tokens aus und testet den Abgleich; nur wenn das Recht wirklich fehlt, ergänzt der Auftraggeber
es beim Systembenutzer-Token im Business Manager und setzt das GitHub-Secret `META_TOKEN` neu (Anleitung kommt mit dem
Ergebnis), dann folgt ein zweiter Test (Nachprüfung A). Risiko: Für fremde Konten könnte Meta später „Advanced Access“ (App-Prüfung) verlangen – Schritt 0 klärt das;
kein Blocker, der Plan läuft notfalls ohne Abgleich (alles „prüfen“). Private Konten liefert die API nicht (dann „prüfen“).

**Instagram selbst wird nicht abgerufen** (Nutzungsbedingungen verbieten Scraping, Sperrgefahr für unser Konto).

## 4. Vorgehen

### 4.1 Kandidaten sammeln – `scraper/orte/instagram_handles.py` (neu)
- Reihenfolge: Orte nach Zahl kommender Events (absteigend), dann übrige nach F1.
- Website: `orte.webseite`; fehlt sie, die häufigste Domain aus `events.quelle_url` des Orts, **nur** wenn sie in einer
  festen **Allowlist** (Host → Haus-Scraper, gepflegt im Modul, nur Tier-2/3-Quellen aus `main.py` `QUELLEN`) steht.
  Tier-1-Hosts und Ticketshops sind **hart gesperrt** (Rausgegangen, Ticketmaster, visitduesseldorf, AllEvents, Meetup,
  PRINZ, Stagedates, Kulturportal, RA, Eventim, neanderticket …). Die Sperrliste im Code ist **vollständig**: alle
  Tier-1-Hosts aus `QUELLEN` plus alle Anbieter aus `scraper/utils/ticket_link.py` (`ANBIETER`, z. B. Reservix,
  ADticket, pretix, Live Nation, ticket.io …; Nachprüfung B). Hosts werden normalisiert (`www.` weg, nur Host).
  Nicht in der Allowlist → keine Ableitung, Ort geht in die Handarbeit (Cursor-Befund 2).
- Abruf: Startseite; ohne Treffer bis zu 2 Unterseiten, deren Link „Kontakt“, „Impressum“, „Social“ o. Ä. heißt.
  Scraping-Regeln aus CLAUDE.md: robots.txt, ≥ 2 s je Anfrage und Domain, realistischer User-Agent, Backoff bei 429.
  Kein Playwright (JavaScript-Seiten bleiben ohne Treffer → Handarbeit).
- Auslesen: Links `instagram.com/<handle>` mit **eigenem Extraktor** (`profil_links` in `scraper/orte/clubs_profil.py`
  nur als Vorbild, nicht 1:1 – er liefert auch RA-Links und filtert nichts; Cursor-Befund 4): ohne `/p/`, `/reel/`,
  `/reels/`, `/explore`, `/stories`, `/tv`, `/accounts`, ohne unser eigenes Konto; Handle-Muster `^[A-Za-z0-9._]{1,30}$`
  wie Social. Hosts `instagram.com`, `www.`, `m.` gelten; `l.instagram.com` (Weiterleitung) wird verworfen, nicht
  verfolgt; bei `instagram.com/_u/<handle>` zählt das zweite Pfadsegment; Query und Fragment werden ignoriert.
  Gespeichert wird das Handle **kleingeschrieben** (Instagram unterscheidet nicht; Nachprüfung C). Derselbe
  `_u`-Schutz kommt in die Normalisierung im Admin (4.4).
  Mehrere Handles → alle als Kandidaten (häufigstes/Footer zuerst).
- Ein Handle bei mehreren Orten (z. B. alle Stadtbüchereien → `stadtbuechereien_duesseldorf`) ist erlaubt, aber nur
  als Rückfall (F6): Hat ein Haus ein **eigenes** Konto, geht dieses vor. Der Bericht fasst Orte mit gleichem Handle zu
  einer **Gruppe** zusammen und zeigt je Gruppe, wie viele Häuser ein eigenes Konto haben. Haben die meisten ein eigenes,
  bekommen alle ihr eigenes (Häuser ohne eigenes bleiben leer oder bekommen nach Prüfung das übergeordnete); haben die
  meisten keins, bekommt die Gruppe das übergeordnete Konto. Entschieden wird bei der Bestätigung im Admin.

### 4.2 Abgleich – Meta Business Discovery
Je Kandidat ein Abruf: `username`, `name`, `website`, `followers_count`. Bewertung:
- **sicher:** die bei Instagram eingetragene Website hat dieselbe Domain wie die Website des Hauses;
- **wahrscheinlich:** Konto existiert, Link stand auf der eigenen Website, Domain fehlt oder weicht ab;
- **prüfen:** mehrere Kandidaten, Konto nicht abrufbar (privat/gelöscht/kein Business-Konto) oder Name passt nicht.
Rate-Limit der Graph-API großzügig (≈ 200 Abrufe je Stunde und Nutzer); der Job verteilt die Abrufe und bricht bei
Code 4/17/32 sauber ab. Läuft dort, wo der Token ist (F4).

### 4.3 Speichern – nur Kandidaten
`orte.extras.instagram_kandidaten = [{handle, quelle (Seite), bewertung, name, website, follower, datum}]`, höchstens 5.
Keine Schemaänderung. `orte.instagram` bleibt unberührt, außer nach F3. Ein verworfenes Handle merkt sich der Ort
(`extras.instagram_verworfen`), damit es nicht wiederkommt.

### 4.4 Admin – bestätigen
- Orte-Liste: Filter-Chip „Instagram prüfen“ (Kandidaten da, `instagram` leer); Cockpit-Aufgabe mit Anzahl
  (wie „Foto neu wählen“).
- Ortsseite, Abschnitt Stammdaten: Kandidaten mit Bewertung, Name/Follower aus dem Abgleich, Link zum Profil (öffnet
  Instagram im neuen Tab zum Ansehen), Knöpfe **Übernehmen** / **Verwerfen**; das Feld „Instagram“ bleibt frei editierbar.
- Schreiben über eine neue SQL-Funktion `admin_ort_instagram(p_id, p_aktion, p_handle)` (SECURITY DEFINER,
  `admin_pflicht()`, Protokoll in `admin_protokoll`) – SQL führt der Auftraggeber aus. „Übernehmen“ setzt
  `orte.instagram` und räumt die Kandidaten des Orts.
- Handle-Prüfung überall gleich (Cursor-Befund 3): die SQL-Funktion **und** das freie Stammdaten-Feld
  (`stammdatenPruefen` in `web/lib/admin/orte.ts`) normalisieren wie `handleAus` (Profil-Link → Handle, `@` weg) und
  speichern nur ein Handle nach `^[A-Za-z0-9._]{1,30}$`; anderes wird mit Fehlermeldung abgelehnt.

### 4.5 Wiederholen
Von Hand (F5); ein monatlicher Zeitplan erst nach Welle 2 (Nachprüfung D): neue Orte und Orte ohne Handle; vorhandene Handles per Business Discovery nachprüfen
(Konto weg/umbenannt → Hinweis im Admin, nicht still löschen).

## 5. Entscheidungen (bitte beantworten)

Antworten des Auftraggebers (16.12.2026): F1–F5 wie vorgeschlagen; F6 ja, mit Prüfung je Gruppe (siehe unten).

- **F1 Umfang:** (a) nur die 135 Häuser mit kommenden Events · (b) zusätzlich alle aktiven Guide-Orte (~730 mit Website,
  für Guide- und Magazin-Posts) · (c) (a) jetzt, (b) als zweite Welle. *Vorschlag: (c).* → **(c)**
- **F2 Fehlende Website:** Domain aus den Quellen unserer Haus-Scraper ableiten (4.1)? *Vorschlag: ja.* → **ja**
- **F3 Automatisch übernehmen:** Kandidaten mit Bewertung „sicher“ direkt nach `orte.instagram` schreiben (im Admin
  sichtbar und rücknehmbar) oder **alles** bestätigen? *Vorschlag: alles bestätigen in Welle 1 (~135, eine Stunde
  Arbeit); nach Erfahrung ggf. „sicher“ automatisch.* → **alles bestätigen**
- **F4 Wo läuft der Abgleich:** (a) GitHub-Workflow von Hand (Token liegt dort, nichts lokal) · (b) lokal mit
  ausgefüllter `secrets/meta.env`. *Vorschlag: (a)*, Sammeln und Abgleich in einem Lauf. → **(a)**
  Nachtrag 17.12.2026: (a) widerspricht Social-Plan E13 (Token nur auf dem Server, in keinem GitHub-Job). Der
  Auftraggeber hat eine **Ausnahme** für `instagram-handles.yml` freigegeben; Auflagen im Schutztest
  `web/tests/social-bildquellen.test.ts` (nur `workflow_dispatch`, `contents: read`, Token nur einmal als Umgebung,
  kein echo/printenv/set -x, Eingabe nie in der Shell-Zeile); in E13 vermerkt.
- **F5 Wiederholung:** monatlicher Zeitplan hinter Schalter `INSTAGRAM_HANDLES_AKTIV` oder nur von Hand?
  *Vorschlag: von Hand, Zeitplan nach Welle 2.* → **von Hand**
- **F6 Mehrere Häuser, ein Konto** (Stadtbüchereien, Theaterhaus mit mehreren Bühnen): zulassen. *Vorschlag: ja* – Social
  nennt ein Handle je Post ohnehin nur einmal. → **ja, aber je Gruppe prüfen, ob es Sinn ergibt:** Haben z. B. viele
  Stadtbüchereien ein eigenes Konto, nehmen wir diese; haben die meisten keins, nehmen wir das übergeordnete (4.1).

## 6. Schritte

0. **Test Business Discovery** über einen kleinen manuellen GitHub-Workflow (5 bekannte Handles, nichts schreiben) –
   klärt Rechte und Antwortfelder. Ablauf (Nachprüfung A): (1) Rechte des vorhandenen Tokens auslesen und den Abgleich
   testen; (2) nur bei fehlendem Recht ergänzt der Auftraggeber `instagram_manage_insights` am Token und setzt
   `META_TOKEN` neu; (3) erneut testen. Parallel kommt das Recht in `PFLICHT_RECHTE` von `tools/meta_pruefen.py`.
   Ein Fehler wegen „Advanced Access“ wird vom fehlenden Recht getrennt gemeldet. Geht der Abgleich nicht, läuft der
   Plan ohne ihn (alles „prüfen“).
   Hinweis: GitHub startet einen Workflow von Hand nur, wenn die Datei auf dem Hauptbranch liegt – Schritt 0 braucht
   also einen kleinen Push (nur die Workflow-Datei und das Prüfskript, schreibt nichts) nach OK.
1. Sammeln + Abgleich als Probe (nichts schreiben): Bericht je Ort (Kandidaten, Bewertung) als Artefakt des Laufs.
2. SQL `database/orte_instagram_<datum>.sql` (Admin-Funktion) – Auftraggeber führt aus.
3. Admin: Filter, Cockpit-Aufgabe, Kandidaten auf der Ortsseite.
4. Schreiblauf Welle 1 (Kandidaten in `extras`), Bestätigung im Admin durch den Auftraggeber.
5. Welle 2 nach F1, ggf. Zeitplan nach F5.
Vor dem Livegang von 2–4: Cursor-Prüfung der Umsetzung; Push nur nach OK.

## 7. Nicht in diesem Plan
- Nutzung über Caption-Erwähnungen hinaus (Markierungen im Bild, Collab-Einladungen): Social-Sitzung.
- Veranstalter ≠ Ort (Konzertveranstalter, Künstler, Reihen): spätere Stufe.
- **Events ohne `ort_id` (42 %)**: Ohne Zuordnung gibt es keine Erwähnung, egal wie gut die Handles sind. Größte echte
  Lücken: Rheinisches Landestheater, KAI 10, Theater am Schlachthof. Vorschlag: eigener kleiner Auftrag an die
  Scraper-Sitzung (`pipeline/ort_zuordnung.py`), parallel möglich.

## 8. Recht und Kosten
- Gelesen werden nur öffentliche Websites der Häuser (robots.txt beachtet) und die offizielle Meta-API; Instagram wird
  nicht gescrapt. Gespeichert werden öffentliche Geschäfts-Handles, Name und Follower-Zahl des Kontos – keine Bilder.
- Kosten: keine (Business Discovery ist kostenlos, Abrufe der Websites über GitHub-Actions-Minuten, ein Lauf ≈ 15–30 min).

## 9. Abnahme
- Welle 1: für ≥ 80 % der 61 Häuser mit ≥ 10 Events ist `orte.instagram` gesetzt (automatisch gefunden oder von Hand).
- Kein ungeprüftes Handle in `orte.instagram` (F3: alles wird bestätigt).
- Im nächsten Social-Post mit einem dieser Häuser erscheint die @-Erwähnung.

## 10. Cursor-Prüfung des Plans (16.12.2026)
Bericht `docs/cursor-pruefung-plan-orte-instagram-2026-12-16.md`, Urteil „freigabefähig: ja“.
- Befund 1 (mittel, Recht `instagram_manage_insights`): eingearbeitet in 3 und Schritt 0.
- Befund 2 (mittel, Allowlist für die Domain-Ableitung): eingearbeitet in 4.1.
- Befund 3 (gering, Handle-Muster im Admin-Feld): eingearbeitet in 4.4.
- Befund 4 (gering, `profil_links` nicht 1:1): eingearbeitet in 4.1.

Nachprüfung des kompletten Plans: `docs/cursor-nachpruefung-plan-orte-instagram-2026-12-16.md`, Befunde 1–4 erledigt,
Urteil „freigabefähig: ja“. Neue geringe Punkte eingearbeitet:
- A (Schritt 0 zuerst Rechte lesen und testen, Token erst bei Bedarf neu): 3 und Schritt 0.
- B (Sperrliste vollständig aus Tier 1 + `ticket_link.ANBIETER`): 4.1.
- C (`_u/`, `l.instagram.com`, Query, Kleinschreibung): 4.1 und 4.4.
- D (Abnahme und 4.5 an F3/F5 angepasst): 4.5 und 9.

## Historie
- 16.12.2026: Entwurf nach Briefing der Social-Sitzung; Bestand gezählt, Stichprobe Websites (9/15), Business Discovery
  noch ungetestet.
- 16.12.2026: Freigabe; F1–F5 wie vorgeschlagen, F6 mit Gruppenprüfung (eigenes Konto vor übergeordnetem).
- 16.12.2026: Cursor-Prüfung des Plans (`docs/cursor-pruefung-plan-orte-instagram-2026-12-16.md`, „freigabefähig: ja“),
  Befunde 1–4 eingearbeitet (Abschnitt 10).
- 16.12.2026: Cursor-Nachprüfung des kompletten Plans „freigabefähig: ja“; Punkte A–D eingearbeitet.
- 16.12.2026: Schritt 0 gebaut (Prüfskript, Workflow „Instagram-Handles“ nur von Hand, `instagram_manage_insights` in
  `PFLICHT_RECHTE`), Tests grün; wartet auf Cursor-Prüfung und Push-OK.
- 17.12.2026: Cursor-Prüfung Schritt 0 „pushfähig: ja“, geringe Befunde behoben; Ausnahme zu Social-E13 für den
  Workflow (Auftraggeber), Schutztest mit Auflagen; Push freigegeben, live mit Commit a2029d5.
- 17.12.2026: **Schritt 0 erfolgreich** (Lauf 50018989476): Token gültig (Systembenutzer), `instagram_basic`,
  `pages_read_engagement` und **`instagram_manage_insights` schon vorhanden** – kein neuer Token nötig; `ads_read` fehlt,
  wird aber nicht gebraucht. 5 von 5 Häusern gelesen (Name, Website, Follower), das erfundene Handle sauber als
  „nicht gefunden“ (Code 110/2207013). Kein Token im Log. Erkenntnis für Schritt 1: Manche Häuser tragen bei Instagram
  keine eigene Website ein, sondern einen Link-Dienst (Schauspielhaus: `linktr.ee/d_haus`) – solche Hosts (linktr.ee,
  linkin.bio, beacons.ai …) zählen nicht als Domain-Abweichung, sondern ergeben „wahrscheinlich“.
- 17.12.2026: Schritt 1 gebaut (nicht gepusht): `scraper/orte/instagram_handles.py --probe`, Workflow-Aufgabe „probe“
  (Bericht in der Job-Zusammenfassung + Artefakt). ALLOWLIST aus den Tier-2/3-Quellen der kommenden Events erhoben
  (57 Hosts; bewusst ohne Dach-Hosts wie duesseldorf.de, stadt-ratingen.de, lvr.de und ohne Betreiber wie
  concertteam.de). Lokaler Probelauf nur Sammeln, erste 15 Häuser: 13 mit Handle, Kunstpalast 403 (Cloudflare),
  Luegallee ohne Link. Mehrere sichere Konten (Oper/Ballett/Junge Oper) werden nach Name, dann Follower gereiht.
  Prüfauftrag `docs/cursor-auftrag-instagram-schritt1-2026-12-17.md`.
- 17.12.2026: Cursor-Prüfung Schritt 1 „pushfähig: nein“ nur wegen Befund 1 (automatisch gefolgte Weiterleitung hätte
  instagram.com abrufen können); behoben: Weiterleitungen werden selbst geprüft und nie zu Instagram/Facebook/Gesperrtem
  gefolgt; Pause nach 429 korrigiert; ⚠ im Bericht bei unpassendem Kontonamen. Einarbeitung im Prüfbericht.
- 17.12.2026: Push 53087ad (Deploy ok). **Probe Welle 1** (Lauf 50037500042, nichts geschrieben, Bericht
  `docs/instagram-handles-probe-2026-12-17.md`): 134 Orte, 255 Website-Abrufe, 86 Meta-Abfragen, kein Abbruch.
  Bester Kandidat: sicher 58 · wahrscheinlich 32 · prüfen 7 · keiner 37. Orte mit ≥ 10 Events (53): 41 mit Kandidat (77 %).
  Erkenntnisse: (1) 17 Orte „webseite gesperrt“ – Stadtbüchereien und Bürgerhäuser haben ihre Seite auf duesseldorf.de;
  der Dach-Host ist nur für die Ableitung gedacht, für die eigene Unterseite zu streng (dort steht z. B.
  `stadtbuechereien_duesseldorf`). (2) Savoy (137 Events) mit RemoteProtocolError, lokal erreichbar – eine Wiederholung
  bei Verbindungsfehlern fehlt. (3) `@wix` (Baukasten-Konto im Footer von KLUB KULB) – Plattform-Konten sollten nie
  Kandidat sein. (4) Ohne Link auf Start-/Kontaktseite: Luegallee, KIT, NRW-Forum, Ratinger Hof, Kulturschlachthof →
  Handarbeit. Gruppen (F6) wie erwartet: Schauspielhaus (9 Orte), zakk (7), Oper/Ballett (4), Tonhalle (4) → übergeordnetes
  Konto; Bilker Bunker/Schleuse Zwei: Schleuse hat ein eigenes.
- 17.12.2026: Verbesserungen nach der Probe gebaut (Auftraggeber „Ja, verbessern“), nicht gepusht: Dach-Hosts sperren nur
  noch die Ableitung; auf Dach-Hosts Elternseiten statt Impressum, „sicher“ nur mit passendem Pfad; eine Wiederholung
  bei Verbindungsfehlern; Plattform-Konten (@wix …) nie Kandidat. Lokaler Nachlauf der 38 Orte ohne Kandidat: +17.
  Prüfauftrag `docs/cursor-auftrag-instagram-verbesserungen-2026-12-17.md`.
- 17.12.2026: Cursor-Prüfung der Verbesserungen „pushfähig: ja“, vier geringe Befunde eingearbeitet (Kommentar,
  Pfad-Anfang statt erster Pfadteil auf Dach-Hosts, weitere Plattform-Konten, Test).
- 17.12.2026: Push e5dbed9 (Hauptbranch vorher eingemischt, Fast-forward). **Probe 2** (Lauf 50060871251, Bericht
  `docs/instagram-handles-probe-2-2026-12-17.md`): 134 Orte, sicher 60 · wahrscheinlich 42 · prüfen 8 · keiner 24
  (vorher 37); Orte mit ≥ 10 Events: 46 von 53 mit Kandidat (87 %). Stadtbüchereien als Gruppe (11 Orte, übergeordnetes
  Konto), IHK und Kulturhaus Süd „sicher“, Savoy wieder dabei. Rückschritt gefunden: Theatermuseum und Filmmuseum haben
  `webseite` auf duesseldorf.de ohne Link (vorher wurde ihre Haus-Domain abgeleitet) → behoben (nicht gepusht): auf
  Dach-Seiten ohne Treffer wird die über die ALLOWLIST abgeleitete Haus-Domain zusätzlich durchsucht. Hinweis für die
  Bestätigung: beim Opernhaus steht `@ballettamrhein` vor `@operamrhein` (alle „sicher“, mehr Follower) – im Admin alle
  Kandidaten zeigen.
- 17.12.2026: **Schritte 2 und 3 gebaut, nicht gepusht** (Auftrag „ja“ nach Probe 2). SQL
  `database/orte_instagram_2026-12-17.sql`: `instagram_handle_normal` (gleiche Regel wie `instagramHandle` in
  `web/lib/admin/orte.ts` und `handle_aus_link` in Python, Liste der reservierten Pfade per Test abgeglichen),
  `admin_ort_instagram(id, aktion, handle)` mit uebernehmen/verwerfen/**alle_verwerfen** (Ergänzung: „kein Instagram“ in
  einem Klick). **Ergänzung zu 4.3:** gleich mit angelegt `ort_instagram_kandidaten_setzen` (nur service_role) für den
  Schreiblauf in Schritt 4 – prüft jedes Feld, höchstens 5, verworfene fallen weg, nichts bei gesetztem Handle; je
  Kandidat zusätzlich `grund`, `name_passt`, `gruppe_orte`, `gruppe_empfehlung` (F6-Hinweis im Admin). Admin: Filter
  „Instagram prüfen“ (zeigt auch inaktive Orte), Marke in der Liste, Cockpit-Aufgabe, Abschnitt „Instagram“ auf der
  Ortsseite (Profil-Link, Bewertung, Name, Follower, Fundstelle, Übernehmen/Verwerfen/Alle verwerfen); Stammdaten-Feld
  speichert nur noch ein normalisiertes Handle. Tests: Web 1186, Python 1289 grün. Prüfauftrag
  `docs/cursor-auftrag-instagram-schritt2-3-2026-12-17.md`.
- 17.12.2026: Cursor-Prüfung Schritte 2+3 (`docs/cursor-pruefung-instagram-schritt2-3-2026-12-17.md`): „pushfähig: ja“,
  vier geringe Befunde eingearbeitet (Website-Feld nur http(s), Unterzeile der Liste, Gruppen-Empfehlung nur bekannte
  Werte, Filter nach SQL von Hand prüfen).
- 17.12.2026: Push 7d50355 (Hauptbranch vorher eingemischt), Deploy ok. SQL vom Auftraggeber ausgeführt, Kontrollblock
  9× „ok“. **Schritt 4 gebaut, nicht gepusht:** `instagram_handles.py --schreiben` (Workflow-Aufgabe „schreiben“) –
  wie die Probe, dann je Ort mit Kandidaten `ort_instagram_kandidaten_setzen` (mit Gruppen-Hinweis F6); Orte mit
  gesetztem Handle werden übersprungen, verworfene Handles nicht wieder abgefragt; bei abgebrochenem Meta-Abgleich wird
  nichts geschrieben. Prüfauftrag `docs/cursor-auftrag-instagram-schritt4-2026-12-17.md`.
- 18.12.2026: Cursor-Prüfung Schritt 4 (`docs/cursor-pruefung-instagram-schritt4-2026-12-17.md`): „pushfähig: ja“,
  drei geringe Befunde eingearbeitet (Titel bei Abbruch, Orte mit Fehler im Bericht, zwei Tests).
- 18.12.2026: Push 1774635 (Hauptbranch vorher eingemischt), Deploy ok. **Schreiblauf Welle 1** (Lauf 50272534560,
  Bericht `docs/instagram-handles-schreiblauf-2026-12-18.md`): 155 Orte mit kommenden Events, Kandidaten für 122 Orte
  in `extras.instagram_kandidaten` gespeichert, 0 Fehler, kein Meta-Abbruch (sicher 69 · wahrscheinlich 46 · prüfen 7 ·
  keiner 33). Orte mit ≥ 10 Events: 51 von 58 mit Kandidat (88 %). Theatermuseum/Filmmuseum wieder gefunden.
  Nächstes: Bestätigung im Admin durch den Auftraggeber (Filter „Instagram prüfen“); danach Abnahme (Abschnitt 9).
- 18.12.2026: Orte-Liste mit Spalte „Instagram“ (Freitext, Speichern je Zeile; Wunsch des Auftraggebers, ohne Cursor
  gepusht aeed3e7). Auftraggeber hat alle Vorschläge der Welle 1 bearbeitet. **Neuer Auftrag:** alle aktiven Clubs,
  Spielstätten und Kneipen/Bars ohne Handle (278: 22 Clubs, 137 Spielstätten, 119 Kneipen; 213 mit Website) erneut
  durchsuchen – zieht Welle 2 (F1) für Kneipen vor. Gebaut: Filter „ohne Instagram“ (mit Typ kombinierbar),
  `--typen club,spielstaette,kneipe` (Workflow-Eingabe „typen“, feste Liste), Meta-Pause 20 s (≤ 180 Abfragen je
  Stunde), Workflow-Zeitlimit 240 min. Reihenfolge laut Auftraggeber: Clubs, dann Spielstätten, dann Kneipen. Push 09c55f0.
- 18.12.2026: **Lauf Clubs** (50305192808, `docs/instagram-handles-clubs-2026-12-18.md`): 22 Clubs, 7 mit Vorschlag
  (3 sicher, 4 wahrscheinlich), 0 Fehler; 4 ohne Website, 2 nicht erreichbar, 1 Website = Weiterleitung auf Instagram.
  Verbesserung (nicht gepusht): Ist `orte.webseite` selbst ein Instagram-Profil (4 Bars) oder leitet sie dorthin weiter
  (Knight Club), wird das Handle aus der Adresse genommen – ohne Abruf von Instagram; „sicher“, wenn Meta das Konto
  findet. Lauf Spielstätten gestartet (noch mit altem Stand, dort ohne Wirkung).
- 18.12.2026: Push b32fbef. **Lauf Spielstätten** (50305964653, `docs/instagram-handles-spielstaetten-2026-12-18.md`):
  137 Orte, 57 mit Vorschlag (33 sicher, 11 wahrscheinlich, 13 prüfen), 0 Fehler; ohne: 33 ohne Website, 37 Website
  ohne Link, 9 nicht erreichbar. Viele „Spielstätten“ sind Läden/Gastro/Studios (siehe Merkposten `orte.art`); ⚠-Fälle
  u. a. Agentur-/Vorlagen-Konten (@thecodeagencyduesseldorf bei Coffee Brew – falsche Website, @themefusion) →
  Vorlagen-Hersteller in PLATTFORM_KONTEN (nicht gepusht). Lauf Kneipen + Clubs (50308338724) gestartet.
- 18.12.2026: **Lauf Kneipen + Clubs** (50308338724, `docs/instagram-handles-kneipen-2026-12-18.md`): 141 Orte, 54 mit
  Vorschlag (Kneipen 47/119, Clubs 7/22), 0 Fehler, kein Meta-Abbruch. Neue Regel wirkt: Knight Club, Tumult, Wyno,
  f e tt, máti „sicher“ aus der Website-Adresse. ⚠-Fälle (fremde Konten: Hotel, Flughafen, Kaufhaus, Feinkost) beim
  Bestätigen prüfen. Summe der drei Läufe: Vorschläge für 111 von 278 Orten ohne Handle. Offen: Bestätigung im Admin,
  Push von 97ea4a4 (Vorlagen-Konten) beim nächsten Mal, Rest von Hand (Filter „ohne Instagram“).

---

## Anhang A – Prüfauftrag für Cursor (Plan)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert nichts und schreibt nur den Bericht.

> Du prüfst einen **Plan** (noch kein Code) im Projekt DiesDasDüsseldorf: `docs/plan-orte-instagram-2026-12-16.md`
> auf Branch `claude/fork-orte-guide-935048`. Schreibe den Bericht nach
> `docs/cursor-pruefung-plan-orte-instagram-2026-12-16.md` (Deutsch; „Befunde“ mit Schwere kritisch/mittel/gering,
> Stelle, Fehlerfall, „Vorschlag:“; danach „Geprüft, ohne Befund“; Gesamturteil „freigabefähig: ja/nein“). Regeln:
> `CLAUDE.md`. Bitte besonders prüfen:
> 1. Stimmen die Annahmen zum Bestand mit dem Code? `orte.instagram` (`database/schema_orte.sql`), Nutzung in
>    `web/app/api/intern/social-auswahl/route.ts`, `web/lib/social/konfig.ts` (`handleAus`), `pipeline/social.py`
>    (Erwähnungen nur aus `ort_instagram`, höchstens 3), Admin-Feld (`web/lib/admin/orte.ts`, `bearbeiten.tsx`).
> 2. Scraping: robots.txt, Pausen, kein Instagram-Abruf, Auswahl der Unterseiten, Ableitung der Domain aus
>    `events.quelle_url` (Aggregatoren sicher ausgeschlossen?).
> 3. Meta Business Discovery: Rechte, Rate-Limits, was bei privaten/umbenannten Konten passiert; ist die Bewertung
>    „sicher/wahrscheinlich/prüfen“ belastbar? Risiko, ein falsches Konto zu erwähnen.
> 4. Speicherung in `extras` statt eigener Spalte; neue SQL-Funktion für den Admin (Rechte, Protokoll); Zusammenspiel mit
>    dem freien Feld „Instagram“.
> 5. Fehlt etwas für die Wirkung (Events ohne `ort_id`, ein Konto für mehrere Orte, Wiederholung)?
> 6. Rechtliche Hinweise (Nutzungsbedingungen Instagram/Meta, DSGVO) – als Hinweis, kein Gutachten.

## Anhang B – Nachprüfauftrag für Cursor (kompletter Plan nach Einarbeitung)

Bitte den folgenden Text vollständig an Cursor geben. Cursor ändert nichts und schreibt nur den Bericht.

> Du prüfst **noch einmal den kompletten Plan** `docs/plan-orte-instagram-2026-12-16.md` (Branch
> `claude/fork-orte-guide-935048`, Stand Commit nach e317f19) im Projekt DiesDasDüsseldorf – nicht nur die Änderungen.
> Deine erste Prüfung steht in `docs/cursor-pruefung-plan-orte-instagram-2026-12-16.md`; eingearbeitet wurden die
> Befunde 1–4 (Abschnitt 10 des Plans zeigt, wo). Schreibe den Bericht nach
> `docs/cursor-nachpruefung-plan-orte-instagram-2026-12-16.md` (Deutsch; je früherem Befund „erledigt / teilweise /
> offen“ mit Stelle; danach neue Befunde mit Schwere kritisch/mittel/gering, Stelle, Fehlerfall, „Vorschlag:“; dann
> „Geprüft, ohne Befund“; Gesamturteil „freigabefähig: ja/nein“). Regeln: `CLAUDE.md`. Bitte besonders prüfen:
> 1. **Befund 1:** Ist die Darstellung der Meta-Rechte jetzt richtig und vollständig (`instagram_basic`,
>    `pages_read_engagement`, `instagram_manage_insights`, ggf. `ads_read`; Advanced Access als Risiko)? Ist der Ablauf
>    für den Auftraggeber klar (Recht am Systembenutzer-Token ergänzen, Secret `META_TOKEN` neu setzen)? Ist es sinnvoll,
>    dass Schritt 0 zuerst die vorhandenen Rechte des Tokens ausliest und den Abgleich testet, bevor der Token neu
>    erstellt wird?
> 2. **Befund 2:** Reicht die beschriebene Allowlist (Host → Haus-Scraper, nur Tier-2/3 aus `main.py` `QUELLEN`,
>    Tier-1-Hosts und Ticketshops hart gesperrt, Host-Normalisierung)? Fehlen Hosts in der Sperrliste (Abgleich mit
>    `main.py` `QUELLEN` und `scraper/utils/ticket_link.py`)?
> 3. **Befund 3:** Gleiche Handle-Prüfung in SQL-Funktion und Stammdaten-Feld wie `handleAus` – widerspricht das
>    vorhandenen Werten oder dem bisherigen Verhalten von `stammdatenPruefen` (`web/lib/admin/orte.ts`)?
> 4. **Befund 4:** Ist die Filterliste des eigenen Extraktors vollständig (z. B. `/p/`, `/reel/`, `/reels/`, `/explore`,
>    `/stories`, `/tv`, `/accounts`, eigenes Konto; was ist mit `instagram.com/_u/<handle>`, `l.instagram.com`,
>    Großschreibung, Links mit Query)?
> 5. **Gesamter Plan:** Passen Ziel, Bestand, Vorgehen 4.1–4.5, Entscheidungen F1–F6 (insbesondere F6 mit
>    Gruppenprüfung: eigenes Konto vor übergeordnetem), Schritte 0–5, Abgrenzung, Recht/Kosten und Abnahme noch
>    zusammen? Widersprüche zwischen Abschnitten, fehlende Schritte, unklare Zuständigkeiten?
