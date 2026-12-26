// QR-generator tegen een onafhankelijke lezer (pakket qr, module decode.js) en tegen kenmerken uit de norm.
// Draaien: node --test tests/qr.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import decodeQR from 'qr/decode.js';
import { qrMatrix, qrPast, qrSvg, type QrNiveau } from '../src/lib/qr.ts';

/** Matrix als RGBA-beeld met witte rand. */
function beeld(m: boolean[][], schaal = 4, rand = 4) {
  const maat = (m.length + 2 * rand) * schaal;
  const data = new Uint8ClampedArray(maat * maat * 4).fill(255);
  m.forEach((rij, y) => rij.forEach((zwart, x) => {
    if (!zwart) return;
    for (let dy = 0; dy < schaal; dy++) for (let dx = 0; dx < schaal; dx++) {
      const p = (((y + rand) * schaal + dy) * maat + (x + rand) * schaal + dx) * 4;
      data[p] = data[p + 1] = data[p + 2] = 0;
    }
  }));
  return { width: maat, height: maat, data };
}
const lees = (m: boolean[][], schaal?: number) => decodeQR(beeld(m, schaal), { timeLimit: 5000 });
const versie = (m: boolean[][]) => (m.length - 17) / 4;

/** Vaste reeks "willekeurige" tekens, zodat een fout herhaalbaar is. */
function reeks(n: number, tekens: string) {
  let s = 12345, uit = '';
  for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; uit += tekens[(s >> 8) % tekens.length]; }
  return uit;
}

test('gewone teksten, adressen en tekens buiten ASCII', () => {
  for (const t of [
    'a', 'PlanB72', 'http://192.168.137.1:7272/app/nabij/', 'Père Noël, Straße 5, 21 °C, €', 'Помощь нужна', '0123456789', 'HELLO WORLD',
    'geo:51.05000,3.72000', 'regel 1\nregel 2', '007', 'A', '🙂',
  ]) for (const n of ['L', 'M', 'Q', 'H'] as QrNiveau[]) assert.equal(lees(qrMatrix(t, n)), t, `${t} (${n})`);
});

test('alle veertig versies, op elk niveau', () => {
  const gezien = new Set<string>();
  // Bytecapaciteit per niveau bij versie 40 volgens de norm.
  const max = { L: 2953, M: 2331, Q: 1663, H: 1273 };
  for (const n of ['L', 'M', 'Q', 'H'] as QrNiveau[]) {
    for (let v = 1; v <= 40; v++) {
      let laag = 1, hoog = max[n];
      while (laag < hoog) { // langste tekst die nog in versie v past
        const mid = Math.ceil((laag + hoog) / 2);
        const t = 'x'.repeat(mid);
        if (versie(qrMatrix(t, n, 0)) <= v) laag = mid; else hoog = mid - 1;
      }
      const t = reeks(laag, 'abcdefghijklmnopqrstuvwxyz ,.0123456789');
      const m = qrMatrix(t, n, v % 8);
      assert.equal(versie(m), v);
      assert.equal(lees(m, 3), t, `versie ${v} niveau ${n}`);
      gezien.add(`${v}${n}`);
    }
  }
  assert.equal(gezien.size, 160);
});

test('capaciteit klopt met de tabel in de norm', () => {
  assert.ok(qrPast('x'.repeat(2953), 'L') && !qrPast('x'.repeat(2954), 'L'));
  assert.ok(qrPast('x'.repeat(2331), 'M') && !qrPast('x'.repeat(2332), 'M'));
  assert.ok(qrPast('x'.repeat(1273), 'H') && !qrPast('x'.repeat(1274), 'H'));
  assert.ok(qrPast('A'.repeat(4296), 'L') && !qrPast('A'.repeat(4297), 'L'));
  assert.ok(qrPast('1'.repeat(7089), 'L') && !qrPast('1'.repeat(7090), 'L'));
  assert.equal(versie(qrMatrix('x'.repeat(14), 'M')), 1);
  assert.equal(versie(qrMatrix('x'.repeat(15), 'M')), 2);
  assert.throws(() => qrMatrix('x'.repeat(2954), 'L'), RangeError);
});

test('elk masker is leesbaar en de foutcorrectie werkt', () => {
  const t = 'Verzamelpunt sporthal, 14.30 uur';
  for (let k = 0; k < 8; k++) assert.equal(lees(qrMatrix(t, 'M', k)), t);
  const m = qrMatrix(t, 'H');
  for (let i = 0; i < 4; i++) m[12 + i][13] = !m[12 + i][13]; // beschadigde vakjes
  assert.equal(lees(m), t);
});

test('SVG: rand, titel en ontsnapping', () => {
  const svg = qrSvg('test', { titel: '<img onerror="x">&', klasse: 'qr' });
  assert.match(svg, /^<svg [^>]*viewBox="0 0 29 29"/);
  assert.ok(!svg.includes('<img'));
  assert.match(svg, /role="img" aria-label="&#60;img/);
  assert.match(qrSvg('test'), /aria-hidden="true"/);
  // Terug te lezen uit het pad zelf.
  const m = Array.from({ length: 21 }, () => new Array<boolean>(21).fill(false));
  for (const [, x, y, b] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) for (let i = 0; i < Number(b); i++) m[Number(y) - 4][Number(x) - 4 + i] = true;
  assert.equal(lees(m), 'test');
});
