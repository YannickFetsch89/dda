"""Redaktionsbeitrag vom 10.12.2026 (Auftraggeber: Entwurf von Dan Suttner „Das geht an Silvester“, Fokus Partys, dazu
Silvester-Specials und -Menüs). Geschrieben in der Claude-Code-Session; Datenbasis: Eventkalender 30.12.2026–1.1.2027
und Orte-Guide (Club-Beschreibungen). Nur eingebettete Events, keine Uhrzeiten/Preise im Text (stehen in den Karten).
SQL bzw. Anlegen: beitraege_sql.py.
"""
from datetime import date

CLUBS = "/guides/clubs"

SILVESTER = {
    "id": "5b1f0c7e-3d2a-4c8e-9f61-2a7d4e8b6c10",
    "slug": "silvester-in-duesseldorf-2026",
    "rubrik": "nachtleben",
    "autor_slug": "dan-suttner",
    "titel": "Das geht an Silvester: Partys, Menüs und Alternativen in Düsseldorf",
    "seo_titel": "Silvester 2026 in Düsseldorf: Partys, Menüs & Tipps",
    "teaser": "Fünf Partys im Stahlwerk, Rave im R25, Glamour im Ratinger Hof, Menü zum Teilen oder Tempelglocke statt "
              "Böller: so feiert Düsseldorf ins Jahr 2027.",
    "kurzfassung": [
        "Große Partynächte am 31. Dezember: Silvester XXL im Stahlwerk, fünf Locations an den Kasematten, Best of zakk.",
        "Für Tanzwütige: Hard Techno im R25, House in der Schleuse Zwei, Club-Nacht in den Rudas Studios.",
        "Bunt und laut: GLAM BANG! im Ratinger Hof und die große Silvesterparty im Foyer des Schauspielhauses.",
        "Erst essen, dann feiern: vier Gänge japanische Fusionküche im Zweigleisig.",
        "Ohne Böller: Comedy, Beethovens Neunte in der Tonhalle und die Tempelglocke im EKŌ-Haus.",
    ],
    # Aufmacher und Zwischenbild: Fotos von Pexels (Auftraggeber 11.12.2026), im Bucket als Varianten eingetragen
    "hero_bild": "/magazin-bilder/5b1f0c7e-3d2a-4c8e-9f61-2a7d4e8b6c10/foto-20261211114603-0974.webp",
    "hero_alt": "Buntes Feuerwerk am Nachthimmel neben einem beleuchteten Riesenrad",
    "hero_nachweis": "Pexels",
    "gueltig_von": date(2026, 12, 30),
    "gueltig_bis": date(2027, 1, 1),
    "naechste_pruefung": date(2026, 12, 22),
    "ort_slugs": ["stahlwerk-duesseldorf-lierenfeld", "kulturschlachthof-r25", "ratinger-hof-duesseldorf-altstadt",
                  "nachtresidenz-duesseldorf-pempelfort", "restaurant-zweigleisig-pempelfort"],
    "quellen": [{"titel": "dies.das.düsseldorf: Veranstaltungen an Silvester",
                 "url": "https://diesdas.events/tag/2026-12-31", "abgerufen_am": "2026-12-10"}],
    "datenbasis": "Eventkalender 30.12.2026–1.1.2027 und Orte-Guide (Clubs), Stand 10.12.2026",
    "abschnitte": [
        {"ueberschrift": "", "text_md": (
            "Silvester ist die eine Nacht im Jahr, in der **wirklich alle gleichzeitig** ausgehen wollen. Das macht sie schön – "
            "und ein bisschen kompliziert. Wer erst am Abend selbst überlegt, wohin es gehen soll, steht oft vor vollen "
            "Türen oder landet doch wieder auf dem Sofa. Deshalb hier der Überblick: von der **großen Sause** mit fünf "
            "Partys unter einem Dach über **harten Techno** bis zur **Glamour-Party mit Drag-Show**. Dazu kommen Ideen für alle, die lieber erst "
            "gut essen, lachen oder **ganz ohne Feuerwerk** ins neue Jahr gehen wollen.\n\n"
            "Ein Tipp vorab: Für die meisten Silvesterpartys gibt es Tickets nur im **Vorverkauf**, manche haben gar keine "
            "Abendkasse. Wer sich entschieden hat, sollte also nicht zu lange warten. Alle Daten, Startzeiten und "
            "Ticket-Links stehen in den Karten unter den Tipps."
        )},
        {"ueberschrift": "Die großen Partynächte am 31. Dezember", "text_md": (
            "Wer an Silvester einfach nur tanzen will, ohne sich auf eine Musikrichtung festzulegen, ist im **Stahlwerk** "
            "in Lierenfeld richtig. Bei **„Silvester XXL“** laufen gleich **fünf Partys unter einem Dach**, vom Disco-Klassiker "
            "über 80er-Hymnen und den 90er-Dancefloor bis zu den Beats der 2010er. Am Mikro und an den Decks stehen "
            "**Buffalo & Wallace**, dazu gibt es Giveaways und einen großen Countdown. Das ist die Party für **Gruppen**, in denen "
            "jeder etwas anderes hören will. Zutritt erst ab 18 Jahren.\n\n"
            "{{event:9ac9aa7d-edb2-4530-907f-a467498b8e18}}\n\n"
            "Direkt am Rhein feiern die **Kasematten** in der Altstadt: **fünf Locations, eine Nacht**, mitten an der "
            "Uferpromenade. Silvester an den Kasematten ist längst eine Düsseldorfer Tradition – und der Weg zum "
            "**Feuerwerk über dem Fluss** ist von hier aus besonders kurz.\n\n"
            "{{event:236ece2d-446c-4caf-84f7-1b5feb6c0fa2}}\n\n"
            "Rundum versorgt ist man beim **„Best of zakk“** in Flingern. Auf zwei Floors gibt es Hits, Charts und Classics: "
            "DJ Ingwart bringt die Mischung aus seinen Reihen wie Rock History und Hitquiz mit, MajorTom spielt 80er und "
            "Rockclub-Sounds, und Norberto diNero legt im Club Pop- und Discohits der 70er und 80er auf – unter vielen "
            "Spiegelkugeln. **Getränke an Bar, Kneipe und Lounge sind im Ticket enthalten**, dazu Canapés, warme Gerichte, "
            "ein Mitternachtssnack und eine Dessert-Station. Wichtig: **Eine Abendkasse gibt es nicht.**\n\n"
            "{{event:dcd5779f-be42-49d8-9ab3-1fff424d2e90}}"
        )},
        {"ueberschrift": "Techno, House und Club bis in den Morgen", "text_md": (
            "Für alle, die das Jahr lieber mit Bassdruck als mit Schlagern beenden: Im **Kulturschlachthof R25** in "
            "Derendorf steigt das **„Ravemania Silvester Rave Special“**. Die Reihe kennt man dort von ihren Halloween- und "
            "Winter-Wonderland-Raves, an Silvester gibt es **Hard Techno** in voller Lautstärke und einen großen Countdown. "
            "Zutritt erst ab 18 Jahren.\n\n"
            "{{event:39e22211-4941-4a01-a631-ee1f6345e24c}}\n\n"
            "Deutlich entspannter, aber nicht weniger tanzbar wird es in der **Schleuse Zwei** im Bilker Bunker. Ohne "
            "großes Brimborium legen die Hausleute Secondfloor, Karmaboy, BENINCASA und Intimo zusammen mit Majuskica "
            "**House, Electronic und Dance** auf. Ein Abend für alle, die mit Freundinnen und Freunden in kleinerem Rahmen "
            "feiern wollen – das Motto: **früh kommen, lange bleiben**.\n\n"
            "{{event:e58a63c8-0639-4dff-bbc6-3902b753d87c}}\n\n"
            "Die **Rudas Studios** im Medienhafen feiern ebenfalls ins neue Jahr. Der Club sitzt in einem ehemaligen **Film- "
            "und Tonstudio**, mit erhöhter Bar, Bühne und Lounge – genug Platz für eine große Silvesternacht.\n\n"
            "{{event:ef4c2fe2-c37b-4e36-b43d-604fd30672dd}}\n\n"
            "Im **The Paradise Now** legen **David Christopher** und **Dante T.** zur New Year's Eve auf – eine "
            "Club-Nacht für alle, die das Jahr mit den Resident-DJs ausklingen lassen wollen.\n\n"
            "{{event:9951ee1f-9987-4bd4-a9ad-21b7da3a80ad}}"
        )},
        {"ueberschrift": "Glamour, Drag und Bühne", "text_md": (
            "Der **Ratinger Hof** in der Altstadt ist seit den 70ern ein Kult-Ort, und an Silvester wird er zur "
            "Glamour-Bühne: Bei **„GLAM BANG!“** sind **KOLLEKTIV KWEER** die Headliner, es gibt **Konfetti-Kanonen, Pop-Drag-Shows** "
            "und eine bunte Crowd aus der ganzen Stadt. Das Motto: Come as queer as you are – also so kommen, wie man "
            "sich wohlfühlt. Am Einlass wird das Alter kontrolliert, deshalb unbedingt einen **Ausweis** mitbringen.\n\n"
            "{{event:59d659aa-5782-4254-88af-f4c0872079dc}}\n\n"
            "Eine ungewöhnliche Adresse für den Jahreswechsel ist das **Düsseldorfer Schauspielhaus**. Bei der „Großen "
            "Silvesterparty“ wird das **Foyer zur Bühne**: Auftritte, **Live-DJs**, eine eigens gestaltete **Cocktailbar** und "
            "einige Überraschungen. Wer vorher schon im Theater sitzt, muss für die Party nicht einmal das Haus "
            "wechseln.\n\n"
            "{{event:c6d2fe50-2011-4c6a-a15b-f8bf16f8f831}}"
        )},
        {"ueberschrift": "Mottopartys: Tropicana, Bollywood und Singles", "text_md": (
            "Wer es thematisch mag, hat an Silvester die Wahl. Der **Liverpool Club** lädt zum **„Silvester Club Tropicana“** "
            "in die **Graf Eventlocation** und feiert bis in die frühen Morgenstunden.\n\n"
            "{{event:0066a9c1-ef82-44cb-b5b6-8f027d9872d1}}\n\n"
            "Im **Klub Kulb** wird zu **Bollywood-Hits** getanzt – ein Abend, der garantiert anders klingt als die "
            "Partys nebenan.\n\n"
            "{{event:ed3c55bb-25e7-4d21-a98f-a1721bc15ca4}}\n\n"
            "Silvester allein ist nicht euer Ding? Die **Single-Party** im **Mississippi** verbindet Jahreswechsel-Stimmung "
            "mit der Gelegenheit, **neue Leute** kennenzulernen – anstoßen inklusive.\n\n"
            "{{event:7ba613ad-a478-444b-9c9b-0cb186d97728}}\n\n"
            "Die **Nachtresidenz** an der Bahnstraße, ein Großclub in einem **alten Theater mit Kuppelsaal**, setzt auf "
            "aufwendige Partyreihen. An Silvester steigt hier **„Sweet Heaven“**.\n\n"
            "{{event:643a1cba-70c7-441e-81f3-bbabc182bcce}}"
        )},
        {"ueberschrift": "Warm-up am 30. Dezember", "text_md": (
            "Wer es kaum erwarten kann oder an Silvester selbst schon verplant ist: Die Nachtresidenz feiert bereits am "
            "Vorabend die **„Energy Pre Silvester Party“**. Ein guter Grund, das Jahr **gleich zweimal** zu verabschieden.\n\n"
            "{{event:3e1499bd-833f-4742-b162-68a51642d866}}\n\n"
            "{{bild:foto-20261211114605-242c | Goldene Girlande mit dem Schriftzug „Happy New Year“ vor einer hellen Wand im Sonnenlicht | Foto: Karolina Grabowska / Pexels}}"
        )},
        {"ueberschrift": "Erst gut essen, dann feiern", "text_md": (
            "Nicht jeder Silvesterabend muss auf der Tanzfläche beginnen. Im **Zweigleisig** in Pempelfort gibt es ein "
            "**Silvestermenü** mit **vier Gängen japanischer Fusionküche** zum Teilen, wahlweise **klassisch oder vegetarisch**. Los "
            "geht es mit einem Aperitif, dann folgen Signature Tapas mit Gyoza und Garnelen-Popcorn, ein **Sushi-Sharing** "
            "mit drei Rollen, warme Gerichte vom Teppanyaki-Grill und zum Schluss **Mochi-Eis** mit Mandarinenkompott. "
            "Klassische und vegetarische Menüs lassen sich innerhalb einer Gruppe kombinieren – praktisch, wenn nicht "
            "alle am Tisch dasselbe essen. **Allergien** bitte bei der Reservierung angeben.\n\n"
            "{{event:6661107f-f68b-4758-953b-8bc54a0a5cc7}}\n\n"
            "Wer nach dem Essen nicht mehr weit gehen will, feiert in der **MIA Restobar** von Silvesterabend bis in "
            "die frühen Morgenstunden. Und beim „Best of zakk“ sind Essen und Getränke ohnehin schon "
            "dabei. Weitere Ideen für ein gutes Abendessen vor der Party stehen im Guide "
            "[Restaurants & Cafés](/guides/restaurants-cafes).\n\n"
            "{{event:f5117b9c-1f7f-4ac8-9926-84038328d292}}"
        )},
        {"ueberschrift": "Lachen statt Böllern", "text_md": (
            "Wer das alte Jahr lieber weglacht, hat zwei gute Möglichkeiten. Im **Comedy Club Düsseldorf** gibt es das "
            "**„Comedyflash Silvester Spezial“** – **Stand-up** nach amerikanischem Vorbild, mit erfahrenen Comedians und "
            "Newcomern aus der Düsseldorfer Szene. Die Show läuft am Silvesterabend gleich zweimal, so passt sie vor "
            "eine Party oder ersetzt sie ganz.\n\n"
            "{{event:1f83762a-a222-472b-8bc2-cf8f32091597}}\n\n"
            "Für viele gehört Silvester im **Kom(m)ödchen** einfach dazu. Das Ensemble spielt **„Nö. Eine Entgleisung“** in "
            "zwei Vorstellungen, ein **Freigetränk** ist im Ticket enthalten. Danach geht es raus an den Rhein zum "
            "Feuerwerk.\n\n"
            "{{event:bad0f724-07a2-433f-9be7-a1d01a4f2f36}}"
        )},
        {"ueberschrift": "Festlich: Beethoven und die Berliner Philharmoniker", "text_md": (
            "In der **Tonhalle** klingt das Jahr seit 2015 traditionell mit **Beethovens Neunter** aus. Christoph Spering "
            "dirigiert Chorus Musicus Köln und Das Neue Orchester – die **„Ode an die Freude“** als Schlussakkord für das "
            "ganze Jahr. Danach ist noch genug Zeit, um weiterzuziehen.\n\n"
            "{{event:57e5bab7-85df-446a-9e46-50890ea5f380}}\n\n"
            "Etwas lässiger geht es im **Atelier Kino**: Dort läuft das **Silvesterkonzert der Berliner Philharmoniker** live "
            "auf der großen Leinwand – **Konzertsaal-Gefühl im Kinosessel**.\n\n"
            "{{event:b2bd8878-f2b2-4f98-aae8-14590039b563}}"
        )},
        {"ueberschrift": "Ganz anders: die Tempelglocke im EKŌ-Haus", "text_md": (
            "Die vielleicht ruhigste Art, das Jahr zu verabschieden, gibt es linksrheinisch in Lörick. Im **EKŌ-Haus der "
            "Japanischen Kultur** wird beim **Joya-no kane** die **Tempelglocke** angeschlagen, ein japanischer Silvesterbrauch "
            "mit **108 Schlägen**. Das Besondere: Besucherinnen und Besucher dürfen die **Glocke selbst anschlagen**. Eine "
            "Anmeldung ist nicht nötig, vor Ort gibt es Getränke und die Tierkreiszeichen für 2027. Wer vorher an der "
            "Jahresendzeremonie im Tempel teilnimmt, hat beim Glockenschlagen Vorrang.\n\n"
            "{{event:85478e89-11e1-4f8c-a26e-2dc746151eb2}}"
        )},
        {"ueberschrift": "Neujahr am 1. Januar: mit Schwung ins Jahr", "text_md": (
            "Wer am Neujahrstag wieder fit ist, kann gleich weitermachen. Beim **Neujahrskonzert** der **Düsseldorfer "
            "Symphoniker** in der Tonhalle steht Bar Avni am Pult, Schlagzeuger Christoph Sietzen ist der Solist. Auf dem "
            "Programm stehen unter anderem Bizets Carmen-Suite, Leroy Andersons **„The Typewriter“** mit der Schreibmaschine "
            "als Soloinstrument und Steve Reichs „Clapping Music“ – ein Konzert mit viel Rhythmus und Humor.\n\n"
            "{{event:212073ea-4793-4867-bfcf-cb236a1d0c35}}\n\n"
            "Ruhiger beginnt das Jahr im **EKŌ-Haus**: Dort begrüßen die Priester das neue Jahr mit der "
            "**Gantan-e-Zeremonie**, vor Ort oder im Livestream.\n\n"
            "{{event:367adead-074a-40f2-af94-28bde53d6b0c}}"
        )},
        {"ueberschrift": "Noch nichts dabei?", "text_md": (
            "Alles, was an Silvester los ist, steht gesammelt auf unserer [Silvester-Tagesseite](/tag/2026-12-31). "
            "Welcher Club zu welcher Musik passt, zeigt der [Club-Guide](" + CLUBS + "), und für den Absacker danach "
            "lohnt ein Blick in [Kneipen & Bars](/guides/kneipen-bars). **Kommt gut rein!**"
        )},
    ],
    "faq": [
        {"frage": "Wo kann man an Silvester in Düsseldorf feiern?",
         "antwort": "Große Partys gibt es zum Beispiel im Stahlwerk mit fünf Partys unter einem Dach, an den Kasematten direkt am Rhein, im "
                    "zakk mit Essen und Getränken im Ticket, im Kulturschlachthof R25 mit Hard Techno und im Ratinger Hof "
                    "mit der Glamour-Party GLAM BANG!."},
        {"frage": "Was kann man an Silvester in Düsseldorf ohne Party machen?",
         "antwort": "Zum Beispiel Comedy im Comedy Club oder im Kom(m)ödchen, Beethovens Neunte in der Tonhalle, das "
                    "Konzert der Berliner Philharmoniker im Atelier Kino oder die Tempelglocke im EKŌ-Haus der "
                    "Japanischen Kultur."},
        {"frage": "Wo gibt es ein Silvestermenü in Düsseldorf?",
         "antwort": "Das Restaurant Zweigleisig in Pempelfort bietet ein Menü mit vier Gängen japanischer Fusionküche zum "
                    "Teilen, klassisch oder vegetarisch. Beim Best of zakk sind Essen und Getränke im Ticket enthalten."},
    ],
}

BEITRAEGE = [SILVESTER]
