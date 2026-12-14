[← Overzicht](../README.md) · Vorige: [Daken, vides en verdiepingen](daken-en-verdiepingen.md) · Volgende: [Ventilatie en infiltratie](ventilatie.md)

# Constructies en isolatiewaarde

De isolatiewaarde leg je vast in een **constructie**, die je daarna aan wanden koppelt. Een constructie gebruik je op zoveel wanden als je wilt. Pas je hem aan, dan verandert de berekening overal mee.

## 1. Constructie maken

Ga naar het tabblad **Constructies** en kies bij *Wand* **+ Wand**. Geef hem een herkenbare naam, bijvoorbeeld "Spouwmuur 1975 na-geïsoleerd", en kies een kleur. Die kleur zie je terug in de tekening.

Bij **Invoer** kies je hoe je de isolatiewaarde opgeeft.

**U-waarde invullen.** Ken je de U-waarde of Rc al, uit een bouwtekening, energielabel, productblad of [ubakus.de](https://www.ubakus.de/u-wert-rechner/), vul hem dan direct in. U en Rc rekenen automatisch in elkaar om. Voor ramen en deuren is dit de gebruikelijke manier. Neem de Uw van het hele raam (glas met kozijn) van de leverancier. Het voorbeeldproject rekent voor HR++ glas in een houten kozijn met U = 1,8.

**Richtwaarde voor ramen en deuren.** Weet je de U-waarde niet, kies dan bij **Richtwaarde** een soort raam of deur, bijvoorbeeld *Houten paneeldeur, ongeïsoleerd* of *HR++ glas in nieuw kozijn*. De app vult de U-waarde in en geeft een nieuwe constructie de naam van die keuze. Het zijn richtwaarden voor het hele raam of de hele deur, met kozijn. Heb je de Uw of Ud van de leverancier, vul die dan in.

Een paar dingen over deuren:

- Of een deur **geïsoleerd** is, hangt af van wat er binnenin zit, niet van het materiaal aan de buitenkant. Een geïsoleerde deur heeft een isolerende kern, bijvoorbeeld hardschuim; die kan van hout, kunststof of staal zijn. Een kunststof deur zonder isolerende kern is niet beter dan een houten.
- Een **ongeïsoleerde houten deur** zit ongeveer tussen U 2,4 (massief, dik deurblad) en 3,4 (dunne panelen). Glas in de deur maakt het met enkel glas slechter en met HR++ glas beter.
- Hoe goed een deur **afsluit** (kaderprofielen, kieren, tochtstrips) zit niet in de U-waarde. Dat is luchtdichtheid: tocht door kieren rekent de app mee met de infiltratie onder **Ventilatie** (zie [Ventilatie](ventilatie.md#infiltratie)). Een deur die mooi afsluit maar geen isolerende kern heeft, is dus wel tochtdicht, maar niet geïsoleerd.

**Opbouw in lagen.** Weet je waar de muur uit bestaat, bouw hem dan op uit lagen, **van binnen naar buiten**. Voeg per laag een materiaal en de dikte in mm toe. De app rekent per laag R = d / λ uit en telt alles op tot de Rc en de U-waarde. Een spouwmuur ziet er bijvoorbeeld zo uit:

| Laag | Materiaal | Dikte |
|---|---|---|
| 1 | Kalkzandsteen | 100 mm |
| 2 | Isolatie (bijv. PIR-isolatieplaat of glaswol) | 60 mm |
| 3 | Luchtspouw, zwak geventileerd | 40 mm |
| 4 | Baksteen | 100 mm |

Een paar dingen om op te letten:

- **Luchtspouw**: kies of de spouw niet, zwak of sterk geventileerd is. Een gewone spouwmuur met open stootvoegen is meestal *zwak geventileerd*. Bij een sterk geventileerde spouw, zoals achter een geventileerde gevelbekleding, tellen de spouw en alles daarbuiten niet mee. Zo schrijft NEN-EN-ISO 6946 het voor.
- **Stijlen of regels**: zit de isolatie tussen houten stijlen, kies dan bij die laag **+ stijlen, regels of metal studs** en vul het aandeel hout in, bijvoorbeeld 10 %. De app rekent dan met het gemiddelde van de boven- en ondergrens.
- **Metal stud (gipswanden)**: bouw de wand op als gipskartonplaat, isolatie en gipskartonplaat. Voeg aan de isolatielaag stijlen toe met het materiaal *Staal (metal stud-profiel)* en een aandeel van ongeveer 0,1 %. Dat hoort bij een profiel van 0,6 mm dik op 600 mm hart-op-hart. Het staal geleidt zo goed dat de Rc daardoor ongeveer een kwart lager uitvalt. Neem de uitkomst als schatting: NEN-EN-ISO 6946 is niet bedoeld voor metaal dat door de isolatie heen loopt.
- **Lagen uitzetten**: met het vinkje voor een laag zet je die laag aan of uit. Een laag die uit staat, telt niet mee, alsof hij er niet is. Handig om snel iets te proberen; wil je de besparing van een maatregel zien, gebruik dan een eigen maatregel (hieronder).
- **Materialen**: onderaan het tabblad staat de materialenlijst met indicatieve λ-waarden; klik op **Materialen bekijken en aanpassen** om hem te openen. Pas ze aan of voeg materialen toe. Neem voor isolatie liefst de λD van het productblad.
- **Binnenwanden**: vink *Aan beide kanten binnen* aan. Dan geldt aan beide kanten de binnen-overgangsweerstand.

De doorsnede bovenaan de kaart toont het temperatuurverloop door de wand bij de ontwerptemperatuur. Lagen die niet meetellen worden lichter weergegeven.

**Kopie maken.** Lijkt een constructie veel op een die je al hebt, bijvoorbeeld dezelfde spouwmuur maar met dikkere isolatie, klik dan op ⧉ rechts naast de naam (of op **Kopie maken** in de opengeklapte kaart). De kopie komt direct onder het origineel, met alle lagen en dezelfde instellingen, en klapt meteen open. Geef hem een nieuwe naam en pas aan wat anders is. Het origineel blijft gekoppeld aan de wanden waar het al op zat.

<img src="img/constructie.png" width="360" alt="Een constructie met opbouw in lagen en temperatuurverloop">

### g-waarde van glas

Heb je onder **Project → Ligging en koelen** *Ik wil ook koelen* aangevinkt, dan heeft een constructie van de soort *Raam / deur* ook een veld **g-waarde glas**. De g-waarde zegt welk deel van de zon door het glas binnenkomt: enkel glas ongeveer 0,85, dubbel glas 0,75, HR++ 0,6, triple glas 0,5 en zonwerend glas 0,3 tot 0,4. Laat je het leeg, dan schat de app de g-waarde uit de U-waarde; een constructie met *deur* in de naam (zonder *glas*) krijgt 0. Bij elk raam kies je daarnaast de **Zonwering**: geen, binnen (lamellen, rolgordijn) of buiten (screen, rolluik, uitvalscherm). De app rekent met 75 % glas en 25 % kozijn. Zie [Koellast](rekenmethode.md#koellast).

### Eigen maatregel

Wil je weten wat een isolatiemaatregel oplevert, geef die dan op bij de constructie zelf. De app rekent dan met twee U-waarden: **nu** en **na de maatregel**.

- **Bij een opbouw in lagen** kies je onder elke laag of het een *bestaande laag* is, een laag die *vervalt bij maatregel*, of een laag die *nieuw bij maatregel* is. Bij een spouwmuur zet je de luchtspouw op *vervalt bij maatregel* en voeg je een laag spouwvulling toe op *nieuw bij maatregel*. Bij een dak of vloer voeg je de extra isolatie toe als *nieuw bij maatregel*; de bestaande isolatie blijft gewoon staan. Een nieuwe laag heeft een blauwe stippellijn. In de doorsnede staat het temperatuurverloop van nu als doorgetrokken lijn, die vlak door de nieuwe laag loopt; een gestippelde lijn laat zien hoe de temperatuur na de maatregel door alle lagen verloopt, ook door de nieuwe isolatie.
- **Bij een U-waarde** (zoals bij ramen en deuren) vul je de *U na maatregel* in, bijvoorbeeld 1,1 voor HR++ glas in een nieuw kozijn of 0,7 voor triple glas. Laat je het veld leeg, dan is er geen eigen maatregel.

Onder de berekening staat dan ook de Rc en U na de maatregel, en in de kop van de kaart de U-waarde na de pijl. Het warmteverlies van nu verandert niet. Bij de verbeteradviezen onder **Resultaten** komt de maatregel met de besparing in watt, en hij staat meteen aangevinkt. Daaronder zie je wat de aangevinkte maatregelen per jaar schelen in gas of stroom en in euro's (zie [Rekenmethode](rekenmethode.md#verbeteradviezen)). Vink een maatregel uit om hem niet mee te nemen in de warmtepompkeuze en het jaarverbruik.

## 2. Constructie koppelen aan een wand

Klik in de tekening een wand of wanddeel aan en kies onder **Constructie** de juiste opbouw. Nieuwe ruimtes krijgen standaard de eerste wandconstructie uit de lijst. Loop dus na of elke wand de goede heeft. Ontbreekt er ergens een constructie, dan zie je bij de ruimte *⚠ constructie ontbreekt*.

Onder **Verlies van dit deel** zie je direct wat dit wanddeel aan warmte verliest: oppervlak × (U + ΔU) × temperatuurverschil. Vloer, plafond en dak stel je op dezelfde manier in bij de ruimte zelf, onder *Vloer* en *Dak en plafond*.

---

[← Overzicht](../README.md) · Vorige: [Daken, vides en verdiepingen](daken-en-verdiepingen.md) · Volgende: [Ventilatie en infiltratie](ventilatie.md)
