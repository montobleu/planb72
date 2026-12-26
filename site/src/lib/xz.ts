// Kleine xz-uitpakker (xz-container met LZMA2, zoals ZIM-bestanden van voor 2021 die gebruiken).
// Volgt de beschrijving van het xz-formaat (tukaani.org/xz) en de LZMA-specificatie (publiek domein).
// Controlesommen in de container worden overgeslagen: de hele download is al met sha256 nagekeken.

const KANS = 1024;
const TOP = 0x1000000;
/** Bovengrens tegen een beschadigd bestand dat het geheugen vult. */
const MAX_UIT = 256 * 1024 * 1024;

class Uitvoer {
  buf = new Uint8Array(1 << 20);
  n = 0;
  ruimte(extra: number) {
    if (this.n + extra <= this.buf.length) return;
    if (this.n + extra > MAX_UIT) throw new Error('xz: te groot');
    let g = this.buf.length;
    while (g < this.n + extra) g *= 2;
    const nieuw = new Uint8Array(g);
    nieuw.set(this.buf.subarray(0, this.n));
    this.buf = nieuw;
  }
}

const kansen = (n: number) => new Uint16Array(n).fill(KANS);

class Lengte {
  keuze = kansen(2);
  laag = kansen(16 << 3);
  midden = kansen(16 << 3);
  hoog = kansen(256);
}

class Lzma {
  private in!: Uint8Array;
  private p = 0;
  private bereik = 0;
  private code = 0;
  private lc = 0; private lpMasker = 0; private pbMasker = 0;
  private staat = 0;
  private rep = [0, 0, 0, 0];
  private letters = kansen(0x300);
  private isMatch!: Uint16Array; private isRep!: Uint16Array; private isRep0!: Uint16Array;
  private isRep1!: Uint16Array; private isRep2!: Uint16Array; private isRep0Lang!: Uint16Array;
  private slot!: Uint16Array; private speciaal!: Uint16Array; private uitlijn!: Uint16Array;
  private lengte!: Lengte; private repLengte!: Lengte;
  private uit: Uitvoer;

  constructor(uit: Uitvoer) { this.uit = uit; }

  eigenschappen(b: number) {
    if (b >= 225) throw new Error('xz: ongeldige eigenschappen');
    this.lc = b % 9;
    const rest = Math.floor(b / 9);
    const lp = rest % 5;
    this.lpMasker = (1 << lp) - 1;
    this.pbMasker = (1 << Math.floor(rest / 5)) - 1;
    this.letters = kansen(0x300 << (this.lc + lp));
  }

  herstel() {
    this.staat = 0;
    this.rep = [0, 0, 0, 0];
    this.letters.fill(KANS);
    this.isMatch = kansen(192); this.isRep = kansen(12); this.isRep0 = kansen(12);
    this.isRep1 = kansen(12); this.isRep2 = kansen(12); this.isRep0Lang = kansen(192);
    this.slot = kansen(256); this.speciaal = kansen(128); this.uitlijn = kansen(16);
    this.lengte = new Lengte(); this.repLengte = new Lengte();
  }

  private bit(t: Uint16Array, i: number): number {
    const k = t[i];
    const grens = (this.bereik >>> 11) * k;
    let b: number;
    if ((this.code >>> 0) < grens) { this.bereik = grens; t[i] = k + ((2048 - k) >> 5); b = 0; }
    else { this.bereik = (this.bereik - grens) >>> 0; this.code = (this.code - grens) >>> 0; t[i] = k - (k >> 5); b = 1; }
    if (this.bereik < TOP) { this.bereik = (this.bereik << 8) >>> 0; this.code = ((this.code << 8) | this.in[this.p++]) >>> 0; }
    return b;
  }

  private boom(t: Uint16Array, begin: number, bits: number): number {
    let m = 1;
    for (let i = 0; i < bits; i++) m = (m << 1) | this.bit(t, begin + m);
    return m - (1 << bits);
  }

  private omgekeerd(t: Uint16Array, begin: number, bits: number): number {
    let m = 1, s = 0;
    for (let i = 0; i < bits; i++) { const b = this.bit(t, begin + m); m = (m << 1) | b; s |= b << i; }
    return s;
  }

  private direct(bits: number): number {
    let r = 0;
    for (; bits > 0; bits--) {
      this.bereik >>>= 1;
      let b = 0;
      if (this.code >= this.bereik) { this.code = (this.code - this.bereik) >>> 0; b = 1; }
      r = (r * 2) + b;
      if (this.bereik < TOP) { this.bereik = (this.bereik << 8) >>> 0; this.code = ((this.code << 8) | this.in[this.p++]) >>> 0; }
    }
    return r;
  }

  private leesLengte(l: Lengte, pos: number): number {
    if (!this.bit(l.keuze, 0)) return 2 + this.boom(l.laag, pos << 3, 3);
    if (!this.bit(l.keuze, 1)) return 10 + this.boom(l.midden, pos << 3, 3);
    return 18 + this.boom(l.hoog, 0, 8);
  }

  /** Eén LZMA-stuk van een LZMA2-stroom: precies `aantal` bytes uitvoer. */
  stuk(bron: Uint8Array, begin: number, aantal: number, woordenboek: number) {
    this.in = bron;
    this.p = begin + 1;
    this.bereik = 0xffffffff;
    this.code = 0;
    for (let i = 0; i < 4; i++) this.code = ((this.code << 8) | bron[this.p++]) >>> 0;
    const u = this.uit;
    u.ruimte(aantal);
    const buf = u.buf;
    const eind = u.n + aantal;
    while (u.n < eind) {
      const pos = (u.n - woordenboek) & this.pbMasker;
      if (!this.bit(this.isMatch, (this.staat << 4) + pos)) {
        const vorige = u.n > woordenboek ? buf[u.n - 1] : 0;
        const hoek = 0x300 * ((((u.n - woordenboek) & this.lpMasker) << this.lc) + (vorige >> (8 - this.lc)));
        let m = 1;
        if (this.staat >= 7) {
          let mb = buf[u.n - this.rep[0] - 1];
          while (m < 0x100) {
            const b = (mb >> 7) & 1;
            mb <<= 1;
            const d = this.bit(this.letters, hoek + ((1 + b) << 8) + m);
            m = (m << 1) | d;
            if (b !== d) break;
          }
        }
        while (m < 0x100) m = (m << 1) | this.bit(this.letters, hoek + m);
        buf[u.n++] = m;
        this.staat = this.staat < 4 ? 0 : this.staat < 10 ? this.staat - 3 : this.staat - 6;
        continue;
      }
      let lengte: number;
      if (this.bit(this.isRep, this.staat)) {
        if (!this.bit(this.isRep0, this.staat)) {
          if (!this.bit(this.isRep0Lang, (this.staat << 4) + pos)) {
            this.staat = this.staat < 7 ? 9 : 11;
            this.controleer(u.n - woordenboek);
            buf[u.n] = buf[u.n - this.rep[0] - 1];
            u.n++;
            continue;
          }
        } else {
          let d: number;
          if (!this.bit(this.isRep1, this.staat)) d = this.rep[1];
          else {
            if (!this.bit(this.isRep2, this.staat)) d = this.rep[2];
            else { d = this.rep[3]; this.rep[3] = this.rep[2]; }
            this.rep[2] = this.rep[1];
          }
          this.rep[1] = this.rep[0];
          this.rep[0] = d;
        }
        lengte = this.leesLengte(this.repLengte, pos);
        this.staat = this.staat < 7 ? 8 : 11;
      } else {
        this.rep[3] = this.rep[2]; this.rep[2] = this.rep[1]; this.rep[1] = this.rep[0];
        lengte = this.leesLengte(this.lengte, pos);
        this.staat = this.staat < 7 ? 7 : 10;
        const slot = this.boom(this.slot, Math.min(lengte - 2, 3) << 6, 6);
        let d = slot;
        if (slot >= 4) {
          const bits = (slot >> 1) - 1;
          d = (2 | (slot & 1)) * 2 ** bits;
          if (slot < 14) d += this.omgekeerd(this.speciaal, d - slot, bits);
          else { d += this.direct(bits - 4) * 16; d += this.omgekeerd(this.uitlijn, 0, 4); }
        }
        this.rep[0] = d;
      }
      this.controleer(u.n - woordenboek);
      if (u.n + lengte > eind) throw new Error('xz: beschadigd');
      const terug = this.rep[0] + 1;
      for (let i = 0; i < lengte; i++, u.n++) buf[u.n] = buf[u.n - terug];
    }
  }

  private controleer(beschikbaar: number) {
    if (this.rep[0] >= beschikbaar) throw new Error('xz: beschadigd');
  }
}

/** Pakt de eerste xz-stroom in `b` uit. */
export function xzUitpakken(b: Uint8Array): Uint8Array {
  if (b[0] !== 0xfd || b[1] !== 0x37 || b[2] !== 0x7a || b[3] !== 0x58 || b[4] !== 0x5a) throw new Error('xz: onbekend formaat');
  const controle = [0, 4, 4, 4, 8, 8, 8, 16, 16, 16, 32, 32, 32, 64, 64, 64][b[7] & 15];
  let p = 12;
  const uit = new Uitvoer();
  const varint = () => {
    let r = 0, s = 1;
    for (;;) { const c = b[p++]; if (c === undefined) throw new Error('xz: beschadigd'); r += (c & 127) * s; if (!(c & 128)) return r; s *= 128; }
  };
  while (b[p] !== 0 && p < b.length) {
    const blok = p;
    const kop = (b[p++] + 1) * 4;
    const vlag = b[p++];
    if (vlag & 0x40) varint();
    if (vlag & 0x80) varint();
    if ((vlag & 3) !== 0 || varint() !== 0x21) throw new Error('xz: filter niet ondersteund');
    p = blok + kop;
    const begin = p;
    const lz = new Lzma(uit);
    let woordenboek = uit.n;
    for (;;) {
      const c = b[p++];
      if (c === undefined) throw new Error('xz: beschadigd');
      if (c === 0) break;
      if (c === 1 || c === 2) {
        if (c === 1) woordenboek = uit.n;
        const n = ((b[p] << 8) | b[p + 1]) + 1;
        p += 2;
        uit.ruimte(n);
        uit.buf.set(b.subarray(p, p + n), uit.n);
        uit.n += n;
        p += n;
        continue;
      }
      if (c < 0x80) throw new Error('xz: beschadigd');
      const n = (((c & 0x1f) << 16) | (b[p] << 8) | b[p + 1]) + 1;
      const ingepakt = ((b[p + 2] << 8) | b[p + 3]) + 1;
      p += 4;
      const wat = (c >> 5) & 3;
      if (wat === 3) woordenboek = uit.n;
      if (wat >= 2) lz.eigenschappen(b[p++]);
      if (wat >= 1) lz.herstel();
      lz.stuk(b, p, n, woordenboek);
      p += ingepakt;
    }
    while ((p - begin) & 3) p++;
    p += controle;
  }
  return uit.buf.subarray(0, uit.n);
}
