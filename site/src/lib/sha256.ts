// SHA-256 in stukken, met een toestand die je kunt bewaren. crypto.subtle kan dat niet: daar moet het hele
// bestand tegelijk in het geheugen, en een naslagwerk is soms meer dan 4 GB.

const K = new Uint32Array(64);
const H0 = new Uint32Array(8);
{
  // De constanten: eerste 32 bits van de breuk van de derde- en vierkantswortel van de eerste priemgetallen.
  const breuk = (x: number) => Math.floor((x - Math.floor(x)) * 2 ** 32) >>> 0;
  let n = 0;
  for (let p = 2; n < 64; p++) {
    let priem = true;
    for (let d = 2; d * d <= p; d++) if (p % d === 0) { priem = false; break; }
    if (!priem) continue;
    if (n < 8) H0[n] = breuk(Math.sqrt(p));
    K[n++] = breuk(Math.cbrt(p));
  }
}

export type Toestand = { h: number[]; n: number };

export class Sha256 {
  private h = H0.slice();
  private w = new Uint32Array(64);
  private rest = new Uint8Array(64);
  private inRest = 0;
  /** Aantal verwerkte bytes. */
  n = 0;

  /** Alleen op een veelvoud van 64 bytes te bewaren. */
  toestand(): Toestand {
    if (this.inRest) throw new Error('sha256: toestand alleen op een blokgrens');
    return { h: [...this.h], n: this.n };
  }

  static van(t: Toestand) {
    const s = new Sha256();
    s.h = Uint32Array.from(t.h);
    s.n = t.n;
    return s;
  }

  voegToe(b: Uint8Array) {
    this.n += b.length;
    let i = 0;
    if (this.inRest) {
      const n = Math.min(64 - this.inRest, b.length);
      this.rest.set(b.subarray(0, n), this.inRest);
      this.inRest += n;
      i = n;
      if (this.inRest < 64) return this;
      this.blokken(this.rest, 0, 64);
      this.inRest = 0;
    }
    const eind = b.length - ((b.length - i) % 64);
    this.blokken(b, i, eind);
    this.rest.set(b.subarray(eind));
    this.inRest = b.length - eind;
    return this;
  }

  hex(): string {
    const bits = this.n * 8;
    const staart = new Uint8Array((this.inRest < 56 ? 64 : 128) - this.inRest);
    staart[0] = 0x80;
    const v = new DataView(staart.buffer);
    v.setUint32(staart.length - 8, Math.floor(bits / 2 ** 32));
    v.setUint32(staart.length - 4, bits >>> 0);
    const h = this.h.slice(), rest = this.rest.slice(), inRest = this.inRest, n = this.n;
    this.voegToe(staart);
    const uit = [...this.h].map((x) => x.toString(16).padStart(8, '0')).join('');
    this.h = h; this.rest = rest; this.inRest = inRest; this.n = n;
    return uit;
  }

  private blokken(b: Uint8Array, van: number, tot: number) {
    const w = this.w, H = this.h;
    for (let p = van; p < tot; p += 64) {
      for (let i = 0, j = p; i < 16; i++, j += 4) w[i] = (b[j] << 24) | (b[j + 1] << 16) | (b[j + 2] << 8) | b[j + 3];
      for (let i = 16; i < 64; i++) {
        const x = w[i - 15], y = w[i - 2];
        w[i] = (w[i - 16] + ((x >>> 7 | x << 25) ^ (x >>> 18 | x << 14) ^ (x >>> 3)) + w[i - 7] + ((y >>> 17 | y << 15) ^ (y >>> 19 | y << 13) ^ (y >>> 10))) | 0;
      }
      let a = H[0] | 0, c1 = H[1] | 0, c = H[2] | 0, d = H[3] | 0, e = H[4] | 0, f = H[5] | 0, g = H[6] | 0, h = H[7] | 0;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        const t2 = (((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + ((a & c1) ^ (a & c) ^ (c1 & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = c1; c1 = a; a = (t1 + t2) | 0;
      }
      H[0] += a; H[1] += c1; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
  }
}
