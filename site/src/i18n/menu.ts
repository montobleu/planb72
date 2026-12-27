// Indeling van het startscherm, "Meer" en de situaties: wat staat waar, met de kopjes per taal.
// De namen en uitleg van de onderdelen zelf staan in APP[taal].meer.items (i18n/app.ts).
import { APP } from './app';
import { BIJ_UITLEG, hulpmiddelen, tegel } from './hulpmiddelen';
import type { Taal } from './talen';

export type Tegel = [pad: string, naam: string, uitleg: string];

export function tegels(taal: Taal, paden: readonly string[]): Tegel[] {
  const alle = [...(APP[taal].meer.items as Tegel[]), ...hulpmiddelen(taal).groepen.flatMap((g) => g[1]), ...BIJ_UITLEG.map((s) => tegel(taal, s)), ...MENU[taal].uitleg.map(([id, ...x]) => [`/app/gids/${id}/`, ...x] as Tegel)];
  return paden.map((p) => {
    const t = alle.find(([href]) => href === `/app/${p}/`);
    if (!t) throw new Error(`menu.ts: onbekend onderdeel "${p}"`);
    return t;
  });
}

/** Voorbereiden begint altijd bij de uitleg. De planners en lijsten staan onderaan die gidsen. */
const VOORBEREIDEN = ['gids/noodvoorraad', 'gids/geen-voorraad', 'gids/noodpakket-en-vluchttas', 'gids/gezinsnoodplan'] as const;

/** De planners en lijsten bij elke gids. De eerste gids bij een hulpmiddel is ook de uitleg waarnaar het terugverwijst. */
export const BIJ_GIDS: Record<string, readonly string[]> = {
  noodvoorraad: ['voorraad', 'voedsel', 'checklists'],
  'geen-voorraad': ['water-zuiveren', 'voedsel', 'energie'],
  'noodpakket-en-vluchttas': ['checklists', 'medische-kaart'],
  gezinsnoodplan: ['noodplan', 'medische-kaart'],
  'licht-en-energie': ['energie'],
  water: ['water-zuiveren', 'voorraad'],
  '72-uur-zonder-iets': ['water-zuiveren'],
  'voeding-bij-een-lange-crisis': ['voedsel'],
};

/** Startscherm, onder de behoeften (i18n/behoeften.ts): drie rijen van vier. */
export const START = {
  nu: ['kaart', 'route', 'eerste-hulp', 'noodnummers'],
  voorbereiden: VOORBEREIDEN,
  opzoeken: ['wat-nu', 'gidsen', 'hulpmiddelen', 'info'],
} as const;

/** "Meer": alles wat niet in de hoofdbalk staat. */
export const MEER = {
  opzoeken: ['wat-nu', 'noodnummers', 'info', 'bibliotheek', 'vraag', 'zoeken'],
  voorbereiden: [...VOORBEREIDEN, 'schuilen', 'nucleair'],
  gebruiken: ['route', 'nabij', 'taalgids', 'medische-kaart', 'signalen', 'kompas', 'notities', 'hulpmiddelen'],
  app: ['pakket', 'over'],
} as const;

/** Situaties die een hele streek treffen: elke situatie staat in precies één groep (lib/situaties.ts controleert dat). */
export const SITUATIEGROEPEN = {
  uitval: ['stroomuitval', 'telecom', 'drinkwater', 'voedseltekort', 'brandstoftekort', 'cyberaanval-en-betalingen', 'pandemie'],
  weer: ['kou', 'sneeuw-en-ijzel', 'hitte', 'storm', 'overstroming', 'bosbrand', 'aardbeving'],
  schuilen: ['nucleair', 'chemisch', 'luchtalarm', 'gewapend-conflict'],
} as const;

const nl = {
  start: {
    zoek: 'Zoek in alle teksten',
    nu: 'Hulp en kaart', voorbereiden: 'Voorbereiden', opzoeken: 'Opzoeken',
  },
  meer: { opzoeken: 'Opzoeken', voorbereiden: 'Voorbereiden', gebruiken: 'Hulpmiddelen', app: 'App' },
  situaties: { uitval: 'Uitval en tekorten', weer: 'Weer en natuur', schuilen: 'Straling, giftige wolk en oorlog' },
  filter: { situatie: 'Zoek een situatie', gids: 'Zoek een gids', onderwerp: 'Zoek een onderwerp', hulpmiddel: 'Zoek een hulpmiddel', niets: 'Niets gevonden. Probeer een ander woord, of zoek in alle teksten met de zoekknop bovenaan.' },
  kaart: { route: 'Route', sluiten: 'Sluiten', zoomIn: 'Zoom in om alles te zien.' },
  menu: 'Menu',
  /** Gidsen die op Start en bij Meer staan, met een korte naam. */
  uitleg: [
    ['noodvoorraad', 'Voorraad in huis', 'Hoeveel, wat en waar je het bewaart'],
    ['geen-voorraad', 'Geen of te weinig voorraad', 'Je opties voor water, eten, warmte en licht'],
    ['noodpakket-en-vluchttas', 'Noodpakket en vluchttas', 'Wat erin hoort, en wat je gebruikt als je iets mist'],
    ['gezinsnoodplan', 'Afspraken met het gezin', 'Waar en wanneer jullie elkaar vinden'],
    ['water', 'Water', 'Vinden, zuiveren en verdelen'],
    ['licht-en-energie', 'Stroom en licht', 'Wat een batterij, auto of zonnepaneel geeft'],
  ] as [string, string, string][],
  lijsten: {
    bijGids: 'Planners en lijsten bij deze gids', overzicht: 'Voorbereiden, met planners en lijsten', met: 'Uitleg, met', eerst: 'Eerst de uitleg:',
    geen: (href: string) => `Heb je dit niet of te weinig in huis? <a href="${href}">Bekijk wat je dan kunt doen</a>.`,
  },
};
type Menu = typeof nl;

const fr: Menu = {
  start: {
    zoek: 'Chercher dans tous les textes',
    nu: 'Secours et carte', voorbereiden: 'Se préparer', opzoeken: 'Consulter',
  },
  meer: { opzoeken: 'Consulter', voorbereiden: 'Se préparer', gebruiken: 'Outils', app: 'Application' },
  situaties: { uitval: 'Pannes et pénuries', weer: 'Météo et nature', schuilen: 'Radiation, nuage toxique et guerre' },
  filter: { situatie: 'Chercher une situation', gids: 'Chercher un guide', onderwerp: 'Chercher un sujet', hulpmiddel: 'Chercher un outil', niets: 'Aucun résultat. Essayez un autre mot, ou cherchez dans tous les textes avec le bouton de recherche en haut.' },
  kaart: { route: 'Itinéraire', sluiten: 'Fermer', zoomIn: 'Zoomez pour tout voir.' },
  menu: 'Menu',
  uitleg: [
    ['noodvoorraad', 'Réserve à la maison', 'Combien, quoi et où la conserver'],
    ['geen-voorraad', 'Pas ou trop peu de réserves', 'Vos options pour l’eau, la nourriture, la chaleur et la lumière'],
    ['noodpakket-en-vluchttas', "Kit d'urgence et sac d'évacuation", 'Ce qu’il contient et ce qui peut remplacer ce qui manque'],
    ['gezinsnoodplan', 'Accords en famille', 'Où et quand vous vous retrouvez'],
    ['water', 'Eau', 'Trouver, purifier et répartir'],
    ['licht-en-energie', 'Courant et lumière', 'Ce que donnent une batterie, une voiture ou un panneau solaire'],
  ],
  lijsten: {
    bijGids: 'Calculs et listes de ce guide', overzicht: 'Se préparer, avec calculs et listes', met: 'Explication, avec', eerst: 'D’abord l’explication :',
    geen: (href) => `Vous n’avez pas cela chez vous, ou pas assez ? <a href="${href}">Voyez ce que vous pouvez faire</a>.`,
  },
};

const de: Menu = {
  start: {
    zoek: 'In allen Texten suchen',
    nu: 'Hilfe und Karte', voorbereiden: 'Vorsorgen', opzoeken: 'Nachschlagen',
  },
  meer: { opzoeken: 'Nachschlagen', voorbereiden: 'Vorsorgen', gebruiken: 'Werkzeuge', app: 'App' },
  situaties: { uitval: 'Ausfälle und Engpässe', weer: 'Wetter und Natur', schuilen: 'Strahlung, giftige Wolke und Krieg' },
  filter: { situatie: 'Lage suchen', gids: 'Ratgeber suchen', onderwerp: 'Thema suchen', hulpmiddel: 'Werkzeug suchen', niets: 'Nichts gefunden. Versuchen Sie ein anderes Wort, oder suchen Sie mit der Suche oben in allen Texten.' },
  kaart: { route: 'Route', sluiten: 'Schließen', zoomIn: 'Vergrößern, um alles zu sehen.' },
  menu: 'Menü',
  uitleg: [
    ['noodvoorraad', 'Vorrat zu Hause', 'Wie viel, was und wo Sie ihn lagern'],
    ['geen-voorraad', 'Kein oder zu wenig Vorrat', 'Ihre Möglichkeiten bei Wasser, Essen, Wärme und Licht'],
    ['noodpakket-en-vluchttas', 'Notpaket und Fluchttasche', 'Was hineingehört und was Sie nehmen, wenn etwas fehlt'],
    ['gezinsnoodplan', 'Absprachen in der Familie', 'Wo und wann Sie sich wiederfinden'],
    ['water', 'Wasser', 'Finden, aufbereiten und einteilen'],
    ['licht-en-energie', 'Strom und Licht', 'Was Batterie, Auto oder Solarmodul liefern'],
  ],
  lijsten: {
    bijGids: 'Planer und Listen zu diesem Ratgeber', overzicht: 'Vorsorgen, mit Planern und Listen', met: 'Erklärung, mit', eerst: 'Zuerst die Erklärung:',
    geen: (href) => `Sie haben das nicht oder zu wenig zu Hause? <a href="${href}">Sehen Sie, was Sie dann tun können</a>.`,
  },
};

const en: Menu = {
  start: {
    zoek: 'Search all texts',
    nu: 'Help and map', voorbereiden: 'Prepare', opzoeken: 'Look up',
  },
  meer: { opzoeken: 'Look up', voorbereiden: 'Prepare', gebruiken: 'Tools', app: 'App' },
  situaties: { uitval: 'Outages and shortages', weer: 'Weather and nature', schuilen: 'Radiation, toxic cloud and war' },
  filter: { situatie: 'Search for a situation', gids: 'Search for a guide', onderwerp: 'Search for a topic', hulpmiddel: 'Search for a tool', niets: 'Nothing found. Try another word, or search all texts with the search button at the top.' },
  kaart: { route: 'Route', sluiten: 'Close', zoomIn: 'Zoom in to see everything.' },
  menu: 'Menu',
  uitleg: [
    ['noodvoorraad', 'Supplies at home', 'How much, what and where to keep it'],
    ['geen-voorraad', 'No supplies, or too few', 'Your options for water, food, warmth and light'],
    ['noodpakket-en-vluchttas', 'Emergency kit and grab bag', 'What goes in, and what to use if something is missing'],
    ['gezinsnoodplan', 'Family arrangements', 'Where and when you find each other'],
    ['water', 'Water', 'Finding, purifying and sharing out'],
    ['licht-en-energie', 'Power and light', 'What a battery, car or solar panel gives'],
  ],
  lijsten: {
    bijGids: 'Planners and lists for this guide', overzicht: 'Prepare, with planners and lists', met: 'Explanation, with', eerst: 'Explanation first:',
    geen: (href) => `Do you not have this at home, or not enough? <a href="${href}">See what you can do then</a>.`,
  },
};

export const MENU: Record<Taal, Menu> = { nl, fr, de, en };
