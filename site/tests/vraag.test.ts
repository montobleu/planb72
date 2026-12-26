// node --test tests/vraag.test.ts   (de meting op de evaluatieset vraagt eerst `npm run build`)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { afstand, splits, stam, woorden } from '../src/lib/vraag/taal.ts';
import { acutePaginas, isGevoelig, leesIndex, maakIndex, zoek, type Uitslag } from '../src/lib/vraag/index.ts';
import { getallen, keur, magSamenvatten } from '../src/lib/vraag/controle.ts';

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

test('een gewoon woord is geen tikfout van een vakwoord', { skip: !existsSync('dist/app/vraag/index.bin') && 'eerst npm run build' }, () => {
  const ix = leesIndex(new Uint8Array(readFileSync('dist/app/vraag/index.bin')));
  assert.ok(!zoek(ix, 'hoe blijf ik warm zonder verwarming').termen.has(stam('radio', 'nl'))); // zonder, zender
});

test('laag 2: getallen met eenheid', () => {
  assert.deepEqual(getallen('1.500 watt, twee liter, 4,0 °C en 12:30', 'nl'), [
    { getal: '1500', eenheid: 'w' }, { getal: '2', eenheid: 'l' }, { getal: '4', eenheid: 'graden' }, { getal: '12', eenheid: '' }, { getal: '30', eenheid: '' }]);
});

test('laag 2: de controle houdt onderbouwde zinnen en weert de rest', () => {
  const stukken = [{ titel: 'Drinkwater', kop: 'Hoeveel', tekst: 'Reken op 3 liter water per persoon per dag. Bewaar het water koel en donker.' }, { titel: 'Kaarsen', kop: 'Veilig', tekst: 'Laat kaarsen nooit onbewaakt branden. Zet ze op een vuurvast oppervlak.' }];
  const reden = (a: string) => { const o = keur(a, stukken, 'nl'); return o.goed ? 'goed' : o.reden; };
  assert.equal(reden('Reken op 3 liter water per persoon per dag [1]. Laat kaarsen nooit onbewaakt branden [2].'), 'goed');
  assert.equal(reden('Reken op drie liter water per persoon [1].'), 'goed');
  assert.match(reden('Voor 4 personen is dat 12 liter water per dag [1].'), /getal/);
  assert.match(reden('Reken op 3 dagen water per persoon [1].'), /getal/); // juiste getal, verkeerde eenheid
  assert.match(reden('Reken op 3 liter water per persoon per dag [2].'), /getal/); // verkeerde passage
  assert.match(reden('Bewaar het water koel en donker.'), /zonder verwijzing/);
  assert.match(reden('Bewaar het water koel [1]. Het blijft dan goed'), /zonder verwijzing/);
  assert.match(reden('Bewaar het water koel [7].'), /bestaat niet/);
  assert.match(reden('Bewaar het water koel [1]. Bewaar het water koel [1].'), /herhaling/);
  assert.match(reden('Koop filters bij een speciaalzaak voordat de crisis begint [1].'), /woorden/);
  assert.match(reden('NIET GEVONDEN'), /niet gevonden/);
  assert.match(reden('Neem bij koorts een pil met water [1].'), /gevoelig/);
  // Bekende grens, vastgelegd zodat niemand op de controle alleen vertrouwt: een omgekeerde betekenis met de juiste woorden komt erdoor.
  assert.equal(reden('Laat kaarsen onbewaakt branden op een vuurvast oppervlak [2].'), 'goed');
});

test('laag 2: nooit bij acute of gevoelige onderwerpen', () => {
  const u = (vrij: boolean, sterk = true) => ({ sterk, treffers: [{ pagina: { pad: 'gids/x', titel: 'X', vrij } }, { pagina: { pad: 'gids/y', titel: 'Y', vrij: true } }] }) as unknown as Uitslag;
  const water = [{ titel: 'Warmte', kop: 'Kleding', tekst: 'Draag lagen.' }, { titel: 'Warmte', kop: 'Kamer', tekst: 'Kies een kamer.' }];
  assert.deepEqual(magSamenvatten('hoe blijf ik warm', 'nl', u(true), water), [0, 1]);
  assert.equal(magSamenvatten('hoe blijf ik warm', 'nl', u(false), water), null);
  assert.equal(magSamenvatten('hoe blijf ik warm', 'nl', u(true, false), water), null);
  assert.equal(magSamenvatten('hij is bewusteloos', 'nl', u(true), water), null);
  assert.equal(magSamenvatten('is deze paddenstoel eetbaar', 'nl', u(true), water), null);
  assert.equal(magSamenvatten('hoe blijf ik warm', 'nl', u(true), [{ ...water[0], tekst: 'Pas op voor koolmonoxide.' }, water[1]]), null);
});

test('acuut: eerst het begin van de handelingen', { skip: !existsSync('dist/app/vraag/index.bin') && 'eerst npm run build' }, () => {
  for (const [taal, vraag, pagina, kop] of [['nl', 'hij bloedt heel hard', '03-', 'Wat doen'], ['fr', 'elle saigne beaucoup', '03-', 'Que faire'], ['de', 'starke Blutung am Arm', '03-', 'Was tun'], ['en', 'heavy bleeding from the arm', '03-', 'What to do'], ['nl', 'mijn vrouw is bewusteloos', '05-', 'Wat doen']] as const) {
    const ix = leesIndex(new Uint8Array(readFileSync(`dist/${taal === 'nl' ? '' : `${taal}/`}app/vraag/index.bin`)));
    const eerste = zoek(ix, vraag).treffers[0];
    assert.ok(eerste.pagina.pad.startsWith(`eerste-hulp/${pagina}`), `${vraag}: ${eerste.pagina.pad}`);
    const begin = ix.passages.find((x) => ix.paginas[x.pagina] === eerste.pagina && x.kop.startsWith(kop));
    assert.deepEqual(eerste.passage, begin, vraag);
  }
});

test('evaluatieset: top 3 minstens 90 % per taal', { skip: !existsSync('dist/app/gids') && 'eerst npm run build' }, async () => {
  const { meet } = await import('./vraag/meet.mjs');
  for (const [taal, r] of Object.entries(await meet()) as [string, Record<string, { top3: number; aantal: number; sterk: number }>][]) {
    const { top3, aantal } = r.afstellen;
    assert.ok(top3 / aantal >= 0.9, `${taal}: ${top3} van ${aantal}`);
  }
});
