// Kaartpakketten voor offline gebruik.
import { locale } from '../i18n/klant';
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
export async function opToestel(): Promise<Map<string, File | 'cache'>> {
  const uit = new Map<string, File | 'cache'>();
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
  const map = await opfsMap();
  try { await map?.removeEntry(`${id}.pmtiles`); } catch {}
  try { await map?.removeEntry(`${id}.deel`); } catch {}
  try { await (await caches.open(CACHE)).delete(`/data/${id}.pmtiles`); } catch {}
}

export function mb(bytes: number) {
  if (bytes === 0) return '0 MB';
  return bytes >= 1e9
    ? `${(bytes / 1073741824).toLocaleString(locale(), { maximumFractionDigits: 1 })} GB`
    : `${Math.max(1, Math.round(bytes / 1048576)).toLocaleString(locale())} MB`;
}

/**
 * Welke pakketten de kaart toont, van grof naar fijn.
 * - Europa: het fijnste pakket op het toestel, plus een fijner online pakket erbovenop als er
 *   verbinding is. Valt de verbinding weg, dan blijft de lokale kaart eronder zichtbaar.
 * - Per gekozen land: het overzicht en de standaardkaart. Een groot land heeft de standaardkaart
 *   in stukken per regio; dan blijft het overzicht eronder voor wat niet gedownload is.
 * - Straatniveau: alles wat op het toestel staat.
 */
export function kiesZichtbaar(pakketten: Kaartpakket[], lokaal: Map<string, unknown>, landen: string[], online = navigator.onLine): Kaartpakket[] {
  const fijnste = (lijst: Kaartpakket[]) => lijst.reduce<Kaartpakket | undefined>((a, b) => (!a || b.maxzoom > a.maxzoom ? b : a), undefined);
  const zichtbaar: Kaartpakket[] = [];
  const eu = pakketten.filter((p) => p.groep === 'europa');
  const lok = fijnste(eu.filter((p) => lokaal.has(p.id)));
  const onl = online ? eu.find((p) => p.id === 'eu-z7' && !lokaal.has(p.id)) : undefined;
  if (lok) zichtbaar.push(lok);
  if (onl && (!lok || onl.maxzoom > lok.maxzoom)) zichtbaar.push(onl);
  for (const c of landen) {
    const eigen = pakketten.filter((p) => p.groep === 'land' && p.land === c);
    const standaard = eigen.filter((p) => p.maxzoom === 12);
    const lokStandaard = standaard.filter((p) => lokaal.has(p.id));
    const onlStandaard = online ? standaard.filter((p) => !lokaal.has(p.id)) : [];
    const overzichtLok = eigen.filter((p) => p.maxzoom < 12 && lokaal.has(p.id));
    if (!(standaard.length === 1 && lokStandaard.length)) zichtbaar.push(...overzichtLok);
    zichtbaar.push(...lokStandaard, ...onlStandaard);
  }
  zichtbaar.push(...pakketten.filter((p) => p.groep === 'regio' && lokaal.has(p.id)));
  return zichtbaar.sort((a, b) => a.maxzoom - b.maxzoom);
}
