// @ts-nocheck: draait met node --test; de types van node zitten niet in dit project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bereik, hoogteIn, kiesInterval, kleurstops, tegelVan, uitTerrarium, verplaats, zoekHoger } from '../src/lib/hoogte.ts';

test('terrarium: zeeniveau, boven en onder', () => {
  assert.equal(uitTerrarium(128, 0, 0), 0);
  assert.equal(uitTerrarium(130, 182, 128), 694.5); // Signal de Botrange, ongeveer 694 m
  assert.equal(uitTerrarium(127, 249, 64), -6.75); // Nieuwerkerk aan den IJssel, ongeveer -6,8 m
});

test('tegel van een punt volgens de OSM-formule', () => {
  // Referentie: wiki.openstreetmap.org/wiki/Slippy_map_tilenames, Oslo-achtig voorbeeld en de nulmeridiaan.
  assert.deepEqual([tegelVan(0, 0, 1).x, tegelVan(0, 0, 1).y], [1, 1]);
  const t = tegelVan(4.35, 50.85, 12);
  assert.deepEqual([t.x, t.y], [2097, 1373]);
  assert.ok(t.u >= 0 && t.u < 1 && t.v >= 0 && t.v < 1);
});

test('hoogte tussen pixels is bilineair, de rand blijft binnen de tegel', () => {
  const t = { width: 2, height: 2, data: [0, 10, 20, 30] };
  assert.equal(hoogteIn(t, 0.5, 0.5), 15);
  assert.equal(hoogteIn(t, 0, 0), 0);
  assert.equal(hoogteIn(t, 1, 1), 30);
});

test('hoger terrein: helling van 1 m per 100 m naar het oosten', () => {
  const [lon0, lat0] = [4, 51];
  const helling = (lon: number) => ((lon - lon0) * 111320 * Math.cos((lat0 * Math.PI) / 180)) / 100;
  const r = zoekHoger(lon0, lat0, (lon) => helling(lon), { straal: 3000, stap: 50, winst: 5 })!;
  assert.ok(Math.abs(r.hier) < 1e-9);
  assert.ok(Math.abs(r.dichtst!.afstand - 500) < 51, `afstand ${r.dichtst!.afstand}`);
  assert.ok(r.dichtst!.lon > lon0);
  assert.ok(Math.abs(r.hoogste!.hoogte - 30) < 0.5);
});

test('hoger terrein: een losse boom telt niet, vlak land geeft niets, geen gegevens geeft null', () => {
  const [plon, plat] = verplaats(4, 51, 500, 0);
  const boom = (lon: number, lat: number) => (Math.abs(lon - plon) < 1e-4 && Math.abs(lat - plat) < 1e-4 ? 20 : 0);
  assert.equal(zoekHoger(4, 51, boom, { winst: 5 })!.dichtst, null);
  assert.deepEqual(zoekHoger(4, 51, () => 2), { hier: 2, dichtst: null, hoogste: null });
  assert.equal(zoekHoger(4, 51, () => null), null);
});

test('hoogtelijnen: fijn in vlak land, grof in heuvels en ver weg', () => {
  assert.equal(kiesInterval(4, 14), 1);
  assert.equal(kiesInterval(4, 12), 2);
  assert.equal(kiesInterval(200, 14), 20);
  assert.equal(kiesInterval(500, 11), 50);
  assert.equal(kiesInterval(2, 7), 50);
});

test('bereik en kleuren: uitschieters tellen niet, vlak land krijgt minstens 4 m', () => {
  assert.deepEqual(bereik([...Array(98).fill(1), 90, -50]), [1, 1]);
  assert.equal(bereik([1, 2]), null);
  const s = kleurstops([1, 1]);
  assert.equal(s.at(-1)![0] - s[0][0], 4);
  for (let i = 1; i < s.length; i++) assert.ok(s[i][0] > s[i - 1][0]); // MapLibre eist stijgende stops
});
