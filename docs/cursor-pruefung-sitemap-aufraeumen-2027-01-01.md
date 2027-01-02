# Cursor-Prüfung: Sitemap aufräumen, Schritt 7 Punkt 6 (01.01.2027)

Geprüft am 01.01.2027, nur gelesen. Worktree `C:\Claude_DDD\.claude\worktrees\sitemap-indexierung-5db25a`, Branch `claude/sitemap-indexierung-5db25a`. Geprüft ist der Commit `e06740fd` (`git show e06740fd -- web/`). Die Sitemap-Dateien dieses Commits sind am aktuellen HEAD `3f97fd5` unverändert. Der Hauptcheckout `C:\Claude_DDD` steht weiter auf `claude/highlights`.

Grundlage: `CLAUDE.md` im Worktree, Plan `docs/plan-sitemap-indexierung-2026-12-11.md` E6, E10, Schritt 7 und Historie vom 01.01.2027, dazu `web/app/sitemap.xml/route.ts`, `web/app/sitemaps/[datei]/route.ts`, `web/lib/sitemap.ts`, `web/lib/sitemap-gruppen.ts`, `web/lib/sitemap-antwort.ts`, `web/lib/schalter.ts`, `web/tests/sitemap.test.ts`, `web/tests/sitemap-zuordnung.test.ts`, `web/tests/ganztaegig-ausstellungen.test.ts`, `web/app/robots.ts`. Die gelöschte `web/lib/sitemap-alt.ts` und der vorige Stand von `web/tests/sitemap.test.ts` stammen aus dem Elterncommit.

Kein Code und kein Plan geändert, nichts committet, nichts gepusht. `next build` und den lokalen Vergleich der Adresszahlen habe ich nicht erneut ausgeführt; der genannte Prüfstand bleibt die Angabe der bauenden Sitzung. Maßstab: **pushfähig: ja** nur ohne offenen Befund hoch oder mittel.

## Läufe

| Lauf | Ergebnis |
|---|---|
| `npx vitest run` | 124 Dateien, 1.679 Tests, grün |
| `npx vitest run tests/sitemap.test.ts tests/sitemap-zuordnung.test.ts tests/ganztaegig-ausstellungen.test.ts` | 70 Tests, grün |
| `npx tsc --noEmit` | ohne Fehler |
| `npx eslint` der geänderten Web-Dateien | ohne Befund |

## Prüffragen

### 1. Index und Teil-Sitemaps

`/sitemap.xml` ruft weiter zuerst `connection()` auf und liefert `xmlAntwort(indexXml(SITE_URL, await indexTeile()))`. Das ist derselbe Zweig, den der Handler bei Schalter an schon nahm. `xmlAntwort` setzt weiter HTTP 200, `Content-Type: application/xml; charset=utf-8` und `Cache-Control: public, max-age=600`. `indexTeile` nennt alle zehn Gruppen; bei einem Ladefehler fehlt nur `lastmod`, der Index bleibt 200. `robots.ts` nennt weiter `https://diesdas.events/sitemap.xml`.

Die Teil-Sitemap-Route ist in der Logik unverändert: unbekannte Gruppe oder fehlendes `.xml` → 404, Ladefehler → 503 mit `Retry-After: 600` und `no-store`, sonst `urlsetXml`. `urlsetXml` schreibt `loc`, Bilder und `lastmod`, kein `changefreq` und kein `priority` (E6). `ausMetadaten` übernimmt weiter `lastmod` und Bilder und lässt `changeFrequency`/`priority` weg. Die Lader in `sitemap-gruppen.ts` sind unverändert; nur der Aufruf `ausMetadaten(liste, false)` heißt jetzt `ausMetadaten(liste)`. Die Fehlerkennzeichen aus E9 und die Fälle 503/404/200 aus den Routen-Tests sind dieselben wie zuvor.

### 2. Verweise und tote Exporte

In Code, Tests, Workflows und Skripten gibt es keinen Import von `sitemap-alt`, `alteSitemap` oder `SITEMAP_AUFGETEILT` und keinen Aufruf `ausMetadaten` mit zwei Argumenten. Die Kommentarzeile in `web/app/sitemap.xml/route.ts` nennt den entfernten Schalter nur als Hinweis. `juengstes` bleibt exportiert und wird von `juengstesInhalt`, `juengstesOrt` und `web/tests/seo-a1.test.ts` genutzt. `ausMetadaten`, `urlsetXml` und `indexXml` haben weiter Aufrufer. `magazinEintraege` setzt weiter `changeFrequency` und `priority` am Next-Metadatenobjekt; `ausMetadaten` schreibt sie nicht ins XML.

### 3. Tests nach dem Umbau

Der entfallene Block „Schalter aus“ prüfte die alte `<urlset>`-Antwort. Die Prüfungen, die für die Teil-Sitemaps weiter gelten, stehen im verbleibenden Test: `gut-bilk`, `altstadt-markt` und `/orte/tonhalle` über `DAUERHAFT`; `duenn-bilk`, `ohne-zeiten` und `/orte/leer` ausdrücklich nirgends; jede Adresse genau einmal; alle zehn Teil-Sitemaps HTTP 200 über `teilUrls`. Die alte Reihenregel „ein kommender Termin“ und das ferne Einzelkonzert in der alten Sitemap gelten für die Teil-Sitemaps nicht; der bestehende Block prüft die Serienregel, Reihen ab 3 Terminen und dass `konzert-2027-03-14` nicht in `events` steht.

`DAUERHAFT` hat 35 Adressen. Der frühere Vergleich nahm `/sitemap.xml` bei Schalter aus, weil `beforeEach` den Schalter auf aus setzte, und verglich die dauerhaften Adressen mit der Vereinigung der Teil-Sitemaps. Die Liste entspricht der alten Sitemap dieser Attrappe: feste Seiten, 14 Tagesseiten ab `2026-11-05`, `/kategorie/musik` (mindestens fünf Musik-Events), Guides mit dem gemockten `/guides/x`, Spielplatz-Hub und `gut-bilk`, Weihnachtsmarkt-Hub und `altstadt-markt`, `/orte` und `/orte/tonhalle`, Magazin-Hub und Redaktion. Der grüne Test zeigt, dass die Teil-Sitemaps genau diese Menge liefern. `ganztaegig-ausstellungen.test.ts` prüft `/ausstellungen` weiter in `sitemap-gruppen.ts`; die Zeile zur gelöschten Datei ist zu Recht weg.

Zwei Zusicherungen des alten Blocks fehlen jetzt im Routen-Test: das abgelaufene Event `vorbei-2026-10-01` steht nirgends, und die 200-Antwort trägt `Content-Type: application/xml; charset=utf-8` (G1, G2). Die Zuordnung abgelaufener Events prüft `sitemap-zuordnung.test.ts` weiter. Die Kopfzeilen setzt `xmlAntwort` unverändert.

### 4. Sonst

`CLAUDE.md` im Worktree hält fest, dass Schalter und alte Sitemap am 01.01.2027 entfernt sind. Kommentare sind deutsch. E10 und der Rückweg in Schritt 7 beschreiben noch den Schalter; die Historie vom 01.01.2027 nennt den neuen Rückweg „Commit zurücknehmen + Deploy“ (G3).

## Befunde

### G1 – niedrig

**Fundstelle:** `web/tests/sitemap.test.ts`, entfallener Block „Schalter aus“ (Elterncommit, Prüfung `vorbei-2026-10-01`). Die Attrappe enthält das Event weiter (`:37`). `web/tests/sitemap-zuordnung.test.ts:138–146` prüft die Zuordnung.

**Begründung:** Abgelaufene Events gehören auch in den Teil-Sitemaps nirgends hin. Der Routen-Test prüft das nach dem Umbau nicht mehr. Die Regel selbst bleibt in `eventsZuordnen` getestet, und die Route `events`/`ausblick` nutzt diese Zuordnung.

**Vorschlag:** Im Test „Events: Serienregel …“ festhalten, dass `vorbei-2026-10-01` weder in `events` noch in `ausblick` steht.

### G2 – niedrig

**Fundstelle:** `web/tests/sitemap.test.ts`, entfallene Prüfung `Content-Type` der 200-Antwort. `web/lib/sitemap-antwort.ts:5–9`. E11.

**Begründung:** Die einzige Zusicherung von `application/xml; charset=utf-8` stand im Block „Schalter aus“. Die 200-Antworten von Index und Teil-Sitemaps laufen weiter über `xmlAntwort`. Ein falscher Typ fiele in diesem Routen-Test nicht mehr auf. Die 503-Kopfzeilen prüft der Test weiter.

**Vorschlag:** Am Index oder an einer Teil-Sitemap Status 200, `Content-Type` und `Cache-Control: public, max-age=600` prüfen.

### G3 – niedrig

**Fundstelle:** Plan `docs/plan-sitemap-indexierung-2026-12-11.md` E10 und Schritt 7, letzter Satz: Rückweg „Schalter aus + Deploy“. Historie 01.01.2027: Rückweg „Commit zurücknehmen + Deploy“.

**Begründung:** Der Schalter ist aus `web/lib/schalter.ts` entfernt. Der in Schritt 7 genannte Rückweg lässt sich so nicht mehr ausführen. Die Historie und `CLAUDE.md` nennen den neuen Rückweg.

**Vorschlag:** In Schritt 7 den Rückweg der Sitemap auf „Commit zurücknehmen + Deploy“ setzen. E10 kann als damalige Entscheidung stehen bleiben.

## Urteil

`/sitemap.xml` liefert denselben Index wie zuvor bei Schalter an. Die Teil-Sitemaps, ihre Kopfzeilen und das Fehlerverhalten sind unverändert. Alte Sitemap, Schalter und der Aufruf mit zwei Argumenten sind aus Code, Tests, Workflows und Skripten verschwunden. `DAUERHAFT` ersetzt den Vergleich mit der alten Sitemap für diese Attrappe. G1–G3 sind Lücken ohne offenen Befund mittel. vitest, `tsc` und ESLint sind grün.

pushfähig: ja
