# Satellietbeeld en hoogte op de kaart

De kaart (`/app/kaart/`) heeft naast de gewone kaart een satellietbeeld (met of zonder namen) en
hoogtegegevens: reliëfschaduw, hoogtekleuren, hoogtelijnen en de hoogte van een aangetikt punt, met
de dichtstbijzijnde plek die minstens 5 m hoger ligt. Beide zijn pakketten per land (Frankrijk en
Duitsland per regio) die offline op het toestel staan, of online uit R2 komen.

## Bronnen en licenties

De licenties zijn gelezen op 26 december 2026. Wat niet zelf in de licentietekst nagelezen is, staat
er uitdrukkelijk bij.

### Gebruikt

| Bron | Waarvoor | Licentie | Gelezen in |
|---|---|---|---|
| ESA WorldCover, Sentinel-2 mediaanbeeld 2021 v200 (10 m) | satellietbeeld, alle landen | CC BY 4.0 | de tag `license` in de GeoTIFF's zelf en het [AWS-register](https://registry.opendata.aws/esa-worldcover-vito-composites/) |
| Copernicus DEM GLO-30 (30 m) | hoogte, alle landen | eigen licentie: vrij te gebruiken, aanpassen en verspreiden, met verplichte vermelding | [License-COPDEM-30.pdf](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf), artikelen 4 tot 6 |
| AHN, terreinmodel (PDOK) | hoogte Nederland | CC0 1.0 | rechtenveld van de ATOM-dienst van PDOK |
| Digitaal Hoogtemodel Vlaanderen II, terreinmodel 1 m | hoogte Vlaanderen | Modellicentie voor gratis hergebruik Vlaanderen v1.0: aanpassen en verspreiden mag, met vermelding "Bron: Digitaal Vlaanderen" | [metadata van het terreinmodel van 1 m](https://metadata.vlaanderen.be/srv/dut/catalog.search#/metadata/f52b1a13-86bc-4b64-8256-88cc0d1a8735) en de [licentietekst](https://www.dov.vlaanderen.be/sites/default/files/pfiles_files/Modellicentie_Gratis_Hergebruik.pdf), artikelen 3 en 4. Andere rasters uit dezelfde reeks (zonnestraling, afstroming) vallen er niet onder |
| Lidar 2024, MNT (ACT Luxemburg) | hoogte Luxemburg | CC0 | data.public.lu |

Verplichte vermeldingen:

- Satelliet: "© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021)
  processed by ESA WorldCover consortium".
- Hoogte: "produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space
  GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved", en de
  zin dat de organisaties achter Copernicus niet aansprakelijk zijn voor het gebruik. Wie de pakketten
  verder verspreidt, moet dezelfde voorwaarden doorgeven.
- Vlaanderen: "Bron: Digitaal Vlaanderen".

Kort in het attributieveld van de kaart, volledig in `site/public/data/licenties/satelliet-hoogte.txt`
(zit in de app, dus ook offline) en in de metadata van elk pakket.

### Bekeken en niet gebruikt

- **EOX Sentinel-2 cloudless**: volgens de licentiepagina CC BY-NC-SA 4.0 voor niet-commercieel
  gebruik; voor het beeld van 2016 wordt elders CC BY 4.0 genoemd, maar dat stond niet op die pagina.
- **Nationale luchtfoto's** (Digitaal Vlaanderen, SPW, PDOK, geoportail.lu, IGN, Duitse deelstaten):
  veel scherper (25 cm), maar vanaf zoom 15 naar schatting 0,5 tot 3 GB per land, en honderden GB aan
  bronbestanden. Hun licenties zijn niet gelezen. Mogelijke volgende stap, bijvoorbeeld per stad.
- **Tegeldiensten** (Google, Bing, Esri, Mapbox, WMTS van overheden): niet gebruikt en niet bevraagd.
  Alle data komt uit bestanden of downloaddiensten die voor hergebruik bedoeld zijn.
- **Terreinmodel van Wallonië** (SPW, MNT 2021-2022): alleen als beeld te bekijken of op aanvraag met
  registratie te downloaden. Wallonië gebruikt daarom GLO-30. Een aanvraag bij SPW zou dat verbeteren.
- **Tilezen/Mapzen terrarium**: gebruikt voor Europa EU-DEM; geen voordeel boven GLO-30.

### Hoe nauwkeurig

- Het satellietbeeld is een mediaan over heel 2021, 10 m per beeldpunt. Je ziet bos, water, bebouwing
  en akkers, geen auto's of afzonderlijke huizen, en niets van een ramp die nu bezig is.
- GLO-30 is een **oppervlaktemodel**: in bos en stad meet het boomkruinen en daken. Dat geldt voor
  Wallonië, Frankrijk en Duitsland. In Vlaanderen, Nederland en Luxemburg gebruiken we het
  terreinmodel (de grond zelf). De app zegt dat bij *Over deze hoogtes*.
- Hoogtes staan ten opzichte van NAP. TAW is met 2,33 m verlaagd (verschil volgens het VLIZ). Een
  vergelijking bij Gent met GLO-30 (25e percentiel −2,17 m) past daarbij. Het verschil tussen EGM2008
  (GLO-30) en NAP, enkele decimeters, is niet verrekend.
- Het Vlaamse terreinmodel bevat enkele foute pieken (bij Gent een vlek op 230 m). Waarden die meer dan
  20 m boven of 60 m onder GLO-30 liggen, vallen weg en krijgen de hoogte van het dichtstbijzijnde goede punt.
- Hoogte alleen zegt niet of een plek droog blijft: dijken en pompen staan er niet in.

## Pakketten bouwen

`uv` installeert de Python-pakketten zelf (numpy, rasterio, pillow, shapely, scipy); daarnaast is
`pmtiles` nodig.

```sh
uv run pipeline/satelliet.py be nl lu     # <land>-satelliet.pmtiles
uv run pipeline/hoogte.py be nl lu        # <land>-hoogte.pmtiles
python3 pipeline/catalogus.py             # catalogus voor de keuzehulp
python3 pipeline/controleer_inhoud.py
```

De pakketten komen in `pipeline/out/raster/`, de bronbestanden in `pipeline/out/raster-bron/`
(allebei niet in git; de bronbestanden mogen daarna weg). De scripts uploaden niets. Ze schrijven de
opdrachten voor R2 in `pipeline/out/raster/r2-sleutels.txt`. Zet eerst de bestanden in R2 en publiceer
daarna de site: tot dan meldt de kaart dat er geen beeld is, en mislukt een download.

Gebouwd op 26 december 2026 (sleutel in bucket `planb72-pakketten` = bestandsnaam):

| Pakket | Zoom | Grootte |
|---|---|---|
| `be-hoogte.pmtiles` | 5 tot 12 | 96 MB |
| `be-satelliet.pmtiles` | 5 tot 13 | 135 MB |
| `lu-hoogte.pmtiles` | 5 tot 12 | 10 MB |
| `lu-satelliet.pmtiles` | 5 tot 13 | 13 MB |
| `nl-hoogte.pmtiles` | 5 tot 12 | 95 MB |
| `nl-satelliet.pmtiles` | 5 tot 13 | 145 MB |

### Frankrijk en Duitsland: nog niet gebouwd

De scripts kennen de regio's al (22 Franse, 16 Duitse; `--lijst` toont ze). Schatting op basis van
één proef, de Elzas (satelliet 16 MB in 3 minuten, hoogte 15 MB in 100 seconden), omgerekend naar
het aantal tegels:

| | Satelliet | Hoogte |
|---|---|---|
| Frankrijk | ± 1 GB, ± 3 uur | ± 0,9 GB, ± 2 uur |
| Duitsland | ± 0,75 GB, ± 2,5 uur | ± 0,7 GB, ± 1,5 uur |

De satellietbron is ± 100 GB download; `--opruimen` wist elk bronbestand zodra het niet meer nodig is.

```sh
uv run pipeline/satelliet.py fr de --opruimen
uv run pipeline/hoogte.py fr de
python3 pipeline/catalogus.py
```

Eén regio kan ook: `uv run pipeline/satelliet.py de-hessen`. Leg `kaarten.json` pas vast als alle
regio's van een land er zijn: de keuzehulp biedt het land anders half aan.

Formaat: PMTiles, tegels van 512 px. Satelliet: webp, tot zoom 13 (Frankrijk en Duitsland 12), de kaart
vergroot verder uit. Hoogte: terrarium in verliesvrije webp, tot zoom 12 (Frankrijk en Duitsland 11),
afgerond op 0,2 m onder 60 m hoogte (onder zoom 12 op 0,5 m), 0,5 m tot 200 m en 1 m daarboven. Elke tegel aan een grens is
volledig gevuld en in beide landen gelijk; de kaart hoeft dus niets samen te voegen.

## Op de kaart

| Bestand | Doet |
|---|---|
| `site/src/lib/beeldlagen.ts` | bronnen, lagen en volgorde; zoekt per tegel eerst op het toestel, dan online |
| `site/src/lib/hoogte.ts` | rekenwerk: hoogte op een punt, hoger terrein, interval, kleuren (`site/tests/hoogte.test.ts`) |
| `site/src/lib/kaartstijl.ts` | kleuren en letters van de basiskaart (`site/tests/kaartstijl.test.ts`) |
| `site/src/i18n/tools/satelliet.ts` | teksten in vier talen |

- Hoogtelijnen worden op het toestel berekend (`maplibre-contour`, BSD-3-Clause). De afstand tussen de
  lijnen past zich aan: 1 m in vlak land, tot 200 m in de bergen.
- De hoogtekleuren verdelen zich over het verschil in beeld, zodat ook in een polder te zien is wat
  hoger ligt. De legende toont de laagste en hoogste waarde.
- "Hoger terrein" is het gemiddelde van vijf punten rond een plek, zodat één boom of dak niet telt.
- Ontbreekt een pakket, dan staat er onderaan de kaart een melding, offline met een link naar
  Instellingen.

## Contrast van de donkere kaart

De donkere stijl van Protomaps tekent kleine straten in `#3d3d3d` op `#1f1f1f` (contrast 1,5) en
straatnamen in `#525252` (2,1). `kaartstijl.ts` vervangt die kleuren op de kaart en de routepagina:
wegen halen minstens 3 op 1 tegenover de grond, namen minstens 7 op 1. Straatnamen groeien mee bij
het inzoomen. De test bewaakt dat, ook voor de lichte kaart.
