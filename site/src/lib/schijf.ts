// Bestanden die naast de site op schijf staan: PlanB72 draait dan vanaf een computer, USB-stick of
// Raspberry Pi met het startprogramma. Dat zegt in /data/aanwezig.json welke kaarten, routes, lagen en
// naslagwerken er zijn. Voor de app zijn die "op dit toestel": ze werken zonder internet, ook al
// zegt de browser dat er geen verbinding is.

let lijst: Promise<Map<string, number> | null> | undefined;

/** Pad onder /data/ met de grootte, of null als de site niet via het startprogramma draait. */
export function opSchijf(): Promise<Map<string, number> | null> {
  return (lijst ??= (async () => {
    // Het startprogramma gebruikt altijd http; de website altijd https.
    if (typeof location === 'undefined' || location.protocol !== 'http:') return null;
    try {
      const r = await fetch('/data/aanwezig.json', { cache: 'no-store' });
      if (!r.ok) return null;
      const d = await r.json();
      return d?.formaat === 'planb72-aanwezig' ? new Map(Object.entries(d.bestanden as Record<string, number>)) : null;
    } catch {
      return null;
    }
  })());
}

/** Een stuk van een bestand op schijf; als gewoon object ook naar een worker te sturen. */
export type SchijfDeel = { url: string; begin: number; eind: number };

/** Gedraagt zich als een Blob voor wie alleen size, slice, arrayBuffer en stream gebruikt. */
export class SchijfBlob {
  readonly url: string;
  readonly begin: number;
  readonly eind: number;
  constructor(d: SchijfDeel) { this.url = d.url; this.begin = d.begin; this.eind = d.eind; }
  get size() { return this.eind - this.begin; }
  slice(van = 0, tot = this.size) {
    const b = Math.min(this.eind, this.begin + Math.max(0, van));
    return new SchijfBlob({ url: this.url, begin: b, eind: Math.max(b, Math.min(this.eind, this.begin + tot)) });
  }
  private async haal() {
    const r = await fetch(this.url, { headers: { Range: `bytes=${this.begin}-${this.eind - 1}` }, cache: 'no-store' });
    if (r.status !== 206 && !(r.status === 200 && this.begin === 0 && Number(r.headers.get('Content-Length')) === this.size)) {
      throw new DOMException(`${this.url}: ${r.status}`, 'NotReadableError');
    }
    return r;
  }
  async arrayBuffer(): Promise<ArrayBuffer> { return this.size ? (await this.haal()).arrayBuffer() : new ArrayBuffer(0); }
  stream(): ReadableStream<Uint8Array<ArrayBuffer>> {
    const { readable, writable } = new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>();
    this.haal().then((r) => r.body!.pipeTo(writable)).catch((e) => writable.abort(e).catch(() => {}));
    return readable;
  }
}

export const schijfDeel = (pad: string, bytes: number): SchijfDeel => ({ url: new URL(`/data/${pad}`, location.origin).href, begin: 0, eind: bytes });
/** In een worker: een meegestuurd deel weer bruikbaar maken; een echte Blob blijft zichzelf. */
export const alsBlob = (b: Blob | SchijfDeel): Blob => (b instanceof Blob ? b : (new SchijfBlob(b) as unknown as Blob));
