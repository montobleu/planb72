# PlanB72 startprogramma

Een minuscule lokale webserver (± 5 MB, alleen Go-standaardbibliotheek) die de
PlanB72-site serveert. Browsers mogen grote kaartbestanden (PMTiles) om
veiligheidsredenen niet rechtstreeks van schijf lezen; via `http://127.0.0.1`
wel, inclusief Range-aanvragen. Eén bestand per besturingssysteem, geen
installatie, geen beheerdersrechten. Het programma luistert standaard alleen op
het eigen toestel en schrijft niets naar schijf (geen logs, geen IP-adressen),
behalve de pakketten die je zelf met `--pakketten` ophaalt en, alleen als je dat
met `--berichten-bewaren` vraagt, de berichten van het baken.

## Gebruik

Zet het startprogramma op de USB-stick naast de map met de site:

```
PlanB72/
├── planb72/                      <- de site (met index.html)
├── programma/                    <- de startprogramma's voor alle systemen
├── start-windows.bat
├── start-mac.command
├── start-linux.sh                <- ook Raspberry Pi en FreeBSD
├── LEESMIJ.txt
└── planb72-pakketten.json        <- je keuze van de website (optioneel)
```

`./bundel.sh` maakt dit als `dist/planb72-computer.zip`. De startbestanden kiezen zelf het programma voor de
processor. Dubbelklik op het bestand voor jouw systeem (Linux: `sh start-linux.sh`). PlanB72 opent in de browser. Sluit
het venster (of druk op Ctrl+C) om te stoppen.

De map met de site wordt gezocht in deze volgorde: `--map`, een map `planb72`
naast het programma, een map `site` naast het programma, de map van het
programma zelf (als daar `index.html` staat). Binnen een macOS `.app` wordt ook
naast de `.app` gezocht.

## Opties

| Optie | Betekenis |
|---|---|
| `--map <pad>` | map met de site |
| `--poort <n>` | poort (standaard 7272; als die bezet is de volgende vrije) |
| `--hotspot` | baken: luister op alle netwerkinterfaces, toon de LAN-adressen en een QR-code, en zet groepschat en prikbord aan |
| `--berichten-bewaren <bestand>` | met `--hotspot`: bewaar de berichten in dit bestand, zodat ze een herstart overleven (standaard alleen in het geheugen) |
| `--geen-browser` | open de browser niet automatisch |
| `--pakketten <manifest>` | haal eerst de pakketten uit dit manifest op naar `<site>/data/`, start daarna zoals gewoonlijk |
| `--bron-toestaan <host>` | extra toegestane downloadbron naast `planb72.org` (spiegel of testomgeving); herhaalbaar of komma-gescheiden |
| `--alleen-ophalen` | met `--pakketten`: alleen ophalen en stoppen, niet starten (foutcode 1 als iets mislukte) |
| `--help` | hulp (NL/EN) |

Let op: met `--hotspot` kan iedereen op hetzelfde netwerk de site en alle berichten lezen.

## Baken: de site en berichten delen

```
planb72-start --hotspot
```

Zet eerst een netwerk op: de wifi van een router (ook zonder internet), de mobiele
hotspot van Windows, internetdeling op macOS, een hotspot van NetworkManager op
Linux, of de hotspot van een telefoon waarmee de computer verbonden is. Start
daarna het programma. Het toont de adressen (het waarschijnlijkste eerst, VPN
laatst) en een QR-code naar `http://<adres>:7272/app/nabij/`. Wie op hetzelfde
netwerk zit, opent dat adres, leest de hele bibliotheek en gebruikt de groepschat
en het prikbord. Vraagt de firewall van de computer toestemming voor inkomende
verbindingen, sta die toe voor het netwerk waarop je het baken gebruikt.

- **Beheerder** is wie de pagina op de computer zelf opent, via `http://127.0.0.1:7272`.
  Die mag elk bericht verwijderen en alles wissen. Anderen verwijderen alleen hun eigen berichten.
- **Limieten**: 1.000 tekens per bericht, 300 chatberichten, 200 briefjes (15 per toestel),
  10 berichten na elkaar en daarna 20 per minuut per IP-adres, 250 open verbindingen (10 per toestel).
  Is een lijst vol, dan valt het oudste bericht weg.
- **Bewaren** doet het programma alleen met `--berichten-bewaren berichten.json`. Dat bestand mag niet in
  de map met de site staan, bevat geen IP-adressen en is alleen leesbaar voor de eigen gebruiker.
- **Beveiliging**: het verkeer is niet versleuteld en namen zijn niet gecontroleerd. De dienst weigert
  aanvragen van andere websites (Origin, Sec-Fetch-Site) en onder vreemde namen (Host, tegen DNS-rebinding).
  Zie `docs/nabij.md`.

## Pakketten ophalen

Op de website (planb72.org/download/) kies je welke kaarten en gegevens je
offline wilt hebben. De website maakt daarvan een manifest,
`planb72-pakketten.json`. Leg dat naast het startbestand: het programma haalt bij de start op wat nog
ontbreekt. Of geef het zelf op:

```
planb72-start --pakketten planb72-pakketten.json
```

Het startprogramma haalt de bestanden op naar `<site>/data/` (dezelfde map die
het anders serveert, of `--map`), toont per bestand en in totaal hoeveel MB
binnen is, en start daarna PlanB72 zoals gewoonlijk. Met `--alleen-ophalen`
stopt het na het ophalen. Het gebruikte manifest komt in
`<site>/data/pakketten.json`, zodat te zien is wat er lokaal staat (zie
`docs/downloaden.md`).

- Bestanden die al bestaan met de juiste grootte (en sha256) worden overgeslagen.
- Een download gaat eerst naar `<bestand>.deel`. Na Ctrl+C, een netwerkfout of
  een lege batterij hervat de volgende keer vanaf waar het bleef (Range-aanvraag).
- Na afloop worden grootte en sha256 gecontroleerd; klopt iets niet, dan wordt
  het deel weggegooid en meldt de samenvatting dat bestand als mislukt.
- Veiligheid: alleen paden binnen `data/` (geen `..`, geen absolute paden) en
  alleen `https://planb72.org` of een subdomein. Een spiegel of testomgeving
  moet je zelf toestaan, bv. `--bron-toestaan planb72.bram-664.workers.dev`.
  Doorverwijzingen naar andere hosts worden niet gevolgd.

## Bouwen

```
./build.sh
```

Bouwt met `CGO_ENABLED=0 -trimpath -ldflags "-s -w"` naar `dist/` voor
linux amd64, arm64, arm (ARMv6, dus elke Raspberry Pi met een 32-bits systeem), 386 en riscv64, freebsd amd64,
mac amd64/arm64 en windows amd64, 386 en arm64, en meldt de groottes. `proef.sh <startbestand>` start een klein pakket zoals een gebruiker dat
doet, met een spatie in de mapnaam, en haalt een kaart op via een keuzebestand. `.github/workflows/startprogramma.yml` draait die proef bij
elke wijziging op Windows (Intel en ARM), macOS, Linux (Intel en ARM) en in QEMU op ARMv6 en ARMv7 (32-bits Raspberry Pi). Alleen
gebouwd, nog nooit gestart: Linux 386 en riscv64, FreeBSD, Mac met Intel, Windows 386. Testen: `go vet ./... && go test -race ./...`.
`testdata/qr.json` is de gedeelde referentie met de QR-generator van de website
(`site/src/lib/qr.ts`); bijwerken met `MAAK=1 node --test tests/nabij-qr-go.test.ts` in `site/`.

## Ondertekenen

TODO — nog niet gedaan; zonder ondertekening tonen macOS en Windows een waarschuwing.

- [ ] **macOS**: ondertekenen met een Apple Developer ID (`codesign --options runtime`),
      notariseren (`xcrun notarytool submit --wait`) en `stapler staple`.
      Een kale binary kan niet gestapled worden: lever hem dan in een `.zip`/`.dmg`
      of in een `.app`-bundel. Tot die tijd: rechtsklik > Open, of
      `xattr -d com.apple.quarantine <bestand>`.
- [ ] **Windows**: gratis code signing via [SignPath Foundation](https://signpath.org/)
      voor open-sourceprojecten (aanvraag, daarna ondertekenen in CI).
- [ ] Linux: geen ondertekening nodig; eventueel een detached GPG-handtekening en
      checksums publiceren.
