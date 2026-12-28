// Scripts rond de bijdragen: geschiedenis uit git, publiceren, uitnodigen en de kopie narekenen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { versiesUitGit } from '../../scripts/geschiedenis-vullen.mjs';
import { commitBericht, gevaarlijk, maakPlan, plekInBestand } from '../../scripts/bijdragen-ophalen.mjs';
import { maakUitnodiging } from '../../scripts/beheerder-uitnodigen.mjs';
import { rekenNa } from '../../scripts/logboek-exporteren.mjs';
import { opties, q } from '../../scripts/bijdragen/d1.mjs';
import { maakVersie, sha256 } from '../../public/bijdragen/keten.js';

const bestand = (tekst: string, titel = 'Water') => `---\ntitel: ${titel}\nkort: "Kort."\nstatus: concept\ndatum: "2026-12-01"\n---\n${tekst}\n`;
const BASIS = bestand('## Een\n\nEerste alinea met 20 liter.\n\n## Twee\n\nTweede alinea.');

test('geschiedenis: volgt hernoemingen, niet kopieën', () => {
  const log = ['\u0001c3\u00022026-03-01T10:00:00+01:00\u0002Drie\n\nM\tb.md\n', '\u0001c2\u00022026-02-01T10:00:00+01:00\u0002Twee\n\nR090\ta.md\tb.md\nC100\tx.md\ty.md\n', '\u0001c1\u00022026-01-01T10:00:00+01:00\u0002Een\n\nA\ta.md\nA\tx.md\n'].join('');
  const r = versiesUitGit(['b.md', 'y.md', 'x.md'], () => log);
  assert.deepEqual(r.get('b.md')!.map((v: any) => [v.commit, v.pad]), [['c1', 'a.md'], ['c2', 'b.md'], ['c3', 'b.md']]);
  assert.deepEqual(r.get('y.md')!.map((v: any) => v.commit), ['c2']);
  assert.equal(r.get('x.md')![0].tijd, '2026-01-01T09:00:00.000Z');
});

test('publiceren: schrijft over een ongewijzigd bestand en voegt samen met een wijziging in git', () => {
  const nieuw = BASIS.replace('20 liter', '25 liter');
  const v = { id: 5, tekst: 'gidsen/water', nr: 2, inhoud: nieuw, basis: BASIS };
  const gewoon = maakPlan([v], () => BASIS, () => [BASIS]);
  assert.deepEqual(gewoon.fouten, []);
  assert.equal(gewoon.stappen[0].inhoud, nieuw);
  const samen = maakPlan([v], () => BASIS.replace('Tweede alinea.', 'Tweede alinea, herschreven.'), () => [BASIS]);
  assert.match(samen.stappen[0].inhoud, /25 liter[^]*herschreven/);
  const botsing = maakPlan([v], () => BASIS.replace('20 liter', '30 liter'), () => [BASIS]);
  assert.equal(botsing.stappen.length, 0);
  assert.match(botsing.fouten[0], /botst/);
  assert.equal(maakPlan([v], () => nieuw, () => [BASIS]).stappen[0].leeg, true);
  assert.match(maakPlan([v], () => null, () => []).fouten[0], /bestaat niet meer/);
});

test('publiceren: HTML en vreemde links die niet uit git komen, houden een tekst tegen', () => {
  const svg = '<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>';
  assert.deepEqual(gevaarlijk(bestand(`Tekst\n\n${svg}`), [bestand(`Oud\n\n${svg}`)]), []);
  assert.ok(gevaarlijk(bestand(`Tekst\n\n${svg}`), [BASIS]).length >= 1);
  assert.equal(gevaarlijk(bestand('Een <img src=x onerror=alert(1)> beeld'), [BASIS]).length, 1);
  assert.equal(gevaarlijk(bestand('[klik](javascript:alert(1)) en [x](//kwaad.example)'), [BASIS]).length, 2);
  assert.equal(gevaarlijk(bestand('[klik][a]\n\n[a]: data:text/html,x'), [BASIS]).length, 1);
});

test('commitbericht: schuilnaam en nummer, nooit de motivatie', () => {
  const b = commitBericht({ tekst: 'gidsen/water', nr: 3, herkomst: 'voorstel', voorstel: 12, auteur: 'x', auteur_naam: 'Linde', aanvaard_door: 'y', aanvaard_naam: null, nakijkers: ['Berk'], hash: 'abc', toelichting: 'Closes #1' });
  assert.match(b, /^gidsen\/water: verbetering van Linde \(voorstel 12\)\n\nVersie 3, aanvaard door verwijderde gebruiker, nagekeken door Berk\./);
  assert.doesNotMatch(b, /Closes/);
});

test('uitnodiging: alleen de hash gaat naar de databank, 24 uur geldig', async () => {
  const { link, rij } = await maakUitnodiging('https://beheer.example/iets', 'beheerder', 0);
  const code = new URL(link).hash.slice('#uitnodiging='.length);
  assert.ok(link.startsWith('https://beheer.example/bijdragen/aanmelden/#uitnodiging='));
  assert.ok(!JSON.stringify(rij).includes(code) && rij.hash === await sha256(code), 'alleen de hash');
  assert.equal(rij.verloopt, '1970-01-02T00:00:00.000Z');
  await assert.rejects(maakUitnodiging('http://beheer.example', 'beheerder'));
  await assert.rejects(maakUitnodiging('https://beheer.example', 'baas'));
});

test('kopie: een gewijzigde tekst of ontbrekend einde valt op', async () => {
  const a = await maakVersie({ tekst: 'gidsen/water', nr: 1, inhoud: 'een', herkomst: 'git', tijd: '2026-01-01T00:00:00.000Z' });
  const b = await maakVersie({ tekst: 'gidsen/water', nr: 2, inhoud: 'twee', herkomst: 'git', tijd: '2026-01-02T00:00:00.000Z', vorige_hash: a.hash });
  assert.deepEqual(await rekenNa({ logboek: [], versies: [b, a], volledig: true }), []);
  assert.ok((await rekenNa({ logboek: [], versies: [{ ...a, inhoud: 'anders' }, b], volledig: true })).length);
  assert.ok((await rekenNa({ logboek: [], versies: [a, b], volledig: false })).length);
});

test('opties en SQL: kiezen tussen lokaal en echt is verplicht, aanhalingstekens zijn veilig', () => {
  assert.throws(() => opties([], []), /Kies --remote/);
  assert.throws(() => opties([], ['--local', '--remote']), /Kies --remote/);
  assert.deepEqual(opties(['proef'], ['--local', '--proef', '--config', 'x']), { local: true, proef: true, config: 'x' });
  assert.equal(q("d'avond"), "'d''avond'");
});

test('elk scherm en elke foutcode heeft tekst in vier talen', async () => {
  const { W } = await import('../../public/bijdragen/woorden.js');
  for (const [k, v] of Object.entries(W) as [string, string[]][]) assert.ok(v.length === 4 && v.every(Boolean), k);
  const bron = ['account', 'beheer', 'claude', 'voorstellen', 'index', 'db'].map((f) => readFileSync(new URL(`../../worker/bijdragen/${f}.js`, import.meta.url), 'utf8')).join('\n');
  const codes = new Set([...bron.matchAll(/\b[45]\d\d, (?:ik \? )?'([a-z_]+)'/g)].map((m) => m[1]));
  assert.ok(codes.size > 25);
  for (const c of codes) assert.ok(W[`fout_${c}`], `fout_${c}`);
  const tekst = readFileSync(new URL('../../public/bijdragen/tekst.js', import.meta.url), 'utf8');
  for (const m of tekst.matchAll(/code: '([a-z_]+)'/g)) assert.ok(W[`bev_${m[1]}`], `bev_${m[1]}`);
  const schermen = ['account', 'app', 'beheer', 'bewerken', 'gemeen', 'geschiedenis', 'passkey', 'schermen', 'vergelijking', 'voorstel'].map((f) => readFileSync(new URL(`../../public/bijdragen/${f}.js`, import.meta.url), 'utf8')).join('\n');
  for (const m of schermen.matchAll(/\bt\('([a-z_0-9]+)'(?! \+)/g)) assert.ok(W[m[1]], m[1]);
});

test('ophalen: een plek wordt een item dat de pijplijn aanvaardt', async () => {
  const { leegPlek, schrijfPlek } = await import('../../public/bijdragen/plek.js');
  const kaart = schrijfPlek({ land: 'be', laag: 'apotheken', id: 'node/1', status: 'open', naam: 'Een', soort: 'apotheek', adres: 'Dorp 1', lat: 51, lon: 5, telefoon: '011 11 11 11', herkomst: 'officieel' });
  const nieuw = schrijfPlek({ ...JSON.parse(kaart), telefoon: '011 22 22 22' });
  const v = { tekst: 'plekken/be/apotheken/node/1', nr: 2, tijd: '2026-12-01T10:00:00.000Z', kaart, basis: kaart, inhoud: nieuw, bron: 'website: https://een.example/', auteur: null, nakijkers: ['Berk', 'Eik'] };
  const { bestand, fouten } = plekInBestand(null, v);
  assert.deepEqual(fouten, []);
  const [item] = bestand.items;
  assert.deepEqual([item.actie, item.doel, item.velden, item.was], ['corrigeren', 'node/1', { telefoon: '011 22 22 22' }, { telefoon: '011 11 11 11' }]);
  assert.deepEqual([item.ingediend_door, item.nagekeken_door, item.datum], ['iemand zonder account', 'Berk, Eik', '2026-12-01']);
  // Dezelfde versie nog eens geeft hetzelfde; terug naar de kaart haalt het item weg.
  assert.deepEqual(plekInBestand(bestand, v).bestand, bestand);
  assert.equal(plekInBestand(bestand, { ...v, nr: 3, basis: nieuw, inhoud: kaart, bron: null, nakijkers: [], auteur: 'a', auteur_naam: 'Eik' }).bestand.items.length, 0);
  // Een inhoud met de id van een andere plek komt er niet in.
  assert.equal(plekInBestand(null, { ...v, inhoud: schrijfPlek({ ...JSON.parse(nieuw), id: 'node/2' }) }).fouten.length, 1);
  const leeg = schrijfPlek(leegPlek('be', 'aed', 'eigen:be-aed-abcd2345'));
  const toe = plekInBestand(null, { ...v, tekst: 'plekken/be/aed/eigen:be-aed-abcd2345', kaart: leeg, basis: leeg, inhoud: schrijfPlek({ ...JSON.parse(leeg), status: 'open', soort: 'AED', lat: 51, lon: 5 }) });
  assert.deepEqual([toe.fouten, toe.bestand.items[0].actie, toe.bestand.items[0].id], [[], 'toevoegen', 'be-aed-abcd2345']);
});
