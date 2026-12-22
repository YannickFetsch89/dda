# Plan: Scraper-Nachlauf nach dem Ausstellungs-Vorhaben (22.12.2026)

**Stand:** Entwurf, wartet auf Freigabe durch den Auftraggeber. Gebaut wird erst nach Freigabe, Schritt für Schritt,
mit Cursor-Prüfung vor jedem Push.

Anlass: Beim Abschluss von `docs/plan-ausstellungen-2026-12-10.md` (Handstart 22.12., Run 51033055789) blieben fünf
Punkte außerhalb des Plans. Der Auftraggeber möchte alle angehen (22.12.2026).

## 1. Befunde (untersucht am 22.12.2026)

| Nr. | Punkt | Befund | Vorschlag |
|---|---|---|---|
| N1 | **Titanic: Eine Immersive Reise** (Story Hall, VisitDüsseldorf) | Toubiz-Kategorie „ausstellung“, aber keine Öffnungsregeln, nur Zeitfenster-Termine (täglich 10:00 …) → Regel Nr. 24 macht Tageszeilen (rund 90 sichtbar). Zwei Titelfassungen auf derselben Seite. | Zweite Ausstellungs-Regel: Kategorie „ausstellung“, keine Regeln, aber **mindestens 20 Termine über mindestens 30 Tage** → eine Zeile mit Laufzeit (erster bis letzter Termin), `uhrzeit_hinweis` „Zeitfenster-Tickets, Einlass ab 10 Uhr“ (frühester Beginn). Danach Tageszeilen-SQL wie gehabt (sie greift, weil die Uhrzeit dem Beginn im Hinweis entspricht). |
| N2a | **Dubletten Apollo** („Leise rieselt der Schmäh“) | VisitDüsseldorf „Leise rieselt der Schmäh - Wiener K…“ und PRINZ „Leise rieselt der Schmäh 2026 – Roncalli's Apollo Varieté“ am selben Tag und zur selben Zeit bleiben getrennt: Der Ortsname im Titel („Roncalli's Apollo Varieté“) und der Untertitel nach „ - “/„ – “ drücken den Wortvergleich unter 75 %. | Im Titelvergleich Wörter des **eigenen Ortsnamens** aus dem Titel streichen, wenn mindestens zwei Wörter bleiben; danach greift die Teilmengen-Regel („leise rieselt schmaeh“ ⊂ längerer Titel). Vorher Bestandsprüfung wie beim Genitiv-Fix (welche Paare ändern sich). |
| N2b | **Dubletten Tonhalle-Reihen** („Brahms“) | Zwei sichtbare Laufzeit-Zeilen derselben Ticket-Seite: 15.–18.01. und 18.–18.01. (`datum_bis = datum`). Der Tonhalle-Scraper bildet Reihen aus Datumstexten (`scraper/tier2/tonhalle.py:199`); die zweite Zeile ist vermutlich ein Rest aus einem früheren Lauf oder ein Teiltermin. | Ursache im Scraper klären; dann (a) eine Zeile je Ticket-Seite und Reihe, (b) Aufräum-SQL für vorhandene Reste. |
| N3 | **VisitDüsseldorf: höchstens 200 Seiten je Lauf** | Lauf 22.12.: 521 Seiten in der Sitemap, 200 neu geladen, **183 warten** auf den nächsten Lauf (Lauf nur alle 3 Tage). 200 Seiten brauchten ≈ 11 min (≈ 3,3 s je Seite). Gesamtlauf 142 min (Limit 240). | `MAX_NEU_JE_LAUF` auf **400** (≈ +11 min, Lauf dann ≈ 155–195 min). Rückweg: Konstante zurück. |
| N4 | **Q1: zweiter Häuser-Schritt** (Goethe-Museum, Insel Hombroich, Oberschlesisches Landesmuseum u. a.) | Im Ausstellungs-Plan entschieden, aber nicht geplant (Anhang B, P21). Ruth Weber (Goethe-Museum) kommt bereits über VisitDüsseldorf als Laufzeit. | **Eigener Plan** `docs/plan-ausstellungen-haeuser-2-<datum>.md` mit Schritt 0 (je Haus: liefert die Seite Ausstellungen mit Laufzeit? robots?) – erst danach bauen. |
| N5a | **FFT Düsseldorf: 0 Events** | Seite erreichbar (200), zeigt einen Monatskalender „Dezember 2026“ mit Terminen (z. B. 02.12. Ralf König, 04.12. Zu den Sternen); JSON-LD, `__NEXT_DATA__` und HTML-Rückfall finden nichts → **Seitenstruktur geändert**. Vermutlich nur der laufende Monat auf der Seite. | Scraper auf die neue Liste umstellen, Folgemonate über den Monatswechsel der Seite laden (Fenster 120 Tage), Test mit gespeicherter Seite. |
| N5b | **Tor 3: seit 3 Läufen 0** | Seite erreichbar, nennt nur Termine vom 08./09.10.2026 – **keine kommenden Termine veröffentlicht**. | Kein Code. Warnung W4 für Tor 3 bis Ende Januar hinnehmen; dann neu prüfen. |
| N5c | **Sammlung Philara: seit 3 Läufen 0** | Seite erreichbar, 99 Programmeinträge, jüngstes Datum März 2026 – **kein kommendes Programm**. | Kein Code; wie N5b. |
| N5d | **Kleine Weihnachtsmärkte leer** | Saisonende (Märkte enden um den 23.12.). | Kein Code; ab Januar erwartet leer. Prüfen, ob die Warnung W2 für saisonale Quellen ruhig bleiben soll (Liste saisonaler Quellen wie Globe Neuss). |

## 2. Fragen an den Auftraggeber

- **F1 (N1):** Soll Titanic als Ausstellung auf `/ausstellungen` erscheinen (eine Zeile, „Zeitfenster-Tickets“) – oder
  lieber als einzelne Termine bleiben, weil man ein Zeitfenster buchen muss? Vorschlag: Ausstellung.
- **F2 (N3):** 400 Seiten je Lauf in Ordnung (Lauf ≈ 10 min länger, Actions-Minuten ≈ +100 min/Monat)?
- **F3 (N5b–d):** Leere Quellen ohne Fehler (Tor 3, Philara, Weihnachtsmärkte) nur beobachten – einverstanden?

## 3. Schritte (nach Freigabe, je Schritt Tests mit Gegenprobe, Cursor, Push nach Rückfrage)

1. **N5a FFT** reparieren (eilt am meisten: Theaterprogramm fehlt komplett).
2. **N3** Grenze 400.
3. **N2a** Ortsname im Titelvergleich, mit Bestandsprüfung; Dubletten-SQL für vorhandene Paare.
4. **N2b** Tonhalle-Reihen: Ursache, Fix, Aufräum-SQL.
5. **N1** Titanic-Regel; danach Tageszeilen-SQL erneut ausführen.
6. **N4** Plan für den zweiten Häuser-Schritt schreiben (eigene Freigabe).
7. **N5b–d** nur beobachten; Ende Januar Tor 3/Philara neu prüfen.

Abnahme: nächster regulärer Lauf ohne W2/W4 für FFT, „0 Seiten warten“ oder deutlich weniger bei VisitDüsseldorf,
keine Doppelzeilen Apollo/Brahms in den Tageslisten, Titanic eine Zeile (falls F1 = Ausstellung).

## Historie
- 22.12.2026: Entwurf nach dem Handstart des Scrapers.
