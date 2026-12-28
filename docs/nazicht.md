# Nazicht van wijzigingen

Elke wijziging aan PlanB72 is een pull request in de openbare repository, of een voorstel via `/bijdragen/` op de website. Niets wordt rechtstreeks op `main` gezet.

## Hoeveel nalezers

| Soort wijziging | Paden | Goedkeuringen | Wie |
| --- | --- | --- | --- |
| Handelingsrichtlijnen | `site/src/content/scenarios/` | 2 | kernteam en inhoudelijk nalezer |
| Eerste hulp, water, medicatie | `site/src/pages/app/eerste-hulp/` | 2 | waarvan één zorgverlener |
| Nucleair en chemisch | `site/src/pages/app/nucleair/` | 2 | waarvan één met vakkennis straling of noodplanning |
| Landinfo (noodnummers, kanalen, zones) | `data/landen/` | 2 | kernteam en landbeheerder |
| Eigen aanvullingen op de kaartlagen | `data/eigen/` | 2 | kernteam en landbeheerder; de indiener en de nalezer van een item zijn twee verschillende personen |
| Bronnenregister | `data/bronnen/register.json` | 1 | landbeheerder |
| Vertaling van de interface | `site/src/i18n/` | 1, voor gepubliceerde talen 2 | moedertaalsprekers |
| Vertaling van inhoud | `site/src/content/<map>/{fr,de,en}/` | 2 | moedertaalspreker; voor medisch, nucleair en chemisch ook een deskundige |
| Code en vormgeving | overige | 1 | kernteam |

De auteur van een wijziging telt nooit mee als nalezer.

## Hoe het afgedwongen wordt

1. `.github/CODEOWNERS` vraagt automatisch de juiste teams om een review.
2. De workflow `inhoud` (`.github/workflows/inhoud.yml`):
   - controleert dat elke scenariokaart een bron heeft die in het bronnenregister staat;
   - controleert dat elk noodnummer en kanaal een bron heeft;
   - controleert dat status `nagekeken` of `officieel` een nalezer vermeldt;
   - controleert de eigen aanvullingen op de kaartlagen (`data/eigen/`): schema, een bron per item, datum, indiener en een andere nalezer (zie `docs/kaartdata.md`);
   - controleert dat elke vertaling haar nazichtstatus vermeldt en dat getallen, telefoonnummers, frequenties en eenheden gelijk zijn aan het Nederlandse origineel (zie `docs/vertalen.md`);
   - zet labels en telt de goedkeuringen. Dat aantal staat in een aparte status `nazicht`: *in afwachting* zolang er te weinig nalezers zijn, *geslaagd* zodra het genoeg is. De job `inhoud` faalt alleen bij een inhoudelijke fout.
3. Branch protection op `main` (in te stellen in de GitHub-organisatie):
   - pull request verplicht, minstens 1 goedkeuring, review van code owners verplicht;
   - verplichte controles: `inhoud` en `nazicht`;
   - geen rechtstreekse pushes, ook niet voor beheerders.

## Voorstellen via de website

Voor voorstellen onder `/bijdragen/` gelden dezelfde aantallen; de Worker telt ze (`site/worker/bijdragen/rechten.js`). Zo kunnen teksten gewijzigd worden (scenario's, gidsen en eerste hulp) en plekken op de kaart. Elke wijziging aan een plek vraagt twee goedkeuringen; een deskundige is daarvoor niet nodig.

- De indiener telt nooit mee. Een goedkeuring geldt voor één versie van het voorstel en vervalt als het voorstel wijzigt.
- Eerste hulp, gezondheid, water en nucleair vragen minstens één goedkeuring van een deskundige met een bevestigd vakgebied. Een vertaling vraagt een goedkeurder met die taal als vakgebied.
- Daarna aanvaardt een beheerder. Advies van Claude telt nooit mee.
- Aanvaarde teksten komen in git met `site/scripts/bijdragen-ophalen.mjs`, dat `controleer_inhoud.py` draait. Een aanvaarde tekst krijgt weer status `concept`, een nagekeken vertaling weer `na te lezen`.

Zie [bijdragen.md](bijdragen.md).

## Statussen van een tekst

| Status | Betekenis | Wat de app toont |
| --- | --- | --- |
| `concept` | Eigen samenvatting van een officiële bron, nog niet gevalideerd | Melding "Status: concept" |
| `nagekeken` | Gevalideerd door een deskundige; `nagekeken_door` vermeldt naam en functie | Naam en datum onder de tekst |
| `officieel` | Letterlijk overgenomen met toestemming van de bron | Bron en datum |

## Status van een vertaling

| `vertaling` | Betekenis | Wat de app toont |
| --- | --- | --- |
| `machine` | Automatisch vertaald | "Automatisch vertaald, nog niet nagelezen" en een link naar de Nederlandse tekst |
| `na te lezen` | Door een mens vertaald, nog niet nagelezen | Dezelfde melding |
| `nagekeken` | Nagelezen door een moedertaalspreker | "Vertaling nagekeken door" met de naam |

Medische, nucleaire en chemische teksten tonen in andere talen eerst de Nederlandse tekst en de officiële bron; de vertaling pas na een extra waarschuwing (zie `docs/vertalen.md`).

## Lokaal controleren

```bash
python3 pipeline/controleer_inhoud.py
```
