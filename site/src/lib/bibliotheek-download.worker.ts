// Web Worker: één naslagwerk ophalen (of een eigen bestand kopiëren) naar OPFS.
// - Schrijft rechtstreeks met een sync access handle, zonder tussenkopie: ook voor bestanden boven 4 GB.
// - Legt elke 16 MB vast tot waar het bestand zeker is, met de tussenstand van de sha256. Na een pauze, een
//   weggevallen verbinding of een gesloten tabblad gaat de volgende poging daar verder (Range).
// - Pas als grootte en controlesom kloppen, geldt het bestand als klaar.
import { OPFS_MAP, opslagId, type Staat, type Versie } from './bibliotheek.ts';
import { Sha256 } from './sha256.ts';

export type Opdracht =
  | { soort: 'haal'; pakket: string; versie: Versie }
  | { soort: 'kopieer'; id: string; naam: string; delen: Blob[] }
  | { soort: 'stop' };
export type Bericht =
  | { soort: 'voortgang'; binnen: number; bytes: number }
  | { soort: 'klaar' }
  | { soort: 'gestopt' }
  | { soort: 'fout'; code: Foutcode; detail: string };
export type Foutcode = 'verbinding' | 'server' | 'weg' | 'vol' | 'bezet' | 'som' | 'opslag';

type SyncHandle = { getSize(): number; read(b: Uint8Array, o: { at: number }): number; write(b: Uint8Array, o: { at: number }): number; truncate(n: number): void; flush(): void; close(): void };

const VASTLEGGEN = 16 * 1024 * 1024;
const post = (b: Bericht) => (self as unknown as { postMessage(b: unknown): void }).postMessage(b);
class Mislukt extends Error {
  readonly code: Foutcode;
  constructor(code: Foutcode, detail = '') { super(detail); this.code = code; }
}

let stop = new AbortController();

async function open(map: FileSystemDirectoryHandle, naam: string): Promise<SyncHandle> {
  const h = await map.getFileHandle(naam, { create: true });
  try {
    return await (h as unknown as { createSyncAccessHandle(): Promise<SyncHandle> }).createSyncAccessHandle();
  } catch (e) {
    // Al open in een ander tabblad (download of lezer).
    throw new Mislukt((e as Error).name === 'NoModificationAllowedError' ? 'bezet' : 'opslag', String(e));
  }
}

const tekst = new TextEncoder();
function schrijfStaat(h: SyncHandle, s: Staat) {
  // Altijd even lang (aangevuld met spaties): zo laat een onderbreking geen half ingekort bestand achter.
  const b = tekst.encode(JSON.stringify(s).padEnd(1024));
  h.write(b, { at: 0 });
  h.truncate(b.length);
  h.flush();
}
function leesStaat(h: SyncHandle): Staat | null {
  try {
    const b = new Uint8Array(h.getSize());
    h.read(b, { at: 0 });
    return JSON.parse(new TextDecoder().decode(b));
  } catch {
    return null;
  }
}

/** Schrijft een stroom weg vanaf `staat.binnen` en houdt staat en controlesom bij. */
async function schrijf(stroom: ReadableStream<Uint8Array>, zim: SyncHandle, json: SyncHandle, staat: Staat, som: Sha256) {
  const lezer = stroom.getReader();
  let pos = staat.binnen, vast = pos, gemeld = 0;
  // De tussenstand van de som kan alleen op een veelvoud van 64 bytes; de rest wacht in `staart`.
  let staart = new Uint8Array(0);
  const verwerk = (b: Uint8Array) => {
    try {
      let n = 0;
      while (n < b.length) {
        const w = zim.write(b.subarray(n), { at: pos + n });
        if (!w) throw new Error('niets geschreven');
        n += w;
      }
    } catch (e) {
      throw new Mislukt((e as Error).name === 'QuotaExceededError' || /niets geschreven|space/i.test(String(e)) ? 'vol' : 'opslag', String(e));
    }
    pos += b.length;
    som.voegToe(b);
  };
  const leg = () => {
    zim.flush();
    staat.binnen = vast = pos;
    staat.som = som.toestand();
    schrijfStaat(json, staat);
  };
  try {
    for (;;) {
      const { done, value } = await lezer.read();
      if (stop.signal.aborted) throw stop.signal.reason;
      if (done) break;
      if (pos + staart.length + value.length > staat.bytes) throw new Mislukt('server', 'meer bytes dan verwacht');
      let b = value;
      if (staart.length) { b = new Uint8Array(staart.length + value.length); b.set(staart); b.set(value, staart.length); }
      const heel = b.length - (b.length % 64);
      verwerk(b.subarray(0, heel));
      staart = b.slice(heel);
      if (pos - vast >= VASTLEGGEN) leg();
      const nu = performance.now();
      if (nu - gemeld > 200) { gemeld = nu; post({ soort: 'voortgang', binnen: pos, bytes: staat.bytes }); }
    }
    if (pos + staart.length !== staat.bytes) throw new Mislukt('verbinding', `${pos + staart.length} van ${staat.bytes} bytes`);
    leg();
    verwerk(staart);
    zim.flush();
  } catch (e) {
    lezer.cancel().catch(() => {});
    if (pos > vast) leg();
    throw e;
  }
}

async function haal(pakket: string, versie: Versie) {
  const id = opslagId(versie);
  await metBestanden(id, async (zim, json) => {
    let staat = leesStaat(json);
    if (!staat || staat.klaar || staat.sha256 !== versie.sha256 || !staat.som || staat.som.n !== staat.binnen || zim.getSize() < staat.binnen) {
      staat = { id, pakket, ...versie, klaar: false, gezet: new Date().toISOString(), binnen: 0 };
    }
    zim.truncate(staat.binnen);
    schrijfStaat(json, staat);
    const som = staat.som ? Sha256.van(staat.som) : new Sha256();
    post({ soort: 'voortgang', binnen: staat.binnen, bytes: staat.bytes });
    if (staat.binnen < staat.bytes) {
      let r: Response;
      try {
        r = await fetch(`/data/zim/${encodeURIComponent(staat.bestand)}`, { cache: 'no-store', credentials: 'omit', signal: stop.signal, headers: { Range: `bytes=${staat.binnen}-` } });
      } catch (e) {
        throw stop.signal.aborted ? e : new Mislukt('verbinding', String(e));
      }
      if (r.status === 404) throw new Mislukt('weg', staat.bestand);
      if (!r.body || !(r.status === 206 || (r.status === 200 && staat.binnen === 0))) throw new Mislukt('server', String(r.status));
      await schrijf(r.body, zim, json, staat, som);
    }
    if (som.hex() !== staat.sha256) {
      zim.truncate(0);
      json.truncate(0);
      throw new Mislukt('som', staat.bestand);
    }
    rondAf(json, staat);
  });
}

async function kopieer(id: string, naam: string, delen: Blob[]) {
  const bron = new Blob(delen);
  await metBestanden(id, async (zim, json) => {
    const staat: Staat = { id, pakket: id, bestand: naam, bytes: bron.size, sha256: '', klaar: false, gezet: new Date().toISOString(), binnen: 0, eigen: { naam } };
    zim.truncate(0);
    schrijfStaat(json, staat);
    const som = new Sha256();
    await schrijf(bron.stream(), zim, json, staat, som);
    staat.sha256 = som.hex();
    rondAf(json, staat);
  });
}

function rondAf(json: SyncHandle, staat: Staat) {
  staat.klaar = true;
  staat.binnen = staat.bytes;
  staat.gezet = new Date().toISOString();
  delete staat.som;
  schrijfStaat(json, staat);
}

async function metBestanden(id: string, doe: (zim: SyncHandle, json: SyncHandle) => Promise<void>) {
  const map = await (await navigator.storage.getDirectory()).getDirectoryHandle(OPFS_MAP, { create: true });
  const zim = await open(map, `${id}.zim`);
  let json: SyncHandle | undefined;
  let leeg = false;
  try {
    json = await open(map, `${id}.json`);
    await doe(zim, json);
  } finally {
    leeg = !!json && json.getSize() === 0;
    zim.close();
    json?.close();
    if (leeg) for (const n of [`${id}.zim`, `${id}.json`]) await map.removeEntry(n).catch(() => {});
  }
}

self.addEventListener('message', async (e: MessageEvent<Opdracht>) => {
  const o = e.data;
  if (o.soort === 'stop') { stop.abort(new DOMException('gestopt', 'AbortError')); return; }
  stop = new AbortController();
  try {
    if (o.soort === 'haal') await haal(o.pakket, o.versie);
    else await kopieer(o.id, o.naam, o.delen);
    post({ soort: 'klaar' });
  } catch (fout) {
    if (stop.signal.aborted) post({ soort: 'gestopt' });
    else if (fout instanceof Mislukt) post({ soort: 'fout', code: fout.code, detail: fout.message });
    else post({ soort: 'fout', code: 'verbinding', detail: String(fout) });
  }
});
