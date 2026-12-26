# Vraag het de gidsen (/app/vraag/)

Iemand stelt een vraag in gewone taal en krijgt de best passende passages uit Wat nu, Eerste hulp en de gidsen, letterlijk en met een link naar de juiste kop. Alles gebeurt op het toestel. De vraag wordt niet verstuurd, niet bewaard en komt niet in de adresbalk.

Er zijn twee lagen. Laag 1 (zoeken) staat aan. Laag 2 (samenvatten door een taalmodel) is gebouwd en getest, maar staat **uit** omdat de antwoorden niet betrouwbaar genoeg zijn. De pagina zegt er niets over.

## Laag 1: zoeken

| Bestand (in `site/`) | Taak |
|---|---|
| `scripts/vraagindex.mjs` | na de build: per taal één index, `dist/[taal/]app/vraag/index.bin` |
| `src/lib/vraag/index.ts` | indexformaat, BM25 met velden, acute en gevoelige onderwerpen |
| `src/lib/vraag/taal.ts` | stopwoorden, stammen, samenstellingen (nl, de), tikfouten |
| `src/lib/vraag/woordenlijst.ts` | spreektaal naar gidswoorden, acute uitdrukkingen, gevoelige woorden |
| `src/lib/vraag/blokken.ts`, `pagina.ts` | passages uit de pagina's halen en tonen |
| `src/i18n/tools/vraag.ts` | teksten in vier talen |

**De index bevat geen tekst**, alleen per passage de pagina, de kop en welke blokken erbij horen, plus de woorden met hun gewicht. De tekst komt uit de pagina zelf, die al in de kern op het toestel staat. Daardoor is de index klein (230 tot 294 kB per taal, grens 1 MB) en is wat je leest altijd letterlijk de gids. `blokkenVan` staat twee keer (browser en bouwscript) en moet gelijk blijven.

De index staat in de app-map van zijn taal. `sw-manifest.mjs` en `sw-template.js` rekenen alles in die map al bij die taal, dus daar was geen wijziging nodig. Nagekeken op een toestel in het Nederlands: alleen de Nederlandse index staat in de cache.

**Acute woorden** ("ademt niet", "bloedt hard") tonen eerst een knop naar de juiste pagina. De eerste passage is dan altijd het begin van "Wat doen", ook als een later stuk beter scoort: eerst druk zetten, dan pas een knelverband.

**Niet gevonden.** Past niets goed genoeg, dan zegt de pagina dat het niet in de gidsen staat. Zwakke passages staan dan dichtgeklapt.

### Meting

`node tests/vraag/meet.mjs [-v]` vanuit `site/`, na een build. "Afstellen" is de set waarmee de zoeker verbeterd is. "Blind" zijn vragen die pas na het afstellen geschreven zijn.

| Taal | Afstellen: vragen | top 1 | top 3 | Blind: vragen | top 1 | top 3 |
|---|---|---|---|---|---|---|
| nl | 170 | 86 % | 96 % | 20 | 85 % | 95 % |
| fr | 64 | 95 % | 98 % | 8 | 63 % | 75 % |
| de | 64 | 97 % | 100 % | 8 | 63 % | 88 % |
| en | 64 | 91 % | 98 % | 8 | 75 % | 88 % |

Lees dit eerlijk: 90 % of meer geldt voor de afstelset. Op vragen die de zoeker nog nooit zag, is het minder. Blind is samen 39 van 44 (89 %), en in eerdere rondes met nieuwe vragen haalde het Nederlands 60 tot 75 % bij het eerste contact. Die vragen zijn daarna in de afstelset opgenomen. Na het vastzetten van de blinde set zijn nog enkele fouten hersteld die in schermbeelden opvielen; daardoor is ook de blinde set niet meer helemaal onaangeroerd. Acht vragen per taal is bovendien weinig.

Bekende grenzen:
- **Vragen buiten de gidsen** worden maar in ongeveer de helft van de gevallen herkend (nl 11 van 19, blind 0 van 2). De zoeker kijkt naar woorden, niet naar betekenis. Zo bestaan er geen pagina's over een epileptische aanval, koorts bij een baby of een uitgeslagen tand, maar komen er wel passages.
- Een woord met twee betekenissen geeft soms een vreemde passage lager in de lijst, zoals Duits "lagern" (bewaren, of een lichaamsdeel hoog leggen).

Nieuwe pagina of nieuwe term? Voeg een vraag toe aan `tests/vraag/vragen.mjs` en zo nodig een regel aan `woordenlijst.ts`, en meet opnieuw. `node --test tests/vraag.test.ts` bewaakt de grens van 90 % op de afstelset.

## Laag 2: samenvatten (uit)

### Waarom uit

Getest op 26 december 2026 in Chrome 159 met WebGPU op een Mac met M3, met 36 vragen (26 nl, 4 fr, 3 de, 3 en) en telkens de drie beste passages. Alle antwoorden zijn door Claude nagelezen, niet door een mens.

- **Qwen3.5 2B** (1,1 GB): onbruikbaar in het Nederlands. Verzonnen verbanden, herhalingen en onzin. Van de 36 antwoorden zijn er 34 gelezen; van een deel gingen de ruwe uitvoerbestanden verloren bij een herstart.
- **Gemma 4 E2B** (2,8 GB): beter, vaak bruikbaar in Frans en Engels, maar in het Nederlands niet te vertrouwen. Van de 26 Nederlandse antwoorden kwamen er 12 door de poort en de controle. Daarvan is ongeveer de helft fout, naast de vraag of krom.

| Vraag | Antwoord van het model | Wat eraan scheelt |
|---|---|---|
| is water uit de boiler drinkbaar | Gemma: "Je mag niet gebruik maken van water uit de verwarming of de boiler om te drinken, te koken of je te wassen." | De gids zegt dat het wel kan als het vat bij het drinkwatersysteem hoort. De controle keurde dit goed; alleen de poort hield het tegen. |
| hoe vaak moet ik mijn watervoorraad verversen | Gemma: "Je moet blikken op een koele, droge plaats bewaren." | Naast de vraag, maar goedgekeurd |
| mag ik kaarsen laten branden als ik ga slapen | Gemma: "Je mag kaarsen doven voor je gaat slapen." | Een verbod wordt een toelating |
| generator op het balkon zetten | Gemma: "Je kunt de generator altijd buiten gebruiken." | Zegt niet dat het niet mag |
| que mettre dans le sac d'évacuation | Gemma: "Mettez vos vêtements et vos chaussures dans un sac poubelle" | Advies na contact met een chemische stof |
| leidingen beschermen tegen vorst | Qwen: "Dek het bevroren deel af met steriel gaas." | Eerste hulp bij bevriezing, toegepast op waterleidingen |
| sos sein met zaklamp | Qwen: "door drie keer kort en drie keer lang te blazen" | Fout signaal |

De controle ziet verkeerde getallen, eenheden en verwijzingen, maar geen omgekeerde betekenis met de juiste woorden. In een noodgids is dat net de gevaarlijke fout. De passages zelf geven het antwoord al, en sneller.

### Wat er klaarstaat

- `src/lib/vraag/controle.ts`: de poort (`magSamenvatten`) en de controle (`keur`). Nooit een samenvatting bij acute vragen, eerste hulp, geneesmiddelen, vergiftiging, straling, chemisch, giftige planten, paddenstoelen of eetbaarheid. De poort kijkt naar de vraag, de pagina (alleen modules en scenario's op een lijst; al het nieuwe is standaard dicht) en de tekst van elke passage.
- `src/lib/vraag/laag2.ts` en `paneel.ts`, `src/i18n/tools/vraagmodel.ts`: downloaden per bestand met sha256, pauzeren en hervatten, verwijderen, samenvatten, label. Getest van begin tot eind met het kleinste model (Qwen3.5 0.8B), ook offline.
- `worker/index.js`: `/data/model/…` komt uit R2, met het juiste type voor code en wasm.
- `pipeline/model.py` en `pipeline/model.json`: de bestanden met vaste versie, grootte en sha256.

Met de schakelaar uit zit er niets van in de app.

### Aanzetten, als er ooit een beter model is

1. Voeg het model toe aan `BRONNEN` in `pipeline/model.py` en draai `python3 pipeline/model.py vastleggen <id>`. Alleen Apache- of MIT-licentie.
2. Stel de vragen opnieuw en laat iemand die de taal goed kent alle antwoorden lezen, met de passages ernaast.
3. Upload de bestanden uit `pipeline/out/model/sleutels.tsv` naar de R2-bucket `planb72-pakketten`, onder de sleutel in de eerste kolom.
4. Zet `LAAG2` in `src/lib/vraag/pagina.ts` op `true`. Test via een echt adres of `127.0.0.1`: WebLLM bewaart de wasm niet als het adres "localhost" bevat.

Zolang laag 2 uit staat, hoeft er niets geüpload te worden.

### Vergelijking van de mogelijkheden (december 2026)

| Mogelijkheid | Licentie | Zonder WebGPU | Bevinding |
|---|---|---|---|
| WebLLM 0.2.89 | Apache 2.0 | nee | gekozen: modellen voorgecompileerd, bestanden van eigen adres |
| transformers.js 4.3.2 met ONNX Runtime Web | Apache 2.0, MIT | ja, via wasm | zelfde modellen, grotere bestanden (2B: 1,4 GB) |
| wllama 4.1.0 | MIT | ja, CPU | 5 tot 15 tokens per seconde voor kleine modellen volgens een blog, zelf niet gemeten |
| Prompt- en Summarizer-API in Chrome | ingebouwd | niet van toepassing | geen Nederlands, alleen op een computer, 22 GB vrije schijfruimte |

| Model | Download | Grafisch geheugen | Licentie |
|---|---|---|---|
| Gemma 4 E2B q4f16 | 2,8 GB | 3,4 GB | Apache 2.0 |
| Ministral 3 3B | 1,9 GB | 2,9 GB | Apache 2.0, niet getest |
| Qwen3.5 2B q4f16 | 1,1 GB | 2,2 GB | Apache 2.0 |
| Qwen3.5 0.8B q4f16 | 0,45 GB | 1,6 GB | Apache 2.0 |

Eerdere versies van Gemma hadden eigen gebruiksvoorwaarden; Gemma 4 niet meer. Nagekeken op 26 december 2026 voor `google/gemma-4-E2B-it` en voor de gebruikte versie `mlc-ai/gemma-4-E2B-it-q4f16_1-MLC` (commit `633df598`): beide Apache 2.0.

Zonder WebGPU met halve precisie (`shader-f16`) verschijnt het paneel niet en blijven het de passages.

Bronnen: https://webllm.mlc.ai/docs/ · https://github.com/mlc-ai/web-llm · https://huggingface.co/docs/transformers.js/index · https://github.com/ngxson/wllama · https://localmode.dev/blog/three-llm-providers-one-api · https://developer.chrome.com/docs/ai/prompt-api · https://developer.chrome.com/docs/ai/summarizer-api · https://ai.google.dev/gemma/docs/gemma_4_license
