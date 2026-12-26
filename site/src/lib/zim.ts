// Kleine lezer voor ZIM-bestanden (openZIM: https://wiki.openzim.org/wiki/ZIM_file_format).
// Leest alleen de stukken die nodig zijn, uit een Blob, een File of iets anders dat bytes kan geven,
// zodat ook een bestand van tientallen GB op een telefoon werkt. Ondersteunt de oude naamruimten
// (A, I, -, ...) en de nieuwe (C, M, W, X), 64-bits clusters, en zstd, xz en niet-ingepakte clusters.
// Zoeken gebeurt op titel in de gesorteerde titellijst van het bestand. De Xapian-index voor
// volledige tekst die in veel ZIM-bestanden zit, wordt niet gebruikt (zie docs/bibliotheek.md).

import { decompress } from 'fzstd';

export interface Bron {
  grootte: number;
  lees(begin: number, lengte: number): Promise<Uint8Array>;
}

/** Een File of Blob, of een reeks delen (.zimaa, .zimab, ...) die samen één bestand vormen. */
export class BlobBron implements Bron {
  readonly grootte: number;
  private delen: { blob: Blob; begin: number }[] = [];
  constructor(blobs: Blob[]) {
    let n = 0;
    for (const blob of blobs) { this.delen.push({ blob, begin: n }); n += blob.size; }
    this.grootte = n;
  }
  async lees(begin: number, lengte: number) {
    const eind = begin + lengte;
    const stukken = this.delen
      .filter((d) => d.begin < eind && d.begin + d.blob.size > begin)
      .map((d) => d.blob.slice(Math.max(0, begin - d.begin), eind - d.begin));
    const b = stukken.length === 1 ? stukken[0] : new Blob(stukken);
    return new Uint8Array(await b.arrayBuffer());
  }
}

const BLOK = 16 * 1024;
const MAX_BLOKKEN = 1024;

/** Kleine leesacties (index, titels) in blokken van 16 KB, met de laatst gebruikte blokken in het geheugen. */
class Blokcache {
  private blokken = new Map<number, Promise<Uint8Array>>();
  readonly bron: Bron;
  constructor(bron: Bron) { this.bron = bron; }

  private blok(nr: number) {
    let b = this.blokken.get(nr);
    if (b) this.blokken.delete(nr);
    else {
      b = this.bron.lees(nr * BLOK, Math.min(BLOK, this.bron.grootte - nr * BLOK));
      b.catch(() => this.blokken.delete(nr));
      if (this.blokken.size >= MAX_BLOKKEN) this.blokken.delete(this.blokken.keys().next().value!);
    }
    this.blokken.set(nr, b);
    return b;
  }

  async lees(begin: number, lengte: number): Promise<Uint8Array> {
    if (begin < 0 || lengte < 0 || begin + lengte > this.bron.grootte) throw new ZimFout('afgekapt');
    if (lengte > 4 * BLOK) return this.bron.lees(begin, lengte);
    const eerste = Math.floor(begin / BLOK);
    const laatste = Math.floor((begin + Math.max(0, lengte - 1)) / BLOK);
    if (eerste === laatste) {
      const b = await this.blok(eerste);
      return b.subarray(begin - eerste * BLOK, begin - eerste * BLOK + lengte);
    }
    const uit = new Uint8Array(lengte);
    const delen = await Promise.all(Array.from({ length: laatste - eerste + 1 }, (_, i) => this.blok(eerste + i)));
    delen.forEach((b, i) => {
      const start = (eerste + i) * BLOK - begin;
      uit.set(b.subarray(Math.max(0, -start), Math.min(b.length, lengte - start)), Math.max(0, start));
    });
    return uit;
  }
}

export class ZimFout extends Error {
  readonly soort: 'geen-zim' | 'afgekapt' | 'versie' | 'beschadigd';
  constructor(soort: ZimFout['soort'], tekst: string = soort) {
    super(tekst);
    this.name = 'ZimFout';
    this.soort = soort;
  }
}

export type Ingang = {
  nr: number;
  ns: string;
  /** Pad binnen het bestand, zoals links het gebruiken. In het oude formaat met de naamruimte ervoor (A/Naam). */
  pad: string;
  titel: string;
  mime: string;
  doorverwijzing?: number;
};
type Dirent = { mime: number; ns: number; cluster: number; blob: number; naar: number; url: Uint8Array; titel: Uint8Array };

const tekst = new TextDecoder();
const bytes = new TextEncoder();
const u16 = (b: Uint8Array, p: number) => b[p] | (b[p + 1] << 8);
const u32 = (b: Uint8Array, p: number) => (b[p] | (b[p + 1] << 8) | (b[p + 2] << 16) | (b[p + 3] << 24)) >>> 0;
const u64 = (b: Uint8Array, p: number) => u32(b, p) + u32(b, p + 4) * 2 ** 32;
const GEEN = 0xffffffff;
const DOORVERWIJZING = 0xffff;

function vergelijk(a: Uint8Array, b: Uint8Array) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}
/** Als vergelijk, maar gelijk (0) zodra `a` met `voor` begint. */
function vergelijkBegin(a: Uint8Array, voor: Uint8Array) {
  const n = Math.min(a.length, voor.length);
  for (let i = 0; i < n; i++) if (a[i] !== voor[i]) return a[i] - voor[i];
  return a.length >= voor.length ? 0 : -1;
}

// ---------- Vergelijkbare titels: zonder accenten en hoofdletters ----------

const LOS: Record<string, string> = { 'ß': 'ss', 'æ': 'ae', 'œ': 'oe', 'ø': 'o', 'đ': 'd', 'ð': 'd', 'þ': 'th', 'ł': 'l', 'ı': 'i', '_': ' ', '’': "'", '‘': "'", '–': '-', '—': '-', '\u00a0': ' ' };
const ENKEL_ASCII = /^[\x20-\x5e\x60-\x7e]*$/;

/** Kleine letters, zonder accenten; ß wordt ss, œ wordt oe. */
export function normaliseer(s: string): string {
  if (ENKEL_ASCII.test(s)) return s.toLowerCase();
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[ßæœøđðþłı_’‘–—\u00a0]/g, (c) => LOS[c]);
}

/** Per genormaliseerde letter (of lettergroep) alle tekens die er zo uitzien: e -> e, E, é, É, è, ... */
let vormen: Map<string, string[]> | null = null;
function laadVormen() {
  vormen = new Map();
  const voeg = (c: string) => {
    const n = normaliseer(c);
    if (!n) return;
    const l = vormen!.get(n);
    if (l) l.push(c); else vormen!.set(n, [c]);
  };
  for (let i = 0x20; i < 0x180; i++) if (i < 0x7f || i >= 0xa0) voeg(String.fromCharCode(i));
  for (const c of 'ȘșȚțẞ–—’‘ƏəǍǎǐǑǒǓǔẀẁẂẃẄẅẸẹẼẽỊịỌọỤụỲỳỸỹ') voeg(c);
  return vormen;
}
function kandidaten(rest: string): [vorm: string, verbruikt: number][] {
  const v = vormen ?? laadVormen();
  const uit: [string, number][] = [];
  const eerste = String.fromCodePoint(rest.codePointAt(0)!);
  const een = v.get(eerste);
  if (een) for (const c of een) uit.push([c, eerste.length]);
  else for (const c of new Set([eerste, eerste.toUpperCase()])) uit.push([c, eerste.length]);
  for (const c of v.get(rest.slice(0, 2)) ?? []) uit.push([c, 2]);
  // De vraag eindigt midden in een lettergroep: "s" past ook op ß.
  if (rest.length === 1) for (const [n, l] of v) if (n.length === 2 && n[0] === rest) for (const c of l) uit.push([c, 1]);
  return uit;
}

// ---------- Het bestand ----------

/** Zoveel titels mogen in het geheugen om ook midden in een titel te zoeken (ongeveer 100 byte per titel). */
const MAX_IN_GEHEUGEN = 400_000;
const MAX_CLUSTERCACHE = 48 * 1024 * 1024;

type Lijst = { n: number; nummer(i: number): Promise<number> };

export class Zim {
  private c: Blokcache;
  readonly grootte: number;
  uuid = '';
  aantal = 0;
  nieuw = false;
  hoofdNr = GEEN;
  mimes: string[] = [];
  private clusters = 0;
  private padLijst = 0;
  private titelLijst = 0;
  private clusterLijst = 0;
  private controleplaats = 0;
  private grenzen: Float64Array | null = null;
  private clusterPos: Float64Array | null = null;
  private uitgepakt = new Map<number, Promise<{ data: Uint8Array; o: number }>>();
  private uitgepaktBytes = new Map<number, number>();
  private lijst!: Lijst;
  private alle: Promise<{ tekst: string; begin: Uint32Array }> | null = null;

  private constructor(bron: Bron) {
    this.c = new Blokcache(bron);
    this.grootte = bron.grootte;
  }

  static async open(bron: Bron): Promise<Zim> {
    const z = new Zim(bron);
    if (bron.grootte < 80) throw new ZimFout('geen-zim');
    const k = await z.c.lees(0, 80);
    if (u32(k, 0) !== 0x044d495a) throw new ZimFout('geen-zim');
    const groot = u16(k, 4), klein = u16(k, 6);
    if (groot !== 5 && groot !== 6) throw new ZimFout('versie', `ZIM-versie ${groot}.${klein}`);
    z.nieuw = groot === 6 && klein >= 1;
    z.uuid = [...k.subarray(8, 24)].map((x) => x.toString(16).padStart(2, '0')).join('');
    z.aantal = u32(k, 24);
    z.clusters = u32(k, 28);
    z.padLijst = u64(k, 32);
    z.titelLijst = u64(k, 40);
    z.clusterLijst = u64(k, 48);
    const mimePos = u64(k, 56);
    z.hoofdNr = u32(k, 64);
    z.controleplaats = u64(k, 72);
    // De controlesom (16 bytes md5) staat helemaal achteraan: ontbreekt die, dan is het bestand niet volledig.
    if (z.controleplaats + 16 > bron.grootte) throw new ZimFout('afgekapt');
    await z.leesMimes(mimePos);
    z.lijst = await z.maakLijst();
    return z;
  }

  private async leesMimes(pos: number) {
    let n = 1024;
    for (;;) {
      n = Math.min(n, this.grootte - pos);
      const b = await this.c.lees(pos, n);
      this.mimes = [];
      let p = 0;
      for (;;) {
        const e = b.indexOf(0, p);
        if (e < 0) break;
        if (e === p) return;
        this.mimes.push(tekst.decode(b.subarray(p, e)));
        p = e + 1;
      }
      if (n >= 65536 || n === this.grootte - pos) throw new ZimFout('beschadigd');
      n *= 4;
    }
  }

  // ---------- Ingangen ----------

  private async dirent(nr: number): Promise<Dirent> {
    if (nr >= this.aantal) throw new ZimFout('beschadigd');
    const pos = u64(await this.c.lees(this.padLijst + nr * 8, 8), 0);
    for (let n = 256; ; n *= 8) {
      const b = await this.c.lees(pos, Math.min(n, this.grootte - pos));
      const mime = u16(b, 0);
      const vast = mime === DOORVERWIJZING ? 12 : mime >= 0xfffd ? 8 : 16;
      const e1 = b.indexOf(0, vast);
      const e2 = e1 < 0 ? -1 : b.indexOf(0, e1 + 1);
      if (e2 < 0) { if (n > 100_000) throw new ZimFout('beschadigd'); continue; }
      const url = b.subarray(vast, e1);
      return {
        mime, ns: b[3],
        naar: mime === DOORVERWIJZING ? u32(b, 8) : GEEN,
        cluster: vast === 16 ? u32(b, 8) : GEEN,
        blob: vast === 16 ? u32(b, 12) : 0,
        url, titel: e2 > e1 + 1 ? b.subarray(e1 + 1, e2) : url,
      };
    }
  }

  private maakIngang(nr: number, d: Dirent): Ingang {
    const ns = String.fromCharCode(d.ns);
    const url = tekst.decode(d.url);
    return {
      nr, ns,
      pad: this.nieuw ? url : `${ns}/${url}`,
      titel: tekst.decode(d.titel).replaceAll('_', ' '),
      mime: d.mime < this.mimes.length ? this.mimes[d.mime] : '',
      doorverwijzing: d.mime === DOORVERWIJZING ? d.naar : undefined,
    };
  }

  async ingang(nr: number): Promise<Ingang> {
    return this.maakIngang(nr, await this.dirent(nr));
  }

  /** Volgt doorverwijzingen tot de inhoud. */
  async doel(i: Ingang): Promise<Ingang> {
    for (let n = 0; i.doorverwijzing !== undefined; n++) {
      if (n > 10) throw new ZimFout('beschadigd');
      i = await this.ingang(i.doorverwijzing);
    }
    return i;
  }

  /** Zoekt op naamruimte en exact pad in de gesorteerde padlijst. */
  async zoekNs(ns: string, url: string): Promise<Ingang | null> {
    const code = ns.charCodeAt(0);
    const doel = bytes.encode(url);
    let lo = 0, hi = this.aantal;
    while (lo < hi) {
      const m = Math.floor((lo + hi) / 2);
      const d = await this.dirent(m);
      const v = d.ns - code || vergelijk(d.url, doel);
      if (v === 0) return this.maakIngang(m, d);
      if (v < 0) lo = m + 1; else hi = m;
    }
    return null;
  }

  /** Zoekt een pad zoals `Ingang.pad`. */
  zoekPad(pad: string): Promise<Ingang | null> {
    return this.nieuw ? this.zoekNs('C', pad) : pad[1] === '/' ? this.zoekNs(pad[0], pad.slice(2)) : Promise.resolve(null);
  }

  async hoofdpagina(): Promise<Ingang | null> {
    if (this.hoofdNr < this.aantal) return this.doel(await this.ingang(this.hoofdNr));
    const w = await this.zoekNs('W', 'mainPage');
    return w ? this.doel(w) : null;
  }

  // ---------- Inhoud ----------

  private async laadClusters() {
    if (this.clusterPos) return;
    const b = await this.c.lees(this.clusterLijst, this.clusters * 8);
    const pos = new Float64Array(this.clusters);
    for (let i = 0; i < this.clusters; i++) pos[i] = u64(b, i * 8);
    // Het einde van een cluster staat nergens: dat is waar het volgende onderdeel begint.
    const grenzen = new Float64Array(this.clusters + 4);
    grenzen.set(pos);
    grenzen.set([this.padLijst, this.titelLijst < this.grootte ? this.titelLijst : this.controleplaats, this.clusterLijst, this.controleplaats], this.clusters);
    this.grenzen = grenzen.sort();
    this.clusterPos = pos;
  }

  private eindeVan(pos: number) {
    const g = this.grenzen!;
    let lo = 0, hi = g.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (g[m] <= pos) lo = m + 1; else hi = m; }
    return lo < g.length ? g[lo] : this.controleplaats;
  }

  private pakUit(nr: number, pos: number, soort: number, o: number) {
    let u = this.uitgepakt.get(nr);
    if (u) { this.uitgepakt.delete(nr); this.uitgepakt.set(nr, u); return u; }
    u = (async () => {
      const ruw = await this.c.bron.lees(pos + 1, this.eindeVan(pos) - pos - 1);
      const data = soort === 5 ? decompress(ruw) : (await import('./xz.ts')).xzUitpakken(ruw);
      this.uitgepaktBytes.set(nr, data.length);
      let som = 0;
      for (const n of this.uitgepaktBytes.values()) som += n;
      for (const oud of this.uitgepakt.keys()) {
        if (som <= MAX_CLUSTERCACHE || oud === nr) break;
        som -= this.uitgepaktBytes.get(oud) ?? 0;
        this.uitgepakt.delete(oud);
        this.uitgepaktBytes.delete(oud);
      }
      return { data, o };
    })();
    this.uitgepakt.set(nr, u);
    u.catch(() => this.uitgepakt.delete(nr));
    return u;
  }

  private async plaats(nr: number) {
    await this.laadClusters();
    if (nr >= this.clusters) throw new ZimFout('beschadigd');
    const pos = this.clusterPos![nr];
    const info = (await this.c.lees(pos, 1))[0];
    return { pos, soort: info & 15, o: info & 16 ? 8 : 4 };
  }

  private async blob(cluster: number, nr: number): Promise<Uint8Array> {
    const { pos, soort, o } = await this.plaats(cluster);
    const lees = (b: Uint8Array, p: number) => (o === 8 ? u64(b, p) : u32(b, p));
    if (soort === 0 || soort === 1) {
      const t = await this.c.lees(pos + 1 + nr * o, 2 * o);
      const van = lees(t, 0), tot = lees(t, o);
      if (tot < van || pos + 1 + tot > this.controleplaats) throw new ZimFout('beschadigd');
      return this.c.lees(pos + 1 + van, tot - van);
    }
    if (soort !== 4 && soort !== 5) throw new ZimFout('versie', `compressie ${soort}`);
    const { data } = await this.pakUit(cluster, pos, soort, o);
    const van = lees(data, nr * o), tot = lees(data, nr * o + o);
    if (tot < van || tot > data.length) throw new ZimFout('beschadigd');
    return data.subarray(van, tot);
  }

  async lees(i: Ingang): Promise<{ data: Uint8Array; mime: string; ingang: Ingang }> {
    const doel = await this.doel(i);
    const d = await this.dirent(doel.nr);
    if (d.cluster === GEEN) throw new ZimFout('beschadigd');
    return { data: await this.blob(d.cluster, d.blob), mime: doel.mime, ingang: doel };
  }

  async metadata(naam: string): Promise<string | null> {
    const i = await this.zoekNs('M', naam);
    return i ? tekst.decode((await this.lees(i)).data) : null;
  }

  // ---------- Titels ----------

  private async maakLijst(): Promise<Lijst> {
    if (this.nieuw) {
      // v1: alleen de artikels; v0: alles, op titel.
      for (const naam of ['listing/titleOrdered/v1', 'listing/titleOrdered/v0']) {
        const i = await this.zoekNs('X', naam);
        if (!i) continue;
        const d = await this.dirent(i.nr);
        const p = await this.plaats(d.cluster);
        if (p.soort <= 1) {
          const t = await this.c.lees(p.pos + 1 + d.blob * p.o, 2 * p.o);
          const van = p.o === 8 ? u64(t, 0) : u32(t, 0), tot = p.o === 8 ? u64(t, 8) : u32(t, 4);
          if (tot > van) return this.lijstOp(p.pos + 1 + van, (tot - van) / 4);
        } else {
          const b = await this.blob(d.cluster, d.blob);
          if (b.length >= 4) return { n: b.length >> 2, nummer: async (n) => u32(b, n * 4) };
        }
      }
    }
    if (this.titelLijst + this.aantal * 4 > this.grootte) return { n: this.aantal, nummer: async (n) => n };
    const alles = this.lijstOp(this.titelLijst, this.aantal);
    const code = (this.nieuw ? 'C' : 'A').charCodeAt(0);
    const grens = async (c: number) => {
      let lo = 0, hi = alles.n;
      while (lo < hi) { const m = (lo + hi) >>> 1; if ((await this.dirent(await alles.nummer(m))).ns < c) lo = m + 1; else hi = m; }
      return lo;
    };
    const van = await grens(code), tot = await grens(code + 1);
    return { n: tot - van, nummer: (n) => alles.nummer(van + n) };
  }

  private lijstOp(pos: number, n: number): Lijst {
    return { n, nummer: async (i) => u32(await this.c.lees(pos + i * 4, 4), 0) };
  }

  /** Aantal titels in de titellijst (artikels en hun doorverwijzingen). */
  get titels() { return this.lijst.n; }

  private async titel(i: number) { return this.dirent(await this.lijst.nummer(i)); }

  /** De titels vanaf een plaats in de alfabetische lijst. */
  async bladeren(van: number, aantal: number): Promise<Ingang[]> {
    const uit: Ingang[] = [];
    for (let i = Math.max(0, van); i < Math.min(this.lijst.n, van + aantal); i++) uit.push(await this.ingang(await this.lijst.nummer(i)));
    return uit;
  }

  private async ondergrens(lo: number, hi: number, voor: Uint8Array, na: boolean) {
    while (lo < hi) {
      const m = (lo + hi) >>> 1;
      const v = vergelijkBegin((await this.titel(m)).titel, voor);
      if (v < 0 || (na && v === 0)) lo = m + 1; else hi = m;
    }
    return lo;
  }

  /**
   * Titels die met `q` beginnen, ongeacht hoofdletters en accenten, zonder index op voorhand:
   * de lijst staat op byte-volgorde, dus we dalen letter per letter af langs alle vormen van die letter
   * en houden alleen de stukken over waar titels in staan.
   */
  private async opBegin(q: string, max: number, stop?: () => boolean): Promise<number[]> {
    const gevonden: number[] = [];
    const daal = async (voor: string, rest: string, lo: number, hi: number): Promise<void> => {
      if (lo >= hi || stop?.()) return;
      if (!rest) { for (let i = lo; i < hi && i < lo + max; i++) gevonden.push(i); return; }
      if (hi - lo <= 40) {
        for (let i = lo; i < hi; i++) if (normaliseer(tekst.decode((await this.titel(i)).titel)).startsWith(q)) gevonden.push(i);
        return;
      }
      for (const [vorm, n] of kandidaten(rest)) {
        const b = bytes.encode(voor + vorm);
        const van = await this.ondergrens(lo, hi, b, false);
        if (van >= hi) continue;
        const tot = await this.ondergrens(van, hi, b, true);
        await daal(voor + vorm, rest.slice(n), van, tot);
      }
    };
    await daal('', q, 0, this.lijst.n);
    return [...new Set(gevonden)];
  }

  /** Alle titels genormaliseerd in het geheugen, voor zoeken midden in een titel. */
  private laadAlle() {
    return (this.alle ??= (async () => {
      const n = this.lijst.n;
      const begin = new Uint32Array(n + 1);
      const delen: string[] = [];
      let p = 0;
      for (let i = 0; i < n; i++) {
        const t = normaliseer(tekst.decode((await this.titel(i)).titel)) + '\n';
        begin[i] = p;
        p += t.length;
        delen.push(t);
      }
      begin[n] = p;
      return { tekst: delen.join(''), begin };
    })().catch((e) => { this.alle = null; throw e; }));
  }

  /** Of `zoek` alle woorden in een titel vindt, of alleen het begin. */
  get zoektWoorden() { return this.lijst.n <= MAX_IN_GEHEUGEN; }

  private async opWoorden(q: string, max: number): Promise<number[]> {
    const { tekst: alles, begin } = await this.laadAlle();
    const woorden = q.split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort((a, b) => b.length - a.length);
    if (!woorden.length) return [];
    const letter = /[\p{L}\p{N}]/u;
    const heeft = (s: string, w: string) => {
      for (let p = s.indexOf(w); p >= 0; p = s.indexOf(w, p + 1)) if (p === 0 || !letter.test(s[p - 1])) return true;
      return false;
    };
    const uit: number[] = [];
    for (let p = alles.indexOf(woorden[0]); p >= 0 && uit.length < max; ) {
      let lo = 0, hi = begin.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (begin[m] <= p) lo = m; else hi = m - 1; }
      const titel = alles.slice(begin[lo], begin[lo + 1] - 1);
      if (woorden.every((w) => heeft(titel, w))) uit.push(lo);
      p = alles.indexOf(woorden[0], begin[lo + 1]);
    }
    return uit;
  }

  /**
   * Zoekt titels: eerst exact, dan titels die zo beginnen, dan titels met alle woorden erin.
   * Doorverwijzingen (synoniemen) tonen waar ze heen gaan; per artikel één treffer.
   */
  async zoek(vraag: string, max = 30, stop?: () => boolean): Promise<{ ingang: Ingang; doel: Ingang }[]> {
    const q = normaliseer(vraag).trim().replace(/\s+/g, ' ');
    if (!q) return [];
    const nummers = await this.opBegin(q, 4 * max, stop);
    if (nummers.length < max && q.length >= 3 && this.zoektWoorden && !stop?.()) {
      const al = new Set(nummers);
      for (const i of await this.opWoorden(q, 4 * max)) if (!al.has(i)) nummers.push(i);
    }
    const lijst: { ingang: Ingang; rang: number; n: string }[] = [];
    for (const i of nummers) {
      const ingang = await this.ingang(await this.lijst.nummer(i));
      const n = normaliseer(ingang.titel);
      const rang = n === q ? 0 : n.startsWith(q) ? (/[\p{L}\p{N}]/u.test(n[q.length]) ? 2 : 1) : 3;
      lijst.push({ ingang, rang, n });
    }
    lijst.sort((a, b) => a.rang - b.rang || (a.rang === 3 ? a.n.length - b.n.length : 0) || (a.n < b.n ? -1 : a.n > b.n ? 1 : 0)
      || Number(a.ingang.doorverwijzing !== undefined) - Number(b.ingang.doorverwijzing !== undefined));
    const uit: { ingang: Ingang; doel: Ingang }[] = [];
    const gehad = new Set<number>();
    for (const { ingang } of lijst) {
      if (uit.length >= max || stop?.()) break;
      const doel = await this.doel(ingang);
      if (gehad.has(doel.nr)) continue;
      gehad.add(doel.nr);
      uit.push({ ingang, doel });
    }
    return uit;
  }

  /** Een willekeurig artikel. */
  async willekeurig(): Promise<Ingang | null> {
    let laatste: Ingang | null = null;
    for (let n = 0; n < 20 && this.lijst.n; n++) {
      laatste = await this.doel(await this.ingang(await this.lijst.nummer(Math.floor(Math.random() * this.lijst.n))));
      if (laatste.mime.startsWith('text/html')) return laatste;
    }
    return laatste;
  }
}

/** Het pad waar een link in een artikel naar wijst, of null als hij buiten het bestand gaat. */
export function volgLink(vanPad: string, href: string): { pad: string; anker: string } | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) return null;
  const basis = 'http://zim.invalid/' + vanPad.split('/').map(encodeURIComponent).join('/');
  let u: URL;
  try { u = new URL(href, basis); } catch { return null; }
  if (u.origin !== 'http://zim.invalid') return null;
  const ontcijfer = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
  return { pad: ontcijfer(u.pathname.slice(1)) + ontcijfer(u.search), anker: ontcijfer(u.hash.slice(1)) };
}
