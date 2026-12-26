import type { Taal } from '../talen';

const nl = {
  titel: 'Meten en schatten',
  uitleg: 'Afstand, hoogte, helling en lengte bepalen met je handen, je passen en dit toestel.',
  onderdelen: { duim: 'Duimsprong', bekend: 'Bekende hoogte', hoogte: 'Boom of gebouw', waterpas: 'Waterpas', liniaal: 'Liniaal', passen: 'Passen tellen', looptijd: 'Looptijd' },
  invullen: 'Vul de velden in.', ongeveer: (x: string) => `Ongeveer ${x}`,
  duim: {
    titel: 'Afstand met de duimsprong',
    stappen: ['Strek je arm, steek je duim omhoog en sluit een oog.', 'Zet je duim op iets in de verte.', 'Beweeg niet en kijk met het andere oog. Je duim springt opzij.', 'Schat hoeveel meter de sprong daar in het landschap is, bijvoorbeeld met een huis (10 m) of een auto (4,5 m).'],
    sprong: 'Sprong in het landschap (m)', eigen: 'Eigen maten instellen', arm: 'Oog tot duim (cm)', ogen: 'Tussen je pupillen (mm)', uitleg: 'De afstand is ongeveer tien keer de sprong. De schatting van de sprong bepaalt hoe goed het klopt: reken op 20 tot 30 % verschil.',
  },
  bekend: {
    titel: 'Afstand tot iets met een bekende hoogte', wat: 'Wat zie je?', zelf: 'Andere hoogte',
    dingen: [['Volwassene', 1.7], ['Deur', 2], ['Bestelwagen', 2.5], ['Vrachtwagen', 4], ['Verdieping van een huis', 3], ['Huis met twee verdiepingen en dak', 9]] as [string, number][],
    hoogte: 'Hoogte (m)', manier: 'Hoe meet je?', lat: 'Liniaal op armlengte', hoek: 'Hoek', mm: 'Afgelezen op de liniaal (mm)', graden: 'Hoek van voet tot top (°)',
    uitleg: 'Houd de liniaal rechtop met gestrekte arm en lees af hoe groot het voorwerp lijkt. Op armlengte is een pink ongeveer 1° breed, drie vingers 5°, een vuist 10° en een gespreide hand 20°.',
  },
  hoogte: {
    titel: 'Hoogte van een boom of gebouw', afstand: 'Afstand tot de voet (m)', top: 'Hoek naar de top (°)', voet: 'Hoek naar de voet (°)', ooghoogte: 'Ooghoogte (m), als je de voet niet meet',
    sensor: 'Hellingsensor gebruiken', sensorUit: 'Sensor uit', richt: 'Kijk langs de lange zijde van het toestel en richt de bovenkant op het punt.', zetTop: 'Dit is de top', zetVoet: 'Dit is de voet', nu: (g: string) => `Hoek nu: ${g}°`,
    geen: 'Dit toestel heeft geen hellingsensor of je gaf geen toestemming. Vul de hoeken zelf in.',
    uitleg: 'Ga ongeveer even ver staan als het voorwerp hoog is. De voet ligt lager dan je oog: die hoek is negatief. Een graad verschil bij 45° geeft al 3 tot 4 % fout.',
    schaduwTitel: 'Zonder sensor, met de schaduw', stok: 'Lengte van een stok (m)', schaduwStok: 'Schaduw van de stok (m)', schaduw: 'Schaduw van de boom (m)', omval: 'Kan de boom omvallen? Blijf dan minstens twee keer zijn hoogte weg.',
  },
  waterpas: {
    titel: 'Waterpas en hellingmeter', start: 'Waterpas starten', stop: 'Stoppen', nul: 'Hier op nul zetten', nulWeg: 'Nulpunt wissen',
    plat: (g: string, p: string) => `Helling ${g}° (${p} %)`, rand: (g: string) => `Zijkant ${g}° scheef`, recht: 'Waterpas',
    uitleg: 'Leg het toestel plat op het oppervlak, of zet het rechtop op een zijkant. Een bult van de camera maakt de meting scheef: gebruik dan een lat, of zet het nulpunt op een vlak dat zeker recht is. Leg het toestel omgekeerd neer en meet opnieuw ter controle.',
    lang: 'Lange zijde', kort: 'Korte zijde', beeld: 'Luchtbel van de waterpas',
  },
  liniaal: {
    titel: 'Liniaal', open: 'Liniaal openen', ijk: 'IJken met een bankkaart', sluit: 'Sluiten', klaar: 'Klaar', nietGeijkt: 'Nog niet geijkt: de streepjes kunnen tot 20 % afwijken.', geijkt: 'Geijkt voor dit scherm.',
    uitleg: 'Elk scherm toont een andere maat. IJk de liniaal eerst met een bankkaart, identiteitskaart of rijbewijs. Die hebben allemaal dezelfde grootte: 85,6 bij 54 mm.',
    stap: 'Leg de korte zijde van de kaart op het vlak. Verschuif tot de breedte precies past.', breedte: 'Breedte van het vlak', smaller: 'Smaller', breder: 'Breder', beeld: (c: string) => `Liniaal van ${c} cm`,
  },
  passen: {
    titel: 'Passen tellen', per: 'Passen per 100 meter', aantal: 'Aantal passen', honderd: '100 meter erbij', terug: 'Een terug', wis: 'Op nul', stand: (m: string) => `${m} gelopen`,
    uitleg: 'Loop 100 meter op een bekend stuk weg en tel je passen. Voor de meeste volwassenen zijn het er 120 tot 140. Bergop, in het donker, in zand of met een zware rugzak zijn het er meer.',
    teller: 'Tel tijdens het lopen tot je aantal voor 100 meter en tik dan. Zonder scherm: leg telkens een knoop in een touw of stop een steentje in je zak.',
  },
  looptijd: {
    titel: 'Looptijd', km: 'Afstand (km)', stijgen: 'Stijgen (m)', dalen: 'Dalen (m)', snelheid: 'Snelheid op vlak terrein (km/u)', terrein: 'Terrein', pad: 'Weg of pad', naast: 'Naast het pad: veld, bos, zand',
    uit: (a: string, b: string) => `${a} tot ${b}`, uitEen: (a: string) => `Ongeveer ${a}`, aankomst: (a: string, b: string) => `Vertrek je nu, dan kom je aan tussen ${a} en ${b}.`, duur: (u: number, m: number) => (u ? `${u} u ${String(m).padStart(2, '0')} min` : `${m} min`),
    uitleg: 'Zonder pauzes. De korte tijd geldt voor geoefende stappers, de lange voor een rustig tempo. Met kinderen, zware bagage, sneeuw of in het donker duurt het langer. Tel 10 minuten pauze per uur bij.', kinderen: 'Een groep gaat zo snel als de traagste. Met jonge kinderen reken je 2 tot 3 km per uur.', licht: 'Hoeveel daglicht is er nog?',
  },
};
export type MetenTekst = typeof nl;

export const METEN: Record<Taal, MetenTekst> = {
  nl,
  fr: {
    titel: 'Mesurer et estimer',
    uitleg: 'Déterminez une distance, une hauteur, une pente ou une longueur avec vos mains, vos pas et cet appareil.',
    onderdelen: { duim: 'Saut du pouce', bekend: 'Hauteur connue', hoogte: 'Arbre ou bâtiment', waterpas: 'Niveau à bulle', liniaal: 'Règle', passen: 'Compter ses pas', looptijd: 'Temps de marche' },
    invullen: 'Remplissez les champs.', ongeveer: (x) => `Environ ${x}`,
    duim: {
      titel: 'Distance avec le saut du pouce',
      stappen: ['Tendez le bras, levez le pouce et fermez un œil.', 'Placez le pouce sur un objet au loin.', "Ne bougez plus et regardez avec l'autre œil. Le pouce saute sur le côté.", 'Estimez combien de mètres mesure ce saut dans le paysage, par exemple avec une maison (10 m) ou une voiture (4,5 m).'],
      sprong: 'Saut dans le paysage (m)', eigen: 'Régler vos propres mesures', arm: "De l'œil au pouce (cm)", ogen: 'Entre les pupilles (mm)', uitleg: "La distance vaut environ dix fois le saut. Tout dépend de l'estimation du saut : comptez 20 à 30 % d'écart.",
    },
    bekend: {
      titel: "Distance d'un objet de hauteur connue", wat: 'Que voyez-vous ?', zelf: 'Autre hauteur',
      dingen: [['Adulte', 1.7], ['Porte', 2], ['Camionnette', 2.5], ['Camion', 4], ["Étage d'une maison", 3], ['Maison à deux niveaux avec toit', 9]],
      hoogte: 'Hauteur (m)', manier: 'Comment mesurez-vous ?', lat: 'Règle à bout de bras', hoek: 'Angle', mm: 'Lu sur la règle (mm)', graden: 'Angle du pied au sommet (°)',
      uitleg: "Tenez la règle à la verticale, bras tendu, et lisez la taille apparente de l'objet. À bout de bras, le petit doigt couvre environ 1°, trois doigts 5°, un poing 10° et une main écartée 20°.",
    },
    hoogte: {
      titel: "Hauteur d'un arbre ou d'un bâtiment", afstand: 'Distance du pied (m)', top: 'Angle vers le sommet (°)', voet: 'Angle vers le pied (°)', ooghoogte: 'Hauteur des yeux (m), si vous ne mesurez pas le pied',
      sensor: "Utiliser le capteur d'inclinaison", sensorUit: 'Arrêter le capteur', richt: "Regardez le long du grand côté de l'appareil et pointez le haut vers le point.", zetTop: "C'est le sommet", zetVoet: "C'est le pied", nu: (g) => `Angle actuel : ${g}°`,
      geen: "Cet appareil n'a pas de capteur d'inclinaison ou vous n'avez pas donné l'autorisation. Saisissez les angles vous-même.",
      uitleg: "Placez-vous à peu près aussi loin que l'objet est haut. Le pied est plus bas que vos yeux : cet angle est négatif. À 45°, un degré d'écart donne déjà 3 à 4 % d'erreur.",
      schaduwTitel: "Sans capteur, avec l'ombre", stok: "Longueur d'un bâton (m)", schaduwStok: 'Ombre du bâton (m)', schaduw: "Ombre de l'arbre (m)", omval: "L'arbre risque de tomber ? Restez à au moins deux fois sa hauteur.",
    },
    waterpas: {
      titel: 'Niveau à bulle et inclinomètre', start: 'Démarrer le niveau', stop: 'Arrêter', nul: 'Mettre à zéro ici', nulWeg: 'Effacer le zéro',
      plat: (g, p) => `Pente ${g}° (${p} %)`, rand: (g) => `Côté incliné de ${g}°`, recht: 'De niveau',
      uitleg: "Posez l'appareil à plat sur la surface, ou debout sur un côté. La bosse de l'appareil photo fausse la mesure : utilisez une latte ou réglez le zéro sur une surface bien plane. Retournez l'appareil bout pour bout et mesurez à nouveau pour vérifier.",
      lang: 'Grand côté', kort: 'Petit côté', beeld: 'Bulle du niveau',
    },
    liniaal: {
      titel: 'Règle', open: 'Ouvrir la règle', ijk: 'Étalonner avec une carte bancaire', sluit: 'Fermer', klaar: 'Terminé', nietGeijkt: "Pas encore étalonnée : les graduations peuvent s'écarter de 20 %.", geijkt: 'Étalonnée pour cet écran.',
      uitleg: "Chaque écran affiche une taille différente. Étalonnez d'abord la règle avec une carte bancaire, une carte d'identité ou un permis de conduire. Tous ont la même taille : 85,6 sur 54 mm.",
      stap: 'Posez le petit côté de la carte sur la zone. Ajustez jusqu’à ce que la largeur corresponde exactement.', breedte: 'Largeur de la zone', smaller: 'Moins large', breder: 'Plus large', beeld: (c) => `Règle de ${c} cm`,
    },
    passen: {
      titel: 'Compter ses pas', per: 'Pas pour 100 mètres', aantal: 'Nombre de pas', honderd: 'Ajouter 100 mètres', terug: 'Un en moins', wis: 'Remettre à zéro', stand: (m) => `${m} parcourus`,
      uitleg: "Marchez 100 mètres sur un tronçon connu et comptez vos pas. La plupart des adultes en font 120 à 140. En montée, dans le noir, dans le sable ou avec un sac lourd, il en faut plus.",
      teller: "En marchant, comptez jusqu'à votre nombre pour 100 mètres, puis touchez le bouton. Sans écran : faites chaque fois un nœud dans une corde ou mettez un caillou en poche.",
    },
    looptijd: {
      titel: 'Temps de marche', km: 'Distance (km)', stijgen: 'Montée (m)', dalen: 'Descente (m)', snelheid: 'Vitesse sur le plat (km/h)', terrein: 'Terrain', pad: 'Route ou sentier', naast: 'Hors sentier : champ, forêt, sable',
      uit: (a, b) => `${a} à ${b}`, uitEen: (a) => `Environ ${a}`, aankomst: (a, b) => `En partant maintenant, vous arrivez entre ${a} et ${b}.`, duur: (u, m) => (u ? `${u} h ${String(m).padStart(2, '0')} min` : `${m} min`),
      uitleg: "Sans les pauses. Le temps court vaut pour des marcheurs entraînés, le temps long pour une allure tranquille. Avec des enfants, des bagages lourds, de la neige ou dans le noir, c'est plus long. Ajoutez 10 minutes de pause par heure.", kinderen: "Un groupe avance à l'allure du plus lent. Avec de jeunes enfants, comptez 2 à 3 km par heure.", licht: 'Combien de lumière du jour reste-t-il ?',
    },
  },
  de: {
    titel: 'Messen und schätzen',
    uitleg: 'Bestimmen Sie Entfernung, Höhe, Neigung und Länge mit Ihren Händen, Ihren Schritten und diesem Gerät.',
    onderdelen: { duim: 'Daumensprung', bekend: 'Bekannte Höhe', hoogte: 'Baum oder Gebäude', waterpas: 'Wasserwaage', liniaal: 'Lineal', passen: 'Schritte zählen', looptijd: 'Gehzeit' },
    invullen: 'Füllen Sie die Felder aus.', ongeveer: (x) => `Etwa ${x}`,
    duim: {
      titel: 'Entfernung mit dem Daumensprung',
      stappen: ['Strecken Sie den Arm, heben Sie den Daumen und schließen Sie ein Auge.', 'Halten Sie den Daumen auf einen Punkt in der Ferne.', 'Bewegen Sie sich nicht und schauen Sie mit dem anderen Auge. Der Daumen springt zur Seite.', 'Schätzen Sie, wie viele Meter der Sprung in der Landschaft beträgt, zum Beispiel anhand eines Hauses (10 m) oder Autos (4,5 m).'],
      sprong: 'Sprung in der Landschaft (m)', eigen: 'Eigene Maße einstellen', arm: 'Auge bis Daumen (cm)', ogen: 'Abstand der Pupillen (mm)', uitleg: 'Die Entfernung ist etwa das Zehnfache des Sprungs. Entscheidend ist, wie gut Sie den Sprung schätzen: Rechnen Sie mit 20 bis 30 % Abweichung.',
    },
    bekend: {
      titel: 'Entfernung zu etwas mit bekannter Höhe', wat: 'Was sehen Sie?', zelf: 'Andere Höhe',
      dingen: [['Erwachsener', 1.7], ['Tür', 2], ['Lieferwagen', 2.5], ['Lastwagen', 4], ['Stockwerk eines Hauses', 3], ['Zweistöckiges Haus mit Dach', 9]],
      hoogte: 'Höhe (m)', manier: 'Wie messen Sie?', lat: 'Lineal auf Armlänge', hoek: 'Winkel', mm: 'Am Lineal abgelesen (mm)', graden: 'Winkel vom Fuß zur Spitze (°)',
      uitleg: 'Halten Sie das Lineal senkrecht am ausgestreckten Arm und lesen Sie ab, wie groß der Gegenstand erscheint. Auf Armlänge ist ein kleiner Finger etwa 1° breit, drei Finger 5°, eine Faust 10° und eine gespreizte Hand 20°.',
    },
    hoogte: {
      titel: 'Höhe eines Baums oder Gebäudes', afstand: 'Entfernung zum Fuß (m)', top: 'Winkel zur Spitze (°)', voet: 'Winkel zum Fuß (°)', ooghoogte: 'Augenhöhe (m), wenn Sie den Fuß nicht messen',
      sensor: 'Neigungssensor verwenden', sensorUit: 'Sensor aus', richt: 'Schauen Sie an der langen Seite des Geräts entlang und richten Sie die Oberkante auf den Punkt.', zetTop: 'Das ist die Spitze', zetVoet: 'Das ist der Fuß', nu: (g) => `Winkel jetzt: ${g}°`,
      geen: 'Dieses Gerät hat keinen Neigungssensor oder Sie haben keine Erlaubnis gegeben. Geben Sie die Winkel selbst ein.',
      uitleg: 'Stellen Sie sich etwa so weit weg, wie der Gegenstand hoch ist. Der Fuß liegt tiefer als Ihr Auge: Dieser Winkel ist negativ. Bei 45° ergibt ein Grad Abweichung schon 3 bis 4 % Fehler.',
      schaduwTitel: 'Ohne Sensor, mit dem Schatten', stok: 'Länge eines Stocks (m)', schaduwStok: 'Schatten des Stocks (m)', schaduw: 'Schatten des Baums (m)', omval: 'Könnte der Baum umfallen? Halten Sie mindestens das Doppelte seiner Höhe Abstand.',
    },
    waterpas: {
      titel: 'Wasserwaage und Neigungsmesser', start: 'Wasserwaage starten', stop: 'Beenden', nul: 'Hier auf null setzen', nulWeg: 'Nullpunkt löschen',
      plat: (g, p) => `Neigung ${g}° (${p} %)`, rand: (g) => `Kante ${g}° schief`, recht: 'Waagerecht',
      uitleg: 'Legen Sie das Gerät flach auf die Oberfläche oder stellen Sie es auf eine Kante. Eine vorstehende Kamera verfälscht die Messung: Verwenden Sie eine Latte oder setzen Sie den Nullpunkt auf einer sicher ebenen Fläche. Drehen Sie das Gerät zur Kontrolle um 180° und messen Sie erneut.',
      lang: 'Lange Seite', kort: 'Kurze Seite', beeld: 'Libelle der Wasserwaage',
    },
    liniaal: {
      titel: 'Lineal', open: 'Lineal öffnen', ijk: 'Mit einer Bankkarte kalibrieren', sluit: 'Schließen', klaar: 'Fertig', nietGeijkt: 'Noch nicht kalibriert: Die Striche können bis zu 20 % abweichen.', geijkt: 'Für diesen Bildschirm kalibriert.',
      uitleg: 'Jeder Bildschirm zeigt eine andere Größe. Kalibrieren Sie das Lineal zuerst mit einer Bankkarte, einem Personalausweis oder einem Führerschein. Sie sind alle gleich groß: 85,6 mal 54 mm.',
      stap: 'Legen Sie die kurze Seite der Karte auf die Fläche. Verschieben Sie, bis die Breite genau passt.', breedte: 'Breite der Fläche', smaller: 'Schmaler', breder: 'Breiter', beeld: (c) => `Lineal von ${c} cm`,
    },
    passen: {
      titel: 'Schritte zählen', per: 'Schritte pro 100 Meter', aantal: 'Anzahl Schritte', honderd: '100 Meter dazu', terug: 'Einen zurück', wis: 'Auf null', stand: (m) => `${m} zurückgelegt`,
      uitleg: 'Gehen Sie 100 Meter auf einem bekannten Wegstück und zählen Sie Ihre Schritte. Bei den meisten Erwachsenen sind es 120 bis 140. Bergauf, im Dunkeln, im Sand oder mit schwerem Rucksack sind es mehr.',
      teller: 'Zählen Sie beim Gehen bis zu Ihrer Zahl für 100 Meter und tippen Sie dann. Ohne Bildschirm: Machen Sie jedes Mal einen Knoten in eine Schnur oder stecken Sie einen Stein in die Tasche.',
    },
    looptijd: {
      titel: 'Gehzeit', km: 'Strecke (km)', stijgen: 'Aufstieg (m)', dalen: 'Abstieg (m)', snelheid: 'Tempo in der Ebene (km/h)', terrein: 'Gelände', pad: 'Straße oder Weg', naast: 'Abseits des Wegs: Feld, Wald, Sand',
      uit: (a, b) => `${a} bis ${b}`, uitEen: (a) => `Etwa ${a}`, aankomst: (a, b) => `Wenn Sie jetzt losgehen, kommen Sie zwischen ${a} und ${b} an.`, duur: (u, m) => (u ? `${u} Std. ${String(m).padStart(2, '0')} Min.` : `${m} Min.`),
      uitleg: 'Ohne Pausen. Die kurze Zeit gilt für geübte Wanderer, die lange für ein ruhiges Tempo. Mit Kindern, schwerem Gepäck, Schnee oder im Dunkeln dauert es länger. Rechnen Sie 10 Minuten Pause pro Stunde dazu.', kinderen: 'Eine Gruppe geht so schnell wie der Langsamste. Mit kleinen Kindern rechnen Sie mit 2 bis 3 km pro Stunde.', licht: 'Wie viel Tageslicht bleibt noch?',
    },
  },
  en: {
    titel: 'Measure and estimate',
    uitleg: 'Work out distance, height, slope and length with your hands, your steps and this device.',
    onderdelen: { duim: 'Thumb jump', bekend: 'Known height', hoogte: 'Tree or building', waterpas: 'Spirit level', liniaal: 'Ruler', passen: 'Counting steps', looptijd: 'Walking time' },
    invullen: 'Fill in the fields.', ongeveer: (x) => `About ${x}`,
    duim: {
      titel: 'Distance with the thumb jump',
      stappen: ['Stretch out your arm, raise your thumb and close one eye.', 'Line your thumb up with something in the distance.', 'Do not move, and look with the other eye. Your thumb jumps sideways.', 'Estimate how many metres the jump is in the landscape, for example using a house (10 m) or a car (4.5 m).'],
      sprong: 'Jump in the landscape (m)', eigen: 'Set your own measurements', arm: 'Eye to thumb (cm)', ogen: 'Between your pupils (mm)', uitleg: 'The distance is about ten times the jump. It is only as good as your estimate of the jump: allow for a 20 to 30% difference.',
    },
    bekend: {
      titel: 'Distance to something of known height', wat: 'What do you see?', zelf: 'Other height',
      dingen: [['Adult', 1.7], ['Door', 2], ['Van', 2.5], ['Lorry', 4], ['Storey of a house', 3], ['Two-storey house with roof', 9]],
      hoogte: 'Height (m)', manier: 'How do you measure?', lat: 'Ruler at arm’s length', hoek: 'Angle', mm: 'Reading on the ruler (mm)', graden: 'Angle from foot to top (°)',
      uitleg: 'Hold the ruler upright at arm’s length and read how large the object appears. At arm’s length a little finger is about 1° wide, three fingers 5°, a fist 10° and a spread hand 20°.',
    },
    hoogte: {
      titel: 'Height of a tree or building', afstand: 'Distance to the foot (m)', top: 'Angle to the top (°)', voet: 'Angle to the foot (°)', ooghoogte: 'Eye height (m), if you do not measure the foot',
      sensor: 'Use the tilt sensor', sensorUit: 'Sensor off', richt: 'Look along the long side of the device and point its top edge at the spot.', zetTop: 'This is the top', zetVoet: 'This is the foot', nu: (g) => `Angle now: ${g}°`,
      geen: 'This device has no tilt sensor or you did not give permission. Enter the angles yourself.',
      uitleg: 'Stand about as far away as the object is high. The foot is lower than your eye, so that angle is negative. At 45°, one degree of error already gives a 3 to 4% error in height.',
      schaduwTitel: 'Without a sensor, using the shadow', stok: 'Length of a stick (m)', schaduwStok: 'Shadow of the stick (m)', schaduw: 'Shadow of the tree (m)', omval: 'Could the tree fall? Stay at least twice its height away.',
    },
    waterpas: {
      titel: 'Spirit level and slope meter', start: 'Start the level', stop: 'Stop', nul: 'Set to zero here', nulWeg: 'Clear zero point',
      plat: (g, p) => `Slope ${g}° (${p}%)`, rand: (g) => `Edge ${g}° off level`, recht: 'Level',
      uitleg: 'Lay the device flat on the surface, or stand it on one edge. A camera bump tilts the reading: use a batten, or set the zero point on a surface you know is level. Turn the device end to end and measure again to check.',
      lang: 'Long side', kort: 'Short side', beeld: 'Bubble of the level',
    },
    liniaal: {
      titel: 'Ruler', open: 'Open ruler', ijk: 'Calibrate with a bank card', sluit: 'Close', klaar: 'Done', nietGeijkt: 'Not calibrated yet: the marks can be up to 20% off.', geijkt: 'Calibrated for this screen.',
      uitleg: 'Every screen shows a different size. First calibrate the ruler with a bank card, identity card or driving licence. They are all the same size: 85.6 by 54 mm.',
      stap: 'Lay the short side of the card on the area. Adjust until the width fits exactly.', breedte: 'Width of the area', smaller: 'Narrower', breder: 'Wider', beeld: (c) => `Ruler of ${c} cm`,
    },
    passen: {
      titel: 'Counting steps', per: 'Steps per 100 metres', aantal: 'Number of steps', honderd: 'Add 100 metres', terug: 'One back', wis: 'Reset to zero', stand: (m) => `${m} walked`,
      uitleg: 'Walk 100 metres along a known stretch and count your steps. For most adults it is 120 to 140. Uphill, in the dark, in sand or with a heavy pack it takes more.',
      teller: 'While walking, count to your number for 100 metres and then tap. Without a screen: tie a knot in a cord each time or put a pebble in your pocket.',
    },
    looptijd: {
      titel: 'Walking time', km: 'Distance (km)', stijgen: 'Ascent (m)', dalen: 'Descent (m)', snelheid: 'Speed on the flat (km/h)', terrein: 'Terrain', pad: 'Road or path', naast: 'Off the path: field, wood, sand',
      uit: (a, b) => `${a} to ${b}`, uitEen: (a) => `About ${a}`, aankomst: (a, b) => `If you leave now, you arrive between ${a} and ${b}.`, duur: (u, m) => (u ? `${u} h ${String(m).padStart(2, '0')} min` : `${m} min`),
      uitleg: 'Without breaks. The short time is for fit walkers, the long one for an easy pace. With children, heavy bags, snow or in the dark it takes longer. Add 10 minutes of rest per hour.', kinderen: 'A group moves at the speed of its slowest member. With young children, allow 2 to 3 km per hour.', licht: 'How much daylight is left?',
    },
  },
};
