// Satellietbeeld en hoogte op de kaart: rasterpakketten (PMTiles) per land of regio, van het
// toestel of rechtstreeks van de server. Zie docs/satelliet.md.
//
// Alle pakketten van één soort samen vormen één bron: het protocol pb72beeld zoekt per tegel het
// eerste pakket dat hem heeft (eerst op het toestel). Tegels aan een grens zijn in elk pakket
// volledig, dus er hoeft niets samengevoegd te worden. Ontbreekt een tegel, dan antwoordt het
// protocol 404 en gebruikt MapLibre de tegel van het zoomniveau erboven.

import * as maplibregl from 'maplibre-gl';
import { PMTiles, FileSource } from 'pmtiles';
import mlcontour from 'maplibre-contour';
import type { Kaartpakket } from './kaarten';
import { beeldLagen } from './kaartstijl';
import { bereik, hoogteIn, kiesInterval, kleurstops, tegelVan, zoekHoger, type Hoogtetegel } from './hoogte';

export type Modus = 'kaart' | 'satelliet' | 'namen';
export type Soort = 'satelliet' | 'hoogte';
export type Stand = { modus: Modus; relief: boolean; kleuren: boolean; lijnen: boolean };
type Bron = { p: Kaartpakket; pm: PMTiles; lokaal: boolean; weg: number };

const MINZOOM = 5;
const TEGEL = 512;
const nietGevonden = () => Object.assign(new Error('geen tegel'), { status: 404 });
const abort = (e: unknown) => (e as Error)?.name === 'AbortError';

/** Zoekt tegels in alle pakketten van één soort. */
class Bronnen {
  private lijst: Bron[] = [];
  readonly maxzoom: number;
  constructor(pakketten: Kaartpakket[], lokaal: Map<string, File | 'cache'>, soort: Soort) {
    for (const p of pakketten.filter((x) => x.groep === soort)) {
      const f = lokaal.get(p.id);
      const pm = f instanceof File ? new PMTiles(new FileSource(f)) : new PMTiles(`${location.origin}${p.pad}`);
      this.lijst.push({ p, pm, lokaal: f !== undefined, weg: 0 });
    }
    this.lijst.sort((a, b) => Number(b.lokaal) - Number(a.lokaal) || b.p.maxzoom - a.p.maxzoom);
    this.maxzoom = Math.max(MINZOOM, ...this.lijst.map((b) => b.p.maxzoom));
  }

  /** Pakketten die nu bruikbaar zijn: op het toestel, of online en niet net mislukt. */
  private bruikbaar() {
    return this.lijst.filter((b) => b.lokaal || (navigator.onLine && Date.now() - b.weg > 30_000));
  }

  /**
   * Is er beeld voor dit punt op (ongeveer) dit zoomniveau? Kijkt naar de tegel zelf, niet naar de
   * grenzen: net over de grens is er alleen een grove tegel, en een pakket kan nog niet online staan.
   */
  async dekt(lon: number, lat: number, zoom: number) {
    const z = Math.max(MINZOOM, Math.min(Math.floor(zoom), Math.min(...this.lijst.map((b) => b.p.maxzoom))));
    const t = tegelVan(lon, lat, z);
    return this.lijst.length > 0 && this.tegel(z, t.x, t.y).then(() => true, () => false);
  }

  async tegel(z: number, x: number, y: number, signaal?: AbortSignal): Promise<ArrayBuffer> {
    const n = 2 ** z;
    const lon = (i: number) => (i / n) * 360 - 180;
    const lat = (j: number) => (Math.atan(Math.sinh(Math.PI * (1 - (2 * j) / n))) * 180) / Math.PI;
    const [w, e, no, zu] = [lon(x), lon(x + 1), lat(y), lat(y + 1)];
    for (const b of this.bruikbaar()) {
      const k = b.p.bbox;
      if (z > b.p.maxzoom || k[0] > e || k[2] < w || k[1] > no || k[3] < zu) continue;
      try {
        const t = await b.pm.getZxy(z, x, y, signaal);
        if (t) return t.data;
      } catch (fout) {
        if (abort(fout)) throw fout;
        // Niet bereikbaar (geen verbinding, pakket nog niet op de server): even niet opnieuw proberen.
        b.weg = Date.now();
      }
    }
    throw nietGevonden();
  }
}

type Opties = {
  pakketten: Kaartpakket[];
  lokaal: Map<string, File | 'cache'>;
  /** Id's van de vectorpakketten in de stijl; verandert mee met lib/straatniveau.ts. */
  aanwezig: Set<string>;
  taal: string;
  licht: boolean;
  attributie: { satelliet: string; hoogte: string };
  /** Na elke wijziging: wat er ontbreekt voor het midden van de kaart, en de schaal van de hoogtekleuren. */
  bijStand?: (s: { ontbreekt: Soort[]; laag?: number; hoog?: number; interval?: number }) => void;
};

/**
 * Lege lagen die de volgorde vastleggen; achteraan in de basisstijl zetten. Van onder naar boven:
 * basiskaart, satelliet, hoogtekleuren, schaduw, wegen op het beeld, hoogtelijnen, namen, eigen lagen.
 * Elke laag komt vlak onder zijn anker. De basiskaart eindigt onder anker-beeld (lib/straatniveau.ts).
 */
const ANKERS = ['anker-beeld', 'anker-satelliet', 'anker-kleuren', 'anker-schaduw', 'anker-wegen', 'anker-lijnen', 'anker-namen'] as const;
type Anker = (typeof ANKERS)[number];
export const ankers: maplibregl.LayerSpecification[] = ANKERS.map((id) => ({ id, type: 'background', layout: { visibility: 'none' } }));

export function maakBeeldlagen(kaart: maplibregl.Map, o: Opties) {
  const sat = new Bronnen(o.pakketten, o.lokaal, 'satelliet');
  const dem = new Bronnen(o.pakketten, o.lokaal, 'hoogte');
  let gekozen: Stand = { modus: 'kaart', relief: false, kleuren: false, lijnen: false };
  /** Wat er getekend wordt: de keuze, zonder de soorten die voor het beeld ontbreken (zie volgBeeld). */
  let stand: Stand = gekozen;
  let mist: Soort[] = [];
  let interval = 0;
  const vectorlagen = new Set<string>(); // pakketten die al namen over het beeld hebben

  const beheer = new mlcontour.LocalDemManager({
    demUrlPattern: '{z}/{x}/{y}', cacheSize: 60, encoding: 'terrarium', maxzoom: dem.maxzoom, minzoom: MINZOOM, sparse: true, timeoutMs: 20_000,
    getTile: async (url: string, ctrl: AbortController) => {
      const [z, x, y] = url.split('/').map(Number);
      return { data: new Blob([await dem.tegel(z, x, y, ctrl.signal)], { type: 'image/webp' }) };
    },
  });

  maplibregl.addProtocol('pb72beeld', async ({ url }, ctrl) => {
    const [soort, z, x, y] = url.replace('pb72beeld://', '').split('/');
    const bron = soort === 'satelliet' ? sat : dem;
    return { data: await bron.tegel(Number(z), Number(x), Number(y), ctrl.signal) };
  });
  maplibregl.addProtocol('pb72lijnen', async ({ url }, ctrl) => {
    const [stap, z, x, y] = url.replace('pb72lijnen://', '').split('/').map(Number);
    try {
      const t = await beheer.fetchContourTile(z, x, y, { levels: [stap, stap * 5], contourLayer: 'lijnen', elevationKey: 'h', levelKey: 'niveau', extent: 4096, buffer: 1 }, ctrl);
      return { data: t.arrayBuffer };
    } catch (fout) {
      if (abort(fout) || ctrl.signal.aborted) throw fout;
      return { data: new ArrayBuffer(0) }; // geen hoogte hier: een lege tegel
    }
  });

  // ---------- Hoogte op een punt ----------

  async function demTegel(z: number, x: number, y: number): Promise<Hoogtetegel | null> {
    try {
      return await beheer.fetchAndParseTile(z, x, y, new AbortController());
    } catch {
      return null;
    }
  }

  /** Laadt de tegels rond een gebied op één zoomniveau en geeft een functie die er de hoogte uit leest. */
  async function lezer(w: number, s: number, e: number, n: number, zoom: number, minst = MINZOOM) {
    for (let z = Math.min(dem.maxzoom, Math.max(MINZOOM, zoom)); z >= minst; z--) {
      const a = tegelVan(w, n, z), b = tegelVan(e, s, z);
      const tegels = new Map<string, Hoogtetegel>();
      const werk: Promise<void>[] = [];
      for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) {
        werk.push(demTegel(z, x, y).then((t) => { if (t) tegels.set(`${x}/${y}`, t); }));
      }
      await Promise.all(werk);
      const midden = tegelVan((w + e) / 2, (s + n) / 2, z);
      if (!tegels.has(`${midden.x}/${midden.y}`)) continue; // hier alleen een grover niveau
      return (lon: number, lat: number) => {
        const p = tegelVan(lon, lat, z);
        const t = tegels.get(`${p.x}/${p.y}`);
        return t ? hoogteIn(t, p.u, p.v) : null;
      };
    }
    return null;
  }

  /** Hoogte op een punt en hoger terrein binnen 3 km; null als er geen gegevens zijn. */
  async function omgeving(lon: number, lat: number) {
    const dLat = 3100 / 111320, dLon = dLat / Math.cos((lat * Math.PI) / 180);
    const h = await lezer(lon - dLon, lat - dLat, lon + dLon, lat + dLat, dem.maxzoom, 11); // grover zegt niets over dit punt
    return h ? zoekHoger(lon, lat, h) : null;
  }

  // ---------- Lagen ----------

  function bron(id: Soort) {
    if (kaart.getSource(`pb72-${id}`)) return;
    const b = id === 'satelliet' ? sat : dem;
    kaart.addSource(`pb72-${id}`, {
      type: id === 'satelliet' ? 'raster' : 'raster-dem',
      ...(id === 'hoogte' ? { encoding: 'terrarium' } : {}),
      tiles: [`pb72beeld://${id}/{z}/{x}/{y}`], tileSize: TEGEL, minzoom: MINZOOM, maxzoom: b.maxzoom, attribution: o.attributie[id],
    } as maplibregl.SourceSpecification);
  }
  const zicht = (id: string, aan: boolean) => { if (kaart.getLayer(id)) kaart.setLayoutProperty(id, 'visibility', aan ? 'visible' : 'none'); };
  const erbij = (laag: maplibregl.LayerSpecification, anker: Anker) => { if (!kaart.getLayer(laag.id)) kaart.addLayer(laag, anker); };

  function zetSatelliet() {
    const beeld = stand.modus !== 'kaart';
    if (beeld) {
      bron('satelliet');
      erbij({ id: 'pb72-satelliet', type: 'raster', source: 'pb72-satelliet', paint: { 'raster-fade-duration': 0 } }, 'anker-satelliet');
    }
    zicht('pb72-satelliet', beeld);
  }

  /**
   * Namen moeten boven beeld, kleuren en schaduw staan. Op de gewone kaart schuiven de namen van de
   * basiskaart daarvoor omhoog; op een satellietbeeld gaan ze uit, en bij "met namen" komen er witte.
   */
  function zetNamen() {
    const beeld = stand.modus !== 'kaart';
    const opBeeld = (id: string) => id.includes('-beeld-');
    const basis = (kaart.getStyle().layers ?? []).filter((l) => l.type === 'symbol' && !opBeeld(l.id) && o.aanwezig.has(l.source as string));
    for (const l of basis) {
      if (stand.relief || stand.kleuren || stand.lijnen) kaart.moveLayer(l.id, 'anker-namen');
      zicht(l.id, !beeld);
    }
    if (stand.modus === 'namen') {
      for (const id of o.aanwezig) {
        if (vectorlagen.has(id) || !kaart.getSource(id)) continue;
        vectorlagen.add(id);
        for (const l of beeldLagen(id, o.taal)) erbij(l, l.type === 'line' ? 'anker-wegen' : 'anker-namen');
      }
    }
    for (const l of kaart.getStyle().layers ?? []) if (opBeeld(l.id)) zicht(l.id, stand.modus === 'namen');
  }

  function zetHoogte() {
    if (stand.kleuren) {
      bron('hoogte');
      erbij({
        id: 'pb72-kleuren', type: 'color-relief', source: 'pb72-hoogte',
        paint: { 'color-relief-opacity': 0.5, 'color-relief-color': kleurExpressie([0, 100]) },
      } as maplibregl.LayerSpecification, 'anker-kleuren');
    }
    if (stand.relief) {
      bron('hoogte');
      erbij({
        id: 'pb72-schaduw', type: 'hillshade', source: 'pb72-hoogte',
        paint: {
          'hillshade-method': 'igor',
          'hillshade-exaggeration': ['interpolate', ['linear'], ['zoom'], 6, 0.5, 11, 0.75, 14, 0.9],
          'hillshade-shadow-color': o.licht ? '#3b3226' : '#000000',
          'hillshade-highlight-color': o.licht ? '#ffffff' : '#76838f',
        },
      } as maplibregl.LayerSpecification, 'anker-schaduw');
    }
    zicht('pb72-kleuren', stand.kleuren);
    zicht('pb72-schaduw', stand.relief);
    zicht('pb72-lijn', stand.lijnen);
    zicht('pb72-lijn-tekst', stand.lijnen);
  }

  const kleurExpressie = (b: [number, number]) => ['interpolate', ['linear'], ['elevation'], ...kleurstops(b).flat()] as maplibregl.ExpressionSpecification;

  function zetLijnen(stap: number) {
    if (stap === interval && kaart.getSource('pb72-lijnen')) return;
    interval = stap;
    const tegels = [`pb72lijnen://${stap}/{z}/{x}/{y}`];
    // Opnieuw maken en niet setTiles: dan blijven de lijnen van het vorige interval staan.
    if (kaart.getSource('pb72-lijnen')) {
      for (const id of ['pb72-lijn', 'pb72-lijn-tekst']) if (kaart.getLayer(id)) kaart.removeLayer(id);
      kaart.removeSource('pb72-lijnen');
    }
    kaart.addSource('pb72-lijnen', { type: 'vector', tiles: tegels, minzoom: 7, maxzoom: 15, attribution: o.attributie.hoogte });
    const opBeeld = stand.modus !== 'kaart';
    erbij({
      id: 'pb72-lijn', type: 'line', source: 'pb72-lijnen', 'source-layer': 'lijnen',
      paint: { 'line-color': lijnkleur(opBeeld), 'line-width': ['match', ['get', 'niveau'], 1, 1.6, 0.8], 'line-opacity': ['match', ['get', 'niveau'], 1, 0.95, 0.65] },
    }, 'anker-lijnen');
    erbij({
      id: 'pb72-lijn-tekst', type: 'symbol', source: 'pb72-lijnen', 'source-layer': 'lijnen', filter: ['>', ['get', 'niveau'], 0],
      layout: { 'symbol-placement': 'line', 'text-size': 11.5, 'text-field': ['concat', ['to-string', ['get', 'h']], ' m'], 'text-font': ['Noto Sans Medium'] },
      paint: { 'text-color': lijnkleur(opBeeld), 'text-halo-color': donker(opBeeld) ? '#14100a' : '#ffffff', 'text-halo-width': 1.6 },
    }, 'anker-namen');
  }
  const donker = (opBeeld: boolean) => opBeeld || !o.licht;
  const lijnkleur = (opBeeld: boolean) => (donker(opBeeld) ? '#f0b878' : '#7a4310');

  // ---------- Wat is er in beeld ----------

  let beurt = 0;
  async function volgBeeld() {
    const nr = ++beurt;
    const c = kaart.getCenter();
    const metHoogte = gekozen.relief || gekozen.kleuren || gekozen.lijnen;
    const uit: Parameters<NonNullable<Opties['bijStand']>>[0] = { ontbreekt: [] };
    if (metHoogte && !(await dem.dekt(c.lng, c.lat, kaart.getZoom() - 1))) uit.ontbreekt.push('hoogte');
    if (gekozen.modus !== 'kaart' && !(await sat.dekt(c.lng, c.lat, kaart.getZoom()))) uit.ontbreekt.push('satelliet');
    if (nr !== beurt) return;
    // Ontbreekt een pakket, dan de gewone kaart en geen grove uitvergroting van een tegel van ver weg.
    if (uit.ontbreekt.join() !== mist.join()) { mist = uit.ontbreekt; pasToe(); }
    if (metHoogte && !mist.includes('hoogte')) {
      const b = kaart.getBounds();
      const h = await lezer(b.getWest(), b.getSouth(), b.getEast(), b.getNorth(), Math.floor(kaart.getZoom()) - 1);
      if (nr !== beurt) return;
      const waarden: number[] = [];
      if (h) for (let i = 0; i < 32; i++) for (let j = 0; j < 32; j++) {
        const w = h(b.getWest() + ((i + 0.5) / 32) * (b.getEast() - b.getWest()), b.getSouth() + ((j + 0.5) / 32) * (b.getNorth() - b.getSouth()));
        if (w !== null) waarden.push(w);
      }
      const r = bereik(waarden);
      if (r) {
        const stops = kleurstops(r);
        [uit.laag, uit.hoog] = [stops[0][0], stops.at(-1)![0]];
        if (stand.kleuren && kaart.getLayer('pb72-kleuren')) kaart.setPaintProperty('pb72-kleuren', 'color-relief-color', kleurExpressie(r));
        uit.interval = kiesInterval(r[1] - r[0], kaart.getZoom());
        if (stand.lijnen) zetLijnen(uit.interval);
      }
    }
    o.bijStand?.(uit);
  }
  kaart.on('moveend', volgBeeld);
  addEventListener('online', volgBeeld);
  addEventListener('offline', volgBeeld);

  function pasToe() {
    const h = !mist.includes('hoogte');
    stand = { modus: mist.includes('satelliet') ? 'kaart' : gekozen.modus, relief: h && gekozen.relief, kleuren: h && gekozen.kleuren, lijnen: h && gekozen.lijnen };
    zetSatelliet();
    zetHoogte();
    zetNamen();
    if (kaart.getLayer('pb72-lijn')) {
      const op = stand.modus !== 'kaart';
      kaart.setPaintProperty('pb72-lijn', 'line-color', lijnkleur(op));
      kaart.setPaintProperty('pb72-lijn-tekst', 'text-color', lijnkleur(op));
      kaart.setPaintProperty('pb72-lijn-tekst', 'text-halo-color', donker(op) ? '#14100a' : '#ffffff');
    }
  }

  return {
    /** Nieuwe stand toepassen; alleen wat aanstaat, wordt geladen. */
    zet(nieuw: Partial<Stand>) {
      gekozen = { ...gekozen, ...nieuw };
      pasToe();
      return volgBeeld();
    },
    /** lib/straatniveau.ts voegde een pakket toe of haalde er een weg. */
    basisGewijzigd(id: string, erbijGekomen: boolean) {
      if (!erbijGekomen) vectorlagen.delete(id);
      if (stand.modus !== 'kaart' || stand.relief || stand.kleuren || stand.lijnen) zetNamen();
    },
    omgeving,
    heeft: { satelliet: o.pakketten.some((p) => p.groep === 'satelliet'), hoogte: o.pakketten.some((p) => p.groep === 'hoogte') },
  };
}
