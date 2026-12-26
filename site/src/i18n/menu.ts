// Indeling van het startscherm, "Meer" en "Wat nu?": wat staat waar, met de kopjes per taal.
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

/** Startscherm: de situaties die het vaakst voorkomen, en drie rijen van vier. */
export const VEELVOORKOMEND = ['stroomuitval', 'brand', 'gaslek', 'overstroming', 'storm', 'telecom'];
export const START = {
  nu: ['eerste-hulp', 'noodnummers', 'kaart', 'route'],
  voorbereiden: ['voorraad', 'checklists', 'noodplan', 'schuilen'],
  opzoeken: ['gidsen', 'hulpmiddelen', 'bibliotheek', 'info'],
} as const;

/** "Meer": alles wat niet in de hoofdbalk staat. */
export const MEER = {
  opzoeken: ['eerste-hulp', 'gidsen', 'info', 'bibliotheek', 'vraag', 'zoeken'],
  voorbereiden: ['voorraad', 'checklists', 'noodplan', 'schuilen', 'nucleair'],
  gebruiken: ['route', 'nabij', 'taalgids', 'medische-kaart', 'signalen', 'kompas', 'notities', 'hulpmiddelen'],
  app: ['pakket', 'over'],
} as const;

/** "Wat nu?": elke situatie staat in precies één groep (lib/situaties.ts controleert dat bij het bouwen). */
export const SITUATIEGROEPEN = {
  brand: ['brand', 'gaslek', 'co', 'bosbrand', 'luchtvervuiling-en-rook'],
  uitval: ['stroomuitval', 'telecom', 'drinkwater', 'cyberaanval-en-betalingen', 'brandstoftekort', 'voedseltekort'],
  weer: ['overstroming', 'storm', 'onweer', 'hitte', 'kou', 'sneeuw-en-ijzel', 'windhoos', 'dijkbreuk-en-stormvloed', 'aardbeving', 'aardverschuiving', 'tsunami-en-vulkaan'],
  ongeval: ['verkeersongeval', 'auto-te-water', 'door-het-ijs', 'mensenmassa'],
  stoffen: ['chemisch', 'nucleair', 'pandemie', 'dierziekte'],
  geweld: ['aanslag', 'explosie-en-verdacht-voorwerp', 'luchtalarm', 'gewapend-conflict'],
} as const;

const nl = {
  start: {
    kop: 'Wat is er aan de hand?',
    zoek: 'Zoek in alle teksten',
    alle: (n: number) => `Alle ${n} situaties`,
    nu: 'Hulp en kaart', voorbereiden: 'Voorbereiden', opzoeken: 'Opzoeken',
  },
  meer: { opzoeken: 'Opzoeken', voorbereiden: 'Voorbereiden', gebruiken: 'Hulpmiddelen', app: 'App' },
  situaties: { brand: 'Brand, gas en rook', uitval: 'Uitval en tekorten', weer: 'Weer en natuur', ongeval: 'Ongevallen', stoffen: 'Straling, chemie en ziekte', geweld: 'Aanslag en oorlog' },
  filter: { situatie: 'Zoek een situatie', gids: 'Zoek een gids', onderwerp: 'Zoek een onderwerp', hulpmiddel: 'Zoek een hulpmiddel', niets: 'Niets gevonden. Probeer een ander woord, of zoek in alle teksten met de zoekknop bovenaan.' },
  kaart: { route: 'Route', sluiten: 'Sluiten', zoomIn: 'Zoom in om alles te zien.' },
  menu: 'Menu',
};
type Menu = typeof nl;

const fr: Menu = {
  start: {
    kop: 'Que se passe-t-il ?',
    zoek: 'Chercher dans tous les textes',
    alle: (n) => `Les ${n} situations`,
    nu: 'Secours et carte', voorbereiden: 'Se préparer', opzoeken: 'Consulter',
  },
  meer: { opzoeken: 'Consulter', voorbereiden: 'Se préparer', gebruiken: 'Outils', app: 'Application' },
  situaties: { brand: 'Incendie, gaz et fumée', uitval: 'Pannes et pénuries', weer: 'Météo et nature', ongeval: 'Accidents', stoffen: 'Radiation, chimie et maladie', geweld: 'Attentat et guerre' },
  filter: { situatie: 'Chercher une situation', gids: 'Chercher un guide', onderwerp: 'Chercher un sujet', hulpmiddel: 'Chercher un outil', niets: 'Aucun résultat. Essayez un autre mot, ou cherchez dans tous les textes avec le bouton de recherche en haut.' },
  kaart: { route: 'Itinéraire', sluiten: 'Fermer', zoomIn: 'Zoomez pour tout voir.' },
  menu: 'Menu',
};

const de: Menu = {
  start: {
    kop: 'Was ist passiert?',
    zoek: 'In allen Texten suchen',
    alle: (n) => `Alle ${n} Lagen`,
    nu: 'Hilfe und Karte', voorbereiden: 'Vorsorgen', opzoeken: 'Nachschlagen',
  },
  meer: { opzoeken: 'Nachschlagen', voorbereiden: 'Vorsorgen', gebruiken: 'Werkzeuge', app: 'App' },
  situaties: { brand: 'Feuer, Gas und Rauch', uitval: 'Ausfälle und Engpässe', weer: 'Wetter und Natur', ongeval: 'Unfälle', stoffen: 'Strahlung, Chemie und Krankheit', geweld: 'Anschlag und Krieg' },
  filter: { situatie: 'Lage suchen', gids: 'Ratgeber suchen', onderwerp: 'Thema suchen', hulpmiddel: 'Werkzeug suchen', niets: 'Nichts gefunden. Versuchen Sie ein anderes Wort, oder suchen Sie mit der Suche oben in allen Texten.' },
  kaart: { route: 'Route', sluiten: 'Schließen', zoomIn: 'Vergrößern, um alles zu sehen.' },
  menu: 'Menü',
};

const en: Menu = {
  start: {
    kop: 'What is happening?',
    zoek: 'Search all texts',
    alle: (n) => `All ${n} situations`,
    nu: 'Help and map', voorbereiden: 'Prepare', opzoeken: 'Look up',
  },
  meer: { opzoeken: 'Look up', voorbereiden: 'Prepare', gebruiken: 'Tools', app: 'App' },
  situaties: { brand: 'Fire, gas and smoke', uitval: 'Outages and shortages', weer: 'Weather and nature', ongeval: 'Accidents', stoffen: 'Radiation, chemicals and disease', geweld: 'Attack and war' },
  filter: { situatie: 'Search for a situation', gids: 'Search for a guide', onderwerp: 'Search for a topic', hulpmiddel: 'Search for a tool', niets: 'Nothing found. Try another word, or search all texts with the search button at the top.' },
  kaart: { route: 'Route', sluiten: 'Close', zoomIn: 'Zoom in to see everything.' },
  menu: 'Menu',
};

export const MENU: Record<Taal, Menu> = { nl, fr, de, en };
