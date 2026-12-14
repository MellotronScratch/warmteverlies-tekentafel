# Bijdragen en zelf aanpassen

Dit document is voor wie de Warmtepomp Tekentafel zelf wil draaien, aanpassen of verbeteren. Wil je de app alleen gebruiken, open dan [warmtepomptekentafel.nl](https://warmtepomptekentafel.nl/) en lees de [handleiding](README.md#handleiding).

## Lokaal draaien

De app is een gewone webpagina zonder installatie of build-stap. Browsers laden de gegevens in `data/` niet als je `index.html` direct opent, dus je hebt een eenvoudige webserver nodig:

```sh
cd warmteverlies-tekentafel
python3 -m http.server
```

Open daarna http://localhost:8000. In VS Code kan het ook met de extensie _Live Server_. Het voorbeeldproject laat meteen zien hoe alles werkt.

Lokaal bewaart de app projecten in de opslag van je browser, net als online. Een korte deellink maken lukt lokaal niet (die heeft de server nodig); de app maakt dan de lange link.

## Hoe het in elkaar zit

- `index.html`, `css/app.css` en de scripts in `js/`. Het zijn gewone scripts zonder modules of bundler: ze delen de globale scope en worden op volgorde geladen. Code die bij het laden meteen iets uitvoert, mag alleen functies uit eerdere bestanden gebruiken.
  - `js/i18n.js` met `lang/en.js` en `lang/de.js`: de interface in het Nederlands, Engels en Duits (zie _Vertalingen_ hieronder).
  - `js/analytics.js`: anonieme bezoekersstatistiek (GoatCounter). `js/data.js` laadt `data/*.json`; `js/core.js` bevat de toestand van de app, het voorbeeldproject en `normalizeProject` (migratie van opgeslagen projecten).
  - `js/geometry.js`, `js/calc.js`: geometrie, laagopbouw en het warmteverlies per ruimte.
  - `js/render.js`, `js/interaction.js`, `js/underlay.js`: tekening (SVG, ook 2,5D), muis- en toetsenbordbediening en de onderlegger. `renderCanvas` zet de tekening samen uit losse delen (`canvasWalls`, `canvasPipes`, `canvasEmitters`, …), in de volgorde waarin ze over elkaar liggen. De 2,5D-weergave (`render3d`) werkt net zo, met `room3d`, `walls3d`, `roofs3d` en verder. De muis: `DOWN_TOOL` (indrukken per gereedschap), `DOWN_SELECT` (indrukken op iets in de tekening, per `data-k`) en `DRAG` (slepen, per soort).
  - `js/panel.js`, `js/views.js`: het paneel rechts met de tabbladen. Een veld met `data-f="em.p"` wordt afgehandeld door `FIELDS.em`, een knop met `data-act="addfloor"` door `ACTIONS.addfloor`; een nieuw veld of een nieuwe knop krijgt daar een eigen functie.
  - `js/emitters.js`, `js/sizing.js`, `js/hydraulics.js`, `js/schema.js`: afgifte, radiatoradvies en stooklijn, leidingnet en schema.
  - `js/heatpumps.js`, `js/annual.js`: warmtepompkeuze, verbeteradviezen, warm tapwater en jaarverbruik.
  - `js/checks.js`: _Om na te kijken_, controles op mogelijke foutjes in de invoer en opvallende uitkomsten (`inputChecks`).
  - `js/qr.js`: QR-code als SVG (eigen encoder, foutcorrectie M, versie 1–10) voor de link in het rapport.
  - `js/report.js`, `js/io.js`, `js/storage.js`, `js/share.js`, `js/about.js`, `js/theme.js` (met `js/boot.js` in de `<head>`), `js/main.js`: rapport, import en export, opslaan, delen, het venster _Over_, licht en donker, en het opstarten.
- Veiligheid: een project kan van iemand anders komen (deellink, bestand). `normalizeProject` haalt daarom aanhalingstekens en punthaken uit alle tekst behalve namen, en maakt van coördinaten getallen; namen toon je altijd met `esc()`. In `index.html` staat een Content-Security-Policy: alleen scripts van de site zelf (en GoatCounter), geen inline scripts of `onclick`-attributen. Laadt de app iets van een nieuw adres, pas die dan aan.
- `data/*.json`: tabellen die je zonder programmeren kunt aanpassen. Elk bestand heeft een `toelichting`; het overzicht staat hieronder bij _Gegevens aanpassen_.
- `docs/*.md` en `README.md`: de handleiding. Bij het uitrollen zet `tools/handleiding.mjs` ze om naar [warmtepomptekentafel.nl/handleiding](https://warmtepomptekentafel.nl/handleiding/), met een `sitemap.xml`.
- `api/`: de PHP-scripts voor korte deellinks (`share.php`) en de doorstuurlink voor _Mail sturen_ (`mail.php`); beide lezen hun instellingen via `load-config.php`. Met `schema.sql` voor de database. Wachtwoorden staan alleen op de server (zie `api/config.example.php`), nooit in de repo.
- `.github/workflows/deploy.yml`: zet de site na elke push naar `main` op de hosting.

## Gegevens aanpassen

De tabellen waar de app mee rekent, staan als JSON in de map `data/`. Je kunt ze aanpassen zonder de code aan te raken. Elk bestand begint met een `toelichting` die uitlegt wat de velden betekenen.

| Bestand                                                 | Inhoud                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`warmtepompen.json`](data/warmtepompen.json)           | Standaardlijst warmtepompen: minimaal en maximaal vermogen bij een paar buitentemperaturen (35 °C aanvoer), en optioneel `minInhoud` (minimale systeeminhoud in liter), `restopvoerhoogte` (kPa), `minDebiet` (l/h), `punten55` (vermogen bij 55 °C aanvoer) en `koelen` (koelvermogen). De lijst bevat R290-warmtepompen van Itho Daalderop, Vaillant, WeHeat, NIBE, Viessmann, Bosch en Stiebel Eltron, met de waarden uit de installatiehandleidingen en datasheets van de fabrikant. Bij elke warmtepomp staat de bron, en welke waarden geschat zijn. |
| [`materialen.json`](data/materialen.json)               | Materialen voor de laagopbouw van constructies (λ-waarde, vaste R of luchtspouw). Geldt voor nieuwe projecten.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| [`leidingen.json`](data/leidingen.json)                 | Leidingtypes (koper, alupex, staal) met per buitendiameter de binnendiameter.                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| [`radiatoren.json`](data/radiatoren.json)               | Paneeltypes (T10 t/m T33) met vermogen, exponent n en waterinhoud per meter per bouwhoogte (`perHoogte`, bron: Thermrad-selector 2022), en kolomradiatoren (staal, gietijzer) per lid bij 600 mm hoogte.                                                                                                                                                                                                                                                                                                                                                   |
| [`vloerverwarming.json`](data/vloerverwarming.json)     | Vloerafwerkingen (warmteweerstand) en de afgiftecoëfficiënt per hart-op-hartafstand.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| [`thermostaatkranen.json`](data/thermostaatkranen.json) | Thermostaatkranen met de kv-waarde per voorinstelling, of het instelbereik van een debietbegrenzer (onder meer Heimeier Eclipse, Jaga Gampper Vario DP, Danfoss RA-DV, Oventrop AQ en Caleffi Dynamical).                                                                                                                                                                                                                                                                                                                                                  |
| [`appendages.json`](data/appendages.json)               | Appendages in de hoofdleiding (vuilfilter, afsluiter, driewegklep, …) met een typische kv-waarde.                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| [`fancoils.json`](data/fancoils.json)                   | Fancoils per merk en model: verwarmings- en koelvermogen per ventilatorstand bij de testcondities van de fabrikant, debiet, drukverlies, waterinhoud, geluid, maten en besturing (wifi, Modbus, 0-10 V, aan/uit-contact, …).                                                                                                                                                                                                                                                                                                                               |
| [`ventilatoren.json`](data/ventilatoren.json)           | Ventilatoren voor boosters (luchtdebiet en toerental) en de ijking van de ventilatorberekening.                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| [`klimaat.json`](data/klimaat.json)                     | Uren per jaar per buitentemperatuur per KNMI-station (2011–2025) en per postcode het dichtstbijzijnde station, voor het jaarverbruik. Opnieuw maken: `node tools/klimaat.mjs`.                                                                                                                                                                                                                                                                                                                                                                             |
| [`netbeheer.json`](data/netbeheer.json)                 | Vaste kosten per jaar van de gasaansluiting per netbeheerder (inclusief btw), voor de kostenvergelijking met gas. Elk jaar bijwerken.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| [`energieprijzen.json`](data/energieprijzen.json)       | Gemiddelde stroom- en gasprijs (CBS, inclusief belasting) voor de kostenberekening. Wordt elke maand automatisch bijgewerkt door een GitHub-workflow (`tools/energieprijzen.mjs`); niet met de hand aanpassen.                                                                                                                                                                                                                                                                                                                                             |
| [`ramen-en-deuren.json`](data/ramen-en-deuren.json)     | Richtwaarden voor de U-waarde van gangbare ramen en deuren, met kozijn (enkel glas tot triple glas, ongeïsoleerde tot goed geïsoleerde deuren).                                                                                                                                                                                                                                                                                                                                                                                                            |

Voeg een item toe door een blok te kopiëren en de waarden aan te passen, en zet de bron erbij. Verander de sleutels (`id`'s) van bestaande items liever niet: projecten verwijzen ernaar. Moet het toch, vang de oude sleutel dan op in `normalizeProject` in `js/core.js`. Na een wijziging ververs je de pagina; is een bestand geen geldige JSON meer, dan meldt de app dat bij het opstarten. Een nieuw bestand in `data/` komt ook in deze tabel.

## Een bijdrage sturen

Maak een fork, breng je wijziging aan en stuur een _pull request_. Een paar afspraken:

- Geen build-stap: gewone HTML, CSS en JavaScript, zonder bundler of frameworks.
- Tabellen die gebruikers zelf willen beheren, horen in `data/*.json`, met een `toelichting` en de bron van de gegevens.
- Oude projectbestanden moeten blijven werken (`normalizeProject`).
- Teksten in de app en de handleiding zijn in begrijpelijk Nederlands. Beschrijf een nieuwe functie op de bijbehorende pagina in `docs/`.
- Elke tekst in de interface gaat via `tt()` en krijgt een Engelse en Duitse vertaling (zie _Vertalingen_).
- Controleer of het voorbeeldproject nog op 5,24 kW totaal uitkomt.
- Code wordt opgemaakt met [Prettier](https://prettier.io) (`.prettierrc.json`).

## Vertalingen

De interface is er in het Nederlands, Engels en Duits; de gegevens in `data/*.json` en de handleiding blijven Nederlands. De taal volgt de browser (Nederlands of Duits, anders Engels) en is te kiezen met de knop rechtsboven; `?lang=en` in de link werkt ook.

- Zet een tekst in de code in `tt()`: `tt('Hoogte')`. De Nederlandse tekst is de sleutel. Met invulplekken: `tt('Bij {t} °C buiten', { t: nv(te, 0) })`, zodat de zinsvolgorde per taal kan verschillen. Vertaal een hele zin, niet losse stukjes.
- De vaste teksten in `index.html` (ook `title` en `aria-label`) vertaalt `translateDom` bij het laden; die hoeven geen `tt()`.
- Gebruik `tt()` niet voor tekst die als sleutel of in een vergelijking dient (`label === 'Dak'`), en niet voor namen in een project.
- De vertalingen staan in `lang/en.js` en `lang/de.js`. `node tools/vertalingen.mjs -v` laat zien welke teksten nog een vertaling missen.
- Met `?lang=xx` staat elke vertaalde tekst tussen ⟦ ⟧: zo zie je meteen welke tekst nog niet via `tt()` gaat.

Twijfel je of iets past, open dan eerst een [issue](https://github.com/MellotronScratch/warmteverlies-tekentafel/issues) om het te bespreken.
