// Indeling van het startscherm, "Meer" en de situaties: wat staat waar, met de kopjes per taal.
// De namen en uitleg van de onderdelen zelf staan in APP[taal].meer.items (i18n/app.ts).
import { APP } from './app';
import { hulpmiddelen } from './hulpmiddelen';
import type { Taal } from './talen';

export type Tegel = [pad: string, naam: string, uitleg: string];

export function tegels(taal: Taal, paden: readonly string[]): Tegel[] {
  const alle = [...(APP[taal].meer.items as Tegel[]), ...hulpmiddelen(taal).groepen.flatMap((g) => g[1])];
  return paden.map((p) => {
    const t = alle.find(([href]) => href === `/app/${p}/`);
    if (!t) throw new Error(`menu.ts: onbekend onderdeel "${p}"`);
    return t;
  });
}

/** Startscherm, onder de behoeften (i18n/behoeften.ts): drie rijen van vier. */
export const START = {
  nu: ['kaart', 'route', 'eerste-hulp', 'noodnummers'],
  voorbereiden: ['voorraad', 'checklists', 'noodplan', 'bibliotheek'],
  opzoeken: ['wat-nu', 'gidsen', 'hulpmiddelen', 'info'],
} as const;

/** "Meer": alles wat niet in de hoofdbalk staat. */
export const MEER = {
  opzoeken: ['wat-nu', 'noodnummers', 'info', 'bibliotheek', 'vraag', 'zoeken'],
  voorbereiden: ['voorraad', 'checklists', 'noodplan', 'schuilen', 'nucleair'],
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
};

export const MENU: Record<Taal, Menu> = { nl, fr, de, en };
