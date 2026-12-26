// QR-codes maken, zonder bibliotheek en zonder netwerk (ISO/IEC 18004, model 2, versie 1 tot 40).
//
//   qrSvg('tekst')                       -> <svg> als tekst, zwart op wit met de verplichte witte rand
//   qrMatrix('tekst')                    -> boolean[][] (true = zwart), zonder rand
//   qrPast('tekst')                      -> false als de tekst te lang is voor één code
//
// De inhoud komt nooit in de SVG terecht, alleen de vakjes; `titel` wordt ontsnapt. Het resultaat mag dus
// in innerHTML. Tekst die alleen uit cijfers, hoofdletters en $%*+-./: bestaat, geeft een kleinere code.
// Lezen: lib/qr-lezen.ts. Tests tegen een onafhankelijke lezer: tests/qr.test.ts.

/** Foutcorrectie: L herstelt ongeveer 7 %, M 15 %, Q 25 % en H 30 % van een beschadigde code. */
export type QrNiveau = 'L' | 'M' | 'Q' | 'H';

export interface QrOpties {
  /** Foutcorrectie, standaard M. Voor lange tekst op een scherm volstaat L. */
  niveau?: QrNiveau;
  /** Witte rand in vakjes, standaard 4 (het minimum volgens de norm). */
  rand?: number;
  /** Toegankelijke naam (aria-label). Zonder titel is de code verborgen voor schermlezers. */
  titel?: string;
  /** Klasse op het <svg>-element. */
  klasse?: string;
}

const NIVEAUS: Record<QrNiveau, { rij: number; bits: number }> = {
  L: { rij: 0, bits: 1 }, M: { rij: 1, bits: 0 }, Q: { rij: 2, bits: 3 }, H: { rij: 3, bits: 2 },
};

// Foutcorrectiewoorden per blok en aantal blokken, per niveau (L, M, Q, H) en versie (index 1 tot 40).
const EC_PER_BLOK = [
  [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];
const BLOKKEN = [
  [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

const ALFANUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** Aantal vakjes voor data en foutcorrectie samen, zonder de vaste patronen. */
function ruweModules(v: number): number {
  let n = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const u = Math.floor(v / 7) + 2;
    n -= (25 * u - 10) * u - 55;
    if (v >= 7) n -= 36;
  }
  return n;
}
const dataWoorden = (v: number, rij: number) => Math.floor(ruweModules(v) / 8) - EC_PER_BLOK[rij][v] * BLOKKEN[rij][v];

// ---------- Inhoud ----------

type Bits = number[];
const duw = (b: Bits, waarde: number, lengte: number) => { for (let i = lengte - 1; i >= 0; i--) b.push((waarde >>> i) & 1); };

/** Kiest de zuinigste schrijfwijze en geeft per versiegroep het aantal bits van de lengteteller. */
function segment(tekst: string): { modus: number; aantal: number; teller: [number, number, number]; data: Bits } {
  const data: Bits = [];
  if (/^\d+$/.test(tekst)) {
    for (let i = 0; i < tekst.length; i += 3) {
      const d = tekst.slice(i, i + 3);
      duw(data, Number(d), d.length * 3 + 1);
    }
    return { modus: 1, aantal: tekst.length, teller: [10, 12, 14], data };
  }
  if (/^[0-9A-Z $%*+\-./:]+$/.test(tekst)) {
    for (let i = 0; i < tekst.length; i += 2) {
      const a = ALFANUM.indexOf(tekst[i]);
      if (i + 1 < tekst.length) duw(data, a * 45 + ALFANUM.indexOf(tekst[i + 1]), 11);
      else duw(data, a, 6);
    }
    return { modus: 2, aantal: tekst.length, teller: [9, 11, 13], data };
  }
  const bytes = new TextEncoder().encode(tekst);
  for (const b of bytes) duw(data, b, 8);
  return { modus: 4, aantal: bytes.length, teller: [8, 16, 16], data };
}

function kiesVersie(seg: ReturnType<typeof segment>, rij: number): number {
  for (let v = 1; v <= 40; v++) {
    const teller = seg.teller[v < 10 ? 0 : v < 27 ? 1 : 2];
    if (seg.aantal < 2 ** teller && 4 + teller + seg.data.length <= dataWoorden(v, rij) * 8) return v;
  }
  return 0;
}

// ---------- Foutcorrectie (Reed-Solomon over GF(256), veelterm 0x11D) ----------

function maal(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function rsDeler(graad: number): number[] {
  const uit = new Array<number>(graad).fill(0);
  uit[graad - 1] = 1;
  let wortel = 1;
  for (let i = 0; i < graad; i++) {
    for (let j = 0; j < graad; j++) {
      uit[j] = maal(uit[j], wortel);
      if (j + 1 < graad) uit[j] ^= uit[j + 1];
    }
    wortel = maal(wortel, 2);
  }
  return uit;
}

function rsRest(data: number[], deler: number[]): number[] {
  const uit = deler.map(() => 0);
  for (const b of data) {
    const factor = b ^ uit.shift()!;
    uit.push(0);
    deler.forEach((c, i) => (uit[i] ^= maal(c, factor)));
  }
  return uit;
}

function codewoorden(seg: ReturnType<typeof segment>, v: number, rij: number): number[] {
  const ruimte = dataWoorden(v, rij) * 8;
  const bits: Bits = [];
  duw(bits, seg.modus, 4);
  duw(bits, seg.aantal, seg.teller[v < 10 ? 0 : v < 27 ? 1 : 2]);
  for (const b of seg.data) bits.push(b);
  duw(bits, 0, Math.min(4, ruimte - bits.length));
  duw(bits, 0, (8 - (bits.length % 8)) % 8);
  for (let vul = 0xec; bits.length < ruimte; vul ^= 0xec ^ 0x11) duw(bits, vul, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  // In blokken verdelen, elk met eigen foutcorrectie, en dan door elkaar weven.
  const aantal = BLOKKEN[rij][v], ec = EC_PER_BLOK[rij][v];
  const ruw = Math.floor(ruweModules(v) / 8);
  const korte = aantal - (ruw % aantal), kort = Math.floor(ruw / aantal) - ec;
  const deler = rsDeler(ec);
  const blokken: { data: number[]; ec: number[] }[] = [];
  for (let i = 0, k = 0; i < aantal; i++) {
    const stuk = data.slice(k, k + kort + (i < korte ? 0 : 1));
    k += stuk.length;
    blokken.push({ data: stuk, ec: rsRest(stuk, deler) });
  }
  const uit: number[] = [];
  for (let i = 0; i <= kort; i++) for (const b of blokken) if (i < b.data.length) uit.push(b.data[i]);
  for (let i = 0; i < ec; i++) for (const b of blokken) uit.push(b.ec[i]);
  return uit;
}

// ---------- Tekenen ----------

const MASKERS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function uitlijning(v: number, maat: number): number[] {
  if (v === 1) return [];
  const n = Math.floor(v / 7) + 2;
  const stap = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2;
  const uit = [6];
  for (let i = 0, p = maat - 7; i < n - 1; i++, p -= stap) uit.splice(1, 0, p);
  return uit;
}

/** Strafpunten volgens de norm: hoe lager, hoe beter leesbaar. */
function straf(m: boolean[][]): number {
  const maat = m.length;
  let som = 0, zwart = 0;
  const regels = [m, m.map((_, x) => m.map((rij) => rij[x]))];
  for (const richting of regels) {
    for (const rij of richting) {
      let lengte = 0;
      let tekst = '';
      for (let i = 0; i < maat; i++) {
        lengte = i > 0 && rij[i] === rij[i - 1] ? lengte + 1 : 1;
        if (lengte === 5) som += 3;
        else if (lengte > 5) som += 1;
        tekst += rij[i] ? '1' : '0';
      }
      // Lijkt op een hoekpatroon; buiten de code is het wit.
      tekst = `0000${tekst}0000`;
      for (const zoek of ['10111010000', '00001011101']) {
        for (let i = tekst.indexOf(zoek); i >= 0; i = tekst.indexOf(zoek, i + 1)) som += 40;
      }
    }
  }
  for (let y = 0; y < maat; y++) {
    for (let x = 0; x < maat; x++) {
      const k = m[y][x];
      if (k) zwart++;
      if (x + 1 < maat && y + 1 < maat && k === m[y][x + 1] && k === m[y + 1][x] && k === m[y + 1][x + 1]) som += 3;
    }
  }
  return som + Math.floor(Math.abs(zwart * 20 - maat * maat * 10) / (maat * maat)) * 10;
}

/** De vakjes van de QR-code (true = zwart), zonder witte rand. Gooit een fout als de tekst niet past. */
export function qrMatrix(tekst: string, niveau: QrNiveau = 'M', vastMasker?: number): boolean[][] {
  const { rij, bits: niveauBits } = NIVEAUS[niveau];
  const seg = segment(tekst);
  const v = kiesVersie(seg, rij);
  if (!v) throw new RangeError('Te veel tekst voor één QR-code');
  const maat = v * 4 + 17;
  const m = Array.from({ length: maat }, () => new Array<boolean>(maat).fill(false));
  const vast = Array.from({ length: maat }, () => new Array<boolean>(maat).fill(false));
  const zet = (x: number, y: number, aan: boolean) => { m[y][x] = aan; vast[y][x] = true; };

  for (let i = 0; i < maat; i++) { zet(6, i, i % 2 === 0); zet(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [maat - 4, 3], [3, maat - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
      if (x >= 0 && x < maat && y >= 0 && y < maat) zet(x, y, d !== 2 && d !== 4);
    }
  }
  const plekken = uitlijning(v, maat), laatste = plekken.length - 1;
  plekken.forEach((cx, i) => plekken.forEach((cy, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === laatste) || (i === laatste && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) zet(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));

  const formaat = (masker: number) => {
    const d = (niveauBits << 3) | masker;
    let rest = d;
    for (let i = 0; i < 10; i++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
    const b = ((d << 10) | rest) ^ 0x5412;
    const bit = (i: number) => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) zet(8, i, bit(i));
    zet(8, 7, bit(6)); zet(8, 8, bit(7)); zet(7, 8, bit(8));
    for (let i = 9; i < 15; i++) zet(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) zet(maat - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) zet(8, maat - 15 + i, bit(i));
    zet(8, maat - 8, true);
  };
  formaat(0);
  if (v >= 7) {
    let rest = v;
    for (let i = 0; i < 12; i++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25);
    const b = (v << 12) | rest;
    for (let i = 0; i < 18; i++) {
      const aan = ((b >>> i) & 1) === 1, a = maat - 11 + (i % 3), c = Math.floor(i / 3);
      zet(a, c, aan); zet(c, a, aan);
    }
  }

  // Codewoorden in zigzag, twee kolommen tegelijk, van rechtsonder.
  const woorden = codewoorden(seg, v, rij);
  let i = 0;
  for (let rechts = maat - 1; rechts >= 1; rechts -= 2) {
    if (rechts === 6) rechts = 5;
    for (let stap = 0; stap < maat; stap++) {
      const y = ((rechts + 1) & 2) === 0 ? maat - 1 - stap : stap;
      for (const x of [rechts, rechts - 1]) {
        if (vast[y][x] || i >= woorden.length * 8) continue;
        m[y][x] = ((woorden[i >>> 3] >>> (7 - (i & 7))) & 1) === 1;
        i++;
      }
    }
  }

  const masker = (n: number) => {
    for (let y = 0; y < maat; y++) for (let x = 0; x < maat; x++) if (!vast[y][x] && MASKERS[n](x, y)) m[y][x] = !m[y][x];
  };
  let beste = vastMasker ?? 0;
  if (vastMasker === undefined) {
    let laagste = Infinity;
    for (let n = 0; n < 8; n++) {
      masker(n); formaat(n);
      const s = straf(m);
      if (s < laagste) { laagste = s; beste = n; }
      masker(n); // tweemaal toepassen maakt het ongedaan
    }
  }
  masker(beste);
  formaat(beste);
  return m;
}

/** Past de tekst in één QR-code? */
export function qrPast(tekst: string, niveau: QrNiveau = 'M'): boolean {
  return kiesVersie(segment(tekst), NIVEAUS[niveau].rij) > 0;
}

const ontsnap = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Een QR-code als SVG-tekst: altijd zwart op wit met witte rand, zodat ze ook in donker schema en op papier leesbaar is. */
export function qrSvg(tekst: string, opties: QrOpties = {}): string {
  const m = qrMatrix(tekst, opties.niveau);
  const rand = opties.rand ?? 4;
  const maat = m.length + 2 * rand;
  let pad = '';
  m.forEach((rij, y) => {
    for (let x = 0; x < rij.length; x++) {
      if (!rij[x]) continue;
      let breed = 1;
      while (rij[x + breed]) breed++;
      pad += `M${x + rand} ${y + rand}h${breed}v1h-${breed}z`;
      x += breed;
    }
  });
  const naam = opties.titel ? `role="img" aria-label="${ontsnap(opties.titel)}"` : 'aria-hidden="true"';
  const klasse = opties.klasse ? ` class="${ontsnap(opties.klasse)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${maat} ${maat}" shape-rendering="crispEdges"${klasse} ${naam}>`
    + `<path fill="#fff" d="M0 0h${maat}v${maat}H0z"/><path fill="#000" d="${pad}"/></svg>`;
}
