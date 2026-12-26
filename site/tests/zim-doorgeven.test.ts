// @ts-nocheck: draait met node --test; de site zelf heeft geen typen van node nodig.
// De Worker geeft alleen bestanden uit de catalogus door, langs toegelaten spiegels en met kloppende bereiken.
import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-ignore gewone JavaScript van de Worker
import { zimBestand, bereikVan } from '../worker/zim.js';
import catalogus from '../../data/bibliotheek.json' with { type: 'json' };

const p = catalogus.pakketten.find((x) => x.id === 'wikipedia_nl_top_mini')!;
const pad = `${p.map}/${p.bestand}`;
type Vraag = { url: string; init: any };
const vraag = (kop?: string, method = 'GET') =>
  new Request('https://planb72.org/data/zim/x', { method, headers: { ...(kop ? { Range: kop } : {}), Cookie: 'geheim=1', 'X-Eigen': 'ja', 'Accept-Language': 'nl' } });

/** Een nagebootst internet: adres -> doorverwijzing of 'bestand'. */
function net(kaart: Record<string, string>, grootte = p.bytes) {
  const log: Vraag[] = [];
  const haal = async (url: string, init: any) => {
    log.push({ url, init });
    const wat = kaart[url];
    if (wat === undefined) return new Response('nee', { status: 404 });
    if (wat === 'heel') return new Response('alles', { status: 200 });
    if (wat !== 'bestand') return new Response(null, { status: 302, headers: { location: wat } });
    const m = /bytes=(\d+)-(\d+)/.exec(init.headers.Range)!;
    return new Response('inhoud', { status: 206, headers: { 'Content-Range': `bytes ${m[1]}-${m[2]}/${grootte}`, 'Set-Cookie': 'x=1', Server: 'spiegel' } });
  };
  return { haal, log };
}
const K = `https://download.kiwix.org/zim/${pad}`, L = `https://lb.download.kiwix.org/zim/${pad}`;
const N = `https://ftp.nluug.nl/pub/kiwix/zim/${pad}`, M = `https://mirror.download.kiwix.org/zim/${pad}`;

test('bereik', () => {
  assert.equal(bereikVan(null, 100), null);
  assert.deepEqual(bereikVan('bytes=0-', 100), { begin: 0, eind: 99 });
  assert.deepEqual(bereikVan('bytes=10-19', 100), { begin: 10, eind: 19 });
  assert.deepEqual(bereikVan('bytes=90-500', 100), { begin: 90, eind: 99 });
  assert.deepEqual(bereikVan('bytes=-10', 100), { begin: 90, eind: 99 });
  assert.equal(bereikVan('bytes=100-', 100), 'fout');
  assert.equal(bereikVan('bytes=20-10', 100), 'fout');
  assert.equal(bereikVan('bytes=0-1,5-6', 100), null);
});

test('volgt de doorverwijzing van Kiwix naar een bekende spiegel', async () => {
  const { haal, log } = net({ [K]: L, [L]: N, [N]: 'bestand' });
  const r = await zimBestand(vraag('bytes=8388608-'), {}, p.bestand, haal);
  assert.equal(r.status, 206);
  assert.equal(r.headers.get('content-range'), `bytes 8388608-${p.bytes - 1}/${p.bytes}`);
  assert.equal(r.headers.get('content-length'), String(p.bytes - 8388608));
  assert.deepEqual(log.map((x) => x.url), [K, L, N]);
  for (const { init } of log) {
    assert.equal(init.redirect, 'manual');
    assert.deepEqual(Object.keys(init.headers).sort(), ['Accept-Encoding', 'Range', 'User-Agent']);
  }
  assert.equal(r.headers.get('set-cookie'), null);
  assert.equal(r.headers.get('server'), null);
});

test('een onbekende spiegel wordt niet opgevraagd; dan een vaste spiegel', async () => {
  const kwaad = `https://kwaad.example/zim/${pad}`;
  const { haal, log } = net({ [K]: kwaad, [kwaad]: 'bestand', [M]: 'bestand' });
  const r = await zimBestand(vraag(), {}, p.bestand, haal);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-length'), String(p.bytes));
  assert.ok(!log.some((x) => x.url.includes('kwaad')));
});

test('een ander bestand of http op een bekende server mag ook niet', async () => {
  for (const naar of [`https://ftp.nluug.nl/pub/kiwix/zim/other/iets.zim`, N.replace('https:', 'http:')]) {
    const { haal, log } = net({ [K]: naar, [naar]: 'bestand' });
    assert.equal((await zimBestand(vraag(), {}, p.bestand, haal)).status, 502);
    assert.ok(!log.some((x) => x.url === naar));
  }
});

test('verkeerde grootte, genegeerd bereik en een kring van doorverwijzingen geven 502', async () => {
  assert.equal((await zimBestand(vraag(), {}, p.bestand, net({ [K]: 'bestand' }, 5).haal)).status, 502);
  assert.equal((await zimBestand(vraag('bytes=5-'), {}, p.bestand, net({ [K]: 'heel' }).haal)).status, 502);
  assert.equal((await zimBestand(vraag(), {}, p.bestand, net({ [K]: L, [L]: K }).haal)).status, 502);
});

test('buiten de lijst, buiten het bestand en HEAD vragen niets op', async () => {
  const { haal, log } = net({});
  for (const naam of ['geheim.zim', '../x', `${p.map}/${p.bestand}`, '', 'trueprepper.com_en_all_2026-05.zim']) assert.equal((await zimBestand(vraag(), {}, naam, haal)).status, 404);
  const r = await zimBestand(vraag(`bytes=${p.bytes}-`), {}, p.bestand, haal);
  assert.equal(r.status, 416);
  assert.equal(r.headers.get('content-range'), `bytes */${p.bytes}`);
  const h = await zimBestand(vraag(undefined, 'HEAD'), {}, p.bestand, haal);
  assert.equal(h.headers.get('content-length'), String(p.bytes));
  const groot = catalogus.pakketten.find((x) => x.extern)!;
  assert.equal((await zimBestand(vraag(), {}, groot.bestand, haal)).status, 404);
  assert.equal(log.length, 0);
});

test('de vorige versie blijft toegelaten', async () => {
  const v = p.vorige!;
  const { haal } = net({ [`https://download.kiwix.org/zim/${p.map}/${v.bestand}`]: 'bestand' }, v.bytes);
  assert.equal((await zimBestand(vraag('bytes=0-9'), {}, v.bestand, haal)).status, 206);
});

test('eerst uit R2, als het bestand daar volledig staat', async () => {
  const { haal, log } = net({ [K]: 'bestand' });
  const sleutels: unknown[] = [];
  const emmer = (size: number) => ({ PAKKETTEN: { get: async (...a: unknown[]) => { sleutels.push(a); return { size, body: new Response('r2').body }; } } });
  const r = await zimBestand(vraag('bytes=2-3'), emmer(p.bytes), p.bestand, haal);
  assert.equal(await r.text(), 'r2');
  assert.deepEqual(sleutels[0], [`zim/${p.bestand}`, { range: { offset: 2, length: 2 } }]);
  assert.equal(log.length, 0);
  await zimBestand(vraag('bytes=2-3'), emmer(12), p.bestand, haal);
  assert.equal(log.length, 1);
});
