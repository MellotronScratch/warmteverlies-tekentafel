[← Overzicht](../README.md) · Volgende: [Ruimtes en wanden tekenen](tekenen.md)

# Aan de slag

Open de app op [warmtepomptekentafel.nl](https://warmtepomptekentafel.nl/). Installeren of een account aanmaken hoeft niet. Bij de eerste keer staat er een voorbeeldproject klaar, zodat je meteen ziet hoe alles werkt.

De kolom rechts met de eigenschappen maak je breder of smaller door de rand aan de linkerkant te verslepen. Dubbelklik op die rand zet hem terug op de standaardbreedte. Je browser onthoudt de breedte.

Bovenaan staat het totale **warmteverlies** van het huis. Heb je onder *Resultaten* verbeteradviezen aangevinkt, dan staat ernaast in het groen het warmteverlies **na isoleren**, met hoeveel procent het scheelt. Op een smal scherm staat alleen het verlies van nu.

Met de knop rechtsboven, naast *Ongedaan*, wissel je de weergave tussen **automatisch** (volgt de instelling van je computer of telefoon), **licht** en **donker**. Je browser onthoudt de keuze, ook voor de handleiding.

Met de **taalknop** helemaal rechtsboven (NL, EN, DE) kies je de taal van de app: Nederlands, Engels of Duits. Standaard volgt de app de taal van je browser; je browser onthoudt je keuze. De handleiding, de gegevens zoals materialen en warmtepompen, en de namen in je project blijven zoals ze zijn.

Met **Over** onderaan de gereedschapsbalk links open je een venster met links naar deze handleiding en naar de pagina waar je een fout meldt of een idee deelt.

Het paneel heeft zeven tabbladen, en een achtste als je koelen aanzet. Is het paneel smal, dan staan ze op twee regels.
- **Selectie**: wat je in de tekening hebt aangeklikt. Is er niets aangeklikt, dan staat hier een tabel met de ruimtes op de verdieping waar je bent.
- **Constructies**: wanden, ramen, vloeren en daken met hun U-waarde.
- **Ventilatie**: ventilatie en infiltratie.
- **Verwarmen**: alles voor het verwarmingssysteem, in de volgorde waarin je het ontwerpt: of het huis geschikt is voor een warmtepomp, de afgifte en voorstellen bij te weinig afgifte, de stooklijn, de warmtepompkeuze met grafiek, het leidingnet met thermostaatkranen en appendages, de systeeminhoud en warm tapwater. Bovenaan staan korte links naar elk onderdeel en vink je **Ik wil ook koelen** aan.
- **Koelen** (alleen als je koelen aanzet): de zomerdag, de koellast per ruimte, of de warmtepomp genoeg koelt zonder steeds aan en uit te gaan, en de systeeminhoud bij koelen. Zie [Koelen](koelen.md).
- **Verbruik**: het jaarverbruik aan warmte, stroom en gas, en wat dat kost met de warmtepomp tegenover een cv-ketel, met de stroom- en gasprijs en de vaste kosten van de gasaansluiting.
- **Resultaten**: de aandachtspunten (staat er een ⚠ op de tab, dan is er iets om na te kijken), het warmteverlies per ruimte in één tabel per verdieping (met een balkje voor het aandeel van schil, ramen en deuren, en lucht), het woonoppervlak en de verbeteradviezen. Bovenaan staat **Om na te kijken** als de app iets ziet dat vaak per ongeluk gebeurt (zie hieronder), en de ⚠'s van **Verwarmen** en **Koelen** (bijvoorbeeld te weinig systeeminhoud) op een rij.
- **Project**: verdiepingen, rekenwaarden en je projecten, met importeren en exporteren (JSON, CSV en heatlossjs).

Lange uitleg staat in het paneel ingeklapt: de eerste zin is zichtbaar, de rest opent met **Meer uitleg**. In het rapport en in deze handleiding staat alles voluit.

Bovenin de tekening staat een korte uitleg bij het gereedschap dat je gebruikt. Zit die in de weg, klik dan op het **×** ernaast. Er blijft dan alleen een klein **?** staan, waarmee je de uitleg terughaalt. Je browser onthoudt de keuze.

Met **Lagen** boven de tekening zet je leidingen en warmtepomp, radiatoren en vloerverwarming, luchtstromen, trappen en de onderlegger aan of uit. Zo werk je rustiger aan de ruimtes en wanden. Kies je een gereedschap voor iets wat uit staat, zoals *Leiding*, dan komt die laag vanzelf terug.

<img src="img/lagen.png" width="600" alt="Het menu Lagen boven de tekening">

Met **Ondergrond** kies je welke verdieping lichtgrijs onder de tekening staat, met de omtrek van de ruimtes en de leidingen. Standaard is dat de verdieping eronder, maar je kunt ook een andere kiezen, bijvoorbeeld de zolder terwijl je de 1e verdieping tekent. Je kunt ook de kruipruimte kiezen. De keuze geldt per verdieping en je browser onthoudt hem. Toets `O` zet de ondergrond aan of uit. Op de lijnen van de ondergrond kun je snappen.

<img src="img/ondergrond.png" width="600" alt="Het menu Ondergrond met de verdiepingen">

Staat iets op de verkeerde verdieping, zoals een leiding, een ruimte of de warmtepomp, kies dan in het paneel bij **Verdieping** de juiste. Radiatoren en vloerverwarming gaan met hun ruimte mee. De warmtepomp kun je ook aanklikken en verslepen.

**Om na te kijken.** De app loopt het project na op dingen die vaak per ongeluk gebeuren of opvallen. Klik op de naam om er meteen heen te gaan. Klopt het toch, dan kun je de melding negeren; hij staat ook in het rapport. De app kijkt onder meer naar:

- een constructie waarvan de naam niet bij de waarde past, zoals *HR++* met een U-waarde van 3, of *Rc 3,7* in de naam terwijl de opbouw iets anders geeft;
- de volgorde van de lagen: een dampremmende folie hoort aan de warme binnenkant van de isolatie, een dampopen folie aan de buitenkant;
- dezelfde nieuwe laag twee keer, of spouwvulling die niet even dik is als de spouw die vervalt;
- een sterk geventileerde spouw in een vloer boven een getekende kruipruimte (die telt dan dubbel);
- een verwarmde meterkast, berging of kast, een onverwarmde ruimte die nog op kamertemperatuur staat, en een badkamer onder 22 °C;
- een raam met een deurconstructie of andersom;
- een buurwoning boven 17 °C, en een ventilatiesysteem zonder afzuiging of inblaas;
- een uitkomst die opvalt: infiltratie meer dan 40% van het totaal, één ruimte met meer dan een derde van het verlies, of een verlies per m² dat ongewoon hoog of laag is.

Met **Rapport (PDF)** bovenaan *Resultaten* maak je een rapport van het hele project. Het bevat de uitgangspunten, de plattegronden per verdieping (een trappenhuis met de treden en een pijl naar boven, ook op de verdiepingen erboven, en een vide gearceerd), het warmteverlies per ruimte met de verbeteradviezen, de afgifte met de voorstellen bij te weinig afgifte en de stooklijn, het leidingnet met schema en inregeladvies, de warmtepomp (met het oordeel of het huis geschikt is) en het jaarverbruik. De plattegronden staan naast elkaar als ze passen. Bij het afdrukken begint elk onderdeel op een nieuwe pagina, en onderaan staat het paginanummer; in het venster zie je dat aan een stippellijn. De details staan in bijlagen achterin: de berekening per ruimte, de constructies met hun laagopbouw, en de andere warmtepompen die ook passen, zodat je daar later nog uit kunt kiezen. Rechtsboven in het rapport staat een **QR-code** met een link naar het project, zodat iemand met het afgedrukte rapport het project kan openen. Die verschijnt vanzelf als je voor dit project al een korte link hebt gemaakt en het project sindsdien niet is veranderd. Anders staat daar de knop **Link en QR-code toevoegen**: die maakt de korte link (het project wordt versleuteld op de server bewaard, zie *Delen via een link* hieronder). In de afdruk staat die knop niet. Kies **Afdrukken of bewaren als PDF** en daarna in het printvenster *Opslaan als PDF*.

<img src="img/rapport.png" width="640" alt="Voorbeeld van het rapport">

Projecten worden in je browser opgeslagen (localStorage). Exporteer regelmatig een `.json` als reservekopie, want bij het wissen van browsergegevens ben je ze kwijt.

Met de keuzelijst bovenaan, naast de naam van de app, wissel je van project. Onderaan die lijst staan ook **+ Leeg project** en **Importeren (.json)…**, om een opgeslagen project te openen. Dezelfde knoppen staan onder *Project*.

### Delen via een link

Onder **Project → Delen via een link** maak je met **Link maken** een korte link naar een kopie van het project. Hij staat meteen op je klembord. Zo laat je je berekening zien op een forum, of stuur je hem naar een installateur of iemand die meekijkt.

- Je browser comprimeert en **versleutelt** het project voordat het naar de server van warmtepomptekentafel.nl gaat. De sleutel staat alleen in de link, achter het `#`, en dat deel stuurt een browser nooit mee. De server bewaart dus alleen onleesbare gegevens: zonder de link kan niemand het project lezen, ook de beheerder van de site niet.
- Een link is een momentopname: pas je het project daarna aan, dan toont de link nog de oude versie. Klik je opnieuw op **Link maken** zonder dat er iets is veranderd, dan krijg je dezelfde link terug. Heb je wel iets veranderd, dan maakt de app een nieuwe link met de nieuwe inhoud. De app onthoudt de laatste link per project alleen in je eigen browser.
- Een link die meer dan een jaar niet is geopend, wordt verwijderd.
- Wil je helemaal niets op een server, kies dan **Lange link zonder server**. Dan zit het hele project gecomprimeerd in de link zelf, achter `#p=`. Een gemiddeld huis geeft een link van een paar duizend tekens; knipt een forum of chat-app hem af, stuur dan het `.json`-bestand. Is de server voor korte links niet bereikbaar, dan maakt de app vanzelf zo'n lange link.
- Wie de link opent, krijgt een **kopie** in de eigen browser. Wat die persoon verandert, komt niet bij jou terecht. Open je dezelfde link nog eens, dan opent de app de kopie die er al was.
- Een onderlegger (afbeelding) gaat niet mee.
- Iedereen met de link ziet alles in het project, ook de naam. Haal daar je adres uit als je dat niet wilt delen.

---

[← Overzicht](../README.md) · Volgende: [Ruimtes en wanden tekenen](tekenen.md)
