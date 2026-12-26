// @ts-nocheck: draait met `node --test tests/tools-b.test.ts` (type stripping); de site heeft geen @types/node.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slagen, tempoVan, ademBlok, wisselNr } from '../src/lib/reanimatie.ts';
import { maakRooster, nachtminuten, minuten, klok, tussen, gelijkeBeurt } from '../src/lib/rooster.ts';
import { advies, bleekmiddel, druppelsPerLiter, kooktijd, SOORTEN, MIDDELEN } from '../src/lib/waterzuiveren.ts';
import { GROEPEN, behoefte, bereken as voedsel, PRODUCTEN } from '../src/lib/voedselplan.ts';
import { bruikbaar, nominaal, bereken as energie, zonPerDag, zonuren, ZONNEPLEKKEN, generatorUren } from '../src/lib/energieplan.ts';

const neem = (gen, n) => Array.from({ length: n }, () => gen.next().value);
const bijna = (a, b, d = 1e-6) => assert.ok(Math.abs(a - b) <= d, `${a} != ${b}`);

test('reanimatie: tempo blijft binnen 100 tot 120', () => {
  assert.equal(tempoVan(90), 100);
  assert.equal(tempoVan(130), 120);
  assert.equal(tempoVan(NaN), 110);
});
test('reanimatie: 30 compressies, 2 beademingen, onderbreking korter dan 10 s', () => {
  for (const tempo of [100, 110, 120]) {
    const s = neem(slagen({ tempo, stand: '30:2', kind: false }), 96);
    assert.deepEqual(s.slice(0, 33).map((x) => x.soort[0]).join(''), 'd'.repeat(30) + 'aa' + 'd');
    for (let i = 1; i < 30; i++) bijna(s[i].t - s[i - 1].t, 60 / tempo);
    const pauze = s[32].t - s[29].t;
    assert.ok(pauze < 10 && pauze >= 4, `pauze ${pauze}`);
    assert.equal(s[32].nr, 1);
  }
});
test('reanimatie: kind begint met 5 beademingen, 15:2 en alleen compressies', () => {
  const s = neem(slagen({ tempo: 110, stand: '15:2', kind: true }), 30);
  assert.equal(s.slice(0, 23).map((x) => x.soort[0]).join(''), 'aaaaa' + 'd'.repeat(15) + 'aa' + 'd');
  const zonder = neem(slagen({ tempo: 110, stand: '15:2', kind: true }, 3, false), 1)[0];
  assert.deepEqual([zonder.soort, zonder.t], ['druk', 3]);
  const c = neem(slagen({ tempo: 120, stand: 'alleen', kind: true }), 1201);
  assert.ok(c.every((x) => x.soort === 'druk'));
  bijna(c[1200].t, 600); // na 1200 slagen geen opgetelde afronding
  assert.ok(ademBlok(2) < 10);
  assert.deepEqual([wisselNr(119.9), wisselNr(120), wisselNr(241)], [0, 1, 2]);
});

test('rooster: eerlijk verdeeld, niemand twee keer na elkaar', () => {
  for (const n of [2, 3, 4, 5, 7]) for (const beurt of [60, 90, 120]) {
    const r = maakRooster({ personen: Array.from({ length: n }, (_, i) => `p${i}`), start: 1320, duur: 1440 * 3, beurt, samen: 1 });
    const m = r.totalen.map((t) => t.minuten);
    assert.ok(Math.max(...m) - Math.min(...m) <= beurt, `n=${n} b=${beurt} ${m}`);
    const nacht = r.totalen.map((t) => t.nacht);
    if (n > 2) assert.ok(Math.max(...nacht) - Math.min(...nacht) <= 2 * beurt, `nacht n=${n} b=${beurt} ${nacht}`);
    for (let i = 1; i < r.beurten.length; i++) assert.notEqual(r.beurten[i].wie[0], r.beurten[i - 1].wie[0], `n=${n} b=${beurt} i=${i}`);
    assert.equal(m.reduce((a, b) => a + b), 1440 * 3);
  }
});
test('rooster: twee samen, korte laatste beurt, randgevallen', () => {
  const r = maakRooster({ personen: ['a', 'b', 'c', 'd'], start: 1320, duur: 500, beurt: 120, samen: 2 });
  assert.deepEqual(r.beurten.map((b) => b.tot - b.van), [120, 120, 120, 120, 20]);
  assert.ok(r.beurten.every((b) => b.wie.length === 2));
  assert.deepEqual(maakRooster({ personen: [], start: 0, duur: 60, beurt: 60, samen: 1 }).beurten, []);
  // Automatische lengte: in één nacht waakt iedereen even lang.
  for (const n of [2, 3, 4, 5, 6]) for (const samen of [1, 2]) {
    if (n < 2 * samen) continue;
    const r = maakRooster({ personen: Array(n).fill('x'), start: 1320, duur: 540, beurt: gelijkeBeurt(n, 540, samen), samen });
    const m = r.totalen.map((x) => x.minuten);
    assert.ok(Math.max(...m) - Math.min(...m) <= 5, `${n} personen, ${samen} samen: ${m}`);
  }
  // Drie nachten van 22 tot 7 uur met drie personen: over de nachten heen eerlijk.
  const drie = maakRooster({ personen: ['a', 'b', 'c'], start: 1320, duur: 540, beurt: 120, samen: 1, dagen: 3 });
  assert.equal(drie.beurten.length, 15);
  assert.deepEqual(drie.beurten.filter((b) => b.van % 1440 === 1320).map((b) => b.van), [1320, 2760, 4200]);
  assert.equal(drie.totalen.reduce((s, x) => s + x.minuten, 0), 3 * 540);
  const mm = drie.totalen.map((x) => x.minuten);
  assert.ok(Math.max(...mm) - Math.min(...mm) <= 120, String(mm));
  assert.equal(nachtminuten(1320, 1320 + 600), 360);
  assert.equal(nachtminuten(360, 1440), 0);
  assert.equal(minuten('22:30'), 1350);
  assert.equal(klok(1500), '01:00');
  assert.equal(tussen(1320, 420), 540);
  assert.equal(tussen(60, 60), 1440);
});

test('water: tabel van de CDC', () => {
  // 1 liter: 2 druppels (0,1 ml) bij 5-9 %, 10 druppels (0,5 ml) bij 1 %; 1 gallon: 8 en 40 druppels.
  for (const p of [5, 6, 8.25, 9]) assert.deepEqual([bleekmiddel(1, p, false).druppels, bleekmiddel(1, p, false).ml], [2, 0.1]);
  assert.deepEqual([bleekmiddel(1, 1, false).druppels, bleekmiddel(1, 1, false).ml], [10, 0.5]);
  assert.equal(bleekmiddel(3.785, 6, false).druppels, 8);
  assert.equal(bleekmiddel(3.785, 1, false).druppels, 38); // tabel: 40 (per quart gerekend)
  assert.equal(bleekmiddel(5, 5, false).druppels, 10); // tabel van de gids
  assert.equal(bleekmiddel(5, 1, false).druppels, 50);
  assert.equal(bleekmiddel(2, 5, true).druppels, 8); // troebel: dubbel
  assert.equal(bleekmiddel(0.1, 1, false).druppels, 1);
});
test('water: geen hoeveelheid buiten de bron', () => {
  for (const p of [0, 0.5, 2, 3, 4.9, 9.1, 12, NaN]) assert.equal(bleekmiddel(1, p, false), 'sterkte', String(p));
  for (const l of [0, -1, 20.1, NaN]) assert.equal(bleekmiddel(l, 5, false), 'volume');
  assert.equal(druppelsPerLiter(4), null);
});
test('water: regenwater is drinkbaar na behandelen', () => {
  const a = advies('regen', MIDDELEN);
  assert.deepEqual([a.oordeel, a.helderMaken, a.dubbel, a.methodes[0]], ['behandelen', true, false, 'koken']);
  assert.deepEqual(advies('regen', ['bleek']).methodes, ['bleek']);
  assert.deepEqual(advies('regen', []).methodes, []);
});
test('water: beslisboom', () => {
  for (const s of ['chemisch', 'straling', 'overstroming']) assert.deepEqual([advies(s, MIDDELEN).oordeel, advies(s, MIDDELEN).methodes], ['niet', []]);
  assert.deepEqual([advies('zwembad', MIDDELEN).oordeel, advies('zwembad', MIDDELEN).methodes], ['sanitair', []]);
  assert.deepEqual(advies('zout', ['bleek', 'filter']).methodes, []);
  assert.deepEqual(advies('zout', ['vuur']).methodes, ['distilleren']);
  assert.equal(advies('rivier', MIDDELEN).methodes[0], 'koken');
  assert.deepEqual(advies('rivier', ['filter']).methodes, ['filterAlleen']);
  assert.deepEqual(advies('rivier', ['filter', 'bleek']).methodes, ['filterEnOntsmetten', 'bleek']);
  assert.equal(advies('troebel', ['zon']).helderMaken, true);
  assert.equal(SOORTEN.length, 9);
  assert.deepEqual([kooktijd(0, false), kooktijd(3000, false), kooktijd(0, true), kooktijd(2500, true)], [5, 5, 1, 3]);
});

test('voedsel: behoefte volgens de EFSA-tabel', () => {
  bijna(GROEPEN.j18, ((11.2 + 10.8 + 10.7 + 10.5 + 9 + 8.7 + 8.6 + 8.5) / 8) * 238.83, 5);
  assert.ok(GROEPEN.j1 < GROEPEN.j4 && GROEPEN.j4 < GROEPEN.j10 && GROEPEN.j10 < GROEPEN.j14 && GROEPEN.j60 < GROEPEN.j18);
  assert.equal(behoefte({ j18: 2, zuigeling: 1 }, 'plan'), 4200);
});
test('voedsel: dagen, tekort en volgorde', () => {
  const r = voedsel({ j18: 1 }, [{ product: 'rijst', gram: 1000 }, { product: 'honing', gram: 500 }, { product: 'kaas', gram: 100 }], 14, 'plan');
  assert.equal(r.totaal, 3650 + 1520 + 356);
  bijna(r.dagen, 5526 / 2100);
  bijna(r.dagenKoud, 1876 / 2100);
  assert.equal(r.tekort, 14 * 2100 - 5526);
  assert.deepEqual(r.volgorde.map((x) => x.plaats), ['koelkast', 'houdbaar']);
  assert.equal(voedsel({}, [], 3, 'plan').dagen, 0);
  assert.equal(voedsel({ j18: 1 }, [{ product: 'eigen', gram: 200, kcal100: 500 }], 1, 'plan').totaal, 1000);
  assert.equal(new Set(PRODUCTEN.map((p) => p[0])).size, PRODUCTEN.length);
});

test('energie: capaciteit en looptijd', () => {
  bijna(nominaal({ soort: 'powerbank', capaciteit: 10000, aantal: 1 }), 37);
  bijna(nominaal({ soort: 'auto', capaciteit: 60, aantal: 1 }), 720);
  bijna(bruikbaar({ soort: 'auto', capaciteit: 60, aantal: 1 }), 306);
  bijna(nominaal({ soort: 'station', capaciteit: 500, aantal: 2 }), 1000);
  const e = energie([{ watt: 5, uren: 3, aantal: 2 }], [{ soort: 'powerbank', capaciteit: 20000, aantal: 1 }], 0);
  assert.equal(e.verbruik, 30);
  bijna(e.dagen, 62.9 / 30);
  assert.equal(energie([{ watt: 5, uren: 3, aantal: 2 }], [], 40).dagen, Infinity);
  assert.equal(energie([], [], 0).dagen, null);
  assert.equal(generatorUren(10, 0.5), 20);
  assert.equal(generatorUren(10, 0), 0);
});
test('energie: zon', () => {
  assert.equal(ZONNEPLEKKEN.length, 8);
  for (const p of ZONNEPLEKKEN) assert.ok(zonuren(p, 6) > 2 * zonuren(p, 12), p);
  bijna(zonPerDag(100, 'be', 12), 112.5);
  assert.ok(zonuren('frZuid', 12) > zonuren('frNoord', 12));
});

test('taalgids: elke taal volledig of bewust leeg, zonder dubbels', async () => {
  const { ZINNEN, TALEN_GIDS } = await import('../src/i18n/tools/taalgids/overzicht.ts');
  const sleutels = ZINNEN.map((z) => z.id);
  assert.equal(new Set(sleutels).size, sleutels.length);
  assert.ok(TALEN_GIDS.length >= 24);
  for (const t of TALEN_GIDS) {
    const d = JSON.parse(readFileSync(new URL(`../src/i18n/tools/taalgids/${t.code}.json`, import.meta.url), 'utf8'));
    assert.equal(d.status, 'na te lezen');
    assert.deepEqual(Object.keys(d.zinnen).filter((k) => !sleutels.includes(k)), [], t.code);
    const ontbreekt = sleutels.filter((k) => !d.zinnen[k]);
    assert.deepEqual(ontbreekt, d.weggelaten ?? [], t.code);
    const schrift = { ar: /\p{Script=Arabic}/u, fa: /\p{Script=Arabic}/u, uk: /\p{Script=Cyrillic}/u, ru: /\p{Script=Cyrillic}/u, bg: /\p{Script=Cyrillic}/u, el: /\p{Script=Greek}/u }[t.code] ?? /\p{Script=Latin}/u;
    for (const [k, z] of Object.entries(d.zinnen)) {
      assert.ok(schrift.test(z), `${t.code} ${k}: ${z}`);
      assert.equal(z, z.trim());
      if (ZINNEN.find((q) => q.id === k).janee) assert.match(z, /[?;؟]$/, `${t.code} ${k}`);
    }
    const waarden = Object.values(d.zinnen).map((z) => z.toLowerCase());
    const dubbel = waarden.filter((z, i) => waarden.indexOf(z) !== i);
    assert.ok(dubbel.length <= 1, `${t.code}: ${dubbel}`);
  }
});
