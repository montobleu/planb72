// @ts-nocheck: draait met node --test; de types van node zitten niet in dit project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../src/lib/selectie.ts';

const cat = JSON.parse(readFileSync(new URL('../public/data/catalogus.json', import.meta.url), 'utf8')) as S.Catalogus;

test('satelliet en hoogte: standaard uit, per land te kiezen, mee in de link', () => {
  let k = S.nieuweKeuze(cat, 'be', 'eigen', 'nl');
  assert.ok(!S.blokkenVoor(cat, k).some((b) => b.soort === 'satelliet' || b.soort === 'hoogte'));
  k = S.wijzigLand(k, 'be', { satelliet: true, hoogte: true });
  const ids = S.blokkenVoor(cat, k).map((b) => b.id);
  assert.ok(ids.includes('satelliet-be') && ids.includes('hoogte-be'));
  const terug = S.uitLink(cat, S.naarLink(k))!;
  assert.deepEqual(terug, k);
});

test('een oudere link of bewaarde keuze zonder de nieuwe onderdelen blijft geldig', () => {
  const k = S.uitLink(cat, '#eigen=be&voorstel=eigen&land=be_standaard_lagen.routes&talen=nl')!;
  assert.deepEqual(k.landen[0], { code: 'be', detail: 'standaard', lagen: true, routes: true, satelliet: false, hoogte: false });
});

test('alles: ook satelliet en hoogte waar ze bestaan', () => {
  const k = S.nieuweKeuze(cat, 'be', 'alles', 'nl');
  assert.ok(k.landen.find((l) => l.code === 'be')!.satelliet);
});

test('eigen land: de tijdzone gaat voor op de taalinstelling, een eerdere keuze voor op alles', () => {
  const cat = { landen: ['be', 'nl', 'fr', 'de', 'lu'].map((code) => ({ code })) } as unknown as S.Catalogus;
  const raad = (o: Parameters<typeof S.raadEigenLand>[1]) => S.raadEigenLand(cat, o).land;
  assert.equal(raad({ toesteltalen: ['nl-NL'], paginataal: 'nl', tijdzone: 'Europe/Brussels' }), 'be');
  assert.equal(raad({ toesteltalen: ['nl-NL'], paginataal: 'nl', tijdzone: 'Europe/London' }), 'nl');
  assert.equal(raad({ toesteltalen: ['nl'], paginataal: 'nl' }), 'be');
  assert.equal(raad({ opgeslagen: ['fr'], tijdzone: 'Europe/Brussels' }), 'fr');
});
