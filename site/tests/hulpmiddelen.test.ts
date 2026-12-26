import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beaufortWind, hitteIndex, hitteklasse, kouklasse, onweerAfstand, onweerTrend, windkou } from '../src/lib/weer.ts';
import { afstandUitHoek, afstandUitLiniaal, duimsprong, helling, hoogteUitHoeken, hoogteUitSchaduw, looptijd, passenNaarMeter, procent } from '../src/lib/meten.ts';
import { EENHEDEN, huishoud, reken, type Grootheid } from '../src/lib/omrekenen.ts';
import { cyclus, stand, vul, type Ritme } from '../src/lib/geluidssignaal.ts';

const bijna = (a: number | null, b: number, marge = 1e-6, wat = '') => assert.ok(a !== null && Math.abs(a - b) <= marge, `${wat} ${a} i.p.v. ${b}`);

test('gevoelstemperatuur volgens de tabel van Environment Canada', () => {
  // temperatuur, wind in km/h, tabelwaarde
  for (const [t, v, g] of [[0, 5, -2], [0, 20, -5], [-10, 20, -18], [-10, 40, -21], [-20, 30, -33], [-20, 60, -36], [-30, 10, -39], [-40, 50, -63], [5, 30, 0], [5, 60, -2]]) assert.equal(Math.round(windkou(t, v)!) + 0, g, `${t} ${v}: ${windkou(t, v)}`);
  assert.equal(windkou(11, 20), null);
  assert.equal(windkou(0, 4), null);
  assert.equal(windkou(-47, 20), null);
  assert.equal(windkou(NaN, 20), null);
});

test('risicoklassen kou op de grenzen', () => {
  assert.deepEqual([0, -9, -10, -27, -28, -39, -40, -47, -48, -54, -55].map((g) => kouklasse(g).id), ['laag', 'laag', 'matig', 'matig', 'hoog', 'hoog', 'zeerhoog', 'zeerhoog', 'ernstig', 'ernstig', 'extreem']);
  assert.equal(kouklasse(3).id, 'geen');
});

test('hitte-index volgens de NWS', () => {
  const F = (c: number) => (c * 9) / 5 + 32, C = (f: number) => ((f - 32) * 5) / 9;
  // Voorbeeld van de NWS: 96 °F en 65 % geeft 121 °F; verder de NWS-tabel.
  for (const [t, rv, hi] of [[96, 65, 121], [80, 40, 80], [90, 50, 95], [90, 70, 105], [100, 40, 109], [100, 55, 124], [86, 90, 105], [110, 40, 136]]) bijna(F(hitteIndex(C(t), rv)!), hi, 1.3, `${t}/${rv}`);
  assert.deepEqual([79, 80, 89, 90, 102, 103, 124, 125].map((f) => hitteklasse(C(f))), ['geen', 'voorzichtig', 'voorzichtig', 'zeervoorzichtig', 'zeervoorzichtig', 'gevaar', 'gevaar', 'extreem']);
  assert.equal(hitteIndex(15, 50), null);
  assert.equal(hitteIndex(30, 120), null);
  assert.ok(beaufortWind(5) > 29 && beaufortWind(5) < 38);
});

test('onweer', () => {
  assert.equal(onweerAfstand(30), 10);
  const r = (s: number[]) => s.map((x, i) => ({ ms: i * 120000, s: x }));
  assert.equal(onweerTrend(r([30, 24, 18])), 'nadert');
  assert.equal(onweerTrend(r([9, 15, 24])), 'verwijdert');
  assert.equal(onweerTrend(r([15, 16, 15])), 'gelijk');
  assert.equal(onweerTrend(r([15])), null);
  assert.equal(onweerTrend([{ ms: 0, s: 30 }, { ms: 40 * 60000, s: 9 }]), null);
});

test('meten en schatten', () => {
  bijna(duimsprong(20), 200, 1e-9);
  bijna(afstandUitLiniaal(1.8, 18), 65, 1e-9);
  bijna(afstandUitHoek(10, 90), 5, 1e-9);
  bijna(hoogteUitHoeken(20, 45, 0), 20, 1e-9);
  bijna(hoogteUitHoeken(20, 45, -45), 40, 1e-9);
  bijna(hoogteUitSchaduw(1, 2, 30), 15, 1e-9);
  bijna(procent(45), 100, 1e-9);
  bijna(passenNaarMeter(260, 130), 200, 1e-9);
  assert.deepEqual([helling(0, 0).totaal, helling(30, 0).lang, helling(120, 0).lang].map(Math.round), [0, 30, 60]);
  bijna(helling(0, 25).totaal, 25, 1e-9);
  bijna(helling(90, 0).kant, 0, 1e-9);
  bijna(helling(0, 90).kant, 0, 1e-9);
  bijna(Math.abs(helling(80, 90).kant), 10, 1e-9);
  bijna(Math.abs(helling(0, 25).kort), 25, 1e-9);
});

test('looptijd', () => {
  // Naismith: 15 km en 600 m stijgen is 4 uur.
  bijna(looptijd({ km: 15, stijgen: 600, dalen: 0, snelheid: 5, terrein: 1 }).vlot, 4, 1e-9);
  // Bergsport: 10 km, 1200 m op en neer. Vlak 2,5 u, hoogte 4 + 2,4 = 6,4 u, dus 6,4 + 1,25.
  bijna(looptijd({ km: 10, stijgen: 1200, dalen: 1200, snelheid: 4, terrein: 1 }).rustig, 7.65, 1e-9);
  bijna(looptijd({ km: 6, stijgen: 0, dalen: 0, snelheid: 5, terrein: 0.6 }).vlot, 2, 1e-9);
});

test('omrekenen', () => {
  bijna(reken('temperatuur', 100, '°C', '°F'), 212, 1e-9);
  bijna(reken('temperatuur', -40, '°F', '°C'), -40, 1e-9);
  bijna(reken('temperatuur', 0, 'K', '°C'), -273.15, 1e-9);
  assert.equal(reken('temperatuur', -300, '°C', 'K'), null);
  bijna(reken('lengte', 1, 'mi', 'km'), 1.609344, 1e-12);
  bijna(reken('gewicht', 1, 'lb', 'g'), 453.59237, 1e-9);
  bijna(reken('druk', 2.5, 'bar', 'psi'), 36.2594, 1e-3);
  bijna(reken('energie', 1, 'kWh', 'kcal'), 860.42, 0.01);
  bijna(reken('verbruik', 5, 'l/100 km', 'km/l'), 20, 1e-9);
  bijna(reken('verbruik', 5, 'l/100 km', 'mpgUS'), 47.04, 0.01);
  bijna(reken('verbruik', 5, 'l/100 km', 'mpgUK'), 56.5, 0.01);
  assert.equal(reken('verbruik', 0, 'l/100 km', 'km/l'), null);
  assert.equal(reken('lengte', -1, 'm', 'km'), null);
  for (const g of Object.keys(EENHEDEN) as Grootheid[]) for (const a of EENHEDEN[g]) for (const b of EENHEDEN[g]) bijna(reken(g, reken(g, 300, a.id, b.id)!, b.id, a.id), 300, 1e-6, `${a.id} ${b.id}`);
});

test('huishoudmaten volgens USDA', () => {
  bijna(huishoud('zout', 1, 'tl', 'g'), 6, 0.3);
  bijna(huishoud('zout', 1, 'el', 'g'), 18, 0.6);
  bijna(huishoud('suiker', 1, 'tl', 'g'), 4.2, 0.1);
  bijna(huishoud('water', 1, 'kop', 'g'), 250, 1e-9);
  bijna(huishoud('bloem', 100, 'g', 'ml'), 189.3, 0.1);
  assert.equal(huishoud('bloem', -1, 'g', 'ml'), null);
});

test('geluidssignalen: ritme en klank', () => {
  const alpen = cyclus('alpen');
  assert.equal(alpen.stukken.length, 6);
  assert.equal(alpen.lengte, 120);
  assert.ok(alpen.stukken.every((s, i) => s.begin === i * 10));
  assert.equal(cyclus('antwoord').stukken.length, 3);
  assert.equal(cyclus('drie').stukken.length, 3);
  const sos = cyclus('sos').stukken;
  assert.deepEqual(sos.map((s) => Math.round(s.duur / 0.2)), [1, 1, 1, 3, 3, 3, 1, 1, 1]);
  assert.equal(Math.round((sos[3].begin - sos[2].begin - sos[2].duur) / 0.2), 3); // tussen twee letters: 3 eenheden
  assert.equal(Math.round((sos[1].begin - sos[0].begin - sos[0].duur) / 0.2), 1);
  assert.deepEqual([stand(alpen, 1).aan, stand(alpen, 5).aan, stand(alpen, 121).aan, stand(alpen, 90).rest], [true, false, true, 30]);
  const hz = 22050;
  for (const ritme of ['drie', 'sos'] as Ritme[]) for (const klank of ['fluit', 'sirene'] as const) {
    const c = cyclus(ritme), data = new Float32Array(c.lengte * hz);
    vul(data, hz, c, klank);
    let top = 0;
    for (const x of data) top = Math.max(top, Math.abs(x));
    assert.ok(top > 0.8 && top <= 1, `${top}`);
    assert.equal(data.at(-1), 0);
    assert.ok(Math.abs(data[0]) < 0.01);
  }
  // Toonhoogte van de fluit: nuldoorgangen tellen in één seconde.
  const data = new Float32Array(30 * hz);
  vul(data, hz, cyclus('drie'), 'fluit');
  let n = 0;
  for (let i = Math.round(0.5 * hz); i < 1.5 * hz; i++) if (data[i - 1] < 0 && data[i] >= 0) n++;
  assert.ok(Math.abs(n - 3000) < 70, `${n} Hz`);
});
