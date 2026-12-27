// @ts-nocheck: draait met node --test; de types van node zitten niet in dit project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { SchijfBlob, alsBlob } from '../src/lib/schijf.ts';
import { pasVoorstelToe, nieuweKeuze, blokkenVoor, voorBrowser, naarLink, uitLink, maakManifest } from '../src/lib/selectie.ts';
import { readFileSync } from 'node:fs';

const cat = JSON.parse(readFileSync(new URL('../public/data/catalogus.json', import.meta.url), 'utf8'));
const tekst = async (b) => new TextDecoder().decode(await b.arrayBuffer());

test('schijf: een stuk van een bestand gedraagt zich als een Blob', async () => {
  const inhoud = Buffer.from('0123456789');
  const s = createServer((req, res) => {
    const m = /bytes=(\d+)-(\d+)/.exec(req.headers.range);
    res.writeHead(206).end(inhoud.subarray(+m[1], +m[2] + 1));
  }).listen(0);
  try {
    // structuredClone: zo komt het in een worker aan.
    const b = alsBlob(structuredClone({ url: `http://127.0.0.1:${s.address().port}/x`, begin: 0, eind: 10 }));
    assert.equal(b.size, 10);
    assert.equal(await tekst(b.slice(2, 5)), '234');
    assert.equal(await tekst(b.slice(2, 8).slice(1, 3)), '34');
    assert.equal(await tekst(b.slice(8, 99)), '89');
    assert.equal(await tekst(b.slice(4, 4)), '');
    assert.equal(await new Response(b.slice(5).stream()).text(), '56789');
  } finally { s.close(); }
  assert.ok(alsBlob(new Blob(['a'])) instanceof Blob);
  assert.ok(new SchijfBlob({ url: 'x', begin: 0, eind: 1 }).size === 1);
});

test('schijf: een fout van de server is geen inhoud', async () => {
  const s = createServer((_, res) => res.writeHead(404).end('Niet gevonden')).listen(0);
  try {
    await assert.rejects(alsBlob({ url: `http://127.0.0.1:${s.address().port}/x`, begin: 0, eind: 10 }).arrayBuffer());
  } finally { s.close(); }
});

const start = nieuweKeuze(cat, 'be', 'eigen', 'nl');
test('voorstel europa: elk land op standaard', () => {
  const k = pasVoorstelToe(cat, start, 'europa');
  assert.equal(k.landen.length, cat.landen.length);
  assert.equal(k.landen[0].code, 'be');
  assert.ok(k.landen.every((l) => l.detail === 'standaard' && l.lagen));
});
test('voorstel alles: straatniveau en de volledige Wikipedia, in een browser de versie die past', () => {
  const k = pasVoorstelToe(cat, start, 'alles');
  assert.ok(k.landen.every((l) => l.detail === 'straat'));
  const wiki = (b) => b.filter((x) => x.soort === 'naslag').map((x) => x.omvang);
  assert.ok(wiki(blokkenVoor(cat, k)).includes('volledig'));
  const browser = voorBrowser(cat, blokkenVoor(cat, k));
  assert.ok(!browser.some((b) => b.extern));
  assert.equal(new Set(browser.map((b) => b.id)).size, browser.length);
});
test('wikipedia: blijft bewaard in de link en staat in het manifest', () => {
  const k = { ...start, wiki: 'volledig', wikiTalen: ['nl', 'fr'] };
  const terug = uitLink(cat, `#${naarLink(k)}`);
  assert.equal(terug.wiki, 'volledig');
  assert.deepEqual(terug.wikiTalen, ['nl', 'fr']);
  const zim = maakManifest(cat, k).bestanden.filter((f) => f.pad.startsWith('data/zim/'));
  assert.equal(zim.length, 2);
  assert.ok(zim.every((f) => f.sha256 && f.url.startsWith('https://')));
  assert.ok(zim.some((f) => f.url.startsWith('https://download.kiwix.org/')));
});
test('straatniveau: bestaat het nog niet voor een land, dan de standaardkaart', () => {
  const zonder = cat.landen.find((l) => cat.blokken.some((b) => b.id === `${l.code}-standaard`) && !cat.blokken.some((b) => b.id === `${l.code}-straat`));
  if (!zonder) return;
  const k = pasVoorstelToe(cat, start, 'alles');
  assert.ok(blokkenVoor(cat, k).some((b) => b.id === `${zonder.code}-standaard`));
});
test('elk land heeft een kaart: overzicht of standaard', () => {
  const zonder = cat.landen.filter((l) => !cat.blokken.some((b) => b.land === l.code && ['basiskaart', 'straat'].includes(b.soort)));
  assert.deepEqual(zonder.map((l) => l.code), []);
});
