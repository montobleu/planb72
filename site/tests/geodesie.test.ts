// Referentiepunten:
// - Lambert 72 en 2008: Testdata transformatie Lambert 72 naar Lambert 2008 (Departement Omgeving), omgezet met cConvert van het NGI.
// - RD: Kadaster, PDOK Locatieserver (RDNAPTRANS2018), en het nulpunt van RD in Amersfoort.
// - MGRS en UTM: testwaarden van de NGA (github.com/ngageoint/mgrs-js).
// - Vincenty: voorbeeld van Geoscience Australia (Flinders Peak - Buninyon, GRS80).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  afstandPeiling, decimaal, gradenMinuten, gradenMinutenSeconden, herken, naarLambert2008, naarLambert72, naarMGRS, naarRD, naarUTM, vanLambert2008,
  vanLambert72, vanMGRS, vanRD, vanUTM, type Punt, type Vlak,
} from '../src/lib/geodesie.ts';

const afst = (a: Vlak, b: Vlak) => Math.hypot(a.x - b.x, a.y - b.y);
const meter = (a: Punt, b: Punt) => afstandPeiling(a, b).afstand;

// naam, x72, y72, x08, y08
const BELGIE: [string, number, number, number, number][] = [
  ['Schutterswijk', 27092.31, 173351.159, 527092.605, 673336.612], ['Vliegveld', 29917.124, 199413.51, 529914.089, 699399.145],
  ['Grijspeerdmolen', 59331.083, 189869.541, 559329.102, 689858.834], ['Gandhiplein', 70746.595, 213976.2, 570741.522, 713966.699],
  ['Hertoginnedal', 154594.975, 167846.737, 654594.915, 667847.855], ['Ruckersplein', 152182.584, 212528.32, 652177.234, 712528.718],
  ['Moons Weyer', 218717.485, 208539.553, 718712.084, 708548.03], ['St. Antonius Weyer', 232195.265, 179939.817, 732193.171, 679950.014],
  ['Bellefontaine', 249918.692, 149930.183, 749920.045, 649942.64], ['Pré Destockeut', 270056.986, 120104.406, 770061.57, 620119.554],
  ['Hoirgart', 254871.637, 39980.886, 754885.921, 539994.923], ['La Fesch', 200102.904, 60002.329, 700115.156, 560009.562],
  ['Les Différents', 155573.505, 69980.929, 655585.007, 569982.751], ['Champ de Montry', 120129.778, 120132.276, 620135.711, 620129.539],
  ['Bordial', 184921.326, 127949.126, 684925.756, 627953.976], ['Moen Couter', 80643.612, 161413.449, 580645.066, 661405.705],
];

test('Lambert 72 en Lambert 2008 binnen 0,5 m van cConvert (NGI)', () => {
  let ergste = 0;
  for (const [naam, x72, y72, x08, y08] of BELGIE) {
    const heen = afst(naarLambert2008(vanLambert72({ x: x72, y: y72 })), { x: x08, y: y08 });
    const terug = afst(naarLambert72(vanLambert2008({ x: x08, y: y08 })), { x: x72, y: y72 });
    ergste = Math.max(ergste, heen, terug);
    assert.ok(heen < 0.5 && terug < 0.5, `${naam}: ${heen.toFixed(3)} ${terug.toFixed(3)}`);
  }
  console.log(`grootste afwijking België: ${ergste.toFixed(2)} m`);
});

// naam, lon, lat, x, y
const NEDERLAND: [string, number, number, number, number][] = [
  ['Amersfoort', 5.38469621, 52.17364981, 154828.482, 465055.82], ['Vlissingen', 3.56469697, 51.44566792, 28309.517, 385647.417],
  ['Amsterdam', 4.89304433, 52.37297089, 121347.914, 487347.519], ['Utrecht', 5.1216017, 52.09072066, 136797.557, 455862.387],
  ['Groningen', 6.5684308, 53.21996781, 233897.626, 582130.715], ['Maastricht', 5.68907302, 50.849123, 176260.341, 317742.314],
];

test('RD binnen 0,5 m van het Kadaster', () => {
  let ergste = 0;
  for (const [naam, lon, lat, x, y] of NEDERLAND) {
    const heen = afst(naarRD({ lat, lon }), { x, y }), terug = meter(vanRD({ x, y }), { lat, lon });
    ergste = Math.max(ergste, heen, terug);
    assert.ok(heen < 0.5 && terug < 0.5, `${naam}: ${heen.toFixed(3)} ${terug.toFixed(3)}`);
  }
  console.log(`grootste afwijking Nederland: ${ergste.toFixed(2)} m`);
  assert.ok(meter(vanRD({ x: 155000, y: 463000 }), { lat: 52.15517440, lon: 5.38720621 }) < 0.5); // OLV-toren Amersfoort
});

test('MGRS volgens de NGA', () => {
  const refs: [number, number, string][] = [
    [29.06757, 63.98863, '35VPL0115697387'], [53.51, 12.4, '39PYP7290672069'], [-157.916861, 21.309444, '04QFJ1234056781'], [17.3714337, 8.1258235, '33PYJ6132198972'],
  ];
  for (const [lon, lat, ref] of refs) {
    assert.equal(naarMGRS({ lat, lon }).replace(/ /g, ''), ref);
    assert.ok(meter(vanMGRS(ref)!, { lat, lon }) < 1.5, ref);
  }
  // Linkeronderhoek van een vak volgens dezelfde testreeks: 33XVG74 43.
  const p = vanMGRS('33XVG7400043000')!;
  assert.ok(Math.abs(p.lon - 13.8924385) < 1e-4 && Math.abs(p.lat - 77.8594) < 2e-3, JSON.stringify(p));
  assert.equal(vanMGRS('32XMH11'), null); // bestaat niet: Spitsbergen heeft geen zone 32X
  assert.equal(vanMGRS('31UIO123'), null);
});

test('UTM heen en terug, met de uitzonderingen in Noorwegen en op Spitsbergen', () => {
  for (let lat = -79.5; lat < 84; lat += 7.7) for (let lon = -179; lon < 180; lon += 13.3) assert.ok(meter(vanUTM(naarUTM({ lat, lon })), { lat, lon }) < 0.001, `${lat} ${lon}`);
  assert.equal(naarUTM({ lat: 60.39, lon: 5.32 }).zone, 32);
  assert.equal(naarUTM({ lat: 78.22, lon: 15.65 }).zone, 33);
  assert.equal(naarUTM({ lat: 50.85, lon: 4.35 }).zone, 31);
  assert.equal(naarUTM({ lat: 50.85, lon: 4.35 }).band, 'U');
});

test('afstand en peiling (Geoscience Australia)', () => {
  const p = { lat: -(37 + 57 / 60 + 3.7203 / 3600), lon: 144 + 25 / 60 + 29.5244 / 3600 }, q = { lat: -(37 + 39 / 60 + 10.1561 / 3600), lon: 143 + 55 / 60 + 35.3839 / 3600 };
  const r = afstandPeiling(p, q);
  assert.ok(Math.abs(r.afstand - 54972.271) < 0.01, `${r.afstand}`);
  assert.ok(Math.abs(r.peiling - (306 + 52 / 60 + 5.37 / 3600)) < 1e-4, `${r.peiling}`);
  assert.deepEqual(afstandPeiling(p, p), { afstand: 0, peiling: 0, terug: 0 });
});

test('schrijven in graden, minuten en seconden', () => {
  const p = { lat: 52.0916305, lon: 5.1217059 }; // voorbeeld uit de beschrijving van RDNAPTRANS2018
  assert.equal(gradenMinutenSeconden(p), '52° 05′ 29.9″ N, 5° 07′ 18.1″ E');
  assert.equal(gradenMinutenSeconden(p, { n: 'N', z: 'Z', o: 'O', w: 'W' }, ','), '52° 05′ 29,9″ N, 5° 07′ 18,1″ O');
  assert.equal(gradenMinuten(p), '52° 05.498′ N, 5° 07.302′ E');
  assert.equal(gradenMinutenSeconden({ lat: 49.99999999, lon: -3.99999999 }), '50° 00′ 00.0″ N, 4° 00′ 00.0″ W');
  assert.equal(decimaal({ lat: -1.5, lon: 2 }, 3), '-1.500, 2.000');
});

test('plakken in elk formaat', () => {
  const bxl = { lat: 50.85, lon: 4.35 };
  const goed: [string, string, number?][] = [
    ['50.85, 4.35', 'graden'], ['50,85 4,35', 'graden'], ['50,85; 4,35', 'graden'], ['50,85, 4,35', 'graden'], ['50.85 4.35', 'graden'], ['50.85,4.35', 'graden'],
    ['50.85° N, 4.35° E', 'graden'], ['N 50.85 E 4.35', 'graden'], ['4.35 E 50.85 N', 'graden'], ['Lat: 50.85 Lon: 4.35', 'graden'],
    ['50° 51\' 0" N, 4° 21\' 0" E', 'dms'], ['50° 51′ 00,0″ NB 4° 21′ 00,0″ OL', 'dms'], ['N 50° 51.000 E 4° 21.000', 'dms'], ["50°51'00\"N 4°21'00\"O", 'dms'], ['50 51 0 N 4 21 0 E', 'dms'],
    ['geo:50.85,4.35', 'graden'], ['https://www.openstreetmap.org/#map=15/50.85/4.35', 'graden'], ['https://maps.example/@50.8500,4.3500,15z', 'graden'],
  ];
  const v = { mgrs: naarMGRS(bxl), utm: naarUTM(bxl), l72: naarLambert72(bxl), l08: naarLambert2008(bxl) };
  goed.push([v.mgrs, 'mgrs', 2], [v.mgrs.replace(/ /g, '').toLowerCase(), 'mgrs', 2], [`${v.utm.zone}${v.utm.band} ${v.utm.x.toFixed(0)} ${v.utm.y.toFixed(0)}`, 'utm', 2],
    [`31U E ${v.utm.x.toFixed(0)} N ${v.utm.y.toFixed(0)}`, 'utm', 2], [`${v.l72.x.toFixed(0)}, ${v.l72.y.toFixed(0)}`, 'lambert72', 2], [`${v.l08.x.toFixed(0)} ${v.l08.y.toFixed(0)}`, 'lambert2008', 2],
    [`x: ${v.l72.x.toFixed(1).replace('.', ',')} y: ${v.l72.y.toFixed(1).replace('.', ',')}`, 'lambert72', 2],
    [`${v.l08.x.toFixed(0).replace(/(\d{3})$/, ' $1')} / ${v.l08.y.toFixed(0).replace(/(\d{3})$/, ' $1')}`, 'lambert2008', 2]);
  for (const [tekst, formaat, marge = 0.5] of goed) {
    const h = herken(tekst);
    assert.ok(h, `niet herkend: ${tekst}`);
    assert.equal(h.formaat, formaat, tekst);
    assert.ok(meter(h.punt, bxl) < marge, `${tekst}: ${JSON.stringify(h.punt)}`);
  }
  const utrecht = herken('RD 136797 455862')!;
  assert.equal(utrecht.formaat, 'rd');
  assert.ok(meter(utrecht.punt, { lat: 52.09072066, lon: 5.1216017 }) < 2);
  // Zuid en west, en de Franse O van Ouest.
  assert.deepEqual(herken('33.86 S 151.21 E')!.punt, { lat: -33.86, lon: 151.21 });
  assert.deepEqual(herken('48.39 N 4.5 O', true)!.punt, { lat: 48.39, lon: -4.5 });
  assert.deepEqual(herken('48.39 N 4.5 O', false)!.punt, { lat: 48.39, lon: 4.5 });
  assert.deepEqual(herken('-0.5, -70.25')!.punt, { lat: -0.5, lon: -70.25 });
  assert.ok(Math.abs(herken('-0° 30\' 0", 10° 0\' 0"')!.punt.lat + 0.5) < 1e-9);
  for (const fout of ['', 'hallo', '95.0, 4.0', '50.85', '50 70 0 N 4 21 0 E', '1 2 3', '112', '31U', '12/12/2026']) assert.equal(herken(fout), null, fout);
});

test('eigen uitvoer wordt weer herkend', () => {
  for (const p of [{ lat: 50.12345, lon: 4.54321 }, { lat: 51.05, lon: 3.72 }, { lat: 49.7, lon: 5.8 }]) {
    for (const t of [decimaal(p), gradenMinuten(p), gradenMinutenSeconden(p, { n: 'N', z: 'Z', o: 'O', w: 'W' }, ','), naarMGRS(p)]) {
      const h = herken(t);
      assert.ok(h && meter(h.punt, p) < 3, `${t} ${JSON.stringify(h)}`);
    }
  }
});
