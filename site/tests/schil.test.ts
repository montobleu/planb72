// @ts-nocheck: draait met node --test; de types van node zitten niet in dit project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { appDeel, alsBlob } from '../src/lib/schijf.ts';
import { inSchil, onderData, schil, webAdres } from '../src/lib/schil.ts';
import { opToestel, bestandVan, verwijder, PAKKETTEN, vrijeRuimte } from '../src/lib/bibliotheek.ts';

globalThis.location ??= { origin: 'https://planb72.example', protocol: 'https:' };

test('schil: buiten de apps is er geen schil', async () => {
  assert.equal(schil(), null);
  assert.equal(await inSchil(), null);
  assert.equal(webAdres(), 'https://planb72.example');
});

test('schil: paden onder /data/', () => {
  assert.equal(onderData('/data/be-z9.pmtiles'), 'be-z9.pmtiles');
  assert.equal(onderData('/data/route/be-ant.pb72r'), 'route/be-ant.pb72r');
  assert.equal(onderData('https://planb72.org/data/zim/x.zim'), 'zim/x.zim');
});

test('schil: een stuk lezen gaat met van en tot in het adres, ook boven 4 GB', async () => {
  const gevraagd = [];
  const s = createServer((req, res) => { gevraagd.push([req.url, req.headers.range]); res.writeHead(200).end('abc'); }).listen(0);
  try {
    const url = `http://127.0.0.1:${s.address().port}/data/zim/x.zim`;
    // structuredClone: zo komt het in een worker aan, en daar moet het nog steeds de app zijn.
    const b = alsBlob(structuredClone({ ...appDeel('zim/x.zim', 52690706555), url }));
    assert.equal(await new Response(await b.slice(5e9, 5e9 + 3).arrayBuffer()).text(), 'abc');
    assert.equal(await new Response(b.slice(10, 20).slice(1, 4).stream()).text(), 'abc');
    assert.deepEqual(gevraagd, [['/data/zim/x.zim?van=5000000000&tot=5000000003', undefined], ['/data/zim/x.zim?van=11&tot=14', undefined]]);
  } finally { s.close(); }
});

test('schil: naslagwerken in de app, volledig en half', async () => {
  const [p, half] = PAKKETTEN.filter((x) => !x.extern);
  const weg = [];
  globalThis.pb72Schil = {
    web: 'https://planb72.org',
    lijst: async () => new Map([
      ['be-z9.pmtiles', { bytes: 5, binnen: 5 }],
      [`zim/${p.bestand}`, { bytes: p.bytes, binnen: p.bytes }],
      [`zim/${half.bestand}`, { bytes: half.bytes, binnen: 100 }],
      ['zim/onbekend.zim', { bytes: 1, binnen: 1 }],
    ]),
    weg: async (pad) => { weg.push(pad); },
    ruimte: async () => ({ vrij: 42, mobiel: false, spaarstand: false }),
  };
  try {
    const staten = await opToestel();
    assert.deepEqual(staten.map((x) => [x.pakket, x.klaar, x.binnen]).sort(), [[p.id, true, p.bytes], [half.id, false, 100]].sort());
    assert.deepEqual(await bestandVan(p.bestand.replace('.zim', '')), { url: `https://planb72.example/data/zim/${p.bestand}`, begin: 0, eind: p.bytes, app: true });
    assert.equal(await bestandVan(half.bestand.replace('.zim', '')), null);
    await verwijder(p.bestand.replace('.zim', ''));
    assert.deepEqual(weg, [`zim/${p.bestand}`]);
    assert.equal(await vrijeRuimte(), 42);
    // Halve downloads tellen niet als bestand op het toestel.
    assert.deepEqual([...(await inSchil()).keys()], ['be-z9.pmtiles', `zim/${p.bestand}`, 'zim/onbekend.zim']);
    assert.equal(webAdres(), 'https://planb72.org');
  } finally { delete globalThis.pb72Schil; }
});
