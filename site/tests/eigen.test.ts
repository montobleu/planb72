// Eigen aanvullingen op de kaart: de browser (lib/eigen.ts) en de pijplijn (pipeline/verrijken.py) doen hetzelfde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { pasEigenToe } from '../src/lib/eigen.ts';

const f = (id: string, lon: number, lat: number, p: any = {}): any => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [lon, lat] }, properties: { id, naam: id, soort: 'apotheek', betrouwbaarheid: 'osm', ...p } });
const wie = { bron: { soort: 'website', url: 'https://a.example/' }, datum: '2026-12-28', ingediend_door: 'A', nagekeken_door: 'B' };
const PUNTEN = [
  f('node/1', 5, 51, { telefoon: '1', bron: 'osm', zekerheid: 'bevestigd' }), f('node/2', 5.1, 51), f('node/3', 5.2, 51),
  f('off:1', 5.3, 51, { betrouwbaarheid: 'officieel', telefoon: '3' }), f('off:2', 5.4, 51, { betrouwbaarheid: 'officieel', telefoon: 'nieuw van de bron' }), f('off:3', 5.5, 51, { betrouwbaarheid: 'officieel' }),
];
const ITEMS: any[] = [
  { actie: 'corrigeren', id: 'c-1', doel: 'node/1', velden: { naam: 'Eén', telefoon: '' }, was: { naam: 'node/1', telefoon: '1' }, ...wie },
  { actie: 'corrigeren', id: 'c-2', doel: 'node/2', lat: 51.01, lon: 5.11, was: { punt: '51.00000, 5.10000' }, ...wie },
  { actie: 'gesloten', id: 'c-3', doel: 'node/3', ...wie },
  { actie: 'corrigeren', id: 'c-4', doel: 'off:1', velden: { telefoon: '33' }, was: { telefoon: '3' }, ...wie },
  { actie: 'corrigeren', id: 'c-5', doel: 'off:2', velden: { telefoon: '44' }, was: { telefoon: '4' }, ...wie },
  { actie: 'gesloten', id: 'c-6', doel: 'weg/99', ...wie },
  { actie: 'toevoegen', id: 'n-1', naam: 'Nieuw', adres: 'A 1', soort: 'apotheek', lat: 51.2, lon: 5.6, velden: { openingsuren: '24/7' }, ...wie },
  { actie: 'toevoegen', id: 'n-2', naam: 'Off:3', adres: 'A 2', soort: 'apotheek', lat: 51.0001, lon: 5.5, ...wie },
].map((x: any) => ({ ...x, bewijs: x.bron.url }));
const op = (l: any[]) => Object.fromEntries(l.map((x) => [x.properties.id, { ...x.properties, punt: x.geometry.coordinates }]));

test('correcties, sluitingen en aanvullingen op een laag', () => {
  const uit = pasEigenToe('apotheken', PUNTEN, ITEMS), r = op(uit);
  assert.deepEqual(Object.keys(r).sort(), ['eigen:n-1', 'node/1', 'node/2', 'off:1', 'off:2', 'off:3']);
  assert.deepEqual(r['node/1'], { id: 'node/1', naam: 'Eén', soort: 'apotheek', betrouwbaarheid: 'nagekeken', datum: '2026-12-28', bewijs: 'https://a.example/', punt: [5, 51] });
  assert.deepEqual(r['node/2'].punt, [5.11, 51.01]);
  assert.equal(r['off:1'].telefoon, '33');
  assert.equal(r['off:2'].telefoon, 'nieuw van de bron', 'de officiële bron wijzigde zelf en gaat voor');
  assert.deepEqual(op(pasEigenToe('apotheken', uit, ITEMS)), r, 'twee keer toepassen geeft hetzelfde');
  assert.equal(PUNTEN[0].properties.telefoon, '1', 'de invoer blijft zoals ze was');
  assert.equal(pasEigenToe('apotheken', PUNTEN, undefined), PUNTEN);
  assert.equal(op(pasEigenToe('schuilplekken', [], [{ ...ITEMS[6], soort: 'historische bunker' }]))['eigen:n-1'].klasse, 'C');
});

test('de pijplijn geeft hetzelfde resultaat', () => {
  const py = `import sys, json; sys.path.insert(0, 'pipeline'); import verrijken, eigen
d = json.load(sys.stdin)
for i in d['items']: assert not eigen.valideer_item({k: v for k, v in i.items() if k != 'bewijs'}, 'be', [2.54, 49.49, 6.41, 51.51], laag='apotheken'), i
import copy
osm = [f for f in d['punten'] if f['properties']['betrouwbaarheid'] == 'osm']
off = [f for f in d['punten'] if f['properties']['betrouwbaarheid'] == 'officieel']
recs = [dict(f['properties'], bron='x', lat=f['geometry']['coordinates'][1], lon=f['geometry']['coordinates'][0]) for f in off]
uit, telling = verrijken.verrijk_laag('BE', 'apotheken', osm, recs, d['items'], [])
print(json.dumps(uit))`;
  const r = spawnSync('python3', ['-c', py], { cwd: '..', encoding: 'utf8', input: JSON.stringify({ punten: PUNTEN, items: ITEMS }) });
  assert.equal(r.status, 0, r.stderr);
  const p = JSON.parse(r.stdout), a = op(p), b = op(pasEigenToe('apotheken', PUNTEN, ITEMS));
  for (const x of [a, b]) for (const v of Object.values(x) as any[]) { delete v.bron; if (v.betrouwbaarheid === 'officieel') delete v.datum; }
  assert.deepEqual(a, b);
  assert.deepEqual(op(pasEigenToe('apotheken', p, ITEMS))['node/1'], op(p)['node/1'], 'de kaart past ze nog eens toe op wat de pijplijn schreef');
});
