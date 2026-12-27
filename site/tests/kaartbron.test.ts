// @ts-nocheck: draait met node --test; de types van node zitten niet in dit project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Alleen de zuivere functies; de module zelf laadt MapLibre, dat een browser verwacht.
import ts from 'typescript';
const bron = readFileSync(new URL('../src/lib/kaartbron.ts', import.meta.url), 'utf8')
  .replace(/^import .*;$/gm, '').replace(/^class Pakketten[\s\S]*$/m, '');
const js = ts.transpileModule(bron, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { kandidaten, tegelKader, NIVEAUS } = await import('data:text/javascript,' + encodeURIComponent(js));

const p = (id, groep, maxzoom, bbox, land) => ({ id, groep, maxzoom, bbox, land, naam: id, omschrijving: '', zak: false, bytes: 1, pad: `/data/${id}.pmtiles` });
const lijst = [
  p('eu-z6', 'europa', 6, [-25, 34, 45, 72]), p('eu-z7', 'europa', 7, [-25, 34, 45, 72]),
  p('be-z9', 'land', 9, [2.54, 49.49, 6.41, 51.51], 'be'), p('be-z12', 'land', 12, [2.54, 49.49, 6.41, 51.51], 'be'),
  p('nl-z12', 'land', 12, [3.3, 50.7, 7.3, 53.6], 'nl'), p('be-ant-z15', 'regio', 15, [4.1, 51, 5.25, 51.51], 'be'),
  p('hoogte-be', 'hoogte', 11, [2.54, 49.49, 6.41, 51.51], 'be'),
];
const tegel = (lon, lat, z) => {
  const n = 2 ** z;
  return [z, Math.floor(((lon + 180) / 360) * n), Math.floor(((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n)];
};
const ids = (lokaal, [z, x, y], online) => kandidaten(lijst, new Set(lokaal), z, x, y, online).map((k) => k.id);

test('kaartbron: het toestel gaat voor op online, en een fijner pakket levert ook grove tegels', () => {
  assert.deepEqual(ids(['be-ant-z15'], tegel(4.4, 51.2, 11), false), ['be-ant-z15']);
  assert.equal(ids(['be-z12'], tegel(4.4, 51.2, 11), true)[0], 'be-z12');
});
test('kaartbron: online alleen de pakketten van het niveau zelf', () => {
  assert.deepEqual(ids([], tegel(4.4, 51.2, 5), true), ['eu-z6', 'eu-z7']);
  assert.deepEqual(ids([], tegel(4.4, 51.2, 9), true), ['be-z9']);
  assert.ok(!ids([], tegel(4.4, 51.2, 11), true).includes('be-ant-z15'));
  assert.deepEqual(ids([], tegel(4.4, 51.2, 14), true), ['be-ant-z15']);
});
test('kaartbron: niets buiten het gebied, en nooit hoogte of satelliet', () => {
  assert.deepEqual(ids([], tegel(20, 45, 12), true), []);
  assert.ok(!ids(['hoogte-be'], tegel(4.4, 50.5, 10), true).includes('hoogte-be'));
});
test('kaartbron: de niveaus sluiten op elkaar aan', () => {
  for (let i = 1; i < NIVEAUS.length; i++) assert.ok(NIVEAUS[i].min <= NIVEAUS[i - 1].max + 1);
  const [w, z, o, n] = tegelKader(1, 0, 0);
  assert.ok(Math.abs(w + 180) < 1e-9 && Math.abs(z) < 1e-9 && Math.abs(o) < 1e-9 && n > 85);
});
