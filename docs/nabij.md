# Nabij: berichten en delen zonder internet

`/app/nabij/` biedt drie wegen, van veel naar weinig techniek:

| Weg | Wat nodig is | Waar het zit |
| --- | --- | --- |
| **Baken**: groepschat, prikbord en de hele site | computer met het startprogramma (`--hotspot`) | `launcher/nabij.go`, `site/src/lib/nabij-groep.ts` |
| **Koppelen**: twee of enkele toestellen rechtstreeks | PlanB72 open op beide toestellen, zelfde netwerk | `site/src/lib/nabij-p2p.ts`, `nabij-signaal.ts`, `nabij-berichten.ts` |
| **QR-code met tekst** | scherm of papier, en een camera | `site/src/lib/qr.ts`, `qr-lezen.ts` |

De bediening staat in `site/src/lib/nabij-pagina.ts`, de teksten in `site/src/i18n/tools/nabij.ts`.

## Baken

Het startprogramma serveert met `--hotspot` de site op alle interfaces en zet `/api/nabij/` aan. De pagina
vraagt `/api/nabij/status` alleen op als ze via `http:` geopend is; op de website en in de app gebeurt dat dus nooit.

| Aanvraag | Doel |
| --- | --- |
| `GET status` | staat de dienst aan, ben ik beheerder, welke adressen (alleen voor de beheerder) |
| `GET stroom` | Server-Sent Events: `begin` met alles, daarna `bericht`, `weg`, `leeg`, `aanwezig` |
| `POST bericht` | `{naam, tekst, sleutel, rubriek?, plaats?}`; zonder rubriek is het groepschat |
| `POST naam` | naam voor de aanwezigheidslijst, met de sessie uit `begin` |
| `POST wis` | `{id, sleutel}`: eigen bericht; de beheerder mag elk bericht |
| `POST leeg` | alles wissen, alleen de beheerder |

### Beveiligingsmodel

Iedereen op het netwerk mag lezen en schrijven; dat is de bedoeling en staat op de pagina. Wat de dienst tegenhoudt:

- **Andere websites (CSRF).** Elke POST moet een `Origin` hebben die gelijk is aan het eigen adres, en
  `application/json` als type. `Sec-Fetch-Site` mag niet `cross-site` of `same-site` zijn. Er zijn geen CORS-koppen.
- **DNS-rebinding.** De `Host`-header moet een IP-adres, `localhost` of de naam van de computer zijn. Een vreemde
  website die haar naam naar dit adres laat wijzen, heeft haar eigen naam in die header.
- **Beheer** vraagt zowel een aanvraag vanaf de computer zelf (loopback) als een lokale `Host`. Via het
  netwerkadres is niemand beheerder, ook de eigenaar niet. Berichten van de computer zelf krijgen het merk "baken";
  een ander kan dat merk niet namaken.
- **HTML.** De server bewaart tekst; de pagina zet alles via `textContent`. Stuurtekens en tekens die de leesrichting
  omkeren, worden weggehaald. Het startprogramma stuurt hetzelfde inhoudsbeleid (CSP) als `public/_headers`, zonder
  de bezoekersstatistiek: op een baken zonder internet zou dat script de andere scripts laten wachten. Een Go-test
  bewaakt dat beide gelijk blijven.
- **Overlast.** Limieten per IP-adres en in totaal (zie `launcher/README.md`). IP-adressen staan alleen in het geheugen.

Wat het niet doet: versleutelen (gewoon http) en namen controleren.

### Geen beveiligd adres

Op `http://192.168.x.x:7272` is er geen *secure context*. Dan ontbreken: service worker, `crypto.subtle`,
`crypto.randomUUID`, `navigator.clipboard`, `mediaDevices` (camera), gps, kompas en wake lock. De pagina gebruikt daar
`crypto.getRandomValues` en `execCommand('copy')`, en leest een QR-code uit een foto. Op `http://127.0.0.1` werkt alles.

## Koppelen (WebRTC zonder server)

1. Toestel A maakt een aanbod en toont het als QR-code en tekst.
2. Toestel B leest het en toont een antwoord.
3. Toestel A leest het antwoord. Daarna is er een datakanaal, versleuteld met DTLS.

Er is geen STUN of TURN (`iceServers: []`), dus er gaat niets naar buiten. De koppelcode (`pb1.` + base64url) bevat alleen
ufrag, wachtwoord, vingerafdruk en adressen: ongeveer 90 tot 130 bytes in plaats van 700 tekens SDP. De ontvanger bouwt
de SDP zelf op uit gecontroleerde velden. De code zit in een link naar `/app/nabij/`, zodat ook de gewone camera ze
kan openen. Wordt een antwoord zo geopend, dan geeft het nieuwe tabblad het via `BroadcastChannel` door aan het tabblad
dat wacht. Omdat de codes van scherm tot scherm gaan, weet je met wie je koppelt; de vingerafdruk zit in de code.

Bij meer dan twee toestellen geeft elk toestel tekst, posities en notities door aan zijn andere koppelingen (het toestel in
het midden leest dus mee). Bestanden gaan alleen rechtstreeks, tot 10 MB, en pas nadat de ontvanger ze aanvaardt.

### Wanneer lukt het, wanneer niet

Browsers verbergen het echte netwerkadres: in de code staat dan een willekeurige naam als `ef0c2af4-….local`, die het andere
toestel via mDNS (multicast) moet opzoeken. Volgens
[het IETF-ontwerp](https://www.ietf.org/archive/id/draft-ietf-mmusic-mdns-ice-candidates-03.html) volstaat het dat één van
beide kanten de naam van de ander kan vinden: de andere kant leert het adres uit het eerste pakket.

| Situatie | Resultaat |
| --- | --- |
| Zelfde wifi of hotspot, multicast toegelaten | lukt; mDNS opzoeken kan enkele seconden duren |
| Multicast geblokkeerd, toestellen mogen wel met elkaar praten | lukt alleen als minstens één code een echt adres bevat |
| Toestellen van elkaar gescheiden (*client isolation*: gastnetwerk, hotel, school, soms een telefoonhotspot) | lukt niet, ook niet met een echt adres; het baken evenmin |
| Verschillende subnetten of VLAN's, of een VPN op een van beide | lukt meestal niet |
| Geen enkel netwerk (vliegtuigstand) | geen adressen; de pagina meldt dat er geen netwerk is |

**Echt adres.** Chrome geeft het echte adres zodra de site toestemming heeft voor de camera of microfoon; Safari doet dat
van oudsher zolang de camera aanstaat. Wie de uitnodiging met de camera leest, heeft die toestemming al, en de camera blijft
daarom aan tot het antwoord gemaakt is. Voor wie met tekst werkt, is er de knop "Opnieuw met het echte adres", met uitleg.

**Lang wachten op het antwoord.** Het tweede toestel begint te zoeken voor het eerste het antwoord gelezen heeft. Een
`failed` in die fase telt daarom niet als mislukt.

**Toestemming voor het lokale netwerk.** macOS en iOS kunnen vragen of de browser toestellen op het lokale netwerk mag
zoeken; het registreren van de mDNS-naam kan die vraag uitlokken
([webrtc-pc 3109](https://lists.w3.org/Archives/Public/public-webrtc-logs/2026May/0065.html)). Weigeren betekent dat koppelen
niet lukt. Chrome werkt aan een eigen toestemming voor WebRTC naar het lokale netwerk
([blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/CDy8LAs-DoA)); of en wanneer die komt, is niet bevestigd.

**Achtergrond.** Een telefoon bevriest een pagina met het scherm uit en de verbinding valt weg. De pagina houdt het scherm aan
zolang er een koppeling is (uit te zetten), en waarschuwt voor je ze sluit.

## QR-codes voor andere onderdelen

`qrSvg(tekst, { niveau, rand, titel, klasse })` in `site/src/lib/qr.ts` geeft een veilige SVG als tekst, altijd zwart op wit met
witte rand. Hou tekst voor telefooncamera's onder ongeveer 660 bytes. Lezen: `leesMetCamera` en `leesUitFoto` in
`qr-lezen.ts`. Die gebruiken `BarcodeDetector` waar die bestaat en anders het pakket `qr` (MIT of Apache-2.0, verenigbaar met
AGPL-3.0), dat pas geladen wordt als het nodig is.

## Wat er niet is

Bluetooth, wifi direct en een telefoon als baken vragen een aparte app; een website kan dat niet.

## Testen

```
cd launcher && go vet ./... && go test -race ./...
cd site && node --test tests/qr.test.ts tests/nabij.test.ts tests/nabij-qr-go.test.ts
```

In de browser: het startprogramma met `--hotspot` op de gebouwde site, met één venster op `127.0.0.1` en één op het
netwerkadres (dat laatste is het geval zonder beveiligd adres). Voor koppelen: twee browsercontexten en de codes als
tekst. Let op: de offline-stand van de ontwikkelaarstools en van Playwright blokkeert in Chrome ook WebRTC naar het
lokale netwerk. Stop daarom de webserver in plaats van die stand te gebruiken.

Nog te proberen op echte toestellen: zie de lijst onderaan.

- iPhone en iPad (Safari en als app op het beginscherm), met en zonder cameratoestemming.
- De hotspot van een iPhone en van enkele Android-telefoons: mogen verbonden toestellen met elkaar praten?
- Android zonder internet: BarcodeDetector kan daar ontbreken tot de browser hem ophaalt; de pagina valt dan terug op de eigen lezer.
- Windows: de QR-code in de oude console, en de vraag van de firewall.
