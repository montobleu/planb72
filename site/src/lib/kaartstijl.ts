// Kleuren en letters van de basiskaart, voor alle kaartpagina's (kaart, route, dichtstbij).
// De donkere stijl van Protomaps tekent straten in #3d3d3d op #1f1f1f (contrast 1,5) en straatnamen
// in #525252 (2,1): buiten of op een gedimd scherm niet te lezen. Hier: wegen minstens 3 tegenover
// de grond, namen minstens 7. De test site/tests/kaartstijl.test.ts bewaakt dat.

import type * as maplibregl from 'maplibre-gl';
import { layers, namedFlavor, type Flavor } from '@protomaps/basemaps';

type Laag = maplibregl.LayerSpecification;

const DONKER: Partial<Flavor> = {
  background: '#1b1f24',
  earth: '#1b1f24',
  water: '#1d3a52',
  buildings: '#2c323a',
  // Wegen: klein grijsblauw, groter lichter, snelweg in gedempt amber.
  other: '#6c757f', pier: '#4a525c', minor_service: '#6c757f', minor_a: '#78828d', minor_b: '#78828d',
  link: '#939daa', major: '#a3adb9', highway: '#c9a562',
  tunnel_other: '#4a525c', tunnel_minor: '#545d67', tunnel_link: '#667079', tunnel_major: '#727c87', tunnel_highway: '#8d7748',
  bridges_other: '#6c757f', bridges_minor: '#78828d', bridges_link: '#939daa', bridges_major: '#a3adb9', bridges_highway: '#c9a562',
  minor_service_casing: '#101317', minor_casing: '#101317', link_casing: '#101317', major_casing_early: '#101317', major_casing_late: '#101317',
  highway_casing_early: '#101317', highway_casing_late: '#101317', bridges_other_casing: '#101317', bridges_minor_casing: '#101317',
  bridges_link_casing: '#101317', bridges_major_casing: '#101317', bridges_highway_casing: '#101317',
  railway: '#8b95a1', boundaries: '#97a2b8',
  roads_label_minor: '#e4e8ed', roads_label_minor_halo: '#0d1014',
  roads_label_major: '#ffffff', roads_label_major_halo: '#0d1014',
  ocean_label: '#a9cbe6',
  subplace_label: '#c3cad3', subplace_label_halo: '#0d1014',
  city_label: '#ffffff', city_label_halo: '#0d1014',
  state_label: '#aab3be', state_label_halo: '#0d1014', country_label: '#c3cad3',
  address_label: '#c3cad3', address_label_halo: '#0d1014',
};

const LICHT: Partial<Flavor> = {
  minor_a: '#ffffff', other: '#ffffff', minor_service: '#ffffff',
  minor_service_casing: '#a9a49c', minor_casing: '#a9a49c', link_casing: '#99938a', major_casing_early: '#99938a', major_casing_late: '#99938a',
  highway: '#f3c871', highway_casing_early: '#9a7a35', highway_casing_late: '#9a7a35', bridges_highway: '#f3c871', bridges_highway_casing: '#9a7a35',
  bridges_minor_casing: '#a9a49c', bridges_link_casing: '#99938a', bridges_major_casing: '#99938a',
  roads_label_minor: '#3d3a42', roads_label_minor_halo: '#ffffff',
  roads_label_major: '#26242a', roads_label_major_halo: '#ffffff',
  ocean_label: '#2d5876', subplace_label: '#4b4850', subplace_label_halo: '#ffffff', city_label: '#1f1d22', city_label_halo: '#ffffff',
  state_label: '#5b5860', country_label: '#4b4850', address_label: '#4b4850',
};

export const smaakVan = (licht: boolean): Flavor => ({ ...namedFlavor(licht ? 'light' : 'dark'), ...(licht ? LICHT : DONKER) });

/** Lettergrootte van straatnamen: groeit mee bij inzoomen (Protomaps blijft op 12). */
const STRAATNAAM: Record<string, unknown> = {
  roads_labels_minor: ['interpolate', ['linear'], ['zoom'], 15, 12.5, 17, 15, 19, 17],
  roads_labels_major: ['interpolate', ['linear'], ['zoom'], 11, 12, 15, 13.5, 17, 16, 19, 18],
};

function leesbaar(laag: Laag, tekst: { gewoon: string; rand: string }): Laag {
  if (laag.type !== 'symbol') return laag;
  const l = structuredClone(laag);
  if (l.paint?.['text-halo-width'] !== undefined) l.paint['text-halo-width'] = 1.6;
  const grootte = STRAATNAAM[l.id];
  if (grootte) l.layout = { ...l.layout, 'text-size': grootte as maplibregl.DataDrivenPropertyValueSpecification<number> };
  // Soorten zonder eigen kleur krijgen bij Protomaps de kleur van de grond: onleesbaar. Dan de gewone tekstkleur.
  const kleur = l.paint?.['text-color'];
  if (l.id === 'pois' && Array.isArray(kleur) && kleur[0] === 'case') {
    l.paint!['text-color'] = [...kleur.slice(0, -1), tekst.gewoon] as maplibregl.ExpressionSpecification;
    l.paint!['text-halo-color'] = tekst.rand;
  }
  return l;
}

/** De lagen van één kaartpakket, klaar voor de stijl: id's met het pakket ervoor, zonder achtergrond. */
export function pakketLagen(id: string, licht: boolean, taal: string): Laag[] {
  const f = smaakVan(licht);
  return (layers(id, f, { lang: taal }) as Laag[])
    .filter((l) => l.type !== 'background')
    .map((l) => ({ ...leesbaar(l, { gewoon: f.subplace_label, rand: f.subplace_label_halo }), id: `${id}-${l.id}` }) as Laag);
}

/** Namen (en dunne wegen) om over een satellietbeeld te leggen: altijd wit met een donkere rand. */
export function beeldLagen(id: string, taal: string): Laag[] {
  const f = smaakVan(false);
  const uit: Laag[] = [];
  for (const l of layers(id, { ...f, ...DONKER } as Flavor, { lang: taal }) as Laag[]) {
    if (l.type === 'symbol') {
      const n = leesbaar(l, { gewoon: '#ffffff', rand: '#0d1014' }) as maplibregl.SymbolLayerSpecification;
      if (n.paint?.['text-color'] !== undefined) n.paint = { ...n.paint, 'text-color': '#ffffff', 'text-halo-color': '#0d1014', 'text-halo-width': 1.8 };
      uit.push({ ...n, id: `${id}-beeld-${l.id}` } as Laag);
    } else if (l.type === 'line' && /^roads_(bridges_)?(minor|link|major|highway)$/.test(l.id)) {
      const amber = /highway/.test(l.id);
      uit.push({ ...l, id: `${id}-beeld-${l.id}`, paint: { ...l.paint, 'line-color': amber ? '#ffd27a' : '#ffffff', 'line-opacity': amber ? 0.75 : 0.45 } } as Laag);
    }
  }
  return uit;
}
