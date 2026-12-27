// Web Worker: leest de geopende ZIM-bestanden, zodat uitpakken en zoeken de pagina niet ophouden.
import { alsBlob, type SchijfDeel } from './schijf.ts';
import { BlobBron, normaliseer, Zim, ZimFout, type Ingang } from './zim.ts';
import { leesDocumenten, type Document } from './bibliotheek.ts';

export type Info = {
  titel: string; uitleg: string; taal: string; bron: string; maker: string; datum: string; licentie: string; uuid: string;
  titels: number; hoofd: string | null; documenten: Document[]; zoektWoorden: boolean;
};
export type Treffer = { titel: string; pad: string; /** Titel van het artikel, als de treffer een synoniem is. */ doel?: string; uitleg?: string };
export type Inhoud = { pad: string; titel: string; mime: string; data: ArrayBuffer };

export type Vragen = {
  open: { v: { sleutel: string; delen: (Blob | SchijfDeel)[] }; a: Info };
  sluit: { v: { sleutel: string }; a: null };
  zoek: { v: { sleutel: string; tekst: string; max: number }; a: Treffer[] | null };
  lees: { v: { sleutel: string; pad: string }; a: Inhoud | null };
  willekeurig: { v: { sleutel: string }; a: string | null };
};
export type Vraag = { [K in keyof Vragen]: { nr: number; doe: K } & Vragen[K]['v'] }[keyof Vragen];
export type Antwoord = { nr: number; ok: true; uit: unknown } | { nr: number; ok: false; soort: string; detail: string };

type Geopend = { zim: Zim; info: Info };
const open = new Map<string, Promise<Geopend>>();
let laatsteZoek = 0;

async function maak(delen: (Blob | SchijfDeel)[]): Promise<Geopend> {
  const zim = await Zim.open(new BlobBron(delen.map(alsBlob)));
  const m = async (n: string) => (await zim.metadata(n).catch(() => null)) ?? '';
  const [titel, uitleg, taal, bron, maker, datum, licentie] = await Promise.all(['Title', 'Description', 'Language', 'Source', 'Creator', 'Date', 'License'].map(m));
  const hoofd = await zim.hoofdpagina().catch(() => null);
  let documenten: Document[] = [];
  const db = await zim.zoekPad('database.js').catch(() => null);
  if (db) documenten = leesDocumenten(new TextDecoder().decode((await zim.lees(db)).data));
  return { zim, info: { titel, uitleg, taal, bron, maker, datum, licentie, uuid: zim.uuid, titels: zim.titels, hoofd: hoofd?.pad ?? null, documenten, zoektWoorden: zim.zoektWoorden } };
}

/** Links in artikels wijken soms af van het pad in het bestand: spaties, een vraagteken, of het oude formaat zonder A/. */
async function vind(zim: Zim, pad: string): Promise<Ingang | null> {
  const pogingen = [pad, pad.replaceAll(' ', '_'), pad.replaceAll('_', ' '), pad.replace(/\?.*$/s, '')];
  if (!zim.nieuw) pogingen.push(`A/${pad}`);
  for (const p of new Set(pogingen)) {
    const i = await zim.zoekPad(p);
    if (i) return i;
  }
  return null;
}

async function doe(v: Vraag): Promise<unknown> {
  if (v.doe === 'open') {
    const p = maak(v.delen);
    open.set(v.sleutel, p);
    p.catch(() => open.delete(v.sleutel));
    return (await p).info;
  }
  if (v.doe === 'sluit') { open.delete(v.sleutel); return null; }
  const g = await open.get(v.sleutel);
  if (!g) throw new ZimFout('beschadigd', 'niet geopend');
  const { zim, info } = g;
  if (v.doe === 'zoek') {
    const ik = (laatsteZoek = v.nr);
    const q = normaliseer(v.tekst).trim();
    const uit: Treffer[] = info.documenten
      .filter((d) => q && q.split(/\s+/).every((w) => normaliseer(`${d.titel} ${d.uitleg} ${d.auteur}`).includes(w)))
      .map((d) => ({ titel: d.titel, pad: d.paden[0], uitleg: d.uitleg }));
    for (const { ingang, doel } of await zim.zoek(v.tekst, v.max, () => laatsteZoek !== ik)) {
      uit.push({ titel: ingang.titel, pad: doel.pad, doel: doel.nr !== ingang.nr && doel.titel !== ingang.titel ? doel.titel : undefined });
    }
    // Intussen werd er verder getypt: dit antwoord is niet meer nodig.
    return laatsteZoek === ik ? uit : null;
  }
  if (v.doe === 'willekeurig') return (await zim.willekeurig())?.pad ?? null;
  const i = v.pad ? await vind(zim, v.pad) : await zim.hoofdpagina();
  if (!i) return null;
  const { data, mime, ingang } = await zim.lees(i);
  return { pad: ingang.pad, titel: ingang.titel, mime, data: data.slice().buffer } satisfies Inhoud;
}

self.addEventListener('message', async (e: MessageEvent<Vraag>) => {
  const post = (self as unknown as { postMessage(b: unknown, over?: Transferable[]): void }).postMessage.bind(self);
  const { nr } = e.data;
  try {
    const uit = await doe(e.data);
    const over = uit && typeof uit === 'object' && 'data' in uit ? [(uit as Inhoud).data] : [];
    post({ nr, ok: true, uit }, over);
  } catch (fout) {
    post({ nr, ok: false, soort: fout instanceof ZimFout ? fout.soort : (fout as Error)?.name === 'NotReadableError' || (fout as Error)?.name === 'NotFoundError' ? 'weg' : 'beschadigd', detail: String(fout) });
  }
});
