// node --test tests/vraag.test.ts   (de meting op de evaluatieset vraagt eerst `npm run build`)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { afstand, splits, stam, woorden } from '../src/lib/vraag/taal.ts';
import { acutePaginas, isGevoelig, leesIndex, maakIndex, zoek } from '../src/lib/vraag/index.ts';

test('woorden: accenten, apostrof, getallen', () => {
  assert.deepEqual(woorden("L'eau du café à 1,5 km"), ['l', 'eau', 'du', 'cafe', 'a', '1,5', 'km']);
  assert.deepEqual(woorden('BE-Alert, foto’s'), ['bealert', 'foto', 's']);
});

test('stam: vormen van hetzelfde woord vallen samen', () => {
  const zelfde: [Parameters<typeof stam>[1], string[]][] = [
    ['nl', ['raam', 'ramen']], ['nl', ['huis', 'huizen']], ['nl', ['boom', 'bomen']], ['nl', ['bom', 'bommen']], ['nl', ['bloed', 'bloedt', 'bloeden']], ['nl', ['kaars', 'kaarsen']],
    ['fr', ['evacuer', 'evacuation']], ['fr', ['saigne', 'saigner', 'saignement']], ['de', ['kerze', 'kerzen']], ['en', ['bleed', 'bleeding', 'bleeds']], ['en', ['battery', 'batteries']],
  ];
  for (const [taal, vormen] of zelfde) assert.equal(new Set(vormen.map((v) => stam(v, taal))).size, 1, `${taal} ${vormen}: ${vormen.map((v) => stam(v, taal))}`);
  assert.notEqual(stam('boom', 'nl'), stam('bom', 'nl'));
  assert.notEqual(stam('courant', 'fr'), stam('cours', 'fr'));
});

test('samenstellingen en tikfouten', () => {
  const bekend = new Set(['drink', 'water', 'stroom', 'onderbreking', 'brand', 'wonde']);
  assert.deepEqual(splits('drinkwater', (w) => bekend.has(w)), ['drink', 'water']);
  assert.deepEqual(splits('stroomonderbreking', (w) => bekend.has(w)), ['stroom', 'onderbreking']);
  assert.equal(splits('kompas', (w) => bekend.has(w)), null);
  assert.equal(afstand('stroom', 'storom', 2), 1);
  assert.equal(afstand('stroom', 'water', 1), 2);
});

test('acute woorden wijzen naar de juiste pagina', () => {
  const gevallen: [string, Parameters<typeof stam>[1], string][] = [
    ['mijn man is bewusteloos', 'nl', '05-'], ['ze ademt niet meer', 'nl', '02-'], ['hij bloedt heel hard', 'nl', '03-'], ['baby stikt', 'nl', '04-'], ['kind heeft bleekwater gedronken', 'nl', '12-'],
    ['il ne respire plus', 'fr', '02-'], ['elle est inconsciente', 'fr', '05-'], ["mon bébé s'étouffe", 'fr', '04-'],
    ['er ist bewusstlos', 'de', '05-'], ['sie atmet nicht', 'de', '02-'], ['starke Blutung am Arm', 'de', '03-'],
    ["she isn't breathing", 'en', '02-'], ['he is choking', 'en', '04-'], ['heavy bleeding', 'en', '03-'], ['my son is unconscious', 'en', '05-'],
  ];
  for (const [vraag, taal, begin] of gevallen) assert.ok(acutePaginas(vraag, taal)[0]?.startsWith(`eerste-hulp/${begin}`), `${vraag}: ${acutePaginas(vraag, taal)}`);
  assert.deepEqual(acutePaginas('hoeveel water heb ik nodig', 'nl'), []);
});

test('gevoelige onderwerpen krijgen nooit een samenvatting', () => {
  const ja: [string, Parameters<typeof stam>[1]][] = [
    ['hoeveel pillen mag ik nemen', 'nl'], ['is deze paddenstoel eetbaar', 'nl'], ['jodiumtabletten', 'nl'], ['hoeveel bleekwater per liter', 'nl'], ['schotwond verbinden', 'nl'], ['wat doet straling', 'nl'], ['co-melder', 'nl'],
    ['dose de paracétamol', 'fr'], ['champignon comestible', 'fr'], ['retombées', 'fr'], ['Pilze sammeln', 'de'], ['Rauchvergiftung', 'de'], ['Jodtabletten', 'de'], ['are these berries edible', 'en'], ['bleach in water', 'en'], ['radiation', 'en'],
  ];
  for (const [t, taal] of ja) assert.ok(isGevoelig(t, taal), `${taal}: ${t}`);
  for (const [t, taal] of [['hoeveel water in huis', 'nl'], ['radio zonder stroom', 'nl'], ['où est le nord', 'fr'], ['Kerzen sicher verwenden', 'de'], ['find north', 'en']] as const) assert.ok(!isGevoelig(t, taal), `${taal}: ${t}`);
});

test('index: bouwen, lezen en zoeken geven dezelfde plaatsen terug', () => {
  const paginas = [{ pad: 'gids/water', titel: 'Drinkwater', vrij: true }, { pad: 'gids/licht', titel: 'Licht en energie', vrij: true }];
  const ix = leesIndex(maakIndex('nl', paginas, [
    { pagina: 0, anker: 'koken', kop: 'Water koken', begin: 2, aantal: 1, tekst: 'Kook het water een minuut.' },
    { pagina: 0, anker: 'koken', kop: 'Water koken', begin: 3, aantal: 2, tekst: 'Laat het daarna afkoelen in een schone fles.' },
    { pagina: 1, anker: 'kaarsen', kop: 'Kaarsen', begin: 1, aantal: 1, tekst: 'Zet kaarsen op een vuurvast oppervlak.' },
  ]));
  assert.equal(ix.passages.length, 3);
  const u = zoek(ix, 'hoe lang water koken');
  assert.deepEqual(u.treffers[0].passage, { pagina: 0, anker: 'koken', kop: 'Water koken', begin: 2, aantal: 1 });
  assert.equal(zoek(ix, 'kaarzen').treffers[0].pagina.pad, 'gids/licht');
  assert.equal(zoek(ix, 'voetbaluitslagen').sterk, false);
  assert.equal(zoek(ix, '').treffers.length, 0);
});

test('evaluatieset: top 3 minstens 90 % per taal', { skip: !existsSync('dist/app/gids') && 'eerst npm run build' }, async () => {
  const { meet } = await import('./vraag/meet.mjs');
  for (const [taal, r] of Object.entries(await meet()) as [string, Record<string, { top3: number; aantal: number; sterk: number }>][]) {
    const { top3, aantal } = r.afstellen;
    assert.ok(top3 / aantal >= 0.9, `${taal}: ${top3} van ${aantal}`);
  }
});
