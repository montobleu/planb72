import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hemel, LIJNEN, midden, opRand, projecteer, STER, STERREN, VOORRANG } from '../src/lib/hemelkaart.ts';

test('projectie: zenit in het midden, kijkrichting onderaan, oost links als je naar het zuiden kijkt', () => {
  const rond = (p: { x: number; y: number }) => [Math.round(p.x * 1000) / 1000 + 0, Math.round(p.y * 1000) / 1000 + 0];
  assert.deepEqual(rond(projecteer({ azimut: 77, hoogte: 90 }, 180)), [0, 0]);
  assert.deepEqual(rond(projecteer({ azimut: 180, hoogte: 0 }, 180)), [0, 1]);
  assert.deepEqual(rond(projecteer({ azimut: 90, hoogte: 0 }, 180)), [-1, 0]);
  assert.deepEqual(rond(projecteer({ azimut: 90, hoogte: 45 }, 0)), [0.5, 0]);
  assert.deepEqual(rond(opRand(270, 180)), [1, 0]);
});

test('Poolster staat in het noorden, even hoog als de breedtegraad', () => {
  for (const [lat, lon] of [[50.85, 4.35], [37.98, 23.73], [64.15, -21.94]]) for (let u = 0; u < 24; u += 3) {
    const p = hemel(Date.UTC(2026, 11, 26, u), lat, lon).sterren[STER.Polaris];
    assert.ok(Math.abs(p.hoogte - lat) < 0.8, `${p.hoogte}`);
    assert.ok(Math.min(p.azimut, 360 - p.azimut) < 1.6, `${p.azimut}`);
  }
});

test('de twee buitenste sterren van de Steelpan wijzen naar de Poolster, op ongeveer vijf keer hun afstand', () => {
  const v = (n: string) => { const i = STER[n] * 3, r = STERREN[i] * Math.PI / 180, d = STERREN[i + 1] * Math.PI / 180; return [Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)]; };
  const hoek = (a: number[], b: number[]) => Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) * 180 / Math.PI;
  const [m, d, p] = [v('Merak'), v('Dubhe'), v('Polaris')];
  const factor = hoek(d, p) / hoek(m, d);
  assert.ok(factor > 4.8 && factor < 5.8, `${factor}`);
  assert.ok(hoek(m, d) + hoek(d, p) - hoek(m, p) < 0.5);
});

test('sterrenbeelden: Orion staat in een winternacht in het zuiden, niet in een zomernacht', () => {
  const winter = hemel(Date.UTC(2026, 0, 10, 21, 30), 50.85, 4.35), zomer = hemel(Date.UTC(2026, 6, 10, 21, 30), 50.85, 4.35);
  const o = midden('Ori', winter, 180);
  assert.ok(o && Math.abs(o.x) < 0.2 && o.y > 0.3);
  assert.equal(midden('Ori', zomer, 180), null);
  assert.ok(VOORRANG.every((b) => LIJNEN[b]));
  assert.ok(Object.values(LIJNEN).flat(2).every((i) => i >= 0 && i * 3 < STERREN.length));
});
