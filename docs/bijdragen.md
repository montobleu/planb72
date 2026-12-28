# Bijdragen: voorstellen, nazicht en geschiedenis

Onder `/bijdragen/` kan iedereen een tekst van PlanB72 verbeteren. Elk voorstel wordt nagekeken door andere mensen en daarna aanvaard door een beheerder. Wat er vroeger stond, blijft altijd te lezen, zonder bewaartermijn.

Dit staat naast het beheer via GitHub ([beheer.md](beheer.md)), dat blijft werken voor pull requests en issues.

## In het kort

1. Iemand past een tekst aan in een visuele tekstbewerker, met of zonder account, en vermeldt een bron.
2. Een automatische controle zonder AI kijkt naar bron, getallen, telefoonnummers, doseringen, links, lengte en de regels van de [schrijfwijzer](schrijfwijzer.md). Fouten houden het voorstel tegen, de rest ziet de nakijker.
3. Een of twee nakijkers keuren goed, volgens [nazicht.md](nazicht.md). Een nakijker kan Claude om advies vragen; dat telt nooit als goedkeuring.
4. Een beheerder aanvaardt. De tekst wordt een nieuwe versie in de geschiedenis.
5. Een beheerder draait `scripts/bijdragen-ophalen.mjs`. Dat zet de aanvaarde teksten in git, een commit per voorstel. Pas na een gewone uitrol staan ze online.

## Architectuur

| Deel | Waar |
| --- | --- |
| Schermen (vier talen; beheer alleen Nederlands) | `site/src/pages/[...taal]/bijdragen/`, `site/src/layouts/Bijdragen.astro`, `site/public/bijdragen/` |
| Woorden | `site/public/bijdragen/woorden.js` |
| Ontleden, vergelijken, samenvoegen, automatische controle | `site/public/bijdragen/tekst.js` (gedeeld door browser, Worker en scripts) |
| Visuele tekstbewerker | `site/src/tekstbewerker/`, gebouwd tot `site/public/bijdragen/editor.js` |
| Hashketen | `site/public/bijdragen/keten.js` |
| API | `site/worker/bijdragen/` |
| Rechten, drempels, tellen van goedkeuringen | `site/worker/bijdragen/rechten.js` |
| Databank (Cloudflare D1, binding `BIJDRAGEN`) | `site/migraties/` |
| Scripts | `site/scripts/geschiedenis-vullen.mjs`, `bijdragen-ophalen.mjs`, `beheerder-uitnodigen.mjs`, `logboek-exporteren.mjs` |

Alles draait op de aparte Worker `planb72-beheer`. De publieke site laadt een statistiekscript en krijgt dus nooit een aangemelde sessie; ze stuurt `/bijdragen/` alleen door. De links "Verbeter deze tekst" en "Geschiedenis" onder elke tekst verschijnen alleen op de website met verbinding, niet offline en niet vanaf een USB-stick.

### Onveranderlijk

`versies`, `logboek`, `voorstel_versies`, `nazichten`, `adviezen` en `publicaties` kunnen niet gewijzigd of gewist worden. Triggers in de databank weigeren `UPDATE`, `DELETE` en `INSERT OR REPLACE`, ook voor een fout in onze eigen code. Elke versie en elke logregel bevat de hash van de vorige. Wie met volledige toegang tot Cloudflare toch iets wijzigt, breekt de keten, en dat valt op bij het narekenen of bij het vergelijken met een oudere kopie.

De tabellen verwijzen naar mensen met een willekeurige sleutel. Alleen `gebruikers` kent de schuilnaam. Wist iemand een account, dan verdwijnt de naam daar en staat overal "verwijderde gebruiker".

## Rangen

| Rang | Hoe | Mag, bovenop de vorige |
| --- | --- | --- |
| Lezer | geen account | lezen, een voorstel indienen zonder account |
| Bijdrager | account | voorstellen opvolgen en lezen, reageren, misbruik melden, een rang aanvragen |
| Ervaren bijdrager | vanzelf na 10 aanvaarde voorstellen en 30 dagen | meer open voorstellen, andere voorstellen op de nieuwste tekst zetten |
| Nakijker | aanvraag of benoeming | goedkeuren of wijzigingen vragen, Claude om advies vragen |
| Deskundige | aanvraag of benoeming, met bevestigd vakgebied | telt als deskundige voor dat vakgebied |
| Moderator | aanvraag of benoeming | voorstellen weigeren of verbergen, meldingen afhandelen, waarschuwen, hoogstens 30 dagen blokkeren (alleen lagere rangen), logboek lezen |
| Beheerder | benoeming of uitnodiging | aanvaarden, rechtstreeks terugdraaien, benoemen en intrekken, onbeperkt blokkeren, bijzondere verdienste geven, instellingen, volledige kopie |

De tabel in code is `RECHTEN` in `rechten.js`; de Worker gaat elk recht bij elke aanvraag na. Er blijft altijd minstens één beheerder over. Niemand verhoogt de eigen rang of beoordeelt een eigen voorstel.

Een beheerder mag een voorstel van iemand anders zelf goedkeuren en daarna aanvaarden. Een eigen voorstel kan een beheerder pas aanvaarden als anderen het goedgekeurd hebben. Rechtstreeks terugdraaien naar een oudere versie kan zonder nazicht; dat staat altijd in het logboek. Bij kritieke teksten is er dan nog altijd een tweede persoon nodig. Zolang er te weinig nakijkers of deskundigen zijn, blijven zulke voorstellen wachten. De drempels staan in het beheer onder Instellingen; verlaag ze alleen bewust, de reden komt in het logboek.

Onderscheidingen worden vanzelf toegekend volgens vaste regels (`site/worker/bijdragen/onderscheidingen.js`). Alleen aanvaard werk telt.

## Aanmelden en veiligheid

- **Passkeys**, zonder wachtwoord en zonder e-mail. De Worker controleert de handtekening zelf met WebCrypto (`webauthn.js`). Vingerafdruk, gezicht of pincode is verplicht. Elke uitdaging werkt één keer, vijf minuten, in één browser.
- **Acht herstelcodes** voor wie een passkey verliest. In de databank staat alleen de hash.
- **Sessie** in een cookie met `HttpOnly`, `Secure`, `SameSite=Strict` en het voorvoegsel `__Host-`: 14 dagen, voor moderators en beheerders 12 uur. Gevoelige handelingen vragen de passkey opnieuw als dat langer dan 10 minuten geleden is.
- **Schrijven** kan alleen vanaf de eigen pagina: eigen kop, juiste `Origin`, JSON.
- **Voorgestelde tekst** wordt altijd als tekst getoond, nooit als HTML. HTML, vreemde links en verborgen tekens worden geweigerd. Bij het publiceren gebeurt dat nog eens met een echte Markdown-lezer. De pagina's dwingen een strikte Content-Security-Policy en Trusted Types af. De enige toegelaten policy, `ProseMirrorClipboard`, dient om geplakte tekst te ontleden in een los document; daarvan blijft alleen over wat het schema van de tekstbewerker toelaat.
- **Snelheidslimiet** zonder IP-adres in de databank: een hash met een willekeurig zout dat de volgende dag verdwijnt, en daarnaast de Rate Limiting van Cloudflare.

Wat dit niet oplost: iemand kan zonder account een voorstel indienen en het daarna met een nakijkersaccount goedkeuren. Dat is niet te zien, omdat we niets over naamloze indieners bewaren. Daarom beslist altijd nog een beheerder.

## Instellen, stap voor stap

**Stand op 27 december 2026:** stap 1 tot 4 zijn gedaan: de databank `planb72-bijdragen` bestaat (opslag in de EU), de tabellen staan erin en de geschiedenis uit git is ingelezen. Stap 5 en 7 tot 9 zijn aan de eigenaar. Zet je alles opnieuw op, doe het dan in deze volgorde; met een onbestaand `database_id` in `site/wrangler.jsonc` mislukt elke uitrol.

**De hostnaam is `beheer.planb72.org`** (sinds 28 december 2026, vóór het eerste account). Passkeys zijn aan de hostnaam gebonden. Verhuist de Worker later naar een ander adres, dan werken bestaande passkeys niet meer: iedereen moet zich dan één keer met een herstelcode aanmelden en een nieuwe passkey maken. Pas bij een andere hostnaam `BEHEER_URL`, `BEHEER_HOST` en `routes` aan. Het adres op workers.dev stuurt alleen door. `SITE_URL` (bij `env.beheer`) is het adres van de publieke site.

Alle commando's in `site/`, na `npm ci`:

1. Maak de databank, met opslag in de EU:

   ```bash
   npx wrangler d1 create planb72-bijdragen --jurisdiction eu --env beheer
   ```

2. Zet het getoonde `database_id` in `site/wrangler.jsonc` onder `env.beheer` (`d1_databases`). Dit nummer is geen geheim.

3. Maak de tabellen:

   ```bash
   npx wrangler d1 migrations apply BIJDRAGEN --remote --env beheer
   ```

4. Vul de geschiedenis vanuit git (eerst kijken met `--proef`):

   ```bash
   node scripts/geschiedenis-vullen.mjs --remote
   ```

5. Optioneel, voor het advies van Claude: het secret `ANTHROPIC_API_KEY`, zie [beheer.md](beheer.md). Is het al ingesteld voor het GitHub-beheer, dan hoeft er niets.

6. Voeg de branch samen en rol uit (of `npm run build && npx wrangler deploy --env beheer`).

7. Nodig de eerste beheerder uit. De link werkt één keer, 24 uur lang, en staat alleen op je scherm:

   ```bash
   node scripts/beheerder-uitnodigen.mjs --remote --adres https://beheer.planb72.org
   ```

8. Bewaar je herstelcodes en voeg een passkey op een tweede toestel toe (Mijn profiel).

9. Nodig een tweede beheerder uit. Zo sluit een verloren toestel je niet buiten.

## Dagelijks gebruik

**Aanvaarde teksten publiceren**, met een schone werkmap:

```bash
node scripts/bijdragen-ophalen.mjs --remote --proef
```

```bash
node scripts/bijdragen-ophalen.mjs --remote
```

Het script voegt samen met wijzigingen die intussen in git gebeurden, draait `pipeline/controleer_inhoud.py` en maakt per voorstel een commit met de schuilnaam. Het pusht niet. Een Nederlandse tekst en haar vertalingen gaan samen of niet: wijzigt een getal in het Nederlands, dan wacht de publicatie tot de vertalingen hetzelfde getal hebben. Het script meldt welke groep wacht en waarom. In het beheer staat onder Wachtrij wat nog niet online is en welke vertalingen nagekeken moeten worden.

**Teksten die je rechtstreeks in git wijzigt**, komen in de geschiedenis als je `geschiedenis-vullen.mjs` opnieuw draait. Doe dat na elke grotere wijziging: anders werken bijdragers op een oude tekst. Opnieuw draaien kan geen kwaad.

**Kaartpunten** (ziekenhuizen, apotheken, kranen, schuilplekken …) lopen langs dezelfde weg als teksten: voorstellen, twee goedkeuringen, aanvaarden, geschiedenis. Noodnummers (`data/landen/`) en code lopen via GitHub.

- Schermen: `/bijdragen/plekken/` (kaart en lijst) en `/bijdragen/plek/` (verbeteren, als gesloten melden, toevoegen). Vanaf de kaart in de app gaat een link rechtstreeks naar de plek.
- Een plek heet in de databank `plekken/<land>/<laag>/<id op de kaart>`; de inhoud is JSON in vaste volgorde (`public/bijdragen/plek.js`). Pas bij het eerste voorstel legt de Worker vast wat er op de kaart stond.
- De kaart zelf is de pagina `/punt/` van planb72.org, als kader in de schermen. Ze geeft alleen coördinaten en gegevens van plekken door. Alleen `https://beheer.planb72.org` mag haar insluiten (`public/_headers`).
- Bij een kaartpunt vraagt Claude geen advies.
- `node scripts/bijdragen-ophalen.mjs` zet aanvaarde plekken in `data/eigen/<land>/<laag>.json`. Na een uitrol staan ze op de kaart: `/data/eigen.json` past ze toe op de kaartlagen, ook op die in R2 (`src/lib/eigen.ts`).

## Kopie van het logboek

Maak regelmatig een kopie buiten Cloudflare, bijvoorbeeld elke maand:

```bash
node scripts/logboek-exporteren.mjs --remote --naar ~/planb72-kopie
```

Dat geeft een bestand in JSON Lines met alle versies, voorstellen, nazichten en logregels, zonder namen, en rekent de keten na. Een beheerder kan hetzelfde doen in het beheer onder Logboek; op het gratis abonnement van Workers is de rekentijd daarvoor te krap en gebruik je het script. Een oude kopie vergelijken met de databank van nu:

```bash
node scripts/logboek-exporteren.mjs --remote --controleer ~/planb72-kopie/<bestand>.jsonl
```

Een volledige back-up met accounts (bewaar die versleuteld, er staan schuilnamen en publieke sleutels in):

```bash
npx wrangler d1 export BIJDRAGEN --remote --env beheer --output planb72-volledig.sql
```

D1 kan daarnaast zelf terug in de tijd (Time Travel); hoe ver hangt af van het Cloudflare-abonnement.

## Als iets wettelijk weg moet

Normaal wordt niets gewist: een moderator verbergt een voorstel, en alleen moderators zien het dan nog. Moet een tekst echt verdwijnen (persoonsgegevens, onwettige inhoud), dan kan dat alleen bewust en met de hand:

1. Maak een kopie van het logboek.
2. Verwijder in de D1-console de trigger van de tabel, vervang de inhoud van die ene rij door een vermelding zoals "verwijderd op vraag van ..., datum", en zet de trigger terug (`site/migraties/0001_bijdragen.sql`).
3. De hash van die rij klopt daarna niet meer. Dat is de bedoeling: het narekenen toont precies welke rij aangepast is. Noteer het in `docs/` met datum en reden.

Een schuilnaam in git-commits kan niet weg zonder de geschiedenis van de repository te herschrijven. Bij het maken van een account staat dat er uitdrukkelijk bij.

## Lokaal testen

```bash
npm run build
npx wrangler d1 migrations apply BIJDRAGEN --local --config tests/bijdragen/wrangler.lokaal.jsonc
node scripts/geschiedenis-vullen.mjs --local --config tests/bijdragen/wrangler.lokaal.jsonc
node scripts/beheerder-uitnodigen.mjs --local --config tests/bijdragen/wrangler.lokaal.jsonc --adres http://localhost:8831
npx wrangler dev --local --config tests/bijdragen/wrangler.lokaal.jsonc --port 8831
```

## De tekstbewerker

De bewerker toont de tekst zoals ze op de site staat, met knoppen voor koppen, vet, links, lijsten en tabellen. Hij is gemaakt met [ProseMirror](https://prosemirror.net/) (MIT) en wordt alleen op `/bijdragen/bewerken/` geladen.

- `npm run build` en `npm run dev` bouwen hem vanzelf. Alleen de bewerker: `node scripts/tekstbewerker-bouwen.mjs`. Het resultaat en de lijst met licenties staan niet in git.
- `schema.js` bepaalt welke opmaak bestaat. Plakken uit Word of een website valt terug op die opmaak.
- `markdown.js` leest en schrijft Markdown. Een blok dat je niet aanraakt, blijft letter voor letter gelijk, zodat het verschil alleen toont wat je wijzigde. `tests/tekstbewerker.test.ts` controleert dat voor elke tekst in `src/content/`.
- Opmaak die de bewerker niet kent, blijft letterlijk staan en is te wijzigen via de knop Markdown.
- Een niet-ingediende wijziging wordt bewaard op het toestel zelf (localStorage).

## Tests

`node --test tests/tekstbewerker.test.ts tests/bijdragen/*.test.ts`. De tekstbewerker in een echte Chrome, zonder server: `node tests/bijdragen/editor.e2e.mjs` (met `--safari` in WebKit). De hele keten in een echte Chrome met virtuele passkeys: `node tests/bijdragen/keten.e2e.mjs` (na `npm run build`; met `--beelden <map>` ook schermafbeeldingen).
