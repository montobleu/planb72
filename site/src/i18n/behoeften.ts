// Startscherm en gidsen: alles is ingedeeld naar wat je nodig hebt als de gewone voorzieningen wegvallen.
// Elke gids staat in precies één behoefte; lib/behoeften.ts controleert dat bij het bouwen.
// De eerste stappen vatten samen wat in de gidsen staat (daar staan ook de bronnen).
import type { Taal } from './talen';

type Inhoud = { gidsen: string[]; hulpmiddelen: string[]; eerstehulp: string[]; situaties: string[] };

export const BEHOEFTEN = {
  water: { gidsen: ['water', 'regenwater-en-putten'], hulpmiddelen: ['water-zuiveren', 'voorraad'], eerstehulp: ['23-diarree-braken-en-uitdroging'], situaties: ['drinkwater'] },
  eten: {
    gidsen: ['voedsel-zonder-stroom', 'koken-zonder-stroom', 'koken-uit-de-voorraad', 'noodvoorraad', 'geen-voorraad', 'voedsel-bewaren', 'voeding-bij-een-lange-crisis', 'babyvoeding-in-nood', 'moestuin-en-zaden', 'kippen-en-kleinvee', 'vissen-en-wild', 'eetbare-planten', 'giftige-planten-en-paddenstoelen'],
    hulpmiddelen: ['voedsel', 'voorraad', 'omrekenen'], eerstehulp: [], situaties: ['voedseltekort'],
  },
  warmte: { gidsen: ['warmte-en-koelte', 'vuur-maken', 'kleding-en-schoenen'], hulpmiddelen: ['gevoelstemperatuur'], eerstehulp: ['12-vergiftiging-en-co', '10-onderkoeling-en-bevriezing', '11-oververhitting-en-hitteslag'], situaties: ['kou', 'sneeuw-en-ijzel', 'hitte', 'brandstoftekort'] },
  licht: { gidsen: ['licht-en-energie', 'zonnepanelen-en-batterijen'], hulpmiddelen: ['energie', 'zon-en-maan'], eerstehulp: [], situaties: ['stroomuitval'] },
  gezondheid: {
    gidsen: ['ziek-zonder-arts', 'thuis-verzorgen', 'medicatie-en-zorg', 'ehbo-koffer', 'infectieziekten-voorkomen', 'mond-en-tanden', 'zwangerschap-en-baby', 'ouderen-en-beperking', 'mentale-veerkracht', 'overlijden-in-een-crisis'],
    hulpmiddelen: ['eerste-hulp', 'medische-kaart', 'verloop', 'metronoom'], eerstehulp: [], situaties: ['pandemie'],
  },
  hygiene: { gidsen: ['hygiene-en-sanitair', 'schoonmaken-en-ontsmetten', 'ongedierte'], hulpmiddelen: [], eerstehulp: ['17-wondverzorging-en-infectie'], situaties: [] },
  contact: { gidsen: ['communicatie-en-alarmering', 'radio-in-de-praktijk', 'noodoproep', 'signalen-en-noodcodes', 'vermist-en-herenigen', 'desinformatie'], hulpmiddelen: ['info', 'noodnummers', 'nabij', 'signalen', 'fluit', 'taalgids'], eerstehulp: [], situaties: ['telecom'] },
  huis: { gidsen: ['huis-afsluiten', 'brandpreventie-en-blussen', 'noodherstellingen-woning', 'wonen-in-een-appartement', 'na-overstroming-schoonmaken', 'gereedschap-en-messen'], hulpmiddelen: [], eerstehulp: ['07-brandwonden', '13-elektrocutie'], situaties: [] },
  veiligheid: { gidsen: ['buurthulp-organiseren', 'veiligheid-en-inbraak', 'documenten-en-geld'], hulpmiddelen: ['kaart', 'wachtrooster'], eerstehulp: [], situaties: ['cyberaanval-en-betalingen'] },
  schuilen: {
    gidsen: ['schuilen-per-dreiging', 'schuilplek-in-huis', 'openbare-schuilplekken', 'nucleair-schuilen-en-straling', 'na-de-wolk', 'jodium', 'kernwapen-en-radiologisch', 'gewapend-conflict', 'mijnen-en-munitie'],
    hulpmiddelen: ['schuilen', 'nucleair', 'kaart'], eerstehulp: [], situaties: ['nucleair', 'chemisch', 'luchtalarm', 'gewapend-conflict'],
  },
  onderweg: {
    gidsen: ['evacuatie', 'noodpakket-en-vluchttas', 'te-voet-onderweg', 'navigatie-zonder-gps', 'voertuig-en-fiets', 'op-de-vlucht-en-in-de-opvang', 'buiten-overleven', 'beschutting-bouwen', 'winter-en-sneeuw-buiten', 'hitte-en-droogte-buiten', 'weer-en-terrein', 'knopen-en-touw', 'gevaren-in-de-natuur'],
    hulpmiddelen: ['kaart', 'route', 'kompas', 'sterren', 'coordinaten', 'meten', 'onweer'], eerstehulp: ['28-slachtoffer-verplaatsen', '08-breuken-verstuikingen-en-ontwrichting'], situaties: ['overstroming', 'storm', 'bosbrand', 'aardbeving'],
  },
  gezin: {
    gidsen: ['72-uur-zonder-iets', 'lange-uitval', 'gezinsnoodplan', 'digitale-voorbereiding', 'kinderen-geruststellen', 'thuisonderwijs', 'lessen-kleuter-en-lager', 'lessen-secundair-en-volwassenen', 'spelletjes-en-bezigheid', 'kaart-en-bordspelen', 'dieren'],
    hulpmiddelen: ['noodplan', 'checklists', 'wachtrooster', 'notities'], eerstehulp: ['31-eerste-hulp-bij-psychische-nood'], situaties: [],
  },
} as const satisfies Record<string, Inhoud>;
export type Behoefte = keyof typeof BEHOEFTEN;
export const BEHOEFTE_IDS = Object.keys(BEHOEFTEN) as Behoefte[];

/** De kern van de app: de gids waarmee het startscherm begint, en het vervolg. */
export const BEGIN = '72-uur-zonder-iets';
export const DAARNA = 'lange-uitval';

type Tekst = {
  kop: string; begin: [titel: string, uitleg: string]; daarna: [titel: string, uitleg: string]; eerst: string; gidsen: string; hulpmiddelen: string; eerstehulp: string; situaties: string;
  items: Record<Behoefte, [naam: string, uitleg: string, stappen: string[]]>;
};

export const BEHOEFTE: Record<Taal, Tekst> = {
  nl: {
    kop: 'Wat heb je nodig?',
    begin: ['72 uur zonder iets', 'Geen stroom, water, verwarming of internet en niets in huis? Begin hier'],
    daarna: ['Duurt het langer dan 3 dagen?', 'Hoe je weken doorkomt zonder stroom en internet'],
    eerst: 'Eerst dit', gidsen: 'Hoe je het doet', hulpmiddelen: 'Hulpmiddelen', eerstehulp: 'Eerste hulp', situaties: 'Situaties',
    items: {
      water: ['Water', 'Vinden, bewaren, zuiveren en verdelen', [
        'Vul alles zolang er nog water uit de kraan komt: eerst flessen en kookpotten om te drinken, daarna emmers en bad om te wassen en te spoelen.',
        'Reken 3 liter per persoon per dag om te drinken en te koken. Hou dat apart van waswater.',
        'Drink eerst het water waar je zeker van bent. Ander water maak je helder en laat je minstens 5 minuten koken.',
        'De boiler en de regenput zijn je reserve. Regenwater zuiver je voor je het drinkt.',
      ]],
      eten: ['Eten en koken', 'Warm eten, bewaren en weken rondkomen', [
        'Eet eerst wat in de koelkast ligt, dan de diepvries, dan de droge voorraad.',
        'Hou koelkast en diepvries dicht en haal er alles in één keer uit.',
        'Schrijf op wat er is en verdeel het over de dagen.',
        'Gebruik een barbecue of kampeervuur alleen buiten. Binnen komt er koolstofmonoxide vrij, en dat is dodelijk.',
      ]],
      warmte: ['Warmte en koelte', 'Warm blijven, veilig stoken, slapen en afkoelen', [
        'Kies één kleine kamer, leef er samen en hou de deur dicht.',
        'Hang dekens voor ramen en kieren en leg iets isolerends op de vloer.',
        'Draag kleding in lagen, met muts en sokken, en blijf droog.',
        'Stook het liefst met een kachel die naar buiten afvoert en laat verse lucht binnen. Een verplaatsbare kachel is een noodoplossing: alleen een toestel voor binnen, met een raam op een kier en een CO-melder, hooguit 1 uur aan één stuk, nooit in een slaapkamer of terwijl je slaapt. Krijgen jullie hoofdpijn of worden jullie misselijk, ga dan meteen naar buiten: dat kan CO zijn.',
        'Bij hitte: overdag alles dicht en donker, ’s nachts luchten, veel drinken en je huid nat maken.',
      ]],
      licht: ['Licht en stroom', 'Lampen, opladen, batterijen en zonnepanelen', [
        'Leg lampen, batterijen en powerbanks op één vaste plek.',
        'Zet je telefoon in vliegtuigstand en op energiebesparing. Bewaar hem voor deze gids en de kaart.',
        'Laad bij in de auto, met de motor alleen in de open lucht, of met een zonnepaneel.',
        'Zet een kaars stevig op een onbrandbare ondergrond en laat ze nooit alleen.',
        'Een generator draait altijd buiten, ver van ramen en deuren.',
      ]],
      gezondheid: ['Gezondheid', 'Verzorgen als er geen arts of apotheek is', [
        'Kijk eerst wie in gevaar is: reageert hij niet, ademt hij niet normaal of bloedt hij hevig?',
        'Leg geneesmiddelen, verband en de lijst van wie wat neemt bij elkaar.',
        'Druk op een wonde tot het bloeden stopt. Spoel een gewone wonde daarna met schoon water, dek ze af en kijk er elke dag naar.',
        'Laat wie braakt of diarree heeft vaak kleine beetjes drinken.',
        'Zoek nu al op de kaart het dichtstbijzijnde ziekenhuis en de weg ernaartoe.',
      ]],
      hygiene: ['Hygiëne en toilet', 'Toilet, wassen, afval en ongedierte', [
        'Spoel het toilet door met een emmer water, zolang het riool werkt.',
        'Werkt het riool niet, gebruik dan een emmer met een stevige zak, een deksel en iets dat vocht opneemt.',
        'Was je handen met zeep na het toilet en voor het eten, ook met weinig water.',
        'Bewaar afval dicht en ver van eten en water.',
      ]],
      contact: ['Nieuws en contact', 'Radio, afspraken, berichten en hulp roepen', [
        'Luister op vaste uren naar een radio op batterijen of de autoradio.',
        'Spreek een vaste plek en een vast uur af, en laat een briefje achter als je weggaat.',
        'Ga langs bij de buren, eerst bij wie alleen woont of zorg nodig heeft.',
        'Een sms komt soms door als bellen niet lukt.',
        'Is er levensgevaar en lukt 112 bellen niet, stuur dan iemand naar de dichtstbijzijnde brandweer, politie of spoed. Ze staan op de kaart.',
      ]],
      huis: ['Huis en herstel', 'Afsluiten, vuur, vorst en schade', [
        'Zet toestellen uit die warm worden. Zo starten ze niet onbewaakt als de stroom terugkomt.',
        'Ruik je gas: maak geen vlam of vonk, raak geen schakelaar aan, open ramen en deuren en ga naar buiten.',
        'Vriest het en is er geen verwarming, sluit dan het water af en laat de leidingen leeglopen. Vang het water op.',
        'Hou een blustoestel of blusdeken bij de hand als er vuur of kaarsen branden.',
      ]],
      veiligheid: ['Buurt en veiligheid', 'Samenwerken, woning beveiligen, geld en papieren', [
        'Maak met de buren een lijst: wie woont hier, wie kan wat en wie heeft hulp nodig.',
        'Doe deuren en ramen op slot, ook als je thuis bent.',
        'Ga met twee op pad en zeg waar je heen gaat en wanneer je terug bent.',
        'Ga weg bij ruzie of gedrang.',
        'Hou cash in kleine biljetten en je papieren bij elkaar, droog en uit het zicht.',
      ]],
      schuilen: ['Schuilen', 'Straling, giftige wolk, aanval en oorlog', [
        'Bij straling of een giftige wolk: ga naar binnen, sluit ramen, deuren en ventilatie en blijf binnen. Ga bij een giftige wolk niet naar de kelder.',
        'Bij een aanval uit de lucht: ga naar een kelder of midden in het gebouw, weg van ramen, met minstens twee muren tussen jou en buiten.',
        'Was je buiten bij straling, trek dan aan de deur je bovenkleren uit en was je met water en zeep.',
        'Zet water, eten, licht, een radio en een emmer klaar op je schuilplek.',
        'Neem jodiumtabletten alleen als de overheid het zegt.',
      ]],
      onderweg: ['Vertrekken en buiten', 'Weggaan, de weg vinden en buiten overleven', [
        'Blijf thuis als je huis veilig is en je water hebt. Vertrek op tijd als water of vuur nadert of als de overheid het vraagt.',
        'Neem water, eten, warme kleding, geneesmiddelen, papieren, cash, licht en een kaart mee.',
        'Laat een briefje achter: wie, waarheen en hoe laat vertrokken.',
        'Bekijk de weg op de offline kaart en kies ook een tweede weg.',
        'Moet je buiten blijven: zorg eerst dat je droog en uit de wind bent, dan voor water, dan pas voor eten.',
      ]],
      gezin: ['Gezin en dagindeling', 'Dagritme, kinderen, lessen, spel en dieren', [
        'Hou vaste uren aan om op te staan, te eten, te werken en te slapen.',
        'Vertel kinderen eerlijk en kort wat er gebeurt en geef hun een taak.',
        'Verdeel het werk: water halen, koken, zorgen en wacht houden. Wissel af en rust.',
        'Reken de dieren mee bij water en voer.',
      ]],
    },
  },
  fr: {
    kop: 'De quoi avez-vous besoin ?',
    begin: ['72 heures sans rien', 'Pas de courant, d’eau, de chauffage ni d’internet, et rien à la maison ? Commencez ici'],
    daarna: ['Cela dure plus de 3 jours ?', 'Tenir des semaines sans électricité ni internet'],
    eerst: 'D’abord ceci', gidsen: 'Comment faire', hulpmiddelen: 'Outils', eerstehulp: 'Premiers secours', situaties: 'Situations',
    items: {
      water: ['Eau', 'Trouver, conserver, purifier et répartir', [
        'Remplissez tout tant que l’eau coule du robinet : d’abord bouteilles et casseroles pour boire, ensuite seaux et baignoire pour vous laver et tirer la chasse.',
        'Comptez 3 litres par personne et par jour pour boire et cuisiner. Gardez-les séparés de l’eau de lavage.',
        'Buvez d’abord l’eau dont vous êtes sûr. Clarifiez toute autre eau et faites-la bouillir au moins 5 minutes.',
        'Le chauffe-eau et la citerne d’eau de pluie sont votre réserve. Purifiez l’eau de pluie avant de la boire.',
      ]],
      eten: ['Manger et cuisiner', 'Repas chauds, conservation et tenir des semaines', [
        'Mangez d’abord le contenu du réfrigérateur, puis du congélateur, puis la réserve sèche.',
        'Gardez réfrigérateur et congélateur fermés et sortez tout en une fois.',
        'Notez ce que vous avez et répartissez-le sur les jours.',
        'N’utilisez un barbecue ou un réchaud de camping que dehors. À l’intérieur, il dégage du monoxyde de carbone, qui est mortel.',
      ]],
      warmte: ['Chaleur et fraîcheur', 'Rester au chaud, chauffer sans danger, dormir et se rafraîchir', [
        'Choisissez une seule petite pièce, vivez-y ensemble et gardez la porte fermée.',
        'Pendez des couvertures devant les fenêtres et les fentes et posez un isolant sur le sol.',
        'Portez plusieurs couches de vêtements, un bonnet et des chaussettes, et restez au sec.',
        'Chauffez de préférence avec un poêle raccordé vers l’extérieur et laissez entrer de l’air frais. Un poêle mobile est une solution de secours : uniquement un appareil prévu pour l’intérieur, avec une fenêtre entrouverte et un détecteur de CO, 1 heure d’affilée au maximum, jamais dans une chambre ni pendant que vous dormez. En cas de maux de tête ou de nausées, sortez tout de suite : cela peut être du CO.',
        'Par forte chaleur : tout fermer et assombrir le jour, aérer la nuit, boire beaucoup et mouiller la peau.',
      ]],
      licht: ['Lumière et courant', 'Lampes, recharge, piles et panneaux solaires', [
        'Rangez lampes, piles et batteries externes à un endroit fixe.',
        'Mettez votre téléphone en mode avion et en économie d’énergie. Gardez-le pour ce guide et la carte.',
        'Rechargez dans la voiture, moteur en marche uniquement en plein air, ou avec un panneau solaire.',
        'Posez une bougie bien stable sur un support incombustible et ne la laissez jamais seule.',
        'Un groupe électrogène tourne toujours dehors, loin des fenêtres et des portes.',
      ]],
      gezondheid: ['Santé', 'Soigner sans médecin ni pharmacie', [
        'Regardez d’abord qui est en danger : la personne ne réagit pas, ne respire pas normalement ou saigne abondamment ?',
        'Rassemblez les médicaments, les pansements et la liste de qui prend quoi.',
        'Appuyez sur une plaie jusqu’à ce que le saignement s’arrête. Rincez ensuite une plaie ordinaire à l’eau propre, couvrez-la et regardez-la chaque jour.',
        'Faites boire souvent de petites quantités à la personne qui vomit ou a la diarrhée.',
        'Cherchez dès maintenant sur la carte l’hôpital le plus proche et le chemin pour y aller.',
      ]],
      hygiene: ['Hygiène et toilettes', 'Toilettes, lavage, déchets et nuisibles', [
        'Rincez les toilettes avec un seau d’eau tant que l’égout fonctionne.',
        'Si l’égout ne fonctionne plus, utilisez un seau avec un sac solide, un couvercle et une matière absorbante.',
        'Lavez-vous les mains au savon après les toilettes et avant de manger, même avec peu d’eau.',
        'Gardez les déchets fermés et loin de la nourriture et de l’eau.',
      ]],
      contact: ['Nouvelles et contact', 'Radio, rendez-vous, messages et appel à l’aide', [
        'Écoutez à heures fixes une radio à piles ou l’autoradio.',
        'Convenez d’un lieu et d’une heure fixes, et laissez un mot quand vous partez.',
        'Passez chez les voisins, d’abord chez ceux qui vivent seuls ou ont besoin de soins.',
        'Un SMS passe parfois quand un appel échoue.',
        'En cas de danger de mort, si le 112 est injoignable, envoyez quelqu’un aux pompiers, à la police ou aux urgences les plus proches. Ils figurent sur la carte.',
      ]],
      huis: ['Maison et réparations', 'Couper, feu, gel et dégâts', [
        'Éteignez les appareils qui chauffent. Ainsi, ils ne redémarrent pas sans surveillance au retour du courant.',
        'Si vous sentez du gaz : ni flamme ni étincelle, ne touchez aucun interrupteur, ouvrez portes et fenêtres et sortez.',
        'S’il gèle et que rien ne chauffe, coupez l’eau et videz les conduites. Récupérez l’eau.',
        'Gardez un extincteur ou une couverture anti-feu à portée de main quand un feu ou des bougies brûlent.',
      ]],
      veiligheid: ['Voisinage et sécurité', 'S’entraider, protéger le logement, argent et papiers', [
        'Faites une liste avec les voisins : qui habite ici, qui sait faire quoi et qui a besoin d’aide.',
        'Fermez portes et fenêtres à clé, même quand vous êtes chez vous.',
        'Sortez à deux et dites où vous allez et quand vous revenez.',
        'Éloignez-vous en cas de dispute ou de bousculade.',
        'Gardez de l’argent liquide en petites coupures et vos papiers ensemble, au sec et hors de vue.',
      ]],
      schuilen: ['S’abriter', 'Radiation, nuage toxique, attaque et guerre', [
        'En cas de radiation ou de nuage toxique : entrez, fermez fenêtres, portes et ventilation et restez à l’intérieur. En cas de nuage toxique, n’allez pas à la cave.',
        'En cas d’attaque aérienne : allez dans une cave ou au centre du bâtiment, loin des fenêtres, avec au moins deux murs entre vous et l’extérieur.',
        'Si vous étiez dehors lors d’une radiation, ôtez vos vêtements de dessus à la porte et lavez-vous à l’eau et au savon.',
        'Préparez de l’eau, de la nourriture, de la lumière, une radio et un seau dans votre abri.',
        'Ne prenez des comprimés d’iode que si les autorités le demandent.',
      ]],
      onderweg: ['Partir et vivre dehors', 'Partir, s’orienter et survivre dehors', [
        'Restez chez vous si la maison est sûre et que vous avez de l’eau. Partez à temps si l’eau ou le feu approche ou si les autorités le demandent.',
        'Emportez de l’eau, de la nourriture, des vêtements chauds, vos médicaments, vos papiers, de l’argent liquide, une lampe et une carte.',
        'Laissez un mot : qui, vers où et à quelle heure vous êtes parti.',
        'Regardez le trajet sur la carte hors ligne et choisissez aussi un second itinéraire.',
        'Si vous devez rester dehors : mettez-vous d’abord au sec et à l’abri du vent, cherchez ensuite de l’eau, puis seulement de la nourriture.',
      ]],
      gezin: ['Famille et journée', 'Rythme, enfants, leçons, jeux et animaux', [
        'Gardez des heures fixes pour se lever, manger, travailler et dormir.',
        'Dites aux enfants honnêtement et brièvement ce qui se passe et donnez-leur une tâche.',
        'Répartissez le travail : chercher l’eau, cuisiner, soigner et monter la garde. Relayez-vous et reposez-vous.',
        'Comptez aussi les animaux pour l’eau et la nourriture.',
      ]],
    },
  },
  de: {
    kop: 'Was brauchen Sie?',
    begin: ['72 Stunden ohne alles', 'Kein Strom, kein Wasser, keine Heizung, kein Internet und nichts im Haus? Hier beginnen'],
    daarna: ['Dauert es länger als 3 Tage?', 'Wochen ohne Strom und Internet überstehen'],
    eerst: 'Zuerst das', gidsen: 'So geht es', hulpmiddelen: 'Werkzeuge', eerstehulp: 'Erste Hilfe', situaties: 'Lagen',
    items: {
      water: ['Wasser', 'Finden, lagern, reinigen und einteilen', [
        'Füllen Sie alles, solange noch Wasser aus dem Hahn kommt: zuerst Flaschen und Töpfe zum Trinken, danach Eimer und Badewanne zum Waschen und Spülen.',
        'Rechnen Sie mit 3 Litern pro Person und Tag zum Trinken und Kochen. Halten Sie sie vom Waschwasser getrennt.',
        'Trinken Sie zuerst das Wasser, bei dem Sie sicher sind. Anderes Wasser klären Sie und lassen es mindestens 5 Minuten kochen.',
        'Boiler und Regenwasserzisterne sind Ihre Reserve. Reinigen Sie Regenwasser, bevor Sie es trinken.',
      ]],
      eten: ['Essen und Kochen', 'Warm essen, haltbar machen und Wochen auskommen', [
        'Essen Sie zuerst, was im Kühlschrank liegt, dann das Gefriergut, dann den trockenen Vorrat.',
        'Halten Sie Kühl- und Gefrierschrank geschlossen und nehmen Sie alles auf einmal heraus.',
        'Schreiben Sie auf, was da ist, und teilen Sie es auf die Tage auf.',
        'Benutzen Sie Grill oder Campingkocher nur im Freien. Drinnen entsteht Kohlenmonoxid, und das ist tödlich.',
      ]],
      warmte: ['Wärme und Kühle', 'Warm bleiben, sicher heizen, schlafen und abkühlen', [
        'Wählen Sie einen kleinen Raum, leben Sie dort zusammen und halten Sie die Tür geschlossen.',
        'Hängen Sie Decken vor Fenster und Ritzen und legen Sie etwas Isolierendes auf den Boden.',
        'Tragen Sie Kleidung in Schichten, mit Mütze und Socken, und bleiben Sie trocken.',
        'Heizen Sie am besten mit einem Ofen mit Abzug nach draußen und lassen Sie frische Luft herein. Ein tragbarer Ofen ist eine Notlösung: nur ein Gerät für innen, mit einem Fenster einen Spalt offen und einem CO-Melder, höchstens 1 Stunde am Stück, nie in einem Schlafzimmer oder während Sie schlafen. Bei Kopfschmerzen oder Übelkeit sofort ins Freie: Das kann CO sein.',
        'Bei Hitze: tagsüber alles geschlossen und dunkel, nachts lüften, viel trinken und die Haut befeuchten.',
      ]],
      licht: ['Licht und Strom', 'Lampen, Laden, Batterien und Solarmodule', [
        'Legen Sie Lampen, Batterien und Powerbanks an einen festen Platz.',
        'Schalten Sie Ihr Telefon in den Flugmodus und auf Energiesparen. Heben Sie es für diesen Ratgeber und die Karte auf.',
        'Laden Sie im Auto, mit laufendem Motor nur im Freien, oder mit einem Solarmodul.',
        'Stellen Sie eine Kerze fest auf eine nicht brennbare Unterlage und lassen Sie sie nie allein.',
        'Ein Generator läuft immer draußen, weit weg von Fenstern und Türen.',
      ]],
      gezondheid: ['Gesundheit', 'Versorgen ohne Arzt oder Apotheke', [
        'Sehen Sie zuerst, wer in Gefahr ist: Reagiert die Person nicht, atmet sie nicht normal oder blutet sie stark?',
        'Legen Sie Medikamente, Verbandmaterial und die Liste, wer was nimmt, zusammen.',
        'Drücken Sie auf eine Wunde, bis die Blutung aufhört. Spülen Sie eine gewöhnliche Wunde danach mit sauberem Wasser, decken Sie sie ab und sehen Sie täglich nach.',
        'Lassen Sie Personen mit Erbrechen oder Durchfall oft kleine Mengen trinken.',
        'Suchen Sie schon jetzt auf der Karte das nächste Krankenhaus und den Weg dorthin.',
      ]],
      hygiene: ['Hygiene und Toilette', 'Toilette, Waschen, Abfall und Ungeziefer', [
        'Spülen Sie die Toilette mit einem Eimer Wasser, solange die Kanalisation funktioniert.',
        'Funktioniert sie nicht mehr, nehmen Sie einen Eimer mit festem Beutel, Deckel und etwas, das Feuchtigkeit bindet.',
        'Waschen Sie sich nach der Toilette und vor dem Essen die Hände mit Seife, auch mit wenig Wasser.',
        'Bewahren Sie Abfall geschlossen und weit weg von Essen und Wasser auf.',
      ]],
      contact: ['Nachrichten und Kontakt', 'Radio, Absprachen, Botschaften und Hilfe rufen', [
        'Hören Sie zu festen Zeiten ein Batterieradio oder das Autoradio.',
        'Vereinbaren Sie einen festen Ort und eine feste Zeit, und hinterlassen Sie einen Zettel, wenn Sie gehen.',
        'Gehen Sie bei den Nachbarn vorbei, zuerst bei denen, die allein leben oder Pflege brauchen.',
        'Eine SMS kommt manchmal durch, wenn ein Anruf nicht gelingt.',
        'Bei Lebensgefahr, wenn die 112 nicht erreichbar ist: Schicken Sie jemanden zur nächsten Feuerwehr, Polizei oder Notaufnahme. Sie stehen auf der Karte.',
      ]],
      huis: ['Haus und Reparatur', 'Abstellen, Feuer, Frost und Schäden', [
        'Schalten Sie Geräte aus, die heiß werden. So starten sie nicht unbeaufsichtigt, wenn der Strom zurückkommt.',
        'Riechen Sie Gas: keine Flamme, keine Funken, keinen Schalter berühren, Fenster und Türen öffnen und ins Freie gehen.',
        'Friert es und fehlt die Heizung, stellen Sie das Wasser ab und lassen Sie die Leitungen leerlaufen. Fangen Sie das Wasser auf.',
        'Halten Sie einen Feuerlöscher oder eine Löschdecke bereit, wenn Feuer oder Kerzen brennen.',
      ]],
      veiligheid: ['Nachbarschaft und Sicherheit', 'Zusammenarbeiten, Wohnung sichern, Geld und Papiere', [
        'Machen Sie mit den Nachbarn eine Liste: Wer wohnt hier, wer kann was und wer braucht Hilfe?',
        'Schließen Sie Türen und Fenster ab, auch wenn Sie zu Hause sind.',
        'Gehen Sie zu zweit los und sagen Sie, wohin Sie gehen und wann Sie zurück sind.',
        'Gehen Sie bei Streit oder Gedränge weg.',
        'Bewahren Sie Bargeld in kleinen Scheinen und Ihre Papiere zusammen auf, trocken und außer Sicht.',
      ]],
      schuilen: ['Schutz suchen', 'Strahlung, giftige Wolke, Angriff und Krieg', [
        'Bei Strahlung oder einer giftigen Wolke: Gehen Sie hinein, schließen Sie Fenster, Türen und Lüftung und bleiben Sie drinnen. Gehen Sie bei einer giftigen Wolke nicht in den Keller.',
        'Bei einem Luftangriff: Gehen Sie in einen Keller oder in die Mitte des Gebäudes, weg von Fenstern, mit mindestens zwei Wänden zwischen Ihnen und draußen.',
        'Waren Sie bei Strahlung draußen, ziehen Sie an der Tür die Oberbekleidung aus und waschen Sie sich mit Wasser und Seife.',
        'Stellen Sie Wasser, Essen, Licht, ein Radio und einen Eimer in Ihrem Schutzraum bereit.',
        'Nehmen Sie Jodtabletten nur, wenn die Behörden es sagen.',
      ]],
      onderweg: ['Aufbrechen und draußen', 'Weggehen, den Weg finden und draußen überleben', [
        'Bleiben Sie zu Hause, wenn das Haus sicher ist und Sie Wasser haben. Brechen Sie rechtzeitig auf, wenn Wasser oder Feuer näher kommt oder die Behörden es verlangen.',
        'Nehmen Sie Wasser, Essen, warme Kleidung, Medikamente, Papiere, Bargeld, Licht und eine Karte mit.',
        'Hinterlassen Sie einen Zettel: wer, wohin und wann aufgebrochen.',
        'Sehen Sie sich den Weg auf der Offline-Karte an und wählen Sie auch einen zweiten Weg.',
        'Müssen Sie draußen bleiben: Sorgen Sie zuerst dafür, dass Sie trocken und windgeschützt sind, dann für Wasser, erst danach für Essen.',
      ]],
      gezin: ['Familie und Tagesablauf', 'Rhythmus, Kinder, Unterricht, Spiele und Tiere', [
        'Halten Sie feste Zeiten zum Aufstehen, Essen, Arbeiten und Schlafen ein.',
        'Sagen Sie Kindern ehrlich und kurz, was passiert, und geben Sie ihnen eine Aufgabe.',
        'Teilen Sie die Arbeit auf: Wasser holen, kochen, pflegen und Wache halten. Wechseln Sie sich ab und ruhen Sie sich aus.',
        'Rechnen Sie die Tiere bei Wasser und Futter mit.',
      ]],
    },
  },
  en: {
    kop: 'What do you need?',
    begin: ['72 hours with nothing', 'No power, water, heating or internet, and nothing at home? Start here'],
    daarna: ['Lasting longer than 3 days?', 'Getting through weeks without power and internet'],
    eerst: 'Do this first', gidsen: 'How to do it', hulpmiddelen: 'Tools', eerstehulp: 'First aid', situaties: 'Situations',
    items: {
      water: ['Water', 'Finding, storing, purifying and sharing out', [
        'Fill everything while water still comes from the tap: first bottles and cooking pots for drinking, then buckets and the bath for washing and flushing.',
        'Allow 3 litres per person per day for drinking and cooking. Keep it apart from washing water.',
        'Drink the water you are sure of first. Clear any other water and boil it for at least 5 minutes.',
        'The hot water tank and the rainwater tank are your reserve. Purify rainwater before you drink it.',
      ]],
      eten: ['Food and cooking', 'Hot meals, preserving and lasting for weeks', [
        'Eat what is in the fridge first, then the freezer, then the dry supplies.',
        'Keep the fridge and freezer closed and take everything out in one go.',
        'Write down what you have and spread it over the days.',
        'Use a barbecue or camping stove outdoors only. Indoors it gives off carbon monoxide, which is deadly.',
      ]],
      warmte: ['Warmth and cooling', 'Staying warm, heating safely, sleeping and cooling down', [
        'Choose one small room, live in it together and keep the door closed.',
        'Hang blankets over windows and gaps and put something insulating on the floor.',
        'Wear clothes in layers, with a hat and socks, and stay dry.',
        'Preferably heat with a stove that vents outdoors, and let fresh air in. A portable heater is a last resort: only one made for indoor use, with a window slightly open and a CO alarm, for 1 hour at a time at most, never in a bedroom or while you sleep. If you get a headache or feel sick, go outside at once: it may be CO.',
        'In hot weather: keep everything closed and dark by day, air at night, drink plenty and wet your skin.',
      ]],
      licht: ['Light and power', 'Lamps, charging, batteries and solar panels', [
        'Keep lamps, batteries and power banks in one fixed place.',
        'Put your phone in flight mode and on battery saver. Save it for this guide and the map.',
        'Charge in the car, with the engine running only in the open air, or with a solar panel.',
        'Stand a candle firmly on a surface that cannot burn and never leave it alone.',
        'A generator always runs outdoors, far from windows and doors.',
      ]],
      gezondheid: ['Health', 'Caring for people without a doctor or pharmacy', [
        'First see who is in danger: not responding, not breathing normally or bleeding heavily?',
        'Put medicines, dressings and the list of who takes what together.',
        'Press on a wound until the bleeding stops. Then rinse an ordinary wound with clean water, cover it and look at it every day.',
        'Give someone who is vomiting or has diarrhoea small amounts to drink, often.',
        'Find the nearest hospital and the way there on the map now.',
      ]],
      hygiene: ['Hygiene and toilet', 'Toilet, washing, waste and pests', [
        'Flush the toilet with a bucket of water as long as the sewer works.',
        'If the sewer does not work, use a bucket with a strong bag, a lid and something that absorbs moisture.',
        'Wash your hands with soap after the toilet and before eating, even with little water.',
        'Keep waste closed and far from food and water.',
      ]],
      contact: ['News and contact', 'Radio, arrangements, messages and calling for help', [
        'Listen to a battery radio or the car radio at fixed times.',
        'Agree on a fixed place and time, and leave a note when you go out.',
        'Call on the neighbours, first on those who live alone or need care.',
        'A text message sometimes gets through when a call does not.',
        'If a life is in danger and you cannot reach 112, send someone to the nearest fire station, police station or emergency department. They are on the map.',
      ]],
      huis: ['Home and repairs', 'Shutting off, fire, frost and damage', [
        'Switch off appliances that get hot. That way they do not start unattended when the power returns.',
        'If you smell gas: no flame or spark, touch no switch, open windows and doors and go outside.',
        'If it is freezing and there is no heating, shut off the water and drain the pipes. Catch the water.',
        'Keep a fire extinguisher or fire blanket at hand when a fire or candles are burning.',
      ]],
      veiligheid: ['Neighbourhood and safety', 'Working together, securing your home, money and papers', [
        'Make a list with the neighbours: who lives here, who can do what and who needs help.',
        'Lock doors and windows, even when you are at home.',
        'Go out in pairs and say where you are going and when you will be back.',
        'Walk away from arguments and crushes.',
        'Keep cash in small notes and your papers together, dry and out of sight.',
      ]],
      schuilen: ['Taking shelter', 'Radiation, toxic cloud, attack and war', [
        'For radiation or a toxic cloud: go inside, close windows, doors and ventilation and stay inside. For a toxic cloud, do not go to the cellar.',
        'For an air attack: go to a cellar or the middle of the building, away from windows, with at least two walls between you and the outside.',
        'If you were outside during radiation, take off your outer clothes at the door and wash with soap and water.',
        'Put water, food, light, a radio and a bucket ready in your shelter.',
        'Take iodine tablets only when the authorities say so.',
      ]],
      onderweg: ['Leaving and outdoors', 'Leaving, finding the way and surviving outdoors', [
        'Stay at home if your house is safe and you have water. Leave in time if water or fire is approaching or the authorities ask you to.',
        'Take water, food, warm clothes, medicines, papers, cash, a light and a map.',
        'Leave a note: who, where to and what time you left.',
        'Look at the route on the offline map and choose a second route too.',
        'If you have to stay outdoors: first get dry and out of the wind, then find water, and only then food.',
      ]],
      gezin: ['Family and daily life', 'Routine, children, lessons, games and animals', [
        'Keep fixed times for getting up, eating, working and sleeping.',
        'Tell children honestly and briefly what is happening and give them a task.',
        'Share the work: fetching water, cooking, caring and keeping watch. Take turns and rest.',
        'Count the animals when you plan water and food.',
      ]],
    },
  },
};
