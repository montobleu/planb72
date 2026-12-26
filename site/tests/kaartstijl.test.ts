// @ts-nocheck: draait met node --test; de types van node zitten niet in dit project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beeldLagen, pakketLagen, smaakVan } from '../src/lib/kaartstijl.ts';

const helder = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [x, y] = [helder(a), helder(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('namen: minstens 7 op 1 tegenover de grond en de eigen rand, donker en licht', () => {
  for (const licht of [false, true]) {
    const f = smaakVan(licht);
    for (const [tekst, rand] of [[f.roads_label_minor, f.roads_label_minor_halo], [f.roads_label_major, f.roads_label_major_halo], [f.city_label, f.city_label_halo], [f.subplace_label, f.subplace_label_halo]]) {
      assert.ok(contrast(tekst, rand) >= 7, `${tekst} op ${rand}`);
      if (!licht) assert.ok(contrast(tekst, f.earth) >= 7, `${tekst} op de grond`);
    }
  }
});

test('wegen op de donkere kaart: minstens 3 op 1 tegenover de grond', () => {
  const f = smaakVan(false);
  for (const k of ['other', 'minor_a', 'minor_b', 'minor_service', 'link', 'major', 'highway'] as const) assert.ok(contrast(f[k], f.earth) >= 3, `${k}: ${contrast(f[k], f.earth).toFixed(2)}`);
});

test('lagen dragen het pakket in hun id en hebben geen achtergrond', () => {
  const l = pakketLagen('be-z12', false, 'nl');
  assert.ok(l.length > 50 && l.every((x) => x.id.startsWith('be-z12-') && x.type !== 'background'));
  const b = beeldLagen('be-z12', 'nl');
  assert.ok(b.every((x) => x.id.startsWith('be-z12-beeld-') && (x.type === 'symbol' || x.type === 'line')));
});
