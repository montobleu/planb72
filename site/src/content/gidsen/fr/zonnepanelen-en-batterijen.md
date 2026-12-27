---
titel: "Panneaux solaires et batteries"
module: energie
volgorde: 2
kort: "Pourquoi des panneaux solaires ordinaires s'arrêtent lors d'une panne de courant, comment monter un petit kit portable, série et parallèle, section des câbles et fusible, manipuler en sécurité le plomb et le lithium, une batterie domestique avec secours et la voiture comme source de courant."
status: concept
datum: "2026-12-26"
vertaling: machine
origineel_datum: "2026-12-26"
bronnen:
  - naam: "Centre de crise National : Perturbation de l'électricité"
    url: "https://centredecrise.be/fr/risques-en-belgique/risques-societaux/defaillance-de-lapprovisionnement-en-electricite"
  - naam: "Victron Energy : Wiring Unlimited, DC wiring"
    url: "https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html"
  - naam: "U.S. Department of Energy : The Road to Resilience with Rooftop Solar"
    url: "https://www.energy.gov/cmei/systems/articles/road-resilience-rooftop-solar"
  - naam: "U.S. Department of Energy : Solar and Resilience Basics"
    url: "https://www.energy.gov/cmei/systems/solar-and-resilience-basics"
  - naam: "Vlaanderen.be : Thuisbatterij"
    url: "https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/thuisbatterij"
  - naam: "Vlaanderen.be : Stekkerzonnepanelen en stekkerbatterijen"
    url: "https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/stekkerzonnepanelen-en-stekkerbatterijen-in-vlaanderen"
  - naam: "Solease : Welke maanden meeste opbrengst zonnepanelen"
    url: "https://www.solease.nl/veelgestelde-vragen/welke-maanden-meeste-opbrengst-zonnepanelen/"
  - naam: "Victron Energy : Wiring Unlimited, Battery bank wiring"
    url: "https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/battery-bank-wiring.html"
  - naam: "Parked in Paradise : Camper van electrical wiring"
    url: "https://www.parkedinparadise.com/wiring/"
  - naam: "HSE : Using electric storage batteries safely"
    url: "https://www.hse.gov.uk/PUBNS/indg139.pdf"
  - naam: "Practical Sailor : LFP Battery Temperature Limits"
    url: "https://www.practical-sailor.com/systems-propulsion/electrical/lfp-battery-temperature-limits/"
  - naam: "NIPV : Thuisbatterijen en brandveiligheid"
    url: "https://nipv.nl/wp-content/uploads/2025/02/20241210-NIPV-Thuisbatterijen-en-brandveiligheid.pdf"
  - naam: "Vlaanderen.be : Uw elektrische wagen als thuisbatterij"
    url: "https://www.vlaanderen.be/mobiliteit-en-openbare-werken/auto-en-motor/milieuvriendelijke-voertuigen/een-elektrische-wagen-laden/uw-elektrische-wagen-als-thuisbatterij"
  - naam: "CPSC : Portable Generator Hazards"
    url: "https://www.cpsc.gov/s3fs-public/5123_SafetyAlert_PortableGenerators_102021_0.pdf"
---

Pour l'éclairage, le téléphone et la radio, une batterie externe avec un petit panneau solaire suffit. Voir [lumière et énergie](/fr/app/gids/licht-en-energie/). Ce guide s'adresse à ceux qui veulent aller plus loin : un kit avec une batterie plus grande, ou du courant de secours à partir de panneaux existants.

Source : [Centre de crise National : Perturbation de l'électricité](https://centredecrise.be/fr/risques-en-belgique/risques-societaux/defaillance-de-lapprovisionnement-en-electricite) · [Victron Energy : Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html)

## Pourquoi vos panneaux s'arrêtent lors d'une panne

Un onduleur ordinaire suit le réseau. Si le réseau disparaît, il s'arrête. C'est obligatoire : sinon votre courant arriverait sur les câbles de la rue, où quelqu'un travaille peut-être. Les panneaux solaires à brancher sur prise s'arrêtent aussi.

Vous n'avez du courant de votre toit pendant une panne que si l'installation peut se détacher du réseau et créer elle-même un petit réseau. Il faut pour cela :

1. une batterie domestique ;
2. un onduleur capable de fournir du courant de secours (demandez secours, back-up ou fonctionnement en îlot) ;
3. une séparation automatique du réseau ;
4. un installateur pour la pose et un contrôle de conformité.

**À demander à votre installateur**

- Est-ce toute la maison qui fonctionne ou seulement une prise ou un circuit ?
- Combien de watts peut-on utiliser en même temps ?
- Les panneaux chargent-ils aussi la batterie pendant une panne ?
- Le système redémarre-t-il si la batterie a été complètement vide ?
- Comment l'éteindre en sécurité ?

Testez-le une fois par an : coupez l'interrupteur principal et regardez ce qui continue à fonctionner.

Source : [U.S. Department of Energy : The Road to Resilience with Rooftop Solar](https://www.energy.gov/cmei/systems/articles/road-resilience-rooftop-solar) · [U.S. Department of Energy : Solar and Resilience Basics](https://www.energy.gov/cmei/systems/solar-and-resilience-basics) · [Vlaanderen.be : Thuisbatterij](https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/thuisbatterij) · [Vlaanderen.be : Stekkerzonnepanelen en stekkerbatterijen](https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/stekkerzonnepanelen-en-stekkerbatterijen-in-vlaanderen)

## Calculez d'abord vos besoins

Watts × heures = wattheures (Wh). Volts × ampères-heures (Ah) = aussi des wattheures.

| Appareil | Puissance | Usage par jour | Énergie |
| --- | --- | --- | --- |
| Charger un téléphone | | 1 fois | 15 Wh |
| Lampe LED | 5 W | 5 heures | 25 Wh |
| Radio | 2 W | 5 heures | 10 Wh |
| Routeur | 10 W | 24 heures | 240 Wh |
| Ordinateur portable | 40 W | 3 heures | 120 Wh |
| Petite glacière en 12 V | 45 W | 8 heures de marche | 360 Wh |

Une batterie de 12 V et 100 Ah contient 1.200 Wh. D'une batterie au plomb, n'utilisez de préférence que la moitié : 600 Wh. D'une batterie au lithium (LFP), vous pouvez utiliser la plus grande partie.

**Été et hiver.** Un panneau de 100 W qui donne 400 Wh un jour d'été n'atteint parfois pas 50 Wh un jour d'hiver sombre. Décembre fournit environ 2 % d'une année, juin environ 13 %. Cela vaut pour des panneaux fixes sur le toit. Un panneau mobile que vous dressez en hiver, bien incliné vers le sud, atteint en décembre presque le double de cette part. En hiver, comptez donc sur la batterie et chargez-la à fond à l'avance.

Tout ce qui chauffe (bouilloire, plaque de cuisson, radiateur électrique) est trop lourd pour un petit kit.

Source : [Solease : Welke maanden meeste opbrengst zonnepanelen](https://www.solease.nl/veelgestelde-vragen/welke-maanden-meeste-opbrengst-zonnepanelen/) · [Victron Energy : Wiring Unlimited, Battery bank wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/battery-bank-wiring.html) · [Victron Energy : Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html)

## Monter un kit portable

**Meilleur choix sans expérience :** une station d'énergie portable prête à l'emploi avec un panneau adapté. Tout est dans un seul boîtier avec protection. Regardez le nombre de Wh, la puissance de la prise et si elle peut fournir du courant pendant la charge.

**Monter soi-même en 12 V** est possible avec cinq éléments : panneau, régulateur de charge, batterie, fusibles et appareils. Un petit convertisseur vers 230 V est un sixième élément, seulement si c'est vraiment nécessaire.

<svg viewBox="0 0 360 130" role="img" aria-label="Schéma : du panneau au régulateur de charge, au fusible, à la batterie, et de la batterie par un fusible vers les appareils" style="max-width:32rem;width:100%;height:auto" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="15" width="70" height="40"/><rect x="110" y="15" width="80" height="40"/><rect x="265" y="15" width="85" height="40"/><rect x="215" y="28" width="25" height="14"/><rect x="295" y="68" width="25" height="14"/><rect x="265" y="95" width="85" height="28"/><path d="M75 35H110 M190 35H215 M240 35H265 M307 55V68 M307 82V95"/><g fill="currentColor" stroke="none" font-size="11" text-anchor="middle"><text x="40" y="39">panneau</text><text x="150" y="39">régulateur</text><text x="307" y="39">batterie</text><text x="307" y="113">appareils</text><text x="227" y="60">fusible</text><text x="265" y="79">fusible</text></g></svg>

**Raccorder dans cet ordre**

1. Préparez tout, sans fusibles en place. Retirez bagues et montre.
2. Reliez la batterie au régulateur, plus sur plus et moins sur moins, avec un fusible dans le câble plus, près de la batterie.
3. Insérez le fusible. Le régulateur doit s'allumer et afficher la bonne tension.
4. Réglez le type de batterie sur le régulateur.
5. Reliez le panneau en dernier. Couvrez-le d'un tissu pendant le raccordement.
6. Reliez les appareils, chacun avec son propre fusible.

**Débranchez** dans l'ordre inverse : d'abord le panneau, puis les appareils, puis la batterie. Un régulateur relié à un panneau mais sans batterie peut s'abîmer.

Placez le panneau au soleil, sans ombre, incliné vers le sud. Même une petite ombre coûte cher. Fixez-le contre le vent.

Source : [Parked in Paradise : Camper van electrical wiring](https://www.parkedinparadise.com/wiring/) · [Victron Energy : Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html) · [HSE : Using electric storage batteries safely](https://www.hse.gov.uk/PUBNS/indg139.pdf)

## Série et parallèle

| Montage | Comment | Ce qui change | Exemple avec 2 batteries de 12 V, 100 Ah |
| --- | --- | --- | --- |
| Série | plus de l'une au moins de l'autre | les tensions s'additionnent | 24 V, 100 Ah |
| Parallèle | plus au plus, moins au moins | les capacités s'additionnent | 12 V, 200 Ah |

- Ne reliez que des batteries du même type, de même taille et de même âge, et chargées au même niveau.
- En parallèle, prenez le plus de la première et le moins de la dernière batterie, pour que les deux travaillent autant.
- Il en va de même pour les panneaux. En série, la tension monte : restez sous le maximum du régulateur, même par gel, car un panneau donne alors plus de tension.
- Plusieurs panneaux en série peuvent donner une tension continue dangereuse. Pour un kit monté soi-même, restez sous 60 V et ne débranchez jamais une fiche pendant que le courant passe.
- Une batterie au lithium ne peut être mise en série que si le fabricant le permet.

Source : [Victron Energy : Wiring Unlimited, Battery bank wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/battery-bank-wiring.html) · [Victron Energy : Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html)

## Section des câbles et fusible

En 12 V, le courant devient vite élevé : les watts divisés par les volts donnent des ampères. Un appareil de 120 W demande 10 A. Des câbles trop fins chauffent et provoquent un incendie.

**Règle pratique** jusqu'à 5 m de câble, aller et retour ensemble : les ampères divisés par 3 donnent la section en mm². Arrondissez vers le haut.

| Courant | Câble | Fusible |
| --- | --- | --- |
| 10 A | 4 mm² | 15 A |
| 20 A | 10 mm² | 25 A |
| 30 A | 10 mm² | 40 A |
| 60 A | 25 mm² | 80 A |
| 100 A | 35 mm² | 125 A |

- Le fusible protège le câble. Ne prenez jamais une valeur supérieure à ce que le câble supporte et ne remplacez jamais un fusible par du fil ou du papier aluminium.
- Placez-le dans le câble plus, le plus près possible de la batterie.
- Utilisez du câble souple en cuivre avec des cosses serties. Les vis desserrées et les fils torsadés chauffent.
- Après un quart d'heure d'utilisation, touchez les câbles et les fiches. S'ils sont brûlants, coupez tout.

Source : [Victron Energy : Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html) · [Parked in Paradise : Camper van electrical wiring](https://www.parkedinparadise.com/wiring/)

## Batterie au plomb et batterie au lithium

| | Plomb (voiture, AGM, gel) | Lithium (LFP) |
| --- | --- | --- |
| Avantage | bon marché, disponible partout | légère, beaucoup d'énergie utilisable, dure longtemps |
| Inconvénient | lourde, à moitié utilisable | plus chère, a besoin d'une protection |
| Danger | hydrogène pendant la charge, acide corrosif, court-circuit violent | incendie avec fumée toxique en cas de dégât ou de mauvaise charge |
| Gel | conserver pleine, une batterie vide gèle | ne pas charger sous 0 °C |
| Conserver | toujours pleine, recharger tous les 3 mois | à moitié pleine, au sec et à l'abri du gel |

**Charger le plomb en sécurité :** dans un local avec de l'air frais, sans flamme, étincelle ni cigarette. Portez des lunettes et des gants. Ne posez pas d'outils sur la batterie : une clé en travers des deux bornes fond et projette du métal. Acide dans les yeux ou sur la peau : rincez immédiatement et longtemps à l'eau et consultez un médecin. Gardez la batterie droite.

**Charger le lithium en sécurité :** uniquement avec un chargeur ou un régulateur prévu pour ce type et avec un système de protection intégré (BMS). N'ouvrez pas le boîtier et n'assemblez pas de pack avec des cellules séparées ou anciennes. Que faire en cas de fumée ou de gonflement : voir [prévenir et éteindre un incendie](/fr/app/gids/brandpreventie-en-blussen/).

Source : [HSE : Using electric storage batteries safely](https://www.hse.gov.uk/PUBNS/indg139.pdf) · [Practical Sailor : LFP Battery Temperature Limits](https://www.practical-sailor.com/systems-propulsion/electrical/lfp-battery-temperature-limits/) · [NIPV : Thuisbatterijen en brandveiligheid](https://nipv.nl/wp-content/uploads/2025/02/20241210-NIPV-Thuisbatterijen-en-brandveiligheid.pdf) · [Victron Energy : Wiring Unlimited, Battery bank wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/battery-bank-wiring.html)

## La voiture comme source de courant

- **Prise allume-cigare :** convient aux téléphones, à une radio et aux petits chargeurs. Le courant maximal figure dans le manuel et sur le fusible.
- **Petit convertisseur de 12 vers 230 V :** jusqu'à environ 150 W par l'allume-cigare. Un plus puissant se raccorde directement à la batterie, avec un fusible.
- **Ne videz pas la batterie de démarrage.** Chargez plutôt quand vous roulez de toute façon, et arrêtez quand la batterie est à moitié vide. Si vous laissez quand même tourner le moteur un moment, faites-le uniquement dehors, jamais dans un garage : les gaz d'échappement tuent.
- **Voiture électrique avec prise (V2L) :** l'une des meilleures sources de secours, souvent suffisante pour un frigo, l'éclairage et des chargeurs pendant des jours. Branchez les appareils à la voiture directement ou avec une rallonge. Gardez assez de réserve pour partir.

Relier la voiture à l'installation fixe de votre maison est interdit.

Source : [Vlaanderen.be : Uw elektrische wagen als thuisbatterij](https://www.vlaanderen.be/mobiliteit-en-openbare-werken/auto-en-motor/milieuvriendelijke-voertuigen/een-elektrische-wagen-laden/uw-elektrische-wagen-als-thuisbatterij) · [CPSC : Portable Generator Hazards](https://www.cpsc.gov/s3fs-public/5123_SafetyAlert_PortableGenerators_102021_0.pdf) · [HSE : Using electric storage batteries safely](https://www.hse.gov.uk/PUBNS/indg139.pdf)

## Ne jamais injecter de courant dans le réseau de la maison

Ne branchez jamais un groupe électrogène, un convertisseur, une batterie ou une voiture avec une fiche dans une prise de la maison pour alimenter celle-ci.

- Le courant passe jusqu'à la rue et peut tuer un technicien ou un voisin.
- La protection de votre tableau électrique ne fonctionne alors plus comme il faut.
- Quand le courant du réseau revient, votre source peut exploser ou prendre feu.

**Meilleur choix :** un inverseur de source posé par un électricien et contrôlé. **Bon choix sans travaux :** branchez les appareils directement sur la source, avec une rallonge entièrement déroulée.

En Flandre, les panneaux solaires et batteries à brancher sur prise sont autorisés s'ils figurent sur la liste des appareils homologués. Branchez-les directement dans une prise fixe, sans rallonge ni multiprise. Pendant une panne, ils ne fournissent rien, sauf si l'appareil a sa propre prise de secours.

Source : [CPSC : Portable Generator Hazards](https://www.cpsc.gov/s3fs-public/5123_SafetyAlert_PortableGenerators_102021_0.pdf) · [Vlaanderen.be : Stekkerzonnepanelen en stekkerbatterijen](https://www.vlaanderen.be/bouwen-wonen-en-energie/groene-energie/zonnepanelen/stekkerzonnepanelen-en-stekkerbatterijen-in-vlaanderen) · [Vlaanderen.be : Uw elektrische wagen als thuisbatterij](https://www.vlaanderen.be/mobiliteit-en-openbare-werken/auto-en-motor/milieuvriendelijke-voertuigen/een-elektrische-wagen-laden/uw-elektrische-wagen-als-thuisbatterij)

## Liste de contrôle

- [ ] Consommation en Wh par jour sur papier.
- [ ] Demandé à l'installateur ce qui continue à fonctionner pendant une panne, et testé.
- [ ] Batterie, régulateur, panneau, câbles et fusibles compatibles entre eux.
- [ ] Fusibles de rechange de chaque valeur.
- [ ] Endroit de charge aéré avec détecteur de fumée, pas sur la voie d'évacuation.
- [ ] Batterie vérifiée tous les 3 mois.
- [ ] Ordre de coupure affiché à côté de l'installation.

Source : [Victron Energy : Wiring Unlimited, DC wiring](https://www.victronenergy.com/media/pg/The_Wiring_Unlimited_book/en/dc-wiring.html) · [HSE : Using electric storage batteries safely](https://www.hse.gov.uk/PUBNS/indg139.pdf) · [U.S. Department of Energy : The Road to Resilience with Rooftop Solar](https://www.energy.gov/cmei/systems/articles/road-resilience-rooftop-solar)
