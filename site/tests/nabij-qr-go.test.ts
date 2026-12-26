// De startprogramma's hebben een eigen kleine QR-generator (launcher/qr.go). Beide moeten dezelfde vakjes
// geven; launcher/testdata/qr.json is de gedeelde referentie. Bijwerken: MAAK=1 node --test tests/nabij-qr-go.test.ts
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { qrMatrix } from '../src/lib/qr.ts';

const PAD = new URL('../../launcher/testdata/qr.json', import.meta.url);
const teksten = ['a', 'http://192.168.2.1:7272/app/nabij/', 'http://10.42.0.1:7272/app/nabij/', ...[14, 26, 42, 62, 84, 106, 122, 152, 180, 213].map((n) => 'http://'.padEnd(n, 'abc/'))];

test('zelfde QR-codes als het startprogramma', () => {
  const nu = teksten.map((tekst) => ({ tekst, rijen: qrMatrix(tekst, 'M', 0).map((r) => r.map(Number).join('')) }));
  if (process.env.MAAK) writeFileSync(PAD, JSON.stringify(nu, null, 1) + '\n');
  assert.deepEqual(JSON.parse(readFileSync(PAD, 'utf8')), nu);
});
