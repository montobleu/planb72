// De basiskaart uit alle kaartpakketten samen, op het toestel en online.
//
// Een pakket is een uitsnede van dezelfde kaart: tegels aan een rand zijn in elk pakket volledig.
// Daarom hoeft niet elk pakket een eigen bron in de stijl te zijn. Het protocol pb72kaart zoekt per
// tegel het eerste pakket dat hem heeft, eerst op het toestel en dan online. Zo blijft de stijl even
// klein met één land als met heel Europa op straatniveau.
//
// Er zijn vier niveaus, elk één bron: Europa (zoom 0-7), overzicht (5-9), standaard (10-12) en straat
// (13-15). MapLibre vergroot elk niveau verder uit, dus waar een fijner niveau ontbreekt, blijft het
// grovere eronder zichtbaar.

import * as maplibregl from 'maplibre-gl';
import { PMTiles, FileSource } from 'pmtiles';
import { pakketLagen } from './kaartstijl';
import type { Kaartpakket } from './kaarten';

type Kader = [number, number, number, number];
export type Niveau = { id: string; min: number; max: number };
export const NIVEAUS: Niveau[] = [
  { id: 'kaart-europa', min: 0, max: 7 },
  { id: 'kaart-overzicht', min: 5, max: 9 },
  { id: 'kaart-standaard', min: 10, max: 12 },
  { id: 'kaart-straat', min: 13, max: 15 },
];
export const NIVEAU_IDS = NIVEAUS.map((n) => n.id);

const isBasis = (p: Kaartpakket) => p.groep === 'europa' || p.groep === 'land' || p.groep === 'regio';

/** Grenzen van een tegel in graden: west, zuid, oost, noord. */
export function tegelKader(z: number, x: number, y: number): Kader {
  const n = 2 ** z;
  const lat = (j: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * j) / n))) * 180) / Math.PI;
  return [(x / n) * 360 - 180, lat(y + 1), ((x + 1) / n) * 360 - 180, lat(y)];
}

// Een rand die net raakt telt niet mee (de kaders volgen soms precies de tegelgrens).
const raakt = (a: Kader, b: Kader) => a[0] < b[2] - 1e-6 && a[2] > b[0] + 1e-6 && a[1] < b[3] - 1e-6 && a[3] > b[1] + 1e-6;

/**
 * Pakketten die deze tegel kunnen hebben, in de volgorde van proberen. Op het toestel telt elk pakket
 * dat fijn genoeg is; online alleen de pakketten van het niveau zelf (de kleinste die volstaan).
 */
export function kandidaten(pakketten: Kaartpakket[], lokaal: { has(id: string): boolean }, z: number, x: number, y: number, online: boolean): Kaartpakket[] {
  const k = tegelKader(z, x, y);
  const past = pakketten.filter((p) => isBasis(p) && p.maxzoom >= z && raakt(p.bbox, k));
  const oppervlak = (p: Kaartpakket) => (p.bbox[2] - p.bbox[0]) * (p.bbox[3] - p.bbox[1]);
  const opVorm = (a: Kaartpakket, b: Kaartpakket) => a.maxzoom - b.maxzoom || oppervlak(a) - oppervlak(b);
  const hier = past.filter((p) => lokaal.has(p.id)).sort(opVorm);
  if (!online) return hier;
  const niveau = NIVEAUS.find((n) => z <= n.max)?.max ?? 15;
  const ver = past.filter((p) => !lokaal.has(p.id)).sort(opVorm);
  const eigen = ver.filter((p) => p.maxzoom <= niveau);
  return [...hier, ...(eigen.length ? eigen : ver)];
}

const abort = (e: unknown) => (e as Error)?.name === 'AbortError';
const LEEG = () => ({ data: new ArrayBuffer(0) });

class Pakketten {
  private open = new Map<string, PMTiles>();
  private weg = new Map<string, number>();
  constructor(private lijst: Kaartpakket[], private lokaal: Map<string, File | 'cache'>) {}

  private pm(p: Kaartpakket) {
    let pm = this.open.get(p.id);
    if (!pm) {
      const f = this.lokaal.get(p.id);
      pm = f instanceof File ? new PMTiles(new FileSource(f)) : new PMTiles(`${location.origin}${p.pad}`);
      this.open.set(p.id, pm);
    }
    return pm;
  }

  async tegel(z: number, x: number, y: number, signaal: AbortSignal): Promise<{ data: ArrayBuffer }> {
    let fout: unknown = null;
    for (const p of kandidaten(this.lijst, this.lokaal, z, x, y, navigator.onLine)) {
      if (Date.now() - (this.weg.get(p.id) ?? 0) < 30_000) continue;
      try {
        const t = await this.pm(p).getZxy(z, x, y, signaal);
        if (t) return { data: t.data };
      } catch (e) {
        if (abort(e) || signaal.aborted) throw e;
        // Niet bereikbaar of nog niet op de server: even niet opnieuw proberen, en het volgende pakket nemen.
        this.weg.set(p.id, Date.now());
        fout = e;
      }
    }
    if (fout) throw fout;
    return LEEG(); // geen pakket heeft deze tegel: het grovere niveau blijft zichtbaar
  }
}

export type Kaartbron = {
  bronnen: Record<string, maplibregl.SourceSpecification>;
  lagen: maplibregl.LayerSpecification[];
  /** Is er iets om te tonen: een pakket op het toestel of een verbinding? */
  iets: boolean;
  /** Pakketten op het toestel, voor de melding zonder verbinding. */
  lokaal: Kaartpakket[];
};

let huidig: Pakketten | null = null;
let geregistreerd = false;

export function maakKaartbron(pakketten: Kaartpakket[], lokaal: Map<string, File | 'cache'>, licht: boolean, taal: string): Kaartbron {
  huidig = new Pakketten(pakketten, lokaal);
  if (!geregistreerd) {
    geregistreerd = true;
    maplibregl.addProtocol('pb72kaart', ({ url }, ctrl) => {
      const [z, x, y] = url.replace('pb72kaart://', '').split('/').map(Number);
      return huidig!.tegel(z, x, y, ctrl.signal);
    });
  }
  const hier = pakketten.filter((p) => isBasis(p) && lokaal.has(p.id));
  const bruikbaar = navigator.onLine ? pakketten.filter(isBasis) : hier;
  const fijnst = Math.max(-1, ...bruikbaar.map((p) => p.maxzoom));
  const bronnen: Kaartbron['bronnen'] = {};
  const lagen: Kaartbron['lagen'] = [];
  for (const n of NIVEAUS) {
    // Ook zonder verbinding bij het openen: komt die later terug, dan vullen de fijnere niveaus vanzelf aan.
    bronnen[n.id] = {
      type: 'vector',
      tiles: ['pb72kaart://{z}/{x}/{y}'],
      minzoom: n.min,
      // Staat alleen het kleine overzicht van Europa op het toestel, dan stopt Europa bij zoom 6.
      maxzoom: n.id === 'kaart-europa' && fijnst === 6 ? 6 : n.max,
      attribution: '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://protomaps.com">Protomaps</a>',
    };
    lagen.push(...pakketLagen(n.id, licht, taal));
  }
  return { bronnen, lagen, iets: bruikbaar.length > 0, lokaal: hier };
}

/** Landen waarvan een kaartpakket (standaard of straat) dit gebied raakt; nauwkeuriger dan het kader van het land. */
export function landenIn(pakketten: Kaartpakket[], kader: Kader): string[] {
  const uit = new Set<string>();
  for (const p of pakketten) if (p.land && isBasis(p) && p.maxzoom >= 12 && raakt(p.bbox, kader)) uit.add(p.land);
  return [...uit];
}
