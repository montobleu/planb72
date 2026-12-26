# Hulpmiddelen: richting, weer, meten en noodsignaal

Acht pagina's onder `/app/`: `sterren`, `zon-en-maan`, `coordinaten`, `meten`, `onweer`, `gevoelstemperatuur`, `omrekenen` en `fluit`.
Alles wordt op het toestel berekend; er wordt niets opgehaald.

| Onderdeel | Bestand |
| --- | --- |
| Teksten in vier talen | `site/src/i18n/tools/<naam>.ts` |
| Zon, maan, planeten | `site/src/lib/astronomie.ts`, `tijd.ts` |
| Sterrenkaart | `site/src/lib/hemelkaart.ts`, `sterren-data.ts` (gegenereerd) |
| Coördinaten | `site/src/lib/geodesie.ts` |
| Gevoelstemperatuur, onweer | `site/src/lib/weer.ts` |
| Meten, eenheden, geluid | `site/src/lib/meten.ts`, `omrekenen.ts`, `geluidssignaal.ts` |
| Plaatskeuze (gedeeld) | `site/src/lib/plaats.ts`, `site/src/components/PlaatsKeuze.astro`, `plaatsen-data.ts` (gegenereerd) |
| Hulpfuncties en opmaak | `site/src/lib/tools-dom.ts`, `site/src/styles/tools.css` |

## Plaatskeuze

`laatstePlaats()` geeft de laatst gekozen plaats, `volgPlaats(f)` roept `f` op bij de start en bij elke wijziging. De keuze staat op het toestel onder
`pb72-plaats`. Een stad uit de lijst heeft haar eigen tijdzone. Bij gps en ingegeven coördinaten geldt de tijdzone van het toestel; de pagina vermeldt welke.

## Testen

`cd site && node --test tests/*.test.ts`

| Wat | Referentie | Marge in de test |
| --- | --- | --- |
| Opkomst, ondergang, burgerlijke schemering, maan | USNO, negen plaatsen en dagen | 2 minuten |
| Stand van zon en maan | JPL Horizons | 0,03° |
| Stand van planeten | JPL Horizons | 0,2° |
| Lambert 72 en 2008 | 16 punten van cConvert (NGI) | 0,5 m |
| RD | 6 punten van Kadaster/PDOK | 0,5 m |
| UTM en MGRS | testwaarden van NGA | 1 m |
| Gevoelstemperatuur, hitte-index | tabellen van Environment Canada en NWS | afgeronde graad, 1,3 °F |

Nautische en astronomische schemering zijn niet rechtstreeks met gepubliceerde tijden vergeleken, alleen via de hoogte van de zon.
Lambert 72 gebruikt de Helmerttransformatie, niet het raster van het NGI. RD gebruikt de benaderingsformules zonder correctieraster. Beide zijn niet bedoeld voor landmeters.

## Sterren en plaatsen vernieuwen

`python3 -I pipeline/hemel_en_plaatsen.py <map>` met in die map `hyg.csv`, `cel-lines.json` en `ne.geojson`. Sterren en grenzen veranderen niet merkbaar; dit is zelden nodig.

- HYG-sterrencatalogus, https://codeberg.org/astronexus/hyg, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/). Bewerkt: selectie van heldere sterren, afgeronde waarden. `sterren-data.ts` valt daardoor onder dezelfde licentie.
- Natural Earth, publiek domein.
- d3-celestial, lijnen van de sterrenbeelden, BSD-3-Clause:

```
Copyright (c) 2015, Olaf Frohn
All rights reserved.

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.

2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.

3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```
