// Plekken op de kaart: de zuivere functies, de keten van voorstel tot versie, en de migratie.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { Bezoeker, KAART, maakOmgeving } from './hulp.ts';
import { controleerLogboek, controleerVersies } from '../../worker/bijdragen/keten.js';
import { zoekPunt } from '../../worker/bijdragen/plekken.js';
import { controleerPlek, leegPlek, leesBron, leesPlek, maakItem, ontleedPlekId, pasToe, schrijfBron, schrijfPlek, schrijfUren, vanPunt, veldenVan, voegSamen, zetItem } from '../../public/bijdragen/plek.js';

const is = (r: any, status: number, code?: string) => { assert.equal(r.status, status, JSON.stringify(r.data)); if (code) assert.equal(r.data.fout, code); return r.data; };
const punt = (p: any = {}) => vanPunt('be', 'apotheken', { geometry: { coordinates: [5.29693, 51.06119] }, properties: { id: 'node/1', naam: 'Apotheek Een', soort: 'apotheek', adres: 'Dorpsstraat 1', ...p } });
const codes = (l: any[]) => l.map((x) => x.code);
const BBOX = [2.54, 49.49, 6.41, 51.51];

test('id van een plek', () => {
  assert.deepEqual(ontleedPlekId('plekken/be/apotheken/node/123'), { land: 'be', laag: 'apotheken', sleutel: 'node/123' });
  assert.equal(ontleedPlekId('plekken/be/aed/be-bxl-stad-aed:Rue X 5')?.sleutel, 'be-bxl-stad-aed:Rue X 5');
  for (const x of ['plekken/be/nucleair/node/1', 'plekken/BE/aed/node/1', 'plekken/be/aed/', 'plekken/be/aed/<b>', 'gidsen/water', 'plekken/be/constructor/x']) assert.equal(ontleedPlekId(x), null, x);
});

test('openingsuren: gewone schrijfwijze wordt die van de kaart, twijfel blijft staan', () => {
  for (const [taal, van, naar] of [
    ['nl', 'ma-vr 9u-12u30, 13u-18u; za 9-12', 'Mo-Fr 09:00-12:30,13:00-18:00; Sa 09:00-12:00'], ['nl', 'maandag tot vrijdag 8.30 - 17 uur', 'Mo-Fr 08:30-17:00'],
    ['nl', 'ma-vr 9u-18u, za 9u-12u', 'Mo-Fr 09:00-18:00; Sa 09:00-12:00'], ['nl', 'zo gesloten', 'Su off'],
    ['fr', 'lu-ve 9h-18h30; di fermé', 'Mo-Fr 09:00-18:30; Su off'], ['de', 'Mo-Fr 8-18 Uhr; Sa 9:00-13:00', 'Mo-Fr 08:00-18:00; Sa 09:00-13:00'], ['en', 'Mon-Fri 9:00-17:30', 'Mo-Fr 09:00-17:30'],
    ['nl', '24/7', '24/7'], ['nl', '24u/7', '24/7'], ['nl', 'Mo-Fr 09:00-18:00', 'Mo-Fr 09:00-18:00'],
    ['nl', 'op afspraak', 'op afspraak'], ['nl', 'ma-vr 9u-99u', 'ma-vr 9u-99u'], ['nl', '', ''],
  ]) assert.equal(schrijfUren(van, taal), naar, van);
});

test('controle: wat een voorstel tegenhoudt en wat de nakijker ziet', () => {
  const oud = punt(), c = (v: any, bron = 'website: https://apotheek.example/uren', o = oud) => controleerPlek({ oud: o, nieuw: pasToe(o, v), bron, bbox: BBOX });
  assert.deepEqual(c({ openingsuren: 'Mo-Fr 09:00-18:00' }), { fouten: [], opmerkingen: [] });
  assert.deepEqual(codes(c({}).fouten), ['geen_wijziging']);
  assert.deepEqual(codes(c({ naam: ' ' }).fouten), ['naam_nodig']);
  assert.deepEqual(codes(c({ naam: '<b>x' }).fouten), ['html']);
  assert.deepEqual(codes(c({ naam: 'a\u202eb' }).fouten), ['verborgen_tekens']);
  assert.deepEqual(codes(c({ naam: 'x'.repeat(121) }).fouten), ['te_lang']);
  assert.deepEqual(codes(c({ soort: 'café' }).fouten), ['soort_nodig']);
  assert.deepEqual(codes(c({ telefoon: 'bel mij' }).fouten), ['telefoon_fout']);
  assert.deepEqual(codes(c({ lat: 40, lon: 5 }).fouten), ['punt_buiten']);
  assert.deepEqual(codes(c({ lat: 'x', lon: 5 }).fouten), ['punt_nodig']);
  assert.deepEqual(codes(c({ naam: 'Nieuw' }, '').fouten), ['geen_bron']);
  assert.deepEqual(codes(c({ naam: 'Nieuw' }, 'website: gewoon').fouten), ['bron_adres']);
  assert.deepEqual(c({ lat: 51.07, lon: 5.3 }).opmerkingen.map((x) => [x.code, x.ernst]), [['punt_verplaatst', 'hoog']]);
  assert.deepEqual(codes(c({ status: 'gesloten', naam: 'genegeerd' }).opmerkingen), ['plek_gesloten']);
  assert.deepEqual(codes(c({ naam: 'X' }, undefined, punt({ betrouwbaarheid: 'officieel' })).opmerkingen), ['plek_officieel']);
  // Een oude naam die niet aan de regels voldoet, houdt een andere verbetering niet tegen.
  assert.deepEqual(c({ openingsuren: '24/7' }, undefined, punt({ naam: '', soort: 'pharmacy' })).fouten, []);
  // Een nieuwe plek: alles nodig, behalve naam en adres bij drinkwater en AED.
  assert.deepEqual(codes(c({ soort: '' }, undefined, leegPlek('be', 'apotheken', 'nieuw')).fouten), ['naam_nodig', 'adres_nodig', 'soort_nodig', 'punt_nodig']);
  assert.deepEqual(c({ soort: 'waterkraan', lat: 51, lon: 5 }, undefined, leegPlek('be', 'drinkwater', 'nieuw')).fouten, []);
});

test('samenvoegen: andere velden samen, hetzelfde veld is een conflict', () => {
  const b = punt(), a = { ...b, naam: 'A' }, h = { ...b, telefoon: '+32 11 22 33 44' };
  assert.deepEqual(voegSamen(b, a, h), { plek: { ...b, naam: 'A', telefoon: h.telefoon }, conflicten: [] });
  assert.deepEqual(voegSamen(b, a, { ...b, naam: 'B' }).conflicten, [{ veld: 'naam', basis: 'Apotheek Een', a: 'A', b: 'B' }]);
  assert.deepEqual(voegSamen(b, a, a).conflicten, []);
  const v = voegSamen(b, { ...b, lat: 51, lon: 5 }, { ...b, naam: 'B' });
  assert.deepEqual([v.plek.lat, v.plek.naam], [51, 'B']);
});

test('omzetten naar data/eigen', () => {
  const kaart = punt(), m = { sleutel: 'abc123abc123', bron: schrijfBron('website', ' https://a.example/x '), datum: '2026-12-28', ingediend_door: 'Anjer', nagekeken_door: 'Beuk en Ceder' };
  assert.deepEqual(leesBron(m.bron), { soort: 'website', tekst: 'https://a.example/x' });
  const wie = { bron: { soort: 'website', url: 'https://a.example/x' }, datum: m.datum, ingediend_door: 'Anjer', nagekeken_door: 'Beuk en Ceder' };
  assert.deepEqual(maakItem(kaart, { ...kaart, telefoon: '+32 1', lat: 51 }, m), {
    actie: 'corrigeren', id: 'be-apotheken-abc123abc123', doel: 'node/1', lat: 51, lon: 5.29693, velden: { telefoon: '+32 1' }, was: { punt: '51.06119, 5.29693', telefoon: '' }, ...wie,
  });
  assert.equal(maakItem(kaart, kaart, m), null);
  assert.equal(maakItem(kaart, { ...kaart, status: 'gesloten' }, m)?.actie, 'gesloten');
  const leeg = leegPlek('be', 'apotheken', 'eigen:be-apotheken-aaaaaaaa');
  const nieuw = pasToe(leeg, { naam: 'N', adres: 'A 1', soort: 'apotheek', lat: 51, lon: 5, openingsuren: '24/7' });
  assert.deepEqual(maakItem(leeg, nieuw, m), { actie: 'toevoegen', id: 'be-apotheken-aaaaaaaa', naam: 'N', adres: 'A 1', lat: 51, lon: 5, soort: 'apotheek', velden: { openingsuren: '24/7' }, ...wie });
  const b1 = zetItem({ items: [{ id: 'x' }] }, { id: 'y', a: 1 }, 'y');
  assert.deepEqual(zetItem(b1, { id: 'x', b: 2 }, 'x').items, [{ id: 'x', b: 2 }, { id: 'y', a: 1 }]);
  assert.deepEqual(zetItem(b1, null, 'x').items, [{ id: 'y', a: 1 }]);
});

test('één punt uit een kaartlaag halen', () => {
  const s = '{"type":"FeatureCollection","features":[' + ['node/11', 'node/1', 'way/2'].map((id) => `{"type":"Feature","geometry":{"type":"Point","coordinates":[5,51]},"properties":{"id":"${id}","naam":"x},{y"}}`).join(',') + ']}';
  for (const id of ['node/11', 'node/1', 'way/2']) assert.equal(zoekPunt(s, id)?.properties.id, id);
  assert.equal(zoekPunt(s, 'node/3'), null);
});

const dien = async (b: Bezoeker, tekst: string, velden: any, extra: any = {}) => {
  const t = is(await b.vraag(`tekst?id=${encodeURIComponent(tekst)}`), 200);
  return b.vraag('voorstel', { tekst, basis: t.basis, velden, bron: 'website: https://apotheek.example/', motivatie: 'Gebeld en nagekeken.', ...extra });
};
const keurGoed = async (chef: Bezoeker, nakijkers: Bezoeker[], nr: number, versie = 1) => {
  for (const n of nakijkers) is(await n.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie }), 200);
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie }), 200);
};

test('verbeteren, samenvoegen, bijwerken en terugdraaien van een plek', async () => {
  const { env, db, mens } = await maakOmgeving();
  const an = await mens('Anjer'), n1 = await mens('Beuk', 'nakijker'), n2 = await mens('Ceder', 'nakijker'), chef = await mens('Den', 'beheerder');
  const ID = 'plekken/be/apotheken/node/1';
  const t = is(await new Bezoeker(env).vraag(`tekst?id=${ID}`), 200);
  assert.equal(t.plek.naam, 'Apotheek Een');
  assert.deepEqual([t.versie, t.vereisten.nodig, t.vereisten.groepen], [null, 2, []]);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM teksten WHERE soort = 'plekken'").get().n, 0, 'lezen bewaart niets');
  is(await an.vraag('tekst?id=plekken/be/apotheken/node/404'), 404, 'tekst_onbekend');
  is(await an.vraag('tekst?id=plekken/zz/apotheken/node/1'), 400, 'tekst_onbekend');

  const nr = is(await dien(an, ID, { telefoon: '+32 11 42 00 00' }), 200).nr;
  // Een tweede voorstel vertrekt van dezelfde toestand; zonder account.
  const nr2 = is(await dien(new Bezoeker(env, '203.0.113.9'), ID, { openingsuren: 'Mo-Fr 08:00-18:00' }), 200).nr;
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM versies WHERE tekst = ?').get(ID).n, 1);
  const v = is(await n1.vraag(`voorstel/${nr}`), 200);
  assert.deepEqual(veldenVan(leesPlek(v.oud), leesPlek(v.nieuw)).filter((r) => r.anders).map((r) => r.veld), ['telefoon']);
  assert.equal(v.mag.claude, false);
  is(await n1.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200);
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 }), 409, 'nazicht_nodig');
  is(await n2.vraag(`voorstel/${nr}/nazicht`, { oordeel: 'goed', versie: 1 }), 200);
  is(await chef.vraag(`voorstel/${nr}/aanvaard`, { versie: 1 }), 200);
  is(await chef.vraag(`voorstel/${nr2}/bijwerken`, {}), 200);
  await keurGoed(chef, [n1, n2], nr2, 2);
  const nu = is(await an.vraag(`tekst?id=${ID}`), 200);
  assert.deepEqual([nu.plek.telefoon, nu.plek.openingsuren, nu.versie.nr], ['+32 11 42 00 00', 'Mo-Fr 08:00-18:00', 3]);
  // Vertrekken van de oude toestand mag nog, tenzij het om hetzelfde veld gaat.
  is(await an.vraag('voorstel', { tekst: ID, basis: t.basis, velden: { telefoon: '+32 11 99 99 99' }, bron: 'telefoon: gebeld', motivatie: 'Anders nummer' }), 409, 'conflict');
  is(await an.vraag('voorstel', { tekst: ID, basis: 'onbekend', velden: { naam: 'X' }, bron: 'telefoon: gebeld', motivatie: 'Anders nummer' }), 409, 'plek_gewijzigd');
  const proef = is(await an.vraag('proef', { tekst: ID, basis: t.basis, velden: { naam: 'Apotheek Eén' }, bron: 'telefoon: gebeld', motivatie: 'x' }), 200);
  assert.deepEqual([proef.samengevoegd, leesPlek(proef.nieuw).telefoon, proef.basis], [true, '+32 11 42 00 00', nu.basis]);
  is(await dien(an, ID, { naam: '<img>' }), 400, 'controle');

  // Terug naar wat op de kaart stond.
  const g = is(await an.vraag(`geschiedenis?id=${ID}`), 200);
  assert.deepEqual(g.versies.map((x: any) => x.herkomst), ['voorstel', 'voorstel', 'git']);
  is(await chef.vraag('terugdraaien', { versie: g.versies[2].id, motivatie: 'Was toch juist', direct: true }), 200);
  assert.equal(is(await an.vraag(`tekst?id=${ID}`), 200).plek.telefoon, '');

  // Teksten en plekken lopen niet door elkaar.
  assert.ok(!is(await an.vraag('teksten'), 200).some((x: any) => x.id.startsWith('plekken/')));
  assert.deepEqual(is(await an.vraag('plekken'), 200).map((x: any) => [x.id, x.gewijzigd]), [[ID, true]]);
  assert.equal(is(await an.vraag('voorstellen?status=aanvaard&taal=nl'), 200).length, 0);
  assert.equal(is(await an.vraag('voorstellen?status=aanvaard&soort=plekken'), 200).length, 2);
  assert.deepEqual(await controleerLogboek(db.prepare('SELECT * FROM logboek ORDER BY id').all()), []);
  assert.deepEqual(await controleerVersies(db.prepare('SELECT * FROM versies ORDER BY tekst, nr').all()), []);
});

test('nieuwe kaartgegevens: nieuwe basis zolang niets aanvaard is, daarna geldt de databank', async () => {
  const { db, mens } = await maakOmgeving();
  const an = await mens('Anjer'), n1 = await mens('Beuk', 'nakijker'), n2 = await mens('Ceder', 'nakijker'), chef = await mens('Den', 'beheerder');
  const ID = 'plekken/be/apotheken/node/1', p = KAART['be/apotheken'][0], uren = p.openingsuren;
  try {
    const nr = is(await dien(an, ID, { naam: 'Eerste' }), 200).nr;
    p.openingsuren = '24/7';
    const nr2 = is(await dien(n1, ID, { telefoon: '011 42 00 00' }), 200).nr;
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM versies WHERE tekst = ?').get(ID).n, 2);
    assert.equal(is(await an.vraag(`voorstel/${nr}`), 200).verouderd, true);
    is(await an.vraag(`voorstel/${nr}/bijwerken`, {}), 200);
    assert.equal(leesPlek(is(await an.vraag(`voorstel/${nr}`), 200).nieuw).openingsuren, '24/7');
    await keurGoed(chef, [n1, n2], nr, 2);
    p.openingsuren = 'Mo 09:00-10:00';
    assert.equal(is(await an.vraag(`tekst?id=${ID}`), 200).plek.openingsuren, '24/7');
    is(await n1.vraag(`voorstel/${nr2}/bijwerken`, {}), 200);
    assert.deepEqual(await controleerVersies(db.prepare('SELECT * FROM versies ORDER BY tekst, nr').all()), []);
  } finally { p.openingsuren = uren; }
});

test('een plek toevoegen, wijzigen na indienen en weer weghalen', async () => {
  const { env, db, mens } = await maakOmgeving();
  const an = new Bezoeker(env, '203.0.113.7'), n1 = await mens('Beuk', 'nakijker'), n2 = await mens('Ceder', 'nakijker'), chef = await mens('Den', 'beheerder');
  const velden = { naam: 'Apotheek Nieuw', adres: 'Kerkplein 2, Beringen', soort: 'apotheek', lat: 51.05, lon: 5.22 };
  const { nr, volg } = is(await dien(an, 'plekken/be/apotheken/nieuw', velden), 200);
  const v = is(await an.vraag(`voorstel/${nr}`, undefined, { 'x-pb72-volg': volg }), 200);
  assert.match(v.tekst, /^plekken\/be\/apotheken\/eigen:be-apotheken-[a-z0-9]{8}$/);
  assert.equal(leesPlek(v.nieuw).id, v.tekst.slice('plekken/be/apotheken/'.length));
  assert.equal(leesPlek(v.oud).status, 'nieuw');
  assert.deepEqual(is(await an.vraag('plekken'), 200), [], 'een niet nagekeken naam staat niet in de openbare lijst');
  is(await an.vraag(`voorstel/${nr}/wijzig`, { basis: v.basis.hash, velden: { ...velden, telefoon: '+32 11 1' }, bron: 'ter plaatse: gezien', motivatie: 'Nummer erbij' }, { 'x-pb72-volg': volg }), 200);
  await keurGoed(chef, [n1, n2], nr, 2);
  assert.equal(is(await an.vraag(`tekst?id=${v.tekst}`), 200).plek.telefoon, '+32 11 1');
  const nr2 = is(await dien(n1, v.tekst, { status: 'gesloten' }), 200).nr;
  await keurGoed(chef, [n2, chef], nr2);
  const na = is(await an.vraag(`tekst?id=${v.tekst}`), 200);
  assert.equal(na.plek.status, 'gesloten');
  // Terug naar vóór het toevoegen is hetzelfde als weghalen: er wijzigt niets.
  const g = is(await an.vraag(`geschiedenis?id=${v.tekst}`), 200);
  is(await n1.vraag('terugdraaien', { versie: g.versies.at(-1).id, motivatie: 'Bestaat niet' }), 400, 'controle');
  is(await n1.vraag('terugdraaien', { versie: g.versies[1].id, motivatie: 'Toch open' }), 200);
  assert.deepEqual(await controleerVersies(db.prepare('SELECT * FROM versies ORDER BY tekst, nr').all()), []);
});

test('migratie 0002 behoudt teksten en voorstellen die ernaar verwijzen', () => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(readFileSync('migraties/0001_bijdragen.sql', 'utf8'));
  db.exec("INSERT INTO teksten VALUES ('gidsen/water', 'gidsen/water', 'gidsen', 'nl', 'Water', 1, NULL); INSERT INTO voorstellen (nr, tekst, gemaakt, gewijzigd) VALUES (1, 'gidsen/water', 'x', 'x')");
  db.exec('BEGIN'); db.exec(readFileSync('migraties/0002_plekken.sql', 'utf8')); db.exec('COMMIT');
  assert.equal((db.prepare('SELECT titel FROM teksten').get() as any).titel, 'Water');
  assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  db.exec("INSERT INTO teksten VALUES ('plekken/be/aed/node/1', 'plekken/be/aed/node/1', 'plekken', 'nl', 'AED', 1, NULL)");
  assert.throws(() => db.exec("INSERT INTO voorstellen (nr, tekst, gemaakt, gewijzigd) VALUES (2, 'weg', 'x', 'x')"), /FOREIGN KEY/);
});
