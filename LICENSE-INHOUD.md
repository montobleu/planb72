# Licenties van PlanB72

PlanB72 gebruikt verschillende licenties voor verschillende delen van het project.

| Deel | Licentie | Waar |
| --- | --- | --- |
| Broncode (site, app, Worker, pijplijn, startprogramma) | [GNU AGPL-3.0](LICENSE) | alle code in deze repository |
| Eigen teksten en illustraties (scenario's, gidsen, eerste hulp, vertalingen, interfaceteksten) | [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.nl) | `site/src/content/`, `site/src/i18n/`, eigen illustraties |
| Kaartgegevens en kaartlagen afgeleid van OpenStreetMap | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), © OpenStreetMap-bijdragers | `site/public/data/`, kaartpakketten in R2 |
| Satellietbeeld en hoogte (`<land>-satelliet.pmtiles`, `<land>-hoogte.pmtiles`) | CC BY 4.0 (satelliet), Copernicus WorldDEM-30, CC0 en modellicentie gratis hergebruik (hoogte) | `site/public/data/licenties/satelliet-hoogte.txt`, `docs/satelliet.md` |
| Overgenomen inhoud van derden | de licentie van de bron | zie `data/bronnen/register.json` |

## Wat dat betekent

**Code (AGPL-3.0).** Je mag de code gebruiken, aanpassen en verspreiden. Wie een aangepaste versie verspreidt of als dienst online aanbiedt, moet de volledige broncode van die versie onder dezelfde licentie openbaar maken.

**Eigen teksten (CC BY-NC-SA 4.0): niet commercieel.** Overheden, scholen, hulporganisaties en iedereen die niet commercieel werkt, mag de teksten overnemen en bewerken, op voorwaarde dat:

- de bron vermeld wordt: "PlanB72, planb72.org", met de datum en de oorspronkelijke bronnen die bij de tekst staan;
- het gebruik niet commercieel is;
- bewerkingen onder dezelfde licentie gedeeld worden.

Voor commercieel gebruik is vooraf schriftelijke toestemming nodig. Wie via planb72.org een tekst voorstelt, geeft die onder dezelfde licentie.

## Tekst- en datamining en AI

We behouden de rechten voor tekst- en datamining uitdrukkelijk voor, volgens artikel 4, lid 3 van Richtlijn (EU) 2019/790. Dat geldt voor alles waarvan PlanB72 de rechten heeft: teksten, vertalingen, zoekindexen en vragenlijsten. Voor het trainen of bijstellen van AI-modellen en voor het massaal verzamelen van de inhoud geven we geen toestemming, tenzij de wet het zonder toestemming toelaat of vooraf schriftelijk anders is afgesproken. Een assistent die één vraag van een gebruiker beantwoordt met een verwijzing naar PlanB72 mag dat wel.

Dit voorbehoud staat ook machineleesbaar op de site: [llms.txt](https://planb72.org/llms.txt), [robots.txt](https://planb72.org/robots.txt), [tdmrep.json](https://planb72.org/.well-known/tdmrep.json) en de HTTP-koppen `tdm-reservation` en `tdm-policy`. Het beperkt de rechten niet die mensen en organisaties onder CC BY-NC-SA 4.0 hebben, en geldt niet voor de kaartgegevens onder de ODbL of voor inhoud van derden.

## Kaartgegevens, inhoud van derden

**Kaartgegevens (ODbL).** De kaartlagen zijn een afgeleide databank van OpenStreetMap en blijven daarom vrij onder de ODbL. Vermeld "© OpenStreetMap-bijdragers".

**Overgenomen inhoud.** Teksten, gegevens of afbeeldingen van derden behouden hun eigen licentie of de voorwaarden van de toestemming die de bron gaf. Waar die strenger zijn dan hierboven, gelden die.

## Naam en echtheid

De naam PlanB72 en het logo vallen niet onder deze licenties. Een aangepaste versie mag niet als PlanB72 verspreid worden. Echte pakketten zijn ondertekend; kopieën zonder geldige handtekening zijn niet van het project.

Dit overzicht is geen juridisch advies; het wordt vóór de eerste publicatie door een jurist nagekeken.
