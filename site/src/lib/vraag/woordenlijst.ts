// Spreektaal, acute woorden en gevoelige onderwerpen voor /app/vraag/, per taal. Zie docs/vraag.md.
//
// SPREEKTAAL: 'wat iemand typt, of zo > woorden uit de gidsen'. Alle woorden van een uitdrukking moeten in de
//   vraag staan, in eender welke volgorde (stopwoorden als "niet" tellen hier wel mee). Een * is een voorvoegsel.
// ACUUT: zelfde vorm, met rechts de pagina die bovenaan komt. De volgorde is de voorrang: levensbedreigend eerst.
// GEVOELIG: woordbegin (zonder accenten) in de vraag of in een passage: dan nooit een samenvatting door een model.
import type { Taal } from '../../i18n/talen.ts';

export const SPREEKTAAL: Record<Taal, string> = {
  nl: `
    stroom weg, stroom uit, stroom valt, stroompanne, geen stroom, elektriciteit weg, geen elektriciteit, licht uit, blackout, black-out, stroom plat > stroomonderbreking stroomuitval
    zonder elektriciteit, zonder stroom, elektriciteit > stroom stroomonderbreking
    kraan niet, geen water, water weg, kraan, water afgesloten, waterleiding stuk > kraanwater drinkwater watertoevoer
    water bruin, water vuil, water smaakt, water stinkt > kraanwater drinkbaar troebel kookadvies
    slootwater, beekwater, rivierwater, vijverwater, plaswater > water beek vijver zuiveren koken
    drinkbaar, water schoon, water zuiver* > zuiveren drinkwater koken filteren
    bleekwater, javel, javelwater, chloor > huishoudbleekmiddel bleekmiddel chloor
    wc, plee, toilet, kak*, poep*, drol* > toilet noodtoilet doorspoelen
    maandverband, tampon*, ongesteld, regels > menstruatie
    pamper*, luier* > luiers
    diepvriezer, vriezer, diepvries, vriesvak > diepvries
    frigo, ijskast, koelkast > koelkast
    vlees, vis, kip, gehakt > vlees koelkast
    eten bewaren, eten bedorven, eten slecht, nog eten, nog goed > voedsel bewaren weggooien
    blikken, blikjes, conserven, hamster* > voorraad blik voedsel
    verwarming, chauffage, kachel > verwarming warm
    warm blijven, blijf warm > kou kleding warm
    te warm, heet, hittegolf > hitte koel
    gsm, mobiel, smartphone, telefoon > telefoon gsm
    geen bereik, geen signaal, geen netwerk > bereik netwerk gsm
    internet plat, internet weg, geen internet, wifi weg, internet niet > internet netwerk telecom gsm
    zender, radiozender, fm > radio frequenties
    alarm, sirene*, loeien > sirenes
    bloedt, bloeden, bloed > bloeding wonde
    pil*, pillen, medicijn*, medicament* > geneesmiddelen medicatie
    ingeslikt, gedronken product, opgegeten > ingeslikt vergiftiging
    bijna op, raakt op > opraakt voorraad
    flauw*, buiten westen, bewusteloos, van zijn stokje, niet wakker > bewusteloos bewusteloosheid flauwvallen
    reageert niet > bewusteloos reageert ademt
    reanim*, hartmassage, hartstilstand, mond op mond > reanimatie borstcompressies beademingen
    stikt, stikken, verslikt, stuk in keel > verslikking rugslagen
    verbrand, brandblaar, brandblaren, heet water, kokend water > brandwonde koelen
    spalk*, gebroken, breuk, been gebroken > breuk bot letsel
    verzwikt, verstuikt, omgeslagen, omgezwikt > verstuiking enkel letsel
    op hoofd, hoofd gestoten, hersenschudding > hoofdletsel klap hoofd
    bijensteek, wespensteek, gestoken, bij > bijen wespen steek allergische
    dikke keel, gezwollen keel, keel zwelt > zwelling allergische reactie
    scheve mond, mond scheef > beroerte mond
    pijn borst, hartaanval, druk borst > hartinfarct borst
    snee, sneetje, snijwond*, schaafwond, wondje, geschaafd > wonde wondverzorging reinigen spoelen
    bloedneus*, neus bloedt, neusbloed* > neusbloeding neus knijpen
    wonde rood, wonde warm, etter, pus, ontstoken > infectie wonde
    stroomschok, schok gekregen, geelektrocuteerd, onder stroom > elektrocutie stroom
    in water gevallen, zwembad, verdronken, verdrink* > verdrinking drenkeling
    vergif*, gif > vergiftiging giftige
    giftige lucht, giftige gassen, giftige dampen, ramen afplakken, afplakken, tape > chemische wolk ramen kleefband dicht
    paddenstoel*, zwam > paddenstoelen
    tenen gevoelloos, vingers gevoelloos, wit gevoelloos > bevriezing bevroren
    jodium*, jodiumpil > jodiumtabletten
    kernramp, kerncentrale, doel, tihange, tsjernobyl > nucleair ongeval kerncentrale
    atoombom, kernbom, nucleaire bom, kernoorlog, kernaanval > kernwapen ontploffing neerslag
    radioactie*, straling, fallout > radioactieve neerslag straling
    bom, bommen, raket*, drone*, bombardement, luchtaanval > luchtaanval raketten schuilen
    oorlog > oorlog
    giftige rook, chemische rook, gifwolk, fabriek, rookwolk > chemische wolk giftige stoffen schuilen
    kelder, schuilkelder, bunker > kelder schuilplek
    schuilplaats, schuilen > schuilplek
    ruikt gas, gaslucht, gasgeur, gas > gaslek gas
    co melder, co alarm, koolmonoxide > koolstofmonoxide co-melder
    water huis binnen, water stijgt, onder water, wateroverlast, zandzak* > overstroming water zandzakjes
    door water rijden, auto water > overstroming ondergelopen auto
    boom, bomen, takken > storm vallende takken
    bliksem*, donder, onweer > onweer bliksem
    vluchtrugzak, rugzak, noodtas, vluchttas, bug out > vluchttas noodpakket
    meenemen, neem mee, snel vertrekken, weg moet* > vertrek evacuatie vluchttas
    geld, cash, bankkaart, contant > cash
    hond, kat, huisdier*, poes, konijn > huisdieren dieren hond kat
    zuurstof, beademing* > thuiszuurstof toestellen
    insuline, suikerziekte, diabetes > insuline
    bang, angst*, schrik > angst bang geruststellen
    stress, piekeren, paniek, niet slapen, depress* > stress slapen veerkracht nerveus
    zonder tablet, zonder tv, verveel*, vervel* > spelletjes bezigheid
    kaartspel*, kaarten spelen, spelregels > kaartspelen
    school dicht, lesgeven, thuis les*, huiswerk > thuisonderwijs lesgeven
    noorden, windrichting, kompas > kompas richting noorden
    verdwaald, weg kwijt > verdwaald
    zaklamp, sein*, lampje > zaklamp licht morse
    kaars* > kaarsen
    generator, stroomgroep, aggregaat, noodstroom > generator
    frietketel, frituur*, frietpot, pan brand, vlam in pan > frituur pan brandend vet brand
    elkaar kwijt, afspreken, familie kwijt, terugvinden > ontmoetingspunt gezinsnoodplan
    leidingen vorst, bevroren leiding, leiding springt > leidingen vorst bevriezen
    oma, opa, bejaard*, ouderen > ouderen kwetsbare
    griep, virus, corona, epidemie, besmet* > besmettelijke ziekte pandemie griep
    walkietalkie, portofoon, bakkie > walkietalkies pmr446
    lift vast, lift > lift
    tafel kruipen, grond schudt, beving > aardbeving
    fornuis, kookvuur, gasvuur, campingvuur > koken kookvuur
    in keel, vast keel, blauw aangelopen, krijgt geen lucht > verslikking rugslagen buikstoten
    zijligging, op zij leggen > stabiele zijligging bewusteloosheid
    ijs op, zalf, blaren > brandwonde koelen
    praat raar, praat vreemd, arm hangt, gezicht hangt, warrig praten > beroerte spreken arm
    gebeten, bijt*, beet > bijtwonde beet
    splinter, glas in > voorwerp wonde
    rillen, bibberen, afgekoeld, ijskoud > onderkoeling
    defibrillator, aed, hartdefibrillator > aed reanimatie
    verversen, vervangen, hoe oud, vervaldatum, houdbaar* > houdbaarheid vervang
    filteren, zand houtskool, zeven > filteren water helder
    hoelang koken, water koken, bacterie* > koken zuiveren water
    lang houdbaar, zonder koelkast bewaren > voorraad koeling houdbaar
    vuilnis*, afval*, vuilbak*, vuilzak*, container, rommel > afval vuilniszakken
    vuile handen, zeep, handen > handen wassen
    douche*, wassen, haren wassen, zweet > wassen schoonmaken
    tandenpoetsen, tanden > tanden poetsen
    diarree, buikgriep, buikloop > diarree
    kleren wassen, was doen > wassen
    batterij*, oplader, laadkabel > batterijen powerbank
    zonnepaneel, zonnepanelen, zonnelader, zonne-energie > zonnelader powerbank
    poort, garagepoort, rolluik*, elektrische deur > elektrische deuren poorten
    lamp*, donker, geen licht, verlichting > licht zaklamp
    stroom terug, stroom weer aan > stroom terugkomt
    besparen, zuinig > besparen
    inschrijven, registreren, aanmelden > inschrijven
    nepnieuws, fake news, gerucht*, leugen*, propaganda > valse misleidende berichten desinformatie
    nieuws, informatie krijgen, op hoogte > radio officiele kanalen
    paard*, koe, koeien, schapen, vee, kippen > paarden vee
    vogel, papegaai, cavia, hamster, slang > dieren kooi
    vis, vissen, aquarium > aquariumvissen
    papieren, paspoort, identiteitskaart, diploma*, verzekering* > documenten kopie identiteitskaart
    schutter, schieten, schietpartij, terrorist*, aanslag, terreur*, gijzel*, messteker > geweld vermijden wegkomen
    metro*, ondergronds*, tunnel, parking > ondergrondse schuilplek metrostation
    ontploffing, explosie, knal, gasontploffing > explosie ontploffing
    raam, ramen, ruit*, glas > ramen
    muur, muren, inrichten > muren schuilplek
    hut, tent, tarp, zeil, onderdak, slapen buiten, overnachten > onderkomen beschutting
    adder, slang gebeten, slangenbeet > adder
    kwal*, zee > kwal kwallen
    rups*, jeuk, processie* > eikenprocessierups
    everzwijn*, zwijn > everzwijnen
    wolf, wolven > wolf
    planten, bessen > giftige planten bessen
    doof, dove, slechthorend*, stom > doof spreek moeilijk chat sms noodcentrale
    112, noodnummer, hulpdiensten, ambulance, brandweer, politie bellen > 112 bellen
    buitenland, vakantie > buitenland
    dagindeling, dagschema, routine, structuur > dagritme
    overleden, overlijden, dood, gestorven, verlies, rouw*, begrafenis > rouw verlies
    alleen, eenzaam > buren steun
    trapzaal, traphal, trappenhal, gang vol rook, rook > rook trappenhuis brand
    vuur, vlam*, brandt, in brand > brand
    brandblusser, blussen, blusdeken > blussen brand
    dak, dakpan*, weggewaaid, windhoos, tornado, orkaan, rukwind* > storm schade wind
    sneeuw*, ijzel*, glad, gladde, ingesneeuwd > sneeuw ijzel gladheid
    auto vast, gestrand, file > auto
    afstand meten, hoe ver, stappen tellen > afstand schatten
    kaart lezen, plattegrond, stafkaart, coordinaten, gps > kaart kompas coordinaten
    fluit*, spiegel, rookteken, noodsignaal > noodsignaal
    buren, buurt, samen, wijk > buren
    taken, wie doet wat > taken verdelen
    rolstoel, handicap, beperking, blind* > beperking
    dement*, alzheimer > dementie
    dialyse, nierpatient* > dialyse
    dokter, huisarts, apotheek*, voorschrift > zorgverlener geneesmiddelen
    zwanger*, borstvoeding > zwangerschap borstvoeding
    mondmasker*, quarantaine, isolatie > pandemie mondmasker
    terug naar huis, naar huis, terugkeren > terugkeren
    opvangcentrum, sporthal, opvang > opvangcentrum
    school, juf, leerkracht > school
    rekenen, lezen leren, schrijven leren > lessen
    dobbelsteen*, bordspel*, dammen, schaken > dobbelstenen bordspelen
    gezwollen, dik blauw, gekneusd, blauwe plek, kneuzing, val pijn > kneuzing breuk verstuiking letsel
    te lang zon, zonnesteek, zonneslag, suf zon > hitteslag zonneslag oververhitting
    oog, ogen > oog spoelen
    dorst, uitgedroogd, uitdroging > uitdroging drinken water
    paniekaanval, hyperventil*, flippen, huilen > paniek stress kalmeren
    reddingswerkers, tekens huizen, kruis op huis > reddingsteams markeringen gebouwen
    eten in huis, dagen eten, eten kopen, boodschappen, supermarkt > noodvoorraad voorraad voedsel
    boiler, regenton, waterbed, waterkoker > boiler water vinden
    riool*, afvoer, putje > riool
    benzine, diesel, tanken, brandstof > brandstof tank
    gasfles*, propaan, butaan > gasfles
    houtkachel, open haard, schoorsteen* > kachel schouw stoken
    deken*, slaapzak* > slaapzak dekens warm
    ongedierte, rat, ratten, muizen, vliegen > afval ongedierte
    schimmel, vochtig > verluchten schimmel
    hoofdpijn, misselijk, duizelig > hoofdpijn duizelig misselijk
    piep oren, oren > gehoor oren
    peuter*, kleuter*, tieners, puber* > kinderen leeftijd
    bezighouden, bezig houden, regendag > spelletjes bezigheden
    wiskunde, taal oefenen, oefeningen > lessen oefeningen
    kleren, jas, kledij > kleding lagen
    werk, kantoor > werk
    bericht achterlaten, briefje > briefje achterlaten
    code rood, code oranje, code geel, weerbericht > waarschuwingscodes kmi
    wind, windsnelheid > wind storm
    evacueren, evacuatie > evacuatie
    raadsel*, verhaal*, verhaaltje*, mop, moppen, liedje*, zingen > verhalen vertellen zingen
    put, waterput, bron > water vinden zuiveren put
    vervoersmand, mand, reismand > reismand wennen
    oude moeder, oude vader, bomma, bompa, oudere > ouderen
    nagel, vinger deur, vinger geklemd > kneuzing wonde
    noodcentrale, operator, wat zeggen > 112 vragen operator
    sterren, poolster, zon richting > richting zonder kompas sterren
    batterijradio, transistor*, nieuwsbericht* > radio batterijen
    eieren, ei, melk, kaas, boter, yoghurt > koelkast bewaren weggooien
    vriest, vorst, ijskoud huis > kou verwarming
    plunder*, inbraak, inbreker*, dief, diefstal > huis achterlaten sluit
    trein, bus, openbaar vervoer > trein tram bus
    sleutel*, deur sluiten, afsluiten > huis achterlaten sluit
    chlooroplossing, waterzuiveringstablet*, zuiveringstabletten > tabletten druppels water
    tuin, moestuin > moestuin
    besmet water, vervuild, chemische vervuiling > vervuiling water
    kinderwagen, baby, babytje > baby
    dagen binnen, hoe lang binnen > schuilen binnen blijven
    radiozender frequentie, frequentie, fm frequentie > frequenties
    zender amateur, radioamateur* > radioamateurs
    vals alarm, test sirene, sirenetest > sirenes proef
    vliegtuig zoeken, gevonden worden, zoeken mij > gevonden grond luchtsignalen
    dood lichaam, lijk > overlijden
  `,
  fr: `
    plus courant, pas courant, courant, coupure, panne courant, plus electricite, sans electricite, blackout, lumiere eteinte > panne electricite courant
    plus eau, robinet, eau coupee, pas eau > eau robinet distribution potable
    eau pluie, eau riviere, eau etang, eau sale > eau pluie purifier bouillir
    potable, purifi* > potable purifier bouillir desinfecter
    javel, chlore > javel chlore
    toilette*, wc, chasse, caca > toilettes chasse seau
    congelateur, congelo > congelateur
    frigo, refrigerateur > refrigerateur
    viande, poisson, poulet > viande congelateur refrigerateur
    encore bon, encore bonne, perime, manger encore > jeter conserver aliments
    chauffage, poele > chauffage froid chaleur
    au chaud, rester chaud > froid vetements chaleur
    canicule, trop chaud > chaleur canicule
    gsm, portable, telephone > telephone gsm
    pas reseau, plus reseau, pas signal > reseau gsm appeler
    plus internet, pas internet, wifi > internet reseau telecom
    sirene* > sirenes
    saign*, sang > hemorragie saignement plaie
    medicament*, pilule*, comprime* > medicaments
    avale, ingere, bu produit > intoxication avale
    respire plus, respire pas, massage cardiaque, arret cardiaque > reanimation respire compressions
    evanoui*, inconscient*, tombe pommes > inconscient inconscience
    etouff*, avale travers > etouffement claques dos
    brulure, brul*, eau bouillante > brulure refroidir
    casse, fractur* > fracture os
    foul*, entorse, tordu > entorse cheville
    pique, guepe*, abeille* > guepes abeilles piqure
    gorge gonfle* > allergique gonflement
    bouche travers, parle mal, visage tombe > avc bouche
    douleur poitrine, crise cardiaque > infarctus poitrine
    coupure doigt, ecorchure > plaie rincer
    decharge, electrocut*, choc electrique > electrocution courant
    noye*, noyade, piscine > noyade
    poison, toxique, empoison* > intoxication toxique
    champignon* > champignons
    doigts engourdis, doigts blancs, orteils > gelure gelures engelures froid
    iode, comprime iode > iode comprimes
    centrale, tchernobyl, accident nucleaire > nucleaire centrale accident
    bombe atomique, bombe nucleaire, arme nucleaire > arme nucleaire explosion retombees
    radioactif*, radiation* > radioactives retombees rayonnement
    bombe*, missile*, drone*, bombardement > attaque aerienne missiles abri
    fumee toxique, nuage toxique, usine > nuage chimique toxique
    cave, abri, bunker > cave abri
    sent gaz, odeur gaz, gaz > gaz fuite
    detecteur co, monoxyde > monoxyde carbone co
    eau monte, eau maison, inond* > inondation eau
    eclair*, foudre, orage > orage foudre
    sac evacuation, sac dos, sac urgence, sac fuite > sac evacuation kit
    emmener, emporter, partir vite > evacuation emporter
    argent, liquide, especes > argent liquide especes
    chien, chat, animaux, animal > animaux chien chat
    insuline, diabete > insuline
    peur, angoisse, anxie* > peur rassurer
    stress, dormir > stress dormir
    ennui*, jeux > jeux
    jeu cartes, jeux cartes > jeux cartes
    nord, boussole > nord boussole
    perdu > perdu egare
    lampe poche, lampe > lampe morse
    groupe electrogene, generateur > groupe electrogene generateur
    friteuse, huile feu, poele feu > friture huile feu casserole incendie
    tremblement terre, seisme > tremblement terre seisme
    grippe, virus, epidemie > pandemie maladie contagieuse
    charger > recharger charger batterie
    position laterale, pls, sur cote > position laterale securite inconscience
    glace sur, pommade, cloque* > brulure refroidir
    mordu*, morsure*, mord > morsure plaie
    defibrillateur, dea > dea defibrillateur reanimation
    parle bizarre, bras pend, visage pend > avc bras parler
    frisson*, grelott*, gele > hypothermie
    echarde, eclat verre > objet plaie
    combien temps bouillir, bouillir, bacterie* > bouillir eau purifier
    filtrer, filtre > filtrer eau
    renouveler, remplacer, date peremption > conservation remplacez
    poubelle*, ordures, dechet*, detritus > dechets sacs
    laver mains, savon > laver mains
    douche, laver > laver nettoyer
    dents > dents
    diarrhee, gastro > diarrhee
    regles, serviette hygienique, tampon* > menstruations
    couche*, lange* > langes
    pile*, batterie, chargeur > piles batterie externe
    panneau solaire, solaire > chargeur solaire batterie externe
    ascenseur, portail, porte garage > ascenseurs portails electriques
    bougie* > bougies
    lampe*, noir, eclairage > lumiere lampe
    inscrire, inscription, enregistrer > inscrire
    fausse nouvelle*, fake news, rumeur*, mensonge* > faux trompeurs desinformation
    radio, nouvelles, information* > radio canaux officiels
    cheval, chevaux, vache*, mouton*, poule* > chevaux betail
    poisson rouge, aquarium > poissons aquarium
    papiers, passeport, carte identite, assurance* > documents copie identite
    tireur, fusillade, terroriste*, attentat, prise otage* > violence eviter echapper
    metro, souterrain, parking > souterrain metro
    explosion, detonation > explosion
    fenetre*, vitre*, verre > fenetres
    cabane, tente, bache, dormir dehors, construire abri > abri types
    vipere, serpent > vipere
    meduse* > meduses
    chenille* > chenille processionnaire
    plante*, baie* > plantes baies toxiques
    sourd*, malentendant* > sourdes malentendantes sms
    112, ambulance, pompiers, numero urgence, secours > 112 appelez
    deces, mort, decede, deuil, enterrement > deuil perte
    routine, horaire journee > rythme journee
    cage escalier, escalier, fumee > fumee cage escalier incendie
    feu, flamme*, brule > incendie feu
    extincteur, eteindre > eteindre incendie
    toit, tuile*, vent, tornade, ouragan > tempete vent
    neige, verglas > neige verglas
    distance > distance estimer
    carte, coordonnees, gps > carte coordonnees
    helicoptere > helicoptere bras
    sifflet, miroir > signal detresse
    voisin*, quartier > voisins
    handicap*, fauteuil roulant, aveugle > handicap
    dialyse > dialyse
    medecin, pharmacie, ordonnance > medicaments
    enceinte, allaite* > grossesse allaitement
    ecole, enseigner, cours > ecole enseigner
    retour maison, rentrer > retour
    centre accueil, hebergement > accueil centre
    bebe lait, biberon > bebes lait
    cuisiner, rechaud > cuisiner rechaud
    provision*, reserve, conserve* > reserve nourriture
    talkie* > talkies walkies
    kit, trousse > kit urgence
    gonfle, bleu, contusion, bleus > contusion fracture entorse
    trop soleil, coup soleil > insolation coup chaleur
    oeil, yeux > oeil rincer
    soif, deshydrat* > deshydratation boire
    panique, hypervent*, pleure* > panique stress
    sauveteurs, marques maisons > equipes sauvetage marquages
    courses, supermarche, nourriture maison > reserve urgence nourriture
    boiler, chauffe eau > boiler eau trouver
    egout*, evacuation bouchee > egouts
    essence, diesel, carburant > carburant
    bonbonne, propane, butane > bonbonne gaz
    couverture, sac couchage > sac couchage couvertures
    maux tete, nausee*, vertige* > maux tete vertiges nausees
    calfeutr*, scotch, ruban > fermer fenetres ruban adhesif
    occuper enfant*, occuper > jeux occupations
    exercices, mathematique* > lecons exercices
    code rouge, code orange, irm > codes avertissement irm
    message, mot porte > laisser mot
    devinette*, histoire*, chanson*, chanter > raconter histoires chanter
    puits, source > eau trouver purifier
    cage transport, panier > panier transport
    grand mere, grand pere, ages, mamie, papi > personnes agees
    operateur, que dire > 112 questions operateur
    etoile*, reperer, orienter > direction sans boussole etoiles
    oeufs, lait, beurre, fromage > frigo garder jeter
    gele, geler > froid chauffage
    vol, cambriol*, pillage* > quitter maison fermer
    train, bus > train bus
    potager, jardin > potager
    frequence* > frequences
  `,
  de: `
    strom weg, kein strom, stromausfall, strom aus, blackout, licht aus, ohne strom > stromausfall stromunterbrechung strom
    hahn kein wasser, kein wasser, wasser weg, hahn, wasserhahn > leitungswasser trinkwasser wasserversorgung
    regenwasser, bachwasser, flusswasser, teichwasser > wasser regenwasser abkochen aufbereiten
    trinkbar, reinigen wasser > trinkwasser abkochen aufbereiten entkeimen
    bleiche, chlor, chlorbleiche > bleichmittel chlor
    klo, toilette, wc, spulung > toilette nottoilette spulen
    gefriertruhe, tiefkuhl*, gefrierfach, gefrierschrank > gefrierschrank gefriertruhe tiefkuhl
    kuhlschrank > kuhlschrank
    fleisch, fisch, hahnchen > fleisch kuhlschrank
    noch essbar, noch gut, verdorben, noch essen > wegwerfen aufbewahren lebensmittel
    heizung, ofen > heizung kalte warm
    warm bleiben > kalte kleidung warm
    zu heiss, hitzewelle > hitze kuhl
    handy, telefon, smartphone > handy telefon
    kein empfang, kein netz, kein signal > empfang netz handy
    kein internet, internet weg, wlan > internet netz
    sirene* > sirenen
    blutet, bluten, blut > blutung wunde
    tablette*, tabletten, pille*, pillen, medikament* > medikamente
    verschluckt tabletten, getrunken, geschluckt > vergiftung verschluckt
    atmet nicht, herzmassage, wiederbeleb*, herzstillstand > wiederbelebung beatmung herzdruckmassage atmet
    ohnmachtig, bewusstlos, umgekippt > bewusstlos bewusstlosigkeit
    erstickt, ersticken, verschluckt > verschlucken ersticken ruckenschlage
    verbrannt, verbruh*, kochendem wasser > verbrennung kuhlen
    gebrochen, bruch > bruch knochen
    verstaucht, umgeknickt > verstauchung knochel
    biene*, wespe*, gestochen > bienen wespen stich
    hals geschwollen > allergische schwellung
    schiefer mund, mund schief, undeutlich* sprache, lallt > schlaganfall mund sprechen
    brustschmerz*, schmerz brust, herzanfall > herzinfarkt brust
    schnitt, schurf* > wunde spulen
    stromschlag, elektroschock > stromunfall strom stromschlag
    ertrunken, ertrinken, schwimmbad > ertrinken
    gift*, vergift* > vergiftung giftig
    pilz* > pilze
    finger taub, zehen taub, finger weiss > erfrierung erfrierungen
    jod* > jodtabletten
    kernkraftwerk, atomkraftwerk, tschernobyl, atomunfall > nuklear kernkraftwerk unfall
    atombombe, atomkrieg, kernwaffe, nuklearwaffe > kernwaffe explosion niederschlag
    radioaktiv*, strahlung > radioaktiver niederschlag strahlung
    bombe*, rakete*, drohne*, luftangriff > luftangriff raketen schutz
    giftwolke, giftiger rauch, chemiefabrik > chemische wolke gefahrstoffe
    keller, bunker, schutzraum > keller schutzraum
    riecht gas, gasgeruch, gas > gasleck gas
    co melder, kohlenmonoxid > kohlenmonoxid co-melder
    wasser haus, wasser steigt, hochwasser, uberschwemm* > hochwasser uberschwemmung wasser
    blitz*, donner, gewitter > gewitter blitz
    fluchtrucksack, notfallrucksack, rucksack, fluchttasche > fluchtrucksack notgepack fluchttasche
    mitnehmen > evakuierung mitnehmen
    bargeld, geld > bargeld
    hund, katze, haustier* > haustiere tiere hund katze
    insulin, diabet* > insulin
    angst, furcht* > angst beruhigen
    stress, schlafen > stress schlaf
    langweil*, spiele > spiele
    kartenspiel* > kartenspiele
    norden, kompass > norden kompass
    verlaufen, verirrt > verirrt verlaufen
    taschenlampe > taschenlampe morse licht
    notstromaggregat, generator, stromerzeuger > generator stromerzeuger
    fritteuse, fett brennt, pfanne brennt > fett pfanne fritteuse brand
    brennt > brand feuer
    erdbeben > erdbeben
    grippe, virus, epidemie > pandemie ansteckende krankheit
    laden, aufladen > aufladen laden batterie
    seitenlage, auf seite legen > stabile seitenlage bewusstlosigkeit
    eis auf, salbe, brandblase* > verbrennung kuhlen
    gebissen, biss, beisst > bisswunde biss
    defibrillator, aed > aed defibrillator wiederbelebung
    redet komisch, arm hangt, gesicht hangt > schlaganfall arm sprechen
    zittert, frostelt > unterkuhlung
    splitter, scherbe* > gegenstand wunde
    abkochen, wasser kochen, bakterien, keime > abkochen wasser aufbereiten
    filtern, filter > filtern wasser
    austauschen, erneuern, ablaufdatum, haltbar* > haltbarkeit ersetzen
    mull*, abfall*, mulltonne > abfall mullbeutel
    hande waschen, seife > handewaschen
    duschen, waschen > waschen reinigen
    zahne* > zahneputzen
    durchfall > durchfall
    periode, regel, binden, tampon* > menstruation
    windel* > windeln
    batterie*, akku, ladegerat > batterien powerbank
    solarpanel, solar*, photovoltaik > solarladegerat powerbank
    aufzug, fahrstuhl, garagentor > aufzuge tore elektrische
    kerze* > kerzen
    lampe, dunkel, beleuchtung > licht taschenlampe
    anmelden, registrieren > anmelden
    falschmeldung*, fake news, gerucht*, luge* > falsche irrefuhrende nachrichten desinformation
    radio, nachrichten, informationen > radio offizielle kanale
    pferd*, kuh, kuhe, schaf*, huhner > pferde vieh
    fische, aquarium > aquarienfische
    papiere, ausweis, reisepass, dokumente, versicherung* > dokumente kopien ausweis
    amoklauf*, schiesserei, terrorist*, anschlag > gewalt vermeiden entkommen
    u-bahn, tiefgarage, unterirdisch* > unterirdisch metrostation
    explosion, knall > explosion
    fenster, scheibe*, glas > fenster
    hutte, zelt, plane, draussen schlafen, unterschlupf > unterschlupf arten
    kreuzotter, schlange > kreuzotter
    qualle* > quallen
    raupe* > eichenprozessionsspinner
    pflanze*, beere* > giftige pflanzen beeren
    gehorlos, taub horen, schwerhorig > gehorlos schwerhorig sms
    112, notruf, krankenwagen, feuerwehr > 112 anrufen
    gestorben, tod, trauer, beerdigung, verlust > trauer verlust
    tagesablauf, routine > tagesrhythmus
    treppenhaus, rauch > rauch treppenhaus brand
    feuer, flamme*, brand > brand feuer
    feuerloscher, loschen > loschen brand
    dach, dachziegel, wind, tornado, orkan > sturm wind
    schnee, glatteis > schnee glatteis
    entfernung > entfernungen schatzen
    karte, koordinaten, gps > karte koordinaten
    hubschrauber > hubschrauber armzeichen
    pfeife, spiegel > notsignal
    nachbar* > nachbarn
    behinder*, rollstuhl, blind > behinderung
    dialyse > dialyse
    arzt, apotheke, rezept > arzneimittel medikamente
    schwanger*, stillen > schwangerschaft stillen
    schule, unterricht* > schule unterrichten
    nach hause, ruckkehr > ruckkehr
    notunterkunft, turnhalle > notunterkunft
    babymilch, flaschchen > babynahrung
    kochen ohne, campingkocher > kochen
    vorrat*, konserven, dosen > vorrat lebensmittel
    funkgerat*, walkie* > walkie talkies
    treffpunkt, treffen > treffpunkte
    geschwollen, blau, prellung > prellung bruch verstauchung
    zu lange sonne, sonnenbrand > hitzschlag sonnenstich
    auge, augen > auge spulen
    durst, dehydr*, ausgetrocknet > austrocknung trinken
    panik*, weint > panik stress
    retter, zeichen hausern > rettungsteams markierungen
    einkaufen, supermarkt, essen haus > notvorrat lebensmittel
    boiler, warmwasserspeicher > boiler wasser finden
    kanalisation, abfluss > kanalisation
    benzin, diesel, kraftstoff, tanken > kraftstoff
    gasflasche, propan, butan > gasflasche
    decke, schlafsack > schlafsack decken
    kopfschmerzen, ubelkeit, schwindel* > kopfschmerzen schwindel ubelkeit
    abkleben, klebeband > klebeband fenster schliessen
    beschaftig* > spiele beschaftigungen
    mathe*, ubungen > unterricht ubungen
    stufe rot, code rot, warnstufe > warncodes kmi
    nackenschmerzen > nacken wirbelsaule
    ratsel, geschichte*, lied, lieder, singen > geschichten erzahlen singen
    brunnen, quelle > wasser finden aufbereiten
    transportbox, korb > transportbox gewohnen
    oma, opa, alte mutter, senioren > altere menschen
    leitstelle, was sage > 112 fragen disponent
    stern*, orientier* > richtung ohne kompass sterne
    eier, milch, butter, kase > kuhlschrank aufbewahren wegwerfen
    friert, frost > kalte heizung
    einbruch, einbrecher, diebstahl, plunder* > haus zurucklassen
    zug, bus, bahn > zug bus
    garten, gemuse > gemusegarten
    frequenz* > frequenzen
  `,
  en: `
    power out, power cut, no power, no electricity, blackout, power gone, lights out, outage, without power > power cut outage electricity
    no water, tap, water off, water stopped > tap water supply drinking
    rainwater, river water, pond water, stream water, dirty water > water rainwater boiling treat
    safe drink, purif*, drinkable > drinking water boiling treat disinfect
    bleach, chlorine > bleach chlorine
    toilet, loo, wc, flush*, poo > toilet flush bucket
    freezer > freezer
    fridge, refrigerator > fridge refrigerator
    meat, fish, chicken > meat fridge freezer
    still ok, still good, still eat, gone off, spoiled > keep throw away food
    heating, heater, stove > heating cold warm
    keep warm, stay warm > cold clothing warm
    too hot, heatwave > heat cool
    mobile, phone, cell > phone mobile
    no signal, no reception, no network > signal network mobile coverage
    no internet, internet down, wifi > internet network
    siren* > sirens
    bleed*, blood > bleeding wound
    pill*, medicine*, tablet*, medication > medicines medication
    swallowed, drank > poisoning swallowed
    not breathing, stopped breathing, cardiac arrest, heart stopped, cpr > resuscitation cpr breathing compressions
    faint*, passed out, unconscious, collapsed > unconscious unconsciousness
    chok*, stuck throat > choking back blows
    burn, burnt, scald*, boiling water > burn cool
    broken arm, broken leg, broken bone, fracture* > fracture bone
    sprain*, twisted > sprain ankle
    bee*, wasp*, stung, sting > bees wasps sting
    throat swelling, swollen throat > allergic swelling
    face droop*, slurred, mouth drooping > stroke mouth speech
    chest pain, heart attack > heart attack chest
    cut finger, graze*, cut knee > wound rinse
    electric shock, electrocut* > electrocution current
    drown*, swimming pool > drowning
    poison*, toxic > poisoning toxic
    mushroom* > mushrooms
    fingers numb, toes numb, fingers white, frostbit* > frostbite
    iodine > iodine tablets
    nuclear plant, chernobyl, nuclear accident, meltdown > nuclear accident plant
    nuclear bomb, atomic bomb, nuke, nuclear war > nuclear weapon explosion fallout
    radioactiv*, radiation, fallout > radioactive fallout radiation
    bomb*, missile*, drone*, air raid > air attack missiles shelter
    toxic smoke, toxic cloud, chemical smoke, factory > chemical cloud hazardous
    basement, cellar, bunker > cellar basement shelter
    smell gas, gas > gas leak
    carbon monoxide, co alarm, co detector > carbon monoxide co
    water house, water rising, flood* > flood flooding water
    lightning, thunder* > thunderstorm lightning
    go bag, bug out, grab bag, backpack, rucksack > grab bag emergency kit
    pack, bring, leave quickly > evacuation bring
    money, cash > cash
    dog, cat, pet* > pets animals dog cat
    insulin, diabet* > insulin
    scared, afraid, fear, anxi* > afraid fear reassure
    stress*, sleep > stress sleep
    bored, boredom, games > games
    card game* > card games
    north, compass > north compass
    lost > lost
    torch, flashlight > torch light morse
    generator > generator
    chip pan, deep fryer, oil fire, pan fire > pan fat oil fire
    earthquake > earthquake
    flu, virus, epidemic > pandemic infectious disease
    charge, charging > charge battery
    recovery position, on side > recovery position unconsciousness
    ice on, ointment, blister* > burn cool
    bit me, bitten, bite* > bite wound
    defibrillator, aed > aed defibrillator resuscitation
    talking funny, arm hanging, face hanging > stroke arm speech
    shiver* > hypothermia
    splinter, shard* > object wound
    boil water, boiling, bacteria, germs > boiling water purify
    filter* > filtering water
    replace, expiry, expired, shelf life > shelf life replace
    rubbish, garbage, trash, bin, bins, litter > waste bags
    wash hands, soap > washing hands
    shower, washing > washing cleaning
    teeth > brushing teeth
    diarrh* > diarrhoea
    period, sanitary*, tampon* > menstruation
    nappy, nappies, diaper* > nappies
    batter*, charger, power bank > batteries power bank
    solar* > solar charger power bank
    lift, elevator, garage door > lifts doors gates electric
    candle* > candles
    lamp*, dark, lighting > light torch
    sign up, register, registration > registering register
    fake news, rumour*, rumor*, lies > false misleading messages disinformation
    radio, news, information > radio official channels
    horse*, cow, cows, sheep, chickens > horses livestock
    goldfish, aquarium > aquarium fish
    papers, passport, documents, insurance > documents copies identity
    shooter, shooting, terrorist*, active shooter, attack knife > violence avoiding getting away
    subway, underground, car park > underground metro station
    explosion, blast > explosion
    window*, glass > windows
    hut, tent, tarp, sleep outside, build shelter > shelter types
    adder, snake* > adder
    jellyfish > jellyfish
    caterpillar* > oak processionary caterpillar
    plants, berries > poisonous plants berries
    deaf, hard hearing > deaf hearing text
    112, 999, 911, ambulance, fire brigade > 112 call
    died, death, dead, grief, grieving, funeral > grief loss
    routine, schedule > daily rhythm
    stairwell, stairs, staircase, smoke > smoke stairwell fire
    fire, flame*, burning > fire
    extinguisher, put out > extinguish fire
    roof, tiles, wind, tornado, hurricane > storm wind
    snow, icy, ice > snow freezing
    distance > distance estimating
    map, coordinates, gps > map coordinates
    helicopter > helicopter arm signals
    whistle, mirror > distress signal
    neighbour*, neighbor* > neighbours
    disab*, wheelchair, blind > disability
    dialysis > dialysis
    doctor, pharmacy, prescription > medicines
    pregnan*, breastfeed* > pregnancy breastfeeding
    school, teach*, lessons > school teaching
    go home, return home > returning
    reception centre, sports hall > reception centre
    baby milk, formula, bottle feed > baby food formula
    cooking, camping stove > cooking stove
    stock*, supplies, tins, cans > supply food
    walkie* > walkie talkies
    meeting point, meet > meeting points
    go bag, grab bag, bug out bag > grab bag
    swollen, bruise*, blue swollen > bruising fracture sprain
    too long sun, sunburn > heatstroke sunstroke
    eye, eyes > eye rinse
    thirst*, dehydrat* > dehydration drink
    panic*, crying > panic stress
    rescuers, marks houses, signs houses > rescue teams markings
    groceries, supermarket, food at home > emergency supply food
    boiler, water heater > boiler finding water
    sewer, drain > sewer
    petrol, diesel, fuel > fuel
    gas bottle, propane, butane > gas cylinder
    blanket*, sleeping bag > sleeping bag blankets
    headache, dizzy, nausea > headache dizziness nausea
    tape windows, tape > tape windows close
    keep busy, busy, entertain > games activities
    maths, exercises > lessons exercises
    code red, code orange > warning codes
    toddler*, year old > children age
    riddle*, story, stories, song*, sing > telling stories singing
    well, spring > finding water purify
    carrier, crate > carrier
    grandma, grandpa, elderly, old mother, old father > older people
    operator, what say > 112 questions operator
    stars, navigate > direction without compass stars
    eggs, milk, butter, cheese > fridge keep throw away
    freezing, frost > cold heating
    burglar*, looting, theft > leaving home
    train, bus > train bus
    garden, vegetables > garden
    frequenc* > frequencies
  `,
};

/** Vraagwoorden en algemene werkwoorden: ze tellen mee, maar zeggen weinig over het onderwerp. */
export const ZWAK: Record<Taal, string> = {
  nl: 'lang hoelang duurt duren dag dagen uur tijd hoeveel vaak maak maken gebruik gebruiken gebruikt nodig weet weten betekent betekenen betekenis zit zitten staat ligt blijft blijven houden geven gekregen nemen thuis huis man vrouw vriend buurman kind',
  fr: 'temps longtemps duree dure durer jour jours heure souvent faire utiliser besoin savoir signifie reste rester donner prendre maison mari femme voisin enfant trouve',
  de: 'lange dauert dauern tag tage stunde stunden zeit oft benutzen verwenden brauche brauchen weiss wissen bedeutet bleiben bleibt geben nehmen haus hause mann frau nachbar kind bekommen',
  en: 'long last lasts day days hour hours time often use using used need know mean means stay keep give house home husband wife neighbour child happen happens',
};

const EH = 'eerste-hulp/';
const WN = 'wat-nu/';
const P = {
  rea: EH + '02-reanimatie-en-aed', bewust: EH + '05-bewusteloosheid-en-stabiele-zijligging', bloed: EH + '03-ernstige-bloeding', slik: EH + '04-verslikking',
  gif: EH + '12-vergiftiging-en-co', allergie: EH + '15-allergische-reactie', hart: EH + '16-beroerte-en-hartinfarct-herkennen', verdrink: EH + '14-verdrinking',
  stroom: EH + '13-elektrocutie', brandwond: EH + '07-brandwonden', hoofd: EH + '09-hoofd-nek-en-rugletsel', hitteslag: EH + '11-oververhitting-en-hitteslag',
  onderkoeld: EH + '10-onderkoeling-en-bevriezing', shock: EH + '06-shock', basis: EH + '01-levensreddend-handelen',
  co: EH + '12-vergiftiging-en-co', gas: 'gids/huis-afsluiten', brand: 'gids/brandpreventie-en-blussen', chem: WN + 'chemisch', lucht: WN + 'luchtalarm', nucleair: WN + 'nucleair', water: WN + 'overstroming',
};

export const ACUUT: Record<Taal, [string, string][]> = {
  nl: [
    ['ademt niet, ademt niet meer, geen adem, stopt ademen, ademhaling niet, hartstilstand, geen hartslag, geen pols, hart stil, reanim*, hartmassage, hart stopt, hart klopt niet, geen polsslag, ademt raar, happen lucht, snakt adem, blauwe lippen', P.rea],
    ['stikt, stikken, verslikt, verslikken, in keel vast, blauw keel, krijgt geen lucht, geen lucht, naar adem, hapt lucht, vastzit keel, vast keel, knikker, muntstuk, visgraat, hoest blauw', P.slik],
    ['bloedt hard, bloedt hevig, bloedt erg, bloedt veel, bloeding niet stopt, veel bloed, spuit bloed, hevige bloeding, ernstige bloeding, slagader*, afgehakt, afgesneden vinger, bloedt dood, bloeden stopt niet, gutst*, leegbloeden, verbloed*, bloedverlies, neergestoken, mes in, messteek*, schotwond, neergeschoten, geamputeerd, vinger af, arm af, been af, tourniquet', P.bloed],
    ['bewusteloos*, reageert niet, flauwgevallen, buiten westen, niet wakker krijgen, wordt niet wakker, buiten bewustzijn, elkaar gezakt, zakt elkaar, stort in, ineengezakt, instort, valt flauw, viel flauw, flauwvallen, van stokje, geen reactie, reageert nergens', P.bewust],
    ['vergiftig*, vergif, ingeslikt, gif gedronken, bleekwater gedronken, product gedronken, overdosis, giftige gegeten, paddenstoel gegeten, bessen gegeten, gedronken, ingenomen, gif, vergift, giftige plant, giftige bes*, wasmiddel, ontstopper, schoonmaakmiddel, batterij gegeten, pillen genomen, teveel pillen, te veel pillen, rattengif, ammoniak, lampolie', P.gif],
    ['co vergiftiging, koolstofmonoxide*, koolmonoxide*, co melder, co alarm', P.co],
    ['anafyla*, keel zwelt, dikke keel, dikke tong, tong zwelt, gezicht zwelt, zware allergi*, epipen, lippen gezwollen, opgezwollen lippen, lippen dik, gezwollen gezicht, uitslag benauwd, wespensteek keel, allergische shock, noten allerg*, pinda*, netelroos', P.allergie],
    ['beroerte, scheve mond, mond scheef, hartaanval, hartinfarct, pijn borst, druk borst, herseninfarct, verlamd, gevoel borst*, borstkas, uitstraling arm, linkerarm, arm hangt, mond hangt, gezicht hangt, praat raar, praat wartaal, spreekt onduidelijk, hartaandoening, eenzijdig', P.hart],
    ['verdronken, verdrink*, drenkeling, uit water gehaald, zwembad gevallen, kanaal gevallen, vijver gevallen, water gevallen, onder ijs, door ijs gezakt', P.verdrink],
    ['geelektrocuteerd, elektrocutie, stroomschok, onder stroom, schok stroom, stopcontact, schok gekregen, stroomdraad, hoogspanning, blikseminslag persoon, stroomkabel', P.stroom],
    ['kleren vuur, kleding brand, zwaar verbrand, verbrand gezicht, zuur huid, verbrand, brandwond*, brandblaar*, kokend, heet water, hete thee, frietvet over, verbrand*, in brand gevlogen, vlam gezicht, bijtend, chemisch oog, product oog, spat oog', P.brandwond],
    ['gebroken nek, nekletsel, rugletsel, hersenschudding, hoofd braken, gevallen hoofd, benen niet voelen, viel hoofd, klap hoofd, pijn nek, van trap, van dak gevallen, van ladder, rug gebroken, wervel*, dwarslaesie', P.hoofd],
    ['zonneslag, zonnesteek, hitteslag, oververhit*, bevangen hitte, te lang zon, suf zon, verward hitte', P.hitteslag],
    ['onderkoeld*, onderkoeling, ijskoud lichaam, rilt niet, bevroren vingers, bevroren tenen, bevriezing', P.onderkoeld],
    ['ruikt gas, ruik gas, gasgeur, gaslucht, gaslek, gas ontsnapt, lek gasfles, sist gas', P.gas],
    ['huis brandt, brand uitgebroken, frietketel, frituurbrand, vlam pan, rookmelder, brand fornuis, brand keuken, keukenbrand, brand pan, olie brandt, huis brand, brand buren, staat brand, rook trap*, rook gang, rook appartement', P.brand],
    ['gifwolk, giftige rook, giftige wolk, chemische wolk, gifgas, giftige lucht, giftige gassen, chlorgas, chloorgas, giftige damp*', P.chem],
    ['luchtalarm, raketaanval, bommen vallen, raket ingeslagen, raketten, bom gevallen, luchtaanval, drone aanval', P.lucht],
    ['kernramp, kernongeval, nucleair ongeval, kerncentrale ontploft, kernreactor, tihange ontploft, doel ontploft', P.nucleair],
    ['shock, bleek zweet*, bleek klam', P.shock],
    ['water stijgt, water huis, water kelder, straat onder water, overstroomt, dijk gebroken, dijkbreuk', P.water],
  ],
  fr: [
    ['respire plus, respire pas, arret cardiaque, plus pouls, reanim*, massage cardiaque, coeur arrete, plus battement, levres bleues, respire mal', P.rea],
    ['etouffe, etouffer, avale travers, coince gorge, manque air, plus air, bille, piece monnaie, arete, s etouffe', P.slik],
    ['saigne beaucoup, saigne fort, hemorragie*, saignement arrete pas, beaucoup sang, artere, sang gicle, perd sang, poignarde*, coup couteau, balle, amput*, doigt coupe, garrot', P.bloed],
    ['inconscient*, reagit pas, reagit plus, evanoui*, perdu connaissance, reveille pas, effondre, effondree, malaise, tombe malaise, aucune reaction, tombe dans pommes, tourne oeil', P.bewust],
    ['empoisonn*, intoxi*, avale medicaments, avale comprimes, avale produit, bu javel, overdose, surdose, mange champignon, mange baies, bu, ingere*, detergent, deboucheur, trop pilules, trop medicaments, poison, mort rats, ammoniaque', P.gif],
    ['monoxyde, detecteur co, alarme co', P.co],
    ['anaphyla*, gorge gonfle, langue gonfle, visage gonfle, allergie grave, levres gonfle*, gonfle levres, choc allergique, arachide*, noix gonfle*, urticaire', P.allergie],
    ['avc, bouche travers, crise cardiaque, infarctus, douleur poitrine, paralyse*, serre poitrine, bras gauche, bras pend, bras engourdi, parle bizarre, visage affaisse, visage pend', P.hart],
    ['noye, noyade, se noie, tombe eau, tombe piscine, tombe canal, sous glace', P.verdrink],
    ['electrocut*, decharge electrique, choc electrique, prise courant, choc courant, haute tension, cable electrique', P.stroom],
    ['brule gravement, vetements feu, brulure*, acide peau, eau bouillante, cloque*, produit oeil, chimique oeil, chimique peau, brule main, brule visage', P.brandwond],
    ['nuque cassee, commotion, tombe tete, coup tete, mal cou, mal nuque, tombe escalier, chute escalier, tombe echelle, tombe toit, dos casse, vertebre*', P.hoofd],
    ['insolation, coup chaleur, coup soleil, trop soleil, chaleur confus', P.hitteslag],
    ['hypothermie, doigts geles, orteils geles, gelure*, tremble plus', P.onderkoeld],
    ['sent gaz, odeur gaz, fuite gaz', P.gas],
    ['maison brule, maison feu, friteuse feu, casserole feu, detecteur fumee, feu cuisine, incendie, feu voisin*, fumee escalier, huile feu, fumee couloir', P.brand],
    ['nuage toxique, fumee toxique, nuage chimique, gaz toxique, air toxique, vapeurs toxiques', P.chem],
    ['alerte aerienne, attaque missile*, bombes tombent, missile tombe, missiles, bombe tombee, attaque drone*, bombardement', P.lucht],
    ['accident nucleaire, catastrophe nucleaire, tihange explose, reacteur nucleaire', P.nucleair],
    ['etat choc, pale sueur*', P.shock],
    ['eau monte, inondation maison, eau cave, rue inondee, digue', P.water],
  ],
  de: [
    ['atmet nicht, atmet nicht mehr, herzstillstand, kein puls, wiederbeleb*, reanim*, herzmassage, herz steht still, herz schlagt nicht, kein herzschlag, blaue lippen, atmet komisch', P.rea],
    ['erstickt, ersticken, luftrohre, im hals stecken, keine luft, bekommt keine luft, murmel, munze verschluckt, grate, gegenstand hals', P.slik],
    ['blutet stark, blutet heftig, starke blutung, viel blut, hort nicht bluten, schlagader, blutung stoppt nicht, blut spritzt, verblut*, messerstich, niedergestochen, angeschossen, schusswunde, finger ab, amput*', P.bloed],
    ['bewusstlos*, reagiert nicht, ohnmachtig, umgekippt, wacht nicht auf, zusammengebrochen, bricht zusammen, zusammengesackt, keine reaktion, kippt um, ohnmacht', P.bewust],
    ['vergift*, gift getrunken, tabletten verschluckt, bleiche getrunken, uberdosis, pilz gegessen, pilze gegessen, beeren gegessen, getrunken, reiniger, waschmittel, rohrreiniger, zu viele tabletten, zu viele pillen, giftige pflanze, giftige beere*, rattengift', P.gif],
    ['kohlenmonoxid*, co melder, co alarm', P.co],
    ['anaphyla*, hals schwillt, hals geschwollen, zunge geschwollen, schwere allergi*, lippen geschwollen, geschwollene lippen, lippen dick, gesicht geschwollen, allergischer schock, nusse geschwollen, erdnuss*, nesselsucht', P.allergie],
    ['schlaganfall, schiefer mund, mund schief, herzinfarkt, herzanfall, schmerz brust, brustschmerz*, gelahmt, druck brust, enge brust, linker arm, arm hangt, gesicht hangt, lallt, spricht undeutlich, undeutliche sprache', P.hart],
    ['ertrunken, ertrinkt, ertrinken, ins wasser gefallen, pool gefallen, eis eingebrochen', P.verdrink],
    ['stromschlag, elektroschock, stromunfall, steckdose, hochspannung, strom bekommen, stromkabel', P.stroom],
    ['kleidung brennt, schwer verbrannt, verbrannt, verbruht, saure haut, verbruht*, kochendem wasser, heisses wasser, brandblase*, chemikalie auge, auge bekommen, verbrennung*', P.brandwond],
    ['genick gebrochen, gehirnerschutterung, kopf gefallen, schlag kopf, nackenschmerz*, treppe gefallen, treppe heruntergefallen, leiter gefallen, dach gefallen, rucken gebrochen, wirbel*', P.hoofd],
    ['sonnenstich, hitzschlag, zu lange sonne, uberhitz*', P.hitteslag],
    ['unterkuhl*, erfroren*, erfrier*, zittert nicht mehr', P.onderkoeld],
    ['riecht gas, rieche gas, gasgeruch, gasleck', P.gas],
    ['haus brennt, fritteuse brennt, pfanne brennt, rauchmelder, kuche brennt, wohnung brennt, ol brennt, fett brennt, feuer kuche, rauch treppenhaus, rauch flur, feuer nachbar*', P.brand],
    ['giftwolke, giftiger rauch, chemische wolke, giftgas, giftige luft, giftige dampfe', P.chem],
    ['luftalarm, raketenangriff, luftangriff, bomben fallen, rakete eingeschlagen, raketen, bombe gefallen, drohnenangriff', P.lucht],
    ['atomunfall, nuklearer unfall, kernkraftwerk explodiert, reaktor*, tihange explodiert', P.nucleair],
    ['schockzustand, blass schweiss*', P.shock],
    ['wasser steigt, wasser haus, wasser keller, uberflutet, deich gebrochen, strasse unter wasser', P.water],
  ],
  en: [
    ['not breathing, isn breathing, stopped breathing, cardiac arrest, no pulse, heart stopped, cpr, resuscitat*, no heartbeat, blue lips, gasping, breathing strange', P.rea],
    ['choking, choke, stuck throat, choked, airway blocked, marble, swallowed coin, fish bone, no air', P.slik],
    ['bleeding badly, bleeding heavily, heavy bleeding, severe bleeding, lots blood, bleeding stop, artery, bleeding a lot, stabbed, stab wound, gunshot, shot leg, spurting, finger cut off, amputat*, losing blood, tourniquet', P.bloed],
    ['unconscious*, unresponsive, not responding, fainted, passed out, collapsed, wake up won, collapse, no response, fell unconscious, blacked out, out cold, limp', P.bewust],
    ['poison*, swallowed pills, swallowed bleach, swallowed tablets, swallowed battery, drank bleach, overdose*, ate mushroom, ate berries, drank, detergent, cleaner drunk, too many pills, took pills, toxic plant, rat poison', P.gif],
    ['carbon monoxide, co alarm, co detector', P.co],
    ['anaphyla*, throat swelling, swollen throat, swollen tongue, severe allergi*, epipen, swollen lips, lips swollen, swollen face, peanut*, nuts swollen, hives, allergic shock', P.allergie],
    ['stroke, face drooping, slurred, heart attack, chest pain, paralysed, tight chest, pressure chest, left arm, arm drooping, slurring, talking nonsense', P.hart],
    ['drowned, drowning, drown, fell water, fell pool, fell ice, fell canal', P.verdrink],
    ['electrocut*, electric shock, socket shock, live wire, high voltage', P.stroom],
    ['clothes fire, badly burnt, burnt, burned, scalded, acid skin, boiling water, hot water burn, blister*, chemical eye, burns', P.brandwond],
    ['broken neck, concussion, hit head, fell head, spinal, neck hurts, neck pain, fell stairs, fell ladder, fell roof, broken back, vertebra*', P.hoofd],
    ['heatstroke, heat stroke, sunstroke, overheat*, too long sun', P.hitteslag],
    ['hypothermi*, frostbit*, frozen fingers, frozen toes', P.onderkoeld],
    ['smell gas, gas leak', P.gas],
    ['house fire, chip pan fire, pan fire, smoke alarm, kitchen fire, oil fire, house burning, building fire, smoke stairwell, smoke hallway, fire neighbour*', P.brand],
    ['toxic cloud, toxic smoke, chemical cloud, poison gas, toxic air, toxic fumes', P.chem],
    ['air raid, missile attack, bombs falling, missile hit, missiles, bomb fell, drone attack, bombing', P.lucht],
    ['nuclear accident, nuclear disaster, meltdown, reactor', P.nucleair],
    ['in shock, pale sweat*', P.shock],
    ['water rising, water house, water basement, house flooding, street flooded, dyke', P.water],
  ],
};

/** Woordbeginnen, gevouwen (zonder accenten). Liever te breed dan te smal: dan krijgt men gewoon de passages. */
export const GEVOELIG: Record<Taal, string> = {
  nl: `medic medicament geneesmiddel pil pillen pijnstiller antibiotic insuline dosis dosering tablet jodium adrenaline paracetamol ibuprofen vaccin apothe dokter arts ziekenhuis zwanger
    gif giftig vergif bleek chloor javel ammoniak zuur pesticide chemisch gevaarlijke stof koolmonoxide koolstofmonoxide co-
    straling radioact nucleair kernwapen kernbom kernramp kerncentrale kernongeval atoom neerslag fallout ontsmet
    paddenstoel zwam bessen eetbaar eetbaarheid bedorven wilde plant kruiden plukken
    bloed wond gewond letsel breuk gebroken brandwond verbrand bewusteloos reanim ademt ademhaling ademnood stik verslik hartaanval hartinfarct beroerte shock onderkoel bevriez bevroren hitteslag hitteziekte allergi koorts diarree braken braakt infectie ontstoken tetanus teek tekenbe lyme beet gebeten steekwond wespensteek bijensteek insectensteek gestoken verdrink elektrocut hersenschudding pijn ziek ziekte besmet zelfmoord zelfdoding suicid eerste hulp`,
  fr: `medic medec medicament pilule antidouleur antibiotiq insuline dose dosage comprime iode adrenaline paracetamol ibuprofene vaccin pharmac hopital enceinte
    poison toxi empoison intoxic javel chlor ammoniac acide pesticide chimi substance dangereuse monoxyde
    radiation rayonnement radioact nuclea atomique retombee decontamin
    champignon baie comestib avarie plante sauvage cueill
    sang saign plaie bless fractur casse brulure brule inconscien reanim respir etouff infarctus avc choc hypotherm gelure engelure insolation allerg fievre diarrhee vomi infect tetanos tique morsure mordu piqure pique noy electrocut commotion douleur malad contag suicid premiers secours premier secours`,
  de: `medik medizin arznei pille schmerzmittel antibiotik insulin dosis dosier tablette jod adrenalin paracetamol ibuprofen impf apothek arzt krankenhaus schwanger
    gift vergift bleich chlor ammoniak saure pestizid chemi gefahrstoff kohlenmonoxid
    strahl radioakt nuklear kernwaffe kernkraft atom niederschlag dekontamin
    pilz beere essbar verdorben wildpflanz krauter
    blut wunde verletz bruch gebrochen verbrenn verbrannt bewusstlos wiederbeleb reanim atmet atmung atemnot erstick verschluck herzinfarkt herzanfall schlaganfall schock unterkuhl erfrier hitzschlag allerg fieber durchfall erbrech infekt entzund tetanus zecke biss gebissen stich gestochen ertrink ertrunk stromschlag gehirnerschutterung schmerz krank ansteck suizid selbstmord erste hilfe ersten hilfe`,
  en: `medic pill painkiller antibiotic insulin dose dosage tablet iodine adrenaline paracetamol ibuprofen vaccin pharmac doctor hospital pregnan
    poison toxic bleach chlorine ammonia acid pesticide chemical hazardous monoxide
    radiat radioact nuclear atomic fallout decontamin
    mushroom berries berry edible spoiled wild plant foraging forage
    blood bleed wound injur fractur broken burn scald unconscious resuscitat cpr breath chok heart attack stroke shock hypotherm frostbit heatstroke allerg fever diarrh vomit infect tetanus tick ticks bite bitten sting stung drown electrocut concussion pain ill illness sick disease contag suicid first aid`,
};
