-- Guide-Texte (bars): Absätze und Fett (Wortlaut unverändert), erzeugt 2026-11-30
-- Erst NACH dem Deploy der Detailseite ausführen (sonst stehen live Sternchen im Text).
-- Aktualisiert nur Zeilen, deren Text noch genau dem alten entspricht. Zurück: siehe Ende der Datei.
begin;
create table if not exists orte_texte_format_sicherung_bars_2026_11_30 as
  select id, beschreibung, now() as gesichert_am from orte where id in (
    '122f4b0d-2493-466f-b986-3e0378a15063',
    '0dce7a5a-7074-4cb2-b2ef-b5fa83e8154d',
    '068f0cec-1fff-451e-aea2-a76d17aa776a',
    '28a1e646-7d3b-477d-ab30-4d2fe00aead3',
    '27d89ed7-fca4-4e24-908d-888cc7840119',
    '24014ebe-7580-4a2b-a639-256960bb65ef',
    '1ca632b6-6b7e-4ec1-9d9b-0acab0593110',
    '17dbc651-f394-4bd1-852a-274944199258',
    '1fb32f26-a1b0-492b-89e6-0220460c075f',
    '35f9291e-ac3a-4e48-93f2-1e201d50ceba',
    '37e08366-679b-4be8-840b-d2e562d1e67c',
    '2a722de2-d2ae-4541-a8b3-b181777adca4',
    '3a90f868-dee3-46f0-ab8c-55432584172d',
    '3b0c2c02-bf97-4a02-9c7f-f238b137c538',
    '3914a59a-ccaf-4990-b2b5-f32e18657965',
    '3c83ba9e-76a2-43e3-b8b9-ccc12a3a7154',
    '442aef3e-6649-4cd7-8ff1-5ba385ef16f4',
    '3f322f45-ec85-4c5a-88ca-e31f6073e59d',
    '40a2a0ab-ed6f-4b1c-a9af-3c44d4a02df4',
    '435657cd-4250-4ed9-90c7-8273b60bfc07',
    '4bbaa63f-8099-457d-a7b0-f46aab9a1824',
    '539bc97f-496b-4fee-b2e3-ee16a37799cc',
    '67f3ad3b-54be-4e53-844c-d35f9d2c58fd',
    '5f87178c-4105-4492-843f-a03fe7d82d9b',
    '62465e63-4c55-45a8-bb9f-f08e84ce258c',
    '62d82783-1a18-45c4-8cc0-23e280f1fed2',
    '5fca4bea-8134-44dd-b195-b1f95b876571',
    '7462bed6-debe-4aef-9cd7-200f9c1ec9cd',
    '74f7dbfa-6274-4ab0-975f-96fb27cbd245',
    '7ad99fc5-3e5f-4164-907a-d620f1c85849',
    '69ba35bf-6ba8-4a53-bbcf-0a6bbe3c2ebc',
    '7dd52b26-9ad7-4ad3-9683-2e635afd6b38',
    '6f12c850-629d-4dc5-9da1-03ecddf458bb',
    '7f6ebd72-5506-48c4-9119-edc69a2b6509',
    '8377662e-389b-43c7-bf5e-b61aa7d3251e',
    '875347a8-26df-494c-a389-e2f362e44462',
    '87a45d1f-7caf-43e0-8e1a-44067f2f6079',
    '8adc6655-0372-43bf-a194-87d7b29e2166',
    '8af80132-b691-4cd8-8711-c10757797209',
    '8bbfc3f2-1e9d-486c-bf78-015f70915904',
    '90b0f33f-4f34-4161-9348-401642aa0761',
    '90e306b0-05df-49de-a21b-845e64ca6536',
    '92314b8e-e7b0-4954-a7e3-7c679ed59466',
    '9e7e7cf7-70bf-4f73-bf3d-d3ec427162e2',
    'a4088d98-d414-48ac-bc44-d83dd459e91c',
    'a5c7618f-ad4f-46a2-8571-10988cdaa50f',
    'be21e7c9-f033-4210-9c44-86f34917a7d1',
    'b7206d6c-b382-4f92-a16f-42cbd9525550',
    'b2b2ac25-4c0c-4732-873f-4f1074b67015',
    'c0f95d01-1b2f-42e5-a3d8-88ed11b5b874',
    'c0869634-1a9e-4439-8d57-bb34026242fb',
    'ca8bc3dd-1998-4d3e-86a6-b2cec09ff3c5',
    'c69cafe1-d270-4ab7-b681-899f342647e1',
    'c9a1c142-9124-4bb1-b77c-4b231d67fe04',
    'c9a1a786-ed89-45d4-bd31-331530b0ff18',
    'd454390b-62f2-42b3-9fad-81b57f371630',
    'd6f50088-c368-46af-bc99-f8ba17d6a871',
    'e0a6bb73-8480-4d84-8719-edd3c2e932b2',
    'd708f668-0770-46bf-99ff-6675cdbf70e8',
    'dc622c51-af35-4410-96ab-3d44903e0ae3',
    'e24ccf17-37ff-491c-a7c6-b2e1d8ca1500',
    'ea6a72d3-4250-4a2e-bb7d-907e7feb58cc',
    'f1d7b320-069a-429f-b8c8-51f8d3476407',
    'fd5c027d-b3de-4762-858a-cb46e08d80c1',
    'fd28cd67-2311-4ce8-9422-2619c453dbd4',
    'f3924478-51f2-4c51-861f-52e1c0464bea');
alter table orte_texte_format_sicherung_bars_2026_11_30 enable row level security;
update orte set beschreibung = replace('Wer in der Altstadt einen Ort sucht, an dem man gut ins Gespräch kommt, sollte der Retematäng einen Besuch abstatten. Besonders an **Fortuna-Auswärtsspieltagen** herrscht hier eine ausgelassene Stimmung, und zwischen den Gästen entstehen schnell gute Gespräche. Das **Füchschen Alt** schmeckt hier vielen richtig gut, und auch die Spritz werden gelobt.

Das Personal ist freundlich, gut gelaunt und aufmerksam, sodass man sich schnell willkommen fühlt. Die Einrichtung wirkt schön und gemütlich, und der Laden eignet sich ebenso für ein **Feierabendbier** wie für größere Runden.

Auch **Geburtstagsfeiern** sind hier in guten Händen, wie man an der Begeisterung über Runden mit Freunden und Familie merkt. Sogar Kaffee und Kuchen gibt es, mit **Karottenkuchen** als Favorit, und die Heißgetränke kommen tatsächlich heiß an den Tisch.', chr(13), '') where id = '122f4b0d-2493-466f-b986-3e0378a15063' and md5(beschreibung) = '7655002c1f54bfff9d00b4aec90fcfa9';
update orte set beschreibung = replace('Wer typische Altstadt-Atmosphäre mit richtig gutem Bier sucht, ist in der Hausbrauerei „Zum Schlüssel“ genau richtig. Hier wird das **Altbier direkt vor Ort gebraut**, und genau das ist das Herzstück dieses Hauses. Die traditionelle deutsche Küche kommt reichlich und heiß auf den Tisch, besonders die Fleischgerichte und die **Schweinehaxe** haben es vielen angetan.

Der große Schankraum fühlt sich lebendig und gesellig an, und im **Biergarten** lässt sich der Abend wunderbar ausklingen. Die **Köbesse** sind aufmerksam, freundlich und lustig, sie beraten gerne bei der Auswahl und setzen Wünsche individuell um.

Es ist ein Ort für gemütliche Abende mit Freunden, Kollegen oder der Familie, bei dem sich jeder willkommen fühlt. Wer hier essen möchte, sollte besonders mit mehreren Personen einen **Tisch reservieren**, denn es ist oft gut besucht.', chr(13), '') where id = '0dce7a5a-7074-4cb2-b2ef-b5fa83e8154d' and md5(beschreibung) = 'ed32efe36f90e56bf7d932b580e46534';
update orte set beschreibung = replace('Wer gute Weine liebt, ist im Vino''s Weinbar in der Altstadt genau richtig. Die Weine stammen teilweise **aus eigener Produktion** und werden in einer stilvollen Umgebung mit hohen Decken serviert.

Der Raum im Untergeschoss wirkt warm und gemütlich, man sitzt dennoch angenehm für sich. Besonders schön ist das **ausgebaute Kellergewölbe**, das für eine Feier mit DJ-Session oder für größere Runden wie geschaffen ist. Der **Service ist aufmerksam**, freundlich und persönlich, und die Inhaberinnen geben sich viel Mühe, den Abend zu einem Erlebnis zu machen.

Die Lage ist zentral, liegt aber **etwas abseits vom Trubel** der Altstadt. Wer nach einem Ort für einen besonderen Abend mit Freunden oder für eine **private Feier** sucht, findet hier ein passendes Zuhause.', chr(13), '') where id = '068f0cec-1fff-451e-aea2-a76d17aa776a' and md5(beschreibung) = '77b2736aa4e51ce225069ba6a67a75e8';
update orte set beschreibung = replace('Die LIQ Bar in Pempelfort ist ein Ort für **gepflegte Cocktails** in gedämpftem Licht. Die Drinks werden handwerklich sauber gemixt, und wer in der Karte nicht fündig wird, fragt einfach den zuvorkommenden Barkeeper, der gern berät. Besonders beliebt ist der **Sexpresso Martini**, der mit viel Liebe zubereitet wird. Die Cocktailkarte bietet originelle Kreationen, die man so nicht überall findet.

Das Ambiente ist **modern, dunkel und trotzdem cozy**, mit Stehplätzen und einer Atmosphäre, in der man sich schnell wohlfühlt. Der Service ist aufmerksam, schnell und superfreundlich, und selbst an vollen Abenden bekommt man **Wasser und Popcorn** nachgefüllt. Die Bar passt gut für einen entspannten **Abend zu zweit** oder mit Freunden, die gute Cocktails schätzen.', chr(13), '') where id = '28a1e646-7d3b-477d-ab30-4d2fe00aead3' and md5(beschreibung) = '4d096861165b9ba20e11899530ab5c13';
update orte set beschreibung = replace('Wer auf **Rock und Metal** steht, ist im Papidoux in der Altstadt genau richtig. Die Kneipe ist **seit fast 40 Jahren** eine feste Adresse für alle, die harte Gitarren lieben, und die Einrichtung ist herrlich urig. Die Musik ist das Herzstück: Von bekannten Klassikern bis zu **Songs abseits des Mainstreams** ist alles dabei, und genau das macht den Abend hier so spannend.

Auch der Service kommt gut an, **freundlich und aufmerksam**, ganz wie man es sich von einer Stammkneipe wünscht. Das Publikum passt perfekt zur Musik und sorgt für eine lockere, leidenschaftliche Stimmung.

Selbst wer mit Metal nicht viel anfangen kann, wird hier schnell auf den Geschmack gebracht. Ein Abstecher lohnt sich also, egal ob allein, zu zweit oder **mit der ganzen Runde**.', chr(13), '') where id = '27d89ed7-fca4-4e24-908d-888cc7840119' and md5(beschreibung) = '58eaeb0c950a7959ac20805aa6e993a1';
update orte set beschreibung = replace('Wer im Herzen der Altstadt einen Abend mit **richtig gutem Bier** verbringen möchte, ist im HOLY CRAFT Beer Bar genau richtig. Die Auswahl ist groß und geht weit über die klassischen Sorten hinaus, und wer sich unsicher ist, bekommt am Tresen eine angenehme, **persönliche Beratung**. Der Barkeeper empfiehlt gern auch mal etwas Ungewöhnliches, etwa ein **saures Bier**, das überraschend gut schmeckt und sicher nicht die letzte Bestellung bleibt.

Drinnen wie draußen ist es urgemütlich und chillig, perfekt zum Sitzen und Plaudern. Die **großen Tische mit Bänken** draußen bringen das Publikum schnell ins Gespräch, denn es ist bunt gemischt, von jung bis alt. Das Personal ist aufmerksam, fix und freundlich, und die Musik trifft oft den richtigen Ton.

Auch für besondere Anlässe eignet sich die Bar, etwa für ein **Quiz mit Freunden**. Ein Ort, an dem man gern mehrere Bierchen bleibt.', chr(13), '') where id = '24014ebe-7580-4a2b-a639-256960bb65ef' and md5(beschreibung) = '5ca79a3924501b72bd60c17e1051aaa5';
update orte set beschreibung = replace('Wer in der Altstadt ein echtes Düsseldorfer Brauhaus erleben will, ist im Uerige genau richtig. Das **Altbier** kommt frisch und lecker auf den Tisch, und wer den Abend gemütlich angehen lässt, bestellt oft gleich das nächste Alt, bevor das Glas überhaupt leer ist. Die **rheinländische Küche** setzt auf Klassiker, und das Schnitzel wird besonders gelobt. Dazu passen **Mettbrötchen** mit frischen Zwiebeln.

Die Atmosphäre ist lebhaft, gesellig und typisch Brauhaus, mit rustikalem Flair und viel Gelächter an den Tischen. Die Köbesse gehören genauso zum Erlebnis, und wer ein wenig Zeit mitbringt, kann sich auch eine **Führung zur Geschichte** der Brauerei buchen. **Für Gruppen**, Jungs-Touren oder einen Nachmittag mit Freunden ist das Uerige ein sicherer Tipp.', chr(13), '') where id = '1ca632b6-6b7e-4ec1-9d9b-0acab0593110' and md5(beschreibung) = '875604e5f2efe35d0735cb2b87af4a20';
update orte set beschreibung = replace('Wer **georgischen Wein** mag, ist in dieser kleinen Weinbar in Düsseltal richtig. Die Auswahl ist groß und abseits des Mainstreams, vom kräftigen Saperavi bis zu **Weißweinen aus Tonamphoren**, die einen ungewöhnlichen, aber sehr guten Geschmack und Aroma haben. Dazu gibt es eine **Vorspeisenplatte** mit hausgemachten georgischen Dips und Aufstrichen, eine besonders eingelegte Kapernart und reichlich Brot, die für drei Personen gut reicht.

Der Laden ist klein, süß und gemütlich, mit viel Liebe zum Detail: Ambiente, **Musik und Einrichtung** stammen aus Georgien und machen den Abend besonders stimmungsvoll. Der Inhaber empfängt seine Gäste sehr freundlich und aufmerksam, auch wenn es voll wird, und der Service bleibt schnell.

Der Abend am frühen Abend, drinnen oder auf dem Platz vor der Tür, passt hervorragend für ein entspanntes Glas Wein mit Freunden oder ein **Date**. Wer die Speisekarte noch nicht erkundet hat, hat also einen guten Grund, wiederzukommen.', chr(13), '') where id = '17dbc651-f394-4bd1-852a-274944199258' and md5(beschreibung) = '8f12da587336a1ba1bdf75ca606b3116';
update orte set beschreibung = replace('Die Schleuse Zwei im Hafen ist ein Ort für **Musikfans**, die es gerne etwas abseits vom Mainstream mögen. Der Laden steckt in einem **ehemaligen Bunker**, und genau dieser besondere Rahmen gibt ihm seinen Charakter. Die Musik ist hier nie von der Stange: Immer wieder gibt es interessante **kleine Live-Konzerte**, und auch DJs legen oft auf, dazu läuft im Hintergrund gern Techno oder House.

Die Drinks kommen gut an, und wer Bier mag, findet hier **umdrehungsfreies Bier mit Bügel**. Das Team wird als ausgesprochen freundlich und aufmerksam beschrieben, und die Räume wirken sauber.

Barrierefreiheit wird ernst genommen, denn für Rollstuhl- und Rollatornutzer gibt es einen **Rollstuhlaufzug** nach unten. Ein schöner Abend mit Live-Musik ist hier fast schon Programm.', chr(13), '') where id = '1fb32f26-a1b0-492b-89e6-0220460c075f' and md5(beschreibung) = '06700a840c67f39927fbdcbf6d42263e';
update orte set beschreibung = replace('In **Flingern** liegt die Miss Sophie Bar, klein, aber genau deshalb so charmant. Der Raum ist winzig und gemütlich, die Atmosphäre entspannt, und man fühlt sich sofort wohl.

Im Mittelpunkt stehen die Cocktails, die mit viel Liebe und Können zubereitet werden, und der **Gin Basil Smash** wird besonders empfohlen. Die Getränkekarte überzeugt auf ganzer Linie. Zu den Drinks gibt es **Chips**, eine kleine Geste, die richtig gut ankommt.

Der Besitzer ist ein **echter Gastgeber**: herzlich, aufmerksam und mit viel Gespür für seine Gäste. Manchmal wird sogar nach Feierabend noch gern weiter bewirtet. Ideal für einen gemütlichen Abend zu zweit oder mit Freunden, die Lust auf eine Bar mit **Wohlfühlfaktor** haben.', chr(13), '') where id = '35f9291e-ac3a-4e48-93f2-1e201d50ceba' and md5(beschreibung) = '59e0c67d5bb1cab6fa59ea18b4081d29';
update orte set beschreibung = replace('Im Brauhaus Joh. Albrecht in Lörick stehen **Schweinshaxe und Schweinebraten** ganz oben auf der Liste. Die Haxe kommt aus dem Ofen, außen schön knusprig und innen saftig, und dazu passen die **selbst gebrauten Biere** perfekt. Das Tagesangebot mit **Schweinebraten in Craftbeer-Sauce** und frei wählbaren Beilagen ist großzügig portioniert und schmeckt richtig gut.

Die Atmosphäre ist **angenehm ruhig**, nicht überfüllt, so dass man sich in Ruhe unterhalten kann. Der Service ist flott und freundlich, und der **Pitcher Mai-Bock** ist ideal, wenn man zu zweit eine Runde teilen möchte. Die Karte ist übersichtlich gehalten, und die verschiedenen Sorten Bier machen Lust, mehr als ein Glas zu probieren. Wer einen Abend mit gutem Essen und frischem Bier sucht, ist hier richtig, am besten mit Reservierung.', chr(13), '') where id = '37e08366-679b-4be8-840b-d2e562d1e67c' and md5(beschreibung) = 'b668f5cbc0bbbe86e972664453c4c968';
update orte set beschreibung = replace('Wer abends **Lust auf Dart** hat, ist in dieser Kneipe im Rather Norden genau richtig. Es gibt **reichlich Automaten**, und meist ist ordentlich etwas los, oft findet sich sogar schnell ein Gegenspieler. Die Dartrunden sind spannend, egal ob man Profi ist oder gerade erst anfängt.

Dazu kommt eine **geselllige Atmosphäre** bei toller Musik, die Stimmung bleibt locker und freundlich. Der Service ist flott und sehr aufmerksam, und das Team wird immer wieder gelobt.

Bier gibt es in einer guten Auswahl, und die Pizza ist lecker, vor allem **Mexikaner und Pizza** gehören zu den Favoriten. Die kleine Kneipe ist ideal für einen gemütlichen Abend mit Freunden oder für die **Dart-Liga**.', chr(13), '') where id = '2a722de2-d2ae-4541-a8b3-b181777adca4' and md5(beschreibung) = 'db6e51fcf01999db417d63857b208a54';
update orte set beschreibung = replace('Sutton''s Irish Pub in der Altstadt ist ein gemütlicher Treffpunkt, in dem man es sich schnell bequem macht. Die Einrichtung wirkt warm und einladend, und neben der Theke gibt es ein **Lesezimmer**, das die Kneipe von anderen unterscheidet. Wer Sport schauen möchte, findet hier Übertragungen, dazu locken **Darts und Poolbillard** zum Spielen.

Essen gibt es hier nicht, dafür steht das **Bier im Mittelpunkt**, und die Auswahl ist groß genug, um lange am Tisch zu bleiben. Das Team an der Theke ist freundlich und aufmerksam, und die Musik sorgt für gute Stimmung. Besonders an Abenden mit viel Trubel, etwa während des **Karnevals**, zeigt sich der Pub von seiner lebendigen Seite. Ideal für **Runden mit Freunden**, die bei Spiel und Gespräch einen entspannten Abend verbringen wollen.', chr(13), '') where id = '3a90f868-dee3-46f0-ab8c-55432584172d' and md5(beschreibung) = '3972d784c861e1da70840c4f82b0965f';
update orte set beschreibung = replace('Wer **kreative Cocktails** mag, ist bei Martinis´ in Stadtmitte richtig. Jeder Drink hat seinen eigenen Charakter, und die Mixturen sind hervorragend gemixt, mit schöner Tiefe und Komplexität. Besonders gern genannt wird der **Pizza Margarita Drink**, zu dem für den letzten Kick Parmesanchips gereicht werden. Die Getränkekarte bietet außerdem eine ordentliche **Weinauswahl**, die für ein entspanntes Glas nach einem langen Tag passt.

Das Ambiente ist modern und gemütlich, man fühlt sich sofort wohl. Am Wochenende sorgt der **DJ** für beste Stimmung, die Musik macht den Abend zu etwas Besonderem. Der Service ist aufmerksam, freundlich und professionell, selbst zu später Stunde. Ein schöner Ort zum **Abschalten nach der Arbeit** oder zum Feiern.', chr(13), '') where id = '3b0c2c02-bf97-4a02-9c7f-f238b137c538' and md5(beschreibung) = 'c64ce160e34c9fc8052df6d6c028ddc6';
update orte set beschreibung = replace('Die Bar Cherie in der Altstadt ist ein Ort für gemütliche Stunden bei einem Glas Wein oder einem Cocktail. Die Einrichtung ist individuell und **vintage, mit französischem Flair**, und die Atmosphäre wirkt wie in einem Wohnzimmer. Im Sommer lockt die Möglichkeit, **draußen zu sitzen**, besonders angenehm.

Die **Weinauswahl** kommt bei Gästen gut an, und dazu gibt es Cocktails, die als vorzüglich beschrieben werden. Der **Flammkuchen** ist lecker und bietet eine schöne Auswahl, dazu kommen kleine Gerichte.

Es wird eng und lebhaft, was gut zu einem geselligen Abend passt. Ideal für einen **Weinabend mit Freunden** oder einen entspannten Start in den Abend.', chr(13), '') where id = '3914a59a-ccaf-4990-b2b5-f32e18657965' and md5(beschreibung) = '962eab40817b432760f6ac64e0941c87';
update orte set beschreibung = replace('Der Rheinton Weinbar in Pempelfort ist ein stilvolles kleines Weinlokal in ruhiger Lage, das vor allem **Weinfreunde** anspricht. Die Auswahl an Weinen ist riesig, und die **Weinberatung** gilt als sehr kompetent und professionell, sodass man auch ohne große Vorkenntnisse gut versorgt wird.

Die kleine Speisekarte wechselt offenbar regelmäßig und steht auf einer Tafel: eine Vorspeise, ein **vegetarisches** und ein Fleischgericht. Die Pasta kommt frisch und sehr lecker auf den Tisch, und dazu passt eine kleine **Käseplatte** mit einem guten Weißwein.

Die Atmosphäre ist angenehm und geschmackvoll, ideal für einen **ruhigen Abend zu zweit**. Der Service wird als sehr freundlich beschrieben. Wer abseits der üblichen Touristenpfade einen entspannten Abend mit gutem Wein sucht, ist hier genau richtig.', chr(13), '') where id = '3c83ba9e-76a2-43e3-b8b9-ccc12a3a7154' and md5(beschreibung) = '226f7764696195c415a411af698486cd';
update orte set beschreibung = replace('Wer eine **urige Kneipe** in der Altstadt sucht, ist hier richtig. Das **rustikale Ambiente** hat Charme, und an der Theke sitzt man schnell gut im Gespräch. Die Getränke schmecken, und das Personal ist freundlich und aufmerksam.

Die Musik ist rockig und passt zum Stil des Hauses, dazu gibt es **DJs und Themenpartys**. Auch die **Terrasse** lädt zum Verweilen ein.

Die Lage mitten in der Altstadt macht den Abend unkompliziert. Wer eine schöne, rockige Kneipe mit echtem Altstadtflair mag, fühlt sich hier gut aufgehoben, und **ohne Türsteher** bleibt es angenehm ruhig.', chr(13), '') where id = '442aef3e-6649-4cd7-8ff1-5ba385ef16f4' and md5(beschreibung) = '9be87eaaaeb1edd0807885a470906e4f';
update orte set beschreibung = replace('Wer gerne ein Kürzer Alt trinkt, aber keine Lust auf die enge Altstadt hat, ist in der Brauerei Kürzer in Flingern genau richtig. Hier gibt es **Bier aus eigener Herstellung**, und mehrere Gäste schwärmen von den verschiedenen Sorten, die sich super zum Probieren eignen.

Die Atmosphäre wird als **industriell und zugleich gemütlich** beschrieben, dazu kommt ein freundliches Team, das den Abend angenehm macht. Für kleine Hunger gibt es **hausgemachte Pizza**, und wer Lust auf Bewegung hat, kann an der Tischtennisplatte eine Runde spielen.

Besonders im Sommer ist der Ort eine top Adresse für einen **entspannten Feierabend**. Auch ein Absacker lohnt sich, wenn man in der Gegend unterwegs ist.', chr(13), '') where id = '3f322f45-ec85-4c5a-88ca-e31f6073e59d' and md5(beschreibung) = '8e7b53942074f0dd1e153b8a2ee9f8ec';
update orte set beschreibung = replace('Die Lupin Bar in Flingern ist eine **Gin-Bar**, wie man sie sich klassisch vorstellt: gemütlich, stilvoll und mit viel Liebe zum Detail eingerichtet. Schöne Musik im Hintergrund sorgt für eine entspannte Stimmung, in der man gern länger sitzen bleibt.

Das Herzstück ist die **große Gin-Auswahl** in vielen Geschmacksrichtungen, dazu gibt es klassische Cocktails und auch alternative Drinks, sodass für jeden Geschmack etwas dabei ist. Wer sich bei so vielen Optionen nicht entscheiden kann, ist beim Personal genau richtig: Der Barkeeper und der Besitzer nehmen sich Zeit, gehen auf jeden Gast ein und treffen den Geschmack erstaunlich gut. Bei einem **Gin Tasting** bekommt man zu jedem Gin spannende Infos, was den Abend besonders lohnenswert macht. Als Snack wird **frisches Popcorn** serviert, eine nette Zugabe zu den Drinks. Ideal für einen **gemütlichen Abend mit Freunden** oder einen Gin-Abend zu zweit.', chr(13), '') where id = '40a2a0ab-ed6f-4b1c-a9af-3c44d4a02df4' and md5(beschreibung) = '7eb1e8bb7e296887d8a578c9c54feea9';
update orte set beschreibung = replace('Die squarebar in Derendorf ist eine **kleine Cocktailbar** mit Charme und Charakter, die man leicht übersieht, wenn man nicht gezielt danach sucht. Die Cocktails sind das Herz des Ortes: Neben den Klassikern lohnen vor allem die **hauseigenen Kreationen**, die laut Gästen jährlich wechseln und ausgefallen, aber gut ausbalanciert sind. Der **Espresso Martini** kommt hier erstklassig daher, und wer Lust auf die Evergreens der Cocktailwelt hat, findet sie ebenfalls auf der Karte.

Das Interieur ist eher schlicht gehalten, und gerade die Karte mit ihrem **poesiealbumartigen Charme** macht Freude beim Stöbern. Der Service ist aufmerksam und herzlich, und die Beratung bei der Auswahl der Drinks ist ausgiebig und wirklich hilfreich.

Die Atmosphäre ist gemütlich und entspannt, ideal für einen **ruhigen Abend zu zweit** oder einen Treffpunkt mit Freunden. Wer ein Glas über die Terrasse genießen möchte, findet hier einen angenehmen Ort.', chr(13), '') where id = '435657cd-4250-4ed9-90c7-8273b60bfc07' and md5(beschreibung) = '051ccc245786fc678487cae666faa2de';
update orte set beschreibung = replace('Die Ellington Bar in Friedrichstadt ist eine **Cocktailbar**, die mit klassisch eleganter, angenehm unaufdringlicher Atmosphäre überzeugt. Die großzügige, halbrunde Theke bildet das Herzstück, dahinter steht eine beeindruckende Auswahl **feiner Spirituosen**.

Das eingespielte Team bereitet jeden Drink mit viel Ruhe und Präzision zu, man schmeckt die Qualität und das Liebe zum Detail. Der **Whiskey Sour** ist ein Klassiker, der sogar mit veganer Eiweiß-Alternative angeboten wird, sodass die schöne Schaumkrone und der typische Sour-Charakter erhalten bleiben. Das Personal ist aufmerksam und herzlich, und man fühlt sich schnell wohl.

Die Bar liegt nur wenige Minuten vom Hauptbahnhof entfernt und ist ideal für einen **Abend mit Freunden** oder einen Cocktail nach einem Kurs. Im Sommer lockt zusätzlich die **Terrasse**.', chr(13), '') where id = '4bbaa63f-8099-457d-a7b0-f46aab9a1824' and md5(beschreibung) = '1e96f2c26e5463c8ba8add7ffccb80fd';
update orte set beschreibung = replace('Die Cocktail Bar Hideaway in Friedrichstadt ist ein kleiner, **versteckter Ort**, an dem man gut einen Abend ausklingen lassen kann. Man läuft leicht daran vorbei, bis man an der weißen Tür klingelt und eingelassen wird. Drinnen erwartet einen eine intime, gesellige Atmosphäre mit stilvollem Design, die an ein richtiges **Speakeasy** erinnert.

Im Mittelpunkt stehen die Cocktails: Hochwertige Spirituosen, **hausgemachte Infusionen** und sorgfältige Präsentation machen sie zu kleinen Kunstwerken. Neben klassischen Drinks wie Aviation oder Naked and Famous gibt es auch **Matcha-Cocktails** und Mezcal-Varianten, die sich lohnen.

Das Team ist freundlich, aufmerksam und berät gerne bei der Auswahl. Die Kommunikation läuft überwiegend auf Englisch, was den internationalen Charakter unterstreicht. Ideal ist die Bar für **Gespräche zu zweit** oder einen entspannten Abend, wenn man dem Alltag für ein paar Stunden entkommen möchte.', chr(13), '') where id = '539bc97f-496b-4fee-b2e3-ee16a37799cc' and md5(beschreibung) = '186cefb9a687fc31ee9675b995f3a863';
update orte set beschreibung = replace('Wer es traditionell und gesellig mag, ist in der Brauerei Schumacher richtig. Das Stammhaus wirkt **urgemütlich**, und die Stimmung ist locker, auch wenn es an vollen Abenden ordentlich laut werden kann – dazu gehört das Konzept einfach.

Im Mittelpunkt steht das Altbier, das hier immer **frisch gezapft** auf dem Tisch steht und den Abend zu einem Vergnügen macht. Die Küche bietet **typische Brauhaus-Gerichte**: deftig, unkompliziert und ohne viel Schnickschnack, geschmacklich auf den Punkt. Der Service ist **schnell und freundlich**, und man merkt, dass das Team gerne für gute Laune sorgt.

Besonders passt der Ort zu allen, die eine lockere Runde mit gutem Bier und ehrlicher Brauhausküche suchen. Wer **Düsseldorfer Brauhauskultur** in ihrer klassischen Form erleben möchte, findet hier genau das Richtige.', chr(13), '') where id = '67f3ad3b-54be-4e53-844c-d35f9d2c58fd' and md5(beschreibung) = '74f02903ea605cbc28f3d4fa0111bfbf';
update orte set beschreibung = replace('Die KreuzherrenEcke ist eine kleine, **urige Kneipe** in der Altstadt, etwas abseits vom großen Trubel der Feiermeile. Hier fühlt man sich schnell zuhause: Die Atmosphäre ist gemütlich und typisch für die Altstadt, wie man sie heute immer seltener findet. Der **Wirt ist herzlich**, gesprächig und empfängt Neulinge freundlich, sodass man schnell ins Gespräch kommt.

Das Angebot an Bieren ist vielfältig, und wer **Schnäpse oder Liköre** mag, ist hier bestens aufgehoben. Das Hausgetränk **Salmiakki, ein Lakritzschnaps**, ist der Tipp schlechthin und wird von vielen Besuchern gern probiert. Für einen **gemütlichen Abend mit Freunden** oder einen ruhigen Drink nach einem Altstadtbummel passt dieser Ort perfekt.', chr(13), '') where id = '5f87178c-4105-4492-843f-a03fe7d82d9b' and md5(beschreibung) = '4e5cf94f8898c0f641676bfdcc3cd903';
update orte set beschreibung = replace('Wer einen **klassischen Irish Pub** in der Altstadt sucht, ist bei Fatty''s richtig. Das Ambiente gilt als gelungen und stimmig, und die Atmosphäre passt zu einem gemütlichen Abend mit Freunden. Vom Zapfhahn kommt Fassbier, und das **Stout** wird besonders hervorgehoben, dazu gibt es eine gute Auswahl an Getränken und Spirituosen.

Wer Lust auf Sport hat, findet hier **Übertragungen auf Leinwand** und mehreren Bildschirmen. Am Darts-Board kann man sich mit **vier Stelldart-Boards** austoben, und die Darts lassen sich direkt im Pub ausleihen. Essen gibt es vor Ort nicht, dafür kann man sich Gerichte aus den umliegenden Restaurants holen und im Pub genießen.

Im Sommer lockt die **Terrasse** draußen mit viel Trubel. Das Personal wirkt freundlich und bedient trotz vollem Haus flott, und der Mix aus Jung und Alt macht den Laden lebendig.', chr(13), '') where id = '62465e63-4c55-45a8-bb9f-f08e84ce258c' and md5(beschreibung) = 'da4009f5f8997a8e8960d8b4b761ade7';
update orte set beschreibung = replace('Die BEUYS Bar in der Altstadt ist eine kleine, moderne Cocktailbar im **Speakeasy-Stil**, die mit klassischen Drinks und eigenen Kreationen überzeugt. Hier werden **hochwertige Spirituosen** mit viel Handwerkskunst zu feinen Drinks verarbeitet, ohne Chichi und ganz stilvoll.

Das Ambiente ist entspannt und schön, und der **Service ist aufmerksam** und freundlich. Die Karte konzentriert sich auf einige wesentliche Drinks, dafür kann das **Können der Bartender** sich sehen lassen.

Wer sich mit dem Personal in Ruhe über Drinks und Zutaten unterhalten möchte, ist hier genau richtig, besonders an einem ruhigen Abend. Für einen besonderen Abend unter **Cocktailliebhabern** ist die Bar eine sehr gute Wahl.', chr(13), '') where id = '62d82783-1a18-45c4-8cc0-23e280f1fed2' and md5(beschreibung) = '0e2d77779fd6ebf3b15947e20d2380d5';
update orte set beschreibung = replace('Wer **kuratierte Drinks** mag, sollte bei ROMI.Studio in Flingern vorbeischauen. Die Bar hat ein ästhetisches Innen-Ambiente mit schönem Vibe, in dem man sich gleich wohlfühlt. Die Cocktails werden hier mit viel Sorgfalt gemixt, und die **Signature Cocktails** überzeugen genauso wie die alkoholfreien Varianten, zum Beispiel der Blondie, der zu den besten alkoholfreien Drinks zählt, die man probieren kann.

Die Inhaber stehen selbst hinter dem Tresen und beraten mit viel Ahnung von ihrem Handwerk, sodass man bei Fragen rund um die Drinks immer eine verlässliche Antwort bekommt. Dazu kommt ein freundlicher, zuvorkommender Service, der den Abend locker macht.

Als Snack gibt es **selbstgemachtes eingelegtes Gemüse**, das viele besonders lobend erwähnen, und auch das Barfood wird gelobt. Die Bar eignet sich für einen entspannten Abend mit Freunden oder ein **Date**, und wer Lust auf etwas Neues hat, ist hier genau richtig.', chr(13), '') where id = '5fca4bea-8134-44dd-b195-b1f95b876571' and md5(beschreibung) = '54c87a6e680ee0d473d2e4038320d82b';
update orte set beschreibung = replace('Die Cyan Bar in Pempelfort ist eine **gemütliche kleine Weinbar**, in die man sich gerne setzt, wenn der Abend länger wird. Das Sortiment kann sich sehen lassen: Hier stehen **exzellente Weine** mit vielen bekannten Namen auf der Karte, und wer unkompliziert gut Wein trinken möchte, ist hier richtig. Dazu gibt es leckere Kleinigkeiten, und das **Karaage** gilt als echter Traum.

Die Atmosphäre ist einladend und angenehm eingerichtet, der Inhaber ist sehr nett und zuvorkommend, und auch das Personal begegnet einem freundlich. Die Drinks sind lecker und besonders, und wer **am Sonntag** eine Bar sucht, die geöffnet hat, wird hier fündig. Auch das Bier und **Takoyaki mit Fried Tofu** haben überzeugt. Ein Ort, an dem man gerne wiederkommt.', chr(13), '') where id = '7462bed6-debe-4aef-9cd7-200f9c1ec9cd' and md5(beschreibung) = 'f3935f05dbdcb02a0583d47bfa296fb4';
update orte set beschreibung = replace('Mitten in Flingern wartet die Konvex-Bar mit einer gemütlichen, coolen Atmosphäre, die schnell für Lust auf einen Abend sorgt. Die Einrichtung im **70er-Jahre-Stil** ist geschmackvoll gestaltet und schafft eine ruhige, angenehme Stimmung.

Am Tresen gibt es **leckere Cocktails** und gute Biere vom Fass, dazu zählt auch das Hopehouse. Der Service fällt herzlich aus und macht den Besuch zu einem entspannten Erlebnis.

Regelmäßige Events sorgen für Abwechslung, etwa ein gutes **Pub Quiz** oder eine Party mit DJ Klaus. Wer mit Freunden eine **private Feier** plant, kann die Bar dafür buchen, und im Außenbereich lässt sich der Abend gemütlich ausklingen. Eine echte Bereicherung für den Stadtteil.', chr(13), '') where id = '74f7dbfa-6274-4ab0-975f-96fb27cbd245' and md5(beschreibung) = '945a068ec6b7d034f9875438bfa7f038';
update orte set beschreibung = replace('Wer abends eine **gemütliche Weinbar** in Flingern sucht, ist im Wyno gut aufgehoben. Die Weinauswahl ist das Herzstück: Ob glasweise oder als Flasche direkt aus dem Kühlschrank, der Fokus liegt auf wechselnden Weinen, vor allem **biodynamischen und Naturweinen**. Olaf berät dabei mit viel Gespür und empfiehlt gern eine kleine Runde durch die Weine.

Dazu gibt es eine kleine, aber feine Karte mit **japanischen Snacks**, bei der das Sushi besonders gelobt wird, liebevoll zubereitet und richtig lecker. Das Sushi holt man sich selbst aus dem Laden nebenan. Die **Rahmbrote** sind eine schöne Ergänzung zum Wein, nur sollte man zugreifen, bevor sie weg sind.

Die Atmosphäre ist stilvoll und unprätentiös, mit entspannter Musik und buntem Publikum. Im Sommer lockt die **Terrasse**, und wer es ruhiger mag, kommt am besten an einem ruhigeren Abend.', chr(13), '') where id = '7ad99fc5-3e5f-4164-907a-d620f1c85849' and md5(beschreibung) = '79f545736b68fa305be7948881dabef4';
update orte set beschreibung = replace('Die Blende in Unterbilk ist eine **urige Rockkneipe** mit Craftbieren und einem bodenständigen Charme, der gut zu einem entspannten Abend passt. Der Innenraum ist ziemlich groß und bietet verschiedene Sitzgelegenheiten, sodass für jede Runde ein passender Platz zu finden ist. Besonders beliebt ist der **Dartbereich**, und wer lieber Kugeln schiebt, findet hier auch einen Billardtisch.

Die Musik ist rockig und gut, dabei aber angenehm nicht zu laut, sodass man sich auch gut unterhalten kann. Die Bedienung ist schnell, und die Getränkeauswahl fällt groß aus. Im Sommer laden **Tische auf dem Gehweg** zum Draußensitzen ein. Die Blende passt perfekt für Leute, die gern **zwanglos mit Freunden** auf ein paar Bier vorbeischauen.', chr(13), '') where id = '69ba35bf-6ba8-4a53-bbcf-0a6bbe3c2ebc' and md5(beschreibung) = '5d389b951cc944c43edbf6cf4414b6ad';
update orte set beschreibung = replace('Wer eine **klassische Cocktailbar in Bilk** sucht, die man gern öfter besucht, ist hier richtig. Das Ambiente wirkt wunderbar stimmig, dazu läuft coole Musik, die den Abend angenehm begleitet.

Die Cocktails sind weit überdurchschnittlich, und die Drinks gehen angenehm **abseits der Standardrezepte**, sodass man am liebsten die ganze Karte durchprobieren möchte. Die Barkeeper arbeiten **professionell, geduldig und kreativ**, wenn man eigene Wünsche äußert, und empfehlen gern etwas, das genau den eigenen Geschmack trifft. Die Karte gibt zudem eine gute Orientierung darüber, welche Zutaten verwendet werden.

Der Service ist durchweg freundlich und zuvorkommend, sodass man sich rundum wohlfühlt. Wer einen **Abend mit Freunden** oder einen besonderen Anlass plant, findet hier einen Ort, der dafür genau passt.', chr(13), '') where id = '7dd52b26-9ad7-4ad3-9683-2e635afd6b38' and md5(beschreibung) = '4fb1f864244991b39cc0aab013217709';
update orte set beschreibung = replace('Wer klassische Standards sucht, ist im dstrct.art in Pempelfort eigentlich falsch – und genau das macht die Bar so reizvoll. Die Karte ist bewusst überschaubar, dafür sind die einzelnen Drinks **kreativ** und geschmacklich fein abgestimmt. Man merkt, dass hier viel ausprobiert wird und hochwertige, teils **hausgemachte Zutaten** verwendet werden. Auch die Optik passt zum Konzept: Der Cocktail wird fast zum kleinen Kunstwerk im Glas.

Der Service ist freundlich und aufmerksam, und wer sich bei den ungewöhnlichen Kreationen nicht gleich entscheiden kann, bekommt **gute Beratung**. Die Atmosphäre ist entspannt und modern, mit **wechselnder Kunst** an den Wänden und einem gemütlichen Licht im Innenbereich, das fast wie ein Abend bei Freunden im Wohnzimmer wirkt. Kein steifes Fine Drinking, sondern eine Bar, in der man sich wohlfühlt und trotzdem Cocktails auf hohem Niveau genießt. Ideal für alle, die **Lust auf Neues** im Glas haben.', chr(13), '') where id = '6f12c850-629d-4dc5-9da1-03ecddf458bb' and md5(beschreibung) = 'b74b94ad3853b20393a4b473bd64f253';
update orte set beschreibung = replace('Die Friedrich-Weinbar in der Düsseldorfer Altstadt ist ein Ort für **gemütliche Abende** zu zweit oder in der Gruppe. Das Ambiente ist stilvoll und liebevoll gestaltet, im besten Sinne klassisch aufgemacht, und man fühlt sich schnell wohl.

Die **große Weinauswahl** ist der Mittelpunkt, dazu gibt es gute Cocktails und leckeres Bier. Wer einfach ein gutes Glas trinken und dabei gut reden möchte, ist hier richtig. Zu einem Glas Rotwein passt der **Käse**, der hier serviert wird, ausgezeichnet, und auch die kleinen Speisen fügen sich stimmig ins Konzept ein.

Der Service ist **aufmerksam, freundlich und professionell**, und genau das sorgt dafür, dass man vom ersten Moment an willkommen ist. Von außen eher unscheinbar, drinnen überrascht die Weinbar mit **viel Charme**.', chr(13), '') where id = '7f6ebd72-5506-48c4-9119-edc69a2b6509' and md5(beschreibung) = '1270a8264e479b910ac5baaf563b2d40';
update orte set beschreibung = replace('Wer **außergewöhnliche Cocktails** sucht, ist in der Mulita Project Alchemy in der Stadtmitte richtig. Die Karte bietet spannende Kreationen, die auch optisch überzeugen, und wer lieber etwas Bekanntes möchte, kann dem Team einfach seinen Wunsch nennen. Besonders gefällt, dass man sich einen Drink auch **nach eigenen Vorstellungen** zusammenstellen lassen kann, und das Team fragt dabei direkt nach Allergien oder Unverträglichkeiten.

Die Raumgestaltung ist besonders, die Atmosphäre entspannt und fast ein bisschen **speakeasy-artig**. Der Service ist freundlich, aufmerksam und sympathisch, sodass man sich den ganzen Abend gut aufgehoben fühlt.

Zu dritt lohnt es sich, die Karte gemeinsam durchzuprobieren und an den Drinks der anderen zu nippen. Ein Abend hier passt perfekt zu einer **Verabredung unter Freunden**.', chr(13), '') where id = '8377662e-389b-43c7-bf5e-b61aa7d3251e' and md5(beschreibung) = '23ee42225aedf09e6c6e7178790445b5';
update orte set beschreibung = replace('Die Bar Sir Walter in der Altstadt begeistert mit einem modernen, stilvollen Ambiente: schwarz-graues Dekor, Kunst an den Wänden und **opulente Samtmöbel** schaffen eine elegante Atmosphäre, in der man sich schnell wohlfühlt. Die Drinks werden als richtig gut beschrieben, und auch der Service fällt positiv auf, denn Kellner, Barkeeper und das Team wirken **aufmerksam und freundlich**. Wer hier einen Abend verbringt, findet dazu **kreative Snacks**, die das Angebot abrunden.

Besonders gern kommen **Stammgäste**, die sich nach einer festen Zeit schon wie zu Hause fühlen, etwa mit einem Tisch, der für sie reserviert scheint. Die Gäste selbst werden als stilvoll und respektvoll beschrieben, was dem Abend einen angenehm gehobenen Rahmen gibt. Ideal ist Sir Walter für einen **Abend mit Freunden** oder einen entspannten Samstagabend, wenn man Lust auf gute Bar-Atmosphäre hat.', chr(13), '') where id = '875347a8-26df-494c-a389-e2f362e44462' and md5(beschreibung) = '19349b7270d69f263f303a18d543a168';
update orte set beschreibung = replace('Eine **kleine Weinbar** in der Friedrichstadt, in der man sich schnell wohlfühlt. Die Weinkarte ist opulent, und das Personal berät mit Gespür, etwa wenn es einen Riesling empfiehlt, der perfekt zum Essen passt. Auf der Karte stehen feine Speisen, und das **Lachstartar** sowie das Boeuf Tartar werden besonders gelobt. Wer mag, bestellt die **Fromage Grand Tour**, eine üppige Käseplatte mit einer tollen Auswahl.

Das Team ist **professionell, aufmerksam und herzlich**, sodass man sich rundum gut aufgehoben fühlt. Die Atmosphäre ist angenehm und stimmig, das Konzept passt von vorne bis hinten. Ideal für einen gemütlichen **Abend zu zweit** oder mit Freunden, wenn man gutes Essen mit passenden Weinen genießen möchte.', chr(13), '') where id = '87a45d1f-7caf-43e0-8e1a-44067f2f6079' and md5(beschreibung) = '4677a471e944bed4d6bcb65a548a6e1d';
update orte set beschreibung = replace('Wer in Flingern einen **ruhigen Platz zum Wein** sucht, ist in der Weinbar gut aufgehoben. Die **Terrasse im Hinterhof** gilt als besonders schön: grün, friedlich und ein kleines Ruheparadies mitten in der Großstadt.

Wenn man es sich dort gemütlich macht, passen die Snacks perfekt dazu, allen voran das **geröstete Brot Cacio Pepe**, das viele als echte Empfehlung nennen. Dazu wählt man einfach einen Weißwein nach Vorlieben, und der Wein selbst überzeugt.

Das **Personal ist freundlich** und mit viel Herz bei der Sache, sodass man sich schnell willkommen fühlt. Ein Abend hier eignet sich für ein entspanntes Glas **zu zweit** oder eine kleine Runde Freunde. Wer den Zugverkehr am Gleis nicht stört, findet hier eine stimmungsvolle Auszeit.', chr(13), '') where id = '8adc6655-0372-43bf-a194-87d7b29e2166' and md5(beschreibung) = 'd6c0694545f7d8a78177c99c096b49e4';
update orte set beschreibung = replace('Wer **modern gemixte Cocktails** mag, ist in dieser Bar in Unterbilk richtig. Die Drinks entstehen aus ausgefallenen Spirituosen und **hausgemachtem Sirup** und kommen fachmännisch zubereitet und schön präsentiert an den Tisch. Die Auswahl ist groß, und ein Klassiker wie der **Pimms No1** schmeckt hier genauso gut wie die kreativeren Mischungen.

Das Ambiente hat den typischen Charakter einer Bar im Stil einer **modernen kubanischen Bar**, mit einer eher dunklen Stimmung, bei der man gern mal zur Taschenlampe greift, um die Karte zu lesen. Der Service ist freundlich und aufmerksam, und wer Fragen zu den Cocktails hat, bekommt gute Antworten.

Die Lage am Medienhafen ist etwas abseits der Altstadt, aber der Weg lohnt sich. Für einen entspannten **Abend mit Freunden**, die gerne drinks austauschen, passt dieser Ort perfekt.', chr(13), '') where id = '8af80132-b691-4cd8-8711-c10757797209' and md5(beschreibung) = '803770ffdc57e3986404c775533f59ab';
update orte set beschreibung = replace('Wer in Pempelfort einen entspannten Abend mit richtig guten Cocktails sucht, sollte bei Petit Punch vorbeischauen. Die Drinks werden hier mit viel Sorgfalt gemixt und liebevoll dekoriert, und der **lemon curd daiquiri** wird besonders oft empfohlen.

Die Bar hat ein schönes, gemütliches Flair, das schnell für eine **familiäre Atmosphäre** sorgt. Das Team ist aufmerksam, fachlich sicher und berät gern bei der Auswahl, sodass man sich rundum willkommen fühlt. Neben klassischer Cocktailkunst gibt es auch **Rum, Wein und Whisky** für Liebhaber.

Bei cooler Musik lässt es sich hier wunderbar abschalten. Ideal für zwei oder drei **Drinks mit Freunden** oder einen ruhigen Abend zu zweit.', chr(13), '') where id = '8bbfc3f2-1e9d-486c-bf78-015f70915904' and md5(beschreibung) = '167a786bafd42fb3e6bbf55cc3d202ca';
update orte set beschreibung = replace('Wer gutes **Altbier** und echte Düsseldorfer Kneipenkultur mag, ist im Schaukelstühlchen in der Altstadt genau richtig. Das Bier wird frisch gezapft, und der **Kürzer** kommt direkt aus der Brauerei nebenan – eine Empfehlung für jeden, der die Altstadt von ihrer geselligen Seite erleben will.

Drinnen herrscht eine urige, gemütliche Atmosphäre mit richtig gutem **Rock-Kneipen-Flair**. Die Stimmung ist locker, man fühlt sich schnell wohl, und hinter der Theke ist immer etwas los. Das Personal ist freundlich, aufmerksam und mit einem Augenzwinkern unterwegs, der Service schnell.

Am Wochenende sorgt zusätzlich ein **DJ** für Musik, die gut zum Abend passt. Ideal für einen gemütlichen **Abend mit Freunden**, der schnell zur Gewohnheit werden kann.', chr(13), '') where id = '90b0f33f-4f34-4161-9348-401642aa0761' and md5(beschreibung) = 'e717cf5f99a1348758429d6220ad0266';
update orte set beschreibung = replace('Hot Shot in Derendorf ist eine kleine, feine **Cocktailbar**, in der man sich schnell wohlfühlt. Die Cocktails werden mit Liebe gemixt, und wer es probieren möchte, sollte sich den **Pornstar Martini** nicht entgehen lassen. Dazu gibt es **frisch zubereitetes Popcorn**, das angenehm salzig schmeckt und perfekt zu den Drinks passt. Auch die Bierauswahl kann sich sehen lassen.

Die Atmosphäre ist locker und gemütlich, und das Personal wird immer wieder als super freundlich und aufmerksam beschrieben. Wer Lust auf einen Gesellschaftsspiel-Abend hat, findet eine kleine Sammlung an **Brettspielen zum Ausleihen**. Ideal für einen entspannten **Abend mit Freunden** oder einen gelungenen Abschluss nach einem schönen Tag.', chr(13), '') where id = '90e306b0-05df-49de-a21b-845e64ca6536' and md5(beschreibung) = '247a35f7f3365c9a2df3faa034a46af8';
update orte set beschreibung = replace('Die Brauerei Kürzer in der Altstadt ist eine lebhafte Gaststube mit freiliegenden Ziegelwänden, in der das **eigene Altbier** im Mittelpunkt steht. Das Altbier ist **würzig und dunkel-herb**, dazu gibt es schlichte Speisen, die qualitativ überzeugen.

Die Atmosphäre ist gemütlich und offen, das **Publikum eher jünger** und sehr entspannt. Das Personal ist aufmerksam, freundlich und gut gelaunt und hat schnell das nächste Altbier zur Hand.

Die Location bietet viel Platz und weitläufige Bereiche, weshalb sie sich auch für **größere Runden zum Feiern** eignet. Wer in einer **ruhigen Seitengasse** einen Abend mit gutem Bier verbringen möchte, ist hier richtig.', chr(13), '') where id = '92314b8e-e7b0-4954-a7e3-7c679ed59466' and md5(beschreibung) = '548f2fda72ac72c231a78699971b5a70';
update orte set beschreibung = replace('Wer gern Wein trinkt, ist im Weinlokal Galerie am Karlplatz in der Altstadt genau richtig, und auch wer selbst keinen Wein mag, kommt hier auf seine Kosten, denn es gibt **Flights mit Spirituosen**. Die **Weinauswahl ist riesig** und für jeden etwas dabei, und man lässt sich am Tisch gern ausführlich beraten, weil die Beschreibungen zu jedem einzelnen Wein so detailliert sind.

Die Küche überzeugt mit frischen, mit Liebe zubereiteten Gerichten: **hausgemachte Aioli** mit leckerem Brot, Flammkuchen mit viel Speck, und Pasta in verschiedenen Varianten, etwa Trüffelpasta oder Aglio e Olio. Zum Abschluss bietet sich die **Mousse au Chocolat** an.

Die Atmosphäre ist gemütlich und stilvoll, dabei aber unkompliziert, und im Sommer lädt die **Terrasse mit kleinen Stehtischen** zum Verweilen ein. Im Winter kann es drinnen etwas lauter werden, weil der Laden meist gut besucht ist und dabei immer gute Stimmung herrscht. Das Personal empfängt die Gäste herzlich und ist überaus aufmerksam.', chr(13), '') where id = '9e7e7cf7-70bf-4f73-bf3d-d3ec427162e2' and md5(beschreibung) = '6cf398ee39fcce81a5b7bc83c540dbb2';
update orte set beschreibung = replace('Wer im Friedrichstadt-Viertel einen Ort sucht, an dem **Café und Bar** ineinander übergehen, sollte hier vorbeischauen. Der Kaffee wird als hervorragend beschrieben, dazu gibt es leckeren, **selbstgebackenen Kuchen**. Die kleine, aber feine Karte bietet Gerichte wie **Paninis und Sandwiches** mit Bulle-Brot, die Gäste besonders gern essen.

Am Rand des Fürstenplatzes lässt es sich gut in Ruhe sitzen, und draußen zwischen gepflegten Pflanzen auf der **Terrasse** fühlt man sich genauso wohl wie drinnen. Abends passt ein **Old Fashioned** perfekt, den die Mitarbeiter richtig gut und ambitioniert zubereiten.

Das Team wirkt freundlich und herzlich, und der kollegiale Umgang untereinander spürt man deutlich. Ein schöner Ort, um einen Tag entspannt ausklingen zu lassen.', chr(13), '') where id = 'a4088d98-d414-48ac-bc44-d83dd459e91c' and md5(beschreibung) = 'd07148d59867330159051f3c967062b1';
update orte set beschreibung = replace('Wer einen richtig gemütlichen Abend in Ratingen sucht, ist im James Joyce Irish Pub genau richtig. Das Ambiente ist ein liebevoll eingerichteter Old-School-Pub mit echtem **Irish-Pub-Flair**, in dem man sich sofort wohlfühlt.

Die Burger sind das Aushängeschild der Küche: saftig, geschmacklich stimmig und genau das, was man sich von einem guten Pub-Burger wünscht, und auch **vegetarische Varianten** sind dabei. Ein Klassiker sind die **Trüffelpommes**, und wer es ausprobieren möchte, nimmt die Süßkartoffel-Pommes als Basis. Bei der Bierauswahl lohnt es sich, mal etwas Neues zu probieren, das **Pale Ale** hat schon seine treuen Fans. Auch Cocktails, Longdrinks und Shots kommen gut an.

Zum Service passt das Wort herzlich am besten: aufmerksam, locker und mit einem Spruch auf den Lippen. Wer Lust auf **Pubquiz** oder eine Runde Darts hat, ist hier ebenfalls gut aufgehoben.', chr(13), '') where id = 'a5c7618f-ad4f-46a2-8571-10988cdaa50f' and md5(beschreibung) = '212a1c6481bd47f24d76104800f4597a';
update orte set beschreibung = replace('Wer durch die Düsseldorfer Altstadt schlendert, sollte in der Et Kabüffke Killepitschstube einen Stopp einlegen. Die Kneipe ist nicht groß, dafür aber schön eingerichtet, und das Ambiente versetzt einen gefühlt in eine andere Zeit. Es ist ein **echtes Traditionshaus** mit rustikalem Charme, gemütlich und einladend. Die Einrichtung ist schlicht und zweckmäßig, sodass der Fokus ganz auf den Getränken und guten Gesprächen liegt.

Natürlich gehört ein **Killepitsch** dazu, den man hier in seiner Heimat zelebriert. Daneben gibt es eine Auswahl weiterer Getränke für eine **gesellige Runde**.

Der Service ist **freundlich und zuvorkommend**, sodass man sich schnell willkommen fühlt. Ideal, wenn man die **Altstadt richtig kennenlernen** möchte.', chr(13), '') where id = 'be21e7c9-f033-4210-9c44-86f34917a7d1' and md5(beschreibung) = 'bc512fb3ea150387538607cf7aba2741';
update orte set beschreibung = replace('Wer im Irish Pub O’Reilly’s in der Altstadt einen gemütlichen Abend verbringen möchte, ist hier richtig. Die Kneipe bietet **irische Hausmannskost und Burger**, dazu gibt es Sportübertragungen, die Atmosphäre ist fantastisch, wenn man ein Spiel mit anderen Fans verfolgt. Die **BBQ-Sparerips** werden von Gästen besonders gelobt: zart, saftig und mit einer würzigen BBQ-Marinade.

Der Service ist freundlich und aufmerksam, und bei Reservierungen wird man gut betreut. **Ledersofas und eine Kaminecke** sorgen für einen stilvollen, gemütlichen Rahmen. Die Stimmung ist locker, und für ein **Fußballspiel unter Freunden** oder einen entspannten Abend passt der Ort wunderbar.', chr(13), '') where id = 'b7206d6c-b382-4f92-a16f-42cbd9525550' and md5(beschreibung) = '7727d309affcadc599bdaafee5ec8197';
update orte set beschreibung = replace('Wer in Düsseldorf einen Abend mit Cocktails verbringen möchte, der sollte im Au Quai im Hafen vorbeischauen. Hier gibt es einen **Cocktailkurs**, bei dem man gemeinsam mit anderen Teilnehmenden Drinks mixt und dabei zu jedem Cocktail ein bisschen Geschichte und gute Anleitung bekommt. Die Barkeeper führen charmant und mit viel Fachwissen durch den Abend, sodass man die Cocktails danach auch zu Hause gut nachmachen kann.

Die Cocktails selbst sind herausragend lecker, besonders der **Pornstar-Martini** und der Espresso-Martini bleiben in Erinnerung. Die Location ist **stilvoll und edel** eingerichtet, und die Musik passt perfekt zur Stimmung. Die **Auswahl an Spirituosen** ist sehr groß, und die Atmosphäre lädt zum Verweilen ein. Wer nach dem Kurs noch ein paar Drinks mehr probieren möchte, ist hier genau richtig.', chr(13), '') where id = 'b2b2ac25-4c0c-4732-873f-4f1074b67015' and md5(beschreibung) = 'a585fd42b85ef33ea43940c3ce5103ce';
update orte set beschreibung = replace('Neuss hat jetzt eine **Weinbar**, und die macht richtig Freude. Die Auswahl an Wein ist groß, dazu gibt es Longdrinks und Heißgetränke für alle, die lieber etwas anderes wollen. Passend zum Wein kommen **Flammkuchen und Käse-Wurstplatten** auf den Tisch, die gut zum Glas passen.

Wer beim Wein noch unsicher ist, wird aufmerksam beraten: Auf Wunsch gibt es eine nette Einweisung und Empfehlung, und man darf vor der Entscheidung **einige Weine probieren**. Das Team empfängt Gäste herzlich, drinnen wie draußen, und die Weine kommen mit der richtigen Temperatur ins Glas.

Besonders schön ist die **Außenterrasse direkt am Quirinus Münster**, ideal für einen Sommerabend. Drinnen wird es schnell **kuschelig**, was den Abend gemütlich macht.', chr(13), '') where id = 'c0f95d01-1b2f-42e5-a3d8-88ed11b5b874' and md5(beschreibung) = 'ed27787531e0c1ca772d05c750470b54';
update orte set beschreibung = replace('Wer eine **echte Düsseldorfer Kneipe** sucht, ist im Julio in der Altstadt genau richtig. Die Einrichtung ist voller Kolorit und mit viel Sorgfalt zusammengetragen, man spürt überall die **Liebe zum Detail**. Dazu kommt das herzliche, sehr sympathische Personal, das gern ins Gespräch kommt, ohne aufdringlich zu sein.

Zum Altbier gibt es eine großzügige **Handvoll Nüsse**, und die Luft ist angenehm frisch, ohne abgestandene Gerüche. Auf der Karte stehen die Klassiker, und das Altbier schmeckt, gerade für eine **Runde mit Freunden**.

Wer den Tresen mag, wird hier schnell in gute Gespräche mit netten Gästen verwickelt. Die Musik und die Stimmung machen den Abend zusätzlich gemütlich. Ein Ort für einen entspannten Abend mit **Kneipenflair**.', chr(13), '') where id = 'c0869634-1a9e-4439-8d57-bb34026242fb' and md5(beschreibung) = 'f35b07cdcf34c98a0ea2109f649db7af';
update orte set beschreibung = replace('Mitten in der Düsseldorfer Altstadt, auf der Ratinger Straße, liegt die Brauerei im Füchschen, ein geräumiges **traditionelles Brauhaus** mit Tischen am Gehsteig. Wer Lust auf deftige Hausmannskost hat, ist hier genau richtig: Die **Schweinehaxe** kommt innen saftig und außen kross auf den Tisch, und auch der Sauerbraten begeistert. Das hauseigene **Füchschen Altbier** ist frisch gezapft, vollmundig und süffig, ideal für ein kühles Alt an der Theke.

Das Haus ist meist gut besucht, und die Lärmkulisse gehört eben zum Brauhaus dazu, doch die Kellner haben alles im Griff und sorgen mit einem Späßchen dafür, dass niemand verdurstet. Wer mit einer **größeren Runde** kommt, wird sich über das gleichzeitige Servieren der Speisen freuen. Auch **Führungen** mit Einblick hinter die Kulissen werden angeboten, ein schöner Anlass für einen geselligen Abend.', chr(13), '') where id = 'ca8bc3dd-1998-4d3e-86a6-b2cec09ff3c5' and md5(beschreibung) = '4555630b27aa9683156c740279ff9bc1';
update orte set beschreibung = replace('Wer in Oberkassel eine **echte Stadtteilkneipe** sucht, ist im Brauereiausschank Schlüssel gut aufgehoben. Das alte Gasthaus hat ein Flair, das Stammgäste seit Jahren zu schätzen wissen. Am Zapfhahn fließt **kaltes, leckeres Bier**, und wer Hunger hat, bekommt eine gute Küche für den kleinen Hunger.

Das Servicepersonal ist schnell, freundlich und gut gelaunt, und man fühlt sich schnell willkommen. Die Atmosphäre ist ungezwungen, ideal für ein **Feierabendbier** in Ruhe oder einen geselligen Abend mit Freunden.

Wer bei einem Spiel mitfiebern möchte, findet hier auch **Fußball auf dem Bildschirm**. Ein Stück **Düsseldorfer Kneipenkultur**, das man einfach mal ausprobieren sollte.', chr(13), '') where id = 'c69cafe1-d270-4ab7-b681-899f342647e1' and md5(beschreibung) = 'e32a9acfa4f46006686fc384b57c531f';
update orte set beschreibung = replace('Wer in Derendorf einen **gemütlichen Irish Pub** sucht, landet im Sutton''s am Spichernplatz. Draußen stehen kleine Tische, an denen sich ein Getränk an der frischen Luft gut genießen lässt. Essen gibt es hier nicht, dafür kann man sich einfach gegenüber **eine Pizza holen** und sie im Sutton in Ruhe essen.

Drinnen warten **Billard, Darts und Kicker**, also alles, was zu einer echten Kneipe oder Sportsbar gehört. Die Musik passt meist gut, die **Auswahl an Bieren** wird gelobt, und das Personal ist freundlich und aufmerksam.

Auch für **größere Runden** ist der Ort gut geeignet: Eine Abschlussfeier mit 47 Personen wurde im Vorfeld unkompliziert geplant und am Abend professionell und zügig betreut. Der Taxistand direkt vor der Tür macht den Heimweg einfach.', chr(13), '') where id = 'c9a1c142-9124-4bb1-b77c-4b231d67fe04' and md5(beschreibung) = 'c61130c1dc5ab0ca5433b58c47d5ac29';
update orte set beschreibung = replace('Peter''s Treff in der Altstadt ist ein Ort für einen **ausgelassenen Abend mit Freunden**. Wer Lust auf eine **Partynacht mit Musik** und Stimmung hat, ist hier richtig, und die Playlist wird von Gästen ausdrücklich gelobt.

Die Bedienung kommt als **super freundlich** rüber, und es fühlt sich schnell herzlich und angenehm an. Man kommt leicht ins Gespräch, und der Abend zieht sich oft länger als gedacht.

Die Einrichtung ist eher schlicht und auf Feiern ausgelegt, Sitzplätze sind rar, weshalb man sich gern auch mal an die **Theke** stellt. Ein Ort, der seinen eigenen Charme hat und genau dafür geschätzt wird.', chr(13), '') where id = 'c9a1a786-ed89-45d4-bd31-331530b0ff18' and md5(beschreibung) = 'fad4fa3ae02e243f9668e9ba8a13e06f';
update orte set beschreibung = replace('Wer einen Abend mit Freunden oder eine Feier sucht, ist im Bilker Häzz in Friedrichstadt gut aufgehoben. Die Bar bietet Bier, Wein und Spirituosen sowie ein kleines Snackangebot und hat eine **Terrasse**, die zur einladenden Stimmung beiträgt. Das Team kümmert sich aufmerksam und **herzlich** um die Gäste, und gerade bei Geburtstagen fällt auf, wie reibungslos alles läuft.

Die Atmosphäre ist gemütlich, mit toller Beleuchtung und einem ganz eigenen Charme. Die Location hat eine **urige Note**, einen cool aufgebauten Raum und eine große Bar.

Für Feiern lässt sich das **Raumkonzept flexibel anpassen**, und auf Wunsch wird Besteck oder Geschirr bereitgestellt. Ein liebevoll angerichtetes **Buffet** und hervorragende Drinks runden den Besuch ab.', chr(13), '') where id = 'd454390b-62f2-42b3-9fad-81b57f371630' and md5(beschreibung) = '6a872887901fc12412d082fc07aae2c1';
update orte set beschreibung = replace('Wer Lust auf eine **Verkostung mit Köpfchen** hat, ist in Pempelfort richtig. Der Raum ist gedimmt beleuchtet, es gibt hohe Tische und nur wenige Plätze, was für eine private, gemütliche Atmosphäre sorgt.

Im Mittelpunkt stehen **Gin, Rum und Whisky**, die in kleinen Schlucken serviert werden. Die Auswahl wird von Gästen als super beschrieben, und die Erklärungen zu **Herstellung, Aromen und Geschichte** sind so gut, dass sogar erfahrene Gin-Kenner Neues lernen. Der Fokus liegt eher auf Genuss und Wissen als auf reiner Party.

Die Moderation kommt sympathisch und locker rüber, und die Gastgeber sorgen für eine nette, lustige Runde. Besonders gut passt der Abend für **Gruppen**, die gemeinsam etwas entdecken möchten.', chr(13), '') where id = 'd6f50088-c368-46af-bc99-f8ba17d6a871' and md5(beschreibung) = '5462e725c0f05db4718e10e543c808c3';
update orte set beschreibung = replace('Die Bar in Unterbilk hat eine Karte, die mit Ideen spielt: Die Namen der Drinks sind originell, und auch die Gläser zum Servieren machen Spaß. Der **Istan-mule** mit einem kleinen fliegenden Teppich ist ein echter Hingucker, und der Greek Salad Cocktail gilt vielen als Erlebnis für sich.

**Griechisches Flair** zieht sich durch den Laden, dazu kommt eine lockere, stilvolle Atmosphäre, in der es abends gern voll wird. Die Drinks sind kreativ und hervorragend gemacht, der **Service ist herzlich** und aufmerksam, und die Bedienung bringt auch an vollen Abenden gute Laune an die Tische.

Wer sonst eher selten zu Cocktails greift, findet hier trotzdem etwas Passendes. Ein schöner Treffpunkt für einen gemütlichen **Abend mit Freunden**, und mit seiner Lage ist das Máti ein angenehmer Ort zum Ankommen.', chr(13), '') where id = 'e0a6bb73-8480-4d84-8719-edd3c2e932b2' and md5(beschreibung) = '927afc838eb55eab1233cc2d82dd2cb1';
update orte set beschreibung = replace('Entspannt und urig ist diese Kneipe in Pempelfort, in der **Bundesliga-Spiele** über den Fernseher laufen. Der Vibe ist gemütlich, ideal für einen Kneipennachmittag mit Freunden.

Die Getränkeliste fällt überraschend vielfältig aus, **von Bier bis zu Cocktails** ist für jeden etwas dabei. **Draußen** lässt es sich wunderschön sitzen, wenn das Wetter mitspielt. Das Personal wird als super nett beschrieben, was die freundliche, ungezwungene Stimmung abrundet.

Essen gibt es hier nicht selbst, dafür kann man sich Gerichte aus den Restaurants in der Nachbarschaft bestellen und **liefern lassen**. Eine sehr gute Adresse, wenn man es lässig mag und ein Bier mit Sport im Hintergrund genießen möchte.', chr(13), '') where id = 'd708f668-0770-46bf-99ff-6675cdbf70e8' and md5(beschreibung) = 'e18e884d417be7aaa3779793e98f8d72';
update orte set beschreibung = replace('Die Kneipe Lotte in Flingern ist ein richtig gemütlicher Ort für einen **Abend mit Freunden**. Die Atmosphäre ist schön, die Einrichtung wirkt einladend, und man fühlt sich schnell wohl.

Wer Bier mag, kommt hier voll auf seine Kosten, denn die **Bierauswahl** ist wirklich toll. Im Sommer lohnt sich ein Platz auf der **Terrasse unter den Bäumen**, ideal für ein Bierchen draußen.

Der Service ist sehr nett und freundlich, auch wenn es manchmal etwas dauern kann, bis alles am Tisch steht. Die Kneipe ist eine lustige **Eckkneipe mit viel Charme**, perfekt, wenn man gerade in der Gegend ist und spontan einkehren möchte.', chr(13), '') where id = 'dc622c51-af35-4410-96ab-3d44903e0ae3' and md5(beschreibung) = '0527ea5df83e8550a8df1fcf520d15cd';
update orte set beschreibung = replace('Im neuen Marienbildchen in Neuss hat man schnell das Gefühl, willkommen zu sein. Der Ort hat ganz besonderen Charme und ist nicht sehr groß, dafür gibt es **draußen eine ganze Menge Platz**.

Der Service ist **flott und zuvorkommend**, die Kellner kümmern sich um die Gäste. Die Atmosphäre ist richtig toll, und an Bier wird hier nichts auszusetzen gefunden.

Wer hier eine Versammlung oder ein **Vereinstreffen** plant, findet ein Team, das auf Wünsche eingeht. Auch für **private Feiern** eignet sich das Haus hervorragend. Wer den Abend **in lockerer Runde** ausklingen lassen will, ist hier genau richtig.', chr(13), '') where id = 'e24ccf17-37ff-491c-a7c6-b2e1d8ca1500' and md5(beschreibung) = '28e65a6f6f0b1ea245303977d843cf2f';
update orte set beschreibung = replace('Die Ju Bar in der Stadtmitte ist ein kleiner Ort für den Drink zwischendurch, der schnell zum Hängenbleiben wird. Die **Cocktails** werden hier mit richtig viel Herzblut gemacht und schmecken, wie mehrere Gäste betonen, richtig lecker. Die Auswahl ist überschaubar, dafür aber liebevoll zusammengestellt. Zu jedem Cocktail gibt es ein **kostenloses stilles Wasser** und eine Portion Chips dazu, was den Abend angenehm abrundet.

Besonders auffällig ist das Personal: Der Besitzer und sein Mitarbeiter sind freundlich, kommunikativ und sehr zuvorkommend, man sitzt an der Bar und fühlt sich schnell willkommen. Die Musik ist angenehm, nicht zu laut, sodass man sich gut unterhalten kann.

Regelmäßige Aktivitäten wie **Karaokeabende** bringen Schwung in die Bar, und das oft internationale Publikum macht den Abend locker und nett. Wer nur kurz auf einen Drink vorbeischaut, bleibt hier erfahrungsgemäß länger.', chr(13), '') where id = 'ea6a72d3-4250-4a2e-bb7d-907e7feb58cc' and md5(beschreibung) = '7950a5aebae576a5b1f64e144e683b8b';
update orte set beschreibung = replace('Der Biergarten Stoffeln in Bilk ist ein gemütlicher Ort **mitten im Grünen**, abseits vom Trubel der Stadt. Im Außenbereich findet man reichlich Platz, und besonders der schöne Biergarten mit Terrasse und **großem Spielplatz** kommt bei Familien gut an.

Die Speisekarte bietet eine ausreichende Auswahl, und die Gerichte kommen zeitnah auf den Tisch, auf den Punkt gegart und schmackhaft gewürzt. Wer Matjes-Filet oder **Holzfällersteak** mag, wird hier gut bedient, und das Gulasch sorgt ebenfalls für Begeisterung. Vom Fass gibt es **mehrere Biersorten**, die gut zum entspannten Sitzen passen.

Der Service ist freundlich und aufmerksam, und die Betreiber nehmen sich für jeden Gast Zeit. Ob für Paare, kleine Runden oder **größere Gruppen**, hier fühlt man sich schnell wohl.', chr(13), '') where id = 'f1d7b320-069a-429f-b8c8-51f8d3476407' and md5(beschreibung) = '7561b4587f3cb97a931296690014e0d1';
update orte set beschreibung = replace('Boothby''s ist eine Bar in der Friedrichstadt, in der man gerne einen langen Abend verbringt. Gedimmtes, warmes Licht, geschwungene Decken und eine elegante, **old-school Atmosphäre** sorgen für den passenden Rahmen. Die Musik ist gut und ruhig, sodass man sich bei angenehmer Lautstärke prima unterhalten kann.

Die Cocktailkarte wird **regelmäßig neu kuratiert**, und die Drinks sind kreativ, geschmacklich stimmig und wunderschön serviert. Neben Eigenkreationen wie dem Sticky Icky, dem Half baked oder dem **Gingerbread Mule** findet man pro Spirituose eine eigene Seite mit passenden Cocktails.

Das Team ist herzlich und aufmerksam, und man spürt, wie viel Leidenschaft hinter der **inhabergeführten Bar** steckt. Wer einen **besonderen Bar-Abend** sucht, ist hier richtig.', chr(13), '') where id = 'fd5c027d-b3de-4762-858a-cb46e08d80c1' and md5(beschreibung) = '2bb6111f7f4aa986e6d32ed4d5f965db';
update orte set beschreibung = replace('Gemütliche Atmosphäre mit **stilvollem Ambiente** und guter Musik, die zum Verweilen einlädt. Die **Cocktails** werden hier mit viel Sorgfalt gemixt, kreativ und ausgewogen. Das Personal wird als sehr freundlich und aufmerksam beschrieben, sodass man sich schnell willkommen fühlt.

Besonders reizvoll ist die Mischung aus entspanntem Barfeeling und einem **lebendigen Tanzbereich**, sodass der Abend je nach Stimmung ruhig oder ausgelassen werden kann. Ideal passt die Bar für **Dates** oder einen Abend mit Freunden.

Wer hingeht, sollte allerdings wissen, dass sich in den Bewertungen wiederholt Berichte über **abweisende Türentscheidungen** finden, die Gäste als diskriminierend empfanden. Das sollte man vor dem Besuch im Kopf haben.', chr(13), '') where id = 'fd28cd67-2311-4ce8-9422-2619c453dbd4' and md5(beschreibung) = '1d63d2b14551fb95cda50712113921a9';
update orte set beschreibung = replace('**Urige Kneipe in Benrath**, klein, aber mit Charme. Wer ein Bier trinken und dabei eine Runde Dart spielen möchte, ist hier richtig, denn **zwei Dartautomaten** laden dazu ein. Die Musik steht im Mittelpunkt: Rock und Musik prägen den Abend, und auf der großen Leinwand laufen Musikvideos aus mehreren Jahrzehnten, manchmal sogar ein Super Bowl. Dazu gibt es eine **kleine Bühne für Live-Auftritte**.

Die Biersorten sind lecker, das **Guinness** wird besonders gelobt. Das Personal ist freundlich, die Bedienung flott.

Überraschend viele **junge Rockfans** treffen sich hier, und wer es klassisch mag, bestellt die Ahoi-Brause mit Korn. Warme Speisen gibt es hier nicht, dafür ist der Abend auf Musik, Bier und gute Gesellschaft ausgerichtet.', chr(13), '') where id = 'f3924478-51f2-4c51-861f-52e1c0464bea' and md5(beschreibung) = 'dfc3c2087c15c10aaccab2479202cf25';

-- Windows-Zeilenumbrüche (\r) aus früheren Text-SQLs entfernen – Absätze bleiben, nur das unsichtbare \r fällt weg
update orte set beschreibung = replace(beschreibung, chr(13), '')
where typ in ('kneipe') and position(chr(13) in beschreibung) > 0;
commit;

-- Prüfung: so viele Texte haben jetzt Fett
select count(*) as mit_fett from orte where id in (select id from orte_texte_format_sicherung_bars_2026_11_30) and beschreibung like '%**%';

-- Zurück (nur bei Bedarf):
-- update orte o set beschreibung = s.beschreibung from orte_texte_format_sicherung_bars_2026_11_30 s where o.id = s.id;
