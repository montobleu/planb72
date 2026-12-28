# PlanB72

Gratis, open-source survivalgids voor Europa om op terug te vallen als stroom, internet, winkels, water of zorg dagen tot weken wegvallen. Alles staat op het toestel: gidsen per behoefte, eerste hulp, noodnummers, een offline kaart met hulpposten en mogelijke schuilplekken, routeplanning en de nucleaire zones per land. Wat erin hoort en wat niet, staat in [docs/schrijfwijzer.md](docs/schrijfwijzer.md), deel 0. De naam verwijst naar het Europese advies om 72 uur zelfredzaam te zijn.

**Website:** [planb72.org](https://planb72.org) · **App:** [planb72.org/app](https://planb72.org/app/)

> PlanB72 is geen officiële dienst van de EU of van een overheid en vervangt de hulpdiensten niet. Bel 112 als dat kan.

## Stand van zaken

Een werkende eerste versie voor **heel Europa en de landen die eraan grenzen**. **België** is het verst uitgewerkt, daarna **Nederland, Luxemburg, Frankrijk en Duitsland**. De gebruiker kiest een of meer landen, heel Europa of alles.

| Onderdeel | Stand |
| --- | --- |
| Website (start, download, meehelpen, bronnen, status, doneren, over) | gebouwd |
| Web-app, installeerbaar en offline (service worker) | gebouwd |
| Situaties die een hele streek treffen — 18 | concept, wacht op nazicht |
| Gidsen — 79, ingedeeld naar 12 behoeften | concept, wacht op nazicht |
| Noodnummers en officiële kanalen België | gebouwd, bronnen gelinkt |
| Landinfo van alle andere landen: noodnummers, alarmering, schuilen, nucleaire sites | concept, wacht op nazicht door een landbeheerder |
| Kaartlagen en kaartpakketten per land (overzicht, standaard, straatniveau per regio) | gebouwd |
| Kaartlagen verrijkt met officiële bronnen en eigen, nagekeken aanvullingen; herkomst per punt; melden vanuit de app | gebouwd voor België, zie [docs/kaartdata.md](docs/kaartdata.md) |
| Routeplanning te voet, fiets en auto, zonder internet (9 regio's) | gebouwd, zie [docs/routeplanning.md](docs/routeplanning.md) |
| Satellietbeeld (10 m), hoogte, reliëf en hoogtelijnen voor België, Nederland en Luxemburg | gebouwd, zie [docs/satelliet.md](docs/satelliet.md) |
| Nucleair: sites, zones, afstand en richting | gebouwd; zones België nagekeken in het noodplan van 16 juni 2024, coördinaten uit OpenStreetMap |
| Schuilen: keuzehulp, checklist eigen huis, mogelijke schuilplekken | gebouwd |
| Hulpmiddelen: voorraad, checklists, noodplan, SOS-lamp, morse, kompas, notities | gebouwd |
| Hulpmiddelen richting, tijd en weer: sterren, zon en maan, coördinaten, meten, onweer, gevoelstemperatuur, omrekenen, geluidssignaal | gebouwd, zie [docs/hulpmiddelen-richting-en-weer.md](docs/hulpmiddelen-richting-en-weer.md); sensoren nog te proberen op echte telefoons |
| Hulpmiddelen zorg en voorraad: medische kaart, reanimatieritme, verloop, wachtrooster, water zuiveren, voedsel, energie, taalgids (28 talen) | gebouwd, zie [docs/hulpmiddelen-zorg-en-voorraad.md](docs/hulpmiddelen-zorg-en-voorraad.md); taalgids na te lezen |
| Bibliotheek: Wikipedia en andere open naslagwerken offline (ZIM) | gebouwd, zie [docs/bibliotheek.md](docs/bibliotheek.md) |
| Vraag het de gidsen: zoeken in gewone taal, letterlijke passages | gebouwd, zie [docs/vraag.md](docs/vraag.md); samenvatten met een taalmodel staat uit |
| Nabij: berichten en delen zonder internet, baken via het startprogramma | gebouwd, zie [docs/nabij.md](docs/nabij.md) |
| Eerste hulp — 31 onderwerpen | concept, wacht op nazicht door een zorgverlener |
| Keuzehulp bij het downloaden (eigen land, buurlanden, kies, heel Europa of alles; per land een detailniveau; Wikipedia) op website, app en startprogramma | gebouwd, zie [docs/downloaden.md](docs/downloaden.md) |
| Apps voor iOS en Android (Capacitor), volledig offline | gebouwd en nagekeken in simulator en emulator, nog niet op echte toestellen en niet ingediend, zie [docs/apps.md](docs/apps.md) |
| Startprogramma voor Windows, Mac, Linux, Raspberry Pi en FreeBSD | gebouwd, nog niet ondertekend; alleen op een Mac uitgeprobeerd |
| Bronnenregister en nachtelijke bronnenronde | gebouwd |
| Website in vier talen (nl, fr, de, en) | gebouwd; vertalingen na te lezen |
| App in vier talen (nl, fr, de, en) | gebouwd; inhoud automatisch vertaald, na te lezen (zie [docs/vertalen.md](docs/vertalen.md)) |

Wat er niet in zit en waarom: alles waarvoor nog toestemming nodig is (officiële teksten, eerste-hulprichtlijnen, schuilplaatsdata van andere landen) staat met status `na te zien` in het bronnenregister.

## Opbouw

```
data/        landdata (één bestand per land), het bronnenregister en eigen aanvullingen op de kaart (data/eigen/)
pipeline/    Python-scripts: kaartlagen uit OpenStreetMap, schuilplekken, nucleaire zones, basiskaart, routepakketten, bronnenronde
site/        Astro-site: website op / en de offline web-app op /app/
  worker/    kleine Cloudflare Worker: basiskaart uit R2 (met Range-aanvragen) en de beheeromgeving /beheer/
launcher/    startprogramma in Go: lokale webserver voor de download en de USB-stick, ook als hotspot
apps/        schil voor iOS en Android rond de gebouwde site: zie docs/apps.md
docs/        metingen en documentatie; nazicht van bijdragen via /beheer/: zie docs/beheer.md
```

## Lokaal draaien

```bash
cd site && npm install && npm run build && npx wrangler dev
```

De basiskaart staat niet in git. Maak ze met de pijplijn (zie [pipeline/README.md](pipeline/README.md)) en zet ze lokaal in R2:

```bash
npx wrangler r2 object put planb72-pakketten/be/basis.pmtiles --file public/data/be/basis.pmtiles --local
```

## Publiceren

Met de hand, in `site/` na `npm run build`:

```bash
npm run publiceren
```

Dat neemt eerst de stijl- en scriptbestanden van de vorige versies mee (`scripts/vorige-assets.mjs`, 30 dagen), en rolt dan de site en de beheeromgeving uit. Gebruik niet alleen `wrangler deploy`: anders verschijnen pagina's van de vorige versie, uit de cache of de offline opslag, even zonder opmaak. De workflow `site.yml` doet hetzelfde.

## Regels die niet onderhandelbaar zijn

1. **Geen eigen medisch of technisch advies.** Elke inhoudelijke zin over gezondheid, water, straling of chemie komt uit een bron in het register. Praktische tips mogen gezond verstand of een eigen berekening zijn.
2. **Alleen erkende bronnen**, samen op de pagina Bronnen, met de licentie bij kaarten en naslagwerken.
3. **Twee paar ogen** op alles wat levens raakt, waarvan één met vakkennis.
4. **Offline is de norm.** De app laadt niets van andere servers, behalve het statistiekscript van Nvivio (afgedwongen met een Content-Security-Policy).
5. **Lezen zonder account, zonder reclame en zonder cookies.** Alleen wie teksten wil verbeteren kan een account maken, op een apart adres (zie [docs/bijdragen.md](docs/bijdragen.md)). Alleen anonieme, cookieloze bezoekersstatistiek via [Nvivio](https://nvivio.com).

## Licenties

- Code: [AGPL-3.0](LICENSE).
- Eigen teksten en illustraties: CC BY-NC-SA 4.0 (niet-commercieel, gelijk delen), met voorbehoud tegen het trainen van AI. Zie [LICENSE-INHOUD.md](LICENSE-INHOUD.md).
- Overgenomen inhoud behoudt de licentie van de bron (zie `data/bronnen/register.json`).
- Kaartdata © OpenStreetMap-bijdragers, ODbL.
