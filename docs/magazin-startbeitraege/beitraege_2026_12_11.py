"""Redaktionsbeitrag vom 11.12.2026 (Auftraggeber: Darts-WM in Düsseldorf schauen, nach Recherche in der Session).
Datenbasis: Orte-Guide (Kneipen und Spielstätten mit Darts, nur aktive Orte), Eventkalender (keine Darts-Events im
Zeitraum), Übertragung laut Sport1, kicker und netzwelt (Stand 11.12.2026). Turnierdaten: PDC/Wikipedia.
Keine Uhrzeiten, Preise oder Daten im Fließtext (Prüfung b). Anlegen wie beitraege_2026_12_10.py.
"""
from datetime import date

KB = "/guides/kneipen-bars"

DARTS = {
    "id": "8c3e5a91-6f2d-4b7a-a1e4-3d9f0b2c7e58",
    "slug": "darts-wm-schauen-in-duesseldorf",
    "rubrik": "nachtleben",
    "autor_slug": "dan-suttner",
    "titel": "Darts-WM in Düsseldorf: Wo ihr schauen und selbst werfen könnt",
    "seo_titel": "Darts-WM 2027 schauen in Düsseldorf: Kneipen & TV",
    "teaser": "Ally Pally im Fernsehen, Pfeile in der Hand: Kneipen mit Leinwand und Dartscheibe in Düsseldorf – und wo "
              "die Darts-WM gratis läuft.",
    "kurzfassung": [
        "Die Darts-WM läuft vom 11. Dezember bis zum Finale am 3. Januar im Londoner Alexandra Palace.",
        "Gratis im TV: Sport1 zeigt die WM im Free-TV und im Livestream, zum letzten Mal.",
        "Mit Leinwand und Dartscheibe: Fatty's in der Altstadt und Zum goldenen Fass in Flingern.",
        "Selbst werfen: Kürten 40 in Rath, Beerpongbar in der Altstadt, Billardzentrum in Heerdt und weitere.",
        "Ein offizielles Public Viewing gibt es in Düsseldorf bisher nicht – die Kneipen sind die besten Adressen.",
    ],
    # KI-Aufmacher vom 11.12.2026 (Job aufmacher, Variante ki-20261211101648-6e49)
    "hero_bild": "/magazin-bilder/8c3e5a91-6f2d-4b7a-a1e4-3d9f0b2c7e58/ki-20261211101648-6e49.webp",
    "hero_alt": "Illustration in Gold und Dunkelblau: Dartscheibe an Backsteinwand, jubelndes Publikum mit Gläsern vor "
                "Bildschirm, Rheinturm im Fenster.",
    "hero_nachweis": "dies.das.düsseldorf",
    "gueltig_von": date(2026, 12, 11),
    "gueltig_bis": date(2027, 1, 3),
    "naechste_pruefung": date(2026, 12, 18),
    "ort_slugs": ["the-irish-pub-bei-fatty-fatty-s-altstadt", "zum-goldenen-fass-flingern", "sutton-s-irish-pub-altstadt",
                  "sutton-s-irish-pub-derendorf", "kuerten-40-die-dart-und-musikkneipe-im-duesseldorfer-norden-rath",
                  "zur-alten-apotheke-benrath",
                  "pitcher-flingern", "deja-vu-bar-sky-ratingen"],
    "quellen": [
        {"titel": "Sport1: Darts-WM 2027 live im Free-TV und im Stream",
         "url": "https://www.sport1.de/news/darts-sport/pdc-darts-wm/2026/12/sport1-zeigt-die-darts-wm-2027-live-im-free-tv-und-im-stream",
         "abgerufen_am": "2026-12-11"},
        {"titel": "kicker: Finale der Darts-WM 2027",
         "url": "https://www.kicker.de/finale-der-darts-wm-2027-termin-uebertragung-infos-1278931/artikel",
         "abgerufen_am": "2026-12-11"},
        {"titel": "netzwelt: Darts-WM 2027 bei DAZN auf Pluto TV",
         "url": "https://www.netzwelt.de/news/261645-darts-wm-2027-komplett-kostenlos-dazn-zeigt-ab-11-dezember-session-gratis-pluto-tv.html",
         "abgerufen_am": "2026-12-11"},
        {"titel": "dies.das.düsseldorf: Kneipen & Bars", "url": "https://diesdas.events/guides/kneipen-bars",
         "abgerufen_am": "2026-12-11"},
    ],
    # Briefing für den KI-Aufmacher (Plan Magazin-Aufmacher): steht in ki_entwurf.bild
    "bild": {"bildzeile": "Darts-WM in Düsseldorf", "unterzeile": "Schauen · Werfen · Mitfiebern",
             "szene": "A cozy Düsseldorf pub at night: a classic dartboard on a red brick wall with three darts near the "
                      "bullseye, a large screen glowing in the background, small silhouettes of guests seen from behind "
                      "raising their glasses; through the window the Rheinturm is lit up against the night sky."},
    "datenbasis": "Orte-Guide (Kneipen/Spielstätten mit Darts), Recherche Übertragung und Turnier, Stand 11.12.2026",
    "abschnitte": [
        {"ueberschrift": "", "text_md": (
            "Es ist wieder **Ally-Pally-Zeit**. Wenn im Londoner **Alexandra Palace** die Pfeile fliegen, verkleidete Fans "
            "„One hundred and eighty“ mitbrüllen und ein einziger Wurf über Hunderttausende Pfund entscheidet, sitzt "
            "auch in Düsseldorf halb die Stadt vor dem Fernseher. Die Darts-WM ist längst mehr als ein Nischensport: Sie "
            "ist das **Lagerfeuer zwischen den Jahren**, mit Spannung bis zum letzten Doppel und einer Atmosphäre, die "
            "irgendwo zwischen Kneipe und Karneval liegt.\n\n"
            "Die gute Nachricht vorab: Zum Schauen braucht ihr **kein Abo**. Die weniger gute: Ein großes, offizielles "
            "**Public Viewing** gibt es in Düsseldorf bisher nicht. Umso wichtiger sind die **Kneipen**, in denen Sport auf "
            "Leinwand oder Bildschirmen läuft und an der Wand gleich die nächste Scheibe hängt. Hier der Überblick – "
            "erst zur WM selbst, dann zu den Orten, an denen ihr mitfiebern oder selbst werfen könnt."
        )},
        {"ueberschrift": "Die WM: 11. Dezember bis 3. Januar im Ally Pally", "text_md": (
            "Gespielt wird an **rund zwanzig Tagen**, mit **Tages- und Abendsessions**. Nach den Feiertagen geht es in die "
            "entscheidenden Runden: **Viertelfinale an Neujahr**, dann Halbfinale und am "
            "Finalsonntag das **Endspiel** um den Titel. Zum ersten Mal wird in der **Great Hall** des Alexandra Palace "
            "gespielt, also im größten Saal des Hauses – mehr Publikum, mehr Lärm.\n\n"
            "Wer den Überblick behalten will, welche Session wann läuft, findet den aktuellen **Spielplan** bei der "
            "[PDC](https://www.pdc.tv) und bei den übertragenden Sendern."
        )},
        {"ueberschrift": "Gratis schauen: Sport1, Pluto TV und DAZN", "text_md": (
            "In Deutschland zeigt **Sport1** die WM im **Free-TV** und im **Livestream** auf sport1.de und in der Sport1-App. "
            "Es ist das letzte Mal: Ab der nächsten WM wechseln die Free-TV-Rechte zu **ProSiebenSat.1**. Für viele Fans "
            "geht damit eine lange Tradition zu Ende.\n\n"
            "**DAZN** überträgt alle Partien im Abo. Zusätzlich gibt es den DAZN-Darts-Kanal bei **Pluto TV**, der laut "
            "Berichten die komplette WM mit deutschem Kommentar zeigt – **ohne Abo und ohne Anmeldung**."
        )},
        {"ueberschrift": "Mit Leinwand und Dartscheibe: die Sportkneipen", "text_md": (
            "Allein schauen ist gut, zusammen schauen ist Darts. In der Altstadt ist **The Irish Pub bei Fatty's** an der "
            "Hunsrückenstraße die naheliegende Adresse: Sport läuft dort auf **Leinwand** und mehreren Bildschirmen, und "
            "zwischen zwei Sessions könnt ihr an **vier Steeldart-Boards** selbst ran. Die Pfeile gibt es direkt im Pub "
            "zum Ausleihen. Fatty's veranstaltet außerdem immer wieder eine **„Dart Night“** im Doppel – ein Blick in den "
            "Kalender lohnt sich.\n\n"
            "{{ort:the-irish-pub-bei-fatty-fatty-s-altstadt}}\n\n"
            "In Flingern ist **Zum goldenen Fass** an der Dorotheenstraße eine echte Sportkneipe: **Großleinwände** für "
            "Livesport, dazu Billard, Kicker, eine Kegelbahn und mehrere Dartscheiben. Am Wochenende wird es hier voll, "
            "wer eine Scheibe oder einen Platz mit Blick auf die Leinwand will, sollte früh da sein. Und wer nach dem "
            "Match Hunger hat: Es gibt **deftige Küche**.\n\n"
            "{{ort:zum-goldenen-fass-flingern}}\n\n"
            "Ebenfalls mit Sportübertragungen und Darts: **Sutton's Irish Pub** in der Altstadt. Neben den Spielen auf "
            "den Bildschirmen gibt es hier **Poolbillard**; Essen bietet der Pub nicht an.\n\n"
            "{{ort:sutton-s-irish-pub-altstadt}}\n\n"
            "Den zweiten **Sutton's** gibt es am **Spichernplatz** in Derendorf, mit Billard und Kicker. Eine Küche hat "
            "auch er nicht, aber gegenüber darf man sich eine **Pizza** holen.\n\n"
            "{{ort:sutton-s-irish-pub-derendorf}}\n\n"
            "Wichtig: Dass die WM bei Sport-Abenden in der Kneipe läuft, ist naheliegend, aber nicht garantiert. Wer für "
            "ein bestimmtes Match mit einer größeren Runde kommen will, **fragt am besten kurz vorher nach**.\n\n"
            # Zwischenbild vor „Selbst werfen“ (Auftraggeber 11.12.2026): KI-Variante im Stil des Aufmachers, ohne
            # Selbst-Nachweis (Regel 11.12.: Hinweise auf uns selbst entfallen)
            # Designvariante bild-breit: Band über die ganze Bildschirmbreite (Auftraggeber 11.12.2026)
            "{{bild-breit:ki-20261211114731-bd70 | Illustration in Gold und Dunkelblau: Eine Hand wirft einen Dartpfeil auf eine "
            "beleuchtete Dartscheibe an einer Backsteinwand.}}"
        )},
        {"ueberschrift": "Selbst werfen: Kneipen für Darter", "text_md": (
            "Wer nach dem dritten Leg im Fernsehen selbst Lust auf Pfeile bekommt, hat in Düsseldorf viele "
            "Möglichkeiten. Ganz vorne: **Kürten 40** im Rather Norden nennt sich selbst Dart- und Musikkneipe. Es gibt "
            "**reichlich Automaten**, meist ist ordentlich was los, und ein Gegner ist schnell gefunden – egal ob Profi oder "
            "Anfänger. Dazu Pizza, Bier und eine lockere Stimmung.\n\n"
            "{{ort:kuerten-40-die-dart-und-musikkneipe-im-duesseldorfer-norden-rath}}\n\n"
            "Mitten in der Altstadt bietet die **Beerpongbar** an der Bolkerstraße neben Beer Pong und Karaoke auch "
            "Darts – gut für **Gruppen**, die einen Abend mit mehreren Spielen planen. Wer es ruhiger und sportlicher mag, "
            "geht ins **Billardzentrum** in Heerdt: **Poolbillard, Snooker, Kicker und Dart** unter einem Dach.\n\n"
            "Und dann sind da die **Eckkneipen**, in denen die Scheibe einfach dazugehört: Im **Schweidnitzer Eck** in "
            "Lierenfeld fliegen die Pfeile zu sehr gutem Altbier, und in der **Zur Acht** in Unterbilk gibt es Schumacher "
            "Alt aus dem Stichfass und eine Runde Dart dazu.\n\n"
            "Die **Zur alten Apotheke** in Benrath hat **zwei Dartautomaten**, Rockmusik und eine kleine Bühne – eine "
            "Kneipe für den Süden der Stadt, in der Darts einfach dazugehört.\n\n"
            "{{ort:zur-alten-apotheke-benrath}}\n\n"
            "Im **Pitcher** an der Oberbilker Allee wird **unter der Woche gedartet** und am Wochenende gerockt.\n\n"
            "{{ort:pitcher-flingern}}\n\n"
            "Einen Abstecher wert ist auch Ratingen: Die **Déjà vu Bar** an der Bahnstraße ist eine schlichte "
            "Sportkneipe mit mehreren Fernsehern und Dartautomaten – genau das, was man für einen WM-Abend braucht. "
            "Die Plätze sind überschaubar, früh kommen lohnt sich.\n\n"
            "{{ort:deja-vu-bar-sky-ratingen}}"
        )},
        {"ueberschrift": "Finale am 3. Januar: zusammen schauen", "text_md": (
            "Spätestens beim Endspiel macht Darts in der **Gruppe** am meisten Spaß. Wer dafür eine Kneipe sucht, sollte sich "
            "**früh kümmern**: An Finalabenden sind die Plätze vor der Leinwand schnell weg. Ein paar Tipps für einen "
            "guten Abend: Wer mag, kommt **verkleidet** wie die Fans im Ally Pally, ein **Schild mit „180“** schadet nie, und wer "
            "zwischendurch selbst werfen will, sucht sich eine Kneipe mit **freier Scheibe** – nicht jede Sportbar hat "
            "beides.\n\n"
            "Sollte in Düsseldorf doch noch ein **Public Viewing** zum Finale angekündigt werden, nehmen wir es in den "
            "Kalender auf. Alles, was in den nächsten Tagen los ist, findet ihr unter [Entdecken](/entdecken), und noch "
            "mehr Kneipen mit Darts, Billard und Fußball im Guide [Kneipen & Bars](" + KB + ")."
        )},
    ],
    "faq": [
        {"frage": "Gibt es ein Public Viewing zur Darts-WM in Düsseldorf?",
         "antwort": "Ein offizielles Public Viewing gibt es bisher nicht. Gut schauen lässt sich die WM zum Beispiel bei The Irish Pub bei Fatty's in der Altstadt mit Leinwand und vier Steeldart-Boards, in "
                    "der Sportkneipe Zum goldenen Fass in Flingern mit Großleinwänden oder in den beiden Sutton's Irish "
                    "Pubs in der Altstadt und in Derendorf."},
        {"frage": "Wo läuft die Darts-WM gratis im Fernsehen?",
         "antwort": "Sport1 zeigt die WM im Free-TV und im Livestream auf sport1.de, zum letzten Mal vor dem Wechsel zu "
                    "ProSiebenSat.1. Dazu kommt der DAZN-Darts-Kanal bei Pluto TV ohne Abo. DAZN selbst zeigt alle Spiele "
                    "im Abo."},
        {"frage": "Wo kann man in Düsseldorf selbst Darts spielen?",
         "antwort": "Etwa in der Dartkneipe Kürten 40 in Rath, in der Beerpongbar in der Altstadt, im Billardzentrum in "
                    "Heerdt, bei Fatty's in der Altstadt und im Zum goldenen Fass in Flingern."},
    ],
}

BEITRAEGE = [DARTS]
