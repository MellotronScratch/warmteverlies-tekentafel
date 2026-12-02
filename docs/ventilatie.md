[← Overzicht](../README.md) · Vorige: [Constructies en isolatiewaarde](constructies.md) · Volgende: [Radiatoren, convectoren en vloerverwarming](afgifte.md)

# Ventilatie en infiltratie

Onder **Ventilatie** kies je het systeem (A, C of D met WTW) en vul je per ruimte de inblaas of toevoer en de afzuiging in m³/h in.

<img src="img/debieten.png" width="360" alt="De tabel Debieten per ruimte">

Onverwarmde ruimtes, zoals een kruipruimte, kelder of berging, staan niet in de tabel: ze tellen niet mee in het warmteverlies en horen niet bij de ventilatie van de woning. Heb je bij zo'n ruimte toch lucht ingevuld, of stroomt er lucht naartoe, dan staat hij er wel in, zodat je dat kunt zien en aanpassen.

**Natuurlijke toevoer (systeem A en C).** Alle lucht die wordt afgezogen, komt van buiten binnen, door welk rooster of welke kier ook. Vul je minder toevoer in dan er wordt afgezogen, of helemaal niets, dan rekent de app het verschil als buitenlucht. Die verdeelt hij naar vloeroppervlak over de verwarmde ruimtes zonder afzuiging. In de tabel staat dan bij de toevoer *+ … automatisch*. Het totale warmteverlies klopt zo altijd. Het totaal verandert alleen een beetje met de plek waar de lucht binnenkomt, omdat niet elke ruimte dezelfde temperatuur heeft. Per ruimte maakt het wel uit: de kamer waar de koude lucht binnenkomt, heeft dat vermogen nodig.

**Ventilatieroosters in de ramen.** Weet je waar de roosters zitten, vink dan bij die ramen *Ventilatierooster* aan (klik in de tekening op de wand; het vinkje staat bij het raam onder *Ramen en deuren in dit deel*). In de tekening krijgt het raam een blauw streepje aan de binnenkant. De buitenlucht die je niet zelf per ruimte invult, verdeelt de app dan over de ramen met een rooster, naar de breedte van het raam: een breder raam heeft een langer rooster en krijgt meer lucht. In de tabel staat dan *+ … via roosters*. Vul je bij een ruimte zelf de toevoer in, dan krijgt die ruimte niets extra; de rest gaat naar de andere ruimtes met roosters. Alleen roosters in een raam naar buiten tellen; een rooster in een binnendeur is een overstroomrooster, dat geef je aan met *Lucht stroomt over naar*. Bij systeem D doet het vinkje niets.

Per ruimte geef je bij **Lucht stroomt over naar** aan waar de lucht heen gaat: via een spleet onder de deur, een overstroomrooster of een open verbinding. Bijvoorbeeld slaapkamer → overloop → badkamer. Je kiest dat bij de ruimte zelf, of in de tabel onder Ventilatie. Hoeveel lucht het is, rekent de app zelf uit: wat er na de afzuiging in die ruimte overblijft, plus wat er uit andere ruimtes binnenkomt. Zo telt een keten vanzelf op. De ontvangende ruimte rekent met de temperatuur van de ruimte waar de lucht vandaan komt.

In het tabblad Ventilatie laat de plattegrond de luchtstromen zien als bewegende pijlen met m³/h, en per ruimte de inblaas en afzuiging. Selecteer je een ruimte, dan zie je de stromen van en naar die ruimte. Stroomt lucht naar een andere verdieping, dan staat dat bij de ruimte (↑ naar Overloop 50 m³/h).

Gaat lucht uit één ruimte naar meer dan één andere ruimte, vul dan de vaste aftakking in bij **Handmatige overstroom (geavanceerd)**, bijvoorbeeld hal → toilet 20 m³/h. Kies daarnaast bij *Stroomt naar* de ruimte die de rest krijgt, bijvoorbeeld hal → woonkamer. Die rest rekent de app automatisch uit. Blijft er in een ruimte lucht over die nergens heen gaat, dan staat bij die ruimte hoeveel er binnenkomt en hoeveel eruit gaat.

## Infiltratie

Onder **Ventilatie → Infiltratie** reken je de luchtlekkage van de woning uit met de **qv10**: de lekkage bij 10 Pa drukverschil, in dm³/s per m² vloeroppervlak. De app rekent met 0,46 × qv10 × vloeroppervlak × correctiefactor, en verdeelt dat over de ruimtes naar hun oppervlak aan de buitenschil. Ken je de qv10 van je huis niet, gebruik dan de richtwaarden bij het veld. Wil je het zeker weten, laat dan een blowerdoortest doen: die meet de echte qv10.

**Infiltratie en afzuiging overlappen.** Een afzuigventilator (systeem C) zuigt een deel van zijn lucht door dezelfde kieren naar binnen als de infiltratie. Daarom tellen afzuiging en infiltratie niet zomaar op. De app combineert ze met de superpositieregel uit ASHRAE Fundamentals: buitenlucht = √(afzuiging² + infiltratie²). Alleen het deel van de infiltratie dat er nog bovenop komt, telt mee; onder het veld staat hoeveel dat is. Bijvoorbeeld 100 m³/h afzuiging en 257 m³/h infiltratie geeft √(100² + 257²) = 276 m³/h buitenlucht, dus 176 m³/h infiltratie bovenop de afzuiging in plaats van 257. Bij balansventilatie (D) tellen ze gewoon op; alleen een verschil tussen inblaas en afzuiging overlapt dan met de infiltratie.

<img src="img/infiltratie.png" width="360" alt="Het onderdeel Infiltratie onder Ventilatie">

---

[← Overzicht](../README.md) · Vorige: [Constructies en isolatiewaarde](constructies.md) · Volgende: [Radiatoren, convectoren en vloerverwarming](afgifte.md)
