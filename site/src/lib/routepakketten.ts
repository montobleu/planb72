// Routepakketten (routenetwerk en zoekindex per regio) op het toestel.
// Zelfde werkwijze als de kaartpakketten: OPFS waar het kan, anders de Cache API.

import { bewaarBestand, opfsMap } from './kaarten';
import { pakketTekst } from '../i18n/klant';
import { appDeel, opSchijf, schijfDeel, type SchijfDeel } from './schijf';
import { inSchil, onderData, schil } from './schil';

export type Routepakket = {
  id: string;
  naam: string;
  omschrijving: string;
  groep: 'regio';
  bbox: [number, number, number, number];
  bytes: number;
  knopen: number;
  randen: number;
  zoek: number;
  pad: string;
  osm: string;
};

const MAP = 'routes';
const CACHE = 'pb72-pakket-routes';
const naam = (id: string) => `${id}.pb72r`;

/** Naam van de regio in de taal van de pagina: dezelfde als bij het kaartpakket op straatniveau, zonder het niveau. */
export function regionaam(p: Routepakket): string {
  const [n] = pakketTekst({ id: `${p.id}-z15`, naam: p.naam, omschrijving: '' });
  return n === p.naam ? n : n.replace(/, [^,]*$/, '');
}

export async function routeOverzicht(): Promise<Routepakket[]> {
  try {
    const r = await fetch('/data/routes.json');
    if (!r.ok) return [];
    return (await r.json()).pakketten as Routepakket[];
  } catch {
    return [];
  }
}

/** Routepakketten op dit toestel, met het bestand (OPFS, cache of naast de site op schijf). */
export async function routesOpToestel(): Promise<Map<string, Blob | SchijfDeel>> {
  const uit = new Map<string, Blob | SchijfDeel>();
  const inApp = await inSchil();
  if (inApp) {
    for (const [pad, bytes] of inApp) {
      const id = /^route\/([^/]+)\.pb72r$/.exec(pad)?.[1];
      if (id) uit.set(id, appDeel(pad, bytes));
    }
    return uit;
  }
  const map = await opfsMap(MAP);
  if (map) {
    for await (const [n, handle] of (map as any).entries() as AsyncIterable<[string, FileSystemHandle]>) {
      if (handle.kind === 'file' && n.endsWith('.pb72r')) {
        const bestand = await (handle as FileSystemFileHandle).getFile();
        if (bestand.size > 0) uit.set(n.replace('.pb72r', ''), bestand);
      }
    }
  }
  try {
    const cache = await caches.open(CACHE);
    for (const req of await cache.keys()) {
      const id = new URL(req.url).pathname.split('/').pop()!.replace('.pb72r', '');
      if (!uit.has(id)) {
        const r = await cache.match(req);
        if (r) uit.set(id, await r.blob());
      }
    }
  } catch {}
  for (const [pad, bytes] of (await opSchijf()) ?? []) {
    const id = /^route\/([^/]+)\.pb72r$/.exec(pad)?.[1];
    if (id && !uit.has(id)) uit.set(id, schijfDeel(pad, bytes));
  }
  return uit;
}

export function downloadRoute(p: Routepakket, voortgang: (f: number) => void, signaal?: AbortSignal) {
  return bewaarBestand(MAP, naam(p.id), p.pad, p.bytes, CACHE, voortgang, signaal);
}

export async function verwijderRoute(p: Pick<Routepakket, 'id' | 'pad'>) {
  const app = schil();
  if (app) return app.weg(onderData(p.pad));
  const map = await opfsMap(MAP);
  try { await map?.removeEntry(naam(p.id)); } catch {}
  try { await map?.removeEntry(`${p.id}.deel`); } catch {}
  try { await (await caches.open(CACHE)).delete(p.pad); } catch {}
}
