// Bibliotheek: Wikipedia en andere naslagwerken als ZIM-bestand, volledig offline.
// Hier staat wat niet aan de pagina of een worker hangt. Zie docs/bibliotheek.md.
import catalogus from '../../../data/bibliotheek.json' with { type: 'json' };
import type { Taal } from '../i18n/talen';
import { appDeel, opSchijf, schijfDeel, type SchijfDeel } from './schijf.ts';
import { schil } from './schil.ts';

export type Versie = { bestand: string; bytes: number; sha256: string };
export type Soort =
  | 'wikipedia' | 'geneeskunde' | 'boeken' | 'reizen' | 'scouting' | 'herstellen'
  | 'kinderen' | 'koken' | 'zelfbouw' | 'energie' | 'inmaken';
export type Pakket = Versie & {
  id: string; map: string; datum: string; taal: Taal; soort: Soort; naam: string;
  omvang: 'top' | 'alles'; beeld: 'mini' | 'nopic' | 'maxi';
  licentie: string; licentie_url: string; aanbevolen?: boolean;
  /** Te groot om via planb72.org door te geven: zelf bij Kiwix halen en van schijf openen. */
  extern?: boolean;
  vorige?: Versie;
};

export const PAKKETTEN = catalogus.pakketten as Pakket[];
export const CATALOGUSDATUM = catalogus.gemaakt;
export const pakketVan = (id: string) => PAKKETTEN.find((p) => p.id === id);
export const bronAdres = (p: Pakket) => `${catalogus.bron}${p.map}/${p.bestand}`;

// ---------- Op het toestel ----------

export const OPFS_MAP = 'bibliotheek';

/**
 * Bewaard als <id>.json naast <id>.zim. Het id is de bestandsnaam met de versie erin, zodat een nieuwe versie
 * naast de oude binnenkomt en de oude tot dan bruikbaar blijft. `klaar` is pas waar als alles is nagekeken.
 */
export type Staat = Versie & {
  id: string; pakket: string; klaar: boolean; gezet: string;
  /** Tot waar het bestand zeker op schijf staat, met de tussenstand van de controlesom. */
  binnen: number; som?: { h: number[]; n: number };
  /** Eigen bestand, gekopieerd van schijf of USB-stick. */
  eigen?: { naam: string };
  /** Staat naast de site op schijf (startprogramma): lezen kan, verwijderen doe je in de map zelf. */
  schijf?: boolean;
};

const naamGoed = /^[a-z0-9][a-z0-9._-]*$/i;

export async function opslagMap(maken = false): Promise<FileSystemDirectoryHandle | null> {
  try {
    return await (await navigator.storage.getDirectory()).getDirectoryHandle(OPFS_MAP, { create: maken });
  } catch {
    return null;
  }
}

async function leesStaat(map: FileSystemDirectoryHandle, id: string): Promise<Staat | null> {
  try {
    const s = JSON.parse(await (await (await map.getFileHandle(`${id}.json`)).getFile()).text());
    return s && s.id === id && typeof s.bytes === 'number' ? s : null;
  } catch {
    return null;
  }
}

export const opslagId = (v: Versie) => v.bestand.replace(/\.zim$/, '');

async function opSchijfStaan(): Promise<Staat[]> {
  const uit: Staat[] = [];
  for (const [pad, bytes] of (await opSchijf()) ?? []) {
    const bestand = /^zim\/([^/]+\.zim)$/.exec(pad)?.[1];
    if (!bestand) continue;
    const p = PAKKETTEN.find((x) => x.bestand === bestand);
    const id = bestand.replace(/\.zim$/, '');
    uit.push({ id, pakket: p?.id ?? id, bestand, bytes, sha256: p?.sha256 ?? '', klaar: true, gezet: '', binnen: bytes, schijf: true, ...(p ? {} : { eigen: { naam: bestand } }) });
  }
  return uit;
}

/** In de iOS- en Android-app: volledige en halve naslagwerken in de opslag van de app. */
async function inAppStaan(): Promise<Staat[]> {
  const uit: Staat[] = [];
  for (const [pad, { bytes, binnen }] of (await schil()?.lijst()) ?? []) {
    const bestand = /^zim\/([^/]+\.zim)$/.exec(pad)?.[1];
    const p = bestand && PAKKETTEN.find((x) => x.bestand === bestand || x.vorige?.bestand === bestand);
    if (!bestand || !p) continue;
    const v = p.bestand === bestand ? p : p.vorige!;
    uit.push({ id: opslagId(v), pakket: p.id, bestand, bytes, sha256: v.sha256, klaar: binnen === bytes, gezet: '', binnen });
  }
  return uit;
}

/** Alles wat (geheel of gedeeltelijk) op dit toestel staat. */
export async function opToestel(): Promise<Staat[]> {
  const uit: Staat[] = [...await opSchijfStaan(), ...await inAppStaan()];
  const nieuwsteEerst = (l: Staat[]) => l.sort((a, b) => b.id.localeCompare(a.id));
  const map = await opslagMap();
  if (!map) return nieuwsteEerst(uit);
  for await (const naam of (map as any).keys() as AsyncIterable<string>) {
    if (!naam.endsWith('.json')) continue;
    const s = await leesStaat(map, naam.slice(0, -5));
    if (s) uit.push(s);
  }
  return nieuwsteEerst(uit);
}

export async function bestandVan(id: string): Promise<File | SchijfDeel | null> {
  if (!naamGoed.test(id)) return null;
  const inApp = (await schil()?.lijst())?.get(`zim/${id}.zim`);
  if (inApp) return inApp.binnen === inApp.bytes ? appDeel(`zim/${id}.zim`, inApp.bytes) : null;
  const bytes = (await opSchijf())?.get(`zim/${id}.zim`);
  if (bytes) return schijfDeel(`zim/${id}.zim`, bytes);
  const map = await opslagMap();
  if (!map || !(await leesStaat(map, id))?.klaar) return null;
  try { return await (await map.getFileHandle(`${id}.zim`)).getFile(); } catch { return null; }
}

export async function verwijder(id: string) {
  if (naamGoed.test(id)) await schil()?.weg(`zim/${id}.zim`);
  const map = await opslagMap();
  if (!map || !naamGoed.test(id)) return;
  // Eerst het grote bestand: mislukt dat (nog open in een ander tabblad), dan blijft het in de lijst staan.
  await map.removeEntry(`${id}.zim`).catch((e) => { if (e?.name !== 'NotFoundError') throw e; });
  await map.removeEntry(`${id}.json`).catch(() => {});
}

export async function vrijeRuimte(): Promise<number | null> {
  try {
    const app = schil();
    if (app) return (await app.ruimte()).vrij;
    const { quota, usage } = await navigator.storage.estimate();
    return quota === undefined || usage === undefined ? null : Math.max(0, quota - usage);
  } catch {
    return null;
  }
}

// ---------- Adressen: #/<pakket>/<pad>/<anker> ----------

export type Plek = { pak: string; pad: string; anker: string };

export const naarHash = (pak: string, pad = '', anker = '') =>
  `#/${encodeURIComponent(pak)}/${encodeURIComponent(pad)}${anker ? `/${encodeURIComponent(anker)}` : ''}`;

export function uitHash(hash: string): Plek | null {
  const m = /^#\/([^/]+)(?:\/([^/]*))?(?:\/([^/]*))?$/.exec(hash);
  if (!m) return null;
  try {
    return { pak: decodeURIComponent(m[1]), pad: decodeURIComponent(m[2] ?? ''), anker: decodeURIComponent(m[3] ?? '') };
  } catch {
    return null;
  }
}

// ---------- Documentenlijst van nautilus (verzamelingen van pdf's) ----------

export type Document = { titel: string; uitleg: string; auteur: string; paden: string[] };

/**
 * Verzamelingen van pdf's tonen hun lijst met een script uit het ZIM. Dat script voeren we niet uit; de
 * gegevens staan in database.js als een lijst van woordenboeken met tekst tussen enkele aanhalingstekens.
 */
export function leesDocumenten(bron: string): Document[] {
  const tekens = /'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|([[\]{}:,])/gs;
  const los = (s: string) => s.replace(/\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)/gs, (_, c: string) =>
    c.length > 1 ? String.fromCharCode(parseInt(c.slice(1), 16)) : c === 'n' ? '\n' : c === 't' ? '\t' : c);
  const uit: Document[] = [];
  let huidig: Record<string, string[]> | null = null;
  let sleutel: string | null = null, inLijst = false;
  for (const [, enkel, dubbel, teken] of bron.matchAll(tekens)) {
    if (teken === '{') { huidig = {}; sleutel = null; inLijst = false; continue; }
    if (!huidig) continue;
    if (teken === '}') {
      const { ti, dsc, aut, fp } = huidig;
      if (fp?.length) uit.push({ titel: ti?.[0]?.trim() || fp[0], uitleg: dsc?.[0]?.trim() ?? '', auteur: aut?.[0]?.trim() ?? '', paden: fp.map((f) => `files/${f}`) });
      huidig = null;
    } else if (teken === '[') inLijst = true;
    else if (teken === ']') inLijst = false;
    else if (teken === ',') { if (!inLijst) sleutel = null; }
    else if (teken === undefined) {
      const s = los(enkel ?? dubbel ?? '');
      if (sleutel === null) huidig[(sleutel = s)] = []; else huidig[sleutel].push(s);
    }
  }
  return uit;
}
