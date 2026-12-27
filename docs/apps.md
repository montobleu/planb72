# Apps voor iOS en Android

De apps tonen dezelfde pagina's als de webapp, in een schil met [Capacitor](https://capacitorjs.com). De gidsen, het zoeken en de noodnummers zitten in de app. Kaarten, kaartlagen, routes en naslagwerken downloadt iemand zelf naar de opslag van de app. Daarna werkt alles zonder internet.

Stand op 27 december 2026: beide projecten bouwen, ook als release. De offline werking is nagekeken in de iOS Simulator (iOS 26.5) en in een Android-emulator (Android 17). Nog niet geprobeerd op een echt toestel. Niets is ondertekend of ingediend.

Inhoud: [bouwen](#bouwen) · [hoe het werkt](#hoe-het-werkt) · [testen](#testen) · [wat de eigenaar zelf moet doen](#wat-de-eigenaar-zelf-moet-doen) · [App Store](#app-store) · [Google Play](#google-play) · [privacy](#privacyverklaringen) · [licenties](#agpl-en-de-app-store) · [open punten](#open-punten)

## Bouwen

Nodig: Node 22 of later, Xcode 26 of later voor iOS, en Android Studio (met SDK 37) voor Android. Capacitor zelf vraagt Node 24; dat komt mee met `npm ci`.

```bash
cd site && npm ci && npm run build
```

```bash
cd apps && npm ci && npm run sync
```

`npm run sync` maakt `apps/www/` uit `site/dist` en zet het in beide projecten. Doe dat na elke wijziging aan de site. Daarna:

| | iOS | Android |
|---|---|---|
| Openen | `apps/ios/App/App.xcodeproj` in Xcode | `apps/android` in Android Studio |
| Testversie | kies een simulator, Run | `./gradlew assembleDebug` |
| Release | Product > Archive | `./gradlew bundleRelease` |

Gradle heeft Java 21 nodig. Android Studio brengt die mee:

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
```

Andere opdrachten in `apps/`: `npm run controle` (types en tests) en `npm run iconen` (iconen opnieuw maken als het logo verandert).

### Adres van de downloads

De app downloadt van het adres in `bron` van `data/catalogus.json`. Nu is dat `https://planb72.bram-664.workers.dev`. Een ander adres geef je mee bij het bouwen:

```bash
PB72_WEB=https://voorbeeld.org npm run sync
```

**Kies het definitieve adres vóór de eerste indiening.** Een geïnstalleerde app blijft het adres gebruiken waarmee ze gebouwd is. Verandert het later, dan moet het oude adres blijven werken tot iedereen een nieuwe versie heeft.

### Versienummers

Het versienummer staat op drie plaatsen, en een test kijkt of ze gelijk zijn: `apps/package.json`, `MARKETING_VERSION` in het Xcode-project en `versionName` in `apps/android/app/build.gradle`. Verhoog bij elke indiening ook het buildnummer: `CURRENT_PROJECT_VERSION` (iOS) en `versionCode` (Android).

## Hoe het werkt

```
apps/
  scripts/www.mjs    maakt www/ uit site/dist: de lijst KERNBESTANDEN van de service worker, plus de catalogus
  schil/             eerste script op elke pagina: verbindt de webapp met de native kant
  ios/App/App/       Swift; de eigen code staat in PlanB72/
  android/app/       Java, in org.planb72.app
  tests/             tests van www.mjs; toestel/ bevat testscripts voor een toestel of simulator
```

- **Inhoud.** Ongeveer 2000 bestanden, 32 MB, in vier talen. Zonder website, `beheer`, `bijdragen` en bezoekersstatistiek. De service worker draait niet in de apps.
- **Afspraak met de webapp.** De schil zet `pb72Schil` klaar, beschreven in `site/src/lib/schil.ts`. Bestaat die, dan bewaart de webapp niets in de browser maar in de app. De keuze per land of pakket is dezelfde als op de website (`keuzehulp.ts`).
- **Eigen server in de app.** Elke aanvraag van een pagina gaat naar `Server.swift` of `Server.java`. Die zoekt `/data/…` eerst in de opslag van de app, dan in de bundel, en pas dan op de website.
- **Grote bestanden.** Kaarten en naslagwerken worden in stukken gelezen (`?van=…&tot=…`), nooit in hun geheel.
- **Downloads.** Ze gaan rechtstreeks naar de schijf en hervatten na een pauze, een wegvallend netwerk of het afsluiten van de app. Een bestand telt pas mee als de grootte klopt, en de controlesom als de catalogus die geeft. Voor routepakketten staat er nog geen controlesom in de catalogus.
  - iOS: een achtergrondsessie van het systeem (`URLSession`).
  - Android 14 en later: een taak die de gebruiker startte (`JobService`). Android 8 tot 13: een dienst op de voorgrond.
- **Opslag.** iOS: *Application Support*, buiten de reservekopie. Android: `no_backup`. De app verwijderen verwijdert ook de downloads.
- **Geen extra plug-ins en geen Google-diensten.** Locatie komt van de gps van het toestel en werkt dus zonder netwerk.

### Toestemmingen

De app vraagt pas iets als iemand de functie gebruikt. De uitleg bestaat in vier talen: op iOS in het venster van het systeem (`<taal>.lproj/InfoPlist.strings`), op Android in een eigen venster vooraf (`schil/teksten.ts`).

| Toestemming | Waarvoor | Zonder |
|---|---|---|
| Locatie, tijdens gebruik | kaart, route, dichtstbij, coördinaten | zelf een plaats kiezen |
| Camera | QR-code lezen, lamp laten knipperen | code typen, scherm als lamp |
| Lokaal netwerk (iOS, Android 17) | Nabij | Nabij werkt niet, de rest wel |

De app vraagt geen toestemming voor meldingen. Op Android 13 en later is de melding van een lopende download daardoor niet zichtbaar in de statusbalk; de download loopt gewoon door.

## Testen

```bash
cd apps && npm run controle
```

De testscripts in `apps/tests/toestel/` draaien in de debugversie en schrijven regels met `PROEF goed` of `PROEF FOUT`:

| Script | Wat |
|---|---|
| `online.js` | downloaden, pauzeren, hervatten, controlesom, in stukken lezen, foutmeldingen |
| `afgesloten.js` | twee keer starten; sluit de app af na de eerste keer |
| `groot.js` | zet 122 MB klaar, om met de hand het scherm of het netwerk uit te zetten |
| `offline.js` | gidsen, zoeken in vier talen, kaart, lagen, route, Wikipedia, locatie, noodnummers |

Draai eerst `online.js` en `afgesloten.js`, want `offline.js` gebruikt wat die ophalen.

**Android**, met een toestel of emulator aan `adb`:

```bash
node tests/toestel/android.mjs online.js
```

```bash
adb shell cmd connectivity airplane-mode enable
```

```bash
node tests/toestel/android.mjs offline.js
```

**iOS.** De simulator deelt het netwerk van de Mac en heeft geen vliegtuigstand. De debugversie kent daarom drie omgevingsvariabelen, die niet in een release zitten:

- `PB72_PROEF`: volledig pad van een testscript;
- `PB72_WEB`: ander adres voor downloads; `https://localhost:9` antwoordt nooit;
- `PB72_OFFLINE=1`: de pagina's krijgen te horen dat er geen verbinding is.

```bash
SIMCTL_CHILD_PB72_PROEF="$PWD/tests/toestel/offline.js" SIMCTL_CHILD_PB72_WEB=https://localhost:9 SIMCTL_CHILD_PB72_OFFLINE=1 xcrun simctl launch --console-pty booted org.planb72.app
```

Nagekeken op 27 december 2026: alle scripts op beide systemen, op Android in echte vliegtuigstand. Ook met de hand: afdrukken, delen, een pakket per land downloaden terwijl je naar een andere pagina gaat (Android), een bestand bewaren, en downloaden met het scherm uit en een netwerk dat wegvalt (Android).

Nog te doen op echte toestellen: camera en QR-code, lamp, kompas, Nabij tussen twee telefoons, bestanden van meer dan 2 GB, downloaden in de achtergrond op een iPhone, en een ouder Android-toestel (8 tot 13).

## Wat de eigenaar zelf moet doen

Accounts, sleutels, voorwaarden en indienen kan niemand anders doen. In deze volgorde:

1. **Beslis onder welke naam** de apps verschijnen: een persoon of een organisatie. Dat bepaalt de naam in de winkel en, bij Google, of de testperiode hieronder geldt.
2. **Beslis over de licentie**, zie [AGPL en de App Store](#agpl-en-de-app-store).
3. **Beslis over het adres** van de downloads en over de appnaam `org.planb72.app`. De appnaam kan na publicatie nooit meer veranderen.
4. **Zet een privacypagina online.** Beide winkels vragen een openbaar adres. De tekst staat [hieronder](#tekst-voor-de-privacypagina).
5. **Maak een account** bij het [Apple Developer Program](https://developer.apple.com/programs/) (jaarlijkse bijdrage) en bij [Google Play Console](https://play.google.com/console) (eenmalige bijdrage). Beide controleren je identiteit; een organisatie heeft daarvoor doorgaans een D-U-N-S-nummer nodig.
6. **Geef je handelaarsstatus op** voor de Europese Digital Services Act. Apple vraagt [die verklaring](https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements/) van iedereen; zonder verklaring staat de app niet in de Europese App Store. Apple beoordeelt dit niet voor jou. Van een handelaar worden adres, telefoon en e-mail openbaar getoond.
7. **Maak de sleutels** en bewaar ze buiten de repo, met een reservekopie.
8. **Probeer de app op echte toestellen**, met de lijst hierboven.
9. **Dien in.**

## App Store

Sinds 28 april 2026 aanvaardt Apple alleen apps die met [Xcode 26 of later](https://developer.apple.com/support/upcoming-requirements/) gebouwd zijn. Kijk op die pagina voor de volgende datum.

1. Open het project in Xcode. Kies bij *Signing & Capabilities* je team en laat *Automatically manage signing* aan. Xcode maakt dan zelf certificaat en profiel. Het teamnummer komt in `project.pbxproj`; dat is geen geheim, een `.p12` of `.mobileprovision` wel.
2. Maak in [App Store Connect](https://appstoreconnect.apple.com) een app met bundle-id `org.planb72.app`, hoofdtaal Nederlands, en voeg Frans, Duits en Engels toe.
3. Product > Archive, dan *Distribute App*. Test eerst via TestFlight.
4. Vul in: beschrijving, trefwoorden, schermafbeeldingen (iPhone en iPad), ondersteuningsadres, privacyadres, categorie (*Naslag* past het best), leeftijdsvragen en privacy.
5. Versleuteling: de app gebruikt alleen HTTPS en de versleuteling van het systeem en de WebView. `ITSAppUsesNonExemptEncryption` staat daarom op `false`.

Waar de beoordeling op kan letten:

- **Meer dan een website (richtlijn 4.2).** Schrijf in de nota voor de beoordelaar dat de app volledig zonder internet werkt, met eigen opslag, downloads in de achtergrond, gps, afdrukken en delen. Laat hem dat proberen in vliegtuigstand.
- **Medische inhoud (1.4.1).** De bronnen staan onder elke gids. Vermeld dat de app geen diagnose stelt en geen hulpdienst vervangt.
- **Giften (3.2.2).** De apps bevatten geen knop om geld te geven. Laat dat zo, of lees eerst de regels van Apple.
- **Downloads.** Een kaart of naslagwerk is inhoud, geen programmacode. De app downloadt geen uitvoerbare code.

Voorstel voor de nota:

> PlanB72 is a free, open-source emergency guide that works without internet. No account is needed. To test: open the app, switch on Airplane Mode and browse the guides, search and emergency numbers. To test maps: go online, open More > Settings and package, choose a small country (for example Luxembourg) and download it, then switch on Airplane Mode and open Map.

## Google Play

Nieuwe apps moeten [Android 16 (API 36) of hoger](https://developer.android.com/google/play/requirements/target-sdk) als doel hebben. Dit project staat op 37.

1. Maak een uploadsleutel. Kies zelf een sterk wachtwoord en bewaar bestand en wachtwoord op twee plaatsen:

   ```bash
   keytool -genkeypair -v -keystore ~/planb72-upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```

2. Maak `apps/android/keystore.properties`. Git negeert dit bestand; commit het nooit.

   ```
   storeFile=/volledig/pad/planb72-upload.jks
   storePassword=…
   keyAlias=upload
   keyPassword=…
   ```

3. `./gradlew bundleRelease` maakt `app/build/outputs/bundle/release/app-release.aab`. Zonder `keystore.properties` is die niet ondertekend.
4. Maak de app in Play Console: standaardtaal Nederlands, gratis, en laat *Play App Signing* aan. Google bewaart dan de echte sleutel; een verloren uploadsleutel is te vervangen.
5. Vul *App-content* in: privacyadres, geen advertenties, geen aanmelding nodig, doelgroep, leeftijdsvragen, [gegevensveiligheid](#privacyverklaringen) en de verklaring over gezondheidsapps (de app geeft eerstehulpinformatie en bewaart een medische kaart op het toestel).
6. Voeg beschrijving, schermafbeeldingen en het icoon toe (`apps/winkel/icoon-google-play.png`), en een omslagbeeld van 1024 bij 500.
7. **Testperiode.** Een persoonlijk account van na 13 november 2023 moet eerst [een gesloten test met minstens 12 testers, 14 dagen na elkaar](https://support.google.com/googleplay/android-developer/answer/14151465) doen. Volgens Google geldt dit niet voor organisaties. Plan dit in.
8. Dien in, bij voorkeur met een gefaseerde uitrol.

**Buiten Google Play**, bijvoorbeeld een APK op de website of F-Droid: Google voert in 2027 wereldwijd [controle van ontwikkelaars](https://developer.android.com/developer-verification) in, ook voor apps buiten Play. De naam `org.planb72.app` moet dan aan een gecontroleerde ontwikkelaar gekoppeld zijn, anders is installeren omslachtig.

## Privacyverklaringen

De apps meten niets, hebben geen account en geen advertenties. Notities, noodplan, medische kaart, locatie en camerabeelden gaan niet naar PlanB72. Er zijn vier momenten waarop er iets naar buiten gaat:

1. **Downloads.** De app vraagt een bestand aan de server van PlanB72 (bij Cloudflare). Die ziet zoals elke webserver het IP-adres en welk bestand gevraagd wordt.
2. **Kaart zonder pakket, met verbinding.** Dan komen stukken van de kaart van dezelfde server.
3. **Nabij.** Berichten gaan rechtstreeks naar het andere toestel, zonder server.
4. **Een plek melden op de kaart.** De app opent een ingevuld formulier op GitHub in de browser. Pas als iemand daar zelf verstuurt, wordt de melding openbaar, met de naam van zijn GitHub-account.

| Winkel | Vraag | Antwoord |
|---|---|---|
| Apple | App-privacy | *Data Not Collected* |
| Apple | Tracking | nee; staat ook in `PrivacyInfo.xcprivacy` |
| Google | Verzamelt of deelt de app gegevens? | nee |
| Google | Versleuteld tijdens verzending? | ja, HTTPS |
| Google | Advertentie-id | nee |

Deze antwoorden kloppen alleen zolang de server IP-adressen niet langer bewaart dan nodig om een aanvraag af te handelen. In `site/wrangler.jsonc` staan logboeken nu uit (`observability`). **Kijk vóór het indienen na of dat bij Cloudflare zelf ook zo is.** Komt er later een functie bij die zelf iets verstuurt, pas dan eerst de verklaringen aan.

Reservekopie: op Android gaan notities en medische kaart niet naar de cloud, wel mee bij een rechtstreekse overzetting naar een nieuw toestel. Op iOS zitten ze in de reservekopie die iemand zelf aanzet.

### Tekst voor de privacypagina

> De app PlanB72 verzamelt geen persoonsgegevens. Er is geen account, geen reclame en geen meting van gebruik. Wat je invult, zoals notities, je noodplan en je medische kaart, blijft op je toestel. Je locatie wordt alleen op je toestel gebruikt, en alleen als je dat toestaat. De camera dient om een QR-code te lezen of de lamp te bedienen; beelden worden niet bewaard. Als je een kaart of naslagwerk downloadt, ontvangt onze server je IP-adres en de naam van het bestand om het te kunnen leveren. Met Nabij wissel je berichten rechtstreeks uit met een ander toestel, zonder onze server. Meld je een plek op de kaart, dan opent de app een formulier op GitHub; wat je daar verstuurt, is openbaar. Verwijder je de app, dan verdwijnen alle gegevens van je toestel. Vragen: [contactadres van de eigenaar].

Laat deze tekst nalezen en vertalen voor hij online gaat.

## AGPL en de App Store

Dit is geen juridisch advies.

**Het probleem.** De code valt onder AGPL-3.0. Die licentie verbiedt extra beperkingen voor wie de app krijgt. De voorwaarden van de App Store leggen wel beperkingen op. De Free Software Foundation vond de GPL daarom [onverenigbaar met de App Store](https://www.computerworld.com/article/1347653/gplv2-blocks-vlc-from-apple-s-app-store.html), en VLC verdween er in 2011 door een klacht van een medeauteur. Google Play geeft dit probleem in de praktijk niet, want daar kan iemand de app ook buiten de winkel installeren.

**Waarom het hier toch kan.** Een licentie bindt wie de code van een ander krijgt, niet de rechthebbende zelf. Wie alle rechten heeft, mag de app zelf in de App Store zetten en de code tegelijk onder AGPL aanbieden. Volgens de git-geschiedenis komen alle commits tot nu van `BramG` en `NVIVIO`. Kijk na dat alle rechten bij dezelfde persoon of organisatie liggen.

**Wat verandert met de eerste bijdrage van iemand anders.** Die persoon houdt de rechten op zijn code. Zonder regeling kan hij de app uit de App Store laten halen. Kies vóór je een externe codebijdrage aanvaardt één van deze twee:

1. **Een uitzondering in de licentie** (AGPL artikel 7, extra toestemming). Voorstel, na te lezen door een jurist:

   > As an additional permission under section 7 of the GNU AGPL version 3, the copyright holders permit you to distribute this program through an application store, even if the terms of that store impose restrictions that conflict with this license, provided that the complete corresponding source code is available to every recipient under this license, without those restrictions.

2. **Een akkoord van elke bijdrager** (CLA) dat de eigenaar de code ook in de App Store mag verspreiden.

`CONTRIBUTING.md` en `LICENSE` zeggen hier nu niets over. Aan de licentie is niets veranderd; dat beslist de eigenaar.

**De inhoud**

| Wat | Licentie | Aandachtspunt |
|---|---|---|
| Teksten van PlanB72 | CC BY-NC-SA 4.0 | De app moet gratis blijven. Ook bijdragen aan teksten blijven van hun auteur: neem ze mee in de regeling. |
| Kaartdata | ODbL | Vermelding van OpenStreetMap staat op de kaart. |
| Wikipedia (download) | CC BY-SA | Zit niet in de app, komt op verzoek van de gebruiker binnen, met bronvermelding. |
| Bibliotheken in de app | MIT, BSD, Apache 2.0, OFL | Verenigbaar met beide winkels. |

Creative Commons verbiedt technische maatregelen die de rechten beperken, en Apple beveiligt elke app. De teksten staan ook vrij op de website; vermeld dat op de pagina *Over*. Vermeld in de winkels ook waar de broncode staat. De repo moet dan openbaar zijn, of de broncode moet op een andere manier beschikbaar zijn voor elke gebruiker.

## Open punten

- **Notities, noodplan en medische kaart** staan in de opslag van de WebView, net als op de website. Een systeem kan die in uitzonderlijke gevallen wissen. Een eigen bestand in de app zou veiliger zijn.
- **Controlesommen** voor routepakketten ontbreken in de catalogus. De app kijkt daar alleen de grootte na.
- **De lijst van de bibliotheek** zit in de app. Een nieuwe versie van Wikipedia verschijnt daar pas na een update van de app; de pakketkeuze volgt de catalogus wel meteen.
- **Schermafbeeldingen en winkelteksten** in vier talen zijn nog te maken.
