-- Guide-Texte: Sätze mit Bewertungs-Floskeln in eigener Stimme (2026-12-02, ohne Vorschau freigegeben)
-- Nur Zeilen, deren Text seit dem Lauf unverändert ist (md5). Zurück: siehe Ende der Datei.
begin;
create table if not exists public.orte_texte_floskeln_sicherung_2026_12_02 as
  select id, beschreibung, now() as gesichert_am from orte where id in (
    '2b7e4aae-44c9-4dc4-8220-5ff35484aa7a',
    '2e43a092-63fe-4d7b-a66b-69988bbaa531',
    '5998ee53-4343-4bea-9901-8b458a008536',
    '74f71d0c-19be-4ab9-981c-9105c59dd3c6',
    'ab17139d-0a24-416a-8158-528a5b16cd70',
    'e50daf64-c6fc-48e8-81e4-6c7934c62fea',
    '23f5bb38-d098-4b9c-9546-0a4f2d9b79bc',
    '12bdac8a-af73-4229-b55b-b10c7c2165e4',
    '0d3b7b46-d05b-4853-9d15-c569976c6801',
    '08547c4f-6e88-4181-9eff-e0ca9f396298',
    '24725379-c5b6-44de-9892-97e9c940c573',
    '07e69f76-4b14-4262-9062-9eb0cac3a700',
    '35c4d259-64ef-4d91-8aeb-1cbbb3a7a509',
    '28524fa0-d472-4984-9d04-ca1e3426f068',
    '3914a59a-ccaf-4990-b2b5-f32e18657965',
    '27d67718-049f-42b0-a3d5-ec87b2753033',
    '3983f987-0a66-4e30-a3a1-ea2ac22a72d2',
    '40e9e63c-80eb-4844-8cda-9ff8a018f543',
    '45bf2e0e-3b2e-4e2e-a285-fb3bc11a10d5',
    '4a06efd5-c398-46ca-a86c-458374737600',
    '3caa6332-f988-49eb-91ad-397f485ab056',
    '4fa5e0c5-2c68-4ada-94ef-9e43dc79d03d',
    '55019db3-c0a0-4443-a8a2-3128175bceb2',
    '4abf229f-bcb0-454a-a979-e7ea8d93d839',
    '53336c92-9415-43d7-86a5-8b49b7b90ce0',
    '676da228-02c5-428c-aaf3-0e0e2b379548',
    '5f87178c-4105-4492-843f-a03fe7d82d9b',
    '6bac2a26-3bad-42fa-a6a2-3ec81e00c236',
    '6012db0c-c3bb-47e8-9a5b-40cdd7400f55',
    '6439cab3-5d84-4ee7-8e14-5a9fd40cc2bb',
    '648cb0fa-cec9-4ef5-9577-a291fbcf1b79',
    '6e674a0d-e009-4816-83e9-4d811ad30e00',
    '86c8c734-659c-4de8-b577-c3442704db5c',
    '7ad99fc5-3e5f-4164-907a-d620f1c85849',
    '8b0ec775-4668-40a3-ab31-7a1db07a55fd',
    'a2b8d47f-eb8f-40a8-baaa-bca1bdc72ad8',
    '9827fd8f-5a0b-42de-97f6-499b74cc458a',
    '6e114453-35c9-4a79-b098-df63cdc606a8',
    'a6086961-7254-4481-8b68-8a032d80b7c7',
    '6e9c6a24-9b3b-430d-ab70-fce5c7780225',
    'afbd85b1-de42-4575-91a0-01f3f37979ce',
    'ac05a1d4-9f97-42af-bd7a-9888baeaffab',
    'c2f0715e-84e5-4642-8937-87feb1850c8f',
    'b9537b15-56c0-4094-ad4e-99e756a41020',
    'b8cca905-633a-40f1-9313-07dbc403e988',
    'ba283740-de20-495c-94c3-f2f76ae0f021',
    'dd03b653-dbdc-4344-b444-6d2028fbf883',
    'df62a7cf-17e4-4b52-b17e-3ce2ebfdf9fe',
    'e42f87e1-08dd-4135-86ff-f5a0fd3a83ca',
    'ea477708-bcb6-4ffa-92c1-d267694044d8');
alter table public.orte_texte_floskeln_sicherung_2026_12_02 enable row level security;
update orte set beschreibung = replace('Im Lay Thai Restaurant & Lounge in Düsseltal fühlt man sich schnell wohl. Die Küche ist **authentisch thailändisch**, frisch und aromatisch gewürzt, die Gerichte schmecken wie in Thailand. Empfehlenswert sind das **knusprige Entengericht**, das rote Curry und das Mango-Sticky-Rice als Dessert. Auf der Karte stehen Nudel- und Fleischgerichte, verschiedene Currys, Desserts sowie Wein und **Cocktails**, und für Fisch-, Fleisch- und vegetarische Liebhaber ist genug dabei.

Das Ambiente ist **schick und gemütlich**, perfekt für einen entspannten Abend zu zweit oder mit Freunden. Das aufmerksame, **sehr freundliche Personal** sorgt dafür, dass man sich rundum willkommen fühlt. Wer gerne gut thailändisch isst, ist hier genau richtig.', chr(13), '') where id = '2b7e4aae-44c9-4dc4-8220-5ff35484aa7a' and md5(beschreibung) = '2695beb494dfa2e80bd43ea0170848cd';
update orte set beschreibung = replace('Wer Pancakes liebt, sollte im Buni Café in der Stadtmitte vorbeischauen. Die Pancakes kommen herrlich **leicht und luftig** auf den Tisch und machen richtig satt. Auch die **Soufflés** überzeugen: sehr fluffig und trotz der süßen Toppings nicht zu süß. Die Desserts sehen ästhetisch und schön aus, das Essen macht also schon optisch Lust.

Man bestellt vorne am Tresen, und wer früh kommt, findet meist noch schnell einen Platz. Empfehlenswert ist auch der **Matcha**. Das Team macht alles **mit viel Liebe**, das merkt man beim Besuch. Ein schöner Ort für eine **süße Pause** zwischen Shopping und Stadtbummel.', chr(13), '') where id = '2e43a092-63fe-4d7b-a66b-69988bbaa531' and md5(beschreibung) = 'cb26de86750038e31182fc6c6e80fa2a';
update orte set beschreibung = replace('Wer gutes Essen zum Teilen mag, ist bei Ross & Reiter in Derendorf genau richtig. Die Gerichte kommen im **Tapas-Stil** auf den Tisch, sodass man sich durch viele Kleinigkeiten probieren kann. Die Küche ist wirklich lecker, auf **Sterneniveau**, aber ohne Schnickschnack drumherum. Besonders gelungen sind die **veggie Gerichte**, etwa die Spargel Ceviche und der Bimi Brokkoli. Zum Abschluss passt das Softeis mit warmer Schokosauce.

Die ausgezeichneten Weine gibt es auch **glasweise**. Das Ambiente ist warm, stylisch und entspannt, die Einrichtung schön und locker. Das Personal bleibt auch bei vollem Haus freundlich und aufmerksam. Ideal für einen gemütlichen **Abend mit Freunden** oder einen kleinen Happen und ein Glas Wein.', chr(13), '') where id = '5998ee53-4343-4bea-9901-8b458a008536' and md5(beschreibung) = '8704dcad6cc764332188b93315669643';
update orte set beschreibung = replace('Wer in Unterbilk einen Abend mit gutem Essen und entspannter Stimmung sucht, sollte im Oy vorbeischauen. Das Ambiente ist locker und unkompliziert, was sofort für eine **Wohlfühlatmosphäre** sorgt, und das Personal ist ausgesprochen freundlich und aufmerksam.

Die Vorspeisen sind **ideal zum Teilen**, damit man gemeinsam verschiedene Dinge probieren kann. Ein Highlight sind die **Austern**, die auf dem Gehsteig serviert werden und mit Sojasauce und rotem Fischrogen eine raffinierte Note bekommen. Auch die **hausgemachten Pommes** sind knusprig und lecker.

Zum Abschluss lohnt sich ein Dessert, das vielen als schöner Ausklang des Abends in Erinnerung bleibt. Wer hier essen möchte, sollte **besser reservieren**, denn das Restaurant ist sehr beliebt.', chr(13), '') where id = '74f71d0c-19be-4ab9-981c-9105c59dd3c6' and md5(beschreibung) = 'e3d6cbd2411681f44f92a7e19928c1a3';
update orte set beschreibung = replace('Wer in Unterbilk Lust auf **italienische Küche** hat, ist bei 60 Seconds to Napoli richtig. Die Pizza ist lecker, und selbst bei vollem Haus kommt sie innerhalb weniger Minuten auf den Tisch, was den Abend entspannt macht. Eine gute Wahl sind auch die **Trüffelnudeln**, und die Portionen sind großzügig und mehr als ausreichend.

Die Atmosphäre ist **modern und einladend**, geprägt von kräftigen Farben wie Royalblau, Schwarz und Braun. Das Restaurant ist großzügig angelegt, mit bequemen Stühlen und Bänken sowie Sitzplätzen drinnen und draußen.

Am Abend darf es ordentlich lebhaft zugehen, daher passt der Laden eher zu einem **geselligen Essen** mit Freunden oder der Familie als zu einem ruhigen Date. Auch die Bar ist ein Pluspunkt, denn dort gibt es **Cocktails**, und das freundliche Personal sorgt für ein willkommenes Gefühl.', chr(13), '') where id = 'ab17139d-0a24-416a-8158-528a5b16cd70' and md5(beschreibung) = '94db5e852a411c48fa8740576cc3402e';
update orte set beschreibung = replace('Im Gangelshof in Oberbilk wartet ein **Mediterranes Restaurant**, das mit einer angenehmen, einladenden Atmosphäre punktet, in der man sich schnell wohlfühlt. Ein Pluspunkt ist der Service: Die Bedienung ist freundlich, aufmerksam und professionell und sorgt dafür, dass der Abend noch entspannter wird. Die Speisekarte bietet Pizza, Lachs, Avocado und Pommes, und eine klare Empfehlung ist der **Schokoladenkuchen**, der ausgezeichnet und sehr lecker ist.

Das Ambiente ist **stilvoll eingerichtet** und passt auch gut in die Weihnachtszeit. Das Publikum ist **bunt gemischt**, sodass sich hier ganz unterschiedliche Gäste zu Hause fühlen.

Wer es ruhig mag, sollte an einem vollen Abend mit etwas Geräuschpegel rechnen. Für ein **entspanntes Essen** mit netter Begleitung ist der Laden ein guter Tipp.', chr(13), '') where id = 'e50daf64-c6fc-48e8-81e4-6c7934c62fea' and md5(beschreibung) = '07e751d79d20077f4a50b18cc0490ca1';
update orte set beschreibung = replace('Wer beim Döner Wert auf **frisches Gemüse** legt, ist bei MY Gemüse Döner in Unterbilk gut aufgehoben. Das Fladenbrot ist außen knusprig und innen weich, dazu kommt eine angenehm dicke Füllung, die richtig satt macht. Ein Highlight sind die **vielen Soßen**, die alle sehr lecker sind, und der knackige, frische Salat. Wer mag, bestellt den Döner mit frittiertem Gemüse dazu, das eine gute Idee ist.

Auch die vegetarischen Varianten lohnen sich: Der **Seitan-Döner** ist würzig und saftig, der Halloumi angenehm mild und weich, und die Falafel außen knusprig, innen locker. Dazu kommen gegrilltes Gemüse und ein Spritzer Limette oder eine Prise Sumach.

Drinnen gibt es mehrere Sitzplätze, draußen ein paar weitere. Das **Personal ist freundlich**, herzlich und gut gelaunt, man fühlt sich schnell willkommen und wird auch bei vollem Laden wiedererkannt. Der Ort passt für einen **schnellen, sättigenden Mittagshunger** oder ein gemütliches Essen zwischendurch.', chr(13), '') where id = '23f5bb38-d098-4b9c-9546-0a4f2d9b79bc' and md5(beschreibung) = '18bbfe0d04587f7b527d9e864868b2f9';
update orte set beschreibung = replace('Unscheinbar wirkt der Laden von außen, doch hinter der Fassade in Derendorf wartet ein **richtig guter Döner**. Das **Brot ist knusprig** und dabei nicht trocken, die Soßen sind gut, und das Gemüse kommt frisch auf den Teller. Das Fleisch ist saftig und gut gegrillt, mit schöner Würze. Wer es kleiner mag, bekommt eine **Mini-Variante**, die satt macht.

Das Personal begrüßt einen freundlich, und wenn es doch etwas dauert, kann man sich draußen hinsetzen, wo es **genügend Sitzplätze** gibt. Ideal für eine **schnelle Mittagspause** oder einen Döner zwischendurch, auch an warmen Tagen.', chr(13), '') where id = '12bdac8a-af73-4229-b55b-b10c7c2165e4' and md5(beschreibung) = 'ead7425a81921a8b565fad6fdd160939';
update orte set beschreibung = replace('Wer bei Soupday einkehrt, bekommt vor allem eines: **handgezogene Nudeln**, die frisch und hausgemacht auf den Tisch kommen. Man merkt sofort, dass hier mit Sorgfalt gearbeitet wird. Die **Brühe ist angenehm leicht** und aromatisch, ideal für warme Tage, und das Fleisch in der Suppe ist sehr zart. Besonders gern bestellt wird die handgezogene Variante mit Hühnerfleisch, wahlweise ohne Brühe mit Hühnerfleisch oder gehacktem Rind. Dazu gibt es als kleinen Snack **gedämpfte Buns**, und auch die Dampfteigtaschen sind ein Tipp.

Das Personal ist **freundlich und aufmerksam**, und der Service geht flott. Der Laden ist beliebt und oft gut besucht, aber genau deshalb lohnt es sich, einfach mal vorbeizuschauen, wenn man noch keinen Plan fürs Essen hat. Es ist ein unkompliziertes Lokal für eine **schnelle, herzhafte Mahlzeit** mitten in der Stadt.', chr(13), '') where id = '0d3b7b46-d05b-4853-9d15-c569976c6801' and md5(beschreibung) = 'f7ef506549a471ecf6dd271bbb2e0faf';
update orte set beschreibung = replace('Wer im Herzen der Altstadt eine gemütliche Adresse für italienisches Essen sucht, sollte im Casa Luigi vorbeischauen. Die **hausgemachte Pasta** steht im Mittelpunkt, dazu gibt es Pizza und klassische Hauptspeisen. Empfehlenswert sind die **Risotto mit Wildpilzen** und Speck, die Gnocchi mit Garnelen und Pistazien sowie die Linguine mit Trüffel, die geschmacklich überzeugen. Als Dessert lohnt sich die **lauwarme Pflaume in Rotweinsoße** mit Vanilleeis.

Im Sommer lädt der **ruhige Hinterhof** zum Sitzen im Freien ein. Der Service ist freundlich und aufmerksam, und die Weinempfehlung trifft den Geschmack. Ein Tisch **vorab zu reservieren** ist ratsam, besonders am Wochenende, wenn das Lokal gut besucht ist.', chr(13), '') where id = '08547c4f-6e88-4181-9eff-e0ca9f396298' and md5(beschreibung) = 'bb73fa9fe13521be933a602ad22362cc';
update orte set beschreibung = replace('Wer in Wersten einen richtig guten Imbiss sucht, sollte beim Gyros von Pepe vorbeischauen. Das Fleisch ist saftig und schön gewürzt, und weil es **frisch gespießt** und nicht tiefgekühlt ist, merkt man das im Geschmack deutlich. Dazu gibt es knackigen Salat, knusprige Pommes und ein **cremiges Tzatziki**, das vielen besonders gut schmeckt. Auch die Currywurst kommt auf den Tisch und überzeugt als solide Wahl. Der **Taxi Teller** ist der Klassiker für alle, die richtig satt werden wollen, denn die Portionen sind großzügig.

Das Personal ist **herzlich und aufmerksam**, selbst wenn der Laden voll ist. Die Einrichtung ist modern und gemütlich, sodass man sich schnell wohlfühlt. Ideal für eine **schnelle Mahlzeit zwischendurch** oder einen entspannten Abend.', chr(13), '') where id = '24725379-c5b6-44de-9892-97e9c940c573' and md5(beschreibung) = '41238697b53db2ff7e31261a81485ce7';
update orte set beschreibung = replace('Wer am **Hauptbahnhof** schnell etwas Warmes braucht, landet im Frittenwerk gut aufgehoben. Die Bestellung am **SB-Terminal** ist simpel, und danach geht es erstaunlich flott: Oft wird die Bestellung schon nach wenigen Minuten aufgerufen.

Im Mittelpunkt stehen natürlich die Fritten, die frisch und knusprig auf den Tisch kommen, etwa in der scharfen **Hot-Variante**. Dazu gibt es Beilagen, und wer Lust auf etwas anderes hat, findet eine **Klassische Currywurst** mit würziger Currysauce. Zum Abschluss locken **Churros mit Nutella**.

Das Personal ist freundlich, und das Lokal wirkt sauber. Für einen kleinen oder großen Hunger im hektischen Bahnhofsumfeld ist es eine verlässliche Wahl.', chr(13), '') where id = '07e69f76-4b14-4262-9062-9eb0cac3a700' and md5(beschreibung) = '97133bfd65041416ee21e12f4a573d71';
update orte set beschreibung = replace('Im Haus der Helden in Oberbilk wird **frisch gekocht**, und genau das schmeckt man. Wer **afghanische Küche** noch nicht kennt, findet hier einen freundlichen Einstieg, und Familien mit Kindern sind hier gut aufgehoben.

Die Gastgeber sind herzlich und kümmern sich spürbar um ihre Gäste. Das Ambiente ist cool und passend eingerichtet, und die **Deko mit den Helden** ist ein echter Blickfang.

Für einen **schnellen Bissen zwischendurch** passt der Laden perfekt, denn die Zubereitung geht erstaunlich flott. Ein Tipp ist der **Beast-Burger**, und auch die afghanischen Speisen überzeugen. Wer Wert auf perfekte Sanitäranlagen legt, sollte sich aber auf eine einfachere Atmosphäre einstellen.', chr(13), '') where id = '35c4d259-64ef-4d91-8aeb-1cbbb3a7a509' and md5(beschreibung) = '8e0cdb7f79429f9a968c8700edcac8d1';
update orte set beschreibung = replace('Wer in Ratingen auf der Durchreise ist oder einfach Lust auf etwas Frisches hat, sollte bei Kochy''s vorbeischauen. Die **Döner, Dürüm und Dönerboxen** sind richtig lecker und frisch, abwechslungsreiche Saucen runden den Geschmack ab. Auch der **Burger** macht optisch wie geschmacklich Eindruck und lohnt einen Blick auf die Karte. Wer Salat mag, wird mit frischen, schön angerichteten Schalen belohnt, bei denen man merkt, dass hier auf Qualität geachtet wird.

Man kann **draußen sitzen**, und die Atmosphäre ist entspannt und gastfreundlich. Die Inhaberin kümmert sich persönlich um die Gäste, wie man auch merkt, wenn es draußen windig wird und sofort Jacken gebracht werden. Der Service ist insgesamt freundlich und aufmerksam.

Auch **Familien mit Kindern** fühlen sich hier wohl. Für ein unkompliziertes, frisches Essen zwischendurch ist Kochy''s eine herzliche Empfehlung.', chr(13), '') where id = '28524fa0-d472-4984-9d04-ca1e3426f068' and md5(beschreibung) = '5fe0d33d98172ddd46198b2e72cb4f88';
update orte set beschreibung = replace('Die Bar Cherie in der Altstadt ist ein Ort für gemütliche Stunden bei einem Glas Wein oder einem Cocktail. Die Einrichtung ist individuell und **vintage, mit französischem Flair**, und die Atmosphäre wirkt wie in einem Wohnzimmer. Im Sommer lockt die Möglichkeit, **draußen zu sitzen**, besonders angenehm.

Die **Weinauswahl** ist gut, und dazu gibt es vorzügliche Cocktails. Der **Flammkuchen** ist lecker und bietet eine schöne Auswahl, dazu kommen kleine Gerichte.

Es wird eng und lebhaft, was gut zu einem geselligen Abend passt. Ideal für einen **Weinabend mit Freunden** oder einen entspannten Start in den Abend.', chr(13), '') where id = '3914a59a-ccaf-4990-b2b5-f32e18657965' and md5(beschreibung) = 'e822921d4b302fa2120fd6d67d7ac084';
update orte set beschreibung = replace('Wer Sushi mag, das über den Standard hinausgeht, sollte bei Barbado Sushi and Bowls in Gerresheim vorbeischauen. Die Kreationen sind **außergewöhnlich** und so nicht überall zu finden, dazu kommen frische, saftige Rollen, die schön angerichtet sind. Neben California, Philadelphia und Unagi Maki gibt es Crunch Mix, **gebackenes Lachs-Sushi** und Mochi zum Nachtisch, und auch die Tom-Yam-Suppe ist eine Empfehlung. **Süßkartoffel-Pommes** sind eine willkommene Beilage.

Vor Ort gibt es nur ein paar Plätze, drinnen wie draußen, denn der Laden lebt vor allem vom **Mitnehmen und Liefern**. Bestellt man nach Hause, kommt das Essen flott und zuverlässig an. Der Service ist **sehr freundlich und schnell**, und die Atmosphäre ist angenehm.', chr(13), '') where id = '27d67718-049f-42b0-a3d5-ec87b2753033' and md5(beschreibung) = '576608c90582812719509342d2f061b9';
update orte set beschreibung = replace('Im Sabo in Düsseltal sitzt man in einem eleganten Lokal mit weißen Wänden und großen Fenstern, und genau dieses Zusammenspiel aus Ruhe und Stil macht den Besuch so angenehm. Die **türkische Küche** setzt auf Fleisch und Fisch, dazu gibt es Wein, und man schmeckt, dass hier auf hochwertige Zutaten gesetzt wird.

Die **Vorspeisenplatte** kommt liebevoll arrangiert auf den Tisch, mit knusprigen Kleinigkeiten, würzigem Gemüse und cremigen Dips. Bei den Hauptgerichten überzeugt die zarte Fleischqualität, etwa beim Lamm, und die Saucen fügen sich harmonisch ein. Wer Fisch mag, sollte nach dem **Tagesfisch** fragen, den der Hausherr persönlich empfiehlt und der sorgfältig zubereitet ist. Der Service ist herzlich, aufmerksam und nimmt sich Zeit für Fragen zu Gerichten und Zutaten.

Auch zum **Frühstück** lohnt sich ein Besuch mit frischem, warmem Brot und liebevoll angerichteten Schälchen. Ideal für einen **besonderen Abend**, eine Feier oder einen entspannten Sonntagvormittag.', chr(13), '') where id = '3983f987-0a66-4e30-a3a1-ea2ac22a72d2' and md5(beschreibung) = '61cc97bbe078a4a7b5958090effbf55b';
update orte set beschreibung = replace('Wer beim Haus des Döners in Neuss Lust auf einen Döner hat, wird mit **frischen Zutaten** belohnt. Salat, Soßen und die Fleischspieße wirken frisch, und auch der Laden selbst macht einen sauberen Eindruck.

Geschmacklich überzeugt vor allem das Fleisch: Das **Kalbfleisch** ist lecker und saftig gegrillt. Das **Fladenbrot ist knusprig**, aber nicht trocken, und der Döner ist gut gelegt. Die Soßen sind richtig lecker, wobei die **scharfe Soße** ihrem Namen alle Ehre macht. Man kann den Döner gut mit oder ohne Soße genießen.

Auch Service und Ambiente im Laden stimmen, was ihn zu einem sympathischen Stopp für den **schnellen Hunger** macht. Wer einfach mal testen möchte, wird hier sehr wahrscheinlich nicht enttäuscht.', chr(13), '') where id = '40e9e63c-80eb-4844-8cda-9ff8a018f543' and md5(beschreibung) = '1bdfd8766b42adc2777be92f3241faad';
update orte set beschreibung = replace('Wer in Ratingen **italienisch essen** möchte, ist im La Taverna Nuova gut aufgehoben. Die Karte ist klein und sehr fein, und genau das macht den Reiz aus: Jedes Gericht wirkt durchdacht und wird schön angerichtet auf den Tisch gebracht. Ein Tipp ist die **Trüffelpasta**, dazu gibt es sehr guten Fisch. Die Küche arbeitet **handgemacht** und mit viel Qualität im Detail.

Der Service ist aufmerksam, herzlich und nimmt sich Zeit für die Gäste. Auch besondere Wünsche wie **vegane, laktosefreie** oder vegetarische Ernährung werden verlässlich berücksichtigt. Für ein Date, einen Abend mit Freunden oder ein besonderes Essen im kleinen Kreis passt das Ambiente bestens, und wer draußen sitzen möchte, findet einen schönen **Außenbereich** mit Parkplätzen.', chr(13), '') where id = '45bf2e0e-3b2e-4e2e-a285-fb3bc11a10d5' and md5(beschreibung) = '24c8b5d8da6c5b951ddf477603e7fa21';
update orte set beschreibung = replace('Bei Kerzenlicht lässt es sich im Reef and Beef in Pempelfort wunderbar essen. Die Küche setzt auf **Steaks in allen Größen**, dazu feine Fischgerichte und Meeresfrüchte. Ein Highlight sind die **Trüffel-Stampfkartoffeln**, die als Beilage richtig glänzen. Die Vorspeisen wie **Tiger Prawns** aus der Pfanne oder der Maryland Crab Cake kommen lecker und hübsch angerichtet auf den Tisch, und das Tatar überzeugt mit seiner eleganten Anrichtung.

Die **Weinkarte** ist umfangreich und originell gestaltet, und die Beratung gilt als kompetent. Der Service ist aufmerksam und herzlich, das Ambiente fein und gediegen. Ideal für ein **besonderes Abendessen zu zweit** oder mit Freunden, wenn man gutes Fleisch und einen schönen Abend schätzt.', chr(13), '') where id = '4a06efd5-c398-46ca-a86c-458374737600' and md5(beschreibung) = '85e4ae45ef6b6b6741142491ae3f6384';
update orte set beschreibung = replace('Takezo in der Stadtmitte fühlt sich beim Betreten sofort nach Japan an, und man vergisst für einen Moment, dass man mitten in der Stadt sitzt. Im Mittelpunkt stehen die **Ramen**: Die Brühe, ob Miso oder Shoyu, ist aromatisch und appetitlich, und der frische Koriander kommt in einer richtig schönen Menge dazu. Dazu passt ein japanisches Bier wie Kirin hervorragend. Auch das **Karaage** ist saftig, und mit der japanischen Mayo wird nicht gegeizt. Das **Chashu** ist ein Genuss, und das Menma kommt nicht aus der Dose, was den Unterschied macht.

Die Atmosphäre ist zwanglos und authentisch, das Personal freundlich und aufmerksam, und Einzelgäste finden einen **Platz am Tresen**. Wer **japanische Küche** mag und einen spontanen Abend mit guter Ramen sucht, ist hier genau richtig.', chr(13), '') where id = '3caa6332-f988-49eb-91ad-397f485ab056' and md5(beschreibung) = 'bf0cd14bf8b65ed1e243fc3429461b1c';
update orte set beschreibung = replace('Wer im Bilker Schorn einkehrt, sitzt in einem edlen **Landhaus-Ambiente**, das mit zeitgenössischen Gemälden geschmückt ist. Das Herzstück ist die **französisch inspirierte Gourmetküche**, die man am besten als Menü genießt. Jeder Gang wirkt durchdacht und perfekt aufeinander abgestimmt, und die Küche traut sich auch mal an Ungewöhnliches, etwa mit Schärfe und Jalapeño. Empfehlenswert sind das **Kalbsbries**, die Miesmuscheln und zum Abschluss das Basilikum-Sorbet sowie der Käsegang.

Die **Weinbegleitung** ist ein eigenes Erlebnis: Sommelier Thomas Bergk berät charmant und kompetent und stimmt die Weine genau auf den eigenen Geschmack ab. Im Sommer lädt die ruhige Außenterrasse zum Verweilen ein. Wer **Fine Dining** auf hohem Niveau schätzt, findet hier einen Abend, der sich lohnt.', chr(13), '') where id = '4fa5e0c5-2c68-4ada-94ef-9e43dc79d03d' and md5(beschreibung) = 'e57f98e4425ff0662782bbb4ffd2d428';
update orte set beschreibung = replace('Im TAM TAM in Flingern wird **vietnamesisch** gekocht, und das Essen kommt angenehm heiß und frisch auf den Tisch. Wer hier einkehrt, merkt schnell, dass mit viel Liebe und guten Zutaten gekocht wird. Das **Popeye''s Protein** ist ein Gericht, das sich zu probieren lohnt, und dazu passt eine Limonade, die klein, aber fein ist.

Der Service ist **freundlich und aufmerksam**, sodass man sich schnell willkommen fühlt. Die Einrichtung ist schön gestaltet und eher gedämpft beleuchtet, was für einen **gemütlichen Abend** passt. Auch bei gutem Besuch findet man meist problemlos einen Platz. Gut erreichbar ist das Restaurant ohne Auto: Die Straßenbahnlinien 708 und 709 halten direkt an der **Haltestelle Birkenstraße**, und die S-Bahn-Station Werhahn liegt nicht weit entfernt.', chr(13), '') where id = '55019db3-c0a0-4443-a8a2-3128175bceb2' and md5(beschreibung) = 'e74ebdd5541e7f29d75524af53f2b773';
update orte set beschreibung = replace('Wer bei Houtang in Pempelfort ein **richtig gutes Hotpot** sucht, wird hier glücklich. Man wählt eine Brühe, etwa mittelscharf mit Pilzbrühe oder eine nicht scharfe Variante, und bekommt dann eine große Auswahl an Fleisch, Fisch, Gemüse und Pilzen zum Eintauchen. Die Qualität der Zutaten wirkt sehr gut, und das Essen schmeckt allen, die hier am Tisch sitzen. Besonders zu empfehlen sind das superzarte **Rindfleisch** und die Spicy Beef Noodles, deren Schärfe sich auf Wunsch auch mildern lässt. Dazu gibt es Gurken aufs Haus, die knackig, frisch und saftig sind.

Das Ambiente ist gemütlich, mit **traditioneller Dekoration** und schöner Beleuchtung, und es ist angenehm ruhig, sodass man sich gut unterhalten kann. Das Personal begrüßt freundlich und hilft gern weiter, und die **Bestellung per Tablet** ist komfortabel. Ein Abend zu zweit oder mit Freunden ist hier genau richtig.', chr(13), '') where id = '4abf229f-bcb0-454a-a979-e7ea8d93d839' and md5(beschreibung) = 'b75beca582a89d70281926798b421b74';
update orte set beschreibung = replace('Bei BÁNH MÌ Deli in Unterbilk dreht sich alles um **frische vietnamesische Küche**, die man gerne immer wieder bestellt. Das Essen ist sehr lecker und frisch, und die Zutaten überzeugen vor allem durch ihre Qualität.

Die **Sommerrolle** gilt als echter Liebling, die Sandwiches sind ebenfalls eine Empfehlung. Wer Bowls, Curry oder Summer Rolls probiert, merkt schnell, wie sorgfältig hier gekocht wird. Das **Chilli Beef Bánh Mì** ist ein Dauerbrenner, und auch der Eistee passt bestens dazu.

Die Schärfe ist **angenehm und eher würzig** als feurig, und wer es milder mag, kann einfach nach weniger Chili fragen. **Extrawünsche** werden freundlich erfüllt, das Personal ist nett und das Essen kommt zügig auf den Tisch.', chr(13), '') where id = '53336c92-9415-43d7-86a5-8b49b7b90ce0' and md5(beschreibung) = 'f198ae912a9f85bd6c7b424d210dbaa3';
update orte set beschreibung = replace('Wer es **frisch, gesund und unkompliziert** mag, ist bei Babelli in Unterbilk richtig. Das Essen wird vor den Augen der Gäste zubereitet, man kann also beim Kochen zuschauen. Die **Falafel** überzeugen mit gutem Geschmack, dazu gibt es Tabbouleh, das frisch und lecker schmeckt. Auch das **Cig Köfte** ist gut, auch wenn es einen Hauch mehr Grün und Festigkeit vertragen könnte.

Die Ausstattung ist schlicht gehalten, dafür kommt es auf das Essen an. Wenn das Wetter mitspielt, lässt es sich auch **draußen sitzen** und genießen. Der Inhaber und sein Team sind freundlich und aufmerksam, man fühlt sich schnell willkommen. Für eine **schnelle Mahlzeit zwischendurch** ist der Laden eine gute Wahl, und zum Mitnehmen wird alles fertig auf dem Tresen bereitgestellt.', chr(13), '') where id = '676da228-02c5-428c-aaf3-0e0e2b379548' and md5(beschreibung) = 'e7eec5517bac7e3a1bf8214776f31be6';
update orte set beschreibung = replace('Die KreuzherrenEcke ist eine kleine, **urige Kneipe** in der Altstadt, etwas abseits vom großen Trubel der Feiermeile. Hier fühlt man sich schnell zuhause: Die Atmosphäre ist gemütlich und typisch für die Altstadt, wie man sie heute immer seltener findet. Der **Wirt ist herzlich**, gesprächig und empfängt Neulinge freundlich, sodass man schnell ins Gespräch kommt.

Das Angebot an Bieren ist vielfältig, und wer **Schnäpse oder Liköre** mag, ist hier bestens aufgehoben. Ein Tipp ist das Hausgetränk **Salmiakki, ein Lakritzschnaps**, das man unbedingt einmal probieren sollte. Für einen **gemütlichen Abend mit Freunden** oder einen ruhigen Drink nach einem Altstadtbummel passt dieser Ort perfekt.', chr(13), '') where id = '5f87178c-4105-4492-843f-a03fe7d82d9b' and md5(beschreibung) = 'b3d2275ee26984a0cb5e4911ebc20c10';
update orte set beschreibung = replace('Im Las Tapas in der Altstadt fühlt man sich sofort wohl: Das Lokal ist im Stil einer **rustikalen spanischen Taverne** eingerichtet und bietet ein charmantes, gemütliches Ambiente. Die **Auswahl an Tapas** ist groß, sodass sich ein Abend hier gut zum Probieren verschiedener Gerichte eignet.

Das engagierte, **freundliche und aufmerksame Personal** macht den Besuch angenehm. Der Service ist schnell, und die Atmosphäre trägt dazu bei, dass man gerne länger bleibt.

Das Lokal ist recht groß und eignet sich auch für **größere Runden**, etwa für Geburtstage oder gemeinsame Abende mit Freunden. Wer einen gemütlichen Abend mit spanischen Tapas und herzlichem Service sucht, ist hier richtig.', chr(13), '') where id = '6bac2a26-3bad-42fa-a6a2-3ec81e00c236' and md5(beschreibung) = '0d925bfe8d285181eabb82117c872ef5';
update orte set beschreibung = replace('Wer in Friedrichstadt schnell etwas Herzhaftes essen möchte, ist hier gut aufgehoben. Der **Döner** kommt frisch auf den Tisch und überzeugt mit seiner gleichbleibenden Qualität. Wer es etwas größer mag, greift zur **Dönertasche im Menü** mit Pommes und Getränk, dazu gibt es auch eine Pizza, die gut ankommt.

Das Personal zeigt sich **freundlich und nett**, sodass man sich als Gast schnell willkommen fühlt. Der Laden passt für eine **schnelle Mahlzeit zwischendurch** oder einen unkomplizierten Abend, wenn der Hunger keinen Aufschub duldet. Man kann hier ohne Bedenken auf die schnelle gut essen, und genau das macht den Imbiss zu einer verlässlichen Adresse im Viertel.', chr(13), '') where id = '6012db0c-c3bb-47e8-9a5b-40cdd7400f55' and md5(beschreibung) = 'f90a1e33e978795e77add51834816323';
update orte set beschreibung = replace('Wer in Hassels auf der Suche nach einer **unkomplizierten Pizza** ist, wird bei der Pizzeria Logo gut bedient. Bestellt man als **Selbstabholer**, sind die Pizzen meist schnell abholbereit, und sie werden stets so belegt, wie man es sich wünscht. Wer es kräftig mag, kann etwa die Pizza Italia wählen und extra Käse dazubestellen. Die **Pizza Al Salmone** überzeugt mit ihrem Geschmack, und auch die Salami- und Thunfisch-Pizza kommen gut an.

Das Lokal wirkt sauber, gepflegt und aufgeräumt, was den Besuch angenehm macht. Das Team ist freundlich und zuvorkommend, vom Chef bis zu den Fahrern. Bezahlt wird **ausschließlich bar**, das sollte man beim Besuch im Kopf haben. Für ein schnelles Essen unter der Woche oder einen **Abend zu zweit** ist das eine gute Adresse.', chr(13), '') where id = '6439cab3-5d84-4ee7-8e14-5a9fd40cc2bb' and md5(beschreibung) = 'b4fc4a601204cd9586d4a70daf302f87';
update orte set beschreibung = replace('Wer Lust auf Tacos hat, findet bei Prime Taco in der Altstadt einen netten Stopp. Empfehlenswert sind die **Tacos mit Hähnchen und Garnelen**, dazu gibt es Menüs, bei denen man sich durch die Karte probieren kann. Das Essen ist **frisch, lecker und reichlich**, sodass man garantiert satt wird.

Die Sitzplätze wirken gemütlich, hell und sauber. **Besonders herzlich** ist der Service: Samira begrüßt jeden mit einem Lächeln, und man fühlt sich direkt willkommen.

Zum Abschluss lohnt sich der **Lotus Cheesecake**, der vor Ort gebacken wird, oder ein selbst gebackener Chocolate Chip Cookie. Ein Ort für einen **entspannten Abend mit Freunden** oder ein schnelles, herzliches Essen zwischendurch.', chr(13), '') where id = '648cb0fa-cec9-4ef5-9577-a291fbcf1b79' and md5(beschreibung) = '222b64f23fffd4fe0a6a4cd6a529678a';
update orte set beschreibung = replace('Klein, fein und chic – so präsentiert sich The Kitchen in Unterbilk, und das Ambiente ist **schön und modern**. Die Küche setzt auf **Fusion aus europäischen, amerikanischen** und asiatischen Einflüssen, und die Karte ist bewusst klein gehalten, was viele Besucher persönlich toll finden.

Beliebt sind Vorspeisen mit Lachs, das **Asia Risotto**, die Trüffelpasta und der Apfelstrudel zum Nachtisch. Auch die Tomate mit Burrata und Pinienkernen sowie der wilde Brokkoli, der schön bissfest gegart ist, kommen gut an. Das **Steak** wird medium auf den Punkt gebracht und überzeugt qualitativ.

Der Service ist sehr nett und aufmerksam. Ein schöner **Abend für zwei**, bei dem man gerne auf Entdeckungstour durch die Karte geht.', chr(13), '') where id = '6e674a0d-e009-4816-83e9-4d811ad30e00' and md5(beschreibung) = '7bd2cc971408a0c26d4d8f6eb0b2c9d3';
update orte set beschreibung = replace('Ein kleines, richtig **gemütliches Café** in Neuss, in dem man sich schnell wohlfühlt. Ein Highlight sind die **Waffeln**, die frisch gemacht werden und genau so schmecken, wie sie sollen. Das Brot hat eine knusprige Kruste, und die Belegvarianten auf den Stullen sind lecker und vielfältig. Wer frühstücken möchte, sollte die **Lachsstulle** probieren, und die Kartoffeln mit Lachs sind ebenfalls eine gute Wahl. Die **Eggs Benedict** mit Avocado und Käsesauce sind eine echte Geschmacksexplosion.

Bestellt wird an der Theke, danach bringt man einem am Platz das Essen. Draußen laden **Sitzplätze auf dem Münsterplatz** bei schönem Wetter zum Verweilen ein, mit Glockenklang vom Quirinus Münster und dem Glockenspiel des Vogthauses.', chr(13), '') where id = '86c8c734-659c-4de8-b577-c3442704db5c' and md5(beschreibung) = '21e8d02dd63998660ea425fd23ec991e';
update orte set beschreibung = replace('Wer abends eine **gemütliche Weinbar** in Flingern sucht, ist im Wyno gut aufgehoben. Die Weinauswahl ist das Herzstück: Ob glasweise oder als Flasche direkt aus dem Kühlschrank, der Fokus liegt auf wechselnden Weinen, vor allem **biodynamischen und Naturweinen**. Olaf berät dabei mit viel Gespür und empfiehlt gern eine kleine Runde durch die Weine.

Dazu gibt es eine kleine, aber feine Karte mit **japanischen Snacks**, bei der das Sushi heraussticht: liebevoll zubereitet und richtig lecker. Das Sushi holt man sich selbst aus dem Laden nebenan. Die **Rahmbrote** sind eine schöne Ergänzung zum Wein, nur sollte man zugreifen, bevor sie weg sind.

Die Atmosphäre ist stilvoll und unprätentiös, mit entspannter Musik und buntem Publikum. Im Sommer lockt die **Terrasse**, und wer es ruhiger mag, kommt am besten an einem ruhigeren Abend.', chr(13), '') where id = '7ad99fc5-3e5f-4164-907a-d620f1c85849' and md5(beschreibung) = 'af1da9497c22145156f76024b3958bd7';
update orte set beschreibung = replace('Wer im Hauptbahnhof-Umfeld eine **gemütliche Pause** sucht, ist bei moyo COFFEE gut aufgehoben. Das Team empfängt einen herzlich und freundlich, und selbst wenn es voll ist, findet man sich schnell zurecht – eine Runde mit der Familie oder Freunden lässt sich hier problemlos unterbringen.

Die **Kuchenauswahl ist groß**: Torten, Bananenbrot und Cupcakes stehen auf der Karte, dazu gibt es auch herzhafte Snacks. Besonders empfehlenswert sind die **Schokoladentorte** und der Carrot Cake, die frisch und handwerklich überzeugend schmecken. Bei den Getränken überzeugen **Matcha Latte**, Cappuccino und Flat White mit Hafermilch, und die Trinkschokolade ist angenehm weniger süß als anderswo.

Auch Kinder kommen auf ihre Kosten, denn es gibt **frisch gepressten Orangensaft**. Der Service nimmt sich Zeit, berät gern und verabschiedet einen mit einem netten Lächeln.', chr(13), '') where id = '8b0ec775-4668-40a3-ab31-7a1db07a55fd' and md5(beschreibung) = 'd55011972a9253a51c7d348cb5bffa5e';
update orte set beschreibung = replace('Wer am Neusser Orient Restaurant vorbeikommt, sollte sich nicht vom unscheinbaren Eindruck abschrecken lassen. Hinter der Tür wartet ein Lokal, das mit Grillfleisch überzeugt: **Lamm-Spieße**, Lamm-Koteletts und Adana Kebap kommen direkt vom Grill und werden von Gästen als frisch und kräftig im Geschmack beschrieben. Dazu gibt es Salat, Reis oder Pommes, **gratis Fladenbrot** und eine Auswahl an Dips, die besonders gut sind. Wer es lieber vegetarisch mag, findet mit dem **Gözleme mit Spinat** eine herzhafte Alternative, die viele zu ihrem Favoriten gemacht haben.

Die Mitarbeiter sind **freundlich und zuvorkommend** und sorgen für einen angenehmen Besuch, bei dem man gerne Platz nimmt. Ideal ist das Orient für ein entspanntes Essen zu zweit oder in der Runde, wenn man **orientalische Grillküche** mit Herz probieren möchte. Wer hier einmal war, kommt erfahrungsgemäß gerne wieder.', chr(13), '') where id = 'a2b8d47f-eb8f-40a8-baaa-bca1bdc72ad8' and md5(beschreibung) = '69d123dd90bb6152998d70c48dda1dfa';
update orte set beschreibung = replace('Wer in Lierenfeld eine Pizza sucht, die **frisch belegt** auf den Tisch kommt, ist bei der Pizzeria Toscana richtig. Die Zutaten sind frisch, und die Pizzen sind üppig belegt. Die Pizza ist der klare Star, dazu gibt es eine **Bruschetta**, die ebenfalls einen Versuch wert ist. Die **Portionen sind groß**, sodass man danach garantiert satt ist.

Der kleine Laden liegt in einer ruhigen Gegend und hat eine **gemütliche Atmosphäre**. Das Team begrüßt Gäste herzlich und sorgt für einen freundlichen, aufmerksamen Service.

Ideal ist der Besuch, wenn man unkompliziert eine verlässlich gute Pizza essen möchte, **ohne großes Drumherum**. Viele Stammgäste kommen immer wieder, weil die Qualität konstant bleibt.', chr(13), '') where id = '9827fd8f-5a0b-42de-97f6-499b74cc458a' and md5(beschreibung) = '840df33afdecffc2fc241354dd48166d';
update orte set beschreibung = replace('Wer beim Gyros etwas Gutes sucht, ist bei GEVSIS in Neuss richtig. Das Fleisch kommt **außen kross und innen saftig** auf den Tisch und ist nicht zu stark gewürzt, sodass es auch in der Mittagspause gut bekommt. Dazu passen der Tzatziki und der **Sahnekrautsalat**, beides gelungene Beilagen.

Neben Gyros gibt es auch Sandwiches, und die Speisekarte ist umfangreich. Das Essen ist gut zusammengestellt und liebevoll angerichtet, wer will, kann es auch bequem **liefern lassen**. Das Personal ist freundlich.

Besonders **griechische Gerichte** sind eine Empfehlung, denn hier ist mehr geboten als normales Imbissessen. Wer **Griechenland-Feeling** sucht, kommt hier auf seine Kosten.', chr(13), '') where id = '6e114453-35c9-4a79-b098-df63cdc606a8' and md5(beschreibung) = '69dca363da83cd2e7bca3fb592fd245a';
update orte set beschreibung = replace('Wer in Kaiserswerth eine richtig gute **neapolitanische Pizza** sucht, sollte hier vorbeischauen. Der Teig ist das Herzstück: **dünn, knusprig am Rand** und innen luftig und weich, so wie man es aus Italien kennt. Die Beläge sind frisch und von guter Qualität, die **Oliven** bleiben vielen besonders in Erinnerung. Die Pizza kommt authentisch und geschmacksstark auf den Tisch.

Das Ganze ist eher ein **unkomplizierter Imbiss** als ein Abendrestaurant, mit Lage direkt an der Straße und der Bahnhaltestelle. Das Personal ist sehr nett und zuvorkommend, was den Besuch angenehm macht. Für alle, die **echte Pizza ohne Schnickschnack** mögen, ist das eine klare Empfehlung.', chr(13), '') where id = 'a6086961-7254-4481-8b68-8a032d80b7c7' and md5(beschreibung) = '9111d6fe30080702cb66871210fe6e0e';
update orte set beschreibung = replace('Wer Lust auf **rein vegane Küche** hat, ist bei Sattgrün in Flingern richtig. Das Lokal arbeitet im **Selbstbedienungs-Buffet-Stil**: Man nimmt sich einen Teller und füllt ihn am Buffet, so oft man mag. Die Auswahl reicht von Currys und Pasta über Salate bis zu einer Suppe und einem warmen Buffet, dazu gibt es Desserts und fair gehandelte Bio-Getränke. Ein Tipp ist die **Salat-Bowl**, die zu den beliebtesten Gerichten des Hauses zählt.

Die Mitarbeitenden nehmen sich Zeit, erklären alles und füllen das Buffet nach, und auch die Kasse begrüßt einen herzlich. Der Laden ist eher klein, dafür **gemütlich und hell**, und man fühlt sich schnell wohl. Gerade für Veganer ist es ein Ort, an dem man sich entspannt umsehen kann, und auch **Familien und Gäste mit Hund** sind hier willkommen.', chr(13), '') where id = '6e9c6a24-9b3b-430d-ab70-fce5c7780225' and md5(beschreibung) = '68f40f60a773d02cff9e7d9d919c18fe';
update orte set beschreibung = replace('Das Hôi An Street Food in Pempelfort ist ein kleines, uriges Restaurant mit **vietnamesischer Küche**, das man gern weiterempfiehlt. Die Gerichte schmecken frisch und aromatisch, und besonders die große Auswahl an Vorspeisen lohnt sich, zum Beispiel **Frühlingsrollen**. Wer Lust auf Curry hat, findet hier eins mit **Zitronengras und Ente**, dazu gibt es Eiernudeln mit Gemüse und paniertem Huhn.

Der Laden ist klein, aber **liebevoll eingerichtet** und hat viel Charme. Man kann vor Ort essen oder bequem bestellen. Der Service ist freundlich und aufmerksam. Gerade zu fünft teilt man die Gerichte gern untereinander, sodass sich ein gemeinsamer **Abend mit Freunden** besonders gut anbietet.', chr(13), '') where id = 'afbd85b1-de42-4575-91a0-01f3f37979ce' and md5(beschreibung) = '2d4bce3fa6897d9830a776c1afb538e5';
update orte set beschreibung = replace('**Halloumi und gebratenes Gemüse** machen die Dönertasche hier zu einem Erlebnis, das über den klassischen Imbiss hinausgeht. Das Fleisch ist frisch und handwerklich sorgfältig zubereitet, und die Soßen fallen umfangreich aus, **leicht scharf** und mit etwas Knoblauch. Wer **Kalbfleisch** bestellt, bekommt zarte, kross angebratene Stücke, die gut mit dem Brot harmonieren.

Die Jungs hinter dem Tresen sind entspannt und erfüllen gern auch **Sonderwünsche**. Eine Bedienung am Tisch gibt es nicht, dafür fühlt sich der Besuch schnell und unkompliziert an. Ideal für eine **schnelle Mittagspause** oder einen Döner zum Mitnehmen in Bilk.', chr(13), '') where id = 'ac05a1d4-9f97-42af-bd7a-9888baeaffab' and md5(beschreibung) = 'c22661340816d36508abb03ee9e0fd04';
update orte set beschreibung = replace('Der Landgasthof Gut Porz in Ratingen ist ein Ort, an dem man sich schnell willkommen fühlt. Das **Fachwerkhaus** aus dem 15. Jahrhundert wirkt gemütlich und geschmackvoll, und die zwei Wintergärten sowie die Terrasse machen besonders im Sommer Lust, draußen Platz zu nehmen.

Die Küche ist international und wird mit viel Liebe zum Detail zubereitet, eine Empfehlung ist das **Tatar**. Wer Lust auf Herzhaftes hat, sollte die **Rouladen mit Rotkohl**, Klößen und Soße probieren, die richtig lecker sind und deren Beilagen man auch nachbestellen kann. Zum Abschluss lohnt sich das Tiramisu, das eine echt große Portion ist.

Das Team bedient freundlich, professionell und mit Herzblut, auch **Extrawünsche für Kinder** werden berücksichtigt. Die Weinkarte passt gut zum Essen, und das Olivenöl auf dem Tisch ist von ausgezeichneter Qualität. Ein Abend, der sich für **Paare, Familien** und gesellige Runden gleichermaßen eignet.', chr(13), '') where id = 'c2f0715e-84e5-4642-8937-87feb1850c8f' and md5(beschreibung) = 'f211bca43140ea2be8adc1ca70a15ac8';
update orte set beschreibung = replace('Eine ganz **kleine, gemütliche Pizzeria** in Neuss, in der man sich schnell wohlfühlt. Der Wirt ist mit Leib und Seele dabei, und die Gastgeber sind sehr angenehm und freundlich.

Das Essensangebot ist besonders: Eine Vorspeise mit **Montanarine Parma** ist ein Erlebnis, das man unbedingt probiert haben sollte. Die **Gnocchi in Tomatensoße** sind aromatisch und angenehm sämig, und der Salat mit Haus-Dressing passt perfekt dazu. Wer Pizza mag, wird bei der **Diavolo** belohnt: gut abgeschmeckt, mit angenehmer Schärfe und einem dünnen, knusprigen Boden. Für einen gemütlichen Abend empfiehlt es sich, unbedingt **vorher zu reservieren**.', chr(13), '') where id = 'b9537b15-56c0-4094-ad4e-99e756a41020' and md5(beschreibung) = '8f0e99f007762b8188055b44d92d76d1';
update orte set beschreibung = replace('Wer in Bilk Lust auf frisches, schnelles Essen hat, sollte bei Mr. Fali Falafel vorbeischauen. Die **Falafel werden selbstgemacht** und sind richtig lecker, dazu gibt es Hummus, den man unbedingt probieren sollte. Besonders beliebt sind die **Bowls**, mit denen man garantiert satt wird.

Die Mitarbeiter sind nett, aufmerksam und fix an der Theke, und man spürt, dass sie Spaß an ihrer Arbeit haben. Man kann **draußen sitzen**, drinnen gibt es zusätzlich einen kleinen Bereich zum Sitzen. Der Imbiss wirkt auf den ersten Blick unscheinbar, überzeugt dann aber mit Geschmack und **herzlicher Art**.', chr(13), '') where id = 'b8cca905-633a-40f1-9313-07dbc403e988' and md5(beschreibung) = 'e504fd525e489a9965dae61b5212aee7';
update orte set beschreibung = replace('Das Flying Chicken & Burger in Pempelfort steckt von außen unscheinbar in der Wohngegend an der Kreuzung, innen erwartet einen aber ein ansprechendes Ambiente mit großer Auswahl an Burgern und Pommes. Das Chicken ist hier das Herzstück: Es kommt saftig, gut gewürzt und außen schön knusprig auf den Tisch, frisch und heiß serviert. Die **Chicken Tenders mit Honeymoon-Sauce** gehören zu den Lieblingsgerichten, dazu gibt es Getränke, die das Essen gut abrunden. Auch der **Beef Burger** überzeugt mit gut durchgegartem Fleisch, und die Pommes sind ebenfalls gelungen. Die **Portionen fallen großzügig** aus, sodass man selten hungrig geht.

Das Personal ist freundlich und zuvorkommend, und wer beim Bezahlen Glück hat, darf am **kleinen Gewinnspiel** teilnehmen und einen Rabatt mitnehmen. Ein passender Stopp für ein unkompliziertes **Essen mit Freunden** oder einen entspannten Abend in Pempelfort.', chr(13), '') where id = 'ba283740-de20-495c-94c3-f2f76ae0f021' and md5(beschreibung) = '62c5add5c3aac146a3d41b429eb28bde';
update orte set beschreibung = replace('Wer in Ratingen Lust auf eine gute Pizza hat, sollte bei Pizza Point vorbeischauen. Die Pizza ist **lecker und frisch**, und auch Pasta und Salat überzeugen.

Besonders auffällig ist das **freundliche Team**, das die Gäste herzlich empfängt und schnell das Gefühl gibt, willkommen zu sein. Der Chef ist sympathisch, und der Service insgesamt erstklassig. Die Karte wurde inzwischen erweitert, sodass es nun auch **Schnitzel, Nuggets** und Hähnchen Wings gibt, die ebenfalls schmackhaft sein sollen.

Drinnen wie draußen ist alles **sauber und gepflegt**, was für eine angenehme Atmosphäre sorgt. Wer gerne in **lockerer Runde** isst und sich dabei gern nette Gespräche ergeben, ist hier gut aufgehoben.', chr(13), '') where id = 'dd03b653-dbdc-4344-b444-6d2028fbf883' and md5(beschreibung) = '08fc97fdf67918e646597ce33e85616c';
update orte set beschreibung = replace('Wer beim Mittag schnell etwas Gutes essen möchte, landet bei BAMI House in Unterbilk genau richtig. Hier dreht sich alles um **Banh Mi**, die vietnamesischen Baguettes, die mit Chicken, Pork, Tuna oder Beef Meatballs belegt werden. Das Brot bleibt auch nach Stunden in der Verpackung **knusprig und fluffig**, und der Belag ist ausgewogen, frisch und leicht, besonders die Soße überzeugt. Die Sandwiches sind ordentlich groß und machen richtig satt. Wer es lieber als Schale mag, findet außerdem **Rice Bowls** mit Chicken oder Tofu, dazu Chicken Summer Rolls. Der Thunfisch kommt mit Dill, eine überzeugende Kombination.

Das Team ist **freundlich, aufmerksam und flink**, auch ohne Vorbestellung geht es schnell. Ob zum Mitnehmen oder vor Ort, für den schnellen Hunger ist das eine verlässliche Adresse, und sogar für **Catering** im Büro oder im Workshop passt es bestens.', chr(13), '') where id = 'df62a7cf-17e4-4b52-b17e-3ce2ebfdf9fe' and md5(beschreibung) = 'c4584acb6b7475db67200d3176818411';
update orte set beschreibung = replace('Wer in Oberkassel nach einem Ort sucht, an dem man gut isst und lange sitzen bleibt, ist bei SASSAFRAS richtig. Die Küche macht hier vieles richtig: Die **Vorspeisenplatten** sind eine schöne Art, gemeinsam zu starten, und die Hauptgerichte kommen mit viel Sorgfalt auf den Tisch. Ein Tipp ist die **Weihnachtsgans**, außen knusprig und innen saftig, dazu ein sehr gut abgestimmter Wein. Auch der Blumenkohl gilt als echte Empfehlung, und es gibt **vegane Gerichte** und eine gute Weinauswahl.

Die Einrichtung ist mit Stil gestaltet, was dem Abend einen angenehmen Rahmen gibt. Der Service ist aufmerksam und herzlich, und wer einen Platz auf der **Terrasse** ergattert, sitzt im Sommer besonders schön. Auch für Feiern eignet sich das Haus gut, denn hinten gibt es eine **ebenerdige Kegelbahn**, auf der sich ein Geburtstag feiern lässt.', chr(13), '') where id = 'e42f87e1-08dd-4135-86ff-f5a0fd3a83ca' and md5(beschreibung) = '92b3d42e7126b519a710a309f90c3f3f';
update orte set beschreibung = replace('Ein kleines Restaurant in Unterbilk, das **vietnamesische Küche** mit viel Herz serviert. Das Essen ist authentisch, mit echten Rezepten und frischen Zutaten, und wer schon einmal in Vietnam war, fühlt sich schnell zurückversetzt. Besonders die **bánh cuốn** sind ein Erlebnis, und die Fischsoße ist genau richtig salzig und nicht zu süß.

Die Einrichtung ist liebevoll gestaltet und lädt zum Verweilen ein. Dazu kommen **hausgemachte Limonaden**, die man unbedingt probieren sollte. Der Service ist freundlich, herzlich und aufmerksam, und das Essen kommt angenehm schnell und frisch auf den Tisch. Ein schöner Ort für einen gemütlichen **Abend mit Freunden** oder der Familie.', chr(13), '') where id = 'ea477708-bcb6-4ffa-92c1-d267694044d8' and md5(beschreibung) = '2f5795b867f4a259781e21dad5ce13d7';
commit;

-- Prüfung: neu gesetzte Texte (erwartet 50)
select count(*) as neu_gesetzt from orte o join public.orte_texte_floskeln_sicherung_2026_12_02 s on s.id = o.id where o.beschreibung <> s.beschreibung;

-- Zurück (nur bei Bedarf):
-- update orte o set beschreibung = s.beschreibung from public.orte_texte_floskeln_sicherung_2026_12_02 s where o.id = s.id;
