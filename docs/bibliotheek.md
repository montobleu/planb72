# Bibliotheek: naslagwerken offline

`/app/bibliotheek/` zet Wikipedia en andere open naslagwerken op het toestel van de gebruiker. Daarna werkt zoeken en lezen zonder internet. De inhoud komt uit ZIM-bestanden van [Kiwix en openZIM](https://library.kiwix.org/).

## Hoe het in elkaar zit

| Onderdeel | Bestand |
| --- | --- |
| Catalogus (48 pakketten) | `data/bibliotheek.json`, gemaakt door `pipeline/bibliotheek.py` |
| Doorgeven via planb72.org | `site/worker/zim.js`, aangeroepen in `site/worker/index.js` |
| Opslag, adressen, types | `site/src/lib/bibliotheek.ts` |
| Downloaden (worker) | `site/src/lib/bibliotheek-download.worker.ts`, `sha256.ts` |
| ZIM-lezer (worker) | `site/src/lib/bibliotheek.worker.ts`, `zim.ts`, `xz.ts`, en `fzstd` (MIT) |
| Artikels tonen | `site/src/lib/bibliotheek-artikel.ts`, `donkerkleur.ts` |
| Pagina en teksten | `site/src/lib/bibliotheek-pagina.ts`, `site/src/i18n/tools/bibliotheek.ts` |
| Tests | `site/tests/bibliotheek.test.ts`, `site/tests/zim-doorgeven.test.ts` |

### Doorgeven

De app laadt niets van andere servers. Een download gaat daarom naar `/data/zim/<bestand>` op planb72.org, en de Worker haalt het bij Kiwix. Kiwix ziet zo niet wie iets ophaalt.

- Alleen bestanden uit de catalogus, en de versie net daarvoor (`vorige`), zodat een begonnen download na een nieuwe catalogus nog afgemaakt kan worden.
- Er gaan geen kopregels van de bezoeker mee.
- De Worker volgt alleen doorverwijzingen naar vier vaste spiegels, met exact hetzelfde pad. Antwoordt er een niet of fout, dan probeert hij de volgende.
- `Range` werkt, en `Content-Range` moet kloppen met de grootte in de catalogus.
- Staat het bestand in R2 (`env.PAKKETTEN`) onder `zim/<bestand>` met de juiste grootte, dan komt het daar vandaan. Dat is niet nodig, wel sneller en onafhankelijk van Kiwix.

Bestanden boven 8 GB krijgen `extern: true`. De app verwijst dan naar Kiwix, en de gebruiker opent het bestand van schijf.

### Downloaden

Het bestand komt in het eigen bestandssysteem van de browser (OPFS), map `bibliotheek`: `<bestand>.zim` en `<bestand>.json`. Dat tweede bestand houdt om de 16 MB bij hoeveel er veilig staat, samen met de tussenstand van de SHA-256. Na een onderbreking gaat de download daar verder. Op het einde moet de controlesom kloppen met de catalogus, anders wordt het bestand verwijderd. Een nieuwe versie komt naast de oude; de oude verdwijnt pas als de nieuwe klaar en gecontroleerd is.

De service worker laat `/data/zim/` ongemoeid: er komt niets van in de caches.

De download loopt alleen zolang de pagina open is. De browser wordt gevraagd de opslag te bewaren (`navigator.storage.persist()`); weigert hij, dan zegt de pagina dat.

### Eigen bestand

Een ZIM-bestand van schijf of USB-stick wordt rechtstreeks gelezen, zonder kopie. Bestanden die in delen geknipt zijn (`.zimaa`, `.zimab`) werken ook. Na het herladen van de pagina moet de gebruiker het bestand opnieuw kiezen: de browser geeft er geen blijvende toegang toe. Bladwijzers blijven werken, want ze hangen aan het kenmerk (UUID) in het bestand. Met Naar dit toestel kopiëren staat het bestand er blijvend.

### Artikels tonen

Een artikel wordt met `DOMParser` gelezen, wat niets uitvoert, en daarna knoop voor knoop overgezet naar een shadow root. Alleen elementen en attributen op de lijst in `bibliotheek-artikel.ts` komen mee. Scripts, frames, formulieren en gebeurtenisattributen dus niet. Afbeeldingen en stijlen komen uit het ZIM-bestand. Wat naar buiten wijst, wordt niet geladen. Voor het donkere schema krijgt elke vaste kleur een donkere tegenhanger met dezelfde tint.

### Wat iemand leest, blijft privé

De bezoekersstatistiek (Nvivio) stuurt het volledige adres van de pagina mee, ook het deel na `#`. Links naar artikels zijn `#/pakket/artikel`, maar de app haalt dat deel meteen uit de adresbalk en bewaart het in `history.state`. Een klein script in de pagina doet dat ook bij het laden, vóór de statistiek start. Kliks op het oorspronkelijke artikel bereiken de statistiek niet. Laat dat zo bij wijzigingen aan de route.

## Catalogus bijwerken

```
python3 pipeline/bibliotheek.py --controleer   # foutcode 1 als er nieuwere versies zijn
python3 pipeline/bibliotheek.py                # data/bibliotheek.json opnieuw maken
cd site && node --test tests/*.test.ts && npm run build
```

Kiwix maakt ongeveer om de paar maanden een nieuwe versie en verwijdert oude. Is een versie bij Kiwix weg en staat ze niet in R2, dan lukt de download niet meer tot de catalogus is bijgewerkt. Draai de controle daarom elke maand. Wie een oude versie heeft, ziet na een update van de app een knop Bijwerken; de oude versie blijft gewoon werken.

## Pakket toevoegen

1. Kijk de licentie na op de site van de bron zelf. Alleen wat iedereen vrij mag verspreiden komt in de catalogus.
2. Voeg een regel toe aan `PAKKETTEN` in `pipeline/bibliotheek.py`, met de pagina waar de licentie staat.
3. Maak de catalogus opnieuw. De Worker laat het bestand daarna vanzelf toe.

Bewust niet opgenomen, na controle (volledige lijst: `NIET` in `pipeline/bibliotheek.py`):

- De `zimgit`-verzamelingen (water, knopen, geneeskunde, voedsel, na een ramp): ze bevatten boeken zonder vrije licentie.
- MedlinePlus: bevat teksten van A.D.A.M. en ASHP die niet zonder toestemming doorgegeven mogen worden.
- trueprepper en TED: auteursrechtelijk beschermd of met eigen voorwaarden.

Een gebruiker kan zulke bestanden wel zelf bij Kiwix halen en als eigen bestand openen.

Scoutpedia en iFixit hebben een licentie die commercieel gebruik uitsluit (CC BY-NC-SA). Voor PlanB72 kan dat, zolang de site niets verkoopt.

## Grenzen

- Zoeken gaat over titels en doorverwijzingen, niet over de tekst van de artikels. De volledige tekstindex in ZIM-bestanden is een Xapian-databank; die lezen vraagt een grote extra bibliotheek (GPL, WebAssembly).
- Geluid en video worden niet getoond.
- Naslagwerken die alleen met eigen JavaScript werken, tonen enkel hun gewone HTML. Voor pdf-verzamelingen van het type `zimgit` maakt de app zelf een lijst.
- Een browser zonder OPFS, of een privévenster, kan niets bewaren. Een eigen bestand openen kan dan wel.
