# Hulpmiddelen voor zorg, toezicht en voorraad

Acht pagina's onder `/app/`: medische kaart, reanimatieritme (`metronoom`), verloop, wachtrooster, water zuiveren, voedselplanner, energieplanner en taalgids. Alles draait in de browser en bewaart alleen op het toestel (`lees`/`bewaar` uit `site/src/lib/app.ts`).

| Wat | Waar |
| --- | --- |
| Pagina | `site/src/pages/[...taal]/app/<naam>/index.astro` |
| Teksten in vier talen | `site/src/i18n/tools/<naam>.ts`, gedeeld in `gemeen.ts` |
| Rekenlogica zonder DOM | `site/src/lib/` (`reanimatie`, `rooster`, `waterzuiveren`, `voedselplan`, `energieplan`) |
| Gedeelde opmaak en hulpjes | `site/src/styles/hulpmiddel.css`, `site/src/lib/toolhulp.ts` |
| Tests | `cd site && node --test tests/tools-b.test.ts` |

## Getallen die een bron volgen

Wijzig deze alleen samen met de bron. De tests leggen ze vast.

- **Reanimatieritme**: 100 tot 120 per minuut, 30 borstcompressies en 2 beademingen, wissel om de 2 minuten. Bij kinderen 5 eerste beademingen; 15 en 2 alleen voor wie een opleiding voor kinderen volgde.
- **Bleekmiddel**: de tabel van het CDC, alleen voor 1 procent en voor 5 tot 9 procent, tot 20 liter. Tussen die sterktes geeft de bron niets, dus de rekenhulp ook niet. Veel Europees bleekmiddel zit onder 5 procent.
- **Koken**: 5 minuten, zoals de gids Water. Het minimum van 1 minuut (3 minuten boven 2.000 meter) staat er alleen bij voor wie bijna geen brandstof heeft.
- **Zon**: 24 uur, of 48 uur bij bewolking, zoals de gids Water. De huidige CDC-pagina noemt 6 uur zon of 2 dagen bewolking. De strengere waarde blijft staan.
- **Voedsel**: gemiddelde behoefte per leeftijd volgens EFSA, of 2.100 kcal per persoon volgens Sphere. Kcal per 100 gram uit USDA FoodData Central; het FDC-nummer staat bij elk product in `voedselplan.ts`.

Het verbruik van toestellen en het bruikbare deel van batterijen in `energieplan.ts` zijn algemene richtwaarden zonder officiële bron. De gebruiker kan het verbruik zelf aanpassen.

## Zonuren

`site/src/lib/zonuren.json` bevat per plek en maand de gemiddelde volle zonuren per dag op een schuin paneel. PVGIS was op het moment van maken niet bereikbaar (onderhoud tot 4 januari 2027). De waarden komen daarom van NASA POWER: parameter `SI_TILTED_AVG_OPTIMAL`, klimatologie 2001 tot 2025, beste hellingshoek per maand. Daarop komt een rendement van 0,75.

Nakijken met PVGIS zodra die dienst weer werkt, per plek:

```
https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?lat=50.6&lon=4.7&peakpower=1&loss=14&optimalinclination=1&outputformat=json
```

`E_d` in het antwoord is kWh per dag voor 1 kWp. Vergelijk dat met zonuren maal 0,75. PVGIS rekent met één vaste hoek voor het hele jaar en komt dus in winter en zomer iets lager uit.

| Plek | lat | lon |
| --- | --- | --- |
| be | 50.6 | 4.7 |
| nl | 52.2 | 5.6 |
| frNoord | 48.8 | 2.4 |
| frMidden | 46.8 | 2.4 |
| frZuid | 43.8 | 4.4 |
| deNoord | 53.0 | 10.0 |
| deMidden | 51.0 | 10.0 |
| deZuid | 48.3 | 11.5 |

## Taalgids

- `site/src/i18n/tools/taalgids/overzicht.ts` bepaalt welke zinnen en talen er zijn. Een `?` achter een id is een vraag voor ja of nee.
- Elke taal is een bestand `<code>.json` met `status`, `zinnen` en eventueel `weggelaten` (id's zonder zekere vertaling).
- **Alle 28 bestanden staan op `na te lezen`.** De vertalingen zijn door AI gemaakt. De terugvertaling is door hetzelfde model gedaan, met de zinnen door elkaar en zonder sleutel. Dat vangt verwisselingen, geen fijne taalfouten. Een moedertaalspreker moet elke taal nalezen, eerst de rubriek `medisch`.
- Somali heeft 63 van de 105 zinnen. Bulgaars, Sloveens, Slowaaks, Grieks en Perzisch missen één lichaamsdeel, omdat het gewone woord daar twee delen dekt of een ander deel kan betekenen.
- Tigrinya, Pasjtoe, Iers en Maltees staan er niet in: de vertaling was niet zeker genoeg.
- Taal toevoegen: maak `<code>.json`, zet de code in `TALEN_GIDS`, pas het aantal in `taalgids.ts` (`uitleg`) aan en draai de tests.
- Voorlezen gebeurt alleen met een stem die op het toestel zelf staat.

## QR-code op de medische kaart

De knop verschijnt alleen als `site/src/lib/qr.ts` bestaat en `qrSvg(tekst, opties?)` uitvoert.
