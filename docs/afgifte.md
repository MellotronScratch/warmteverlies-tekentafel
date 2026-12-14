[← Overzicht](../README.md) · Vorige: [Ventilatie en infiltratie](ventilatie.md) · Volgende: [Stooklijn, leidingen en warmtepomp](installatie.md)

# Radiatoren, convectoren en vloerverwarming

## Radiatorvermogen

Klik een radiator aan. De lengte verander je door een uiteinde in de tekening te slepen, of door hem in te vullen bij **Lengte** (mm). Dat werkt ook voor convectoren en fancoils. Onder **Vermogen bepalen** kies je:

- **Zelf invullen**: het vermogen bij 75/65/20 °C van de typeplaat of uit de catalogus (bij een fancoil bij 35/30/20 °C). Bij convectoren kan alleen dit, want hun vermogen hangt te veel af van de bouwvorm. Voor fancoils is er ook een lijst, zie [Fancoils](#fancoils).
- **Een paneeltype** (T10, T11, T20, T21, T22 of T33): vul de hoogte en lengte in mm in. Voor T11, T20, T21, T22 en T33 haalt de app het vermogen per meter én de exponent n uit een tabel per bouwhoogte (300, 400, 500, 600, 700 en 900 mm) van een gangbare paneelradiator met profielfront, volgens EN 442. Een T22 van 600 × 1000 mm geeft zo 1750 W, met n = 1,346. Bij een hoogte tussen twee waarden in de tabel rekent de app er rechtlijnig tussenin; boven of onder de tabel schaalt hij met (hoogte / dichtstbijzijnde hoogte)^0,9. Voor T10 staat er geen tabel in: daar geldt het vermogen per meter bij 600 mm maal (hoogte / 600)^0,9, met n = 1,3. Andere merken liggen meestal binnen enkele procenten; ken je merk en model, neem dan de waarde uit de tabel van de fabrikant (kies *Zelf invullen*). De hoogte kan tot 3000 mm, ook voor hoge, smalle radiatoren (bijvoorbeeld 1800 × 300 mm). Daar wijkt de schatting meer af, dus neem dan liever het vermogen van de fabrikant.
- **Een kolomradiator** van staal met 2 tot 6 kolommen, of een oude gietijzeren met 2 tot 4 kolommen: vul de hoogte en de breedte in mm in, net als bij een paneelradiator. Het aantal kolommen zie je aan de diepte: ongeveer 6 cm bij 2 kolommen, 10 cm bij 3, 14 cm bij 4, 17 cm bij 5 en 21 cm bij 6. De app rekent met een vermogen en een waterinhoud per lid (één kolomstuk) bij 600 mm hoogte, en haalt het aantal leden uit de breedte: een stalen lid is ongeveer 46 mm breed, een gietijzeren ongeveer 60 mm. Het vermogen schaalt ook met (hoogte / 600)^0,9. Een stalen 3-kolommer van 600 × 1000 mm geeft zo 1330 W, iets meer dan een T21. Een kolomradiator bevat per watt meer water dan een paneelradiator; dat telt mee in de systeeminhoud. Ook hier: ongeveer ±10 %, bij gietijzer meer, en de tabel van de fabrikant is beter.

Bij elk element staat hoe de app het vermogen omrekent naar jouw aanvoer- en retourtemperatuur: vermogen × (temperatuurverschil nu / temperatuurverschil bij 75/65/20 °C)^n. Bij 35/30 °C geeft een radiator ongeveer een zesde van zijn vermogen bij 75/65 °C.

### Fancoils

Kies bij een fancoil onder **Fancoil uit de lijst** een merk en model, en daarna de **Ventilatorstand**. De lijst bevat wand- en vloermodellen van Innova (Filomuro en AirLeaf), Panasonic (Aquarea Air Smart en de oudere Aquarea Air) en Vaillant (aroVAIR pro en aroVAIR plus, console), Daikin (Altherma HPC), Sabiana (Carisma Fly-ECM) en Jaga (Briza), met de waarden uit het productblad. Geeft de fabrikant het voelbare koelvermogen alleen bij de hoogste stand, dan schaalt de app het bij een lagere stand mee met het totale koelvermogen. Fabrikanten geven het vermogen meestal op volgens Eurovent of EN 1397: verwarmen bij water van 45/40 °C en lucht van 20 °C, koelen bij water van 7/12 °C en lucht van 27 °C. De app rekent het verwarmingsvermogen bij de gekozen stand om naar jouw watertemperaturen, met exponent n = 1,0: het vermogen van een fancoil loopt ongeveer evenredig op met het temperatuurverschil tussen water en lucht. Een Innova Filomuro SW 600 geeft op de hoogste stand 2,01 kW bij 45/40/20 °C, en bij 35/30/20 °C zo'n 1,1 kW.

Reken bij voorkeur met de middelste stand: op de hoogste stand maakt een fancoil meer geluid, en die stand wil je voor snel opwarmen of koelen bewaren. Bij elk model staan ook het koelvermogen (totaal en voelbaar), het waterdebiet, het drukverlies, het geluid en de maten. Geeft de fabrikant de waterinhoud op, dan telt die mee in de systeeminhoud; anders rekent de app met 0,5 liter per kW. Staat jouw fancoil er niet bij, kies dan *Zelf invullen* en neem het vermogen bij 35/30/20 °C uit het productblad. Heb je koelen aangezet, dan vul je daar ook het voelbare koelvermogen bij 7/12 °C in. Bij de ruimte zie je dan of de fancoils genoeg koelen voor de [koellast](rekenmethode.md#koellast).

Het temperatuurverschil is het logaritmische gemiddelde tussen het water en de kamer: (aanvoer − retour) / ln((aanvoer − kamer) / (retour − kamer)). Fabrikanten rekenen in hun selectietabellen vaak met het gewone gemiddelde, (aanvoer + retour) / 2 − kamer. Bij hoge temperaturen maakt dat niets uit, bij een warmtepomp wel een beetje: bij 45/35/20 °C geeft de app ongeveer 2 % minder, en bij 35/25/20 °C, waar de retour dicht bij de kamertemperatuur komt, ongeveer 10 % minder. Het logaritmische gemiddelde past beter bij wat een radiator dan echt afgeeft, dus de app blijft zo aan de veilige kant.

<img src="img/radiator.png" width="360" alt="Het paneel van een radiator met de omrekening">

## Ventilatoren (boosters)

Zet bij een radiator of convector **Voorzien van ventilatoren (boosters)** aan en kies onder **Hoe rekenen**:

- **Vaste meerafgifte in procenten**: het vermogen zonder ventilatoren × (1 + percentage). Standaard 40 %. Handig als de fabrikant van een losse booster een percentage noemt.
- **Eigen ventilatoren**: voor bijvoorbeeld pc-ventilatoren op PWM. Kies het type (Arctic P8/P9/P12/P14 of Noctua NF-A8/NF-A9/NF-A12x25/NF-A14, in 80, 92, 120 en 140 mm, de dunne Upsiren UL-8015B van 80 mm, of zelf invullen) en vul het aantal en het toerental bij de ontwerptemperatuur in. Bij **Vermogen** blijft het vermogen **zonder** ventilatoren staan.
- **Ingebouwd door de fabrikant (Hybrid, DBE)**: vul het vermogen bij 75/65/20 °C met de ventilatoren aan in, en de exponent n van de fabrikant (bij Jaga ongeveer 1,1). De app telt dan niets extra op.

Bij **Eigen ventilatoren** rekent de app zo:

1. **Lucht**: aantal × luchtdebiet per ventilator × (toerental / maximaal toerental) × 70 % doorlaat door lamellen en rooster.
2. **Lamellenblok**: zonder ventilatoren draagt het blok UA = vermogen / 49,8 K over (W/K). Met ventilatoren is dat ongeveer 5,5 keer zoveel bij 195 m³/h per meter convector, en het schaalt met (lucht / 195 per meter)^0,6. Die verhouding komt uit het selectiemodel van Jaga: de Mini Canal Hybrid tegenover de gewone Mini Canal.
3. **Afgifte**: ε × luchtcapaciteit × (gemiddelde watertemperatuur − ruimtetemperatuur), met ε = 1 − exp(−UA / luchtcapaciteit). De lucht kan nooit warmer worden dan het water, dus meer lucht geeft steeds minder extra.

Onder de berekening staat de afgifte bij 20, 40, 60, 80 en 100 % toerental.

**Benodigd toerental.** Onderaan de kaart rekent de app uit welk toerental de ventilatoren nodig hebben om de ruimte bij de ontwerptemperatuur warm te krijgen. Is de ruimte open verbonden met andere ruimtes, dan geldt dat voor de hele verwarmingszone. Wat andere radiatoren in de ruimte of zone al leveren, gaat eraf. Je ziet het minimale toerental en een advies dat iets hoger ligt (15 % meer afgifte dan nodig, hooguit 20 procentpunt boven het minimum), omdat de berekening een schatting is. Een tabelletje toont de afgifte bij een paar toerentallen: sneller draaien levert steeds minder extra op, omdat de lucht dan al bijna zo warm wordt als het water. Met **Zet toerental op …** neem je het advies over. Verander je het aantal of het type ventilatoren, dan rekent het toerental meteen mee. Zo zie je bijvoorbeeld dat 10 ventilatoren op een lager toerental kunnen draaien dan 5. Kunnen de ventilatoren het ook op 100 % niet aan, dan zegt de app hoeveel er ontbreekt.

Een regeling op de watertemperatuur, zoals een HeatMeister, mag dit toerental bijna gelijk houden over de hele stooklijn. De stooklijn verlaagt de aanvoertemperatuur al in dezelfde verhouding als het warmteverlies. Stel het minimale en maximale toerental dus dicht bij elkaar in, rond het advies. Het blijft een schatting. Wil je het precies weten, meet dan aan het water: vermogen = 1,16 × debiet (l/h) × temperatuurverschil aanvoer-retour (K). De ventilatortypen en de ijking staan in [`data/ventilatoren.json`](../data/ventilatoren.json).

## Te weinig afgifte in de tekening

Geeft de afgifte in een ruimte te weinig warmte bij de ingestelde aanvoertemperatuur, dan kleurt de ruimte in de tekening lichtrood en staat onder het warmteverlies in rood hoeveel er tekortkomt, bijvoorbeeld *⚠ 0,14 kW tekort*. Bij ruimtes die open met elkaar verbonden zijn (een zone), kleuren ze allemaal en staat het tekort bij de grootste. Een verwarmde ruimte zonder radiator of vloerverwarming krijgt *geen afgifte*, zodra er ergens in het project afgifte is getekend. De tekening rekent net als de rest van de installatie met de aangevinkte verbeteradviezen en de radiatoren die je vervangt. Zet je de laag *Radiatoren en vloerverwarming* uit, dan verdwijnt de kleur ook.

## Radiatoradvies

Is de afgifte in een ruimte te klein bij de ingestelde aanvoer- en retourtemperatuur, dan staat bij die ruimte onder *Afgifte* een advies:

- hoeveel vermogen er extra nodig is, gerekend bij 75/65/20 °C zoals het in de catalogus staat;
- **bijplaatsen**: de minimale lengte van een extra paneelradiator (T21, T22, T33) bij 400, 500, 600 en 900 mm hoogte;
- **vervangen**: dezelfde tabel voor één radiator die de hele ruimte verwarmt;
- **boosters**: of ventilatoren onder de bestaande radiator het tekort zouden dekken.

Onder **Installatie → Te weinig afgifte: wat kun je doen** staan alle ruimtes met een tekort, met per ruimte concrete voorstellen en wat ze opleveren in watt:

- **dikker op dezelfde plek**: een paneelradiator van dezelfde hoogte en lengte, maar een dikker type (bijvoorbeeld T10 → T21 of T22 → T33). Dat is vaak het eenvoudigst, want de aansluitingen blijven zitten;
- **langer** of **hoger**: hetzelfde type met de lengte of hoogte die nodig is, als daar ruimte voor is;
- **dikker en iets langer**: een T22 die net wat langer is dan de huidige radiator;
- **een grotere convector** of radiator, als minimaal vermogen bij 75/65/20 °C, zoals het in de catalogus staat;
- **boosters** onder de radiatoren die ze nog niet hebben;
- en als niets daarvan genoeg is: een **extra radiator** met een concrete maat, of hoeveel radiatoren er nodig zijn. Is het tekort ook daarvoor te groot, dan is een hogere aanvoertemperatuur of eerst isoleren de oplossing.

De voorstellen voor de radiatoren zelf zijn altijd **zonder boosters**, ook als er nu boosters onder zitten: boosters staan er als apart alternatief bij. Een ruimte waar alleen de boosters het tekort dekken, staat er ook in, met wat er zonder boosters nodig is.

Heb je onder *Resultaten* **verbeteradviezen** aangevinkt, dan rekenen de voorstellen met het warmteverlies na die maatregelen (zie *Ontwerpen voor na het isoleren* hieronder). Wie eerst isoleert, heeft kleinere radiatoren nodig; ruimtes waar isoleren al genoeg is, staan apart vermeld. Een langere radiator stelt de app voor tot 2 m; is meer nodig, dan wordt het een extra radiator.

Bij een voorstel dat alleen niet genoeg is, staat *te weinig*. De lengtes komen uit een vuistregel per paneeltype (±10 %). Kies uiteindelijk uit de tabel van de fabrikant.

## Een radiator of convector vervangen

Weet je al wat er voor een radiator of convector in de plaats komt, geef dat dan op bij het element zelf. Klik het aan en kies onder **Vervangen** de knop **Vervanging opgeven**. Daarna kies je:

- het **type** met hoogte en lengte, bijvoorbeeld een T10 van 500×1600 die een T33 van 500×1600 wordt. Bij *Zelf invullen* geef je het vermogen bij 75/65/20 °C uit de catalogus op, zoals bij een convector;
- of er **ventilatoren (boosters)** onder komen. Die rekenen met dezelfde instellingen als bij *Voorzien van ventilatoren*: een vast percentage, eigen ventilatoren of ingebouwd door de fabrikant.

Eronder zie je wat het element nu geeft en wat het na de vervanging geeft, en of de ruimte (of de zone) dan genoeg warmte krijgt.

Net als bij aangevinkte verbeteradviezen rekent de installatie daarna met de vervanging: de afgifte per ruimte, de stooklijn, de leidingen, de voorinstelling van de kranen en de systeeminhoud. Onder **Installatie → Afgifte** staat dan een extra kolom **Nu** met de afgifte van wat er nu hangt (in rood als dat te weinig is), en in de kolom *Afgifte* staat *na vervanging*. De voorstellen bij te weinig afgifte gaan uit van de nieuwe radiator. Bij de ruimte staat *wordt vervangen* achter het element, en in het rapport staat in de tabel *Afgifte* wat het wordt.

Met **Vervanging weghalen** rekent het element weer zoals het nu is.

## Afgifte die erbij komt of vervalt

Wil je een radiator vervangen door iets anders, bijvoorbeeld vloerverwarming, teken dat dan gewoon in en geef bij elk element onder **Situatie** aan wat er gebeurt:

- **Bestaat al**: het element hangt er nu en blijft (de standaard);
- **Komt erbij**: nieuw, zoals de vloerverwarming die je wilt leggen. Het telt mee voor de afgifte, de stooklijn en het leidingnet, maar niet voor de situatie van nu;
- **Vervalt**: het element gaat eruit, zoals de radiator die de vloerverwarming vervangt. Het telt alleen nog mee voor de situatie van nu.

Net als bij een vervanging zie je onder **Installatie → Afgifte** de kolom **Nu** naast de afgifte na de aanpassing, en vergelijkt *Geschikt voor een warmtepomp?* het huis van nu met het huis na de aanpassing. In de tekening staat een element dat vervalt half doorzichtig, met *→ vervalt* achter het vermogen; een nieuw element heeft *nieuw* in het label.

In de tekening staat bij een element met een vervanging eerst het vermogen van nu (lichter), een pijl en dan het vermogen na vervanging, bijvoorbeeld *0,23 → 0,78 kW*. Een ⟳ betekent: met ventilatoren.

## Vloerverwarming

Kies **Vloerverw.** (`H`) en klik de hoekpunten. Zo teken je ook een L-vorm. Sluit af door op het eerste punt te klikken, te dubbelklikken of op Enter te drukken. Slepen geeft nog steeds een rechthoek. Moet de hele ruimte vloerverwarming krijgen, klik dan bij de ruimte onder *Afgifte* op **Vloerverwarming in de hele ruimte**. De app tekent die dan op 10 cm van de wanden.

De vorm pas je aan door de vloerverwarming te selecteren:

- sleep een hoekpunt om het te verplaatsen;
- klik op een **+** halverwege een zijde om een hoekpunt toe te voegen;
- dubbelklik op een hoekpunt om het weg te halen.

## Ontwerpen voor na het isoleren

Ga je eerst isoleren en daarna de radiatoren aanpassen, vink dan onder **Resultaten → Verbeteradviezen** de maatregelen aan die je gaat uitvoeren. De hele installatie rekent dan met het warmteverlies ná die maatregelen:

- de afgifte per ruimte en de controle op een tekort;
- de minimaal nodige aanvoertemperatuur en de stooklijn;
- de leidingdebieten, het indexcircuit en de voorinstelling van de kranen;
- de voorstellen bij te weinig afgifte;
- de keuze van de warmtepomp en het jaarverbruik.

Onder *Installatie*, bij de stooklijn en bij elke ruimte staat dan duidelijk dat het om de situatie na het isoleren gaat, met bij een ruimte ook het verlies van nu. Dat klopt pas als de maatregelen zijn uitgevoerd: tot die tijd is er meer afgifte of een hogere aanvoertemperatuur nodig. Vink de adviezen uit om met het huis van nu te rekenen. Het warmteverlies onder *Resultaten* blijft altijd dat van nu.

---

[← Overzicht](../README.md) · Vorige: [Ventilatie en infiltratie](ventilatie.md) · Volgende: [Stooklijn, leidingen en warmtepomp](installatie.md)
