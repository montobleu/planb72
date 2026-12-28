// Hulp voor de tests: een D1-namaak op node:sqlite, een namaak-authenticator en een browser met cookies.
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { bijdragen } from '../../worker/bijdragen/index.js';
import { b64url, vanB64url } from '../../worker/bijdragen/webauthn.js';
import { maakVersie } from '../../worker/bijdragen/keten.js';
import { ontleed, leesVeld } from '../../public/bijdragen/tekst.js';

export const ORIGIN = 'https://bijdragen.test';

export function maakD1() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const m of readdirSync('migraties').sort()) db.exec(readFileSync(`migraties/${m}`, 'utf8'));
  const stmt = (sql: string, args: any[] = []) => {
    const doe = () => {
      const s = db.prepare(sql);
      // node:sqlite kent ?1 niet met losse argumenten; elk nummer wordt een gewoon argument.
      const a = /\?\d/.test(sql) ? [args[0]] : args;
      return s.columns().length ? { results: s.all(...a).map((r: any) => ({ ...r })) } : (s.run(...a), { results: [] });
    };
    return { sql, bind: (...a: any[]) => stmt(sql, a), all: async () => doe(), run: async () => doe(), first: async () => doe().results[0] ?? null, doe };
  };
  return {
    db,
    prepare: (sql: string) => stmt(sql),
    async batch(lijst: any[]) {
      db.exec('BEGIN');
      try { const r = lijst.map((s) => s.doe()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
  };
}

/* ---------- Authenticator in software (ES256) ---------- */

const kop = (soort: number, n: number) => (n < 24 ? [(soort << 5) | n] : n < 256 ? [(soort << 5) | 24, n] : [(soort << 5) | 25, n >> 8, n & 255]);
const cInt = (n: number) => (n >= 0 ? kop(0, n) : kop(1, -1 - n));
const cBytes = (b: Uint8Array) => [...kop(2, b.length), ...b];
const cTekst = (s: string) => [...kop(3, s.length), ...new TextEncoder().encode(s)];
const sha = async (b: Uint8Array) => new Uint8Array(await crypto.subtle.digest('SHA-256', b as any));

export class Sleutelhanger {
  sleutels: { id: string; gebruiker: string; prive: CryptoKey; teller: number }[] = [];
  origin: string; rpId: string; vlaggen: number;
  constructor(origin = ORIGIN, rpId = new URL(origin).hostname, vlaggen = 5) { this.origin = origin; this.rpId = rpId; this.vlaggen = vlaggen; }
  async #auth(vlaggen: number, teller: number) {
    return [...(await sha(new TextEncoder().encode(this.rpId))), vlaggen, teller >>> 24, (teller >> 16) & 255, (teller >> 8) & 255, teller & 255];
  }
  #client(type: string, challenge: string) { return new TextEncoder().encode(JSON.stringify({ type, challenge, origin: this.origin, crossOrigin: false })); }
  async maak(o: any) {
    const paar: any = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const jwk: any = await crypto.subtle.exportKey('jwk', paar.publicKey);
    const id = crypto.getRandomValues(new Uint8Array(16));
    const cose = [...kop(5, 5), ...cInt(1), ...cInt(2), ...cInt(3), ...cInt(-7), ...cInt(-1), ...cInt(1), ...cInt(-2), ...cBytes(vanB64url(jwk.x)), ...cInt(-3), ...cBytes(vanB64url(jwk.y))];
    const auth = new Uint8Array([...(await this.#auth(this.vlaggen | 0x40, 0)), ...new Uint8Array(16), 0, 16, ...id, ...cose]);
    const att = new Uint8Array([...kop(5, 3), ...cTekst('fmt'), ...cTekst('none'), ...cTekst('attStmt'), ...kop(5, 0), ...cTekst('authData'), ...cBytes(auth)]);
    this.sleutels.push({ id: b64url(id), gebruiker: o.user.id, prive: paar.privateKey, teller: 0 });
    return { id: b64url(id), rawId: b64url(id), type: 'public-key', response: { clientDataJSON: b64url(this.#client('webauthn.create', o.challenge)), attestationObject: b64url(att), transports: ['internal'] } };
  }
  async toon(o: any, k = this.sleutels[0]) {
    const auth = new Uint8Array(await this.#auth(this.vlaggen, ++k.teller));
    const client = this.#client('webauthn.get', o.challenge);
    const ruw = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k.prive, new Uint8Array([...auth, ...(await sha(client))])));
    const int = (b: Uint8Array) => { let d = [...b]; while (d.length > 1 && !d[0]) d.shift(); if (d[0] & 128) d.unshift(0); return [2, d.length, ...d]; };
    const deel = [...int(ruw.slice(0, 32)), ...int(ruw.slice(32))];
    return { id: k.id, rawId: k.id, type: 'public-key', response: { clientDataJSON: b64url(client), authenticatorData: b64url(auth), signature: b64url(new Uint8Array([0x30, deel.length, ...deel])), userHandle: k.gebruiker } };
  }
}

/* ---------- Browser ---------- */

export class Bezoeker {
  koekjes = new Map<string, string>();
  hanger = new Sleutelhanger();
  naam = ''; id = '';
  env: any; ip: string;
  constructor(env: any, ip = '192.0.2.1') { this.env = env; this.ip = ip; }
  async vraag(pad: string, body?: any, koppen: Record<string, string> = {}) {
    const wacht: Promise<any>[] = [];
    const r = await bijdragen(new Request(`${ORIGIN}/bijdragen/api/${pad}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        cookie: [...this.koekjes].map(([k, v]) => `${k}=${v}`).join('; '), 'cf-connecting-ip': this.ip,
        ...(body === undefined ? {} : { origin: ORIGIN, 'x-pb72-bijdragen': '1', 'content-type': 'application/json' }), ...koppen,
      },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }), this.env, { waitUntil: (p: any) => wacht.push(p) } as any);
    for (const c of r.headers.getSetCookie()) {
      const [, k, v] = /^([^=]+)=([^;]*)/.exec(c)!;
      if (v && !/Max-Age=0/.test(c)) this.koekjes.set(k, v); else this.koekjes.delete(k);
    }
    const tekst = await r.text();
    await Promise.all(wacht);
    let data: any;
    try { data = JSON.parse(tekst); } catch { data = tekst; }
    return { status: r.status, data, koppen: r.headers };
  }
  async registreer(naam: string, extra: any = {}) {
    const b = await this.vraag('account/begin', { naam, taal: 'nl', ...extra });
    if (b.status !== 200) return b;
    const r = await this.vraag('account/klaar', { antwoord: await this.hanger.maak(b.data.publicKey), ...extra });
    if (r.status === 200) { this.naam = naam; this.id = b.data.publicKey.user.id; }
    return r;
  }
  async meldAan(extra: any = {}) {
    const b = await this.vraag('aanmelden/begin', extra);
    return this.vraag('aanmelden/klaar', { antwoord: await this.hanger.toon(b.data.publicKey), ...extra });
  }
}

export const VOORBEELD = `---
titel: "Water"
module: water
volgorde: 1
kort: "Kort gezegd"
status: concept
datum: "2026-12-01"
bronnen:
  - naam: "CDC"
    url: "https://www.cdc.gov/x"
---

Inleiding met 3 liter.

## Doen

- Kook het water 1 minuut.
- Bel 112.

Bron: [CDC](https://www.cdc.gov/x)

## Daarna

Bewaar het koel.

Bron: [CDC](https://www.cdc.gov/x)
`;

/** Een stukje kaart, geschreven zoals de pijplijn het doet. Een test mag `KAART` tijdelijk wijzigen. */
export const KAART: Record<string, any[]> = {
  'be/apotheken': [
    { id: 'node/1', naam: 'Apotheek Een', soort: 'apotheek', openingsuren: 'Mo-Fr 09:00-18:00', adres: 'Dorpsstraat 1, Beringen', betrouwbaarheid: 'osm', punt: [5.29693, 51.06119] },
    { id: 'node/11', naam: 'Apotheek "Elf" },{', soort: 'apotheek', adres: 'Dorpsstraat 11, Beringen', betrouwbaarheid: 'officieel', punt: [5.3, 51.1] },
  ],
};
function bestand(pad: string) {
  if (pad === '/bijdragen/domeinen.json') return new Response(JSON.stringify(['cdc.gov']));
  if (pad === '/bijdragen/landen.json') return new Response(JSON.stringify({ be: { bbox: [2.54, 49.49, 6.41, 51.51], centrum: [4.5, 50.6] } }));
  const lijst = KAART[/^\/data\/(.+)\.geojson$/.exec(pad)?.[1] ?? ''];
  if (!lijst) return new Response('', { status: 404 });
  return new Response(JSON.stringify({ type: 'FeatureCollection', features: lijst.map(({ punt, ...p }) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: punt }, properties: p })) }));
}

export async function maakOmgeving(teksten: Record<string, string> = { 'gidsen/water': VOORBEELD, 'gidsen/fr/water': VOORBEELD.replace('"Water"', '"Eau"').replace('status: concept', 'status: concept\nvertaling: machine\norigineel_datum: "2026-11-01"'), 'gidsen/tuin': VOORBEELD.replace('module: water', 'module: voedsel') }) {
  const D1 = maakD1();
  for (const [id, inhoud] of Object.entries(teksten)) {
    const v: any = await maakVersie({ tekst: id, nr: 1, inhoud, herkomst: 'git', git: 'a'.repeat(40), tijd: '2026-12-01T00:00:00.000Z' });
    const k = Object.keys(v);
    D1.db.prepare(`INSERT INTO versies (${k.join(',')}) VALUES (${k.map(() => '?').join(',')})`).run(...(Object.values(v) as any[]));
    const taal = /\/(fr|de|en)\//.exec(id)?.[1] ?? 'nl';
    D1.db.prepare('INSERT INTO teksten (id, origineel, soort, taal, titel, versie) VALUES (?, ?, ?, ?, ?, (SELECT id FROM versies WHERE hash = ?))').run(id, id.replace(/\/(fr|de|en)\//, '/'), id.split('/')[0], taal, ontleed(inhoud).titel, v.hash);
  }
  const env: any = { BIJDRAGEN: D1, ASSETS: { fetch: async (r: Request) => bestand(new URL(r.url).pathname) } };
  let n = 0;
  /** Nieuw account met een bepaalde rang, rechtstreeks in de databank gezet. */
  const mens = async (naam: string, rang = 'bijdrager', vak: string[] = []) => {
    const b = new Bezoeker(env, `198.51.100.${++n}`);
    const r = await b.registreer(naam);
    if (r.status !== 200) throw new Error(JSON.stringify(r.data));
    D1.db.prepare('UPDATE gebruikers SET rang = ? WHERE id = ?').run(rang, b.id);
    for (const g of vak) D1.db.prepare('INSERT INTO vakgebieden VALUES (?, ?, ?, ?)').run(b.id, g, b.id, 'nu');
    return b;
  };
  return { env, D1, db: D1.db, mens };
}

/** Een voorstel als body, met een wijziging op de velden van de huidige tekst. */
export async function maakVoorstel(b: Bezoeker, id: string, wijzig: (v: any) => void, extra: any = {}) {
  const t = (await b.vraag(`tekst?id=${id}`)).data;
  const velden = structuredClone(t.velden);
  wijzig(velden);
  return { tekst: id, basis: t.versie.id, velden, soort: 'inhoud', bron: 'https://www.cdc.gov/x', motivatie: 'Volgens de bron.', ...extra };
}
export { leesVeld };
