[← Overzicht](../README.md) · Vorige: [Stooklijn, leidingen en warmtepomp](installatie.md) · Volgende: [Rekenmethode, woonoppervlak en gegevens](rekenmethode.md)

# Koelen

Veel warmtepompen kunnen ook koelen. Het tabblad **Koelen** laat zien hoeveel koude het huis op een warme dag vraagt, of de gekozen warmtepomp daarbij past zonder steeds aan en uit te gaan, en hoeveel water het systeem daarvoor nodig heeft.

## Koelen aanzetten

Vink **Ik wil ook koelen** aan, bovenaan het tabblad **Verwarmen** of onder **Project → Ligging en koelen**. Dan verschijnt het tabblad **Koelen**, en krijgen ramen een veld voor de [g-waarde](constructies.md) en een keuze voor zonwering. Standaard staat koelen uit: de eisen bij koelen zijn vaak strenger, en wie niet koelt heeft bijvoorbeeld dat grotere schakelvat niet nodig.

Bovenaan het tabblad staan korte links naar de onderdelen: **Zomerdag**, **Koellast**, **Warmtepomp** en **Inhoud**. De afgifte (fancoils, vloerverwarming) en het leidingnet teken je net als bij verwarmen.

## Zomerdag

Onder **Zomerdag** vul je in hoe warm het buiten is om 15 uur op een warme dag (standaard 30 °C), hoe warm het binnen mag worden (standaard 25 °C) en hoeveel warmte mensen, apparaten en verlichting afgeven (standaard 6 W per m² vloer). Waar het noorden ligt, stel je in met de [noordpijl](tekenen.md#noordpijl).

## Koellast

Onder **Koellast** staat de koellast van het hele huis en per ruimte, met het uur waarop die het grootst is, de zon door de ramen en het voelbare koelvermogen van de fancoils. Hoe de app de koellast uitrekent, staat bij de [rekenmethode](rekenmethode.md#koellast). Onder **Resultaten** staat de koellast van het hele huis in één regel.

## Warmtepomp bij koelen

Je kiest de warmtepomp onder **Verwarmen**. Onder **Koelen → Warmtepomp bij koelen** staat wat die bij de buitentemperatuur van de zomerdag kan: het kleinste en het grootste koelvermogen bij 18 °C aanvoer. Daar staan twee controles:

- **Koelt hij genoeg?** Is het grootste koelvermogen kleiner dan de koellast van het hele huis, dan staat er ⚠.
- **Gaat hij steeds aan en uit?** Een warmtepomp pendelt als het huis minder koude vraagt dan zijn kleinste koelvermogen. Is dat zelfs op de warmste dag zo, dan staat er ⚠: een kleinere warmtepomp past beter bij het koelen, of de systeeminhoud moet de cycli lang genoeg maken. Op een gewone zomerdag is de koelvraag veel kleiner dan op de warmste dag, dus ook een warmtepomp zonder ⚠ gaat op koelere dagen aan en uit. Hoe vaak, hangt af van de systeeminhoud.

Geeft de fabrikant geen kleinste koelvermogen op, dan kan de app deze controle en de systeeminhoud bij koelen niet beoordelen. Dat staat er dan bij.

Een ⚠ hier staat ook onder **Resultaten → Om na te kijken**.

## Systeeminhoud bij koelen

Onder **Koelen → Systeeminhoud bij koelen** staan twee regels: **koelen, droog** en **koelen, condenserend**. Bij koelen hoeft de warmtepomp niet te ontdooien, maar het water mag maar een paar graden schommelen. De app rekent daarom met één kortste looptijd van de compressor op het kleinste koelvermogen. Die koude moet het water kunnen opnemen binnen de toegestane schommeling:

> minimale inhoud (liter) = kleinste koelvermogen (W) × kortste looptijd (uur) ÷ (1,16 Wh per liter per K × schommeling (K))

Water neemt 1,16 Wh op per liter en per graad. Standaard rekent de app met 6 minuten looptijd en 3 K schommeling; beide pas je aan. Een warmtepomp met 2,8 kW als kleinste koelvermogen heeft dan 2800 × 0,1 ÷ (1,16 × 3) = 80 liter nodig. Bij verwarmen mag het water meer schommelen (ongeveer 5 K), daarom is de eis bij koelen vaak groter. Staat in de warmtepomplijst bij `koelen` een eigen `minInhoud`, dan geldt die.

**Wat de kortste looptijd betekent.** De looptijd is een ondergrens, geen streefwaarde. Is de koelvraag groter dan het kleinste koelvermogen, dan draait de warmtepomp gewoon door. Pas als het huis minder koude vraagt, moet hij aan en uit:

- De compressor draait tot het water de toegestane schommeling kouder is geworden. Zonder koelvraag duurt dat precies de kortste looptijd, met koelvraag langer.
- Daarna staat hij stil tot het huis het water weer evenveel heeft opgewarmd.

Aan en uit samen duren het kortst als de koelvraag de helft van het kleinste koelvermogen is: dan vier keer de kortste looptijd. Met 6 minuten is dat 24 minuten, dus hooguit 2,5 starts per uur, en alleen bij die ene koelvraag. Fabrikanten geven vaak een kortste looptijd of een grootste aantal starts per uur op (bijvoorbeeld 6 per uur); houd die aan. Wil je rustiger bedrijf, kies dan een langere looptijd. De inhoud groeit evenredig mee:

| Kortste looptijd | Hooguit starts per uur | Inhoud bij 2,8 kW kleinste koelvermogen en 3 K |
| --- | --- | --- |
| 6 minuten | 2,5 | 80 liter |
| 10 minuten | 1,5 | 134 liter |
| 15 minuten | 1 | 201 liter |

Onder elke regel staat ook wat de inhoud die er nu is oplevert: de kortste looptijd en het grootste aantal starts per uur. Vink je **Looptijd laten volgen uit de systeeminhoud** aan, dan rekent de app alleen andersom: je geeft geen looptijd op, en de regels tonen de looptijd die bij de getekende inhoud hoort:

> kortste looptijd (uur) = inhoud (liter) × 1,16 Wh per liter per K × schommeling (K) ÷ kleinste koelvermogen (W)

- **Droog koelen** gebeurt met water van ongeveer 18 °C door vloer- of wandverwarming, boven het dauwpunt, zodat er geen condens ontstaat. Alle water telt mee, net als bij verwarmen.
- **Condenserend koelen** gebeurt met water van ongeveer 7 °C door fancoils, die het condenswater afvoeren. Vloerverwarming en radiatoren moeten dan dicht, anders slaat er vocht op neer. Alleen de leidingen, de fancoils, de warmtepomp en het schakelvat tellen mee.

De eis in liters is voor beide gelijk. Het verschil zit in wat er meetelt: bij condenserend koelen valt het water in de vloer weg, en fancoils bevatten weinig water. Daardoor is een schakelvat daar vaak nodig. Het koelvermogen in de lijst geldt bij 18 °C aanvoer; bij 7 °C is het kleiner, dus voor condenserend koelen is de eis iets lager dan de app aangeeft. Een schakelvat voor koelen moet tegen condens geïsoleerd zijn.

Is de inhoud te weinig, dan staat er ⚠ en ook een regel onder **Resultaten → Om na te kijken**: bij droog koelen alleen als er vloerverwarming is, bij condenserend koelen alleen als er fancoils zijn.

---

[← Overzicht](../README.md) · Vorige: [Stooklijn, leidingen en warmtepomp](installatie.md) · Volgende: [Rekenmethode, woonoppervlak en gegevens](rekenmethode.md)
