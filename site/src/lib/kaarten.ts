// Kaartpakketten voor offline gebruik.
import { locale, pakketTekst } from '../i18n/klant';
import { appDeel, opSchijf, type SchijfDeel } from './schijf';
import { inSchil, onderData, schil } from './schil';
// Grote PMTiles-bestanden gaan naar de toestelopslag van de browser (Origin Private
// File System). Waar die niet beschikbaar is, vallen we terug op de Cache API; de
// service worker beantwoordt dan de Range-aanvragen uit het bewaarde bestand.

export type Kaartpakket = {
  id: string;
  naam: string;
  omschrijving: string;
  /** europa: heel Europa; land: overzicht en standaard van een land (soms per regio); regio: straatniveau;
      satelliet en hoogte: rasterpakketten per land of regio (lib/beeldlagen.ts). */
  groep: 'europa' | 'land' | 'regio' | 'satelliet' | 'hoogte';
  /** Landcode in kleine letters (be, nl, ...); ontbreekt bij Europa. */
  land?: string;
  bbox: [number, number, number, number];
  maxzoom: number;
  zak: boolean;
  bytes: number;
  pad: string;
  build?: string;
};

/** Waar een pakket staat: als bestand in de browser, in de opslag van de app, of achter zijn adres. */
export type OpToestel = File | SchijfDeel | 'cache';

const MAP = 'kaarten';
const CACHE = 'pb72-pakket-kaarten';

export async function overzicht(): Promise<Kaartpakket[]> {
  // Met verbinding de verse lijst: een basispakket bewaart ook kaarten.json, en die kopie kan
  // ouder zijn dan de app. Zonder verbinding (of als dat mislukt) de bewaarde lijst.
  const pogingen: RequestInit[] = navigator.onLine ? [{ cache: 'no-store' }, {}] : [{}];
  for (const opties of pogingen) {
    try {
      const r = await fetch('/data/kaarten.json', opties);
      if (r.ok) return (await r.json()).pakketten as Kaartpakket[];
    } catch {}
  }
  return [];
}

export async function opfsMap(mapnaam = MAP): Promise<FileSystemDirectoryHandle | null> {
  try {
    const wortel = await navigator.storage.getDirectory();
    return await wortel.getDirectoryHandle(mapnaam, { create: true });
  } catch {
    return null;
  }
}

async function kanOpfsSchrijven(mapnaam = MAP) {
  const map = await opfsMap(mapnaam);
  if (!map) return false;
  try {
    const test = await map.getFileHandle('.test', { create: true });
    const ok = typeof (test as any).createWritable === 'function';
    await map.removeEntry('.test');
    return ok;
  } catch {
    return false;
  }
}

/** Welke pakketten staan op dit toestel, met het bestand als het in OPFS staat. */
export async function opToestel(): Promise<Map<string, OpToestel>> {
  const uit = new Map<string, OpToestel>();
  const inApp = await inSchil();
  if (inApp) {
    for (const [pad, bytes] of inApp) {
      const id = /^([^/]+)\.pmtiles$/.exec(pad)?.[1];
      if (id) uit.set(id, appDeel(pad, bytes));
    }
    return uit;
  }
  const map = await opfsMap();
  if (map) {
    for await (const [naam, handle] of (map as any).entries() as AsyncIterable<[string, FileSystemHandle]>) {
      if (handle.kind === 'file' && naam.endsWith('.pmtiles')) {
        const bestand = await (handle as FileSystemFileHandle).getFile();
        if (bestand.size > 0) uit.set(naam.replace('.pmtiles', ''), bestand);
      }
    }
  }
  try {
    const cache = await caches.open(CACHE);
    for (const req of await cache.keys()) {
      const id = new URL(req.url).pathname.split('/').pop()!.replace('.pmtiles', '');
      if (!uit.has(id)) uit.set(id, 'cache');
    }
  } catch {}
  // Naast de site op schijf: gewoon via het adres te lezen, net als uit de cache.
  for (const pad of (await opSchijf())?.keys() ?? []) {
    const id = /^([^/]+)\.pmtiles$/.exec(pad)?.[1];
    if (id && !uit.has(id)) uit.set(id, 'cache');
  }
  return uit;
}

/** Download een pakket; het oude bestand blijft staan tot het nieuwe volledig binnen is. */
export async function download(p: Kaartpakket, voortgang: (fractie: number) => void, signaal?: AbortSignal) {
  await bewaarBestand(MAP, `${p.id}.pmtiles`, p.pad, p.bytes, CACHE, voortgang, signaal);
}

/**
 * Een groot bestand naar de toestelopslag downloaden (OPFS, anders de Cache API onder `url`).
 * Ook gebruikt voor de routepakketten (lib/routepakketten.ts).
 */
export async function bewaarBestand(
  mapnaam: string, naam: string, url: string, bytes: number, cachenaam: string,
  voortgang: (fractie: number) => void, signaal?: AbortSignal,
) {
  const app = schil();
  if (app) return app.haal({ pad: onderData(url), bytes, sha256: null }, (n) => voortgang(bytes ? Math.min(1, n / bytes) : 0), signaal);
  const antwoord = await fetch(url, { cache: 'no-store', signal: signaal });
  if (!antwoord.ok || !antwoord.body) throw new Error(`Download mislukt (${antwoord.status})`);
  const totaal = Number(antwoord.headers.get('Content-Length')) || bytes;
  let binnen = 0;
  const teller = new TransformStream<Uint8Array, Uint8Array>({
    transform(stuk, ctrl) {
      binnen += stuk.byteLength;
      voortgang(Math.min(1, binnen / totaal));
      ctrl.enqueue(stuk);
    },
  });
  const stroom = antwoord.body.pipeThrough(teller);

  if (await kanOpfsSchrijven(mapnaam)) {
    const map = (await opfsMap(mapnaam))!;
    const deel = naam.replace(/\.[^.]+$/, '.deel');
    const tijdelijk = await map.getFileHandle(deel, { create: true });
    const schrijver = await (tijdelijk as any).createWritable();
    await stroom.pipeTo(schrijver, { signal: signaal });
    // Klaar: hernoemen door te kopiëren naar de definitieve naam.
    const definitief = await map.getFileHandle(naam, { create: true });
    const w2 = await (definitief as any).createWritable();
    await (await tijdelijk.getFile()).stream().pipeTo(w2);
    await map.removeEntry(deel);
  } else {
    const blob = await new Response(stroom).blob();
    const cache = await caches.open(cachenaam);
    await cache.put(url, new Response(blob, { headers: { 'Content-Type': 'application/octet-stream' } }));
  }
  voortgang(1);
}

export async function verwijder(id: string) {
  const app = schil();
  if (app) return app.weg(`${id}.pmtiles`);
  const map = await opfsMap();
  try { await map?.removeEntry(`${id}.pmtiles`); } catch {}
  try { await map?.removeEntry(`${id}.deel`); } catch {}
  try { await (await caches.open(CACHE)).delete(`/data/${id}.pmtiles`); } catch {}
}

export function mb(bytes: number) {
  if (bytes === 0) return '0 MB';
  return bytes >= 1e9
    ? `${(bytes / 1e9).toLocaleString(locale(), { maximumFractionDigits: 1 })} GB`
    : `${Math.max(1, Math.round(bytes / 1e6)).toLocaleString(locale())} MB`;
}

/** Wat er van de basiskaart op het toestel staat, kort: de gekozen landen, anders Europa. */
export function lokaleNamen(lokaal: Kaartpakket[], landen: string[], hoogstens = 4): string {
  const naam = (c: string) => new Intl.DisplayNames([locale()], { type: 'region' }).of(c.toUpperCase()) ?? c.toUpperCase();
  const er = new Set(lokaal.map((p) => p.land).filter((c): c is string => !!c));
  const op = [...landen.filter((c) => er.has(c)), ...[...er].filter((c) => !landen.includes(c))].map(naam);
  if (!op.length) return lokaal.length ? pakketTekst(lokaal[0])[0] : '';
  return op.slice(0, hoogstens).join(', ') + (op.length > hoogstens ? ` +${op.length - hoogstens}` : '');
}
