// Eigen aanvullingen en correcties op de kaartlagen (data/eigen/, aanvaard via /bijdragen/), toegepast op het
// moment dat een laag geladen wordt. Zo klopt de kaart meteen na een publicatie, ook met een ouder pakket op
// het toestel. De pijplijn past dezelfde items toe (pipeline/verrijken.py); twee keer toepassen geeft hetzelfde.
import type { Feature, Point } from 'geojson';

export type Eigen = {
  actie: 'toevoegen' | 'corrigeren' | 'gesloten'; id: string; doel?: string; naam?: string; adres?: string; soort?: string;
  lat?: number; lon?: number; velden?: Record<string, string>; was?: Record<string, string>; datum: string; bewijs?: string;
};
export type EigenLijst = Record<string, Record<string, Eigen[]>>;

type P = Record<string, any>;
const VOLGORDE = ['openingsuren', 'toegang', 'binnen', 'emergency', 'telefoon'];
// Soorten waar je alleen in de laatste nood schuilt; gelijk aan pipeline/schuilplekken.py.
const KLASSE_C = ['historische bunker'];
const zelfdePunt = (f: Feature, tekst: string) => {
  const [lon, lat] = (f.geometry as Point).coordinates, [a, b] = tekst.split(',').map(Number);
  return Math.abs(lat - a) <= 2e-5 && Math.abs(lon - b) <= 2e-5;
};

function schoon(p: P): P {
  for (const k of Object.keys(p)) if (p[k] === '') delete p[k];
  return p;
}

/** Een officieel punt volgt weer zijn bron zodra die zelf iets wijzigde aan wat wij verbeterden. */
function nogGeldig(f: Feature, e: Eigen): boolean {
  const p = f.properties as P;
  if (p.betrouwbaarheid !== 'officieel') return true;
  if (!e.was) return false;
  return Object.entries(e.was).every(([k, w]) => k === 'punt' ? zelfdePunt(f, w) : String((k === 'adres' ? p.adres || p.plaats : p[k]) ?? '') === w);
}

/** Staat de plek intussen in een officiële bron, dan is onze aanvulling niet meer nodig (zie verrijken.py). */
const alOfficieel = (features: Feature[], e: Eigen) => features.some((f) => {
  const p = f.properties as P, [lon, lat] = (f.geometry as Point).coordinates;
  if (p.betrouwbaarheid !== 'officieel') return false;
  const m = Math.hypot((lon - e.lon!) * Math.cos((lat * Math.PI) / 180), lat - e.lat!) * 111_195;
  return m < 150 && String(p.naam ?? '').toLowerCase() === (e.naam ?? '').toLowerCase();
});

export function pasEigenToe(laag: string, features: Feature[], items: Eigen[] | undefined): Feature[] {
  if (!items?.length) return features;
  const uit = new Map<string, Feature>(features.map((f, i) => [String((f.properties as P)?.id ?? `#${i}`), f]));
  for (const e of items) {
    const stand = { betrouwbaarheid: 'nagekeken', datum: e.datum, ...(e.bewijs ? { bewijs: e.bewijs } : {}) };
    if (e.actie === 'toevoegen') {
      const id = `eigen:${e.id}`;
      if (alOfficieel(features, e)) continue;
      uit.set(id, {
        type: 'Feature', geometry: { type: 'Point', coordinates: [e.lon!, e.lat!] },
        properties: schoon({ id, naam: e.naam ?? '', soort: e.soort ?? '', adres: e.adres ?? '', ...Object.fromEntries(VOLGORDE.map((k) => [k, e.velden?.[k] ?? ''])), ...klasse(laag, e.soort), ...stand }),
      });
      continue;
    }
    const doel = e.doel && (uit.has(e.doel) ? e.doel : [...uit].find(([, f]) => (f.properties as P)?.osm === e.doel)?.[0]);
    const f = doel && uit.get(doel);
    if (!f || !nogGeldig(f, e)) continue;
    if (e.actie === 'gesloten') { uit.delete(doel); continue; }
    const { bron, herkomst, zekerheid, register, bewijs, datum, ...rest } = f.properties as P;
    uit.set(doel, {
      ...f, properties: schoon({ ...rest, ...e.velden, ...klasse(laag, e.velden?.soort), ...stand }),
      geometry: e.lat === undefined ? f.geometry : { type: 'Point', coordinates: [e.lon!, e.lat!] },
    });
  }
  return [...uit.values()];
}

const klasse = (laag: string, soort?: string) => (laag === 'schuilplekken' && soort ? { klasse: KLASSE_C.includes(soort) ? 'C' : 'B' } : {});

let lijst: Promise<EigenLijst> | null = null;
/** De lijst zit in de kern van de app, dus ook offline. Lukt het laden niet, dan blijft de kaart zoals ze was. */
export function eigenLijst(): Promise<EigenLijst> {
  lijst ??= fetch('/data/eigen.json').then((r) => (r.ok ? r.json() : {})).catch(() => { lijst = null; return {}; });
  return lijst!;
}
