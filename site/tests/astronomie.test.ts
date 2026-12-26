// Referentiewaarden: U.S. Naval Observatory (aa.usno.navy.mil, Rise/Set/Transit for one day) en
// JPL Horizons (ssd.jpl.nasa.gov), opgehaald op 26 december 2026.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dag, horizon, maan, maanfase, maanHorizon, maanVerlicht, planeet, precesseer, precessie, sterrentijd, verschil, volgendeFasen, zon, zonHorizon, type Planeet } from '../src/lib/astronomie.ts';
import { dagGrenzen, klok, tijdstip, uurMinuut } from '../src/lib/tijd.ts';

const BXL = 'Europe/Brussels';
const minuten = (a: string, b: string) => {
  const m = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  return Math.abs(m(a) - m(b));
};

type Ref = { naam: string; d: [number, number, number]; tz: string; lat: number; lon: number; zon: (string | null)[]; burgerlijk: (string | null)[]; middag: string; maan: (string | null)[] };
// Volgorde: opkomst, ondergang.
const USNO: Ref[] = [
  { naam: 'Brussel 10 januari', d: [2026, 1, 10], tz: BXL, lat: 50.85, lon: 4.35, zon: ['08:42', '16:58'], burgerlijk: ['08:04', '17:37'], middag: '12:50', maan: ['00:42', '11:33'] },
  { naam: 'Brussel, begin zomertijd', d: [2026, 3, 29], tz: BXL, lat: 50.85, lon: 4.35, zon: ['07:25', '20:10'], burgerlijk: ['06:52', '20:44'], middag: '13:47', maan: ['16:05', '06:14'] },
  { naam: 'Brussel 21 juni', d: [2026, 6, 21], tz: BXL, lat: 50.85, lon: 4.35, zon: ['05:29', '22:00'], burgerlijk: ['04:42', '22:46'], middag: '13:44', maan: ['13:22', '01:16'] },
  { naam: 'Brussel 21 december', d: [2026, 12, 21], tz: BXL, lat: 50.85, lon: 4.35, zon: ['08:43', '16:39'], burgerlijk: ['08:03', '17:18'], middag: '12:41', maan: ['13:54', '05:45'] },
  { naam: 'Athene', d: [2026, 9, 23], tz: 'Europe/Athens', lat: 37.98, lon: 23.73, zon: ['07:14', '19:21'], burgerlijk: ['06:47', '19:47'], middag: '13:17', maan: ['17:45', '03:36'] },
  { naam: 'Helsinki', d: [2026, 5, 4], tz: 'Europe/Helsinki', lat: 60.17, lon: 24.94, zon: ['05:10', '21:26'], burgerlijk: ['04:14', '22:22'], middag: '13:17', maan: ['00:57', '04:51'] },
  { naam: 'Reykjavik', d: [2026, 6, 21], tz: 'Atlantic/Reykjavik', lat: 64.15, lon: -21.94, zon: ['02:55', '00:04'], burgerlijk: [null, null], middag: '13:30', maan: ['13:14', '01:11'] },
  { naam: 'Tromsø 20 januari', d: [2026, 1, 20], tz: 'Europe/Oslo', lat: 69.65, lon: 18.96, zon: ['10:36', '13:15'], burgerlijk: ['08:42', '15:09'], middag: '11:55', maan: ['10:55', '16:00'] },
  { naam: 'Sydney', d: [2026, 3, 1], tz: 'Australia/Sydney', lat: -33.87, lon: 151.21, zon: ['06:43', '19:32'], burgerlijk: ['06:17', '19:57'], middag: '13:08', maan: ['18:19', '03:50'] },
];

for (const r of USNO) {
  test(`opkomst en ondergang binnen 2 minuten van USNO: ${r.naam}`, () => {
    const g = dag(...r.d, r.tz, r.lat, r.lon);
    const controle = (wat: string, d: typeof g.zon, ref: (string | null)[]) => {
      (['op', 'onder'] as const).forEach((soort, i) => {
        const gevonden = d.overgangen.filter((o) => o.soort === soort).map((o) => uurMinuut(o.ms, r.tz));
        if (ref[i] === null) assert.equal(gevonden.length, 0, `${wat} ${soort}: ${gevonden}`);
        else assert.ok(gevonden.some((x) => minuten(x, ref[i]!) <= 2), `${wat} ${soort}: ${gevonden} i.p.v. ${ref[i]}`);
      });
    };
    controle('zon', g.zon, r.zon);
    controle('burgerlijk', g.burgerlijk, r.burgerlijk);
    controle('maan', g.maan, r.maan);
    assert.ok(minuten(uurMinuut(g.middag.ms, r.tz), r.middag) <= 1, `middag ${uurMinuut(g.middag.ms, r.tz)} i.p.v. ${r.middag}`);
  });
}

test('poolgebied: middernachtzon en poolnacht', () => {
  const zomer = dag(2026, 6, 21, 'Europe/Oslo', 69.65, 18.96);
  assert.equal(zomer.zon.altijd, 'boven');
  assert.equal(zomer.daglengte, 24 * 3600000);
  const winter = dag(2026, 12, 21, 'Europe/Oslo', 69.65, 18.96);
  assert.equal(winter.zon.altijd, 'onder');
  assert.equal(winter.daglengte, 0);
  assert.equal(winter.maan.altijd, 'boven'); // USNO: continuously above the horizon
  const [op, onder] = winter.burgerlijk.overgangen.map((o) => uurMinuut(o.ms, 'Europe/Oslo'));
  assert.ok(minuten(op, '09:31') <= 2 && minuten(onder, '13:53') <= 2, `${op} ${onder}`);
});

// Schijnbare plaats (RA, dec) en azimut/hoogte zonder breking, vanaf 50,85 N 4,35 O.
const TIJDEN = ['2026-01-15T20:00Z', '2026-04-22T20:00Z', '2026-07-28T20:00Z', '2026-11-02T20:00Z', '2027-02-07T20:00Z', '2027-05-15T20:00Z', '2027-08-20T20:00Z', '2027-11-25T20:00Z'].map((t) => Date.parse(t));
const HORIZONS: Record<string, number[][]> = {
  zon: [[281.2158, -36.1653], [305.2564, -10.6498], [307.0202, -4.1709], [291.8419, -35.4087], [284.7457, -31.0224], [309.1392, -5.3218], [304.1641, -10.0906], [286.3972, -39.4724]],
  maan: [[316.4375, -62.6115], [253.7657, 46.1499], [136.1639, 3.1732], [22.1273, -23.2805], [278.3096, -20.2606], [180.4608, 35.7757], [84.9042, 3.5007], [323.8809, -53.2936]],
  mercurius: [[282.2869, -40.2036], [317.4691, -28.435], [323.8026, -12.3759], [286.7731, -34.8978], [276.8273, -15.7253], [298.0709, 8.954], [295.349, -6.5696], [297.5094, -42.864]],
  venus: [[278.613, -35.0253], [289.9458, 10.0313], [264.0903, 9.7898], [309.3674, -43.3276], [335.9447, -58.6471], [325.6689, -22.7873], [302.0575, -8.2264], [259.8192, -24.145]],
  mars: [[281.4481, -37.9902], [320.0429, -28.5389], [351.1603, -15.5223], [24.3902, -19.434], [91.4664, 18.936], [216.5125, 47.118], [251.2098, 3.7857], [260.3646, -24.1562]],
  jupiter: [[106.0656, 41.2212], [248.8924, 44.7733], [306.691, -3.5654], [20.4695, -22.9752], [101.4996, 28.4739], [233.3077, 44.7925], [296.638, -7.4565], [16.817, -34.5317]],
  saturnus: [[245.1251, 15.0639], [320.5025, -30.748], [60.5977, -17.6012], [150.8332, 36.6392], [256.5373, 13.4847], [332.6997, -29.0137], [66.4427, -7.9316], [162.9976, 43.9643]],
};

test('azimut en hoogte volgens JPL Horizons', () => {
  for (const [wat, waarden] of Object.entries(HORIZONS)) {
    TIJDEN.forEach((ms, i) => {
      const lat = 50.85, lon = 4.35;
      const h = wat === 'zon' ? zonHorizon(ms, lat, lon) : wat === 'maan' ? maanHorizon(ms, lat, lon) : horizon(planeet(wat as Planeet, ms), lat, sterrentijd(ms, lon));
      const marge = wat === 'zon' || wat === 'maan' ? 0.03 : 0.2;
      const [az, ho] = waarden[i];
      const dAz = Math.abs(verschil(h.azimut - az)) * Math.cos((ho * Math.PI) / 180), dH = Math.abs(h.hoogte - ho);
      assert.ok(dAz < marge && dH < marge, `${wat} ${new Date(ms).toISOString()}: ${dAz.toFixed(3)} ${dH.toFixed(3)}`);
    });
  }
});

test('verlicht deel van de maan volgens JPL Horizons', () => {
  [8.67, 35.58, 99.36, 38.86, 1.14, 78.04, 88.63, 6.24].forEach((ref, i) => assert.ok(Math.abs(maanVerlicht(TIJDEN[i]) * 100 - ref) < 1, `${i}: ${maanVerlicht(TIJDEN[i]) * 100} i.p.v. ${ref}`));
});

test('hoofdfasen van de maan volgens USNO', () => {
  // USNO, in UTC omgerekend.
  const refs: [string, number][] = [['2026-01-10T15:48Z', 3], ['2026-01-18T19:52Z', 0], ['2026-03-03T11:38Z', 2], ['2026-03-25T19:18Z', 1], ['2026-06-21T21:55Z', 1], ['2026-09-26T16:49Z', 2], ['2026-12-24T01:28Z', 2]];
  for (const [t, kwartier] of refs) {
    const ms = Date.parse(t);
    const f = volgendeFasen(ms - 3 * 86400000, 1)[0];
    assert.equal(f.kwartier, kwartier);
    assert.ok(Math.abs(f.ms - ms) < 2 * 60000, `${t}: ${new Date(f.ms).toISOString()}`);
  }
  assert.ok(Math.abs(verschil(maanfase(Date.parse('2026-12-24T01:28Z')) - 180)) < 0.05);
  assert.deepEqual(volgendeFasen(Date.parse('2026-12-21T12:00Z'), 5).map((f) => f.kwartier), [2, 3, 0, 1, 2]);
});

test('voorbeelden van Meeus: maan 47.a, sterrentijd 12.b, precessie 21.b', () => {
  const m = maan(Date.parse('1992-04-12T00:00Z') - 69000); // 0 uur dynamische tijd
  assert.ok(Math.abs(m.lengte - 133.167265) < 0.01 && Math.abs(m.breedte + 3.229127) < 0.01 && Math.abs(m.afstandKm - 368409.7) < 60, JSON.stringify(m));
  assert.ok(Math.abs(zon(Date.parse('1992-10-13T00:00Z') - 69000).ra - 198.38083) < 0.01);
  assert.ok(Math.abs(sterrentijd(Date.parse('1987-04-10T19:21Z'), 0) - 128.7378734) < 0.006);
  const p = precesseer(precessie(Date.parse('2028-11-13T04:34Z')), 41.054063, 49.22775); // theta Persei, eigen beweging inbegrepen
  assert.ok(Math.abs(p.ra - 41.547214) < 0.001 && Math.abs(p.dec - 49.348483) < 0.001, JSON.stringify(p));
});

test('zomertijd: lengte van de dag en onbestaande klokstanden', () => {
  const uren = (d: [number, number]) => (d[1] - d[0]) / 3600000;
  assert.equal(uren(dagGrenzen(2026, 3, 29, BXL)), 23);
  assert.equal(uren(dagGrenzen(2026, 10, 25, BXL)), 25);
  assert.equal(uren(dagGrenzen(2026, 7, 1, BXL)), 24);
  assert.equal(tijdstip(2026, 7, 1, 12, 0, BXL), Date.parse('2026-07-01T10:00Z'));
  assert.equal(tijdstip(2026, 1, 1, 0, 0, BXL), Date.parse('2025-12-31T23:00Z'));
  assert.deepEqual(klok(tijdstip(2026, 3, 29, 2, 30, BXL), BXL), { jaar: 2026, maand: 3, dag: 29, uur: 3, minuut: 30 });
});
