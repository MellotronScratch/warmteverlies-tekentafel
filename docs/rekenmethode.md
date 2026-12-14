[← Overzicht](../README.md) · Vorige: [Stooklijn, leidingen en warmtepomp](installatie.md)

# Rekenmethode, woonoppervlak en gegevens

## Rekenmethode

Vereenvoudigde methode op basis van NEN-EN 12831 / ISSO 51:

- transmissie: A × (U + ΔU) × Δθ
- ventilatie: 0,335 × q × (θi − θtoevoer)
- infiltratie: 0,335 × qi × (θi − θe). Bij afzuiging zonder mechanische toevoer (systeem A en C), of een onbalans bij D, telt alleen het deel van qi dat bovenop de afzuiging komt: √(q_onbalans² + qi²) − q_onbalans (superpositie volgens ASHRAE Fundamentals)

Grond rekent met een vaste vervangende temperatuur. Opwarmtoeslag en de exacte correctiefactoren uit ISSO 51 zitten er niet in. **Controleer de uitkomst voordat je erop dimensioneert.**

## Woonoppervlak

Onder **Resultaten** staat het woonoppervlak van het huis, totaal en per verdieping. Dat is ongeveer de gebruiksoppervlakte uit NEN 2580, die je ook in een verkoopadvertentie of een energielabel ziet:

- Alleen ruimtes waar je woont tellen mee. Een meterkast, technische ruimte, CV-ruimte, koof, kruipruimte of onverwarmde ruimte telt niet mee. De app herkent die aan de naam. Klopt dat niet, zet dan bij de ruimte **Telt mee voor woonoppervlak** aan of uit.
- Onder een schuin dak telt alleen het deel waar het minstens 1,5 m hoog is. Bij de ruimte zie je hoeveel dat is, bijvoorbeeld *11,7 van 21,5 m²*.
- Een vide of trappenhuis telt één keer mee, op de verdieping waar hij begint.

Er wordt gemeten binnen de getekende wanden. Teken je op buitenmaat, dan komt het woonoppervlak dus wat hoger uit. Dakkapellen tellen niet extra mee.

## Verbeteradviezen

Onder **Resultaten** staan verbeteradviezen: constructies aan de buitenkant, aan de grond of aan een onverwarmde ruimte met een slechtere U-waarde dan de drempel. Per soort (ramen, wanden, vloeren, daken) stel je de drempel en de nieuwe U-waarde zelf in. Vink je een maatregel aan, dan rekent de warmtepompkeuze met het lagere warmteverlies.

- Bij een wand kijkt de app naar de laagopbouw. Zit er een luchtspouw in, dan luidt het advies *Spouw vullen*. Is de muur massief, of is de spouw al gevuld of alleen een geventileerde ruimte achter gevelbekleding, dan luidt het *Gevel isoleren aan de buiten- of binnenkant*. Heeft de wand alleen een U-waarde zonder opbouw, dan staat er *Gevel of spouw na-isoleren*.
- **Eigen maatregel**: geef je bij een constructie zelf een maatregel op (zie [Constructies](constructies.md#eigen-maatregel)), dan rekent het advies met de U-waarde na jouw maatregel in plaats van met de vaste nieuwe U-waarde. Het advies verschijnt dan ook als de constructie al beter is dan de drempel, en er staat *eigen maatregel* bij.
- **Besparing per jaar**: onder de aangevinkte maatregelen staat wat ze per jaar schelen in warmtevraag, in m³ gas en euro's met een cv-ketel en, als je een warmtepomp hebt gekozen, in kWh stroom en euro's met de warmtepomp. Dat is het verschil tussen het jaarverbruik zonder en met de maatregelen, met dezelfde prijzen, hetzelfde weerstation en dezelfde stookgrens als onder *Verbruik*. Warm tapwater telt niet mee, want dat verandert niet door isoleren.
- Constructies met minder dan 0,5 m² aan de buitenkant krijgen geen advies. Zulke stukjes ontstaan vaak doordat een ruimte in de tekening een centimeter buiten de gevel of buiten de verdieping eronder uitsteekt; isoleren is daar geen zinnige maatregel.

## Koellast

Vink je onder **Project → Ligging en koelen** *Ik wil ook koelen* aan, dan rekent de app per ruimte uit hoeveel koelvermogen er nodig is. Je ziet de koellast bij elke ruimte en in een tabel onder **Resultaten**. De app rekent elk uur van 8 tot 21 uur (zomertijd) door op een heldere, warme zomerdag (21 juli, midden van Nederland). Per ruimte telt het warmste uur. Voor het hele huis telt het uur waarop alle ruimtes samen het meest vragen; dat is meestal minder dan de som, omdat oost- en westgevels op verschillende uren de meeste zon krijgen.

De koellast bestaat uit vier delen:

- **Zon door ramen en dakramen**: de zonnestraling op het raam × 75 % glas × de g-waarde × de zonwering (binnen 0,65, buiten 0,25). De straling volgt uit de stand van de zon en de richting van het raam; daarvoor gebruikt de app de [noordpijl](tekenen.md#noordpijl). Een westraam krijgt op het warmste moment ongeveer 700 W per m², een zuidraam rond 13 uur ongeveer 600 W per m², een raam op het noorden weinig.
- **Wanden en dak naar buiten**: U × A × (buiten − binnen), met buiten standaard 30 °C om 15 uur en 20 °C om 3 uur, binnen 25 °C. Een dak dat in de zon ligt, wordt veel warmer dan de lucht: daar rekent de app met de zon-luchttemperatuur (buitenlucht plus de opgenomen zon, ongeveer 20 °C extra op het heetst van de dag).
- **Lucht**: de buitenlucht die door ventilatie en kieren binnenkomt. In de zomer staat de warmteterugwinning op bypass, dus de toevoer komt binnen op buitentemperatuur.
- **Interne warmte**: mensen, apparaten en verlichting, standaard 6 W per m² vloer. Een zittend mens geeft ongeveer 70 W af; in een kamer waar vaak veel mensen zitten of een computer draait, mag je dit hoger zetten. Je hoeft geen mensen of apparaten per ruimte in te vullen.

Vergelijk de koellast met het **voelbare** koelvermogen van de afgifte. De rest van het totale koelvermogen gaat op aan het drogen van de lucht (de latente last); die telt de app niet mee. Bij een fancoil uit de lijst neemt de app het voelbare koelvermogen bij de gekozen ventilatorstand; bij een fancoil die je zelf invult, vul je het voelbare koelvermogen bij 7/12 °C in. De app rekent niet met de warmte die muren en vloeren opslaan en pas later afgeven. De werkelijke piek is daardoor meestal wat lager: de app rekent aan de veilige kant.

## Gegevens waar de app mee rekent

Naast wat je zelf invult, rekent de app met een aantal vaste tabellen:

- **Warmtepompen**: minimaal en maximaal vermogen bij een paar buitentemperaturen, en waar bekend de minimale systeeminhoud, de restopvoerhoogte, het minimale debiet en de COP. Het gaat om R290-warmtepompen van onder meer Itho Daalderop, Vaillant, WeHeat, NIBE, Viessmann, Bosch, Stiebel Eltron, Mitsubishi Electric, Panasonic, Remeha en Daikin, met waarden uit de installatiehandleidingen, datasheets en brochures. Publiceert een fabrikant het minimale vermogen niet, dan komt het uit het Heat Pump Keymark-rapport: het vermogen dat de warmtepomp bij +12 °C levert, terwijl het huis dan veel minder vraagt, is het laagste waar hij naartoe kan. Bij elke warmtepomp staat de bron, en welke waarden geschat zijn.
- **Materialen** voor de laagopbouw van constructies: λ-waarde, vaste R of luchtspouw.
- **Leidingen**: koper, alupex en staal, met per maat de binnendiameter.
- **Radiatoren**: paneeltypes T10 tot en met T33, met vermogen en waterinhoud per meter, en kolomradiatoren (staal en gietijzer) met vermogen, waterinhoud en breedte per lid.
- **Vloerverwarming**: vloerafwerkingen en de afgifte per hart-op-hartafstand.
- **Thermostaatkranen**: de kv-waarde per voorinstelling, of het instelbereik van een debietbegrenzer, uit de datasheets van de fabrikanten.
- **Appendages** in de hoofdleiding, zoals een vuilfilter of driewegklep, met een typische kv-waarde.
- **Ventilatoren** voor boosters: luchtdebiet en toerental.
- **Klimaat**: hoeveel uur per jaar het elke buitentemperatuur is, uit de uurmetingen van 32 KNMI-weerstations van 2011 tot en met 2025, en per postcode het dichtstbijzijnde station (gemeten vanaf het midden van het postcodegebied, CBS).
- **Netbeheerkosten** voor gas per netbeheerder, voor 2026.
- **Energieprijzen**: de gemiddelde stroom- en gasprijs voor consumenten van het CBS (leveringstarief plus energiebelasting, inclusief btw), elke maand bijgewerkt.

De warmtepomplijst kun je in de app downloaden, aanvullen en als eigen lijst weer importeren (**Warmtepomp → Warmtepomp kiezen**). Die eigen lijst staat dan alleen in je browser. Mist er een warmtepomp, radiator, kraan of ventilator, of klopt een waarde niet? [Meld het](../README.md#fouten-suggesties-en-bijdragen) met de gegevens en de bron van de fabrikant.


---

[← Overzicht](../README.md) · Vorige: [Stooklijn, leidingen en warmtepomp](installatie.md)
